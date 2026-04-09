import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acquireMesaLock,
  fetchMesasPresence,
  fetchMesasState,
  heartbeatMesasPresence,
  releaseMesaLock,
  unregisterMesasPresence,
  upsertMesasState,
} from "../lib/db";

const ESTADOS_MESA = {
  libre: { label: "Libre", color: "#16A34A", bg: "#E8F5E9" },
  ocupada: { label: "Ocupada", color: "#D97706", bg: "#FFFBEA" },
  reservada: { label: "Reservada", color: "#6B7280", bg: "#F3F4F6" },
  sucia: { label: "Sucia", color: "#B45309", bg: "#FEF3C7" },
};

const FORMAS = [
  { id: "cuadrada", label: "Cuadrada" },
  { id: "redonda", label: "Redonda" },
  { id: "rectangular", label: "Rectangular" },
];

const PLANO_WIDTH = 1080;
const PLANO_HEIGHT = 640;
const PLANO_PADDING = 28;
const SNAP_SIZE = 20;
const LARGO_MIN = 1;
const LARGO_MAX = 2.4;
const MESA_LOCK_TTL_MS = 45_000;
const MESA_LOCK_HEARTBEAT_MS = 15_000;
const MESAS_REMOTE_SYNC_MS = 2_500;
const MESAS_PRESENCE_HEARTBEAT_MS = 10_000;
const PAYMENT_METHODS = [
  { id: "efectivo", label: "Efectivo" },
  { id: "transferencia", label: "Transferencia" },
  { id: "tarjeta", label: "Tarjeta" },
  { id: "otro", label: "Otro" },
];

function snapToGrid(value) {
  return Math.round(value / SNAP_SIZE) * SNAP_SIZE;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getMesaRotacion(mesa) {
  return Number(mesa?.rotacion) === 90 ? 90 : 0;
}

function getMesaLargoFactor(mesa) {
  return clamp(Number(mesa?.largoFactor) || 1, LARGO_MIN, LARGO_MAX);
}

function getMesaVisualSize(mesa) {
  const sillas = Number(mesa?.sillas || 4);
  if (mesa?.forma === "redonda") {
    const size = sillas >= 8 ? 104 : sillas >= 6 ? 96 : 88;
    return { width: size, height: size, borderRadius: "50%" };
  }
  if (mesa?.forma === "rectangular") {
    const baseWidth = sillas >= 10 ? 176 : sillas >= 8 ? 160 : sillas >= 6 ? 142 : 124;
    const largoFactor = getMesaLargoFactor(mesa);
    const width = Math.round(baseWidth * largoFactor);
    const height = 82;
    if (getMesaRotacion(mesa) === 90) {
      return { width: height, height: width, borderRadius: 18 };
    }
    return { width, height, borderRadius: 18 };
  }
  const size = sillas >= 8 ? 108 : sillas >= 6 ? 96 : 88;
  return { width: size, height: size, borderRadius: 22 };
}

function isLegacyMesaPosition(mesa) {
  const x = Number(mesa?.x);
  const y = Number(mesa?.y);
  return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 4 && y >= 0 && y <= 20;
}

function getMesaPlanoPosition(mesa) {
  const size = getMesaVisualSize(mesa);
  const maxX = PLANO_WIDTH - size.width - PLANO_PADDING;
  const maxY = PLANO_HEIGHT - size.height - PLANO_PADDING;
  if (isLegacyMesaPosition(mesa)) {
    const legacyX = PLANO_PADDING + (Number(mesa.x) * 156);
    const legacyY = PLANO_PADDING + (Number(mesa.y) * 116);
    return {
      x: clamp(legacyX, PLANO_PADDING, maxX),
      y: clamp(legacyY, PLANO_PADDING, maxY),
    };
  }
  return {
    x: clamp(Number(mesa?.x) || PLANO_PADDING, PLANO_PADDING, maxX),
    y: clamp(Number(mesa?.y) || PLANO_PADDING, PLANO_PADDING, maxY),
  };
}

function tiempoDesde(iso) {
  if (!iso) return "";
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diff < 1) return "recien";
  if (diff < 60) return `${diff} min`;
  return `${Math.floor(diff / 60)}h ${diff % 60}m`;
}

