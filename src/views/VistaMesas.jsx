import {Sheet,SplitBill,TableDetail} from './TableService';
import {allocate,balance,cents,paid,pendingItems,sendRound,serviceKey,tableStatus} from '../lib/tableService';
import GuidedHelp from '../ui/GuidedHelp';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  acquireMesaLock,
  fetchMesasPresence,
  fetchMesasState,
  heartbeatMesasPresence,
  releaseMesaLock,
  unregisterMesasPresence,
  upsertMesasState,
} from "../lib/db";
import { isMenuItemAvailableNow } from "../lib/itemAvailability";
import { mergeMesasChanges } from "../lib/mesasConcurrency";
import { commerceDateKey, commerceDateTime, commerceTime } from "../lib/commerceTime";
import { formatCommercePrice, commerceCurrency } from "../lib/commerceCurrency";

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
  { id: "banqueta", label: "Banqueta" },
  { id: "silla", label: "Silla" },
];
const ALLOWED_MESA_FORMAS_CLIENT = new Set(FORMAS.map((f) => f.id));

const PLANO_DEFAULT_WIDTH = 1080;
const PLANO_DEFAULT_HEIGHT = 640;
const PLANO_MIN_WIDTH = 720;
const PLANO_MAX_WIDTH = 2400;
const PLANO_MIN_HEIGHT = 420;
const PLANO_MAX_HEIGHT = 1600;
const PLANO_PADDING = 28;
const SNAP_SIZE = 20;
const PLANO_OBJETO_MIN = 24;
const PLANO_OBJETO_MAX = 50000;

const OBJETOS_PLANO_TIPOS = [
  { id: "barra", label: "Barra", icon: "BAR", defaultW: 180, defaultH: 40, color: "#78716c", bg: "linear-gradient(135deg, #78716c, #57534e)" },
  { id: "escenario", label: "Escenario", icon: "ESC", defaultW: 180, defaultH: 90, color: "#7c3aed", bg: "linear-gradient(135deg, #8b5cf6, #7c3aed)" },
  { id: "columna", label: "Columna", icon: "COL", defaultW: 54, defaultH: 54, color: "#4b5563", bg: "linear-gradient(135deg, #6b7280, #4b5563)" },
  { id: "puerta", label: "Puerta", icon: "IN", defaultW: 96, defaultH: 28, color: "#2563eb", bg: "linear-gradient(135deg, #3b82f6, #2563eb)" },
  { id: "caja", label: "Caja", icon: "CAJ", defaultW: 120, defaultH: 48, color: "#059669", bg: "linear-gradient(135deg, #10b981, #059669)" },
  { id: "texto", label: "Texto", icon: "TXT", defaultW: 100, defaultH: 30, color: "#64748b", bg: "linear-gradient(135deg, #94a3b8, #64748b)" },
];
const LARGO_MIN = 1;
const LARGO_MAX = 2.4;
const MESA_LOCK_TTL_MS = 45_000;
const MESA_LOCK_HEARTBEAT_MS = 15_000;
const MESAS_REMOTE_SYNC_MS = 2_500;
const MESAS_PRESENCE_HEARTBEAT_MS = 10_000;
const MESAS_PERSIST_RETRIES = 3;
const MESAS_PERSIST_RETRY_DELAY_MS = 450;
const PAYMENT_METHODS = [
  { id: "efectivo", label: "Efectivo" },
  { id: "transferencia", label: "Transferencia" },
  { id: "tarjeta", label: "Tarjeta" },
  { id: "otro", label: "Otro" },
];
const MENU_SECTOR_ENTRIES = [
  { id: "cocina", label: "Cocina" },
  { id: "barra", label: "Barra" },
  { id: "cafeteria", label: "Cafeteria" },
  { id: "caja", label: "Caja" },
  { id: "otros", label: "Otros" },
];
const MENU_SECTOR_IDS = new Set(MENU_SECTOR_ENTRIES.map((entry) => entry.id));
const DEFAULT_SALON_SECTORES = [
  { id: "salon", label: "Salón" },
  { id: "vereda", label: "Vereda" },
  { id: "patio", label: "Patio" },
  { id: "planta_alta", label: "Planta alta" },
];
const RESERVA_ESTADOS = [
  { id: "pendiente", label: "Pendiente", color: "#B45309", bg: "#FFF7E6" },
  { id: "confirmada", label: "Confirmada", color: "#2563EB", bg: "#EFF6FF" },
  { id: "presente", label: "Cliente presente", color: "#15803D", bg: "#F0FDF4" },
  { id: "cancelada", label: "Cancelada", color: "#B91C1C", bg: "#FEF2F2" },
];
const MESAS_HELP_TOPICS = [
  ["Plano y sectores", "Cada sector tiene su propio plano, tamaño y distribución. Desde Editar podés crear sectores, elegir un tamaño, ajustarlo al contenido y acomodar sus mesas sin mezclar layouts. Los números de mesa son únicos en todo el comercio."],
  ["Abrir una mesa", "Seleccioná una mesa libre y abrila para comenzar una cuenta. Podés guardar cliente, mozo y notas."],
  ["Rondas y avisos", "Abrí Comanda, revisá los productos nuevos y enviá la ronda. En Avisos cada sector puede marcar lo que está listo. El mozo confirma la entrega."],
  ["QR por cuenta", "En Servicio y QR generá el código para esta mesa. Permite llamar al mozo y solicitar la cuenta. El encargado puede habilitar pedidos que requieren revisión."],
  ["Productos", "Agregá productos del menú, cantidades, variantes, ingredientes y observaciones directamente en la cuenta."],
  ["Reservas", "Guardá cliente, teléfono, fecha, hora, personas y estado. El listado permite buscar, confirmar, marcar presencia o cancelar."],
  ["Mover o unir cuentas", "Mové toda la cuenta a otra mesa. Si la mesa destino ya tiene productos, ambas cuentas se fusionan."],
  ["Dividir y cobrar", "En Cobrar elegí Dividir y cobrar. Registrá cada pago por producto, por partes iguales o por importe. Verificá el saldo antes de cerrar."],
  ["Propina y descuentos", "Al cobrar podés registrar descuento y propina por separado para que el cierre de turno sea claro."],
  ["Historial y cierre", "Consultá ventas, medios de pago, descuentos, propinas y desempeño por mozo. También podés reimprimir o reabrir una mesa."],
  ["Auditoría", "La actividad de cada cuenta registra quién agregó, eliminó o modificó productos y movimientos."],
  ["Trabajo simultáneo", "Una mesa queda bloqueada mientras otro usuario la edita, evitando que dos equipos pisen la misma cuenta."],
  ["Modo offline", "Sin internet podés seguir trabajando. Los cambios quedan guardados en el dispositivo y se sincronizan al volver la conexión."],
  ["Accesos de mozos", "Cada mozo entra desde el enlace propio del comercio: /nombre-del-comercio/mozos. El administrador genera un PIN personal en Mi equipo y puede pausar su acceso."],
];

function normalizeReservaEstado(value) {
  return RESERVA_ESTADOS.some((entry) => entry.id === value) ? value : "pendiente";
}

function createActividad(tipo, detalle, usuario) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, tipo, detalle, usuario, fecha: new Date().toISOString() };
}

function createSectorId(value, fallback = "sector") {
  const normalized = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36);
  return normalized || fallback;
}

function normalizePlanoConfigClient(input, fallback = null) {
  const source = input && typeof input === "object" ? input : (fallback && typeof fallback === "object" ? fallback : {});
  return {
    width: clamp(Math.round(Number(source?.width) || PLANO_DEFAULT_WIDTH), PLANO_MIN_WIDTH, PLANO_MAX_WIDTH),
    height: clamp(Math.round(Number(source?.height) || PLANO_DEFAULT_HEIGHT), PLANO_MIN_HEIGHT, PLANO_MAX_HEIGHT),
  };
}

function normalizeSectoresSalon(input, mesas = [], objetos = [], fallbackPlano = null) {
  const legacyPlano = normalizePlanoConfigClient(fallbackPlano);
  const hasExplicitSectors = Array.isArray(input);
  const source = hasExplicitSectors ? input : DEFAULT_SALON_SECTORES;
  const sectors = [];
  const usedIds = new Set();
  const append = (entry, index = 0) => {
    const rawLabel = typeof entry === "string" ? entry : entry?.label;
    const label = String(rawLabel || `Sector ${index + 1}`).trim().slice(0, 48);
    if (!label) return;
    const baseId = createSectorId(typeof entry === "string" ? entry : entry?.id || label, `sector_${index + 1}`);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) id = `${baseId}_${suffix++}`.slice(0, 40);
    usedIds.add(id);
    sectors.push({ id, label, plano: normalizePlanoConfigClient(typeof entry === "string" ? null : entry?.plano, legacyPlano) });
  };
  source.forEach(append);
  [...(Array.isArray(mesas) ? mesas : []), ...(Array.isArray(objetos) ? objetos : [])].forEach((entry) => {
    const id = createSectorId(entry?.sectorSalon || "salon", "salon");
    if (usedIds.has(id)) return;
    const defaultSector = DEFAULT_SALON_SECTORES.find((sector) => sector.id === id);
    append({ id, label: defaultSector?.label || String(entry?.sectorSalon || id).replace(/_/g, " ") }, sectors.length);
  });
  if (sectors.length === 0) append(DEFAULT_SALON_SECTORES[0], 0);
  return sectors.slice(0, 30);
}

function getSectorPlanoConfig(sectores, sectorId, fallback = null) {
  const sector = (Array.isArray(sectores) ? sectores : []).find((entry) => entry.id === sectorId)
    || (Array.isArray(sectores) ? sectores[0] : null);
  return normalizePlanoConfigClient(sector?.plano, fallback);
}

