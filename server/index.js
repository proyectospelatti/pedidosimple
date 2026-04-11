import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import webpush from "web-push";
import { fileURLToPath } from "node:url";
import { config, hasMysqlConfig } from "./lib/config.js";
import { query, queryOne } from "./lib/mysql.js";
import {
  formatMoney,
  isMercadoPagoMethod,
  mapComercioDbRowToModel,
  mapComercioModelToDbRow,
  mapDeliveryUserDbRowToModel,
  mapDeliveryUserModelToDbRow,
  mapMozoUserDbRowToModel,
  mapMozoUserModelToDbRow,
  mapPanelUserDbRowToModel,
  mapPanelUserModelToDbRow,
  mapPedidoDbRowToModel,
  mapPedidoModelToDbRow,
  normalizeBaseUrl,
  normalizePaymentState,
  randomHex,
  sha256Hex,
  toLowerTrim,
  toNumber,
} from "./lib/utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, "..", "dist");
const app = express();

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: "2mb" }));

function ok(res, data) {
  return res.json({ ok: true, data });
}

function fail(res, status, error, details = null) {
  return res.status(status).json({ ok: false, error, details });
}

function dbReady() {
  return hasMysqlConfig();
}

function hasProvidedPasswordCredentials(user) {
  const hash = String(user?.passwordHash || "").trim();
  const salt = String(user?.passwordSalt || "").trim();
  return Boolean(hash && salt);
}

function sanitizeUserForResponse(user) {
  if (!user || typeof user !== "object") return user;
  const { passwordHash, passwordSalt, ...safeUser } = user;
  return safeUser;
}

function sanitizeComercioForResponse(comercio) {
  if (!comercio || typeof comercio !== "object") return comercio;
  const contacto = { ...(comercio.contacto || {}) };
  if (contacto.adminAuth) delete contacto.adminAuth;
  return { ...comercio, contacto };
}

async function resolvePanelUserDbCredentialsForWrite(row, userInput) {
  if (hasProvidedPasswordCredentials(userInput)) return row;
  const existing = await queryOne(
    "SELECT password_hash, password_salt FROM panel_users WHERE user_id = ? LIMIT 1",
    [row.user_id],
  );
  if (existing?.password_hash && existing?.password_salt) {
    return {
      ...row,
      password_hash: String(existing.password_hash),
      password_salt: String(existing.password_salt),
    };
  }
  return null;
}

async function resolveDeliveryUserDbCredentialsForWrite(row, userInput) {
  if (hasProvidedPasswordCredentials(userInput)) return row;
  if (!row.id) return null;
  const existing = await queryOne(
    "SELECT password_hash, password_salt FROM delivery_users WHERE id = ? LIMIT 1",
    [row.id],
  );
  if (existing?.password_hash && existing?.password_salt) {
    return {
      ...row,
      password_hash: String(existing.password_hash),
      password_salt: String(existing.password_salt),
    };
  }
  return null;
}

async function resolveMozoUserDbCredentialsForWrite(row, userInput) {
  if (hasProvidedPasswordCredentials(userInput)) return row;
  if (!row.id) return null;
  const existing = await queryOne(
    "SELECT password_hash, password_salt FROM mozo_users WHERE id = ? LIMIT 1",
    [row.id],
  );
  if (existing?.password_hash && existing?.password_salt) {
    return {
      ...row,
      password_hash: String(existing.password_hash),
      password_salt: String(existing.password_salt),
    };
  }
  return null;
}

function parseJsonSafe(value, fallback) {
  if (value == null || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return fallback;
  }
}

const ALLOWED_MESA_ESTADOS = new Set(["libre", "ocupada", "reservada", "sucia"]);
const ALLOWED_MESA_FORMAS = new Set(["cuadrada", "redonda", "rectangular", "banqueta", "silla"]);
const ALLOWED_MESA_ROTACIONES = new Set([0, 90, 180, 270]);
const ALLOWED_PLANO_OBJECT_ROTATIONS = new Set([0, 90, 180, 270]);
const ALLOWED_PLANO_OBJECT_TYPES = new Set(["barra", "escenario", "columna", "puerta", "caja", "texto"]);
const PLANO_WIDTH = 1080;
const PLANO_HEIGHT = 640;
const PLANO_PADDING = 28;
const PLANO_MIN_WIDTH = 720;
const PLANO_MAX_WIDTH = 2400;
const PLANO_MIN_HEIGHT = 420;
const PLANO_MAX_HEIGHT = 1600;
const PLANO_OBJECT_MIN_SIZE = 24;
const PLANO_OBJECT_MAX_SIZE = 50000;
const MESA_LARGO_MIN = 1;
const MESA_LARGO_MAX = 2.4;
const MESA_LOCK_TTL_MIN_MS = 10_000;
const MESA_LOCK_TTL_MAX_MS = 120_000;
const MESA_PRESENCE_TTL_MS = 35_000;
const MESA_PRESENCE_TTL_MIN_MS = 5_000;
const MESA_PRESENCE_TTL_MAX_MS = 120_000;
const MESA_PRESENCE_VIEWS = new Set(["mapa", "editar", "historial"]);
const mesasPresenceStore = new Map();

function parseLayoutJson(value) {
  const parsed = parseJsonSafe(value, []);
  if (Array.isArray(parsed)) {
    return { mesas: parsed, objetos: [], plano: null };
  }
  if (parsed && typeof parsed === "object") {
    return {
      mesas: Array.isArray(parsed.mesas) ? parsed.mesas : [],
      objetos: Array.isArray(parsed.objetos) ? parsed.objetos : [],
      plano: parsed.plano && typeof parsed.plano === "object" ? parsed.plano : null,
    };
  }
  return { mesas: [], objetos: [], plano: null };
}

function serializeLayoutJson(state) {
  return JSON.stringify({
    mesas: Array.isArray(state?.mesas) ? state.mesas : [],
    objetos: Array.isArray(state?.objetos) ? state.objetos : [],
    plano: state?.plano && typeof state.plano === "object" ? state.plano : normalizePlanoConfig(),
  });
}

function normalizePlanoConfig(input = {}) {
  const plano = input && typeof input === "object" ? input : {};
  return {
    width: Math.min(PLANO_MAX_WIDTH, Math.max(PLANO_MIN_WIDTH, Math.floor(toNumber(plano?.width, PLANO_WIDTH)))),
    height: Math.min(PLANO_MAX_HEIGHT, Math.max(PLANO_MIN_HEIGHT, Math.floor(toNumber(plano?.height, PLANO_HEIGHT)))),
  };
}

function getMesaServerVisualSize(input = {}) {
  const forma = String(input?.forma || "");
  const sillas = Math.max(1, Math.floor(toNumber(input?.sillas, 4)));
  const largoFactor = Math.min(
    MESA_LARGO_MAX,
    Math.max(MESA_LARGO_MIN, Number(toNumber(input?.largoFactor, 1).toFixed(2))),
  );
  const rotacionValue = Math.round(toNumber(input?.rotacion, 0));
  const rotacion = ALLOWED_MESA_ROTACIONES.has(rotacionValue) ? rotacionValue : 0;
  const vertical = rotacion === 90 || rotacion === 270;
  if (forma === "banqueta") return { width: 56, height: 56 };
  if (forma === "silla") return { width: 44, height: 44 };
  if (forma === "redonda") {
    const size = sillas >= 8 ? 104 : sillas >= 6 ? 96 : 88;
    return { width: size, height: size };
  }
  if (forma === "rectangular") {
    const baseWidth = sillas >= 10 ? 176 : sillas >= 8 ? 160 : sillas >= 6 ? 142 : 124;
    const width = Math.round(baseWidth * largoFactor);
    const height = 82;
    return vertical ? { width: height, height: width } : { width, height };
  }
  const size = sillas >= 8 ? 108 : sillas >= 6 ? 96 : 88;
  return { width: size, height: size };
}

function normalizeMesaLock(input = {}) {
  const lock = input && typeof input === "object" ? input : {};
  const ownerKey = String(lock?.ownerKey || "").trim();
  const ownerTab = String(lock?.ownerTab || "").trim();
  const ownerLabel = String(lock?.ownerLabel || "").trim();
  const takenAt = String(lock?.takenAt || "").trim();
  const expiresAt = String(lock?.expiresAt || "").trim();
  if (!ownerKey || !ownerTab || !ownerLabel || !takenAt || !expiresAt) return null;
  return { ownerKey, ownerTab, ownerLabel, takenAt, expiresAt };
}

function isMesaLockActive(lock, nowMs = Date.now()) {
  const normalized = normalizeMesaLock(lock);
  if (!normalized) return false;
  const expiresMs = new Date(normalized.expiresAt).getTime();
  return Number.isFinite(expiresMs) && expiresMs > nowMs;
}

