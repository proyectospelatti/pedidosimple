import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppCard,
  ResponsiveTabs,
  SecondaryButton,
  SectionHeader,
} from "../ui/designSystem";
import { STATUS, SOCIAL } from "../ui/colors";
import { isMenuItemAvailableNow } from "../lib/itemAvailability";
import { commerceZone, commerceDateKey, commerceDateTime } from '../lib/commerceTime';
import { formatCommercePrice, commerceCurrency } from '../lib/commerceCurrency';
import { getDetalleCustomizaciones, formatTicketCustomizaciones, getItemGruposOpciones } from '../lib/pedidoCustomizations';

/** Escala compartida: controles compactos y todas las cajas principales a 14 px. */
const R = "var(--border-radius-sm, 8px)";
const BOX_R = "var(--border-radius-lg, 14px)";
const PEDIDO_RECHAZO_MOTIVOS = [
  { code: "sin_stock", label: "Sin stock del producto solicitado" },
  { code: "fuera_zona", label: "Fuera de zona de entrega" },
  { code: "cerrado", label: "Ya no estamos tomando pedidos" },
  { code: "demora_alta", label: "Demora estimada muy alta" },
  { code: "datos_incompletos", label: "Datos de entrega incompletos" },
  { code: "pago_no_disponible", label: "Medio de pago no disponible" },
  { code: "no_confirmado", label: "No pudimos confirmar el pedido" },
  { code: "otro", label: "Otro motivo" },
];

/** Altura única para la barra de acciones de cada pedido (alineado con MUI `small`) */
const PEDIDO_ACTION_H = 40;
const pedidoActionSecondarySx = {
  minHeight: PEDIDO_ACTION_H,
  height: PEDIDO_ACTION_H,
  maxHeight: PEDIDO_ACTION_H,
  fontSize: 13,
  fontWeight: 650,
  whiteSpace: "nowrap",
  px: 1.5,
  py: 0,
  lineHeight: 1,
  boxSizing: "border-box",
};
const PEDIDO_CARD_SECTION = {
  background: "var(--color-background-secondary)",
  border: "1px solid var(--color-border-tertiary)",
  borderRadius: R,
};
const PEDIDO_DETAIL_SECTION = {
  background: "var(--color-background-secondary)",
  border: "1px solid var(--color-border-tertiary)",
  borderRadius: R,
  padding: "12px 14px",
};

function getPedidoCuponCodigo(pedido) {
  return String(
    pedido?.pago?.cupon?.codigo
    || pedido?.pago?.codigoCupon
    || pedido?.cupon?.codigo
    || pedido?.codigoCupon
    || "",
  ).trim().toUpperCase();
}

