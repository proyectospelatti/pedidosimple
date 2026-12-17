import ProductGuide, { groupError } from './ProductGuide';
import { useState, useMemo } from "react";
import ContextHelp from '../ui/ContextHelp';

export default function ProductEditor({ helpers, initialForm, isEdit, comercio, cid, editId, isMobile, lastEditedMenuCategory, setLastEditedMenuCategory, setModal, upd, notify, askConfirm }) {
  const { Btn, Field, HORARIO_DIA_OPTIONS, IconBtn, MENU_SECTORES, Modal, R, buildUnidadesFromForm, completarGrupoCantidadVariantes, getMenuCategorias, inferEsMitadDesdeNombre, inferGrupoCantidadDesdeNombre, normalizeCategoriaNombre, normalizeEscalaVolumenList, normalizeIngredientLimits, normalizeMenuSector, normalizeMoney, normalizeText, optimizeMenuItemImage, validateHorarioRows, withMenuCategoria } = helpers;

  const [guided, setGuided] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [initialDraft, setInitialDraft] = useState(initialForm);
  const productFormInitialSignature = useMemo(() => JSON.stringify({ ...initialDraft, imagen: undefined }), [initialDraft]);
  const [productEditorStep, setProductEditorStep] = useState("basico");
  const [itemImageMsg, setItemImageMsg] = useState("");
  const [itemImageMsgTone, setItemImageMsgTone] = useState("info");
  const [itemImageBusy, setItemImageBusy] = useState(false);
  const [itemImageProgress, setItemImageProgress] = useState(0);
  const [productMessage, setProductMessage] = useState("");
  const warnProduct = (message, tone = 'warning') => {
    setGuided(false);
    setProductMessage(message);
    notify(message, tone);
    window.requestAnimationFrame(() => document.querySelector('.merchant-product-message')?.scrollIntoView({ block: 'center' }));
  };
  async function processMenuItemImageFile(file) {
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      setItemImageMsg("El archivo debe ser una imagen.");
      setItemImageMsgTone("error");
      setItemImageProgress(0);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setItemImageMsg("La imagen es muy pesada (max. 8MB).");
      setItemImageMsgTone("error");
      setItemImageProgress(0);
      return;
    }
    setItemImageBusy(true);
    setItemImageProgress(4);
    setItemImageMsg("Cargando imagen...");
    setItemImageMsgTone("info");
    try {
      const data = await optimizeMenuItemImage(file, (progress) => setItemImageProgress(Math.max(4, Math.min(99, Number(progress) || 0))));
      setForm((f) => ({ ...f, imagen: data }));
      setItemImageProgress(100);
      setItemImageMsg("Imagen cargada correctamente.");
      setItemImageMsgTone("success");
    } catch (error) {
      setItemImageProgress(0);
      setItemImageMsg(String(error?.message || "No se pudo cargar la imagen."));
      setItemImageMsgTone("error");
    } finally {
      setItemImageBusy(false);
    }
  }
  async function onMenuItemImageFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    return processMenuItemImageFile(file);
  }
  function clearMenuItemImage() {
    setForm((f) => ({ ...f, imagen: "" }));
    setItemImageMsg("Imagen eliminada.");
    setItemImageMsgTone("info");
    setItemImageProgress(0);
  }


  const categoriasDisponibles = getMenuCategorias(comercio);
  const categoriaActual = normalizeCategoriaNombre(form.cat);
  const categoriaExistente = categoriasDisponibles.find(c => normalizeText(c) === normalizeText(categoriaActual));
  const usarNuevaCategoria = form.catCustom === true || (!categoriaExistente && Boolean(normalizeCategoriaNombre(form.cat)));
  const categoriaSelectValue = usarNuevaCategoria ? "__nueva__" : (categoriaExistente || categoriasDisponibles[0] || "__nueva__");
  const horariosDraft = form.horarios || [];
  const horariosCheck = validateHorarioRows(horariosDraft);
  const unidadesPreview = buildUnidadesFromForm(form);
  const variantesSinPrecio = (form.variantes || []).filter(variant => String(variant?.nombre || "").trim() && normalizeMoney(variant?.precio) <= 0);
  const variantesSinNombre = (form.variantes || []).filter(variant => !String(variant?.nombre || "").trim() && String(variant?.precio || "").trim());
  const hasPricedVariants = (form.variantes || []).some(variant => String(variant?.nombre || "").trim() && normalizeMoney(variant?.precio) > 0);
  const precioPreview = normalizeMoney(form.precio) || (unidadesPreview[0]?.precio || 0);
  const categoriaPreview = categoriaActual || (categoriaSelectValue !== "__nueva__" ? categoriaSelectValue : "Categoria");
  const nombrePreview = String(form.nombre || "").trim() || "Nombre del producto";
  const descripcionPreview = String(form.descripcion || "").trim();
  const etiquetaPreview = String(form.etiqueta || "").trim();
  const productHasUnsavedChanges = Boolean(productFormInitialSignature) && (initialDraft.imagen !== form.imagen || productFormInitialSignature !== JSON.stringify({ ...form, imagen: undefined }));
  const closeProductEditor = () => {
    if (!productHasUnsavedChanges) {
      setModal(null);
      return;
    }
    askConfirm({
      title: "Descartar cambios del producto",
      message: "Todavía no guardaste los cambios de este producto.",
      confirmLabel: "Descartar cambios",
      cancelLabel: "Seguir editando",
      onConfirm: () => setModal(null),
      danger: true,
    });
  };
  const goToProductEditorStep = (step, sectionId = null) => {
    setProductEditorStep(step);
    window.requestAnimationFrame(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const scrollable = dialog?.querySelector('.overflow-y-auto') || dialog?.querySelector('div');
      if (scrollable) scrollable.scrollTop = 0;
      if (sectionId) document.getElementById(sectionId)?.scrollIntoView({ block: 'start' });
    });
  };
  const resetProductForm = () => {
    setProductMessage("");
    setItemImageMsg("");
    setItemImageMsgTone("info");
    setItemImageBusy(false);
    setItemImageProgress(0);

    const nextForm = {
      nombre: "",
      cat: categoriasDisponibles.includes(lastEditedMenuCategory) ? lastEditedMenuCategory : (categoriasDisponibles[0] || ""),
      catCustom: categoriasDisponibles.length === 0,
      descripcion: "",
      imagen: "",
      precio: "",
      variantes: [],
      minIngredientes: "",
      maxIngredientes: "",
      etiqueta: "",
      descuentoPorcentaje: "",
      precioOriginal: "",
      enOferta: false,
      menuDelDia: false,
      menuDelDiaNota: "",
      grupoVolumen: "",
      escalaVolumen: [],
      tituloUnidades: "",
      disponibleEnApp: true,
      disponibleParaDelivery: true,
      sector: "cocina",
      horarios: [],
    };
    setInitialDraft(nextForm);
    setForm(nextForm);
    setProductEditorStep("basico");
  };
  const addVariantPreset = (nombre, grupoCantidad = "") => {
    setForm(f => ({
      ...f,
      variantes: [
        ...(f.variantes || []),
        {
          nombre,
          precio: "",
          grupoCantidad: f.grupoVolumen ? grupoCantidad : "",
          ...(comercio?.mitadItemRequerido ? { esMitad: inferEsMitadDesdeNombre(nombre) } : {}),
        },
      ],
    }));
  };
  const moveVariant = (index, direction) => {
    setForm(f => {
      const list = [...(f.variantes || [])];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= list.length) return f;
      const temp = list[index];
      list[index] = list[targetIndex];
      list[targetIndex] = temp;
      return { ...f, variantes: list };
    });
  };
  const loadVariantGroupPreset = (group) => {
    setForm(f => {
      const existingNames = new Set((f.variantes || []).map(v => v.nombre.toLowerCase().trim()));
      const newVariants = group.presets
        .filter(([nombre]) => !existingNames.has(nombre.toLowerCase().trim()))
        .map(([nombre, cantidad]) => ({
          nombre,
          precio: "",
          grupoCantidad: f.grupoVolumen ? cantidad : "",
          ...(comercio?.mitadItemRequerido ? { esMitad: inferEsMitadDesdeNombre(nombre) } : {}),
        }));
      return {
        ...f,
        tituloUnidades: f.tituloUnidades || group.titleSuggestion,
        variantes: [...(f.variantes || []), ...newVariants],
      };
    });
  };
  const existingGruposVolumen = (() => {
    const map = new Map();
    (comercio?.menu || []).forEach(item => {
      const raw = String(item?.grupoVolumen || "").trim().toLowerCase();
      if (!raw) return;
      if (!map.has(raw)) {
        map.set(raw, {
          nombre: raw,
          count: 0,
          escalas: Array.isArray(item?.escalaVolumen) && item.escalaVolumen.length > 0 ? item.escalaVolumen : [],
          sampleItem: item.nombre,
        });
      }
      const grp = map.get(raw);
      grp.count += 1;
      if (grp.escalas.length === 0 && Array.isArray(item?.escalaVolumen) && item.escalaVolumen.length > 0) {
        grp.escalas = item.escalaVolumen;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  })();
  const PRESETS_ESCALAS_VOLUMEN = [
    {
      id: "docena",
      label: "🥟 Docena & Media",
      hint: "6 y 12 u.",
      escalas: [
        { desde: "6", precioPorUnidad: "", precioTotal: "" },
        { desde: "12", precioPorUnidad: "", precioTotal: "" },
      ],
    },
    {
      id: "pack3_4",
      label: "🍻 Packs x3 y x4",
      hint: "3 y 4 u.",
      escalas: [
        { desde: "3", precioPorUnidad: "", precioTotal: "" },
        { desde: "4", precioPorUnidad: "", precioTotal: "" },
      ],
    },
    {
      id: "duo",
      label: "✌️ Promo Dúo",
      hint: "2 u.",
      escalas: [
        { desde: "2", precioPorUnidad: "", precioTotal: "" },
      ],
    },
  ];
  const applyEscalaPreset = (preset) => {
    setForm(f => {
      const current = f.escalaVolumen || [];
      if (current.length === 0) {
        return { ...f, escalaVolumen: preset.escalas.map(e => ({ desde: String(e.desde), precioPorUnidad: "", precioTotal: "" })) };
      }
      const existingDesde = new Set(current.map(e => String(e.desde)));
      const toAdd = preset.escalas.filter(e => !existingDesde.has(String(e.desde)));
      return {
        ...f,
        escalaVolumen: [...current, ...toAdd.map(e => ({ desde: String(e.desde), precioPorUnidad: "", precioTotal: "" }))],
      };
    });
  };
  const getEscalaStats = (escala) => {
    const desde = Number(escala?.desde || 0);
    const precioTotal = Number(escala?.precioTotal || 0);
    const baseUnitario = normalizeMoney(form.precio) || (form.variantes?.[0]?.precio ? normalizeMoney(form.variantes[0].precio) : 0);
    if (desde <= 0) return null;
    const precioUnitario = precioTotal > 0 ? Math.round((precioTotal / desde) * 100) / 100 : 0;
    const precioNormal = baseUnitario > 0 ? baseUnitario * desde : 0;
    const ahorro = (precioNormal > 0 && precioTotal > 0 && precioNormal > precioTotal) ? precioNormal - precioTotal : 0;
    const ahorroPct = precioNormal > 0 && ahorro > 0 ? Math.round((ahorro / precioNormal) * 100) : 0;
    return {
      desde,
      precioTotal,
      precioUnitario,
      precioNormal,
      ahorro,
      ahorroPct,
    };
  };
  const saveProduct = ({ keepOpen = false } = {}) => {
    setProductMessage("");
    if (itemImageBusy) return;
    const problem = groupError(form.guideGroups || []);
    if (problem) {
      setProductEditorStep("basico");
      warnProduct(problem);
      return;
    }
    const groups = form.guideGroups?.map(g => ({
      ...g, nombre: g.nombre.trim(),
      ingredientes: g.ingredientes.map(r => ({ ...r, nombre: r.nombre.trim(), extra: Number(r.extra) || 0 })),
    }));
    const composition = groups ? { gruposOpciones: groups, ingredientes: helpers.syncItemIngredientesFromGrupos(groups) } : {};
    const unidades = buildUnidadesFromForm(form);
    const precioBase = normalizeMoney(form.precio);
    const precioFinal = precioBase > 0 ? precioBase : (unidades[0]?.precio || 0);
    const imagenFinal = String(form.imagen || "").trim();
    const imagenVersionNueva = Date.now();
    const nombreFinal = String(form.nombre || "").trim();
    if (!nombreFinal) {
      setProductEditorStep("basico");
      warnProduct("Escribí un nombre para el producto.", "warning");
      return;
    }
    if (variantesSinPrecio.length > 0 || variantesSinNombre.length > 0) {
      setProductEditorStep("venta");
      warnProduct("Revisá los tamaños o presentaciones: cada opción necesita nombre y precio.", "warning");
      return;
    }
    if (precioFinal <= 0) {
      setProductEditorStep("basico");
      warnProduct("Indicá un precio o un tamaño con precio.", "warning");
      return;
    }
    const isOferta = form.enOferta === true || (form.enOferta === undefined && Boolean((form.descuentoPorcentaje && Number(form.descuentoPorcentaje) > 0) || (form.precioOriginal && Number(form.precioOriginal) > 0)));
    const pctRaw = Math.floor(Number(form.descuentoPorcentaje || 0));
    if (form.enOferta && (!Number.isInteger(Number(form.descuentoPorcentaje)) || pctRaw < 1 || pctRaw > 99)) {
      warnProduct("El descuento debe estar entre 1 y 99 por ciento, sin decimales.", "warning");
      return;
    }
    const descuentoPorcentajeFinal = (isOferta && pctRaw > 0 && pctRaw < 100) ? pctRaw : null;

    let precioOriginalFinal = 0;
    let precioFinalGuardado = precioFinal;

    if (isOferta && descuentoPorcentajeFinal > 0) {
      if (unidades.length === 0) {
        const pReg = normalizeMoney(form.precioOriginal) || normalizeMoney(form.precio);
        precioOriginalFinal = pReg;
        precioFinalGuardado = Math.round(pReg * (1 - (descuentoPorcentajeFinal / 100)));
      } else {
        precioOriginalFinal = precioFinal;
      }
    } else if (isOferta && normalizeMoney(form.precioOriginal) > precioFinal) {
      precioOriginalFinal = normalizeMoney(form.precioOriginal);
    } else if (!isOferta && unidades.length === 0 && normalizeMoney(form.precioOriginal) > 0) {
      precioFinalGuardado = normalizeMoney(form.precioOriginal);
    }
    const { minIngredientes, maxIngredientes } = normalizeIngredientLimits(form.minIngredientes, form.maxIngredientes);
    const escalasVolumen = normalizeEscalaVolumenList(form.escalaVolumen);
    const categoriaSeleccionada = normalizeCategoriaNombre(form.cat);
    if (!categoriaSeleccionada) {
      setProductEditorStep("basico");
      warnProduct("Elegí una categoría o escribí una nueva para organizar el producto en tu menú.", "error");
      return;
    }
    setLastEditedMenuCategory(categoriaSeleccionada);
    if (horariosCheck.errors.length > 0) {
      setProductEditorStep("avanzado");
      warnProduct(horariosCheck.errors[0], "error");
      return;
    }
    const horarios = horariosCheck.horarios;
    if (isEdit) {
      upd(cid, c => {
        const updated = withMenuCategoria(c, categoriaSeleccionada);
        return {
          ...updated,
          menu: updated.menu.map(i => i.id === editId ? {
            ...i,
            ...composition,
            nombre: nombreFinal,
            cat: categoriaSeleccionada || i.cat,
            descripcion: form.descripcion || "",
            imagen: imagenFinal,
            imagenVersion: imagenFinal
              ? (String(i.imagen || "").trim() === imagenFinal ? (i.imagenVersion || imagenVersionNueva) : imagenVersionNueva)
              : null,
            precio: precioFinalGuardado,
            descuentoPorcentaje: descuentoPorcentajeFinal,
            unidades,
            tituloUnidades: String(form.tituloUnidades || "").trim() || null,
            minIngredientes,
            maxIngredientes,
            disponibleEnApp: form.disponibleEnApp !== false,
            disponibleParaDelivery: form.disponibleParaDelivery !== false,
            sector: normalizeMenuSector(form.sector),
            etiqueta: String(form.etiqueta || "").trim(),
            precioOriginal: precioOriginalFinal,
            menuDelDia: form.menuDelDia === true,
            menuDelDiaNota: String(form.menuDelDiaNota || "").trim(),
            grupoVolumen: String(form.grupoVolumen || "").trim().toLowerCase() || null,
            escalaVolumen: escalasVolumen,
            horarios,
          } : i),
        };
      });
      setModal(null);
      return;
    }
    const id = Math.max(0, ...(comercio.menu || []).map(i => i.id)) + 1;
    upd(cid, c => {
      const updated = withMenuCategoria(c, categoriaSeleccionada);
      return {
        ...updated,
        menu: [...updated.menu, { id, cat: categoriaSeleccionada, nombre: nombreFinal, descripcion: form.descripcion || "", imagen: imagenFinal, imagenVersion: imagenFinal ? imagenVersionNueva : null, precio: precioFinalGuardado, descuentoPorcentaje: descuentoPorcentajeFinal, unidades, tituloUnidades: String(form.tituloUnidades || "").trim() || null, minIngredientes, maxIngredientes, on: true, ingredientes: [], ...composition, disponibleEnApp: form.disponibleEnApp !== false, disponibleParaDelivery: form.disponibleParaDelivery !== false, sector: normalizeMenuSector(form.sector), etiqueta: String(form.etiqueta || "").trim(), precioOriginal: precioOriginalFinal, menuDelDia: form.menuDelDia === true, menuDelDiaNota: String(form.menuDelDiaNota || "").trim(), grupoVolumen: String(form.grupoVolumen || "").trim().toLowerCase() || null, escalaVolumen: escalasVolumen, horarios }],
      };
    });
    notify("Producto agregado.", "success");
    if (keepOpen) {
      resetProductForm();
    } else {
      setModal(null);
    }
  };
  if (guided) return <Modal title={isEdit ? "Composición del producto" : "Armado guiado"} onClose={closeProductEditor} size={700} maxHeight="94dvh" fullScreenMobile={isMobile}>
    <ProductGuide form={form} setForm={setForm} commerce={comercio} categories={categoriasDisponibles}
      isEdit={isEdit} buildUnits={buildUnidadesFromForm} exit={() => setGuided(false)} save={() => saveProduct()}
      originalGroups={isEdit ? helpers.normalizeItemGruposOpciones(comercio.menu.find(item => item.id === editId)).filter(g => g.ingredientes.length) : []} />
  </Modal>;
  return <Modal title={isEdit ? "Editar producto" : "Nuevo producto"} onClose={closeProductEditor} size={1120} maxHeight="94dvh" fullScreenMobile={isMobile}>
    <div style={{
      position: "sticky",
      top: isMobile ? -16 : -20,
      zIndex: 4,
      background: "rgba(255,255,255,0.98)",
      backdropFilter: "blur(8px)",
      padding: isMobile ? "8px 0" : "10px 0 12px",
      borderBottom: "1px solid var(--color-border-tertiary)",
      marginBottom: 14,
    }}>
      <div aria-label="Pasos del editor" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, padding: 5, borderRadius: 12, background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)" }}>
        {[
          { id: 'basico', num: '1', label: 'Básico', badge: form.nombre ? (form.precio ? `$ ${Number(form.precio).toLocaleString('es-AR')}` : 'Listo') : 'Principal' },
          { id: 'venta', num: '2', label: 'Variantes', badge: (form.variantes || []).length > 0 ? `${form.variantes.length} opciones` : 'Precio único' },
          { id: 'avanzado', num: '3', label: 'Promos y opciones', badge: (form.enOferta || Number(form.descuentoPorcentaje) > 0) ? `${form.descuentoPorcentaje || 0}% OFF` : 'Extras' },
        ].map(({ id, num, label, badge }) => {
          const isActive = productEditorStep === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => goToProductEditorStep(id)}
              style={{
                minHeight: 44,
                border: isActive ? "1.5px solid #2563EB" : "1px solid transparent",
                borderRadius: 9,
                background: isActive ? "#FFFFFF" : "transparent",
                color: isActive ? "#1D4ED8" : "var(--color-text-secondary)",
                padding: isMobile ? "6px 4px" : "6px 12px",
                display: "flex",
                flexDirection: isMobile ? "column" : "row",
                alignItems: "center",
                justifyContent: isMobile ? "center" : "flex-start",
                gap: isMobile ? 2 : 8,
                cursor: "pointer",
                boxShadow: isActive ? "0 2px 6px rgba(37,99,235,.12)" : "none",
                transition: "all .15s ease",
                textAlign: isMobile ? "center" : "left",
              }}
            >
              <span style={{
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: isActive ? "#2563EB" : "rgba(0,0,0,0.07)",
                color: isActive ? "#FFF" : "var(--color-text-secondary)",
                fontSize: 11,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}>
                {num}
              </span>
              <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                <div style={{ fontSize: isMobile ? 11.5 : 12.5, fontWeight: isActive ? 800 : 650, lineHeight: 1.2, whiteSpace: "nowrap" }}>
                  {label}
                </div>
                {!isMobile && (
                  <div style={{ fontSize: 11, color: isActive ? "#2563EB" : "var(--color-text-tertiary)", fontWeight: 500, lineHeight: 1.1, marginTop: 1 }}>
                    {badge}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>

    <div role="status" className="merchant-product-draft-note">{productHasUnsavedChanges ? 'Cambios del producto sin guardar.' : 'Los cambios del producto se aplican solo al guardar.'} Podés cambiar de paso sin perder lo escrito.</div>
    {productMessage && <div role="alert" className="merchant-product-message">{productMessage}</div>}
    {/* PASO 1: BÁSICO & FOTO */}
    {productEditorStep === "basico" && (
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 320px", gap: 18, alignItems: "start" }}>
        {/* Columna Izquierda: Formulario Principal */}
        <div style={{ display: "grid", gap: 14 }}>
          {!isEdit && <p style={{fontSize:14}}>Empezá por lo esencial. Completá los datos abajo o usá la guía para armar opciones.</p>}
          <button type="button" className="pg-start" disabled={itemImageBusy} onClick={() => setGuided(true)}>
            <span><b>{isEdit ? "Editar composición paso a paso" : form.guideGroups ? "Continuar armado guiado" : "Armar paso a paso"}</b>
            <small>{isEdit || form.guideGroups ? "Ingredientes, elecciones y vista previa" : "Hamburguesa, pizza, combo o tu propia idea"}</small></span>
            <span aria-hidden="true">→</span>
          </button>
          <Field label="Nombre del producto" hint="Como querés que aparezca en tu menú.">
            <input
              value={form.nombre || ""}
              onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Milanesa napolitana, Hamburguesa Doble, Coca-Cola..."
              style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }}
            />
          </Field>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 12 }}>
            <Field label="Categoría" hint="Selecciona una existente o crea una nueva">
              <select
                value={categoriaSelectValue}
                onChange={e => {
                  const next = e.target.value;
                  if (next === "__nueva__") {
                    setForm(f => ({ ...f, catCustom: true, cat: !categoriaExistente ? (f.cat || "") : "" }));
                  } else {
                    setForm(f => ({ ...f, catCustom: false, cat: next }));
                  }
                }}
                style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
              >
                {categoriasDisponibles.map(c => <option key={c} value={c}>{c}</option>)}
                <option value="__nueva__">+ Nueva categoría...</option>
              </select>
              {usarNuevaCategoria && (
                <input
                  value={form.cat || ""}
                  onChange={e => setForm(f => ({ ...f, cat: e.target.value, catCustom: true }))}
                  placeholder="Ej: Hamburguesas, Pizzas..."
                  style={{ width: "100%", boxSizing: "border-box", marginTop: 8, fontSize: 13 }}
                />
              )}
            </Field>

            <Field
              label={hasPricedVariants ? "Precio base de venta ($)" : "Precio de venta ($)"}
              hint={hasPricedVariants ? "Respaldo: el cliente ve y paga el tamaño que elija en el Paso 2." : "Precio final que paga el cliente hoy."}
            >
              <input
                type="number"
                value={form.precio || ""}
                onChange={e => setForm(f => ({ ...f, precio: e.target.value }))}
                placeholder="0"
                style={{ width: "100%", boxSizing: "border-box", fontSize: 15, fontWeight: 700 }}
              />
            </Field>
          </div>

          <Field label="Descripción corta (opcional)">
            <input
              value={form.descripcion || ""}
              onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
              placeholder="Ej: Con salsa de tomate casera, jamón cocido, muzzarella gratinada y orégano."
              style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
            />
          </Field>

          {/* Imagen del producto */}
          <Field label="Imagen del producto (opcional)" hint="JPG / PNG / WebP">
            <div style={{ display: "grid", gap: 8 }}>
              <label
                onDragOver={event => event.preventDefault()}
                onDrop={event => { event.preventDefault(); processMenuItemImageFile(event.dataTransfer?.files?.[0]); }}
                style={{ minHeight: 82, display: "grid", placeItems: "center", gap: 4, padding: "12px", boxSizing: "border-box", textAlign: "center", border: "1.5px dashed #9FB7D8", borderRadius: 12, background: "#F7FAFF", color: "#315D99", cursor: "pointer" }}
              >
                <span style={{ fontSize: 13, fontWeight: 800 }}>Arrastrá una foto o tocá para seleccionarla</span>
                <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>La optimizamos automáticamente para que cargue rápido.</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onMenuItemImageFileChange} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
              </label>
              {(itemImageBusy || itemImageProgress > 0) && (
                <div style={{ display: "grid", gap: 5 }}>
                  <div style={{ height: 8, borderRadius: 999, overflow: "hidden", border: "0.5px solid var(--color-border-secondary)", background: "var(--color-background-secondary)" }}>
                    <div style={{ width: `${Math.max(0, Math.min(100, Number(itemImageProgress) || 0))}%`, height: "100%", background: "#1D9E75", transition: "width .18s ease" }} />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                    {itemImageBusy ? `Procesando imagen... ${Math.max(1, Math.min(99, Number(itemImageProgress) || 0))}%` : `${Math.max(0, Math.min(100, Number(itemImageProgress) || 0))}%`}
                  </div>
                </div>
              )}
              {form.imagen && (
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <Btn small onClick={clearMenuItemImage} disabled={itemImageBusy}>Quitar imagen</Btn>
                  {itemImageMsg && <span style={{ fontSize: 12, color: itemImageMsgTone === "error" ? "var(--color-text-danger)" : itemImageMsgTone === "success" ? "#1D9E75" : "var(--color-text-secondary)" }}>{itemImageMsg}</span>}
                </div>
              )}
            </div>
          </Field>

          {/* Disponibilidad y Visibilidad */}
          <section className="merchant-product-questions" aria-label="Opciones opcionales del producto">
            <strong>¿Tu producto necesita algo más?</strong>
            <p>Si tiene un solo precio, ya podés agregarlo. Estas opciones son opcionales y no cambian nada hasta que guardes.</p>
            <button type="button" onClick={() => goToProductEditorStep('venta')}>¿Tiene tamaños o presentaciones? <small>Ej.: chica y grande, unidad y docena.</small></button>
            <button type="button" onClick={() => goToProductEditorStep('avanzado', 'product-quantity-combos')}>¿Querés ofrecer un combo por cantidad? <small>Ej.: 6 o 12 empanadas a un precio especial.</small></button>
            <ContextHelp title="¿Querés que el cliente elija ingredientes o agregados?">
              Usá la guía de este editor o abrí <strong>Composición</strong> en la lista de productos. Ahí podés separar sabores, salsas o extras en apartados. No se mezclan con los tamaños ni con los combos.
            </ContextHelp>
          </section>
          <details className="merchant-product-availability">
            <summary><strong>Disponibilidad y opciones</strong><span>El producto se publica online y para delivery por defecto.</span></summary>
            <div style={{ padding: "12px 14px", borderRadius: 10, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-secondary)", display: "grid", gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--color-text-tertiary)", letterSpacing: 0.4 }}>Disponibilidad en la carta</span>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", userSelect: "none" }}>
                <input type="checkbox" checked={form.disponibleEnApp !== false} onChange={e => setForm(f => ({ ...f, disponibleEnApp: e.target.checked }))} style={{ marginTop: 2, width: 18, height: 18, cursor: "pointer", flexShrink: 0 }} />
                <div style={{ display: "grid", gap: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>Disponible para pedidos online de clientes</span>
                  <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Si lo desactivás, podés cargarlo manualmente en mesas pero no aparece en la web.</span>
                </div>
              </label>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", userSelect: "none" }}>
                <input type="checkbox" checked={form.disponibleParaDelivery !== false} onChange={e => setForm(f => ({ ...f, disponibleParaDelivery: e.target.checked }))} style={{ marginTop: 2, width: 18, height: 18, cursor: "pointer", flexShrink: 0 }} />
                <div style={{ display: "grid", gap: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>Disponible para delivery</span>
                  <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Si lo desactivás, queda disponible únicamente para retiro en local / mesas.</span>
                </div>
              </label>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", userSelect: "none" }}>
                <input type="checkbox" checked={form.menuDelDia === true} onChange={e => setForm(f => ({ ...f, menuDelDia: e.target.checked }))} style={{ marginTop: 2, width: 18, height: 18, cursor: "pointer", flexShrink: 0 }} />
                <div style={{ display: "grid", gap: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>⭐ Destacar como menú del día / sugerencia</span>
                  <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Aparece en la parte superior del menú del cliente y en el filtro rápido del panel.</span>
                </div>
              </label>
              {form.menuDelDia === true && (
                <input
                  value={form.menuDelDiaNota || ""}
                  onChange={e => setForm(f => ({ ...f, menuDelDiaNota: e.target.value }))}
                  placeholder="Nota opcional: incluye bebida, hasta agotar stock..."
                  style={{ width: "100%", boxSizing: "border-box", fontSize: 13, marginTop: 4 }}
                />
              )}
            </div>
            </div>
          </details>
        </div>

        {/* Columna Derecha: Tarjeta en Vivo (Live Preview) */}
        <div style={{ position: isMobile ? "static" : "sticky", top: 10, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--color-text-tertiary)", letterSpacing: 0.4 }}>
            👀 Vista previa para tus clientes
          </div>
          <div id="product-live-preview" style={{ border: "1px solid var(--color-border-secondary)", borderRadius: 14, background: "var(--color-background-primary, #fff)", overflow: "hidden", boxShadow: "0 4px 14px rgba(0,0,0,0.06)", display: "grid" }}>
            <div style={{ width: "100%", height: 160, background: "var(--color-background-secondary)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", position: "relative" }}>
              {form.imagen ? (
                <img src={form.imagen} alt={nombrePreview} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div style={{ textAlign: "center", color: "var(--color-text-tertiary)", fontSize: 12 }}>
                  <span style={{ fontSize: 32, display: "block", marginBottom: 4 }}>📷</span>
                  Sin imagen cargada
                </div>
              )}
              {etiquetaPreview && (
                <span style={{ position: "absolute", top: 8, left: 8, fontSize: 10.5, fontWeight: 800, color: "#FFF", background: "#DC2626", borderRadius: 999, padding: "2px 8px", boxShadow: "0 2px 4px rgba(0,0,0,0.2)" }}>
                  {etiquetaPreview}
                </span>
              )}
            </div>
            <div style={{ padding: "12px 14px", display: "grid", gap: 5 }}>
              <span style={{ fontSize: 10.5, fontWeight: 750, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                {categoriaPreview}
              </span>
              <div style={{ fontSize: 15, fontWeight: 800, color: "var(--color-text-primary)", lineHeight: 1.25 }}>
                {nombrePreview}
              </div>
              {descripcionPreview && (
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {descripcionPreview}
                </div>
              )}
              <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                <div style={{ fontSize: 17, fontWeight: 900, color: "#1D9E75" }}>
                  {precioPreview > 0 ? `$ ${Number(precioPreview).toLocaleString("es-AR")}` : "$ 0"}
                </div>
                {hasPricedVariants && (
                  <span style={{ fontSize: 11, color: "var(--color-text-secondary)", fontStyle: "italic" }}>
                    Desde (variantes)
                  </span>
                )}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--color-text-tertiary)", textAlign: "center", lineHeight: 1.3 }}>
            Se actualiza en tiempo real según los datos ingresados.
          </div>
        </div>
      </div>
    )}

    {/* PASO 2: TAMAÑOS / VARIANTES */}
    {productEditorStep === "venta" && (
      <div style={{ display: "grid", gap: 14 }}>
        {/* Banner explicativo del paso */}
        <div style={{ padding: "12px 14px", borderRadius: 10, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-secondary)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--color-text-primary)" }}>
              ¿Tiene tamaños o presentaciones?
            </div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>
              {(form.variantes || []).length > 0
                ? `Tenés ${(form.variantes || []).length} opciones configuradas para este producto.`
                : "Ideal si ofrecés tamaños (Simple/Doble), porciones (Chica/Grande) o unidades (Lata/Botella)."}
            </div>
          </div>

          {(form.variantes || []).length > 0 && (
            <button
              type="button"
              onClick={() => {
                askConfirm({
                  title: "Volver a producto sin variantes",
                  message: "¿Deseas eliminar las variantes y vender este producto a precio único?",
                  confirmLabel: "Sí, quitar variantes",
                  cancelLabel: "Conservar variantes",
                  onConfirm: () => setForm(f => ({ ...f, variantes: [], tituloUnidades: "" })),
                  danger: true,
                });
              }}
              style={{
                background: "transparent",
                border: "1px solid var(--color-border-secondary)",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 12,
                color: "var(--color-text-secondary)",
                cursor: "pointer",
              }}
            >
              Quitar variantes (precio único)
            </button>
          )}
        </div>

        {/* Estado cuando NO tiene variantes cargadas */}
        {(form.variantes || []).length === 0 ? (
          <div style={{ padding: "26px 20px", borderRadius: 12, background: "var(--color-background-primary, #fff)", border: "1.5px dashed var(--color-border-secondary)", textAlign: "center", display: "grid", gap: 14, placeItems: "center" }}>
            <div style={{ width: 50, height: 50, borderRadius: "50%", background: "#EFF6FF", color: "#2563EB", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>
              🏷️
            </div>
            <div style={{ maxWidth: 460 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: "var(--color-text-primary)", marginBottom: 4 }}>
                Este producto se vende a precio único
              </div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>
                Actualmente cobrará el <strong>precio base de {precioPreview > 0 ? `$ ${Number(precioPreview).toLocaleString("es-AR")}` : "venta"}</strong> configurado en el Paso 1. Si tu producto tiene opciones o tamaños para que el cliente elija, activalas con un clic:
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: 4 }}>
              {[
                { label: "🍔 Hamburguesas (Simple, Doble, Triple)", titleSuggestion: "Tipo de carne", presets: [["Simple", "1"], ["Doble", "2"], ["Triple", "3"]] },
                { label: "🍕 Pizzas (Chica, Grande, Gigante)", titleSuggestion: "Tamaño", presets: [["Chica (4 porc.)", "1"], ["Grande (8 porc.)", "2"], ["Gigante (12 porc.)", "3"]] },
                { label: "🥤 Bebidas (Lata, Botella, 1.5L)", titleSuggestion: "Presentación", presets: [["Lata 354ml", "1"], ["Botella 500ml", "1"], ["Botella 1.5L", "2"]] },
                { label: "🥟 Empanadas (Unidad, 1/2 Doc, Docena)", titleSuggestion: "Cantidad", presets: [["Unidad", "1"], ["Media docena", "6"], ["Docena", "12"]] },
                { label: "☕ Cafetería (Chico, Mediano, Grande)", titleSuggestion: "Tamaño", presets: [["Chico", "1"], ["Mediano", "2"], ["Grande", "3"]] },
              ].map(grp => (
                <button
                  key={grp.label}
                  type="button"
                  onClick={() => loadVariantGroupPreset(grp)}
                  style={{
                    border: "1px solid #BFDBFE",
                    background: "#EFF6FF",
                    color: "#1E40AF",
                    borderRadius: 999,
                    padding: "6px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                  }}
                  title={`Cargar ${grp.label}`}
                >
                  <span>+</span>
                  <span>{grp.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, variantes: [{ nombre: "Opción 1", precio: String(f.precio || ""), grupoCantidad: "" }] }))}
                style={{
                  border: "1px solid var(--color-border-secondary)",
                  background: "var(--color-background-primary, #fff)",
                  color: "var(--color-text-primary)",
                  borderRadius: 999,
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                + Crear opción personalizada
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {/* Título personalizado del selector */}
            <div style={{ display: "grid", gap: 6, padding: "9px 12px", borderRadius: 8, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-secondary)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)" }}>
                  Título del paso en el menú (opcional)
                </label>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>Sugerir:</span>
                  {["Tipo de carne", "Tamaño", "Porción", "Presentación"].map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, tituloUnidades: sug }))}
                      style={{
                        border: form.tituloUnidades === sug ? "1px solid var(--color-primary, #2563EB)" : "0.5px solid var(--color-border-secondary)",
                        background: form.tituloUnidades === sug ? "rgba(37, 99, 235, 0.1)" : "transparent",
                        color: form.tituloUnidades === sug ? "var(--color-primary, #2563EB)" : "var(--color-text-secondary)",
                        borderRadius: 6,
                        padding: "2px 7px",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                      title={`Usar "${sug}"`}
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={form.tituloUnidades || ""}
                onChange={e => setForm(f => ({ ...f, tituloUnidades: e.target.value }))}
                placeholder="Ej: Tipo de carne, Tamaño, Cocción, Presentación..."
                style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
              />
              <span style={{ fontSize: 11, color: "var(--color-text-tertiary)", lineHeight: 1.35 }}>
                Texto que verá el cliente en los pasos y títulos (ej: si ponés "Tipo de carne", dirá <em>"Elegí una opción de tipo de carne"</em>). Si queda vacío, se usará "Tamaño".
              </span>
            </div>

            {/* Presets organizados por rubro */}
            <div style={{ display: "grid", gap: 6, padding: "8px 10px", borderRadius: 8, background: "rgba(0,0,0,0.02)", border: "0.5px dashed var(--color-border-secondary)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--color-text-secondary)" }}>
                  ⚡ Carga rápida por rubro:
                </span>
                <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>
                  Tocá para agregar opciones típicas
                </span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { label: "🍔 Hamburguesas (Simple, Doble, Triple)", titleSuggestion: "Tipo de carne", presets: [["Simple", "1"], ["Doble", "2"], ["Triple", "3"]] },
                  { label: "🍕 Pizzas (Chica, Grande, Gigante)", titleSuggestion: "Tamaño", presets: [["Chica (4 porc.)", "1"], ["Grande (8 porc.)", "2"], ["Gigante (12 porc.)", "3"]] },
                  { label: "🥤 Bebidas (Lata, Botella, 1.5L)", titleSuggestion: "Presentación", presets: [["Lata 354ml", "1"], ["Botella 500ml", "1"], ["Botella 1.5L", "2"]] },
                  { label: "🥟 Empanadas (Unidad, 1/2 Doc, Docena)", titleSuggestion: "Cantidad", presets: [["Unidad", "1"], ["Media docena", "6"], ["Docena", "12"]] },
                  { label: "☕ Cafetería (Chico, Mediano, Grande)", titleSuggestion: "Tamaño", presets: [["Chico", "1"], ["Mediano", "2"], ["Grande", "3"]] },
                ].map(grp => (
                  <button
                    key={grp.label}
                    type="button"
                    onClick={() => loadVariantGroupPreset(grp)}
                    style={{
                      border: "0.5px solid var(--color-border-secondary)",
                      background: "var(--color-background-primary, #fff)",
                      color: "var(--color-text-primary)",
                      borderRadius: 999,
                      padding: "5px 10px",
                      fontSize: 11.5,
                      fontWeight: 650,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                    }}
                    title={`Cargar ${grp.label}`}
                  >
                    <span>+</span>
                    <span>{grp.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Aclaración destacada de precio final */}
            <div style={{ padding: "8px 11px", borderRadius: 8, background: "#EEF6FF", border: "1px solid #BBD8FA", color: "#1E40AF", fontSize: 12, lineHeight: 1.45, display: "flex", gap: 7, alignItems: "flex-start" }}>
              <span style={{ fontSize: 14, flexShrink: 0 }}>💡</span>
              <div>
                <strong>Cada opción tiene su propio precio final:</strong> El cliente paga el valor exacto de la opción que elija. <em>Ejemplo: si la Simple sale $10.000 y la Doble $12.000, colocá $12.000 en la Doble (no pongas la diferencia).</em>
              </div>
            </div>

            {/* Tabla de opciones con encabezado y controles de orden */}
            <div style={{ display: "grid", gap: 6, marginTop: 4 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "0 4px", fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                <span style={{ flex: 1 }}>Opción / Nombre</span>
                <span style={{ width: isMobile ? 95 : 120 }}>Precio final ($)</span>
                {form.grupoVolumen && <span style={{ width: isMobile ? 68 : 88 }}>Equivale a</span>}
                <span style={{ width: 68, textAlign: "center" }}>Acciones</span>
              </div>
              {(form.variantes || []).map((v, i) => {
                const isFirst = i === 0;
                const isLast = i === (form.variantes.length - 1);
                return (
                  <div key={i} style={{ display: "grid", gap: 4, padding: "3px 0", borderBottom: "1px dashed rgba(0,0,0,0.06)" }}>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input
                        value={v.nombre}
                        onChange={e => setForm(f => ({ ...f, variantes: f.variantes.map((x, j) => {
                          if (j !== i) return x;
                          const nextNombre = e.target.value;
                          const sugeridaMitadActual = inferEsMitadDesdeNombre(x.nombre);
                          const sugeridaMitadNueva = inferEsMitadDesdeNombre(nextNombre);
                          const puedeAutocompletarMitad = comercio?.mitadItemRequerido && (x.esMitad == null || x.esMitad === sugeridaMitadActual);
                          if (!f.grupoVolumen) {
                            return {
                              ...x,
                              nombre: nextNombre,
                              ...(puedeAutocompletarMitad ? { esMitad: sugeridaMitadNueva } : {}),
                            };
                          }
                          const actual = Math.floor(Number(x.grupoCantidad || 0));
                          const sugeridaActual = inferGrupoCantidadDesdeNombre(x.nombre);
                          const sugeridaNueva = inferGrupoCantidadDesdeNombre(nextNombre);
                          const puedeAutocompletar = !actual || (sugeridaActual > 0 && actual === sugeridaActual);
                          return {
                            ...x,
                            nombre: nextNombre,
                            ...(puedeAutocompletar ? { grupoCantidad: sugeridaNueva > 0 ? String(sugeridaNueva) : "" } : {}),
                            ...(puedeAutocompletarMitad ? { esMitad: sugeridaMitadNueva } : {}),
                          };
                        }) }))}
                        placeholder="Nombre (ej: Doble, Grande, 1/4 kg)"
                        style={{ flex: 1, minWidth: 0, boxSizing: "border-box", fontSize: 13 }}
                      />
                      <input
                        type="number"
                        value={v.precio}
                        onChange={e => setForm(f => ({ ...f, variantes: f.variantes.map((x, j) => j === i ? { ...x, precio: e.target.value } : x) }))}
                        placeholder="$ 0"
                        title="Precio de venta de esta opción"
                        style={{ width: isMobile ? 95 : 120, boxSizing: "border-box", fontSize: 13 }}
                      />
                      {form.grupoVolumen && (
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={v.grupoCantidad || ""}
                          onChange={e => setForm(f => ({ ...f, variantes: f.variantes.map((x, j) => j === i ? { ...x, grupoCantidad: e.target.value } : x) }))}
                          placeholder="1 u."
                          title="Cuántas unidades del combo suma esta opción (ej: 1, 6, 12)"
                          style={{ width: isMobile ? 68 : 88, boxSizing: "border-box", fontSize: 13 }}
                        />
                      )}
                      <div style={{ display: "flex", gap: 2, alignItems: "center", width: 68, justifyContent: "center", flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => moveVariant(i, -1)}
                          disabled={isFirst}
                          style={{
                            border: "0.5px solid var(--color-border-secondary)",
                            background: "transparent",
                            color: isFirst ? "var(--color-text-tertiary)" : "var(--color-text-secondary)",
                            cursor: isFirst ? "default" : "pointer",
                            borderRadius: 4,
                            width: 22,
                            height: 26,
                            fontSize: 11,
                            padding: 0,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: isFirst ? 0.3 : 1,
                          }}
                          title="Mover arriba"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() => moveVariant(i, 1)}
                          disabled={isLast}
                          style={{
                            border: "0.5px solid var(--color-border-secondary)",
                            background: "transparent",
                            color: isLast ? "var(--color-text-tertiary)" : "var(--color-text-secondary)",
                            cursor: isLast ? "default" : "pointer",
                            borderRadius: 4,
                            width: 22,
                            height: 26,
                            fontSize: 11,
                            padding: 0,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: isLast ? 0.3 : 1,
                          }}
                          title="Mover abajo"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm(f => ({ ...f, variantes: f.variantes.filter((_, j) => j !== i) }))}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--color-text-danger, #DC2626)",
                            fontSize: 15,
                            padding: "2px 4px",
                            fontWeight: 750,
                          }}
                          title="Eliminar opción"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {comercio?.mitadItemRequerido && (
                      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--color-text-tertiary)", cursor: "pointer", userSelect: "none", marginLeft: 4 }}>
                        <input type="checkbox" checked={v.esMitad === true} onChange={e => setForm(f => ({ ...f, variantes: f.variantes.map((x, j) => j === i ? { ...x, esMitad: e.target.checked } : x) }))} />
                        <span>Es mitad</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Alertas de validación */}
            {(variantesSinPrecio.length > 0 || variantesSinNombre.length > 0) && (
              <div role="alert" style={{ padding: "8px 10px", borderRadius: 8, background: "#FFF8E7", border: "1px solid #F0D18A", color: "#815A08", fontSize: 12, lineHeight: 1.4 }}>
                {variantesSinPrecio.length > 0 && `${variantesSinPrecio.length} variante${variantesSinPrecio.length === 1 ? "" : "s"} sin precio. `}
                {variantesSinNombre.length > 0 && `${variantesSinNombre.length} variante${variantesSinNombre.length === 1 ? "" : "s"} sin nombre. `}
                Completalas o eliminá las filas vacías antes de guardar.
              </div>
            )}
            {form.grupoVolumen ? (
              <div style={{ padding: "8px 12px", borderRadius: 8, background: "#F8FAFC", border: "1px solid #E2E8F0", fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.45, display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 15 }}>📦</span>
                <div>
                  <strong>Combo activo ({form.grupoVolumen}):</strong> En <em>"Equivale a"</em> indicás cuántas unidades suma cada variante al combo. <em>Ej: Unidad = 1, Media docena = 6, Docena = 12.</em>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 12px", borderRadius: 8, background: "var(--color-background-secondary)", border: "1px dashed var(--color-border-secondary)", fontSize: 12, color: "var(--color-text-tertiary)", flexWrap: "wrap" }}>
                <span>¿Vendés este producto en combos o docenas combinables?</span>
                <button
                  type="button"
                  onClick={() => goToProductEditorStep("avanzado")}
                  style={{ border: "none", background: "transparent", color: "var(--color-primary, #2563EB)", fontWeight: 600, fontSize: 12, cursor: "pointer", textDecoration: "underline", padding: 0 }}
                >
                  Ver combos por cantidad ➔
                </button>
              </div>
            )}
            {comercio?.mitadItemRequerido && <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>Marcá "Es mitad" en las variantes que deben completarse con otra mitad para cerrar la pizza.</div>}

            {/* Botón para añadir opción manualmente */}
            <div>
              <Btn small onClick={() => setForm(f => ({ ...f, variantes: [...(f.variantes || []), { nombre: "", precio: "", grupoCantidad: "" }] }))}>
                + Agregar otra opción
              </Btn>
            </div>
          </div>
        )}
      </div>
    )}

    {/* PASO 3: PROMOS & OPERATIVA */}
    {productEditorStep === "avanzado" && (
      <div style={{ display: "grid", gap: 16 }}>
        <ContextHelp title="¿Qué diferencia hay entre una oferta y un combo?">Una oferta cambia el precio de este producto. Un combo por cantidad aplica un precio especial cuando el cliente junta cierta cantidad de productos del mismo grupo. Abrir esta pantalla no activa ninguno.</ContextHelp>
        {/* Tarjeta 1: Promoción y Descuento Total */}
        <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: 12, background: "var(--color-background-primary, #fff)", padding: "14px 16px", display: "grid", gap: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 750, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--color-text-tertiary)" }}>
            🏷️ Promoción y Descuentos
          </div>

          <Field label="Etiqueta de promo (opcional)" hint="Ej: 2x1, 20% OFF, Promo. Se muestra como distintivo visual sobre la foto.">
            <input
              value={form.etiqueta || ""}
              onChange={e => setForm(f => ({ ...f, etiqueta: e.target.value.slice(0, 20) }))}
              placeholder="Dejar vacío si no hay promo"
              style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
            />
          </Field>

          {(() => {
            const isOferta = form.enOferta === true || (form.enOferta === undefined && Boolean((form.descuentoPorcentaje && Number(form.descuentoPorcentaje) > 0) || (form.precioOriginal && Number(form.precioOriginal) > 0)));
            const variantesValidas = (form.variantes || []).filter(v => String(v.nombre || "").trim() && normalizeMoney(v.precio) > 0);
            const tieneVariantes = variantesValidas.length > 0;
            const pct = Math.floor(Number(form.descuentoPorcentaje || 0));
            const pctValido = pct > 0 && pct < 100;

            // Precios para producto simple (sin variantes)
            const precioSimple = normalizeMoney(form.precio);
            const precioOriginalSimple = normalizeMoney(form.precioOriginal);
            const precioHabitualSimple = precioOriginalSimple > 0 ? precioOriginalSimple : precioSimple;
            const precioConDescuentoSimple = pctValido && precioHabitualSimple > 0
              ? Math.round(precioHabitualSimple * (1 - pct / 100))
              : (precioSimple > 0 ? precioSimple : 0);

            return (
              <div
                style={{
                  border: isOferta ? "1.5px solid var(--color-primary, #2563EB)" : "0.5px solid var(--color-border-secondary)",
                  borderRadius: 10,
                  background: isOferta ? "rgba(37, 99, 235, 0.03)" : "var(--color-background-secondary)",
                  padding: "12px 14px",
                  display: "grid",
                  gap: 12,
                  transition: "border-color .2s, background .2s",
                }}
              >
                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", userSelect: "none" }}>
                  <input
                    type="checkbox"
                    checked={isOferta}
                    onChange={e => {
                      const checked = e.target.checked;
                      setForm(f => {
                        if (!checked) {
                          const pOrig = normalizeMoney(f.precioOriginal);
                          return {
                            ...f,
                            enOferta: false,
                            descuentoPorcentaje: "",
                            precioOriginal: "",
                            precio: (!tieneVariantes && pOrig > 0) ? String(pOrig) : f.precio,
                          };
                        }
                        const currentPct = Math.floor(Number(f.descuentoPorcentaje || 0));
                        const nextPct = currentPct > 0 ? currentPct : 20;
                        const pActual = normalizeMoney(f.precio);
                        return {
                          ...f,
                          enOferta: true,
                          descuentoPorcentaje: String(nextPct),
                          precioOriginal: (!tieneVariantes && pActual > 0) ? String(pActual) : (f.precioOriginal || ""),
                          precio: (!tieneVariantes && pActual > 0) ? String(Math.round(pActual * (1 - nextPct / 100))) : f.precio,
                        };
                      });
                    }}
                    style={{ width: 18, height: 18, marginTop: 2, cursor: "pointer", flexShrink: 0 }}
                  />
                  <div style={{ display: "grid", gap: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--color-text-primary)" }}>
                      🏷️ Activar precio de oferta / descuento
                    </span>
                    <span style={{ fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.35 }}>
                      {tieneVariantes
                        ? "Aplica un porcentaje de descuento total a todas las variantes y tamaños automáticamente."
                        : "Calcula el precio rebajado y muestra el precio anterior tachado en el menú."}
                    </span>
                  </div>
                </label>

                {isOferta && (
                  <div style={{ display: "grid", gap: 14, paddingTop: 10, borderTop: "1px dashed var(--color-border-secondary)" }}>
                    {/* Selector de Porcentaje */}
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)", marginBottom: 6 }}>
                        Porcentaje de descuento (%):
                      </label>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        {[10, 15, 20, 25, 30, 40, 50].map((presetPct) => {
                          const isSelected = pct === presetPct;
                          return (
                            <button
                              key={presetPct}
                              type="button"
                              onClick={() => {
                                setForm(f => {
                                  const nextPct = presetPct;
                                  const pOrig = normalizeMoney(f.precioOriginal) || normalizeMoney(f.precio);
                                  return {
                                    ...f,
                                    descuentoPorcentaje: String(nextPct),
                                    ...((!tieneVariantes && pOrig > 0) ? {
                                      precioOriginal: String(pOrig),
                                      precio: String(Math.round(pOrig * (1 - nextPct / 100))),
                                    } : {}),
                                  };
                                });
                              }}
                              style={{
                                padding: "4px 10px",
                                borderRadius: 8,
                                border: isSelected ? "1.5px solid #2563EB" : "1px solid var(--color-border-secondary)",
                                background: isSelected ? "#2563EB" : "var(--color-background-primary, #fff)",
                                color: isSelected ? "#fff" : "var(--color-text-primary)",
                                fontWeight: 700,
                                fontSize: 12,
                                cursor: "pointer",
                                transition: "all .15s ease",
                              }}
                            >
                              {presetPct}% OFF
                            </button>
                          );
                        })}
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 4, marginLeft: "auto" }}>
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={form.descuentoPorcentaje || ""}
                            onChange={e => {
                              const val = e.target.value;
                              const num = Math.floor(Number(val));
                              setForm(f => {
                                const pOrig = normalizeMoney(f.precioOriginal) || normalizeMoney(f.precio);
                                return {
                                  ...f,
                                  descuentoPorcentaje: val,
                                  ...((!tieneVariantes && pOrig > 0 && num > 0 && num < 100) ? {
                                    precioOriginal: String(pOrig),
                                    precio: String(Math.round(pOrig * (1 - num / 100))),
                                  } : {}),
                                };
                              });
                            }}
                            placeholder="Otro"
                            style={{ width: 68, fontSize: 13, textAlign: "center", boxSizing: "border-box" }}
                          />
                          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--color-text-secondary)" }}>%</span>
                        </div>
                      </div>
                    </div>

                    {/* Vista previa en tiempo real */}
                    {pctValido && (
                      <div
                        style={{
                          padding: "12px 14px",
                          borderRadius: 10,
                          background: "var(--color-background-primary, #fff)",
                          border: "1px solid #BFDBFE",
                          display: "grid",
                          gap: 8,
                          boxShadow: "0 1px 3px rgba(37, 99, 235, 0.06)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#1D4ED8", letterSpacing: 0.4 }}>
                            👀 Vista previa de precios para tus clientes:
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 800, background: "#DC2626", color: "#FFF", padding: "2px 8px", borderRadius: 999 }}>
                            {pct}% OFF
                          </span>
                        </div>

                        {tieneVariantes ? (
                          <div style={{ display: "grid", gap: 6 }}>
                            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 2 }}>
                              El <strong>{pct}% de descuento</strong> se aplicará a todas las opciones del producto:
                            </div>
                            <div style={{ display: "grid", gap: 4, background: "var(--color-background-secondary)", padding: 8, borderRadius: 8 }}>
                              {variantesValidas.map((v, idx) => {
                                const pReg = normalizeMoney(v.precio);
                                const pDesc = Math.round(pReg * (1 - pct / 100));
                                return (
                                  <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5 }}>
                                    <span style={{ fontWeight: 600, color: "var(--color-text-primary)" }}>{v.nombre}</span>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                      <del style={{ color: "var(--color-text-tertiary)" }}>$ {pReg.toLocaleString("es-AR")}</del>
                                      <strong style={{ color: "#1D9E75", fontSize: 13 }}>$ {pDesc.toLocaleString("es-AR")}</strong>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          precioHabitualSimple > 0 ? (
                            <div style={{ display: "grid", gap: 4 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                <span style={{ fontSize: 14, textDecoration: "line-through", color: "var(--color-text-tertiary)" }}>
                                  $ {precioHabitualSimple.toLocaleString("es-AR")}
                                </span>
                                <span style={{ fontSize: 18, fontWeight: 800, color: "#1D9E75" }}>
                                  $ {precioConDescuentoSimple.toLocaleString("es-AR")}
                                </span>
                              </div>
                              <div style={{ fontSize: 12, color: "#166534", fontWeight: 500 }}>
                                🎉 Tu cliente ahorra <strong>$ {(precioHabitualSimple - precioConDescuentoSimple).toLocaleString("es-AR")}</strong> ({pct}% de descuento).
                              </div>
                            </div>
                          ) : (
                            <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
                              Cargá el precio del producto en el Paso 1 (Básico) para ver el cálculo.
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Tarjeta 2: Sector de Comanda */}
        <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: 12, background: "var(--color-background-primary, #fff)", padding: "14px 16px", display: "grid", gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 750, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--color-text-tertiary)" }}>
            🍳 Sector de Comanda e Impresión
          </div>
          <Field label="Sector operativo" hint="Define a qué estación o impresora de comanda se envía este producto.">
            <select value={normalizeMenuSector(form.sector)} onChange={e => setForm(f => ({ ...f, sector: e.target.value }))} style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}>
              {MENU_SECTORES.map((sector) => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
            </select>
          </Field>
        </div>

        {/* Tarjeta 3: Horarios Específicos */}
        <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: 12, background: "var(--color-background-primary, #fff)", padding: "14px 16px", display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 12, fontWeight: 750, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--color-text-tertiary)" }}>
              🕒 Horario para este producto (opcional)
            </div>
            <button
              type="button"
              onClick={() => setForm(f => ({ ...f, horarios: [...(f.horarios || []), { dia: "", closed: false, allDay: false, openTime: "08:00", closeTime: "21:00" }] }))}
              style={{ fontSize: 12, padding: "3px 10px", borderRadius: R.sm, border: "0.5px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", color: "var(--color-text-primary)", fontWeight: 600 }}
            >
              + Agregar horario
            </button>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {(form.horarios || []).map((h, i) => (
              <div key={i} style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap", padding: "6px 0", borderBottom: "1px dashed rgba(0,0,0,0.05)" }}>
                <select value={h.dia || ""} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, dia: e.target.value } : x) }))} style={{ flex: isMobile ? "1 1 100%" : "1 1 180px", minWidth: isMobile ? "100%" : "160px", fontSize: 13, boxSizing: "border-box" }}>
                  <option value="">Seleccionar día</option>
                  {HORARIO_DIA_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap", flex: "0 0 auto" }}>
                  <input type="checkbox" checked={h.closed === true} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, closed: e.target.checked, allDay: e.target.checked ? false : (x.allDay === true) } : x) }))} />
                  Cerrado
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap", flex: "0 0 auto" }}>
                  <input type="checkbox" checked={h.allDay === true} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, allDay: e.target.checked, closed: e.target.checked ? false : (x.closed === true) } : x) }))} />
                  24 Horas
                </label>
                <input type="time" value={h.openTime || ""} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, openTime: e.target.value } : x) }))} disabled={h.closed === true || h.allDay === true} style={{ flex: isMobile ? "1 1 calc(50% - 8px)" : "1 1 110px", minWidth: isMobile ? 0 : "104px", fontSize: 13, opacity: (h.closed === true || h.allDay === true) ? 0.6 : 1, boxSizing: "border-box" }} />
                <input type="time" value={h.closeTime || ""} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, closeTime: e.target.value } : x) }))} disabled={h.closed === true || h.allDay === true} style={{ flex: isMobile ? "1 1 calc(50% - 8px)" : "1 1 110px", minWidth: isMobile ? 0 : "104px", fontSize: 13, opacity: (h.closed === true || h.allDay === true) ? 0.6 : 1, boxSizing: "border-box" }} />
                <div style={{ marginLeft: "auto", flex: "0 0 auto" }}>
                  <IconBtn danger title="Eliminar horario" onClick={() => setForm(f => ({ ...f, horarios: (f.horarios || []).filter((_, j) => j !== i) }))}>x</IconBtn>
                </div>
              </div>
            ))}
            {(form.horarios || []).length === 0 && (
              <p style={{ fontSize: 13, color: "var(--color-text-tertiary)", margin: 0 }}>
                Sin horario propio. Se vende durante todo el horario de atención del local.
              </p>
            )}
          </div>
          {horariosCheck.errors.length > 0 && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>{horariosCheck.errors[0]}</div>}
        </div>

        {/* Tarjeta 4: Grupo por Volumen y Escalas (Combos y Docenas) */}
        <div id="product-quantity-combos" style={{ scrollMarginTop: 100, border: "1px solid var(--color-border-secondary)", borderRadius: 12, background: "var(--color-background-primary, #fff)", padding: "16px", display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 750, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--color-text-tertiary)" }}>
                📦 Combos por cantidad (docenas y packs)
              </div>
              <div style={{ fontSize: 12.5, color: "var(--color-text-tertiary)", marginTop: 2, lineHeight: 1.4 }}>
                Permite que tus clientes combinen distintos sabores o productos de este grupo y obtengan precio especial automáticamente en el carrito.
              </div>
            </div>
            {form.grupoVolumen && (
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, grupoVolumen: "", escalaVolumen: [] }))}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#DC2626",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  textDecoration: "underline",
                  padding: 0,
                }}
              >
                Desactivar combo
              </button>
            )}
          </div>

          {!form.grupoVolumen ? (
            /* Estado Inactivo: invitación y grupos existentes */
            <div style={{ padding: "14px 16px", borderRadius: 10, background: "var(--color-background-secondary)", border: "1px dashed var(--color-border-secondary)", display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>¿Este producto forma parte de un combo o promo por cantidad?</div>
                  <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginTop: 2 }}>Ej: empanadas de diferentes gustos que suman para precio de docena, cervezas en pack, etc.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = existingGruposVolumen[0]?.nombre || "empanadas";
                    const targetEscalas = existingGruposVolumen[0]?.escalas || [];
                    setForm(f => ({
                      ...f,
                      grupoVolumen: target,
                      escalaVolumen: targetEscalas.length > 0 ? targetEscalas.map(e => ({ desde: String(e.desde), precioPorUnidad: String(e.precioPorUnidad || ""), precioTotal: String(e.precioTotal || "") })) : [],
                      variantes: completarGrupoCantidadVariantes(f.variantes || []),
                    }));
                  }}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border-primary)",
                    background: "#fff",
                    color: "var(--color-primary, #2563EB)",
                    fontWeight: 700,
                    fontSize: 12.5,
                    cursor: "pointer",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  }}
                >
                  + Activar venta por volumen
                </button>
              </div>

              {existingGruposVolumen.length > 0 && (
                <div style={{ marginTop: 4, paddingTop: 10, borderTop: "1px dashed var(--color-border-secondary)" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", textTransform: "uppercase", marginBottom: 6 }}>
                    O sumalo directo a un grupo existente de tu menú:
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {existingGruposVolumen.map(grp => (
                      <button
                        key={grp.nombre}
                        type="button"
                        onClick={() => {
                          setForm(f => ({
                            ...f,
                            grupoVolumen: grp.nombre,
                            escalaVolumen: grp.escalas.length > 0 ? grp.escalas.map(e => ({ desde: String(e.desde), precioPorUnidad: String(e.precioPorUnidad || ""), precioTotal: String(e.precioTotal || "") })) : (f.escalaVolumen || []),
                            variantes: completarGrupoCantidadVariantes(f.variantes || []),
                          }));
                        }}
                        style={{
                          padding: "5px 11px",
                          borderRadius: 20,
                          border: "1px solid var(--color-border-secondary)",
                          background: "#fff",
                          color: "var(--color-text-primary)",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <span>📦</span>
                        <strong>{grp.nombre}</strong>
                        <span style={{ color: "var(--color-text-tertiary)", fontSize: 11 }}>({grp.count} {grp.count === 1 ? "producto" : "productos"})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Estado Activo */
            <div style={{ display: "grid", gap: 14 }}>
              {/* Selector y nombre del grupo */}
              <div style={{ display: "grid", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)" }}>
                  1. Nombre del grupo de productos
                </div>
                {existingGruposVolumen.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: "var(--color-text-tertiary)", fontWeight: 600 }}>Grupos en tu menú:</span>
                    {existingGruposVolumen.map(grp => {
                      const isSel = String(form.grupoVolumen || "").trim().toLowerCase() === grp.nombre;
                      return (
                        <button
                          key={grp.nombre}
                          type="button"
                          onClick={() => {
                            setForm(f => ({
                              ...f,
                              grupoVolumen: grp.nombre,
                              escalaVolumen: (f.escalaVolumen || []).length === 0 && grp.escalas.length > 0
                                ? grp.escalas.map(e => ({ desde: String(e.desde), precioPorUnidad: String(e.precioPorUnidad || ""), precioTotal: String(e.precioTotal || "") }))
                                : (f.escalaVolumen || []),
                              variantes: completarGrupoCantidadVariantes(f.variantes || []),
                            }));
                          }}
                          style={{
                            padding: "4px 10px",
                            borderRadius: 16,
                            border: isSel ? "1.5px solid var(--color-primary, #2563EB)" : "1px solid var(--color-border-secondary)",
                            background: isSel ? "#EFF6FF" : "var(--color-background-secondary)",
                            color: isSel ? "#1D4ED8" : "var(--color-text-primary)",
                            fontSize: 11.5,
                            fontWeight: isSel ? 700 : 500,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <span>{isSel ? "✓" : "•"}</span>
                          <span>{grp.nombre}</span>
                          <span style={{ fontSize: 10.5, opacity: 0.75 }}>({grp.count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <input
                  value={form.grupoVolumen || ""}
                  onChange={e => {
                    const next = e.target.value;
                    setForm(f => ({
                      ...f,
                      grupoVolumen: next,
                      variantes: String(next).trim() ? completarGrupoCantidadVariantes(f.variantes || []) : (f.variantes || []),
                    }));
                  }}
                  placeholder="Ej: empanadas, cervezas, medialunas"
                  style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
                />
                <div style={{ fontSize: 11.5, color: "var(--color-text-tertiary)" }}>
                  Todos los productos que compartan este mismo nombre sumarán unidades juntas en el carrito del cliente para aplicar el precio combo.
                </div>
              </div>

              {/* Banner si el grupo ya tiene escalas configuradas en otros productos */}
              {(() => {
                const grpMatch = existingGruposVolumen.find(g => g.nombre === String(form.grupoVolumen || "").trim().toLowerCase());
                if (!grpMatch || grpMatch.escalas.length === 0) return null;
                const tieneEscalasActuales = (form.escalaVolumen || []).length > 0;
                if (tieneEscalasActuales) return null;
                return (
                  <div style={{ padding: "10px 12px", borderRadius: 8, background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#166534", fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <strong>✨ Este grupo ya tiene promos en otros productos:</strong>{" "}
                      {grpMatch.escalas.map(e => `${e.desde} u. por $ ${Number(e.precioTotal).toLocaleString("es-AR")}`).join(" · ")}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setForm(f => ({
                          ...f,
                          escalaVolumen: grpMatch.escalas.map(e => ({ desde: String(e.desde), precioPorUnidad: String(e.precioPorUnidad || ""), precioTotal: String(e.precioTotal || "") })),
                        }));
                      }}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        border: "1px solid #16A34A",
                        background: "#fff",
                        color: "#16A34A",
                        fontWeight: 700,
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      Copiar estas escalas
                    </button>
                  </div>
                );
              })()}

              {/* Presets Rápidos de Escalas */}
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)" }}>
                  2. Plantillas rápidas de combos
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {PRESETS_ESCALAS_VOLUMEN.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyEscalaPreset(preset)}
                      style={{
                        padding: "6px 11px",
                        borderRadius: 8,
                        border: "1px solid var(--color-border-secondary)",
                        background: "var(--color-background-secondary)",
                        color: "var(--color-text-primary)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <span>+</span>
                      <span>{preset.label}</span>
                      <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>({preset.hint})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Lista de Escalas de Precio */}
              <div style={{ display: "grid", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)" }}>
                  3. Reglas de precio por cantidad
                </div>
                {(form.escalaVolumen || []).length === 0 ? (
                  <div style={{ padding: "12px", borderRadius: 8, background: "var(--color-background-secondary)", border: "1px dashed var(--color-border-secondary)", textAlign: "center", fontSize: 12, color: "var(--color-text-tertiary)" }}>
                    Todavía no configuraste combos. Elegí un ejemplo de arriba o agregá una cantidad y su precio total.
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {(form.escalaVolumen || []).map((e, i) => {
                      const stats = getEscalaStats(e);
                      return (
                        <div key={i} style={{ border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", padding: isMobile ? "10px" : "12px 14px", borderRadius: 10, display: "grid", gap: 8 }}>
                          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "110px minmax(0, 1fr) auto", gap: 10, alignItems: "end" }}>
                            <div>
                              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", textTransform: "uppercase", marginBottom: 4 }}>
                                Llevando
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                <input
                                  type="number"
                                  min="2"
                                  step="1"
                                  value={e.desde}
                                  onChange={ev => setForm(f => ({ ...f, escalaVolumen: f.escalaVolumen.map((x, j) => j === i ? { ...x, desde: ev.target.value } : x) }))}
                                  placeholder="12"
                                  style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
                                />
                                <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>u.</span>
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", textTransform: "uppercase", marginBottom: 4 }}>
                                Precio total del combo ($)
                              </div>
                              <input
                                type="number"
                                min="0"
                                value={e.precioTotal}
                                onChange={ev => setForm(f => ({ ...f, escalaVolumen: f.escalaVolumen.map((x, j) => j === i ? { ...x, precioTotal: ev.target.value } : x) }))}
                                placeholder="Ej: 25000"
                                style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setForm(f => ({ ...f, escalaVolumen: f.escalaVolumen.filter((_, j) => j !== i) }))}
                              style={{ height: 36, minWidth: 36, padding: "0 8px", border: "0.5px solid #E5A4A4", background: "#FFF4F4", color: "#B63A3A", cursor: "pointer", fontSize: 16, lineHeight: 1, borderRadius: 8 }}
                              title="Eliminar escala"
                            >
                              ✕
                            </button>
                          </div>

                          {/* Barra de métricas calculadas en tiempo real */}
                          {stats && stats.desde > 0 && stats.precioTotal > 0 && (
                            <div style={{ fontSize: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "6px 8px", borderRadius: 6, background: "rgba(255,255,255,.7)", border: "1px solid rgba(0,0,0,0.04)" }}>
                              <span style={{ fontWeight: 600, color: "var(--color-text-primary)" }}>
                                💡 Equivale a $ {stats.precioUnitario.toLocaleString("es-AR", { maximumFractionDigits: 2 })} c/u
                              </span>
                              {stats.precioNormal > 0 && (
                                <span style={{ color: "var(--color-text-tertiary)" }}>
                                  (Sin combo: $ {stats.precioNormal.toLocaleString("es-AR")})
                                </span>
                              )}
                              {stats.ahorro > 0 && (
                                <span style={{ background: "#DCFCE7", color: "#15803D", padding: "1px 6px", borderRadius: 12, fontSize: 11, fontWeight: 700 }}>
                                  Ahorra $ {stats.ahorro.toLocaleString("es-AR")} ({stats.ahorroPct}% OFF)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, escalaVolumen: [...(f.escalaVolumen || []), { desde: "", precioPorUnidad: "", precioTotal: "" }] }))}
                  style={{
                    width: "100%",
                    minHeight: 38,
                    border: "0.5px dashed var(--color-border-secondary)",
                    background: "var(--color-background-secondary)",
                    color: "var(--color-text-primary)",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    borderRadius: 8,
                  }}
                >
                  + Agregar otro combo
                </button>
              </div>

              {/* Simulador Explicativo */}
              <div style={{ padding: "10px 14px", borderRadius: 10, background: "#EEF6FF", border: "1px solid #BFDBFE", color: "#1E40AF", fontSize: 12, lineHeight: 1.45, display: "flex", gap: 8, alignItems: "flex-start" }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>💡</span>
                <div>
                  <strong>¿Cómo calcula el carrito de tus clientes?</strong>
                  <div style={{ marginTop: 2, color: "#1E3A8A" }}>
                    Tus clientes pueden sumar cualquier producto del grupo <strong>"{form.grupoVolumen}"</strong> (incluso de sabores distintos). Al llegar a la cantidad definida, el carrito aplica el precio especial de forma automática.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* PIE DE NAVEGACIÓN Y GUARDADO EXPRESS */}
    <div style={{
      position: "sticky",
      bottom: isMobile ? 0 : -20,
      zIndex: 3,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      margin: isMobile ? "8px -16px 0" : "8px -22px -20px",
      padding: isMobile ? "12px 16px calc(12px + env(safe-area-inset-bottom))" : "14px 22px 20px",
      borderTop: "1px solid var(--color-border-tertiary)",
      background: "rgba(255,255,255,.98)",
      boxShadow: "0 -8px 24px rgba(18,34,68,.08)",
      backdropFilter: "blur(8px)",
    }}>
      {/* Lado izquierdo: Cancelar o Volver */}
      <div>
        {productEditorStep === "basico" ? (
          <Btn ghost onClick={closeProductEditor}>Cancelar</Btn>
        ) : (
          <Btn ghost onClick={() => goToProductEditorStep(productEditorStep === "avanzado" ? "venta" : "basico")}>
            ◀ Volver
          </Btn>
        )}
      </div>

      {/* Lado derecho: Siguiente, Guardar y Guardar otro */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
        {!isEdit && !isMobile && (
          <Btn disabled={itemImageBusy} onClick={() => saveProduct({ keepOpen: true })}>
            Guardar y crear otro
          </Btn>
        )}

        {productEditorStep !== "avanzado" && (
          <Btn onClick={() => goToProductEditorStep(productEditorStep === "basico" ? "venta" : "avanzado")}>
            {productEditorStep === "basico" ? "Variantes →" : "Promos →"}
          </Btn>
        )}

        <Btn primary disabled={itemImageBusy} onClick={() => saveProduct()}>
          {isEdit ? "Guardar cambios" : "Agregar producto"}
        </Btn>
      </div>
    </div>
  </Modal>;

}