function isSameMesaLockOwner(a, b) {
  const lockA = normalizeMesaLock(a);
  const lockB = normalizeMesaLock(b);
  if (!lockA || !lockB) return false;
  return lockA.ownerTab === lockB.ownerTab && lockA.ownerKey === lockB.ownerKey;
}

function normalizeMesaReserva(input = {}) {
  const reserva = input && typeof input === "object" ? input : {};
  const nombre = String(reserva?.nombre || "").trim();
  const telefono = String(reserva?.telefono || "").trim();
  const hora = String(reserva?.hora || "").trim();
  const notas = String(reserva?.notas || "").trim();
  const personas = Math.max(0, Math.floor(toNumber(reserva?.personas, 0)));
  if (!nombre && !telefono && !hora && !notas && personas <= 0) return null;
  return { nombre, telefono, hora, notas, personas };
}

function normalizeMesaItem(item, idx = 0) {
  const nombre = String(item?.nombre || "").trim();
  if (!nombre) return null;
  const precio = Number(toNumber(item?.precio, 0).toFixed(2));
  const qty = Math.max(1, Math.floor(toNumber(item?.qty, 1)));
  const itemId = toNumber(item?.id, idx + 1);
  const ingredientesInput = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
  const ingredientes = ingredientesInput
    .map((ingrediente, ingrIdx) => {
      const ingrNombre = String(ingrediente?.nombre || "").trim();
      if (!ingrNombre) return null;
      const ingrId = toNumber(ingrediente?.id, ingrIdx + 1);
      return {
        id: Number.isFinite(ingrId) && ingrId > 0 ? ingrId : ingrIdx + 1,
        nombre: ingrNombre,
        extra: Number(toNumber(ingrediente?.extra, 0).toFixed(2)),
      };
    })
    .filter(Boolean)
    .slice(0, 80);
  const sourceItemId = toNumber(item?.sourceItemId, 0);
  const cargadoPor = String(item?.cargadoPor || item?.mozo || "").trim();
  const cargadoPorUsuario = String(item?.cargadoPorUsuario || item?.mozoUsuario || "").trim().toLowerCase();
  return {
    id: Number.isFinite(itemId) && itemId > 0 ? itemId : idx + 1,
    sourceItemId: Number.isFinite(sourceItemId) && sourceItemId > 0 ? sourceItemId : null,
    nombre,
    precio,
    basePrecio: Number(toNumber(item?.basePrecio, precio).toFixed(2)),
    qty,
    esTemporario: item?.esTemporario === true,
    observacion: String(item?.observacion || "").trim(),
    customKey: String(item?.customKey || "").trim(),
    cargadoPor,
    cargadoPorUsuario,
    ingredientes,
  };
}

function normalizeMesaPagos(input = {}) {
  const pagos = input && typeof input === "object" ? input : {};
  return {
    efectivo: Number(toNumber(pagos?.efectivo, 0).toFixed(2)),
    transferencia: Number(toNumber(pagos?.transferencia, 0).toFixed(2)),
    tarjeta: Number(toNumber(pagos?.tarjeta, 0).toFixed(2)),
    otro: Number(toNumber(pagos?.otro, 0).toFixed(2)),
  };
}

function normalizeMesasStatePayload(input = {}) {
  const plano = normalizePlanoConfig(input?.plano);
  const mesasInput = Array.isArray(input?.mesas) ? input.mesas : [];
  const mesas = mesasInput
    .map((mesa, idx) => {
      const id = toNumber(mesa?.id, idx + 1);
      if (!Number.isFinite(id) || id <= 0) return null;
      const numero = String(mesa?.numero || id).trim() || String(id);
      const forma = ALLOWED_MESA_FORMAS.has(String(mesa?.forma || ""))
        ? String(mesa.forma)
        : "cuadrada";
      const sillas = (forma === "banqueta" || forma === "silla")
        ? 1
        : Math.max(1, Math.floor(toNumber(mesa?.sillas, 4)));
      const estado = ALLOWED_MESA_ESTADOS.has(String(mesa?.estado || ""))
        ? String(mesa.estado)
        : "libre";
      const rotacionValue = Math.round(toNumber(mesa?.rotacion, 0));
      const rotacion = ALLOWED_MESA_ROTACIONES.has(rotacionValue) ? rotacionValue : 0;
      const largoFactor = Math.min(
        MESA_LARGO_MAX,
        Math.max(MESA_LARGO_MIN, Number(toNumber(mesa?.largoFactor, 1).toFixed(2))),
      );
      const size = getMesaServerVisualSize({ forma, sillas, largoFactor, rotacion });
      const maxX = Math.max(PLANO_PADDING, plano.width - size.width - PLANO_PADDING);
      const maxY = Math.max(PLANO_PADDING, plano.height - size.height - PLANO_PADDING);
      const x = Math.min(maxX, Math.max(PLANO_PADDING, Math.floor(toNumber(mesa?.x, PLANO_PADDING))));
      const y = Math.min(maxY, Math.max(PLANO_PADDING, Math.floor(toNumber(mesa?.y, PLANO_PADDING))));
      return {
        id,
        numero,
        x,
        y,
        sillas,
        forma,
        estado,
        rotacion,
        largoFactor,
        reserva: normalizeMesaReserva(mesa?.reserva),
        bloqueo: normalizeMesaLock(mesa?.bloqueo),
      };
    })
    .filter(Boolean)
    .slice(0, 500);

  const objetosInput = Array.isArray(input?.objetos)
    ? input.objetos
    : Array.isArray(input?.objetosPlano)
      ? input.objetosPlano
      : [];
  const objetos = objetosInput
    .map((objeto, idx) => {
      const rawId = String(objeto?.id || "").trim();
      const id = rawId || `obj-${idx + 1}`;
      const tipo = ALLOWED_PLANO_OBJECT_TYPES.has(String(objeto?.tipo || ""))
        ? String(objeto.tipo)
        : "barra";
      const rotacionValue = Math.round(toNumber(objeto?.rotacion, 0));
      const rotacion = ALLOWED_PLANO_OBJECT_ROTATIONS.has(rotacionValue) ? rotacionValue : 0;
      const maxObjectWidth = Math.max(PLANO_OBJECT_MIN_SIZE, PLANO_OBJECT_MAX_SIZE);
      const maxObjectHeight = Math.max(PLANO_OBJECT_MIN_SIZE, PLANO_OBJECT_MAX_SIZE);
      const width = Math.min(
        maxObjectWidth,
        Math.max(PLANO_OBJECT_MIN_SIZE, Math.floor(toNumber(objeto?.width, 120))),
      );
      const height = Math.min(
        maxObjectHeight,
        Math.max(PLANO_OBJECT_MIN_SIZE, Math.floor(toNumber(objeto?.height, 60))),
      );
      const vertical = rotacion === 90 || rotacion === 270;
      const boundsWidth = vertical ? height : width;
      const boundsHeight = vertical ? width : height;
      const maxX = Math.max(PLANO_PADDING, plano.width - boundsWidth - PLANO_PADDING);
      const maxY = Math.max(PLANO_PADDING, plano.height - boundsHeight - PLANO_PADDING);
      const x = Math.min(maxX, Math.max(PLANO_PADDING, Math.floor(toNumber(objeto?.x, PLANO_PADDING))));
      const y = Math.min(maxY, Math.max(PLANO_PADDING, Math.floor(toNumber(objeto?.y, PLANO_PADDING))));
      const label = String(objeto?.label || "").trim().slice(0, 80);
      return { id, tipo, label, x, y, width, height, rotacion };
    })
    .filter(Boolean)
    .slice(0, 120);

  const mesasIdSet = new Set(mesas.map((mesa) => String(mesa.id)));

  const cuentasInput = input?.cuentas && typeof input.cuentas === "object" ? input.cuentas : {};
  const cuentas = {};
  for (const [mesaIdRaw, cuentaRaw] of Object.entries(cuentasInput)) {
    const mesaId = toNumber(mesaIdRaw, 0);
    if (!Number.isFinite(mesaId) || mesaId <= 0) continue;
    if (!mesasIdSet.has(String(mesaId))) continue;
    const cuenta = cuentaRaw && typeof cuentaRaw === "object" ? cuentaRaw : {};
    const itemsInput = Array.isArray(cuenta.items) ? cuenta.items : [];
    const items = itemsInput
      .map((item, idx) => normalizeMesaItem(item, idx))
      .filter(Boolean)
      .slice(0, 200);
    const pagos = normalizeMesaPagos(cuenta?.pagos);
    cuentas[String(mesaId)] = {
      abiertaEn: String(cuenta?.abiertaEn || new Date().toISOString()),
      cliente: String(cuenta?.cliente || ""),
      notas: String(cuenta?.notas || ""),
      mozo: String(cuenta?.mozo || ""),
      mozoUsuario: String(cuenta?.mozoUsuario || ""),
      pideCuenta: cuenta?.pideCuenta === true,
      pagos,
      items,
    };
  }

  const historialInput = Array.isArray(input?.historial) ? input.historial : [];
  const historial = historialInput
    .map((entry, idx) => {
      const mesaId = toNumber(entry?.mesaId, 0);
      if (!Number.isFinite(mesaId) || mesaId <= 0) return null;
      const itemsInput = Array.isArray(entry?.items) ? entry.items : [];
      const items = itemsInput
        .map((item, itemIdx) => normalizeMesaItem(item, itemIdx))
        .filter(Boolean)
        .slice(0, 200);
      const pagos = normalizeMesaPagos(entry?.pagos);
      return {
        mesaId,
        numero: String(entry?.numero || mesaId),
        cerradaEn: String(entry?.cerradaEn || new Date().toISOString()),
        abiertaEn: String(entry?.abiertaEn || ""),
        cliente: String(entry?.cliente || ""),
        notas: String(entry?.notas || ""),
        mozo: String(entry?.mozo || ""),
        mozoUsuario: String(entry?.mozoUsuario || ""),
        total: Number(toNumber(entry?.total, 0).toFixed(2)),
        descuento: Number(toNumber(entry?.descuento, 0).toFixed(2)),
        totalCobrado: Number(toNumber(entry?.totalCobrado, entry?.total || 0).toFixed(2)),
        pagos,
        cierreNota: String(entry?.cierreNota || ""),
        reserva: normalizeMesaReserva(entry?.reserva),
        items,
        order: idx,
      };
    })
    .filter(Boolean)
    .slice(0, 5000)
    .sort((a, b) => new Date(b.cerradaEn).getTime() - new Date(a.cerradaEn).getTime())
    .map(({ order, ...entry }) => entry);

  return { mesas, cuentas, historial, objetos, plano };
}