function snapToGrid(value) {
  return Math.round(value / SNAP_SIZE) * SNAP_SIZE;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getPlanoObjetoMaxWidth(planoWidth) {
  const safeWidth = Number(planoWidth) || PLANO_DEFAULT_WIDTH;
  return Math.max(PLANO_OBJETO_MIN, Math.min(PLANO_OBJETO_MAX, Math.floor(safeWidth - (PLANO_PADDING * 2))));
}

function getPlanoObjetoMaxHeight(planoHeight) {
  const safeHeight = Number(planoHeight) || PLANO_DEFAULT_HEIGHT;
  return Math.max(PLANO_OBJETO_MIN, Math.min(PLANO_OBJETO_MAX, Math.floor(safeHeight - (PLANO_PADDING * 2))));
}

function getMesaRotacion(mesa) {
  return Number(mesa?.rotacion) === 90 ? 90 : 0;
}

function getMesaLargoFactor(mesa) {
  return clamp(Number(mesa?.largoFactor) || 1, LARGO_MIN, LARGO_MAX);
}

function getMesaVisualSize(mesa) {
  if (mesa?.forma === "banqueta") {
    return { width: 56, height: 56, borderRadius: "50%" };
  }
  if (mesa?.forma === "silla") {
    return { width: 44, height: 44, borderRadius: "50%" };
  }
  const sillas = Number(mesa?.sillas || 4);
  if (sillas === 1) {
    return { width: 44, height: 44, borderRadius: "50%" };
  }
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

function MesaPlanoSvg({ mesa, stroke = "#16A34A", fill = "#F0FDF4", textColor = stroke, selected = false, showNumber = true }) {
  const forma = String(mesa?.forma || "cuadrada");
  const sillas = Math.max(1, Math.min(12, Number(mesa?.sillas || 1)));
  const isChair = forma === "silla";
  const isBench = forma === "banqueta";
  const isRound = forma === "redonda" || (!isBench && !isChair && sillas === 1);
  const isRect = forma === "rectangular";
  const chairPositions = [
    { x: 42, y: 2, w: 16, h: 11, rx: 4 },
    { x: 42, y: 87, w: 16, h: 11, rx: 4 },
    { x: 2, y: 42, w: 11, h: 16, rx: 4 },
    { x: 87, y: 42, w: 11, h: 16, rx: 4 },
    { x: 20, y: 2, w: 16, h: 11, rx: 4 },
    { x: 64, y: 87, w: 16, h: 11, rx: 4 },
    { x: 2, y: 20, w: 11, h: 16, rx: 4 },
    { x: 87, y: 64, w: 11, h: 16, rx: 4 },
    { x: 64, y: 2, w: 16, h: 11, rx: 4 },
    { x: 20, y: 87, w: 16, h: 11, rx: 4 },
    { x: 2, y: 64, w: 11, h: 16, rx: 4 },
    { x: 87, y: 20, w: 11, h: 16, rx: 4 },
  ];
  return <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true" focusable="false" style={{ display: "block", overflow: "visible", filter: selected ? "drop-shadow(0 5px 8px rgba(37,99,235,.24))" : "drop-shadow(0 3px 5px rgba(15,23,42,.14))" }}>
    {isChair ? <>
      <rect x="22" y="14" width="56" height="22" rx="10" fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <rect x="18" y="31" width="64" height="52" rx="16" fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <path d="M29 81v12M71 81v12" stroke={stroke} strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </> : isBench ? <>
      <rect x="8" y="20" width="84" height="24" rx="11" fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <rect x="8" y="40" width="84" height="39" rx="13" fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <path d="M20 78v13M80 78v13" stroke={stroke} strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </> : <>
      {chairPositions.slice(0, sillas).map((chair, index) => <rect key={index} {...chair} fill="#fff" stroke={stroke} strokeWidth="3" vectorEffect="non-scaling-stroke" />)}
      {isRound
        ? <circle cx="50" cy="50" r="32" fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />
        : <rect x={isRect ? 12 : 20} y={isRect ? 24 : 20} width={isRect ? 76 : 60} height={isRect ? 52 : 60} rx={isRect ? 14 : 17} fill={fill} stroke={stroke} strokeWidth="4" vectorEffect="non-scaling-stroke" />}
    </>}
    {showNumber && <text x="50" y={isBench ? "64" : isChair ? "67" : "57"} textAnchor="middle" fill={textColor} fontSize={String(mesa?.numero || "").length > 2 ? "23" : "29"} fontWeight="900" fontFamily="system-ui, sans-serif" style={{ paintOrder: "stroke", stroke: "rgba(255,255,255,.55)", strokeWidth: 1.5 }}>{mesa?.numero}</text>}
  </svg>;
}

function isMesaFormaCircular(forma) {
  const f = String(forma || "");
  return f === "redonda" || f === "banqueta" || f === "silla";
}

function isMesaCircularVisual(mesa) {
  return isMesaFormaCircular(mesa?.forma) || Number(mesa?.sillas || 0) === 1;
}

function isLegacyMesaPosition(mesa) {
  const x = Number(mesa?.x);
  const y = Number(mesa?.y);
  return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 4 && y >= 0 && y <= 20;
}

function getMesaPlanoPosition(mesa, pw, ph) {
  const planoW = pw || PLANO_DEFAULT_WIDTH;
  const planoH = ph || PLANO_DEFAULT_HEIGHT;
  const size = getMesaVisualSize(mesa);
  const maxX = planoW - size.width - PLANO_PADDING;
  const maxY = planoH - size.height - PLANO_PADDING;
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
  const timeMs = new Date(iso).getTime();
  if (!Number.isFinite(timeMs)) return "";
  const diff = Math.max(0, Math.floor((Date.now() - timeMs) / 60000));
  if (diff < 1) return "recién";
  if (diff < 60) return `${diff} min`;
  return `${Math.floor(diff / 60)}h ${diff % 60}m`;
}

function formatFechaHora(iso, commerce) {
  if (!iso) return "-";
  return commerceDateTime(iso, commerce);
}

function formatDateInputValue(value, commerce) {
  return commerceDateKey(value, commerce);
}

function formatHoraCorta(value, commerce) {
  if (!value) return "";
  return commerceTime(value, commerce);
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

function getDeselectedDefaultIngredientes(item, selectionMap = {}) {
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
}

function getIngredientesResumen(ingredientes = [], commerce) {
  if (!Array.isArray(ingredientes) || ingredientes.length === 0) return "";
  return ingredientes.map((ingrediente) => {
    const extra = Number(ingrediente?.extra || 0);
    return extra > 0
      ? `${ingrediente.nombre} (+${formatCommercePrice(extra, commerce)})`
      : ingrediente.nombre;
  }).join(", ");
}

function getIngredientesQuitadosResumen(ingredientes = []) {
  if (!Array.isArray(ingredientes) || ingredientes.length === 0) return "";
  return ingredientes
    .map((ingrediente) => String(ingrediente?.nombre || "").trim())
    .filter(Boolean)
    .join(", ");
}

function normalizeMesaItemSector(sector, fallback = "cocina") {
  const value = String(sector || "").trim().toLowerCase();
  if (MENU_SECTOR_IDS.has(value)) return value;
  return MENU_SECTOR_IDS.has(fallback) ? fallback : "cocina";
}

function getMesaItemSectorLabel(sector) {
  return MENU_SECTOR_ENTRIES.find((entry) => entry.id === normalizeMesaItemSector(sector))?.label || "Cocina";
}

function getMesaItemUnidadesActivas(item) {
  return (Array.isArray(item?.unidades) ? item.unidades : [])
    .filter((unidad) => unidad?.on !== false && Number(unidad?.precio || 0) > 0)
    .map((unidad, index) => ({
      id: Number(unidad?.id || index + 1),
      nombre: String(unidad?.nombre || `Variedad ${index + 1}`).trim(),
      precio: Number(unidad?.precio || 0),
    }));
}

function getMesaItemDisplayName(item) {
  const nombre = String(item?.nombre || "Producto");
  const unidad = String(item?.unidad?.nombre || "").trim();
  return unidad ? `${nombre} (${unidad})` : nombre;
}

function getItemMergeKey(item) {
  return JSON.stringify({
    sourceItemId: item?.sourceItemId || null,
    nombre: String(item?.nombre || ""),
    precio: Number(item?.precio || 0),
    unidad: item?.unidad ? `${item.unidad.id || ""}:${item.unidad.nombre || ""}` : "",
    esTemporario: item?.esTemporario === true,
    observacion: String(item?.observacion || "").trim(),
    cargadoPorUsuario: String(item?.cargadoPorUsuario || ""),
    cargadoPor: String(item?.cargadoPor || ""),
    sector: normalizeMesaItemSector(item?.sector, item?.esTemporario ? "otros" : "cocina"),
    ingredientes: (item?.ingredientes || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}:${Number(ingrediente?.extra || 0)}`),
    ingredientesQuitados: (item?.ingredientesQuitados || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}`),
  });
}

function getItemCargadoPor(item) {
  return String(item?.cargadoPor || item?.mozo || "").trim();
}

function getHistorialCobradoPor(entry) {
  return String(entry?.cobradoPor || entry?.cajero || "").trim();
}

function isHistorialCancelado(entry) {
  return entry?.cancelada === true || String(entry?.estadoCierre || "").trim().toLowerCase() === "cancelada";
}

function getHistorialCanceladoPor(entry) {
  return String(entry?.canceladaPor || "").trim();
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
    sector: normalizeMesaItemSector(item?.sector, item?.esTemporario ? "otros" : "cocina"),
    ingredientes: (item?.ingredientes || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}:${Number(ingrediente?.extra || 0)}`),
    ingredientesQuitados: (item?.ingredientesQuitados || []).map((ingrediente) => `${ingrediente?.id || ingrediente?.nombre}:${ingrediente?.nombre}`),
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
    propina: "",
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
  if (!comercioId) return { layoutKey: null, cuentasKey: null, historialKey: null, objetosKey: null, planoKey: null, sectoresKey: null, pendingKey: null };
  return {
    layoutKey: `mesas_layout_${comercioId}`,
    cuentasKey: `mesas_cuentas_${comercioId}`,
    historialKey: `mesas_historial_${comercioId}`,
    objetosKey: `mesas_objetos_${comercioId}`,
    planoKey: `mesas_plano_${comercioId}`,
    sectoresKey: `mesas_sectores_${comercioId}`,
    pendingKey: `mesas_pending_sync_${comercioId}`,
  };
}

function normalizeSectorViewport(entry, minZoom = 0.25) {
  const zoom = Number(entry?.zoom);
  const x = Number(entry?.pan?.x);
  const y = Number(entry?.pan?.y);
  if (!Number.isFinite(zoom) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    zoom: clamp(zoom, minZoom, 3),
    pan: { x: clamp(x, -5000, 5000), y: clamp(y, -5000, 5000) },
  };
}

function readMesasViewportPreferences(comercioId) {
  const empty = { mapa: {}, editor: {} };
  if (typeof window === "undefined" || !comercioId) return empty;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(`mesas_viewports_${comercioId}`) || "null");
    if (!parsed || typeof parsed !== "object") return empty;
    const normalizeMode = (mode, minZoom) => Object.fromEntries(
      Object.entries(mode && typeof mode === "object" ? mode : {})
        .map(([sectorId, entry]) => [sectorId, normalizeSectorViewport(entry, minZoom)])
        .filter(([, entry]) => Boolean(entry)),
    );
    return {
      mapa: normalizeMode(parsed.mapa, 0.5),
      editor: normalizeMode(parsed.editor, 0.25),
    };
  } catch {
    return empty;
  }
}

function writeMesasViewportPreferences(comercioId, preferences) {
  if (typeof window === "undefined" || !comercioId) return;
  try {
    window.localStorage.setItem(`mesas_viewports_${comercioId}`, JSON.stringify(preferences));
  } catch {
    // La vista sigue funcionando aunque el navegador no permita persistir preferencias.
  }
}

function readMesasDisplayMode(comercioId, fallback = "plano") {
  if (typeof window === "undefined" || !comercioId) return fallback;
  try {
    const saved = window.localStorage.getItem(`mesas_display_mode_${comercioId}`);
    return saved === "compacta" || saved === "plano" ? saved : fallback;
  } catch {
    return fallback;
  }
}

function writeMesasDisplayMode(comercioId, mode) {
  if (typeof window === "undefined" || !comercioId) return;
  try {
    window.localStorage.setItem(`mesas_display_mode_${comercioId}`, mode === "compacta" ? "compacta" : "plano");
  } catch {
    // La preferencia visual no debe bloquear la operación de mesas.
  }
}

function isMesasConnectionError(error) {
  const status = Number(error?.status || 0);
  const message = String(error?.message || "").toLowerCase();
  return status === 0
    || message.includes("backend http no configurado")
    || message.includes("failed to fetch")
    || message.includes("no se pudo conectar");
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
  const plano = normalizePlanoConfigClient(input?.plano);
  const mesas = (Array.isArray(input?.mesas) ? input.mesas : []).map((mesa = {}, idx) => {
    const formaRaw = String(mesa?.forma || "").trim();
    const forma = ALLOWED_MESA_FORMAS_CLIENT.has(formaRaw) ? formaRaw : "cuadrada";
    const sillas = (forma === "banqueta" || forma === "silla")
      ? 1
      : Math.max(1, Math.floor(Number(mesa?.sillas || 4) || 4));
    return {
      ...mesa,
      id: Number(mesa?.id || idx + 1),
      forma,
      sillas,
      sectorSalon: String(mesa?.sectorSalon || "salon"),
      reserva: mesa?.reserva ? { ...mesa.reserva, estado: normalizeReservaEstado(mesa.reserva.estado) } : null,
    };
  });
  const cuentas = input?.cuentas && typeof input.cuentas === "object" ? input.cuentas : {};
  const historial = Array.isArray(input?.historial) ? input.historial : [];
  const objetos = (Array.isArray(input?.objetos) ? input.objetos : []).map((objeto) => ({
    ...objeto,
    sectorSalon: String(objeto?.sectorSalon || "salon"),
    orientacionTexto: objeto?.orientacionTexto === "vertical" ? "vertical" : "horizontal",
  }));
  const sectores = normalizeSectoresSalon(input?.sectores, mesas, objetos, plano);
  const sectorIds = new Set(sectores.map((sector) => sector.id));
  const fallbackSectorId = sectores[0]?.id || "salon";
  const mesasConSector = mesas.map((mesa) => ({ ...mesa, sectorSalon: sectorIds.has(mesa.sectorSalon) ? mesa.sectorSalon : fallbackSectorId }));
  const objetosConSector = objetos.map((objeto) => ({ ...objeto, sectorSalon: sectorIds.has(objeto.sectorSalon) ? objeto.sectorSalon : fallbackSectorId }));
  return { mesas: mesasConSector, cuentas, historial, objetos: objetosConSector, plano, sectores };
}

function preserveMesaSpecialForms(nextState = {}, fallbackState = {}) {
  const fallbackMesas = Array.isArray(fallbackState?.mesas) ? fallbackState.mesas : [];
  const fallbackById = new Map(fallbackMesas.map((mesa) => [Number(mesa?.id || 0), String(mesa?.forma || "")]));
  const nextMesas = Array.isArray(nextState?.mesas) ? nextState.mesas : [];
  const mesas = nextMesas.map((mesa) => {
    const currentForma = String(mesa?.forma || "");
    const fallbackForma = fallbackById.get(Number(mesa?.id || 0)) || "";
    const fallbackIsSpecial = fallbackForma === "silla" || fallbackForma === "banqueta";
    const downgraded = currentForma === "cuadrada" || !currentForma;
    if (!fallbackIsSpecial || !downgraded) return mesa;
    return { ...mesa, forma: fallbackForma, sillas: 1 };
  });
  return { ...nextState, mesas };
}

function readMesasLocalState(comercioId) {
  if (typeof window === "undefined" || !comercioId) return normalizeMesasStatePayload({});
  const { layoutKey, cuentasKey, historialKey, objetosKey, planoKey, sectoresKey } = getMesasLocalKeys(comercioId);
  try {
    const mesas = layoutKey ? JSON.parse(window.localStorage.getItem(layoutKey) || "[]") : [];
    const cuentas = cuentasKey ? JSON.parse(window.localStorage.getItem(cuentasKey) || "{}") : {};
    const historial = historialKey ? JSON.parse(window.localStorage.getItem(historialKey) || "[]") : [];
    const objetos = objetosKey ? JSON.parse(window.localStorage.getItem(objetosKey) || "[]") : [];
    const plano = planoKey ? JSON.parse(window.localStorage.getItem(planoKey) || "null") : null;
    const sectores = sectoresKey ? JSON.parse(window.localStorage.getItem(sectoresKey) || "null") : null;
    return normalizeMesasStatePayload({ mesas, cuentas, historial, objetos, plano, sectores });
  } catch {
    return normalizeMesasStatePayload({});
  }
}

function writeMesasLocalState(comercioId, state) {
  if (typeof window === "undefined" || !comercioId) return;
  const { layoutKey, cuentasKey, historialKey, objetosKey, planoKey, sectoresKey } = getMesasLocalKeys(comercioId);
  const normalized = normalizeMesasStatePayload(state);
  try {
    if (layoutKey) window.localStorage.setItem(layoutKey, JSON.stringify(normalized.mesas));
    if (cuentasKey) window.localStorage.setItem(cuentasKey, JSON.stringify(normalized.cuentas));
    if (historialKey) window.localStorage.setItem(historialKey, JSON.stringify(normalized.historial));
    if (objetosKey) window.localStorage.setItem(objetosKey, JSON.stringify(normalized.objetos || []));
    if (planoKey) window.localStorage.setItem(planoKey, JSON.stringify(normalized.plano || null));
    if (sectoresKey) window.localStorage.setItem(sectoresKey, JSON.stringify(normalized.sectores || []));
  } catch {
    // ignore
  }
}

function readMesasRemoteBase(comercioId) {
  try { return JSON.parse(window.localStorage.getItem(`mesas_remote_base_${comercioId}`) || "null"); }
  catch { return null; }
}
function readMesasConflictBackup(comercioId) {
  try { return JSON.parse(window.localStorage.getItem(`mesas_conflict_unresolved_${comercioId}`) || "null"); }
  catch { return null; }
}
function rememberMesasRemoteBase(comercioId, state) {
  try { window.localStorage.setItem(`mesas_remote_base_${comercioId}`, JSON.stringify(state)); }
  catch { /* Pending state also carries its base when storage is available. */ }
  return state;
}

function readMesasPendingState(comercioId) {
  if (typeof window === "undefined" || !comercioId) return null;
  const { pendingKey } = getMesasLocalKeys(comercioId);
  try {
    const raw = pendingKey ? window.localStorage.getItem(pendingKey) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.state) return null;
    return {
      state: normalizeMesasStatePayload(parsed.state),
      baseState: parsed.baseState || null,
      savedAt: String(parsed.savedAt || ""),
    };
  } catch {
    return null;
  }
}

function writeMesasPendingState(comercioId, state, baseState = null) {
  if (typeof window === "undefined" || !comercioId) return;
  const { pendingKey } = getMesasLocalKeys(comercioId);
  try {
    window.localStorage.setItem(pendingKey, JSON.stringify({
      state: normalizeMesasStatePayload(state),
      baseState,
      savedAt: new Date().toISOString(),
    }));
  } catch {
    // La cache principal sigue siendo el respaldo si el almacenamiento esta lleno.
  }
}

function clearMesasPendingState(comercioId) {
  if (typeof window === "undefined" || !comercioId) return;
  const { pendingKey } = getMesasLocalKeys(comercioId);
  try {
    if (pendingKey) window.localStorage.removeItem(pendingKey);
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
  const comercioLocation = comercio?.contacto || comercio || {};
  const currency = commerceCurrency(comercioLocation);
  const formatMoney = (v) => formatCommercePrice(v, comercioLocation, { withoutSymbol: true });
  const formatPrice = (v) => formatCommercePrice(v, comercioLocation);
  const formatFechaHora = (iso) => commerceDateTime(iso, comercioLocation);
  const formatDateInputValue = (value) => commerceDateKey(value, comercioLocation);
  const formatHoraCorta = (value) => commerceTime(value, comercioLocation);
  const viewportPreferencesRef = useRef(readMesasViewportPreferences(cId));
  const editorActiveSectorRef = useRef(null);
  const mapaActiveSectorRef = useRef(null);
  const displayModeSkipPersistRef = useRef(false);
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const planoRef = useRef(null);
  const editorViewportRef = useRef(null);
  const dragMesaRef = useRef(null);
  const mesaActivaRef = useRef(null);
  const vistaRef = useRef("mapa");
  const tabOwnerRef = useRef(getMesaTabOwnerId());
  const mesasStateRef = useRef({ mesas: [], cuentas: {}, historial: [], objetos: [], plano: null });
  const remoteUpdatedAtRef = useRef("");
  const localDirtyRef = useRef(false);
  const localMutationBarrierUntilRef = useRef(0);
  const suppressNextSaveRef = useRef(false);
  const remoteSyncInFlightRef = useRef(false);
  const layoutInteractionRef = useRef(false);
  const mesasPresenceEnabledRef = useRef(true);
  const isOnlineRef = useRef(typeof navigator === "undefined" ? true : navigator.onLine);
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

  const markLocalMesasMutation = useCallback((windowMs = 2500) => {
    localDirtyRef.current = true;
    localMutationBarrierUntilRef.current = Math.max(
      localMutationBarrierUntilRef.current,
      Date.now() + Math.max(250, Number(windowMs || 0) || 0),
    );
  }, []);

  const hasPendingLocalMesasMutations = useCallback(() => (
    localDirtyRef.current
    || Date.now() < localMutationBarrierUntilRef.current
    || Boolean(saveTimerRef.current)
    || Boolean(persistQueuedStateRef.current)
    || Boolean(persistRetryTimerRef.current)
    || persistLoopRunningRef.current
  ), []);

  // Persistencia (DB + cache local)
  const [mesas, setMesas] = useState(() => readMesasLocalState(cId).mesas);
  const [cuentas, setCuentas] = useState(() => readMesasLocalState(cId).cuentas);
  const [historial, setHistorial] = useState(() => readMesasLocalState(cId).historial);
  const [sectoresSalon, setSectoresSalon] = useState(() => readMesasLocalState(cId).sectores);
  const [mesasHydrated, setMesasHydrated] = useState(false);
  const [mesasPresence, setMesasPresence] = useState([]);
  const [isOnline, setIsOnline] = useState(isOnlineRef.current);
  const [hasPendingOfflineSync, setHasPendingOfflineSync] = useState(() => Boolean(readMesasPendingState(cId)));
  const [syncConflict, setSyncConflict] = useState("");
  const syncConflictRef = useRef(false);
  const conflictBackupRef = useRef(null);
  const remoteBaseRef = useRef(readMesasPendingState(cId)?.baseState || readMesasRemoteBase(cId));
  const flagSyncConflict = (message) => {
    syncConflictRef.current = true;
    setSyncConflict(message);
    const backup = conflictBackupRef.current || readMesasPendingState(cId) || { state: mesasStateRef.current, baseState: remoteBaseRef.current };
    conflictBackupRef.current = backup;
    try { window.localStorage.setItem(`mesas_conflict_unresolved_${cId}`, JSON.stringify(backup)); }
    catch { /* Keep the in-memory backup available for download. */ }
  };
  const loadWarnedRef = useRef(false);
  const saveWarnedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const persistLoopRunningRef = useRef(false);
  const persistLoopPromiseRef = useRef(null);
  const persistQueuedStateRef = useRef(null);
  const persistRetryTimerRef = useRef(null);
  const mesasAuthErrorHandledRef = useRef(false);
  const layoutEditBaseRef = useRef(null);
  const layoutEditModeRef = useRef(false);

  const onBackRef = useRef(onBack);
  const onLogoutRef = useRef(onLogout);
  useEffect(() => { onBackRef.current = onBack; }, [onBack]);
  useEffect(() => { onLogoutRef.current = onLogout; }, [onLogout]);
  const handleMesasAuthError = useCallback(() => {
    if (mesasAuthErrorHandledRef.current) return;
    mesasAuthErrorHandledRef.current = true;
    if (typeof notifyRef.current === "function") {
      notifyRef.current("Tu sesion vencio para Mesas. Inicia sesion nuevamente.", "warning");
    }
    window.setTimeout(() => {
      if (typeof onLogoutRef.current === "function") onLogoutRef.current();
      else if (typeof onBackRef.current === "function") onBackRef.current();
    }, 250);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const updateConnection = () => {
      const online = navigator.onLine;
      isOnlineRef.current = online;
      setIsOnline(online);
      if (!online || !cId || !mesasHydrated) return;
      const pending = readMesasPendingState(cId);
      if (pending?.state) {
        setHasPendingOfflineSync(true);
        persistMesasState(pending.state, { allowDuringEdit: true });
      }
    };
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, [cId, mesasHydrated]);

  useEffect(() => {
    if (!cId) {
      mesasAuthErrorHandledRef.current = false;
      layoutEditBaseRef.current = null;
      layoutEditModeRef.current = false;
      remoteUpdatedAtRef.current = "";
      localDirtyRef.current = false;
      localMutationBarrierUntilRef.current = 0;
      suppressNextSaveRef.current = false;
      mesasPresenceEnabledRef.current = true;
      setMesas([]);
      setCuentas({});
      setHistorial([]);
      setSectoresSalon(normalizeSectoresSalon());
      setObjetosPlano([]);
      setPlanoWidth(PLANO_DEFAULT_WIDTH);
      setPlanoHeight(PLANO_DEFAULT_HEIGHT);
      setMesasPresence([]);
      setMesasHydrated(false);
      setLayoutHasUnsavedChanges(false);
      setLayoutSaveState("saved");
      return;
    }

    remoteUpdatedAtRef.current = "";
    localDirtyRef.current = false;
    localMutationBarrierUntilRef.current = 0;
    layoutEditBaseRef.current = null;
    layoutEditModeRef.current = false;
    mesasAuthErrorHandledRef.current = false;
    suppressNextSaveRef.current = false;
    mesasPresenceEnabledRef.current = true;
    const unresolvedConflict = readMesasConflictBackup(cId);
    const pendingLocal = unresolvedConflict || readMesasPendingState(cId);
    conflictBackupRef.current = unresolvedConflict;
    remoteBaseRef.current = pendingLocal?.baseState || readMesasRemoteBase(cId);
    syncConflictRef.current = false;
    setSyncConflict("");
    const localState = pendingLocal?.state || readMesasLocalState(cId);
    setHasPendingOfflineSync(Boolean(pendingLocal));
    setMesas(localState.mesas);
    setCuentas(localState.cuentas);
    setHistorial(localState.historial);
    setSectoresSalon(localState.sectores);
    setSectorEditorId(localState.sectores?.[0]?.id || "salon");
    setObjetosPlano(Array.isArray(localState.objetos) ? localState.objetos : []);
    setPlanoWidth(getSectorPlanoConfig(localState.sectores, localState.sectores?.[0]?.id, localState.plano).width);
    setPlanoHeight(getSectorPlanoConfig(localState.sectores, localState.sectores?.[0]?.id, localState.plano).height);
    setMesasPresence([]);
    setMesasHydrated(false);
    setLayoutHasUnsavedChanges(false);
    setLayoutSaveState("saved");

    let cancelled = false;
    (async () => {
      if (unresolvedConflict) {
        flagSyncConflict("Hay cambios locales pendientes de revisar. Respaldalos antes de cargar la versión del servidor.");
        setMesasHydrated(true);
        return;
      }
      if (!isOnlineRef.current) {
        setMesasHydrated(true);
        return;
      }
      if (pendingLocal?.state) {
        const { data: savedData, error: saveError } = await upsertMesasState(cId, { ...pendingLocal.state, _baseState: pendingLocal.baseState });
        if (cancelled) return;
        if (!saveError) {
          const syncedState = normalizeMesasStatePayload(savedData || pendingLocal.state);
          remoteBaseRef.current = rememberMesasRemoteBase(cId, syncedState);
          clearMesasPendingState(cId);
          setHasPendingOfflineSync(false);
          localDirtyRef.current = false;
          remoteUpdatedAtRef.current = String(savedData?.updatedAt || "").trim();
          suppressNextSaveRef.current = true;
          setMesas(syncedState.mesas);
          setCuentas(syncedState.cuentas);
          setHistorial(syncedState.historial);
          setSectoresSalon(syncedState.sectores);
          setObjetosPlano(Array.isArray(syncedState.objetos) ? syncedState.objetos : []);
          setPlanoWidth(getSectorPlanoConfig(syncedState.sectores, syncedState.sectores?.[0]?.id, syncedState.plano).width);
          setPlanoHeight(getSectorPlanoConfig(syncedState.sectores, syncedState.sectores?.[0]?.id, syncedState.plano).height);
          writeMesasLocalState(cId, syncedState);
          mesasStateRef.current = syncedState;
          setMesasHydrated(true);
          return;
        }
        if (Number(saveError?.status) === 409) {
          flagSyncConflict(saveError.message);
          setMesasHydrated(true);
          return;
        }
        if (Number(saveError?.status || 0) === 401 || Number(saveError?.status || 0) === 403) {
          handleMesasAuthError();
          setMesasHydrated(true);
          return;
        }
        if (isMesasConnectionError(saveError)) setIsOnline(false);
      }
      const { data, error } = await fetchMesasState(cId);
      if (cancelled) return;
      if (error) {
        const status = Number(error?.status || 0);
        if (isMesasConnectionError(error)) setIsOnline(false);
        if (status === 401 || status === 403) {
          handleMesasAuthError();
          setMesasHydrated(true);
          return;
        }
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
      remoteBaseRef.current = rememberMesasRemoteBase(cId, normalizeMesasStatePayload(data || {}));
      remoteUpdatedAtRef.current = String(data?.updatedAt || "").trim();
      suppressNextSaveRef.current = true;
      setMesas(nextState.mesas);
      setCuentas(nextState.cuentas);
      setHistorial(nextState.historial);
      setSectoresSalon(nextState.sectores);
      setObjetosPlano(Array.isArray(nextState.objetos) ? nextState.objetos : []);
      setPlanoWidth(getSectorPlanoConfig(nextState.sectores, nextState.sectores?.[0]?.id, nextState.plano).width);
      setPlanoHeight(getSectorPlanoConfig(nextState.sectores, nextState.sectores?.[0]?.id, nextState.plano).height);
      writeMesasLocalState(cId, nextState);
      mesasStateRef.current = nextState;
      loadWarnedRef.current = false;
      setMesasHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [cId, handleMesasAuthError]);

  useEffect(() => () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (persistRetryTimerRef.current) {
      clearTimeout(persistRetryTimerRef.current);
      persistRetryTimerRef.current = null;
    }
  }, []);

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
  const [serviceTool,setServiceTool]=useState("");
  const [onlyMine,setOnlyMine]=useState(false);
  const [filterWaiter,setFilterWaiter]=useState("");
  const [moreActions,setMoreActions]=useState(false);
  const closingRef=useRef(false);
  useEffect(()=>{setMoreActions(false);},[mesaActiva]);
  const [mobilePanelTab, setMobilePanelTab] = useState("pedido");
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [mobileSections, setMobileSections] = useState(() => createMobileMesaSections(actor?.role === "mozo"));

  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" ? window.innerWidth >= 980 : false);
  const [mesasDisplayMode, setMesasDisplayMode] = useState(() => readMesasDisplayMode(
    cId,
    typeof window !== "undefined" && window.innerWidth < 980 ? "compacta" : "plano",
  ));
  const [mesasCompactQuery, setMesasCompactQuery] = useState("");
  const [mesasCompactStatus, setMesasCompactStatus] = useState("todas");
  const [mesasCompactOrder, setMesasCompactOrder] = useState("numero");
  const [mesaEditando, setMesaEditando] = useState(null);
  const [historialDetalleId, setHistorialDetalleId] = useState(null);
  const [historialFechaFiltro, setHistorialFechaFiltro] = useState(() => formatDateInputValue(new Date()));
  const [historialMesaFiltro, setHistorialMesaFiltro] = useState("all");
  const [reservasListaOpen, setReservasListaOpen] = useState(false);
  const [ayudaOpen, setAyudaOpen] = useState(false);
  const [reservaBusqueda, setReservaBusqueda] = useState("");
  const [reservaEstadoFiltro, setReservaEstadoFiltro] = useState("activas");
  const [sectorSalonFiltro, setSectorSalonFiltro] = useState("todos");
  const [sectorEditorId, setSectorEditorId] = useState(() => readMesasLocalState(cId).sectores?.[0]?.id || "salon");
  const [sectoresManagerOpen, setSectoresManagerOpen] = useState(false);
  const [nuevoSectorNombre, setNuevoSectorNombre] = useState("");
  const [reservaModalMesaId, setReservaModalMesaId] = useState(null);
  const [reservaDraft, setReservaDraft] = useState({ nombre: "", telefono: "", fecha: "", hora: "", personas: "2", notas: "", estado: "pendiente" });
  const [personalizandoMesaId, setPersonalizandoMesaId] = useState(null);
  const [personalizandoItem, setPersonalizandoItem] = useState(null);
  const [personalizandoUnidad, setPersonalizandoUnidad] = useState(null);
  const [ingredientesDraft, setIngredientesDraft] = useState({});
  const [itemObservacionDraft, setItemObservacionDraft] = useState("");
  const [cobroMesaId, setCobroMesaId] = useState(null);
  const [cobroDraft, setCobroDraft] = useState(() => createEmptyPagoDraft());
  const [moverMesaId, setMoverMesaId] = useState(null);
  const [mesaDestinoMover, setMesaDestinoMover] = useState("");
  const [moverItemIds, setMoverItemIds] = useState([]);
  const [moverSoloItems, setMoverSoloItems] = useState(false);
  const [clockTick, setTick] = useState(0);
  const [viewportRevision, setViewportRevision] = useState(0);


  // Zoom del editor
  const [editorZoom, setEditorZoom] = useState(1);
  const editorZoomRef = useRef(1);
  const editorPanRef = useRef({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Tamano del plano (configurable)
  const [planoWidth, setPlanoWidth] = useState(PLANO_DEFAULT_WIDTH);
  const [planoHeight, setPlanoHeight] = useState(PLANO_DEFAULT_HEIGHT);
  const getEditorInitialZoom = (targetWidth = planoWidth, targetHeight = planoHeight) => {
    if (typeof window === "undefined") return 1;
    const availableWidth = Math.max(280, window.innerWidth - (isDesktop ? 72 : 24));
    const availableHeight = Math.max(240, window.innerHeight - (isDesktop ? 190 : 250));
    const fit = Math.min(availableWidth / Math.max(targetWidth, 1), availableHeight / Math.max(targetHeight, 1));
    return clamp(fit, 0.25, isDesktop ? 1 : 0.65);
  };

  // Objetos del plano
  const [objetosPlano, setObjetosPlano] = useState([]);
  const [objetoEditando, setObjetoEditando] = useState(null);
  const [objetosSeleccionados, setObjetosSeleccionados] = useState([]);
  const [dragObjeto, setDragObjeto] = useState(null);
  const [resizeObjeto, setResizeObjeto] = useState(null); // { id, startX, startY, startW, startH }
  const mesasEditor = useMemo(() => mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === sectorEditorId), [mesas, sectorEditorId]);
  const objetosEditor = useMemo(() => objetosPlano.filter((objeto) => String(objeto.sectorSalon || "salon") === sectorEditorId), [objetosPlano, sectorEditorId]);

  useEffect(() => {
    const firstSectorId = sectoresSalon[0]?.id || "salon";
    if (!sectoresSalon.some((sector) => sector.id === sectorEditorId)) {
      setSectorEditorId(firstSectorId);
    }
    if (sectorSalonFiltro !== "todos" && !sectoresSalon.some((sector) => sector.id === sectorSalonFiltro)) {
      setSectorSalonFiltro("todos");
    }
  }, [sectoresSalon, sectorEditorId, sectorSalonFiltro]);

  useEffect(() => {
    if (mesasDisplayMode === "plano" && sectorSalonFiltro === "todos" && sectoresSalon[0]?.id) {
      setSectorSalonFiltro(sectoresSalon[0].id);
    }
  }, [isDesktop, mesasDisplayMode, sectorSalonFiltro, sectoresSalon]);

  useEffect(() => {
    const fallback = esMozo || window.innerWidth < 980 ? "compacta" : "plano";
    displayModeSkipPersistRef.current = true;
    setMesasDisplayMode(readMesasDisplayMode(cId, fallback));
  }, [cId]);

  useEffect(() => {
    if (displayModeSkipPersistRef.current) {
      displayModeSkipPersistRef.current = false;
      return;
    }
    writeMesasDisplayMode(cId, mesasDisplayMode);
  }, [cId, mesasDisplayMode]);

  // Grid visible al arrastrar
  const [showGrid, setShowGrid] = useState(false);

  // Hover en vista mapa
  const [mesaHover, setMesaHover] = useState(null);

  // Editor de objetos
  const [showObjetosMenu, setShowObjetosMenu] = useState(false);
  const [showSizePanel, setShowSizePanel] = useState(false);
  const [planoResizeMode, setPlanoResizeMode] = useState("scale");
  const [contextMenu, setContextMenu] = useState(null); // { x, y, type: "mesa"|"objeto", id }
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [alignGuides, setAlignGuides] = useState({ x: null, y: null });
  const [layoutSaveState, setLayoutSaveState] = useState("saved"); // pending | saving | retrying | saved | error
  const [layoutSavedAt, setLayoutSavedAt] = useState(null);
  const [layoutHasUnsavedChanges, setLayoutHasUnsavedChanges] = useState(false);

  // Zoom y pan para vista mapa
  const [mapaZoom, setMapaZoom] = useState(1);
  const mapaZoomRef = useRef(1);
  const [mapaFitScale, setMapaFitScale] = useState(1);
  const mapaPanRef = useRef({ x: 0, y: 0 });
  const [isMapaPanning, setIsMapaPanning] = useState(false);
  const [mapaPanStart, setMapaPanStart] = useState({ x: 0, y: 0 });

  const persistSectorViewport = useCallback((mode, sectorId, zoom, pan) => {
    if (!cId || !sectorId || (mode !== "mapa" && mode !== "editor")) return;
    const normalized = normalizeSectorViewport({ zoom, pan }, mode === "mapa" ? 0.5 : 0.25);
    if (!normalized) return;
    const current = viewportPreferencesRef.current || { mapa: {}, editor: {} };
    const next = {
      ...current,
      [mode]: { ...(current[mode] || {}), [sectorId]: normalized },
    };
    viewportPreferencesRef.current = next;
    writeMesasViewportPreferences(cId, next);
  }, [cId]);

  useEffect(() => {
    viewportPreferencesRef.current = readMesasViewportPreferences(cId);
    editorActiveSectorRef.current = null;
    mapaActiveSectorRef.current = null;
  }, [cId]);

  useEffect(() => {
    editorZoomRef.current = editorZoom;
    const activeSector = editorActiveSectorRef.current;
    if (activeSector) persistSectorViewport("editor", activeSector, editorZoom, editorPanRef.current);
  }, [editorZoom, persistSectorViewport]);

  useEffect(() => {
    mapaZoomRef.current = mapaZoom;
    const activeSector = mapaActiveSectorRef.current;
    if (activeSector) persistSectorViewport("mapa", activeSector, mapaZoom, mapaPanRef.current);
  }, [mapaZoom, persistSectorViewport]);

  useEffect(() => {
    setMesaEditando(null);
    setObjetoEditando(null);
    setObjetosSeleccionados([]);
    setContextMenu(null);

    const previousSector = editorActiveSectorRef.current;
    if (previousSector && previousSector !== sectorEditorId) {
      persistSectorViewport("editor", previousSector, editorZoomRef.current, editorPanRef.current);
    }

    const nextPlano = getSectorPlanoConfig(sectoresSalon, sectorEditorId, { width: planoWidth, height: planoHeight });
    const savedViewport = viewportPreferencesRef.current?.editor?.[sectorEditorId];
    const nextZoom = savedViewport?.zoom ?? getEditorInitialZoom(nextPlano.width, nextPlano.height);
    const nextPan = savedViewport?.pan ?? { x: 0, y: 0 };
    setPlanoWidth(nextPlano.width);
    setPlanoHeight(nextPlano.height);
    editorZoomRef.current = nextZoom;
    editorPanRef.current = { ...nextPan };
    editorActiveSectorRef.current = sectorEditorId;
    setEditorZoom(nextZoom);
    setViewportRevision((value) => value + 1);
  }, [sectorEditorId, cId, persistSectorViewport]);

  useEffect(() => {
    mesaActivaRef.current = mesaActiva;
  }, [mesaActiva]);

  useLayoutEffect(() => {
    vistaRef.current = vista;
    layoutEditModeRef.current = vista === "editar" && canEditLayout;
  }, [vista, canEditLayout]);

  useEffect(() => {
    if (esMozo && vista === "editar") {
      setVista("mapa");
    }
  }, [esMozo, vista]);

  useEffect(() => {
    if (!canEditLayout || vista !== "editar") return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (persistRetryTimerRef.current) {
      clearTimeout(persistRetryTimerRef.current);
      persistRetryTimerRef.current = null;
    }
    persistQueuedStateRef.current = null;
    layoutEditBaseRef.current = normalizeMesasStatePayload({
      mesas,
      cuentas,
      historial,
      sectores: sectoresSalon,
      objetos: Array.isArray(objetosPlano) ? objetosPlano : [],
      plano: {
        width: clamp(Number(planoWidth) || PLANO_DEFAULT_WIDTH, PLANO_MIN_WIDTH, PLANO_MAX_WIDTH),
        height: clamp(Number(planoHeight) || PLANO_DEFAULT_HEIGHT, PLANO_MIN_HEIGHT, PLANO_MAX_HEIGHT),
      },
    });
    if (mesaActivaRef.current) {
      const mesaId = mesaActivaRef.current;
      mesaActivaRef.current = null;
      setMesaActiva(null);
      setShowMenu(false);
      setShowResumen(false);
      setServiceTool("");
      setShowTempForm(false);
      setCobroMesaId(null);
      setMoverMesaId(null);
      void unlockMesa(mesaId, { applyState: false });
    }
    setLayoutHasUnsavedChanges(false);
    setLayoutSaveState("saved");
  }, [vista, canEditLayout, cId]);

  useEffect(() => {
    if (objetoEditando != null && mesaEditando != null) {
      setMesaEditando(null);
    }
  }, [objetoEditando, mesaEditando]);

  useEffect(() => {
    const close = () => setContextMenu(null);
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("contextmenu", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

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

  // Una sola escritura para salón, cuentas y plano. Un acuse remoto suprime un único guardado.
  useEffect(() => {
    if (!cId) return;
    const nextState = normalizeMesasStatePayload({
      mesas, cuentas, historial,
      sectores: sectoresSalon,
      objetos: Array.isArray(objetosPlano) ? objetosPlano : [],
      plano: {
        width: clamp(Number(planoWidth) || PLANO_DEFAULT_WIDTH, PLANO_MIN_WIDTH, PLANO_MAX_WIDTH),
        height: clamp(Number(planoHeight) || PLANO_DEFAULT_HEIGHT, PLANO_MIN_HEIGHT, PLANO_MAX_HEIGHT),
      },
    });
    mesasStateRef.current = nextState;
    if (!mesasHydrated) return;
    if (layoutEditModeRef.current) {
      setLayoutHasUnsavedChanges(true);
      setLayoutSaveState("pending");
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      return;
    }
    writeMesasLocalState(cId, nextState);
    if (suppressNextSaveRef.current) {
      suppressNextSaveRef.current = false;
      return;
    }
    localDirtyRef.current = true;
    writeMesasPendingState(cId, nextState, remoteBaseRef.current);
    setHasPendingOfflineSync(true);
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
  }, [mesas, cuentas, historial, objetosPlano, planoWidth, planoHeight, sectoresSalon, cId, mesasHydrated]);

  // Zoom del editor en puntero (mas natural)
  useEffect(() => {
    if (typeof window === "undefined" || !isDesktop || vista !== "editar") return;
    const el = editorViewportRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const prevZoom = editorZoomRef.current || 1;
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const nextZoom = Math.min(Math.max(prevZoom + delta, 0.25), 3);
      if (nextZoom === prevZoom) return;
      const worldX = (pointerX - centerX - editorPanRef.current.x) / prevZoom;
      const worldY = (pointerY - centerY - editorPanRef.current.y) / prevZoom;
      editorPanRef.current = {
        x: pointerX - centerX - (worldX * nextZoom),
        y: pointerY - centerY - (worldY * nextZoom),
      };
      setEditorZoom(nextZoom);
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [isDesktop, vista]);

  // Pan del editor
  const handleEditorPanStart = (e) => {
    if (e.button !== 1 && !(e.ctrlKey && e.button === 0)) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX - editorPanRef.current.x, y: e.clientY - editorPanRef.current.y });
  };
  const handleEditorPanMove = (e) => {
    if (!isPanning) return;
    editorPanRef.current = { x: e.clientX - panStart.x, y: e.clientY - panStart.y };
    if (planoRef.current) {
      planoRef.current.style.transform = `translate(-50%, -50%) translate(${editorPanRef.current.x}px, ${editorPanRef.current.y}px) scale(${editorZoomRef.current})`;
    }
  };
  const handleEditorPanEnd = () => {
    if (isPanning && editorActiveSectorRef.current) {
      persistSectorViewport("editor", editorActiveSectorRef.current, editorZoomRef.current, editorPanRef.current);
    }
    setIsPanning(false);
  };
  useEffect(() => {
    window.addEventListener('mousemove', handleEditorPanMove);
    window.addEventListener('mouseup', handleEditorPanEnd);
    return () => {
      window.removeEventListener('mousemove', handleEditorPanMove);
      window.removeEventListener('mouseup', handleEditorPanEnd);
    };
  }, [isPanning, panStart]);

  // Zoom y pan para vista mapa
  const mapaPlanoRef = useRef(null);
  const mapaContainerRef = useRef(null);
  const mapaPointerPanRef = useRef(null);
  const handleMapaPanStart = (e) => {
    if (e.button !== 1 && !(e.ctrlKey && e.button === 0)) return;
    e.preventDefault();
    setIsMapaPanning(true);
    setMapaPanStart({ x: e.clientX - mapaPanRef.current.x, y: e.clientY - mapaPanRef.current.y });
  };
  const handleMapaPanMove = useCallback((e) => {
    if (!isMapaPanning) return;
    mapaPanRef.current = { x: e.clientX - mapaPanStart.x, y: e.clientY - mapaPanStart.y };
    if (mapaPlanoRef.current) {
      mapaPlanoRef.current.style.transform = `translate(-50%, -50%) translate(${mapaPanRef.current.x}px, ${mapaPanRef.current.y}px) scale(${mapaFitScale * mapaZoom})`;
    }
  }, [isMapaPanning, mapaPanStart, mapaZoom, mapaFitScale]);
  const handleMapaPanEnd = useCallback(() => {
    if (isMapaPanning && mapaActiveSectorRef.current) {
      persistSectorViewport("mapa", mapaActiveSectorRef.current, mapaZoomRef.current, mapaPanRef.current);
    }
    setIsMapaPanning(false);
  }, [isMapaPanning, persistSectorViewport]);
  const handleMapaPointerStart = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target?.closest?.("[data-mesa-map-button='true']")) return;
    event.preventDefault();
    mapaPointerPanRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX - mapaPanRef.current.x,
      startY: event.clientY - mapaPanRef.current.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIsMapaPanning(true);
  };
  const handleMapaPointerMove = (event) => {
    const active = mapaPointerPanRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    mapaPanRef.current = { x: event.clientX - active.startX, y: event.clientY - active.startY };
    if (mapaPlanoRef.current) {
      mapaPlanoRef.current.style.transform = `translate(-50%, -50%) translate(${mapaPanRef.current.x}px, ${mapaPanRef.current.y}px) scale(${mapaFitScale * mapaZoomRef.current})`;
    }
  };
  const handleMapaPointerEnd = (event) => {
    const active = mapaPointerPanRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    mapaPointerPanRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (mapaActiveSectorRef.current) {
      persistSectorViewport("mapa", mapaActiveSectorRef.current, mapaZoomRef.current, mapaPanRef.current);
    }
    setIsMapaPanning(false);
  };
  useEffect(() => {
    window.addEventListener('mousemove', handleMapaPanMove);
    window.addEventListener('mouseup', handleMapaPanEnd);
    return () => {
      window.removeEventListener('mousemove', handleMapaPanMove);
      window.removeEventListener('mouseup', handleMapaPanEnd);
    };
  }, [handleMapaPanMove, handleMapaPanEnd]);
  // Wheel zoom para vista mapa (passive: false para bloquear scroll de pagina)
  useEffect(() => {
    const el = mapaContainerRef.current;
    if (!el || mesasDisplayMode !== "plano") return;
    const handleWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setMapaZoom(z => Math.min(Math.max(z + delta, 0.5), 3));
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [vista, mesasDisplayMode]); // re-bind cuando el plano vuelve a montarse

  const resetMapaZoom = () => {
    setMapaZoom(1);
    mapaZoomRef.current = 1;
    mapaPanRef.current = { x: 0, y: 0 };
    if (mapaActiveSectorRef.current) {
      persistSectorViewport("mapa", mapaActiveSectorRef.current, 1, mapaPanRef.current);
    }
    setViewportRevision((value) => value + 1);
  };

  const clearAlignGuides = useCallback(() => {
    setAlignGuides((prev) => (prev.x == null && prev.y == null ? prev : { x: null, y: null }));
  }, []);

  const applyCenterAlignmentGuides = useCallback((params) => {
    const {
      x,
      y,
      width,
      height,
      movingMesaId = null,
      movingObjetoId = null,
      mesasSource = [],
      objetosSource = [],
    } = params || {};
    let nextX = Number(x) || 0;
    let nextY = Number(y) || 0;
    const threshold = 6;
    const targetXs = [planoWidth / 2];
    const targetYs = [planoHeight / 2];
    (Array.isArray(mesasSource) ? mesasSource : []).forEach((mesa) => {
      if (mesa?.id === movingMesaId) return;
      const pos = getMesaPlanoPosition(mesa, planoWidth, planoHeight);
      const size = getMesaVisualSize(mesa);
      targetXs.push(pos.x + (size.width / 2));
      targetYs.push(pos.y + (size.height / 2));
    });
    (Array.isArray(objetosSource) ? objetosSource : []).forEach((obj) => {
      if (obj?.id === movingObjetoId) return;
      const w = Number(obj?.width || 60);
      const h = Number(obj?.height || 60);
      targetXs.push(Number(obj?.x || 0) + (w / 2));
      targetYs.push(Number(obj?.y || 0) + (h / 2));
    });

    const movingCx = nextX + (width / 2);
    const movingCy = nextY + (height / 2);
    let bestX = null;
    let bestY = null;
    for (const tx of targetXs) {
      const delta = tx - movingCx;
      if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) {
        bestX = { tx, delta };
      }
    }
    for (const ty of targetYs) {
      const delta = ty - movingCy;
      if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) {
        bestY = { ty, delta };
      }
    }
    if (bestX) nextX += bestX.delta;
    if (bestY) nextY += bestY.delta;
    return { x: nextX, y: nextY, guideX: bestX?.tx ?? null, guideY: bestY?.ty ?? null };
  }, [planoHeight, planoWidth]);

  // Resize de objetos del plano
  useEffect(() => {
    const handleResizeMove = (e) => {
      if (!resizeObjeto) return;
      const zoom = editorZoomRef.current || 1;
      // el delta del mouse en pantalla dividido por zoom = delta en coordenadas canvas
      const dx = (e.clientX - resizeObjeto.startX) / zoom;
      const dy = (e.clientY - resizeObjeto.startY) / zoom;
      const maxW = getPlanoObjetoMaxWidth(planoWidth);
      const maxH = getPlanoObjetoMaxHeight(planoHeight);
      setObjetosPlano(prev => prev.map(o => o.id !== resizeObjeto.id ? o : {
        ...o,
        width: clamp(Math.round(resizeObjeto.startW + dx), PLANO_OBJETO_MIN, maxW),
        height: clamp(Math.round(resizeObjeto.startH + dy), PLANO_OBJETO_MIN, maxH),
      }));
    };
    const stopResize = () => {
      layoutInteractionRef.current = false;
      setResizeObjeto(null);
      setShowGrid(false);
      clearAlignGuides();
    };
    window.addEventListener('mousemove', handleResizeMove);
    window.addEventListener('mouseup', stopResize);
    return () => {
      window.removeEventListener('mousemove', handleResizeMove);
      window.removeEventListener('mouseup', stopResize);
    };
  }, [resizeObjeto, planoWidth, planoHeight, clearAlignGuides]);

  // Drag de objetos del plano
  useEffect(() => {
    const handleObjMove = (e) => {
      if (!dragObjeto || resizeObjeto || !planoRef.current) return;
      const rect = planoRef.current.getBoundingClientRect();
      const zoom = editorZoomRef.current || 1;
      const mouseCanvasX = (e.clientX - rect.left) / zoom;
      const mouseCanvasY = (e.clientY - rect.top) / zoom;
      const rawDx = mouseCanvasX - dragObjeto.startMouseX;
      const rawDy = mouseCanvasY - dragObjeto.startMouseY;
      const dx = snapEnabled ? snapToGrid(rawDx) : Math.round(rawDx);
      const dy = snapEnabled ? snapToGrid(rawDy) : Math.round(rawDy);
      setObjetosPlano(prev => {
        const startMap = new Map((dragObjeto.startPositions || []).map((item) => [item.id, item]));
        let nextGuideX = null;
        let nextGuideY = null;
        const next = prev.map((obj) => {
          const start = startMap.get(obj.id);
          if (!start) return obj;
          const width = Number(obj?.width || start.width || 60);
          const height = Number(obj?.height || start.height || 60);
          const maxX = Math.max(PLANO_PADDING, planoWidth - width - PLANO_PADDING);
          const maxY = Math.max(PLANO_PADDING, planoHeight - height - PLANO_PADDING);
          let x = clamp((Number(start.x) || 0) + dx, PLANO_PADDING, maxX);
          let y = clamp((Number(start.y) || 0) + dy, PLANO_PADDING, maxY);
          if ((dragObjeto.startPositions || []).length === 1) {
            const aligned = applyCenterAlignmentGuides({
              x,
              y,
              width,
              height,
              movingObjetoId: obj.id,
              mesasSource: mesasEditor,
              objetosSource: prev.filter((entry) => String(entry.sectorSalon || "salon") === sectorEditorId),
            });
            x = clamp(aligned.x, PLANO_PADDING, maxX);
            y = clamp(aligned.y, PLANO_PADDING, maxY);
            nextGuideX = aligned.guideX;
            nextGuideY = aligned.guideY;
          }
          return { ...obj, x, y };
        });
        setAlignGuides({ x: nextGuideX, y: nextGuideY });
        return next;
      });
    };
    const stopDrag = () => {
      layoutInteractionRef.current = false;
      setDragObjeto(null);
      setShowGrid(false);
      clearAlignGuides();
    };
    window.addEventListener('mousemove', handleObjMove);
    window.addEventListener('mouseup', stopDrag);
    return () => {
      window.removeEventListener('mousemove', handleObjMove);
      window.removeEventListener('mouseup', stopDrag);
    };
  }, [dragObjeto, resizeObjeto, planoWidth, planoHeight, snapEnabled, mesasEditor, sectorEditorId, applyCenterAlignmentGuides, clearAlignGuides]);

  // Menu del comercio
  const menuActivos = (comercio?.menu || []).filter((i) => isMenuItemAvailableNow(i, { requireOnline: false }));
  const cats = [...new Set(menuActivos.map(i => i.cat))];
  const menuFiltrado = menuActivos.filter(item => {
    if (catActiva && item.cat !== catActiva) return false;
    if (!busquedaMenu) return true;
    return normalizeText(`${item.nombre} ${item.descripcion || ""}`).includes(normalizeText(busquedaMenu));
  });
  const objetosColisionando = useMemo(() => {
    const ids = new Set();
    const objs = objetosEditor;
    for (let i = 0; i < objs.length; i += 1) {
      const a = objs[i];
      const ax = Number(a?.x || 0);
      const ay = Number(a?.y || 0);
      const aw = Math.max(1, Number(a?.width || 60));
      const ah = Math.max(1, Number(a?.height || 60));
      for (let j = i + 1; j < objs.length; j += 1) {
        const b = objs[j];
        const bx = Number(b?.x || 0);
        const by = Number(b?.y || 0);
        const bw = Math.max(1, Number(b?.width || 60));
        const bh = Math.max(1, Number(b?.height || 60));
        const overlapW = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
        const overlapH = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
        if (overlapW <= 0 || overlapH <= 0) continue;
        const overlapArea = overlapW * overlapH;
        const minArea = Math.min(aw * ah, bw * bh);
        if (minArea <= 0) continue;
        const ratio = overlapArea / minArea;
        if (ratio >= 0.2) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return ids;
  }, [objetosEditor]);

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
    if (layoutEditModeRef.current && options.allowDuringEdit !== true) {
      return false;
    }
    if (hasPendingLocalMesasMutations() && options.allowWhenDirty !== true) {
      return false;
    }
    const fallbackState = options.fallbackState || mesasStateRef.current;
    const normalized = preserveMesaSpecialForms(
      preserveStateItemAuthors(normalizeMesasStatePayload(nextState || {}), fallbackState || {}),
      fallbackState || {},
    );
    if (options.updatedAt) {
      remoteUpdatedAtRef.current = String(options.updatedAt || "").trim();
    }
    if (options.suppressSave !== false) {
      suppressNextSaveRef.current = true;
      localDirtyRef.current = false;
    }
    if (options.allowDuringEdit) {
      setLayoutHasUnsavedChanges(false);
      setLayoutSaveState("saved");
    }
    mesasStateRef.current = normalized;
    setMesas(normalized.mesas);
    setCuentas(normalized.cuentas);
    setHistorial(normalized.historial);
    setSectoresSalon(normalized.sectores);
    setObjetosPlano(Array.isArray(normalized.objetos) ? normalized.objetos : []);
    setPlanoWidth(getSectorPlanoConfig(normalized.sectores, sectorEditorId, normalized.plano).width);
    setPlanoHeight(getSectorPlanoConfig(normalized.sectores, sectorEditorId, normalized.plano).height);
    writeMesasLocalState(cId, normalized);
    return true;
  };

  async function persistMesasState(nextState, options = {}) {
    if (!cId) return true;
    const allowDuringEdit = options?.allowDuringEdit === true;
    if (layoutEditModeRef.current && !allowDuringEdit) {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (persistRetryTimerRef.current) {
        clearTimeout(persistRetryTimerRef.current);
        persistRetryTimerRef.current = null;
      }
      persistQueuedStateRef.current = null;
      return true;
    }
    const normalized = normalizeMesasStatePayload(nextState || {});
    writeMesasLocalState(cId, normalized);
    writeMesasPendingState(cId, normalized, remoteBaseRef.current);
    setHasPendingOfflineSync(true);
    localDirtyRef.current = true;
    if (syncConflictRef.current) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      isOnlineRef.current = false;
      setIsOnline(false);
      persistQueuedStateRef.current = null;
      return true;
    }
    persistQueuedStateRef.current = normalized;
    if (persistLoopRunningRef.current && persistLoopPromiseRef.current) {
      if (allowDuringEdit) {
        await persistLoopPromiseRef.current;
      } else {
        return persistLoopPromiseRef.current;
      }
    }
    if (!persistQueuedStateRef.current) {
      persistQueuedStateRef.current = normalized;
    }
    persistLoopRunningRef.current = true;
    persistLoopPromiseRef.current = (async () => {
      let success = true;
      while (persistQueuedStateRef.current) {
        if (layoutEditModeRef.current && !allowDuringEdit) {
          persistQueuedStateRef.current = null;
          break;
        }
        const stateToSave = persistQueuedStateRef.current;
        persistQueuedStateRef.current = null;
        let saved = false;
        let authDenied = false;
        let networkUnavailable = false;
        let savedData = null;
        for (let attempt = 0; attempt < MESAS_PERSIST_RETRIES; attempt += 1) {
          const { data, error } = await upsertMesasState(cId, { ...stateToSave, _baseState: remoteBaseRef.current });
          if (!error) {
            saved = true;
            savedData = data;
            isOnlineRef.current = true;
            setIsOnline(true);
            break;
          }
          const status = Number(error?.status || 0);
          if (status === 409) {
            flagSyncConflict(error.message);
            persistQueuedStateRef.current = null;
            return false;
          }
          if (isMesasConnectionError(error)) {
            networkUnavailable = true;
            setIsOnline(false);
          }
          if (status === 401 || status === 403) {
            authDenied = true;
            break;
          }
          if (attempt < MESAS_PERSIST_RETRIES - 1) {
            await new Promise((resolve) => window.setTimeout(resolve, MESAS_PERSIST_RETRY_DELAY_MS * (attempt + 1)));
          }
        }
        if (authDenied) {
          handleMesasAuthError();
          success = false;
          break;
        }
        if (!saved) {
          if (!saveWarnedRef.current && typeof notifyRef.current === "function") {
            notifyRef.current("Sin conexion con la base. Los cambios quedaron guardados en este dispositivo.", "warning");
            saveWarnedRef.current = true;
          }
          persistQueuedStateRef.current = persistQueuedStateRef.current || stateToSave;
          if (!persistRetryTimerRef.current && !(layoutEditModeRef.current && !allowDuringEdit)) {
            persistRetryTimerRef.current = window.setTimeout(() => {
              persistRetryTimerRef.current = null;
              const pending = persistQueuedStateRef.current;
              if (pending) persistMesasState(pending, { allowDuringEdit });
            }, Math.max(2000, MESAS_PERSIST_RETRY_DELAY_MS));
          }
          success = networkUnavailable || (typeof navigator !== "undefined" && navigator.onLine === false);
          break;
        }
        if (savedData) {
          const acknowledged = normalizeMesasStatePayload(savedData);
          try {
            const draft = persistQueuedStateRef.current || mesasStateRef.current;
            const rebased = normalizeMesasStatePayload(mergeMesasChanges(stateToSave, draft, acknowledged));
            remoteBaseRef.current = rememberMesasRemoteBase(cId, acknowledged);
            if (persistQueuedStateRef.current || JSON.stringify(draft) !== JSON.stringify(stateToSave)) persistQueuedStateRef.current = rebased;
            applyRemoteMesasState(rebased, { allowWhenDirty: true, allowDuringEdit, suppressSave: true });
            if (persistQueuedStateRef.current) localDirtyRef.current = true;
            writeMesasPendingState(cId, rebased, acknowledged);
          } catch (error) {
            flagSyncConflict(error.message);
            persistQueuedStateRef.current = null;
            return false;
          }
        }
        if (!persistQueuedStateRef.current) {
          remoteUpdatedAtRef.current = String(savedData?.updatedAt || remoteUpdatedAtRef.current || "").trim();
          localDirtyRef.current = false;
          localMutationBarrierUntilRef.current = 0;
          saveWarnedRef.current = false;
          clearMesasPendingState(cId);
          setHasPendingOfflineSync(false);
        }
      }
      return success;
    })().finally(() => {
      persistLoopRunningRef.current = false;
      persistLoopPromiseRef.current = null;
    });
    return persistLoopPromiseRef.current;
  }

  async function persistMesasCriticalState(nextState, options = {}) {
    const retries = Math.max(0, Number(options?.retries ?? 1) || 0);
    const retryDelayMs = Math.max(100, Number(options?.retryDelayMs ?? 350) || 350);
    const allowDuringEdit = options?.allowDuringEdit === true;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const baseState = mesasStateRef.current || {};
    const normalized = normalizeMesasStatePayload({
      ...(nextState || {}),
      sectores: Array.isArray(nextState?.sectores) ? nextState.sectores : (baseState.sectores || sectoresSalon),
      objetos: Array.isArray(nextState?.objetos)
        ? nextState.objetos
        : (Array.isArray(baseState.objetos) ? baseState.objetos : []),
      plano: nextState?.plano && typeof nextState.plano === "object"
        ? nextState.plano
        : (baseState.plano && typeof baseState.plano === "object"
          ? baseState.plano
          : { width: planoWidth, height: planoHeight }),
    });
    mesasStateRef.current = normalized;
    writeMesasLocalState(cId, normalized);
    localDirtyRef.current = true;
    let attempt = 0;
    while (attempt <= retries) {
      const ok = await persistMesasState(normalized, { allowDuringEdit });
      if (ok) return true;
      attempt += 1;
      if (attempt <= retries) {
        await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs));
      }
    }
    if (allowDuringEdit) setLayoutSaveState("error");
    return false;
  }

  useEffect(() => {
    if (!cId || !mesasHydrated) return undefined;
    // Pausar sync remoto completamente durante edicion de layout
    if (layoutEditModeRef.current) return undefined;

    const syncRemoteMesas = async (force = false) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      if (remoteSyncInFlightRef.current) return;
      if (layoutEditModeRef.current) return;
      if (layoutInteractionRef.current) return;
      if (hasPendingLocalMesasMutations()) return;
      remoteSyncInFlightRef.current = true;
      try {
        const { data, error } = await fetchMesasState(cId);
        if (error) {
          const status = Number(error?.status || 0);
          if (isMesasConnectionError(error)) setIsOnline(false);
          if (status === 401 || status === 403) {
            handleMesasAuthError();
          }
          return;
        }
        if (!data) return;
        setIsOnline(true);

        const nextUpdatedAt = String(data?.updatedAt || "").trim();
        if (hasPendingLocalMesasMutations() || layoutInteractionRef.current || layoutEditModeRef.current) return;

        const nextState = normalizeMesasStatePayload(data || {});
        remoteBaseRef.current = rememberMesasRemoteBase(cId, nextState);
        const currentStateJson = JSON.stringify(mesasStateRef.current || {});
        const nextStateJson = JSON.stringify(nextState);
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
  }, [cId, mesasHydrated, handleMesasAuthError, vista]);

  const syncMesasPresence = useCallback(async (mode = "heartbeat") => {
    if (!cId || !mesasHydrated || !mesasPresenceEnabledRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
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
  const permisosMesas = actor?.permisosMesas || {};
  const canCobrar = !esMozo || permisosMesas.cobrar !== false;
  const canAplicarDescuentos = !esMozo || permisosMesas.descuentos === true;
  const canCancelar = !esMozo || permisosMesas.cancelar === true;
  const ensureMesaPermission = (_mesaId, action = "gestionar esta mesa") => {
    if (!esMozo) return true;
    const normalizedAction = String(action || "").toLowerCase();
    const allowed = normalizedAction.includes("cancelar") || normalizedAction.includes("anular")
      ? canCancelar
      : normalizedAction.includes("cobrar") || normalizedAction.includes("cerrar")
        ? canCobrar
        : true;
    if (!allowed && typeof notify === "function") {
      notify(`No tenés permiso para ${action}. Pedile acceso al administrador.`, "warning");
    }
    return allowed;
  };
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
      actividad: [createActividad("apertura", "Cuenta abierta", actorOwnerLabel)],
      ...overrides,
    };
  };
  const patchMesaLockLocal = useCallback((mesaId, nextLock) => {
    if (!mesaId) return;
    if (!localDirtyRef.current) suppressNextSaveRef.current = true;
    setMesas((prev) => prev.map((mesa) => {
      if (mesa.id !== mesaId) return mesa;
      const normalizedLock = normalizeMesaLock(nextLock);
      const currentLock = normalizeMesaLock(mesa?.bloqueo);
      if (JSON.stringify(currentLock || null) === JSON.stringify(normalizedLock || null)) {
        return mesa;
      }
      return { ...mesa, bloqueo: normalizedLock };
    }));
  }, []);
  const refreshMesaLock = async (mesaId) => {
    if (!cId || !mesaId) return false;
    const applyOfflineLock = () => {
      patchMesaLockLocal(mesaId, {
        ownerKey: actorOwnerKey,
        ownerLabel: actorOwnerLabel,
        ownerTab: tabOwnerRef.current,
        takenAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + MESA_LOCK_TTL_MS).toISOString(),
      });
      return true;
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
      return applyOfflineLock();
    }
    const { data, error } = await acquireMesaLock(cId, {
      mesaId,
      ownerKey: actorOwnerKey,
      ownerLabel: actorOwnerLabel,
      ownerTab: tabOwnerRef.current,
      ttlMs: MESA_LOCK_TTL_MS,
    });
    if (error) {
      if (isMesasConnectionError(error)) {
        setIsOnline(false);
        return applyOfflineLock();
      }
      const otherLock = normalizeMesaLock(error?.details?.lock);
      if (otherLock && typeof notify === "function") {
        notify(`Mesa en uso por ${otherLock.ownerLabel}.`, "warning");
      }
      if (otherLock) {
        patchMesaLockLocal(mesaId, otherLock);
      }
      return false;
    }
    setIsOnline(true);
    patchMesaLockLocal(mesaId, data?.lock || {
      ownerKey: actorOwnerKey,
      ownerLabel: actorOwnerLabel,
      ownerTab: tabOwnerRef.current,
      takenAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + MESA_LOCK_TTL_MS).toISOString(),
    });
    return true;
  };
  const unlockMesa = async (mesaId, options = {}) => {
    if (!cId || !mesaId) return;
    const applyState = options.applyState !== false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      if (applyState) patchMesaLockLocal(mesaId, null);
      return;
    }
    const { data } = await releaseMesaLock(cId, {
      mesaId,
      ownerKey: actorOwnerKey,
      ownerTab: tabOwnerRef.current,
    });
    if (applyState) {
      patchMesaLockLocal(mesaId, null);
    }
  };

  const nextId = () => Math.max(0, ...mesas.map(m => m.id)) + 1;
  const nextMesaNumber = () => {
    const used = new Set(mesas.map((mesa) => String(mesa.numero || "").trim()).filter(Boolean));
    let candidate = 1;
    while (used.has(String(candidate))) candidate += 1;
    return String(candidate);
  };
  const nextItemId = (mesaId) => {
    const items = getCuentaItems(mesaId);
    return Math.max(0, ...items.map(i => i.id || 0)) + 1;
  };
  const patchMesa = (id, resolveChanges) => {
    if (!id) return;
    markLocalMesasMutation();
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
      const x = clamp(snapToGrid(nextX), PLANO_PADDING, planoWidth - size.width - PLANO_PADDING);
      const y = clamp(snapToGrid(nextY), PLANO_PADDING, planoHeight - size.height - PLANO_PADDING);
      if (Number(mesa.x) === x && Number(mesa.y) === y) return null;
      return { x, y };
    });
  };

  useEffect(() => {
    const handlePointerMove = (event) => {
      const drag = dragMesaRef.current;
      if (!drag || !planoRef.current) return;
      const rect = planoRef.current.getBoundingClientRect();
      const zoom = editorZoomRef.current || 1;
      const rawX = (event.clientX - rect.left) / zoom - drag.offsetX;
      const rawY = (event.clientY - rect.top) / zoom - drag.offsetY;
      setMesas(prev => prev.map(mesa => {
        if (mesa.id !== drag.id) return mesa;
        const size = getMesaVisualSize(mesa);
        const maxX = drag.pw - size.width - PLANO_PADDING;
        const maxY = drag.ph - size.height - PLANO_PADDING;
        let x = clamp(snapEnabled ? snapToGrid(rawX) : Math.round(rawX), PLANO_PADDING, maxX);
        let y = clamp(snapEnabled ? snapToGrid(rawY) : Math.round(rawY), PLANO_PADDING, maxY);
        const aligned = applyCenterAlignmentGuides({
          x,
          y,
          width: size.width,
          height: size.height,
          movingMesaId: mesa.id,
          mesasSource: prev.filter((entry) => String(entry.sectorSalon || "salon") === sectorEditorId),
          objetosSource: objetosEditor,
        });
        x = clamp(aligned.x, PLANO_PADDING, maxX);
        y = clamp(aligned.y, PLANO_PADDING, maxY);
        setAlignGuides({ x: aligned.guideX, y: aligned.guideY });
        if (mesa.x === x && mesa.y === y) return mesa;
        return { ...mesa, x, y };
      }));
    };
    const stopDragging = () => {
      layoutInteractionRef.current = false;
      dragMesaRef.current = null;
      setShowGrid(false);
      clearAlignGuides();
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [snapEnabled, objetosEditor, sectorEditorId, applyCenterAlignmentGuides, clearAlignGuides]);

  // Acciones mesas
  const agregarMesa = (formaNueva = "cuadrada") => {
    if (!canEditLayout) return;
    const id = nextId();
    const forma = String(formaNueva || "cuadrada");
    const sillasDefault = (forma === "banqueta" || forma === "silla") ? 1 : 4;
    let x = 0;
    let y = 0;
    if (isDesktop) {
      const size = getMesaVisualSize({ forma, sillas: sillasDefault });
      const stepX = 150;
      const stepY = 120;
      const cols = Math.max(1, Math.floor((planoWidth - PLANO_PADDING * 2) / stepX));
      const usedPositions = new Set(
        mesasEditor.map((m) => {
          const pos = getMesaPlanoPosition(m, planoWidth, planoHeight);
          return `${Math.round(pos.x / stepX)},${Math.round(pos.y / stepY)}`;
        })
      );
      for (let row = 0; row < 40; row++) {
        for (let col = 0; col < cols; col++) {
          const key = `${col},${row}`;
          if (usedPositions.has(key)) continue;
          x = clamp(snapToGrid(PLANO_PADDING + (col * stepX)), PLANO_PADDING, planoWidth - size.width - PLANO_PADDING);
          y = clamp(snapToGrid(PLANO_PADDING + (row * stepY)), PLANO_PADDING, planoHeight - size.height - PLANO_PADDING);
          row = 40;
          break;
        }
      }
    } else {
      const cols = 4;
      const usedPositions = new Set(mesasEditor.map(m => `${m.x},${m.y}`));
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < cols; col++) {
          if (!usedPositions.has(`${col},${row}`)) { x = col; y = row; row = 20; break; }
        }
      }
    }
    setMesas(prev => [...prev, { id, numero: nextMesaNumber(), x, y, sillas: sillasDefault, forma, estado: "libre", rotacion: 0, largoFactor: 1, sectorSalon: sectorEditorId }]);
    setMesaEditando(id);
  };

  const eliminarMesa = (id) => {
    if(cuentas[id]) return notify("Cerrá la cuenta antes de eliminar la mesa.","warning");
    if (!canEditLayout) return;
    setMesas(prev => prev.filter(m => m.id !== id));
    setCuentas(prev => { const next = { ...prev }; delete next[id]; return next; });
    if (mesaActiva === id) setMesaActiva(null);
  };

  const duplicarMesa = (id) => {
    if (!canEditLayout) return;
    const src = mesas.find((m) => m.id === id);
    if (!src) return;
    const srcPos = getMesaPlanoPosition(src, planoWidth, planoHeight);
    const size = getMesaVisualSize(src);
    const maxX = Math.max(PLANO_PADDING, planoWidth - size.width - PLANO_PADDING);
    const maxY = Math.max(PLANO_PADDING, planoHeight - size.height - PLANO_PADDING);
    const x = clamp(snapToGrid(srcPos.x + SNAP_SIZE), PLANO_PADDING, maxX);
    const y = clamp(snapToGrid(srcPos.y + SNAP_SIZE), PLANO_PADDING, maxY);
    const idNuevo = nextId();
    setMesas((prev) => [...prev, { ...src, id: idNuevo, numero: nextMesaNumber(), x, y, estado: "libre" }]);
    setMesaEditando(idNuevo);
  };

  const convertirMesaForma = (id, formaNueva) => {
    if (!canEditLayout) return;
    const mesa = mesas.find((m) => m.id === id);
    if (!mesa) return;
    const forma = String(formaNueva || "cuadrada");
    const forceOne = forma === "banqueta" || forma === "silla";
    const sillasActuales = Number(mesa?.sillas || 0);
    const sillas = forceOne ? 1 : (sillasActuales <= 1 ? 4 : sillasActuales);
    updateMesaLayout(id, { forma, sillas });
    setMesaEditando(id);
  };

  const abrirMenuContextual = (event, payload) => {
    if (!canEditLayout) return;
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      ...payload,
    });
  };

  const eliminarObjeto = (id) => {
    setObjetosPlano((prev) => prev.filter((o) => o.id !== id));
    setObjetosSeleccionados((prev) => prev.filter((objId) => objId !== id));
    if (objetoEditando === id) setObjetoEditando(null);
  };

  const duplicarObjeto = (id) => {
    setObjetosPlano((prev) => {
      const src = prev.find((o) => o.id === id);
      if (!src) return prev;
      const newId = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const width = Number(src?.width || 60);
      const height = Number(src?.height || 60);
      const maxX = Math.max(PLANO_PADDING, planoWidth - width - PLANO_PADDING);
      const maxY = Math.max(PLANO_PADDING, planoHeight - height - PLANO_PADDING);
      const x = clamp((Number(src?.x || 0) + SNAP_SIZE), PLANO_PADDING, maxX);
      const y = clamp((Number(src?.y || 0) + SNAP_SIZE), PLANO_PADDING, maxY);
      return [...prev, { ...src, id: newId, x, y }];
    });
  };

  const cambiarCapaObjeto = (id, toFront) => {
    setObjetosPlano((prev) => {
      const idx = prev.findIndex((o) => o.id === id);
      if (idx < 0) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      if (toFront) copy.push(item);
      else copy.unshift(item);
      return copy;
    });
  };

  const updateMesaLayout = (id, changes) => {
    if (!canEditLayout) return;
    patchMesa(id, (mesa) => {
      const next = { ...(changes || {}) };
      const nextForma = String(next?.forma || mesa?.forma || "cuadrada");
      if (nextForma === "banqueta" || nextForma === "silla") {
        next.sillas = 1;
      }
      return next;
    });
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
    const pos = getMesaPlanoPosition(mesa, planoWidth, planoHeight);
    const zoom = editorZoomRef.current || 1;
    // offsetX/Y = distancia desde el borde del canvas (en coords canvas) hasta donde agarramos la mesa
    dragMesaRef.current = {
      id: mesa.id,
      offsetX: (event.clientX - rect.left) / zoom - pos.x,
      offsetY: (event.clientY - rect.top) / zoom - pos.y,
      pw: planoWidth,
      ph: planoHeight,
    };
    layoutInteractionRef.current = true;
    setObjetoEditando(null);
    setObjetosSeleccionados([]);
    setMesaEditando(mesa.id);
    setShowGrid(true);
  };

  const setEstadoMesa = (mesaId, estado) => {
    updateMesaOperationalState(mesaId, { estado });
  };

  // Acciones cuenta
  const abrirMesa = (mesaId, cliente = "") => {
    if (!ensureMesaPermission(mesaId, "abrir esta mesa")) return;
    const reserva = getMesaReserva(mesaId);
    markLocalMesasMutation();
    setCuentas(prev => ({
      ...prev,
      [mesaId]: prev[mesaId] || getCuentaDefault(mesaId, {
        cliente: cliente || reserva?.nombre || "",
        servicio:{personas:Number(reserva?.personas)||1},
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
    markLocalMesasMutation();
    setCuentas(prev => {
      let cuenta = prev[mesaId] || getCuentaDefault(mesaId);
      if(item.solicitud) {
        if(!cuenta.servicio?.solicitudes?.some(x=>x.id===item.solicitud.id)) return prev;
        cuenta={...cuenta,servicio:{...cuenta.servicio,solicitudes:cuenta.servicio.solicitudes.filter(x=>x.id!==item.solicitud.id)}};
      }
      const fallbackSector = esTemporario ? "otros" : "cocina";
      const nextItem = {
        id: item.id || nextItemId(mesaId),
        sourceItemId: item.sourceItemId || item.itemId || item.id || null,
        nombre: item.nombre,
        precio: Number(item.precio || 0),
        basePrecio: Number((item.basePrecio ?? item.precio) || 0),
        unidad: item.unidad ? { ...item.unidad } : null,
        qty: Math.max(1, Number(item.qty || 1)),
        esTemporario,
        observacion: item.observacion || "",
        customKey: item.customKey || "",
        cargadoPor: String(item.cargadoPor || actorOwnerLabel || "").trim(),
        cargadoPorUsuario: String(item.cargadoPorUsuario || actorUsuarioKey || String(actor?.usuario || "").trim().toLowerCase()).trim().toLowerCase(),
        sector: normalizeMesaItemSector(item.sector, fallbackSector),
        ingredientes: Array.isArray(item.ingredientes) ? item.ingredientes : [],
        ingredientesQuitados: Array.isArray(item.ingredientesQuitados) ? item.ingredientesQuitados : [],
      };
      const mergeKey = getItemMergeKey(nextItem);
      const existente = cuenta.items.find(i => getItemMergeKey(i) === mergeKey);
      if (existente) {
        return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.map(i => i === existente ? { ...i, qty: i.qty + nextItem.qty } : i), actividad: [...(cuenta.actividad || []), createActividad("producto", `${nextItem.nombre} agregado`, actorOwnerLabel)].slice(-300) } };
      }
      return { ...prev, [mesaId]: { ...cuenta, items: [...cuenta.items, nextItem], actividad: [...(cuenta.actividad || []), createActividad("producto", `${nextItem.nombre} agregado`, actorOwnerLabel)].slice(-300) } };
    });
  };

  const cambiarQtyItem = (mesaId, itemId, delta) => {
    if (!ensureMesaPermission(mesaId, "modificar esta mesa")) return;
    const line=cuentas[mesaId]?.items?.find(i=>i.id===itemId);
    if (delta < 0 && (paid(cuentas[mesaId]) || (line?.enviados && line.enviados>=line.qty))) return notify("Revisá la comanda o los pagos registrados antes de quitar productos.","warning");
    markLocalMesasMutation();
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      const items = cuenta.items.map(i => i.id === itemId ? { ...i, qty: Math.max(0, i.qty + delta) } : i).filter(i => i.qty > 0);
      return { ...prev, [mesaId]: { ...cuenta, items } };
    });
  };

  const eliminarItemCuenta = (mesaId, itemId) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    const line=cuentas[mesaId]?.items?.find(i=>i.id===itemId);
    if (paid(cuentas[mesaId]) || line?.enviados) return notify("Revisá la comanda o los pagos registrados antes de quitar productos.","warning");
    markLocalMesasMutation();
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      const removed = cuenta.items.find(i => i.id === itemId);
      return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.filter(i => i.id !== itemId), actividad: [...(cuenta.actividad || []), createActividad("producto", `${removed?.nombre || "Producto"} eliminado`, actorOwnerLabel)].slice(-300) } };
    });
  };
  const updateMesaNumero = (id, rawNumero) => {
    const numero = String(rawNumero || "").trim();
    if (!numero) {
      if (typeof notify === "function") notify("El número de mesa no puede quedar vacío.", "warning");
      return false;
    }
    const duplicate = mesas.some((mesa) => mesa.id !== id && String(mesa.numero || "").trim().toLowerCase() === numero.toLowerCase());
    if (duplicate) {
      if (typeof notify === "function") notify(`Ya existe la mesa ${numero} en otro sector.`, "warning");
      return false;
    }
    updateMesaLayout(id, { numero });
    return true;
  };
  const agregarSectorSalon = () => {
    const label = String(nuevoSectorNombre || "").trim().slice(0, 48);
    if (!label) {
      if (typeof notify === "function") notify("Escribí un nombre para el sector.", "warning");
      return;
    }
    if (sectoresSalon.some((sector) => sector.label.toLowerCase() === label.toLowerCase())) {
      if (typeof notify === "function") notify("Ya existe un sector con ese nombre.", "warning");
      return;
    }
    const usedIds = new Set(sectoresSalon.map((sector) => sector.id));
    const baseId = createSectorId(label, "sector");
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) id = `${baseId}_${suffix++}`.slice(0, 40);
    setSectoresSalon((prev) => [...prev, { id, label, plano: normalizePlanoConfigClient({ width: planoWidth, height: planoHeight }) }]);
    setSectorEditorId(id);
    setNuevoSectorNombre("");
    if (typeof notify === "function") notify(`Sector ${label} creado.`, "success");
  };
  const renombrarSectorSalon = (id, rawLabel) => {
    const label = String(rawLabel || "").trim().slice(0, 48);
    const current = sectoresSalon.find((sector) => sector.id === id);
    if (!current) return false;
    if (!label) {
      if (typeof notify === "function") notify("El sector debe tener un nombre.", "warning");
      return false;
    }
    if (current.label === label) return true;
    if (sectoresSalon.some((sector) => sector.id !== id && sector.label.toLowerCase() === label.toLowerCase())) {
      if (typeof notify === "function") notify("Ya existe un sector con ese nombre.", "warning");
      return false;
    }
    setSectoresSalon((prev) => prev.map((sector) => sector.id === id ? { ...sector, label } : sector));
    return true;
  };
  const eliminarSectorSalon = (id) => {
    if (sectoresSalon.length <= 1) {
      if (typeof notify === "function") notify("Debe quedar al menos un sector.", "warning");
      return;
    }
    const current = sectoresSalon.find((sector) => sector.id === id);
    const destination = sectoresSalon.find((sector) => sector.id !== id);
    if (!current || !destination) return;
    const tableCount = mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === id).length;
    const objectCount = objetosPlano.filter((objeto) => String(objeto.sectorSalon || "salon") === id).length;
    const detail = tableCount || objectCount
      ? ` Sus ${tableCount} mesa${tableCount === 1 ? "" : "s"} y ${objectCount} objeto${objectCount === 1 ? "" : "s"} pasarán a ${destination.label}.`
      : "";
    if (!window.confirm(`¿Eliminar el sector ${current.label}?${detail}`)) return;
    setMesas((prev) => prev.map((mesa) => String(mesa.sectorSalon || "salon") === id ? { ...mesa, sectorSalon: destination.id } : mesa));
    setObjetosPlano((prev) => prev.map((objeto) => String(objeto.sectorSalon || "salon") === id ? { ...objeto, sectorSalon: destination.id } : objeto));
    setSectoresSalon((prev) => prev.filter((sector) => sector.id !== id));
    if (sectorEditorId === id) setSectorEditorId(destination.id);
    if (sectorSalonFiltro === id) setSectorSalonFiltro(destination.id);
    if (typeof notify === "function") notify(`Sector ${current.label} eliminado.`, "success");
  };

  const cambiarTamanoPlanoSector = (rawWidth, rawHeight, options = {}) => {
    const nextPlano = normalizePlanoConfigClient({ width: rawWidth, height: rawHeight });
    const previousPlano = normalizePlanoConfigClient({ width: planoWidth, height: planoHeight });
    if (nextPlano.width === previousPlano.width && nextPlano.height === previousPlano.height) return;
    const shouldScale = options.scale ?? planoResizeMode === "scale";
    const oldUsableWidth = Math.max(1, previousPlano.width - (PLANO_PADDING * 2));
    const oldUsableHeight = Math.max(1, previousPlano.height - (PLANO_PADDING * 2));
    const nextUsableWidth = Math.max(1, nextPlano.width - (PLANO_PADDING * 2));
    const nextUsableHeight = Math.max(1, nextPlano.height - (PLANO_PADDING * 2));
    const ratioX = nextUsableWidth / oldUsableWidth;
    const ratioY = nextUsableHeight / oldUsableHeight;

    setMesas((prev) => prev.map((mesa) => {
      if (String(mesa.sectorSalon || "salon") !== sectorEditorId) return mesa;
      const size = getMesaVisualSize(mesa);
      const current = getMesaPlanoPosition(mesa, previousPlano.width, previousPlano.height);
      const rawX = shouldScale ? PLANO_PADDING + ((current.x - PLANO_PADDING) * ratioX) : current.x;
      const rawY = shouldScale ? PLANO_PADDING + ((current.y - PLANO_PADDING) * ratioY) : current.y;
      return {
        ...mesa,
        x: clamp(snapToGrid(rawX), PLANO_PADDING, Math.max(PLANO_PADDING, nextPlano.width - size.width - PLANO_PADDING)),
        y: clamp(snapToGrid(rawY), PLANO_PADDING, Math.max(PLANO_PADDING, nextPlano.height - size.height - PLANO_PADDING)),
      };
    }));
    setObjetosPlano((prev) => prev.map((objeto) => {
      if (String(objeto.sectorSalon || "salon") !== sectorEditorId) return objeto;
      const width = clamp(
        shouldScale ? Number(objeto.width || 60) * ratioX : Number(objeto.width || 60),
        PLANO_OBJETO_MIN,
        getPlanoObjetoMaxWidth(nextPlano.width),
      );
      const height = clamp(
        shouldScale ? Number(objeto.height || 60) * ratioY : Number(objeto.height || 60),
        PLANO_OBJETO_MIN,
        getPlanoObjetoMaxHeight(nextPlano.height),
      );
      const rawX = shouldScale ? PLANO_PADDING + ((Number(objeto.x || PLANO_PADDING) - PLANO_PADDING) * ratioX) : Number(objeto.x || PLANO_PADDING);
      const rawY = shouldScale ? PLANO_PADDING + ((Number(objeto.y || PLANO_PADDING) - PLANO_PADDING) * ratioY) : Number(objeto.y || PLANO_PADDING);
      return {
        ...objeto,
        width: Math.round(width),
        height: Math.round(height),
        x: clamp(snapToGrid(rawX), PLANO_PADDING, Math.max(PLANO_PADDING, nextPlano.width - width - PLANO_PADDING)),
        y: clamp(snapToGrid(rawY), PLANO_PADDING, Math.max(PLANO_PADDING, nextPlano.height - height - PLANO_PADDING)),
      };
    }));
    setSectoresSalon((prev) => prev.map((sector) => sector.id === sectorEditorId ? { ...sector, plano: nextPlano } : sector));
    setPlanoWidth(nextPlano.width);
    setPlanoHeight(nextPlano.height);
    const nextZoom = getEditorInitialZoom(nextPlano.width, nextPlano.height);
    setEditorZoom(nextZoom);
    editorZoomRef.current = nextZoom;
    editorPanRef.current = { x: 0, y: 0 };
    persistSectorViewport("editor", sectorEditorId, nextZoom, editorPanRef.current);
    setViewportRevision((value) => value + 1);
  };

  const ajustarPlanoAlContenido = () => {
    const sectorMesas = mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === sectorEditorId);
    const sectorObjetos = objetosPlano.filter((objeto) => String(objeto.sectorSalon || "salon") === sectorEditorId);
    if (!sectorMesas.length && !sectorObjetos.length) {
      cambiarTamanoPlanoSector(PLANO_DEFAULT_WIDTH, PLANO_DEFAULT_HEIGHT, { scale: false });
      return;
    }
    let maxRight = PLANO_MIN_WIDTH - PLANO_PADDING;
    let maxBottom = PLANO_MIN_HEIGHT - PLANO_PADDING;
    sectorMesas.forEach((mesa) => {
      const position = getMesaPlanoPosition(mesa, planoWidth, planoHeight);
      const size = getMesaVisualSize(mesa);
      maxRight = Math.max(maxRight, position.x + size.width);
      maxBottom = Math.max(maxBottom, position.y + size.height);
    });
    sectorObjetos.forEach((objeto) => {
      maxRight = Math.max(maxRight, Number(objeto.x || 0) + Number(objeto.width || 60));
      maxBottom = Math.max(maxBottom, Number(objeto.y || 0) + Number(objeto.height || 60));
    });
    const width = clamp(Math.ceil((maxRight + PLANO_PADDING) / SNAP_SIZE) * SNAP_SIZE, PLANO_MIN_WIDTH, PLANO_MAX_WIDTH);
    const height = clamp(Math.ceil((maxBottom + PLANO_PADDING) / SNAP_SIZE) * SNAP_SIZE, PLANO_MIN_HEIGHT, PLANO_MAX_HEIGHT);
    cambiarTamanoPlanoSector(width, height, { scale: false });
    if (typeof notify === "function") notify("El plano se ajustó al contenido del sector.", "success");
  };

  const updateObservacionItem = (mesaId, itemId, observacion) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    markLocalMesasMutation();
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
    markLocalMesasMutation();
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
      const propina = Math.max(0, Number(cierre?.propina || 0) || 0);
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
        propina,
        pagos: pagosNormalizados,
        servicio:{pagos:cuenta.servicio?.pagos||[]},
        cliente: cuenta.cliente,
        notas: cuenta.notas || "",
        mozo: cuenta.mozo || "",
        mozoUsuario: cuenta.mozoUsuario || "",
        cobradoPor: actorOwnerLabel,
        cobradoPorUsuario: actorUsuarioKey,
        estadoCierre: "cerrada",
        cierreNota: cierre?.cierreNota || "",
        reserva: mesaActual?.reserva || cuenta?.reserva || null,
        actividad: [...(cuenta.actividad || []), createActividad("cierre", `Cuenta cobrada por ${formatCommercePrice(totalCobrado, comercioLocation)}`, actorOwnerLabel)].slice(-300),
      }, ...(currentState.historial || [])].slice(0, 5000);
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
      objetos: currentState.objetos || [],
      plano: currentState.plano || { width: planoWidth, height: planoHeight },
      sectores: currentState.sectores || sectoresSalon,
    });
    markLocalMesasMutation();
    setMesas(nextMesas);
    setCuentas(nextCuentas);
    setHistorial(nextHistorial);
    setMesaActiva(null);
    setShowResumen(false);
    setServiceTool("");
    setCobroMesaId(null);
    setCobroDraft(createEmptyPagoDraft());
    const saved = await persistMesasCriticalState(nextState, { retries: 1 });
    if (!saved) {
      if (typeof notify === "function") notify("No se pudo cerrar la mesa en la base. Reintenta en unos segundos.", "error");
      return;
    }
    unlockMesa(mesaId, { applyState: false });
    if (localDirtyRef.current) notify("Cierre pendiente de sincronización. No vuelvas a cobrar.","warning");
    else notify("Mesa cerrada", "success");
  };

  const cancelarMesa = async (mesaId) => {
    if(paid(cuentas[mesaId])) return notify("La mesa tiene pagos registrados. Revisá el saldo antes de cerrar.","warning");
    if (!mesaId) return;
    if (!ensureMesaPermission(mesaId, "cancelar esta mesa")) return;
    const currentState = mesasStateRef.current || { mesas: [], cuentas: {}, historial: [] };
    const cuenta = currentState.cuentas?.[mesaId];
    const tieneItems = Array.isArray(cuenta?.items) && cuenta.items.length > 0;
    const mesaNumero = (currentState.mesas || []).find((mesa) => mesa.id === mesaId)?.numero || mesaId;
    const confirmMessage = tieneItems
      ? `Vas a cancelar la mesa ${mesaNumero}. Se guardará en historial como cancelada y con el usuario que la canceló.`
      : `Vas a cancelar la mesa ${mesaNumero}. Se guardará en historial como cancelada.`;
    if (typeof window !== "undefined" && !window.confirm(confirmMessage)) return;

    const totalMesa = (cuenta?.items || []).reduce((acc, item) => acc + (Number(item.precio || 0) * Number(item.qty || 0)), 0);
    const nextHistorial = [{
      mesaId,
      numero: mesaNumero,
      cerradaEn: new Date().toISOString(),
      abiertaEn: cuenta?.abiertaEn || null,
      items: Array.isArray(cuenta?.items) ? cuenta.items : [],
      total: 0,
      totalCobrado: 0,
      totalOriginalCancelado: totalMesa,
      descuento: 0,
      pagos: {},
      cliente: cuenta?.cliente || "",
      notas: cuenta?.notas || "",
      mozo: cuenta?.mozo || "",
      mozoUsuario: cuenta?.mozoUsuario || "",
      estadoCierre: "cancelada",
      cancelada: true,
      canceladaPor: actorOwnerLabel,
      canceladaPorUsuario: actorUsuarioKey,
      cierreNota: "",
      reserva: (currentState.mesas || []).find((mesa) => mesa.id === mesaId)?.reserva || cuenta?.reserva || null,
      actividad: [...(cuenta?.actividad || []), createActividad("cancelacion", "Mesa cancelada", actorOwnerLabel)].slice(-300),
    }, ...(currentState.historial || [])].slice(0, 5000);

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
      historial: nextHistorial,
      objetos: currentState.objetos || [],
      plano: currentState.plano || { width: planoWidth, height: planoHeight },
      sectores: currentState.sectores || sectoresSalon,
    });
    markLocalMesasMutation();
    setMesas(nextMesas);
    setCuentas(nextCuentas);
    setHistorial(nextHistorial);
    setMesaActiva((prev) => (prev === mesaId ? null : prev));
    setShowResumen(false);
    setServiceTool("");
    setCobroMesaId(null);
    setCobroDraft(createEmptyPagoDraft());
    const saved = await persistMesasCriticalState(nextState, { retries: 1 });
    if (!saved) {
      if (typeof notify === "function") notify("No se pudo cancelar la mesa en la base. Reintenta.", "error");
      return;
    }
    unlockMesa(mesaId, { applyState: false });
    if (typeof notify === "function") notify("Mesa cancelada y registrada en historial.", "success");
  };

  const handleCambiarEstado = (mesaId, nuevoEstado) => {
    if(nuevoEstado!=="ocupada" && paid(cuentas[mesaId])) return notify("Cerrá la cuenta con sus pagos antes de cambiar el estado.","warning");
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
      setServiceTool("");
      return;
    }
    if (nuevoEstado === "ocupada") {
      const cuenta = cuentas[mesaId];
      if (!cuenta) {
        markLocalMesasMutation();
        setCuentas(prev => ({
          ...prev,
          [mesaId]: getCuentaDefault(mesaId)
        }));
      }
    }
    setEstadoMesa(mesaId, nuevoEstado);
    setShowResumen(false);
    setServiceTool("");
  };

  const updateNotasCuenta = (mesaId, notas) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    markLocalMesasMutation();
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, notas } };
    });
  };

  const updateMozoCuenta = (mesaId, mozo) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    if (esMozo) return;
    markLocalMesasMutation();
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, mozo, mozoUsuario: "" } };
    });
  };

  const updateClienteCuenta = (mesaId, cliente) => {
    if (!ensureMesaPermission(mesaId, "editar esta mesa")) return;
    markLocalMesasMutation();
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, cliente } };
    });
  };

  const abrirReservaModal = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "gestionar esta mesa")) return;
    const reserva = getMesaReserva(mesaId);
    if (cuentas[mesaId] && !reserva) {
      if (typeof notify === "function") notify("Cerrá la cuenta actual antes de reservar esta mesa.", "warning");
      return;
    }
    setReservaDraft({
      nombre: reserva?.nombre || "",
      telefono: reserva?.telefono || "",
      fecha: reserva?.fecha || formatDateInputValue(new Date()),
      hora: reserva?.hora || "",
      personas: String(reserva?.personas || 2),
      notas: reserva?.notas || "",
      estado: normalizeReservaEstado(reserva?.estado),
    });
    setReservaModalMesaId(mesaId);
  };

  const guardarReservaMesa = () => {
    if (!reservaModalMesaId) return;
    if (!ensureMesaPermission(reservaModalMesaId, "guardar la reserva de esta mesa")) return;
    const nombre = String(reservaDraft.nombre || "").trim();
    const telefono = String(reservaDraft.telefono || "").trim();
    const fecha = String(reservaDraft.fecha || "").trim();
    const hora = String(reservaDraft.hora || "").trim();
    const notas = String(reservaDraft.notas || "").trim();
    const personas = Math.max(1, Number(reservaDraft.personas || 2) || 2);
    const estadoReserva = normalizeReservaEstado(reservaDraft.estado);
    if (!nombre) {
      if (typeof notify === "function") notify("La reserva necesita al menos un nombre.", "warning");
      return;
    }
    if (cuentas[reservaModalMesaId] && !getMesaReserva(reservaModalMesaId)) {
      if (typeof notify === "function") notify("No se puede reservar una mesa con una cuenta abierta.", "warning");
      return;
    }
    updateMesaOperationalState(reservaModalMesaId, {
      estado: cuentas[reservaModalMesaId] ? "ocupada" : (estadoReserva === "cancelada" ? "libre" : "reservada"),
      reserva: { nombre, telefono, fecha, hora, personas, notas, estado: estadoReserva },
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
    const unidadesActivas = getMesaItemUnidadesActivas(item);
    if (!tieneIngredientes && unidadesActivas.length === 0) {
      agregarItemCuenta(mesaId, {
        id: nextItemId(mesaId),
        sourceItemId: item.id,
        nombre: item.nombre,
        precio: Number(item.precio || 0),
        basePrecio: Number(item.precio || 0),
        qty: item.solicitud?.cantidad||1, solicitud:item.solicitud, sector:item.sector,
        observacion: item.solicitud?.nota||"",
        ingredientes: [],
      }, false);
      return;
    }
    setPersonalizandoMesaId(mesaId);
    setPersonalizandoItem(item);
    setPersonalizandoUnidad(unidadesActivas[0] || null);
    setIngredientesDraft(getDefaultIngredientSelection(item));
    setItemObservacionDraft(item.solicitud?.nota||"");
  };

  const confirmarPersonalizacionMesa = () => {
    if (!personalizandoMesaId || !personalizandoItem) return;
    if (!ensureMesaPermission(personalizandoMesaId, "cargar productos en esta mesa")) return;
    const minimo = parsePositiveInt(personalizandoItem.minIngredientes);
    const seleccionados = getSelectedIngredientes(personalizandoItem, ingredientesDraft);
    const ingredientesQuitados = getDeselectedDefaultIngredientes(personalizandoItem, ingredientesDraft);
    if (minimo && seleccionados.length < minimo) {
      if (typeof notify === "function") notify(`Debes seleccionar al menos ${minimo} ingredientes.`, "warning");
      return;
    }
    const extraTotal = seleccionados.reduce((acc, ingrediente) => acc + (Number(ingrediente.extra || 0) || 0), 0);
    const precioBase = Number(personalizandoUnidad?.precio ?? personalizandoItem.precio ?? 0);
    agregarItemCuenta(personalizandoMesaId, {
      id: nextItemId(personalizandoMesaId),
      sourceItemId: personalizandoItem.id,
      nombre: personalizandoItem.nombre,
      precio: precioBase + extraTotal,
      basePrecio: precioBase,
      unidad: personalizandoUnidad ? { ...personalizandoUnidad } : null,
      qty: personalizandoItem.solicitud?.cantidad||1, solicitud:personalizandoItem.solicitud, sector:personalizandoItem.sector,
      observacion: itemObservacionDraft.trim(),
      ingredientes: seleccionados,
      ingredientesQuitados,
    }, false);
    setPersonalizandoMesaId(null);
    setPersonalizandoItem(null);
    setPersonalizandoUnidad(null);
    setIngredientesDraft({});
    setItemObservacionDraft("");
  };

  const abrirCobroMesa = (mesaId) => {
    if (!ensureMesaPermission(mesaId, "cobrar esta mesa")) return;
    if (!cuentas[mesaId]) return;
    const total = balance(cuentas[mesaId])/100;
    setCobroMesaId(mesaId);
    setCobroDraft({
      descuento: "",
      propina: "",
      cierreNota: "",
      pagos: {
        efectivo: String(total),
        transferencia: "",
        tarjeta: "",
        otro: "",
      },
    });
  };

  const confirmarCobroMesa = async () => {
    if (closingRef.current || blocked || localDirtyRef.current || !cuentas[cobroMesaId]) return;
    if (!cobroMesaId) return;
    if (!ensureMesaPermission(cobroMesaId, "cobrar esta mesa")) return;
    const totalMesa = getCuentaTotal(cobroMesaId);
    const descuento = Math.max(0, Number(cobroDraft.descuento || 0) || 0);
    if (descuento > 0 && !canAplicarDescuentos) {
      if (typeof notify === "function") notify("No tenés permiso para aplicar descuentos.", "warning");
      return;
    }
    const propina = Math.max(0, Number(cobroDraft.propina || 0) || 0);
    const totalFinal = Math.max(0, totalMesa - descuento);
    const pagos = normalizePagos(cobroDraft.pagos);
    const totalConPropina = totalFinal + propina;
    const abonos = cuentas[cobroMesaId].servicio?.pagos || [];
    if (cents(totalFinal)<paid(cuentas[cobroMesaId]) || descuento>totalMesa || Object.values(pagos).some(p=>!Number.isFinite(p)||p<0)) {
      notify("Revisá el descuento y los importes ya pagados.","warning");return;
    }
    const pagosFinales = {...pagos};
    for (const p of abonos) pagosFinales[p.metodo]=(cents(pagosFinales[p.metodo])+p.centavos)/100;
    const sumaPagos = getPagosTotal(pagosFinales);
    if (cents(sumaPagos)!==cents(totalConPropina)) {
      if (typeof notify === "function") notify(`El total de los pagos debe coincidir con cuenta más propina. Total: $ ${formatMoney(totalConPropina)} | Pagado: $ ${formatMoney(sumaPagos)}`, "warning");
      return;
    }
    if ((cuentas[cobroMesaId].servicio?.solicitudes?.length || pendingItems(cuentas[cobroMesaId]).length) && !window.confirm("Quedan productos o solicitudes pendientes. ¿Cerrar igualmente?")) return;
    closingRef.current=true;
    try { await cerrarMesa(cobroMesaId, {
      descuento,
      propina,
      totalCobrado: totalFinal,
      pagos: pagosFinales,
      cierreNota: cobroDraft.cierreNota || "",
    }); } finally {closingRef.current=false;}
  };

  const moverCuentaMesa = async (sourceId, targetId) => {
    const service=cuentas[sourceId]?.servicio;
    if (paid(cuentas[sourceId]) || paid(cuentas[targetId])) return notify("No se pueden trasladar cuentas con pagos parciales.","warning");
    if(service?.solicitudes?.length || service?.llamada || service?.rondas?.some(r=>!r.entregada)) return notify("Resolvé las solicitudes y entregá las rondas antes de trasladar la mesa.","warning");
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
    const sourceSnapshot = cuentas[sourceId];
    const selectedIds = new Set(moverSoloItems ? moverItemIds.map(Number) : (sourceSnapshot?.items || []).map((item) => Number(item.id)));
    if (moverSoloItems && selectedIds.size === 0) {
      if (typeof notify === "function") notify("Seleccioná al menos un producto para transferir.", "warning");
      return;
    }
    const sourceWillKeepItems = (sourceSnapshot?.items || []).some((item) => !selectedIds.has(Number(item.id)));
    markLocalMesasMutation();
    setCuentas((prev) => {
      const source = prev[sourceId];
      if (!source) return prev;
      const target = prev[targetId] || getCuentaDefault(targetId);
      const movedItems = source.items.filter((item) => selectedIds.has(Number(item.id)));
      const remainingItems = source.items.filter((item) => !selectedIds.has(Number(item.id)));
      const mergedItems = target.items.map(i=>({...i}));
      for (const item of movedItems) {
        const mergeKey = getItemMergeKey(item);
        const existing = mergedItems.find((current) => getItemMergeKey(current) === mergeKey);
        if (existing) {
          existing.qty += item.qty;
          existing.enviados=(existing.enviados||0)+(item.enviados||0);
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
        servicio:{...target.servicio,rondas:[...(target.servicio?.rondas||[]),...(remainingItems.length?[]:source.servicio?.rondas||[])]},
        actividad: [...(target.actividad || []), createActividad("transferencia", `${movedItems.length} producto${movedItems.length === 1 ? "" : "s"} recibido${movedItems.length === 1 ? "" : "s"} desde otra mesa`, actorOwnerLabel)].slice(-300),
      };
      if (remainingItems.length > 0) next[sourceId] = { ...source, items: remainingItems, actividad: [...(source.actividad || []), createActividad("transferencia", `${movedItems.length} producto${movedItems.length === 1 ? "" : "s"} transferido${movedItems.length === 1 ? "" : "s"}`, actorOwnerLabel)].slice(-300) };
      else delete next[sourceId];
      return next;
    });
    if (!sourceWillKeepItems) updateMesaOperationalState(sourceId, { estado: "libre", reserva: null, bloqueo: null });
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
    if (!sourceWillKeepItems) unlockMesa(sourceId, { applyState: false });
    setMesaActiva(targetId);
    setMoverMesaId(null);
    setMesaDestinoMover("");
    setMoverItemIds([]);
    setMoverSoloItems(false);
    if (typeof notify === "function") notify(sourceWillKeepItems ? "Los productos seleccionados se transfirieron." : "La cuenta se movió y se unió a la mesa destino.", "success");
  };

  const agruparItemsImpresion = (items = []) => {
    const source = Array.isArray(items) ? items : [];
    const grouped = source.reduce((acc, item) => {
      const qty = Math.max(0, Number(item?.qty || 0));
      if (qty <= 0) return acc;
      const ingredientesResumen = Array.isArray(item?.ingredientes) && item.ingredientes.length
        ? getIngredientesResumen(item.ingredientes)
        : "";
      const ingredientesQuitadosResumen = Array.isArray(item?.ingredientesQuitados) && item.ingredientesQuitados.length
        ? getIngredientesQuitadosResumen(item.ingredientesQuitados)
        : "";
      const observacion = String(item?.observacion || "").trim();
      const cargadoPor = getItemCargadoPor(item);
      const esTemporario = item?.esTemporario === true;
      const key = JSON.stringify([
        String(item?.nombre || "").trim(),
        Number(item?.precio || 0),
        ingredientesResumen,
        ingredientesQuitadosResumen,
        observacion,
        cargadoPor,
        esTemporario,
      ]);
      const current = acc.get(key);
      if (current) {
        current.qty += qty;
      } else {
        acc.set(key, {
          ...item,
          qty,
          _ingredientesResumen: ingredientesResumen,
          _ingredientesQuitadosResumen: ingredientesQuitadosResumen,
          _observacion: observacion,
          _cargadoPor: cargadoPor,
          _esTemporario: esTemporario,
        });
      }
      return acc;
    }, new Map());
    return Array.from(grouped.values());
  };

  const imprimirTicketHistorial = (entry) => {
    if (!entry) return;
    const cancelada = isHistorialCancelado(entry);
    const itemsAgrupados = agruparItemsImpresion(entry.items || []);
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const itemsHtml = itemsAgrupados.map((item) => {
      const ingredientesResumen = String(item?._ingredientesResumen || "");
      const ingredientesQuitadosResumen = String(item?._ingredientesQuitadosResumen || "");
      const observacion = String(item?._observacion || "");
      const cargadoPor = String(item?._cargadoPor || "");
      return `
      <div class="item">
        <div class="row strong"><span>${esc(getMesaItemDisplayName(item))}</span><span>x${esc(item.qty)}</span></div>
        ${Number(item.qty || 0) > 1 ? `<div class="row muted"><span>Unitario</span><span>$ ${formatMoney(item.precio)}</span></div>` : ""}
        ${ingredientesResumen ? `<div class="muted">${esc(ingredientesResumen)}</div>` : ""}
        ${ingredientesQuitadosResumen ? `<div class="muted">Sin: ${esc(ingredientesQuitadosResumen)}</div>` : ""}
        ${observacion ? `<div class="muted">Obs: ${esc(observacion)}</div>` : ""}
        ${cargadoPor ? `<div class="muted">Agrego: ${esc(cargadoPor)}</div>` : ""}
        ${item?._esTemporario ? '<div class="muted">Item temporario</div>' : ""}
      </div>
    `;
    }).join("");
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
      .row { display: flex; justify-content: space-between; gap: 8px; line-height: 1.15; }
      .item { margin-bottom: 3px; padding-bottom: 3px; border-bottom: 1px dotted #bbb; }
      .item:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }
      .total { font-size: 15px; font-weight: 700; }
    </style>
  </head>
  <body>
    <div class="t strong">${esc(comercio?.nombre || "Comercio")}</div>
    <div class="t strong">TICKET MESA</div>
    <div class="t muted">${esc(formatFechaHora(entry.cerradaEn))}</div>
    <div class="sep"></div>
    <div class="row"><span class="strong">Mesa</span><span>${esc(entry.numero)}</span></div>
    ${cancelada ? `<div class="row"><span>Estado</span><span>Cancelada</span></div>` : ""}
    ${entry.cliente ? `<div class="row"><span>Cliente</span><span>${esc(entry.cliente)}</span></div>` : ""}
    ${entry.mozo ? `<div class="row"><span>Mozo</span><span>${esc(entry.mozo)}</span></div>` : ""}
    ${getHistorialCobradoPor(entry) ? `<div class="row"><span>Cobro</span><span>${esc(getHistorialCobradoPor(entry))}</span></div>` : ""}
    ${cancelada && getHistorialCanceladoPor(entry) ? `<div class="row"><span>Cancelada por</span><span>${esc(getHistorialCanceladoPor(entry))}</span></div>` : ""}
    <div class="row"><span>Apertura</span><span>${esc(formatFechaHora(entry.abiertaEn))}</span></div>
    <div class="row"><span>Cierre</span><span>${esc(formatFechaHora(entry.cerradaEn))}</span></div>
    ${entry.notas ? `<div class="sep"></div><div><span class="strong">Notas:</span> ${esc(entry.notas)}</div>` : ""}
    <div class="sep"></div>
    ${itemsHtml}
    <div class="sep"></div>
    ${Number(entry.descuento || 0) > 0 ? `<div class="row"><span>Descuento</span><span>$ ${formatMoney(entry.descuento)}</span></div>` : ""}
    ${Number(entry.propina || 0) > 0 ? `<div class="row"><span>Propina</span><span>$ ${formatMoney(entry.propina)}</span></div>` : ""}
    <div class="row total"><span>TOTAL</span><span>$ ${formatMoney(cancelada ? (entry.totalOriginalCancelado ?? entry.total ?? 0) : entry.total)}</span></div>
    ${!cancelada && entry.totalCobrado != null ? `<div class="row"><span>Cobrado</span><span>$ ${formatMoney(entry.totalCobrado)}</span></div>` : ""}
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
    const itemsAgrupados = agruparItemsImpresion(items);
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const itemsHtml = itemsAgrupados.map((item) => {
      const ingredientesResumen = String(item?._ingredientesResumen || "");
      const ingredientesQuitadosResumen = String(item?._ingredientesQuitadosResumen || "");
      const observacion = String(item?._observacion || "");
      const cargadoPor = String(item?._cargadoPor || "");
      return `
      <div class="item">
        <div class="row strong"><span>${esc(getMesaItemDisplayName(item))}</span><span>x${esc(item.qty)}</span></div>
        ${ingredientesResumen ? `<div class="muted">${esc(ingredientesResumen)}</div>` : ""}
        ${ingredientesQuitadosResumen ? `<div class="muted">Sin: ${esc(ingredientesQuitadosResumen)}</div>` : ""}
        ${observacion ? `<div class="muted">Obs: ${esc(observacion)}</div>` : ""}
        ${cargadoPor ? `<div class="muted">Agrego: ${esc(cargadoPor)}</div>` : ""}
        <div class="row muted"><span>$ ${formatMoney(item.precio)} c/u</span><span>$ ${formatMoney(item.precio * item.qty)}</span></div>
      </div>
    `;
    }).join("");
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
      .row { display: flex; justify-content: space-between; gap: 8px; line-height: 1.15; }
      .item { margin-bottom: 3px; padding-bottom: 3px; border-bottom: 1px dotted #bbb; }
      .item:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }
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
        const detalles = [getMesaItemDisplayName(item), `x${item.qty}`];
        const ingredientes = getIngredientesResumen(item.ingredientes || []);
        const ingredientesQuitados = getIngredientesQuitadosResumen(item.ingredientesQuitados || []);
        if (ingredientes) detalles.push(`(${ingredientes})`);
        if (ingredientesQuitados) detalles.push(`[Sin: ${ingredientesQuitados}]`);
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
        <td>${esc(getHistorialCobradoPor(entry))}</td>
        <td>${esc(formatFechaHora(entry.abiertaEn))}</td>
        <td>${esc(formatFechaHora(entry.cerradaEn))}</td>
        <td>${esc(items)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number(entry.total || 0)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number(entry.descuento || 0)}</td>
        <td style="mso-number-format:'\\#\\,\\#\\#0'; text-align:right;">${Number(entry.propina || 0)}</td>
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
      body { font-family: "Nunito", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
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
          <th>Cobro</th>
          <th>Apertura</th>
          <th>Cierre</th>
          <th>Items</th>
          <th>Total</th>
          <th>Descuento</th>
          <th>Propina</th>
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
        const ingredientesQuitados = getIngredientesQuitadosResumen(item.ingredientesQuitados || []);
        const partes = [`${getMesaItemDisplayName(item)} x${item.qty}`];
        if (ingredientes) partes.push(`(${ingredientes})`);
        if (ingredientesQuitados) partes.push(`[Sin: ${ingredientesQuitados}]`);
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
        <td>${esc(getHistorialCobradoPor(entry) || "-")}</td>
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
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
    <style>
      @page { margin: 15mm; }
      * { box-sizing: border-box; }
      body { font-family: "Nunito", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 12px; color: #111; margin: 0; }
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
        <tr><th>Mesa</th><th>Cliente</th><th>Mozo</th><th>Cobro</th><th>Apertura</th><th>Cierre</th><th>Detalle</th><th>Pagos</th><th style="text-align:right">Cobrado</th></tr>
      </thead>
      <tbody>${rows || "<tr><td colspan='9' style='color:#999'>Sin registros</td></tr>"}</tbody>
    </table>
    <div class="foot">Generado por Gestor de Pedidos - ${esc(commerceDateTime(new Date(), comercioLocation))}</div>
  </body>
</html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 250);
  };

  // Imprimir comanda
  const imprimirComanda = (mesaId, round, number, sector) => {
    const mesa = mesas.find(m => m.id === mesaId);
    if (!mesa) return;
    const items = round.items.filter(i=>sector==="todos" || i.sector===sector);
    if (!items.length) return;
    const cuenta = cuentas[mesaId];
    const esc = (value) => String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    const hora = commerceDateTime(new Date(), comercioLocation);
    const totalItems = items.reduce((acc, item) => acc + Number(item.qty || 0), 0);
    const groupedItems = MENU_SECTOR_ENTRIES.map((sector) => ({
      ...sector,
      items: items.filter((item) => normalizeMesaItemSector(item?.sector, item?.esTemporario ? "otros" : "cocina") === sector.id),
    })).filter((group) => group.items.length > 0);
    const sectionsHtml = groupedItems.map((group, index) => {
      const sectorItemsTotal = group.items.reduce((acc, item) => acc + Number(item.qty || 0), 0);
      const itemsAgrupados = agruparItemsImpresion(group.items);
      const itemsHtml = itemsAgrupados.map((item) => {
        const ingredientesResumen = String(item?._ingredientesResumen || "");
        const ingredientesQuitadosResumen = String(item?._ingredientesQuitadosResumen || "");
        const observacion = String(item?._observacion || "");
        const cargadoPor = String(item?._cargadoPor || "");
        return `
        <div class="item">
          <div class="row strong"><span>${esc(getMesaItemDisplayName(item))}</span><span>x${esc(item.qty)}</span></div>
          ${Number(item.qty || 0) > 1 ? `<div class="row muted"><span>Unitario</span><span>$ ${formatMoney(item.precio)}</span></div>` : ""}
          ${ingredientesResumen ? `<div class="muted">${esc(ingredientesResumen)}</div>` : ""}
          ${ingredientesQuitadosResumen ? `<div class="muted">Sin: ${esc(ingredientesQuitadosResumen)}</div>` : ""}
          ${observacion ? `<div class="muted">Obs: ${esc(observacion)}</div>` : ""}
          ${cargadoPor ? `<div class="muted">Agrego: ${esc(cargadoPor)}</div>` : ""}
          ${item?._esTemporario ? '<div class="muted">Item temporario</div>' : ""}
        </div>
      `;
      }).join("");
      return `
        <section class="ticket ${index < groupedItems.length - 1 ? "ticket-break" : ""}">
          <div class="t strong">${esc(comercio?.nombre || "Comercio")}</div>
          <div class="t strong">COPIA · RONDA ${number} · ${esc(group.label.toUpperCase())}</div>
          <div class="t muted">${esc(hora)}</div>
          <div class="sep"></div>
          <div class="row"><span class="strong">Mesa</span><span>${esc(mesa.numero)}</span></div>
          <div class="row"><span>Sector</span><span>${esc(group.label)}</span></div>
          <div class="row"><span>Items sector</span><span>${esc(sectorItemsTotal)}</span></div>
          <div class="row"><span>Total mesa</span><span>${esc(totalItems)}</span></div>
          ${cuenta?.cliente ? `<div class="row"><span>Cliente</span><span>${esc(cuenta.cliente)}</span></div>` : ""}
          ${cuenta?.mozo ? `<div class="row"><span>Mozo</span><span>${esc(cuenta.mozo)}</span></div>` : ""}
          ${cuenta?.notas ? `<div class="sep"></div><div><span class="strong">Notas:</span> ${esc(cuenta.notas)}</div>` : ""}
          <div class="sep"></div>
          ${itemsHtml}
          <div class="sep"></div>
          <div class="foot">Ticket 80mm - ${esc(group.label)}</div>
        </section>
      `;
    }).join("");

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
      .ticket { width: 74mm; }
      .ticket-break { page-break-after: always; }
      .t { text-align: center; }
      .strong { font-weight: 700; }
      .muted { color: #444; }
      .sep { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; line-height: 1.15; }
      .item { margin-bottom: 3px; padding-bottom: 3px; border-bottom: 1px dotted #bbb; }
      .item:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }
      .foot { margin-top: 10px; text-align: center; font-size: 11px; }
    </style>
  </head>
  <body>
    ${sectionsHtml}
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
  const mesasDemoradas = useMemo(() => Object.entries(cuentas).filter(([, cuenta]) => {
    const openedAt = new Date(cuenta?.abiertaEn || 0).getTime();
    return Number.isFinite(openedAt) && Date.now() - openedAt >= 75 * 60 * 1000;
  }).map(([mesaId]) => Number(mesaId)), [cuentas, clockTick]);
  const mesasReservadas = useMemo(() => mesas
    .filter((mesa) => mesa?.reserva)
    .sort((a, b) => {
      const reservaA = `${a?.reserva?.fecha || "9999-12-31"} ${a?.reserva?.hora || "23:59"}`;
      const reservaB = `${b?.reserva?.fecha || "9999-12-31"} ${b?.reserva?.hora || "23:59"}`;
      return reservaA.localeCompare(reservaB) || String(a?.numero || a?.id).localeCompare(String(b?.numero || b?.id), "es", { numeric: true });
    }), [mesas]);
  const reservasFiltradas = useMemo(() => {
    const query = String(reservaBusqueda || "").trim().toLowerCase();
    return mesasReservadas.filter((mesa) => {
      const reserva = mesa.reserva || {};
      const estado = normalizeReservaEstado(reserva.estado);
      const matchesStatus = reservaEstadoFiltro === "todas"
        || (reservaEstadoFiltro === "activas" && estado !== "cancelada")
        || estado === reservaEstadoFiltro;
      const haystack = `${mesa.numero || mesa.id} ${reserva.nombre || ""} ${reserva.telefono || ""}`.toLowerCase();
      return matchesStatus && (!query || haystack.includes(query));
    });
  }, [mesasReservadas, reservaBusqueda, reservaEstadoFiltro]);
  const reservasProximas = useMemo(() => mesasReservadas.filter((mesa) => {
    const reserva = mesa.reserva || {};
    if (normalizeReservaEstado(reserva.estado) === "cancelada" || !reserva.fecha) return false;
    const time = new Date(`${reserva.fecha}T${reserva.hora || "23:59"}:00`).getTime();
    return Number.isFinite(time) && time >= Date.now() && time - Date.now() <= 2 * 60 * 60 * 1000;
  }), [mesasReservadas]);
  const mesasVisibles = useMemo(() => sectorSalonFiltro === "todos" ? mesas : mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === sectorSalonFiltro), [mesas, sectorSalonFiltro]);
  const mesasOperativasCompactas = useMemo(
    () => mesasVisibles,
    [mesasVisibles],
  );
  const objetosVisibles = useMemo(() => sectorSalonFiltro === "todos" ? objetosPlano : objetosPlano.filter((objeto) => String(objeto.sectorSalon || "salon") === sectorSalonFiltro), [objetosPlano, sectorSalonFiltro]);
  const mesasCompactCounts = useMemo(() => {
    const counts = { todas: mesasOperativasCompactas.length, libre: 0, ocupada: 0, reservada: 0, sucia: 0, demoradas: 0 };
    const delayedIds = new Set(mesasDemoradas);
    mesasOperativasCompactas.forEach((mesa) => {
      const estado = getMesaEstado(mesa);
      if (Object.prototype.hasOwnProperty.call(counts, estado)) counts[estado] += 1;
      if (delayedIds.has(Number(mesa.id))) counts.demoradas += 1;
    });
    return counts;
  }, [mesasOperativasCompactas, mesasDemoradas]);
  const mesasCompactas = useMemo(() => {
    const query = String(mesasCompactQuery || "").trim().toLocaleLowerCase("es");
    const delayedIds = new Set(mesasDemoradas);
    const sectorLabels = new Map(sectoresSalon.map((sector) => [sector.id, sector.label]));
    const filtered = mesasOperativasCompactas.filter((mesa) => {
      const estado = getMesaEstado(mesa);
      if(filterWaiter && cuentas[mesa.id]?.mozo!==filterWaiter) return false;
      if(onlyMine && !(cuentas[mesa.id]?.mozoUsuario ? cuentas[mesa.id].mozoUsuario===actorUsuarioKey : cuentas[mesa.id]?.mozo===actorOwnerLabel)) return false;
      const matchesStatus = mesasCompactStatus === "todas"
        || (mesasCompactStatus === "demoradas" ? delayedIds.has(Number(mesa.id)) : estado === mesasCompactStatus);
      if (!matchesStatus) return false;
      if (!query) return true;
      const cuenta = cuentas[mesa.id] || {};
      const reserva = mesa.reserva || {};
      const haystack = [
        mesa.numero,
        sectorLabels.get(String(mesa.sectorSalon || "salon")),
        estado,
        cuenta.cliente,
        cuenta.mozo,
        reserva.nombre,
        reserva.telefono,
      ].filter(Boolean).join(" ").toLocaleLowerCase("es");
      return haystack.includes(query);
    });
    const numberCompare = (a, b) => String(a?.numero ?? a?.id).localeCompare(String(b?.numero ?? b?.id), "es", { numeric: true });
    return filtered.slice().sort((a, b) => {
      if (mesasCompactOrder === "demora") {
        const timeA = getMesaEstado(a) === "ocupada" ? new Date(cuentas[a.id]?.abiertaEn || 0).getTime() : Number.POSITIVE_INFINITY;
        const timeB = getMesaEstado(b) === "ocupada" ? new Date(cuentas[b.id]?.abiertaEn || 0).getTime() : Number.POSITIVE_INFINITY;
        const safeA = Number.isFinite(timeA) && timeA > 0 ? timeA : Number.POSITIVE_INFINITY;
        const safeB = Number.isFinite(timeB) && timeB > 0 ? timeB : Number.POSITIVE_INFINITY;
        return safeA - safeB || numberCompare(a, b);
      }
      if (mesasCompactOrder === "estado") {
        const priority = { ocupada: 0, reservada: 1, sucia: 2, libre: 3 };
        return (priority[getMesaEstado(a)] ?? 9) - (priority[getMesaEstado(b)] ?? 9) || numberCompare(a, b);
      }
      return numberCompare(a, b);
    });
  }, [filterWaiter, onlyMine, actorUsuarioKey, actorOwnerLabel, mesasOperativasCompactas, mesasCompactQuery, mesasCompactStatus, mesasCompactOrder, mesasDemoradas, sectoresSalon, cuentas]);
  const mapaSectorId = sectorSalonFiltro === "todos" ? (sectoresSalon[0]?.id || "salon") : sectorSalonFiltro;
  const mapaPlano = getSectorPlanoConfig(sectoresSalon, mapaSectorId, { width: planoWidth, height: planoHeight });
  const mapaPlanoWidth = mapaPlano.width;
  const mapaPlanoHeight = mapaPlano.height;
  useEffect(() => {
    const previousSector = mapaActiveSectorRef.current;
    if (previousSector) {
      persistSectorViewport("mapa", previousSector, mapaZoomRef.current, mapaPanRef.current);
    }
    const savedViewport = viewportPreferencesRef.current?.mapa?.[mapaSectorId];
    const nextZoom = savedViewport?.zoom ?? 1;
    const nextPan = savedViewport?.pan ?? { x: 0, y: 0 };
    mapaActiveSectorRef.current = mapaSectorId;
    mapaZoomRef.current = nextZoom;
    mapaPanRef.current = { ...nextPan };
    setMapaZoom(nextZoom);
    setViewportRevision((value) => value + 1);
  }, [mapaSectorId, cId, mesasDisplayMode, persistSectorViewport]);

  useEffect(() => {
    if (vista !== "mapa" || mesasDisplayMode !== "plano" || !mapaContainerRef.current) return undefined;
    const container = mapaContainerRef.current;
    const updateFitScale = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nextScale = Math.min(rect.width / mapaPlanoWidth, rect.height / mapaPlanoHeight);
      setMapaFitScale(clamp(nextScale, 0.1, 2));
    };
    updateFitScale();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateFitScale) : null;
    observer?.observe(container);
    window.addEventListener("resize", updateFitScale);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateFitScale);
    };
  }, [isDesktop, vista, mesasDisplayMode, mapaPlanoWidth, mapaPlanoHeight]);
  const historialHoy = historial.filter(h => {
    if (isHistorialCancelado(h)) return false;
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
  const historialNoCancelado = useMemo(
    () => historialFiltrado.filter((entry) => !isHistorialCancelado(entry)),
    [historialFiltrado],
  );
  const historialTotal = historialNoCancelado.reduce((acc, entry) => acc + Number(entry?.total || 0), 0);
  const historialCobrado = historialNoCancelado.reduce((acc, entry) => acc + Number((entry?.totalCobrado ?? entry?.total) || 0), 0);
  const historialDescuentos = historialNoCancelado.reduce((acc, entry) => acc + Number(entry?.descuento || 0), 0);
  const historialPropinas = historialNoCancelado.reduce((acc, entry) => acc + Number(entry?.propina || 0), 0);
  const historialItemsVendidos = historialNoCancelado.reduce((acc, entry) => acc + (entry?.items || []).reduce((sum, item) => sum + Number(item?.qty || 0), 0), 0);
  const historialTicketPromedio = historialNoCancelado.length ? Math.round(historialTotal / historialNoCancelado.length) : 0;
  const historialPagosResumen = useMemo(() => PAYMENT_METHODS.reduce((acc, method) => {
    acc[method.id] = historialNoCancelado.reduce((sum, entry) => sum + Number(entry?.pagos?.[method.id] || 0), 0);
    return acc;
  }, {}), [historialNoCancelado]);
  const cierrePorMozo = useMemo(() => Object.values(historialNoCancelado.reduce((acc, entry) => {
    const nombre = String(entry?.mozo || entry?.cobradoPor || "Sin asignar").trim() || "Sin asignar";
    if (!acc[nombre]) acc[nombre] = { nombre, mesas: 0, ventas: 0, propinas: 0, descuentos: 0 };
    acc[nombre].mesas += 1;
    acc[nombre].ventas += Number(entry?.totalCobrado ?? entry?.total ?? 0);
    acc[nombre].propinas += Number(entry?.propina || 0);
    acc[nombre].descuentos += Number(entry?.descuento || 0);
    return acc;
  }, {})).sort((a, b) => b.ventas - a.ventas), [historialNoCancelado]);

  // Render
  const mesaActivaObj = mesas.find(m => m.id === mesaActiva);
  const mesaEditandoObj = mesas.find(m => m.id === mesaEditando) || null;
  const cuentaActiva = mesaActiva ? cuentas[mesaActiva] : null;
  const personalizacionLimite = parsePositiveInt(personalizandoItem?.maxIngredientes);
  const personalizacionMinimo = parsePositiveInt(personalizandoItem?.minIngredientes);
  const seleccionadosPersonalizacion = personalizandoItem
    ? (personalizandoItem.ingredientes || []).reduce((acc, ingrediente) => acc + ((ingrediente?.removable === false || ingredientesDraft[ingrediente.id] !== false) ? 1 : 0), 0)
    : 0;
  const personalizacionExtraTotal = getSelectedIngredientes(personalizandoItem, ingredientesDraft).reduce((acc, ingrediente) => acc + Number(ingrediente.extra || 0), 0);
  const personalizacionUnidades = getMesaItemUnidadesActivas(personalizandoItem);
  const personalizacionPrecioBase = Number(personalizandoUnidad?.precio ?? personalizandoItem?.precio ?? 0);
  const cobroTotalMesa = cobroMesaId ? getCuentaTotal(cobroMesaId) : 0;
  const cobroDescuento = Math.max(0, Number(cobroDraft.descuento || 0) || 0);
  const cobroPropina = Math.max(0, Number(cobroDraft.propina || 0) || 0);
  const cobroTotalFinal = Math.max(0, cobroTotalMesa - cobroDescuento);
  const cobroTotalAPagar = Math.max(0,cents(cobroTotalFinal + cobroPropina)-paid(cuentas[cobroMesaId]))/100;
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
    setServiceTool("");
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
  const eliminarHistorialEntry = async (entry) => {
    if (!canManageHistorial) return;
    const targetKey = getHistorialEntryKey(entry);
    const confirmMessage = `Vas a eliminar del historial la mesa ${entry?.numero || entry?.mesaId || "?"} cerrada el ${formatFechaHora(entry?.cerradaEn)}.`;
    if (typeof window !== "undefined" && !window.confirm(confirmMessage)) return;
    const currentState = mesasStateRef.current || { mesas: [], cuentas: {}, historial: [] };
    let removed = false;
    const nextHistorial = (currentState.historial || []).filter((item) => {
      if (removed) return true;
      const itemKey = getHistorialEntryKey(item);
      if (itemKey !== targetKey) return true;
      removed = true;
      return false;
    });
    if (!removed) return;
    const nextState = normalizeMesasStatePayload({
      mesas: currentState.mesas,
      cuentas: currentState.cuentas,
      historial: nextHistorial,
      objetos: currentState.objetos || [],
      plano: currentState.plano || { width: planoWidth, height: planoHeight },
      sectores: currentState.sectores || sectoresSalon,
    });
    markLocalMesasMutation();
    setHistorial(nextHistorial);
    if (historialDetalleId === targetKey) {
      setHistorialDetalleId(null);
    }
    const saved = await persistMesasCriticalState(nextState, { retries: 1 });
    if (!saved) {
      if (typeof notify === "function") notify("No se pudo eliminar del historial en la base. Reintenta.", "error");
      return;
    }
    if (typeof notify === "function") notify("Item eliminado del historial.", "success");
  };
  const reabrirHistorialEntry = async (entry) => {
    if (!canManageHistorial) return;
    const mesaId = entry?.mesaId;
    if (!mesaId) return;
    const currentState = mesasStateRef.current || { mesas: [], cuentas: {}, historial: [] };
    if (currentState.cuentas?.[mesaId] && Array.isArray(currentState.cuentas[mesaId]?.items) && currentState.cuentas[mesaId].items.length > 0) {
      if (typeof notify === "function") notify(`La mesa ${entry.numero || mesaId} ya tiene una cuenta abierta. Cerrala antes de reabrir.`, "error");
      return;
    }
    const mesaExists = (currentState.mesas || []).some(m => m.id === mesaId);
    if (!mesaExists) {
      if (typeof notify === "function") notify(`La mesa ${entry.numero || mesaId} ya no existe en el plano.`, "error");
      return;
    }
    const confirmMessage = `Vas a reabrir la mesa ${entry.numero || mesaId} cerrada el ${formatFechaHora(entry.cerradaEn)}. Se restaurara la cuenta original.`;
    if (typeof window !== "undefined" && !window.confirm(confirmMessage)) return;
    const targetKey = getHistorialEntryKey(entry);
    let removed = false;
    const nextHistorial = (currentState.historial || []).filter((item) => {
      if (removed) return true;
      if (getHistorialEntryKey(item) !== targetKey) return true;
      removed = true;
      return false;
    });
    const restoredCuenta = {
      abiertaEn: entry.abiertaEn || new Date().toISOString(),
      items: entry.items || [],
      servicio: {pagos:entry.servicio?.pagos||[]},
      cliente: entry.cliente || "",
      notas: entry.notas || "",
      mozo: entry.mozo || "",
      mozoUsuario: entry.mozoUsuario || "",
      pideCuenta: false,
      pagos: normalizePagos(),
    };
    const nextCuentas = { ...currentState.cuentas, [mesaId]: restoredCuenta };
    const nextMesas = (currentState.mesas || []).map((mesa) =>
      mesa.id === mesaId ? { ...mesa, estado: "ocupada", reserva: null } : mesa
    );
    const nextState = normalizeMesasStatePayload({
      mesas: nextMesas,
      cuentas: nextCuentas,
      historial: nextHistorial,
      objetos: currentState.objetos || [],
      plano: currentState.plano || { width: planoWidth, height: planoHeight },
      sectores: currentState.sectores || sectoresSalon,
    });
    markLocalMesasMutation();
    setMesas(nextMesas);
    setCuentas(nextCuentas);
    setHistorial(nextHistorial);
    if (historialDetalleId === targetKey) setHistorialDetalleId(null);
    const saved = await persistMesasCriticalState(nextState, { retries: 1 });
    if (!saved) {
      if (typeof notify === "function") notify("No se pudo reabrir la mesa. Reintenta.", "error");
      return;
    }
    if (typeof notify === "function") notify(`Mesa ${entry.numero || mesaId} reabierta.`, "success");
  };
  const openMesaPanel = async (mesaId) => {
    if (!mesaId) return false;
    if (!ensureMesaPermission(mesaId, "abrir esta mesa")) return false;
    if (mesaActiva && mesaActiva !== mesaId) {
      setMesaActiva(null);
      await unlockMesa(mesaActiva);
    }
    const locked = await refreshMesaLock(mesaId);
    if (!locked) return false;
    setMesaActiva(mesaId);
    setShowMenu(false);
    setShowResumen(false);
    setServiceTool("");
    setShowTempForm(false);
    setCobroMesaId(null);
    setMoverMesaId(null);
    setBusquedaMenu("");
    setCatActiva(null);
    setMobilePanelTab("pedido");
    setMobileActionsOpen(false);
    resetMobileSections();
    if (!isDesktop) setShowMenu(false);
    return true;
  };

  useEffect(() => {
    if (!mesaEditandoObj && mesaEditando != null) {
      setMesaEditando(null);
    }
  }, [mesaEditandoObj, mesaEditando]);

  useEffect(() => {
    setHistorialDetalleId(null);
  }, [historialFechaFiltro, historialMesaFiltro, vista]);

  useEffect(() => {
    if (!mesaActiva || vista === "editar") return undefined;
    const interval = window.setInterval(() => {
      refreshMesaLock(mesaActiva).then((ok) => {
        if (!ok) {
          setMesaActiva(null);
          setShowResumen(false);
          setServiceTool("");
          setCobroMesaId(null);
          setMoverMesaId(null);
        }
      });
    }, MESA_LOCK_HEARTBEAT_MS);
    return () => window.clearInterval(interval);
  }, [mesaActiva, actorOwnerKey, actorOwnerLabel, cId, vista]);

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

  const connectionBanner = !isOnline ? <div
    role="status"
    style={{
      padding: "9px 12px",
      borderRadius: 10,
      border: "1px solid #F4C56A",
      background: "#FFF8E8",
      color: "#7A4A00",
      fontSize: 12,
      fontWeight: 700,
      lineHeight: 1.4,
    }}
  >
    Sin conexión. Podés cargar productos. Las rondas quedan pendientes en este equipo hasta sincronizar. Esperá para cobrar.
  </div> : null;
  const serviceAlerts = (mesasDemoradas.length > 0 || reservasProximas.length > 0) ? <div role="status" style={{ padding: "10px 12px", borderRadius: 11, border: "1px solid #C9DCF8", background: "#F3F8FF", color: "#244F91", fontSize: 12, fontWeight: 750, display: "flex", gap: 12, flexWrap: "wrap" }}>
    {mesasDemoradas.length > 0 && <span>{mesasDemoradas.length} mesa{mesasDemoradas.length === 1 ? "" : "s"} con más de 75 minutos</span>}
    {reservasProximas.length > 0 && <span>{reservasProximas.length} reserva{reservasProximas.length === 1 ? "" : "s"} en las próximas 2 horas</span>}
  </div> : null;

  const blocked = !isOnline || !mesasHydrated || hasPendingOfflineSync || !!syncConflict;
  const pendingTable = id => !isOnline || !mesasHydrated || !!syncConflict ||
    (hasPendingOfflineSync && JSON.stringify(remoteBaseRef.current?.cuentas?.[id]) !== JSON.stringify(cuentas[id]));
  const closeTool = () => setServiceTool("");
  const mine = account => !!account && (account.mozoUsuario
    ? account.mozoUsuario === actorUsuarioKey
    : !!account.mozo && account.mozo === actorOwnerLabel);
  const openTables = mesas.filter(m=>cuentas[m.id]);
  const notices = openTables.filter(m=>tableStatus(cuentas[m.id]));
  const statusStyle = (mesa) => {
    const state=ESTADOS_MESA[getMesaEstado(mesa)]||ESTADOS_MESA.libre;
    const status=tableStatus(cuentas[mesa.id]);
    const colors={
      "Solicita cuenta":["#b32038","#ffe5ea"],"Llama al mozo":["#b32038","#ffe5ea"],
      "Pedido listo":["#08764e","#dcfce7"],"Pedido QR":["#6141b2","#ede8ff"],
      "En preparación":["#1757ac","#e4efff"],"Por enviar":["#a14a00","#fff2db"],
    };
    return colors[status]?{...state,color:colors[status][0],bg:colors[status][1]}:state;
  };
  const shiftTables = openTables.filter(m=>!esMozo || mine(cuentas[m.id]));
  const todaySales = historial.filter(h=>!isHistorialCancelado(h) && (!esMozo || mine(h)) && formatDateInputValue(h.cerradaEn)===formatDateInputValue(new Date()));
  const sales = todaySales.reduce((sum,h)=>sum+Number(h.totalCobrado??h.total),0);
  const serviceNav = <nav className="ts ts-strip" aria-label="Servicio de salón">
    <button aria-pressed={onlyMine} onClick={()=>{setFilterWaiter("");setOnlyMine(true);setMesasDisplayMode("compacta");setSectorSalonFiltro("todos");setMesasCompactStatus("todas");setMesasCompactQuery("");}}>Mis mesas</button>
    <button aria-pressed={!onlyMine} onClick={()=>{setFilterWaiter("");setOnlyMine(false);setMesasDisplayMode("compacta");setSectorSalonFiltro("todos");setMesasCompactStatus("todas");setMesasCompactQuery("");}}>Todo el salón</button>
    {!esMozo && openTables.some(m=>cuentas[m.id].mozo) && <select aria-label="Filtrar por mozo" value={filterWaiter} onChange={e=>{setOnlyMine(false);setFilterWaiter(e.target.value);setSectorSalonFiltro("todos");setMesasDisplayMode("compacta");}}>
      <option value="">Todos los mozos</option>{[...new Set(openTables.map(m=>cuentas[m.id].mozo).filter(Boolean))].map(name=><option key={name}>{name}</option>)}
    </select>}
    <button onClick={()=>setServiceTool("alerts")}>Avisos ({notices.length})</button>
    <button onClick={()=>setServiceTool("stats")}>{esMozo?"Mi turno":"Resumen del día"}</button>
  </nav>;
  const changeAccount = (transform, detail) => {
    if (!mesaActiva || !cuentaActiva || !ensureMesaPermission(mesaActiva) || syncConflictRef.current) return;
    markLocalMesasMutation();
    const event = createActividad("servicio",detail,actorOwnerLabel);
    setCuentas(prev=>{
      const current=prev[mesaActiva];
      if (!current || current.abiertaEn!==cuentaActiva.abiertaEn) return prev;
      const next=transform(current);
      if (next===current) return prev;
      return {...prev,[mesaActiva]:{...next,actividad:[...(current.actividad||[]),event].slice(-300)}};
    });
  };
  const updateService = patch => changeAccount(c=>({...c,servicio:{...c.servicio,...patch}}),"Servicio actualizado");
  const savePart = payment => {
    if (!canCobrar || blocked || localDirtyRef.current) return;
    changeAccount(c=>{
      const payments=c.servicio?.pagos||[];
      if (!allocate(c,payment.centavos,payment.lineas) || payments.some(p=>p.id===payment.id)) return c;
      return {...c,servicio:{...c.servicio,pagos:[...payments,{...payment,autor:actorOwnerLabel}]}};
    },payment.nombre+" · "+payment.metodo+" · "+formatPrice(payment.centavos/100));
  };
  const dispatch = () => {
    const id=serviceKey(), time=new Date().toISOString();
    changeAccount(c=>sendRound(c,id,time,actorOwnerLabel),"Ronda enviada");
  };
  const showSplit = () => { if (canCobrar) {setCobroMesaId(null);setServiceTool("split");} };
  const serviceButton = cuentaActiva && <Btn small primary onClick={()=>setServiceTool("service")}>
    {pendingItems(cuentaActiva).length?"Comanda · Enviar":"Servicio y QR"}</Btn>;
  const serviceSheets = <>
    {serviceTool==="stats" && <Sheet title={esMozo?"Mi turno · hoy":"Resumen del día"} close={closeTool}>
      <div className="ts-grid">{[
        ["Mesas en uso",esMozo?shiftTables.length:shiftTables.length+" / "+mesas.length],
        ["Saldo pendiente",formatPrice(shiftTables.reduce((n,m)=>n+balance(cuentas[m.id]),0)/100)],
        ["Ventas cerradas",formatPrice(sales)],
        ["Consumo promedio",formatPrice(sales/(todaySales.length||1))],
        ["Tiempo medio",Math.round(todaySales.reduce((n,h)=>n+Math.max(0,(Date.parse(h.cerradaEn)-Date.parse(h.abiertaEn))||0),0)/(todaySales.length||1)/60000)+" min"],
        ["Más de 75 min",shiftTables.filter(m=>mesasDemoradas.includes(m.id)).length],
      ].map(([label,value])=><div key={label}>{label}<b>{value}</b></div>)}</div>
      {!esMozo && <section><h3>Ventas por mozo</h3>{[...new Set(todaySales.map(h=>h.mozo||"Sin asignar"))].map(name=>
        <div key={name} className="ts-row"><span>{name}</span><b>{formatPrice(todaySales.filter(h=>(h.mozo||"Sin asignar")===name).reduce((n,h)=>n+Number(h.totalCobrado??h.total),0))}</b></div>)}
        {!todaySales.length && "Todavía no hay cierres."}</section>}
    </Sheet>}
    {serviceTool==="alerts" && <Sheet title="Avisos del salón" close={closeTool}>
      {!notices.length && <section>Sin avisos pendientes.</section>}
      {notices.map(m=><section key={m.id}><b>Mesa {m.numero} · {tableStatus(cuentas[m.id])}</b>
        {cuentas[m.id].mozo}
        {(cuentas[m.id].servicio?.rondas||[]).filter(r=>!r.entregada).map(r=><section key={r.id}>
          <small>{formatHoraCorta(r.hora)} · {r.autor}</small>
          {[...new Set(r.items.map(i=>i.sector))].map(sector=><div key={sector}>
            <strong>{getMesaItemSectorLabel(sector)}</strong>
            {r.items.filter(i=>i.sector===sector).map(i=><p key={i.id}>{i.qty} × {i.nombre} {i.unidad?.nombre} · {i.observacion} {getIngredientesResumen(i.ingredientes,comercioLocation)} {getIngredientesQuitadosResumen(i.ingredientesQuitados)}</p>)}
            {r.listos.includes(sector)?<b>Listo para entregar</b>:<button disabled={blocked} onClick={()=>{
              markLocalMesasMutation();
              setCuentas(prev=>{
                const c=prev[m.id];
                if(!c?.servicio?.rondas)return prev;
                const rondas=c.servicio.rondas.map(row=>row.id!==r.id || row.listos.includes(sector) || row.entregada ? row : {...row,listos:[...row.listos,sector]});
                return {...prev,[m.id]:{...c,servicio:{...c.servicio,rondas}}};
              });
            }}>Marcar listo · {getMesaItemSectorLabel(sector)}</button>}
          </div>)}
        </section>)}
        <button onClick={async()=>{closeTool();if(await openMesaPanel(m.id)) setServiceTool("service");}}>Ver servicio</button></section>)}
    </Sheet>}
    {serviceTool==="service" && cuentaActiva && <TableDetail key={mesaActiva} account={cuentaActiva} number={mesaActivaObj?.numero}
      close={closeTool} shop={cId} table={mesaActiva} blocked={blocked} update={updateService} send={dispatch}
      canManage={!esMozo} sectorName={getMesaItemSectorLabel} print={(r,n,sector)=>imprimirComanda(mesaActiva,r,n,sector)}
      accept={req=>{
        const product=menuActivos.find(i=>Number(i.id)===req.producto);
        if (!product) {window.alert("Este producto ya no está disponible.");return;}
        closeTool();
        abrirPersonalizacionMesa(mesaActiva,{...product,solicitud:req});
      }}/>}
    {serviceTool==="split" && cuentaActiva && canCobrar && <SplitBill account={cuentaActiva} format={formatPrice} methods={PAYMENT_METHODS}
      save={savePart} close={closeTool} blocked={blocked} checkout={()=>{closeTool();abrirCobroMesa(mesaActiva);}}/>}
  </>;
  const overlays = <>
    {serviceSheets}
    {syncConflict && <div role="alert" style={{ position: "fixed", bottom: 16, left: 16, right: 16, zIndex: 240, background: "#FFF8E7", border: "1px solid #D9A441", color: "#663C00", borderRadius: 12, padding: 16, boxShadow: "0 8px 30px #0003" }}>
      <strong>No se sobrescribieron los cambios del otro equipo.</strong>
      <p>{syncConflict}</p>
      <button type="button" onClick={() => {
        const pending = readMesasPendingState(cId);
        const backup = conflictBackupRef.current || pending || { state: mesasStateRef.current, baseState: remoteBaseRef.current };
        try { window.localStorage.setItem(`mesas_conflict_backup_${cId}_${Date.now()}`, JSON.stringify(backup)); }
        catch { return; }
        const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `mesas-cambios-pendientes-${cId}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        clearMesasPendingState(cId);
        window.localStorage.removeItem(`mesas_conflict_unresolved_${cId}`);
        window.location.reload();
      }}>Respaldar mis cambios y cargar la versión del servidor</button>
      <small style={{ display: "block", marginTop: 8 }}>Se descarga una copia de tus cambios pendientes y se conserva otro respaldo en este dispositivo para revisarlos antes de volver a cargarlos.</small>
    </div>}
    {ayudaOpen && <div role="dialog" aria-modal="true" aria-labelledby="mesas-ayuda-title" style={{ position: "fixed", inset: 0, zIndex: 220, background: "rgba(15,23,42,.56)", display: "flex", alignItems: isDesktop ? "center" : "flex-end", justifyContent: "center", padding: isDesktop ? 20 : 0 }}>
      <div style={{ ...S.card, width: isDesktop ? "min(820px, 100%)" : "100%", maxHeight: isDesktop ? "88vh" : "91vh", padding: 0, borderRadius: isDesktop ? 22 : "22px 22px 0 0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "18px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--color-border-tertiary)" }}>
          <div><div id="mesas-ayuda-title" style={{ fontSize: 20, fontWeight: 850 }}>Ayuda del sistema de mesas</div><div style={{ marginTop: 3, fontSize: 12.5, color: "var(--color-text-secondary)" }}>Qué hace cada herramienta y cuándo conviene usarla.</div></div>
          <button type="button" aria-label="Cerrar ayuda" onClick={() => setAyudaOpen(false)} style={{ width: 40, height: 40, border: 0, borderRadius: 12, background: "var(--color-background-secondary)", color: "var(--color-text-primary)", cursor: "pointer", fontSize: 22 }}>×</button>
        </div>
        <div style={{ padding: isDesktop ? 20 : 14, overflowY: "auto", display: "grid", gridTemplateColumns: isDesktop ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 10 }}>
          {MESAS_HELP_TOPICS.map(([title, description], index) => <article key={title} style={{ padding: "14px 15px", borderRadius: 14, border: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)" }}><div style={{ display: "flex", alignItems: "center", gap: 9 }}><span aria-hidden="true" style={{ width: 25, height: 25, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "#EEF4FF", color: "#315D99", fontSize: 11, fontWeight: 900 }}>{index + 1}</span><strong style={{ fontSize: 14 }}>{title}</strong></div><p style={{ margin: "8px 0 0", color: "var(--color-text-secondary)", fontSize: 12.5, lineHeight: 1.5 }}>{description}</p></article>)}
        </div>
      </div>
    </div>}
    {reservasListaOpen && <div role="dialog" aria-modal="true" aria-labelledby="reservas-lista-title" style={{ position: "fixed", inset: 0, zIndex: 165, background: "rgba(0,0,0,.44)", display: "flex", alignItems: isDesktop ? "center" : "flex-end", justifyContent: "center", padding: isDesktop ? 20 : 0 }}>
      <div style={{ ...S.card, width: isDesktop ? "min(720px, 100%)" : "100%", maxHeight: isDesktop ? "min(760px, 90vh)" : "88vh", padding: 0, borderRadius: isDesktop ? 20 : "20px 20px 0 0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "17px 18px", borderBottom: "1px solid var(--color-border-tertiary)" }}>
          <div><div id="reservas-lista-title" style={{ fontSize: 18, fontWeight: 800 }}>Mesas reservadas</div><div style={{ marginTop: 3, fontSize: 12, color: "var(--color-text-secondary)" }}>{mesasReservadas.length ? `${mesasReservadas.length} reserva${mesasReservadas.length === 1 ? "" : "s"} cargada${mesasReservadas.length === 1 ? "" : "s"}${reservasProximas.length ? ` · ${reservasProximas.length} próxima${reservasProximas.length === 1 ? "" : "s"}` : ""}` : "No hay reservas pendientes"}</div></div>
          <button type="button" aria-label="Cerrar reservas" onClick={() => setReservasListaOpen(false)} style={{ background: "var(--color-background-secondary)", border: "none", width: 38, height: 38, borderRadius: 11, cursor: "pointer", fontSize: 20, color: "var(--color-text-secondary)" }}>×</button>
        </div>
        <div style={{ padding: isDesktop ? 18 : 14, overflowY: "auto", display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "minmax(0, 1fr) 180px" : "1fr", gap: 8 }}><input value={reservaBusqueda} onChange={(event) => setReservaBusqueda(event.target.value)} placeholder="Buscar nombre, teléfono o mesa" aria-label="Buscar reservas" /><select value={reservaEstadoFiltro} onChange={(event) => setReservaEstadoFiltro(event.target.value)} aria-label="Filtrar reservas por estado"><option value="activas">Activas</option><option value="todas">Todas</option>{RESERVA_ESTADOS.map((estado) => <option key={estado.id} value={estado.id}>{estado.label}</option>)}</select></div>
          {reservasFiltradas.length === 0 ? <div style={{ padding: "34px 18px", textAlign: "center", borderRadius: 14, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", fontSize: 13 }}>No hay reservas que coincidan con la búsqueda y el estado elegidos.</div> : reservasFiltradas.map((mesa) => {
            const reserva = mesa.reserva || {};
            const reservaEstado = RESERVA_ESTADOS.find((entry) => entry.id === normalizeReservaEstado(reserva.estado)) || RESERVA_ESTADOS[0];
            const fechaLabel = reserva.fecha ? new Date(`${reserva.fecha}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "short" }) : "Fecha sin definir";
            return <article key={mesa.id} style={{ padding: "13px 14px", border: "1px solid var(--color-border-tertiary)", borderRadius: 14, background: "var(--color-background-primary)", display: "grid", gap: 9 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}><div><div style={{ color: "var(--color-text-primary)", fontWeight: 850 }}>Mesa {mesa.numero || mesa.id} · {reserva.nombre || "Sin nombre"}</div><div style={{ marginTop: 3, color: "#315D99", fontSize: 12.5, fontWeight: 750 }}>{fechaLabel}{reserva.hora ? ` · ${reserva.hora}` : ""}</div></div><div style={{ display: "grid", justifyItems: "end", gap: 5 }}><span style={{ padding: "4px 8px", borderRadius: 999, background: reservaEstado.bg, color: reservaEstado.color, fontSize: 11, fontWeight: 800 }}>{reservaEstado.label}</span><span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>{reserva.personas || "-"} personas</span></div></div>
              <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1fr" : "1fr", gap: 5, color: "var(--color-text-secondary)", fontSize: 12.5 }}><div>Teléfono: {reserva.telefono || "Sin teléfono"}</div>{reserva.notas && <div>Notas: {reserva.notas}</div>}</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}><Btn small onClick={() => { setReservasListaOpen(false); openMesaPanel(mesa.id); }}>Ver mesa</Btn>{normalizeReservaEstado(reserva.estado) === "pendiente" && <Btn small onClick={() => updateMesaOperationalState(mesa.id, { reserva: { ...reserva, estado: "confirmada" } })}>Confirmar</Btn>}{normalizeReservaEstado(reserva.estado) === "confirmada" && <Btn small onClick={() => updateMesaOperationalState(mesa.id, { reserva: { ...reserva, estado: "presente" } })}>Llegó</Btn>}<Btn small onClick={() => { setReservasListaOpen(false); abrirReservaModal(mesa.id); }}>Editar</Btn><Btn small danger ghost onClick={() => updateMesaOperationalState(mesa.id, { estado: cuentas[mesa.id] ? "ocupada" : "libre", reserva: { ...reserva, estado: "cancelada" } })}>Cancelar</Btn></div>
            </article>;
          })}
        </div>
      </div>
    </div>}

    {reservaModalMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 160, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(520px, 100%)", padding: "18px 20px", display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Reserva de mesa</div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Guardá cliente, fecha, hora y cantidad de personas.</div>
          </div>
          <button onClick={() => setReservaModalMesaId(null)} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1fr" : "1fr", gap: 10 }}>
          <input value={reservaDraft.nombre} onChange={(e) => setReservaDraft((prev) => ({ ...prev, nombre: e.target.value }))} placeholder="Nombre" />
          <input value={reservaDraft.telefono} onChange={(e) => setReservaDraft((prev) => ({ ...prev, telefono: e.target.value }))} placeholder="Telefono" />
          <input type="date" value={reservaDraft.fecha} onChange={(e) => setReservaDraft((prev) => ({ ...prev, fecha: e.target.value }))} aria-label="Fecha de la reserva" />
          <input type="time" value={reservaDraft.hora} onChange={(e) => setReservaDraft((prev) => ({ ...prev, hora: e.target.value }))} aria-label="Hora de la reserva" />
          <input type="number" min="1" value={reservaDraft.personas} onChange={(e) => setReservaDraft((prev) => ({ ...prev, personas: e.target.value }))} placeholder="Personas" />
          <select value={reservaDraft.estado} onChange={(e) => setReservaDraft((prev) => ({ ...prev, estado: e.target.value }))} aria-label="Estado de la reserva">{RESERVA_ESTADOS.map((estado) => <option key={estado.id} value={estado.id}>{estado.label}</option>)}</select>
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
              Base $ {formatMoney(personalizacionPrecioBase)}{personalizacionExtraTotal > 0 ? ` + extras $ ${formatMoney(personalizacionExtraTotal)}` : ""}
            </div>
          </div>
          <button onClick={() => { setPersonalizandoMesaId(null); setPersonalizandoItem(null); setPersonalizandoUnidad(null); }} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        <div style={{ padding: "16px 20px", overflowY: "auto", display: "grid", gap: 12 }}>
          {personalizacionUnidades.length > 0 && <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.6 }}>Variedad</div>
            {personalizacionUnidades.map((unidad) => {
              const selected = Number(unidad.id) === Number(personalizandoUnidad?.id);
              return <button key={unidad.id} type="button" onClick={() => setPersonalizandoUnidad(unidad)} style={{ minHeight: 44, padding: "9px 11px", borderRadius: 10, border: selected ? "2px solid var(--color-text-brand)" : "1px solid var(--color-border-secondary)", background: selected ? "rgba(49,93,153,.08)" : "var(--color-background-primary)", color: "var(--color-text-primary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                <span style={{ fontWeight: 700 }}>{unidad.nombre}</span>
                <strong>$ {formatMoney(unidad.precio)}</strong>
              </button>;
            })}
          </div>}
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
            Agregar $ {formatMoney(personalizacionPrecioBase + personalizacionExtraTotal)}
          </Btn>
        </div>
      </div>
    </div>}

    {moverMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 180, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(480px, 100%)", padding: "18px 20px", display: "grid", gap: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Mover o unir mesa</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Podés mover la cuenta completa o transferir productos. Si la mesa destino está abierta, las cuentas se unen.</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Btn small primary={!moverSoloItems} onClick={() => { setMoverSoloItems(false); setMoverItemIds([]); }}>Cuenta completa</Btn><Btn small primary={moverSoloItems} onClick={() => setMoverSoloItems(true)}>Elegir productos</Btn></div>
        {moverSoloItems && <div style={{ maxHeight: 220, overflowY: "auto", display: "grid", gap: 6 }}>{(cuentas[moverMesaId]?.items || []).map((item) => <label key={item.id} style={{ minHeight: 42, padding: "7px 9px", border: "1px solid var(--color-border-tertiary)", borderRadius: 9, display: "flex", alignItems: "center", gap: 9, cursor: "pointer" }}><input type="checkbox" checked={moverItemIds.includes(Number(item.id))} onChange={(event) => setMoverItemIds((prev) => event.target.checked ? [...prev, Number(item.id)] : prev.filter((id) => id !== Number(item.id)))} /><span style={{ flex: 1, fontSize: 12.5 }}>{getMesaItemDisplayName(item)} × {item.qty}</span><strong style={{ fontSize: 12 }}>$ {formatMoney(item.precio * item.qty)}</strong></label>)}</div>}
        <select value={mesaDestinoMover} onChange={(e) => setMesaDestinoMover(e.target.value)} style={{ width: "100%", boxSizing: "border-box" }}>
          <option value="">Selecciona una mesa</option>
          {mesasDestinoMover
            .filter((mesa) => !isMesaLockedByOther(mesa?.bloqueo))
            .map((mesa) => <option key={mesa.id} value={mesa.id}>Mesa {mesa.numero} - {ESTADOS_MESA[getMesaEstado(mesa)]?.label || "Libre"}</option>)}
        </select>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn small onClick={() => { setMoverMesaId(null); setMesaDestinoMover(""); setMoverItemIds([]); setMoverSoloItems(false); }}>Cancelar</Btn>
          <Btn small primary disabled={!mesaDestinoMover || (moverSoloItems && moverItemIds.length === 0)} onClick={() => moverCuentaMesa(moverMesaId, Number(mesaDestinoMover))}>{moverSoloItems ? "Transferir productos" : "Mover y unir"}</Btn>
        </div>
      </div>
    </div>}

    {cobroMesaId && <div style={{ position: "fixed", inset: 0, zIndex: 190, background: "rgba(0,0,0,.44)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, width: "min(640px, 100%)", maxHeight:"92dvh", overflowY:"auto", padding: "18px 20px", display: "grid", gridTemplateColumns:"minmax(0,1fr)", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Cobro y cierre</div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Registra el medio de pago antes de cerrar la mesa.</div>
          </div>
          <button onClick={() => setCobroMesaId(null)} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 10, cursor: "pointer", fontSize: 18, color: "var(--color-text-secondary)" }}>x</button>
        </div>
        {paid(cuentas[cobroMesaId])>0 && <strong>Ya recibido · {formatPrice(paid(cuentas[cobroMesaId])/100)}</strong>}
        {blocked && <div role="alert">Esperá la sincronización para cerrar la cuenta.</div>}
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(5, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Total mesa</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroTotalMesa)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Descuento</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroDescuento)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Propina</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroPropina)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>A cobrar</div><div style={{ fontSize: 18, fontWeight: 800 }}>$ {formatMoney(cobroTotalAPagar)}</div></div>
          <div style={{ ...S.card, padding: "10px 12px" }}><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Pagado</div><div style={{ fontSize: 18, fontWeight: 800, color: Math.abs(cobroPagado - cobroTotalAPagar) <= 0.01 ? "#16A34A" : "var(--color-text-primary)" }}>$ {formatMoney(cobroPagado)}</div></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "110px 110px minmax(0, 1fr) auto" : "1fr", gap: 10, alignItems: "end" }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Descuento</div>
            <input type="number" min="0" value={cobroDraft.descuento} onChange={(e) => setCobroDraft((prev) => ({ ...prev, descuento: e.target.value }))} placeholder="0" disabled={!canAplicarDescuentos} title={!canAplicarDescuentos ? "No tenés permiso para aplicar descuentos" : undefined} style={{ width: "100%", boxSizing: "border-box", opacity: canAplicarDescuentos ? 1 : .6 }} />
          </div>
          <div><div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Propina</div><input type="number" min="0" value={cobroDraft.propina} onChange={(e) => setCobroDraft((prev) => ({ ...prev, propina: e.target.value }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} /></div>
          <div>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Nota de cierre</div>
            <input value={cobroDraft.cierreNota} onChange={(e) => setCobroDraft((prev) => ({ ...prev, cierreNota: e.target.value }))} placeholder="Observacion de caja" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <Btn small onClick={() => setCobroDraft((prev) => ({ ...prev, pagos: { efectivo: String(cobroTotalAPagar), transferencia: "", tarjeta: "", otro: "" } }))}>Todo efectivo</Btn>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {PAYMENT_METHODS.map((method) => <div key={method.id}>
            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>{method.label}</div>
            <input type="number" min="0" value={cobroDraft.pagos[method.id]} onChange={(e) => setCobroDraft((prev) => ({ ...prev, pagos: { ...prev.pagos, [method.id]: e.target.value } }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>)}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn small disabled={!canCobrar} onClick={showSplit}>Dividir y cobrar</Btn>
          <Btn small onClick={() => setCobroMesaId(null)}>Cancelar</Btn>
          <Btn small danger disabled={!canCancelar} onClick={() => cancelarMesa(cobroMesaId)}>Anular mesa</Btn>
          <Btn small primary disabled={!canCobrar || blocked} onClick={confirmarCobroMesa}>Cobrar y cerrar</Btn>
        </div>
      </div>
    </div>}
  </>;

  // VISTA EDITAR LAYOUT
  if (vista === "editar" && canEditLayout) {
    const handleCanvasMouseDown = (e) => {
      if (e.button !== 0) return;
      if (e.target === e.currentTarget || e.target.classList.contains('plano-canvas')) {
        setMesaEditando(null);
        setObjetoEditando(null);
        setObjetosSeleccionados([]);
      }
      handleEditorPanStart(e);
    };
    const resetZoom = () => {
      const nextZoom = getEditorInitialZoom();
      setEditorZoom(nextZoom);
      editorZoomRef.current = nextZoom;
      editorPanRef.current = { x: 0, y: 0 };
      if (editorActiveSectorRef.current) {
        persistSectorViewport("editor", editorActiveSectorRef.current, nextZoom, editorPanRef.current);
      }
      setViewportRevision((value) => value + 1);
    };
    const agregarObjeto = (tipo) => {
      const def = OBJETOS_PLANO_TIPOS.find(t => t.id === tipo);
      if (!def) return;
      const id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const base = String(def.label || "Objeto").trim();
      const nextNumber = objetosEditor.reduce((max, obj) => {
        if (String(obj?.tipo || "") !== tipo) return max;
        const label = String(obj?.label || "").trim();
        const re = new RegExp(`^${base}\\s+(\\d+)$`, "i");
        const match = label.match(re);
        if (!match) return max;
        return Math.max(max, Number(match[1] || 0));
      }, 0) + 1;
      setObjetosPlano(prev => [...prev, {
        id, tipo, label: `${base} ${nextNumber}`,
        x: snapToGrid(planoWidth / 2 - def.defaultW / 2),
        y: snapToGrid(planoHeight / 2 - def.defaultH / 2),
        width: def.defaultW, height: def.defaultH, sectorSalon: sectorEditorId, orientacionTexto: "horizontal",
      }]);
      setObjetosSeleccionados([id]);
      setObjetoEditando(id);
      setMesaEditando(null);
      setShowObjetosMenu(false);
    };
    const buildLayoutDraftState = () => normalizeMesasStatePayload({
      mesas,
      cuentas,
      historial,
      sectores: sectoresSalon,
      objetos: Array.isArray(objetosPlano) ? objetosPlano : [],
      plano: {
        width: clamp(Number(planoWidth) || PLANO_DEFAULT_WIDTH, PLANO_MIN_WIDTH, PLANO_MAX_WIDTH),
        height: clamp(Number(planoHeight) || PLANO_DEFAULT_HEIGHT, PLANO_MIN_HEIGHT, PLANO_MAX_HEIGHT),
      },
    });
    const guardarCambiosLayout = async () => {
      if (syncConflictRef.current) return;
      setLayoutSaveState("saving");
      const nextState = buildLayoutDraftState();
      const normalized = normalizeMesasStatePayload(nextState);
      writeMesasLocalState(cId, normalized);
      writeMesasPendingState(cId, normalized, remoteBaseRef.current);
      setHasPendingOfflineSync(true);
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        mesasStateRef.current = normalized;
        localDirtyRef.current = true;
        layoutEditBaseRef.current = normalized;
        setLayoutHasUnsavedChanges(false);
        setLayoutSaveState("saved");
        setLayoutSavedAt(new Date().toISOString());
        setIsOnline(false);
        if (typeof notify === "function") notify("Layout guardado en este dispositivo. Se sincronizara al volver internet.", "success");
        return;
      }
      // Guardar en DB
      let savedData = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const { data, error } = await upsertMesasState(cId, { ...normalized, _baseState: remoteBaseRef.current });
        if (!error) { savedData = data; break; }
        const status = Number(error?.status || 0);
        if (status === 409) {
          flagSyncConflict(error.message);
          setLayoutSaveState("error");
          return;
        }
        if (status === 401 || status === 403) { handleMesasAuthError(); return; }
        if (attempt < 1) await new Promise(r => setTimeout(r, 400));
      }
      if (!savedData) {
        setLayoutSaveState("retrying");
        localDirtyRef.current = true;
        setLayoutHasUnsavedChanges(false);
        if (typeof notify === "function") notify("Layout guardado en este dispositivo. Se sincronizara automaticamente.", "warning");
        return;
      }
      // Usar el estado devuelto por el servidor como fuente de verdad
      const serverState = normalizeMesasStatePayload(savedData);
      remoteBaseRef.current = rememberMesasRemoteBase(cId, serverState);
      remoteUpdatedAtRef.current = String(savedData?.updatedAt || "").trim();
      mesasStateRef.current = serverState;
      writeMesasLocalState(cId, serverState);
      localDirtyRef.current = false;
      clearMesasPendingState(cId);
      setHasPendingOfflineSync(false);
      layoutEditBaseRef.current = serverState;
      // Aplicar posiciones ajustadas por el servidor (clamping al plano)
      setMesas(serverState.mesas);
      setCuentas(serverState.cuentas);
      setHistorial(serverState.historial);
      setSectoresSalon(serverState.sectores);
      setObjetosPlano(serverState.objetos);
      const savedSectorPlano = getSectorPlanoConfig(serverState.sectores, sectorEditorId, serverState.plano);
      setPlanoWidth(savedSectorPlano.width);
      setPlanoHeight(savedSectorPlano.height);
      setLayoutHasUnsavedChanges(false);
      setLayoutSaveState("saved");
      setLayoutSavedAt(new Date().toISOString());
      if (typeof notify === "function") notify("Layout guardado", "success");
    };
    const descartarCambiosLayout = () => {
      const baseState = layoutEditBaseRef.current;
      if (!baseState) return;
      applyRemoteMesasState(baseState, { suppressSave: true, allowWhenDirty: true, allowDuringEdit: true, fallbackState: baseState });
      setLayoutHasUnsavedChanges(false);
      setLayoutSaveState("saved");
    };
    const volverDesdeEditor = () => {
      if (layoutHasUnsavedChanges) {
        const confirmed = window.confirm("Hay cambios de layout sin guardar. Si salis ahora, se descartan.");
        if (!confirmed) return;
        descartarCambiosLayout();
      }
      setVista("mapa");
    };
    const contextMenuWidth = 220;
    const contextMenuHeight = 320;
    const viewportWidth = typeof window === "undefined" ? 1280 : window.innerWidth;
    const viewportHeight = typeof window === "undefined" ? 720 : window.innerHeight;
    const contextMenuX = contextMenu
      ? clamp(contextMenu.x, 8, Math.max(8, viewportWidth - contextMenuWidth - 8))
      : 8;
    const contextMenuY = contextMenu
      ? clamp(contextMenu.y, 8, Math.max(8, viewportHeight - contextMenuHeight - 8))
      : 8;
    return <>{overlays}
      {sectoresManagerOpen && <div role="dialog" aria-modal="true" aria-labelledby="sectores-manager-title" style={{ position: "fixed", inset: 0, zIndex: 4200, background: "rgba(15,23,42,.58)", display: "flex", alignItems: isDesktop ? "center" : "flex-end", justifyContent: "center", padding: isDesktop ? 20 : 0 }}>
        <div style={{ ...S.card, width: isDesktop ? "min(620px, 100%)" : "100%", maxHeight: isDesktop ? "85vh" : "90vh", padding: 0, borderRadius: isDesktop ? 20 : "20px 20px 0 0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "17px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--color-border-tertiary)" }}>
            <div><div id="sectores-manager-title" style={{ fontSize: 18, fontWeight: 850 }}>Administrar sectores</div><div style={{ marginTop: 3, fontSize: 12, color: "var(--color-text-secondary)" }}>Cada sector tiene su propio layout. Los números de mesa son únicos en todo el comercio.</div></div>
            <button type="button" aria-label="Cerrar sectores" onClick={() => setSectoresManagerOpen(false)} style={{ width: 38, height: 38, border: 0, borderRadius: 11, background: "var(--color-background-secondary)", color: "var(--color-text-primary)", cursor: "pointer", fontSize: 20 }}>×</button>
          </div>
          <div style={{ padding: 16, overflowY: "auto", display: "grid", gap: 10 }}>
            {sectoresSalon.map((sector) => {
              const tableCount = mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === sector.id).length;
              const sectorPlano = getSectorPlanoConfig(sectoresSalon, sector.id);
              const isActive = sector.id === sectorEditorId;
              return <div key={sector.id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "10px 11px", border: `1px solid ${isActive ? "#93C5FD" : "var(--color-border-tertiary)"}`, background: isActive ? "#EFF6FF" : "var(--color-background-primary)", borderRadius: 12 }}>
                <input key={`${sector.id}-${sector.label}`} defaultValue={sector.label} aria-label={`Nombre del sector ${sector.label}`} onBlur={(event) => { if (!renombrarSectorSalon(sector.id, event.target.value)) event.target.value = sector.label; }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} style={{ minWidth: 170, flex: "1 1 220px", fontWeight: 750 }} />
                <span style={{ fontSize: 11.5, color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}>{tableCount} mesa{tableCount === 1 ? "" : "s"} · {sectorPlano.width}×{sectorPlano.height}{isActive ? " · editando" : ""}</span>
                <Btn small danger ghost disabled={sectoresSalon.length <= 1} onClick={() => eliminarSectorSalon(sector.id)}>Eliminar</Btn>
              </div>;
            })}
            <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "minmax(0, 1fr) auto" : "1fr", gap: 8, padding: 12, marginTop: 2, borderRadius: 12, background: "var(--color-background-secondary)" }}>
              <input value={nuevoSectorNombre} onChange={(event) => setNuevoSectorNombre(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") agregarSectorSalon(); }} placeholder="Ej: Terraza" aria-label="Nombre del nuevo sector" />
              <Btn small primary onClick={agregarSectorSalon}>Crear sector</Btn>
            </div>
            <Btn small onClick={() => setSectoresManagerOpen(false)} style={{ justifySelf: "end", marginTop: 4 }}>Listo</Btn>
          </div>
        </div>
      </div>}
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden", position: "relative" }}>
        {connectionBanner && <div style={{ padding: "8px 12px 0", flexShrink: 0 }}>{connectionBanner}</div>}
        {/* Toolbar: navegación y guardado arriba, herramientas abajo. */}
        <div style={{ borderBottom: "1px solid var(--color-border-tertiary)", background: "var(--color-background-secondary)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: isDesktop ? "10px 16px 8px" : "8px 10px", flexWrap: "wrap" }}>
            <Btn small onClick={volverDesdeEditor}>Volver</Btn><GuidedHelp topic="plano" compact />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 850, fontSize: 15, lineHeight: 1.15 }}>Editar salón</div>
              <div style={{ fontSize: 10.5, color: "var(--color-text-secondary)", marginTop: 2 }}>{mesasEditor.length} mesa{mesasEditor.length === 1 ? "" : "s"} en este sector</div>
            </div>
            <select value={sectorEditorId} onChange={(event) => setSectorEditorId(event.target.value)} aria-label="Layout a editar" style={{ minHeight: 38, minWidth: isDesktop ? 170 : 135, flex: isDesktop ? "0 0 auto" : "1 1 135px", fontWeight: 800 }}>
              {sectoresSalon.map((sector) => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
            </select>
            <Btn small onClick={() => setSectoresManagerOpen(true)}>Administrar sectores</Btn>
            <div style={{ flex: "1 1 12px" }} />
            <div style={{
            fontSize: 11,
            padding: "4px 8px",
            borderRadius: 999,
            border: "1px solid",
            borderColor:
              layoutSaveState === "saved" ? "#16A34A"
                : layoutSaveState === "error" ? "#DC2626"
                  : layoutSaveState === "retrying" ? "#D97706"
                    : "#64748B",
            color:
              layoutSaveState === "saved" ? "#166534"
                : layoutSaveState === "error" ? "#991B1B"
                  : layoutSaveState === "retrying" ? "#92400E"
                    : "#334155",
            background:
              layoutSaveState === "saved" ? "#ECFDF5"
                : layoutSaveState === "error" ? "#FEF2F2"
                  : layoutSaveState === "retrying" ? "#FFFBEB"
                    : "#F8FAFC",
            whiteSpace: "nowrap",
          }} aria-live="polite">
            {layoutSaveState === "saved" ? `Guardado${layoutSavedAt ? ` ${formatHoraCorta(layoutSavedAt)}` : ""}` :
              layoutSaveState === "saving" ? "Guardando..." :
              layoutSaveState === "retrying" ? "Error de red, reintentando..." :
              layoutSaveState === "error" ? "Error al guardar" :
                    layoutHasUnsavedChanges ? "Cambios sin guardar" : "Sin cambios"}
            </div>
            <Btn small onClick={descartarCambiosLayout} disabled={!layoutHasUnsavedChanges || layoutSaveState === "saving"}>Descartar</Btn>
            <Btn small primary onClick={guardarCambiosLayout} disabled={!layoutHasUnsavedChanges || layoutSaveState === "saving"}>
              {layoutSaveState === "saving"
                ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 14, height: 14, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite", flexShrink: 0 }} />
                    Guardando...
                  </span>
                : "Guardar"}
            </Btn>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, padding: isDesktop ? "0 16px 10px" : "0 10px 9px", overflowX: "auto", scrollbarWidth: "thin" }}>
            <Btn small primary onClick={() => agregarMesa("cuadrada")}>+ Mesa</Btn>
            <Btn small onClick={() => agregarMesa("banqueta")}>+ Banqueta</Btn>
            <Btn small onClick={() => agregarMesa("silla")}>+ Silla</Btn>
            <div style={{ position: "relative" }}>
              <Btn small onClick={() => setShowObjetosMenu(p => !p)}>+ Objeto</Btn>
              {showObjetosMenu && <div style={{ position: "fixed", top: isDesktop ? 102 : 138, left: isDesktop ? 270 : 10, background: "#fff", borderRadius: 12, boxShadow: "0 12px 32px rgba(15,23,42,.2)", border: "1px solid #dbe2ea", padding: 6, zIndex: 4300, minWidth: 180 }}>
                {OBJETOS_PLANO_TIPOS.map(t => (
                  <button key={t.id} onClick={() => agregarObjeto(t.id)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 38, padding: "7px 10px", border: "none", background: "none", cursor: "pointer", borderRadius: 8, fontSize: 13, color: "#1e293b", textAlign: "left" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#f1f5f9"}
                    onMouseLeave={e => e.currentTarget.style.background = "none"}
                  >
                    <span style={{ width: 22, height: 22, borderRadius: 5, background: t.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff" }}>{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>}
            </div>
            <div aria-hidden="true" style={{ width: 1, height: 24, background: "var(--color-border-tertiary)", flexShrink: 0 }} />
            <span style={{ fontSize: 11, fontWeight: 800, color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}>Vista</span>
            <Btn small onClick={() => setEditorZoom(z => Math.max(z - 0.25, 0.25))} aria-label="Alejar plano">−</Btn>
            <span style={{ fontSize: 12, color: "var(--color-text-secondary)", minWidth: 42, textAlign: "center" }}>{Math.round(editorZoom * 100)}%</span>
            <Btn small onClick={() => setEditorZoom(z => Math.min(z + 0.25, 3))} aria-label="Acercar plano">+</Btn>
            <Btn small onClick={resetZoom} title="Centrar y restablecer zoom">Centrar</Btn>
            <Btn small onClick={() => setShowSizePanel(p => !p)} title="Cambiar tamaño del plano">Tamaño</Btn>
            <span style={{ fontSize: 11, color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}>{planoWidth} × {planoHeight}</span>
            <Btn small onClick={() => setSnapEnabled((v) => !v)} title="Alinear elementos a la grilla">Grilla: {snapEnabled ? "Sí" : "No"}</Btn>
            {objetosSeleccionados.length > 1 && <span style={{ fontSize: 11, color: "#1e3a8a", background: "#dbeafe", border: "1px solid #93c5fd", borderRadius: 999, padding: "4px 8px", whiteSpace: "nowrap" }}>{objetosSeleccionados.length} seleccionados</span>}
            {objetosColisionando.size > 0 && <span style={{ fontSize: 11, color: "#991b1b", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 999, padding: "4px 8px", whiteSpace: "nowrap" }}>Superposición: {objetosColisionando.size}</span>}
          </div>
        </div>
        {/* Size panel */}
        {showSizePanel && <div style={{ display: "grid", gap: 10, padding: isDesktop ? "12px 16px" : "12px 10px", borderBottom: "1px solid var(--color-border-tertiary)", background: "#f8fafc", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 850, color: "#334155" }}>Tamaño de {sectoresSalon.find((sector) => sector.id === sectorEditorId)?.label || "este sector"}</span>
            {[
              ["Compacto", 720, 420],
              ["Estándar", 1080, 640],
              ["Amplio", 1600, 900],
            ].map(([label, width, height]) => <Btn key={label} small primary={planoWidth === width && planoHeight === height} onClick={() => cambiarTamanoPlanoSector(width, height)}>{label}</Btn>)}
            <Btn small onClick={ajustarPlanoAlContenido}>Ajustar al contenido</Btn>
            <div style={{ flex: 1 }} />
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "#475569" }}>
              Al redimensionar
              <select value={planoResizeMode} onChange={(event) => setPlanoResizeMode(event.target.value)} aria-label="Comportamiento al redimensionar" style={{ minHeight: 34, fontSize: 12 }}>
                <option value="scale">Distribuir proporcionalmente</option>
                <option value="keep">Mantener posiciones</option>
              </select>
            </label>
          </div>
          <div style={{ display: "flex", alignItems: "end", gap: 10, flexWrap: "wrap" }}>
            <label style={{ display: "grid", gap: 4, fontSize: 11.5, color: "#475569" }}>
              Ancho
              <input aria-label="Ancho personalizado del plano" key={`plano-width-${planoWidth}`} type="number" min={PLANO_MIN_WIDTH} max={PLANO_MAX_WIDTH} step={20} defaultValue={planoWidth} onBlur={(event) => cambiarTamanoPlanoSector(event.target.value, planoHeight)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} style={{ width: 105 }} />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 11.5, color: "#475569" }}>
              Alto
              <input aria-label="Alto personalizado del plano" key={`plano-height-${planoHeight}`} type="number" min={PLANO_MIN_HEIGHT} max={PLANO_MAX_HEIGHT} step={20} defaultValue={planoHeight} onBlur={(event) => cambiarTamanoPlanoSector(planoWidth, event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} style={{ width: 105 }} />
            </label>
            <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.45 }}>Permitido: {PLANO_MIN_WIDTH}–{PLANO_MAX_WIDTH} × {PLANO_MIN_HEIGHT}–{PLANO_MAX_HEIGHT}.<br />Solo modifica el sector seleccionado.</div>
          </div>
        </div>}
        {/* Canvas */}
        <div
          className="plano-canvas"
          onMouseDown={handleCanvasMouseDown}
          style={{
            flex: 1,
            overflow: "hidden",
            position: "relative",
            cursor: isPanning ? "grabbing" : "default",
            background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
          }}
        >
          <div ref={planoRef} data-viewport-revision={viewportRevision} style={{
            position: "absolute",
            width: planoWidth,
            height: planoHeight,
            left: "50%",
            top: "50%",
            transform: `translate(-50%, -50%) translate(${editorPanRef.current.x}px, ${editorPanRef.current.y}px) scale(${editorZoom})`,
            transformOrigin: "center center",
            background: "#fff",
            border: "2px solid #cbd5e1",
            borderRadius: 8,
            boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          }}>
            {/* Grid */}
            {Array.from({ length: Math.ceil(planoWidth / SNAP_SIZE) }).map((_, i) => (
              <div key={"v" + i} style={{ position: "absolute", left: i * SNAP_SIZE, top: 0, width: 1, height: "100%", background: showGrid ? "#3b82f6" : "#e2e8f0", opacity: showGrid ? 0.4 : 1, transition: "all 0.15s" }} />
            ))}
            {Array.from({ length: Math.ceil(planoHeight / SNAP_SIZE) }).map((_, i) => (
              <div key={"h" + i} style={{ position: "absolute", left: 0, top: i * SNAP_SIZE, width: "100%", height: 1, background: showGrid ? "#3b82f6" : "#e2e8f0", opacity: showGrid ? 0.4 : 1, transition: "all 0.15s" }} />
            ))}
            {alignGuides.x != null && (
              <div style={{ position: "absolute", left: alignGuides.x, top: 0, width: 1, height: "100%", background: "#ef4444", opacity: 0.85, pointerEvents: "none" }} />
            )}
            {alignGuides.y != null && (
              <div style={{ position: "absolute", left: 0, top: alignGuides.y, width: "100%", height: 1, background: "#ef4444", opacity: 0.85, pointerEvents: "none" }} />
            )}
            {mesasEditor.length === 0 && objetosEditor.length === 0 && (
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", zIndex: 2 }}>
                <div style={{ width: "min(340px, calc(100% - 32px))", padding: "22px 20px", border: "1px dashed #93C5FD", borderRadius: 16, background: "rgba(239,246,255,.94)", textAlign: "center", boxShadow: "0 12px 28px rgba(37,99,235,.08)" }}>
                  <div style={{ width: 42, height: 42, margin: "0 auto 10px", borderRadius: 13, display: "grid", placeItems: "center", background: "#DBEAFE", color: "#1D4ED8", fontWeight: 900 }}>+</div>
                  <div style={{ fontWeight: 850, color: "#172554" }}>Este sector todavía está vacío</div>
                  <div style={{ marginTop: 5, fontSize: 12, lineHeight: 1.5, color: "#475569" }}>Usá “+ Mesa” o “+ Objeto” para armar el plano de {sectoresSalon.find((sector) => sector.id === sectorEditorId)?.label || "este sector"}.</div>
                </div>
              </div>
            )}
            {/* Objetos del plano */}
            {objetosEditor.map((obj) => {
              const isObjEditing = objetoEditando === obj.id;
              const isObjSelected = objetosSeleccionados.includes(obj.id);
              const isObjColisionando = objetosColisionando.has(obj.id);
              const tipoDef = OBJETOS_PLANO_TIPOS.find(t => t.id === obj.tipo);
              const objBg = tipoDef?.bg || "linear-gradient(135deg, #94a3b8, #64748b)";
              const objColor = tipoDef?.color || "#64748b";
              const isPared = obj.tipo === "pared" || obj.tipo === "ventana";
              return (
                <div key={obj.id} style={{
                  position: "absolute",
                  left: obj.x,
                  top: obj.y,
                  width: obj.width || 60,
                  height: obj.height || 60,
                  background: objBg,
                  borderRadius: isPared ? 3 : 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "move",
                  border: isObjColisionando
                    ? "2px solid #ef4444"
                    : (isObjEditing || isObjSelected ? "2px solid #3b82f6" : `1px solid ${objColor}`),
                  boxShadow: isObjColisionando
                    ? "0 0 0 3px rgba(239,68,68,0.25)"
                    : (isObjEditing || isObjSelected ? "0 0 0 3px rgba(59,130,246,0.3)" : "0 1px 4px rgba(0,0,0,0.12)"),
                  overflow: "hidden",
                  whiteSpace: "normal",
                  overflowWrap: "anywhere",
                  zIndex: isObjEditing || isObjSelected ? 30 : 6,
                }}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    if (!canEditLayout || resizeObjeto) return;
                    e.stopPropagation();
                    if (e.shiftKey) {
                      setObjetosSeleccionados((prev) => (
                        prev.includes(obj.id) ? prev.filter((id) => id !== obj.id) : [...prev, obj.id]
                      ));
                      setObjetoEditando((prev) => (prev === obj.id ? null : obj.id));
                      setMesaEditando(null);
                      return;
                    }
                    if (!planoRef.current) return;
                    const canvasRect = planoRef.current.getBoundingClientRect();
                    const zoom = editorZoomRef.current || 1;
                    const selectedIds = objetosSeleccionados.includes(obj.id)
                      ? objetosSeleccionados
                      : [obj.id];
                    const startPositions = objetosEditor
                      .filter((item) => selectedIds.includes(item.id))
                      .map((item) => ({
                        id: item.id,
                        x: Number(item?.x || 0),
                        y: Number(item?.y || 0),
                        width: Number(item?.width || 60),
                        height: Number(item?.height || 60),
                      }));
                    layoutInteractionRef.current = true;
                    setDragObjeto({
                      id: obj.id,
                      startMouseX: (e.clientX - canvasRect.left) / zoom,
                      startMouseY: (e.clientY - canvasRect.top) / zoom,
                      startPositions,
                    });
                    setObjetosSeleccionados(selectedIds);
                    setObjetoEditando(obj.id);
                    setMesaEditando(null);
                    setShowGrid(true);
                  }}
                  onContextMenu={(e) => abrirMenuContextual(e, { type: "objeto", id: obj.id })}
                >
                  {isObjColisionando && (
                    <div style={{ position: "absolute", left: 4, top: 2, fontSize: 10, color: "#fecaca", fontWeight: 800 }}>
                      !
                    </div>
                  )}
                  {String(obj.label || "").trim() ? <span title={String(obj.label)} style={{ maxWidth: "calc(100% - 8px)", maxHeight: "calc(100% - 8px)", overflow: "auto", overflowWrap: "anywhere", writingMode: obj.orientacionTexto === "vertical" ? "vertical-rl" : "horizontal-tb", textOrientation: "mixed", transform: obj.orientacionTexto === "vertical" ? "rotate(180deg)" : "none" }}>{String(obj.label || "").trim()}</span> : null}
                  {/* Boton eliminar */}
                  <div style={{ position: "absolute", right: -4, top: -4, width: 16, height: 16, borderRadius: "50%", background: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", opacity: isObjEditing ? 1 : 0, transition: "opacity 0.15s" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      eliminarObjeto(obj.id);
                    }}>
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </div>
                  {/* Handle resize */}
                  {isObjEditing && <div
                    style={{ position: "absolute", right: -5, bottom: -5, width: 14, height: 14, borderRadius: 3, background: "#3b82f6", cursor: "se-resize", border: "2px solid #fff", zIndex: 2 }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      layoutInteractionRef.current = true;
                      setResizeObjeto({ id: obj.id, startX: e.clientX, startY: e.clientY, startW: obj.width || 60, startH: obj.height || 60 });
                      setShowGrid(true);
                    }}
                  />}
                </div>
              );
            })}
            {/* Mesas */}
            {mesasEditor.map((mesa) => {
              const pos = getMesaPlanoPosition(mesa, planoWidth, planoHeight);
              const size = getMesaVisualSize(mesa);
              const isEditing = mesaEditando === mesa.id;
              const isDragging = dragMesaRef.current?.id === mesa.id;
              return (
                <div key={mesa.id} role="button" tabIndex={0} aria-label={`Editar mesa ${mesa.numero} del sector ${sectoresSalon.find((sector) => sector.id === sectorEditorId)?.label || "actual"}`} style={{
                  position: "absolute",
                  left: pos.x,
                  top: pos.y,
                  width: size.width,
                  height: size.height,
                  background: "transparent",
                  border: 0,
                  borderRadius: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "move",
                  boxShadow: "none",
                  fontWeight: 700,
                  fontSize: size.width > 90 ? 18 : 14,
                  color: isEditing ? "#1D4ED8" : ESTADOS_MESA.libre.color,
                  userSelect: "none",
                  zIndex: isEditing ? 10 : 1,
                  pointerEvents: "auto",
                }}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    if (!canEditLayout) return;
                    e.stopPropagation();
                    if (objetoEditando) {
                      setObjetoEditando(null);
                      setObjetosSeleccionados([]);
                    }
                    startMesaDrag(mesa, e);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (objetoEditando) {
                      setObjetoEditando(null);
                      setObjetosSeleccionados([]);
                    }
                    setMesaEditando(mesa.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    setObjetoEditando(null);
                    setObjetosSeleccionados([]);
                    setMesaEditando(mesa.id);
                  }}
                  onContextMenu={(e) => abrirMenuContextual(e, { type: "mesa", id: mesa.id })}
                >
                  <MesaPlanoSvg mesa={mesa} stroke={isEditing ? "#2563EB" : ESTADOS_MESA.libre.color} fill={isEditing ? "#DBEAFE" : "#F0FDF4"} textColor={isEditing ? "#1D4ED8" : ESTADOS_MESA.libre.color} selected={isEditing || isDragging} />
                </div>
              );
            })}
          </div>
          {/* Instrucciones */}
          {isDesktop && <div style={{ position: "absolute", bottom: 12, left: 12, fontSize: 11, color: "#64748b", background: "rgba(255,255,255,0.92)", padding: "6px 10px", borderRadius: 8, border: "1px solid #e2e8f0" }}>
            Zoom al puntero con rueda | Shift+click multi-seleccion | Ctrl+drag para mover vista | Snap {snapEnabled ? "ON" : "OFF"} | Guias rojas al alinear
          </div>}
          {/* Minimapa */}
          {isDesktop && <div style={{ position: "absolute", bottom: 12, right: 12, width: 160, height: 100, background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.1)", overflow: "hidden", padding: 4 }}>
            <div style={{ fontSize: 9, color: "#64748b", marginBottom: 2, fontWeight: 600 }}>MINIMAPA</div>
            <div style={{ position: "relative", width: "100%", height: "calc(100% - 12px)", background: "#f8fafc", borderRadius: 4 }}>
              {mesasEditor.map((mesa) => {
                const pos = getMesaPlanoPosition(mesa, planoWidth, planoHeight);
                const size = getMesaVisualSize(mesa);
                return (
                  <div key={mesa.id} style={{
                    position: "absolute",
                    left: (pos.x / planoWidth) * 100 + "%",
                    top: (pos.y / planoHeight) * 100 + "%",
                    width: Math.max(4, (size.width / planoWidth) * 100) + "%",
                    height: Math.max(4, (size.height / planoHeight) * 100) + "%",
                    background: ESTADOS_MESA.libre.color,
                    borderRadius: size.borderRadius === "50%" ? "50%" : 2,
                  }} />
                );
              })}
              {objetosEditor.map((obj) => (
                <div key={obj.id} style={{
                  position: "absolute",
                  left: (obj.x / planoWidth) * 100 + "%",
                  top: (obj.y / planoHeight) * 100 + "%",
                  width: Math.max(3, ((obj.width || 60) / planoWidth) * 100) + "%",
                  height: Math.max(3, ((obj.height || 60) / planoHeight) * 100) + "%",
                  background: (OBJETOS_PLANO_TIPOS.find(t => t.id === obj.tipo)?.color) || "#64748b",
                  borderRadius: 2,
                }} />
              ))}
              <div style={{
                position: "absolute",
                left: (50 - (50 / editorZoom) * 0.5) + "%",
                top: (50 - (50 / editorZoom) * 0.5) + "%",
                width: (100 / editorZoom) + "%",
                height: (100 / editorZoom) + "%",
                border: "1px solid #3b82f6",
                background: "rgba(59,130,246,0.1)",
                pointerEvents: "none",
              }} />
            </div>
          </div>}
          {contextMenu && (
            <div
              style={{
                position: "fixed",
                left: contextMenuX,
                top: contextMenuY,
                width: contextMenuWidth,
                background: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: 10,
                boxShadow: "0 14px 28px rgba(15, 23, 42, 0.2)",
                zIndex: 3000,
                padding: 6,
                display: "grid",
                gap: 4,
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
            >
              {contextMenu.type === "mesa" && (
                <>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#f8fafc", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                    onClick={() => {
                      setObjetoEditando(null);
                      setObjetosSeleccionados([]);
                      setMesaEditando(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Editar mesa
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      duplicarMesa(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Duplicar mesa
                  </button>
                  <div style={{ height: 1, background: "#e2e8f0", margin: "2px 2px" }} />
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      convertirMesaForma(contextMenu.id, "cuadrada");
                      setContextMenu(null);
                    }}
                  >
                    Convertir a mesa
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      convertirMesaForma(contextMenu.id, "banqueta");
                      setContextMenu(null);
                    }}
                  >
                    Convertir a banqueta
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      convertirMesaForma(contextMenu.id, "silla");
                      setContextMenu(null);
                    }}
                  >
                    Convertir a silla
                  </button>
                  <div style={{ height: 1, background: "#e2e8f0", margin: "2px 2px" }} />
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fef2f2", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#b91c1c" }}
                    onClick={() => {
                      eliminarMesa(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Eliminar mesa
                  </button>
                </>
              )}
              {contextMenu.type === "objeto" && (
                <>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#f8fafc", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                    onClick={() => {
                      setMesaEditando(null);
                      setObjetosSeleccionados([contextMenu.id]);
                      setObjetoEditando(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Editar objeto
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      duplicarObjeto(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Duplicar objeto
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      cambiarCapaObjeto(contextMenu.id, true);
                      setContextMenu(null);
                    }}
                  >
                    Traer al frente
                  </button>
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: "#1e293b" }}
                    onClick={() => {
                      cambiarCapaObjeto(contextMenu.id, false);
                      setContextMenu(null);
                    }}
                  >
                    Enviar al fondo
                  </button>
                  <div style={{ height: 1, background: "#e2e8f0", margin: "2px 2px" }} />
                  <button
                    type="button"
                    style={{ textAlign: "left", border: "none", background: "#fef2f2", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#b91c1c" }}
                    onClick={() => {
                      eliminarObjeto(contextMenu.id);
                      setContextMenu(null);
                    }}
                  >
                    Eliminar objeto
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {/* Panel de edicion de mesa */}
        {mesaEditando && !objetoEditando && (() => {
          const mesaObj = mesas.find(m => m.id === mesaEditando);
          if (!mesaObj) return null;
          return (
            <div style={{
              position: "absolute",
              right: isDesktop ? 12 : 0,
              left: isDesktop ? "auto" : 0,
              top: isDesktop ? (showSizePanel ? 132 : 112) : "auto",
              bottom: isDesktop ? "auto" : 0,
              width: isDesktop ? 260 : "auto",
              background: "#fff",
              borderRadius: isDesktop ? 14 : "18px 18px 0 0",
              boxShadow: "0 8px 30px rgba(15,23,42,0.2)",
              padding: 16,
              zIndex: 100,
              maxHeight: isDesktop ? "calc(100vh - 150px)" : "min(62vh, 520px)",
              overflowY: "auto",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                <div><div style={{ fontWeight: 850 }}>Editar mesa {mesaObj.numero}</div><div style={{ marginTop: 2, fontSize: 10.5, color: "#64748b" }}>{sectoresSalon.find((sector) => sector.id === mesaObj.sectorSalon)?.label || "Sector"}</div></div>
                <button type="button" aria-label="Cerrar edición de mesa" onClick={() => setMesaEditando(null)} style={{ width: 38, height: 38, border: 0, borderRadius: 10, background: "#f1f5f9", color: "#334155", cursor: "pointer", fontSize: 20 }}>×</button>
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Número</label>
                  <input aria-label="Número de mesa" key={`${mesaObj.id}-${mesaObj.numero}`} defaultValue={mesaObj.numero} onBlur={e => { if (!updateMesaNumero(mesaObj.id, e.target.value)) e.target.value = mesaObj.numero; }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Sillas</label>
                  {(mesaObj.forma === "banqueta" || mesaObj.forma === "silla") ? (
                    <input
                      value="1 silla"
                      readOnly
                      style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box", background: "#f8fafc", color: "#64748b" }}
                    />
                  ) : (
                    <select aria-label="Cantidad de sillas" value={mesaObj.sillas} onChange={e => updateMesaLayout(mesaObj.id, { sillas: Number(e.target.value) })} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                      {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Forma</label>
                  <select aria-label="Forma de mesa" value={mesaObj.forma} onChange={e => updateMesaLayout(mesaObj.id, { forma: e.target.value })} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Sector</label>
                  <select aria-label="Sector de la mesa" value={mesaObj.sectorSalon || "salon"} onChange={e => { const nextSector = e.target.value; updateMesaLayout(mesaObj.id, { sectorSalon: nextSector }); setMesaEditando(null); if (typeof notify === "function") notify(`Mesa ${mesaObj.numero} movida a ${sectoresSalon.find((sector) => sector.id === nextSector)?.label || "otro sector"}.`, "success"); }} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {sectoresSalon.map((sector) => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
                  </select>
                </div>
                {mesaObj.forma === "rectangular" && (
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Largo ({Math.round(getMesaLargoFactor(mesaObj) * 100)}%)</label>
                    <input type="range" min="1" max="24" value={Math.round(getMesaLargoFactor(mesaObj) * 10)} onChange={e => updateMesaLayout(mesaObj.id, { largoFactor: Number(e.target.value) / 10 })} style={{ width: "100%" }} />
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>X</label>
                    <input
                      type="number"
                      key={`mx-${mesaObj.id}`}
                      defaultValue={Math.round(getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).x)}
                      onBlur={e => moveMesa(mesaObj.id, Number(e.target.value || 0), getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).y)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          moveMesa(mesaObj.id, Number(e.currentTarget.value || 0), getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).y);
                          e.currentTarget.blur();
                        }
                      }}
                      style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Y</label>
                    <input
                      type="number"
                      key={`my-${mesaObj.id}`}
                      defaultValue={Math.round(getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).y)}
                      onBlur={e => moveMesa(mesaObj.id, getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).x, Number(e.target.value || 0))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          moveMesa(mesaObj.id, getMesaPlanoPosition(mesaObj, planoWidth, planoHeight).x, Number(e.currentTarget.value || 0));
                          e.currentTarget.blur();
                        }
                      }}
                      style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }}
                    />
                  </div>
                </div>
                <Btn small danger onClick={() => { eliminarMesa(mesaObj.id); setMesaEditando(null); }} style={{ width: "100%" }}>
                  Eliminar mesa
                </Btn>
              </div>
            </div>
          );
        })()}
        {/* Panel de edicion de objeto */}
        {objetoEditando && (() => {
          const obj = objetosPlano.find(o => o.id === objetoEditando);
          if (!obj) return null;
          const tipoDef = OBJETOS_PLANO_TIPOS.find(t => t.id === obj.tipo);
          const objMaxW = getPlanoObjetoMaxWidth(planoWidth);
          const objMaxH = getPlanoObjetoMaxHeight(planoHeight);
          return (
            <div style={{
              position: "absolute",
              right: isDesktop ? 12 : 0,
              left: isDesktop ? "auto" : 0,
              top: isDesktop ? (showSizePanel ? 132 : 112) : "auto",
              bottom: isDesktop ? "auto" : 0,
              width: isDesktop ? 260 : "auto",
              background: "#fff",
              borderRadius: isDesktop ? 14 : "18px 18px 0 0",
              boxShadow: "0 8px 30px rgba(15,23,42,0.2)",
              padding: 16,
              zIndex: 100,
              maxHeight: isDesktop ? "calc(100vh - 150px)" : "min(62vh, 520px)",
              overflowY: "auto",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                {tipoDef && <span style={{ width: 24, height: 24, borderRadius: 5, background: tipoDef.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#fff" }}>{tipoDef.icon}</span>}
                <div style={{ fontWeight: 850, flex: 1 }}>Editar {obj.label || obj.tipo}</div>
                <button type="button" aria-label="Cerrar edición de objeto" onClick={() => { setObjetoEditando(null); setObjetosSeleccionados([]); }} style={{ width: 38, height: 38, border: 0, borderRadius: 10, background: "#f1f5f9", color: "#334155", cursor: "pointer", fontSize: 20 }}>×</button>
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Etiqueta</label>
                  <input
                    value={obj.label || ""}
                    onChange={e => setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, label: e.target.value } : o))}
                    placeholder="Nombre del objeto"
                    style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Tipo</label>
                  <select value={obj.tipo} onChange={e => {
                    setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, tipo: e.target.value } : o));
                  }} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {OBJETOS_PLANO_TIPOS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Sector</label>
                  <select value={obj.sectorSalon || sectorEditorId} onChange={e => { const nextSector = e.target.value; setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, sectorSalon: nextSector } : o)); setObjetoEditando(null); setObjetosSeleccionados([]); if (typeof notify === "function") notify(`${obj.label || "Objeto"} movido a ${sectoresSalon.find((sector) => sector.id === nextSector)?.label || "otro sector"}.`, "success"); }} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {sectoresSalon.map((sector) => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Orientación del texto</label>
                  <select
                    aria-label="Orientación del texto del objeto"
                    value={obj.orientacionTexto === "vertical" ? "vertical" : "horizontal"}
                    onChange={e => setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, orientacionTexto: e.target.value === "vertical" ? "vertical" : "horizontal" } : o))}
                    style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}
                  >
                    <option value="horizontal">Horizontal</option>
                    <option value="vertical">Vertical</option>
                  </select>
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>
                  Tamaño libre: ancho {PLANO_OBJETO_MIN}-{objMaxW}px, alto {PLANO_OBJETO_MIN}-{objMaxH}px.
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Ancho</label>
                    <input
                      type="number"
                      min={PLANO_OBJETO_MIN}
                      max={objMaxW}
                      step={1}
                      value={Math.round(Number(obj.width || 60))}
                      onChange={e => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        const width = clamp(Math.round(raw), PLANO_OBJETO_MIN, objMaxW);
                        setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, width } : o));
                      }}
                      style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Alto</label>
                    <input
                      type="number"
                      min={PLANO_OBJETO_MIN}
                      max={objMaxH}
                      step={1}
                      value={Math.round(Number(obj.height || 60))}
                      onChange={e => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        const height = clamp(Math.round(raw), PLANO_OBJETO_MIN, objMaxH);
                        setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, height } : o));
                      }}
                      style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }}
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>X</label>
                    <input type="number" key={`ox-${obj.id}`} defaultValue={Math.round(obj.x || 0)} onBlur={e => setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, x: snapToGrid(Number(e.target.value) || 0) } : o))} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Y</label>
                    <input type="number" key={`oy-${obj.id}`} defaultValue={Math.round(obj.y || 0)} onBlur={e => setObjetosPlano(prev => prev.map(o => o.id === obj.id ? { ...o, y: snapToGrid(Number(e.target.value) || 0) } : o))} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6, boxSizing: "border-box" }} />
                  </div>
                </div>
                <Btn small danger onClick={() => { setObjetosPlano(prev => prev.filter(o => o.id !== obj.id)); setObjetoEditando(null); }} style={{ width: "100%" }}>
                  Eliminar objeto
                </Btn>
              </div>
            </div>
          );
        })()}
      </div>
    </>;
  }

  if (vista === "historial") return <>{overlays}<div style={{ maxWidth: isDesktop ? pageWidth : 600, margin: "0 auto", padding: "16px" }}>
    {connectionBanner && <div style={{ marginBottom: 12 }}>{connectionBanner}</div>}
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn><GuidedHelp topic="historial" compact />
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
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(7, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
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
        <div style={{ ...S.card, padding: "10px 14px" }}><div style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(historialPropinas)}</div><div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Propinas</div></div>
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
    {cierrePorMozo.length > 0 && <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 850, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .6 }}>Cierre por mozo</div>
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(3, minmax(0, 1fr))" : "1fr", gap: 8 }}>
        {cierrePorMozo.map((resumen) => <div key={resumen.nombre} style={{ ...S.card, padding: "11px 13px" }}><div style={{ fontWeight: 800 }}>{resumen.nombre}</div><div style={{ marginTop: 5, fontSize: 11.5, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>{resumen.mesas} mesas · Ventas $ {formatMoney(resumen.ventas)}<br />Propinas $ {formatMoney(resumen.propinas)} · Descuentos $ {formatMoney(resumen.descuentos)}</div></div>)}
      </div>
    </div>}
    {historialFiltrado.length === 0 && <div style={{ ...S.card, padding: "30px 20px", textAlign: "center", color: "var(--color-text-secondary)", fontSize: 14 }}>No hay mesas cerradas para ese filtro.</div>}
    <div style={{ display: "grid", gap: 8 }}>
      {historialFiltrado.map((h) => {
        const detailId = getHistorialEntryKey(h);
        const expanded = historialDetalleId === detailId;
        const cancelada = isHistorialCancelado(h);
        const resumenItems = (h.items || []).map(it => `${it.nombre} x${it.qty}`).join(", ");
        return <div key={detailId} style={{ ...S.card, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontWeight: 700 }}>Mesa {h.numero}</span>
                {cancelada && <Chip c="red" small>Cancelada</Chip>}
                {h.cliente && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{h.cliente}</span>}
                {h.mozo && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Mozo: {h.mozo}</span>}
                {getHistorialCobradoPor(h) && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Cobro: {getHistorialCobradoPor(h)}</span>}
                {cancelada && getHistorialCanceladoPor(h) && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Canceló: {getHistorialCanceladoPor(h)}</span>}
              </div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                <div>Apertura: {formatFechaHora(h.abiertaEn)}</div>
                <div>Cierre: {formatFechaHora(h.cerradaEn)}</div>
              </div>
            </div>
            <div style={{ display: "grid", justifyItems: "end", gap: 8 }}>
              <div style={{ display: "grid", justifyItems: "end", gap: 2 }}>
                <span style={{ fontWeight: 700 }}>$ {formatMoney(cancelada ? (h.totalOriginalCancelado ?? h.total ?? 0) : h.total)}</span>
                {Number(h.descuento || 0) > 0 && <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Desc. $ {formatMoney(h.descuento)}</span>}
                {Number(h.propina || 0) > 0 && <span style={{ fontSize: 11, color: "#15803D" }}>Propina $ {formatMoney(h.propina)}</span>}
                {!cancelada && h.totalCobrado != null && <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Cobrado $ {formatMoney(h.totalCobrado)}</span>}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Btn small onClick={() => setHistorialDetalleId(expanded ? null : detailId)}>{expanded ? "Ocultar" : "Ver detalle"}</Btn>
                <Btn small onClick={() => imprimirTicketHistorial(h)}>Reimprimir</Btn>
                {canManageHistorial && <Btn small onClick={() => reabrirHistorialEntry(h)}>Reabrir</Btn>}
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
                    <div style={{ fontWeight: 600, overflowWrap: "anywhere", whiteSpace: "normal" }}>{getMesaItemDisplayName(item)}</div>
                    {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2, lineHeight: 1.4 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                    {item.ingredientesQuitados?.length > 0 && <div style={{ fontSize: 11, color: "#B45309", marginTop: 2, lineHeight: 1.4 }}>Sin: {getIngredientesQuitadosResumen(item.ingredientesQuitados)}</div>}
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
            {getHistorialCobradoPor(h) && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>Cobro:</strong> {getHistorialCobradoPor(h)}</div>}
            {cancelada && getHistorialCanceladoPor(h) && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>Cancelada por:</strong> {getHistorialCanceladoPor(h)}</div>}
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
            {Array.isArray(h.actividad) && h.actividad.length > 0 && <details><summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 800 }}>Ver auditoría ({h.actividad.length})</summary><div style={{ display: "grid", gap: 6, marginTop: 8 }}>{h.actividad.slice().reverse().map((entry) => <div key={entry.id || `${entry.fecha}-${entry.detalle}`} style={{ padding: "7px 9px", borderRadius: 8, background: "var(--color-background-secondary)", fontSize: 11.5, color: "var(--color-text-secondary)" }}><strong style={{ color: "var(--color-text-primary)" }}>{entry.usuario || "Sistema"}</strong> · {entry.detalle}<span style={{ float: "right" }}>{formatFechaHora(entry.fecha)}</span></div>)}</div></details>}
          </div>}
        </div>;
      })}
    </div>
  </div></>;

  const renderMapaMesasMovil = () => {
    const mesasDelPlano = mesas.filter((mesa) => String(mesa.sectorSalon || "salon") === mapaSectorId);
    const objetosDelPlano = objetosPlano.filter((objeto) => String(objeto.sectorSalon || "salon") === mapaSectorId);
    return <div style={{ ...S.card, padding: 12, marginBottom: 16, display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Plano · {sectoresSalon.find((sector) => sector.id === mapaSectorId)?.label || "Salón"}</div>
          <div style={{ marginTop: 2, fontSize: 11, color: "var(--color-text-secondary)" }}>Arrastrá para moverte y usá los botones para acercar.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {mapaZoom !== 1 && <Btn small onClick={resetMapaZoom}>Centrar</Btn>}
          <Btn small aria-label="Alejar plano" onClick={() => setMapaZoom((zoom) => Math.max(zoom - 0.25, 0.5))}>−</Btn>
          <span style={{ minWidth: 38, textAlign: "center", fontSize: 11, fontWeight: 750 }}>{Math.round(mapaZoom * 100)}%</span>
          <Btn small aria-label="Acercar plano" onClick={() => setMapaZoom((zoom) => Math.min(zoom + 0.25, 3))}>+</Btn>
        </div>
      </div>
      <div
        ref={mapaContainerRef}
        data-testid="mesas-plano-viewport"
        onPointerDown={handleMapaPointerStart}
        onPointerMove={handleMapaPointerMove}
        onPointerUp={handleMapaPointerEnd}
        onPointerCancel={handleMapaPointerEnd}
        style={{
          position: "relative",
          width: "100%",
          height: "min(56dvh, 520px)",
          minHeight: 330,
          overflow: "hidden",
          borderRadius: 20,
          border: "1px solid var(--color-border-tertiary)",
          background: "linear-gradient(135deg, #171717, #232323)",
          cursor: isMapaPanning ? "grabbing" : "grab",
          touchAction: "none",
          userSelect: "none",
        }}
      >
        <div
          ref={mapaPlanoRef}
          data-viewport-revision={viewportRevision}
          style={{
            position: "absolute",
            width: mapaPlanoWidth,
            height: mapaPlanoHeight,
            left: "50%",
            top: "50%",
            transform: `translate(-50%, -50%) translate(${mapaPanRef.current.x}px, ${mapaPanRef.current.y}px) scale(${mapaFitScale * mapaZoom})`,
            transformOrigin: "center center",
            background: [
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
              "linear-gradient(135deg, #171717, #232323)",
            ].join(", "),
          }}
        >
          {objetosDelPlano.map((objeto) => {
            const tipoDef = OBJETOS_PLANO_TIPOS.find((tipo) => tipo.id === objeto.tipo);
            const isPared = objeto.tipo === "pared" || objeto.tipo === "ventana";
            return <div key={objeto.id} style={{ position: "absolute", left: Number(objeto.x || 0), top: Number(objeto.y || 0), width: Number(objeto.width || 60), height: Number(objeto.height || 60), display: "grid", placeItems: "center", overflow: "hidden", borderRadius: isPared ? 3 : 8, background: tipoDef?.bg || "#64748B", color: "rgba(255,255,255,.85)", fontSize: 10, fontWeight: 700, pointerEvents: "none" }}><span style={{ writingMode: objeto.orientacionTexto === "vertical" ? "vertical-rl" : "horizontal-tb", textOrientation: "mixed", transform: objeto.orientacionTexto === "vertical" ? "rotate(180deg)" : "none" }}>{String(objeto.label || "").trim()}</span></div>;
          })}
          {mesasDelPlano.map((mesa) => {
            const estado = getMesaEstado(mesa);
            const est = statusStyle(mesa);
            const pos = getMesaPlanoPosition(mesa, mapaPlanoWidth, mapaPlanoHeight);
            const size = getMesaVisualSize(mesa);
            return <button
              key={mesa.id}
              type="button"
              data-mesa-map-button="true"
              aria-label={`Mesa ${mesa.numero}, ${est.label}${mesa?.reserva?.nombre ? `, reserva de ${mesa.reserva.nombre}` : ""}`}
              onClick={() => void openMesaPanel(mesa.id)}
              style={{ position: "absolute", left: pos.x, top: pos.y, width: size.width, height: size.height, padding: 0, border: 0, background: "transparent", color: est.color, cursor: "pointer", overflow: "visible" }}
            >
              {cuentas[mesa.id]?.pideCuenta && <span style={{ position: "absolute", top: -4, right: -4, width: 10, height: 10, zIndex: 2, borderRadius: "50%", border: "2px solid white", background: "#DC2626" }} />}
              <MesaPlanoSvg mesa={mesa} stroke={est.color} fill={est.bg} textColor={est.color} selected={mesaActiva === mesa.id} />
            </button>;
          })}
        </div>
      </div>
    </div>;
  };

  const renderMesasCompactas = (mobile = false) => {
    const statusOptions = [
      ["todas", "Todas"],
      ["libre", "Libres"],
      ["ocupada", "Ocupadas"],
      ["reservada", "Reservadas"],
      ["sucia", "Sucias"],
      ["demoradas", "Demoradas"],
    ];
    return <div data-testid="mesas-vista-compacta" style={{ ...S.card, padding: mobile ? 12 : 16, marginBottom: mobile ? 16 : 0, flex: mobile ? undefined : "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 12, overflow: "hidden" }}>
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "minmax(220px, 1fr) auto", gap: 10, alignItems: "center" }}>
        <label style={{ position: "relative", display: "block" }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--color-text-tertiary)", fontSize: 15, pointerEvents: "none" }}>⌕</span>
          <input
            aria-label="Buscar mesas"
            value={mesasCompactQuery}
            onChange={(event) => setMesasCompactQuery(event.target.value)}
            placeholder="Buscar mesa, silla, cliente, reserva o mozo..."
            style={{ width: "100%", minHeight: 42, paddingLeft: 36, boxSizing: "border-box" }}
          />
        </label>
        <select aria-label="Ordenar mesas" value={mesasCompactOrder} onChange={(event) => setMesasCompactOrder(event.target.value)} style={{ minHeight: 42, minWidth: mobile ? 0 : 180, width: mobile ? "100%" : "auto" }}>
          <option value="numero">Ordenar por número</option>
          <option value="demora">Mayor demora primero</option>
          <option value="estado">Prioridad por estado</option>
        </select>
      </div>
      <div aria-label="Filtrar mesas por estado" style={{ display: "flex", gap: 7, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "thin" }}>
        {statusOptions.map(([value, label]) => <Btn key={value} small primary={mesasCompactStatus === value} onClick={() => setMesasCompactStatus(value)}>{label} ({mesasCompactCounts[value] || 0})</Btn>)}
      </div>
      <div style={{ fontSize: 11.5, color: "var(--color-text-secondary)" }} aria-live="polite">
        {mesasCompactas.length} de {mesasOperativasCompactas.length} lugar{mesasOperativasCompactas.length === 1 ? "" : "es"}
      </div>
      {mesasCompactas.length === 0
        ? <div style={{ flex: 1, minHeight: 150, display: "grid", placeItems: "center", padding: 20, textAlign: "center", border: "1px dashed var(--color-border-secondary)", borderRadius: 16, color: "var(--color-text-secondary)" }}>
            <div><div style={{ fontWeight: 800, color: "var(--color-text-primary)" }}>No encontramos mesas ni asientos</div><div style={{ marginTop: 5, fontSize: 12 }}>Probá con otra búsqueda o quitá algún filtro.</div></div>
          </div>
        : <div style={{ flex: 1, minHeight: 0, overflowY: mobile ? "visible" : "auto", padding: "2px 2px 8px", display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(auto-fill, minmax(270px, 1fr))", alignContent: "start", gap: 10 }}>
            {mesasCompactas.map((mesa) => {
              const estado = getMesaEstado(mesa);
              const est = statusStyle(mesa);
              const cuenta = cuentas[mesa.id] || null;
              const reserva = mesa.reserva || null;
              const itemCount = (cuenta?.items || []).reduce((total, item) => total + Number(item.qty || 0), 0);
              const total = getCuentaTotal(mesa.id);
              const sectorLabel = sectoresSalon.find((sector) => sector.id === String(mesa.sectorSalon || "salon"))?.label || "Salón";
              const bloqueo = normalizeMesaLock(mesa.bloqueo);
              const bloqueadaPorOtro = isMesaLockedByOther(bloqueo);
              const isDelayed = mesasDemoradas.includes(Number(mesa.id));
              const unitType = mesa.forma === "silla" ? "Silla" : mesa.forma === "banqueta" ? "Banqueta" : "Mesa";
              const unitLabel = `${unitType} ${mesa.numero}`;
              const capacityLabel = mesa.forma === "silla"
                ? "Asiento individual"
                : mesa.forma === "banqueta"
                  ? "Asiento de barra"
                  : `${mesa.sillas || 0} sillas`;
              const openAndRun = async (action) => {
                const opened = await openMesaPanel(mesa.id);
                if (opened && typeof action === "function") action();
              };
              const primaryLabel = estado === "libre" ? `Abrir ${unitType.toLocaleLowerCase("es")}` : estado === "ocupada" ? "Ver pedido" : estado === "reservada" ? "Ver reserva" : `Revisar ${unitType.toLocaleLowerCase("es")}`;
              const primaryAction = () => {
                if (estado === "libre") void openAndRun(() => abrirMesa(mesa.id));
                else void openMesaPanel(mesa.id);
              };
              return <article key={mesa.id} aria-label={`${unitLabel}, ${est.label}`} style={{ position: "relative", minWidth: 0, border: `1px solid ${isDelayed ? "#FCA5A5" : "var(--color-border-tertiary)"}`, borderLeft: `5px solid ${isDelayed ? "#DC2626" : est.color}`, borderRadius: 16, background: `linear-gradient(145deg, ${est.bg}, var(--color-background-primary) 56%)`, boxShadow: "0 8px 20px rgba(15,23,42,.07)", overflow: "hidden" }}>
                <button type="button" aria-label={`${unitLabel}, ${est.label}${reserva?.nombre ? `, reserva de ${reserva.nombre}` : ""}`} onClick={() => void openMesaPanel(mesa.id)} style={{ width: "100%", padding: "13px 14px 10px", border: 0, background: "transparent", color: "var(--color-text-primary)", cursor: "pointer", textAlign: "left", display: "grid", gridTemplateColumns: "48px minmax(0, 1fr) minmax(0,auto)", gap: 11, alignItems: "center" }}>
                  <span style={{ width: 48, height: 48, display: "block" }}><MesaPlanoSvg mesa={mesa} stroke={est.color} fill={est.bg} textColor={est.color} /></span>
                  <span style={{ minWidth: 0, display: "grid", gap: 3 }}>
                    <span style={{ display: "flex", alignItems: "center", flexWrap:"wrap", gap: 7, minWidth: 0 }}><strong style={{ fontSize: 15 }}>{unitLabel}</strong><span style={{ fontSize: 10, color: est.color, fontWeight: 850, textTransform: "uppercase" }}>{est.label}</span></span>
                    <span style={{ fontSize: 11.5, color: "var(--color-text-secondary)", overflowWrap: "anywhere", whiteSpace: "normal" }}>{sectorLabel} · {capacityLabel}{cuenta?.mozo ? ` · ${cuenta.mozo}` : ""}</span>
                    {cuenta && <span className="ts-pill" data-urgent={!!cuenta.pideCuenta || !!cuenta.servicio?.llamada}>{tableStatus(cuenta)||"En servicio"} · {cuenta.servicio?.personas||1} pers.</span>}
                    {cuenta && <small>{pendingTable(mesa.id)?"Pendiente de sincronizar":"Sincronizada"}{paid(cuenta)>0?" · Saldo "+formatPrice(balance(cuenta)/100):""}</small>}
                    {estado === "ocupada" && <span style={{ fontSize: 11.5, color: isDelayed ? "#B91C1C" : "var(--color-text-secondary)", fontWeight: isDelayed ? 750 : 500 }}>{cuenta?.cliente || "Sin nombre"}{cuenta?.abiertaEn ? ` · ${tiempoDesde(cuenta.abiertaEn)}` : ""}</span>}
                    {estado === "reservada" && <span style={{ fontSize: 11.5, color: "#475569", overflowWrap: "anywhere", whiteSpace: "normal" }}>{reserva?.nombre || "Reserva"}{reserva?.hora ? ` · ${reserva.hora}` : ""}{reserva?.personas ? ` · ${reserva.personas} personas` : ""}</span>}
                    {estado === "sucia" && <span style={{ fontSize: 11.5, color: "#92400E" }}>Pendiente de limpieza</span>}
                  </span>
                  <span style={{ display: "grid", justifyItems: "end", gap: 3, whiteSpace: "normal", overflowWrap: "anywhere" }}>
                    {estado === "ocupada" && <strong style={{ fontSize: 14 }}>$ {formatMoney(total)}</strong>}
                    {estado === "ocupada" && <span style={{ fontSize: 10.5, color: "var(--color-text-secondary)" }}>{itemCount} item{itemCount === 1 ? "" : "s"}</span>}
                    {cuenta?.pideCuenta && <span style={{ fontSize: 10, fontWeight: 850, color: "#B91C1C", background: "#FEE2E2", padding: "3px 6px", borderRadius: 999 }}>Pide cuenta</span>}
                  </span>
                </button>
                {bloqueadaPorOtro && <div style={{ margin: "0 14px 8px", fontSize: 10.5, color: "#991B1B", background: "#FEF2F2", borderRadius: 8, padding: "5px 7px" }}>En uso por {bloqueo.ownerLabel}</div>}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, padding: "0 12px 12px" }}>
                  <Btn small full primary disabled={bloqueadaPorOtro} onClick={primaryAction}>{primaryLabel}</Btn>
                  {estado === "ocupada" && itemCount > 0
                    ? <Btn small full danger disabled={bloqueadaPorOtro} onClick={() => void openAndRun(() => abrirCobroMesa(mesa.id))}>Cobrar</Btn>
                    : estado === "libre"
                      ? <Btn small full disabled={bloqueadaPorOtro} onClick={() => void openAndRun(() => abrirReservaModal(mesa.id))}>Reservar</Btn>
                      : estado === "reservada"
                        ? <Btn small full disabled={bloqueadaPorOtro} onClick={() => void openAndRun(() => abrirMesa(mesa.id))}>Abrir {unitType.toLocaleLowerCase("es")}</Btn>
                        : <Btn small full disabled={bloqueadaPorOtro} onClick={() => handleCambiarEstado(mesa.id, "libre")}>Marcar limpia</Btn>}
                </div>
              </article>;
            })}
          </div>}
    </div>;
  };

  // VISTA MAPA (principal)
  if (isDesktop) return <>{overlays}<div className="merchant-table-app" style={{ width: "100%", maxWidth: pageWidth, height: "100dvh", margin: "0 auto", padding: 16, boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden" }}>
    {serviceNav}
    {connectionBanner && <div style={{ marginBottom: 12 }}>{connectionBanner}</div>}
    {serviceAlerts && <div style={{ marginBottom: 12 }}>{serviceAlerts}</div>}
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <Btn small onClick={esMozo ? (onLogout || onBack) : onBack}>{esMozo ? "Cerrar sesion" : "Panel"}</Btn>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Mesas</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
      </div>
      <div aria-label="Modo de visualización de mesas" style={{ display: "flex", gap: 4, padding: 3, border: "1px solid var(--color-border-tertiary)", borderRadius: 12, background: "var(--color-background-secondary)" }}>
        <Btn small primary={mesasDisplayMode === "plano"} aria-pressed={mesasDisplayMode === "plano"} onClick={() => {setFilterWaiter("");setOnlyMine(false);setMesasDisplayMode("plano");}}>Plano</Btn>
        <Btn small primary={mesasDisplayMode === "compacta"} aria-pressed={mesasDisplayMode === "compacta"} onClick={() => setMesasDisplayMode("compacta")}>Compacta</Btn>
      </div>
      <Btn small onClick={() => setReservasListaOpen(true)}>Reservadas ({mesasReservadas.length})</Btn>
      <GuidedHelp topic="mesas" compact /><Btn small onClick={() => setAyudaOpen(true)}>Ayuda</Btn>
      <Btn small onClick={() => setVista("historial")}>Historial</Btn>
      {canEditLayout && <Btn small onClick={() => setVista("editar")}>Editar</Btn>}
    </div>
    <div style={{ display: "flex", gap: 7, marginBottom: 12, flexWrap: "wrap" }} aria-label="Sector visible">
      {mesasDisplayMode === "compacta" && <Btn small primary={sectorSalonFiltro === "todos"} onClick={() => setSectorSalonFiltro("todos")}>Todos</Btn>}
      {sectoresSalon.map((sector) => <Btn key={sector.id} small primary={sectorSalonFiltro === sector.id} onClick={() => setSectorSalonFiltro(sector.id)}>{sector.label}</Btn>)}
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
    {mozosActivos.length>0 && mozosActivosCard}
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>{canEditLayout ? "Configura el layout de tu local para empezar." : "El administrador debe configurar el layout para que los mozos puedan trabajar."}</div>
          {canEditLayout && <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>}
        </div>
      : mesasDisplayMode === "compacta"
        ? renderMesasCompactas(false)
        : <div style={{ ...S.card, padding: 16, marginBottom: 0, flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 750, fontSize: 15 }}>Plano · {sectoresSalon.find((sector) => sector.id === sectorSalonFiltro)?.label || "Salón"}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Scroll para zoom, Ctrl+click para mover.</div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {mapaZoom !== 1 && <Btn small onClick={resetMapaZoom}>Reset zoom</Btn>}
              <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>{Math.round(mapaZoom * 100)}%</span>
              <Btn small aria-label="Acercar plano" onClick={() => setMapaZoom(z => Math.min(z + 0.25, 3))}>+</Btn>
              <Btn small aria-label="Alejar plano" onClick={() => setMapaZoom(z => Math.max(z - 0.25, 0.5))}>-</Btn>
              {canEditLayout && <Btn small onClick={() => setVista("editar")}>Editar layout</Btn>}
            </div>
          </div>
          <div
            ref={mapaContainerRef}
            data-testid="mesas-plano-viewport"
            onMouseDown={handleMapaPanStart}
            style={{
              position: "relative",
              width: "100%",
              flex: "1 1 auto",
              minHeight: 220,
              overflow: "hidden",
              borderRadius: 26,
              border: "1px solid var(--color-border-tertiary)",
              cursor: isMapaPanning ? "grabbing" : (mapaZoom > 1 ? "grab" : "default"),
              background: "linear-gradient(135deg, #171717, #232323)",
            }}
          >
            <div
              ref={mapaPlanoRef}
              data-viewport-revision={viewportRevision}
              style={{
                position: "absolute",
                width: mapaPlanoWidth,
                height: mapaPlanoHeight,
                left: "50%",
                top: "50%",
                transform: `translate(-50%, -50%) translate(${mapaPanRef.current.x}px, ${mapaPanRef.current.y}px) scale(${mapaFitScale * mapaZoom})`,
                transformOrigin: "center center",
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
              {/* Objetos del plano en vista mapa */}
              {objetosVisibles.map((obj) => {
                const tipoDef = OBJETOS_PLANO_TIPOS.find(t => t.id === obj.tipo);
                const isPared = obj.tipo === "pared" || obj.tipo === "ventana";
                return <div key={obj.id} style={{
                  position: "absolute",
                  left: Number(obj.x || 0),
                  top: Number(obj.y || 0),
                  width: Number(obj.width || 60),
                  height: Number(obj.height || 60),
                  background: tipoDef?.bg || "linear-gradient(135deg, #94a3b8, #64748b)",
                  borderRadius: isPared ? 3 : 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  color: "rgba(255,255,255,0.85)",
                  fontSize: 10,
                  fontWeight: 600,
                  pointerEvents: "none",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                }}>
                  {String(obj.label || "").trim() ? <span style={{ writingMode: obj.orientacionTexto === "vertical" ? "vertical-rl" : "horizontal-tb", textOrientation: "mixed", transform: obj.orientacionTexto === "vertical" ? "rotate(180deg)" : "none" }}>{String(obj.label || "").trim()}</span> : null}
                </div>;
              })}
              {mesasVisibles.map((m) => {
                const estado = getMesaEstado(m);
                const est = statusStyle(m);
                const cuenta = cuentas[m.id];
                const total = getCuentaTotal(m.id);
                const itemCount = (cuenta?.items || []).reduce((a, i) => a + i.qty, 0);
                const pideCuenta = cuenta?.pideCuenta;
                const reserva = m.reserva;
                const bloqueo = normalizeMesaLock(m.bloqueo);
                const bloqueadaPorOtro = isMesaLockedByOther(bloqueo);
                const pos = getMesaPlanoPosition(m, mapaPlanoWidth, mapaPlanoHeight);
                const size = getMesaVisualSize(m);
                const selected = mesaActiva === m.id;
                const hovered = mesaHover === m.id;
                const tooltipWidth = 190;
                const tooltipHalf = tooltipWidth / 2;
                const tooltipEdgeGap = 10;
                const mesaCenterX = pos.x + (size.width / 2);
                const tooltipNearLeft = mesaCenterX < (tooltipHalf + tooltipEdgeGap);
                const tooltipNearRight = mesaCenterX > (mapaPlanoWidth - tooltipHalf - tooltipEdgeGap);
                const tooltipNearTop = pos.y < 90;
                return <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Mesa ${m.numero}, ${est.label}${reserva?.nombre ? `, reserva de ${reserva.nombre}` : ""}`}
                  onClick={() => openMesaPanel(m.id)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    openMesaPanel(m.id);
                  }}
                  onMouseEnter={() => setMesaHover(m.id)}
                  onMouseLeave={() => setMesaHover(null)}
                  style={{
                    position: "absolute",
                    left: pos.x,
                    top: pos.y,
                    width: size.width,
                    height: size.height,
                    borderRadius: 0,
                    border: 0,
                    background: "transparent",
                    boxShadow: "none",
                    color: est.color,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    textAlign: "center",
                    userSelect: "none",
                    overflow: "visible",
                    transform: selected ? "scale(1.05)" : hovered ? "scale(1.04)" : "scale(1)",
                    transition: "transform 0.12s ease, box-shadow 0.12s ease",
                    zIndex: hovered ? 20 : selected ? 10 : 1,
                  }}
                >
                  {pideCuenta && <div style={{ position: "absolute", top: -4, right: -4, width: 10, height: 10, borderRadius: "50%", background: "#DC2626", border: "2px solid white", zIndex: 2 }} />}
                  <MesaPlanoSvg mesa={m} stroke={selected ? "#F59E0B" : est.color} fill={est.bg} textColor={selected ? "#B45309" : est.color} selected={selected || hovered} />
                  {/* Tooltip hover */}
                  {hovered && <div style={{
                    position: "absolute",
                    bottom: tooltipNearTop ? "auto" : "calc(100% + 8px)",
                    top: tooltipNearTop ? "calc(100% + 8px)" : "auto",
                    left: tooltipNearLeft ? 0 : (tooltipNearRight ? "auto" : "50%"),
                    right: tooltipNearRight ? 0 : "auto",
                    transform: tooltipNearLeft || tooltipNearRight ? "none" : "translateX(-50%)",
                    background: "rgba(15,23,42,0.95)",
                    color: "#fff",
                    borderRadius: 10,
                    padding: "8px 12px",
                    fontSize: 12,
                    whiteSpace: "normal",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
                    pointerEvents: "none",
                    zIndex: 30,
                    display: "grid",
                    gap: 3,
                    minWidth: 120,
                    maxWidth: tooltipWidth,
                  }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: est.color === "#16A34A" ? "#4ade80" : est.color === "#D97706" ? "#fbbf24" : est.color === "#B45309" ? "#f59e0b" : "#94a3b8" }}>{est.label}</div>
                    <div style={{ color: "#94a3b8" }}>{m.sillas} sillas</div>
                    {bloqueadaPorOtro && <div style={{ color: "#f87171" }}>En uso: {bloqueo.ownerLabel}</div>}
                    {reserva?.nombre && <div style={{ color: "#a5f3fc" }}>Reserva: {reserva.nombre}{reserva.hora ? ` ${reserva.hora}` : ""}</div>}
                    {cuenta?.mozo && estado === "ocupada" && <div style={{ color: "#94a3b8" }}>Mozo: {cuenta.mozo}</div>}
                    {estado === "ocupada" && cuenta?.abiertaEn && <div style={{ color: "#94a3b8" }}>{tiempoDesde(cuenta.abiertaEn)}</div>}
                    {estado === "ocupada" && itemCount > 0 && <div style={{ fontWeight: 700, color: "#fff" }}>$ {formatMoney(total)} | {itemCount} items</div>}
                    <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>Click para abrir</div>
                  </div>}
                </div>;
              })}
            </div>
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
              <div style={{ width: 48, height: 48, flexShrink: 0 }}><MesaPlanoSvg mesa={mesaActivaObj} stroke={estActual.color} fill={estActual.bg} textColor={estActual.color} /></div>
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
                  <div><strong>Fecha:</strong> {mesaActivaObj?.reserva?.fecha ? new Date(`${mesaActivaObj.reserva.fecha}T12:00:00`).toLocaleDateString("es-AR") : "-"}</div>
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
                {(comercio?.contacto?.direccion || comercio?.direccion) && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{comercio?.contacto?.direccion || comercio?.direccion}</div>}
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
                      <div style={{ fontWeight: 500 }}>{getMesaItemDisplayName(item)}{item.esTemporario ? " *" : ""}</div>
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
                                  <span style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}>{getMesaItemDisplayName(item)}</span>
                                  {item.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "2px 7px", borderRadius: 999, fontWeight: 700 }}>temp</span>}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>$ {formatMoney(item.precio)} c/u</div>
                                {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 4, lineHeight: 1.45 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                                {item.ingredientesQuitados?.length > 0 && <div style={{ fontSize: 11, color: "#B45309", marginTop: 4, lineHeight: 1.45 }}>Sin: {getIngredientesQuitadosResumen(item.ingredientesQuitados)}</div>}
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
                          <div style={{ minWidth: 0, fontWeight: 700, fontSize: 15, overflowWrap: "anywhere", whiteSpace: "normal" }}>{getMesaItemDisplayName(item)}</div>
                          <div style={{ flexShrink: 0, fontWeight: 800, fontSize: 15, lineHeight: 1, whiteSpace: "nowrap" }}>$ {formatMoney(item.precio)}</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                          <div style={{ minWidth: 0, fontSize: 12, color: "var(--color-text-secondary)", overflowWrap: "anywhere", whiteSpace: "normal" }}>{item.cat}</div>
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
                  {serviceButton}
                  <Btn small onClick={()=>setMoreActions(!moreActions)}>{moreActions?"Menos":"Más acciones"}</Btn>
                  {moreActions && <>
                  <Btn small onClick={() => setShowTempForm(!showTempForm)}>{showTempForm ? "Cerrar item temp" : "Item temp"}</Btn>
                  {itemsCount > 0 && <Btn small onClick={() => pedirCuenta(mesaActiva)}>Pedir cuenta</Btn>}
                  {itemsCount > 0 && <Btn small onClick={() => imprimirPreCuenta(mesaActiva)}>Pre-cuenta</Btn>}
                  {itemsCount>0 && canCobrar && <Btn small onClick={showSplit}>Dividir</Btn>}
                  {estadoActual === "ocupada" && <Btn small onClick={() => { setMoverMesaId(mesaActiva); setMesaDestinoMover(""); setMoverItemIds([]); setMoverSoloItems(false); }}>Mover/unir</Btn>}

                  {itemsCount > 0 && <Btn small danger onClick={() => cancelarMesa(mesaActiva)}>Cancelar mesa</Btn>}
                  </>}
                  <Btn small danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar" : "Cancelar mesa"}</Btn>
                </div>}
              </div>}
            </div>
          </>}
        </div>
      </div>;
    })()}
  </div></>;

  return <>{overlays}<div className={`merchant-table-app${!isDesktop ? " merchant-table-app--mobile" : ""}`} style={{ maxWidth: 640, margin: "0 auto", padding: "12px 12px 20px" }}>
    {serviceNav}
    {connectionBanner && <div style={{ marginBottom: 12 }}>{connectionBanner}</div>}
    {serviceAlerts && <div style={{ marginBottom: 12 }}>{serviceAlerts}</div>}
    {/* Header */}
    <div style={{ ...mobileSectionCardStyle, display: "grid", gap: 12, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Btn small onClick={esMozo ? (onLogout || onBack) : onBack}>{esMozo ? "Cerrar sesion" : "Panel"}</Btn>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 19 }}>Mesas</div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
        </div>
      </div>
      <div aria-label="Modo de visualización de mesas" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: 4, border: "1px solid var(--color-border-tertiary)", borderRadius: 13, background: "var(--color-background-secondary)" }}>
        <Btn small full primary={mesasDisplayMode === "plano"} aria-pressed={mesasDisplayMode === "plano"} onClick={() => {setFilterWaiter("");setOnlyMine(false);setMesasDisplayMode("plano");}}>Plano</Btn>
        <Btn small full primary={mesasDisplayMode === "compacta"} aria-pressed={mesasDisplayMode === "compacta"} onClick={() => setMesasDisplayMode("compacta")}>Compacta</Btn>
      </div>
      <div style={mobileActionGridStyle}>
        <Btn small full onClick={() => setReservasListaOpen(true)}>Ver reservadas ({mesasReservadas.length})</Btn>
        <GuidedHelp topic="mesas" /><Btn small full onClick={() => setAyudaOpen(true)}>Ayuda</Btn>
        <Btn small full onClick={() => setVista("historial")}>Historial</Btn>
        {canEditLayout && <Btn small full onClick={() => setVista("editar")}>Editar</Btn>}
      </div>
    </div>
    <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
      {mesasDisplayMode === "compacta" && <Btn small primary={sectorSalonFiltro === "todos"} onClick={() => setSectorSalonFiltro("todos")}>Todos</Btn>}
      {sectoresSalon.map((sector) => <Btn key={sector.id} small primary={sectorSalonFiltro === sector.id} onClick={() => setSectorSalonFiltro(sector.id)}>{sector.label}</Btn>)}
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
    {mozosActivos.length>0 && mozosActivosCard}

    {/* Grilla de mesas */}
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: !isDesktop ? "28px 18px" : "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div aria-hidden="true" style={{ width: 52, height: 52, display: "grid", placeItems: "center", margin: "0 auto 12px", border: "1px solid var(--color-border-info)", borderRadius: 16, background: "var(--color-background-info)", color: "var(--color-text-info)" }}><svg width="27" height="27" viewBox="0 0 24 24" fill="none"><path d="M4 8h16v2H4zM6 10v8m12-8v8M3 18h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="4" cy="6" r="1.2" fill="currentColor"/><circle cx="20" cy="6" r="1.2" fill="currentColor"/></svg></div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>{canEditLayout ? "Configura el layout de tu local para empezar." : "El administrador debe configurar las mesas antes de que el mozo pueda usarlas."}</div>
          {canEditLayout && <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>}
        </div>
      : mesasDisplayMode === "plano" ? renderMapaMesasMovil() : renderMesasCompactas(true)
    }

    {/* Modal cuenta de mesa */}
    {mesaActiva && mesaActivaObj && (() => {
      const estadoActual = getMesaEstado(mesaActivaObj);
      const estActual = ESTADOS_MESA[estadoActual] || ESTADOS_MESA.libre;
      const itemsCount = getCuentaItems(mesaActiva).length;
      const itemsMesaActiva = getCuentaItems(mesaActiva);
      const totalMesaActual = getCuentaTotal(mesaActiva);
      const itemsSectionSubtitle = itemsCount > 0
        ? `${itemsCount} item${itemsCount === 1 ? "" : "s"} cargado${itemsCount === 1 ? "" : "s"} | $ ${formatMoney(totalMesaActual)}`
        : "Sin items cargados todavia";
      return <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(0,0,0,.46)", backdropFilter: "blur(4px)" }}>
        <div style={{ background: "var(--color-background-primary)", width: "100%", maxWidth: 560, maxHeight: "92vh", display: "flex", flexDirection: "column", borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: "0 -12px 40px rgba(0,0,0,0.28)", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 10 }}>
            <div style={{ width: 42, height: 5, borderRadius: 999, background: "rgba(100,116,139,0.35)" }} />
          </div>

          {/* Header */}
          <div style={{ padding: "14px 16px 12px", borderBottom: "1px solid var(--color-border-tertiary)", background: "linear-gradient(180deg, rgba(255,255,255,0.03), transparent)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 52, height: 52, flexShrink: 0 }}><MesaPlanoSvg mesa={mesaActivaObj} stroke={estActual.color} fill={estActual.bg} textColor={estActual.color} /></div>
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
                {mesaActivaObj?.reserva?.fecha && <div style={{ fontSize: 12 }}>Fecha: {new Date(`${mesaActivaObj.reserva.fecha}T12:00:00`).toLocaleDateString("es-AR")}</div>}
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
                {(comercio?.contacto?.direccion || comercio?.direccion) && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{comercio?.contacto?.direccion || comercio?.direccion}</div>}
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
                    <span style={{ flex: 1, fontWeight: 500 }}>{getMesaItemDisplayName(item)}{item.esTemporario ? " *" : ""}</span>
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
                                    {getMesaItemDisplayName(item)}
                                    {item.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>temp</span>}
                                  </div>
                                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>$ {formatMoney(item.precio)} c/u</div>
                                </div>
                                <button onClick={() => eliminarItemCuenta(mesaActiva, item.id)} style={{ background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", width: 34, height: 34, borderRadius: 10, cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 16, flexShrink: 0 }}>x</button>
                              </div>
                              <div>
                                {item.ingredientes?.length > 0 && <div style={{ fontSize: 11, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>{getIngredientesResumen(item.ingredientes)}</div>}
                                {item.ingredientesQuitados?.length > 0 && <div style={{ fontSize: 11, color: "#B45309", marginTop: 4, lineHeight: 1.45 }}>Sin: {getIngredientesQuitadosResumen(item.ingredientesQuitados)}</div>}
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
                              <div style={{ fontWeight: 700, fontSize: 14 }}>{getMesaItemDisplayName(item)}</div>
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
                      {estadoActual === "ocupada" ? <Btn small full onClick={() => { setMoverMesaId(mesaActiva); setMesaDestinoMover(""); setMoverItemIds([]); setMoverSoloItems(false); }}>Mover/unir</Btn> : <div />}
                      {itemsCount > 0 && canCobrar && <Btn small full onClick={showSplit}>Dividir</Btn>}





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
                  {serviceButton}
                  <Btn small full danger onClick={() => (itemsCount > 0 ? abrirCobroMesa(mesaActiva) : cancelarMesa(mesaActiva))}>{itemsCount > 0 ? "Cobrar" : "Cancelar"}</Btn>

                </div>
              </>}
            </div>
          </>}
        </div>
      </div>;
    })()}
  </div></>;
}

