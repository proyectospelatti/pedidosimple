import { useEffect, useRef, useState, useMemo } from "react";
import { STATUS, SOCIAL, GRADIENTS, MENU_FONTS } from "../ui/colors";
import { isMenuItemAvailableNow } from "../lib/itemAvailability";
import { validatePublicCuponBySlug } from "../lib/db";

export default function VistaCliente({
  comercio,
  onBack,
  onNuevoPedido,
  onRatePedido,
  onCheckMercadoPagoConfig,
  onCreateMercadoPagoCheckout,
  onOpenTracking,
  lastTrackingPedidoId = null,
  hideBack = false,
  backLabel = "Volver",
  orderBackendReady = true,
  pedidos = [],
  ui,
  utils,
}) {
  const { Btn, Chip, Dot, Divider, Checkbox, Field, ContactoClientePanel, HorarioStatus, notify, S, R } = ui;
  const { normalizeText, sanitizeHorarios, formatHorarioDisplay, isAbierto, getHorarioHoy, getHorarioHoyDisplay, parsePositiveInt, getWhatsAppComprobanteUrl } = utils;
  const formatHorarioHoy = (hoyValue) => {
    if (typeof getHorarioHoyDisplay === "function") return getHorarioHoyDisplay(hoyValue);
    if (hoyValue?.franja?.hora) return formatHorarioDisplay(hoyValue.franja.hora);
    return "";
  };
  const getVersionedImageSrc = (url, version) => {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (raw.startsWith("data:")) return raw;
    if (version == null || version === "") return raw;
    return `${raw}${raw.includes("?") ? "&" : "?"}v=${encodeURIComponent(String(version))}`;
  };
  const getIngredienteExtra = (ing) => {
    const parsed = Number(ing?.extra || 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100) / 100;
  };
  const formatMoney = (value) => Number(value || 0).toLocaleString("es-AR");
  const normalizeCuponCode = (value) => String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  const formatIngredienteTexto = (ing) => {
    const nombre = String(ing?.nombre || "").trim();
    const extra = getIngredienteExtra(ing);
    if (!nombre) return "";
    if (extra <= 0) return nombre;
    return `${nombre} (+$ ${formatMoney(extra)})`;
  };
  const getIngredientesQuitados = (item, selectionMap = {}) => {
    const ingredientes = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
    return ingredientes
      .filter((ingrediente) => (
        ingrediente?.removable !== false
        && ingrediente?.on !== false
        && selectionMap[ingrediente.id] === false
      ))
      .map((ingrediente, index) => ({
        id: ingrediente?.id ?? index + 1,
        nombre: String(ingrediente?.nombre || "").trim(),
      }))
      .filter((ingrediente) => ingrediente.nombre);
  };
  const getPedidoTrackingKey = (pedido) => String(pedido?.trackingToken || pedido?.tracking_token || pedido?.id || "").trim();
  const normalizeCalificacion = (value) => {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
    return parsed;
  };
  const isMenuItemAvailableInApp = (item) => isMenuItemAvailableNow(item, { requireOnline: true });
  const getItemUnidadesActivas = (item) => {
    const unidades = Array.isArray(item?.unidades) ? item.unidades : [];
    return unidades
      .map((u, index) => {
        const precio = Number(u?.precio || 0);
        const grupoCantidad = Math.floor(Number(u?.grupoCantidad || u?.cantidad || 0));
        return {
          id: Number(u?.id) || index + 1,
          nombre: String(u?.nombre || "").trim(),
          precio: Number.isFinite(precio) && precio > 0 ? Math.round(precio) : 0,
          ...(Number.isFinite(grupoCantidad) && grupoCantidad > 0 ? { grupoCantidad } : {}),
          esMitad: u?.esMitad === true,
          on: u?.on !== false,
        };
      })
      .filter((u) => u.on !== false && u.nombre && u.precio > 0);
  };
  const getItemPrecioBase = (item, unidadSel = null) => {
    if (unidadSel?.precio) return Number(unidadSel.precio || 0);
    const unidades = getItemUnidadesActivas(item);
    if (unidades.length > 0) return Number(unidades[0].precio || 0);
    return Number(item?.precio || 0);
  };
  const getItemPrecioResumen = (item) => {
    const unidades = getItemUnidadesActivas(item);
    if (unidades.length === 0) return `$ ${formatMoney(item?.precio || 0)}`;
    return unidades.map((u) => `${u.nombre}: $ ${formatMoney(u.precio)}`).join("  ·  ");
  };

  const inferirCantidadGrupoDesdeNombre = (nombre) => {
    const texto = normalizeText(nombre || "");
    if (!texto) return 1;
    if (texto.includes("media docena") || texto.includes("1/2 docena") || texto.includes("half dozen")) return 6;
    if (texto.includes("docena")) return 12;
    const patrones = [
      /(?:^|\s)x\s*(\d+)(?:\s|$)/,
      /(?:^|\s)(\d+)\s*(?:u|ud|uds|unidad|unidades|pieza|piezas|items?)(?:\s|$)/,
    ];
    for (const patron of patrones) {
      const match = texto.match(patron);
      const cantidad = Number(match?.[1] || 0);
      if (Number.isFinite(cantidad) && cantidad > 0) return Math.floor(cantidad);
    }
    return 1;
  };
  const getCantidadGrupoPorItem = (item) => {
    const cantidadExpl = Number(item?.grupoCantidad || item?.unidad?.grupoCantidad || item?.unidad?.cantidad || 0);
    if (Number.isFinite(cantidadExpl) && cantidadExpl > 0) return Math.floor(cantidadExpl);
    return inferirCantidadGrupoDesdeNombre(item?.unidad?.nombre || item?.nombre || "");
  };
  const esVarianteMitad = (unidad) => {
    if (unidad?.esMitad === true) return true;
    const texto = normalizeText(unidad?.nombre || "");
    return texto === "media" || texto.includes("mitad") || texto.includes("1/2");
  };
  const expandirComponentesGrupo = (items) => {
    const componentes = [];
    items.forEach((item) => {
      const costo = Number(item?.precio || 0);
      const cantidadLineas = Math.max(0, Math.floor(Number(item?.qty || 0)));
      const unidadesGrupo = getCantidadGrupoPorItem(item);
      if (!Number.isFinite(costo) || costo <= 0 || cantidadLineas <= 0 || unidadesGrupo <= 0) return;
      for (let i = 0; i < cantidadLineas; i += 1) {
        componentes.push({ unidades: unidadesGrupo, costo });
      }
    });
    return componentes;
  };
  const normalizeEscalasVolumen = (escalas) => {
    if (!Array.isArray(escalas)) return [];
    const unique = new Map();
    escalas.forEach((escala) => {
      const desde = Math.floor(Number(escala?.desde || 0));
      const precioPorUnidad = Number(escala?.precioPorUnidad || 0);
      const precioTotal = Number(escala?.precioTotal || 0);
      const precioPorUnidadValido = Number.isFinite(precioPorUnidad) && precioPorUnidad > 0 ? Math.round(precioPorUnidad * 100) / 100 : 0;
      const precioTotalValido = Number.isFinite(precioTotal) && precioTotal > 0 ? Math.round(precioTotal * 100) / 100 : 0;
      if (!Number.isFinite(desde) || desde <= 0) return;
      if (precioPorUnidadValido <= 0 && precioTotalValido <= 0) return;
      const normalizada = {
        desde,
        ...(precioPorUnidadValido > 0 ? { precioPorUnidad: precioPorUnidadValido } : {}),
        ...(precioTotalValido > 0 ? { precioTotal: precioTotalValido } : {}),
      };
      const key = `${normalizada.desde}|${normalizada.precioPorUnidad || ""}|${normalizada.precioTotal || ""}`;
      if (!unique.has(key)) unique.set(key, normalizada);
    });
    return Array.from(unique.values()).sort((a, b) => b.desde - a.desde);
  };
  const getEscalaCostoCombo = (escala) => {
    if (!escala) return 0;
    const precioTotal = Number(escala.precioTotal || 0);
    if (Number.isFinite(precioTotal) && precioTotal > 0) return precioTotal;
    const precioPorUnidad = Number(escala.precioPorUnidad || 0);
    if (!Number.isFinite(precioPorUnidad) || precioPorUnidad <= 0) return 0;
    const desde = Number(escala.desde || 0);
    if (!Number.isFinite(desde) || desde <= 0) return 0;
    return precioPorUnidad * desde;
  };
  const getEscalaLabel = (escala) => {
    const cantidad = Number(escala?.desde || 0);
    if (!Number.isFinite(cantidad) || cantidad <= 0) return "combo";
    if (cantidad === 6) return "media docena";
    if (cantidad === 12) return "docena";
    return `${cantidad} unidades`;
  };
  const getEscalaTexto = (escala) => {
    if (!escala) return "";
    const precioTotal = Number(escala?.precioTotal || 0);
    if (Number.isFinite(precioTotal) && precioTotal > 0) {
      return `${getEscalaLabel(escala)} por $ ${formatMoney(precioTotal)}`;
    }
    return `${getEscalaLabel(escala)} a $ ${formatMoney(escala?.precioPorUnidad || 0)} c/u`;
  };
  const getEscalasCompactasTexto = (escalas) => normalizeEscalasVolumen(escalas).map((escala) => {
    const desde = Number(escala?.desde || 0);
    const precioTotal = Number(escala?.precioTotal || 0);
    if (desde > 0 && precioTotal > 0) return `${desde} x $${formatMoney(precioTotal)}`;
    if (desde > 0 && Number(escala?.precioPorUnidad || 0) > 0) return `${desde} x $${formatMoney(escala.precioPorUnidad)}`;
    return getEscalaTexto(escala);
  }).join(" · ");
  const calcularTotalGrupoConEscalaPorUnidad = (items, escalas) => {
    const totalUnidades = items.reduce((a, c) => a + (getCantidadGrupoPorItem(c) * Math.max(0, Number(c.qty || 0))), 0);
    const escalaAplicable = escalas.find((e) => totalUnidades >= e.desde && Number(e.precioPorUnidad) > 0);
    if (!escalaAplicable) return items.reduce((a, c) => a + c.precio * c.qty, 0);
    return totalUnidades * escalaAplicable.precioPorUnidad;
  };
  const calcularTotalGrupoConCombos = (items, escalas) => {
    const componentes = expandirComponentesGrupo(items);
    if (componentes.length === 0) return 0;
    const packs = escalas
      .map((escala) => ({ size: Number(escala.desde || 0), cost: getEscalaCostoCombo(escala) }))
      .filter((pack) => Number.isFinite(pack.size) && pack.size > 0 && Number.isFinite(pack.cost) && pack.cost > 0);
    const totalUnidades = componentes.reduce((acc, componente) => acc + componente.unidades, 0);
    const baseTotal = componentes.reduce((acc, componente) => acc + componente.costo, 0);
    if (packs.length === 0 || totalUnidades <= 0) return baseTotal;
    const INF = Number.POSITIVE_INFINITY;
    const maxCostoBase = Array(totalUnidades + 1).fill(-INF);
    maxCostoBase[0] = 0;
    componentes.forEach((componente) => {
      for (let cubiertas = totalUnidades; cubiertas >= componente.unidades; cubiertas -= 1) {
        if (!Number.isFinite(maxCostoBase[cubiertas - componente.unidades])) continue;
        maxCostoBase[cubiertas] = Math.max(
          maxCostoBase[cubiertas],
          maxCostoBase[cubiertas - componente.unidades] + componente.costo,
        );
      }
    });
    const minCostoCombo = Array(totalUnidades + 1).fill(INF);
    minCostoCombo[0] = 0;
    for (let cubiertas = 1; cubiertas <= totalUnidades; cubiertas += 1) {
      packs.forEach((pack) => {
        if (cubiertas < pack.size || !Number.isFinite(minCostoCombo[cubiertas - pack.size])) return;
        minCostoCombo[cubiertas] = Math.min(minCostoCombo[cubiertas], minCostoCombo[cubiertas - pack.size] + pack.cost);
      });
    }
    let best = baseTotal;
    for (let covered = 1; covered <= totalUnidades; covered += 1) {
      if (!Number.isFinite(maxCostoBase[covered]) || !Number.isFinite(minCostoCombo[covered])) continue;
      const candidate = baseTotal - maxCostoBase[covered] + minCostoCombo[covered];
      if (candidate < best) best = candidate;
    }
    return best;
  };
  const calcularTotalGrupo = (items) => {
    const escalas = normalizeEscalasVolumen(items.flatMap((c) => c.escalaVolumen || []));
    if (escalas.length === 0) return items.reduce((a, c) => a + Number(c.precio || 0) * Number(c.qty || 0), 0);
    const usaCombos = escalas.some((escala) => Number(escala.precioTotal) > 0);
    return usaCombos
      ? calcularTotalGrupoConCombos(items, escalas)
      : calcularTotalGrupoConEscalaPorUnidad(items, escalas);
  };
  const pedidoConfirmadoFromUrl = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("pedidoConfirmado") || "").trim() : "";

  const carritoStorageKey = comercio?.id ? `carrito_${comercio.id}` : null;
  const clienteStorageKey = comercio?.id ? `cliente_${comercio.id}` : null;
  const EMPTY_CLIENTE_FORM = { nombre: "", telefono: "", direccion: "" };
  const sanitizeClienteForm = (value) => ({
    nombre: String(value?.nombre || "").trim(),
    telefono: String(value?.telefono || "").trim(),
    direccion: String(value?.direccion || "").trim(),
  });
  const loadClienteFormFromStorage = () => {
    if (!clienteStorageKey || typeof window === "undefined") return { ...EMPTY_CLIENTE_FORM };
    try {
      const saved = localStorage.getItem(clienteStorageKey);
      if (!saved) return { ...EMPTY_CLIENTE_FORM };
      return sanitizeClienteForm(JSON.parse(saved));
    } catch {
      return { ...EMPTY_CLIENTE_FORM };
    }
  };
  const saveClienteFormToStorage = (value) => {
    if (!clienteStorageKey || typeof window === "undefined") return;
    const payload = sanitizeClienteForm(value);
    if (!payload.nombre && !payload.telefono && !payload.direccion) {
      try { localStorage.removeItem(clienteStorageKey); } catch {}
      return;
    }
    try { localStorage.setItem(clienteStorageKey, JSON.stringify(payload)); } catch {}
  };
  const [carrito, setCarrito] = useState(() => {
    if (!carritoStorageKey) return [];
    // Si hay pedido confirmado en URL, limpiar storage y no restaurar
    if (pedidoConfirmadoFromUrl) {
      try { localStorage.removeItem(carritoStorageKey); } catch {}
      return [];
    }
    try {
      const saved = localStorage.getItem(carritoStorageKey);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      const items = parsed?.items;
      const ts = parsed?.ts;
      if (!Array.isArray(items) || !items.length) return [];
      if (ts && Date.now() - ts > 24 * 60 * 60 * 1000) { localStorage.removeItem(carritoStorageKey); return []; }
      return items;
    } catch { return []; }
  });
  const [personalizando, setPersonalizando] = useState(null);
  const [ingrTemp, setIngrTemp] = useState({});
  const [unidadTemp, setUnidadTemp] = useState(null);
  const [qtyTemp, setQtyTemp] = useState(1);
  const [step, setStep] = useState(() => pedidoConfirmadoFromUrl ? "confirmado" : "menu");
  const [sendingPedido, setSendingPedido] = useState(false);
  const [envioSel, setEnvioSel] = useState(null);
  const [pagoSel, setPagoSel] = useState(null);
  const [efectivoCon, setEfectivoCon] = useState("");
  const [cuponInput, setCuponInput] = useState("");
  const [cuponAplicado, setCuponAplicado] = useState(null);
  const [validatingCupon, setValidatingCupon] = useState(false);
  const [catActiva, setCatActiva] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [showHistorial, setShowHistorial] = useState(false);

  // -- Historial de pedidos (localStorage por comercio) --
  const historialStorageKey = comercio?.id ? `historial_${comercio.id}` : null;
  const [historialIds, setHistorialIds] = useState(() => {
    if (!historialStorageKey) return [];
    try { const s = localStorage.getItem(historialStorageKey); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const guardarEnHistorial = (pedidoId) => {
    if (!historialStorageKey || !pedidoId) return;
    setHistorialIds(prev => {
      const next = [pedidoId, ...prev.filter(id => id !== pedidoId)].slice(0, 20);
      try { localStorage.setItem(historialStorageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const historialPedidos = useMemo(() => historialIds.map(id => pedidos.find(p => getPedidoTrackingKey(p) === String(id) || String(p.id) === String(id))).filter(Boolean), [historialIds, pedidos]);
  const catsScrollRef = useRef(null);
  const [showCatsFade, setShowCatsFade] = useState(true);

  // Reset temporary ingredient/unit state when modal closes
  useEffect(() => {
    if (!personalizando) {
      setIngrTemp({});
      setUnidadTemp(null);
    }
  }, [personalizando?.id]);

  useEffect(() => {
    const el = catsScrollRef.current;
    if (!el) return;
    setShowCatsFade(el.scrollWidth > el.clientWidth);
  }, []);
  useEffect(() => {
    const el = catsScrollRef.current;
    if (!el) return;
    const activePill = catActiva
      ? el.querySelector(`[data-cat="${CSS.escape(catActiva)}"]`)
      : el.querySelector("[data-cat-todo]");
    if (!activePill) return;
    const containerLeft = el.getBoundingClientRect().left;
    const pillLeft = activePill.getBoundingClientRect().left;
    const pillWidth = activePill.offsetWidth;
    const offset = pillLeft - containerLeft - (el.clientWidth / 2) + (pillWidth / 2);
    el.scrollBy({ left: offset, behavior: "smooth" });
  }, [catActiva]);
  const [clienteForm, setClienteForm] = useState(() => {
    return loadClienteFormFromStorage();
  });
  const [comentarioPedido, setComentarioPedido] = useState("");
  const [pedidoConfirmadoId, setPedidoConfirmadoId] = useState(() => pedidoConfirmadoFromUrl || null);
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
  const [mercadoPagoConfigState, setMercadoPagoConfigState] = useState({
    loading: false,
    checked: false,
    enabled: false,
    reason: "",
  });
  const onCheckMercadoPagoConfigRef = useRef(onCheckMercadoPagoConfig);
  const trackingFromUrl = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("seguimiento") || "").trim() : "";
  const trackingDisponible = useMemo(() => {
    const raw = String(lastTrackingPedidoId || trackingFromUrl || "").trim();
    if (!raw) return "";
    const pedidoMatch = pedidos.find((p) => getPedidoTrackingKey(p) === raw || String(p?.id) === raw);
    return String(getPedidoTrackingKey(pedidoMatch) || "").trim();
  }, [lastTrackingPedidoId, trackingFromUrl, pedidos]);
  const pedidoConfirmadoEstadoKey = normalizeText(pedidoConfirmado?.rechazado ? "rechazado" : pedidoConfirmado?.estado || "pendiente").replace(/\s+/g, "_");
  const pedidoConfirmadoRechazado = pedidoConfirmadoEstadoKey === "rechazado";
  const seguimientoSteps = [
    { label: "Recibido", estados: ["pendiente"] },
    { label: "En preparacion", estados: ["preparado", "listo"] },
    { label: "En camino", estados: ["en_camino"] },
    { label: "Entregado", estados: ["entregado"] },
  ];
  const seguimientoStepIndex = pedidoConfirmadoRechazado
    ? 0
    : Math.max(0, seguimientoSteps.findIndex((stepInfo) => stepInfo.estados.includes(pedidoConfirmadoEstadoKey)));
  const seguimientoEstadoLabel = pedidoConfirmadoRechazado
    ? "Rechazado"
    : (seguimientoSteps[seguimientoStepIndex]?.label || "Recibido");
  const pedidoConfirmadoCalificacion = normalizeCalificacion(
    pedidoConfirmado?.calificacion ?? pedidoConfirmado?.cliente?._pedidoCalificacion ?? pedidoConfirmado?.cliente?.calificacion,
  );
  const [calificacionSeleccionada, setCalificacionSeleccionada] = useState(() => pedidoConfirmadoCalificacion || 0);
  const [enviandoCalificacion, setEnviandoCalificacion] = useState(false);
  const mostrarCalificacionConfirmado = pedidoConfirmadoEstadoKey === "entregado" && !pedidoConfirmadoRechazado && Boolean(pedidoConfirmado?.id);
  const calificacionEtiquetas = {
    1: "Muy mala",
    2: "Mala",
    3: "Regular",
    4: "Buena",
    5: "Excelente",
  };
  const StarIcon = ({ filled = false, size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.7l2.8 5.67 6.26.91-4.53 4.42 1.07 6.24L12 16.97 6.4 19.94l1.07-6.24L2.94 9.28l6.26-.91L12 2.7z"
        fill={filled ? "#F59E0B" : "transparent"}
        stroke={filled ? "#F59E0B" : "#9CA3AF"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );

  useEffect(() => {
    setCalificacionSeleccionada(pedidoConfirmadoCalificacion || 0);
    setEnviandoCalificacion(false);
  }, [pedidoConfirmado?.id, pedidoConfirmadoCalificacion]);

  async function enviarCalificacionConfirmado() {
    if (!mostrarCalificacionConfirmado || pedidoConfirmadoCalificacion != null) return;
    const score = normalizeCalificacion(calificacionSeleccionada);
    if (score == null) {
      if (typeof notify === "function") notify("Selecciona una calificacion entre 1 y 5.", "warning");
      return;
    }
    if (typeof onRatePedido !== "function") {
      if (typeof notify === "function") notify("No se pudo guardar la calificacion en este momento.", "error");
      return;
    }
    setEnviandoCalificacion(true);
    try {
      const result = await onRatePedido(pedidoConfirmado?.id, score);
      if (!result?.ok) {
        const message = String(result?.error?.message || "No se pudo guardar la calificacion.");
        if (typeof notify === "function") notify(message, "error");
        return;
      }
      if (typeof notify === "function") notify("Gracias por tu calificacion.", "success");
    } finally {
      setEnviandoCalificacion(false);
    }
  }

  // -- Persistir carrito en localStorage --
  const carritoGuardadoRef = useRef(false);
  useEffect(() => {
    if (!carritoStorageKey) return;
    // No guardar si estamos en pantalla de confirmado (pedido ya enviado)
    if (step === "confirmado") { try { localStorage.removeItem(carritoStorageKey); } catch {} return; }
    if (carrito.length === 0) { localStorage.removeItem(carritoStorageKey); return; }
    carritoGuardadoRef.current = true;
    try { localStorage.setItem(carritoStorageKey, JSON.stringify({ items: carrito, ts: Date.now() })); } catch {}
  }, [carrito, carritoStorageKey, step]);

  // -- Persistir datos del cliente --
  useEffect(() => {
    saveClienteFormToStorage(clienteForm);
  }, [clienteForm, clienteStorageKey]);

  useEffect(() => {
    if (pedidoConfirmadoId && pedidos.length > 0) {
      const pedidoActualizado = pedidos.find(p => getPedidoTrackingKey(p) === String(pedidoConfirmadoId) || String(p.id) === String(pedidoConfirmadoId));
      if (pedidoActualizado) {
        if (String(pedidoConfirmadoId) !== String(pedidoActualizado.id)) {
          setPedidoConfirmadoId(pedidoActualizado.id);
        }
        setPedidoConfirmado(pedidoActualizado);
      }
    }
  }, [pedidoConfirmadoId, pedidos]);

  useEffect(() => {
    if (pedidoConfirmadoFromUrl && pedidos.length > 0) {
      const pedidoFromUrl = pedidos.find(p => getPedidoTrackingKey(p) === String(pedidoConfirmadoFromUrl) || String(p.id) === String(pedidoConfirmadoFromUrl));
      if (pedidoFromUrl) {
        setPedidoConfirmadoId(pedidoFromUrl.id);
        setPedidoConfirmado(pedidoFromUrl);

        // Reconstruir carrito desde items del pedido
        if (pedidoFromUrl.items && Array.isArray(pedidoFromUrl.items)) {
          const carritoReconstruido = pedidoFromUrl.items.map((item, idx) => ({
            key: `${item.nombre}_${idx}`,
            itemId: item.itemId || "",
            nombre: item.nombre,
            disponibleParaDelivery: item.disponibleParaDelivery !== false,
            precio: Number(item.precio ?? 0),
            precioBase: Number(item.precioBase ?? item.precio ?? 0),
            precioExtras: Number(item.precioExtras ?? 0),
            qty: Number(item.qty ?? 1),
            ingredientes: (item.ingredientes || []).map((ing, ingIdx) => ({
              id: ing?.id ?? ingIdx + 1,
              nombre: String(ing?.nombre || ing || "").trim(),
              extra: Number(ing?.extra || 0) || 0,
            })).filter((ing) => ing.nombre),
            ingredientesQuitados: (item.ingredientesQuitados || []).map((ing, ingIdx) => ({
              id: ing?.id ?? ingIdx + 1,
              nombre: String(ing?.nombre || ing || "").trim(),
            })).filter((ing) => ing.nombre),
          }));
          setCarrito(carritoReconstruido);
        }

        // Setear envio
        if (pedidoFromUrl.envio) {
          setEnvioSel({
            ...pedidoFromUrl.envio,
            costo: Number(pedidoFromUrl.envio.costo ?? 0)
          });
        }

        // Setear pago
        if (pedidoFromUrl.pago) {
          setPagoSel(pedidoFromUrl.pago);
        }

        // Setear cliente
        if (pedidoFromUrl.cliente) {
          setClienteForm(pedidoFromUrl.cliente);
        }
      }
    }
  }, [pedidoConfirmadoFromUrl, pedidos]);

  const menuActivos = comercio.menu.filter((i) => i.on && isMenuItemAvailableInApp(i));
  const busquedaNorm = normalizeText(busqueda);
  const menuFiltradoBase = menuActivos.filter((item) => {
    if (!busquedaNorm) return true;
    const ingredientes = (item.ingredientes || []).map((g) => g?.nombre || "").join(" ");
    const texto = normalizeText(`${item.nombre || ""} ${item.descripcion || ""} ${item.cat || ""} ${ingredientes}`);
    return texto.includes(busquedaNorm);
  });
  const menuFiltrado = menuFiltradoBase;
  const menuDelDiaItems = menuFiltrado.filter((item) => item.menuDelDia === true);
  const isPromocat = (cat) => normalizeText(cat || "").startsWith("promo");
  const storedCatOrder = comercio.contacto?.menuCategorias || [];
  const cats = [...new Set(menuActivos.map((i) => i.cat))].sort((a, b) => {
    const ia = storedCatOrder.findIndex((c) => normalizeText(c) === normalizeText(a));
    const ib = storedCatOrder.findIndex((c) => normalizeText(c) === normalizeText(b));
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  const categoriasVisibles = cats.filter((cat) => {
    if (catActiva && cat !== catActiva) return false;
    return menuFiltrado.some((i) => i.cat === cat);
  });
  const totalItems = carrito.reduce((a, i) => a + i.qty, 0);
  const carritoTieneSoloRetiro = carrito.some((item) => item?.disponibleParaDelivery === false);

  // Subtotal con descuento por volumen agrupado
  const subtotal = (() => {
    // Agrupar items por grupoVolumen
    const grupos = {};
    const sinGrupo = [];
    carrito.forEach(c => {
      if (c.grupoVolumen) {
        if (!grupos[c.grupoVolumen]) grupos[c.grupoVolumen] = [];
        grupos[c.grupoVolumen].push(c);
      } else {
        sinGrupo.push(c);
      }
    });
    let total = sinGrupo.reduce((a, c) => a + c.precio * c.qty, 0);
    // Para cada grupo, calcular total con escala por unidad o combos por bloque
    for (const items of Object.values(grupos)) {
      const escalas = normalizeEscalasVolumen(items.flatMap((c) => c.escalaVolumen || []));
      if (escalas.length === 0) {
        total += items.reduce((a, c) => a + c.precio * c.qty, 0);
        continue;
      }
      const usaCombos = escalas.some((escala) => Number(escala.precioTotal) > 0);
      total += usaCombos
        ? calcularTotalGrupoConCombos(items, escalas)
        : calcularTotalGrupoConEscalaPorUnidad(items, escalas);
    }
    return total;
  })();
  const cuponesActivos = useMemo(() => {
    const seen = new Set();
    return (Array.isArray(comercio?.contacto?.cupones) ? comercio.contacto.cupones : [])
      .map((cupon) => {
        const codigo = normalizeCuponCode(cupon?.codigo || cupon?.code);
        if (!codigo || seen.has(codigo)) return null;
        seen.add(codigo);
        const tipo = normalizeText(cupon?.tipo) === "monto" ? "monto" : "porcentaje";
        const valor = Number(cupon?.valor || 0);
        const minimo = Number(cupon?.minimo || 0);
        if (!Number.isFinite(valor) || valor <= 0) return null;
        return {
          codigo,
          tipo,
          valor: tipo === "porcentaje" ? Math.min(100, valor) : valor,
          minimo: Number.isFinite(minimo) && minimo > 0 ? minimo : 0,
          activo: cupon?.activo !== false && cupon?.on !== false,
          usoUnico: cupon?.usoUnico === true || cupon?.singleUse === true,
        };
      })
      .filter((cupon) => cupon && cupon.activo);
  }, [comercio?.contacto?.cupones, normalizeText]);
  const getCuponDescuento = (cupon, baseSubtotal = subtotal) => {
    if (!cupon) return 0;
    const base = Math.max(0, Number(baseSubtotal || 0));
    if (base <= 0) return 0;
    const descuento = cupon.tipo === "monto" ? Number(cupon.valor || 0) : base * Math.min(100, Number(cupon.valor || 0)) / 100;
    return Math.min(base, Math.round(Math.max(0, descuento) * 100) / 100);
  };
  const cuponInputCodigo = normalizeCuponCode(cuponInput);
  const cuponAplicadoCodigo = normalizeCuponCode(cuponAplicado?.codigo);
  const cuponVigente = cuponAplicadoCodigo && cuponAplicadoCodigo === cuponInputCodigo
    ? cuponAplicado
    : null;
  const cuponInvalidoPorMinimo = cuponVigente && Number(cuponVigente.minimo || 0) > subtotal;
  const descuentoCupon = cuponVigente && !cuponInvalidoPorMinimo ? getCuponDescuento(cuponVigente, subtotal) : 0;
  const cuponResumen = descuentoCupon > 0 ? { ...cuponVigente, descuento: descuentoCupon } : null;
  const cuponesHabilitados = Boolean(comercio?.contacto?.cuponesHabilitados) || cuponesActivos.length > 0;
  const mitadItemRequerido = Boolean(comercio?.mitadItemRequerido);
  const totalMedias = mitadItemRequerido ? carrito.reduce((acc, c) => esVarianteMitad(c.unidad) ? acc + c.qty : acc, 0) : 0;
  const mitadSinCompletar = mitadItemRequerido && totalMedias % 2 !== 0;
  const horariosComercio = sanitizeHorarios(comercio.contacto?.horarios || []);
  const comercioTieneHorario = horariosComercio.length > 0;
  const forzarCierre = Boolean(comercio?.forzarCierre);
  const forzarApertura = Boolean(comercio?.forzarApertura);
  const forzarAperturaModoRaw = String(comercio?.forzarAperturaModo || "").trim().toLowerCase();
  const forzarAperturaModo = (forzarAperturaModoRaw === "solo_retiro" || forzarAperturaModoRaw === "solo_delivery" || forzarAperturaModoRaw === "ambos")
    ? forzarAperturaModoRaw
    : (Boolean(comercio?.forzarAperturaSoloRetiro) ? "solo_retiro" : "ambos");
  const limitarDeliveryPorApertura = forzarApertura && forzarAperturaModo === "solo_retiro";
  const limitarRetiroPorApertura = forzarApertura && forzarAperturaModo === "solo_delivery";
  const comercioAbierto = !forzarCierre && (forzarApertura || !comercioTieneHorario || isAbierto(horariosComercio));
  const cerrado = !comercioAbierto;
  const cierreTemporalNota = String(comercio?.cierreTemporalNota || comercio?.notaCierreTemporal || comercio?.contacto?.cierreTemporalNota || "").trim();
  const hoy = comercioTieneHorario ? getHorarioHoy(horariosComercio) : null;
  const enviosActivos = (comercio.envios || []).filter((e) => {
    if (!e.on) return false;
    const isRetiro = normalizeText(e.tipo).includes("retiro");
    if (carritoTieneSoloRetiro && !isRetiro) return false;
    if (forzarApertura) {
      if (limitarDeliveryPorApertura && !isRetiro) return false;
      if (limitarRetiroPorApertura && isRetiro) return false;
      return true;
    }
    if (comercio.deliverySuspendido && !isRetiro) return false;
    return true;
  }).map((e) => {
    const horarios = sanitizeHorarios(e.horarios);
    const usaHorarioPropio = horarios.length > 0;
    const abiertoPorEnvio = forzarApertura || (usaHorarioPropio ? isAbierto(horarios) : true);
    const cerradoPorPedidos = !comercioAbierto;
    const cerradoPorHorarioEnvio = usaHorarioPropio && !abiertoPorEnvio;
    const abierto = !cerradoPorPedidos && !cerradoPorHorarioEnvio;
    const hoyHorario = usaHorarioPropio ? getHorarioHoy(horarios) : null;
    return { ...e, horarios, usaHorarioPropio, abierto, hoyHorario, cerradoPorPedidos, cerradoPorHorarioEnvio };
  });
  const isRetiroTipo = (tipo) => normalizeText(tipo).includes("retiro");
  const enviosDeliveryActivos = enviosActivos.filter((e) => !isRetiroTipo(e.tipo));
  const deliveryDisponible = enviosDeliveryActivos.some((e) => e.abierto);
  const deliveryHorariosHoyLabel = enviosDeliveryActivos
    .map((e) => {
      const label = e.usaHorarioPropio ? formatHorarioHoy(e.hoyHorario) : "";
      if (!label) return "";
      return enviosDeliveryActivos.length > 1 ? `${e.tipo}: ${label}` : label;
    })
    .filter(Boolean)
    .join("  |  ");
  const deliveryMensaje = !comercioAbierto
    ? (formatHorarioHoy(hoy) ? `Fuera de horario de pedidos. Hoy: ${formatHorarioHoy(hoy)}` : "Fuera de horario de pedidos.")
    : carritoTieneSoloRetiro
      ? "Tu carrito incluye productos solo para retiro en local."
    : enviosDeliveryActivos.length === 0
      ? (limitarDeliveryPorApertura ? "En este horario solo está disponible el retiro en local." : limitarRetiroPorApertura ? "En este horario solo está disponible el delivery." : "Este comercio no tiene un metodo de delivery activo.")
      : deliveryDisponible
        ? "Hay envio disponible en este momento."
        : (deliveryHorariosHoyLabel ? `Ahora mismo no hay delivery disponible por horario. Hoy: ${deliveryHorariosHoyLabel}` : "Ahora mismo no hay delivery disponible por horario.");
  const envioSelActual = envioSel ? enviosActivos.find((e) => e.id === envioSel.id) || null : null;
  const envioSeleccionado = envioSelActual || envioSel || null;
  const pagoEsEfectivo = normalizeText(pagoSel?.metodo) === "efectivo";
  const pagoEsMercadoPago = normalizeText(pagoSel?.metodo) === "mercado pago";
  const comercioAceptaMercadoPago = (comercio.pagos || []).some((p) => p.on && normalizeText(p?.metodo) === "mercado pago");
  const isTransferenciaMetodo = (metodo) => {
    const key = normalizeText(metodo);
    return key === "transferencia" || key.includes("transfer");
  };
  const pagoEsTransferencia = isTransferenciaMetodo(pagoSel?.metodo);
  const transferenciaBase = comercio.contacto?.transferencia || {};
  const recargoTransferenciaPorcentaje = Math.min(100, Math.max(0, Number(transferenciaBase.recargoPorcentaje || 0)));
  const totalBase = Math.max(0, subtotal - descuentoCupon) + Number(envioSeleccionado?.costo ?? 0);
  const recargoTransferencia = pagoEsTransferencia ? Math.round(totalBase * recargoTransferenciaPorcentaje) / 100 : 0;
  const total = totalBase + recargoTransferencia;
  const montoEfectivo = Number(efectivoCon || 0);
  const montoEfectivoValido = !pagoEsEfectivo || (Number.isFinite(montoEfectivo) && montoEfectivo >= total);
  const mercadoPagoConfigurado = mercadoPagoConfigState.enabled === true;
  const mercadoPagoMensajeBloqueo = mercadoPagoConfigState.loading
    ? "Verificando configuracion de Mercado Pago..."
    : String(mercadoPagoConfigState.reason || "Mercado Pago no esta configurado para este comercio.");
  const transferencia = comercio.contacto?.transferencia || {};
  const transferenciaInfo = {
    titular: String(transferencia?.titular || "").trim(),
    alias: String(transferencia?.alias || "").trim(),
    cbu: String(transferencia?.cbu || "").trim(),
    cuit: String(transferencia?.cuit || "").trim(),
    whatsappComprobante: String(transferencia?.whatsappComprobante || "").trim(),
    recargoPorcentaje: recargoTransferenciaPorcentaje,
  };
  const transferenciaConfigurada = Boolean(
    transferenciaInfo.alias ||
    transferenciaInfo.cbu,
  );
  const transferenciaWhatsapp = typeof getWhatsAppComprobanteUrl === "function"
    ? getWhatsAppComprobanteUrl(
      transferenciaInfo.whatsappComprobante,
      `Hola! Te envio mi comprobante de transferencia para ${comercio.nombre}.`,
    )
    : "";
  const getTransferenciaWhatsappConPedido = (pedidoId) =>
    typeof getWhatsAppComprobanteUrl === "function"
      ? getWhatsAppComprobanteUrl(
          transferenciaInfo.whatsappComprobante,
          `Hola!, te adjunto el comprobante de transferencia, Pedido N° ${pedidoId}`,
        )
      : "";
  const transferenciaBloqueada = pagoEsTransferencia && !transferenciaConfigurada;
  const mercadoPagoBloqueado = pagoEsMercadoPago && !mercadoPagoConfigurado;
  const bannerUrl = String(comercio.contacto?.banner || "").trim();
  const [showBanner, setShowBanner] = useState(Boolean(bannerUrl));
  const [itemImageErrorMap, setItemImageErrorMap] = useState({});

  // -- Personalizacion del menu --
  const tema = comercio.menuTema || "clasico";
  const fuente = MENU_FONTS.find(f => f.id === (comercio.menuFuente || "default")) || MENU_FONTS[0];
  const bannerEstilo = comercio.bannerEstilo || "completo";
  const logoUrl = String(comercio.logoUrl || "").trim();
  const accentColor = comercio.colorPrimario || null;
  const accentText = comercio.colorTexto || "#FFFFFF";
  const colorFondo = comercio.colorFondo || null;
  const colorCard = comercio.colorCard || null;
  const colorTextoGeneral = comercio.colorTextoGeneral || null;
  const colorBordeBtn = comercio.colorBordeBtn || null;
  const isDark = tema === "oscuro";
  const isModern = tema === "moderno";
  const isMinimal = tema === "minimal";
  const isPeso = tema === "peso";
  const hasCustom = Boolean(colorFondo || colorCard || colorTextoGeneral || accentColor) || isPeso;
  const T = {
    bg: colorFondo || (isPeso ? "#F6F8FF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    bgCard: colorCard || (isPeso ? "#DCE7FA" : isDark ? "#1E293B" : isModern ? "var(--color-background-primary)" : "var(--color-background-primary)"),
    text: colorTextoGeneral || (isPeso ? "#171B80" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    headerText: isPeso ? "#FFFFFF" : (colorTextoGeneral || (isDark ? "#F1F5F9" : "var(--color-text-primary)")),
    textSec: colorTextoGeneral ? `${colorTextoGeneral}99` : (isPeso ? "#3D4F83" : isDark ? "#94A3B8" : "var(--color-text-secondary)"),
    border: isPeso ? "#A9BDE6" : isDark ? "#334155" : isMinimal ? "transparent" : hasCustom ? `${colorTextoGeneral || "#000000"}22` : "var(--color-border-tertiary)",
    cardRadius: isPeso || isModern ? 14 : isMinimal ? 0 : 0,
    cardShadow: isPeso ? "0 5px 16px rgba(9, 14, 95, 0.24)" : isModern ? "0 2px 12px rgba(0,0,0,0.08)" : "none",
    cardBorder: isPeso ? "1px solid #A9BDE6" : isDark ? "1px solid #334155" : isMinimal ? "none" : hasCustom ? `0.5px solid ${colorTextoGeneral || "#000000"}22` : "0.5px solid var(--color-border-tertiary)",
    btnBg: accentColor || (isPeso ? "#2020D4" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    btnText: accentColor ? accentText : (isPeso ? "#FFFFFF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    btnBorder: colorBordeBtn ? `1.5px solid ${colorBordeBtn}` : isPeso ? "1.5px solid #FFFFFF" : "none",
    pillActiveBg: accentColor || (isPeso ? "#2020D4" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    pillActiveText: accentColor ? accentText : (isPeso ? "#FFFFFF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    pillBg: colorCard || (isPeso ? "#FFFFFF" : isDark ? "#1E293B" : "var(--color-background-primary)"),
    pillText: colorTextoGeneral || (isPeso ? "#171B80" : isDark ? "#CBD5E1" : "var(--color-text-primary)"),
    pillBorder: colorBordeBtn || (isPeso ? "#2020D4" : isDark ? "#475569" : "var(--color-text-primary)"),
    searchBg: colorCard || (isPeso ? "#FFFFFF" : isDark ? "#1E293B" : "var(--color-background-primary)"),
    searchBorder: isPeso ? "#A9BDE6" : isDark ? "#475569" : hasCustom ? `${colorTextoGeneral || "#000000"}33` : "var(--color-border-secondary)",
    stickyBg: colorFondo || (isPeso ? "#F6F8FF" : isDark ? "#0F172A" : undefined),
    headerFont: fuente.family,
  };
  const abiertoLabel = cerrado ? "Cerrado ahora" : "Abierto ahora";
  const envioTiposActivos = (comercio.envios || [])
    .filter((e) => e?.on)
    .map((e) => String(e?.tipo || "").trim())
    .filter(Boolean);
  const aceptaRetiro = envioTiposActivos.some((tipo) => normalizeText(tipo).includes("retiro"));
  const serviciosResumen = [
    deliveryDisponible ? "Delivery" : null,
    aceptaRetiro ? "Retiro" : null,
  ].filter(Boolean).join(" + ") || "Consultar envio";
  const hasContactoCliente = Boolean(comercio.contacto?.instagram || comercio.contacto?.telefono || comercio.contacto?.direccion || comercio.contacto?.horarios?.length > 0);
  const heroBackground = bannerUrl && showBanner && bannerEstilo !== "sin_banner"
    ? `linear-gradient(180deg, rgba(0,0,0,0.14), rgba(0,0,0,0.5)), url(${bannerUrl})`
    : `linear-gradient(135deg, ${accentColor || (isDark ? "#1E293B" : "#111827")}, ${isDark ? "#0F172A" : "#374151"})`;
  const heroMinHeight = bannerEstilo === "compacto" ? 136 : 164;
  const productImageFallbackBg = accentColor
    ? `linear-gradient(135deg, ${accentColor}18, ${accentColor}33)`
    : isDark
      ? "linear-gradient(135deg, #1E293B, #0F172A)"
      : "linear-gradient(135deg, #FFF7ED, #E0F2FE)";
  const productImageFallbackIconBg = accentColor
    ? `${accentColor}24`
    : isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.62)";
  const productImageFallbackIconColor = accentColor || (isDark ? "#CBD5E1" : "#0F766E");
  const colorToRgba = (value, alpha, fallback) => {
    const raw = String(value || "").trim();
    const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return fallback;
    const hex = match[1].length === 3
      ? match[1].split("").map((ch) => `${ch}${ch}`).join("")
      : match[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };
  const menuAccentSoft = colorToRgba(accentColor || (isDark ? "#F1F5F9" : "#111827"), isDark ? 0.18 : 0.1, isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.08)");
  const menuAccentBorder = colorToRgba(accentColor || (isDark ? "#F1F5F9" : "#111827"), isDark ? 0.42 : 0.22, isDark ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.16)");
  const parseHexColor = (value) => {
    const raw = String(value || "").trim();
    const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return null;
    const hex = match[1].length === 3
      ? match[1].split("").map((ch) => `${ch}${ch}`).join("")
      : match[1];
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  };
  const getRelativeLuminance = (value) => {
    const rgb = parseHexColor(value);
    if (!rgb) return null;
    const [r, g, b] = rgb.map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
  };
  const getContrastRatio = (foreground, background) => {
    const foregroundLuminance = getRelativeLuminance(foreground);
    const backgroundLuminance = getRelativeLuminance(background);
    if (foregroundLuminance == null || backgroundLuminance == null) return null;
    const light = Math.max(foregroundLuminance, backgroundLuminance);
    const dark = Math.min(foregroundLuminance, backgroundLuminance);
    return (light + 0.05) / (dark + 0.05);
  };
  const chooseReadableColor = (surfaces, preferred, minimum = 4.5) => {
    const validSurfaces = surfaces.filter((surface) => parseHexColor(surface));
    if (validSurfaces.length === 0) return preferred;
    const candidates = [preferred, "#17233D", "#F8FAFC"].filter((candidate, index, list) => parseHexColor(candidate) && list.indexOf(candidate) === index);
    const score = candidate => Math.min(...validSurfaces.map(surface => getContrastRatio(candidate, surface) || 0));
    const preferredScore = parseHexColor(preferred) ? score(preferred) : 0;
    if (preferredScore >= minimum) return preferred;
    return candidates.sort((a, b) => score(b) - score(a))[0] || preferred;
  };
  const isDarkHexColor = (value) => {
    const luminance = getRelativeLuminance(value);
    return luminance != null && luminance < 0.32;
  };
  const prefersDarkSurface = false;
  const checkoutUsesDarkSurface = isDark || prefersDarkSurface || isDarkHexColor(colorFondo);
  const checkoutCardUsesDarkSurface = isDark || prefersDarkSurface || isDarkHexColor(colorCard || colorFondo);
  const checkoutPreferredText = colorTextoGeneral || T.text;
  const checkoutText = chooseReadableColor([T.bgCard], checkoutPreferredText);
  const checkoutTextSec = chooseReadableColor([T.bgCard], checkoutCardUsesDarkSurface ? "#CBD5E1" : (isPeso ? "#3D4F83" : "#526078"));
  const checkoutPageText = chooseReadableColor([T.bg], checkoutPreferredText);
  const checkoutPageTextSec = chooseReadableColor([T.bg], checkoutUsesDarkSurface ? "#CBD5E1" : (isPeso ? "#3D4F83" : "#526078"));
  const checkoutButtonText = chooseReadableColor([T.btnBg], T.btnText);
  const checkoutControlColor = chooseReadableColor([T.bgCard], T.btnBg, 3);
  const checkoutControlText = chooseReadableColor([checkoutControlColor], checkoutButtonText);
  const menuActiveControlText = chooseReadableColor([T.pillActiveBg], T.pillActiveText);
  const checkoutSuccessText = checkoutCardUsesDarkSurface ? "#86EFAC" : "#08783E";
  const checkoutWarningText = checkoutCardUsesDarkSurface ? "#FDE68A" : "#8A3D00";
  const checkoutTintColor = checkoutText || accentColor || (checkoutUsesDarkSurface ? "#FFFFFF" : "#111827");
  const checkoutSoftBg = checkoutCardUsesDarkSurface
    ? "rgba(255,255,255,0.12)"
    : hasCustom
      ? colorToRgba(checkoutTintColor, 0.14, "rgba(255,255,255,0.12)")
      : "rgba(15,23,42,0.055)";
  const checkoutPageSoftBg = checkoutUsesDarkSurface
    ? "rgba(255,255,255,0.12)"
    : hasCustom
      ? colorToRgba(checkoutPageText, 0.11, "rgba(15,23,42,0.055)")
      : "rgba(15,23,42,0.055)";
  const checkoutSelectedBg = colorToRgba(T.btnBg, checkoutCardUsesDarkSurface ? 0.22 : 0.1, checkoutCardUsesDarkSurface ? "rgba(255,255,255,0.14)" : "rgba(49,93,153,0.1)");
  const checkoutPanelBorder = checkoutCardUsesDarkSurface
    ? "1px solid rgba(226,232,240,0.22)"
    : hasCustom
      ? `1px solid ${colorToRgba(checkoutTintColor, 0.26, "rgba(255,255,255,0.28)")}`
      : "1px solid rgba(15,23,42,0.1)";
  const checkoutInputBg = checkoutCardUsesDarkSurface ? "rgba(0,0,0,0.22)" : T.bgCard;
  const checkoutPagePaddingX = "2px";
  const checkoutPageBase = {
    maxWidth: 600,
    margin: "0 auto",
    boxSizing: "border-box",
    background: T.bg,
    color: checkoutPageText,
    fontFamily: fuente.family,
    minHeight: "100vh",
  };
  const checkoutCardBase = {
    ...S.card,
    background: T.bgCard,
    border: checkoutPanelBorder,
    borderRadius: T.cardRadius,
    boxShadow: isModern || hasCustom || isDark ? "0 14px 30px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.04)" : T.cardShadow,
    color: checkoutText,
  };
  const checkoutFieldStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: checkoutInputBg,
    border: `1px solid ${T.searchBorder}`,
    color: checkoutText,
    "--checkout-placeholder": checkoutTextSec,
    "--checkout-focus": checkoutControlColor,
    borderRadius: isModern ? 12 : isMinimal ? 10 : 0,
  };
  const checkoutCompactFieldStyle = {
    ...checkoutFieldStyle,
    minHeight: 42,
    padding: "9px 12px",
    fontSize: 14,
    borderRadius: isModern ? 14 : isMinimal ? 12 : 8,
    border: checkoutPanelBorder,
    background: checkoutCardUsesDarkSurface ? "rgba(255,255,255,0.035)" : checkoutInputBg,
    boxShadow: checkoutCardUsesDarkSurface ? "inset 0 1px 0 rgba(255,255,255,0.06)" : "inset 0 1px 2px rgba(15,23,42,0.04)",
    outline: "none",
  };
  const themedPrimaryButtonStyle = {
    width: "100%",
    minHeight: 46,
    border: T.btnBorder,
    borderRadius: isModern ? 16 : isMinimal ? 14 : 12,
    background: T.btnBg,
    color: checkoutButtonText,
    fontWeight: 850,
    fontSize: 15,
    cursor: "pointer",
    boxShadow: isModern
      ? `0 12px 24px ${accentColor ? `${accentColor}33` : "rgba(15,23,42,0.18)"}, inset 0 1px 0 rgba(255,255,255,0.18)`
      : "inset 0 1px 0 rgba(255,255,255,0.16)",
  };

  useEffect(() => {
    onCheckMercadoPagoConfigRef.current = onCheckMercadoPagoConfig;
  }, [onCheckMercadoPagoConfig]);

  useEffect(() => {
    if (!envioSel?.id) return;
    if (!comercioAbierto) {
      setEnvioSel(null);
      return;
    }
    const vigente = (comercio.envios || []).find((e) => e.id === envioSel.id && e.on);
    if (!vigente) {
      setEnvioSel(null);
      return;
    }
    const envioEsRetiro = normalizeText(vigente.tipo).includes("retiro");
    if (carritoTieneSoloRetiro && !envioEsRetiro) {
      setEnvioSel(null);
      return;
    }
    const horarios = sanitizeHorarios(vigente.horarios);
    if (!forzarApertura && horarios.length > 0 && !isAbierto(horarios)) {
      setEnvioSel(null);
    }
  }, [comercio.envios, envioSel?.id, sanitizeHorarios, isAbierto, comercioAbierto, forzarApertura, carritoTieneSoloRetiro, normalizeText]);

  useEffect(() => {
    if (!pagoSel) return;
    if (isTransferenciaMetodo(pagoSel.metodo) && !transferenciaConfigurada) {
      setPagoSel(null);
    }
  }, [pagoSel, transferenciaConfigurada]);

  useEffect(() => {
    if (!comercioAceptaMercadoPago) {
      setMercadoPagoConfigState({
        loading: false,
        checked: true,
        enabled: false,
        reason: "Mercado Pago no esta activo para este comercio.",
      });
      return;
    }
    let cancelled = false;
    setMercadoPagoConfigState((prev) => ({
      ...prev,
      loading: true,
      checked: false,
      enabled: false,
      reason: "",
    }));
    (async () => {
      const checkMercadoPago = onCheckMercadoPagoConfigRef.current;
      if (typeof checkMercadoPago !== "function") {
        if (cancelled) return;
        setMercadoPagoConfigState({
          loading: false,
          checked: true,
          enabled: false,
          reason: "No se pudo validar la configuracion de Mercado Pago.",
        });
        return;
      }
      const result = await checkMercadoPago({ comercioId: comercio.id });
      if (cancelled) return;
      if (!result?.ok) {
        setMercadoPagoConfigState({
          loading: false,
          checked: true,
          enabled: false,
          reason: String(result?.error?.message || "No se pudo validar Mercado Pago."),
        });
        return;
      }
      setMercadoPagoConfigState({
        loading: false,
        checked: true,
        enabled: result?.data?.enabled === true,
        reason: String(result?.data?.reason || ""),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [comercio.id, comercioAceptaMercadoPago]);

  useEffect(() => {
    if (!pagoSel) return;
    if (normalizeText(pagoSel.metodo) === "mercado pago" && !mercadoPagoConfigurado) {
      setPagoSel(null);
    }
  }, [pagoSel, mercadoPagoConfigurado, normalizeText]);

  useEffect(() => {
    setShowBanner(Boolean(bannerUrl));
  }, [bannerUrl]);

  useEffect(() => {
    setItemImageErrorMap({});
  }, [comercio?.id, comercio?.menu]);

  useEffect(() => {
    if (!Array.isArray(carrito) || carrito.length === 0) return;
    const menuById = new Map(menuActivos.map((item) => [Number(item?.id), item]));
    let changed = false;
    const next = carrito.map((cartItem) => {
      const menuItem = menuById.get(Number(cartItem?.itemId));
      if (!menuItem) {
        changed = true;
        return null;
      }
      const unidades = getItemUnidadesActivas(menuItem);
      const unidad = cartItem?.unidad
        ? unidades.find((entry) => Number(entry.id) === Number(cartItem.unidad.id))
        : null;
      if (cartItem?.unidad && !unidad) {
        changed = true;
        return null;
      }
      const ingredientesMenu = Array.isArray(menuItem?.ingredientes) ? menuItem.ingredientes : [];
      const selectedKeys = new Set((cartItem?.ingredientes || []).map((ing) => (
        ing?.id != null ? `id:${Number(ing.id)}` : `name:${normalizeText(ing?.nombre || "")}`
      )));
      const ingredientes = ingredientesMenu
        .filter((ing) => selectedKeys.has(`id:${Number(ing?.id)}`) || selectedKeys.has(`name:${normalizeText(ing?.nombre || "")}`))
        .filter((ing) => String(ing?.nombre || "").trim())
        .map((ing, idx) => ({
          id: ing?.id ?? idx + 1,
          nombre: String(ing?.nombre || "").trim(),
          ...(getIngredienteExtra(ing) > 0 ? { extra: getIngredienteExtra(ing) } : {}),
        }));
      const ingredientesQuitados = getIngredientesQuitados(menuItem, ingredientesMenu.reduce((acc, ing) => {
        const keyById = `id:${Number(ing?.id)}`;
        const keyByName = `name:${normalizeText(ing?.nombre || "")}`;
        acc[ing.id] = selectedKeys.has(keyById) || selectedKeys.has(keyByName);
        return acc;
      }, {}));
      const precioBase = getItemPrecioBase(menuItem, unidad || null);
      const precioExtras = ingredientes.reduce((acc, ing) => acc + getIngredienteExtra(ing), 0);
      const precio = Math.max(0, precioBase + precioExtras);
      const nombre = unidad ? `${menuItem.nombre} (${unidad.nombre})` : menuItem.nombre;
      const updated = {
        ...cartItem,
        nombre,
        imagen: String(menuItem.imagen || "").trim(),
        imagenVersion: menuItem?.imagenVersion ?? null,
        disponibleParaDelivery: menuItem.disponibleParaDelivery !== false,
        precio,
        precioBase,
        precioExtras,
        ingredientes,
        ingredientesQuitados,
        unidad: unidad ? {
          id: unidad.id,
          nombre: unidad.nombre,
          precio: unidad.precio,
          ...(unidad.grupoCantidad ? { grupoCantidad: unidad.grupoCantidad } : {}),
          ...(unidad.esMitad ? { esMitad: true } : {}),
        } : null,
        grupoCantidad: unidad ? getCantidadGrupoPorItem({ unidad }) : 1,
        grupoVolumen: menuItem.grupoVolumen || null,
        escalaVolumen: normalizeEscalasVolumen(menuItem.escalaVolumen || []),
      };
      if (JSON.stringify(updated) !== JSON.stringify(cartItem)) changed = true;
      return updated;
    }).filter(Boolean);
    if (changed) setCarrito(next);
  }, [comercio?.id, comercio?.menu]);

  function abrirPersonalizar(item) {
    if (cerrado) {
      if (typeof notify === "function") notify("El comercio no esta tomando pedidos en este momento.", "warning");
      return;
    }
    const limite = parsePositiveInt(item.maxIngredientes);
    const minimo = parsePositiveInt(item.minIngredientes);
    let seleccionados = 0;
    const inicial = item.ingredientes.reduce((acc, g) => {
      const obligatorio = g.removable === false;
      const porDefecto = g.on !== false;
      if (obligatorio) {
        acc[g.id] = true;
        seleccionados += 1;
        return acc;
      }
      if (porDefecto && (!limite || seleccionados < limite)) {
        acc[g.id] = true;
        seleccionados += 1;
      } else {
        acc[g.id] = false;
      }
      return acc;
    }, {});
    if (minimo && seleccionados < minimo) {
      for (const g of item.ingredientes) {
        if (seleccionados >= minimo) break;
        if (inicial[g.id] !== false) continue;
        inicial[g.id] = true;
        seleccionados += 1;
      }
    }
    const unidades = getItemUnidadesActivas(item);
    setUnidadTemp(unidades[0] || null);
    setIngrTemp(inicial);
    setQtyTemp(1);
    setPersonalizando(item);
  }

  function agregarAlCarrito(item, ingr) {
    const ingActivos = item.ingredientes.filter((g) => ingr[g.id] !== false);
    const ingQuitados = getIngredientesQuitados(item, ingr);
    const minimo = parsePositiveInt(item.minIngredientes);
    if (minimo && ingActivos.length < minimo) return;
    const unidades = getItemUnidadesActivas(item);
    const unidadSel = unidades.length > 0
      ? (unidades.find((u) => Number(u.id) === Number(unidadTemp?.id)) || unidades[0])
      : null;
    const extrasSeleccionados = ingActivos.reduce((acc, g) => acc + getIngredienteExtra(g), 0);
    const precioBase = getItemPrecioBase(item, unidadSel);
    const precioUnitario = Math.max(0, precioBase + extrasSeleccionados);
    const unidadKey = unidadSel ? `u:${unidadSel.id}` : "u:base";
    const key = item.id + "_" + unidadKey + "_" + item.ingredientes.map((g) => {
      const activo = ingr[g.id] !== false;
      const extra = getIngredienteExtra(g);
      return `${g.id}:${activo ? "on" : "off"}:${extra}`;
    }).join("|");
    const nombreCarrito = unidadSel ? `${item.nombre} (${unidadSel.nombre})` : item.nombre;
    const addQty = qtyTemp > 0 ? qtyTemp : 1;
    setCarrito((p) => {
      const ex = p.find((c) => c.key === key);
      return ex
        ? p.map((c) => c.key === key ? { ...c, qty: c.qty + addQty } : c)
        : [...p, { key, itemId: item.id, nombre: nombreCarrito, imagen: String(item.imagen || "").trim(), imagenVersion: item?.imagenVersion ?? null, disponibleParaDelivery: item.disponibleParaDelivery !== false, precio: precioUnitario, precioBase, precioExtras: extrasSeleccionados, qty: addQty, ingredientes: ingActivos, ingredientesQuitados: ingQuitados, unidad: unidadSel ? { id: unidadSel.id, nombre: unidadSel.nombre, precio: unidadSel.precio, ...(unidadSel.grupoCantidad ? { grupoCantidad: unidadSel.grupoCantidad } : {}), ...(unidadSel.esMitad ? { esMitad: true } : {}) } : null, grupoCantidad: unidadSel ? getCantidadGrupoPorItem({ unidad: unidadSel }) : 1, grupoVolumen: item.grupoVolumen || null, escalaVolumen: normalizeEscalasVolumen(item.escalaVolumen || []) }];
    });
    if (comercio?.mitadItemRequerido && unidadSel && esVarianteMitad(unidadSel)) {
      if (typeof notify === "function") notify("Recordá elegir la otra mitad para completar la pizza.", "info");
    }
    setUnidadTemp(null);
    setQtyTemp(1);
    setPersonalizando(null);
  }

  const limitePersonalizacion = personalizando && Number.isFinite(Number(personalizando.maxIngredientes)) && Number(personalizando.maxIngredientes) > 0 ? Math.floor(Number(personalizando.maxIngredientes)) : null;
  const minimoPersonalizacion = personalizando && Number.isFinite(Number(personalizando.minIngredientes)) && Number(personalizando.minIngredientes) > 0 ? Math.floor(Number(personalizando.minIngredientes)) : null;
  const seleccionadosPersonalizacion = personalizando ? personalizando.ingredientes.reduce((acc, g) => acc + (ingrTemp[g.id] !== false ? 1 : 0), 0) : 0;
  const extrasPersonalizacion = personalizando
    ? personalizando.ingredientes.reduce((acc, g) => acc + (ingrTemp[g.id] !== false ? getIngredienteExtra(g) : 0), 0)
    : 0;
  const unidadesPersonalizacion = personalizando ? getItemUnidadesActivas(personalizando) : [];
  const personalizandoImageUrl = personalizando ? getVersionedImageSrc(personalizando?.imagen, personalizando?.imagenVersion) : "";
  const showPersonalizandoImage = Boolean(personalizandoImageUrl && !(personalizando?.id != null && itemImageErrorMap[personalizando.id]));
  const unidadSeleccionadaPersonalizacion = unidadesPersonalizacion.length > 0
    ? (unidadesPersonalizacion.find((u) => Number(u.id) === Number(unidadTemp?.id)) || unidadesPersonalizacion[0])
    : null;
  const precioBasePersonalizacion = personalizando ? getItemPrecioBase(personalizando, unidadSeleccionadaPersonalizacion) : 0;
  const precioPersonalizacion = personalizando ? Math.max(0, Number(precioBasePersonalizacion || 0) + extrasPersonalizacion) : 0;
  const qtyAgregarPersonalizacion = qtyTemp > 0 ? qtyTemp : 1;
  const cantidadGrupoAgregarPersonalizacion = personalizando
    ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) * qtyAgregarPersonalizacion
    : 0;
  const totalAgregarPersonalizacion = (() => {
    if (!personalizando) return 0;
    const itemPreview = {
      precio: precioPersonalizacion,
      qty: qtyAgregarPersonalizacion,
      unidad: unidadSeleccionadaPersonalizacion ? { ...unidadSeleccionadaPersonalizacion } : null,
      grupoCantidad: unidadSeleccionadaPersonalizacion ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) : 1,
      grupoVolumen: personalizando.grupoVolumen || null,
      escalaVolumen: normalizeEscalasVolumen(personalizando.escalaVolumen || []),
    };
    if (!itemPreview.grupoVolumen || itemPreview.escalaVolumen.length === 0) {
      return precioPersonalizacion * qtyAgregarPersonalizacion;
    }
    const grupoActual = carrito.filter((c) => c.grupoVolumen === itemPreview.grupoVolumen);
    const totalActual = calcularTotalGrupo(grupoActual);
    const totalConNuevo = calcularTotalGrupo([...grupoActual, itemPreview]);
    return Math.max(0, totalConNuevo - totalActual);
  })();
  const textoBotonAgregarPersonalizacion = (() => {
    if (!personalizando) return "Agregar";
    const cantidadTexto = `${cantidadGrupoAgregarPersonalizacion} ${cantidadGrupoAgregarPersonalizacion === 1 ? "ud" : "uds"}`;
    const totalTexto = `$ ${formatMoney(totalAgregarPersonalizacion)}`;
    const totalSinCombo = precioPersonalizacion * qtyAgregarPersonalizacion;
    const itemPreview = {
      precio: precioPersonalizacion,
      qty: qtyAgregarPersonalizacion,
      unidad: unidadSeleccionadaPersonalizacion ? { ...unidadSeleccionadaPersonalizacion } : null,
      grupoCantidad: unidadSeleccionadaPersonalizacion ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) : 1,
      grupoVolumen: personalizando.grupoVolumen || null,
      escalaVolumen: normalizeEscalasVolumen(personalizando.escalaVolumen || []),
    };
    if (!itemPreview.grupoVolumen || itemPreview.escalaVolumen.length === 0 || totalAgregarPersonalizacion >= totalSinCombo) {
      return `Agregar ${cantidadTexto} por ${totalTexto}`;
    }
    const grupoConNuevo = [...carrito.filter((c) => c.grupoVolumen === itemPreview.grupoVolumen), itemPreview];
    const totalGrupoConNuevo = grupoConNuevo.reduce((acc, item) => acc + (getCantidadGrupoPorItem(item) * Math.max(0, Number(item.qty || 0))), 0);
    const escalaActiva = normalizeEscalasVolumen(grupoConNuevo.flatMap((item) => item.escalaVolumen || [])).find((escala) => totalGrupoConNuevo >= escala.desde);
    if (!escalaActiva) {
      return `Agregar ${cantidadTexto} por ${totalTexto}`;
    }
    if (cantidadGrupoAgregarPersonalizacion < Number(escalaActiva.desde || 0)) {
      return `Agregar ${cantidadTexto} por ${totalTexto} (completa ${getEscalaLabel(escalaActiva)})`;
    }
    return `Agregar ${cantidadTexto} por ${totalTexto} (combo ${getEscalaLabel(escalaActiva)})`;
  })();

  const STEPS = ["menu", "carrito", "datos", "envio", "pago", "confirmado"];
  const si = STEPS.indexOf(step);

  function SkeletonPulse({ w = "100%", h = 14, r = 4, mb = 0 }) {
    return <div style={{ width: w, height: h, borderRadius: r, background: isDark || hasCustom ? `${T.text}15` : "var(--color-background-secondary)", marginBottom: mb, animation: "skeleton-pulse 1.2s ease-in-out infinite" }} />;
  }
  function MenuSkeleton() {
    return <div style={{ padding: "0 0 40px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {[80, 60, 70].map((w, i) => <SkeletonPulse key={i} w={w} h={32} r={isModern ? 20 : 0} />)}
      </div>
      {[0, 1, 2, 3, 4].map(i => <div key={i} style={{ ...S.card, padding: "14px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 14, background: T.bgCard, border: T.cardBorder, borderRadius: T.cardRadius }}>
        <div style={{ flex: 1 }}>
          <SkeletonPulse w="60%" h={16} mb={8} />
          <SkeletonPulse w="85%" h={12} mb={6} />
          <SkeletonPulse w="30%" h={14} />
        </div>
        <SkeletonPulse w={36} h={36} r={isModern ? 10 : 0} />
      </div>)}
    </div>;
  }

  function StepBar({ compact = false }) {
    if (step === "menu" || step === "confirmado") return null;
    const labels = ["Ped.", "Datos", "Env.", "Pago"];
    return <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 7, marginBottom: compact ? 10 : 18 }}>
      {labels.map((l, i) => {
        const done = i < si - 1;
        const active = i === si - 1;
      const markerBg = done ? "#1D9E75" : active ? checkoutControlColor : checkoutPageSoftBg;
        return <div key={l} style={{ minWidth: 0 }}>
        <div style={{ height: compact ? 3 : 4, borderRadius: 999, background: markerBg, marginBottom: compact ? 5 : 7 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}>
          <div style={{ width: compact ? 18 : 20, height: compact ? 18 : 20, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: compact ? 10 : 10.5, fontWeight: 800, background: markerBg, color: done ? "#fff" : active ? checkoutControlText : checkoutPageTextSec, flexShrink: 0 }}>{done ? "✓" : i + 1}</div>
          <span style={{ fontSize: 10.8, color: active ? checkoutPageText : checkoutPageTextSec, fontWeight: active ? 800 : 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l}</span>
        </div>
      </div>;
      })}
    </div>;
  }

  function CheckoutHeader({ title, subtitle, backTo, backText = "Atras", chip, compact = false }) {
    return <div style={{ display: "grid", gap: compact ? 8 : 12, marginBottom: compact ? 10 : 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <button
          type="button"
          onClick={() => setStep(backTo)}
          style={{
            minHeight: compact ? 32 : 38,
            border: `1px solid ${T.border}`,
            borderRadius: isModern ? 14 : isMinimal ? 12 : 10,
            background: checkoutSoftBg,
            color: checkoutPageText,
            padding: compact ? "6px 10px" : "8px 12px",
            fontSize: 12.5,
            fontWeight: 800,
            cursor: "pointer",
            boxShadow: checkoutUsesDarkSurface ? "inset 0 1px 0 rgba(255,255,255,0.06)" : "inset 0 1px 2px rgba(15,23,42,0.04)",
          }}
        >
          {backText}
        </button>
        {chip}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 900, fontSize: compact ? 21 : 24, lineHeight: 1.08, color: checkoutPageText, letterSpacing: 0 }}>{title}</div>
        {subtitle && <div style={{ fontSize: compact ? 12 : 13, color: checkoutPageTextSec, marginTop: compact ? 3 : 6, lineHeight: compact ? 1.3 : 1.42, maxWidth: 360 }}>{subtitle}</div>}
      </div>
    </div>;
  }

  const compactCheckoutFieldWrapStyle = { display: "grid", gap: 4 };
  const compactCheckoutFieldLabelStyle = { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: checkoutTextSec, fontWeight: 750 };
  const compactCheckoutFieldHintStyle = { fontWeight: 600, opacity: 0.8 };

  function handleCuponInputChange(value) {
    const codigo = normalizeCuponCode(value);
    setCuponInput(codigo);
    if (cuponAplicadoCodigo && codigo !== cuponAplicadoCodigo) {
      setCuponAplicado(null);
    }
  }

  async function aplicarCupon() {
    const codigo = normalizeCuponCode(cuponInput);
    if (!codigo) {
      if (typeof notify === "function") notify("Ingresa un cupon.", "warning");
      return;
    }
    if (orderBackendReady && comercio?.slug) {
      setValidatingCupon(true);
      try {
        const { data, error } = await validatePublicCuponBySlug(comercio.slug, { codigo, subtotal });
        if (error) {
          setCuponAplicado(null);
          if (typeof notify === "function") notify(error.message || "No se pudo aplicar el cupon.", "error");
          return;
        }
        const validatedCupon = data?.cupon;
        if (!validatedCupon) {
          setCuponAplicado(null);
          if (typeof notify === "function") notify("No se pudo validar el cupón.", "error");
          return;
        }
        setCuponAplicado(validatedCupon);
        setCuponInput(validatedCupon.codigo);
        if (typeof notify === "function") notify("Cupón aplicado.", "success");
        return;
      } finally {
        setValidatingCupon(false);
      }
    }
    const cupon = cuponesActivos.find((entry) => entry.codigo === codigo);
    if (!cupon || Number(cupon.minimo || 0) > subtotal || getCuponDescuento(cupon, subtotal) <= 0) {
      setCuponAplicado(null);
      if (typeof notify === "function") notify("El cupón no está disponible para este pedido.", "error");
      return;
    }
    setCuponAplicado(cupon);
    setCuponInput(cupon.codigo);
    if (typeof notify === "function") notify("Cupon aplicado.", "success");
  }

  function CheckoutSummary({ includeEnvio = false, compact = false }) {
    const envioCosto = Number(envioSeleccionado?.costo ?? 0);
    const sinDescuento = carrito.reduce((a, c) => a + c.precio * c.qty, 0);
    const ahorro = sinDescuento - subtotal;
    return <div style={{ ...checkoutCardBase, padding: compact ? "12px 14px" : "15px 16px", marginBottom: 16, background: checkoutSoftBg, boxShadow: "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, fontSize: 13, padding: "3px 0" }}>
        <span style={{ color: checkoutTextSec, display: "grid", gap: 1 }}>
          <span>Productos</span>
          <span style={{ fontSize: 11, opacity: 0.85 }}>{totalItems} {totalItems === 1 ? "item" : "items"}</span>
        </span>
        <span style={{ fontWeight: 750 }}>$ {formatMoney(subtotal)}</span>
      </div>
      {ahorro > 0 && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: "#16A34A", padding: "3px 0" }}>
        <span>Descuento por volumen</span>
        <span style={{ fontWeight: 800 }}>- $ {formatMoney(ahorro)}</span>
      </div>}
      {cuponResumen && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: "#16A34A", padding: "3px 0" }}>
        <span>Cupon {cuponResumen.codigo}</span>
        <span style={{ fontWeight: 800 }}>- $ {formatMoney(cuponResumen.descuento)}</span>
      </div>}
      {includeEnvio && envioSeleccionado && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, fontSize: 13, padding: "6px 0 3px" }}>
        <span style={{ color: checkoutTextSec }}>{envioSeleccionado.tipo}</span>
        <span style={{ fontWeight: 750 }}>{envioCosto === 0 ? "Gratis" : `$ ${formatMoney(envioCosto)}`}</span>
      </div>}
      {includeEnvio && pagoEsTransferencia && recargoTransferencia > 0 && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: checkoutTextSec, padding: "3px 0" }}>
        <span>Recargo por transferencia ({recargoTransferenciaPorcentaje}%)</span>
        <span style={{ fontWeight: 750 }}>+ $ {formatMoney(recargoTransferencia)}</span>
      </div>}
      <Divider m="10px 0" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <span style={{ fontSize: 14, color: checkoutTextSec }}>Total</span>
        <span style={{ fontSize: 22, fontWeight: 950, fontVariantNumeric: "tabular-nums", letterSpacing: 0 }}>$ {formatMoney(includeEnvio && envioSeleccionado ? total : Math.max(0, subtotal - descuentoCupon))}</span>
      </div>
    </div>;
  }

  function CheckoutPrimaryButton({ children, disabled, onClick, surface = "page" }) {
    const disabledBackground = surface === "card" ? checkoutSoftBg : checkoutPageSoftBg;
    const disabledText = surface === "card" ? checkoutTextSec : checkoutPageTextSec;
    return <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        ...themedPrimaryButtonStyle,
        background: disabled ? disabledBackground : themedPrimaryButtonStyle.background,
        color: disabled ? disabledText : themedPrimaryButtonStyle.color,
        border: disabled ? checkoutPanelBorder : themedPrimaryButtonStyle.border,
        opacity: 1,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: disabled ? "none" : themedPrimaryButtonStyle.boxShadow,
      }}
    >
      {children}
    </button>;
  }

  if (step === "menu") return <div style={{ maxWidth: 480, margin: "0 auto", padding: "12px 4px 100px", boxSizing: "border-box", background: T.bg, color: checkoutText, fontFamily: fuente.family, minHeight: (isDark || hasCustom) ? "100vh" : undefined }}>
    {personalizando && <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(0,0,0,.4)" }}>
      <div role="dialog" aria-modal="true" aria-label={`Personalizar ${personalizando.nombre}`} style={{ background: T.bgCard, color: checkoutText, borderRadius: "18px 18px 0 0", width: "100%", maxWidth: 480, maxHeight: "80vh", display: "flex", flexDirection: "column", border: checkoutPanelBorder, boxShadow: "0 -18px 54px rgba(0,0,0,0.28)" }}><div style={{ width: 36, height: 4, borderRadius: 999, background: menuAccentBorder, margin: "12px auto 0" }} />
        {showPersonalizandoImage && <div style={{ padding: "10px 20px 0" }}>
          <img
            src={personalizandoImageUrl}
            alt={personalizando.nombre || "Producto"}
            onError={() => {
              if (personalizando?.id == null) return;
              setItemImageErrorMap((prev) => ({ ...prev, [personalizando.id]: true }));
            }}
            style={{ display: "block", width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 14, border: `0.5px solid ${T.border}` }}
          />
        </div>}
        <div style={{ padding: "14px 20px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}><div><div style={{ fontWeight: 800, fontSize: 17, color: checkoutText }}>{personalizando.nombre}</div>{personalizando.descripcion && <div style={{ fontSize: 13, color: checkoutTextSec, marginTop: 2 }}>{personalizando.descripcion}</div>}</div><button aria-label="Cerrar" onClick={() => setPersonalizando(null)} style={{ background: checkoutSoftBg, border: checkoutPanelBorder, width: 32, height: 32, borderRadius: 999, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutTextSec, flexShrink: 0 }}>x</button></div>
        {unidadesPersonalizacion.length > 0 && <div style={{ padding: "10px 20px 6px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: checkoutTextSec, textTransform: "uppercase", letterSpacing: .9 }}>Tamaño</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {unidadesPersonalizacion.map((u) => {
              const activo = Number(unidadSeleccionadaPersonalizacion?.id) === Number(u.id);
              return <button
                key={u.id}
                onClick={() => setUnidadTemp(u)}
                style={{
                  border: activo ? `1.5px solid ${T.btnBg}` : checkoutPanelBorder,
                  borderRadius: 12,
                  background: activo ? checkoutSelectedBg : checkoutSoftBg,
                  color: checkoutText,
                  padding: "8px 12px",
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                {u.nombre}  $ {formatMoney(u.precio)}
              </button>;
            })}
          </div>
        </div>}
        {personalizando.ingredientes.length > 0 && <div style={{ padding: "12px 20px", overflowY: "auto", flex: 1 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: checkoutTextSec, textTransform: "uppercase", letterSpacing: .9, marginBottom: 4 }}>Personalizar</div>
          {minimoPersonalizacion && <div style={{ fontSize: 12, color: checkoutTextSec, marginBottom: 6 }}>Minimo {minimoPersonalizacion} ingredientes</div>}
          {limitePersonalizacion && <div style={{ fontSize: 12, color: checkoutTextSec, marginBottom: 8 }}>Maximo {limitePersonalizacion} ingredientes ({seleccionadosPersonalizacion}/{limitePersonalizacion})</div>}
          {personalizando.ingredientes.map((g, i, arr) => {
            const seleccionado = ingrTemp[g.id] !== false;
            const limiteAlcanzado = limitePersonalizacion && seleccionadosPersonalizacion >= limitePersonalizacion;
            const bloqueadoPorLimite = g.removable !== false && !seleccionado && limiteAlcanzado;
            return <div key={g.id}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Checkbox
                  checked={seleccionado}
                  onChange={() => {
                    if (g.removable === false) return;
                    setIngrTemp((prev) => {
                      const estabaSeleccionado = prev[g.id] !== false;
                      if (estabaSeleccionado) return { ...prev, [g.id]: false };
                      const seleccionadosPrev = personalizando.ingredientes.reduce((acc, x) => acc + (prev[x.id] !== false ? 1 : 0), 0);
                      if (limitePersonalizacion && seleccionadosPrev >= limitePersonalizacion) return prev;
                      return { ...prev, [g.id]: true };
                    });
                  }}
                  label={g.nombre}
                  muted={!seleccionado}
                  disabled={g.removable === false || bloqueadoPorLimite}
                  accentColor={T.btnBg}
                  checkColor={checkoutButtonText}
                  labelColor={checkoutText}
                  mutedColor={checkoutTextSec}
                  borderColor={menuAccentBorder}
                />
                {getIngredienteExtra(g) > 0 && <Chip c="blue" small>+ $ {formatMoney(getIngredienteExtra(g))}</Chip>}
                {g.removable === false && <Chip c="amber" small>obligatorio</Chip>}
              </div>
              {i < arr.length - 1 && <div style={{ height: 1, background: menuAccentBorder }} />}
            </div>;
          })}
        </div>}
        <div style={{ padding: "14px 20px 20px" }}>
          {minimoPersonalizacion && seleccionadosPersonalizacion < minimoPersonalizacion && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8 }}>Debes seleccionar al menos {minimoPersonalizacion} ingredientes.</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 0, border: checkoutPanelBorder, borderRadius: 10, overflow: "hidden", flexShrink: 0, background: checkoutSoftBg }}>
              <button onClick={() => setQtyTemp((q) => Math.max(1, q - 1))} style={{ width: 40, height: 44, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>-</button>
              <span style={{ minWidth: 34, textAlign: "center", fontWeight: 800, fontSize: 15, color: checkoutText }}>{qtyTemp}</span>
              <button onClick={() => setQtyTemp((q) => q + 1)} style={{ width: 40, height: 44, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>+</button>
            </div>
            <div style={{ flex: 1 }}><CheckoutPrimaryButton surface="card" disabled={Boolean(minimoPersonalizacion && seleccionadosPersonalizacion < minimoPersonalizacion)} onClick={() => agregarAlCarrito(personalizando, personalizando.ingredientes.length > 0 ? ingrTemp : personalizando.ingredientes.reduce((a, g) => ({ ...a, [g.id]: true }), {}))}>{textoBotonAgregarPersonalizacion}</CheckoutPrimaryButton></div>
          </div>
        </div>
      </div>
    </div>}
    <div style={{ marginBottom: 12, borderRadius: 18, overflow: "hidden", background: heroBackground, backgroundSize: "cover", backgroundPosition: "center", color: "#fff", minHeight: heroMinHeight, position: "relative", boxShadow: isModern ? "0 14px 34px rgba(15,23,42,0.15)" : "none" }}>
      {bannerUrl && showBanner && bannerEstilo !== "sin_banner" && <img src={bannerUrl} alt="" onError={() => setShowBanner(false)} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />}
      <div style={{ position: "absolute", inset: 0, background: bannerUrl && showBanner && bannerEstilo !== "sin_banner" ? "linear-gradient(180deg, rgba(0,0,0,0.18), rgba(0,0,0,0.62))" : "linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.22))" }} />
      <div style={{ position: "relative", minHeight: heroMinHeight, padding: "14px 16px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: hideBack ? "flex-end" : "space-between", gap: 12 }}>
          {!hideBack && <button onClick={onBack} style={{ border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.14)", color: "#fff", borderRadius: 999, padding: "7px 10px", fontSize: 12, fontWeight: 750, cursor: "pointer", backdropFilter: "blur(10px)" }}>{backLabel}</button>}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.18)", color: "#fff", borderRadius: 999, padding: "7px 10px", fontSize: 12, fontWeight: 700, backdropFilter: "blur(10px)" }}>
            <span style={{ width: 8, height: 8, borderRadius: 99, background: cerrado ? "#FCA5A5" : "#86EFAC", boxShadow: cerrado ? "0 0 0 3px rgba(252,165,165,0.2)" : "0 0 0 3px rgba(134,239,172,0.2)" }} />
            {abiertoLabel}
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: logoUrl ? "48px minmax(0, 1fr)" : "minmax(0, 1fr)", alignItems: "end", gap: 12 }}>
          {logoUrl && <img src={logoUrl} alt="Logo" style={{ width: 48, height: 48, borderRadius: 14, objectFit: "cover", border: "1px solid rgba(255,255,255,0.42)", boxShadow: "0 8px 22px rgba(0,0,0,0.22)" }} />}
          <div style={{ minWidth: 0, display: "grid", gap: 7 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 850, fontSize: 26, lineHeight: 1.02, fontFamily: T.headerFont, color: "#fff", textShadow: "0 2px 12px rgba(0,0,0,0.28)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{comercio.nombre}</div>
              {comercio.descripcion && <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.86)", marginTop: 4, lineHeight: 1.3, maxWidth: 420, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{comercio.descripcion}</div>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{ borderRadius: 999, padding: "6px 9px", background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.24)", color: "#fff", fontSize: 12, fontWeight: 750, backdropFilter: "blur(10px)" }}>{serviciosResumen}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    {(comercio.deliverySuspendido || limitarDeliveryPorApertura || limitarRetiroPorApertura) && <div style={{ marginBottom: 14, borderRadius: 14, border: "1px solid #BFDBFE", background: "#EFF6FF", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
      <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>🛵</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#1D4ED8" }}>{limitarRetiroPorApertura ? "Solo delivery habilitado" : "Delivery no disponible hoy"}</div>
        <div style={{ fontSize: 13, color: "#1E40AF", marginTop: 3, lineHeight: 1.5 }}>{limitarDeliveryPorApertura ? "En este horario solo podés pedir para retirar en el local." : limitarRetiroPorApertura ? "En este horario solo está disponible el servicio de delivery." : "Por el momento no contamos con servicio de delivery. Podés pasar a retirar tu pedido por el local."}</div>
      </div>
    </div>}
    {comercio.avisoDemora && <div style={{ marginBottom: 14, borderRadius: 14, border: "1px solid #E8C87A", background: "#FFFBEA", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
      <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>⚠️</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#7A520D" }}>Aviso importante</div>
        <div style={{ fontSize: 13, color: "#8A6010", marginTop: 3, lineHeight: 1.5 }}>Los pedidos pueden presentar demoras debido a las condiciones climáticas. Agradecemos su comprensión y paciencia.</div>
      </div>
    </div>}
    {forzarCierre && cierreTemporalNota && <div style={{ marginBottom: 14, borderRadius: 14, border: "1px solid #FECACA", background: "#FEF2F2", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
      <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>⏳</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#991B1B" }}>Estamos cerrados temporalmente</div>
        <div style={{ fontSize: 13, color: "#B42318", marginTop: 3, lineHeight: 1.5 }}>{cierreTemporalNota}</div>
      </div>
    </div>}
    {hasContactoCliente && <ContactoClientePanel contacto={comercio.contacto} abierto={comercioAbierto} theme={{ bgCard: T.bgCard, softBg: T.bg, text: checkoutText, textSec: checkoutTextSec, border: T.border }} />}
    {trackingDisponible&&typeof onOpenTracking==="function"&&<div style={{marginBottom:12}}>
      <Btn full onClick={() => onOpenTracking(trackingDisponible)}>Seguir ultimo pedido</Btn>
    </div>}
    {historialIds.length > 0 && <div style={{ marginBottom: 12 }}>
      <button onClick={() => setShowHistorial(!showHistorial)} style={{ width: "100%", background: T.bgCard, border: checkoutPanelBorder, borderRadius: T.cardRadius, padding: "12px 14px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", color: checkoutText, fontSize: 14, fontWeight: 700 }}>
        <span>Mis pedidos anteriores ({historialIds.length})</span>
        <span style={{ width: 24, height: 24, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 999, background: checkoutSoftBg, color: checkoutTextSec, fontSize: 12, transform: showHistorial ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▼</span>
      </button>
      {showHistorial && <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
        {historialPedidos.length === 0 && <div style={{ fontSize: 13, color: checkoutTextSec, padding: "8px 14px" }}>Los pedidos ya no estan disponibles.</div>}
        {historialPedidos.map(p => {
          const calificacion = normalizeCalificacion(p?.calificacion ?? p?.cliente?._pedidoCalificacion ?? p?.cliente?.calificacion);
          const motivoRechazoTexto = String(p?.motivoRechazoTexto ?? p?.cliente?._motivoRechazoTexto ?? p?.cliente?.motivoRechazoTexto ?? "").trim();
          const estadoColor = p.estado === "entregado" ? "#16A34A" : p.estado === "rechazado" ? "#E24B4A" : p.estado === "pendiente" ? "#D97706" : "#3B82F6";
          const estadoBg = p.estado === "entregado"
            ? (isDark ? "rgba(22,163,74,0.16)" : "#DCFCE7")
            : p.estado === "rechazado"
              ? (isDark ? "rgba(226,75,74,0.16)" : "#FEE2E2")
              : p.estado === "pendiente"
                ? (isDark ? "rgba(217,119,6,0.16)" : "#FEF3C7")
                : (isDark ? "rgba(59,130,246,0.16)" : "#DBEAFE");
          const estadoBorder = p.estado === "entregado"
            ? (isDark ? "rgba(34,197,94,0.35)" : "#BBF7D0")
            : p.estado === "rechazado"
              ? (isDark ? "rgba(248,113,113,0.35)" : "#FECACA")
              : p.estado === "pendiente"
                ? (isDark ? "rgba(245,158,11,0.35)" : "#FDE68A")
                : (isDark ? "rgba(96,165,250,0.35)" : "#BFDBFE");
          const fecha = p.hora ? new Date(p.hora) : null;
          const fechaStr = fecha ? `${fecha.getDate()}/${fecha.getMonth()+1} ${fecha.getHours()}:${String(fecha.getMinutes()).padStart(2,"0")}` : "";
          const itemsStr = (p.items || []).slice(0, 3).map(i => i.nombre).join(", ");
          return <div key={p.id} style={{ ...S.card, padding: "12px 14px", background: T.bgCard, border: T.cardBorder, borderRadius: T.cardRadius, display: "grid", gap: 12 }}>
            <div style={{ minWidth: 0, display: "grid", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: checkoutText }}>{fechaStr}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {calificacion != null && <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 999, background: isDark ? "rgba(59,130,246,0.16)" : "#DBEAFE", border: `1px solid ${isDark ? "rgba(96,165,250,0.35)" : "#BFDBFE"}`, color: isDark ? "#93C5FD" : "#1E3A8A", fontSize: 11, fontWeight: 700, lineHeight: 1 }}>Calificacion {calificacion}/5</span>}
                  <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 999, background: estadoBg, border: `1px solid ${estadoBorder}`, color: estadoColor, fontSize: 11, fontWeight: 700, textTransform: "capitalize", lineHeight: 1 }}>{p.estado}</span>
                </div>
              </div>
              <div style={{ fontSize: 12, color: checkoutTextSec, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{itemsStr}{(p.items||[]).length > 3 ? "..." : ""}</div>
              {p.estado === "rechazado" && motivoRechazoTexto && (
                <div style={{ fontSize: 12, color: isDark ? "#FCA5A5" : "#B42318", lineHeight: 1.45 }}>
                  Motivo: {motivoRechazoTexto}
                </div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: checkoutText }}>$ {formatMoney(p.total || 0)}</div>
              {typeof onOpenTracking === "function" && <button onClick={() => onOpenTracking(getPedidoTrackingKey(p))} style={{ minHeight: 40, minWidth: 84, background: checkoutSoftBg, color: checkoutText, border: checkoutPanelBorder, borderRadius: isModern ? 10 : 0, padding: "8px 14px", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Ver detalle</button>}
            </div>
          </div>;
        })}
      </div>}
    </div>}
    <div className={(isDark || hasCustom) ? undefined : "glass-panel"} style={{ position: "sticky", top: 0, zIndex: 40, margin: "0 0 16px", padding: "12px 0 0", borderBottom: isDark ? "1px solid #334155" : `0.5px solid ${T.border}`, background: T.stickyBg || T.bg }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, border: `0.5px solid ${T.searchBorder}`, borderRadius: 14, padding: "0 10px", background: T.searchBg, boxShadow: "none" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ color: checkoutTextSec, flexShrink: 0 }}><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input aria-label="Buscar productos por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar productos..." style={{ border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 14, height: 36, flex: 1, minWidth: 0, padding: 0, color: checkoutText }} />
          {busqueda && <button aria-label="Limpiar busqueda" onClick={() => setBusqueda("")} style={{ border: "none", background: "none", color: checkoutTextSec, cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2 }}>x</button>}
        </div>
      </div>
      <div style={{ position: "relative" }}>
        <div ref={catsScrollRef} onScroll={(e) => { const el = e.currentTarget; setShowCatsFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 4); }} style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 12, scrollbarWidth: "none" }}>
          <button data-cat-todo onClick={() => setCatActiva(null)} style={{ flexShrink: 0, background: !catActiva ? T.pillActiveBg : checkoutPageSoftBg, color: !catActiva ? menuActiveControlText : checkoutPageText, border: !catActiva ? "none" : `1px solid ${menuAccentBorder}`, borderRadius: 999, fontSize: 13, fontWeight: !catActiva ? 800 : 650, padding: "9px 16px", cursor: "pointer", boxShadow: !catActiva ? "0 8px 18px rgba(15,23,42,0.16)" : "none", transition: "background 0.15s, color 0.15s, box-shadow 0.15s" }}>Todo</button>
          {cats.map((cat) => {
            const active = catActiva === cat;
            return <button key={cat} data-cat={cat} onClick={() => setCatActiva(active ? null : cat)} style={{ flexShrink: 0, background: active ? T.pillActiveBg : checkoutPageSoftBg, color: active ? menuActiveControlText : checkoutPageText, border: active ? "none" : `1px solid ${menuAccentBorder}`, borderRadius: 999, fontSize: 13, fontWeight: active ? 800 : 650, padding: "9px 16px", cursor: "pointer", boxShadow: active ? "0 8px 18px rgba(15,23,42,0.16)" : "none", transition: "background 0.15s, color 0.15s, box-shadow 0.15s" }}>{cat}</button>;
          })}
        </div>
        {showCatsFade && <div style={{ position: "absolute", top: 0, right: 0, width: 48, height: "calc(100% - 12px)", background: `linear-gradient(to right, transparent, ${T.bg})`, opacity: 0.8, pointerEvents: "none" }} />}
      </div>
    </div>
    {menuActivos.length === 0 && !busqueda && <div style={{ ...checkoutCardBase, padding: "16px 18px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>
      No hay productos disponibles en este momento.
    </div>}
    {!catActiva && !busquedaNorm && menuDelDiaItems.length > 0 && <div style={{ marginBottom: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 12px 0", background: isDark ? "rgba(96,165,250,0.16)" : "#EFF6FF", border: `1px solid ${isDark ? "rgba(96,165,250,0.34)" : "#BFDBFE"}`, borderRadius: 10, padding: "9px 14px" }}>
        <span style={{ fontSize: 12, fontWeight: 850, color: isDark ? "#BFDBFE" : "#1E3A8A", textTransform: "uppercase", letterSpacing: 1.4 }}>Menu del dia</span>
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {menuDelDiaItems.map((item) => {
          const enC = carrito.filter((c) => c.itemId === item.id).reduce((a, c) => a + c.qty, 0);
          const imageUrl = getVersionedImageSrc(item?.imagen, item?.imagenVersion);
          const showImage = imageUrl && !itemImageErrorMap[item.id];
          return <div key={`daily-${item.id}`} className="anim-card-hover" style={{ ...S.card, padding: 0, display: "flex", alignItems: "stretch", gap: 0, opacity: cerrado ? .72 : 1, position: "relative", overflow: "hidden", background: checkoutSelectedBg, border: `1px solid ${menuAccentBorder}`, borderRadius: T.cardRadius, boxShadow: isModern ? "0 10px 26px rgba(15,23,42,0.08)" : T.cardShadow, color: checkoutText }}>
            <div style={{ position: "absolute", top: 0, right: 0, background: "#315D99", color: "#fff", fontSize: 11, fontWeight: 800, padding: "3px 10px", borderBottomLeftRadius: isModern ? 10 : 0, letterSpacing: 0.3 }}>Hoy</div>
            <div style={{ width: 92, minHeight: 112, flexShrink: 0, background: productImageFallbackBg, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutTextSec, borderRight: `0.5px solid ${T.border}` }}>
              {showImage
                ? <img src={imageUrl} alt={item.nombre || "Producto"} onError={() => setItemImageErrorMap(prev => ({ ...prev, [item.id]: true }))} style={{ width: "100%", height: "100%", minHeight: 112, objectFit: "cover", display: "block" }} />
                : <span style={{ width: 48, height: 48, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: productImageFallbackIconBg, color: productImageFallbackIconColor }}>Dia</span>}
            </div>
            <div style={{ flex: 1, minWidth: 0, padding: "13px 58px 13px 14px", display: "grid", gap: 7 }}>
              <div style={{ fontSize: 15.5, lineHeight: 1.25, fontWeight: 800, color: checkoutText }}>{item.nombre}</div>
              {(item.menuDelDiaNota || item.descripcion) && <div style={{ fontSize: 12.5, color: checkoutTextSec, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.menuDelDiaNota || item.descripcion}</div>}
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {item.precioOriginal > 0 && <span style={{ fontSize: 13, color: checkoutTextSec, textDecoration: "line-through" }}>$ {formatMoney(item.precioOriginal)}</span>}
                <span style={{ fontSize: 16, fontWeight: 850, color: item.precioOriginal > 0 ? STATUS.error.urgent : checkoutText }}>{getItemPrecioResumen(item)}</span>
                {enC > 0 && <span style={{ display: "inline-flex", alignItems: "center", minHeight: 22, padding: "3px 8px", borderRadius: 999, background: menuAccentSoft, border: `1px solid ${menuAccentBorder}`, color: checkoutText, fontSize: 11, fontWeight: 850 }}>{enC} en pedido</span>}
              </div>
            </div>
            <button onClick={() => abrirPersonalizar(item)} style={{ position: "absolute", right: 12, bottom: 12, width: 36, height: 36, borderRadius: 99, background: cerrado ? checkoutSoftBg : T.btnBg, color: cerrado ? checkoutTextSec : checkoutButtonText, border: cerrado ? checkoutPanelBorder : T.btnBorder, cursor: cerrado ? "default" : "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
          </div>;
        })}
      </div>
    </div>}
    {menuActivos.length > 0 && menuFiltrado.length === 0 && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 13, color: checkoutTextSec }}>No encontramos productos para esa busqueda.</div>}
    {menuFiltrado.length > 0 && categoriasVisibles.length === 0 && catActiva && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 13, color: checkoutTextSec }}>No hay productos en {catActiva} para esa busqueda.</div>}
    {categoriasVisibles.map((cat) => { const esPromo = isPromocat(cat); return <div key={cat} style={{ marginBottom: 28 }}>
      {esPromo
        ? <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 12px 0", background: GRADIENTS.firePromo, borderRadius: 10, padding: "8px 14px" }}>
            <span style={{ fontSize: 15 }}>🔥</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", textTransform: "uppercase", letterSpacing: 1.5 }}>{cat}</span>
          </div>
        : <div style={{ fontSize: 11, fontWeight: 700, color: checkoutPageTextSec, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 10px 2px" }}>{cat}</div>
      }
      <div style={{ display: "grid", gap: 8 }}>
        {menuFiltrado.filter((i) => i.cat === cat).map((item) => {
          const enC = carrito.filter((c) => c.itemId === item.id).reduce((a, c) => a + c.qty, 0);
          const imageUrl = getVersionedImageSrc(item?.imagen, item?.imagenVersion);
          const showImage = imageUrl && !itemImageErrorMap[item.id];
          return <div key={item.id} className="anim-card-hover" style={{ ...S.card, padding: 0, display: "flex", alignItems: "stretch", gap: 0, opacity: cerrado ? .72 : 1, position: "relative", overflow: "hidden", background: T.bgCard, border: checkoutPanelBorder, borderRadius: T.cardRadius, boxShadow: isModern ? "0 10px 26px rgba(15,23,42,0.08)" : T.cardShadow, color: checkoutText, ...(esPromo ? { borderColor: "rgba(255,107,0,0.55)", background: isDark ? "rgba(255,107,0,0.12)" : "rgba(255,107,0,0.08)", borderLeft: `3px solid #FF6B00` } : {}) }}>
            {item.etiqueta && <div style={{ position: "absolute", top: 0, right: 0, background: STATUS.error.urgent, color: "#fff", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderBottomLeftRadius: isModern ? 10 : 0, letterSpacing: 0.3 }}>{item.etiqueta}</div>}
            <div style={{ width: 92, minHeight: 112, flexShrink: 0, background: productImageFallbackBg, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutTextSec, borderRight: `0.5px solid ${T.border}` }}>
              {showImage
                ? <img src={imageUrl} alt={item.nombre || "Producto"} onError={() => setItemImageErrorMap(prev => ({ ...prev, [item.id]: true }))} style={{ width: "100%", height: "100%", minHeight: 112, objectFit: "cover", display: "block" }} />
                : <span style={{ width: 48, height: 48, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: productImageFallbackIconBg, color: productImageFallbackIconColor, boxShadow: isDark ? "none" : "0 8px 18px rgba(15,23,42,0.08)" }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M6 11.5c0-3.04 2.46-5.5 5.5-5.5h1A5.5 5.5 0 0118 11.5V17a1 1 0 01-1 1H7a1 1 0 01-1-1v-5.5z" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M8 14h8M9 9.5h.01M12 8.5h.01M15 9.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </span>}
            </div>
            <div style={{ flex: 1, minWidth: 0, padding: "13px 58px 13px 14px", display: "grid", gap: 7 }}>
              <div style={{ fontSize: 15.5, lineHeight: 1.25, fontWeight: 750, paddingRight: item.etiqueta ? 58 : 22, color: checkoutText }}>{item.nombre}</div>
              {item.descripcion && <div style={{ fontSize: 12.5, color: checkoutTextSec, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.descripcion}</div>}
              {(() => { const us = getItemUnidadesActivas(item); return us.length > 1 ? <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>{us.map(u => <span key={u.id} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 20, border: `1px solid ${menuAccentBorder}`, color: checkoutTextSec, whiteSpace: "nowrap" }}>{u.nombre} · $ {formatMoney(u.precio)}</span>)}</div> : null; })()}
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {item.precioOriginal > 0 && <span style={{ fontSize: 13, color: checkoutTextSec, textDecoration: "line-through" }}>$ {formatMoney(item.precioOriginal)}</span>}
                {(() => { const us = getItemUnidadesActivas(item); if (us.length > 1) return null; return <span style={{ fontSize: 16, fontWeight: 800, color: item.precioOriginal > 0 ? STATUS.error.urgent : checkoutText }}>{getItemPrecioResumen(item)}</span>; })()}
                {item.menuDelDia === true && <Chip c="blue" small>Hoy</Chip>}
                {item.disponibleParaDelivery === false && <Chip c="amber" small>Solo retiro</Chip>}
                {enC > 0 && <span style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  minHeight: 22,
                  padding: "3px 8px",
                  borderRadius: 999,
                  background: menuAccentSoft,
                  border: `1px solid ${menuAccentBorder}`,
                  color: checkoutText,
                  fontSize: 11,
                  fontWeight: 850,
                  lineHeight: 1,
                  whiteSpace: "nowrap",
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: 999, background: checkoutControlColor, opacity: 0.9 }} />
                  {enC} en pedido
                </span>}
              </div>
              {item.grupoVolumen && Array.isArray(item.escalaVolumen) && item.escalaVolumen.length > 0 && <div style={{ marginTop: 6, fontSize: 12, color: "#16A34A", lineHeight: 1.35 }}>
                Combiná: {getEscalasCompactasTexto(item.escalaVolumen)}
              </div>}
            </div>
            <button disabled={cerrado} aria-label={`Agregar ${item.nombre}`} onClick={() => abrirPersonalizar(item)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", flexShrink: 0, width: 40, height: 40, borderRadius: 999, background: cerrado ? checkoutSoftBg : T.btnBg, color: cerrado ? checkoutTextSec : checkoutButtonText, border: cerrado ? checkoutPanelBorder : T.btnBorder, cursor: cerrado ? "not-allowed" : "pointer", opacity: cerrado ? 0.82 : 1, fontSize: 23, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: cerrado ? "none" : `0 10px 22px ${accentColor ? `${accentColor}44` : "rgba(15,23,42,0.2)"}` }}>+</button>
          </div>;
        })}
      </div>
    </div>; })}
    <div style={{ margin: totalItems > 0 ? "18px 0 10px" : "18px 0 0", padding: "18px 8px 8px", textAlign: "center", fontSize: 11.5, lineHeight: 1.4, color: checkoutPageTextSec, opacity: 0.9 }}>
      creado con{" "}
      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        style={{ color: checkoutPageText, fontWeight: 800, textDecoration: "none" }}
      >
        PedidoSimple
      </a>
    </div>
    {cerrado && totalItems === 0 ? <div className={(isDark || hasCustom) ? undefined : "glass-panel"} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, borderTop: `1px solid ${STATUS.error.border}`, background: (isDark || hasCustom) ? T.bg : undefined }}><div style={{ maxWidth: 480, margin: "0 auto", padding: "16px 20px 32px", display: "flex", alignItems: "center", gap: 12 }}><Dot color={STATUS.error.main} /><div><div style={{ fontSize: 14, fontWeight: 500, color: STATUS.error.darkText }}>No estamos tomando pedidos ahora</div><div style={{ fontSize: 12, color: STATUS.error.text, marginTop: 1 }}>{forzarCierre ? (cierreTemporalNota || "Volvemos pronto. Gracias por tu paciencia!") : formatHorarioHoy(hoy) ? `Horario de pedidos hoy: ${formatHorarioHoy(hoy)}` : "Sin horario de pedidos para hoy"}</div></div></div></div>
      : totalItems > 0 && <div className={(isDark || hasCustom) ? undefined : "glass-panel"} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, borderTop: isDark ? "1px solid #334155" : `0.5px solid ${T.border}`, background: T.stickyBg || T.bg }}><div style={{ maxWidth: 480, margin: "0 auto", padding: "12px 14px 24px" }}><button className="anim-card-hover" onClick={() => setStep("carrito")} style={{ width: "100%", background: T.btnBg, color: checkoutButtonText, border: T.btnBorder, borderRadius: 18, padding: "12px 14px", cursor: "pointer", display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 12, alignItems: "center", textAlign: "left", boxShadow: "0 12px 34px rgba(0,0,0,0.28)" }}>
        <span style={{ minWidth: 0, display: "grid", gap: 3 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <span style={{ width: 32, height: 32, borderRadius: 11, background: "rgba(255,255,255,.18)", border: "1px solid rgba(255,255,255,.24)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, lineHeight: 1, fontWeight: 800, flexShrink: 0, paddingTop: 1 }}>{totalItems}</span>
            <span style={{ fontSize: 15, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{totalItems === 1 ? "Producto" : "Productos"} en tu pedido</span>
          </span>
          <span style={{ fontSize: 12, opacity: 0.78, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Revisar carrito y continuar</span>
        </span>
        <span style={{ display: "grid", justifyItems: "end", gap: 3, flexShrink: 0 }}>
          <span style={{ fontSize: 18, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>$ {subtotal.toLocaleString("es-AR")}</span>
          <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.84 }}>Ver pedido</span>
        </span>
      </button></div></div>}
  </div>;

  if (step === "carrito") return <div style={{ ...checkoutPageBase, padding: `18px ${checkoutPagePaddingX} 104px` }}>
    <StepBar />
    <CheckoutHeader
      title="Revisa tu pedido"
      subtitle="Ajusta cantidades o elimina productos antes de continuar."
      backTo="menu"
      backText="Seguir eligiendo"
      chip={<Chip c="gray">{totalItems} {totalItems === 1 ? "item" : "items"}</Chip>}
    />
    <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
      {carrito.map((c, idx) => <div key={c.key} style={{ ...checkoutCardBase, overflow: "hidden", background: checkoutSoftBg }}>
        <div style={{ display: "grid", gridTemplateColumns: c.imagen ? "58px minmax(0, 1fr)" : "minmax(0, 1fr)", gap: 12, padding: "16px" }}>
          {c.imagen && <img src={getVersionedImageSrc(c.imagen, c.imagenVersion)} alt={c.nombre || "Producto"} style={{ width: 58, height: 58, objectFit: "cover", borderRadius: isModern ? 10 : 0, border: `0.5px solid ${T.border}`, flexShrink: 0 }} />}
          <div style={{ minWidth: 0, display: "grid", gap: 12 }}>
            <div style={{ minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "start" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 900, lineHeight: 1.2, color: checkoutText }}>{c.nombre}</div>
                <div style={{ fontSize: 12, color: checkoutTextSec, marginTop: 4, lineHeight: 1.35 }}>{c.ingredientes.map((g) => formatIngredienteTexto(g)).filter(Boolean).join(", ")}</div>
              </div>
              <span style={{ fontSize: 15, fontWeight: 900, minWidth: 84, textAlign: "right", fontVariantNumeric: "tabular-nums", color: checkoutText }}>$ {formatMoney(c.precio * c.qty)}</span>
            {Array.isArray(c.ingredientesQuitados) && c.ingredientesQuitados.length > 0 && (
              <div style={{ gridColumn: "1 / -1", fontSize: 12, color: checkoutWarningText, marginTop: 2 }}>
                Sin: {c.ingredientesQuitados.map((g) => String(g?.nombre || "").trim()).filter(Boolean).join(", ")}
              </div>
            )}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", alignItems: "center", border: `1px solid ${T.searchBorder}`, background: checkoutSoftBg, borderRadius: 999, overflow: "hidden", minHeight: 36 }}>
                <button aria-label={`Disminuir cantidad de ${c.nombre}`} onClick={() => setCarrito((p) => p.map((x) => x.key === c.key ? { ...x, qty: x.qty - 1 } : x).filter((x) => x.qty > 0))} style={{ width: 36, height: 36, border: "none", borderRadius: 0, background: "transparent", color: checkoutText, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
                <span style={{ fontSize: 15, fontWeight: 800, minWidth: 28, textAlign: "center" }}>{c.qty}</span>
                <button aria-label={`Aumentar cantidad de ${c.nombre}`} onClick={() => setCarrito((p) => p.map((x) => x.key === c.key ? { ...x, qty: x.qty + 1 } : x))} style={{ width: 36, height: 36, border: "none", borderRadius: 0, background: "transparent", color: checkoutText, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
              </div>
              <button title="Eliminar item" onClick={() => setCarrito((p) => p.filter((x) => x.key !== c.key))} style={{ height: 36, padding: "0 12px", borderRadius: 999, border: "0.5px solid #E5A4A4", background: "#FFF4F4", color: "#B63A3A", cursor: "pointer", fontSize: 12, fontWeight: 800 }}>Quitar</button>
            </div>
          </div>
        </div>
        {(() => {
          if (!c.grupoVolumen || !(c.escalaVolumen || []).length) return null;
          const primerIndexGrupo = carrito.findIndex((x) => x.grupoVolumen === c.grupoVolumen);
          if (primerIndexGrupo !== idx) return null;
          const grupoItems = carrito.filter((x) => x.grupoVolumen === c.grupoVolumen);
          const totalGrupo = grupoItems.reduce((a, x) => a + (getCantidadGrupoPorItem(x) * Math.max(0, Number(x.qty || 0))), 0);
          const escalas = normalizeEscalasVolumen(grupoItems.flatMap((x) => x.escalaVolumen || []));
          const activa = escalas.find((e) => totalGrupo >= e.desde);
          const siguiente = escalas.filter((e) => totalGrupo < e.desde).sort((a, b) => a.desde - b.desde)[0];
          if (!activa && !siguiente) return null;
          return <div style={{ padding: "0 16px 10px", fontSize: 11, display: "grid", gap: 3 }}>
            {activa && <span style={{ color: checkoutSuccessText, fontWeight: 700 }}>Combo aplicado: {getEscalaTexto(activa)}</span>}
            {!activa && siguiente && <span style={{ color: checkoutTextSec }}>Llevás {totalGrupo} {totalGrupo === 1 ? "unidad" : "unidades"} en este combo.</span>}
            {activa && siguiente && <span style={{ color: checkoutTextSec }}>Te faltan {siguiente.desde - totalGrupo} para {getEscalaTexto(siguiente)}.</span>}
            {!activa && siguiente && <span style={{ color: checkoutTextSec }}>Te faltan {siguiente.desde - totalGrupo} para {getEscalaTexto(siguiente)}.</span>}
            {activa && !siguiente && <span style={{ color: checkoutTextSec }}>Tenés {totalGrupo} {totalGrupo === 1 ? "unidad" : "unidades"} combinadas en este grupo.</span>}
          </div>;
        })()}
      </div>)}
    </div>
    {carrito.length === 0 && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>Tu carrito esta vacio. Agrega productos para continuar.</div>}
    {mitadSinCompletar && <div style={{ ...S.card, padding: "12px 16px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842", display: "flex", alignItems: "center", gap: 8 }}>⚠ Te falta 1 mitad para completar la pizza. Agregá otra mitad antes de continuar.</div>}
    {carrito.length > 0 && cuponesHabilitados && <div style={{ padding: "2px 0 12px", marginBottom: 4, display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, color: checkoutTextSec, fontWeight: 800 }}>Cupón de descuento</div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8 }}>
        <input className="public-checkout-field" value={cuponInput} onChange={(e) => handleCuponInputChange(e.target.value)} placeholder="PROMO10" style={{ ...checkoutCompactFieldStyle, textTransform: "uppercase" }} />
        <button type="button" disabled={validatingCupon} onClick={aplicarCupon} style={{ border: checkoutPanelBorder, background: checkoutSoftBg, color: checkoutText, borderRadius: 12, padding: "0 12px", fontSize: 12, fontWeight: 850, cursor: validatingCupon ? "wait" : "pointer", opacity: validatingCupon ? 0.72 : 1 }}>{validatingCupon ? "Validando" : "Aplicar"}</button>
      </div>
      {cuponResumen && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 13, color: checkoutSuccessText }}>
        <span>{cuponResumen.codigo} aplicado: - $ {formatMoney(cuponResumen.descuento)}</span>
        <button type="button" onClick={() => { setCuponAplicado(null); setCuponInput(""); }} style={{ border: "none", background: "transparent", color: checkoutTextSec, fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 0 }}>Quitar</button>
      </div>}
      {cuponInvalidoPorMinimo && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>El cupón aplicado requiere una compra mínima de $ {Number(cuponVigente.minimo).toLocaleString("es-AR")}.</div>}
    </div>}
    {carrito.length > 0 && <CheckoutSummary />}
    <div className={(isDark || hasCustom) ? undefined : "glass-panel"} style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60, borderTop: `1px solid ${T.border}`, background: T.stickyBg || T.bg }}>
      <div style={{ width: "calc(100% - 24px)", maxWidth: 600, margin: "0 auto", boxSizing: "border-box", padding: `12px ${checkoutPagePaddingX} calc(16px + env(safe-area-inset-bottom, 0px))`, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontSize: 13, color: checkoutPageTextSec }}>Subtotal</span>
          <span style={{ fontSize: 19, fontWeight: 900, color: checkoutPageText }}>$ {Math.max(0, subtotal - descuentoCupon).toLocaleString("es-AR")}</span>
        </div>
        <CheckoutPrimaryButton disabled={carrito.length === 0 || mitadSinCompletar} onClick={() => setStep("datos")}>Continuar con mis datos</CheckoutPrimaryButton>
      </div>
    </div>
  </div>;

  if (step === "datos") return <div style={{ ...checkoutPageBase, padding: `10px ${checkoutPagePaddingX} 18px` }}>
    <StepBar compact />
    <CheckoutHeader
      title="Tus datos"
      subtitle="Completá lo necesario para coordinar el pedido."
      backTo="carrito"
      compact
    />
    <div style={{ ...checkoutCardBase, padding: "12px", marginBottom: 10, display: "grid", gap: 9 }}>
      <label style={compactCheckoutFieldWrapStyle}>
        <span style={compactCheckoutFieldLabelStyle}><span>Nombre completo</span></span>
        <input className="public-checkout-field" autoComplete="name" value={clienteForm.nombre} onChange={(e) => setClienteForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Maria Garcia" style={checkoutCompactFieldStyle} />
      </label>
      <label style={compactCheckoutFieldWrapStyle}>
        <span style={compactCheckoutFieldLabelStyle}><span>Telefono</span><span style={compactCheckoutFieldHintStyle}>WhatsApp o celular</span></span>
        <input className="public-checkout-field" autoComplete="tel" inputMode="tel" type="tel" value={clienteForm.telefono || ""} onChange={(e) => setClienteForm((f) => ({ ...f, telefono: e.target.value }))} placeholder="11 4567-8901" style={checkoutCompactFieldStyle} />
      </label>
      <label style={compactCheckoutFieldWrapStyle}>
        <span style={compactCheckoutFieldLabelStyle}><span>Direccion / referencia</span><span style={compactCheckoutFieldHintStyle}>Calle, altura, piso</span></span>
        <input className="public-checkout-field" autoComplete="street-address" value={clienteForm.direccion} onChange={(e) => setClienteForm((f) => ({ ...f, direccion: e.target.value }))} placeholder="Av. Corrientes 1234, CABA" style={checkoutCompactFieldStyle} />
      </label>
      <label style={compactCheckoutFieldWrapStyle}>
        <span style={compactCheckoutFieldLabelStyle}><span>Comentario</span><span style={compactCheckoutFieldHintStyle}>Opcional</span></span>
        <textarea
          className="public-checkout-field"
          value={comentarioPedido}
          onChange={(e) => setComentarioPedido(e.target.value)}
          placeholder="Ej: Sin cebolla, tocar timbre 2 veces, etc."
          rows={2}
          maxLength={280}
          style={{ ...checkoutCompactFieldStyle, resize: "none", minHeight: 52, fontFamily: "inherit", lineHeight: 1.35 }}
        />
      </label>
    </div>
    {(!clienteForm.nombre.trim() || !clienteForm.telefono?.trim() || !clienteForm.direccion.trim()) && <div style={{ fontSize: 11.5, color: checkoutTextSec, margin: "0 2px 8px", lineHeight: 1.35 }}>Completá nombre, telefono y direccion para seguir.</div>}
    <CheckoutPrimaryButton disabled={!clienteForm.nombre.trim() || !clienteForm.telefono?.trim() || !clienteForm.direccion.trim()} onClick={() => setStep("envio")}>Elegir entrega</CheckoutPrimaryButton>
  </div>;

  if (step === "envio") return <div style={{ ...checkoutPageBase, padding: `18px ${checkoutPagePaddingX} 28px` }}>
    <StepBar />
    <CheckoutHeader title="Tipo de envio" subtitle="Elegí cómo querés recibir tu pedido." backTo="datos" />
    <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
      {enviosActivos.map((e) => {
        const estaCerrado = !e.abierto;
        return <div
          key={e.id}
          onClick={() => { if (!estaCerrado) setEnvioSel(e); }}
          style={{
            ...checkoutCardBase,
            padding: "14px 16px",
            cursor: estaCerrado ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: estaCerrado ? 0.72 : 1,
            border: envioSelActual?.id === e.id ? `2px solid ${checkoutControlColor}` : checkoutPanelBorder,
            background: envioSelActual?.id === e.id ? checkoutSelectedBg : T.bgCard,
          }}
        >
          <div style={{ width: 20, height: 20, borderRadius: 999, border: `2px solid ${envioSelActual?.id === e.id ? checkoutControlColor : menuAccentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{envioSelActual?.id === e.id && <div style={{ width: 10, height: 10, borderRadius: 999, background: checkoutControlColor }} />}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, color: checkoutText, fontWeight: 750 }}>{e.tipo}</div>
            <div style={{ fontSize: 13, color: checkoutTextSec, marginTop: 2 }}>{e.costo === 0 ? "Sin costo adicional" : `+ $ ${e.costo.toLocaleString("es-AR")}`}</div>
            {e.cerradoPorPedidos && <div style={{ fontSize: 12, color: checkoutTextSec, marginTop: 4 }}>No disponible fuera del horario de pedidos{formatHorarioHoy(hoy) ? `  Hoy: ${formatHorarioHoy(hoy)}` : ""}</div>}
            {!e.cerradoPorPedidos && e.usaHorarioPropio && <div style={{ fontSize: 12, color: checkoutTextSec, marginTop: 4 }}>{e.abierto ? "Disponible ahora" : "Cerrado ahora"}{formatHorarioHoy(e.hoyHorario) ? `  Hoy: ${formatHorarioHoy(e.hoyHorario)}` : ""}</div>}
          </div>
          {envioSelActual?.id === e.id && <Chip c="green">Seleccionado</Chip>}
          {estaCerrado && <Chip c="red">Cerrado</Chip>}
        </div>;
      })}
    </div>
    {enviosActivos.length === 0 && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>No hay tipos de envio activos.</div>}
    {carritoTieneSoloRetiro && <div style={{ ...S.card, padding: "12px 14px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842" }}>Este pedido incluye productos solo para retiro en local. El delivery queda deshabilitado.</div>}
    {envioSelActual && <CheckoutSummary includeEnvio compact />}
    <CheckoutPrimaryButton disabled={!envioSelActual} onClick={() => setStep("pago")}>Elegir pago</CheckoutPrimaryButton>
  </div>;

  if (step === "pago") return <div style={{ ...checkoutPageBase, padding: `18px ${checkoutPagePaddingX} 28px` }}>
    <StepBar />
    <CheckoutHeader title="Metodo de pago" subtitle="Confirmá el pago y revisá el total antes de enviar." backTo="envio" />
    <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
      {comercio.pagos.filter((p) => p.on).map((p) => {
        const metodoTransferencia = isTransferenciaMetodo(p.metodo);
        const metodoMercadoPago = normalizeText(p.metodo) === "mercado pago";
        const transferenciaDisabled = metodoTransferencia && !transferenciaConfigurada;
        const mercadoPagoDisabled = metodoMercadoPago && !mercadoPagoConfigurado;
        const disabled = transferenciaDisabled || mercadoPagoDisabled;
        return <div
          key={p.id}
          onClick={() => {
            if (disabled) {
              if (typeof notify === "function") {
                if (transferenciaDisabled) {
                  notify("Este comercio no tiene alias o CBU/CVU para transferencia.", "error");
                } else if (mercadoPagoDisabled) {
                  notify(mercadoPagoMensajeBloqueo, "error");
                }
              }
              return;
            }
            setPagoSel(p);
            if (normalizeText(p.metodo) !== "efectivo") setEfectivoCon("");
          }}
          style={{
            ...checkoutCardBase,
            padding: "14px 16px",
            cursor: disabled ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: disabled ? 0.72 : 1,
            border: pagoSel?.id === p.id ? `2px solid ${checkoutControlColor}` : checkoutPanelBorder,
            background: pagoSel?.id === p.id ? checkoutSelectedBg : T.bgCard,
          }}
        >
          <div style={{ width: 20, height: 20, borderRadius: 999, border: `2px solid ${pagoSel?.id === p.id ? checkoutControlColor : menuAccentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {pagoSel?.id === p.id && <div style={{ width: 10, height: 10, borderRadius: 999, background: checkoutControlColor }} />}
          </div>
          <span style={{ flex: 1, fontSize: 15, color: checkoutText, fontWeight: 750 }}>{p.metodo}</span>
          {disabled && <Chip c="red" small>{mercadoPagoDisabled && mercadoPagoConfigState.loading ? "Verificando" : "No disponible"}</Chip>}
          {pagoSel?.id === p.id && !disabled && <Chip c="green">Seleccionado</Chip>}
        </div>;
      })}
    </div>
    {!envioSeleccionado && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>Selecciona un tipo de envio disponible para continuar.</div>}
    {!orderBackendReady && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-danger)", background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)" }}>Conexion con base de datos no disponible. No se pueden enviar pedidos ahora.</div>}
    {pagoSel && envioSeleccionado && <><CheckoutSummary includeEnvio />
      {pagoEsEfectivo && <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "baseline", flexWrap: "wrap", gap: 6, color: checkoutPageTextSec }}><span style={{ fontSize: 13, fontWeight: 700 }}>Pagás con ($)</span><span style={{ fontSize: 12 }}>Total: $ {total.toLocaleString("es-AR")}</span></div>
          <input className="public-checkout-field" aria-label="Monto de dinero en efectivo" type="number" min={total} step="1" value={efectivoCon} onChange={(e) => setEfectivoCon(e.target.value)} placeholder={`Ej: ${Math.ceil(total / 1000) * 1000}`} style={checkoutFieldStyle} />
        {!montoEfectivoValido && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginTop: 4 }}>Ingresa un monto igual o mayor al total.</div>}
      </div>}
      {pagoEsMercadoPago && <div style={{ marginBottom: 14, ...checkoutCardBase, padding: "12px 14px", background: checkoutSoftBg, boxShadow: "none" }}>
        <div style={{ fontSize: 13, color: checkoutTextSec }}>
          Al confirmar, te redirigimos a Mercado Pago para completar el pago.
        </div>
        {mercadoPagoBloqueado && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginTop: 6 }}>
          {mercadoPagoMensajeBloqueo}
        </div>}
      </div>}
      {pagoEsTransferencia && <div style={{ marginBottom: 14, ...checkoutCardBase, padding: "12px 14px", background: checkoutSoftBg, boxShadow: "none" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: checkoutTextSec, textTransform: "uppercase", letterSpacing: .7, marginBottom: 8 }}>Datos para transferencia</div>
        {!transferenciaConfigurada && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Este comercio aun no configuro alias o CBU/CVU.</div>}
        {transferenciaInfo.titular && <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "2px 0" }}><span style={{ color: checkoutTextSec }}>Titular</span><span style={{ textAlign: "right" }}>{transferenciaInfo.titular}</span></div>}
        {transferenciaInfo.alias && <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "2px 0" }}><span style={{ color: checkoutTextSec }}>Alias</span><span style={{ textAlign: "right" }}>{transferenciaInfo.alias}</span></div>}
        {transferenciaInfo.cbu && <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "2px 0" }}><span style={{ color: checkoutTextSec }}>CBU</span><span style={{ textAlign: "right" }}>{transferenciaInfo.cbu}</span></div>}
        {transferenciaInfo.cuit && <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "2px 0" }}><span style={{ color: checkoutTextSec }}>CUIT</span><span style={{ textAlign: "right" }}>{transferenciaInfo.cuit}</span></div>}
        {recargoTransferencia > 0 && <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, color: checkoutTextSec, padding: "6px 0 2px", borderTop: checkoutPanelBorder }}><span>Recargo por transferencia ({recargoTransferenciaPorcentaje}%)</span><span style={{ fontWeight: 750 }}>+ $ {formatMoney(recargoTransferencia)}</span></div>}
        {transferenciaWhatsapp && <div style={{ marginTop: 8 }}>
          <a href={transferenciaWhatsapp} target="_blank" rel="noreferrer" style={{ fontSize: 13, textDecoration: "none", color: checkoutSuccessText, fontWeight: 750 }}>
            Enviar comprobante por WhatsApp
          </a>
        </div>}
      </div>}
      {mitadSinCompletar && <div style={{ ...S.card, padding: "12px 16px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842", display: "flex", alignItems: "center", gap: 8 }}>⚠ Te falta 1 mitad para completar el pedido. Volvé al carrito y agregá la otra mitad.</div>}
      <CheckoutPrimaryButton disabled={sendingPedido || !orderBackendReady || !montoEfectivoValido || transferenciaBloqueada || mercadoPagoBloqueado || mitadSinCompletar} onClick={async () => {
        if (sendingPedido) return;
        if (transferenciaBloqueada) {
          if (typeof notify === "function") {
            notify("No se puede pagar por transferencia: faltan alias/CBU/CVU del comercio.", "error");
          }
          return;
        }
        if (mercadoPagoBloqueado) {
          if (typeof notify === "function") {
            notify(mercadoPagoMensajeBloqueo, "error");
          }
          return;
        }
        setSendingPedido(true);
        const cuponPedido = cuponResumen ? { codigo: cuponResumen.codigo, descuento: cuponResumen.descuento } : null;
        const descuentoCuponPedido = cuponResumen ? cuponResumen.descuento : 0;
        const pagoPedido = pagoEsEfectivo
          ? { ...pagoSel, estado: "pendiente_entrega", montoCon: montoEfectivo, cambio: Math.max(0, montoEfectivo - total), ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) }
          : pagoEsMercadoPago
            ? { ...pagoSel, estado: "pendiente_acreditacion", mpPaymentStatus: "pending", ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) }
          : pagoEsTransferencia
            ? { ...pagoSel, transferencia: transferenciaInfo, comprobanteWhatsapp: transferenciaWhatsapp, recargoPorcentaje: recargoTransferenciaPorcentaje, recargoMonto: recargoTransferencia, estado: "pendiente_comprobante", ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) }
            : { ...pagoSel, ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) };
        const comentario = String(comentarioPedido || "").trim();
        const result = await onNuevoPedido({ comercioId: comercio.id, estado: "pendiente", hora: new Date().toISOString(),
          cliente: { ...clienteForm, comentario },
          items: carrito.map((c) => ({
            itemId: c.itemId,
            nombre: c.nombre,
            disponibleParaDelivery: c.disponibleParaDelivery !== false,
            qty: c.qty,
            precio: c.precio,
            precioBase: c.precioBase,
            precioExtras: c.precioExtras,
            ingredientes: c.ingredientes.map((g) => ({
              ...(g?.id != null ? { id: g.id } : {}),
              nombre: String(g?.nombre || "").trim(),
              ...(Number(g?.extra || 0) > 0 ? { extra: Number(g.extra) } : {}),
            })).filter((g) => g.nombre),
            ingredientesQuitados: Array.isArray(c.ingredientesQuitados)
              ? c.ingredientesQuitados
                .map((g, idx) => ({
                  id: g?.id ?? idx + 1,
                  nombre: String(g?.nombre || "").trim(),
                }))
                .filter((g) => g.nombre)
              : [],
            unidad: c.unidad ? { ...c.unidad } : null,
            grupoCantidad: c.grupoCantidad,
            grupoVolumen: c.grupoVolumen || null,
            escalaVolumen: Array.isArray(c.escalaVolumen) ? c.escalaVolumen.map((escala) => ({ ...escala })) : [],
          })),
          envio: envioSeleccionado, pago: pagoPedido, ...(cuponPedido ? { cupon: cuponPedido } : {}), total }, { requireMercadoPagoCheckout: pagoEsMercadoPago });
        if (result?.ok) {
          saveClienteFormToStorage(clienteForm);
          // Limpiar carrito del estado y localStorage al confirmar (antes de cualquier redirect)
          setCarrito([]);
          if (carritoStorageKey) try { localStorage.removeItem(carritoStorageKey); } catch {}
          if (pagoEsMercadoPago) {
            const initPoint = String(result?.checkout?.initPoint || "").trim();
            if (initPoint && typeof window !== "undefined") {
              setSendingPedido(false);
              window.location.href = initPoint;
              return;
            }
            if (typeof notify === "function") {
              notify("No se pudo iniciar Mercado Pago. El pedido no se genero. Elegi otro metodo de pago.", "error");
            }
            setSendingPedido(false);
            return;
          }
          const pedidoId = result?.pedido?.id ?? null;
          const pedidoTrackId = getPedidoTrackingKey(result?.pedido);
          guardarEnHistorial(pedidoTrackId || pedidoId);
          setPedidoConfirmadoId(pedidoId);
          setPedidoConfirmado(result?.pedido ?? null);
          setStep("confirmado");
          if ((pedidoTrackId || pedidoId) && typeof window !== "undefined") {
            const url = new URL(window.location);
            url.searchParams.set("pedidoConfirmado", pedidoTrackId || pedidoId);
            window.history.pushState({}, "", url.toString());
          }
        } else {
          const defaultError = pagoEsMercadoPago
            ? "No se pudo iniciar Mercado Pago. El pedido no se genero. Elegi otro metodo de pago."
            : "No se pudo guardar el pedido. Verifica la conexion e intenta nuevamente.";
          if (typeof notify === "function") {
            notify(String(result?.error?.message || defaultError), "error");
          } else if (typeof window !== "undefined") {
            window.alert(defaultError);
          }
        }
        setSendingPedido(false);
      }}>{sendingPedido ? "Guardando..." : "Confirmar pedido"}</CheckoutPrimaryButton></>}
  </div>;

  return <div style={{ maxWidth: 480, margin: "0 auto", padding: "48px 0", textAlign: "center" }}>
    <div style={{ width: 72, height: 72, borderRadius: 99, background: "#EAF3DE", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}><svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="#27500A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    <div style={{ fontWeight: 500, fontSize: 22, marginBottom: 8 }}>Pedido confirmado!</div>
    <div style={{ fontSize: 14, color: "var(--color-text-secondary)", marginBottom: 4 }}>Tu pedido en {comercio.nombre} fue recibido.</div>
    <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 20 }}>El comercio lo esta revisando.</div>
    <div style={{ ...S.card, padding: "18px 20px", marginBottom: 20, textAlign: "left", border: "1px solid #BBF7D0", background: "#F0FDF4" }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", textTransform: "uppercase", letterSpacing: .7, marginBottom: 10 }}>Estado del pedido</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, marginBottom: 14 }}>
        {seguimientoSteps.map((stepInfo, idx) => {
          const active = !pedidoConfirmadoRechazado && idx === seguimientoStepIndex;
          const done = !pedidoConfirmadoRechazado && idx < seguimientoStepIndex;
          return <div key={stepInfo.label} style={{ minWidth: 0, display: "grid", gap: 6, justifyItems: "center" }}>
            <div style={{ width: 24, height: 24, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, background: active ? "#16A34A" : done ? "#BBF7D0" : "#DCFCE7", color: active ? "#fff" : "#166534", border: `1px solid ${active ? "#16A34A" : "#BBF7D0"}` }}>{done ? "✓" : idx + 1}</div>
            <div style={{ fontSize: 11, lineHeight: 1.2, textAlign: "center", color: active ? "#14532D" : "#4B5563", fontWeight: active ? 700 : 500 }}>{stepInfo.label}</div>
          </div>;
        })}
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: pedidoConfirmadoRechazado ? "#991B1B" : "#14532D", marginBottom: 4 }}>Ahora: {seguimientoEstadoLabel}</div>
      <div style={{ fontSize: 13, color: pedidoConfirmadoRechazado ? "#991B1B" : "#166534", lineHeight: 1.45, marginBottom: 14 }}>
        {pedidoConfirmadoRechazado ? (pedidoConfirmado?.motivoRechazoTexto || "El comercio no pudo tomar este pedido.") : "Desde el seguimiento vas a ver cuando el comercio acepte, prepare y envie tu pedido."}
      </div>
    </div>
    {mostrarCalificacionConfirmado && <div style={{ ...S.card, padding: "16px 18px", marginBottom: 20, textAlign: "left", border: "1px solid #FDE68A", background: "linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#92400E", textTransform: "uppercase", letterSpacing: .6 }}>Calificacion del pedido</div>
        <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 9px", borderRadius: 999, background: "rgba(245,158,11,0.18)", border: "1px solid #FCD34D", color: "#92400E", fontSize: 11, fontWeight: 700 }}>1 a 5 estrellas</span>
      </div>
      {pedidoConfirmadoCalificacion != null ? <>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
          {[1, 2, 3, 4, 5].map((score) => <StarIcon key={score} filled={score <= pedidoConfirmadoCalificacion} size={20} />)}
          <span style={{ fontSize: 15, fontWeight: 700, color: "#92400E", marginLeft: 4 }}>{pedidoConfirmadoCalificacion}/5</span>
        </div>
        <div style={{ fontSize: 13, color: "#92400E", fontWeight: 600 }}>{calificacionEtiquetas[pedidoConfirmadoCalificacion]}</div>
      </> : <>
        <div style={{ fontSize: 13, color: "#92400E", marginBottom: 10, lineHeight: 1.45 }}>Tu pedido ya fue entregado. Contanos como te fue.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8, justifyContent: "center" }}>
          {[1, 2, 3, 4, 5].map((score) => {
            const active = Number(calificacionSeleccionada) === score;
            const selected = normalizeCalificacion(calificacionSeleccionada);
            return <button
              key={score}
              type="button"
              disabled={enviandoCalificacion}
              onClick={() => setCalificacionSeleccionada(score)}
              style={{
                width: 50,
                height: 50,
                borderRadius: 12,
                border: active ? "1px solid #F59E0B" : "1px solid #D1D5DB",
                background: active ? "rgba(245,158,11,0.16)" : "#fff",
                color: active ? "#92400E" : "#374151",
                fontWeight: 700,
                cursor: enviandoCalificacion ? "default" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: active ? "0 6px 16px rgba(245,158,11,0.25)" : "none",
                transform: active ? "translateY(-1px)" : "none",
                transition: "all 0.15s ease",
              }}
              aria-label={`Puntuar ${score} estrella${score === 1 ? "" : "s"}`}
              title={`${score}/5`}
            >
              <StarIcon filled={active || (selected != null && score <= selected)} size={24} />
            </button>;
          })}
        </div>
        <div style={{ fontSize: 12, color: "#92400E", textAlign: "center", marginBottom: 10, fontWeight: 600 }}>
          {normalizeCalificacion(calificacionSeleccionada)
            ? `${calificacionSeleccionada}/5 · ${calificacionEtiquetas[calificacionSeleccionada]}`
            : "Selecciona un puntaje"}
        </div>
        <Btn full primary disabled={enviandoCalificacion || normalizeCalificacion(calificacionSeleccionada) == null} onClick={enviarCalificacionConfirmado}>
          {enviandoCalificacion ? "Guardando..." : "Enviar calificacion"}
        </Btn>
      </>}
    </div>}
    <div style={{ ...S.card, padding: "18px 20px", marginBottom: 20, textAlign: "left" }}>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>Para: {clienteForm.nombre}  Tel: {clienteForm.telefono}  {clienteForm.direccion}</div>
      {String(comentarioPedido || "").trim() && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 10 }}><span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>Comentario:</span> {String(comentarioPedido).trim()}</div>}
      {pagoEsMercadoPago && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 10 }}>
        <span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>Mercado Pago:</span> pago pendiente de acreditacion.
      </div>}
      {pagoEsTransferencia && (pedidoConfirmado?.pago?.comprobanteTransferenciaRecibido ?
        <div style={{ marginBottom: 16, padding: "12px 14px", background: "linear-gradient(180deg, #ECFDF3 0%, #E8F7EE 100%)", border: "1px solid #4CAF50", borderRadius: 12, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 1px 0 rgba(34,197,94,0.08)" }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: "#22C55E", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, flexShrink: 0 }}>✓</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", borderRadius: 999, border: "1px solid #86EFAC", background: "#DCFCE7", color: "#166534", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: .45, marginBottom: 5 }}>Pago acreditado</div>
            <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>Tu transferencia fue verificada por el comercio.</div>
          </div>
        </div>
        : <div style={{ marginBottom: 16, padding: "12px 14px", background: "linear-gradient(180deg, #F0FDF4 0%, #ECFDF5 100%)", border: `1px solid ${SOCIAL.whatsapp}`, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", borderRadius: 999, border: "1px solid #86EFAC", background: "#DCFCE7", color: "#0B5E52", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: .45, marginBottom: 5 }}>Comprobante pendiente</div>
            <div style={{ fontSize: 13, color: "#0B5E52", fontWeight: 600 }}>Envía el comprobante para acreditar el pago.</div>
            <div style={{ fontSize: 12, color: "#0F766E", marginTop: 3 }}>Cuando lo validen, este estado cambiará automáticamente.</div>
          </div>
          {(pedidoConfirmadoId ? getTransferenciaWhatsappConPedido(pedidoConfirmadoId) : transferenciaWhatsapp) && <a href={pedidoConfirmadoId ? getTransferenciaWhatsappConPedido(pedidoConfirmadoId) : transferenciaWhatsapp} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#fff", background: SOCIAL.whatsapp, borderRadius: 8, padding: "10px 14px", textDecoration: "none", flexShrink: 0, whiteSpace: "nowrap", boxShadow: "0 6px 16px rgba(37,211,102,0.25)" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
            Enviar comprobante
          </a>}
        </div>
      )}
      {pagoEsTransferencia && <div style={{ marginBottom: 16, ...S.card, padding: "16px 18px", background: "#E6F1FB", borderLeft: "4px solid #0C447C" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#0C447C", textTransform: "uppercase", letterSpacing: .7, marginBottom: 12 }}>🏦 Datos para transferencia</div>
        {transferenciaInfo.alias && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 0", marginBottom: 10, borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: "#0C447C", textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Alias</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#0C447C" }}>{transferenciaInfo.alias}</div>
          </div>
          <button onClick={() => { navigator.clipboard.writeText(transferenciaInfo.alias); typeof notify === "function" && notify("Alias copiado!", "success"); }} style={{ flexShrink: 0, background: "#0C447C", color: "#fff", border: "none", borderRadius: 6, padding: "6px 10px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>📋 Copiar</button>
        </div>}
        {transferenciaInfo.cbu && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>CBU</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{transferenciaInfo.cbu}</span></div>}
        {transferenciaInfo.cuit && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>CUIT</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{transferenciaInfo.cuit}</span></div>}
        {transferenciaInfo.titular && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>Titular</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{transferenciaInfo.titular}</span></div>}
      </div>}
      {carrito.map((c) => <div key={c.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "4px 0" }}><span>{c.nombre} {c.qty}</span><span style={{ color: "var(--color-text-secondary)" }}>$ {formatMoney(c.precio * c.qty)}</span></div>)}
      <Divider m="10px 0" />
      {Number(pedidoConfirmado?.pago?.descuentoCupon || 0) > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0", color: "#16A34A" }}><span>Cupón {pedidoConfirmado?.pago?.cupon?.codigo || ""}</span><span>- $ {Number(pedidoConfirmado.pago.descuentoCupon).toLocaleString("es-AR")}</span></div>}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>{(envioSeleccionado || pedidoConfirmado?.envio)?.tipo || "Envio"}</span><span>{Number((envioSeleccionado || pedidoConfirmado?.envio)?.costo ?? 0) === 0 ? "Gratis" : `$ ${Number((envioSeleccionado || pedidoConfirmado?.envio)?.costo ?? 0).toLocaleString("es-AR")}`}</span></div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 500, paddingTop: 8 }}><span>Total</span><span>$ {Number(pedidoConfirmado?.total || total).toLocaleString("es-AR")}</span></div>
    </div>
    {pagoEsMercadoPago && pedidoConfirmadoId && typeof onCreateMercadoPagoCheckout === "function" && (
      <Btn full primary onClick={async () => {
        const checkout = await onCreateMercadoPagoCheckout({ pedidoId: pedidoConfirmadoId, comercioId: comercio.id });
        if (checkout?.ok && checkout?.data?.initPoint && typeof window !== "undefined") {
          window.location.href = checkout.data.initPoint;
          return;
        }
        if (typeof notify === "function") {
          notify("No se pudo abrir Mercado Pago. Intenta nuevamente en unos segundos.", "error");
        }
      }}>
        Pagar con Mercado Pago
      </Btn>
    )}
    <Btn full onClick={() => {
      // Limpiar localStorage sincronicamente ANTES de todo
      if (carritoStorageKey) try { localStorage.removeItem(carritoStorageKey); } catch {}
      setCarrito([]);
      setStep("menu");
      setEnvioSel(null); setPagoSel(null); setEfectivoCon("");
      setComentarioPedido(""); setPedidoConfirmadoId(null); setPedidoConfirmado(null);
      setClienteForm(loadClienteFormFromStorage());
      // Limpiar URL
      if (typeof window !== "undefined") {
        const url = new URL(window.location);
        url.searchParams.delete("pedidoConfirmado");
        window.history.replaceState({}, "", url.toString());
      }
    }}>Hacer otro pedido</Btn>
  </div>;
}