function mergeMesasLocks(nextState, currentState) {
  const currentById = new Map((currentState?.mesas || []).map((mesa) => [String(mesa.id), mesa]));
  const mesas = (nextState?.mesas || []).map((mesa) => {
    const currentMesa = currentById.get(String(mesa.id));
    const currentLock = normalizeMesaLock(currentMesa?.bloqueo);
    const incomingLock = normalizeMesaLock(mesa?.bloqueo);
    if (isMesaLockActive(currentLock) && !isSameMesaLockOwner(currentLock, incomingLock)) {
      return { ...mesa, bloqueo: currentLock };
    }
    return { ...mesa, bloqueo: incomingLock };
  });
  return { ...nextState, mesas };
}

function mergeMesasStateForMozo(nextState, currentState) {
  const incomingMesasById = new Map((nextState?.mesas || []).map((mesa) => [String(mesa.id), mesa]));
  const mesas = (currentState?.mesas || []).map((mesa) => {
    const incoming = incomingMesasById.get(String(mesa.id));
    return {
      ...mesa,
      estado: ALLOWED_MESA_ESTADOS.has(String(incoming?.estado || "")) ? String(incoming.estado) : mesa.estado,
      reserva: normalizeMesaReserva(incoming?.reserva),
      bloqueo: normalizeMesaLock(incoming?.bloqueo),
    };
  });

  const mesaIds = new Set(mesas.map((mesa) => String(mesa.id)));
  const cuentas = {};
  for (const [mesaId, cuenta] of Object.entries(nextState?.cuentas || {})) {
    if (!mesaIds.has(String(mesaId))) continue;
    cuentas[String(mesaId)] = cuenta;
  }
  const historyEntryKey = (entry) => JSON.stringify([
    Number(entry?.mesaId || 0),
    String(entry?.cerradaEn || ""),
    String(entry?.abiertaEn || ""),
    String(entry?.numero || ""),
    Number(entry?.total || 0),
    Number(entry?.totalCobrado ?? entry?.total ?? 0),
    Array.isArray(entry?.items) ? entry.items.map((item) => [
      String(item?.nombre || ""),
      Number(item?.qty || 0),
      Number(item?.precio || 0),
      String(item?.cargadoPor || item?.mozo || ""),
      String(item?.cargadoPorUsuario || item?.mozoUsuario || ""),
    ]) : [],
  ]);
  const currentHistory = (currentState?.historial || []).filter((entry) => mesaIds.has(String(entry?.mesaId)));
  const historyKeys = new Set(currentHistory.map(historyEntryKey));
  const newEntries = (nextState?.historial || [])
    .filter((entry) => mesaIds.has(String(entry?.mesaId)))
    .filter((entry) => {
      const key = historyEntryKey(entry);
      if (historyKeys.has(key)) return false;
      historyKeys.add(key);
      return true;
    });
  const historial = [...currentHistory, ...newEntries]
    .sort((a, b) => new Date(b?.cerradaEn || 0).getTime() - new Date(a?.cerradaEn || 0).getTime());
  const objetos = Array.isArray(currentState?.objetos) ? currentState.objetos : [];
  const plano = currentState?.plano && typeof currentState.plano === "object"
    ? normalizePlanoConfig(currentState.plano)
    : normalizePlanoConfig();
  return { mesas, cuentas, historial, objetos, plano };
}

function cleanupMesasPresence(comercioId, nowMs = Date.now()) {
  const key = String(comercioId || "");
  const bucket = mesasPresenceStore.get(key);
  if (!bucket) return [];

  for (const [sessionKey, entry] of bucket.entries()) {
    const expiresMs = new Date(entry?.expiresAt || "").getTime();
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      bucket.delete(sessionKey);
    }
  }

  if (bucket.size === 0) {
    mesasPresenceStore.delete(key);
    return [];
  }
  return Array.from(bucket.values());
}

function listMesasPresence(comercioId) {
  return cleanupMesasPresence(comercioId)
    .sort((a, b) => {
      const byRole = String(a?.role || "").localeCompare(String(b?.role || ""));
      if (byRole !== 0) return byRole;
      return String(a?.nombre || a?.usuario || "").localeCompare(String(b?.nombre || b?.usuario || ""));
    });
}

function upsertMesasPresence(comercioId, actor, payload = {}) {
  const key = String(comercioId || "");
  const sessionKey = String(payload?.sessionKey || "").trim();
  if (!key || !sessionKey) return null;

  const ttlMs = Math.min(
    MESA_PRESENCE_TTL_MAX_MS,
    Math.max(MESA_PRESENCE_TTL_MIN_MS, Number(payload?.ttlMs || MESA_PRESENCE_TTL_MS) || MESA_PRESENCE_TTL_MS),
  );
  const mesaActivaRaw = Number(payload?.mesaActiva || 0);
  const mesaActiva = Number.isFinite(mesaActivaRaw) && mesaActivaRaw > 0 ? mesaActivaRaw : null;
  const requestedView = String(payload?.view || "").trim().toLowerCase();
  const view = MESA_PRESENCE_VIEWS.has(requestedView) ? requestedView : "mapa";
  const now = new Date();
  const entry = {
    sessionKey,
    actorId: actor?.id ?? actor?.userId ?? null,
    comercioId: Number(comercioId),
    role: String(actor?.role || ""),
    usuario: String(actor?.usuario || "").trim().toLowerCase(),
    nombre: String(actor?.nombre || actor?.usuario || "Operador").trim(),
    mesaActiva,
    view,
    lastSeenAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
  };

  let bucket = mesasPresenceStore.get(key);
  if (!bucket) {
    bucket = new Map();
    mesasPresenceStore.set(key, bucket);
  }
  bucket.set(sessionKey, entry);
  return entry;
}

function removeMesasPresence(comercioId, payload = {}) {
  const key = String(comercioId || "");
  const sessionKey = String(payload?.sessionKey || "").trim();
  if (!key || !sessionKey) return false;
  const bucket = mesasPresenceStore.get(key);
  if (!bucket) return false;
  const removed = bucket.delete(sessionKey);
  if (bucket.size === 0) mesasPresenceStore.delete(key);
  return removed;
}

async function findPanelUserByUsername(usuario) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return null;
  const row = await queryOne("SELECT * FROM panel_users WHERE usuario = ? AND role IN ('superadmin', 'comercio') LIMIT 1", [normalized]);
  return row ? mapPanelUserDbRowToModel(row) : null;
}

async function findDeliveryUserByUsername(usuario) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return null;
  const row = await queryOne(
    "SELECT * FROM delivery_users WHERE usuario = ? AND activo = 1 ORDER BY id ASC LIMIT 1",
    [normalized],
  );
  return row ? mapDeliveryUserDbRowToModel(row) : null;
}