// ─── SVG Icon helpers ────────────────────────────────────────────────────────
function IconLocation({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M8 1.5A4.5 4.5 0 0 1 12.5 6c0 3-4.5 8.5-4.5 8.5S3.5 9 3.5 6A4.5 4.5 0 0 1 8 1.5z" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="8" cy="6" r="1.5" stroke={color} strokeWidth="1.4" />
    </svg>
  );
}
function IconPhone({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M3 2h2.5l1 3-1.5 1A9 9 0 0 0 9 11l1-1.5 3 1V13a1 1 0 0 1-1 1C5 14 2 7 2 4a1 1 0 0 1 1-2z" stroke={color} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
function IconComment({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M14 10a2 2 0 0 1-2 2H5l-3 2V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6z" stroke={color} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
function IconPackage({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <rect x="1.5" y="5" width="13" height="9.5" rx="1" stroke={color} strokeWidth="1.4" />
      <path d="M1.5 5l2-3.5h9l2 3.5" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M6 5v4h4V5" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}
function IconMoto({ size = 14, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0 }}>
      <circle cx="4.5" cy="13.5" r="2.5" stroke={color} strokeWidth="1.4" />
      <circle cx="15.5" cy="13.5" r="2.5" stroke={color} strokeWidth="1.4" />
      <path d="M7 13.5h5.5M10 13.5l-2-5h4l2 3-4 2z" stroke={color} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M8 8.5L6.5 6H9l1.5 2.5" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}
function IconSearch({ size = 15, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <circle cx="7" cy="7" r="4.5" stroke={color} strokeWidth="1.5" />
      <path d="M10.5 10.5L14 14" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
function IconX({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M3 3l10 10M13 3L3 13" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconKanban({ size = 14, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <rect x="1" y="2" width="4" height="12" rx="1" stroke={color} strokeWidth="1.4" />
      <rect x="6" y="2" width="4" height="8" rx="1" stroke={color} strokeWidth="1.4" />
      <rect x="11" y="2" width="4" height="10" rx="1" stroke={color} strokeWidth="1.4" />
    </svg>
  );
}
function IconList({ size = 14, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M2 4h12M2 8h12M2 12h12" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function IconNote({ size = 13, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M9.5 1.5H3a1 1 0 00-1 1v11a1 1 0 001 1h10a1 1 0 001-1V5.5L9.5 1.5z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M9.5 1.5V5.5H13.5" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M5 8h6M5 10.5h4" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function IconUrgent({ size = 14, color = "#E8390E" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M8 2L14.5 13.5H1.5L8 2z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6v3.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="11.5" r="0.6" fill={color} />
    </svg>
  );
}

// ─── Skeleton loader ─────────────────────────────────────────────────────────
function SkeletonCard() {
  const pulse = {
    background: "linear-gradient(90deg, var(--color-background-secondary) 25%, var(--color-background-tertiary) 50%, var(--color-background-secondary) 75%)",
    backgroundSize: "200% 100%",
    animation: "skeletonPulse 1.4s ease-in-out infinite",
    borderRadius: R,
  };
  return (
    <AppCard sx={{ borderRadius: BOX_R, p: "14px 16px", display: "grid", gap: 1.2 }}>
      <style>{`@keyframes skeletonPulse { 0%{background-position:200% 0} 100%{background-position:-200% 0} }`}</style>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ ...pulse, width: 52, height: 16 }} />
        <div style={{ ...pulse, width: 72, height: 20 }} />
        <div style={{ marginLeft: "auto", ...pulse, width: 48, height: 12 }} />
      </div>
      <div style={{ ...pulse, width: "55%", height: 14 }} />
      <div style={{ ...pulse, width: "75%", height: 12 }} />
      <div style={{ ...pulse, width: "40%", height: 12 }} />
      <div style={{ ...pulse, height: 32, marginTop: 4 }} />
      <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
        <div style={{ ...pulse, width: 70, height: 22 }} />
        <div style={{ ...pulse, width: 90, height: 22 }} />
      </div>
    </AppCard>
  );
}

export default function VistaPedidos({
  comercioId,
  comercioNombre,
  comercioLocation = {},
  comercioTicketAnchoMm = 80,
  comercioTicket = {},
  pedidoDemoradoHabilitado = false,
  pedidoDemoradoUmbralMinutos = 45,
  pedidos,
  comercioMenu = [],
  comercioEnvios = [],
  comercioPagos = [],
  onCreateManualPedido,
  onUpdatePedido,
  onDeletePedido,
  pendingPedidoIds = [],
  isMobile,
  estados,
  deliveryUsers = [],
  ui,
  utils,
}) {
  const [filtro, setFiltro] = useState("activos");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [urgenteOptimistic, setUrgenteOptimistic] = useState({});
  const [busqueda, setBusqueda] = useState("");
  const [modoKanban, setModoKanban] = useState(false);
  const HISTORIAL_PAGE_SIZE = 30;
  const [historialLimit, setHistorialLimit] = useState(HISTORIAL_PAGE_SIZE);
  function cambiarTab(nuevoTab) { setFiltro(nuevoTab); setFiltroEstado("todos"); setBusqueda(""); setHistorialLimit(HISTORIAL_PAGE_SIZE); }
  function isPedidoUrgente(ped) {
    if (Object.hasOwn(urgenteOptimistic, ped.id)) return urgenteOptimistic[ped.id];
    return Boolean(ped.urgente);
  }
  const isPedidoUpdating = (pedidoOrId) => {
    const id = typeof pedidoOrId === "object" ? pedidoOrId?.id : pedidoOrId;
    if (id == null) return false;
    if (pendingPedidoIds instanceof Set) return pendingPedidoIds.has(String(id));
    if (Array.isArray(pendingPedidoIds)) return pendingPedidoIds.map(String).includes(String(id));
    return false;
  };
  function toggleUrgente(ped) {
    if (isPedidoUpdating(ped)) return;
    const nextVal = !isPedidoUrgente(ped);
    setUrgenteOptimistic(prev => ({ ...prev, [ped.id]: nextVal }));
    onUpdatePedido(ped.id, { urgente: nextVal });
  }
  const [detalle, setDetalle] = useState(null);
  const [recentlyClosed, setRecentlyClosed] = useState({});
  const prevActivosIdsRef = useRef(null);
  const prevPendientesRef = useRef(null);
  const dataStableRef = useRef(false);
  const dataStableTimerRef = useRef(null);
  const [assignDelivery, setAssignDelivery] = useState(null); // { pedidoId: string }
  const [showInforme, setShowInforme] = useState(false);
  const [showManualPedido, setShowManualPedido] = useState(false);
  const [manualBusq, setManualBusq] = useState("");
  const [manualItems, setManualItems] = useState([]);
  const [manualCliente, setManualCliente] = useState("Mostrador");
  const [manualComentario, setManualComentario] = useState("");
  const [manualPagoMetodo, setManualPagoMetodo] = useState("Efectivo");
  const [manualMontoCon, setManualMontoCon] = useState("");
  const [manualEnvioTipo, setManualEnvioTipo] = useState("Retiro en local");
  const [manualDireccion, setManualDireccion] = useState("");
  const [manualDeliveryUserId, setManualDeliveryUserId] = useState("");
  const [manualTempNombre, setManualTempNombre] = useState("");
  const [manualTempPrecio, setManualTempPrecio] = useState("");
  const [manualPersonalizando, setManualPersonalizando] = useState(null);
  const [manualIngrTemp, setManualIngrTemp] = useState({});
  const [manualUnidadTemp, setManualUnidadTemp] = useState(null);
  const [manualQtyTemp, setManualQtyTemp] = useState(1);
  const [creatingManualPedido, setCreatingManualPedido] = useState(false);
  const [manualSaveError, setManualSaveError] = useState("");
  const [manualShowTempForm, setManualShowTempForm] = useState(false);
  const [busquedaFocus, setBusquedaFocus] = useState(false);
  const [editNotaInterna, setEditNotaInterna] = useState(null); // { pedidoId, notaId?, texto }
  const [pedidoEditor, setPedidoEditor] = useState(null); // { pedido, items, adjustment, catalogSearch, catalogCategory, addItemId, addUnidadId, replaceEditKey, saving }
  const pedidoEditorCatalogRef = useRef(null);
  const pedidoEditorSearchRef = useRef(null);
  const [editorPersonalizando, setEditorPersonalizando] = useState(null); // { mode: 'edit'|'add'|'replace', editKey, menuItem, selectedUnidad, ingrMap, qty }
  const [deletingId, setDeletingId] = useState(null); // ID del pedido que se está eliminando
  const [rechazoDialog, setRechazoDialog] = useState(null); // { pedido, onRejected?, motivoCodigo, motivoOtroTexto }

  // ── Helpers para migrar nota vieja a array ──
  function getNotasInternas(ped) {
    if (Array.isArray(ped.notasInternas) && ped.notasInternas.length) return ped.notasInternas;
    // Migración: si tiene notaInterna vieja, convertir
    const old = String(ped.notaInterna || "").trim();
    if (old) return [{ id: "migrated-1", texto: old, creadoAt: ped.notaInternaAt || new Date().toISOString() }];
    return [];
  }

  function agregarNotaInterna(pedidoId, texto) {
    if (isPedidoUpdating(pedidoId)) return;
    const ped = pedidos.find(p => p.id === pedidoId);
    const notas = [...getNotasInternas(ped || {}), { id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, texto, creadoAt: new Date().toISOString() }];
    onUpdatePedido(pedidoId, { notasInternas: notas, notaInterna: null, notaInternaAt: null });
    if (detalle?.id === pedidoId) setDetalle(prev => ({ ...prev, notasInternas: notas, notaInterna: null, notaInternaAt: null }));
    setEditNotaInterna(null);
    if (typeof notify === "function") notify("Nota agregada", "success");
  }

  function editarNotaInterna(pedidoId, notaId, nuevoTexto) {
    if (isPedidoUpdating(pedidoId)) return;
    const ped = pedidos.find(p => p.id === pedidoId);
    const notas = getNotasInternas(ped || {}).map(n => n.id === notaId ? { ...n, texto: nuevoTexto, editadoAt: new Date().toISOString() } : n);
    onUpdatePedido(pedidoId, { notasInternas: notas, notaInterna: null, notaInternaAt: null });
    if (detalle?.id === pedidoId) setDetalle(prev => ({ ...prev, notasInternas: notas, notaInterna: null, notaInternaAt: null }));
    setEditNotaInterna(null);
    if (typeof notify === "function") notify("Nota editada", "success");
  }

  function eliminarNotaInterna(pedidoId, notaId) {
    if (isPedidoUpdating(pedidoId)) return;
    const ped = pedidos.find(p => p.id === pedidoId);
    const notas = getNotasInternas(ped || {}).filter(n => n.id !== notaId);
    onUpdatePedido(pedidoId, { notasInternas: notas.length ? notas : null, notaInterna: null, notaInternaAt: null });
    if (detalle?.id === pedidoId) setDetalle(prev => ({ ...prev, notasInternas: notas.length ? notas : null, notaInterna: null, notaInternaAt: null }));
    setEditNotaInterna(null);
    if (typeof notify === "function") notify("Nota eliminada", "success");
  }

  function guardarNotaInterna() {
    if (!editNotaInterna) return;
    if (isPedidoUpdating(editNotaInterna.pedidoId)) return;
    const texto = (editNotaInterna.texto || "").trim();
    if (!texto) return;
    if (editNotaInterna.notaId) {
      editarNotaInterna(editNotaInterna.pedidoId, editNotaInterna.notaId, texto);
    } else {
      agregarNotaInterna(editNotaInterna.pedidoId, texto);
    }
  }
  const getTodayDateKey = () => {
    return commerceDateKey(new Date(), comercioLocation);
  };
  const [historialDesde, setHistorialDesde] = useState(getTodayDateKey);
  const [historialHasta, setHistorialHasta] = useState(getTodayDateKey);
  const ESTADOS = estados || [];
  const { Avatar, Btn, Chip, Divider, Modal, notify, askConfirm } = ui;
  const { timeAgo, getPagoEstadoInfo, normalizeText, parsePositiveInt } = utils;
  const getWhatsAppUrl = (phone, message) => utils.getWhatsAppUrl(phone, message, comercioLocation);
  const currency = commerceCurrency(comercioLocation);
  const formatPrice = (value, options = {}) => formatCommercePrice(value, comercioLocation, options);
  const fmtPrice = (value, options = {}) => formatPrice(value, options);
  const menuActivos = useMemo(
    () => (Array.isArray(comercioMenu) ? comercioMenu : []).filter((i) => isMenuItemAvailableNow(i, { requireOnline: false, timeZone: commerceZone(comercioLocation) })),
    [comercioMenu, comercioLocation.pais, comercioLocation.zonaHoraria],
  );
  const enviosActivos = useMemo(
    () => (Array.isArray(comercioEnvios) ? comercioEnvios : []).filter((e) => e?.on !== false),
    [comercioEnvios],
  );
  const pagosActivos = useMemo(
    () => (Array.isArray(comercioPagos) ? comercioPagos : []).filter((p) => p?.on !== false),
    [comercioPagos],
  );
  const isRejected = (p) => String(p?.estado || "").toLowerCase() === "rechazado" || p?.rechazado === true;
  const isClosed = (p) => String(p?.estado || "").toLowerCase() === "entregado" || isRejected(p);
  const isWhatsappPedido = (p) => Boolean(
    p?.esWhatsapp === true ||
    p?.origen === "whatsapp" ||
    p?.cliente?.origen === "whatsapp" ||
    p?.pago?.metodo === "whatsapp" ||
    String(p?.canal || "").toLowerCase() === "whatsapp"
  );
  const canEditPedidoContents = (p) => !isClosed(p) && String(p?.estado || "").toLowerCase() !== "en_camino";
  const normalizePedidoCalificacion = (value) => {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
    return parsed;
  };
  const pedidoDemoradoUmbralSeguro = useMemo(() => {
    const parsed = Math.floor(Number(pedidoDemoradoUmbralMinutos));
    if (!Number.isFinite(parsed) || parsed <= 0) return 45;
    return Math.min(24 * 60, parsed);
  }, [pedidoDemoradoUmbralMinutos]);
  const getPedidoEdadMinutos = (pedido) => {
    const base = pedido?.hora || pedido?.createdAt;
    if (!base) return null;
    const createdAt = new Date(base);
    const createdMs = createdAt.getTime();
    if (Number.isNaN(createdMs)) return null;
    const delta = Math.floor((Date.now() - createdMs) / 60000);
    return Number.isFinite(delta) && delta >= 0 ? delta : 0;
  };
  const formatPedidoDemoradoLabel = (minutos) => {
    const safe = Math.max(0, Math.floor(Number(minutos) || 0));
    if (safe < 60) return `${safe} min`;
    const horas = Math.floor(safe / 60);
    const mins = safe % 60;
    if (mins === 0) return `${horas} h`;
    return `${horas} h ${mins} min`;
  };
  const isPedidoDemorado = (pedido) => {
    if (pedidoDemoradoHabilitado !== true) return false;
    if (isClosed(pedido)) return false;
    const edadMinutos = getPedidoEdadMinutos(pedido);
    if (edadMinutos == null) return false;
    return edadMinutos >= pedidoDemoradoUmbralSeguro;
  };
  const displayValue = (value, fallback = "") => {
    if (value == null) return fallback;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    if (Array.isArray(value)) {
      const mapped = value.map((entry) => displayValue(entry, "")).filter(Boolean);
      return mapped.length > 0 ? mapped.join(", ") : fallback;
    }
    if (typeof value === "object") {
      const preferred = value.nombre ?? value.label ?? value.metodo ?? value.tipo ?? value.descripcion ?? value.id;
      return preferred != null ? String(preferred) : fallback;
    }
    return fallback;
  };
  const formatPedidoFechaSolicitado = (pedido) => {
    const base = pedido?.createdAt || pedido?.created_at || pedido?.hora;
    if (!base) return "";
    const fecha = new Date(base);
    if (Number.isNaN(fecha.getTime())) return "";
    return commerceDateTime(fecha, comercioLocation);
  };
  const isTransferenciaPago = (pago) => displayValue(pago?.metodo, "").toLowerCase().includes("transfer");
  const transferenciaComprobanteValidado = (pago) => {
    const estado = String(pago?.estado || "").toLowerCase().replace(/\s+/g, "_");
    return pago?.comprobanteTransferenciaRecibido === true || estado === "acreditado";
  };
  const getEstadoVisual = (pedido) => {
    if (isRejected(pedido)) {
      return {
        label: "Rechazado",
        tone: "red",
        accent: STATUS.error.main,
        bg: "rgba(226,75,74,0.10)",
      };
    }
    const e = ESTADOS.find((x) => x.id === pedido?.estado);
    return {
      label: e?.label || String(pedido?.estado || "Pedido"),
      tone: e?.color || "gray",
      accent: toneColor(e?.color || "gray"),
      bg: "var(--color-background-secondary)",
    };
  };

  const toDateKey = (value) => {
    return commerceDateKey(value, comercioLocation);
  };
  const normalizeDateRange = (desde, hasta) => {
    if (!desde || !hasta) return { desde: "", hasta: "" };
    if (desde <= hasta) return { desde, hasta };
    return { desde: hasta, hasta: desde };
  };
  const historialRango = useMemo(
    () => normalizeDateRange(historialDesde, historialHasta),
    [historialDesde, historialHasta],
  );
  const isDateInHistorialRange = (key) => {
    if (!key || !historialRango.desde || !historialRango.hasta) return false;
    return key >= historialRango.desde && key <= historialRango.hasta;
  };
  const pedidoMatchesHistorialRange = (p) => {
    const key = String(p?.fechaDia || "").trim() || toDateKey(p?.createdAt || p?.hora);
    if (isDateInHistorialRange(key)) return true;
    if (isRejected(p) && p?.updatedAt) {
      return isDateInHistorialRange(toDateKey(p.updatedAt));
    }
    return false;
  };
  const handleHistorialDesdeChange = (nextDesde) => {
    setHistorialDesde(nextDesde);
    if (historialHasta && nextDesde && nextDesde > historialHasta) {
      setHistorialHasta(nextDesde);
    }
  };
  const handleHistorialHastaChange = (nextHasta) => {
    setHistorialHasta(nextHasta);
    if (historialDesde && nextHasta && nextHasta < historialDesde) {
      setHistorialDesde(nextHasta);
    }
  };

  const misPedidos = useMemo(() => pedidos.filter((p) => p.comercioId === comercioId), [pedidos, comercioId]);
  const activos = useMemo(() => misPedidos
    .filter((p) => !isClosed(p) || recentlyClosed[String(p.id)])
    .sort((a, b) => {
      const prioridadA = String(a?.estado || "").toLowerCase() === "pendiente" ? 0 : 1;
      const prioridadB = String(b?.estado || "").toLowerCase() === "pendiente" ? 0 : 1;
      if (prioridadA !== prioridadB) return prioridadA - prioridadB;
      const fechaA = new Date(a?.createdAt || a?.created_at || a?.hora || 0).getTime();
      const fechaB = new Date(b?.createdAt || b?.created_at || b?.hora || 0).getTime();
      return (Number.isFinite(fechaA) ? fechaA : 0) - (Number.isFinite(fechaB) ? fechaB : 0);
    }), [misPedidos, recentlyClosed]);
  const historial = useMemo(() => misPedidos.filter((p) => isClosed(p)), [misPedidos]);
  const historialFiltrado = useMemo(
    () => historial.filter(pedidoMatchesHistorialRange),
    [historial, historialRango.desde, historialRango.hasta],
  );
  const activosFiltrados = useMemo(() => {
    if (filtroEstado === "todos") return activos;
    if (filtroEstado === "en_curso") return activos.filter((p) => p.estado === "preparado" || p.estado === "listo");
    return activos.filter((p) => p.estado === filtroEstado);
  }, [activos, filtroEstado]);
  const visiblesBase = useMemo(() => filtro === "activos" ? activosFiltrados : historialFiltrado, [filtro, activosFiltrados, historialFiltrado]);
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return visiblesBase;
    return visiblesBase.filter((p) => {
      const id = String(p.id).padStart(4, "0");
      const nombre = String(p.cliente?.nombre || "").toLowerCase();
      const tel = String(p.cliente?.telefono || "").replace(/\D/g, "");
      const qDigits = q.replace(/\D/g, "");
      return id.includes(q) || nombre.includes(q) || (qDigits && tel.includes(qDigits));
    });
  }, [visiblesBase, busqueda]);
  const informePedidos = useMemo(
    () => misPedidos.filter(pedidoMatchesHistorialRange),
    [misPedidos, historialRango.desde, historialRango.hasta],
  );
  const informeTotalPedidos = informePedidos.length;
  const informeRechazados = informePedidos.filter((p) => isRejected(p)).length;
  const informeAceptados = Math.max(0, informeTotalPedidos - informeRechazados);
  const informeEntregados = informePedidos.filter((p) => p?.estado === "entregado").length;
  const informeActivos = informePedidos.filter((p) => !isClosed(p)).length;
  const informeDelivery = informePedidos.filter((p) => String(p?.envio?.tipo || "").toLowerCase().includes("delivery")).length;
  const normalizeMetodoPago = (metodo) => {
    const raw = String(metodo || "").trim();
    const key = raw.toLowerCase();
    if (!key) return "Sin definir";
    if (key.includes("mercado")) return "Mercado Pago";
    if (key.includes("transfer")) return "Transferencia";
    if (key.includes("efectivo")) return "Efectivo";
    return raw;
  };
  const informeFacturados = useMemo(() => informePedidos.filter((p) => !isRejected(p)), [informePedidos]);
  const informeCantidadFacturados = informeFacturados.length;
  const informeMontoFacturado = informeFacturados.reduce((acc, p) => acc + Number(p?.total || 0), 0);
  const informeTicketPromedio = informeCantidadFacturados > 0 ? Math.round(informeMontoFacturado / informeCantidadFacturados) : 0;
  const informeTasaRechazo = informeTotalPedidos > 0 ? Math.round((informeRechazados * 100) / informeTotalPedidos) : 0;
  const informeTasaAceptacion = informeTotalPedidos > 0 ? 100 - informeTasaRechazo : 0;
  const informeMontosByPago = useMemo(() => {
    const priority = new Map([
      ["Mercado Pago", 0],
      ["Transferencia", 1],
      ["Efectivo", 2],
    ]);
    const grouped = new Map();
    for (const pedido of informeFacturados) {
      const label = normalizeMetodoPago(pedido?.pago?.metodo);
      const current = grouped.get(label) || { label, monto: 0, cantidad: 0 };
      current.monto += Number(pedido?.total || 0);
      current.cantidad += 1;
      grouped.set(label, current);
    }
    return Array.from(grouped.values()).sort((a, b) => {
      const pa = priority.has(a.label) ? priority.get(a.label) : 99;
      const pb = priority.has(b.label) ? priority.get(b.label) : 99;
      if (pa !== pb) return pa - pb;
      return b.monto - a.monto;
    });
  }, [informeFacturados]);

  const getTopBy = (items, getKey) => {
    const counts = new Map();
    for (const it of items) {
      const key = String(getKey(it) || "").trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    let topLabel = "-";
    let topCount = 0;
    for (const [label, count] of counts.entries()) {
      if (count > topCount) {
        topLabel = label;
        topCount = count;
      }
    }
    return { label: topLabel, count: topCount };
  };
  const topPago = getTopBy(informeFacturados, (p) => normalizeMetodoPago(p?.pago?.metodo));
  const topEnvio = getTopBy(informePedidos, (p) => p?.envio?.tipo);
  const informeByEnvio = useMemo(() => {
    const grouped = new Map();
    for (const pedido of informePedidos) {
      const label = String(pedido?.envio?.tipo || "Sin definir").trim() || "Sin definir";
      const current = grouped.get(label) || { label, cantidad: 0 };
      current.cantidad += 1;
      grouped.set(label, current);
    }
    return Array.from(grouped.values()).sort((a, b) => b.cantidad - a.cantidad);
  }, [informePedidos]);

  const informeRangoHorario = useMemo(() => {
    const horas = informePedidos
      .map((p) => p.hora ? new Date(p.hora) : null)
      .filter((d) => d && !Number.isNaN(d.getTime()))
      .sort((a, b) => a - b);
    if (horas.length === 0) return null;
    const fmt = (d) => d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
    return { desde: fmt(horas[0]), hasta: fmt(horas[horas.length - 1]) };
  }, [informePedidos]);
  const formatFechaInforme = (key) => {
    const [y, m, d] = String(key || "").split("-");
    if (!y || !m || !d) return key;
    return `${d}/${m}/${y}`;
  };
  const formatRangoInforme = (desde, hasta) => {
    if (!desde || !hasta) return "-";
    if (desde === hasta) return formatFechaInforme(desde);
    return `${formatFechaInforme(desde)} al ${formatFechaInforme(hasta)}`;
  };
  const getPedidoFechaInforme = (pedido) => {
    const key = String(pedido?.fechaDia || "").trim() || toDateKey(pedido?.createdAt || pedido?.created_at || pedido?.hora);
    return key ? formatFechaInforme(key) : "";
  };
  const rangoInformeTexto = formatRangoInforme(historialRango.desde, historialRango.hasta);
  const rangoInformeSlug = historialRango.desde && historialRango.hasta
    ? (historialRango.desde === historialRango.hasta ? historialRango.desde : `${historialRango.desde}_a_${historialRango.hasta}`)
    : "sin-fecha";
  const toneColor = (tone) => {
    if (tone === "green") return "#1D9E75";
    if (tone === "red") return "#E24B4A";
    if (tone === "amber") return "#B97A00";
    if (tone === "teal") return "#0A8E87";
    if (tone === "blue") return "#3B6FD8";
    return "var(--color-border-secondary)";
  };

  const pedidosHoy = useMemo(() => misPedidos.filter((p) => {
    return toDateKey(p.hora) === getTodayDateKey();
  }), [misPedidos, comercioLocation.pais, comercioLocation.zonaHoraria]);
  const nuevosHoy = pedidosHoy.filter((p) => p.estado === "pendiente").length;
  const enCursoHoy = pedidosHoy.filter((p) => p.estado === "preparado" || p.estado === "listo").length;
  const enCaminoHoy = pedidosHoy.filter((p) => p.estado === "en_camino").length;
  const entregadosHoy = pedidosHoy.filter((p) => p.estado === "entregado").length;

  async function nextEstado(pedido) {
    if (isPedidoUpdating(pedido)) return false;

    if (isWhatsappPedido(pedido)) {
      const nextTarget = pedido.estado === "pendiente" ? "preparado" : "entregado";
      const result = await onUpdatePedido(pedido.id, { estado: nextTarget });
      return result?.ok === true;
    }

    const est = ESTADOS.find((e) => e.id === pedido.estado);
    if (!est?.next) return false;
    const requiereComprobante = est.id === "pendiente" && pedido?.esPedidoManual !== true && isTransferenciaPago(pedido?.pago);
    if (requiereComprobante && !transferenciaComprobanteValidado(pedido?.pago)) {
      if (typeof notify === "function") {
        notify("Primero marca el comprobante de transferencia como recibido.", "error");
      }
      return false;
    }

    const isDespacho = est.id === "listo" && est.next === "en_camino";
    const isDelivery = displayValue(pedido.envio?.tipo, "").toLowerCase().includes("delivery");

    if (isDespacho && isDelivery && deliveryUsers.length > 0 && !pedido.deliveryUserId) {
      setAssignDelivery({ pedidoId: pedido.id });
      return false;
    }

    const result = await onUpdatePedido(pedido.id, { estado: est.next });
    return result?.ok === true;
  }

  const parsePositiveIntSafe = (value) => {
    if (typeof parsePositiveInt === "function") return parsePositiveInt(value);
    const parsed = Math.floor(Number(value || 0));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const detalleCalificacion = normalizePedidoCalificacion(detalle?.calificacion);
  const formatManualMoney = (value) => formatCommercePrice(value, comercioLocation, { withoutSymbol: true });
  const roundManualMoney = (value) => Math.round(Number(value || 0));
  const normalizeTextSafe = (value) => {
    if (typeof normalizeText === "function") return normalizeText(value);
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  };
  const getManualIngredienteExtra = (ing) => {
    const parsed = Number(ing?.extra || 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100) / 100;
  };
  const getManualIngredientesQuitados = (item, selectionMap = {}) => {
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
        grupoNombre: String(ingrediente?.grupoNombre || ingrediente?.grupo || "").trim(),
      }))
      .filter((ingrediente) => ingrediente.nombre);
  };
  const getManualItemUnidadesActivas = (item) => {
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
          ...(u?.esMitad === true ? { esMitad: true } : {}),
          on: u?.on !== false,
        };
      })
      .filter((u) => u.on !== false && u.nombre && u.precio > 0);
  };
  const getManualItemPrecioBase = (item, unidadSel = null) => {
    if (unidadSel?.precio) return Number(unidadSel.precio || 0);
    const unidades = getManualItemUnidadesActivas(item);
    if (unidades.length > 0) return Number(unidades[0].precio || 0);
    return Number(item?.precio || 0);
  };
  const inferirManualCantidadGrupoDesdeNombre = (nombre) => {
    const texto = normalizeTextSafe(nombre || "");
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
  const getManualCantidadGrupoPorItem = (item) => {
    const cantidadExpl = Number(item?.grupoCantidad || item?.unidad?.grupoCantidad || item?.unidad?.cantidad || 0);
    if (Number.isFinite(cantidadExpl) && cantidadExpl > 0) return Math.floor(cantidadExpl);
    return inferirManualCantidadGrupoDesdeNombre(item?.unidad?.nombre || item?.nombre || "");
  };
  const normalizeManualEscalasVolumen = (escalas) => {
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
  const getManualEscalaCostoCombo = (escala) => {
    if (!escala) return 0;
    const precioTotal = Number(escala?.precioTotal || 0);
    if (Number.isFinite(precioTotal) && precioTotal > 0) return precioTotal;
    const precioPorUnidad = Number(escala?.precioPorUnidad || 0);
    if (!Number.isFinite(precioPorUnidad) || precioPorUnidad <= 0) return 0;
    const desde = Number(escala?.desde || 0);
    if (!Number.isFinite(desde) || desde <= 0) return 0;
    return precioPorUnidad * desde;
  };
  const expandirManualComponentesGrupo = (items = []) => {
    const componentes = [];
    items.forEach((item) => {
      const costo = Number(item?.precio || 0);
      const cantidadLineas = Math.max(0, Math.floor(Number(item?.qty || 0)));
      const unidadesGrupo = getManualCantidadGrupoPorItem(item);
      if (!Number.isFinite(costo) || costo <= 0 || cantidadLineas <= 0 || unidadesGrupo <= 0) return;
      for (let i = 0; i < cantidadLineas; i += 1) {
        componentes.push({ unidades: unidadesGrupo, costo });
      }
    });
    return componentes;
  };
  const calcularManualTotalGrupoConEscalaPorUnidad = (items = [], escalas = []) => {
    const totalUnidades = items.reduce((acc, item) => acc + (getManualCantidadGrupoPorItem(item) * Math.max(0, Number(item?.qty || 0))), 0);
    const escalaAplicable = escalas.find((escala) => totalUnidades >= escala.desde && Number(escala?.precioPorUnidad) > 0);
    if (!escalaAplicable) return roundManualMoney(items.reduce((acc, item) => acc + (Number(item?.precio || 0) * Math.max(0, Number(item?.qty || 0))), 0));
    return roundManualMoney(totalUnidades * Number(escalaAplicable.precioPorUnidad || 0));
  };
  const calcularManualTotalGrupoConCombos = (items = [], escalas = []) => {
    const componentes = expandirManualComponentesGrupo(items);
    if (componentes.length === 0) return 0;
    const packs = escalas
      .map((escala) => ({ size: Number(escala?.desde || 0), cost: getManualEscalaCostoCombo(escala) }))
      .filter((pack) => Number.isFinite(pack.size) && pack.size > 0 && Number.isFinite(pack.cost) && pack.cost > 0);
    const totalUnidades = componentes.reduce((acc, componente) => acc + componente.unidades, 0);
    const baseTotal = roundManualMoney(componentes.reduce((acc, componente) => acc + componente.costo, 0));
    if (packs.length === 0 || totalUnidades <= 0) return baseTotal;

    const INF = Number.POSITIVE_INFINITY;
    const maxCostoBase = Array(totalUnidades + 1).fill(-INF);
    maxCostoBase[0] = 0;
    componentes.forEach((componente) => {
      for (let cubiertas = totalUnidades; cubiertas >= componente.unidades; cubiertas -= 1) {
        if (!Number.isFinite(maxCostoBase[cubiertas - componente.unidades])) continue;
        maxCostoBase[cubiertas] = Math.max(
          maxCostoBase[cubiertas],
          roundManualMoney(maxCostoBase[cubiertas - componente.unidades] + componente.costo),
        );
      }
    });

    const minCostoCombo = Array(totalUnidades + 1).fill(INF);
    minCostoCombo[0] = 0;
    for (let cubiertas = 1; cubiertas <= totalUnidades; cubiertas += 1) {
      packs.forEach((pack) => {
        if (cubiertas < pack.size || !Number.isFinite(minCostoCombo[cubiertas - pack.size])) return;
        minCostoCombo[cubiertas] = Math.min(
          minCostoCombo[cubiertas],
          roundManualMoney(minCostoCombo[cubiertas - pack.size] + pack.cost),
        );
      });
    }

    let best = baseTotal;
    for (let covered = 1; covered <= totalUnidades; covered += 1) {
      if (!Number.isFinite(maxCostoBase[covered]) || !Number.isFinite(minCostoCombo[covered])) continue;
      const candidate = roundManualMoney(baseTotal - maxCostoBase[covered] + minCostoCombo[covered]);
      if (candidate < best) best = candidate;
    }
    return best;
  };
  const calcularManualTotalGrupo = (items = []) => {
    const escalas = normalizeManualEscalasVolumen(items.flatMap((item) => item?.escalaVolumen || []));
    if (escalas.length === 0) {
      return roundManualMoney(items.reduce((acc, item) => acc + (Number(item?.precio || 0) * Math.max(0, Number(item?.qty || 0))), 0));
    }
    const usaCombos = escalas.some((escala) => Number(escala?.precioTotal) > 0);
    return usaCombos
      ? calcularManualTotalGrupoConCombos(items, escalas)
      : calcularManualTotalGrupoConEscalaPorUnidad(items, escalas);
  };
  const calcularManualSubtotal = (items = []) => {
    const grupos = {};
    const sinGrupo = [];
    items.forEach((item) => {
      const key = String(item?.grupoVolumen || "").trim();
      if (!key) {
        sinGrupo.push(item);
        return;
      }
      if (!grupos[key]) grupos[key] = [];
      grupos[key].push(item);
    });
    let total = roundManualMoney(sinGrupo.reduce((acc, item) => acc + (Number(item?.precio || 0) * Math.max(0, Number(item?.qty || 0))), 0));
    Object.values(grupos).forEach((itemsGrupo) => {
      total = roundManualMoney(total + calcularManualTotalGrupo(itemsGrupo));
    });
    return total;
  };
  const subtotalManual = useMemo(() => calcularManualSubtotal(manualItems), [manualItems]);

  function resetManualPersonalizacion() {
    setManualPersonalizando(null);
    setManualIngrTemp({});
    setManualUnidadTemp(null);
    setManualQtyTemp(1);
  }

  function openManualPedidoModal() {
    const envioRetiro = enviosActivos.find((e) => String(e?.tipo || "").toLowerCase().includes("retiro"));
    const envioDefault = envioRetiro || enviosActivos[0] || { tipo: "Retiro en local", costo: 0 };
    const pagoEfectivo = pagosActivos.find((p) => String(p?.metodo || "").toLowerCase().includes("efectivo"));
    const pagoDefault = pagoEfectivo?.metodo || pagosActivos[0]?.metodo || "Efectivo";
    setManualBusq("");
    setManualItems([]);
    setManualCliente("Mostrador");
    setManualComentario("");
    setManualPagoMetodo(String(pagoDefault));
    setManualMontoCon("");
    setManualEnvioTipo(String(envioDefault?.tipo || "Retiro en local"));
    setManualDireccion("");
    setManualDeliveryUserId("");
    setManualTempNombre("");
    setManualTempPrecio("");
    resetManualPersonalizacion();
    setManualSaveError("");
    setShowManualPedido(true);
  }

  function openManualPersonalizacion(item) {
    if (!item?.id) return;
    const ingredientes = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
    const limite = parsePositiveIntSafe(item?.maxIngredientes);
    const minimo = parsePositiveIntSafe(item?.minIngredientes);
    let seleccionados = 0;
    const inicial = ingredientes.reduce((acc, ingrediente) => {
      const obligatorio = ingrediente?.removable === false;
      const porDefecto = ingrediente?.on !== false;
      if (obligatorio) {
        acc[ingrediente.id] = true;
        seleccionados += 1;
        return acc;
      }
      if (porDefecto && (!limite || seleccionados < limite)) {
        acc[ingrediente.id] = true;
        seleccionados += 1;
      } else {
        acc[ingrediente.id] = false;
      }
      return acc;
    }, {});
    if (minimo && seleccionados < minimo) {
      for (const ingrediente of ingredientes) {
        if (seleccionados >= minimo) break;
        if (inicial[ingrediente.id] !== false) continue;
        inicial[ingrediente.id] = true;
        seleccionados += 1;
      }
    }
    const unidades = getManualItemUnidadesActivas(item);
    setManualUnidadTemp(unidades[0] || null);
    setManualIngrTemp(inicial);
    setManualQtyTemp(1);
    setManualPersonalizando(item);
  }

  function addManualItem(item) {
    openManualPersonalizacion(item);
  }

  function addManualItemFromPersonalizacion() {
    if (!manualPersonalizando?.id) return;
    const item = manualPersonalizando;
    const ingredientes = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
    const minimo = parsePositiveIntSafe(item?.minIngredientes);
    const ingredientesActivos = ingredientes.filter((ingrediente) => manualIngrTemp[ingrediente.id] !== false);
    if (minimo && ingredientesActivos.length < minimo) {
      if (typeof notify === "function") notify(`Debes seleccionar al menos ${minimo} ingrediente${minimo === 1 ? "" : "s"}.`, "warning");
      return;
    }
    const unidades = getManualItemUnidadesActivas(item);
    const unidadSel = unidades.length > 0
      ? (unidades.find((u) => Number(u.id) === Number(manualUnidadTemp?.id)) || unidades[0])
      : null;
    const ingredientesNormalizados = ingredientesActivos
      .map((ingrediente, idx) => {
        const nombre = String(ingrediente?.nombre || "").trim();
        if (!nombre) return null;
        return {
          id: ingrediente?.id ?? idx + 1,
          nombre,
          grupoNombre: String(ingrediente?.grupoNombre || ingrediente?.grupo || "").trim(),
          extra: getManualIngredienteExtra(ingrediente),
        };
      })
      .filter(Boolean);
    const ingredientesQuitadosNormalizados = getManualIngredientesQuitados(item, manualIngrTemp);
    const extrasSeleccionados = ingredientesNormalizados.reduce((acc, ingrediente) => acc + getManualIngredienteExtra(ingrediente), 0);
    const precioBase = getManualItemPrecioBase(item, unidadSel);
    const precioUnitario = roundManualMoney(Math.max(0, Number(precioBase || 0) + Number(extrasSeleccionados || 0)));
    const addQty = Math.max(1, Math.floor(Number(manualQtyTemp || 1)));
    const unidadKey = unidadSel ? `u:${unidadSel.id}` : "u:base";
    const ingredientesKey = ingredientes.length > 0
      ? ingredientes.map((ingrediente) => {
        const activo = manualIngrTemp[ingrediente.id] !== false;
        const extra = getManualIngredienteExtra(ingrediente);
        return `${ingrediente.id}:${activo ? "on" : "off"}:${extra}`;
      }).join("|")
      : "-";
    const ingredientesQuitadosKey = ingredientesQuitadosNormalizados.length > 0
      ? ingredientesQuitadosNormalizados.map((ingrediente) => String(ingrediente?.id || ingrediente?.nombre || "").trim()).filter(Boolean).join("|")
      : "-";
    const lineKey = `${item.id}_${unidadKey}_i:${ingredientesKey}_q:${ingredientesQuitadosKey}`;
    const nombreItem = unidadSel ? `${String(item?.nombre || "Producto")} (${unidadSel.nombre})` : String(item?.nombre || "Producto");
    const escalaVolumen = normalizeManualEscalasVolumen(item?.escalaVolumen || []);
    setManualItems((prev) => {
      const idx = prev.findIndex((entry) => String(entry?.lineKey || entry?.mergeKey || entry?.itemId) === lineKey);
      if (idx < 0) {
        return [
          ...prev,
          {
            itemId: String(item.id),
            lineKey,
            mergeKey: lineKey,
            nombre: nombreItem,
            precio: precioUnitario,
            precioBase: roundManualMoney(precioBase),
            precioExtras: roundManualMoney(extrasSeleccionados),
            qty: addQty,
            esTemporario: false,
            unidad: unidadSel
              ? {
                id: unidadSel.id,
                nombre: unidadSel.nombre,
                precio: Number(unidadSel.precio || 0) || 0,
                ...(unidadSel?.grupoCantidad ? { grupoCantidad: unidadSel.grupoCantidad } : {}),
                ...(unidadSel?.esMitad === true ? { esMitad: true } : {}),
              }
              : null,
            ingredientes: ingredientesNormalizados,
            ingredientesQuitados: ingredientesQuitadosNormalizados,
            grupoCantidad: unidadSel ? getManualCantidadGrupoPorItem({ unidad: unidadSel }) : 1,
            grupoVolumen: String(item?.grupoVolumen || "").trim().toLowerCase() || null,
            escalaVolumen,
          },
        ];
      }
      return prev.map((entry, i) => (i === idx ? { ...entry, qty: Math.max(1, Number(entry.qty || 0) + addQty) } : entry));
    });
    resetManualPersonalizacion();
  }

  function addManualTempItem() {
    const nombre = String(manualTempNombre || "").trim();
    const precio = Number(manualTempPrecio || 0);
    if (!nombre) {
      if (typeof notify === "function") notify("Escribí el nombre del item temporario.", "warning");
      return;
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      if (typeof notify === "function") notify("Ingresá un precio válido para el item temporario.", "warning");
      return;
    }
    const itemId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setManualItems((prev) => [
      ...prev,
      {
        itemId,
        lineKey: itemId,
        mergeKey: itemId,
        nombre,
        precio: roundManualMoney(precio),
        qty: 1,
        esTemporario: true,
        unidad: null,
        ingredientes: [],
        ingredientesQuitados: [],
        grupoCantidad: 1,
        grupoVolumen: null,
        escalaVolumen: [],
      },
    ]);
    setManualTempNombre("");
    setManualTempPrecio("");
    if (typeof notify === "function") notify("Item temporario agregado al pedido.", "success");
  }

  function updateManualItemQty(lineKey, delta) {
    setManualItems((prev) =>
      prev
        .map((entry) => (
          String(entry?.lineKey || entry?.mergeKey || entry?.itemId) === String(lineKey)
            ? { ...entry, qty: Math.max(0, Number(entry?.qty || 0) + delta) }
            : entry
        ))
        .filter((entry) => Number(entry?.qty || 0) > 0),
    );
  }

  const pedidoEditRawSubtotal = (items = []) => roundManualMoney(
    items.reduce((acc, item) => acc + (Math.max(0, Number(item?.precio || 0)) * Math.max(0, Math.floor(Number(item?.qty || 0)))), 0),
  );
  const pedidoEditSubtotal = (items = []) => calcularManualSubtotal(items);

  function buildPedidoEditItemFromMenu(item, { qty = 1, editKey, unidadId = null } = {}) {
    const unidades = getManualItemUnidadesActivas(item);
    const unidad = unidades.find((candidate) => String(candidate.id) === String(unidadId)) || unidades[0] || null;
    const ingredientesMenu = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
    const maxIngredientes = parsePositiveIntSafe(item?.maxIngredientes);
    const minIngredientes = parsePositiveIntSafe(item?.minIngredientes);
    const ingredientesSeleccionados = [];
    ingredientesMenu.forEach((ingrediente) => {
      const obligatorio = ingrediente?.removable === false;
      const disponiblePorDefecto = ingrediente?.on !== false;
      if (!obligatorio && (!disponiblePorDefecto || (maxIngredientes && ingredientesSeleccionados.length >= maxIngredientes))) return;
      ingredientesSeleccionados.push(ingrediente);
    });
    if (minIngredientes && ingredientesSeleccionados.length < minIngredientes) {
      ingredientesMenu.forEach((ingrediente) => {
        if (ingredientesSeleccionados.length >= minIngredientes || ingredientesSeleccionados.includes(ingrediente)) return;
        ingredientesSeleccionados.push(ingrediente);
      });
    }
    const ingredientesBase = ingredientesSeleccionados
      .map((ingrediente, index) => ({
        id: ingrediente?.id ?? index + 1,
        nombre: String(ingrediente?.nombre || "").trim(),
        extra: getManualIngredienteExtra(ingrediente),
      }))
      .filter((ingrediente) => ingrediente.nombre);
    const extras = ingredientesBase.reduce((acc, ingrediente) => acc + Number(ingrediente.extra || 0), 0);
    const precioBase = getManualItemPrecioBase(item, unidad);
    return {
      itemId: Number.isFinite(Number(item?.id)) ? Number(item.id) : null,
      nombre: unidad ? `${String(item?.nombre || "Producto")} (${unidad.nombre})` : String(item?.nombre || "Producto"),
      precio: roundManualMoney(Math.max(0, Number(precioBase || 0) + extras)),
      precioBase: roundManualMoney(precioBase),
      precioExtras: roundManualMoney(extras),
      qty: Math.max(1, Math.floor(Number(qty || 1))),
      esTemporario: false,
      unidad: unidad ? { ...unidad } : null,
      ingredientes: ingredientesBase,
      ingredientesQuitados: [],
      grupoCantidad: unidad ? getManualCantidadGrupoPorItem({ unidad }) : 1,
      grupoVolumen: String(item?.grupoVolumen || "").trim().toLowerCase() || null,
      escalaVolumen: normalizeManualEscalasVolumen(item?.escalaVolumen || []),
      _editKey: editKey || `edit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
  }

  function findMenuItemForOrderItem(orderItem, menu = []) {
    if (!orderItem || !Array.isArray(menu) || menu.length === 0) return null;
    const rawName = String(orderItem.nombre || "").trim().toLowerCase();
    const prefixMatch = rawName.replace(/\s*\([^)]*\)\s*$/, "").trim();

    // 1. By ID if ID exists and its name matches or is related
    if (orderItem.itemId != null || orderItem.id != null) {
      const targetId = orderItem.itemId != null ? orderItem.itemId : orderItem.id;
      const byId = menu.find((m) => String(m.id) === String(targetId));
      if (byId) {
        const mName = String(byId.nombre || "").trim().toLowerCase();
        if (!prefixMatch || mName.includes(prefixMatch) || prefixMatch.includes(mName)) {
          return byId;
        }
      }
    }

    // 2. Exact name match
    const byName = menu.find((m) => String(m.nombre || "").trim().toLowerCase() === rawName);
    if (byName) return byName;

    // 3. Prefix match before parenthesis
    if (prefixMatch) {
      const byPrefix = menu.find((m) => String(m.nombre || "").trim().toLowerCase() === prefixMatch);
      if (byPrefix) return byPrefix;

      const cleanPrefix = prefixMatch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const byFuzzy = menu.find((m) => {
        const cleanM = String(m.nombre || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return cleanM.includes(cleanPrefix) || cleanPrefix.includes(cleanM);
      });
      if (byFuzzy) return byFuzzy;
    }

    // 4. Fallback to byId
    if (orderItem.itemId != null || orderItem.id != null) {
      const targetId = orderItem.itemId != null ? orderItem.itemId : orderItem.id;
      const byId = menu.find((m) => String(m.id) === String(targetId));
      if (byId) return byId;
    }

    return null;
  }

  function getMenuItemForOrderItemOrFallback(orderItem, menu = []) {
    const found = findMenuItemForOrderItem(orderItem, menu);
    if (found) return found;
    const rawName = String(orderItem.nombre || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || "Producto";
    return {
      id: orderItem.itemId || orderItem.id || "custom",
      nombre: rawName,
      precio: Number(orderItem.precioBase || orderItem.precio || 0),
      unidades: orderItem.unidad ? [orderItem.unidad] : [],
      ingredientes: Array.isArray(orderItem.ingredientes) ? orderItem.ingredientes : [],
      gruposOpciones: [],
    };
  }

  function openPedidoEditPersonalizar(item) {
    if (!item) return;
    const menuItem = getMenuItemForOrderItemOrFallback(item, comercioMenu);
    const unidades = getManualItemUnidadesActivas(menuItem);
    let matchedUnidad = null;
    if (item.unidad?.id != null) {
      matchedUnidad = unidades.find((u) => String(u.id) === String(item.unidad.id));
    }
    if (!matchedUnidad && item.unidad?.nombre) {
      matchedUnidad = unidades.find((u) => String(u.nombre).trim().toLowerCase() === String(item.unidad.nombre).trim().toLowerCase());
    }
    if (!matchedUnidad && item.nombre) {
      const m = String(item.nombre).match(/\(([^)]+)\)$/);
      if (m && m[1]) {
        const vName = m[1].trim().toLowerCase();
        matchedUnidad = unidades.find((u) => String(u.nombre).trim().toLowerCase() === vName);
      }
    }
    if (!matchedUnidad && unidades.length > 0) {
      matchedUnidad = unidades[0];
    }

    const groups = getItemGruposOpciones(menuItem);
    const initialIngrMap = {};
    const orderIngs = Array.isArray(item.ingredientes) ? item.ingredientes : [];
    const orderQuitados = Array.isArray(item.ingredientesQuitados) ? item.ingredientesQuitados : [];
    const hasHistory = orderIngs.length > 0 || orderQuitados.length > 0;

    groups.forEach((grp) => {
      grp.ingredientes.forEach((ing) => {
        const ingIdStr = String(ing.id);
        const ingNameLower = String(ing.nombre || "").trim().toLowerCase();
        const inSelected = orderIngs.some(
          (it) => String(it?.id) === ingIdStr || String(it?.nombre || "").trim().toLowerCase() === ingNameLower
        );
        const inQuitados = orderQuitados.some(
          (it) => String(it?.id) === ingIdStr || String(it?.nombre || "").trim().toLowerCase() === ingNameLower
        );

        if (inSelected) {
          initialIngrMap[ing.id] = true;
        } else if (inQuitados) {
          initialIngrMap[ing.id] = false;
        } else if (hasHistory) {
          if (ing.removable === false) {
            initialIngrMap[ing.id] = true;
          } else if (Number(ing.extra || 0) > 0) {
            initialIngrMap[ing.id] = false;
          } else {
            initialIngrMap[ing.id] = Boolean(ing.on !== false);
          }
        } else {
          if (ing.removable === false) {
            initialIngrMap[ing.id] = true;
          } else if (Number(ing.extra || 0) > 0) {
            initialIngrMap[ing.id] = false;
          } else {
            initialIngrMap[ing.id] = Boolean(ing.on !== false);
          }
        }
      });
    });

    setEditorPersonalizando({
      mode: "edit",
      editKey: item._editKey,
      menuItem,
      selectedUnidad: matchedUnidad,
      ingrMap: initialIngrMap,
      qty: Math.max(1, Number(item.qty || 1)),
    });
  }

  function openPedidoEditPersonalizarCatalog(menuItem, mode = "add") {
    if (!menuItem) return;
    const unidades = getManualItemUnidadesActivas(menuItem);
    const matchedUnidad = (pedidoEditor?.addUnidadId && unidades.find((u) => String(u.id) === String(pedidoEditor.addUnidadId)))
      || unidades[0]
      || null;

    const groups = getItemGruposOpciones(menuItem);
    const initialIngrMap = {};

    groups.forEach((grp) => {
      const max = Number(grp.max || 0);
      let selectedCount = 0;
      grp.ingredientes.forEach((ing) => {
        const obligatorio = ing.removable === false;
        const porDefecto = ing.on !== false && (ing.extra == null || Number(ing.extra) === 0);
        if (obligatorio) {
          initialIngrMap[ing.id] = true;
          selectedCount++;
        } else if (porDefecto && (!max || selectedCount < max)) {
          initialIngrMap[ing.id] = true;
          selectedCount++;
        } else {
          initialIngrMap[ing.id] = false;
        }
      });
      const min = Number(grp.min || 0);
      if (min > 0 && selectedCount < min) {
        for (const ing of grp.ingredientes) {
          if (selectedCount >= min) break;
          if (!initialIngrMap[ing.id]) {
            initialIngrMap[ing.id] = true;
            selectedCount++;
          }
        }
      }
    });

    const replaceTarget = mode === "replace" && pedidoEditor?.replaceEditKey
      ? pedidoEditor.items.find((i) => i._editKey === pedidoEditor.replaceEditKey)
      : null;

    setEditorPersonalizando({
      mode,
      editKey: replaceTarget ? replaceTarget._editKey : null,
      menuItem,
      selectedUnidad: matchedUnidad,
      ingrMap: initialIngrMap,
      qty: replaceTarget ? Math.max(1, Number(replaceTarget.qty || 1)) : 1,
    });
  }

  function savePersonalizacionInEditor() {
    if (!editorPersonalizando) return;
    const { mode, editKey, menuItem, selectedUnidad, ingrMap, qty } = editorPersonalizando;
    const groups = getItemGruposOpciones(menuItem);

    for (const grp of groups) {
      const min = Number(grp.min || 0);
      if (min > 0) {
        const selectedCount = grp.ingredientes.filter((i) => ingrMap[i.id] === true).length;
        if (selectedCount < min) {
          if (typeof notify === "function") {
            notify(`Debes seleccionar al menos ${min} opción${min > 1 ? "es" : ""} en '${grp.nombre}'.`, "warning");
          }
          return;
        }
      }
    }

    const precioBase = getManualItemPrecioBase(menuItem, selectedUnidad);
    const ingredientesSeleccionados = [];
    const ingredientesQuitados = [];

    groups.forEach((grp) => {
      grp.ingredientes.forEach((ing) => {
        const isChecked = ingrMap[ing.id] === true;
        if (isChecked) {
          ingredientesSeleccionados.push({
            id: ing.id,
            nombre: String(ing.nombre || "").trim(),
            grupoNombre: String(grp.nombre || "").trim(),
            extra: Number(ing.extra || 0) > 0 ? Number(ing.extra) : 0,
          });
        } else if (ing.on !== false && (!ing.extra || Number(ing.extra) === 0)) {
          ingredientesQuitados.push({
            id: ing.id,
            nombre: String(ing.nombre || "").trim(),
          });
        }
      });
    });

    const precioExtras = ingredientesSeleccionados.reduce((acc, ing) => acc + Number(ing.extra || 0), 0);
    const precioUnitario = roundManualMoney(Math.max(0, Number(precioBase || 0) + precioExtras));
    const nombreItem = selectedUnidad
      ? `${String(menuItem.nombre || "Producto")} (${selectedUnidad.nombre})`
      : String(menuItem.nombre || "Producto");

    const escalaVolumen = normalizeManualEscalasVolumen(menuItem?.escalaVolumen || []);
    const updatedItem = {
      itemId: menuItem.id != null ? (Number.isFinite(Number(menuItem.id)) ? Number(menuItem.id) : String(menuItem.id)) : null,
      nombre: nombreItem,
      precio: precioUnitario,
      precioBase: roundManualMoney(precioBase),
      precioExtras: roundManualMoney(precioExtras),
      qty: Math.max(1, Math.floor(Number(qty || 1))),
      esTemporario: false,
      unidad: selectedUnidad ? {
        id: selectedUnidad.id,
        nombre: selectedUnidad.nombre,
        precio: Number(selectedUnidad.precio || 0) || 0,
        ...(selectedUnidad?.grupoCantidad ? { grupoCantidad: selectedUnidad.grupoCantidad } : {}),
        ...(selectedUnidad?.esMitad === true ? { esMitad: true } : {}),
      } : null,
      ingredientes: ingredientesSeleccionados,
      ingredientesQuitados,
      grupoCantidad: selectedUnidad ? getManualCantidadGrupoPorItem({ unidad: selectedUnidad }) : 1,
      grupoVolumen: String(menuItem?.grupoVolumen || "").trim().toLowerCase() || null,
      escalaVolumen,
      _editKey: editKey || `edit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };

    if (mode === "edit" || mode === "replace") {
      setPedidoEditor((current) => current ? {
        ...current,
        items: current.items.map((it) => it._editKey === editKey ? updatedItem : it),
        replaceEditKey: null,
        addItemId: "",
        addUnidadId: "",
      } : current);
    } else {
      setPedidoEditor((current) => current ? {
        ...current,
        items: [...current.items, updatedItem],
        addItemId: "",
        addUnidadId: "",
      } : current);
    }

    setEditorPersonalizando(null);
    if (typeof notify === "function") {
      notify(mode === "edit" ? "Producto personalizado actualizado." : "Producto agregado al pedido.", "success");
    }
  }

  function renderEditorPersonalizacionModal() {
    if (!editorPersonalizando) return null;
    const { mode, menuItem, selectedUnidad, ingrMap, qty } = editorPersonalizando;
    const unidades = getManualItemUnidadesActivas(menuItem);
    const groups = getItemGruposOpciones(menuItem);
    const basePrice = getManualItemPrecioBase(menuItem, selectedUnidad);
    const extrasPrice = groups.reduce((acc, grp) => {
      return acc + grp.ingredientes.reduce((iAcc, ing) => {
        return iAcc + (ingrMap[ing.id] ? Number(ing.extra || 0) : 0);
      }, 0);
    }, 0);
    const unitPrice = roundManualMoney(Math.max(0, Number(basePrice || 0) + extrasPrice));
    const totalPrice = roundManualMoney(unitPrice * Math.max(1, Number(qty || 1)));

    const invalidGroup = groups.find((grp) => {
      const min = Number(grp.min || 0);
      if (min <= 0) return false;
      const count = grp.ingredientes.filter((i) => ingrMap[i.id] === true).length;
      return count < min;
    });
    const canSave = !invalidGroup;

    const modalTitle = mode === "edit"
      ? `Personalizar: ${displayValue(menuItem.nombre, "Producto")}`
      : mode === "replace"
        ? `Personalizar reemplazo: ${displayValue(menuItem.nombre, "Producto")}`
        : `Personalizar para agregar: ${displayValue(menuItem.nombre, "Producto")}`;

    const handleToggleOption = (grp, ing) => {
      if (ing.removable === false) return;
      const max = Number(grp.max || 0);
      const isCurrentlyChecked = ingrMap[ing.id] === true;

      if (isCurrentlyChecked) {
        setEditorPersonalizando((prev) => prev ? {
          ...prev,
          ingrMap: { ...prev.ingrMap, [ing.id]: false },
        } : prev);
      } else {
        if (max === 1) {
          const nextMap = { ...editorPersonalizando.ingrMap };
          grp.ingredientes.forEach((other) => {
            if (other.id !== ing.id) nextMap[other.id] = false;
          });
          nextMap[ing.id] = true;
          setEditorPersonalizando((prev) => prev ? {
            ...prev,
            ingrMap: nextMap,
          } : prev);
        } else if (max > 1) {
          const selectedCount = grp.ingredientes.filter((i) => ingrMap[i.id] === true).length;
          if (selectedCount >= max) {
            if (typeof notify === "function") {
              notify(`El grupo '${grp.nombre}' permite como máximo ${max} opciones.`, "warning");
            }
            return;
          }
          setEditorPersonalizando((prev) => prev ? {
            ...prev,
            ingrMap: { ...prev.ingrMap, [ing.id]: true },
          } : prev);
        } else {
          setEditorPersonalizando((prev) => prev ? {
            ...prev,
            ingrMap: { ...prev.ingrMap, [ing.id]: true },
          } : prev);
        }
      }
    };

    const customTitle = String(menuItem?.tituloUnidades || "").trim();
    const sectionTitle = customTitle
      ? (customTitle.toLowerCase().startsWith("elegí") || customTitle.toLowerCase().startsWith("elegi")
          ? customTitle
          : `Elegí ${customTitle.toLowerCase()}`)
      : "Elegí el tamaño";

    return (
      <Modal title={modalTitle} onClose={() => setEditorPersonalizando(null)} size={isMobile ? 480 : 660} zIndex={260} fullScreenMobile={isMobile}>
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ padding: "8px 12px", borderRadius: R, border: "1px solid #BFDBFE", background: "#EFF6FF", color: "#1E40AF", fontSize: 12.5, lineHeight: 1.4 }}>
            {customTitle ? `Elegí ${customTitle.toLowerCase()} y seleccioná los ingredientes, toppings o salsas que llevará este producto.` : "Elegí el tamaño y seleccioná los ingredientes, toppings o salsas que llevará este producto."}
          </div>

          {/* ── Elegí el tamaño / variante ── */}
          {unidades.length > 0 && (
            <section style={{ display: "grid", gap: 8, padding: 12, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 750, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.6 }}>
                  {sectionTitle}
                </span>
                <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>Requerido (1 opción)</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : `repeat(auto-fit, minmax(130px, 1fr))`, gap: 8 }}>
                {unidades.map((u) => {
                  const isSelected = String(u.id) === String(selectedUnidad?.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setEditorPersonalizando((prev) => prev ? { ...prev, selectedUnidad: u } : prev)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        padding: "10px 12px",
                        borderRadius: R,
                        border: isSelected ? "2px solid #1D9E75" : "1px solid var(--color-border-secondary)",
                        background: isSelected ? "#F0FDF4" : "var(--color-background-primary)",
                        color: "var(--color-text-primary)",
                        cursor: "pointer",
                        textAlign: "left",
                        font: "inherit",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: isSelected ? 750 : 500 }}>{u.nombre}</span>
                        {isSelected && <span style={{ color: "#16A34A", fontSize: 14, fontWeight: 800 }}>✓</span>}
                      </div>
                      <strong style={{ fontSize: 14, color: isSelected ? "#15803D" : "var(--color-text-primary)", marginTop: 4 }}>
                        {formatPrice(u.precio)}
                      </strong>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── Grupos de Opciones / Ingredientes / Extras ── */}
          {groups.length > 0 && (
            <div style={{ display: "grid", gap: 12 }}>
              {groups.map((grp) => {
                const min = Number(grp.min || 0);
                const max = Number(grp.max || 0);
                const selectedCount = grp.ingredientes.filter((i) => ingrMap[i.id] === true).length;
                const isExact = min > 0 && max > 0 && min === max;
                const isComplete = !min || selectedCount >= min;

                return (
                  <section key={grp.id} style={{ display: "grid", gap: 8, padding: 12, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 13 }}>{grp.nombre}</strong>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {isExact ? (
                          <span style={{
                            fontSize: 11,
                            fontWeight: 750,
                            padding: "2px 8px",
                            borderRadius: 12,
                            background: selectedCount === min ? "#DCFCE7" : selectedCount > min ? "#FEE2E2" : "#FEF3C7",
                            color: selectedCount === min ? "#15803D" : selectedCount > min ? "#DC2626" : "#B45309",
                            border: `1px solid ${selectedCount === min ? "#86EFAC" : selectedCount > min ? "#FCA5A5" : "#FDE68A"}`,
                          }}>
                            {selectedCount} / {min}
                          </span>
                        ) : max === 1 ? (
                          <span style={{ fontSize: 11, fontWeight: 650, color: "var(--color-text-secondary)" }}>
                            {min === 1 ? "Elegí 1 (obligatorio)" : "Hasta 1 opción"}
                          </span>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 650, color: "var(--color-text-secondary)" }}>
                            {min > 0 ? `Mín: ${min} · ` : ""}{max > 0 ? `Máx: ${max} (${selectedCount}/${max})` : "Libre"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ border: "1px solid var(--color-border-tertiary)", borderRadius: R, background: "var(--color-background-primary)", overflow: "hidden" }}>
                      {grp.ingredientes.map((ing) => {
                        const checked = ingrMap[ing.id] === true;
                        const obligatorio = ing.removable === false;
                        const hasExtra = Number(ing.extra || 0) > 0;

                        return (
                          <label
                            key={ing.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 10,
                              padding: "9px 11px",
                              borderBottom: "1px solid var(--color-border-tertiary)",
                              cursor: obligatorio ? "default" : "pointer",
                              background: checked ? "rgba(29, 158, 117, 0.04)" : "transparent",
                              userSelect: "none",
                            }}
                          >
                            <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                              <input
                                type={max === 1 ? "radio" : "checkbox"}
                                name={`grp_${grp.id}`}
                                checked={checked}
                                disabled={obligatorio}
                                onChange={() => handleToggleOption(grp, ing)}
                                style={{ width: 17, height: 17, cursor: obligatorio ? "default" : "pointer", accentColor: "#1D9E75" }}
                              />
                              <span style={{ fontSize: 13, fontWeight: checked ? 600 : 400, color: "var(--color-text-primary)" }}>
                                {displayValue(ing.nombre, "Opción")}
                              </span>
                              {obligatorio && <Chip c="amber" small>obligatorio</Chip>}
                            </span>

                            {hasExtra && (
                              <span style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: "#15803D",
                                background: "#DCFCE7",
                                border: "1px solid #86EFAC",
                                padding: "2px 7px",
                                borderRadius: 10,
                              }}>
                                + {formatPrice(ing.extra)}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {min > 0 && !isComplete && (
                      <div role="alert" style={{ fontSize: 12, color: "#DC2626", fontWeight: 600 }}>
                        Debes seleccionar al menos {min} opción{min === 1 ? "" : "es"} en este grupo.
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* ── Cantidad ── */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)" }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Cantidad</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                onClick={() => setEditorPersonalizando((prev) => prev ? { ...prev, qty: Math.max(1, Number(prev.qty || 1) - 1) } : prev)}
                style={{ width: 34, height: 34, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", color: "var(--color-text-primary)", fontSize: 18, cursor: "pointer" }}
              >
                −
              </button>
              <strong style={{ minWidth: 28, textAlign: "center", fontVariantNumeric: "tabular-nums", fontSize: 15 }}>{qty}</strong>
              <button
                type="button"
                onClick={() => setEditorPersonalizando((prev) => prev ? { ...prev, qty: Number(prev.qty || 1) + 1 } : prev)}
                style={{ width: 34, height: 34, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", color: "var(--color-text-primary)", fontSize: 18, cursor: "pointer" }}
              >
                +
              </button>
            </div>
          </div>

          {/* ── Resumen de Precios ── */}
          <section style={{ display: "grid", gap: 6, padding: "11px 13px", borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--color-text-secondary)" }}>
              <span>Precio base {selectedUnidad ? `(${selectedUnidad.nombre})` : ""}</span>
              <span>{formatPrice(basePrice)}</span>
            </div>
            {extrasPrice > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: "#15803D", fontWeight: 650 }}>
                <span>Extras seleccionados</span>
                <span>+ {formatPrice(extrasPrice)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 4, borderTop: "1px solid var(--color-border-tertiary)" }}>
              <span>Precio unitario</span>
              <strong>{formatPrice(unitPrice)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 4, borderTop: "1px solid var(--color-border-tertiary)" }}>
              <strong style={{ fontSize: 14 }}>Total ítem ({qty}x)</strong>
              <strong style={{ fontSize: 18, color: "#1D9E75" }}>{formatPrice(totalPrice)}</strong>
            </div>
          </section>

          {/* ── Botones de acción ── */}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap", paddingTop: 4 }}>
            <Btn onClick={() => setEditorPersonalizando(null)}>Cancelar</Btn>
            <Btn
              primary
              disabled={!canSave}
              onClick={savePersonalizacionInEditor}
              style={{ minHeight: 38, padding: "0 18px", fontWeight: 750 }}
            >
              {mode === "edit"
                ? "Guardar cambios en el producto"
                : mode === "replace"
                  ? "Confirmar reemplazo personalizado"
                  : "Agregar personalizado al pedido"}
            </Btn>
          </div>
        </div>
      </Modal>
    );
  }

  function openPedidoEditor(pedido) {
    if (!pedido || !canEditPedidoContents(pedido) || isPedidoUpdating(pedido)) return;
    const items = (Array.isArray(pedido.items) ? pedido.items : []).map((item, index) => ({
      ...item,
      qty: Math.max(1, Math.floor(Number(item?.qty || 1))),
      precio: Math.max(0, Number(item?.precio || 0)),
      _editKey: `existing-${index}-${Date.now()}`,
    }));
    const subtotalOriginal = pedidoEditSubtotal(items);
    setPedidoEditor({
      pedido,
      items,
      adjustment: roundManualMoney(Number(pedido.total || 0) - subtotalOriginal),
      catalogSearch: "",
      catalogCategory: "todas",
      addItemId: "",
      addUnidadId: "",
      replaceEditKey: null,
      saving: false,
    });
    setDetalle(null);
  }

  function updatePedidoEditItem(editKey, changes) {
    setPedidoEditor((current) => current ? {
      ...current,
      items: current.items.map((item) => item._editKey === editKey ? { ...item, ...changes } : item),
    } : current);
  }

  function removePedidoEditItem(editKey) {
    setPedidoEditor((current) => current ? {
      ...current,
      items: current.items.filter((item) => item._editKey !== editKey),
    } : current);
  }

  function startPedidoEditReplacement(item) {
    if (!item?._editKey) return;
    setPedidoEditor((current) => current ? {
      ...current,
      replaceEditKey: item._editKey,
      addItemId: "",
      addUnidadId: "",
      catalogSearch: "",
    } : current);
    globalThis.requestAnimationFrame?.(() => {
      pedidoEditorCatalogRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      globalThis.setTimeout?.(() => pedidoEditorSearchRef.current?.focus?.(), 180);
    });
  }

  function replacePedidoEditItem(editKey, menuItemId, unidadId = null) {
    const menuItem = menuActivos.find((item) => String(item.id) === String(menuItemId));
    if (!menuItem) return;
    setPedidoEditor((current) => current ? {
      ...current,
      items: current.items.map((item) => (
        item._editKey === editKey
          ? buildPedidoEditItemFromMenu(menuItem, { qty: item.qty, editKey, unidadId })
          : item
      )),
      replaceEditKey: null,
      addItemId: "",
      addUnidadId: "",
    } : current);
  }

  function addPedidoEditItem() {
    const menuItem = menuActivos.find((item) => String(item.id) === String(pedidoEditor?.addItemId || ""));
    if (!menuItem) {
      if (typeof notify === "function") notify("Elegí un producto para agregar.", "warning");
      return;
    }
    if (pedidoEditor?.replaceEditKey) {
      replacePedidoEditItem(pedidoEditor.replaceEditKey, menuItem.id, pedidoEditor.addUnidadId);
      return;
    }
    setPedidoEditor((current) => current ? {
      ...current,
      addItemId: "",
      addUnidadId: "",
      items: [...current.items, buildPedidoEditItemFromMenu(menuItem, { unidadId: current.addUnidadId })],
    } : current);
  }

  async function savePedidoEditor() {
    const current = pedidoEditor;
    if (!current || current.saving || isPedidoUpdating(current.pedido)) return;
    const items = current.items
      .map(({ _editKey, ...item }) => ({
        ...item,
        nombre: String(item?.nombre || "Producto").trim() || "Producto",
        precio: roundManualMoney(Math.max(0, Number(item?.precio || 0))),
        qty: Math.max(1, Math.floor(Number(item?.qty || 1))),
      }))
      .filter((item) => item.qty > 0);
    if (items.length === 0) {
      if (typeof notify === "function") notify("El pedido debe conservar al menos un producto.", "warning");
      return;
    }
    const subtotal = pedidoEditSubtotal(items);
    const total = roundManualMoney(Math.max(0, subtotal + Number(current.adjustment || 0)));
    if (total <= 0) {
      if (typeof notify === "function") notify("El total del pedido debe ser mayor a cero.", "warning");
      return;
    }
    const now = new Date().toISOString();
    const pagoActual = current.pedido?.pago && typeof current.pedido.pago === "object" ? current.pedido.pago : {};
    const montoCon = Number(pagoActual?.montoCon || 0);
    const pago = montoCon > 0
      ? { ...pagoActual, cambio: roundManualMoney(Math.max(0, montoCon - total)) }
      : pagoActual;
    setPedidoEditor((value) => value ? { ...value, saving: true } : value);
    const changes = { items, total, pago };
    let result;
    try {
      result = await onUpdatePedido(current.pedido.id, changes);
    } catch (error) {
      if (typeof notify === "function") notify(error?.message || "No se pudo actualizar el pedido.", "error");
      setPedidoEditor((value) => value ? { ...value, saving: false } : value);
      return;
    }
    if (result?.ok === false) {
      setPedidoEditor((value) => value ? { ...value, saving: false } : value);
      return;
    }
    const updatedPedido = { ...current.pedido, ...changes, updatedAt: now };
    setPedidoEditor(null);
    setDetalle(updatedPedido);
    if (typeof notify === "function") notify("Pedido actualizado y total recalculado.", "success");
  }

  async function createManualPedido({ printAfterCreate, addToActive = false }) {
    if (typeof onCreateManualPedido !== "function") {
      if (typeof notify === "function") notify("No se pudo crear el pedido manual en este panel.", "error");
      return;
    }
    const subtotal = subtotalManual;
    const envioConfigurado = enviosActivos.find((env) => String(env?.tipo || "") === String(manualEnvioTipo || ""));
    const envioEsDelivery = String(manualEnvioTipo || "").toLowerCase().includes("delivery");
    const envioEsRetiro = String(manualEnvioTipo || "").toLowerCase().includes("retiro");
    const envioRequiereDireccion = !envioEsRetiro;
    const envioCostoNum = envioEsRetiro ? 0 : Math.max(0, Number(envioConfigurado?.costo || 0) || 0);
    const total = subtotal + envioCostoNum;
    if (manualItems.length === 0 || total <= 0) {
      if (typeof notify === "function") notify("Agregá al menos un producto al pedido.", "warning");
      return;
    }
    if (!addToActive && envioEsDelivery && !String(manualDeliveryUserId || "").trim()) {
      if (typeof notify === "function") notify("Seleccioná un repartidor para pedidos con delivery.", "warning");
      return;
    }
    if (envioRequiereDireccion && !String(manualDireccion || "").trim()) {
      if (typeof notify === "function") notify("Ingresá la dirección para el pedido con delivery.", "warning");
      return;
    }
    const pagoMetodo = String(manualPagoMetodo || "Efectivo");
    const pagoEsEfectivo = pagoMetodo.toLowerCase().includes("efectivo");
    const montoConNum = pagoEsEfectivo ? Number(manualMontoCon || 0) : 0;
    const estadoInicial = addToActive ? "listo" : (envioEsDelivery ? "en_camino" : "entregado");
    const pagoEstadoInicial = pagoEsEfectivo
      ? (addToActive || envioEsDelivery ? "pendiente_entrega" : "acreditado")
      : "acreditado";
    if (!addToActive && pagoEsEfectivo && !envioEsRetiro && (!Number.isFinite(montoConNum) || montoConNum < total)) {
      if (typeof notify === "function") notify("El monto con el que paga debe ser mayor o igual al total.", "warning");
      return;
    }

    const pedidoPayload = {
      comercioId,
      estado: estadoInicial,
      esPedidoManual: true,
      origenPedido: "manual_panel",
      cliente: {
        nombre: String(manualCliente || "Mostrador").trim() || "Mostrador",
        telefono: "",
        direccion: envioRequiereDireccion ? String(manualDireccion || "").trim() : "Compra presencial",
        comentario: String(manualComentario || "").trim(),
      },
      items: manualItems.map((item) => ({
        itemId: Number.isFinite(Number(item?.itemId)) ? Number(item.itemId) : null,
        nombre: String(item?.nombre || "Producto"),
        precio: Number(item?.precio || 0),
        precioBase: Number(item?.precioBase || 0),
        precioExtras: Number(item?.precioExtras || 0),
        qty: Number(item?.qty || 1),
        esTemporario: item?.esTemporario === true,
        unidad: item?.unidad
          ? {
            id: Number.isFinite(Number(item.unidad.id)) ? Number(item.unidad.id) : null,
            nombre: String(item.unidad.nombre || "").trim(),
            precio: Number(item.unidad.precio || 0) || 0,
            ...(Number(item?.unidad?.grupoCantidad || 0) > 0 ? { grupoCantidad: Math.floor(Number(item.unidad.grupoCantidad || 0)) } : {}),
            ...(item?.unidad?.esMitad === true ? { esMitad: true } : {}),
          }
          : null,
        ingredientes: Array.isArray(item?.ingredientes)
          ? item.ingredientes
            .map((ingrediente, idx) => ({
              id: ingrediente?.id ?? idx + 1,
              nombre: String(ingrediente?.nombre || "").trim(),
              extra: Number(ingrediente?.extra || 0) || 0,
            }))
            .filter((ingrediente) => ingrediente.nombre)
          : [],
        ingredientesQuitados: Array.isArray(item?.ingredientesQuitados)
          ? item.ingredientesQuitados
            .map((ingrediente, idx) => ({
              id: ingrediente?.id ?? idx + 1,
              nombre: String(ingrediente?.nombre || "").trim(),
            }))
            .filter((ingrediente) => ingrediente.nombre)
          : [],
        grupoCantidad: Number(item?.grupoCantidad || 0) > 0 ? Math.floor(Number(item.grupoCantidad || 0)) : 1,
        grupoVolumen: String(item?.grupoVolumen || "").trim().toLowerCase() || null,
        escalaVolumen: Array.isArray(item?.escalaVolumen)
          ? item.escalaVolumen
            .map((escala) => ({
              desde: Number(escala?.desde || 0),
              precioPorUnidad: Number(escala?.precioPorUnidad || 0),
              precioTotal: Number(escala?.precioTotal || 0),
            }))
            .filter((escala) => Number.isFinite(escala.desde) && escala.desde > 0)
          : [],
      })),
      envio: {
        tipo: String(manualEnvioTipo || "Retiro en local"),
        costo: envioCostoNum,
      },
      deliveryUserId: envioEsDelivery ? (String(manualDeliveryUserId || "").trim() || null) : null,
      pago: {
        metodo: pagoMetodo,
        estado: pagoEstadoInicial,
        montoCon: pagoEsEfectivo ? (addToActive ? Math.max(0, montoConNum || 0) : (envioEsRetiro ? total : montoConNum)) : 0,
        cambio: pagoEsEfectivo ? (addToActive || envioEsRetiro ? 0 : Math.max(0, montoConNum - total)) : 0,
      },
      total,
      fechaDia: getTodayDateKey(),
    };

    setManualSaveError("");
    setCreatingManualPedido(true);
    try {
      const result = await onCreateManualPedido(pedidoPayload, {
        skipTransferenciaValidation: true,
        requireRemotePersist: true,
      });
      if (!result?.ok || !result?.pedido) {
        const message = result?.error?.message || "No se pudo crear el pedido manual.";
        setManualSaveError(message);
        if (typeof notify === "function") notify(message, "error");
        return;
      }
      const today = getTodayDateKey();
      if (addToActive) {
        setFiltro("activos");
        setFiltroEstado("en_curso");
        if (typeof notify === "function") {
          notify(
            manualDeliveryUserId
              ? "Pedido agregado a activos con el repartidor asignado."
              : "Pedido agregado a activos. El siguiente paso es Despachar.",
            "success",
          );
        }
      } else if (envioEsDelivery) {
        setFiltro("activos");
        setFiltroEstado("todos");
        if (typeof notify === "function") notify("Pedido manual creado en activos y asignado al delivery.", "success");
      } else {
        setFiltro("historial");
        setHistorialDesde(today);
        setHistorialHasta(today);
        if (typeof notify === "function") notify("Pedido manual guardado en historial.", "success");
      }
      if (printAfterCreate) {
        imprimirTicket(result.pedido);
      }
      resetManualPersonalizacion();
      setShowManualPedido(false);
    } catch (error) {
      const message = error?.message || "No se pudo guardar el pedido. Tus datos siguen en el formulario; volvé a intentarlo.";
      setManualSaveError(message);
      if (typeof notify === "function") notify(message, "error");
    } finally {
      setCreatingManualPedido(false);
    }
  }

  function renderPedidoEditorModal() {
    if (!pedidoEditor) return null;
    const { pedido, items, adjustment, saving } = pedidoEditor;
    const subtotal = pedidoEditSubtotal(items);
    const subtotalSinPromociones = pedidoEditRawSubtotal(items);
    const descuentoCombos = roundManualMoney(Math.max(0, subtotalSinPromociones - subtotal));
    const total = roundManualMoney(Math.max(0, subtotal + Number(adjustment || 0)));
    const catalogSearchNormalized = normalizeTextSafe(pedidoEditor.catalogSearch || "");
    const catalogCategories = Array.from(new Set(
      menuActivos.map((item) => String(item?.cat || "Sin categoría").trim() || "Sin categoría"),
    )).sort((a, b) => a.localeCompare(b, "es"));
    const catalogResults = menuActivos
      .filter((item) => {
        const category = String(item?.cat || "Sin categoría").trim() || "Sin categoría";
        if (pedidoEditor.catalogCategory !== "todas" && category !== pedidoEditor.catalogCategory) return false;
        if (!catalogSearchNormalized) return true;
        const variantes = getManualItemUnidadesActivas(item).map((unidad) => unidad.nombre).join(" ");
        const searchable = normalizeTextSafe(`${item?.nombre || ""} ${category} ${item?.descripcion || ""} ${variantes}`);
        return searchable.includes(catalogSearchNormalized);
      })
      .slice(0, 30);
    const selectedCatalogItem = menuActivos.find((item) => String(item.id) === String(pedidoEditor.addItemId || "")) || null;
    const selectedCatalogUnits = selectedCatalogItem ? getManualItemUnidadesActivas(selectedCatalogItem) : [];
    const replaceTarget = pedidoEditor.replaceEditKey
      ? items.find((item) => item._editKey === pedidoEditor.replaceEditKey) || null
      : null;
    const closeEditor = () => {
      if (saving) return;
      setPedidoEditor(null);
      setDetalle(pedido);
    };
    const fieldStyle = {
      width: "100%",
      minHeight: 42,
      padding: "0 10px",
      border: "1px solid var(--color-border-secondary)",
      borderRadius: R,
      background: "var(--color-background-primary)",
      color: "var(--color-text-primary)",
      font: "inherit",
      boxSizing: "border-box",
    };
    const esMercadoPago = String(pedido?.pago?.metodo || "").toLowerCase().includes("mercado");
    const editorDesktopPanelHeight = esMercadoPago ? "calc(88vh - 250px)" : "calc(88vh - 190px)";
    return <Modal title={`Editar pedido #${String(pedido.id).padStart(4, "0")}`} onClose={closeEditor} size={1180} fullScreenMobile={isMobile}>
      <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
        <div style={{ padding: "11px 12px", borderRadius: R, border: "1px solid #BFDBFE", background: "#EFF6FF", color: "#1E40AF", fontSize: 13, lineHeight: 1.45 }}>
          Quitá el producto agotado o reemplazalo por otro del menú. Las cantidades, precios y el total se actualizan antes de guardar. Podés editar hasta antes de despachar el pedido.
        </div>
        {esMercadoPago && <div role="alert" style={{ padding: "10px 12px", borderRadius: R, border: "1px solid #FCD34D", background: "#FFFBEB", color: "#92400E", fontSize: 12, lineHeight: 1.45 }}>
          Este pedido fue pagado con Mercado Pago. Editarlo no genera automáticamente un cobro adicional ni una devolución.
        </div>}

        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1.45fr) minmax(370px, .85fr)", gap: isMobile ? 14 : 16, minWidth: 0, alignItems: "start" }}>
        <div style={{ minWidth: 0, height: isMobile ? "auto" : editorDesktopPanelHeight, overflowY: isMobile ? "visible" : "auto", overscrollBehavior: "contain", paddingRight: isMobile ? 0 : 4 }}>
        <section style={{ display: "grid", gap: 9 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ fontSize: 14 }}>Productos del pedido</strong>
            <Chip c={items.length ? "blue" : "red"} small>{items.length} item{items.length === 1 ? "" : "s"}</Chip>
          </div>
          {items.map((item, index) => {
            const custom = getDetalleCustomizaciones(item, comercioMenu);
            const menuItem = (comercioMenu || []).find((m) => Number(m.id) === Number(item.itemId || item.id));
            const variantTitle = menuItem?.tituloUnidades || "Tamaño";
            return (
              <article key={item._editKey} style={{ display: "grid", gap: 9, padding: isMobile ? 11 : 13, border: "1px solid var(--color-border-secondary)", borderRadius: R, background: "var(--color-background-secondary)" }}>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 130px", gap: 9, alignItems: "end" }}>
                  <label style={{ display: "grid", gap: 5, minWidth: 0 }}>
                    <span style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700 }}>Producto</span>
                    <input aria-label={`Nombre del producto ${index + 1}`} value={item.nombre || ""} onChange={(event) => updatePedidoEditItem(item._editKey, { nombre: event.target.value })} style={fieldStyle} />
                  </label>
                  <label style={{ display: "grid", gap: 5 }}>
                    <span style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700 }}>Precio unitario</span>
                    <input aria-label={`Precio del producto ${index + 1}`} type="number" min="0" step="1" value={Number(item.precio || 0)} onChange={(event) => updatePedidoEditItem(item._editKey, { precio: Math.max(0, Number(event.target.value || 0)) })} style={fieldStyle} />
                  </label>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => openPedidoEditPersonalizar(item)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        minHeight: 34,
                        padding: "0 10px",
                        borderRadius: R,
                        border: "1px solid #93C5FD",
                        background: "#EFF6FF",
                        color: "#1E40AF",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <span>⚙️</span>
                      <span>Personalizar{menuItem?.tituloUnidades ? ` / ${menuItem.tituloUnidades}` : " / Tamaño"}</span>
                    </button>
                    <Btn small full={isMobile} primary={pedidoEditor.replaceEditKey === item._editKey} onClick={() => startPedidoEditReplacement(item)}>
                      Buscar reemplazo
                    </Btn>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: isMobile ? "space-between" : "center", gap: 8 }}>
                    <button type="button" aria-label={`Quitar una unidad de ${item.nombre}`} onClick={() => updatePedidoEditItem(item._editKey, { qty: Math.max(1, Number(item.qty || 1) - 1) })} style={{ width: 36, height: 36, border: "1px solid var(--color-border-secondary)", borderRadius: R, background: "var(--color-background-primary)", color: "var(--color-text-primary)", fontSize: 18, cursor: "pointer" }}>−</button>
                    <strong aria-label={`Cantidad de ${item.nombre}`} style={{ minWidth: 26, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{item.qty}</strong>
                    <button type="button" aria-label={`Agregar una unidad de ${item.nombre}`} onClick={() => updatePedidoEditItem(item._editKey, { qty: Number(item.qty || 1) + 1 })} style={{ width: 36, height: 36, border: "1px solid var(--color-border-secondary)", borderRadius: R, background: "var(--color-background-primary)", color: "var(--color-text-primary)", fontSize: 18, cursor: "pointer" }}>+</button>
                    <Btn small danger full={isMobile} onClick={() => removePedidoEditItem(item._editKey)}>Quitar</Btn>
                  </div>
                </div>

                {custom.hasCustomizations && (
                  <div style={{ display: "grid", gap: 5, padding: "8px 10px", background: "var(--color-background-primary)", borderRadius: 6, border: "1px solid var(--color-border-tertiary)" }}>
                    {custom.grupos.map((grp, gIdx) => (
                      <div key={gIdx} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 11.5 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 750, color: "var(--color-text-tertiary)", textTransform: "uppercase" }}>{grp.nombre}:</span>
                        {grp.items.map((entry, itIdx) => (
                          <span key={itIdx} style={{
                            fontSize: 11.5,
                            padding: "1px 6px",
                            borderRadius: 4,
                            background: entry.extra > 0 ? "#DCFCE7" : "var(--color-background-secondary)",
                            color: entry.extra > 0 ? "#15803D" : "var(--color-text-secondary)",
                            border: entry.extra > 0 ? "1px solid #86EFAC" : "1px solid var(--color-border-tertiary)",
                            fontWeight: entry.extra > 0 ? 650 : 500,
                          }}>
                            {entry.nombre} {entry.extra > 0 ? `(+$${entry.extra})` : ""}
                          </span>
                        ))}
                      </div>
                    ))}
                    {custom.quitados.length > 0 && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 11.5 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 750, color: "#DC2626", textTransform: "uppercase" }}>Sin:</span>
                        {custom.quitados.map((q, qIdx) => (
                          <span key={qIdx} style={{ fontSize: 11.5, padding: "1px 6px", borderRadius: 4, background: "#FEE2E2", color: "#991B1B", border: "1px solid #FCA5A5", fontWeight: 650 }}>
                            ✕ {q.nombre}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, color: "var(--color-text-secondary)", fontSize: 12 }}>
                  <span>{item.unidad ? `${variantTitle}: ${item.unidad.nombre}` : (Array.isArray(item.ingredientes) && item.ingredientes.length ? `${item.ingredientes.length} opciones` : "Estándar")}</span>
                  <strong style={{ color: "var(--color-text-primary)", whiteSpace: "nowrap" }}>{formatPrice(Number(item.precio || 0) * Number(item.qty || 0))}</strong>
                </div>
              </article>
            );
          })}
        </section>
        </div>

        <aside style={{ position: isMobile ? "static" : "sticky", top: 0, alignSelf: "start", height: isMobile ? "auto" : editorDesktopPanelHeight, minHeight: 0, display: "grid", gridTemplateRows: isMobile ? "auto" : "minmax(0, 1fr) auto auto", gap: 10 }}>
        <section ref={pedidoEditorCatalogRef} style={{ display: "grid", gridTemplateRows: isMobile ? "auto" : "auto auto minmax(100px, 1fr) auto", gap: 10, minHeight: 0, overflow: "hidden", padding: isMobile ? 11 : 13, scrollMarginTop: 12, borderRadius: R, border: replaceTarget ? "1px solid #93C5FD" : "1px solid var(--color-border-secondary)", background: replaceTarget ? "#F5F9FF" : "var(--color-background-secondary)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div>
              <strong style={{ fontSize: 14 }}>{replaceTarget ? `Reemplazar ${replaceTarget.nombre}` : "Agregar producto"}</strong>
              <div style={{ marginTop: 2, fontSize: 12, color: "var(--color-text-secondary)" }}>Buscá por nombre, categoría o variante.</div>
            </div>
            {replaceTarget && <Btn small onClick={() => setPedidoEditor((current) => current ? { ...current, replaceEditKey: null, addItemId: "", addUnidadId: "" } : current)}>Cancelar reemplazo</Btn>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 150px", gap: 8 }}>
            <label style={{ position: "relative", display: "block" }}>
              <span style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--color-text-tertiary)", display: "inline-flex", pointerEvents: "none" }}><IconSearch /></span>
              <input
                ref={pedidoEditorSearchRef}
                autoFocus={Boolean(replaceTarget)}
                aria-label="Buscar producto para agregar o reemplazar"
                placeholder="Ej: empanada de carne, docena..."
                value={pedidoEditor.catalogSearch || ""}
                onChange={(event) => setPedidoEditor((current) => current ? { ...current, catalogSearch: event.target.value, addItemId: "", addUnidadId: "" } : current)}
                style={{ ...fieldStyle, paddingLeft: 36, paddingRight: 36 }}
              />
              {pedidoEditor.catalogSearch && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setPedidoEditor((current) => current ? { ...current, catalogSearch: "", addItemId: "", addUnidadId: "" } : current)} style={{ position: "absolute", right: 5, top: "50%", transform: "translateY(-50%)", width: 32, height: 32, border: "none", borderRadius: R, background: "transparent", color: "var(--color-text-secondary)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><IconX /></button>}
            </label>
            <select aria-label="Filtrar productos por categoría" value={pedidoEditor.catalogCategory || "todas"} onChange={(event) => setPedidoEditor((current) => current ? { ...current, catalogCategory: event.target.value, addItemId: "", addUnidadId: "" } : current)} style={fieldStyle}>
              <option value="todas">Todas las categorías</option>
              {catalogCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </div>

          <div role="listbox" aria-label="Productos encontrados" style={{ display: "grid", gridTemplateColumns: "1fr", alignContent: "start", gap: 7, minHeight: isMobile ? 0 : 100, maxHeight: isMobile ? 250 : "none", overflowY: "auto", overscrollBehavior: "contain", paddingRight: 2 }}>
            {catalogResults.map((menuItem) => {
              const selected = String(menuItem.id) === String(pedidoEditor.addItemId || "");
              const units = getManualItemUnidadesActivas(menuItem);
              const price = units[0]?.precio || Number(menuItem?.precio || 0);
              return <button
                type="button"
                role="option"
                aria-selected={selected}
                key={menuItem.id}
                onClick={() => setPedidoEditor((current) => current ? {
                  ...current,
                  addItemId: String(menuItem.id),
                  addUnidadId: units[0]?.id != null ? String(units[0].id) : "",
                } : current)}
                style={{ minHeight: 58, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: R, border: selected ? "2px solid #3B6FD8" : "1px solid var(--color-border-secondary)", background: selected ? "#EFF6FF" : "var(--color-background-primary)", color: "var(--color-text-primary)", cursor: "pointer", textAlign: "left", font: "inherit" }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 750, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{displayValue(menuItem.nombre, "Producto")}</span>
                  <span style={{ display: "block", marginTop: 2, fontSize: 11, color: "var(--color-text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{displayValue(menuItem.cat, "Sin categoría")}{units.length > 1 ? ` · ${units.length} variantes` : ""}</span>
                </span>
                <strong style={{ fontSize: 12, whiteSpace: "nowrap" }}>{price > 0 ? formatPrice(price) : "Sin precio"}</strong>
              </button>;
            })}
            {catalogResults.length === 0 && <div style={{ gridColumn: "1 / -1", padding: 18, border: "1px dashed var(--color-border-secondary)", borderRadius: R, textAlign: "center", color: "var(--color-text-secondary)", fontSize: 13 }}>No encontramos productos con esa búsqueda.</div>}
          </div>

          {selectedCatalogItem && <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 8, alignItems: "end", paddingTop: 4 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
              Seleccionado: <strong style={{ color: "var(--color-text-primary)" }}>{displayValue(selectedCatalogItem.nombre, "Producto")}</strong>
            </div>
            <div style={{ display: "grid", gap: 7 }}>
              <button
                type="button"
                onClick={() => openPedidoEditPersonalizarCatalog(selectedCatalogItem, replaceTarget ? "replace" : "add")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  minHeight: 42,
                  padding: "0 14px",
                  borderRadius: R,
                  border: "none",
                  background: "#1D9E75",
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 750,
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                <span>✨ Personalizar tamaño y extras</span>
                <span>({replaceTarget ? "Reemplazar" : "Agregar"})</span>
              </button>
              <button
                type="button"
                onClick={addPedidoEditItem}
                style={{
                  minHeight: 34,
                  padding: "0 10px",
                  borderRadius: R,
                  border: "1px solid var(--color-border-secondary)",
                  background: "transparent",
                  color: "var(--color-text-secondary)",
                  fontSize: 12,
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                {replaceTarget ? "Reemplazo directo (estándar)" : "Agregar directo (estándar)"}
              </button>
            </div>
          </div>}
        </section>

        <section style={{ display: "grid", gap: 7, padding: 13, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", fontSize: 13 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span style={{ color: "var(--color-text-secondary)" }}>Productos</span><span>{formatPrice(subtotalSinPromociones)}</span></div>
          {descuentoCombos > 0 && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, color: "#17744C", fontWeight: 700 }}><span>Promoción por combo aplicada</span><span>− {formatPrice(descuentoCombos)}</span></div>}
          {Number(adjustment || 0) !== 0 && <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span style={{ color: "var(--color-text-secondary)" }}>{adjustment > 0 ? "Envío y otros cargos" : "Descuentos y ajustes"}</span><span>{adjustment > 0 ? "+ " : "− "}{formatPrice(Math.abs(adjustment))}</span></div>}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, paddingTop: 9, borderTop: "1px solid var(--color-border-tertiary)" }}><strong>Total actualizado</strong><strong style={{ fontSize: 20 }}>{formatPrice(total)}</strong></div>
        </section>

        <div style={{ position: isMobile ? "sticky" : "static", bottom: 0, zIndex: 2, display: "grid", gridTemplateColumns: isMobile ? "1fr" : "auto minmax(180px, 1fr)", gap: 8, padding: isMobile ? "10px 0 calc(4px + env(safe-area-inset-bottom))" : 0, background: "var(--color-background-primary)", boxShadow: isMobile ? "0 -8px 18px rgba(15,23,42,.08)" : "none" }}>
          <Btn full disabled={saving} onClick={closeEditor}>Cancelar</Btn>
          <Btn full primary disabled={saving || items.length === 0 || total <= 0} onClick={savePedidoEditor}>{saving ? "Guardando..." : "Guardar cambios"}</Btn>
        </div>
        </aside>
        </div>
      </div>
    </Modal>;
  }

  function renderDeliveryAssignmentModal() {
    if (!assignDelivery) return null;
    const updating = isPedidoUpdating(assignDelivery.pedidoId);
    return (
      <Modal title={assignDelivery.reasignando ? "Cambiar repartidor" : "Asignar repartidor"} onClose={() => setAssignDelivery(null)} size={400} zIndex={280}>
        <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 12 }}>
          {assignDelivery.reasignando ? "Elegí el nuevo repartidor para el pedido" : "Elegí quién va a entregar el pedido"} #{String(assignDelivery.pedidoId).padStart(4, "0")}.
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          {deliveryUsers.map((u) => (
            <button
              key={u.id}
              disabled={updating}
              onClick={() => {
                if (updating) return;
                const changes = assignDelivery.reasignando
                  ? { deliveryUserId: u.id }
                  : { estado: "en_camino", deliveryUserId: u.id };
                onUpdatePedido(assignDelivery.pedidoId, changes);
                setAssignDelivery(null);
                if (detalle?.id === assignDelivery.pedidoId) {
                  setDetalle(prev => ({ ...prev, ...changes }));
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 14px",
                background: "var(--color-background-secondary)",
                border: "1px solid var(--color-border-secondary)",
                borderRadius: R,
                cursor: updating ? "not-allowed" : "pointer",
                opacity: updating ? 0.58 : 1,
                textAlign: "left",
                width: "100%",
                transition: "all 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#1D9E75")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--color-border-secondary)")}
            >
              <Avatar
                siglas={u.nombre.split(" ").map((n) => n[0]).join("").toUpperCase() || "R"}
                size={34}
                color="#e0f2f1"
                textColor="#00796b"
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{u.nombre}</div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>@{u.usuario.replace(/^d\./, "")}</div>
              </div>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
      </Modal>
    );
  }

  function renderManualPedidoModal() {
    if (!showManualPedido) return null;
    const q = manualBusq.trim().toLowerCase();
    const menuFiltrado = q
      ? menuActivos.filter((i) => displayValue(i?.nombre, "").toLowerCase().includes(q) || displayValue(i?.cat, "").toLowerCase().includes(q))
      : menuActivos;
    const subtotal = subtotalManual;
    const subtotalLineal = roundManualMoney(manualItems.reduce((acc, item) => acc + (Number(item?.precio || 0) * Math.max(0, Number(item?.qty || 0))), 0));
    const ahorroVolumen = Math.max(0, subtotalLineal - subtotal);
    const pagoEsEfectivo = String(manualPagoMetodo || "").toLowerCase().includes("efectivo");
    const montoConNum = pagoEsEfectivo ? Number(manualMontoCon || 0) : 0;
    const envioConfigurado = enviosActivos.find((env) => String(env?.tipo || "") === String(manualEnvioTipo || ""));
    const envioEsRetiro = String(manualEnvioTipo || "").toLowerCase().includes("retiro");
    const envioEsDelivery = String(manualEnvioTipo || "").toLowerCase().includes("delivery");
    const envioRequiereDireccion = !envioEsRetiro;
    const envioCostoNum = envioEsRetiro ? 0 : Math.max(0, Number(envioConfigurado?.costo || 0) || 0);
    const total = subtotal + envioCostoNum;
    const invalidEfectivo = pagoEsEfectivo && (manualMontoCon !== "" && (!Number.isFinite(montoConNum) || montoConNum < total));
    const invalidEfectivoVisible = !envioEsRetiro && invalidEfectivo;
    const missingDeliveryUser = envioEsDelivery && !String(manualDeliveryUserId || "").trim();
    const missingDireccion = envioRequiereDireccion && !String(manualDireccion || "").trim();
    const canSave = manualItems.length > 0 && total > 0 && !invalidEfectivoVisible && !missingDeliveryUser && !missingDireccion && !creatingManualPedido;
    const canAddToActive = manualItems.length > 0 && total > 0 && !invalidEfectivoVisible && !missingDireccion && !creatingManualPedido;
    const closeManualModal = () => {
      setShowManualPedido(false);
      resetManualPersonalizacion();
    };
    const personalizandoItem = manualPersonalizando;
    const ingredientesPersonalizacion = Array.isArray(personalizandoItem?.ingredientes) ? personalizandoItem.ingredientes : [];
    const unidadesPersonalizacion = personalizandoItem ? getManualItemUnidadesActivas(personalizandoItem) : [];
    const unidadSeleccionadaPersonalizacion = unidadesPersonalizacion.length > 0
      ? (unidadesPersonalizacion.find((u) => Number(u.id) === Number(manualUnidadTemp?.id)) || unidadesPersonalizacion[0])
      : null;
    const minimoPersonalizacion = personalizandoItem ? parsePositiveIntSafe(personalizandoItem?.minIngredientes) : null;
    const limitePersonalizacion = personalizandoItem ? parsePositiveIntSafe(personalizandoItem?.maxIngredientes) : null;
    const seleccionadosPersonalizacion = personalizandoItem
      ? ingredientesPersonalizacion.reduce((acc, ingrediente) => acc + (manualIngrTemp[ingrediente.id] !== false ? 1 : 0), 0)
      : 0;
    const extrasPersonalizacion = personalizandoItem
      ? ingredientesPersonalizacion.reduce(
        (acc, ingrediente) => acc + (manualIngrTemp[ingrediente.id] !== false ? getManualIngredienteExtra(ingrediente) : 0),
        0,
      )
      : 0;
    const precioBasePersonalizacion = personalizandoItem ? getManualItemPrecioBase(personalizandoItem, unidadSeleccionadaPersonalizacion) : 0;
    const precioPersonalizacion = roundManualMoney(Math.max(0, Number(precioBasePersonalizacion || 0) + Number(extrasPersonalizacion || 0)));
    const qtyPersonalizacion = Math.max(1, Math.floor(Number(manualQtyTemp || 1)));
    const totalPersonalizacion = roundManualMoney(precioPersonalizacion * qtyPersonalizacion);
    const puedeAgregarPersonalizacion = !minimoPersonalizacion || seleccionadosPersonalizacion >= minimoPersonalizacion;
    const manualPanelStyle = {
      border: "1px solid var(--color-border-secondary)",
      borderRadius: R,
      background: "var(--color-background-primary)",
      boxShadow: "0 10px 28px rgba(15, 23, 42, 0.06)",
    };
    const manualSectionTitleStyle = {
      fontSize: 12,
      fontWeight: 800,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: "var(--color-text-secondary)",
    };
    const manualFieldStyle = isMobile ? { minHeight: 44 } : {};

    return <>
      <Modal title="Pedido manual" onClose={closeManualModal} size={1600} maxHeight="94dvh" fullScreenMobile={isMobile}>
        <div className="manual-order-layout">
          <div className="manual-order-menu" style={{ ...manualPanelStyle, padding: isMobile ? 12 : 14, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={manualSectionTitleStyle}>Menú</div>
                <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>Agregar productos</div>
              </div>
              <Chip c="gray" small>{menuFiltrado.length} visibles</Chip>
            </div>
            <input
              value={manualBusq}
              onChange={(e) => setManualBusq(e.target.value)}
              placeholder="Buscar por nombre o categoría..."
              style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
            />
            <div style={{ display: "flex", gap: 6, flexWrap: isMobile ? "nowrap" : "wrap", overflowX: isMobile ? "auto" : "visible", paddingBottom: isMobile ? 2 : 0, scrollbarWidth: "thin" }}>
              {Array.from(new Set(menuActivos.map(i => displayValue(i.cat, "Sin categoría")))).map(cat => (
                <Chip key={cat} c={manualBusq.toLowerCase() === cat.toLowerCase() ? "blue" : "gray"} small onClick={() => setManualBusq(manualBusq.toLowerCase() === cat.toLowerCase() ? "" : cat)} style={{ cursor: "pointer" }}>{cat}</Chip>
              ))}
            </div>
            {!manualShowTempForm ? (
              <button
                type="button"
                onClick={() => setManualShowTempForm(true)}
                style={{
                  width: "100%",
                  minHeight: 42,
                  border: "1.5px dashed var(--color-text-brand)",
                  borderRadius: R,
                  background: "rgba(29, 158, 117, 0.10)",
                  color: "var(--color-text-brand)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontFamily: "inherit",
                  fontSize: 13,
                  fontWeight: 800,
                  padding: "10px 12px",
                  boxShadow: "0 8px 18px rgba(29, 158, 117, 0.10)",
                }}
              >
                <span style={{ fontSize: 18, lineHeight: 1 }}>+</span>
                Agregar item fuera de carta
              </button>
            ) : (
              <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, padding: "10px 10px", display: "grid", gap: 8, background: "var(--color-background-secondary)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.5 }}>Item fuera de menu</div>
                  <button type="button" onClick={() => setManualShowTempForm(false)} style={{ background: "transparent", border: "none", color: "var(--color-text-secondary)", cursor: "pointer", fontSize: 16 }}>×</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 120px auto", gap: 8 }}>
                  <input
                    value={manualTempNombre}
                    onChange={(e) => setManualTempNombre(e.target.value)}
                    placeholder="Nombre (ej: Promo especial)"
                    style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={manualTempPrecio}
                    onChange={(e) => setManualTempPrecio(e.target.value)}
                    placeholder="Precio"
                    style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
                  />
                  <Btn small primary full={isMobile} disabled={!manualTempNombre.trim() || !manualTempPrecio} onClick={() => { addManualTempItem(); setManualShowTempForm(false); }}>
                    Agregar
                  </Btn>
                </div>
              </div>
            )}
            <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, maxHeight: isMobile ? "38dvh" : "calc(94dvh - 305px)", minHeight: isMobile ? 120 : 320, overflowY: "auto", overscrollBehavior: "contain", background: "var(--color-background-secondary)" }}>
              {menuFiltrado.map((item) => {
                const unidadesActivas = getManualItemUnidadesActivas(item);
                const precioResumen = unidadesActivas.length > 0
                  ? unidadesActivas.map((unidad) => `${unidad.nombre}: $ ${formatManualMoney(unidad.precio)}`).join(" · ")
                  : `$ ${formatManualMoney(item?.precio || 0)}`;
                return (
                  <div key={item.id} style={{ display: "flex", flexDirection: isMobile ? "column" : "row", alignItems: isMobile ? "stretch" : "center", gap: 10, padding: "11px 12px", borderBottom: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{displayValue(item.nombre, "Producto")}</div>
                      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{displayValue(item.cat, "Sin categoría")} · {precioResumen}</div>
                      {item?.grupoVolumen && Array.isArray(item?.escalaVolumen) && item.escalaVolumen.length > 0 && (
                        <div style={{ fontSize: 11, color: "#15803d", marginTop: 2 }}>
                          Combo por volumen disponible
                        </div>
                      )}
                    </div>
                    <Btn small full={isMobile} onClick={() => addManualItem(item)}>Agregar</Btn>
                  </div>
                );
              })}
              {menuFiltrado.length === 0 && <div style={{ padding: "12px 10px", fontSize: 13, color: "var(--color-text-secondary)" }}>No hay productos para esa búsqueda.</div>}
            </div>
          </div>

          <div className="manual-order-side">
          <div className="manual-order-sections">
          <div className="manual-order-form" style={{ ...manualPanelStyle, padding: isMobile ? 12 : 14, display: "grid", gap: 10, alignContent: "start" }}>
            <div>
              <div style={manualSectionTitleStyle}>Formulario y acciones</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>Cliente, entrega y cobro</div>
            </div>
            <input value={manualCliente} onChange={(e) => setManualCliente(e.target.value)} placeholder="Cliente (ej: Mostrador)" style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }} />
            <input value={manualComentario} onChange={(e) => setManualComentario(e.target.value)} placeholder="Comentario (opcional)" style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }} />
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 132px", gap: 10 }}>
              <select
                value={manualEnvioTipo}
                onChange={(e) => {
                  const nextTipo = e.target.value;
                  setManualEnvioTipo(nextTipo);
                  const isRetiro = String(nextTipo || "").toLowerCase().includes("retiro");
                  if (isRetiro) setManualDireccion("");
                  if (!String(nextTipo || "").toLowerCase().includes("delivery")) setManualDeliveryUserId("");
                }}
                style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
              >
                {enviosActivos.length > 0
                  ? enviosActivos.map((e) => <option key={e.id} value={e.tipo}>{e.tipo}</option>)
                  : <option value="Retiro en local">Retiro en local</option>}
              </select>
              <div
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  minHeight: 42,
                  border: "1px solid var(--color-border-secondary)",
                  borderRadius: R,
                  background: "var(--color-background-secondary)",
                  display: "grid",
                  alignContent: "center",
                  padding: "6px 10px",
                  color: "var(--color-text-secondary)",
                }}
                title="Costo configurado en Envios"
              >
                <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>Envio</span>
                <strong style={{ fontSize: 13, color: "var(--color-text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  $ {formatManualMoney(envioCostoNum)}
                </strong>
              </div>
            </div>
            {envioRequiereDireccion && (
              <input
                value={manualDireccion}
                onChange={(e) => setManualDireccion(e.target.value)}
                placeholder="Direccion / referencia del cliente"
                style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
              />
            )}
            {envioEsDelivery && (
              <select
                value={manualDeliveryUserId}
                onChange={(e) => setManualDeliveryUserId(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
              >
                <option value="">Seleccionar repartidor...</option>
                {(deliveryUsers || []).map((u) => (
                  <option key={u.id} value={u.id}>{u.nombre}</option>
                ))}
              </select>
            )}
            {envioEsDelivery && (deliveryUsers || []).length === 0 && (
              <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>
                No hay repartidores configurados. Podés agregarlo a pedidos y asignar uno más tarde al despachar.
              </div>
            )}
            <select value={manualPagoMetodo} onChange={(e) => setManualPagoMetodo(e.target.value)} style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}>
              {pagosActivos.length > 0
                ? pagosActivos.map((p) => <option key={p.id} value={p.metodo}>{p.metodo}</option>)
                : <option value="Efectivo">Efectivo</option>}
            </select>
            {pagoEsEfectivo && !envioEsRetiro && (
              <div style={{ display: "grid", gap: 8 }}>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={manualMontoCon}
                  onChange={(e) => setManualMontoCon(e.target.value)}
                  placeholder="Paga con..."
                  style={{ width: "100%", boxSizing: "border-box", ...manualFieldStyle }}
                />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <Chip c="gray" small onClick={() => setManualMontoCon(String(total))} style={{ cursor: "pointer" }}>Exacto ($ {formatManualMoney(total)})</Chip>
                  {total > 0 && [1000, 2000, 5000, 10000, 20000].filter(b => b > total).slice(0, 3).map(b => (
                    <Chip key={b} c="gray" small onClick={() => setManualMontoCon(String(b))} style={{ cursor: "pointer" }}>$ {formatManualMoney(b)}</Chip>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="manual-order-items" style={{ ...manualPanelStyle, padding: isMobile ? 12 : 14, display: "grid", gap: 10, alignContent: "start", gridTemplateRows: isMobile ? "auto auto auto auto" : "auto minmax(140px, 1fr) auto auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={manualSectionTitleStyle}>Items seleccionados</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>Detalle del pedido</div>
              </div>
              <Chip c={manualItems.length ? "blue" : "gray"} small>{manualItems.length} items</Chip>
            </div>
            <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, height: "auto", maxHeight: isMobile ? "28dvh" : "none", minHeight: isMobile ? 92 : 140, overflowY: "auto", overscrollBehavior: "contain", background: "var(--color-background-secondary)" }}>
              {manualItems.length === 0 && <div style={{ padding: "22px 14px", fontSize: 13, color: "var(--color-text-secondary)", textAlign: "center" }}>Agrega productos desde la carta para armar el pedido.</div>}
              {manualItems.map((item) => {
                const lineKey = String(item?.lineKey || item?.mergeKey || item?.itemId);
                return (
                  <div key={lineKey} style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)" }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                        <span>{displayValue(item?.nombre, "Producto")}</span>
                        {item?.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>temp</span>}
                      </div>
                      {item?.unidad?.nombre && <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Variante: {displayValue(item.unidad.nombre, "-")}</div>}
                      {(() => {
                        const custom = getDetalleCustomizaciones(item, comercioMenu);
                        if (!custom.hasCustomizations) return null;
                        return (
                          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2, display: "grid", gap: 2 }}>
                            {custom.grupos.map((grp, gIdx) => (
                              <div key={gIdx}>
                                <strong style={{ color: "var(--color-text-primary)" }}>{grp.nombre}:</strong>{" "}
                                {grp.items.map((i) => i.extra > 0 ? `${i.nombre} (+$ ${formatManualMoney(i.extra)})` : i.nombre).join(", ")}
                              </div>
                            ))}
                            {custom.quitados.length > 0 && (
                              <div style={{ color: "#B45309", fontWeight: 600 }}>
                                Sin: {custom.quitados.map((q) => q.nombre).join(", ")}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>$ {formatManualMoney(item?.precio || 0)} c/u</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button type="button" onClick={() => updateManualItemQty(lineKey, -1)} style={{ minWidth: 28, height: 28, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "transparent", cursor: "pointer" }}>-</button>
                      <span style={{ minWidth: 18, textAlign: "center", fontSize: 13 }}>{item?.qty}</span>
                      <button type="button" onClick={() => updateManualItemQty(lineKey, 1)} style={{ minWidth: 28, height: 28, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "transparent", cursor: "pointer" }}>+</button>
                      <button type="button" onClick={() => updateManualItemQty(lineKey, -item.qty)} style={{ minWidth: 28, height: 28, borderRadius: R, border: "none", background: "transparent", cursor: "pointer", color: "var(--color-text-danger)", fontSize: 16 }} aria-label="Eliminar" title="Eliminar">🗑️</button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, padding: "12px", display: "grid", gap: 7, background: "var(--color-background-secondary)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>Subtotal</span><strong>$ {formatManualMoney(subtotal)}</strong></div>
              {ahorroVolumen > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#15803d" }}><span>Descuento por volumen</span><strong>- $ {formatManualMoney(ahorroVolumen)}</strong></div>}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>Envío</span><strong>$ {formatManualMoney(envioCostoNum)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, paddingTop: 6, borderTop: "1px solid var(--color-border-tertiary)" }}><span>Total</span><strong>$ {formatManualMoney(total)}</strong></div>
              {invalidEfectivoVisible && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>El monto con el que paga debe cubrir el total.</div>}
              {missingDeliveryUser && <div style={{ fontSize: 12, color: "#92400E" }}>Sin repartidor: podés agregarlo a pedidos y elegir uno cuando lo despaches.</div>}
              {missingDireccion && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Ingresa la direccion para continuar con delivery.</div>}
            </div>

            <div style={{ padding: "9px 10px", borderRadius: R, background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1E40AF", fontSize: 12, lineHeight: 1.4 }}>
              “Agregar a pedidos” lo deja en la lista de activos, listo para <strong>Despachar</strong>.
            </div>
          </div>
          </div>
            <div className="manual-order-actions" style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8, position: isMobile ? "sticky" : "static", bottom: 0, zIndex: 2, paddingTop: 10, paddingBottom: isMobile ? "calc(4px + env(safe-area-inset-bottom))" : 0, background: "var(--color-background-primary)", borderTop: "1px solid var(--color-border-tertiary)", boxShadow: isMobile ? "0 -8px 18px rgba(15, 23, 42, 0.08)" : "0 -10px 20px rgba(15, 23, 42, 0.06)" }}>
              <Btn full onClick={closeManualModal}>Cancelar</Btn>
              {manualSaveError && <div role="alert" style={{ color: "var(--color-text-danger)", padding: "8px", gridColumn: "1 / -1" }}>{manualSaveError}</div>}
              <Btn full primary disabled={!canAddToActive} onClick={() => createManualPedido({ printAfterCreate: false, addToActive: true })}>Agregar a pedidos</Btn>
              <Btn full primary disabled={!canSave} onClick={() => createManualPedido({ printAfterCreate: false })}>Guardar en historial</Btn>
              <Btn full primary disabled={!canSave} onClick={() => createManualPedido({ printAfterCreate: true })}>Cobrar e imprimir</Btn>
            </div>
          </div>
        </div>
      </Modal>

      {personalizandoItem && <Modal title={`Personalizar: ${displayValue(personalizandoItem?.nombre, "Producto")}`} onClose={resetManualPersonalizacion} size={isMobile ? 460 : 620}>
        <div style={{ display: "grid", gap: 12 }}>
          {unidadesPersonalizacion.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.7 }}>{personalizandoItem?.tituloUnidades || "Variedad"}</div>
              <div style={{ display: "grid", gap: 6 }}>
                {unidadesPersonalizacion.map((unidad) => {
                  const active = Number(unidad.id) === Number(unidadSeleccionadaPersonalizacion?.id);
                  return (
                    <button
                      key={unidad.id}
                      type="button"
                      onClick={() => setManualUnidadTemp(unidad)}
                      style={{
                        border: active ? "1px solid var(--color-text-primary)" : "1px solid var(--color-border-secondary)",
                        borderRadius: R,
                        padding: "8px 10px",
                        background: "var(--color-background-secondary)",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        textAlign: "left",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <span style={{ fontSize: 13 }}>{unidad.nombre}</span>
                      <strong style={{ fontSize: 13 }}>$ {formatManualMoney(unidad.precio)}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {ingredientesPersonalizacion.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.7 }}>Ingredientes</div>
              {minimoPersonalizacion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Mínimo: {minimoPersonalizacion}</div>}
              {limitePersonalizacion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Máximo: {limitePersonalizacion} ({seleccionadosPersonalizacion}/{limitePersonalizacion})</div>}
              <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, maxHeight: 280, overflowY: "auto" }}>
                {ingredientesPersonalizacion.map((ingrediente) => {
                  const checked = manualIngrTemp[ingrediente.id] !== false;
                  const obligatorio = ingrediente?.removable === false;
                  const extra = getManualIngredienteExtra(ingrediente);
                  return (
                    <label
                      key={ingrediente.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "8px 10px",
                        borderBottom: "1px solid var(--color-border-tertiary)",
                        cursor: obligatorio ? "default" : "pointer",
                        opacity: obligatorio ? 0.95 : 1,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={obligatorio}
                          onChange={() => {
                            if (obligatorio) return;
                            setManualIngrTemp((prev) => {
                              const current = prev[ingrediente.id] !== false;
                              if (current) {
                                return { ...prev, [ingrediente.id]: false };
                              }
                              if (limitePersonalizacion) {
                                const seleccionadosPrev = ingredientesPersonalizacion.reduce((acc, entry) => acc + (prev[entry.id] !== false ? 1 : 0), 0);
                                if (seleccionadosPrev >= limitePersonalizacion) {
                                  if (typeof notify === "function") notify(`Podés elegir hasta ${limitePersonalizacion} ingredientes.`, "warning");
                                  return prev;
                                }
                              }
                              return { ...prev, [ingrediente.id]: true };
                            });
                          }}
                        />
                        <span style={{ fontSize: 13 }}>{displayValue(ingrediente?.nombre, "Ingrediente")}</span>
                        {obligatorio && <Chip c="amber" small>obligatorio</Chip>}
                      </span>
                      {extra > 0 && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>+ $ {formatManualMoney(extra)}</span>}
                    </label>
                  );
                })}
              </div>
              {minimoPersonalizacion && !puedeAgregarPersonalizacion && (
                <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>
                  Debes seleccionar al menos {minimoPersonalizacion} ingrediente{minimoPersonalizacion === 1 ? "" : "s"}.
                </div>
              )}
            </div>
          )}

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.7 }}>Cantidad</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button type="button" onClick={() => setManualQtyTemp((prev) => Math.max(1, Number(prev || 1) - 1))} style={{ minWidth: 28, height: 28, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "transparent", cursor: "pointer" }}>-</button>
              <input
                type="number"
                min="1"
                step="1"
                value={manualQtyTemp}
                onChange={(e) => setManualQtyTemp(Math.max(1, Number(e.target.value || 1)))}
                style={{ width: 78, boxSizing: "border-box", textAlign: "center" }}
              />
              <button type="button" onClick={() => setManualQtyTemp((prev) => Math.max(1, Number(prev || 1) + 1))} style={{ minWidth: 28, height: 28, borderRadius: R, border: "1px solid var(--color-border-secondary)", background: "transparent", cursor: "pointer" }}>+</button>
            </div>
          </div>

          <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R, padding: "10px 12px", display: "grid", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>Precio unitario</span><strong>$ {formatManualMoney(precioPersonalizacion)}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>Total ítem</span><strong>$ {formatManualMoney(totalPersonalizacion)}</strong></div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <Btn onClick={resetManualPersonalizacion}>Cancelar</Btn>
            <Btn primary disabled={!puedeAgregarPersonalizacion} onClick={addManualItemFromPersonalizacion}>Agregar al pedido</Btn>
          </div>
        </div>
      </Modal>}
    </>;
  }
  function rechazar(pedidoOrId, opts = {}) {
    const pedido = (pedidoOrId && typeof pedidoOrId === "object")
      ? pedidoOrId
      : pedidos.find((p) => Number(p?.id) === Number(pedidoOrId));
    if (!pedido?.id) return;
    if (isPedidoUpdating(pedido)) return;
    setRechazoDialog({
      pedido,
      onRejected: typeof opts.onRejected === "function" ? opts.onRejected : null,
      motivoCodigo: PEDIDO_RECHAZO_MOTIVOS[0].code,
      motivoOtroTexto: "",
    });
  }

  function confirmarRechazoPedido() {
    if (!rechazoDialog?.pedido?.id) return;
    if (isPedidoUpdating(rechazoDialog.pedido.id)) return;
    const motivoCodigo = String(rechazoDialog.motivoCodigo || "").trim();
    const motivoBase = PEDIDO_RECHAZO_MOTIVOS.find((m) => m.code === motivoCodigo);
    if (!motivoBase) {
      if (typeof notify === "function") notify("Selecciona un motivo de rechazo.", "warning");
      return;
    }
    const motivoOtroTexto = String(rechazoDialog.motivoOtroTexto || "").trim();
    const motivoRechazoTexto = motivoCodigo === "otro" ? motivoOtroTexto : motivoBase.label;
    if (!motivoRechazoTexto) {
      if (typeof notify === "function") notify("Escribe el motivo de rechazo.", "warning");
      return;
    }
    if (motivoCodigo === "otro" && motivoRechazoTexto.length < 10) {
      if (typeof notify === "function") notify("El motivo personalizado debe tener al menos 10 caracteres.", "warning");
      return;
    }
    const motivoRechazoAt = new Date().toISOString();
    const pedido = rechazoDialog.pedido;
    onUpdatePedido(pedido.id, {
      estado: "rechazado",
      rechazado: true,
      motivoRechazoCodigo: motivoCodigo,
      motivoRechazoTexto,
      motivoRechazoAt,
      cliente: {
        ...(pedido?.cliente && typeof pedido.cliente === "object" ? pedido.cliente : {}),
        _motivoRechazoCodigo: motivoCodigo,
        _motivoRechazoTexto: motivoRechazoTexto,
        _motivoRechazoAt: motivoRechazoAt,
      },
    });
    if (typeof rechazoDialog.onRejected === "function") rechazoDialog.onRejected();
    setRechazoDialog(null);
  }

  function renderRechazoPedidoModal() {
    if (!rechazoDialog?.pedido?.id) return null;
    const motivoCodigo = String(rechazoDialog.motivoCodigo || "").trim();
    const esOtro = motivoCodigo === "otro";
    const updating = isPedidoUpdating(rechazoDialog.pedido.id);
    return (
      <Modal title={`Rechazar pedido #${String(rechazoDialog.pedido.id).padStart(4, "0")}`} onClose={() => setRechazoDialog(null)} size={500}>
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
            Selecciona el motivo que verá el cliente. Este mensaje se mostrará en su seguimiento.
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {PEDIDO_RECHAZO_MOTIVOS.map((motivo) => {
              const activo = motivoCodigo === motivo.code;
              return (
                <button
                  key={motivo.code}
                  type="button"
                  disabled={updating}
                  onClick={() => setRechazoDialog((prev) => ({ ...prev, motivoCodigo: motivo.code }))}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: R,
                    border: activo ? "1px solid #B91C1C" : "1px solid var(--color-border-secondary)",
                    background: activo ? "rgba(239,68,68,0.08)" : "var(--color-background-primary)",
                    color: "var(--color-text-primary)",
                    fontSize: 13,
                    fontWeight: activo ? 700 : 500,
                    cursor: updating ? "not-allowed" : "pointer",
                    opacity: updating ? 0.58 : 1,
                    fontFamily: "inherit",
                  }}
                >
                  {motivo.label}
                </button>
              );
            })}
          </div>
          {esOtro && (
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.6 }}>
                Motivo personalizado (min. 10 caracteres)
              </div>
              <textarea
                rows={3}
                maxLength={220}
                value={rechazoDialog.motivoOtroTexto || ""}
                disabled={updating}
                onChange={(e) => setRechazoDialog((prev) => ({ ...prev, motivoOtroTexto: e.target.value }))}
                placeholder="Ej: No pudimos validar el domicilio para este horario."
                style={{ width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" }}
              />
            </div>
          )}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 2 }}>
            <Btn onClick={() => setRechazoDialog(null)}>Cancelar</Btn>
            <Btn danger primary disabled={updating} onClick={confirmarRechazoPedido}>Rechazar pedido</Btn>
          </div>
        </div>
      </Modal>
    );
  }
  function fmtMoney(v) {
    return Number(v || 0).toLocaleString("es-AR");
  }
  function solicitarEliminarPedido(pedido, opts = {}) {
    const executeDelete = async () => {
      if (typeof onDeletePedido !== "function") return;
      setDeletingId(pedido.id);
      try {
        const result = await onDeletePedido(pedido.id);
        if (result?.ok === false) {
          return;
        }
        if (typeof opts.onDeleted === "function") opts.onDeleted();
      } catch (e) {
        if (typeof notify === "function") notify("Error al eliminar el pedido", "error");
      } finally {
        setDeletingId(null);
      }
    };

    const dialogTitle = isClosed(pedido) ? "Eliminar pedido del historial" : "Borrar pedido";
    const dialogMessage = isClosed(pedido)
      ? `Se eliminará el pedido #${String(pedido.id).padStart(4, "0")} de forma permanente. Esta acción no se puede deshacer. ¿Querés continuar?`
      : `Se eliminará el pedido #${String(pedido.id).padStart(4, "0")}. Esta acción no se puede deshacer. ¿Querés continuar?`;

    if (typeof askConfirm === "function") {
      askConfirm({
        title: dialogTitle,
        message: dialogMessage,
        confirmLabel: "Sí, eliminar",
        cancelLabel: "Cancelar",
        onConfirm: executeDelete,
        danger: true,
      });
      return;
    }

    const confirmed = typeof window === "undefined"
      ? true
      : window.confirm(dialogMessage);
    if (confirmed) executeDelete();
  }
  function marcarComprobanteTransferencia(pedido, recibido) {
    if (isPedidoUpdating(pedido)) return;
    if (!pedido?.id) return;
    const nextPago = {
      ...(pedido.pago || {}),
      estado: recibido ? "acreditado" : "pendiente_comprobante",
      comprobanteTransferenciaRecibido: recibido === true,
      comprobanteTransferenciaAt: recibido ? new Date().toISOString() : null,
      comprobanteTransferenciaBy: recibido ? String(comercioNombre || "admin") : null,
    };
    onUpdatePedido(pedido.id, { pago: nextPago });
    setDetalle((prev) => prev?.id === pedido.id ? { ...prev, pago: nextPago } : prev);
    if (typeof notify === "function") {
      notify(
        recibido
          ? "Comprobante de transferencia marcado como recibido."
          : "Comprobante de transferencia marcado como pendiente.",
        "success",
      );
    }
  }
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function descargarCSV() {
    const headers = ["#", "Cliente", "Telefono", "Direccion", "Items", "Total", "Envio", "Metodo pago", "Estado pago", "Estado", "Fecha", "Hora"];
    const rows = informePedidos.map((p) => {
      const items = (p.items || []).map((i) => `${i.nombre} x${i.qty}`).join(" | ");
      const fecha = getPedidoFechaInforme(p);
      const hora = p.hora ? new Date(p.hora).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : "";
      const estado = isRejected(p) ? "Rechazado" : (ESTADOS.find((e) => e.id === p.estado)?.label || p.estado);
      return [
        String(p.id).padStart(4, "0"),
        p.cliente?.nombre || "",
        p.cliente?.telefono || "",
        p.cliente?.direccion || "",
        items,
        Number(p.total || 0),
        p.envio?.tipo || "",
        p.pago?.metodo || "",
        p.pago?.estado || "",
        estado,
        fecha,
        hora,
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe-${rangoInformeSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function imprimirInforme() {
    if (typeof window === "undefined") return;
    const win = window.open("", "_blank", "width=680,height=900");
    if (!win) {
      if (typeof notify === "function") notify("No se pudo abrir la ventana. Habilita popups para esta pagina.", "error");
      return;
    }
    const fecha = rangoInformeTexto;
    const pagoRows = informeMontosByPago.map((item) => `
      <tr>
        <td>${esc(item.label)}</td>
        <td style="text-align:center">${item.cantidad}</td>
        <td style="text-align:right;font-weight:700">${fmtPrice(item.monto)}</td>
      </tr>`).join("");
    const pedidoRows = informePedidos.map((p) => {
      const estado = isRejected(p) ? "Rechazado" : (ESTADOS.find((e) => e.id === p.estado)?.label || p.estado);
      const fechaPedido = getPedidoFechaInforme(p);
      const hora = p.hora ? new Date(p.hora).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : "";
      const items = (p.items || []).map((i) => `${i.nombre} x${i.qty}`).join(", ");
      return `<tr>
        <td>#${String(p.id).padStart(4, "0")}</td>
        <td>${esc(p.cliente?.nombre || "-")}</td>
        <td>${esc(items)}</td>
        <td style="text-align:right${isRejected(p) ? ";color:#aaa;text-decoration:line-through" : ""}">${isRejected(p) ? "—" : fmtPrice(p.total || 0)}</td>
        <td>${isRejected(p) ? "—" : esc(p.pago?.metodo || "-")}</td>
        <td style="color:${isRejected(p) ? "#E24B4A" : "inherit"}">${esc(estado)}</td>
        <td style="text-align:center">${esc(fechaPedido || "-")}</td>
        <td style="text-align:center">${hora}</td>
      </tr>`;
    }).join("");
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Informe ${fecha} — ${esc(comercioNombre || "Comercio")}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
  <style>
    @page { margin: 15mm; }
    * { box-sizing: border-box; }
    body { font-family: "Nunito", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 12px; color: #111; margin: 0; }
    h1 { font-size: 20px; margin: 0 0 2px; }
    .sub { font-size: 12px; color: #555; margin-bottom: 16px; }
    .section { margin-bottom: 20px; }
    .section h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .8px; color: #555; border-bottom: 1.5px solid #ddd; padding-bottom: 4px; margin: 0 0 8px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #ddd; border-radius: 0px; padding: 8px 10px; }
    .kpi .val { font-size: 22px; font-weight: 800; line-height: 1; }
    .kpi .lbl { font-size: 11px; color: #666; margin-top: 2px; }
    .hero { border: 1px solid #b3e4d8; border-radius: 0px; padding: 12px 14px; background: #f0faf7; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
    .hero .amount { font-size: 28px; font-weight: 800; }
    .hero .lbl { font-size: 11px; color: #555; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th { text-align: left; border-bottom: 2px solid #ddd; padding: 5px 6px; font-size: 11px; color: #555; }
    td { padding: 5px 6px; border-bottom: 1px solid #eee; vertical-align: top; }
    tr:last-child td { border-bottom: none; }
    .bar { height: 8px; border-radius: 0px; background: #eee; overflow: hidden; display: flex; margin-top: 6px; }
    .bar-g { background: #1D9E75; }
    .bar-r { background: #E24B4A; }
    .foot { margin-top: 24px; font-size: 10px; color: #aaa; text-align: center; }
  </style>
</head>
<body>
  <h1>${esc(comercioNombre || "Comercio")}</h1>
  <div class="sub">Informe del periodo — ${fecha}</div>

  <div class="hero">
    <div>
      <div class="amount">${fmtPrice(informeMontoFacturado)}</div>
      <div class="lbl">Facturado en ${informeCantidadFacturados} pedido${informeCantidadFacturados === 1 ? "" : "s"} — Ticket promedio ${fmtPrice(informeTicketPromedio)}</div>
    </div>
    <div style="text-align:right;font-size:12px;color:#555">
      <div>Entregados: <strong>${informeEntregados}</strong></div>
      <div>Rechazados: <strong>${informeRechazados}</strong></div>
      <div>Aceptacion: <strong>${informeTasaAceptacion}%</strong></div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="val">${informeTotalPedidos}</div><div class="lbl">Total pedidos</div></div>
    <div class="kpi"><div class="val">${informeAceptados}</div><div class="lbl">Aceptados</div></div>
    <div class="kpi"><div class="val">${informeRechazados}</div><div class="lbl">Rechazados</div></div>
    <div class="kpi"><div class="val">${informeActivos}</div><div class="lbl">Activos</div></div>
  </div>

  <div class="section">
    <h2>Facturacion por metodo de pago</h2>
    <table>
      <thead><tr><th>Metodo</th><th style="text-align:center">Pedidos</th><th style="text-align:right">Monto</th></tr></thead>
      <tbody>${pagoRows || "<tr><td colspan='3' style='color:#aaa'>Sin datos</td></tr>"}</tbody>
    </table>
  </div>

  <div class="section">
    <h2>Detalle de pedidos</h2>
    <table>
      <thead><tr><th>#</th><th>Cliente</th><th>Items</th><th style="text-align:right">Total</th><th>Pago</th><th>Estado</th><th style="text-align:center">Fecha</th><th style="text-align:center">Hora</th></tr></thead>
      <tbody>${pedidoRows || "<tr><td colspan='8' style='color:#aaa'>Sin pedidos</td></tr>"}</tbody>
    </table>
  </div>

  <div class="foot">Generado por Gestor de Pedidos — ${commerceDateTime(new Date(), comercioLocation)}</div>
</body>
</html>`);
    win.document.close();
    setTimeout(() => {
      const htmlContent = win.document.documentElement.outerHTML;
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Informe_${rangoInformeSlug}_${comercioNombre || 'Comercio'}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);

      win.close();
    }, 300);
  }
  function imprimirTicket(pedido) {
    if (typeof window === "undefined") return;
    const ticketAnchoMm = Number(comercioTicketAnchoMm) === 58 ? 58 : 80;
    const ticketConfig = comercioTicket && typeof comercioTicket === "object" ? comercioTicket : {};
    const ticketLogoUrl = String(ticketConfig.logoUrl || "").trim();
    const ticketHeader = String(ticketConfig.header || comercioNombre || "Comercio").trim() || "Comercio";
    const ticketFooter = String(ticketConfig.footer || "Gracias por tu compra").trim() || "Gracias por tu compra";
    const ticketShowPhone = ticketConfig.showPhone !== false;
    const ticketShowAddress = ticketConfig.showAddress !== false;
    const ticketShowOrderNote = ticketConfig.showOrderNote !== false;
    const pageMarginMm = ticketAnchoMm === 58 ? 2.2 : 3;
    const bodyWidthMm = ticketAnchoMm === 58 ? 52 : 74;
    const fontSizePx = ticketAnchoMm === 58 ? 11 : 12;
    const detailFontSizePx = ticketAnchoMm === 58 ? 10 : 11;
    const totalFontSizePx = ticketAnchoMm === 58 ? 13 : 15;
    const windowWidthPx = ticketAnchoMm === 58 ? 360 : 420;
    const win = window.open("", "_blank", `width=${windowWidthPx},height=760`);
    if (!win) {
      if (typeof notify === "function") {
        notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      } else {
        window.alert("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.");
      }
      return;
    }

    const fecha = commerceDateTime(pedido.hora, comercioLocation);
    const tsEntrega = pedido.deliveryAt || (pedido.estado === "entregado" ? pedido.updatedAt : null);
    const horaEntrega = tsEntrega ? commerceDateTime(tsEntrega, comercioLocation) : null;
    const rawId = String(pedido?.id || "");
    const pedidoIdDisplay = rawId.length > 8 ? rawId.slice(-4) : rawId.padStart(4, "0");
    const rawNombre = String(pedido.cliente?.nombre || "").trim();
    const tieneNombreReal = rawNombre.replace(/[\s.\-_/]/g, "").length > 0;
    const clienteNombre = tieneNombreReal ? rawNombre.replace(/^\.+/, "").trim() : "-";
    const rawTel = String(pedido.cliente?.telefono || "").trim();
    const telLimpio = rawTel.replace(/^\.+/, "").trim();
    const tieneTelValido = telLimpio.replace(/[\s.\-_/]/g, "").length >= 3;
    const rawDireccion = String(pedido.cliente?.direccion || "").trim();
    const direccionLimpia = rawDireccion.replace(/^\.+/, "").trim();
    const tieneDireccionValida = direccionLimpia.replace(/[\s.\-_/]/g, "").length > 0;
    const comentarioLimpio = String(pedido.cliente?.comentario || "").trim().replace(/^\.+/, "").trim();
    const tieneComentarioValido = comentarioLimpio.length > 0;
    const itemsAgrupados = Array.from((pedido.items || []).reduce((acc, it) => {
      const qty = Math.max(0, Number(it?.qty || 0));
      if (qty <= 0) return acc;
      const customTicket = formatTicketCustomizaciones(it, comercioMenu, fmtPrice);
      const key = JSON.stringify([
        String(it?.nombre || "").trim(),
        Number(it?.precio || 0),
        customTicket,
      ]);
      const current = acc.get(key);
      if (current) {
        current.qty += qty;
      } else {
        acc.set(key, {
          ...it,
          qty,
          _customTicket: customTicket,
        });
      }
      return acc;
    }, new Map()).values());
    const totalItems = itemsAgrupados.reduce((acc, it) => acc + Number(it.qty || 0), 0);
    const itemsHtml = itemsAgrupados.map((it) => {
      const subtotal = Number(it.precio || 0) * Number(it.qty || 0);
      const customTicket = it?._customTicket || { grupos: [], sin: [] };
      const gruposHtml = (customTicket.grupos || [])
        .map((g) => `<div class="ing"><strong>${esc(g.grupo)}:</strong> ${esc(g.texto)}</div>`)
        .join("");
      const sinHtml = (customTicket.sin || []).length > 0
        ? `<div class="ing" style="font-weight: 700; color: #000;">SIN: ${esc(customTicket.sin.join(", "))}</div>`
        : "";
      return `
        <div class="item">
          <div class="row strong"><span class="item-name">${esc(it.nombre)} x${esc(it.qty)}</span><span class="price">${fmtPrice(subtotal)}</span></div>
          ${Number(it.qty || 0) > 1 ? `<div class="row muted"><span class="item-name">Unitario</span><span class="price">${fmtPrice(it.precio)}</span></div>` : ""}
          ${gruposHtml}
          ${sinHtml}
        </div>
      `;
    }).join("");

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Ticket Pedido #${esc(pedidoIdDisplay)}</title>
    <style>
      @page { size: ${ticketAnchoMm}mm auto; margin: ${pageMarginMm}mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 0 3.5mm;
        width: ${bodyWidthMm}mm;
        font-family: "Courier New", Courier, monospace;
        font-size: ${fontSizePx}px;
        color: #000;
        background: #fff;
        word-break: break-word;
      }
      .t { text-align: center; }
      .header-title { font-size: ${fontSizePx + 2}px; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 2px; }
      .logo { display: block; width: auto; max-width: 100%; max-height: 58px; object-fit: contain; margin: 0 auto 7px; }
      .strong { font-weight: 700; }
      .muted { color: #222; }
      .sep { border-top: 1px dashed #000; margin: 7px 0; }
      .row { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; line-height: 1.25; }
      .item-name { flex: 1; min-width: 0; word-break: break-word; }
      .price { white-space: nowrap; flex-shrink: 0; text-align: right; }
      .items-wrap { margin: 0; padding: 0; }
      .items-wrap .item { margin-bottom: 4px; padding-bottom: 4px; border-bottom: 1px dashed #777; }
      .items-wrap .item:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }
      .ing { font-size: ${detailFontSizePx}px; color: #222; margin-top: 1px; line-height: 1.15; }
      .total { font-size: ${totalFontSizePx}px; font-weight: 700; margin-top: 4px; }
      .foot { margin-top: 10px; text-align: center; font-size: ${detailFontSizePx}px; }
    </style>
  </head>
  <body>
    ${ticketLogoUrl ? `<img class="logo" src="${esc(ticketLogoUrl)}" alt="" />` : ""}
    <div class="t strong header-title">${esc(ticketHeader)}</div>
    <div class="t strong">Ticket pedido #${esc(pedidoIdDisplay)}</div>
    <div class="t muted">${esc(fecha)}</div>
    <div class="sep"></div>
    <div><span class="strong">Cliente:</span> ${esc(clienteNombre)}</div>
    ${ticketShowPhone && tieneTelValido ? `<div class="muted"><span class="strong">Tel:</span> ${esc(telLimpio)}</div>` : ""}
    ${ticketShowAddress && tieneDireccionValida ? `<div class="muted"><span class="strong">Dirección:</span> ${esc(direccionLimpia)}</div>` : ""}
    ${ticketShowOrderNote && tieneComentarioValido ? `<div class="muted"><span class="strong">Comentario:</span> ${esc(comentarioLimpio)}</div>` : ""}
    <div class="sep"></div>
    <div class="row"><span>Items</span><span class="price">${totalItems}</span></div>
    <div class="items-wrap">${itemsHtml}</div>
    <div class="sep"></div>
    <div class="row"><span>Envio</span><span class="price">${esc(pedido.envio?.tipo || "-")}</span></div>
    <div class="row"><span>Costo envio</span><span class="price">${pedido.envio?.costo === 0 ? "Gratis" : fmtPrice(pedido.envio?.costo)}</span></div>
    <div class="row"><span>Pago</span><span class="price">${esc(pedido.pago?.metodo || "-")}</span></div>
    ${Number(pedido.pago?.montoCon) > 0 ? `<div class="row"><span>Paga con</span><span class="price">${fmtPrice(pedido.pago?.montoCon)}</span></div>` : ""}
    ${Number(pedido.pago?.cambio) > 0 ? `<div class="row"><span>Cambio</span><span class="price">${fmtPrice(pedido.pago?.cambio)}</span></div>` : ""}
    ${Number(pedido.pago?.descuentoCupon || 0) > 0 ? `<div class="row"><span>Cupón${getPedidoCuponCodigo(pedido) ? ` (${esc(getPedidoCuponCodigo(pedido))})` : ""}</span><span class="price">- ${fmtPrice(pedido.pago.descuentoCupon)}</span></div>` : ""}
    ${Number(pedido.pago?.recargoMonto || 0) > 0 ? `<div class="row"><span>Recargo ${esc(pedido.pago?.metodo || "pago")}${pedido.pago?.recargoPorcentaje ? ` (${pedido.pago.recargoPorcentaje}%)` : ""}</span><span class="price">+ ${fmtPrice(pedido.pago.recargoMonto)}</span></div>` : ""}
    ${Number(pedido.pago?.descuentoMonto || 0) > 0 ? `<div class="row"><span>Descuento ${esc(pedido.pago?.metodo || "pago")}${pedido.pago?.descuentoPorcentaje ? ` (${pedido.pago.descuentoPorcentaje}%)` : ""}</span><span class="price">- ${fmtPrice(pedido.pago.descuentoMonto)}</span></div>` : ""}
    <div class="sep"></div>
    <div class="row total"><span>Total</span><span class="price">${fmtPrice(pedido.total)}</span></div>
    ${horaEntrega ? `<div class="sep"></div><div class="row"><span class="strong">Entregado</span><span class="price">${esc(horaEntrega)}</span></div>` : ""}
    <div class="foot">${esc(ticketFooter)}</div>
  </body>
</html>`);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
      win.close();
    }, 250);
  }

  const estadoChip = (p) => {
    const visual = getEstadoVisual(p);
    return (
      <Chip c={visual.tone}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: "currentColor", opacity: 0.95 }} />
          {visual.label}
        </span>
      </Chip>
    );
  };

  const WhatsappBadge = () => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        background: "#DCFCE7",
        color: "#15803D",
        border: "1px solid #86EFAC",
        fontSize: 11,
        fontWeight: 700,
        padding: "2px 8px",
        borderRadius: R,
      }}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
        <path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" />
      </svg>
      WhatsApp
    </span>
  );

  function playAlertSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.28].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.45, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.22);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.22);
      });
    } catch (_) {}
  }

  // Mark data as "stable" only after pedidos stop changing for a short window.
  // This prevents toasts firing for all existing orders when DB data first loads.
  useEffect(() => {
    if (dataStableRef.current) return;
    if (dataStableTimerRef.current) clearTimeout(dataStableTimerRef.current);
    // Snapshot current closed/pending IDs without notifying
    prevActivosIdsRef.current = new Set(misPedidos.filter((p) => isClosed(p)).map((p) => String(p.id)));
    prevPendientesRef.current = new Set(activos.filter((p) => p.estado === "pendiente").map((p) => p.id));
    dataStableTimerRef.current = setTimeout(() => {
      dataStableRef.current = true;
    }, 3000);
    return () => {
      if (dataStableTimerRef.current) clearTimeout(dataStableTimerRef.current);
    };
  }, [misPedidos, activos]);

  useEffect(() => {
    if (!dataStableRef.current) return;
    const currentClosedIds = new Set(misPedidos.filter((p) => isClosed(p)).map((p) => String(p.id)));
    if (prevActivosIdsRef.current !== null) {
      for (const idStr of currentClosedIds) {
        if (!prevActivosIdsRef.current.has(idStr)) {
          const ped = misPedidos.find((p) => String(p.id) === idStr);
          if (!ped) continue;
          const esRechazado = isRejected(ped);
          const estadoCierre = esRechazado ? "rechazado" : "entregado";
          const num = String(ped.id).padStart(4, "0");
          setRecentlyClosed((prev) => ({
            ...prev,
            [idStr]: { estado: estadoCierre, closedAt: Date.now(), exiting: false },
          }));
          if (typeof notify === "function") {
            if (esRechazado) {
              notify(`Pedido #${num} rechazado`, "error");
            } else {
              notify(`✓ Pedido #${num} entregado`, "success");
            }
          }
          setTimeout(() => {
            setRecentlyClosed((prev) => {
              if (!prev[idStr]) return prev;
              return { ...prev, [idStr]: { ...prev[idStr], exiting: true } };
            });
          }, 3500);
          setTimeout(() => {
            setRecentlyClosed((prev) => {
              const next = { ...prev };
              delete next[idStr];
              return next;
            });
          }, 4000);
        }
      }
    }
    prevActivosIdsRef.current = currentClosedIds;
  }, [misPedidos]);

  useEffect(() => {
    if (!dataStableRef.current) return;
    const currentIds = new Set(activos.filter((p) => p.estado === "pendiente").map((p) => p.id));
    if (prevPendientesRef.current !== null) {
      const hayNuevo = [...currentIds].some((id) => !prevPendientesRef.current.has(id));
      if (hayNuevo) playAlertSound();
    }
    prevPendientesRef.current = currentIds;
  }, [activos]);

  const pendientes = activos.filter((p) => p.estado === "pendiente").length;
  const headerSubtitle = comercioNombre
    ? `${comercioNombre} · ${pendientes > 0 ? `${pendientes} nuevo${pendientes > 1 ? "s" : ""}` : "Sin pendientes"}`
    : (pendientes > 0 ? `${pendientes} nuevo${pendientes > 1 ? "s" : ""}` : "Sin pendientes");
  const PEDIDOS_TABS = [{ id: "activos", label: "Activos", badge: pendientes }, { id: "historial", label: "Historial" }];

  // ─── Kanban columns config ───────────────────────────────────────────────
  const KANBAN_COLS = [
    { id: "pendiente",  label: "Pendiente", accent: "#D97706", bg: "rgba(217,119,6,0.07)",  border: "rgba(217,119,6,0.35)"  },
    { id: "preparado",  label: "Preparado", accent: "#2563EB", bg: "rgba(37,99,235,0.07)",  border: "rgba(37,99,235,0.35)"  },
    { id: "listo",      label: "Listo",     accent: "#7C3AED", bg: "rgba(124,58,237,0.07)", border: "rgba(124,58,237,0.35)" },
    { id: "en_camino",  label: "En camino", accent: "#0D9488", bg: "rgba(13,148,136,0.07)", border: "rgba(13,148,136,0.35)" },
    { id: "entregado",  label: "Entregado", accent: STATUS.success.main, bg: "rgba(22,163,74,0.07)",  border: "rgba(22,163,74,0.35)"  },
  ];

  // ─── Sorted visibles ─────────────────────────────────────────────────────
  const visiblesSorted = useMemo(() => [...visibles].sort((a, b) => {
    const prioridadA = String(a?.estado || "").toLowerCase() === "pendiente" ? 0 : 1;
    const prioridadB = String(b?.estado || "").toLowerCase() === "pendiente" ? 0 : 1;
    if (prioridadA !== prioridadB) return prioridadA - prioridadB;
    const au = isPedidoUrgente(a);
    const bu = isPedidoUrgente(b);
    if (au !== bu) return au ? -1 : 1;
    const fechaA = new Date(a?.createdAt || a?.created_at || a?.hora || 0).getTime();
    const fechaB = new Date(b?.createdAt || b?.created_at || b?.hora || 0).getTime();
    return (Number.isFinite(fechaA) ? fechaA : 0) - (Number.isFinite(fechaB) ? fechaB : 0);
  }), [visibles, urgenteOptimistic]);

  // ─── Card renderer (shared between list and kanban) ───────────────────────
  function renderPedidoCard(ped, { compact = false } = {}) {
    const esUrgente = isPedidoUrgente(ped);
    const esDemorado = isPedidoDemorado(ped);
    const demoraMinutos = esDemorado ? (getPedidoEdadMinutos(ped) || 0) : 0;
    const calificacion = normalizePedidoCalificacion(ped?.calificacion ?? ped?.cliente?._pedidoCalificacion ?? ped?.cliente?.calificacion);
    const est = ESTADOS.find((e) => e.id === ped.estado);
    const updating = isPedidoUpdating(ped);
    const estadoVisual = getEstadoVisual(ped);
    const bloqueoTomarPedido = ped?.estado === "pendiente" && ped?.esPedidoManual !== true && isTransferenciaPago(ped?.pago) && !transferenciaComprobanteValidado(ped?.pago);
    const comentarioPedido = String(ped.cliente?.comentario || "").trim();
    const motivoRechazoTexto = String(ped?.motivoRechazoTexto || ped?.cliente?._motivoRechazoTexto || "").trim();
    const totalItemsCount = (ped.items || []).reduce((acc, i) => acc + Number(i?.qty || 0), 0);
    const notasInternasPed = getNotasInternas(ped);
    const notaInternaPed = notasInternasPed.length > 0 ? notasInternasPed[notasInternasPed.length - 1].texto : "";
    const pagoInfo = typeof getPagoEstadoInfo === "function"
      ? getPagoEstadoInfo(ped.pago?.estado, ped.pago?.metodo)
      : { label: "", color: "gray" };
    const closedInfo = recentlyClosed[String(ped.id)];
    const closedBgColor = closedInfo?.estado === "entregado" ? "rgba(29,158,117,0.07)" : closedInfo?.estado === "rechazado" ? "rgba(226,75,74,0.07)" : undefined;
    const demoradoBgColor = esDemorado && !closedInfo ? "rgba(220,38,38,0.07)" : undefined;
    const closedBorderAccent = closedInfo?.estado === "entregado" ? STATUS.success.main : closedInfo?.estado === "rechazado" ? STATUS.error.main : undefined;
    const accentColor = closedInfo
      ? closedBorderAccent
      : esUrgente
        ? STATUS.error.urgent
        : esDemorado
          ? "#DC2626"
          : (est?.color || "var(--color-border-secondary)");

    const dev = ped.deliveryUserId ? (deliveryUsers || []).find(u => String(u.id) === String(ped.deliveryUserId)) : null;

    return (
      <AppCard
        key={ped.id}
        sx={{
          borderRadius: BOX_R,
          overflow: "hidden",
          /* En Kanban el contenedor es flex column; sin esto las tarjetas se encogen y el contenido se corta */
          ...(compact ? { flexShrink: 0 } : {}),
          borderLeft: `4px solid ${accentColor}`,
          background: closedBgColor || demoradoBgColor,
          boxShadow: (theme) => theme.palette.mode === "dark"
            ? "0 8px 22px rgba(0,0,0,0.26)"
            : "0 8px 20px rgba(15, 23, 42, 0.08)",
          opacity: closedInfo?.exiting ? 0 : 1,
          transition: "opacity 0.45s ease, box-shadow 0.18s, transform 0.18s",
          "&:hover": {
            boxShadow: (theme) => theme.palette.mode === "dark"
              ? "0 12px 30px rgba(0,0,0,0.38)"
              : "0 12px 30px rgba(15, 23, 42, 0.12)",
            transform: "translateY(-1px)",
          },
        }}
      >
        <div style={{ height: 3, background: `linear-gradient(90deg, ${accentColor} 0%, ${accentColor}B0 40%, transparent 100%)` }} />
        {/* ── Header row ── */}
        <div style={{ padding: compact ? "14px 14px 12px" : "16px 18px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 800, fontSize: 13.5, color: accentColor, letterSpacing: 0.5, fontVariantNumeric: "tabular-nums", background: closedBgColor || (esUrgente ? "rgba(232,57,14,0.08)" : "var(--color-background-secondary)"), padding: "3px 10px", borderRadius: R, border: `1px solid ${accentColor}22` }}>
              #{String(ped.id).padStart(4, "0")}
            </span>
            {estadoChip(ped)}
            {closedInfo?.estado === "entregado" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: STATUS.success.main, color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: R }}>
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Entregado
              </span>
            )}
            {closedInfo?.estado === "rechazado" && (
              <span style={{ background: "#E24B4A", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: R }}>Rechazado</span>
            )}
            {esUrgente && !closedInfo && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 3, background: STATUS.error.urgent, color: "#fff", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: R, letterSpacing: 0.4, animation: "urgentePulse 1.8s ease-in-out infinite" }}>
                <IconUrgent size={11} color="#fff" /> URGENTE
              </span>
            )}
            {esDemorado && !closedInfo && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#FEE2E2", color: "#991B1B", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: R, border: "1px solid #FCA5A5" }}>
                DEMORADO · {formatPedidoDemoradoLabel(demoraMinutos)}
              </span>
            )}
            {ped?.esPedidoManual === true && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#DBEAFE", color: "#1D4ED8", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: R }}>
                Pedido manual
              </span>
            )}
            {isWhatsappPedido(ped) && <WhatsappBadge />}
            <span style={{ fontSize: 11.5, color: esDemorado ? "#991B1B" : "var(--color-text-tertiary)", marginLeft: "auto", flexShrink: 0, fontVariantNumeric: "tabular-nums", fontWeight: esDemorado ? 700 : 500, background: estadoVisual.bg, border: "1px solid var(--color-border-tertiary)", padding: "2px 8px", borderRadius: R }}>
              {timeAgo(ped.hora)}
            </span>
          </div>

          {/* ── Cliente ── */}
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--color-text-primary)", marginBottom: 6, lineHeight: 1.3, letterSpacing: -0.2 }}>
            {displayValue(ped.cliente?.nombre, "Cliente")}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
              {totalItemsCount} item{totalItemsCount === 1 ? "" : "s"} · {displayValue(ped.envio?.tipo, "Sin envio")}
            </span>
            <span style={{ fontSize: 22, fontWeight: 800, color: "var(--color-text-primary)", letterSpacing: -0.5, fontVariantNumeric: "tabular-nums" }}>
              {formatPrice(ped.total)}
            </span>
          </div>

          <div style={{ display: "grid", gap: 4, marginBottom: 10 }}>
            {displayValue(ped.cliente?.direccion, "") && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 12.5, color: "var(--color-text-secondary)" }}>
                <span style={{ marginTop: 2, flexShrink: 0 }}><IconLocation size={12} color="var(--color-text-tertiary)" /></span>
                <span style={{ lineHeight: 1.45 }}>{displayValue(ped.cliente?.direccion, "")}</span>
              </div>
            )}
            {displayValue(ped.cliente?.telefono, "") && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--color-text-secondary)" }}>
                <IconPhone size={12} color="var(--color-text-tertiary)" />
                <span>{displayValue(ped.cliente?.telefono, "")}</span>
              </div>
            )}
          </div>

          {/* ── Items ── */}
          <div style={{
            display: "grid",
            gap: 0,
            background: "var(--color-background-secondary)",
            padding: "10px 12px",
            borderRadius: R,
            marginBottom: 12,
            border: "1px solid var(--color-border-tertiary)",
            borderLeft: `3.5px solid ${toneColor(est?.color)}`,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <IconPackage size={12} color={toneColor(est?.color)} />
              <span style={{ fontSize: 11, fontWeight: 650, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: 0.6 }}>{totalItemsCount} items</span>
            </div>
            {ped.items.map((it, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "3px 0", fontSize: 13, borderTop: idx > 0 ? "1px solid var(--color-border-tertiary)" : "none" }}>
                <span style={{ color: "var(--color-text-secondary)" }}>{displayValue(it.nombre, "Producto")} <span style={{ fontWeight: 600, color: "var(--color-text-primary)" }}>×{it.qty}</span></span>
                <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", color: "var(--color-text-primary)", fontSize: 12.5 }}>{formatPrice(Number(it.precio || 0) * Number(it.qty || 0))}</span>
              </div>
            ))}
          </div>

          {/* ── Chips row ── */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Chip c="gray" small>{ped.envio.tipo}</Chip>
            <Chip c="gray" small>{ped.pago.metodo}</Chip>
            {dev && (
              <Chip c="teal" small>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <IconMoto size={11} color="currentColor" /> {dev.nombre}
                </span>
              </Chip>
            )}
            {pagoInfo?.label && <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip>}
            {calificacion != null && <Chip c="blue" small>{`★ Calificacion ${calificacion}/5`}</Chip>}
            {bloqueoTomarPedido && <Chip c="amber" small>Falta comprobante</Chip>}
            {motivoRechazoTexto && <Chip c="red" small>{`Motivo: ${motivoRechazoTexto}`}</Chip>}
            {comentarioPedido && (
              <Chip c="amber" small>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <IconComment size={10} color="currentColor" /> Nota cliente
                </span>
              </Chip>
            )}
            {notasInternasPed.length > 0 && (
              <Chip c="blue" small>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <IconNote size={10} color="currentColor" /> {notasInternasPed.length === 1 ? "1 nota" : `${notasInternasPed.length} notas`}
                </span>
              </Chip>
            )}
          </div>

          {/* ── Comentario box ── */}
          {comentarioPedido && (
            <div style={{ display: "flex", gap: 7, alignItems: "flex-start", fontSize: 12.5, color: "#92400E", marginTop: 10, fontStyle: "italic", background: "linear-gradient(135deg, #FEF3C7, #FEF9C3)", border: "1px solid #FDE68A", padding: "8px 12px", borderRadius: R }}>
              <span style={{ marginTop: 1, flexShrink: 0 }}><IconComment size={13} color="#92400E" /></span>
              <span style={{ lineHeight: 1.5 }}>{comentarioPedido}</span>
            </div>
          )}

          {/* ── Notas internas preview ── */}
          {notasInternasPed.length > 0 && (
            <div style={{ marginTop: comentarioPedido ? 6 : 10, display: "grid", gap: 4 }}>
              {notasInternasPed.slice(-2).map((nota, ni) => (
                <div key={nota.id || ni} style={{ display: "flex", gap: 7, alignItems: "flex-start", fontSize: 12.5, color: "#1E40AF", background: "linear-gradient(135deg, #DBEAFE, #EFF6FF)", border: "1px solid #93C5FD", padding: "7px 11px", borderRadius: R, cursor: "pointer" }} onClick={e => { e.stopPropagation(); setEditNotaInterna({ pedidoId: ped.id, notaId: nota.id, texto: nota.texto }); }}>
                  <span style={{ marginTop: 1, flexShrink: 0 }}><IconNote size={12} color="#1E40AF" /></span>
                  <span style={{ lineHeight: 1.4, flex: 1, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{nota.texto}</span>
                  <span style={{ fontSize: 9.5, color: "#3B82F6", flexShrink: 0, alignSelf: "center", opacity: .7 }}>editar</span>
                </div>
              ))}
              {notasInternasPed.length > 2 && (
                <div style={{ fontSize: 11, color: "#3B82F6", fontWeight: 500, paddingLeft: 2 }}>+{notasInternasPed.length - 2} nota{notasInternasPed.length - 2 > 1 ? "s" : ""} más</div>
              )}
            </div>
          )}
        </div>

        {/* ── Actions bar (altura y estilo unificados; `full` solo en móvil) ── */}
        {!isClosed(ped) && (
          <div style={{
            borderTop: "1px solid var(--color-border-tertiary)",
            padding: compact ? "8px 10px" : "10px 12px",
            display: "grid",
            gridTemplateColumns: (isMobile || compact) ? "1fr" : "minmax(0, 1fr) auto",
            gap: (isMobile || compact) ? 8 : 12,
            alignItems: "center",
            background: esUrgente ? "rgba(232,57,14,0.05)" : "var(--color-background-secondary)",
          }}
          >
            <div style={{
              display: "flex",
              flexWrap: "wrap",
              gap: compact ? 6 : 8,
              alignItems: "center",
              minWidth: 0,
            }}
            >
              <SecondaryButton small sx={pedidoActionSecondarySx} onClick={() => setDetalle(ped)}>Ver detalle</SecondaryButton>

              {ped.estado === "en_camino" && (deliveryUsers || []).length > 1 && String(ped.envio?.tipo || "").toLowerCase().includes("delivery propio") && (
                <SecondaryButton small sx={pedidoActionSecondarySx} disabled={updating} onClick={() => setAssignDelivery({ pedidoId: ped.id, reasignando: true })}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <IconMoto size={13} color="currentColor" /> Cambiar delivery
                  </span>
                </SecondaryButton>
              )}

              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); toggleUrgente(ped); }}
                disabled={updating}
                title={esUrgente ? "Quitar urgencia" : "Marcar como urgente"}
                style={{
                  flexShrink: 0,
                  boxSizing: "border-box",
                  width: esUrgente ? "auto" : PEDIDO_ACTION_H,
                  minWidth: PEDIDO_ACTION_H,
                  height: PEDIDO_ACTION_H,
                  padding: esUrgente ? "0 12px" : 0,
                  borderRadius: R,
                  border: esUrgente ? `1.5px solid ${STATUS.error.urgent}` : "1px solid var(--color-border-secondary)",
                  background: esUrgente ? "rgba(232,57,14,0.12)" : "var(--color-background-primary)",
                  color: esUrgente ? STATUS.error.urgent : "var(--color-text-secondary)",
                  cursor: updating ? "not-allowed" : "pointer",
                  opacity: updating ? 0.58 : 1,
                  fontFamily: "inherit",
                  transition: "background 0.15s, border-color 0.15s",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  fontSize: 13,
                  fontWeight: esUrgente ? 650 : 500,
                }}
              >
                <IconUrgent size={14} color={esUrgente ? STATUS.error.urgent : "var(--color-text-secondary)"} />
                {esUrgente ? "Urgente" : ""}
              </button>

              {ped.cliente?.telefono && (
                <a
                  href={typeof getWhatsAppUrl === "function" ? getWhatsAppUrl(String(ped.cliente.telefono).trim(), `Hola!, te mando por el pedido N° ${String(ped.id).padStart(4, "0")}`) : "#"}
                  target="_blank"
                  rel="noreferrer"
                  title="Abrir WhatsApp del cliente"
                  style={{
                    boxSizing: "border-box",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    height: PEDIDO_ACTION_H,
                    minWidth: PEDIDO_ACTION_H,
                    padding: "0 12px",
                    fontSize: 13,
                    fontWeight: 650,
                    color: "#fff",
                    background: SOCIAL.whatsapp,
                    borderRadius: R,
                    textDecoration: "none",
                    flexShrink: 0,
                    border: `1px solid ${SOCIAL.whatsapp}`,
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
                  WA
                </a>
              )}
            </div>

            {(ped.estado === "pendiente" || bloqueoTomarPedido || est?.next || isWhatsappPedido(ped)) && (
              <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: compact ? 6 : 8,
                alignItems: "center",
                justifyContent: (isMobile || compact) ? "stretch" : "flex-end",
                width: (isMobile || compact) ? "100%" : "auto",
                minWidth: 0,
              }}
              >
                {isWhatsappPedido(ped) ? (
                  <>
                    {ped.estado === "pendiente" && (
                      <Btn small danger full={isMobile || compact} disabled={updating} onClick={() => rechazar(ped)}>Rechazar</Btn>
                    )}
                    {ped.estado === "pendiente" ? (
                      <Btn small primary full={isMobile || compact} disabled={updating} onClick={() => nextEstado(ped)}>
                        {updating ? "Actualizando..." : "Tomar Pedido"}
                      </Btn>
                    ) : (
                      <>
                        <Btn small danger full={isMobile || compact} disabled={updating || deletingId === ped.id} onClick={() => solicitarEliminarPedido(ped)}>
                          {deletingId === ped.id ? "Borrando..." : "Borrar pedido"}
                        </Btn>
                        <Btn small primary full={isMobile || compact} disabled={updating || deletingId === ped.id} onClick={() => nextEstado(ped)}>
                          {updating ? "Actualizando..." : "Entregado"}
                        </Btn>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {ped.estado === "pendiente" && (
                      <Btn small danger full={isMobile || compact} disabled={updating} onClick={() => rechazar(ped)}>Rechazar</Btn>
                    )}
                    {bloqueoTomarPedido && (
                      <Btn small primary full={isMobile || compact} disabled={updating} onClick={() => marcarComprobanteTransferencia(ped, true)}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 8l3.5 3.5L13 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          Comprobante
                        </span>
                      </Btn>
                    )}
                    {est?.next && (
                      <Btn small primary full={isMobile || compact} disabled={bloqueoTomarPedido || updating} onClick={() => nextEstado(ped)}>
                        {updating ? "Actualizando..." : est.nextLabel}
                      </Btn>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Closed actions ── */}
        {isClosed(ped) && !closedInfo && (
          <div style={{ borderTop: "1px solid var(--color-border-tertiary)", padding: "10px 12px", background: "var(--color-background-secondary)" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <SecondaryButton small onClick={() => setDetalle(ped)} sx={{ ...pedidoActionSecondarySx, ...(isMobile ? { flex: 1 } : {}) }}>Ver detalle</SecondaryButton>
              {!isMobile && <div style={{ flex: 1, minWidth: 8 }} />}
              <Btn small danger full={isMobile} disabled={deletingId === ped.id} onClick={() => solicitarEliminarPedido(ped)}>{deletingId === ped.id ? "Eliminando..." : "Eliminar"}</Btn>
            </div>
          </div>
        )}
      </AppCard>
    );
  }

  // ─── Kanban view renderer ─────────────────────────────────────────────────
  function renderKanban() {
    return (
      <div
        style={{
          display: "flex",
          gap: 14,
          overflowX: "auto",
          paddingBottom: 14,
          paddingTop: 4,
          marginLeft: -4,
          marginRight: -4,
          paddingLeft: 4,
          paddingRight: 4,
          alignItems: "flex-start",
          scrollSnapType: "x proximity",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {KANBAN_COLS.map((col) => {
          const colPedidos = visiblesBase.filter((p) => {
            if (col.id === "entregado") return isClosed(p) && !isRejected(p);
            return p.estado === col.id && !isClosed(p);
          }).sort((a, b) => {
            const au = isPedidoUrgente(a);
            const bu = isPedidoUrgente(b);
            if (au !== bu) return au ? -1 : 1;
            return new Date(b.hora) - new Date(a.hora);
          });
          return (
            <div
              key={col.id}
              style={{
                minWidth: 288,
                maxWidth: 328,
                flex: "0 0 304px",
                scrollSnapAlign: "start",
                display: "flex",
                flexDirection: "column",
                /* Altura fija: si solo hay max-height, el flex interno a veces no limita y el contenido se “corta” o se superpone */
                height: "min(72vh, 820px)",
                maxHeight: "min(72vh, 820px)",
                minHeight: 280,
                overflow: "hidden",
                borderRadius: R,
                border: "1px solid var(--color-border-tertiary)",
                background: "var(--color-background-secondary)",
                boxShadow: "0 1px 0 rgba(0,0,0,0.04)",
              }}
            >
              {/* Column header */}
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                flexShrink: 0,
                position: "sticky",
                top: 0,
                zIndex: 2,
                background: col.bg,
                borderBottom: `1px solid ${col.border}`,
                borderRadius: `${R} ${R} 0 0`,
                backdropFilter: "blur(8px)",
              }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: col.accent, flexShrink: 0, boxShadow: `0 0 0 2px ${col.border}` }} />
                <span style={{ fontSize: 13, fontWeight: 750, color: col.accent, flex: 1, letterSpacing: 0.2 }}>{col.label}</span>
                <span style={{ fontSize: 11, fontWeight: 750, background: col.accent, color: "#fff", borderRadius: R, padding: "3px 9px", minWidth: 24, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                  {colPedidos.length}
                </span>
              </div>
              {/* Cards: flex + scroll para que ninguna tarjeta quede recortada entre columnas */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "10px 10px 14px",
                  overflowY: "auto",
                  overflowX: "hidden",
                  flex: "1 1 0%",
                  minHeight: 0,
                  WebkitOverflowScrolling: "touch",
                }}
              >
                {colPedidos.length === 0 ? (
                  <div style={{
                    padding: "22px 12px",
                    textAlign: "center",
                    color: "var(--color-text-tertiary)",
                    fontSize: 12,
                    lineHeight: 1.45,
                    background: "var(--color-background-primary)",
                    borderRadius: R,
                    border: "1px dashed var(--color-border-secondary)",
                  }}>
                    Sin pedidos en esta etapa
                  </div>
                ) : (
                  colPedidos.map((ped) => renderPedidoCard(ped, { compact: true }))
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return <div style={{ width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
    <style>{`
      @keyframes urgentePulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
      }
      @keyframes emptyFloat {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-6px); }
      }
    `}</style>
    {renderDeliveryAssignmentModal()}
    {renderRechazoPedidoModal()}
    {renderManualPedidoModal()}
    {renderPedidoEditorModal()}
    {renderEditorPersonalizacionModal()}

    {/* ── Page header + tabs ── */}
    <AppCard
      sx={{
        borderRadius: BOX_R,
        p: 0,
        mb: 1.25,
        overflow: "hidden",
        borderColor: "rgba(89,62,36,0.14)",
        background: "rgba(255,255,255,0.86)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: isMobile ? "11px" : "10px 12px", flexWrap: "wrap" }}>
        <SectionHeader
          title="Pedidos"
          subtitle={isMobile ? headerSubtitle : undefined}
          sx={{ mb: 0 }}
        />
        <ResponsiveTabs
          tabs={PEDIDOS_TABS}
          value={filtro}
          onChange={cambiarTab}
          sx={{
            order: isMobile ? 3 : 0,
            width: isMobile ? "100%" : "auto",
            minHeight: 38,
            px: 0.4,
            py: 0.25,
            borderColor: "rgba(89,62,36,0.12)",
            '& .MuiTab-root': { minHeight: 32, px: 1.4, py: 0.5 },
          }}
        />
        <div style={{ flex: "1 1 12px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", justifyContent: isMobile ? "stretch" : "flex-end", width: isMobile ? "100%" : "auto" }}>
          {typeof onCreateManualPedido === "function" && (
            <SecondaryButton small onClick={openManualPedidoModal}>
              Pedido manual
            </SecondaryButton>
          )}
          {filtro === "activos" && (
            <div
              role="group"
              aria-label="Vista de pedidos"
              style={{
                display: "flex",
                borderRadius: 8,
                border: "1px solid rgba(89,62,36,0.16)",
                overflow: "hidden",
                background: "rgba(255,255,255,0.72)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.62)",
              }}
            >
              {[
                { mode: false, icon: <IconList size={14} />, label: "Lista" },
                { mode: true, icon: <IconKanban size={14} />, label: "Kanban" },
              ].map(({ mode, icon, label }) => (
                <button
                  key={String(mode)}
                  type="button"
                  onClick={() => setModoKanban(mode)}
                  title={label}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "7px 12px",
                    fontSize: 12,
                    fontWeight: modoKanban === mode ? 750 : 500,
                    background: modoKanban === mode ? "#fff2e2" : "transparent",
                    color: modoKanban === mode ? "var(--color-text-primary)" : "var(--color-text-secondary)",
                    border: "none",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    transition: "background 0.15s, color 0.15s",
                  }}
                >
                  {icon}
                  {!isMobile && label}
                </button>
              ))}
            </div>
          )}
          <SecondaryButton small onClick={() => {
            const today = getTodayDateKey();
            setHistorialDesde(today);
            setHistorialHasta(today);
            setShowInforme(true);
          }}>
            Informe de hoy
          </SecondaryButton>
        </div>
      </div>
    </AppCard>

    {/* ── Historial date picker ── */}
    {filtro === "historial" && (
      <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "9px" : "7px 10px", mb: 1.25, background: "var(--color-background-secondary)", position: "sticky", top: 8, zIndex: 7, boxShadow: (theme) => theme.palette.mode === "dark" ? "0 8px 24px rgba(0,0,0,0.28)" : "0 6px 14px rgba(15, 23, 42, 0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {!isMobile && <div style={{ marginRight: "auto", fontSize: 12, fontWeight: 750, color: "var(--color-text-primary)" }}>Historial</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 7, width: isMobile ? "100%" : "auto", flexWrap: isMobile ? "wrap" : "nowrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, flex: isMobile ? "1 1 150px" : "0 0 auto" }}>
              <span style={{ fontSize: 10.5, fontWeight: 750, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>Desde</span>
              <input
                type="date"
                value={historialDesde}
                onChange={(e) => handleHistorialDesdeChange(e.target.value)}
                style={{
                  minHeight: 36,
                  fontSize: 13,
                  width: isMobile ? "100%" : 136,
                  borderRadius: R,
                  border: "1px solid var(--color-border-secondary)",
                  padding: "0 10px",
                  background: "var(--color-background-primary)",
                  color: "var(--color-text-primary)",
                  fontFamily: "inherit",
                }}
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, flex: isMobile ? "1 1 150px" : "0 0 auto" }}>
              <span style={{ fontSize: 10.5, fontWeight: 750, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>Hasta</span>
              <input
                type="date"
                value={historialHasta}
                onChange={(e) => handleHistorialHastaChange(e.target.value)}
                style={{
                  minHeight: 36,
                  fontSize: 13,
                  width: isMobile ? "100%" : 136,
                  borderRadius: R,
                  border: "1px solid var(--color-border-secondary)",
                  padding: "0 10px",
                  background: "var(--color-background-primary)",
                  color: "var(--color-text-primary)",
                  fontFamily: "inherit",
                }}
              />
            </label>
            <SecondaryButton small onClick={() => setShowInforme(true)}>Ver informe</SecondaryButton>
          </div>
        </div>
      </AppCard>
    )}

    {/* ── Quick stats cards ── */}
    {filtro === "activos" && !modoKanban && (() => {
      const FILTRO_CARDS = [
        { id: "todos",    label: "Todos",     value: activos.length, tone: "gray",  hint: "activos",          accent: "var(--color-text-secondary)", emoji: "📋" },
        { id: "pendiente",label: "Nuevos",    value: nuevosHoy,      tone: "amber", hint: "pendientes",        accent: "#D97706", emoji: "🔔" },
        { id: "en_curso", label: "En curso",  value: enCursoHoy,     tone: "blue",  hint: "preparando/listo",  accent: "#2563EB", emoji: "🔧" },
        { id: "en_camino",label: "En camino", value: enCaminoHoy,    tone: "teal",  hint: "despachados",       accent: "#0D9488", emoji: "🛵" },
      ];
      return (
        <div className="merchant-order-filter-strip" role="group" aria-label="Filtrar pedidos por estado">
          {FILTRO_CARDS.map((card) => {
            const isActive = filtroEstado === card.id;
            return (
              <AppCard
                key={card.id}
                component="button"
                type="button"
                aria-pressed={isActive}
                aria-label={`${card.label}: ${card.value} pedido${card.value === 1 ? "" : "s"}`}
                onClick={() => setFiltroEstado(isActive && card.id !== "todos" ? "todos" : card.id)}
                sx={{
                  borderRadius: BOX_R,
                  p: "7px 10px",
                  display: "flex",
                  alignItems: "center",
                  gap: 0.8,
                  flex: "0 0 auto",
                  minHeight: 38,
                  fontFamily: "inherit",
                  textAlign: "left",
                  cursor: "pointer",
                  borderColor: isActive ? card.accent : "divider",
                  borderWidth: 1,
                  transition: "all 0.2s ease",
                  userSelect: "none",
                  background: isActive ? `${card.accent}12` : "rgba(255,255,255,0.82)",
                  "&:hover": {
                    borderColor: card.accent,
                    boxShadow: "0 5px 14px rgba(75,49,22,0.08)",
                  },
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: 99, background: card.accent, opacity: isActive ? 1 : 0.55 }} />
                <span style={{ fontSize: 12, fontWeight: isActive ? 800 : 650, color: isActive ? card.accent : "var(--color-text-secondary)", whiteSpace: "nowrap" }}>{card.label}</span>
                <strong style={{ minWidth: 18, fontSize: 13, color: isActive ? card.accent : "var(--color-text-primary)", fontVariantNumeric: "tabular-nums" }}>{card.value}</strong>
              </AppCard>
            );
          })}
          {isMobile && <span className="merchant-order-filter-hint" aria-hidden="true">Deslizá para ver los demás estados →</span>}
        </div>
      );
    })()}

    {filtro === "historial" && (
      <div aria-label="Resumen del historial" style={{ display: "flex", gap: 7, marginBottom: 9, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "thin" }}>
        {[
          { label: "Nuevos",     value: nuevosHoy,     tone: "amber", accent: "#D97706" },
          { label: "En curso",   value: enCursoHoy,    tone: "blue",  accent: "#2563EB" },
          { label: "En camino",  value: enCaminoHoy,   tone: "teal",  accent: "#0D9488" },
          { label: "Entregados", value: entregadosHoy, tone: "green", accent: STATUS.success.main },
        ].map((card) => (
              <AppCard key={card.label} sx={{ borderRadius: BOX_R, p: "7px 10px", minHeight: 38, display: "flex", alignItems: "center", gap: 0.8, flex: "0 0 auto" }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: card.accent }} />
            <span style={{ fontSize: 12, fontWeight: 650, color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}>{card.label}</span>
            <strong style={{ minWidth: 18, fontSize: 13, color: card.accent, fontVariantNumeric: "tabular-nums" }}>{card.value}</strong>
          </AppCard>
        ))}
      </div>
    )}

    {/* ── Search bar (list mode only) ── */}
    {!modoKanban && (
      <div
        style={{
          position: filtro === "activos" ? "sticky" : "relative",
          top: filtro === "activos" ? 8 : undefined,
          zIndex: filtro === "activos" ? 6 : undefined,
          marginBottom: 10,
          background: filtro === "activos" ? "linear-gradient(180deg, var(--color-background-primary), rgba(243,246,251,0.78))" : "transparent",
          padding: filtro === "activos" ? "4px 0" : 0,
        }}
      >
        <div style={{ position: "relative" }}>
          <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", display: "flex", alignItems: "center", opacity: busquedaFocus ? 1 : 0.75 }}>
            <IconSearch size={15} color="var(--color-text-tertiary)" />
          </span>
          <input
            type="search"
            autoComplete="off"
            placeholder="Buscar por #ID, nombre o teléfono..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onFocus={() => setBusquedaFocus(true)}
            onBlur={() => setBusquedaFocus(false)}
            style={{
              width: "100%",
              height: 40,
              paddingLeft: 38,
              paddingRight: busqueda ? 44 : 12,
              fontSize: 13.5,
              borderRadius: 8,
              border: busqueda || busquedaFocus ? "1.5px solid var(--color-border-primary)" : "1px solid var(--color-border-secondary)",
              background: "rgba(255,255,255,0.86)",
              color: "var(--color-text-primary)",
              fontFamily: "inherit",
              outline: "none",
              boxShadow: busquedaFocus ? "0 0 0 3px rgba(49,93,153,0.12)" : "0 2px 8px rgba(27,53,87,0.04)",
              transition: "border-color 0.15s, box-shadow 0.15s",
            }}
          />
          {busqueda && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setBusqueda("")}
              style={{
                position: "absolute",
                right: 8,
                top: "50%",
                transform: "translateY(-50%)",
                width: 28,
                height: 28,
                borderRadius: R,
                background: "var(--color-background-tertiary)",
                border: "1px solid var(--color-border-tertiary)",
                cursor: "pointer",
                padding: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--color-text-secondary)",
                transition: "background 0.15s, border-color 0.15s",
              }}
            >
              <IconX size={13} />
            </button>
          )}
        </div>
      </div>
    )}

    {/* ── Result count when searching ── */}
    {busqueda.trim() && (
      <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginBottom: 10 }}>
        {visibles.length === 0
          ? "Sin resultados para la búsqueda."
          : `${visibles.length} resultado${visibles.length !== 1 ? "s" : ""} para "${busqueda.trim()}"`}
      </div>
    )}

    {/* ── Empty state ── */}
    {!modoKanban && visibles.length === 0 && (
      <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "24px 16px" : "40px 24px", textAlign: "center", background: "var(--color-background-secondary)", border: "1px dashed var(--color-border-secondary)" }}>
        <div style={{
          width: isMobile ? 60 : 72,
          height: isMobile ? 60 : 72,
          margin: isMobile ? "0 auto 12px" : "0 auto 16px",
          borderRadius: R,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, var(--color-background-tertiary), var(--color-background-secondary))",
          border: "1.5px dashed var(--color-border-secondary)",
          animation: "emptyFloat 3s ease-in-out infinite",
        }}
        >
          <IconPackage size={isMobile ? 30 : 36} color="var(--color-text-tertiary)" />
        </div>
        <div style={{ fontSize: 17, fontWeight: 700, color: "var(--color-text-primary)", marginBottom: 8, letterSpacing: -0.2 }}>
          {busqueda.trim() ? "No hay coincidencias" : filtro === "historial" ? "Sin pedidos en este rango" : filtroEstado !== "todos" ? "Nada con este filtro" : "Sin pedidos activos"}
        </div>
        <div style={{ fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.6, maxWidth: 380, margin: "0 auto" }}>
          {busqueda.trim()
            ? <span>Probá otro término o <button type="button" onClick={() => setBusqueda("")} style={{ background: "none", border: "none", color: "var(--color-text-primary)", textDecoration: "underline", cursor: "pointer", fontSize: 13.5, fontFamily: "inherit", padding: 0, fontWeight: 600 }}>limpiar la búsqueda</button>.</span>
            : filtro === "historial"
              ? "Elegí otro rango o revisá el informe del periodo."
              : filtroEstado !== "todos"
                ? <span><button type="button" onClick={() => setFiltroEstado("todos")} style={{ background: "none", border: "none", color: "var(--color-text-primary)", textDecoration: "underline", cursor: "pointer", fontSize: 13.5, fontFamily: "inherit", padding: 0, fontWeight: 600 }}>Ver todos los activos</button></span>
                : "Los nuevos pedidos aparecerán acá cuando los clientes envíen su pedido desde el menú."
          }
        </div>
        <div className="merchant-order-empty-actions">
          {busqueda.trim()
            ? <SecondaryButton small onClick={() => setBusqueda("")}>Limpiar búsqueda</SecondaryButton>
            : filtro === "historial"
              ? <SecondaryButton small onClick={() => setFiltro("activos")}>Volver a pedidos activos</SecondaryButton>
              : filtroEstado !== "todos"
                ? <SecondaryButton small onClick={() => setFiltroEstado("todos")}>Mostrar todos los pedidos</SecondaryButton>
                : typeof onCreateManualPedido === "function"
                  ? <SecondaryButton small onClick={openManualPedidoModal}>Registrar pedido manual</SecondaryButton>
                  : null}
        </div>
      </AppCard>
    )}

    {/* ── Kanban or List ── */}
    {modoKanban && filtro === "activos"
      ? renderKanban()
      : (() => {
          const paginated = filtro === "historial" ? visiblesSorted.slice(0, historialLimit) : visiblesSorted;
          const hasMore = filtro === "historial" && visiblesSorted.length > historialLimit;
          return (
            <div style={{ display: "grid", gap: 12 }}>
              {paginated.map((ped) => renderPedidoCard(ped))}
              {hasMore && (
                <button
                  type="button"
                  onClick={() => setHistorialLimit(prev => prev + HISTORIAL_PAGE_SIZE)}
                  style={{
                    background: "none",
                    border: "1px solid var(--color-border-secondary)",
                    borderRadius: R,
                    padding: "10px 0",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--color-text-primary)",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Mostrar mas ({visiblesSorted.length - historialLimit} restantes)
                </button>
              )}
            </div>
          );
        })()
    }

    {detalle && <Modal title={`Pedido #${String(detalle.id).padStart(4, "0")}`} onClose={() => setDetalle(null)} fullScreenMobile={isMobile}>
      <div style={{ display: "grid", gap: 14 }}>

        {/* ── Header: estado + tiempo + nombre cliente ── */}
        <div style={{ ...PEDIDO_DETAIL_SECTION, display: "grid", gap: 8, borderLeft: `4px solid ${getEstadoVisual(detalle).accent}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: isMobile ? "wrap" : "nowrap" }}>
            {estadoChip(detalle)}
            {isWhatsappPedido(detalle) && <WhatsappBadge />}
            {detalleCalificacion != null && (
              <span style={{ display: "inline-flex", alignItems: "center", background: "#DBEAFE", color: "#1E3A8A", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: R, border: "1px solid #BFDBFE" }}>
                Calificacion {detalleCalificacion}/5
              </span>
            )}
            {isPedidoDemorado(detalle) && (
              <span style={{ display: "inline-flex", alignItems: "center", background: "#FEE2E2", color: "#991B1B", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: R, border: "1px solid #FCA5A5" }}>
                Demorado
              </span>
            )}
            <span style={{ marginLeft: "auto", fontSize: 12, color: isPedidoDemorado(detalle) ? "#991B1B" : "var(--color-text-tertiary)", fontVariantNumeric: "tabular-nums", fontWeight: isPedidoDemorado(detalle) ? 700 : 500 }}>{timeAgo(detalle.hora)}</span>
          </div>
          <div style={{ fontSize: 19, fontWeight: 700, color: "var(--color-text-primary)", lineHeight: 1.2 }}>{displayValue(detalle.cliente?.nombre, "Cliente")}</div>
          {formatPedidoFechaSolicitado(detalle) && (
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", fontVariantNumeric: "tabular-nums" }}>
              <span style={{ color: "var(--color-text-tertiary)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: .6, marginRight: 6 }}>Solicitado</span>
              {formatPedidoFechaSolicitado(detalle)}
            </div>
          )}
        </div>

        {/* ── Card Cliente ── */}
        <div style={{ ...PEDIDO_DETAIL_SECTION, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: 1 }}>Cliente</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: "var(--color-text-primary)" }}>{displayValue(detalle.cliente?.nombre, "Cliente")}</div>
          {displayValue(detalle.cliente?.telefono, "") && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                <span style={{ color: "var(--color-text-tertiary)", fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: .6, marginRight: 6 }}>Tel</span>
                {displayValue(detalle.cliente?.telefono, "")}
              </span>
              {(() => {
                const telefono = String(detalle.cliente?.telefono || "").trim();
                const msg = `Hola ${detalle.cliente?.nombre || ""}! Te escribimos de ${comercioNombre || "tu comercio"} por tu pedido #${String(detalle.id).padStart(4, "0")}.`;
                const waUrl = typeof getWhatsAppUrl === "function" ? getWhatsAppUrl(telefono, msg) : "";
                if (!waUrl) return null;
                return (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 12,
                      color: "#065f46",
                      background: "#d1fae5",
                      border: "1px solid #6ee7b7",
                      borderRadius: R,
                      textDecoration: "none",
                      fontWeight: 600,
                      padding: "4px 10px",
                      lineHeight: 1,
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
                    WhatsApp
                  </a>
                );
              })()}
            </div>
          )}
          {displayValue(detalle.cliente?.direccion, "") && (
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", display: "flex", alignItems: "flex-start", gap: 5 }}>
              <span style={{ color: "var(--color-text-tertiary)", fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: .6, marginTop: 1, flexShrink: 0 }}>Dir</span>
              <span>{displayValue(detalle.cliente?.direccion, "")}</span>
            </div>
          )}
          {String(detalle.cliente?.comentario || "").trim() && (
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", display: "flex", alignItems: "flex-start", gap: 5 }}>
              <span style={{ color: "var(--color-text-tertiary)", fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: .6, marginTop: 1, flexShrink: 0 }}>Nota</span>
              <span>{String(detalle.cliente?.comentario || "").trim()}</span>
            </div>
          )}
        </div>

        {/* ── Sección Productos ── */}
        <div style={{ ...PEDIDO_DETAIL_SECTION, display: "grid", gap: 2 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: 1 }}>Productos</div>
            {canEditPedidoContents(detalle) && <button type="button" disabled={isPedidoUpdating(detalle)} onClick={() => openPedidoEditor(detalle)} style={{ minHeight: 36, padding: "0 11px", borderRadius: R, border: "1px solid #93C5FD", background: "#EFF6FF", color: "#1E40AF", fontSize: 12, fontWeight: 750, cursor: isPedidoUpdating(detalle) ? "not-allowed" : "pointer", opacity: isPedidoUpdating(detalle) ? .58 : 1 }}>Editar pedido</button>}
          </div>
          {detalle.items.map((it, i) => {
            const custom = getDetalleCustomizaciones(it, comercioMenu);
            return (
              <div key={i} style={{ display: "grid", gap: 6, paddingBottom: i < detalle.items.length - 1 ? 12 : 0, borderBottom: i < detalle.items.length - 1 ? "1px solid var(--color-border-tertiary)" : "none" }}>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "start", gap: 8 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "start", gap: 8, minWidth: 0 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", borderRadius: R, fontSize: 12, fontWeight: 700, color: "var(--color-text-primary)", minWidth: 26, height: 22, padding: "0 6px", flexShrink: 0 }}>{it.qty}x</span>
                    <span style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: isMobile ? "clip" : "ellipsis", whiteSpace: isMobile ? "normal" : "nowrap", overflowWrap: "anywhere", lineHeight: 1.4 }}>{displayValue(it.nombre, "Producto")}</span>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)", fontVariantNumeric: "tabular-nums", flexShrink: 0, lineHeight: 1.4, whiteSpace: "nowrap" }}>{formatPrice(it.precio * it.qty)}</span>
                </div>
                {custom.hasCustomizations && (
                  <div style={{ display: "grid", gap: 5, paddingLeft: 34, marginTop: 2 }}>
                    {custom.grupos.map((grp, gIdx) => (
                      <div key={gIdx} style={{ display: "flex", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--color-text-tertiary)",
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                          paddingTop: 3,
                          minWidth: 70,
                          flexShrink: 0,
                        }}>
                          {grp.nombre}:
                        </span>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", flex: 1 }}>
                          {grp.items.map((entry, itIdx) => {
                            const hasExtra = Number(entry.extra || 0) > 0;
                            return (
                              <span
                                key={itIdx}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  fontSize: 12,
                                  fontWeight: hasExtra ? 650 : 500,
                                  color: hasExtra ? "#166534" : "var(--color-text-secondary)",
                                  background: hasExtra ? "#DCFCE7" : "var(--color-background-secondary)",
                                  border: hasExtra ? "1px solid #86EFAC" : "1px solid var(--color-border-tertiary)",
                                  borderRadius: 6,
                                  padding: "2px 8px",
                                  lineHeight: 1.35,
                                }}
                              >
                                <span>{entry.nombre}</span>
                                {hasExtra && (
                                  <span style={{ fontSize: 10.5, fontWeight: 700, color: "#15803D" }}>
                                    (+{formatPrice(entry.extra)})
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {custom.quitados.length > 0 && (
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#DC2626",
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                          paddingTop: 3,
                          minWidth: 70,
                          flexShrink: 0,
                        }}>
                          Sin:
                        </span>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", flex: 1 }}>
                          {custom.quitados.map((q, qIdx) => (
                            <span
                              key={qIdx}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                                fontSize: 12,
                                fontWeight: 650,
                                color: "#991B1B",
                                background: "#FEE2E2",
                                border: "1px solid #FCA5A5",
                                borderRadius: 6,
                                padding: "2px 8px",
                                lineHeight: 1.35,
                              }}
                            >
                              <span aria-hidden="true" style={{ fontSize: 10 }}>✕</span>
                              <span>{q.nombre}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Card Envío / Pago / Total ── */}
        <div style={{ ...PEDIDO_CARD_SECTION, overflow: "hidden" }}>
          <div style={{ display: "grid", gap: 0 }}>
            <div style={{ padding: "10px 14px", display: "grid", gap: 7 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: 1 }}>Resumen</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span style={{ color: "var(--color-text-secondary)" }}>Envio · {displayValue(detalle.envio?.tipo, "-")}</span>
                <span style={{ color: "var(--color-text-primary)", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{detalle.envio.costo === 0 ? "Gratis" : formatPrice(detalle.envio.costo)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span style={{ color: "var(--color-text-secondary)" }}>Metodo de pago</span>
                <span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>{displayValue(detalle.pago?.metodo, "-")}</span>
              </div>
              {getPedidoCuponCodigo(detalle) && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 13, padding: "8px 10px", borderRadius: R, background: "rgba(22,163,74,0.10)", border: "1px solid rgba(22,163,74,0.22)" }}>
                  <span style={{ color: "#166534", fontWeight: 800 }}>Usó un cupón</span>
                  <span style={{ color: "#166534", fontWeight: 900, letterSpacing: 0.4 }}>{getPedidoCuponCodigo(detalle)}</span>
                </div>
              )}
              {(() => {
                const pagoInfo = typeof getPagoEstadoInfo === "function" ? getPagoEstadoInfo(detalle.pago?.estado, detalle.pago?.metodo) : null;
                if (!pagoInfo?.label) return null;
                return (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, alignItems: "center" }}>
                    <span style={{ color: "var(--color-text-secondary)" }}>Estado de pago</span>
                    <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip>
                  </div>
                );
              })()}
              {isTransferenciaPago(detalle.pago) && (() => {
                const recibido = detalle.pago?.comprobanteTransferenciaRecibido === true;
                const at = detalle.pago?.comprobanteTransferenciaAt ? new Date(detalle.pago.comprobanteTransferenciaAt) : null;
                const fecha = at && !Number.isNaN(at.getTime())
                  ? at.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })
                  : "";
                return (
                  <div style={{ display: "grid", gap: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, alignItems: "center" }}>
                      <span style={{ color: "var(--color-text-secondary)" }}>Comprobante</span>
                      <Chip c={recibido ? "green" : "amber"} small>{recibido ? "Recibido" : "Pendiente"}</Chip>
                    </div>
                    {recibido && fecha && (
                      <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", textAlign: "right" }}>Marcado: {fecha}</div>
                    )}
                  </div>
                );
              })()}
              {detalle.pago?.mpPreferenceId && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Referencia MP</span>
                  <span style={{ color: "var(--color-text-primary)", fontVariantNumeric: "tabular-nums" }}>{String(detalle.pago.mpPreferenceId)}</span>
                </div>
              )}
              {Number(detalle.pago?.montoCon) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Paga con</span>
                  <span style={{ color: "var(--color-text-primary)", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{formatPrice(detalle.pago.montoCon)}</span>
                </div>
              )}
              {Number(detalle.pago?.cambio) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Cambio</span>
                  <span style={{ color: "var(--color-text-primary)", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{formatPrice(detalle.pago.cambio)}</span>
                </div>
              )}
              {Number(detalle.pago?.descuentoCupon || 0) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Descuento cupón{getPedidoCuponCodigo(detalle) ? ` ${getPedidoCuponCodigo(detalle)}` : ""}</span>
                  <span style={{ color: "#16A34A", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>- {formatPrice(detalle.pago.descuentoCupon)}</span>
                </div>
              )}
              {Number(detalle.pago?.recargoMonto || 0) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Recargo {detalle.pago?.metodo || "pago"}{detalle.pago?.recargoPorcentaje ? ` (${detalle.pago.recargoPorcentaje}%)` : ""}</span>
                  <span style={{ color: "var(--color-text-primary)", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>+ {formatPrice(detalle.pago.recargoMonto)}</span>
                </div>
              )}
              {Number(detalle.pago?.descuentoMonto || 0) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>Descuento {detalle.pago?.metodo || "pago"}{detalle.pago?.descuentoPorcentaje ? ` (${detalle.pago.descuentoPorcentaje}%)` : ""}</span>
                  <span style={{ color: "#16A34A", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>- {formatPrice(detalle.pago.descuentoMonto)}</span>
                </div>
              )}
            </div>

            {/* Repartidor asignado */}
            {detalle.deliveryUserId && (() => {
              const dev = (deliveryUsers || []).find(u => String(u.id) === String(detalle.deliveryUserId));
              if (!dev) return null;
              return (
                <div style={{ margin: "0 14px 10px", background: "#e0f2f1", border: "1px solid #80cbc4", borderRadius: R, padding: "8px 12px", display: "flex", alignItems: "center", gap: 10 }}>
                  <Avatar siglas={dev.nombre.split(" ").map(n => n[0]).join("").toUpperCase() || "R"} size={26} color="#b2dfdb" textColor="#00695c" />
                  <div style={{ display: "grid", gap: 1 }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: "#00695c", textTransform: "uppercase", letterSpacing: .8 }}>Repartidor asignado</span>
                    <span style={{ fontSize: 14, fontWeight: 600, color: "#004d40" }}>{dev.nombre}</span>
                  </div>
                </div>
              );
            })()}

            {/* Total */}
            <div style={{ borderTop: "1px solid var(--color-border-tertiary)", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .6 }}>Total</span>
              <span style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text-primary)", fontVariantNumeric: "tabular-nums" }}>{formatPrice(detalle.total)}</span>
            </div>
          </div>
        </div>

        <Divider m="0" />
        <div style={{ ...PEDIDO_DETAIL_SECTION, display: "grid", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8 }}>
              Notas internas {(() => { const c = getNotasInternas(detalle).length; return c > 0 ? `(${c})` : ""; })()}
            </div>
            {!(editNotaInterna?.pedidoId === detalle.id && !editNotaInterna?.notaId) && (
              <button type="button" disabled={isPedidoUpdating(detalle)} onClick={() => setEditNotaInterna({ pedidoId: detalle.id, texto: "" })} style={{ background: "none", border: "none", cursor: isPedidoUpdating(detalle) ? "not-allowed" : "pointer", opacity: isPedidoUpdating(detalle) ? 0.58 : 1, fontSize: 12, color: "#3B82F6", fontWeight: 600, fontFamily: "inherit", padding: 0 }}>
                + Nueva nota
              </button>
            )}
          </div>

          {/* ── Formulario nueva nota ── */}
          {editNotaInterna?.pedidoId === detalle.id && !editNotaInterna?.notaId && (
            <div style={{ display: "grid", gap: 6, background: "#EFF6FF", border: "1.5px solid #93C5FD", borderRadius: R, padding: "10px 12px" }}>
              <textarea
                autoFocus
                rows={2}
                value={editNotaInterna.texto}
                onChange={e => setEditNotaInterna(prev => ({ ...prev, texto: e.target.value }))}
                placeholder="Escribí una nota interna... (solo visible para el comercio)"
                style={{ width: "100%", fontSize: 13, padding: "8px 10px", borderRadius: R, border: "1px solid #BFDBFE", background: "#fff", color: "#1e293b", fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }}
                onKeyDown={e => { if (e.key === "Escape") setEditNotaInterna(null); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) guardarNotaInterna(); }}
              />
              <div style={{ display: "flex", gap: 6, fontSize: 11, alignItems: "center" }}>
                <Btn small primary disabled={isPedidoUpdating(detalle)} onClick={guardarNotaInterna}>Agregar</Btn>
                <button type="button" onClick={() => setEditNotaInterna(null)} style={{ background: "none", border: "1px solid #93C5FD", borderRadius: 6, cursor: "pointer", fontSize: 12, color: "#1E40AF", fontWeight: 600, fontFamily: "inherit", padding: "4px 12px" }}>Cancelar</button>
                <span style={{ color: "#64748b", marginLeft: "auto" }}>Ctrl+Enter para guardar</span>
              </div>
            </div>
          )}

          {/* ── Hilo de notas ── */}
          {(() => {
            const notas = getNotasInternas(detalle);
            if (!notas.length) return <div style={{ fontSize: 12.5, color: "var(--color-text-tertiary)", fontStyle: "italic" }}>Sin notas internas para este pedido.</div>;
            return <div style={{ display: "grid", gap: 6 }}>
              {[...notas].reverse().map((nota, ni) => {
                const isEditing = editNotaInterna?.pedidoId === detalle.id && editNotaInterna?.notaId === nota.id;
                const fecha = nota.creadoAt ? new Date(nota.creadoAt) : null;
                const editado = nota.editadoAt ? new Date(nota.editadoAt) : null;
                const formatFecha = (d) => d ? d.toLocaleDateString("es-AR", { day: "2-digit", month: "short" }) + " " + d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : "";
                return <div key={nota.id || ni} style={{ background: "linear-gradient(135deg, #DBEAFE, #EFF6FF)", border: "1px solid #93C5FD", borderRadius: R, padding: "9px 12px", position: "relative" }}>
                  {isEditing ? (
                    <div style={{ display: "grid", gap: 6 }}>
                      <textarea
                        autoFocus
                        rows={2}
                        value={editNotaInterna.texto}
                        onChange={e => setEditNotaInterna(prev => ({ ...prev, texto: e.target.value }))}
                        style={{ width: "100%", fontSize: 13, padding: "7px 9px", borderRadius: R, border: "1px solid #BFDBFE", background: "#fff", color: "#1e293b", fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }}
                        onKeyDown={e => { if (e.key === "Escape") setEditNotaInterna(null); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) guardarNotaInterna(); }}
                      />
                      <div style={{ display: "flex", gap: 6 }}>
                        <Btn small primary disabled={isPedidoUpdating(detalle)} onClick={guardarNotaInterna}>Guardar</Btn>
                        <button type="button" onClick={() => setEditNotaInterna(null)} style={{ background: "none", border: "1px solid #93C5FD", borderRadius: 6, cursor: "pointer", fontSize: 12, color: "#1E40AF", fontWeight: 600, fontFamily: "inherit", padding: "4px 12px" }}>Cancelar</button>
                        <Btn small danger disabled={isPedidoUpdating(detalle)} onClick={() => eliminarNotaInterna(detalle.id, nota.id)}>Eliminar</Btn>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, color: "#1E40AF", lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{nota.texto}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 5 }}>
                        <span style={{ fontSize: 10.5, color: "#60A5FA" }}>
                          {formatFecha(fecha)}{editado ? ` · editado ${formatFecha(editado)}` : ""}
                        </span>
                        <button type="button" disabled={isPedidoUpdating(detalle)} onClick={() => setEditNotaInterna({ pedidoId: detalle.id, notaId: nota.id, texto: nota.texto })} style={{ background: "none", border: "none", cursor: isPedidoUpdating(detalle) ? "not-allowed" : "pointer", opacity: isPedidoUpdating(detalle) ? 0.58 : 1, fontSize: 11, color: "#3B82F6", fontWeight: 600, fontFamily: "inherit", padding: "2px 4px" }}>
                          Editar
                        </button>
                      </div>
                    </>
                  )}
                </div>;
              })}
            </div>;
          })()}
        </div>
        {/* ── Botones utilitarios ── */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Btn full onClick={() => imprimirTicket(detalle)}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Imprimir ticket
            </span>
          </Btn>
          <Btn full secondary onClick={() => {
            const link = `${window.location.origin}/seguimiento/${detalle.id}`;
            navigator.clipboard.writeText(link).then(() => {
              if (typeof notify === "function") notify("Enlace copiado", "success");
            }).catch(() => {
              if (typeof notify === "function") notify("Error al copiar", "error");
            });
          }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Copiar seguimiento
            </span>
          </Btn>
        </div>
        {/* ── Botones de estado ── */}
        {!isClosed(detalle) && (() => {
          const est = ESTADOS.find((e) => e.id === detalle.estado);
          const esTransferencia = isTransferenciaPago(detalle.pago);
          const comprobanteRecibido = detalle.pago?.comprobanteTransferenciaRecibido === true;
          const esManual = detalle?.esPedidoManual === true;
          const bloqueoTomarPedido = detalle?.estado === "pendiente" && !esManual && esTransferencia && !transferenciaComprobanteValidado(detalle?.pago);

          if (isWhatsappPedido(detalle)) {
            return (
              <div style={{ display: "flex", gap: 8, paddingTop: 4, flexWrap: "wrap" }}>
                {detalle.estado === "pendiente" && (
                  <Btn danger full disabled={isPedidoUpdating(detalle)} onClick={() => rechazar(detalle, { onRejected: () => setDetalle(null) })}>
                    Rechazar pedido
                  </Btn>
                )}
                {detalle.estado === "pendiente" ? (
                  <Btn primary full disabled={isPedidoUpdating(detalle)} onClick={async () => {
                    const advanced = await nextEstado(detalle);
                    if (advanced) setDetalle((current) => current ? { ...current, estado: "preparado" } : current);
                  }}>
                    {isPedidoUpdating(detalle) ? "Actualizando..." : "Tomar Pedido"}
                  </Btn>
                ) : (
                  <>
                    <Btn danger full disabled={isPedidoUpdating(detalle) || deletingId === detalle.id} onClick={() => solicitarEliminarPedido(detalle, { onDeleted: () => setDetalle(null) })}>
                      {deletingId === detalle.id ? "Borrando..." : "Borrar pedido"}
                    </Btn>
                    <Btn primary full disabled={isPedidoUpdating(detalle) || deletingId === detalle.id} onClick={async () => {
                      const advanced = await nextEstado(detalle);
                      if (advanced) setDetalle((current) => current ? { ...current, estado: "entregado" } : current);
                    }}>
                      {isPedidoUpdating(detalle) ? "Actualizando..." : "Entregado"}
                    </Btn>
                  </>
                )}
              </div>
            );
          }

          return <div style={{ display: "flex", gap: 8, paddingTop: 4, flexWrap: "wrap" }}>
            {esTransferencia && !esManual && (
              comprobanteRecibido
                ? <Btn full disabled={isPedidoUpdating(detalle)} onClick={() => marcarComprobanteTransferencia(detalle, false)}>Desmarcar comprobante</Btn>
                : <Btn full primary disabled={isPedidoUpdating(detalle)} onClick={() => marcarComprobanteTransferencia(detalle, true)}>Marcar comprobante recibido</Btn>
            )}
            {detalle.estado === "pendiente" && <Btn danger full disabled={isPedidoUpdating(detalle)} onClick={() => rechazar(detalle, { onRejected: () => setDetalle(null) })}>Rechazar pedido</Btn>}
            {est?.next && <Btn primary full disabled={bloqueoTomarPedido || isPedidoUpdating(detalle)} onClick={async () => {
              const advanced = await nextEstado(detalle);
              if (advanced) setDetalle((current) => current ? { ...current, estado: est.next } : current);
            }}>{isPedidoUpdating(detalle) ? "Actualizando..." : est.nextLabel}</Btn>}
          </div>;
        })()}
      </div>
    </Modal>}

    {showInforme && <Modal title={`Informe ${rangoInformeTexto}`} onClose={() => setShowInforme(false)} size={isMobile ? 460 : 680}>
      <div style={{ display: "flex", flexDirection: "column", gap: isMobile ? 8 : 10, minWidth: 0 }}>
        <AppCard sx={{
          borderRadius: BOX_R,
          p: isMobile ? "10px 10px" : "12px 12px",
          border: "1px solid rgba(96, 177, 255, 0.35)",
          background: "linear-gradient(135deg, rgba(29, 158, 117, 0.13), rgba(110, 165, 255, 0.14))",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 11, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 1 }}>Resumen del periodo</div>
              <div style={{ marginTop: 3, fontSize: isMobile ? 26 : 30, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
                {formatPrice(informeMontoFacturado)}
              </div>
              <div style={{ marginTop: 4, fontSize: 12, color: "var(--color-text-secondary)" }}>
                Facturado en {informeCantidadFacturados} pedido{informeCantidadFacturados === 1 ? "" : "s"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: isMobile ? "flex-start" : "flex-end" }}>
              <Chip c="green" small>{informeEntregados} entregados</Chip>
              <Chip c="red" small>{informeRechazados} rechazados</Chip>
              <Chip c="gray" small>Ticket {formatPrice(informeTicketPromedio)}</Chip>
            </div>
          </div>
        </AppCard>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <SecondaryButton small onClick={descargarCSV}>Descargar CSV</SecondaryButton>
          <SecondaryButton small onClick={imprimirInforme}>Imprimir / PDF</SecondaryButton>
        </div>

        <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px" }}>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 6, textTransform: "uppercase", letterSpacing: .8 }}>
            Metricas principales
          </div>
          <div style={{ display: "grid", gap: 6, gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(auto-fit, minmax(130px, 1fr))" }}>
            {[
              { label: "Total", value: informeTotalPedidos, tone: "gray" },
              { label: "Aceptados", value: informeAceptados, tone: "green" },
              { label: "Rechazados", value: informeRechazados, tone: "red" },
              { label: "Delivery", value: informeDelivery, tone: "teal" },
            ].map((item) => (
              <div key={item.label} style={{
                border: "1px solid var(--color-border-secondary)",
                borderRadius: R,
                padding: "8px 8px",
                minHeight: isMobile ? 66 : 70,
                display: "grid",
                alignContent: "space-between",
                gap: 6,
                background: "var(--color-background-secondary)",
              }}>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{item.label}</div>
                <div style={{ fontSize: isMobile ? 23 : 24, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{item.value}</div>
                <div style={{ height: 4, width: 30, borderRadius: 2, background: toneColor(item.tone) }} />
              </div>
            ))}
          </div>
        </AppCard>

        <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8 }}>
            Facturacion por metodo de pago
          </div>
          {informeMontosByPago.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
              No hay pagos facturados en este periodo.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              {informeMontosByPago.map((item) => (
                <div
                  key={item.label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    border: "1px solid var(--color-border-secondary)",
                    borderRadius: R,
                    padding: "8px 10px",
                    background: "var(--color-background-secondary)",
                  }}
                >
                  <div style={{ display: "grid", gap: 2 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{item.label}</div>
                    <div><Chip c="gray" small>{item.cantidad} pedido{item.cantidad === 1 ? "" : "s"}</Chip></div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    {formatPrice(item.monto)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </AppCard>

        <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8 }}>
            Pedidos por tipo de envio
          </div>
          {informeByEnvio.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Sin datos.</div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              {informeByEnvio.map((item) => {
                const pct = informeTotalPedidos > 0 ? Math.round((item.cantidad / informeTotalPedidos) * 100) : 0;
                return (
                  <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, border: "1px solid var(--color-border-secondary)", borderRadius: R, padding: "8px 10px", background: "var(--color-background-secondary)" }}>
                    <div style={{ display: "grid", gap: 2 }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{item.label}</div>
                      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{pct}% del total</div>
                    </div>
                    <Chip c="gray" small>{item.cantidad} pedido{item.cantidad === 1 ? "" : "s"}</Chip>
                  </div>
                );
              })}
            </div>
          )}
        </AppCard>

        <div style={{ display: "grid", gap: 6, gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr" }}>
          <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px", display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8 }}>Comportamiento</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Entregados</span><strong>{informeEntregados}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Ticket promedio</span><strong>{formatPrice(informeTicketPromedio)}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Tasa de rechazo</span><strong>{informeTasaRechazo}%</strong></div>
            {informeRangoHorario && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Horario</span><strong>{informeRangoHorario.desde} – {informeRangoHorario.hasta}</strong></div>}
          </AppCard>
          <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px", display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8 }}>Preferencias</div>
            <div style={{ display: "grid", gap: 3 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Pago mas usado</div>
              <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2, wordBreak: "break-word" }}>{topPago.label || "-"}</div>
              <div>{topPago.count > 0 ? <Chip c="gray" small>{topPago.count} pedidos</Chip> : null}</div>
            </div>
            <Divider m="2px 0 2px" />
            <div style={{ display: "grid", gap: 3 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Envio mas usado</div>
              <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2, wordBreak: "break-word" }}>{topEnvio.label || "-"}</div>
              <div>{topEnvio.count > 0 ? <Chip c="gray" small>{topEnvio.count} pedidos</Chip> : null}</div>
            </div>
          </AppCard>
        </div>

        <AppCard sx={{ borderRadius: BOX_R, p: isMobile ? "10px 10px" : "11px 11px", display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Conversion del periodo</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{informeTasaAceptacion}% aceptacion</div>
          </div>
          <div style={{ height: 8, borderRadius: 2, overflow: "hidden", background: "var(--color-background-tertiary)", display: "flex" }}>
            <div style={{ width: `${informeTasaAceptacion}%`, background: "linear-gradient(90deg, #1D9E75, #56c7a0)" }} />
            <div style={{ width: `${informeTasaRechazo}%`, background: "linear-gradient(90deg, #E24B4A, #ff8f8e)" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--color-text-secondary)" }}>
            <span>Aceptados: {informeAceptados}</span>
            <span>Rechazo: {informeTasaRechazo}%</span>
          </div>
        </AppCard>


      </div>
    </Modal>}
  </div>;
}
