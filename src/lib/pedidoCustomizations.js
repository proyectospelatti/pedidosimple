/**
 * Helper para normalizar, agrupar y formatear opciones y personalizaciones de items de pedidos.
 * Permite separar visualmente aderezos, toppings con precio, base y exclusiones ("Sin...").
 */

function normalizeText(val) {
  return String(val || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Busca en el menú del comercio si un item contiene información sobre el grupo
 * al que pertenece un ingrediente (para retrocompatibilidad con pedidos que no guardaron grupoNombre).
 */
function findMenuIngredientGroup(menuItem, ingName, ingId) {
  if (!menuItem) return null;

  // 1. Grupos de opciones estructurados (modelo actual)
  if (Array.isArray(menuItem.gruposOpciones)) {
    for (const grp of menuItem.gruposOpciones) {
      const gNombre = String(grp?.nombre || "").trim();
      const ings = Array.isArray(grp?.ingredientes) ? grp.ingredientes : [];
      for (const gi of ings) {
        if (ingId != null && gi.id != null && String(gi.id) === String(ingId)) {
          return { grupoNombre: gNombre || "Opciones", extra: Number(gi.extra || 0) };
        }
        if (ingName && normalizeText(gi.nombre) === normalizeText(ingName)) {
          return { grupoNombre: gNombre || "Opciones", extra: Number(gi.extra || 0) };
        }
      }
    }
  }

  // 2. Ingredientes planos legacy
  if (Array.isArray(menuItem.ingredientes)) {
    const defaultGroupLabels = {
      base: "Ingredientes base",
      toppings: "Toppings & Extras",
      salsas: "Salsas & Aderezos",
      guarnicion: "Guarnición",
    };
    for (const gi of menuItem.ingredientes) {
      if (
        (ingId != null && gi.id != null && String(gi.id) === String(ingId)) ||
        (ingName && normalizeText(gi.nombre) === normalizeText(ingName))
      ) {
        const rawGroup = String(gi.grupo || gi.grupoNombre || "").trim().toLowerCase();
        const gNombre = defaultGroupLabels[rawGroup] || (rawGroup ? String(gi.grupo || gi.grupoNombre) : "Ingredientes");
        return { grupoNombre: gNombre, extra: Number(gi.extra || 0) };
      }
    }
  }

  return null;
}

/**
 * Agrupa los ingredientes y exclusiones de un producto de pedido.
 *
 * Retorna:
 * {
 *   hasCustomizations: boolean,
 *   grupos: Array<{ nombre: string, items: Array<{ id, nombre, extra }> }>,
 *   quitados: Array<{ id, nombre, grupoNombre }>
 * }
 */
export function getDetalleCustomizaciones(item, comercioMenu = []) {
  if (!item) return { hasCustomizations: false, grupos: [], quitados: [] };

  const ingredientes = Array.isArray(item.ingredientes) ? item.ingredientes : [];
  const ingredientesQuitados = Array.isArray(item.ingredientesQuitados) ? item.ingredientesQuitados : [];

  if (ingredientes.length === 0 && ingredientesQuitados.length === 0) {
    return { hasCustomizations: false, grupos: [], quitados: [] };
  }

  // Buscar menuItem en la carta del comercio para resolver metadatos faltantes
  const menuItem = Array.isArray(comercioMenu) && comercioMenu.length > 0
    ? comercioMenu.find((m) => {
        if (!m) return false;
        if (item.itemId != null && String(m.id) === String(item.itemId)) return true;
        if (item.id != null && String(m.id) === String(item.id)) return true;
        const nombreItem = normalizeText(item.nombre || "");
        const nombreMenu = normalizeText(m.nombre || "");
        return nombreItem && (nombreItem === nombreMenu || nombreItem.startsWith(nombreMenu));
      })
    : null;

  const gruposMap = new Map();

  function addToGroup(grupoNombre, entry) {
    const key = String(grupoNombre || "Opciones").trim() || "Opciones";
    if (!gruposMap.has(key)) {
      gruposMap.set(key, []);
    }
    gruposMap.get(key).push(entry);
  }

  // 1. Procesar ingredientes incluidos
  for (const ing of ingredientes) {
    if (!ing) continue;
    const nombre = typeof ing === "object" ? String(ing.nombre || ing.label || "").trim() : String(ing).trim();
    if (!nombre) continue;

    const id = typeof ing === "object" ? ing.id : null;
    let extra = typeof ing === "object" ? Number(ing.extra || 0) : 0;
    let grupoNombre = typeof ing === "object" ? String(ing.grupoNombre || ing.grupo || "").trim() : "";

    // Si no tiene grupoNombre o extra, consultar menuItem del menú
    if ((!grupoNombre || extra <= 0) && menuItem) {
      const match = findMenuIngredientGroup(menuItem, nombre, id);
      if (match) {
        if (!grupoNombre && match.grupoNombre) grupoNombre = match.grupoNombre;
        if (extra <= 0 && match.extra > 0) extra = match.extra;
      }
    }

    // Fallback si no tiene grupo
    if (!grupoNombre) {
      grupoNombre = extra > 0 ? "Extras" : "Ingredientes";
    }

    addToGroup(grupoNombre, {
      id: id || `${nombre}-${Math.random()}`,
      nombre,
      extra: Number.isFinite(extra) && extra > 0 ? extra : 0,
    });
  }

  const grupos = Array.from(gruposMap.entries()).map(([nombre, items]) => ({
    nombre,
    items,
  }));

  // 2. Procesar ingredientes quitados ("Sin...")
  const quitados = ingredientesQuitados.map((q, idx) => {
    const nombre = typeof q === "object" ? String(q.nombre || q.label || "").trim() : String(q).trim();
    if (!nombre) return null;
    const id = typeof q === "object" ? q.id : idx + 1;
    let grupoNombre = typeof q === "object" ? String(q.grupoNombre || "").trim() : "";
    if (!grupoNombre && menuItem) {
      const match = findMenuIngredientGroup(menuItem, nombre, id);
      if (match?.grupoNombre) grupoNombre = match.grupoNombre;
    }
    return {
      id,
      nombre,
      grupoNombre,
    };
  }).filter(Boolean);

  const hasCustomizations = grupos.length > 0 || quitados.length > 0;

  return {
    hasCustomizations,
    grupos,
    quitados,
  };
}

/**
 * Retorna las líneas formateadas por sección para la comanda o ticket térmico.
 */
export function formatTicketCustomizaciones(item, comercioMenu = [], formatPriceFn = null) {
  const { grupos, quitados } = getDetalleCustomizaciones(item, comercioMenu);
  const lines = [];

  for (const grp of grupos) {
    const itemsText = grp.items.map((i) => {
      if (i.extra > 0 && typeof formatPriceFn === "function") {
        return `${i.nombre} (+${formatPriceFn(i.extra)})`;
      }
      if (i.extra > 0) {
        return `${i.nombre} (+$ ${i.extra})`;
      }
      return i.nombre;
    }).join(", ");
    if (itemsText) {
      lines.push({
        grupo: grp.nombre,
        texto: itemsText,
      });
    }
  }

  return {
    grupos: lines,
    sin: quitados.map((q) => q.nombre),
  };
}

/**
 * Normaliza y devuelve los grupos de opciones de un item (ya sea de gruposOpciones o legacy ingredientes)
 * para alimentar selectores y wizards de personalización.
 */
export function getItemGruposOpciones(item) {
  if (!item) return [];
  const rawGrupos = item?.gruposOpciones;
  if (Array.isArray(rawGrupos) && rawGrupos.length > 0) {
    return rawGrupos.map((g, idx) => {
      const grupoNombre = String(g?.nombre || (idx === 0 ? "Ingredientes" : `Grupo ${idx + 1}`)).trim() || `Grupo ${idx + 1}`;
      const min = Number(g?.min || 0) || null;
      const max = Number(g?.max || 0) || null;
      return {
        id: String(g?.id || `grp_${idx + 1}`),
        nombre: grupoNombre,
        min,
        max,
        ingredientes: (Array.isArray(g?.ingredientes) ? g.ingredientes : []).map((ing, iIdx) => ({
          id: ing?.id != null ? ing.id : `ing_${idx}_${iIdx}`,
          nombre: String(ing?.nombre || "").trim(),
          grupoNombre,
          on: ing?.on !== false,
          removable: ing?.removable !== false,
          extra: Number(ing?.extra || 0) > 0 ? Number(ing.extra) : 0,
        })).filter((ing) => ing.nombre),
      };
    }).filter((grp) => grp.ingredientes.length > 0);
  }

  const legacyIngs = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
  if (legacyIngs.length > 0) {
    const defaultNames = {
      base: "Ingredientes base",
      toppings: "Toppings & Extras",
      salsas: "Salsas & Aderezos",
      guarnicion: "Guarnición",
    };
    const groupsMap = new Map();
    legacyIngs.forEach((ing, iIdx) => {
      const gKey = String(ing?.grupo || "base").trim().toLowerCase();
      if (!groupsMap.has(gKey)) groupsMap.set(gKey, []);
      const grupoNombre = defaultNames[gKey] || (gKey === "base" ? "Ingredientes base" : String(ing?.grupo || "Ingredientes"));
      groupsMap.get(gKey).push({
        id: ing?.id != null ? ing.id : `ing_leg_${iIdx}`,
        nombre: String(ing?.nombre || "").trim(),
        grupoNombre,
        on: ing?.on !== false,
        removable: ing?.removable !== false,
        extra: Number(ing?.extra || 0) > 0 ? Number(ing.extra) : 0,
      });
    });

    return Array.from(groupsMap.entries()).map(([gKey, ings], idx) => ({
      id: `grp_${idx + 1}`,
      nombre: defaultNames[gKey] || (idx === 0 ? "Ingredientes base" : `Grupo ${idx + 1}`),
      min: idx === 0 ? (Number(item?.minIngredientes || 0) || null) : null,
      max: idx === 0 ? (Number(item?.maxIngredientes || 0) || null) : null,
      ingredientes: ings.filter((i) => i.nombre),
    })).filter((grp) => grp.ingredientes.length > 0);
  }

  return [];
}