async function findMozoUserByUsername(usuario) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return null;
  const row = await queryOne(
    "SELECT * FROM mozo_users WHERE usuario = ? AND activo = 1 ORDER BY id ASC LIMIT 1",
    [normalized],
  );
  return row ? mapMozoUserDbRowToModel(row) : null;
}

async function resolveActor(auth, options = {}) {
  const allowPanel = options.allowPanel !== false;
  const allowDelivery = options.allowDelivery !== false;
  const allowMozo = options.allowMozo !== false;
  const usuario = toLowerTrim(auth?.usuario);
  const password = String(auth?.password || "");
  if (!usuario || !password) return { error: "Credenciales incompletas.", status: 401 };

  if (allowPanel) {
    const panelUser = await findPanelUserByUsername(usuario);
    if (panelUser && panelUser.activo !== false) {
      const check = sha256Hex(`${panelUser.passwordSalt}:${password}`);
      if (check === panelUser.passwordHash) return { actor: panelUser };
    }
  }

  if (allowDelivery) {
    const deliveryUser = await findDeliveryUserByUsername(usuario);
    if (deliveryUser && deliveryUser.activo !== false) {
      const check = sha256Hex(`${deliveryUser.passwordSalt}:${password}`);
      if (check === deliveryUser.passwordHash) return { actor: deliveryUser };
    }
  }

  if (allowMozo) {
    const mozoUser = await findMozoUserByUsername(usuario);
    if (mozoUser && mozoUser.activo !== false) {
      const check = sha256Hex(`${mozoUser.passwordSalt}:${password}`);
      if (check === mozoUser.passwordHash) return { actor: mozoUser };
    }
  }

  return { error: "Credenciales invalidas.", status: 401 };
}

async function requireActor(req, res, authOverride = null, options = {}) {
  const auth = authOverride || {
    usuario: req.headers["x-panel-user"],
    password: req.headers["x-panel-password"],
  };
  const result = await resolveActor(auth, options);
  if (result.error) {
    fail(res, result.status || 401, result.error);
    return null;
  }
  return result.actor;
}

function canManageComercio(actor, comercioId) {
  return actor?.role === "superadmin" || (actor?.role === "comercio" && Number(actor?.comercioId) === Number(comercioId));
}

function canAccessMesasComercio(actor, comercioId) {
  return actor?.role === "superadmin"
    || ((actor?.role === "comercio" || actor?.role === "mozo") && Number(actor?.comercioId) === Number(comercioId));
}

async function fetchMercadoPagoConfig(comercioId) {
  const row = await queryOne(
    "SELECT mp_public_key, mp_access_token, mp_use_sandbox FROM comercio_payment_settings WHERE comercio_id = ? LIMIT 1",
    [comercioId],
  );
  const accessToken = String(row?.mp_access_token || "").trim();
  const publicKey = String(row?.mp_public_key || "").trim();
  return {
    comercioId,
    enabled: accessToken.length > 0,
    hasAccessToken: accessToken.length > 0,
    hasPublicKey: publicKey.length > 0,
    useSandbox: row?.mp_use_sandbox === 1,
    publicKey,
    accessToken,
    reason: accessToken.length > 0 ? "" : "Mercado Pago no configurado para este comercio. Carga Access Token en el panel.",
  };
}