function formatFechaHora(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

function formatDateInputValue(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getHistorialEntryKey(entry) {
  return [
    Number(entry?.mesaId || 0),
    String(entry?.cerradaEn || ""),
    String(entry?.abiertaEn || ""),
    String(entry?.numero || ""),
    Number(entry?.total || 0),
    Number(entry?.totalCobrado ?? entry?.total ?? 0),
    Array.isArray(entry?.items)
      ? entry.items.map((item) => [
          String(item?.nombre || ""),
          Number(item?.qty || 0),
          Number(item?.precio || 0),
          String(item?.cargadoPor || item?.mozo || ""),
          String(item?.cargadoPorUsuario || item?.mozoUsuario || ""),
        ].join("^")).join("~")
      : "",
  ].join("|");
}

function parsePositiveInt(value) {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getDefaultIngredientSelection(item) {
  const ingredientes = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
  const limite = parsePositiveInt(item?.maxIngredientes);
  const minimo = parsePositiveInt(item?.minIngredientes);
  let seleccionados = 0;
  const initial = ingredientes.reduce((acc, ingrediente) => {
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
      return acc;
    }
    acc[ingrediente.id] = false;
    return acc;
  }, {});
  if (minimo && seleccionados < minimo) {
    for (const ingrediente of ingredientes) {
      if (seleccionados >= minimo) break;
      if (initial[ingrediente.id] !== false) continue;
      initial[ingrediente.id] = true;
      seleccionados += 1;
    }
  }
  return initial;
}

function getSelectedIngredientes(item, selectionMap = {}) {
  const ingredientes = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
  return ingredientes
    .filter((ingrediente) => ingrediente?.removable === false || selectionMap[ingrediente.id] !== false)
    .map((ingrediente, index) => ({
      id: ingrediente?.id ?? index + 1,
      nombre: String(ingrediente?.nombre || "").trim(),
      extra: Number(ingrediente?.extra || 0) || 0,
    }))
    .filter((ingrediente) => ingrediente.nombre);
}

function getIngredientesResumen(ingredientes = []) {
  if (!Array.isArray(ingredientes) || ingredientes.length === 0) return "";
  return ingredientes.map((ingrediente) => {
    const extra = Number(ingrediente?.extra || 0);
    return extra > 0
      ? `${ingrediente.nombre} (+$ ${extra.toLocaleString("es-AR")})`
      : ingrediente.nombre;
  }).join(", ");
}

function getItemMergeKey(item) {
  return JSON.stringify({
    sourceItemId: item?.sourceItemId || null,
    nombre: String(item?.nombre || ""),
    precio: Number(item?.precio || 0),
    esTemporario: item?.esTemporario === true,
    observacion: String(item?.observacion || "").trim(),
    cargadoPorUsuario: String(item?.cargadoPorUsuario || ""),
    cargadoPor: String(item?.cargadoPor || ""),
    ingredientes: (item?.ingredientes || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}:${Number(ingrediente?.extra || 0)}`),
  });
}

function getItemCargadoPor(item) {
  return String(item?.cargadoPor || item?.mozo || "").trim();
}

function getItemAuthorMergeKey(item) {
  return JSON.stringify({
    id: Number(item?.id || 0),
    sourceItemId: Number(item?.sourceItemId || 0),
    nombre: String(item?.nombre || "").trim(),
    precio: Number(item?.precio || 0),
    basePrecio: Number(item?.basePrecio ?? item?.precio ?? 0),
    qty: Number(item?.qty || 0),
    esTemporario: item?.esTemporario === true,
    observacion: String(item?.observacion || "").trim(),
    customKey: String(item?.customKey || "").trim(),
    ingredientes: (item?.ingredientes || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}:${Number(ingrediente?.extra || 0)}`),
  });
}

function preserveItemAuthors(nextItems = [], fallbackItems = []) {
  if (!Array.isArray(nextItems) || nextItems.length === 0) return Array.isArray(nextItems) ? nextItems : [];
  const fallbackById = new Map();
  const fallbackByKey = new Map();
  (Array.isArray(fallbackItems) ? fallbackItems : []).forEach((item) => {
    const idKey = Number(item?.id || 0);
    if (idKey > 0 && !fallbackById.has(idKey)) fallbackById.set(idKey, item);
    const mergeKey = getItemAuthorMergeKey(item);
    if (!fallbackByKey.has(mergeKey)) fallbackByKey.set(mergeKey, item);
  });

  return nextItems.map((item) => {
    if (String(item?.cargadoPor || "").trim() || String(item?.cargadoPorUsuario || "").trim()) {
      return item;
    }
    const byId = fallbackById.get(Number(item?.id || 0));
    const byKey = fallbackByKey.get(getItemAuthorMergeKey(item));
    const fallback = byId || byKey;
    if (!fallback) return item;
    return {
      ...item,
      cargadoPor: String(fallback?.cargadoPor || fallback?.mozo || "").trim(),
      cargadoPorUsuario: String(fallback?.cargadoPorUsuario || fallback?.mozoUsuario || "").trim().toLowerCase(),
    };
  });
}

function preserveStateItemAuthors(nextState = {}, fallbackState = {}) {
  const nextCuentas = nextState?.cuentas && typeof nextState.cuentas === "object" ? nextState.cuentas : {};
  const fallbackCuentas = fallbackState?.cuentas && typeof fallbackState.cuentas === "object" ? fallbackState.cuentas : {};
  const cuentas = Object.fromEntries(
    Object.entries(nextCuentas).map(([mesaId, cuenta]) => {
      const fallbackCuenta = fallbackCuentas[mesaId];
      return [
        mesaId,
        {
          ...cuenta,
          items: preserveItemAuthors(cuenta?.items || [], fallbackCuenta?.items || []),
        },
      ];
    }),
  );

  const fallbackHistorialMap = new Map(
    (Array.isArray(fallbackState?.historial) ? fallbackState.historial : []).map((entry) => [getHistorialEntryKey(entry), entry]),
  );
  const historial = (Array.isArray(nextState?.historial) ? nextState.historial : []).map((entry) => {
    const fallbackEntry = fallbackHistorialMap.get(getHistorialEntryKey(entry));
    return {
      ...entry,
      items: preserveItemAuthors(entry?.items || [], fallbackEntry?.items || []),
    };
  });

  return {
    ...nextState,
    cuentas,
    historial,
  };
}

function createEmptyPagoDraft() {
  return {
    descuento: "",
    cierreNota: "",
    pagos: {
      efectivo: "",
      transferencia: "",
      tarjeta: "",
      otro: "",
    },
  };
}

function normalizePagos(pagos = {}) {
  return PAYMENT_METHODS.reduce((acc, method) => {
    acc[method.id] = Number(pagos?.[method.id] || 0) || 0;
    return acc;
  }, {});
}

function getPagosTotal(pagos = {}) {
  return PAYMENT_METHODS.reduce((acc, method) => acc + (Number(pagos?.[method.id] || 0) || 0), 0);
}

function resolveCobroPagosDraft(totalFinal, pagos = {}) {
  const normalized = normalizePagos(pagos);
  const methodsWithAmount = PAYMENT_METHODS.filter((method) => Number(normalized?.[method.id] || 0) > 0);
  if (methodsWithAmount.length === 0) {
    return { ...normalizePagos(), efectivo: totalFinal };
  }
  if (methodsWithAmount.length === 1) {
    return { ...normalizePagos(), [methodsWithAmount[0].id]: totalFinal };
  }
  return normalized;
}

function normalizeMesaLock(lock = {}) {
  const normalized = lock && typeof lock === "object" ? lock : {};
  const ownerKey = String(normalized?.ownerKey || "").trim();
  const ownerTab = String(normalized?.ownerTab || "").trim();
  const ownerLabel = String(normalized?.ownerLabel || "").trim();
  const takenAt = String(normalized?.takenAt || "").trim();
  const expiresAt = String(normalized?.expiresAt || "").trim();
  if (!ownerKey || !ownerTab || !ownerLabel || !takenAt || !expiresAt) return null;
  return { ownerKey, ownerTab, ownerLabel, takenAt, expiresAt };
}

function isMesaLockActive(lock) {
  const normalized = normalizeMesaLock(lock);
  if (!normalized) return false;
  const expiresMs = new Date(normalized.expiresAt).getTime();
  return Number.isFinite(expiresMs) && expiresMs > Date.now();
}

function getMesasLocalKeys(comercioId) {
  if (!comercioId) return { layoutKey: null, cuentasKey: null, historialKey: null };
  return {
    layoutKey: `mesas_layout_${comercioId}`,
    cuentasKey: `mesas_cuentas_${comercioId}`,
    historialKey: `mesas_historial_${comercioId}`,
  };
}

function getMesaTabOwnerId() {
  const fallback = `mesa-tab-${Math.random().toString(36).slice(2, 10)}`;
  if (typeof window === "undefined") return fallback;
  const storageKey = "mesas_tab_owner_v1";
  try {
    const existing = String(window.sessionStorage.getItem(storageKey) || "").trim();
    if (existing) return existing;
    window.sessionStorage.setItem(storageKey, fallback);
  } catch {
    // ignore
  }
  return fallback;
}

function normalizeMesasStatePayload(input = {}) {
  const mesas = Array.isArray(input?.mesas) ? input.mesas : [];
  const cuentas = input?.cuentas && typeof input.cuentas === "object" ? input.cuentas : {};
  const historial = Array.isArray(input?.historial) ? input.historial : [];
  return { mesas, cuentas, historial };
}

function readMesasLocalState(comercioId) {
  if (typeof window === "undefined" || !comercioId) return { mesas: [], cuentas: {}, historial: [] };
  const { layoutKey, cuentasKey, historialKey } = getMesasLocalKeys(comercioId);
  try {
    const mesas = layoutKey ? JSON.parse(window.localStorage.getItem(layoutKey) || "[]") : [];
    const cuentas = cuentasKey ? JSON.parse(window.localStorage.getItem(cuentasKey) || "{}") : {};
    const historial = historialKey ? JSON.parse(window.localStorage.getItem(historialKey) || "[]") : [];
    return normalizeMesasStatePayload({ mesas, cuentas, historial });
  } catch {
    return { mesas: [], cuentas: {}, historial: [] };
  }
}

function writeMesasLocalState(comercioId, state) {
  if (typeof window === "undefined" || !comercioId) return;
  const { layoutKey, cuentasKey, historialKey } = getMesasLocalKeys(comercioId);
  const normalized = normalizeMesasStatePayload(state);
  try {
    if (layoutKey) window.localStorage.setItem(layoutKey, JSON.stringify(normalized.mesas));
    if (cuentasKey) window.localStorage.setItem(cuentasKey, JSON.stringify(normalized.cuentas));
    if (historialKey) window.localStorage.setItem(historialKey, JSON.stringify(normalized.historial));
  } catch {
    // ignore
  }
}

function createMobileMesaSections(esMozo) {
  return {
    info: false,
    items: true,
    menu: false,
    temp: false,
    dividir: false,
  };
}

export default function VistaMesas({ comercio, actor, onBack, onLogout, ui, utils }) {
  const { Btn, Chip, Divider, Field, Modal, notify, S, R } = ui;
  const { normalizeText } = utils;
  const cId = comercio?.id;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const planoRef = useRef(null);
  const dragMesaRef = useRef(null);
  const mesaActivaRef = useRef(null);
  const vistaRef = useRef("mapa");
  const tabOwnerRef = useRef(getMesaTabOwnerId());
  const mesasStateRef = useRef({ mesas: [], cuentas: {}, historial: [] });
  const remoteUpdatedAtRef = useRef("");
  const localDirtyRef = useRef(false);
  const suppressNextSaveRef = useRef(false);
  const remoteSyncInFlightRef = useRef(false);
  const mesasPresenceEnabledRef = useRef(true);
  const actorOwnerKey = useMemo(() => {
    const parts = [actor?.role || "panel", actor?.id ?? actor?.usuario ?? "anon"];
    return parts.join(":");
  }, [actor?.id, actor?.role, actor?.usuario]);
  const actorOwnerLabel = useMemo(() => String(actor?.nombre || actor?.usuario || "Operador").trim() || "Operador", [actor?.nombre, actor?.usuario]);
  const esMozo = actor?.role === "mozo";
  const canEditLayout = !esMozo;
  const canManageHistorial = actor?.role === "comercio" || actor?.role === "superadmin";
  const actorUsuarioKey = useMemo(() => String(actor?.usuario || "").trim().toLowerCase(), [actor?.usuario]);
  const presenceSessionKey = useMemo(() => `${actorOwnerKey}:${tabOwnerRef.current}`, [actorOwnerKey]);

  // Persistencia (DB + cache local)
  const [mesas, setMesas] = useState(() => readMesasLocalState(cId).mesas);
  const [cuentas, setCuentas] = useState(() => readMesasLocalState(cId).cuentas);
  const [historial, setHistorial] = useState(() => readMesasLocalState(cId).historial);
  const [mesasHydrated, setMesasHydrated] = useState(false);
  const [mesasPresence, setMesasPresence] = useState([]);
  const loadWarnedRef = useRef(false);
  const saveWarnedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const persistLoopRunningRef = useRef(false);
  const persistLoopPromiseRef = useRef(null);
  const persistQueuedStateRef = useRef(null);

  useEffect(() => {
    if (!cId) {
      remoteUpdatedAtRef.current = "";
      localDirtyRef.current = false;
      suppressNextSaveRef.current = false;
      mesasPresenceEnabledRef.current = true;
      setMesas([]);
      setCuentas({});
      setHistorial([]);
      setMesasPresence([]);
      setMesasHydrated(false);
      return;
    }

    remoteUpdatedAtRef.current = "";
    localDirtyRef.current = false;
    suppressNextSaveRef.current = false;
    mesasPresenceEnabledRef.current = true;
    const localState = readMesasLocalState(cId);
    setMesas(localState.mesas);
    setCuentas(localState.cuentas);
    setHistorial(localState.historial);
    setMesasPresence([]);
    setMesasHydrated(false);

    let cancelled = false;
    (async () => {
      const { data, error } = await fetchMesasState(cId);
      if (cancelled) return;
      if (error) {
        if (!loadWarnedRef.current && typeof notifyRef.current === "function") {
          notifyRef.current("No se pudo sincronizar mesas con la base. Se usa cache local.", "warning");
          loadWarnedRef.current = true;
        }
        setMesasHydrated(true);
        return;
      }
      if (data == null) {
        setMesasHydrated(true);
        return;
      }

      const nextState = preserveStateItemAuthors(normalizeMesasStatePayload(data || {}), localState);
      remoteUpdatedAtRef.current = String(data?.updatedAt || "").trim();
      suppressNextSaveRef.current = true;
      setMesas(nextState.mesas);
      setCuentas(nextState.cuentas);
      setHistorial(nextState.historial);
      writeMesasLocalState(cId, nextState);
      mesasStateRef.current = nextState;
      loadWarnedRef.current = false;
      setMesasHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [cId]);

  useEffect(() => {
    if (!cId) return;
    const nextState = normalizeMesasStatePayload({ mesas, cuentas, historial });
    mesasStateRef.current = nextState;
    writeMesasLocalState(cId, nextState);
    if (!mesasHydrated) return;
    if (suppressNextSaveRef.current) {
      suppressNextSaveRef.current = false;
      localDirtyRef.current = false;
      return;
    }
    localDirtyRef.current = true;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      persistMesasState(nextState);
    }, 300);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [mesas, cuentas, historial, cId, mesasHydrated]);

  // UI State
  const [vista, setVista] = useState("mapa");
  const [mesaActiva, setMesaActiva] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showTempForm, setShowTempForm] = useState(false);
  const [tempNombre, setTempNombre] = useState("");
  const [tempPrecio, setTempPrecio] = useState("");
  const [busquedaMenu, setBusquedaMenu] = useState("");
  const [catActiva, setCatActiva] = useState(null);
  const [showResumen, setShowResumen] = useState(false);
  const [showDividir, setShowDividir] = useState(false);
  const [mobilePanelTab, setMobilePanelTab] = useState("pedido");
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [mobileSections, setMobileSections] = useState(() => createMobileMesaSections(actor?.role === "mozo"));
  const [nPersonas, setNPersonas] = useState(2);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" ? window.innerWidth >= 980 : false);
  const [mesaEditando, setMesaEditando] = useState(null);
  const [historialDetalleId, setHistorialDetalleId] = useState(null);
  const [historialFechaFiltro, setHistorialFechaFiltro] = useState(() => formatDateInputValue(new Date()));
  const [historialMesaFiltro, setHistorialMesaFiltro] = useState("all");
  const [reservaModalMesaId, setReservaModalMesaId] = useState(null);
  const [reservaDraft, setReservaDraft] = useState({ nombre: "", telefono: "", hora: "", personas: "2", notas: "" });
  const [personalizandoMesaId, setPersonalizandoMesaId] = useState(null);
  const [personalizandoItem, setPersonalizandoItem] = useState(null);
  const [ingredientesDraft, setIngredientesDraft] = useState({});
  const [itemObservacionDraft, setItemObservacionDraft] = useState("");
  const [cobroMesaId, setCobroMesaId] = useState(null);
  const [cobroDraft, setCobroDraft] = useState(() => createEmptyPagoDraft());
  const [moverMesaId, setMoverMesaId] = useState(null);
  const [mesaDestinoMover, setMesaDestinoMover] = useState("");
  const [, setTick] = useState(0);

  useEffect(() => {
    mesaActivaRef.current = mesaActiva;
  }, [mesaActiva]);

  useEffect(() => {
    vistaRef.current = vista;
  }, [vista]);

  useEffect(() => {
    if (esMozo && vista === "editar") {
      setVista("mapa");
    }
  }, [esMozo, vista]);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsDesktop(window.innerWidth >= 980);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Menu del comercio
  const menuActivos = (comercio?.menu || []).filter(i => i.on);
  const cats = [...new Set(menuActivos.map(i => i.cat))];
  const menuFiltrado = menuActivos.filter(item => {
    if (catActiva && item.cat !== catActiva) return false;
    if (!busquedaMenu) return true;
    return normalizeText(`${item.nombre} ${item.descripcion || ""}`).includes(normalizeText(busquedaMenu));
  });

  // Helpers
  const getMesaEstado = (mesa) => mesa.estado || "libre";
  const getMesaLock = (mesaId) => normalizeMesaLock(mesas.find((mesa) => mesa.id === mesaId)?.bloqueo);
  const isMesaLockMine = (lock) => {
    const normalized = normalizeMesaLock(lock);
    if (!normalized) return false;
    return normalized.ownerKey === actorOwnerKey && normalized.ownerTab === tabOwnerRef.current;
  };
  const isMesaLockedByOther = (lock) => isMesaLockActive(lock) && !isMesaLockMine(lock);
  const applyRemoteMesasState = (nextState, options = {}) => {
    const fallbackState = options.fallbackState || mesasStateRef.current;
    const normalized = preserveStateItemAuthors(normalizeMesasStatePayload(nextState || {}), fallbackState || {});
    if (options.updatedAt) {
      remoteUpdatedAtRef.current = String(options.updatedAt || "").trim();
    }
    if (options.suppressSave !== false) {
      suppressNextSaveRef.current = true;
      localDirtyRef.current = false;
    }
    mesasStateRef.current = normalized;
    setMesas(normalized.mesas);
    setCuentas(normalized.cuentas);
    setHistorial(normalized.historial);
    writeMesasLocalState(cId, normalized);
  };

  async function persistMesasState(nextState) {
    if (!cId) return true;
    const normalized = normalizeMesasStatePayload(nextState || {});
    persistQueuedStateRef.current = normalized;
    if (persistLoopRunningRef.current && persistLoopPromiseRef.current) {
      return persistLoopPromiseRef.current;
    }
    persistLoopRunningRef.current = true;
    persistLoopPromiseRef.current = (async () => {
      let success = true;
      while (persistQueuedStateRef.current) {
        const stateToSave = persistQueuedStateRef.current;
        persistQueuedStateRef.current = null;
        const { error } = await upsertMesasState(cId, stateToSave);
        if (error) {
          if (!saveWarnedRef.current && typeof notifyRef.current === "function") {
            notifyRef.current("No se pudo guardar mesas en la base. Reintentando en segundo plano.", "error");
            saveWarnedRef.current = true;
          }
          success = false;
          break;
        }
        if (!persistQueuedStateRef.current) {
          localDirtyRef.current = false;
          saveWarnedRef.current = false;
        }
      }
      persistLoopRunningRef.current = false;
      persistLoopPromiseRef.current = null;
      return success;
    })();
    return persistLoopPromiseRef.current;
  }

  async function persistMesasCriticalState(nextState) {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const normalized = normalizeMesasStatePayload(nextState || {});
    mesasStateRef.current = normalized;
    writeMesasLocalState(cId, normalized);
    localDirtyRef.current = true;
    return persistMesasState(normalized);
  }

  useEffect(() => {
    if (!cId || !mesasHydrated) return undefined;

    const syncRemoteMesas = async (force = false) => {
      if (remoteSyncInFlightRef.current) return;
      if (!force && localDirtyRef.current) return;
      remoteSyncInFlightRef.current = true;
      try {
        const { data, error } = await fetchMesasState(cId);
        if (error || !data) return;

        const nextUpdatedAt = String(data?.updatedAt || "").trim();
        if (!force && nextUpdatedAt && remoteUpdatedAtRef.current && nextUpdatedAt === remoteUpdatedAtRef.current) {
          return;
        }
        if (!force && localDirtyRef.current) return;

        const nextState = normalizeMesasStatePayload(data || {});
        const currentStateJson = JSON.stringify(mesasStateRef.current || {});
        const nextStateJson = JSON.stringify(nextState);
        remoteUpdatedAtRef.current = nextUpdatedAt;
        if (!force && currentStateJson === nextStateJson) return;

        applyRemoteMesasState(nextState, { updatedAt: nextUpdatedAt, suppressSave: true });
      } finally {
        remoteSyncInFlightRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      syncRemoteMesas(false);
    }, MESAS_REMOTE_SYNC_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncRemoteMesas(true);
      }
    };

    window.addEventListener("focus", handleVisibilityChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [cId, mesasHydrated]);

  const syncMesasPresence = useCallback(async (mode = "heartbeat") => {
    if (!cId || !mesasHydrated || !mesasPresenceEnabledRef.current) return;
    const payload = {
      sessionKey: presenceSessionKey,
      view: vistaRef.current,
      mesaActiva: mesaActivaRef.current || null,
    };
    const request =
      mode === "remove"
        ? unregisterMesasPresence(cId, payload)
        : mode === "fetch"
          ? fetchMesasPresence(cId)
          : heartbeatMesasPresence(cId, payload);
    const { data, error } = await request;
    if (error) {
      if (Number(error?.status || 0) === 404) {
        mesasPresenceEnabledRef.current = false;
        setMesasPresence([]);
      }
      return;
    }
    setMesasPresence(Array.isArray(data?.entries) ? data.entries : []);
  }, [cId, mesasHydrated, presenceSessionKey]);

  useEffect(() => {
    if (!cId || !mesasHydrated) return undefined;
    syncMesasPresence("heartbeat");

    const interval = window.setInterval(() => {
      syncMesasPresence("heartbeat");
    }, MESAS_PRESENCE_HEARTBEAT_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncMesasPresence("heartbeat");
      }
    };

    window.addEventListener("focus", handleVisibilityChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (!mesasPresenceEnabledRef.current) return;
      unregisterMesasPresence(cId, {
        sessionKey: presenceSessionKey,
        view: vistaRef.current,
        mesaActiva: mesaActivaRef.current || null,
      });
    };
  }, [cId, mesasHydrated, presenceSessionKey, syncMesasPresence]);

  useEffect(() => {
    if (!cId || !mesasHydrated) return;
    syncMesasPresence("heartbeat");
  }, [cId, mesasHydrated, mesaActiva, vista, syncMesasPresence]);

  const getCuentaTotal = (mesaId) => {
    const cuenta = cuentas[mesaId];
    if (!cuenta?.items?.length) return 0;
    return cuenta.items.reduce((acc, i) => acc + (i.precio * i.qty), 0);
  };

  const getCuentaItems = (mesaId) => cuentas[mesaId]?.items || [];
  const mozosActivos = useMemo(
    () => (mesasPresence || []).filter((entry) => entry?.role === "mozo"),
    [mesasPresence],
  );
  const getPresenceUbicacion = (entry) => {
    const mesaId = Number(entry?.mesaActiva || 0);
    if (mesaId > 0) {
      const mesa = mesas.find((item) => item.id === mesaId);
      return `Mesa ${mesa?.numero || mesaId}`;
    }
    if (entry?.view === "editar") return "Editando layout";
    if (entry?.view === "historial") return "Historial";
    return "Salon";
  };
  const ensureMesaPermission = () => true;
  const getMesaReserva = (mesaId) => mesas.find((mesa) => mesa.id === mesaId)?.reserva || null;
  const getCuentaDefault = (mesaId, overrides = {}) => {
    const reserva = getMesaReserva(mesaId);
    return {
      abiertaEn: new Date().toISOString(),
      items: [],
      cliente: reserva?.nombre || "",
      notas: reserva?.notas || "",
      mozo: esMozo ? actorOwnerLabel : "",
      mozoUsuario: esMozo ? actorUsuarioKey : "",
      pideCuenta: false,
      pagos: normalizePagos(),
      ...overrides,
    };
  };
  const refreshMesaLock = async (mesaId) => {
    if (!cId || !mesaId) return false;
    const { data, error } = await acquireMesaLock(cId, {
      mesaId,
      ownerKey: actorOwnerKey,
      ownerLabel: actorOwnerLabel,
      ownerTab: tabOwnerRef.current,
      ttlMs: MESA_LOCK_TTL_MS,
    });
    if (error) {
      const otherLock = normalizeMesaLock(error?.details?.lock);
      if (otherLock && typeof notify === "function") {
        notify(`Mesa en uso por ${otherLock.ownerLabel}.`, "warning");
      }
      return false;
    }
    if (data?.state) applyRemoteMesasState(data.state, { updatedAt: data?.updatedAt, suppressSave: true });
    return true;
  };
  const unlockMesa = async (mesaId, options = {}) => {
    if (!cId || !mesaId) return;
    const applyState = options.applyState !== false;
    const { data } = await releaseMesaLock(cId, {
      mesaId,
      ownerKey: actorOwnerKey,
      ownerTab: tabOwnerRef.current,
    });
    if (applyState && data?.state) applyRemoteMesasState(data.state, { updatedAt: data?.updatedAt, suppressSave: true });
  };

  const nextId = () => Math.max(0, ...mesas.map(m => m.id)) + 1;
  const nextItemId = (mesaId) => {
    const items = getCuentaItems(mesaId);
    return Math.max(0, ...items.map(i => i.id || 0)) + 1;
  };
  const patchMesa = (id, resolveChanges) => {
    if (!id) return;
    setMesas((prev) => prev.map((mesa) => {
      if (mesa.id !== id) return mesa;
      const changes = typeof resolveChanges === "function" ? resolveChanges(mesa) : resolveChanges;
      if (!changes || typeof changes !== "object") return mesa;
      return { ...mesa, ...changes };
    }));
  };
  const moveMesa = (mesaId, nextX, nextY) => {
    if (!canEditLayout) return;
    patchMesa(mesaId, (mesa) => {
      const size = getMesaVisualSize(mesa);
      const x = clamp(snapToGrid(nextX), PLANO_PADDING, PLANO_WIDTH - size.width - PLANO_PADDING);
      const y = clamp(snapToGrid(nextY), PLANO_PADDING, PLANO_HEIGHT - size.height - PLANO_PADDING);
      if (Number(mesa.x) === x && Number(mesa.y) === y) return null;
      return { x, y };
    });
  };

  useEffect(() => {
    const handlePointerMove = (event) => {
      const drag = dragMesaRef.current;
      if (!drag || !planoRef.current) return;
      const rect = planoRef.current.getBoundingClientRect();
      const scaleX = rect.width > 0 ? PLANO_WIDTH / rect.width : 1;
      const scaleY = rect.height > 0 ? PLANO_HEIGHT / rect.height : 1;
      const nextX = (event.clientX - rect.left) * scaleX - drag.offsetX;
      const nextY = (event.clientY - rect.top) * scaleY - drag.offsetY;
      moveMesa(drag.id, nextX, nextY);
    };
    const stopDragging = () => {
      dragMesaRef.current = null;
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, []);

  // Acciones mesas
  const agregarMesa = () => {
    if (!canEditLayout) return;
    const id = nextId();
    let x = 0;
    let y = 0;
    if (isDesktop) {
      const size = getMesaVisualSize({ forma: "cuadrada", sillas: 4 });
      const stepX = 150;
      const stepY = 120;
      const cols = 6;
      const usedPositions = new Set(
        mesas.map((m) => {
          const pos = getMesaPlanoPosition(m);
          return `${Math.round(pos.x / stepX)},${Math.round(pos.y / stepY)}`;
        })
      );
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < cols; col++) {
          const key = `${col},${row}`;
          if (usedPositions.has(key)) continue;
          x = clamp(snapToGrid(PLANO_PADDING + (col * stepX)), PLANO_PADDING, PLANO_WIDTH - size.width - PLANO_PADDING);
          y = clamp(snapToGrid(PLANO_PADDING + (row * stepY)), PLANO_PADDING, PLANO_HEIGHT - size.height - PLANO_PADDING);
          row = 20;
          break;
        }
      }
    } else {
      const cols = 4;
      const usedPositions = new Set(mesas.map(m => `${m.x},${m.y}`));
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < cols; col++) {
          if (!usedPositions.has(`${col},${row}`)) { x = col; y = row; row = 20; break; }
        }
      }
    }
    setMesas(prev => [...prev, { id, numero: String(id), x, y, sillas: 4, forma: "cuadrada", estado: "libre", rotacion: 0, largoFactor: 1 }]);
    setMesaEditando(id);
  };

  const eliminarMesa = (id) => {
    if (!canEditLayout) return;
    setMesas(prev => prev.filter(m => m.id !== id));
    setCuentas(prev => { const next = { ...prev }; delete next[id]; return next; });
    if (mesaActiva === id) setMesaActiva(null);
  };

  const updateMesaLayout = (id, changes) => {
    if (!canEditLayout) return;
    patchMesa(id, changes);
  };
  const updateMesaOperationalState = (id, changes) => {
    patchMesa(id, changes);
  };
  const startMesaDrag = (mesa, event) => {
    if (!canEditLayout) return;
    if (!isDesktop || vista !== "editar" || !planoRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = planoRef.current.getBoundingClientRect();
    const pos = getMesaPlanoPosition(mesa);
    const scaleX = rect.width > 0 ? PLANO_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? PLANO_HEIGHT / rect.height : 1;
    dragMesaRef.current = {
      id: mesa.id,
      offsetX: ((event.clientX - rect.left) * scaleX) - pos.x,
      offsetY: ((event.clientY - rect.top) * scaleY) - pos.y,
    };
    setMesaEditando(mesa.id);
  };

  const setEstadoMesa = (mesaId, estado) => {
    updateMesaOperationalState(mesaId, { estado });
  };

  // Acciones cuenta
  const abrirMesa = (mesaId, cliente = "") => {
    if (!ensureMesaPermission(mesaId, "abrir esta mesa")) return;
    const reserva = getMesaReserva(mesaId);
    setCuentas(prev => ({
      ...prev,
      [mesaId]: prev[mesaId] || getCuentaDefault(mesaId, {
        cliente: cliente || reserva?.nombre || "",
        notas: reserva?.notas || "",
        mozo: esMozo ? actorOwnerLabel : "",
        mozoUsuario: esMozo ? actorUsuarioKey : "",
      }),
    }));
    updateMesaOperationalState(mesaId, { estado: "ocupada", reserva: null });
    setMesaActiva(mesaId);
  };

  const agregarItemCuenta = (mesaId, item, esTemporario = false) => {
    if (!ensureMesaPermission(mesaId, "cargar productos en esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId] || getCuentaDefault(mesaId);
      const nextItem = {
        id: item.id || nextItemId(mesaId),
        sourceItemId: item.sourceItemId || item.itemId || item.id || null,
        nombre: item.nombre,
        precio: Number(item.precio || 0),
        basePrecio: Number((item.basePrecio ?? item.precio) || 0),
        qty: Math.max(1, Number(item.qty || 1)),
        esTemporario,
        observacion: item.observacion || "",
        customKey: item.customKey || "",
        cargadoPor: String(item.cargadoPor || actorOwnerLabel || "").trim(),
        cargadoPorUsuario: String(item.cargadoPorUsuario || actorUsuarioKey || String(actor?.usuario || "").trim().toLowerCase()).trim().toLowerCase(),
        ingredientes: Array.isArray(item.ingredientes) ? item.ingredientes : [],
      };
      const mergeKey = getItemMergeKey(nextItem);
      const existente = cuenta.items.find(i => getItemMergeKey(i) === mergeKey);
      if (existente) {
        return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.map(i => i === existente ? { ...i, qty: i.qty + nextItem.qty } : i) } };
      }
      return { ...prev, [mesaId]: { ...cuenta, items: [...cuenta.items, nextItem] } };
    });
  };

  const cambiarQtyItem = (mesaId, itemId, delta) => {
    if (!ensureMesaPermission(mesaId, "modificar esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      const items = cuenta.items.map(i => i.id === itemId ? { ...i, qty: Math.max(0, i.qty + delta) } : i).filter(i => i.qty > 0);
      return { ...prev, [mesaId]: { ...cuenta, items } };
    });
  };

  const eliminarItemCuenta = (mesaId, itemId) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.filter(i => i.id !== itemId) } };
    });
  };

  const updateObservacionItem = (mesaId, itemId, observacion) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return {
        ...prev,
        [mesaId]: {
          ...cuenta,
          items: cuenta.items.map((item) => item.id === itemId ? { ...item, observacion } : item),
        },
      };
    });
  };

  const pedirCuenta = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "pedir la cuenta de esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, pideCuenta: true } };
    });
    setShowResumen(true);
  };

  const cerrarMesa = async (mesaId, cierre = {}) => {
    if (!ensureMesaPermission(mesaId, "cerrar esta mesa")) return;
    const currentState = mesasStateRef.current || { mesas: [], cuentas: {}, historial: [] };
    const cuenta = currentState.cuentas?.[mesaId];
    const mesaActual = (currentState.mesas || []).find((mesa) => mesa.id === mesaId);
    let nextHistorial = currentState.historial || [];
    if (cuenta) {
      const pagosNormalizados = normalizePagos(cierre?.pagos);
      const descuento = Math.max(0, Number(cierre?.descuento || 0) || 0);
      const totalMesa = (cuenta.items || []).reduce((acc, item) => acc + (Number(item.precio || 0) * Number(item.qty || 0)), 0);
      const totalCobrado = Number(cierre?.totalCobrado || Math.max(0, totalMesa - descuento) || 0);
      nextHistorial = [{
        mesaId,
        numero: mesaActual?.numero || "?",
        cerradaEn: new Date().toISOString(),
        abiertaEn: cuenta.abiertaEn,
        items: cuenta.items,
        total: totalMesa,
        totalCobrado,
        descuento,
        pagos: pagosNormalizados,
        cliente: cuenta.cliente,
        notas: cuenta.notas || "",
        mozo: cuenta.mozo || "",
        mozoUsuario: cuenta.mozoUsuario || "",
        cierreNota: cierre?.cierreNota || "",
        reserva: mesaActual?.reserva || cuenta?.reserva || null,
      }, ...(currentState.historial || [])].slice(0, 50);
    }
    const nextCuentas = { ...(currentState.cuentas || {}) };
    delete nextCuentas[mesaId];
    const nextMesas = (currentState.mesas || []).map((mesa) => (
      mesa.id === mesaId
        ? { ...mesa, estado: "sucia", reserva: null, bloqueo: null }
        : mesa
    ));
    const nextState = normalizeMesasStatePayload({
      mesas: nextMesas,
      cuentas: nextCuentas,
      historial: nextHistorial,
    });
    setMesas(nextMesas);
    setCuentas(nextCuentas);
    setHistorial(nextHistorial);
    setMesaActiva(null);
    setShowResumen(false);
    setShowDividir(false);
    setCobroMesaId(null);
    setCobroDraft(createEmptyPagoDraft());
    await persistMesasCriticalState(nextState);
    unlockMesa(mesaId, { applyState: false });
    if (typeof notify === "function") notify("Mesa cerrada", "success");
  };

  const cancelarMesa = async (mesaId) => {
    if (!mesaId) return;
    if (!ensureMesaPermission(mesaId, "cancelar esta mesa")) return;
    const currentState = mesasStateRef.current || { mesas: [], cuentas: {}, historial: [] };
    const cuenta = currentState.cuentas?.[mesaId];
    const tieneItems = Array.isArray(cuenta?.items) && cuenta.items.length > 0;
    const mesaNumero = (currentState.mesas || []).find((mesa) => mesa.id === mesaId)?.numero || mesaId;
    const confirmMessage = tieneItems
      ? `Vas a cancelar la mesa ${mesaNumero}. Se borran los items cargados y no se genera historial.`
      : `Vas a cerrar la mesa ${mesaNumero} sin generar historial.`;
    if (typeof window !== "undefined" && !window.confirm(confirmMessage)) return;

    const nextCuentas = { ...(currentState.cuentas || {}) };
    delete nextCuentas[mesaId];
    const nextMesas = (currentState.mesas || []).map((mesa) => (
      mesa.id === mesaId
        ? { ...mesa, estado: "libre", reserva: null, bloqueo: null }
        : mesa
    ));
    const nextState = normalizeMesasStatePayload({
      mesas: nextMesas,
      cuentas: nextCuentas,
      historial: currentState.historial || [],
    });
    setMesas(nextMesas);
    setCuentas(nextCuentas);
    setMesaActiva((prev) => (prev === mesaId ? null : prev));
    setShowResumen(false);
    setShowDividir(false);
    setCobroMesaId(null);
    setCobroDraft(createEmptyPagoDraft());
    await persistMesasCriticalState(nextState);
    unlockMesa(mesaId, { applyState: false });
    if (typeof notify === "function") notify("Mesa cancelada sin ticket ni historial.", "success");
  };

  const handleCambiarEstado = (mesaId, nuevoEstado) => {
    if (!ensureMesaPermission(mesaId, "cambiar el estado de esta mesa")) return;
    if (nuevoEstado === "libre") {
      const cuenta = cuentas[mesaId];
      if (cuenta) {
        const ok = window.confirm("Cambiar a libre va a borrar la cuenta abierta. Continuar?");
        if (!ok) return;
        setCuentas(prev => { const next = { ...prev }; delete next[mesaId]; return next; });
      }
      updateMesaOperationalState(mesaId, { estado: "libre", reserva: null });
      setShowResumen(false);
      setShowDividir(false);
      return;
    }
    if (nuevoEstado === "ocupada") {
      const cuenta = cuentas[mesaId];
      if (!cuenta) {
        setCuentas(prev => ({
          ...prev,
          [mesaId]: getCuentaDefault(mesaId)
        }));
      }
    }
    setEstadoMesa(mesaId, nuevoEstado);
    setShowResumen(false);
    setShowDividir(false);
  };

  const updateNotasCuenta = (mesaId, notas) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, notas } };
    });
  };

  const updateMozoCuenta = (mesaId, mozo) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    if (esMozo) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, mozo, mozoUsuario: "" } };
    });
  };

  const updateClienteCuenta = (mesaId, cliente) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, cliente } };
    });
  };

  const abrirReservaModal = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "gestionar esta mesa")) return;
    const reserva = getMesaReserva(mesaId);
    setReservaDraft({
      nombre: reserva?.nombre || "",
      telefono: reserva?.telefono || "",
      hora: reserva?.hora || "",
      personas: String(reserva?.personas || 2),
      notas: reserva?.notas || "",
    });
    setReservaModalMesaId(mesaId);
  };

  const guardarReservaMesa = () => {
    if (!reservaModalMesaId) return;
    if (!ensureMesaPermission(reservaModalMesaId, "guardar la reserva de esta mesa")) return;
    const nombre = String(reservaDraft.nombre || "").trim();
    const telefono = String(reservaDraft.telefono || "").trim();
    const hora = String(reservaDraft.hora || "").trim();
    const notas = String(reservaDraft.notas || "").trim();
    const personas = Math.max(1, Number(reservaDraft.personas || 2) || 2);
    if (!nombre) {
      if (typeof notify === "function") notify("La reserva necesita al menos un nombre.", "warning");
      return;
    }
    updateMesaOperationalState(reservaModalMesaId, {
      estado: "reservada",
      reserva: { nombre, telefono, hora, personas, notas },
    });
    setReservaModalMesaId(null);
    if (typeof notify === "function") notify("Reserva guardada.", "success");
  };

  const limpiarReservaMesa = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "limpiar la reserva de esta mesa")) return;
    updateMesaOperationalState(mesaId, { reserva: null, estado: cuentas[mesaId] ? "ocupada" : "libre" });
    if (typeof notify === "function") notify("Reserva eliminada.", "success");
  };

  const abrirPersonalizacionMesa = (mesaId, item) => {
    if (!ensureMesaPermission(mesaId, "cargar productos en esta mesa")) return;
    if (!item) return;
    const tieneIngredientes = Array.isArray(item.ingredientes) && item.ingredientes.length > 0;
    if (!tieneIngredientes) {
      agregarItemCuenta(mesaId, {
        id: nextItemId(mesaId),
        sourceItemId: item.id,
        nombre: item.nombre,
        precio: Number(item.precio || 0),
        basePrecio: Number(item.precio || 0),
        qty: 1,
        observacion: "",
        ingredientes: [],
      }, false);
      return;
    }
    setPersonalizandoMesaId(mesaId);
    setPersonalizandoItem(item);
    setIngredientesDraft(getDefaultIngredientSelection(item));
    setItemObservacionDraft("");
  };

  const confirmarPersonalizacionMesa = () => {
    if (!personalizandoMesaId || !personalizandoItem) return;
    if (!ensureMesaPermission(personalizandoMesaId, "cargar productos en esta mesa")) return;
    const minimo = parsePositiveInt(personalizandoItem.minIngredientes);
    const seleccionados = getSelectedIngredientes(personalizandoItem, ingredientesDraft);
    if (minimo && seleccionados.length < minimo) {
      if (typeof notify === "function") notify(`Debes seleccionar al menos ${minimo} ingredientes.`, "warning");
      return;
    }
    const extraTotal = seleccionados.reduce((acc, ingrediente) => acc + (Number(ingrediente.extra || 0) || 0), 0);
    agregarItemCuenta(personalizandoMesaId, {
      id: nextItemId(personalizandoMesaId),
      sourceItemId: personalizandoItem.id,
      nombre: personalizandoItem.nombre,
      precio: Number(personalizandoItem.precio || 0) + extraTotal,
      basePrecio: Number(personalizandoItem.precio || 0),
      qty: 1,
      observacion: itemObservacionDraft.trim(),
      ingredientes: seleccionados,
    }, false);
    setPersonalizandoMesaId(null);
    setPersonalizandoItem(null);
    setIngredientesDraft({});
    setItemObservacionDraft("");
  };

  const abrirCobroMesa = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "cobrar esta mesa")) return;
    const total = getCuentaTotal(mesaId);
    setCobroMesaId(mesaId);
    setCobroDraft({
      descuento: "",
      cierreNota: "",
      pagos: {
        efectivo: String(total),
        transferencia: "",
        tarjeta: "",
        otro: "",
      },
    });
  };

  const confirmarCobroMesa = () => {
    if (!cobroMesaId) return;
    if (!ensureMesaPermission(cobroMesaId, "cobrar esta mesa")) return;
    const totalMesa = getCuentaTotal(cobroMesaId);
    const descuento = Math.max(0, Number(cobroDraft.descuento || 0) || 0);
    const totalFinal = Math.max(0, totalMesa - descuento);
    const pagos = normalizePagos(cobroDraft.pagos);
    const pagosFinales = resolveCobroPagosDraft(totalFinal, pagos);
    const sumaPagos = getPagosTotal(pagosFinales);
    if (Math.abs(sumaPagos - totalFinal) > 0.01) {
      if (typeof notify === "function") notify(`El total de los pagos debe coincidir con el total final de la cuenta. Final: $ ${formatMoney(totalFinal)} | Pagado: $ ${formatMoney(sumaPagos)}`, "warning");
      return;
    }
    cerrarMesa(cobroMesaId, {
      descuento,
      totalCobrado: totalFinal,
      pagos: pagosFinales,
      cierreNota: cobroDraft.cierreNota || "",
    });
  };

  const moverCuentaMesa = async (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    if (!ensureMesaPermission(sourceId, "mover esta mesa")) return;
    if (!ensureMesaPermission(targetId, "mover pedidos a esta mesa")) return;
    const targetMesa = mesas.find((mesa) => mesa.id === targetId);
    if (isMesaLockedByOther(targetMesa?.bloqueo)) {
      if (typeof notify === "function") notify(`Mesa ${targetMesa?.numero || targetId} en uso por ${targetMesa?.bloqueo?.ownerLabel || "otro equipo"}.`, "warning");
      return;
    }
    const targetLocked = await refreshMesaLock(targetId);
    if (!targetLocked) return;
    setCuentas((prev) => {
      const source = prev[sourceId];
      if (!source) return prev;
      const target = prev[targetId] || getCuentaDefault(targetId);
      const mergedItems = [...target.items];
      for (const item of source.items) {
        const mergeKey = getItemMergeKey(item);
        const existing = mergedItems.find((current) => getItemMergeKey(current) === mergeKey);
        if (existing) {
          existing.qty += item.qty;
        } else {
          mergedItems.push({ ...item, id: Math.max(0, ...mergedItems.map((current) => current.id || 0)) + 1 });
        }
      }
      const next = { ...prev };
      next[targetId] = {
        ...target,
        abiertaEn: target.abiertaEn || source.abiertaEn,
        cliente: target.cliente || source.cliente,
        notas: [target.notas, source.notas].filter(Boolean).join(" | "),
        mozo: target.mozo || source.mozo,
        mozoUsuario: target.mozoUsuario || source.mozoUsuario || "",
        pideCuenta: target.pideCuenta || source.pideCuenta,
        items: mergedItems,
      };
      delete next[sourceId];
      return next;
    });
    updateMesaOperationalState(sourceId, { estado: "libre", reserva: null, bloqueo: null });
    updateMesaOperationalState(targetId, {
      estado: "ocupada",
      reserva: null,
      bloqueo: {
        ownerKey: actorOwnerKey,
        ownerLabel: actorOwnerLabel,
        ownerTab: tabOwnerRef.current,
        takenAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + MESA_LOCK_TTL_MS).toISOString(),
      },
    });
    unlockMesa(sourceId, { applyState: false });
    setMesaActiva(targetId);
    setMoverMesaId(null);
    setMesaDestinoMover("");
    if (typeof notify === "function") notify("La cuenta se movio de mesa.", "success");
  };

  const imprimirTicketHistorial = (entry) => {
    if (!entry || !Array.isArray(entry.items) || entry.items.length === 0) return;
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const itemsHtml = entry.items.map((item) => `
      <div class="item">
        <div class="row strong"><span>${esc(item.nombre)}</span><span>x${esc(item.qty)}</span></div>
        <div class="row muted"><span>Unitario</span><span>$ ${formatMoney(item.precio)}</span></div>
        ${item.ingredientes?.length ? `<div class="muted">${esc(getIngredientesResumen(item.ingredientes))}</div>` : ""}
        ${item.observacion ? `<div class="muted">Obs: ${esc(item.observacion)}</div>` : ""}
        ${getItemCargadoPor(item, entry) ? `<div class="muted">Agrego: ${esc(getItemCargadoPor(item, entry))}</div>` : ""}
        ${item.esTemporario ? '<div class="muted">Item temporario</div>' : ""}
      </div>
    `).join("");
    const win = window.open("", "_blank", "width=420,height=760");
    if (!win) {
      if (typeof notify === "function") notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      return;
    }

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Ticket Mesa ${esc(entry.numero)}</title>
    <style>
      @page { size: 80mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body { margin: 0; width: 74mm; font-family: "Courier New", monospace; font-size: 12px; color: #111; }
      .t { text-align: center; }
      .strong { font-weight: 700; }
      .muted { color: #444; }
      .sep { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin-bottom: 8px; }
      .total { font-size: 15px; font-weight: 700; }
    </style>
  </head>
  <body>
    <div class="t strong">${esc(comercio?.nombre || "Comercio")}</div>
    <div class="t strong">TICKET MESA</div>
    <div class="t muted">${esc(formatFechaHora(entry.cerradaEn))}</div>
    <div class="sep"></div>
    <div class="row"><span class="strong">Mesa</span><span>${esc(entry.numero)}</span></div>
    ${entry.cliente ? `<div class="row"><span>Cliente</span><span>${esc(entry.cliente)}</span></div>` : ""}
    ${entry.mozo ? `<div class="row"><span>Mozo</span><span>${esc(entry.mozo)}</span></div>` : ""}
    <div class="row"><span>Apertura</span><span>${esc(formatFechaHora(entry.abiertaEn))}</span></div>
    <div class="row"><span>Cierre</span><span>${esc(formatFechaHora(entry.cerradaEn))}</span></div>
    ${entry.notas ? `<div class="sep"></div><div><span class="strong">Notas:</span> ${esc(entry.notas)}</div>` : ""}
    <div class="sep"></div>
    ${itemsHtml}
    <div class="sep"></div>
    ${Number(entry.descuento || 0) > 0 ? `<div class="row"><span>Descuento</span><span>$ ${formatMoney(entry.descuento)}</span></div>` : ""}
    <div class="row total"><span>TOTAL</span><span>$ ${formatMoney(entry.total)}</span></div>
    ${entry.totalCobrado != null ? `<div class="row"><span>Cobrado</span><span>$ ${formatMoney(entry.totalCobrado)}</span></div>` : ""}
  </body>
</html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  };

  const imprimirPreCuenta = (mesaId) => {
    const mesa = mesas.find((item) => item.id === mesaId);
    const cuenta = cuentas[mesaId];
    const items = getCuentaItems(mesaId);
    if (!mesa || !cuenta || items.length === 0) return;
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const itemsHtml = items.map((item) => `
      <div class="item">
        <div class="row strong"><span>${esc(item.nombre)}</span><span>x${esc(item.qty)}</span></div>
        ${item.ingredientes?.length ? `<div class="muted">${esc(getIngredientesResumen(item.ingredientes))}</div>` : ""}
        ${item.observacion ? `<div class="muted">Obs: ${esc(item.observacion)}</div>` : ""}
        ${getItemCargadoPor(item, cuenta) ? `<div class="muted">Agrego: ${esc(getItemCargadoPor(item, cuenta))}</div>` : ""}
        <div class="row muted"><span>$ ${formatMoney(item.precio)} c/u</span><span>$ ${formatMoney(item.precio * item.qty)}</span></div>
      </div>
    `).join("");
    const ventana = window.open("", "_blank", "width=420,height=760");
    if (!ventana) {
      if (typeof notify === "function") notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      return;
    }
    ventana.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Precuenta Mesa ${esc(mesa.numero)}</title>
    <style>
      @page { size: 80mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body { margin: 0; width: 74mm; font-family: "Courier New", monospace; font-size: 12px; color: #111; }
      .t { text-align: center; }
      .strong { font-weight: 700; }
      .muted { color: #444; }
      .sep { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin-bottom: 8px; }
      .total { font-size: 15px; font-weight: 700; }
    </style>
  </head>
  <body>
    <div class="t strong">${esc(comercio?.nombre || "Comercio")}</div>
    <div class="t strong">PRE-CUENTA</div>
    <div class="t muted">${esc(formatFechaHora(new Date()))}</div>
    <div class="sep"></div>
    <div class="row"><span class="strong">Mesa</span><span>${esc(mesa.numero)}</span></div>
    ${cuenta.cliente ? `<div class="row"><span>Cliente</span><span>${esc(cuenta.cliente)}</span></div>` : ""}
    ${cuenta.mozo ? `<div class="row"><span>Mozo</span><span>${esc(cuenta.mozo)}</span></div>` : ""}
    <div class="sep"></div>
    ${itemsHtml}
    <div class="sep"></div>
    <div class="row total"><span>TOTAL</span><span>$ ${formatMoney(getCuentaTotal(mesaId))}</span></div>
  </body>
</html>`);
    ventana.document.close();
    ventana.focus();
    window.setTimeout(() => {
      ventana.print();
      ventana.close();
    }, 250);
  };

  const exportarHistorialExcel = () => {
    if (typeof window === "undefined") return;
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const rows = historialFiltrado.map((entry) => {
      const items = (entry.items || []).map((item) => {
        const detalles = [item.nombre, `x${item.qty}`];
        const ingredientes = getIngredientesResumen(item.ingredientes || []);
        if (ingredientes) detalles.push(`(${ingredientes})`);
        if (item.observacion) detalles.push(`[Obs: ${item.observacion}]`);
        const cargadoPor = getItemCargadoPor(item, entry);
        if (cargadoPor) detalles.push(`[Agrego: ${cargadoPor}]`);
        return detalles.join(" ");
      }).join(" | ");
      const pagos = PAYMENT_METHODS
        .map((method) => {
          const amount = Number(entry?.pagos?.[method.id] || 0);
          return amount > 0 ? `${method.label}: ${amount}` : null;
        })
        .filter(Boolean)
        .join(" | ");
      return `<tr>
        <td>${esc(entry.numero || entry.mesaId || "")}</td>
        <td>${esc(entry.cliente || "")}</td>
        <td>${esc(entry.mozo || "")}</td>
        <td>${esc(formatFechaHora(entry.abiertaEn))}</td>
        <td>${esc(formatFechaHora(entry.cerradaEn))}</td>
        <td>${esc(items)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number(entry.total || 0)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number(entry.descuento || 0)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number((entry.totalCobrado ?? entry.total) || 0)}</td>
        <td>${esc(pagos)}</td>
        <td>${esc(entry.notas || "")}</td>
      </tr>`;
    }).join("");

    const excelHtml = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta charset="utf-8" />
    <!--[if gte mso 9]><xml>
      <x:ExcelWorkbook>
        <x:ExcelWorksheets>
          <x:ExcelWorksheet>
            <x:Name>Historial Mesas</x:Name>
            <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
          </x:ExcelWorksheet>
        </x:ExcelWorksheets>
      </x:ExcelWorkbook>
    </xml><![endif]-->
    <style>
      body { font-family: Arial, sans-serif; }
      table { border-collapse: collapse; width: 100%; }
      td, th { border: 1px solid #d9d9d9; padding: 6px 8px; vertical-align: top; }
      th { background: #f3f7f5; font-weight: 700; }
      .title { font-size: 18px; font-weight: 800; margin-bottom: 4px; }
      .meta { margin-bottom: 12px; color: #444; }
      .summary td { background: #fafafa; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="title">${esc(comercio?.nombre || "Comercio")} - Historial de mesas</div>
    <div class="meta">
      Fecha filtro: <strong>${esc(historialFechaFiltro || "Todo")}</strong><br/>
      Mesa filtro: <strong>${esc(historialMesaFiltro === "all" ? "Todas" : (historialMesasOptions.find((option) => option.value === historialMesaFiltro)?.label || historialMesaFiltro))}</strong><br/>
      Generado: <strong>${esc(formatFechaHora(new Date()))}</strong>
    </div>
    <table class="summary">
      <tr>
        <td>Mesas cerradas</td>
        <td>${historialFiltrado.length}</td>
        <td>Total facturado</td>
        <td>${formatMoney(historialTotal)}</td>
        <td>Total cobrado</td>
        <td>${formatMoney(historialCobrado)}</td>
        <td>Ticket promedio</td>
        <td>${formatMoney(historialTicketPromedio)}</td>
        <td>Items vendidos</td>
        <td>${historialItemsVendidos}</td>
      </tr>
    </table>
    <br/>
    <table>
      <thead>
        <tr>
          <th>Mesa</th>
          <th>Cliente</th>
          <th>Mozo</th>
          <th>Apertura</th>
          <th>Cierre</th>
          <th>Items</th>
          <th>Total</th>
          <th>Descuento</th>
          <th>Cobrado</th>
          <th>Pagos</th>
          <th>Notas</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </body>
</html>`;

    const blob = new Blob(["\uFEFF" + excelHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `historial-mesas-${historialFechaFiltro || "todo"}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const imprimirCierreHistorial = () => {
    if (typeof window === "undefined") return;
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const win = window.open("", "_blank", "width=760,height=920");
    if (!win) {
      if (typeof notify === "function") notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      return;
    }

    const rows = historialFiltrado.map((entry) => {
      const items = (entry.items || []).map((item) => {
        const ingredientes = getIngredientesResumen(item.ingredientes || []);
        const partes = [`${item.nombre} x${item.qty}`];
        if (ingredientes) partes.push(`(${ingredientes})`);
        if (item.observacion) partes.push(`[Obs: ${item.observacion}]`);
        const cargadoPor = getItemCargadoPor(item, entry);
        if (cargadoPor) partes.push(`[Agrego: ${cargadoPor}]`);
        return partes.join(" ");
      }).join(", ");
      const pagos = PAYMENT_METHODS.map((method) => {
        const amount = Number(entry?.pagos?.[method.id] || 0);
        return amount > 0 ? `${method.label}: $ ${formatMoney(amount)}` : null;
      }).filter(Boolean).join(" | ");
      return `<tr>
        <td>Mesa ${esc(entry.numero || entry.mesaId || "-")}</td>
        <td>${esc(entry.cliente || "-")}</td>
        <td>${esc(entry.mozo || "-")}</td>
        <td>${esc(formatFechaHora(entry.abiertaEn))}</td>
        <td>${esc(formatFechaHora(entry.cerradaEn))}</td>
        <td>${esc(items || "-")}</td>
        <td>${esc(pagos || "-")}</td>
        <td style="text-align:right">$ ${formatMoney(entry.totalCobrado ?? entry.total)}</td>
      </tr>`;
    }).join("");

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Cierre de mesas ${esc(historialFechaFiltro || "completo")}</title>
    <style>
      @page { margin: 15mm; }
      * { box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; color: #111; margin: 0; }
      h1 { font-size: 20px; margin: 0 0 2px; }
      .sub { font-size: 12px; color: #555; margin-bottom: 16px; }
      .hero { border: 1px solid #d8e4e0; padding: 12px 14px; background: #f7fbf9; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 18px; }
      .hero .amount { font-size: 28px; font-weight: 800; }
      .hero .lbl { font-size: 11px; color: #555; margin-top: 2px; }
      .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
      .kpi { border: 1px solid #ddd; padding: 8px 10px; }
      .kpi .val { font-size: 22px; font-weight: 800; line-height: 1; }
      .kpi .lbl { font-size: 11px; color: #666; margin-top: 2px; }
      table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      th { text-align: left; border-bottom: 2px solid #ddd; padding: 6px; font-size: 11px; color: #555; }
      td { padding: 6px; border-bottom: 1px solid #eee; vertical-align: top; }
      .foot { margin-top: 24px; font-size: 10px; color: #999; text-align: center; }
    </style>
  </head>
  <body>
    <h1>${esc(comercio?.nombre || "Comercio")}</h1>
    <div class="sub">Cierre de mesas ${historialFechaFiltro ? `- ${esc(historialFechaFiltro)}` : "- completo"}</div>
    <div class="hero">
      <div>
        <div class="amount">$ ${formatMoney(historialTotal)}</div>
        <div class="lbl">${historialFiltrado.length} mesa${historialFiltrado.length === 1 ? "" : "s"} cerrada${historialFiltrado.length === 1 ? "" : "s"} - Ticket promedio $ ${formatMoney(historialTicketPromedio)}</div>
      </div>
      <div style="text-align:right;font-size:12px;color:#555">
        <div>Items vendidos: <strong>${historialItemsVendidos}</strong></div>
        <div>Cobrado: <strong>$ ${formatMoney(historialCobrado)}</strong></div>
        <div>Filtro mesa: <strong>${esc(historialMesaFiltro === "all" ? "Todas" : (historialMesasOptions.find((option) => option.value === historialMesaFiltro)?.label || historialMesaFiltro))}</strong></div>
      </div>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="val">${historialFiltrado.length}</div><div class="lbl">Mesas cerradas</div></div>
      <div class="kpi"><div class="val">$ ${formatMoney(historialTotal)}</div><div class="lbl">Total cobrado</div></div>
      <div class="kpi"><div class="val">$ ${formatMoney(historialDescuentos)}</div><div class="lbl">Descuentos</div></div>
      <div class="kpi"><div class="val">${historialItemsVendidos}</div><div class="lbl">Items vendidos</div></div>
    </div>
    <table>
      <thead>
        <tr><th>Mesa</th><th>Cliente</th><th>Mozo</th><th>Apertura</th><th>Cierre</th><th>Detalle</th><th>Pagos</th><th style="text-align:right">Cobrado</th></tr>
      </thead>
      <tbody>${rows || "<tr><td colspan='8' style='color:#999'>Sin registros</td></tr>"}</tbody>
    </table>
    <div class="foot">Generado por Gestor de Pedidos - ${esc(new Date().toLocaleString("es-AR"))}</div>
  </body>
</html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 250);
  };

  // Imprimir comanda
  const imprimirComanda = (mesaId) => {
    const mesa = mesas.find(m => m.id === mesaId);
    if (!mesa) return;
    const items = getCuentaItems(mesaId);
    if (!items.length) return;
    const cuenta = cuentas[mesaId];
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const hora = new Date().toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
    const totalItems = items.reduce((acc, item) => acc + Number(item.qty || 0), 0);
    const itemsHtml = items.map((item) => `
      <div class="item">
        <div class="row strong"><span>${esc(item.nombre)}</span><span>x${esc(item.qty)}</span></div>
        <div class="row muted"><span>Unitario</span><span>$ ${formatMoney(item.precio)}</span></div>
        ${item.ingredientes?.length ? `<div class="muted">${esc(getIngredientesResumen(item.ingredientes))}</div>` : ""}
        ${item.observacion ? `<div class="muted">Obs: ${esc(item.observacion)}</div>` : ""}
        ${getItemCargadoPor(item, cuenta) ? `<div class="muted">Agrego: ${esc(getItemCargadoPor(item, cuenta))}</div>` : ""}
        ${item.esTemporario ? '<div class="muted">Item temporario</div>' : ""}
      </div>
    `).join("");

    const w = window.open("", "_blank", "width=420,height=760");
    if (!w) {
      if (typeof notify === "function") {
        notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      }
      return;
    }

    w.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Comanda Mesa ${esc(mesa.numero)}</title>
    <style>
      @page { size: 80mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        width: 74mm;
        font-family: "Courier New", monospace;
        font-size: 12px;
        color: #111;
      }
      .t { text-align: center; }
      .strong { font-weight: 700; }
      .muted { color: #444; }
      .sep { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin-bottom: 8px; }
      .foot { margin-top: 10px; text-align: center; font-size: 11px; }
    </style>
  </head>
  <body>
    <div class="t strong">${esc(comercio?.nombre || "Comercio")}</div>
    <div class="t strong">COMANDA</div>
    <div class="t muted">${esc(hora)}</div>
    <div class="sep"></div>
    <div class="row"><span class="strong">Mesa</span><span>${esc(mesa.numero)}</span></div>
    <div class="row"><span>Items</span><span>${esc(totalItems)}</span></div>
    ${cuenta?.cliente ? `<div class="row"><span>Cliente</span><span>${esc(cuenta.cliente)}</span></div>` : ""}
    ${cuenta?.mozo ? `<div class="row"><span>Mozo</span><span>${esc(cuenta.mozo)}</span></div>` : ""}
    ${cuenta?.notas ? `<div class="sep"></div><div><span class="strong">Notas:</span> ${esc(cuenta.notas)}</div>` : ""}
    <div class="sep"></div>
    ${itemsHtml}
    <div class="sep"></div>
    <div class="foot">Ticket 80mm - Cocina</div>
  </body>
</html>`);
    w.document.close();
    w.focus();
    window.setTimeout(() => {
      w.print();
      w.close();
    }, 250);
  };

  // Stats
  const mesasOcupadas = mesas.filter(m => getMesaEstado(m) === "ocupada").length;
  const mesasLibres = mesas.filter(m => getMesaEstado(m) === "libre").length;
  const mesasSucias = mesas.filter(m => getMesaEstado(m) === "sucia").length;
  const historialHoy = historial.filter(h => {
    const d = new Date(h.cerradaEn);
    const hoy = new Date();
    return d.getDate() === hoy.getDate() && d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
  });
  const totalHoy = historialHoy.reduce((acc, h) => acc + (h.total || 0), 0);
  const historialMesasOptions = useMemo(() => {
    const map = new Map();
    historial.forEach((entry) => {
      const key = String(entry?.mesaId || entry?.numero || "");
      if (!key) return;
      if (!map.has(key)) map.set(key, String(entry?.numero || entry?.mesaId || key));
    });
    return [...map.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => String(a.label).localeCompare(String(b.label), "es", { numeric: true }));
  }, [historial]);
  const historialFiltrado = useMemo(() => {
    return historial.filter((entry) => {
      const matchFecha = !historialFechaFiltro || formatDateInputValue(entry?.cerradaEn) === historialFechaFiltro;
      const matchMesa = historialMesaFiltro === "all" || String(entry?.mesaId || entry?.numero || "") === historialMesaFiltro;
      return matchFecha && matchMesa;
    });
  }, [historial, historialFechaFiltro, historialMesaFiltro]);
  const historialTotal = historialFiltrado.reduce((acc, entry) => acc + Number(entry?.total || 0), 0);
  const historialCobrado = historialFiltrado.reduce((acc, entry) => acc + Number((entry?.totalCobrado ?? entry?.total) || 0), 0);
  const historialDescuentos = historialFiltrado.reduce((acc, entry) => acc + Number(entry?.descuento || 0), 0);
  const historialItemsVendidos = historialFiltrado.reduce((acc, entry) => acc + (entry?.items || []).reduce((sum, item) => sum + Number(item?.qty || 0), 0), 0);
  const historialTicketPromedio = historialFiltrado.length ? Math.round(historialTotal / historialFiltrado.length) : 0;
  const historialPagosResumen = useMemo(() => PAYMENT_METHODS.reduce((acc, method) => {
    acc[method.id] = historialFiltrado.reduce((sum, entry) => sum + Number(entry?.pagos?.[method.id] || 0), 0);
    return acc;
  }, {}), [historialFiltrado]);

  // Render
  const mesaActivaObj = mesas.find(m => m.id === mesaActiva);
  const mesaEditandoObj = mesas.find(m => m.id === mesaEditando) || mesas[0] || null;
  const cuentaActiva = mesaActiva ? cuentas[mesaActiva] : null;
  const formatMoney = (v) => Number(v || 0).toLocaleString("es-AR");
  const personalizacionLimite = parsePositiveInt(personalizandoItem?.maxIngredientes);
  const personalizacionMinimo = parsePositiveInt(personalizandoItem?.minIngredientes);
  const seleccionadosPersonalizacion = personalizandoItem
    ? (personalizandoItem.ingredientes || []).reduce((acc, ingrediente) => acc + ((ingrediente?.removable === false || ingredientesDraft[ingrediente.id] !== false) ? 1 : 0), 0)
    : 0;
  const personalizacionExtraTotal = getSelectedIngredientes(personalizandoItem, ingredientesDraft).reduce((acc, ingrediente) => acc + Number(ingrediente.extra || 0), 0);
  const cobroTotalMesa = cobroMesaId ? getCuentaTotal(cobroMesaId) : 0;
  const cobroDescuento = Math.max(0, Number(cobroDraft.descuento || 0) || 0);
  const cobroTotalFinal = Math.max(0, cobroTotalMesa - cobroDescuento);
  const cobroPagosNormalizados = normalizePagos(cobroDraft.pagos);
  const cobroPagado = getPagosTotal(cobroPagosNormalizados);
  const mesasDestinoMover = mesas.filter((mesa) => mesa.id !== moverMesaId);
  const pageWidth = isDesktop ? 1180 : 600;
  const mobileStatGridStyle = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginBottom: 16 };
  const mobileActionGridStyle = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 };
  const mobileSectionCardStyle = {
    ...S.card,
    padding: "14px 14px 12px",
    borderRadius: 18,
    border: "1px solid var(--color-border-tertiary)",
    background: "var(--color-background-primary)",
  };
  const resetMobileSections = useCallback((overrides = {}) => {
    const base = createMobileMesaSections(esMozo);
    setMobileSections({ ...base, ...overrides });
  }, [esMozo]);
  const toggleMobileSection = useCallback((key) => {
    setMobileSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  const renderMobilePanelSection = useCallback((key, title, subtitle, children, options = {}) => {
    const isOpen = mobileSections[key];
    const { count, tone = "var(--color-text-primary)", hidden = false } = options;
    if (hidden) return null;

    return (
      <div
        style={{
          ...mobileSectionCardStyle,
          padding: 0,
          overflow: "hidden",
        }}
      >
        <button
          type="button"
          onClick={() => toggleMobileSection(key)}
          style={{
            width: "100%",
            border: "none",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            padding: "14px 14px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            textAlign: "left",
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 800, color: tone }}>{title}</span>
              {count ? (
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--color-text-secondary)", background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", borderRadius: 999, padding: "2px 8px" }}>
                  {count}
                </span>
              ) : null}
            </div>
            {subtitle ? <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>{subtitle}</div> : null}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-text-secondary)", flexShrink: 0 }}>
            {isOpen ? "Ocultar" : "Ver"}
          </div>
        </button>
        {isOpen ? <div style={{ borderTop: "1px solid var(--color-border-tertiary)", padding: "12px 14px 14px" }}>{children}</div> : null}
      </div>
    );
  }, [mobileSectionCardStyle, mobileSections, toggleMobileSection]);
  const mozosActivosCard = (
    <div style={{ ...S.card, padding: "12px 14px", marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: mozosActivos.length ? 10 : 0 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Mozos activos</div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
            {mozosActivos.length ? "Quienes estan trabajando ahora en salon." : "No hay mozos trabajando en mesas en este momento."}
          </div>
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)" }}>
          {mozosActivos.length} conectado{mozosActivos.length === 1 ? "" : "s"}
        </div>
      </div>
      {mozosActivos.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {mozosActivos.map((entry) => {
            const isSelf = entry?.usuario && entry.usuario === actorUsuarioKey;
            return (
              <div
                key={entry.sessionKey}
                style={{
                  padding: "8px 10px",
                  borderRadius: 14,
                  border: isSelf ? "1px solid rgba(22,163,74,0.35)" : "1px solid var(--color-border-tertiary)",
                  background: isSelf ? "rgba(22,163,74,0.08)" : "var(--color-background-secondary)",
                  minWidth: 160,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>{entry.nombre || entry.usuario || "Mozo"}</div>
                <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>{getPresenceUbicacion(entry)}</div>
                <div style={{ fontSize: 10, color: "var(--color-text-tertiary)", marginTop: 4 }}>Activo {tiempoDesde(entry.lastSeenAt)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
  const closeMesaPanel = async () => {
    const mesaActual = mesaActiva;
    setMesaActiva(null);
    setShowMenu(false);
    setShowTempForm(false);
    setShowResumen(false);
    setShowDividir(false);
    setCobroMesaId(null);
    setMoverMesaId(null);
    setBusquedaMenu("");
    setCatActiva(null);
    setMobilePanelTab("pedido");
    setMobileActionsOpen(false);
    resetMobileSections();
    if (mesaActual) {
      await unlockMesa(mesaActual);
    }
  };
  const eliminarHistorialEntry = (entry) => {
    if (!canManageHistorial) return;
    const targetKey = getHistorialEntryKey(entry);
    const confirmMessage = `Vas a eliminar del historial la mesa ${entry?.numero || entry?.mesaId || "?"} cerrada el ${formatFechaHora(entry?.cerradaEn)}.`;
    if (typeof window !== "undefined" && !window.confirm(confirmMessage)) return;
    setHistorial((prev) => {
      let removed = false;
      const next = prev.filter((item) => {
        if (removed) return true;
        const itemKey = getHistorialEntryKey(item);
        if (itemKey !== targetKey) return true;
        removed = true;
        return false;
      });
      return removed ? next : prev;
    });
    if (historialDetalleId === targetKey) {
      setHistorialDetalleId(null);
    }
    if (typeof notify === "function") {
      notify("Item eliminado del historial.", "success");
    }
  };
  const openMesaPanel = async (mesaId) => {
    if (!mesaId) return;
    if (!ensureMesaPermission(mesaId, "abrir esta mesa")) return;
    if (mesaActiva && mesaActiva !== mesaId) {
      setMesaActiva(null);
      await unlockMesa(mesaActiva);
    }
    const locked = await refreshMesaLock(mesaId);
    if (!locked) return;
    setMesaActiva(mesaId);
    setShowMenu(false);
    setShowResumen(false);
    setShowDividir(false);
    setShowTempForm(false);
    setCobroMesaId(null);
    setMoverMesaId(null);
    setBusquedaMenu("");
    setCatActiva(null);
    setMobilePanelTab("pedido");
    setMobileActionsOpen(false);
    resetMobileSections();
    if (!isDesktop) setShowMenu(false);
  };

  useEffect(() => {
    if (!mesaEditandoObj && mesaEditando != null) {
      setMesaEditando(null);
      return;
    }
    if (mesaEditandoObj && mesaEditando == null) {
      setMesaEditando(mesaEditandoObj.id);
    }
  }, [mesaEditandoObj, mesaEditando]);

  useEffect(() => {
    setHistorialDetalleId(null);
  }, [historialFechaFiltro, historialMesaFiltro, vista]);

  useEffect(() => {
    if (!mesaActiva) return undefined;
    const interval = window.setInterval(() => {
      refreshMesaLock(mesaActiva).then((ok) => {
        if (!ok) {
          setMesaActiva(null);
          setShowResumen(false);
          setShowDividir(false);
          setCobroMesaId(null);
          setMoverMesaId(null);
        }
      });
    }, MESA_LOCK_HEARTBEAT_MS);
    return () => window.clearInterval(interval);
  }, [mesaActiva, actorOwnerKey, actorOwnerLabel, cId]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleBeforeUnload = () => {
      const mesaId = mesaActiva;
      if (!mesaId || !cId) return;
      try {
        navigator.sendBeacon?.(
          `${String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "")}/api/mesas/${cId}/unlock`,
          new Blob([JSON.stringify({ mesaId, ownerKey: actorOwnerKey, ownerTab: tabOwnerRef.current })], { type: "application/json" }),
        );
      } catch {
        // ignore
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [mesaActiva, cId, actorOwnerKey]);

  useEffect(() => () => {
    const mesaId = mesaActivaRef.current;
    if (!mesaId || !cId) return;
    releaseMesaLock(cId, {
      mesaId,
      ownerKey: actorOwnerKey,
      ownerTab: tabOwnerRef.current,
    });
  }, [cId, actorOwnerKey]);

  const overlays = <>
    {reservaModalMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 160, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(520px, 100%)", padding: "18px 20px", display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Reserva de mesa</div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Guarda nombre, telefono y hora para el salon.</div>
          </div>
          <button onClick={() => setReservaModalMesaId(null)} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1fr" : "1fr", gap: 10 }}>
          <input value={reservaDraft.nombre} onChange={(e) => setReservaDraft((prev) => ({ ...prev, nombre: e.target.value }))} placeholder="Nombre" />
          <input value={reservaDraft.telefono} onChange={(e) => setReservaDraft((prev) => ({ ...prev, telefono: e.target.value }))} placeholder="Telefono" />
          <input value={reservaDraft.hora} onChange={(e) => setReservaDraft((prev) => ({ ...prev, hora: e.target.value }))} placeholder="Hora (ej: 21:30)" />
          <input type="number" min="1" value={reservaDraft.personas} onChange={(e) => setReservaDraft((prev) => ({ ...prev, personas: e.target.value }))} placeholder="Personas" />
        </div>
        <textarea value={reservaDraft.notas} onChange={(e) => setReservaDraft((prev) => ({ ...prev, notas: e.target.value }))} placeholder="Notas de reserva" rows={3} style={{ width: "100%", boxSizing: "border-box", resize: "vertical" }} />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn small onClick={() => setReservaModalMesaId(null)}>Cancelar</Btn>
          <Btn small primary onClick={guardarReservaMesa}>Guardar reserva</Btn>
        </div>
      </div>
    </div>}

    {personalizandoMesaId && personalizandoItem && <div style={{ position: "fixed", inset: 0, zIndex: 170, background: "rgba(0,0,0,.44)", display: "flex", alignItems: isDesktop ? "center" : "flex-end", justifyContent: "center", padding: isDesktop ? 24 : 0 }}>
      <div style={{ background: "var(--color-background-primary)", width: isDesktop ? "min(560px, 100%)" : "100%", maxHeight: isDesktop ? "min(760px, 90vh)" : "84vh", borderRadius: isDesktop ? 24 : "20px 20px 0 0", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid var(--color-border-tertiary)", display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{personalizandoItem.nombre}</div>
            {personalizandoItem.descripcion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>{personalizandoItem.descripcion}</div>}
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>
              Base $ {formatMoney(personalizandoItem.precio)}{personalizacionExtraTotal > 0 ? ` + extras $ ${formatMoney(personalizacionExtraTotal)}` : ""}
            </div>
          </div>
          <button onClick={() => { setPersonalizandoMesaId(null); setPersonalizandoItem(null); }} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        <div style={{ padding: "16px 20px", overflowY: "auto", display: "grid", gap: 12 }}>
          {!!(personalizacionMinimo || personalizacionLimite) && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
            {personalizacionMinimo ? `Minimo ${personalizacionMinimo}` : "Sin minimo"}{personalizacionLimite ? ` - Maximo ${personalizacionLimite}` : ""}{personalizacionLimite ? ` (${seleccionadosPersonalizacion}/${personalizacionLimite})` : ""}
          </div>}
          {(personalizandoItem.ingredientes || []).map((ingrediente, index) => {
            const seleccionado = ingrediente?.removable === false || ingredientesDraft[ingrediente.id] !== false;
            const limiteAlcanzado = personalizacionLimite && seleccionadosPersonalizacion >= personalizacionLimite;
            const bloqueado = ingrediente?.removable === false || (!seleccionado && limiteAlcanzado);
            return <label key={ingrediente.id || index} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: index < (personalizandoItem.ingredientes.length - 1) ? "1px solid var(--color-border-tertiary)" : "none", cursor: bloqueado ? "default" : "pointer" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <input
                  type="checkbox"
                  checked={seleccionado}
                  disabled={bloqueado}
                  onChange={() => {
                    if (ingrediente?.removable === false) return;
                    setIngredientesDraft((prev) => {
                      const estabaSeleccionado = prev[ingrediente.id] !== false;
                      if (estabaSeleccionado) return { ...prev, [ingrediente.id]: false };
                      const seleccionadosPrev = (personalizandoItem.ingredientes || []).reduce((acc, current) => acc + ((current?.removable === false || prev[current.id] !== false) ? 1 : 0), 0);
                      if (personalizacionLimite && seleccionadosPrev >= personalizacionLimite) return prev;
                      return { ...prev, [ingrediente.id]: true };
                    });
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{ingrediente.nombre}</div>
                  {Number(ingrediente.extra || 0) > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Extra $ {formatMoney(ingrediente.extra)}</div>}
                </div>
              </div>
              {ingrediente?.removable === false && <Chip c="amber" small>oblig.</Chip>}
            </label>;
          })}
          <textarea value={itemObservacionDraft} onChange={(e) => setItemObservacionDraft(e.target.value)} placeholder="Observacion por item" rows={3} style={{ width: "100%", boxSizing: "border-box", resize: "vertical" }} />
        </div>
        <div style={{ padding: "14px 20px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
          <Btn small full primary disabled={Boolean(personalizacionMinimo && seleccionadosPersonalizacion < personalizacionMinimo)} onClick={confirmarPersonalizacionMesa}>
            Agregar $ {formatMoney(Number(personalizandoItem.precio || 0) + personalizacionExtraTotal)}
          </Btn>
        </div>
      </div>
    </div>}

    {moverMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 180, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(480px, 100%)", padding: "18px 20px", display: "grid", gap: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Mover pedido de mesa</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Si la mesa destino ya tiene cuenta abierta, se fusionan los items.</div>
        <select value={mesaDestinoMover} onChange={(e) => setMesaDestinoMover(e.target.value)} style={{ width: "100%", boxSizing: "border-box" }}>
          <option value="">Selecciona una mesa</option>
          {mesasDestinoMover
            .filter((mesa) => !isMesaLockedByOther(mesa?.bloqueo))
            .map((mesa) => <option key={mesa.id} value={mesa.id}>Mesa {mesa.numero} - {ESTADOS_MESA[getMesaEstado(mesa)]?.label || "Libre"}</option>)}
        </select>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn small onClick={() => { setMoverMesaId(null); setMesaDestinoMover(""); }}>Cancelar</Btn>
          <Btn small primary disabled={!mesaDestinoMover} onClick={() => moverCuentaMesa(moverMesaId, Number(mesaDestinoMover))}>Mover ahora</Btn>
        </div>
      </div>
    </div>}

    {cobroMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 190, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(640px, 100%)", padding: "18px 20px", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Cobro y cierre</div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Registra el medio de pago antes de cerrar la mesa.</div>
          </div>
          <button onClick={() => setCobroMesaId(null)} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Total mesa</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroTotalMesa)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Descuento</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroDescuento)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Total final</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroTotalFinal)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Pagado</div><div style={{ fontSize: 18, fontWeight: 800, color: Math.abs(cobroPagado - cobroTotalFinal) <= 0.01 ? "#16A34A" : "var(--color-text-primary)" }}>$ {formatMoney(cobroPagado)}</div></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "110px minmax(0, 1fr) auto" : "1fr", gap: 10, alignItems: "end" }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Descuento</div>
            <input type="number" min="0" value={cobroDraft.descuento} onChange={(e) => setCobroDraft((prev) => ({ ...prev, descuento: e.target.value }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <div>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Nota de cierre</div>
            <input value={cobroDraft.cierreNota} onChange={(e) => setCobroDraft((prev) => ({ ...prev, cierreNota: e.target.value }))} placeholder="Observacion de caja" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <Btn small onClick={() => setCobroDraft((prev) => ({ ...prev, pagos: { efectivo: String(cobroTotalFinal), transferencia: "", tarjeta: "", otro: "" } }))}>Todo efectivo</Btn>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {PAYMENT_METHODS.map((method) => <div key={method.id}>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>{method.label}</div>
            <input type="number" min="0" value={cobroDraft.pagos[method.id]} onChange={(e) => setCobroDraft((prev) => ({ ...prev, pagos: { ...prev.pagos, [method.id]: e.target.value } }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>)}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn small onClick={() => setCobroMesaId(null)}>Cancelar</Btn>
          <Btn small danger onClick={() => cancelarMesa(cobroMesaId)}>Anular mesa</Btn>
          <Btn small primary onClick={confirmarCobroMesa}>Cobrar y cerrar</Btn>
        </div>
      </div>
    </div>}
  </>;

  if (vista === "editar" && isDesktop && canEditLayout) return <>{overlays}<div style={{ maxWidth: pageWidth, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Editar layout</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Arrastra las mesas para acomodarlas como estan en el local. El plano ahora ajusta a grilla.</div>
      </div>
      <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
    </div>
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>Sin mesas</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>Agrega tu primera mesa para empezar.</div>
        </div>
      : <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
          <div style={{ ...S.card, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Plano del salon</div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Selecciona y arrastra mesas para ubicarlas fisicamente. Snap: {SNAP_SIZE}px.</div>
              </div>
              <Chip c="gray">{mesas.length} mesas</Chip>
            </div>
            <div
              ref={planoRef}
              style={{
                position: "relative",
                width: "100%",
                aspectRatio: `${PLANO_WIDTH} / ${PLANO_HEIGHT}`,
                overflow: "hidden",
                borderRadius: 26,
                border: "1px solid var(--color-border-tertiary)",
                background: [
                  "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.06), transparent 18%)",
                  "radial-gradient(circle at 85% 30%, rgba(255,255,255,0.04), transparent 16%)",
                  "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.04))",
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 90px)",
                  "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 90px)",
                  "linear-gradient(135deg, #171717, #232323)"
                ].join(", "),
              }}
            >
              <div style={{ position: "absolute", left: 24, top: 18, fontSize: 11, letterSpacing: 1.1, color: "rgba(255,255,255,0.5)", textTransform: "uppercase" }}>Ingreso</div>
              <div style={{ position: "absolute", left: 24, bottom: 18, fontSize: 11, letterSpacing: 1.1, color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Barra / Caja</div>
              {mesas.map((m) => {
                const estado = ESTADOS_MESA[getMesaEstado(m)] || ESTADOS_MESA.libre;
                const size = getMesaVisualSize(m);
                const pos = getMesaPlanoPosition(m);
                const selected = mesaEditando === m.id;
                return <div
                  key={m.id}
                  onPointerDown={(event) => startMesaDrag(m, event)}
                  onClick={() => setMesaEditando(m.id)}
                  style={{
                    position: "absolute",
                    left: `${(pos.x / PLANO_WIDTH) * 100}%`,
                    top: `${(pos.y / PLANO_HEIGHT) * 100}%`,
                    width: `${(size.width / PLANO_WIDTH) * 100}%`,
                    height: `${(size.height / PLANO_HEIGHT) * 100}%`,
                    borderRadius: size.borderRadius,
                    transform: selected ? "scale(1.03)" : "scale(1)",
                    transition: dragMesaRef.current?.id === m.id ? "none" : "transform 0.12s ease, box-shadow 0.12s ease",
                    background: `linear-gradient(180deg, ${estado.bg}, rgba(255,255,255,0.94))`,
                    border: `2px solid ${selected ? "#F59E0B" : estado.color}`,
                    boxShadow: selected ? "0 16px 30px rgba(0,0,0,0.22)" : "0 10px 22px rgba(0,0,0,0.16)",
                    color: estado.color,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    cursor: "grab",
                    userSelect: "none",
                  }}
                >
                  <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{m.numero}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.7 }}>{m.sillas} sillas</div>
                </div>;
              })}
            </div>
          </div>
          <div style={{ display: "grid", gap: 12 }}>
            {mesaEditandoObj && <div style={{ ...S.card, padding: "16px" }}>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 10 }}>Mesa seleccionada</div>
              <div style={{ display: "grid", gap: 10 }}>
                <Field label="Numero">
                  <input value={mesaEditandoObj.numero} onChange={e => updateMesaLayout(mesaEditandoObj.id, { numero: e.target.value })} placeholder="N" style={{ width: "100%", boxSizing: "border-box", textAlign: "center", fontWeight: 600 }} />
                </Field>
                <Field label="Sillas">
                  <select value={mesaEditandoObj.sillas} onChange={e => updateMesaLayout(mesaEditandoObj.id, { sillas: Number(e.target.value) })} style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}>
                    {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
                  </select>
                </Field>
                <Field label="Forma">
                  <select value={mesaEditandoObj.forma} onChange={e => updateMesaLayout(mesaEditandoObj.id, { forma: e.target.value })} style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}>
                    {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </Field>
                <Field label="Orientacion">
                  <select
                    value={String(getMesaRotacion(mesaEditandoObj))}
                    onChange={e => updateMesaLayout(mesaEditandoObj.id, { rotacion: Number(e.target.value) })}
                    disabled={mesaEditandoObj.forma !== "rectangular"}
                    style={{ width: "100%", boxSizing: "border-box", fontSize: 13, opacity: mesaEditandoObj.forma === "rectangular" ? 1 : 0.6 }}
                  >
                    <option value="0">Horizontal</option>
                    <option value="90">Vertical</option>
                  </select>
                </Field>
                <Field label="Largo">
                  <div style={{ display: "grid", gap: 6, opacity: mesaEditandoObj.forma === "rectangular" ? 1 : 0.6 }}>
                    <input
                      type="range"
                      min={LARGO_MIN}
                      max={LARGO_MAX}
                      step="0.1"
                      value={getMesaLargoFactor(mesaEditandoObj)}
                      disabled={mesaEditandoObj.forma !== "rectangular"}
                      onChange={e => updateMesaLayout(mesaEditandoObj.id, { largoFactor: Number(e.target.value) })}
                    />
                    <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                      {mesaEditandoObj.forma === "rectangular"
                        ? `${Math.round(getMesaLargoFactor(mesaEditandoObj) * 100)}% del largo base`
                        : "Disponible solo para mesas rectangulares"}
                    </div>
                  </div>
                </Field>
                <Field label="Posicion">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaEditandoObj).x)} onChange={e => moveMesa(mesaEditandoObj.id, Number(e.target.value || 0), getMesaPlanoPosition(mesaEditandoObj).y)} />
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaEditandoObj).y)} onChange={e => moveMesa(mesaEditandoObj.id, getMesaPlanoPosition(mesaEditandoObj).x, Number(e.target.value || 0))} />
                  </div>
                </Field>
                <Btn small danger onClick={() => eliminarMesa(mesaEditandoObj.id)}>Eliminar mesa</Btn>
              </div>
            </div>}
            <div style={{ ...S.card, padding: "14px 16px", display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Mesas del salon</div>
              <div style={{ display: "grid", gap: 6, maxHeight: 360, overflowY: "auto" }}>
                {mesas.map((m) => {
                  const active = mesaEditando === m.id;
                  const descripcionMesa = `${m.forma} - ${m.sillas} sillas${m.forma === "rectangular" ? ` - ${getMesaRotacion(m) === 90 ? "vertical" : "horizontal"} - ${Math.round(getMesaLargoFactor(m) * 100)}%` : ""}`;
                  return <button
                    key={m.id}
                    onClick={() => setMesaEditando(m.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      borderRadius: 14,
                      padding: "10px 12px",
                      border: active ? "1px solid #F59E0B" : "1px solid var(--color-border-tertiary)",
                      background: active ? "rgba(245,158,11,0.08)" : "var(--color-background-secondary)",
                      cursor: "pointer",
                      color: "var(--color-text-primary)",
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>Mesa {m.numero}</div>
                    <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{descripcionMesa}</div>
                  </button>;
                })}
              </div>
            </div>
          </div>
        </div>}
  </div></>;

  // VISTA EDITAR LAYOUT
  if (vista === "editar" && canEditLayout) return <>{overlays}<div style={{ maxWidth: 600, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, fontWeight: 600, fontSize: 18 }}>Editar layout</div>
      <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
    </div>
    {mesas.length === 0 && <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Sin mesas</div>
      <div style={{ fontSize: 12, marginTop: 4 }}>Agrega tu primera mesa para empezar.</div>
    </div>}
    <div style={{ display: "grid", gap: 10 }}>
      {mesas.map(m => <div key={m.id} style={{ ...S.card, padding: "14px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: m.forma === "redonda" ? "50%" : m.forma === "rectangular" ? 6 : 8, background: ESTADOS_MESA.libre.bg, border: `2px solid ${ESTADOS_MESA.libre.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: ESTADOS_MESA.libre.color, flexShrink: 0 }}>{m.numero}</div>
          <div style={{ flex: 1, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input value={m.numero} onChange={e => updateMesaLayout(m.id, { numero: e.target.value })} placeholder="N" style={{ width: 48, textAlign: "center", fontWeight: 600 }} />
              <select value={m.sillas} onChange={e => updateMesaLayout(m.id, { sillas: Number(e.target.value) })} style={{ fontSize: 13 }}>
                {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
              </select>
              <select value={m.forma} onChange={e => updateMesaLayout(m.id, { forma: e.target.value })} style={{ fontSize: 13 }}>
                {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
          </div>
          <Btn small danger onClick={() => eliminarMesa(m.id)}>x</Btn>
        </div>
      </div>)}
    </div>
  </div></>;

  // VISTA HISTORIAL
  if (vista === "historial") return <>{overlays}<div style={{ maxWidth: isDesktop ? pageWidth : 600, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, fontWeight: 600, fontSize: 18 }}>Historial de mesas</div>
      <Chip c="green">${formatMoney(historialTotal)}</Chip>
    </div>
    <div style={{ ...S.card, padding: "14px 16px", marginBottom: 12, display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6 }}>Fecha</div>
          <input type="date" value={historialFechaFiltro} onChange={e => setHistorialFechaFiltro(e.target.value)} style={{ fontSize: 13 }} />
        </div>
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6 }}>Mesa</div>
          <select value={historialMesaFiltro} onChange={e => setHistorialMesaFiltro(e.target.value)} style={{ fontSize: 13 }}>
            <option value="all">Todas</option>
            {historialMesasOptions.map((option) => <option key={option.value} value={option.value}>Mesa {option.label}</option>)}
          </select>
        </div>
        <Btn small onClick={() => setHistorialFechaFiltro(formatDateInputValue(new Date()))}>Hoy</Btn>
        <Btn small onClick={() => { setHistorialFechaFiltro(""); setHistorialMesaFiltro("all"); }}>Limpiar</Btn>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn small onClick={exportarHistorialExcel}>Exportar Excel</Btn>
          <Btn small onClick={imprimirCierreHistorial}>Imprimir cierre</Btn>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(6, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{historialFiltrado.length}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Mesas cerradas</div>
        </div>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(historialTotal)}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Facturado</div>
        </div>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(historialCobrado)}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Cobrado</div>
        </div>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(historialDescuentos)}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Descuentos</div>
        </div>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(historialTicketPromedio)}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Ticket promedio</div>
        </div>
        <div style={{ ...S.card, padding: "10px 14px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{historialItemsVendidos}</div>
          <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Items vendidos</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
        {PAYMENT_METHODS.map((method) => (
          <div key={method.id} style={{ ...S.card, padding: "10px 14px" }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(historialPagosResumen[method.id])}</div>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>{method.label}</div>
          </div>
        ))}
      </div>
    </div>
    {historialFiltrado.length === 0 && <div style={{ ...S.card, padding: "30px 20px", textAlign: "center", color: "var(--color-text-secondary)", fontSize: 14 }}>No hay mesas cerradas para ese filtro.</div>}
    <div style={{ display: "grid", gap: 8 }}>
      {historialFiltrado.map((h) => {
        const detailId = getHistorialEntryKey(h);
        const expanded = historialDetalleId === detailId;
        const resumenItems = (h.items || []).map(it => `${it.nombre} x${it.qty}`).join(", ");
        return <div key={detailId} style={{ ...S.card, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontWeight: 700 }}>Mesa {h.numero}</span>
                {h.cliente && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{h.cliente}</span>}
                {h.mozo && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Mozo: {h.mozo}</span>}
              </div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                <div>Apertura: {formatFechaHora(h.abiertaEn)}</div>
                <div>Cierre: {formatFechaHora(h.cerradaEn)}</div>
              </div>
            </div>
            <div style={{ display: "grid", justifyItems: "end", gap: 8 }}>
              <div style={{ display: "grid", justifyItems: "end", gap: 2 }}>
                <span style={{ fontWeight: 700 }}>$ {formatMoney(h.total)}</span>
                {Number(h.descuento || 0) > 0 && <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Desc. $ {formatMoney(h.descuento)}</span>}
                {h.totalCobrado != null && <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Cobrado $ {formatMoney(h.totalCobrado)}</span>}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Btn small onClick={() => setHistorialDetalleId(expanded ? null : detailId)}>{expanded ? "Ocultar" : "Ver detalle"}</Btn>
                <Btn small onClick={() => imprimirTicketHistorial(h)}>Reimprimir</Btn>
                {canManageHistorial && <Btn small danger onClick={() => eliminarHistorialEntry(h)}>Eliminar</Btn>}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{resumenItems || "Sin items"}</div>
          {expanded && <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--color-border-tertiary)", display: "grid", gap: 10 }}>
            <div style={{ display: "grid", gap: 8 }}>
              {(h.items || []).map((item, idx) => (
                <div key={`${detailId}-${idx}`} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 56px 90px", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 12, background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.nombre}</div>
                    {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2, lineHeight: 1.4 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                    {item.observacion && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>Obs: {item.observacion}</div>}
                    {getItemCargadoPor(item, h) && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>Agrego: {getItemCargadoPor(item, h)}</div>}
                    {item.esTemporario && <div style={{ fontSize: 11, color: "#1D4ED8", marginTop: 2 }}>Item temporario</div>}
                  </div>
                  <div style={{ textAlign: "center", fontWeight: 700 }}>x{item.qty}</div>
                  <div style={{ textAlign: "right", fontWeight: 700 }}>$ {formatMoney(item.precio * item.qty)}</div>
                </div>
              ))}
            </div>
            {h.notas && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>Notas:</strong> {h.notas}</div>}
            {PAYMENT_METHODS.some((method) => Number(h?.pagos?.[method.id] || 0) > 0) && (
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                <strong style={{ color: "var(--color-text-primary)" }}>Pagos:</strong>{" "}
                {PAYMENT_METHODS
                  .map((method) => Number(h?.pagos?.[method.id] || 0) > 0 ? `${method.label} $ ${formatMoney(h.pagos[method.id])}` : null)
                  .filter(Boolean)
                  .join(" - ")}
              </div>
            )}
            {h.cierreNota && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>Cierre:</strong> {h.cierreNota}</div>}
          </div>}
        </div>;
      })}
    </div>
  </div></>;

  // VISTA MAPA (principal)
  if (isDesktop) return <>{overlays}<div style={{ maxWidth: pageWidth, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <Btn small onClick={esMozo ? (onLogout || onBack) : onBack}>{esMozo ? "Cerrar sesion" : "Panel"}</Btn>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Mesas</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
      </div>
      <Btn small onClick={() => setVista("historial")}>Historial</Btn>
      {canEditLayout && <Btn small onClick={() => setVista("editar")}>Editar</Btn>}
    </div>
    <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#16A34A" }}>{mesasLibres}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Libres</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#D97706" }}>{mesasOcupadas}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Ocupadas</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#B45309" }}>{mesasSucias}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Sucias</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700 }}>$ {formatMoney(totalHoy)}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Hoy</div>
      </div>
    </div>
    {mozosActivosCard}
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>{canEditLayout ? "Configura el layout de tu local para empezar." : "El administrador debe configurar el layout para que los mozos puedan trabajar."}</div>
          {canEditLayout && <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>}
        </div>
      : <div style={{ ...S.card, padding: 16, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Plano del salon</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Vista fisica de las mesas para trabajar mas rapido en PC.</div>
            </div>
            {canEditLayout && <Btn small onClick={() => setVista("editar")}>Editar layout</Btn>}
          </div>
          <div
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: `${PLANO_WIDTH} / ${PLANO_HEIGHT}`,
              overflow: "hidden",
              borderRadius: 26,
              border: "1px solid var(--color-border-tertiary)",
              background: [
                "radial-gradient(circle at 16% 18%, rgba(255,255,255,0.05), transparent 18%)",
                "radial-gradient(circle at 86% 22%, rgba(255,255,255,0.04), transparent 16%)",
                "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.05))",
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
                "repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
                "linear-gradient(135deg, #171717, #232323)"
              ].join(", "),
            }}
          >
            {mesas.map((m) => {
              const estado = getMesaEstado(m);
              const est = ESTADOS_MESA[estado] || ESTADOS_MESA.libre;
              const cuenta = cuentas[m.id];
              const total = getCuentaTotal(m.id);
              const itemCount = (cuenta?.items || []).reduce((a, i) => a + i.qty, 0);
              const pideCuenta = cuenta?.pideCuenta;
              const reserva = m.reserva;
              const bloqueo = normalizeMesaLock(m.bloqueo);
              const bloqueadaPorOtro = isMesaLockedByOther(bloqueo);
              const pos = getMesaPlanoPosition(m);
              const size = getMesaVisualSize(m);
              const selected = mesaActiva === m.id;
              const mesaCompacta = size.width < 118 || size.height < 96;
              const numeroFontSize = mesaCompacta ? 20 : 24;
              const estadoFontSize = mesaCompacta ? 9 : 10;
              const metaFontSize = mesaCompacta ? 9 : 10;
              const totalFontSize = mesaCompacta ? 11 : 12;
              const mostrarTiempo = estado === "ocupada" && cuenta?.abiertaEn && !mesaCompacta;
              const mostrarTotal = estado === "ocupada" && itemCount > 0;
              const mostrarReservaNombre = reserva?.nombre && estado === "reservada" && !mesaCompacta;
              const mostrarMozo = cuenta?.mozo && estado === "ocupada" && !mesaCompacta;
              return <div
                key={m.id}
                onClick={() => openMesaPanel(m.id)}
                style={{
                  position: "absolute",
                  left: `${(pos.x / PLANO_WIDTH) * 100}%`,
                  top: `${(pos.y / PLANO_HEIGHT) * 100}%`,
                  width: `${(size.width / PLANO_WIDTH) * 100}%`,
                  height: `${(size.height / PLANO_HEIGHT) * 100}%`,
                  borderRadius: size.borderRadius,
                  border: `2px solid ${selected ? "#F59E0B" : est.color}`,
                  background: `linear-gradient(180deg, ${est.bg}, rgba(255,255,255,0.96))`,
                  boxShadow: selected ? "0 18px 34px rgba(0,0,0,0.24)" : "0 10px 24px rgba(0,0,0,0.16)",
                  color: est.color,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: mesaCompacta ? 2 : 4,
                  padding: mesaCompacta ? "8px 6px" : "10px 8px",
                  cursor: "pointer",
                  textAlign: "center",
                  userSelect: "none",
                  overflow: "hidden",
                  transform: selected ? "scale(1.03)" : "scale(1)",
                  transition: "transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease",
                }}
              >
                {pideCuenta && <div style={{ position: "absolute", top: 8, right: 8, width: 10, height: 10, borderRadius: "50%", background: "#DC2626", border: "2px solid white" }} />}
                {bloqueadaPorOtro && <div style={{ position: "absolute", top: 8, left: 8, fontSize: 10, padding: "2px 6px", borderRadius: 999, background: "rgba(17,24,39,0.86)", color: "#fff", maxWidth: "70%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>En uso: {bloqueo.ownerLabel}</div>}
                <div style={{ fontSize: numeroFontSize, fontWeight: 800, lineHeight: 1 }}>{m.numero}</div>
                <div style={{ fontSize: estadoFontSize, fontWeight: 700, textTransform: "uppercase", letterSpacing: mesaCompacta ? 0.35 : 0.7, lineHeight: 1.1 }}>{est.label}</div>
                <div style={{ fontSize: metaFontSize, color: "var(--color-text-tertiary)", lineHeight: 1.1 }}>{m.sillas} sillas</div>
                {reserva?.hora && <div style={{ fontSize: metaFontSize, color: "var(--color-text-tertiary)", lineHeight: 1.1 }}>{reserva.hora}</div>}
                {mostrarReservaNombre && <div style={{ fontSize: metaFontSize, maxWidth: "88%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.1 }}>{reserva.nombre}</div>}
                {mostrarMozo && <div style={{ fontSize: metaFontSize, color: "var(--color-text-tertiary)", maxWidth: "88%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.1 }}>Mozo: {cuenta.mozo}</div>}
                {mostrarTiempo && <div style={{ fontSize: metaFontSize, color: "var(--color-text-tertiary)", lineHeight: 1.1 }}>{tiempoDesde(cuenta.abiertaEn)}</div>}
                {mostrarTotal && <div style={{ fontSize: totalFontSize, fontWeight: 700, lineHeight: 1.05, maxWidth: "92%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>$ {formatMoney(total)}</div>}
              </div>;
            })}
          </div>
        </div>}
    {mesaActiva && mesaActivaObj && (() => {
      const estadoActual = getMesaEstado(mesaActivaObj);
      const estActual = ESTADOS_MESA[estadoActual] || ESTADOS_MESA.libre;
      const itemsMesaActiva = getCuentaItems(mesaActiva);
      const itemsCount = itemsMesaActiva.length;

      return <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "rgba(0,0,0,.46)" }}>
        <div style={{ background: "var(--color-background-primary)", width: "min(1180px, calc(100vw - 48px))", maxHeight: "90vh", display: "flex", flexDirection: "column", borderRadius: 24, overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.35)" }}>
          <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--color-border-tertiary)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
              <div style={{ width: 42, height: 42, borderRadius: mesaActivaObj.forma === "redonda" ? "50%" : 8, background: estActual.bg, border: `2px solid ${estActual.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: estActual.color }}>{mesaActivaObj.numero}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 17 }}>Mesa {mesaActivaObj.numero}</div>
                {cuentaActiva?.abiertaEn
                  ? <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Abierta hace {tiempoDesde(cuentaActiva.abiertaEn)}</div>
                  : <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Estado actual: {estActual.label}</div>}
              </div>
              <button onClick={closeMesaPanel} style={{ background: "var(--color-background-secondary)", border: "none", width: 34, height: 34, borderRadius: 10, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)" }}>x</button>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(ESTADOS_MESA).map(([key, est]) => {
                const isActive = estadoActual === key;
                return <button key={key} onClick={() => handleCambiarEstado(mesaActiva, key)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, border: `1.5px solid ${est.color}`, background: isActive ? est.color : "var(--color-background-primary)", color: isActive ? "white" : est.color, cursor: "pointer", fontWeight: isActive ? 700 : 500, boxShadow: isActive ? `0 0 0 2px ${est.bg}` : "none", opacity: isActive ? 1 : 0.78 }}>{est.label}</button>;
              })}
              <button onClick={() => abrirReservaModal(mesaActiva)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, border: "1.5px solid #2563EB", background: "transparent", color: "#2563EB", cursor: "pointer", fontWeight: 600 }}>
                {mesaActivaObj?.reserva ? "Editar reserva" : "Reservar"}
              </button>
              {mesaActivaObj?.reserva && <button onClick={() => limpiarReservaMesa(mesaActiva)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, border: "1.5px solid #6B7280", background: "transparent", color: "#6B7280", cursor: "pointer", fontWeight: 600 }}>Quitar reserva</button>}
            </div>
          </div>

          {estadoActual === "libre" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa libre. Abrila para empezar a tomar pedidos.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>
          : estadoActual === "reservada" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
              <div style={{ ...S.card, padding: "18px 20px", width: "min(460px, 100%)", display: "grid", gap: 8 }}>
                <div style={{ fontSize: 16, fontWeight: 700 }}>Mesa reservada</div>
                <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Tenes una reserva cargada para esta mesa.</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginTop: 6 }}>
                  <div><strong>Nombre:</strong> {mesaActivaObj?.reserva?.nombre || "-"}</div>
                  <div><strong>Hora:</strong> {mesaActivaObj?.reserva?.hora || "-"}</div>
                  <div><strong>Telefono:</strong> {mesaActivaObj?.reserva?.telefono || "-"}</div>
                  <div><strong>Personas:</strong> {mesaActivaObj?.reserva?.personas || "-"}</div>
                </div>
                {mesaActivaObj?.reserva?.notas && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>Notas:</strong> {mesaActivaObj.reserva.notas}</div>}
              </div>
            </div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>
          : estadoActual === "sucia" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa sucia. Limpiala antes de usarla.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)", display: "flex", gap: 8 }}>
              <Btn small full onClick={() => handleCambiarEstado(mesaActiva, "libre")}>Marcar como limpia</Btn>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir igual</Btn>
            </div>
          </>
          : <>
            {showResumen && cuentaActiva ? <div style={{ flex: 1, overflowY: "auto", padding: "0 28px" }}>
              <div style={{ textAlign: "center", padding: "18px 0 10px", borderBottom: "2px solid var(--color-text-primary)" }}>
                <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1 }}>{comercio?.nombre || "Restaurante"}</div>
                {comercio?.direccion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{comercio.direccion}</div>}
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Mesa {mesaActivaObj.numero}{cuentaActiva.cliente ? ` - ${cuentaActiva.cliente}` : ""}</div>
              </div>
              <div style={{ borderBottom: "1px dashed var(--color-border-secondary)", padding: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  <span style={{ flex: 1 }}>Item</span>
                  <span style={{ width: 36, textAlign: "center" }}>Cant</span>
                  <span style={{ width: 70, textAlign: "right" }}>P.Unit</span>
                  <span style={{ width: 80, textAlign: "right" }}>Subtotal</span>
                </div>
                {itemsMesaActiva.map((item, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: "1px dotted var(--color-border-tertiary)", fontSize: 14 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500 }}>{item.nombre}{item.esTemporario ? " *" : ""}</div>
                      {getItemCargadoPor(item, cuentaActiva) && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>Agrego: {getItemCargadoPor(item, cuentaActiva)}</div>}
                    </div>
                    <span style={{ width: 36, textAlign: "center", color: "var(--color-text-secondary)" }}>{item.qty}</span>
                    <span style={{ width: 70, textAlign: "right", color: "var(--color-text-secondary)" }}>$ {formatMoney(item.precio)}</span>
                    <span style={{ width: 80, textAlign: "right", fontWeight: 600 }}>$ {formatMoney(item.precio * item.qty)}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: "14px 0 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 18, fontWeight: 800 }}>TOTAL</span>
                <span style={{ fontSize: 22, fontWeight: 800 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</span>
              </div>
            </div>
            : <>
              {cuentaActiva && <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0, 1.15fr) minmax(360px, 0.9fr)", overflow: "hidden" }}>
                <div style={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", borderRight: "1px solid var(--color-border-tertiary)", overflow: "hidden" }}>
                  <div style={{ padding: "16px 24px 12px", display: "grid", gap: 12, borderBottom: "1px solid var(--color-border-tertiary)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr)", gap: 10 }}>
                      <input value={cuentaActiva.cliente || ""} onChange={e => updateClienteCuenta(mesaActiva, e.target.value)} placeholder="Cliente (opcional)" style={{ width: "100%", boxSizing: "border-box", fontSize: 14, minWidth: 0 }} />
                      <input value={cuentaActiva.mozo || ""} onChange={e => updateMozoCuenta(mesaActiva, e.target.value)} placeholder="Mozo / responsable" readOnly={esMozo} disabled={esMozo} style={{ width: "100%", boxSizing: "border-box", fontSize: 14, minWidth: 0, opacity: esMozo ? 0.8 : 1 }} />
                      <input value={cuentaActiva.notas || ""} onChange={e => updateNotasCuenta(mesaActiva, e.target.value)} placeholder="Notas para la mesa" style={{ width: "100%", boxSizing: "border-box", fontSize: 14, minWidth: 0 }} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>Cuenta actual</div>
                        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{itemsCount} items cargados</div>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Total parcial: <strong style={{ color: "var(--color-text-primary)" }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</strong></div>
                    </div>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "18px 24px 24px" }}>
                    {itemsCount === 0
                      ? <div style={{ padding: "34px 0", textAlign: "center", color: "var(--color-text-secondary)", fontSize: 14 }}>Todavia no hay productos cargados. Usa el panel derecho para agregar del menu.</div>
                      : <div style={{ display: "grid", gap: 8 }}>
                          {itemsMesaActiva.map(item => (
                            <div key={item.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto auto auto", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)" }}>
                              <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.nombre}</span>
                                  {item.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "2px 7px", borderRadius: 999, fontWeight: 700 }}>temp</span>}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>$ {formatMoney(item.precio)} c/u</div>
                                {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4, lineHeight: 1.45 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                                {getItemCargadoPor(item, cuentaActiva) && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Agrego: {getItemCargadoPor(item, cuentaActiva)}</div>}
                                <input
                                  value={item.observacion || ""}
                                  onChange={(e) => updateObservacionItem(mesaActiva, item.id, e.target.value)}
                                  placeholder="Observacion por item"
                                  style={{ width: "100%", boxSizing: "border-box", fontSize: 12, marginTop: 6 }}
                                />
                              </div>
                              <button onClick={() => cambiarQtyItem(mesaActiva, item.id, -1)} style={{ width: 32, height: 32, borderRadius: 9, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", cursor: "pointer", fontSize: 15 }}>-</button>
                              <span style={{ fontWeight: 700, fontSize: 15, minWidth: 24, textAlign: "center" }}>{item.qty}</span>
                              <button onClick={() => cambiarQtyItem(mesaActiva, item.id, 1)} style={{ width: 32, height: 32, borderRadius: 9, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", cursor: "pointer", fontSize: 15 }}>+</button>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <span style={{ fontWeight: 700, fontSize: 14, minWidth: 76, textAlign: "right" }}>$ {formatMoney(item.precio * item.qty)}</span>
                                <button onClick={() => eliminarItemCuenta(mesaActiva, item.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-tertiary)", fontSize: 16 }}>x</button>
                              </div>
                            </div>
                          ))}
                        </div>}

                    {showDividir && <div style={{ marginTop: 18, borderTop: "1px solid var(--color-border-tertiary)", paddingTop: 18 }}>
                      <div style={{ ...S.card, padding: "14px 16px" }}>
                        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: "var(--color-text-secondary)" }}>Dividir cuenta</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                          <span style={{ fontSize: 13 }}>Personas:</span>
                          <button onClick={() => setNPersonas(p => Math.max(2, p - 1))} style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", cursor: "pointer", fontSize: 16 }}>-</button>
                          <span style={{ fontWeight: 700, fontSize: 16, minWidth: 24, textAlign: "center" }}>{nPersonas}</span>
                          <button onClick={() => setNPersonas(p => p + 1)} style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", cursor: "pointer", fontSize: 16 }}>+</button>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                          <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Total</div>
                            <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</div>
                          </div>
                          <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Por persona</div>
                            <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(Math.ceil(getCuentaTotal(mesaActiva) / nPersonas))}</div>
                          </div>
                        </div>
                      </div>
                    </div>}
                  </div>
                </div>

                <div style={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", background: "var(--color-background-secondary)", overflow: "hidden" }}>
                  <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid var(--color-border-tertiary)", display: "grid", gap: 10, background: "var(--color-background-secondary)", position: "relative", zIndex: 2 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>Agregar productos</div>
                      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Busca por nombre o filtra por categoria para cargar mas rapido.</div>
                    </div>
                    <input value={busquedaMenu} onChange={e => setBusquedaMenu(e.target.value)} placeholder="Buscar en menu..." style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button onClick={() => setCatActiva(null)} style={{ fontSize: 11, padding: "5px 12px", borderRadius: 999, border: "1px solid var(--color-border-secondary)", background: !catActiva ? "var(--color-text-primary)" : "var(--color-background-primary)", color: !catActiva ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer", fontWeight: 600 }}>Todo</button>
                      {cats.map(c => <button key={c} onClick={() => setCatActiva(catActiva === c ? null : c)} style={{ fontSize: 11, padding: "5px 12px", borderRadius: 999, border: "1px solid var(--color-border-secondary)", background: catActiva === c ? "var(--color-text-primary)" : "var(--color-background-primary)", color: catActiva === c ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer", fontWeight: 600 }}>{c}</button>)}
                    </div>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px 18px 24px", display: "grid", gap: 8, alignContent: "start" }}>
                    {menuFiltrado.map(item => (
                      <button
                        key={item.id}
                        onClick={() => abrirPersonalizacionMesa(mesaActiva, item)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          display: "grid",
                          gap: 8,
                          padding: "14px 16px",
                          borderRadius: 14,
                          cursor: "pointer",
                          fontSize: 14,
                          background: "var(--color-background-primary)",
                          border: "1px solid var(--color-border-tertiary)",
                          color: "var(--color-text-primary)",
                          minHeight: 78,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                          <div style={{ minWidth: 0, fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.nombre}</div>
                          <div style={{ flexShrink: 0, fontWeight: 800, fontSize: 15, lineHeight: 1, whiteSpace: "nowrap" }}>$ {formatMoney(item.precio)}</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                          <div style={{ minWidth: 0, fontSize: 12, color: "var(--color-text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.cat}</div>
                          <div style={{ flexShrink: 0, width: 28, height: 28, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 9, fontSize: 18, fontWeight: 800, lineHeight: 1, color: "#16A34A", border: "1px solid rgba(22,163,74,0.28)", background: "rgba(22,163,74,0.08)" }}>+</div>
                        </div>
                      </button>
                    ))}
                    {menuFiltrado.length === 0 && <div style={{ padding: 18, fontSize: 13, color: "var(--color-text-secondary)", textAlign: "center" }}>Sin resultados para esa busqueda.</div>}
                  </div>
                  {showTempForm && <div style={{ padding: "0 18px 18px", borderTop: "1px solid var(--color-border-tertiary)" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, margin: "14px 0 10px" }}>Item temporario</div>
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 110px auto", gap: 8, alignItems: "end" }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Nombre</div>
                        <input value={tempNombre} onChange={e => setTempNombre(e.target.value)} placeholder="Ej: Promo especial" style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Precio</div>
                        <input type="number" value={tempPrecio} onChange={e => setTempPrecio(e.target.value)} placeholder="0" style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }} />
                      </div>
                      <Btn small primary disabled={!tempNombre.trim() || !tempPrecio} onClick={() => {
                        agregarItemCuenta(mesaActiva, { nombre: tempNombre.trim(), precio: Number(tempPrecio) }, true);
                        setTempNombre(""); setTempPrecio(""); setShowTempForm(false);
                        if (typeof notify === "function") notify("Item temporario agregado", "success");
                      }}>Agregar</Btn>
                    </div>
                  </div>}
                </div>
              </div>}
            </>}

            <div style={{ padding: "16px 24px", borderTop: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)", position: "relative", zIndex: 2 }}>
              {showResumen ? <div style={{ display: "flex", gap: 8 }}>
                <Btn small full onClick={() => setShowResumen(false)}>Volver a editar</Btn>
                <Btn small full danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar y cerrar" : "Cancelar mesa"}</Btn>
              </div> : <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>Total</span>
                  <span style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</span>
                </div>
                {cuentaActiva && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Btn small onClick={() => setShowTempForm(!showTempForm)}>{showTempForm ? "Cerrar item temp" : "Item temp"}</Btn>
                  {itemsCount > 0 && <Btn small onClick={() => pedirCuenta(mesaActiva)}>Pedir cuenta</Btn>}
                  {itemsCount > 0 && <Btn small onClick={() => imprimirPreCuenta(mesaActiva)}>Pre-cuenta</Btn>}
                  {estadoActual === "ocupada" && itemsCount > 0 && <Btn small onClick={() => setShowDividir(!showDividir)}>{showDividir ? "Ocultar division" : "Dividir"}</Btn>}
                  {estadoActual === "ocupada" && <Btn small onClick={() => { setMoverMesaId(mesaActiva); setMesaDestinoMover(""); }}>Mover mesa</Btn>}
                  {estadoActual === "ocupada" && itemsCount > 0 && <Btn small onClick={() => imprimirComanda(mesaActiva)}>Comanda</Btn>}
                  {itemsCount > 0 && <Btn small danger onClick={() => cancelarMesa(mesaActiva)}>Cancelar mesa</Btn>}
                  <Btn small danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar" : "Cancelar mesa"}</Btn>
                </div>}
              </div>}
            </div>
          </>}
        </div>
      </div>;
    })()}
  </div></>;

  return <>{overlays}<div style={{ maxWidth: 640, margin: "0 auto", padding: "12px 12px 20px" }}>
    {/* Header */}
    <div style={{ ...mobileSectionCardStyle, display: "grid", gap: 12, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Btn small onClick={esMozo ? (onLogout || onBack) : onBack}>{esMozo ? "Cerrar sesion" : "Panel"}</Btn>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 19 }}>Mesas</div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
        </div>
      </div>
      <div style={mobileActionGridStyle}>
        <Btn small full onClick={() => setVista("historial")}>Historial</Btn>
        {canEditLayout ? <Btn small full onClick={() => setVista("editar")}>Editar</Btn> : <div />}
      </div>
    </div>

    {/* Stats */}
    <div style={mobileStatGridStyle}>
      <div style={{ ...mobileSectionCardStyle, textAlign: "center", background: "linear-gradient(180deg, rgba(22,163,74,0.08), var(--color-background-primary))" }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: "#16A34A", lineHeight: 1 }}>{mesasLibres}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Mesas libres</div>
      </div>
      <div style={{ ...mobileSectionCardStyle, textAlign: "center", background: "linear-gradient(180deg, rgba(217,119,6,0.08), var(--color-background-primary))" }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: "#D97706", lineHeight: 1 }}>{mesasOcupadas}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Mesas ocupadas</div>
      </div>
      <div style={{ ...mobileSectionCardStyle, textAlign: "center", background: "linear-gradient(180deg, rgba(180,83,9,0.08), var(--color-background-primary))" }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: "#B45309", lineHeight: 1 }}>{mesasSucias}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Mesas sucias</div>
      </div>
      <div style={{ ...mobileSectionCardStyle, textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>$ {formatMoney(totalHoy)}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Total de hoy</div>
      </div>
    </div>
    {mozosActivosCard}

    {/* Grilla de mesas */}
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>{canEditLayout ? "Configura el layout de tu local para empezar." : "El administrador debe configurar las mesas antes de que el mozo pueda usarlas."}</div>
          {canEditLayout && <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>}
        </div>
      : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))", gap: 12, marginBottom: 16 }}>
          {mesas.map(m => {
            const estado = getMesaEstado(m);
            const est = ESTADOS_MESA[estado] || ESTADOS_MESA.libre;
            const cuenta = cuentas[m.id];
            const total = getCuentaTotal(m.id);
            const itemCount = (cuenta?.items || []).reduce((a, i) => a + i.qty, 0);
            const pideCuenta = cuenta?.pideCuenta;
            const bloqueo = normalizeMesaLock(m.bloqueo);
            const bloqueadaPorOtro = isMesaLockedByOther(bloqueo);
            return <div key={m.id}
              onClick={() => openMesaPanel(m.id)}
              style={{
                ...mobileSectionCardStyle, padding: "16px 14px", cursor: "pointer", textAlign: "center",
                borderLeft: `4px solid ${est.color}`, background: `linear-gradient(180deg, ${est.bg}, var(--color-background-primary))`,
                borderRadius: m.forma === "redonda" ? 999 : undefined,
                minHeight: m.forma === "redonda" ? 130 : undefined,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
                transition: "transform 0.1s", position: "relative", boxShadow: "0 14px 28px rgba(0,0,0,0.12)",
              }}
            >
              {pideCuenta && <div style={{ position: "absolute", top: 6, right: 6, width: 10, height: 10, borderRadius: "50%", background: "#DC2626", border: "2px solid white" }} />}
              {bloqueadaPorOtro && <div style={{ position: "absolute", top: 6, left: 6, maxWidth: "75%", fontSize: 9, padding: "2px 6px", borderRadius: 999, background: "rgba(17,24,39,0.86)", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{bloqueo.ownerLabel}</div>}
              <div style={{ fontSize: 24, fontWeight: 800, color: est.color, lineHeight: 1 }}>{m.numero}</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: est.color, textTransform: "uppercase", letterSpacing: 0.6 }}>{est.label}</div>
              <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>{m.sillas} sillas</div>
              {estado === "ocupada" && <>
                {cuenta?.abiertaEn && <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{tiempoDesde(cuenta.abiertaEn)}</div>}
                {itemCount > 0 && <div style={{ marginTop: 4, padding: "4px 10px", borderRadius: 999, background: "rgba(255,255,255,0.9)", fontSize: 12, fontWeight: 700, color: est.color }}>$ {formatMoney(total)}</div>}
              </>}
            </div>;
          })}
        </div>
    }

    {/* Modal cuenta de mesa */}
    {mesaActiva && mesaActivaObj && (() => {
      const estadoActual = getMesaEstado(mesaActivaObj);
      const estActual = ESTADOS_MESA[estadoActual] || ESTADOS_MESA.libre;
      const itemsCount = getCuentaItems(mesaActiva).length;
      const itemsMesaActiva = getCuentaItems(mesaActiva);
      const totalMesaActual = getCuentaTotal(mesaActiva);
      const itemsSectionSubtitle = itemsCount > 0
        ? `${itemsCount} item${itemsCount === 1 ? "" : "s"} cargado${itemsCount === 1 ? "" : "s"} · $ ${formatMoney(totalMesaActual)}`
        : "Sin items cargados todavia";
      return <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(0,0,0,.46)", backdropFilter: "blur(4px)" }}>
        <div style={{ background: "var(--color-background-primary)", width: "100%", maxWidth: 560, maxHeight: "92vh", display: "flex", flexDirection: "column", borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: "0 -12px 40px rgba(0,0,0,0.28)", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 10 }}>
            <div style={{ width: 42, height: 5, borderRadius: 999, background: "rgba(100,116,139,0.35)" }} />
          </div>

          {/* Header */}
          <div style={{ padding: "14px 16px 12px", borderBottom: "1px solid var(--color-border-tertiary)", background: "linear-gradient(180deg, rgba(255,255,255,0.03), transparent)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 46, height: 46, borderRadius: mesaActivaObj.forma === "redonda" ? "50%" : 12, background: estActual.bg, border: `2px solid ${estActual.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17, color: estActual.color, flexShrink: 0 }}>{mesaActivaObj.numero}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 17 }}>Mesa {mesaActivaObj.numero}</div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>
                  {cuentaActiva?.abiertaEn ? `Abierta hace ${tiempoDesde(cuentaActiva.abiertaEn)}` : `Estado actual: ${estActual.label}`}
                </div>
              </div>
              <button onClick={closeMesaPanel} style={{ background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", width: 36, height: 36, borderRadius: 12, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", flexShrink: 0 }}>x</button>
            </div>
            {/* Pills de estado */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {Object.entries(ESTADOS_MESA).map(([key, est]) => {
                const isActive = estadoActual === key;
                return <button key={key} onClick={() => handleCambiarEstado(mesaActiva, key)} style={{ minHeight: 38, fontSize: 11, padding: "7px 12px", borderRadius: 999, border: `1.5px solid ${est.color}`, background: isActive ? est.color : "var(--color-background-primary)", color: isActive ? "white" : est.color, cursor: "pointer", fontWeight: isActive ? 700 : 600, transition: "all 0.15s", boxShadow: isActive ? `0 0 0 2px ${est.bg}` : "none", opacity: isActive ? 1 : 0.82 }}>{est.label}</button>;
              })}
              <button onClick={() => abrirReservaModal(mesaActiva)} style={{ minHeight: 38, fontSize: 11, padding: "7px 12px", borderRadius: 999, border: "1.5px solid #2563EB", background: "transparent", color: "#2563EB", cursor: "pointer", fontWeight: 700 }}>{mesaActivaObj?.reserva ? "Editar reserva" : "Reservar"}</button>
              {mesaActivaObj?.reserva && <button onClick={() => limpiarReservaMesa(mesaActiva)} style={{ minHeight: 38, fontSize: 11, padding: "7px 12px", borderRadius: 999, border: "1.5px solid #6B7280", background: "transparent", color: "#6B7280", cursor: "pointer", fontWeight: 700 }}>Quitar</button>}
            </div>
          </div>

          {/* Contenido: libre sin cuenta */}
          {estadoActual === "libre" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa libre. Abrila para empezar a tomar pedidos.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>

          : estadoActual === "reservada" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>
              <div style={{ textAlign: "center", display: "grid", gap: 6 }}>
                <div>Mesa reservada.</div>
                {mesaActivaObj?.reserva?.nombre && <div style={{ fontSize: 13, color: "var(--color-text-primary)" }}>{mesaActivaObj.reserva.nombre}</div>}
                {mesaActivaObj?.reserva?.hora && <div style={{ fontSize: 12 }}>Hora: {mesaActivaObj.reserva.hora}</div>}
              </div>
            </div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>

          : estadoActual === "sucia" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa sucia. Limpiala antes de usarla.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)", display: "flex", gap: 8 }}>
              <Btn small full onClick={() => handleCambiarEstado(mesaActiva, "libre")}>Marcar como limpia</Btn>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir igual</Btn>
            </div>
          </>

          : <>
            {/* Resumen de cuenta */}
            {showResumen && cuentaActiva ? <div style={{ flex: 1, overflowY: "auto", padding: "0 20px" }}>
              <div style={{ textAlign: "center", padding: "18px 0 10px", borderBottom: "2px solid var(--color-text-primary)" }}>
                <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1 }}>{comercio?.nombre || "Restaurante"}</div>
                {comercio?.direccion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{comercio.direccion}</div>}
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Mesa {mesaActivaObj.numero}{cuentaActiva.cliente ? ` - ${cuentaActiva.cliente}` : ""}</div>
                <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 4 }}>{new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" })} {new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
              <div style={{ borderBottom: "1px dashed var(--color-border-secondary)", padding: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  <span style={{ flex: 1 }}>Item</span>
                  <span style={{ width: 36, textAlign: "center" }}>Cant</span>
                  <span style={{ width: 70, textAlign: "right" }}>P.Unit</span>
                  <span style={{ width: 80, textAlign: "right" }}>Subtotal</span>
                </div>
                {getCuentaItems(mesaActiva).map((item, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px dotted var(--color-border-tertiary)", fontSize: 14 }}>
                    <span style={{ flex: 1, fontWeight: 500 }}>{item.nombre}{item.esTemporario ? " *" : ""}</span>
                    <span style={{ width: 36, textAlign: "center", color: "var(--color-text-secondary)" }}>{item.qty}</span>
                    <span style={{ width: 70, textAlign: "right", color: "var(--color-text-secondary)" }}>$ {formatMoney(item.precio)}</span>
                    <span style={{ width: 80, textAlign: "right", fontWeight: 600 }}>$ {formatMoney(item.precio * item.qty)}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: "14px 0 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 18, fontWeight: 800 }}>TOTAL</span>
                <span style={{ fontSize: 22, fontWeight: 800 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</span>
              </div>
              {getCuentaItems(mesaActiva).some(i => i.esTemporario) && <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", fontStyle: "italic", paddingBottom: 8 }}>* Item temporario</div>}
              {cuentaActiva.notas && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", padding: "4px 0 12px" }}>Notas: {cuentaActiva.notas}</div>}
              <div style={{ textAlign: "center", fontSize: 11, color: "var(--color-text-tertiary)", padding: "10px 0 16px" }}>Gracias por su visita</div>
            </div>

            : <>
              <div style={{ padding: "12px 16px 0" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
                  {[
                    { id: "pedido", label: "Pedido" },
                    { id: "menu", label: "Menu" },
                    { id: "datos", label: "Datos" },
                    { id: "acciones", label: "Acciones" },
                  ].map((tab) => {
                    const active = mobilePanelTab === tab.id;
                    return <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setMobilePanelTab(tab.id);
                        if (tab.id === "pedido") resetMobileSections({ items: true, info: false, menu: false, temp: false, dividir: false });
                        if (tab.id === "menu") resetMobileSections({ items: false, info: false, menu: true, temp: false, dividir: false });
                        if (tab.id === "datos") resetMobileSections({ items: false, info: true, menu: false, temp: false, dividir: false });
                        if (tab.id === "acciones") resetMobileSections({ items: false, info: false, menu: false, temp: false, dividir: false });
                      }}
                      style={{
                        minHeight: 40,
                        borderRadius: 12,
                        border: `1px solid ${active ? "rgba(249,115,22,0.38)" : "var(--color-border-tertiary)"}`,
                        background: active ? "rgba(249,115,22,0.14)" : "var(--color-background-primary)",
                        color: active ? "#F59E0B" : "var(--color-text-secondary)",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        padding: "6px 8px",
                      }}
                    >{tab.label}</button>;
                  })}
                </div>
              </div>

              {/* Cliente y notas */}
              {mobilePanelTab === "datos" && cuentaActiva && <div style={{ padding: "12px 16px 0" }}>
                {renderMobilePanelSection(
                  "info",
                  "Datos de la mesa",
                  esMozo ? "Edita cliente y notas solo cuando haga falta." : "Completa cliente, responsable y notas si las necesitas.",
                  <div style={{ display: "grid", gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Cliente</div>
                      <input value={cuentaActiva.cliente || ""} onChange={e => updateClienteCuenta(mesaActiva, e.target.value)} placeholder="Cliente (opcional)" style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                    </div>
                    <div style={{ ...mobileActionGridStyle, alignItems: "start" }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Mozo</div>
                        <input value={cuentaActiva.mozo || ""} onChange={e => updateMozoCuenta(mesaActiva, e.target.value)} placeholder="Mozo" readOnly={esMozo} disabled={esMozo} style={{ width: "100%", boxSizing: "border-box", fontSize: 14, opacity: esMozo ? 0.8 : 1 }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Notas</div>
                        <input value={cuentaActiva.notas || ""} onChange={e => updateNotasCuenta(mesaActiva, e.target.value)} placeholder="Notas" style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                      </div>
                    </div>
                  </div>,
                )}
              </div>}

              {/* Items */}
              <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 4px" }}>
                <div style={{ display: "grid", gap: 12 }}>
                  {mobilePanelTab === "pedido" && renderMobilePanelSection(
                    "items",
                    "Items actuales",
                    itemsSectionSubtitle,
                    itemsMesaActiva.length === 0
                      ? <div style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: 13, padding: "8px 2px" }}>Sin items. Agrega del menu o crea un item temporario.</div>
                      : <div style={{ display: "grid", gap: 10 }}>
                          {itemsMesaActiva.map(item => (
                            <div key={item.id} style={{ ...mobileSectionCardStyle, display: "grid", gap: 10 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 6, lineHeight: 1.2 }}>
                                    {item.nombre}
                                    {item.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>temp</span>}
                                  </div>
                                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>$ {formatMoney(item.precio)} c/u</div>
                                </div>
                                <button onClick={() => eliminarItemCuenta(mesaActiva, item.id)} style={{ background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", width: 34, height: 34, borderRadius: 10, cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 16, flexShrink: 0 }}>x</button>
                              </div>
                              <div>
                                {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                                {getItemCargadoPor(item, cuentaActiva) && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4 }}>Agrego: {getItemCargadoPor(item, cuentaActiva)}</div>}
                              </div>
                              <input value={item.observacion || ""} onChange={(e) => updateObservacionItem(mesaActiva, item.id, e.target.value)} placeholder="Observacion" style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }} />
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <button onClick={() => cambiarQtyItem(mesaActiva, item.id, -1)} style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
                                  <span style={{ fontWeight: 700, fontSize: 15, minWidth: 24, textAlign: "center" }}>{item.qty}</span>
                                  <button onClick={() => cambiarQtyItem(mesaActiva, item.id, 1)} style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
                                </div>
                                <div style={{ textAlign: "right" }}>
                                  <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Subtotal</div>
                                  <div style={{ fontWeight: 800, fontSize: 16 }}>$ {formatMoney(item.precio * item.qty)}</div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>,
                    { count: itemsCount > 0 ? itemsCount : null, tone: "#D97706" },
                  )}

                  {/* Selector menu */}
                  {mobilePanelTab === "menu" && renderMobilePanelSection(
                    "menu",
                    "Agregar del menu",
                    "Busca rapido o filtra por categoria.",
                    <div style={{ display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button onClick={() => { setMobilePanelTab("pedido"); setBusquedaMenu(""); setCatActiva(null); }} style={{ background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 13, padding: "8px 12px", borderRadius: 10 }}>Ver pedido</button>
                      </div>
                      <input value={busquedaMenu} onChange={e => setBusquedaMenu(e.target.value)} placeholder="Buscar..." style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        <button onClick={() => setCatActiva(null)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 12, border: "0.5px solid var(--color-border-secondary)", background: !catActiva ? "var(--color-text-primary)" : "var(--color-background-primary)", color: !catActiva ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer" }}>Todo</button>
                        {cats.map(c => <button key={c} onClick={() => setCatActiva(catActiva === c ? null : c)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 12, border: "0.5px solid var(--color-border-secondary)", background: catActiva === c ? "var(--color-text-primary)" : "var(--color-background-primary)", color: catActiva === c ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer" }}>{c}</button>)}
                      </div>
                      <div style={{ maxHeight: 260, overflowY: "auto", display: "grid", gap: 8 }}>
                        {menuFiltrado.map(item => (
                          <div key={item.id} onClick={() => abrirPersonalizacionMesa(mesaActiva, item)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", cursor: "pointer", borderRadius: 14, fontSize: 13, background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)" }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: 14 }}>{item.nombre}</div>
                              <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>{item.cat}</div>
                            </div>
                            <span style={{ fontWeight: 700, color: "var(--color-text-primary)", whiteSpace: "nowrap" }}>$ {formatMoney(item.precio)}</span>
                          </div>
                        ))}
                        {menuFiltrado.length === 0 && <div style={{ padding: 10, fontSize: 12, color: "var(--color-text-secondary)", textAlign: "center" }}>Sin resultados</div>}
                      </div>
                    </div>,
                    { count: menuFiltrado.length > 0 ? menuFiltrado.length : null, tone: "#2563EB" },
                  )}

                  {mobilePanelTab === "acciones" && <div style={{ ...mobileSectionCardStyle, display: "grid", gap: 8 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>Acciones de la mesa</div>
                    <div style={mobileActionGridStyle}>
                      <Btn small full onClick={() => {
                        const nextOpen = !mobileActionsOpen;
                        setMobileActionsOpen(nextOpen);
                        resetMobileSections({ items: false, info: false, menu: false, temp: nextOpen, dividir: false });
                      }}>{mobileActionsOpen ? "Ocultar extras" : "Extras"}</Btn>
                      {itemsCount > 0 ? <Btn small full onClick={() => pedirCuenta(mesaActiva)}>Pedir cuenta</Btn> : <div />}
                      {itemsCount > 0 ? <Btn small full onClick={() => imprimirPreCuenta(mesaActiva)}>Pre-cuenta</Btn> : <div />}
                      {estadoActual === "ocupada" ? <Btn small full onClick={() => { setMoverMesaId(mesaActiva); setMesaDestinoMover(""); }}>Mover</Btn> : <div />}
                      {estadoActual === "ocupada" && itemsCount > 0 ? <Btn small full onClick={() => {
                        const nextShow = !showDividir;
                        setShowDividir(nextShow);
                        resetMobileSections({ items: false, info: false, menu: false, temp: false, dividir: nextShow });
                      }}>{showDividir ? "Cerrar dividir" : "Dividir"}</Btn> : <div />}
                      {estadoActual === "ocupada" && itemsCount > 0 ? <Btn small full onClick={() => imprimirComanda(mesaActiva)}>Comanda</Btn> : <div />}
                      {itemsCount > 0 ? <Btn small full onClick={() => setShowResumen(true)}>Ver resumen</Btn> : <div />}
                      {itemsCount > 0 ? <Btn small full danger onClick={() => cancelarMesa(mesaActiva)}>Cancelar mesa</Btn> : <div />}
                    </div>
                  </div>}

                  {/* Form item temporario */}
                  {mobilePanelTab === "acciones" && mobileActionsOpen && renderMobilePanelSection(
                    "temp",
                    "Item temporario",
                    "Crea un item rapido sin tocar el menu principal.",
                    <div style={{ display: "grid", gap: 10 }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 2 }}>Nombre</div>
                        <input value={tempNombre} onChange={e => setTempNombre(e.target.value)} placeholder="Ej: Menu infantil" style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 2 }}>Precio</div>
                        <input type="number" value={tempPrecio} onChange={e => setTempPrecio(e.target.value)} placeholder="0" style={{ width: "100%", boxSizing: "border-box", fontSize: 14 }} />
                      </div>
                      <div style={mobileActionGridStyle}>
                        <Btn small full primary disabled={!tempNombre.trim() || !tempPrecio} onClick={() => {
                          agregarItemCuenta(mesaActiva, { nombre: tempNombre.trim(), precio: Number(tempPrecio) }, true);
                          setTempNombre(""); setTempPrecio(""); setMobileActionsOpen(false); setMobilePanelTab("pedido");
                          if (typeof notify === "function") notify("Item temporario agregado", "success");
                        }}>Agregar</Btn>
                        <Btn small full onClick={() => { setTempNombre(""); setTempPrecio(""); setMobileActionsOpen(false); }}>Cancelar</Btn>
                      </div>
                    </div>,
                    { tone: "#7C3AED" },
                  )}

                  {/* Panel dividir cuenta */}
                  {mobilePanelTab === "acciones" && showDividir && renderMobilePanelSection(
                    "dividir",
                    "Dividir cuenta",
                    "Calcula un estimado por persona sin salir de la mesa.",
                    <div style={{ display: "grid", gap: 12 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
                        <span style={{ fontSize: 13 }}>Personas:</span>
                        <button onClick={() => setNPersonas(p => Math.max(2, p - 1))} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
                        <span style={{ fontWeight: 700, fontSize: 16, minWidth: 24, textAlign: "center" }}>{nPersonas}</span>
                        <button onClick={() => setNPersonas(p => p + 1)} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Total</div>
                          <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(totalMesaActual)}</div>
                        </div>
                        <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Por persona</div>
                          <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(Math.ceil(totalMesaActual / nPersonas))}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: "center" }}>
                        <button onClick={() => setShowDividir(false)} style={{ fontSize: 12, background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)", textDecoration: "underline" }}>Cerrar</button>
                      </div>
                    </div>,
                    { tone: "#B45309" },
                  )}
                </div>
              </div>
            </>}

            {/* Footer */}
            <div style={{ padding: "14px 16px 16px", borderTop: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)" }}>
              {showResumen ? <>
                <div style={mobileActionGridStyle}>
                  <Btn small full onClick={() => { setShowResumen(false); setMobileActionsOpen(false); setMobilePanelTab("pedido"); }}>Volver a editar</Btn>
                  <Btn small full danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar y cerrar" : "Cancelar mesa"}</Btn>
                </div>
              </> : <>
                <div style={{ ...mobileSectionCardStyle, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px" }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Total actual</span>
                  <span style={{ fontSize: 22, fontWeight: 800 }}>$ {formatMoney(totalMesaActual)}</span>
                </div>
                <div style={{ ...mobileActionGridStyle, marginBottom: 8 }}>
                  <Btn small full onClick={() => {
                    const nextTab = mobilePanelTab === "menu" ? "pedido" : "menu";
                    setMobilePanelTab(nextTab);
                    resetMobileSections(nextTab === "menu"
                      ? { items: false, info: false, menu: true, temp: false, dividir: false }
                      : { items: true, info: false, menu: false, temp: false, dividir: false });
                  }}>
                    {mobilePanelTab === "menu" ? "Ver pedido" : "Ver menu"}
                  </Btn>
                  <Btn small full onClick={() => {
                    setMobilePanelTab("acciones");
                    resetMobileSections({ items: false, info: false, menu: false, temp: false, dividir: false });
                  }}>Acciones</Btn>
                </div>
                <div style={mobileActionGridStyle}>
                  <Btn small full danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar" : "Cancelar"}</Btn>
                  <Btn small full onClick={() => { setShowResumen(true); setMobileActionsOpen(false); }} disabled={itemsCount === 0}>Resumen</Btn>
                </div>
              </>}
            </div>
          </>}
        </div>
      </div>;
    })()}
  </div></>;
}