async function handleCreateCheckout(payload, req) {
  const pedidoId = Number(payload?.pedidoId || 0);
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(pedidoId) || pedidoId <= 0) return { error: "pedidoId invalido.", status: 400 };
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };

  const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1", [pedidoId, comercioId]);
  if (!pedidoRow) return { error: "Pedido no encontrado.", status: 404 };
  const pedido = mapPedidoDbRowToModel(pedidoRow);
  if (!isMercadoPagoMethod(pedido?.pago?.metodo)) {
    return { error: "El pedido no esta configurado para Mercado Pago.", status: 400 };
  }

  const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
  if (!comercioRow) return { error: "Comercio no encontrado.", status: 404 };
  const comercio = mapComercioDbRowToModel(comercioRow);

  const cfg = await fetchMercadoPagoConfig(comercioId);
  if (!cfg.accessToken) return { error: cfg.reason, status: 400 };

  const total = Number(pedido.total || 0);
  if (!Number.isFinite(total) || total <= 0) return { error: "Total de pedido invalido.", status: 400 };

  const providedBaseUrl = normalizeBaseUrl(payload?.baseUrl);
  const originHeader = normalizeBaseUrl(req.headers.origin);
  const baseUrl = providedBaseUrl || originHeader || config.appBaseUrl;
  if (!baseUrl) return { error: "No se pudo determinar la URL base para redireccion.", status: 400 };

  const externalReference = String(pedido.id);
  const encodedPedido = encodeURIComponent(externalReference);
  const encodedSlug = encodeURIComponent(String(comercio.slug || ""));
  const backSuccess = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedPedido}&mp=success`;
  const backFailure = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedPedido}&mp=failure`;
  const backPending = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedPedido}&mp=pending`;
  const webhookBase = config.appBaseUrl || baseUrl;
  const notificationUrl = `${webhookBase}/api/mercadopago/webhook?comercio_id=${comercioId}`;

  const preferencePayload = {
    external_reference: externalReference,
    notification_url: notificationUrl,
    back_urls: { success: backSuccess, failure: backFailure, pending: backPending },
    auto_return: "approved",
    metadata: { pedido_id: pedidoId, comercio_id: comercioId },
    items: [{
      id: externalReference,
      title: `Pedido #${externalReference} - ${String(comercio.nombre || "Comercio")}`,
      quantity: 1,
      currency_id: "ARS",
      unit_price: Number(total.toFixed(2)),
    }],
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.mercadoPago.timeoutMs);
  const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.accessToken}`,
    },
    body: JSON.stringify(preferencePayload),
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));

  const mpData = await mpRes.json().catch(() => ({}));
  if (!mpRes.ok) {
    const reason = String(mpData?.message || "Error Mercado Pago");
    return { error: `No se pudo crear la preferencia de pago (${reason}).`, status: 400, details: mpData };
  }

  const preferenceId = String(mpData?.id || "");
  const initPoint = String(mpData?.init_point || "");
  const sandboxInitPoint = String(mpData?.sandbox_init_point || "");
  const checkoutUrl = cfg.useSandbox ? (sandboxInitPoint || initPoint) : (initPoint || sandboxInitPoint);
  const pagoActualizado = {
    ...(pedido.pago || {}),
    estado: "pendiente_acreditacion",
    mpPreferenceId: preferenceId,
    mpInitPoint: initPoint,
    mpSandboxInitPoint: sandboxInitPoint,
    mpPaymentStatus: "pending",
    mpPublicKey: cfg.publicKey,
    mpUpdatedAt: new Date().toISOString(),
  };

  await query("UPDATE pedidos SET pago_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND comercio_id = ?", [JSON.stringify(pagoActualizado), pedidoId, comercioId]);

  return {
    data: {
      pedidoId,
      comercioId,
      preferenceId,
      initPoint: checkoutUrl,
      useSandbox: cfg.useSandbox,
      publicKey: cfg.publicKey,
    },
  };
}

async function handlePushDispatch(comercioId, pedidoId) {
  if (!config.webPush.publicKey || !config.webPush.privateKey) {
    return { error: "Faltan claves VAPID de Web Push.", status: 500 };
  }

  const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1", [pedidoId, comercioId]);
  if (!pedidoRow) return { error: "Pedido no encontrado.", status: 404 };
  const pedido = mapPedidoDbRowToModel(pedidoRow);

  try {
    await query("INSERT INTO pedido_push_events (pedido_id) VALUES (?)", [pedidoId]);
  } catch (error) {
    if (String(error?.code || "") === "ER_DUP_ENTRY") {
      return { data: { sent: 0, stale: 0, alreadyNotified: true } };
    }
    return { error: `No se pudo marcar evento push: ${error.message || error}`, status: 400 };
  }

  const comercioRow = await queryOne("SELECT nombre FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
  const subRows = await query(
    "SELECT endpoint, p256dh, auth, comercio_id, user_id FROM push_subscriptions WHERE enabled = 1 AND (comercio_id = ? OR comercio_id IS NULL)",
    [comercioId],
  );

  const scopedSubs = subRows.filter((sub) => Number(sub.comercio_id || 0) === comercioId);
  const globalCandidates = subRows.filter((sub) => sub.comercio_id == null);
  const globalUserIds = [...new Set(globalCandidates.map((sub) => String(sub.user_id || "").trim()).filter(Boolean))];
  let superAdminIds = new Set();
  if (globalUserIds.length > 0) {
    const placeholders = globalUserIds.map(() => "?").join(",");
    const rows = await query(`SELECT user_id FROM panel_users WHERE role = 'superadmin' AND activo = 1 AND user_id IN (${placeholders})`, globalUserIds);
    superAdminIds = new Set(rows.map((row) => String(row.user_id || "").trim()));
  }
  const subscriptions = [...scopedSubs, ...globalCandidates.filter((sub) => superAdminIds.has(String(sub.user_id || "").trim()))];
  if (subscriptions.length === 0) return { data: { sent: 0, stale: 0, alreadyNotified: false } };

  webpush.setVapidDetails(config.webPush.subject, config.webPush.publicKey, config.webPush.privateKey);
  const comercioNombre = String(comercioRow?.nombre || "Comercio");
  const clienteNombre = String((pedido.cliente || {}).nombre || "Cliente");
  const pushPayload = {
    title: `Nuevo pedido - ${comercioNombre}`,
    body: `${clienteNombre} | ${formatMoney(pedido.total || 0)}`,
    tag: `pedido_${pedidoId}`,
    data: { type: "new_order", pedidoId, comercioId, url: "/" },
  };

  let sent = 0;
  const staleEndpoints = [];
  const errors = [];
  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification({ endpoint: String(sub.endpoint), keys: { p256dh: String(sub.p256dh), auth: String(sub.auth) } }, JSON.stringify(pushPayload));
      sent += 1;
    } catch (error) {
      const statusCode = Number(error?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) staleEndpoints.push(String(sub.endpoint || ""));
      else errors.push(String(error?.message || error));
    }
  }

  if (staleEndpoints.length > 0) {
    const placeholders = staleEndpoints.map(() => "?").join(",");
    await query(`UPDATE push_subscriptions SET enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE endpoint IN (${placeholders})`, staleEndpoints);
  }

  return { data: { sent, stale: staleEndpoints.length, alreadyNotified: false, errors: errors.slice(0, 5) } };
}

app.get("/api/health", async (_req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    await queryOne("SELECT 1 AS ok");
    return ok(res, { status: "ok" });
  } catch (error) {
    return fail(res, 500, "No se pudo conectar a MySQL.", error?.message || error);
  }
});

app.get("/api/comercios", async (_req, res) => {
  try {
    const rows = await query("SELECT * FROM comercios ORDER BY id ASC");
    return ok(res, rows.map(mapComercioDbRowToModel).map(sanitizeComercioForResponse));
  } catch (error) {
    return fail(res, 500, "No se pudieron cargar los comercios.", error?.message || error);
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const auth = {
      usuario: req.body?.usuario,
      password: req.body?.password,
    };
    const result = await resolveActor(auth, { allowMozo: false });
    if (result.error) {
      return fail(res, result.status || 401, result.error);
    }
    return ok(res, sanitizeUserForResponse(result.actor));
  } catch (error) {
    return fail(res, 500, "No se pudo iniciar sesion.", error?.message || error);
  }
});

app.post("/api/auth/mozo/login", async (req, res) => {
  try {
    const auth = {
      usuario: req.body?.usuario,
      password: req.body?.password,
    };
    const result = await resolveActor(auth, { allowPanel: false, allowDelivery: false, allowMozo: true });
    if (result.error) {
      return fail(res, result.status || 401, result.error);
    }
    return ok(res, sanitizeUserForResponse(result.actor));
  } catch (error) {
    return fail(res, 500, "No se pudo iniciar sesion de mozo.", error?.message || error);
  }
});

app.get("/api/pedidos", async (req, res) => {
  try {
    const trackingPedidoId = String(req.headers["x-tracking-pedido-id"] || "").trim();
    const authUser = String(req.headers["x-panel-user"] || "").trim();
    if (!authUser && trackingPedidoId) {
      const row = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [trackingPedidoId]);
      return ok(res, row ? [mapPedidoDbRowToModel(row)] : []);
    }

    const actor = await requireActor(req, res);
    if (!actor) return;
    let rows;
    if (actor.role === "superadmin") {
      rows = await query("SELECT * FROM pedidos ORDER BY created_at DESC LIMIT 5000");
    } else {
      rows = await query("SELECT * FROM pedidos WHERE comercio_id = ? ORDER BY created_at DESC LIMIT 5000", [actor.comercioId]);
    }
    return ok(res, rows.map(mapPedidoDbRowToModel));
  } catch (error) {
    return fail(res, 500, "No se pudieron cargar los pedidos.", error?.message || error);
  }
});

app.get("/api/users", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;

    let panelRows = [];
    let deliveryRows = [];
    let mozoRows = [];
    if (actor.role === "superadmin") {
      panelRows = await query("SELECT * FROM panel_users WHERE role IN ('superadmin', 'comercio') ORDER BY usuario ASC");
      deliveryRows = await query("SELECT * FROM delivery_users ORDER BY usuario ASC");
      mozoRows = await query("SELECT * FROM mozo_users ORDER BY usuario ASC");
    } else if (actor.role === "comercio") {
      panelRows = await query("SELECT * FROM panel_users WHERE role = 'comercio' AND comercio_id = ? ORDER BY usuario ASC", [actor.comercioId]);
      deliveryRows = await query("SELECT * FROM delivery_users WHERE comercio_id = ? ORDER BY usuario ASC", [actor.comercioId]);
      mozoRows = await query("SELECT * FROM mozo_users WHERE comercio_id = ? ORDER BY usuario ASC", [actor.comercioId]);
    } else {
      return ok(res, [sanitizeUserForResponse(actor)]);
    }
    return ok(res, [
      ...panelRows.map(mapPanelUserDbRowToModel),
      ...mozoRows.map(mapMozoUserDbRowToModel),
      ...deliveryRows.map(mapDeliveryUserDbRowToModel),
    ].map(sanitizeUserForResponse));
  } catch (error) {
    return fail(res, 500, "No se pudieron cargar los usuarios.", error?.message || error);
  }
});

app.get("/api/mesas/:comercioId", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const row = await queryOne(
      "SELECT layout_json, cuentas_json, historial_json, updated_at FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      plano: layout.plano,
      cuentas: parseJsonSafe(row?.cuentas_json, {}),
      historial: parseJsonSafe(row?.historial_json, []),
    });
    return ok(res, {
      comercioId,
      ...state,
      updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
    });
  } catch (error) {
    return fail(res, 500, "No se pudo cargar el estado de mesas.", error?.message || error);
  }
});

app.get("/api/mesas/:comercioId/presence", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    return ok(res, {
      comercioId,
      entries: listMesasPresence(comercioId),
      ttlMs: MESA_PRESENCE_TTL_MS,
      serverNow: new Date().toISOString(),
    });
  } catch (error) {
    return fail(res, 500, "No se pudo cargar la presencia de mesas.", error?.message || error);
  }
});

app.post("/api/mesas/:comercioId/presence", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const sessionKey = String(req.body?.sessionKey || "").trim();
    if (!sessionKey) return fail(res, 400, "sessionKey invalido.");
    upsertMesasPresence(comercioId, actor, req.body || {});

    return ok(res, {
      comercioId,
      entries: listMesasPresence(comercioId),
      ttlMs: MESA_PRESENCE_TTL_MS,
      serverNow: new Date().toISOString(),
    });
  } catch (error) {
    return fail(res, 500, "No se pudo registrar la presencia en mesas.", error?.message || error);
  }
});

app.delete("/api/mesas/:comercioId/presence", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const sessionKey = String(req.body?.sessionKey || "").trim();
    if (!sessionKey) return fail(res, 400, "sessionKey invalido.");
    removeMesasPresence(comercioId, req.body || {});

    return ok(res, {
      comercioId,
      entries: listMesasPresence(comercioId),
      ttlMs: MESA_PRESENCE_TTL_MS,
      serverNow: new Date().toISOString(),
    });
  } catch (error) {
    return fail(res, 500, "No se pudo remover la presencia en mesas.", error?.message || error);
  }
});

app.put("/api/mesas/:comercioId", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const currentRow = await queryOne(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const currentLayout = parseLayoutJson(currentRow?.layout_json);
    const currentState = normalizeMesasStatePayload({
      mesas: currentLayout.mesas,
      objetos: currentLayout.objetos,
      cuentas: parseJsonSafe(currentRow?.cuentas_json, {}),
      historial: parseJsonSafe(currentRow?.historial_json, []),
    });
    const requestedState = normalizeMesasStatePayload(req.body || {});
    const state = mergeMesasLocks(
      actor.role === "mozo"
        ? mergeMesasStateForMozo(requestedState, currentState)
        : requestedState,
      currentState,
    );
    await query(
      `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
      [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
    );
    return ok(res, { comercioId, ...state });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar el estado de mesas.", error?.message || error);
  }
});

app.post("/api/mesas/:comercioId/lock", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const mesaId = Number(req.body?.mesaId || 0);
    const ownerKey = String(req.body?.ownerKey || "").trim();
    const ownerTab = String(req.body?.ownerTab || "").trim();
    const ownerLabel = String(req.body?.ownerLabel || "").trim();
    const ttlMs = Math.min(MESA_LOCK_TTL_MAX_MS, Math.max(MESA_LOCK_TTL_MIN_MS, Number(req.body?.ttlMs || 45_000) || 45_000));
    if (!Number.isFinite(mesaId) || mesaId <= 0) return fail(res, 400, "mesaId invalido.");
    if (!ownerKey || !ownerTab || !ownerLabel) return fail(res, 400, "Datos de bloqueo incompletos.");

    const row = await queryOne(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      cuentas: parseJsonSafe(row?.cuentas_json, {}),
      historial: parseJsonSafe(row?.historial_json, []),
    });
    const index = state.mesas.findIndex((mesa) => Number(mesa.id) === mesaId);
    if (index < 0) return fail(res, 404, "Mesa no encontrada.");

    const currentLock = normalizeMesaLock(state.mesas[index]?.bloqueo);
    if (isMesaLockActive(currentLock) && !(currentLock.ownerKey === ownerKey && currentLock.ownerTab === ownerTab)) {
      return fail(res, 409, "La mesa ya esta siendo usada en otro equipo.", { lock: currentLock });
    }

    const now = new Date();
    const nextLock = {
      ownerKey,
      ownerTab,
      ownerLabel,
      takenAt: currentLock?.takenAt || now.toISOString(),
      expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
    };
    state.mesas[index] = { ...state.mesas[index], bloqueo: nextLock };

    await query(
      `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
      [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
    );

    return ok(res, { comercioId, mesaId, lock: nextLock, state });
  } catch (error) {
    return fail(res, 500, "No se pudo bloquear la mesa.", error?.message || error);
  }
});

app.post("/api/mesas/:comercioId/unlock", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");

    const mesaId = Number(req.body?.mesaId || 0);
    const ownerKey = String(req.body?.ownerKey || "").trim();
    const ownerTab = String(req.body?.ownerTab || "").trim();
    if (!Number.isFinite(mesaId) || mesaId <= 0) return fail(res, 400, "mesaId invalido.");
    if (!ownerKey || !ownerTab) return fail(res, 400, "Datos de desbloqueo incompletos.");

    const row = await queryOne(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      cuentas: parseJsonSafe(row?.cuentas_json, {}),
      historial: parseJsonSafe(row?.historial_json, []),
    });
    const index = state.mesas.findIndex((mesa) => Number(mesa.id) === mesaId);
    if (index < 0) return fail(res, 404, "Mesa no encontrada.");

    const currentLock = normalizeMesaLock(state.mesas[index]?.bloqueo);
    if (currentLock && currentLock.ownerKey === ownerKey && currentLock.ownerTab === ownerTab) {
      state.mesas[index] = { ...state.mesas[index], bloqueo: null };
      await query(
        `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
        [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
      );
    }

    return ok(res, { comercioId, mesaId, unlocked: true, state });
  } catch (error) {
    return fail(res, 500, "No se pudo desbloquear la mesa.", error?.message || error);
  }
});

app.put("/api/comercios/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercio = req.body || {};
    const comercioId = Number(req.params.id || comercio.id || 0);
    if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
    const row = mapComercioModelToDbRow({ ...comercio, id: comercioId });
    await query(
      `INSERT INTO comercios (id,nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),siglas=VALUES(siglas),slug=VALUES(slug),color=VALUES(color),text_color=VALUES(text_color),activo=VALUES(activo),descripcion=VALUES(descripcion),soft_deleted=VALUES(soft_deleted),soft_deleted_at=VALUES(soft_deleted_at),mitad_item_requerido=VALUES(mitad_item_requerido),forzar_cierre=VALUES(forzar_cierre),tiempo_cancelacion=VALUES(tiempo_cancelacion),contacto_json=VALUES(contacto_json),menu_json=VALUES(menu_json),envios_json=VALUES(envios_json),pagos_json=VALUES(pagos_json),menu_tema=VALUES(menu_tema),menu_fuente=VALUES(menu_fuente),banner_estilo=VALUES(banner_estilo),logo_url=VALUES(logo_url),color_primario=VALUES(color_primario),color_texto=VALUES(color_texto),color_fondo=VALUES(color_fondo),color_card=VALUES(color_card),color_texto_general=VALUES(color_texto_general),color_borde_btn=VALUES(color_borde_btn),updated_at=CURRENT_TIMESTAMP`,
      Object.values(row),
    );
    return ok(res, { id: comercioId });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar el comercio.", error?.message || error);
  }
});

app.post("/api/pedidos", async (req, res) => {
  try {
    const pedido = req.body || {};
    const row = mapPedidoModelToDbRow(pedido);
    await query(
      `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at],
    );
    return ok(res, { id: row.id, hora: row.hora, created_at: row.created_at, updated_at: row.updated_at || row.created_at });
  } catch (error) {
    return fail(res, 500, "No se pudo crear el pedido.", error?.message || error);
  }
});

app.put("/api/pedidos/:id/upsert", async (req, res) => {
  try {
    const pedido = { ...(req.body || {}), id: Number(req.params.id || req.body?.id || 0) };
    const row = mapPedidoModelToDbRow(pedido);
    await query(
      `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),estado=VALUES(estado),hora=VALUES(hora),cliente_json=VALUES(cliente_json),items_json=VALUES(items_json),envio_json=VALUES(envio_json),pago_json=VALUES(pago_json),total=VALUES(total),rechazado=VALUES(rechazado),urgente=VALUES(urgente),delivery_at=VALUES(delivery_at),delivery_user_id=VALUES(delivery_user_id),created_at=VALUES(created_at),updated_at=CURRENT_TIMESTAMP,notas_internas=VALUES(notas_internas),nota_interna=VALUES(nota_interna),nota_interna_at=VALUES(nota_interna_at)`,
      [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at],
    );
    return ok(res, { id: row.id });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar el pedido.", error?.message || error);
  }
});

app.patch("/api/pedidos/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const pedidoId = Number(req.params.id || 0);
    const currentRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
    if (!currentRow) return fail(res, 404, "Pedido no encontrado.");
    const current = mapPedidoDbRowToModel(currentRow);
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(current.comercioId)) return fail(res, 403, "No autorizado.");
    const next = { ...current, ...(req.body || {}), id: pedidoId };
    const row = mapPedidoModelToDbRow(next);
    await query(
      `UPDATE pedidos SET comercio_id=?,estado=?,hora=?,cliente_json=?,items_json=?,envio_json=?,pago_json=?,total=?,rechazado=?,urgente=?,delivery_at=?,delivery_user_id=?,notas_internas=?,nota_interna=?,nota_interna_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
      [row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.notas_internas,row.nota_interna,row.nota_interna_at,pedidoId],
    );
    return ok(res, { id: pedidoId });
  } catch (error) {
    return fail(res, 500, "No se pudo actualizar el pedido.", error?.message || error);
  }
});

app.delete("/api/comercios/:id/pedidos", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.id || 0);
    if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
    await query("DELETE FROM pedidos WHERE comercio_id = ?", [comercioId]);
    return ok(res, { deleted: true });
  } catch (error) {
    return fail(res, 500, "No se pudieron eliminar los pedidos.", error?.message || error);
  }
});

app.delete("/api/pedidos/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const pedidoRow = await queryOne("SELECT comercio_id FROM pedidos WHERE id = ? LIMIT 1", [req.params.id]);
    if (!pedidoRow) return ok(res, { deleted: true });
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(pedidoRow.comercio_id)) return fail(res, 403, "No autorizado.");
    await query("DELETE FROM pedidos WHERE id = ?", [req.params.id]);
    return ok(res, { deleted: true });
  } catch (error) {
    return fail(res, 500, "No se pudo eliminar el pedido.", error?.message || error);
  }
});

app.delete("/api/comercios/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.id || 0);
    if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
    await query("DELETE FROM comercios WHERE id = ?", [comercioId]);
    return ok(res, { deleted: true, comercioId });
  } catch (error) {
    return fail(res, 500, "No se pudo eliminar el comercio.", error?.message || error);
  }
});

app.put("/api/users", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const user = req.body || {};
    const normalizedRole = String(user.role || "").trim().toLowerCase();
    if (!["superadmin", "comercio", "delivery", "mozo"].includes(normalizedRole)) {
      return fail(res, 400, "Rol de usuario invalido.");
    }
    user.role = normalizedRole;
    if (user.role === "comercio" && actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede guardar usuarios de comercio.");
    if (user.role === "mozo" && actor.role !== "superadmin" && !(actor.role === "comercio" && Number(actor.comercioId) === Number(user.comercioId))) {
      return fail(res, 403, "No autorizado.");
    }
    if (user.role === "delivery" && actor.role !== "superadmin" && Number(actor.comercioId) !== Number(user.comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "mozo") return fail(res, 403, "No autorizado.");
    if (user.role === "delivery") {
      const rawRow = mapDeliveryUserModelToDbRow(user);
      const row = await resolveDeliveryUserDbCredentialsForWrite(rawRow, user);
      if (!row) return fail(res, 400, "Faltan credenciales para guardar el usuario delivery.");
      if (row.id) {
        await query("UPDATE delivery_users SET comercio_id=?,nombre=?,usuario=?,password_hash=?,password_salt=?,activo=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,row.id]);
        return ok(res, sanitizeUserForResponse({ ...user, id: `du:${row.id}` }));
      }
      const result = await query("INSERT INTO delivery_users (comercio_id,nombre,usuario,password_hash,password_salt,activo) VALUES (?,?,?,?,?,?)", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo]);
      return ok(res, sanitizeUserForResponse({ ...user, id: `du:${result.insertId}` }));
    }
    if (user.role === "mozo") {
      const rawRow = mapMozoUserModelToDbRow(user);
      const row = await resolveMozoUserDbCredentialsForWrite(rawRow, user);
      if (!row) return fail(res, 400, "Faltan credenciales para guardar el usuario mozo.");
      if (row.id) {
        await query("UPDATE mozo_users SET comercio_id=?,nombre=?,usuario=?,password_hash=?,password_salt=?,activo=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,row.id]);
        return ok(res, sanitizeUserForResponse({ ...user, id: `mz:${row.id}` }));
      }
      const result = await query("INSERT INTO mozo_users (comercio_id,nombre,usuario,password_hash,password_salt,activo) VALUES (?,?,?,?,?,?)", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo]);
      return ok(res, sanitizeUserForResponse({ ...user, id: `mz:${result.insertId}` }));
    }
    const rawRow = mapPanelUserModelToDbRow(user);
    const row = await resolvePanelUserDbCredentialsForWrite(rawRow, user);
    if (!row) return fail(res, 400, "Faltan credenciales para guardar el usuario.");
    await query(
      `INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo)
       VALUES (?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE role=VALUES(role),comercio_id=VALUES(comercio_id),nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=VALUES(activo),updated_at=CURRENT_TIMESTAMP`,
      [row.user_id,row.role,row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo],
    );
    return ok(res, sanitizeUserForResponse(user));
  } catch (error) {
    return fail(res, 500, "No se pudo guardar el usuario.", error?.message || error);
  }
});

app.delete("/api/users/by-comercio/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.id || 0);
    if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
    await query("DELETE FROM panel_users WHERE role = 'comercio' AND comercio_id = ?", [comercioId]);
    await query("DELETE FROM mozo_users WHERE comercio_id = ?", [comercioId]);
    await query("DELETE FROM delivery_users WHERE comercio_id = ?", [comercioId]);
    return ok(res, { deleted: true });
  } catch (error) {
    return fail(res, 500, "No se pudieron eliminar los usuarios del comercio.", error?.message || error);
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (actor.role === "mozo") return fail(res, 403, "No autorizado.");
    const userId = String(req.params.id || "");
    if (userId.startsWith("du:")) {
      const numericId = Number(userId.slice(3));
      const row = await queryOne("SELECT comercio_id FROM delivery_users WHERE id = ? LIMIT 1", [numericId]);
      if (!row) return ok(res, { deleted: true });
      if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(row.comercio_id)) return fail(res, 403, "No autorizado.");
      await query("DELETE FROM delivery_users WHERE id = ?", [numericId]);
      return ok(res, { deleted: true });
    }
    if (userId.startsWith("mz:")) {
      const numericId = Number(userId.slice(3));
      const row = await queryOne("SELECT comercio_id FROM mozo_users WHERE id = ? LIMIT 1", [numericId]);
      if (!row) return ok(res, { deleted: true });
      if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(row.comercio_id)) return fail(res, 403, "No autorizado.");
      await query("DELETE FROM mozo_users WHERE id = ?", [numericId]);
      return ok(res, { deleted: true });
    }
    const panelUser = await queryOne("SELECT user_id, role, comercio_id FROM panel_users WHERE user_id = ? LIMIT 1", [userId]);
    if (!panelUser) return ok(res, { deleted: true });
    if (actor.role !== "superadmin") {
      if (actor.role !== "comercio") return fail(res, 403, "No autorizado.");
      if (panelUser.role !== "mozo" || Number(panelUser.comercio_id) !== Number(actor.comercioId)) {
        return fail(res, 403, "No autorizado.");
      }
    }
    await query("DELETE FROM panel_users WHERE user_id = ?", [userId]);
    return ok(res, { deleted: true });
  } catch (error) {
    return fail(res, 500, "No se pudo eliminar el usuario.", error?.message || error);
  }
});

app.post("/api/seed", async (req, res) => {
  try {
    const comerciosCount = await queryOne("SELECT COUNT(*) AS count FROM comercios");
    let seeded = false;
    if (Number(comerciosCount?.count || 0) === 0) {
      const comercios = Array.isArray(req.body?.comercios) ? req.body.comercios : [];
      const pedidos = Array.isArray(req.body?.pedidos) ? req.body.pedidos : [];
      for (const comercio of comercios) {
        const row = mapComercioModelToDbRow(comercio);
        await query(`INSERT INTO comercios (id,nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, Object.values(row));
      }
      for (const pedido of pedidos) {
        const row = mapPedidoModelToDbRow(pedido);
        await query(`INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,created_at,updated_at,notas_internas,nota_interna,nota_interna_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at]);
      }
      seeded = true;
    }
    return ok(res, { seeded });
  } catch (error) {
    return fail(res, 500, "No se pudo ejecutar el seed.", error?.message || error);
  }
});

app.put("/api/push-subscriptions", async (req, res) => {
  try {
    const input = req.body || {};
    const subscription = input.subscription || {};
    const endpoint = String(subscription?.endpoint || "").trim();
    const p256dh = String(subscription?.keys?.p256dh || "").trim();
    const auth = String(subscription?.keys?.auth || "").trim();
    if (!endpoint || !p256dh || !auth) return fail(res, 400, "Suscripcion push invalida.");
    await query(
      `INSERT INTO push_subscriptions (comercio_id,user_id,usuario,endpoint,p256dh,auth,enabled,user_agent,last_seen_at)
       VALUES (?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),user_id=VALUES(user_id),usuario=VALUES(usuario),p256dh=VALUES(p256dh),auth=VALUES(auth),enabled=VALUES(enabled),user_agent=VALUES(user_agent),last_seen_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP`,
      [input.comercioId || null, input.userId || null, input.usuario || null, endpoint, p256dh, auth, input.enabled !== false ? 1 : 0, String(input.userAgent || req.headers["user-agent"] || "").slice(0, 500)],
    );
    return ok(res, { endpoint });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar la suscripcion push.", error?.message || error);
  }
});

app.patch("/api/push-subscriptions/by-endpoint", async (req, res) => {
  try {
    const endpoint = String(req.body?.endpoint || "").trim();
    if (!endpoint) return ok(res, { updated: false });
    await query("UPDATE push_subscriptions SET enabled = ?, last_seen_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE endpoint = ?", [req.body?.enabled !== false ? 1 : 0, endpoint]);
    return ok(res, { updated: true });
  } catch (error) {
    return fail(res, 500, "No se pudo actualizar la suscripcion push.", error?.message || error);
  }
});

app.post("/api/panel-admin", async (req, res) => {
  try {
    const action = String(req.body?.action || "");
    const payload = req.body?.payload || {};
    const auth = req.body?.auth || {};
    const actor = await requireActor(req, res, auth);
    if (!actor) return;

    if (action === "create_comercio") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede crear comercios.");
      const comercio = payload.comercio || {};
      const adminUser = payload.adminUser || {};
      const comercioId = Number(comercio.id || 0);
      const usuario = toLowerTrim(adminUser.usuario);
      const nombre = String(adminUser.nombre || comercio.nombre || "");
      const password = String(adminUser.password || "");
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (!usuario || password.length < 6) return fail(res, 400, "Usuario/contrasena invalida para comercio.");
      const passwordSalt = randomHex(16);
      const passwordHash = sha256Hex(`${passwordSalt}:${password}`);
      const row = mapComercioModelToDbRow({ ...comercio, contacto: { ...(comercio.contacto || {}), adminAuth: { usuario, passwordHash, passwordSalt, activo: true } } });
      await query(`INSERT INTO comercios (id,nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),siglas=VALUES(siglas),slug=VALUES(slug),color=VALUES(color),text_color=VALUES(text_color),activo=VALUES(activo),descripcion=VALUES(descripcion),soft_deleted=VALUES(soft_deleted),soft_deleted_at=VALUES(soft_deleted_at),mitad_item_requerido=VALUES(mitad_item_requerido),forzar_cierre=VALUES(forzar_cierre),tiempo_cancelacion=VALUES(tiempo_cancelacion),contacto_json=VALUES(contacto_json),menu_json=VALUES(menu_json),envios_json=VALUES(envios_json),pagos_json=VALUES(pagos_json),menu_tema=VALUES(menu_tema),menu_fuente=VALUES(menu_fuente),banner_estilo=VALUES(banner_estilo),logo_url=VALUES(logo_url),color_primario=VALUES(color_primario),color_texto=VALUES(color_texto),color_fondo=VALUES(color_fondo),color_card=VALUES(color_card),color_texto_general=VALUES(color_texto_general),color_borde_btn=VALUES(color_borde_btn),updated_at=CURRENT_TIMESTAMP`, Object.values({ ...row, id: comercioId }));
      await query(`INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo) VALUES (?,?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=1,updated_at=CURRENT_TIMESTAMP`, [`comercio:${comercioId}`, "comercio", comercioId, nombre, usuario, passwordHash, passwordSalt]);
      return ok(res, { comercioId, usuario });
    }

    if (action === "delete_comercio") {
      const comercioId = Number(payload.comercioId || 0);
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      await query("DELETE FROM panel_users WHERE role = 'comercio' AND comercio_id = ?", [comercioId]);
      await query("DELETE FROM mozo_users WHERE comercio_id = ?", [comercioId]);
      await query("DELETE FROM delivery_users WHERE comercio_id = ?", [comercioId]);
      await query("DELETE FROM pedidos WHERE comercio_id = ?", [comercioId]);
      await query("DELETE FROM comercios WHERE id = ?", [comercioId]);
      return ok(res, { deleted: true, comercioId });
    }

    if (action === "update_comercio_password") {
      const comercioId = Number(payload.comercioId || 0);
      const newPassword = String(payload.newPassword || "");
      const usuario = toLowerTrim(payload.usuario);
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      if (newPassword.length < 6) return fail(res, 400, "La contrasena debe tener al menos 6 caracteres.");
      const currentComercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      if (!currentComercioRow) return fail(res, 404, "Comercio no encontrado.");
      const comercio = mapComercioDbRowToModel(currentComercioRow);
      const passwordSalt = randomHex(16);
      const passwordHash = sha256Hex(`${passwordSalt}:${newPassword}`);
      const nextUsuario = usuario || String(comercio?.contacto?.adminAuth?.usuario || "").trim().toLowerCase();
      const contactoActualizado = { ...(comercio.contacto || {}), adminAuth: { usuario: nextUsuario, passwordHash, passwordSalt, activo: true } };
      await query("UPDATE comercios SET contacto_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [JSON.stringify(contactoActualizado), comercioId]);
      await query(`INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo) VALUES (?,?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=1,updated_at=CURRENT_TIMESTAMP`, [`comercio:${comercioId}`, "comercio", comercioId, comercio.nombre, nextUsuario, passwordHash, passwordSalt]);
      return ok(res, { comercioId, usuario: nextUsuario });
    }

    if (action === "get_mercadopago_config") {
      const comercioId = Number(payload.comercioId || 0);
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      const cfg = await fetchMercadoPagoConfig(comercioId);
      return ok(res, cfg);
    }

    if (action === "upsert_mercadopago_config") {
      const comercioId = Number(payload.comercioId || 0);
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      await query(`INSERT INTO comercio_payment_settings (comercio_id,mp_public_key,mp_access_token,mp_use_sandbox) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE mp_public_key=VALUES(mp_public_key),mp_access_token=VALUES(mp_access_token),mp_use_sandbox=VALUES(mp_use_sandbox),updated_at=CURRENT_TIMESTAMP`, [comercioId, String(payload.publicKey || ""), String(payload.accessToken || ""), payload.useSandbox === true ? 1 : 0]);
      const cfg = await fetchMercadoPagoConfig(comercioId);
      return ok(res, cfg);
    }

    if (action === "reject_pedido") {
      const pedidoId = Number(payload.pedidoId || 0);
      const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
      if (!pedidoRow) return fail(res, 404, "Pedido no encontrado.");
      const pedido = mapPedidoDbRowToModel(pedidoRow);
      if (!canManageComercio(actor, pedido.comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      await query("UPDATE pedidos SET estado = 'rechazado', rechazado = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [pedidoId]);
      return ok(res, { pedidoId, estado: "rechazado" });
    }

    return fail(res, 400, "Accion no soportada.");
  } catch (error) {
    return fail(res, 500, "No se pudo ejecutar la accion segura.", error?.message || error);
  }
});

app.post("/api/mercadopago", async (req, res) => {
  try {
    const action = String(req.body?.action || "create_checkout");
    const payload = req.body?.payload || {};
    if (action === "check_config") {
      const comercioId = Number(payload.comercioId || 0);
      if (comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      const cfg = await fetchMercadoPagoConfig(comercioId);
      return ok(res, cfg);
    }
    if (action === "create_checkout") {
      const result = await handleCreateCheckout(payload, req);
      if (result.error) return fail(res, result.status || 400, result.error, result.details || null);
      return ok(res, result.data);
    }
    return fail(res, 400, "Accion no soportada.");
  } catch (error) {
    return fail(res, 500, "Error en Mercado Pago.", error?.message || error);
  }
});

app.all("/api/mercadopago/webhook", async (req, res) => {
  try {
    const comercioId = toNumber(req.query.comercio_id, 0);
    const body = req.method === "POST" ? (req.body || {}) : {};
    const bodyType = String(body?.type || body?.topic || "").toLowerCase().trim();
    const urlType = String(req.query.type || req.query.topic || "").toLowerCase().trim();
    const topic = bodyType || urlType;
    if (!String(topic).includes("payment")) return ok(res, { ignored: true, reason: "topic_not_payment" });
    if (comercioId <= 0) return ok(res, { ignored: true, reason: "missing_comercio_id" });
    const paymentId = toNumber(body?.data?.id || body?.id || req.query.id || req.query["data.id"], 0);
    if (paymentId <= 0) return ok(res, { ignored: true, reason: "missing_payment_id" });

    const cfg = await fetchMercadoPagoConfig(comercioId);
    if (!cfg.accessToken) return ok(res, { ignored: true, reason: "missing_access_token" });

    const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, { headers: { Authorization: `Bearer ${cfg.accessToken}` } });
    const paymentData = await paymentRes.json().catch(() => ({}));
    if (!paymentRes.ok) return fail(res, 500, "No se pudo obtener payment en Mercado Pago.", paymentData);

    const payment = paymentData || {};
    const pedidoId = toNumber(payment.external_reference || payment?.metadata?.pedido_id, 0);
    if (pedidoId <= 0) return ok(res, { ignored: true, reason: "missing_pedido_id" });
    const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1", [pedidoId, comercioId]);
    if (!pedidoRow) return ok(res, { ignored: true, reason: "pedido_not_found" });
    const pedido = mapPedidoDbRowToModel(pedidoRow);
    const pagoActualizado = {
      ...(pedido.pago || {}),
      estado: normalizePaymentState(payment.status),
      mpPaymentId: paymentId,
      mpPaymentStatus: String(payment.status || ""),
      mpStatusDetail: String(payment.status_detail || ""),
      mpApprovedAt: payment.date_approved || null,
      mpUpdatedAt: new Date().toISOString(),
    };
    await query("UPDATE pedidos SET pago_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND comercio_id = ?", [JSON.stringify(pagoActualizado), pedidoId, comercioId]);
    return ok(res, { pedidoId, comercioId, paymentId, estadoPago: pagoActualizado.estado });
  } catch (error) {
    return fail(res, 500, "Error en webhook de Mercado Pago.", error?.message || error);
  }
});

app.post("/api/push-dispatch", async (req, res) => {
  try {
    const comercioId = Number(req.body?.comercioId || 0);
    const pedidoId = Number(req.body?.pedidoId || 0);
    if (comercioId <= 0 || pedidoId <= 0) return fail(res, 400, "comercioId/pedidoId invalidos.");
    const result = await handlePushDispatch(comercioId, pedidoId);
    if (result.error) return fail(res, result.status || 400, result.error, result.details || null);
    return ok(res, result.data);
  } catch (error) {
    return fail(res, 500, "No se pudo enviar push.", error?.message || error);
  }
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(config.port, config.host, () => {
  console.log(`Hostinger API lista en http://${config.host}:${config.port}`);
});

