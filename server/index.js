import { getItemUnidadesActivas } from "../src/lib/menuPricing.js";
import { commerceCurrency } from '../src/lib/commerceCurrency.js';
import { OrderValidationError, resolveIngredients, publicInput, publicOrder, acceptPayment } from './lib/orderPolicy.js';
import fs from "node:fs";
import { commerceZone } from '../src/lib/commerceTime.js';
import { isAbiertoAhora } from '../src/lib/itemAvailability.js';
import path from "node:path";
import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import webpush from "web-push";
import { fileURLToPath } from "node:url";
import { config, hasMysqlConfig } from "./lib/config.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "./lib/mailer.js";
import { query, queryOne, transaction } from "./lib/mysql.js";
import { mergeMesasChanges } from "../src/lib/mesasConcurrency.js";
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
  normalizeText,
  parseJson,
  randomHex,
  renderCommerceMenuHtml,
  sha256Hex,
  toLowerTrim,
  toNumber,
} from "./lib/utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, "..", "dist");
const app = express();
const publicRegistrationAttempts = new Map();
const accountEmailAttempts = new Map();
let accountSecurityTableReadyPromise = null;
let auditLogTableReadyPromise = null;
let comerciosTableReadyPromise = null;

async function ensureComerciosTableReady() {
  if (!dbReady()) return;
  if (!comerciosTableReadyPromise) {
    comerciosTableReadyPromise = (async () => {
      try {
        await query("ALTER TABLE comercios MODIFY COLUMN logo_url LONGTEXT NULL");
      } catch {
        // Silently ignore if already migrated or error
      }
    })();
  }
  return comerciosTableReadyPromise;
}
// Feature global de salon; cada comercio conserva ademas su propio interruptor.
const MESAS_FEATURE_ENABLED = true;
const DEFAULT_SUBSCRIPTION_PLANS = Object.freeze({
  pedidos: { id: "pedidos", amount: 25000, mesasHabilitadas: false },
  pedidos_mesas: { id: "pedidos_mesas", amount: 50000, mesasHabilitadas: true },
});
const RESERVED_COMERCIO_SLUGS = new Set([
  "api", "crear-comercio", "delivery", "login", "menu", "menu-digital", "menu-online", "mesas", "mozo", "mozos", "panel", "recuperar-cuenta", "restablecer-contrasena", "seguimiento", "suscripcion-exitosa", "verificar-email",
]);

function normalizeSubscriptionPlanId(value) {
  return String(value || "").trim().toLowerCase() === "pedidos_mesas" ? "pedidos_mesas" : "pedidos";
}

async function getSubscriptionPlans() {
  const plans = Object.fromEntries(Object.entries(DEFAULT_SUBSCRIPTION_PLANS).map(([id, plan]) => [id, { ...plan }]));
  if (!dbReady()) return plans;
  try {
    const rows = await query("SELECT plan_id, amount, currency FROM subscription_plan_settings WHERE plan_id IN ('pedidos', 'pedidos_mesas')");
    for (const row of rows) {
      const id = normalizeSubscriptionPlanId(row?.plan_id);
      plans[id] = {
        ...plans[id],
        amount: Math.max(0, Number(row?.amount ?? plans[id].amount)),
        currency: String(row?.currency || "ARS").trim().toUpperCase() || "ARS",
      };
    }
  } catch (error) {
    if (error?.code !== "ER_NO_SUCH_TABLE") throw error;
  }
  return plans;
}

async function getSubscriptionPlan(value) {
  const plans = await getSubscriptionPlans();
  return plans[normalizeSubscriptionPlanId(value)];
}

app.set("trust proxy", 1);
app.use((req, res, next) => {
  const canonicalHost = "pedidosimple.online";
  const host = String(req.headers.host || "").split(":")[0].toLowerCase();
  const forwardedProtocol = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const isDomainRequest = host === canonicalHost || host === `www.${canonicalHost}`;
  const shouldCanonicalize = host === `www.${canonicalHost}` || (isDomainRequest && forwardedProtocol === "http");
  if (shouldCanonicalize) return res.redirect(301, `https://${canonicalHost}${req.originalUrl || "/"}`);
  return next();
});

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: "12mb" }));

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
  return { ...comercio, contacto, subscription: getSubscriptionSnapshot(comercio) };
}

function sanitizePublicComercioForResponse(comercio) {
  const safeComercio = sanitizeComercioForResponse(comercio);
  if (!safeComercio || typeof safeComercio !== "object") return safeComercio;
  const contacto = { ...(safeComercio.contacto || {}) };
  const cupones = Array.isArray(contacto.cupones) ? contacto.cupones : [];
  // El menú solo necesita saber si puede mostrar el campo. Los códigos y las
  // campañas pausadas quedan del lado del servidor.
  contacto.cuponesHabilitados = cupones.some((cupon) => cupon?.activo !== false && isValidCuponCode(cupon?.codigo));
  delete contacto.cupones;
  delete contacto.registroEmail;
  delete contacto.emailVerificationRequired;
  delete contacto.emailVerifiedAt;
  return { ...safeComercio, contacto };
}

const SUBSCRIPTION_STATUSES = new Set(["trial", "active", "past_due", "suspended", "cancelled"]);

function normalizeSubscriptionStatus(value, fallback = "active") {
  const status = String(value || "").trim().toLowerCase();
  return SUBSCRIPTION_STATUSES.has(status) ? status : fallback;
}

function toValidDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getSubscriptionSnapshot(comercio) {
  const rawStatus = normalizeSubscriptionStatus(comercio?.subscriptionStatus, "active");
  const trialEndsAt = toValidDate(comercio?.trialEndsAt);
  const paidUntil = toValidDate(comercio?.paidUntil);
  const now = new Date();
  let status = rawStatus;
  if (status === "trial" && (!trialEndsAt || trialEndsAt <= now)) status = "suspended";
  if (status === "active" && paidUntil && paidUntil <= now) status = "past_due";
  const expiresAt = rawStatus === "trial" ? trialEndsAt : (rawStatus === "active" ? paidUntil : null);
  const millisecondsRemaining = expiresAt ? expiresAt.getTime() - now.getTime() : null;
  const daysRemaining = millisecondsRemaining === null ? null : Math.ceil(millisecondsRemaining / (24 * 60 * 60 * 1000));
  return {
    status,
    rawStatus,
    trialEndsAt: trialEndsAt?.toISOString() || null,
    paidUntil: paidUntil?.toISOString() || null,
    expiresAt: expiresAt?.toISOString() || null,
    expiresWith: rawStatus === "trial" ? "trial" : (rawStatus === "active" && paidUntil ? "plan" : null),
    daysRemaining,
    isExpiringSoon: status === rawStatus && daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 3,
    canReceiveOrders: status === "trial" || status === "active",
  };
}

function formatMysqlDate(value) {
  const date = toValidDate(value);
  if (!date) return null;
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function addOneMonth(value) {
  const date = toValidDate(value) || new Date();
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  const lastDayOfTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  return date;
}

function getSubscriptionExternalReference(comercioId) {
  return `pedidosimple-subscription:${Number(comercioId)}`;
}

function publicComercioSlug(value) {
  const slug = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return RESERVED_COMERCIO_SLUGS.has(slug) ? `${slug}-comercio` : slug;
}

function publicComercioSiglas(nombre) {
  const initials = String(nombre || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return initials || "PC";
}

function canAttemptPublicRegistration(ip) {
  const key = String(ip || "unknown");
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const attempts = (publicRegistrationAttempts.get(key) || []).filter((at) => now - at < windowMs);
  if (attempts.length >= 5) {
    publicRegistrationAttempts.set(key, attempts);
    return false;
  }
  attempts.push(now);
  publicRegistrationAttempts.set(key, attempts);
  return true;
}

function mapSubscriptionPaymentRow(row) {
  return {
    id: Number(row?.id || 0),
    comercioId: Number(row?.comercio_id || 0),
    amount: Number(row?.amount || 0),
    currency: row?.currency || "ARS",
    paymentMethod: row?.payment_method || "",
    status: row?.status || "confirmed",
    periodFrom: toValidDate(row?.period_from)?.toISOString() || null,
    periodUntil: toValidDate(row?.period_until)?.toISOString() || null,
    paidAt: toValidDate(row?.paid_at)?.toISOString() || null,
    reference: row?.reference || "",
    notes: row?.notes || "",
    createdBy: row?.created_by || "",
    createdAt: toValidDate(row?.created_at)?.toISOString() || null,
  };
}

const GLOBAL_ANNOUNCEMENT_TONES = new Set(["info", "warning", "error"]);

function mapGlobalAnnouncementRow(row) {
  const expiresAt = toValidDate(row?.expires_at);
  return {
    id: Number(row?.id || 0),
    message: String(row?.message || ""),
    tone: GLOBAL_ANNOUNCEMENT_TONES.has(String(row?.tone || "").toLowerCase())
      ? String(row.tone).toLowerCase()
      : "info",
    active: Boolean(Number(row?.active)),
    expiresAt: expiresAt?.toISOString() || null,
    expired: Boolean(expiresAt && expiresAt <= new Date()),
    createdBy: String(row?.created_by || ""),
    createdAt: toValidDate(row?.created_at)?.toISOString() || null,
    updatedAt: toValidDate(row?.updated_at)?.toISOString() || null,
  };
}

function normalizeGlobalAnnouncement(input = {}) {
  const message = String(input?.message || "").trim().replace(/\s+/g, " ");
  if (!message) return { error: "Escribe el mensaje que verán los comercios y sus clientes." };
  if (message.length > 500) return { error: "El mensaje puede tener hasta 500 caracteres." };
  const rawDurationHours = input?.durationHours;
  const durationHours = rawDurationHours === undefined || rawDurationHours === null || rawDurationHours === ""
    ? null
    : Number(rawDurationHours);
  if (durationHours !== null && (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 720 || !Number.isInteger(durationHours))) {
    return { error: "La duracion debe ser una cantidad entera entre 1 y 720 horas." };
  }
  const requestedTone = String(input?.tone || "info").toLowerCase();
  return {
    message,
    tone: GLOBAL_ANNOUNCEMENT_TONES.has(requestedTone) ? requestedTone : "info",
    active: input?.active !== false,
    durationHours,
  };
}

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DIAS_RANGO = {
  "lunes a jueves": [1, 2, 3, 4],
  "lunes a viernes": [1, 2, 3, 4, 5],
  "lunes a sabado": [1, 2, 3, 4, 5, 6],
  "lunes a sabados": [1, 2, 3, 4, 5, 6],
  "lunes a domingo": [0, 1, 2, 3, 4, 5, 6],
  "martes a domingo": [2, 3, 4, 5, 6, 0],
  "martes a sabado": [2, 3, 4, 5, 6],
  "miercoles a domingo": [3, 4, 5, 6, 0],
  "jueves a domingo": [4, 5, 6, 0],
  "viernes a domingo": [5, 6, 0],
  "viernes y sabado": [5, 6],
  "viernes y sabados": [5, 6],
  "sabados y domingos": [6, 0],
  "fines de semana": [6, 0],
  "todos los dias": [0, 1, 2, 3, 4, 5, 6],
};

function sanitizeHorarios(horarios) {
  if (!Array.isArray(horarios)) return [];
  return horarios
    .map((h) => ({ dia: String(h?.dia || "").trim(), hora: String(h?.hora || "").trim() }))
    .filter((h) => h.dia && h.hora);
}

function parseHorario(value) {
  const raw = String(value || "").trim();
  const normalized = normalizeText(raw);
  if (!raw || normalized === "cerrado" || normalized === "closed") return null;
  if (["24 horas", "24 hs", "24hs", "24h", "24/7"].includes(normalized)) return { open: 0, close: 1440 };
  const matches = [...normalized.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(?:hs?|h)?/g)];
  if (matches.length < 2) return null;
  const h1 = Number(matches[0][1]);
  const m1 = Number(matches[0][2] || "0");
  const h2 = Number(matches[1][1]);
  const m2 = Number(matches[1][2] || "0");
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return null;
  if (h1 < 0 || h1 > 23 || h2 < 0 || h2 > 23 || m1 < 0 || m1 > 59 || m2 < 0 || m2 > 59) return null;
  return { open: h1 * 60 + m1, close: h2 * 60 + m2 };
}

function isMinutesWithinRange(mins, open, close) {
  return close < open ? mins >= open || mins < close : mins >= open && mins < close;
}



function isRetiroTipo(value) {
  return normalizeText(value).includes("retiro");
}

function getForzarAperturaModo(comercio) {
  const raw = String(comercio?.forzarAperturaModo || "").trim().toLowerCase();
  if (raw === "solo_retiro" || raw === "solo_delivery" || raw === "ambos") return raw;
  return comercio?.forzarAperturaSoloRetiro ? "solo_retiro" : "ambos";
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

function roundMoney(value) {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount * 100) / 100;
}

function normalizeTrackingToken(value) {
  const token = String(value || "").trim();
  return token || null;
}

function normalizePedidoCalificacion(value) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
  return parsed;
}

function generateTrackingToken() {
  return randomHex(18);
}

async function ensurePedidoTrackingToken(pedidoId, currentToken = null) {
  const normalized = normalizeTrackingToken(currentToken);
  if (normalized) return normalized;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateTrackingToken();
    try {
      await query(
        "UPDATE pedidos SET tracking_token = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND (tracking_token IS NULL OR tracking_token = '')",
        [candidate, pedidoId],
      );
      const row = await queryOne("SELECT tracking_token FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
      const saved = normalizeTrackingToken(row?.tracking_token);
      if (saved) return saved;
    } catch (error) {
      if (String(error?.code || "") !== "ER_DUP_ENTRY") throw error;
    }
  }
  throw new Error("No se pudo generar tracking token unico.");
}

async function mapPedidoRowWithTracking(row) {
  if (!row) return null;
  const trackingToken = await ensurePedidoTrackingToken(row.id, row.tracking_token);
  return mapPedidoDbRowToModel({ ...row, tracking_token: trackingToken });
}

async function mapPedidoRowsWithTracking(rows = []) {
  const pedidos = [];
  for (const row of rows || []) {
    const pedido = await mapPedidoRowWithTracking(row);
    if (pedido) pedidos.push(pedido);
  }
  return pedidos;
}



function getMenuItemPrecioBase(item = {}, unidadId = null) {
  const unidades = getItemUnidadesActivas(item);
  if (unidadId != null) {
    const matched = unidades.find((unidad) => Number(unidad.id) === Number(unidadId));
    if (matched?.precio > 0) return matched.precio;
  }
  if (unidades.length > 0) return roundMoney(unidades[0].precio);
  return roundMoney(item?.precio);
}

function normalizeEscalasVolumen(escalas = []) {
  if (!Array.isArray(escalas)) return [];
  const unique = new Map();
  escalas.forEach((escala) => {
    const desde = Math.floor(toNumber(escala?.desde, 0));
    const precioPorUnidad = roundMoney(escala?.precioPorUnidad);
    const precioTotal = roundMoney(escala?.precioTotal);
    if (desde <= 0) return;
    if (precioPorUnidad <= 0 && precioTotal <= 0) return;
    const normalized = {
      desde,
      ...(precioPorUnidad > 0 ? { precioPorUnidad } : {}),
      ...(precioTotal > 0 ? { precioTotal } : {}),
    };
    const key = `${normalized.desde}|${normalized.precioPorUnidad || ""}|${normalized.precioTotal || ""}`;
    if (!unique.has(key)) unique.set(key, normalized);
  });
  return Array.from(unique.values()).sort((a, b) => b.desde - a.desde);
}

function getEscalaCostoCombo(escala = {}) {
  const precioTotal = roundMoney(escala?.precioTotal);
  if (precioTotal > 0) return precioTotal;
  const precioPorUnidad = roundMoney(escala?.precioPorUnidad);
  const desde = Math.floor(toNumber(escala?.desde, 0));
  if (precioPorUnidad <= 0 || desde <= 0) return 0;
  return roundMoney(precioPorUnidad * desde);
}

function inferGrupoCantidadDesdeNombre(nombre = "") {
  const texto = normalizeText(nombre);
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
}

function getCantidadGrupoPorPayload(item = {}) {
  const explicit = Math.floor(toNumber(item?.grupoCantidad ?? item?.unidad?.grupoCantidad ?? item?.unidad?.cantidad, 0));
  if (explicit > 0) return explicit;
  return inferGrupoCantidadDesdeNombre(item?.unidad?.nombre || item?.nombre || "");
}

function expandirComponentesGrupo(items = []) {
  const componentes = [];
  items.forEach((item) => {
    const costo = roundMoney(item?.precio);
    const cantidadLineas = Math.max(0, Math.floor(toNumber(item?.qty, 0)));
    const unidadesGrupo = getCantidadGrupoPorPayload(item);
    if (costo <= 0 || cantidadLineas <= 0 || unidadesGrupo <= 0) return;
    for (let i = 0; i < cantidadLineas; i += 1) {
      componentes.push({ unidades: unidadesGrupo, costo });
    }
  });
  return componentes;
}

function calcularTotalGrupoConEscalaPorUnidad(items = [], escalas = []) {
  const totalUnidades = items.reduce((acc, item) => acc + (getCantidadGrupoPorPayload(item) * Math.max(0, Math.floor(toNumber(item?.qty, 0)))), 0);
  const escalaAplicable = escalas.find((escala) => totalUnidades >= escala.desde && roundMoney(escala.precioPorUnidad) > 0);
  if (!escalaAplicable) return roundMoney(items.reduce((acc, item) => acc + (roundMoney(item?.precio) * Math.max(0, Math.floor(toNumber(item?.qty, 0)))), 0));
  return roundMoney(totalUnidades * roundMoney(escalaAplicable.precioPorUnidad));
}

function calcularTotalGrupoConCombos(items = [], escalas = []) {
  const componentes = expandirComponentesGrupo(items);
  if (componentes.length === 0) return 0;
  const packs = escalas
    .map((escala) => ({ size: Math.floor(toNumber(escala?.desde, 0)), cost: getEscalaCostoCombo(escala) }))
    .filter((pack) => pack.size > 0 && pack.cost > 0);
  const totalUnidades = componentes.reduce((acc, componente) => acc + componente.unidades, 0);
  const baseTotal = roundMoney(componentes.reduce((acc, componente) => acc + componente.costo, 0));
  if (packs.length === 0 || totalUnidades <= 0) return baseTotal;
  const INF = Number.POSITIVE_INFINITY;
  const maxCostoBase = Array(totalUnidades + 1).fill(-INF);
  maxCostoBase[0] = 0;
  componentes.forEach((componente) => {
    for (let cubiertas = totalUnidades; cubiertas >= componente.unidades; cubiertas -= 1) {
      if (!Number.isFinite(maxCostoBase[cubiertas - componente.unidades])) continue;
      maxCostoBase[cubiertas] = Math.max(
        maxCostoBase[cubiertas],
        roundMoney(maxCostoBase[cubiertas - componente.unidades] + componente.costo),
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
        roundMoney(minCostoCombo[cubiertas - pack.size] + pack.cost),
      );
    });
  }
  let best = baseTotal;
  for (let covered = 1; covered <= totalUnidades; covered += 1) {
    if (!Number.isFinite(maxCostoBase[covered]) || !Number.isFinite(minCostoCombo[covered])) continue;
    const candidate = roundMoney(baseTotal - maxCostoBase[covered] + minCostoCombo[covered]);
    if (candidate < best) best = candidate;
  }
  return best;
}

function calcularTotalGrupo(items = []) {
  const escalas = normalizeEscalasVolumen(items.flatMap((item) => item?.escalaVolumen || []));
  if (escalas.length === 0) {
    return roundMoney(items.reduce((acc, item) => acc + (roundMoney(item?.precio) * Math.max(0, Math.floor(toNumber(item?.qty, 0)))), 0));
  }
  const usaCombos = escalas.some((escala) => roundMoney(escala?.precioTotal) > 0);
  return usaCombos
    ? calcularTotalGrupoConCombos(items, escalas)
    : calcularTotalGrupoConEscalaPorUnidad(items, escalas);
}

function sanitizeManualPedidoItemForPersist(rawItem = {}, index = 0) {
  const qty = Math.max(1, Math.floor(toNumber(rawItem?.qty, 1)));
  const precioBase = roundMoney(rawItem?.precioBase);
  const precioExtras = roundMoney(rawItem?.precioExtras);
  const precio = roundMoney(rawItem?.precio || (precioBase + precioExtras));
  const nombre = String(rawItem?.nombre || `Item ${index + 1}`).trim();
  if (!nombre) {
    throw new OrderValidationError(`El item #${index + 1} no tiene nombre valido.`);
  }
  if (!Number.isFinite(precio) || precio <= 0) {
    throw new OrderValidationError(`El item "${nombre}" no tiene precio valido.`);
  }
  const itemId = Number(rawItem?.itemId || 0);
  return {
    itemId: Number.isFinite(itemId) && itemId > 0 ? itemId : null,
    nombre,
    disponibleParaDelivery: rawItem?.disponibleParaDelivery !== false,
    qty,
    precio,
    precioBase: precioBase > 0 ? precioBase : precio,
    precioExtras,
    esTemporario: rawItem?.esTemporario === true || !(Number.isFinite(itemId) && itemId > 0),
    ingredientes: Array.isArray(rawItem?.ingredientes) ? rawItem.ingredientes : [],
    ingredientesQuitados: Array.isArray(rawItem?.ingredientesQuitados) ? rawItem.ingredientesQuitados : [],
    unidad: rawItem?.unidad && typeof rawItem.unidad === "object" ? rawItem.unidad : null,
    grupoCantidad: Math.max(1, Math.floor(toNumber(rawItem?.grupoCantidad, 1))),
    grupoVolumen: String(rawItem?.grupoVolumen || "").trim().toLowerCase() || null,
    escalaVolumen: normalizeEscalasVolumen(rawItem?.escalaVolumen || []),
  };
}

function sanitizePedidoItemsForPersist(items = [], comercio = null, options = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new OrderValidationError("Agregá al menos un producto.");
  }
  const allowManualItems = options?.allowManualItems === true;
  const menu = Array.isArray(comercio?.menu) ? comercio.menu : [];
  const nextItems = items.map((rawItem, index) => {
    const itemId = Number(rawItem?.itemId || 0);
    if (!Number.isFinite(itemId) || itemId <= 0) {
      if (allowManualItems) return sanitizeManualPedidoItemForPersist(rawItem, index);
      throw new OrderValidationError(`El item #${index + 1} no tiene itemId valido.`);
    }
    const menuItem = menu.find((entry) => Number(entry?.id) === itemId);
    if (!menuItem || menuItem.on === false) {
      if (allowManualItems) return sanitizeManualPedidoItemForPersist(rawItem, index);
      throw new OrderValidationError(`El item #${index + 1} no existe o no esta disponible.`);
    }
    if (!allowManualItems && menuItem.disponibleEnApp === false) {
      throw new OrderValidationError(`El item "${menuItem.nombre}" no esta disponible en el menu online.`);
    }
    const itemHorarios = sanitizeHorarios(menuItem?.horarios);
    if (!allowManualItems && itemHorarios.length > 0 && !isAbiertoAhora(itemHorarios, new Date(), commerceZone(comercio))) {
      throw new OrderValidationError(`El item "${menuItem.nombre}" no esta disponible en este horario.`);
    }
    const qty = Number(rawItem?.qty ?? 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new OrderValidationError("Cantidad inválida.");
    const unidadId = rawItem?.unidad?.id != null ? Number(rawItem.unidad.id) : null;
    const options = getItemUnidadesActivas(menuItem);
    if (!allowManualItems && ((unidadId == null && options.length > 1) ||
        (unidadId != null && !options.some(option => Number(option.id) === unidadId)))) {
      throw new OrderValidationError("Elegí una presentación disponible de " + menuItem.nombre);
    }
    const precioBase = getMenuItemPrecioBase(menuItem, unidadId);
    const ingredientesSeleccionados = Array.isArray(rawItem?.ingredientes) ? rawItem.ingredientes : [];
    const { selected: ingredientesNormalizados, removed: ingredientesQuitadosNormalizados } =
      resolveIngredients(menuItem, ingredientesSeleccionados, allowManualItems);
    const precioExtras = roundMoney(ingredientesNormalizados.reduce((acc, ingrediente) => acc + roundMoney(ingrediente?.extra), 0));
    const precio = roundMoney(precioBase + precioExtras);
    const unidades = getItemUnidadesActivas(menuItem);
    const unidad = unidadId != null
      ? (unidades.find((entry) => Number(entry.id) === unidadId) || null)
      : (unidades[0] || null);
    return {
      itemId,
      nombre: unidad ? `${menuItem.nombre} (${unidad.nombre})` : String(menuItem.nombre || rawItem?.nombre || `Item ${index + 1}`),
      disponibleParaDelivery: menuItem?.disponibleParaDelivery !== false,
      qty,
      precio,
      precioBase,
      precioExtras,
      ingredientes: ingredientesNormalizados,
      ingredientesQuitados: ingredientesQuitadosNormalizados,
      unidad: unidad
        ? {
            id: unidad.id,
            nombre: unidad.nombre,
            precio: unidad.precio,
            ...(unidad.grupoCantidad ? { grupoCantidad: unidad.grupoCantidad } : {}),
            ...(unidad.esMitad === true ? { esMitad: true } : {}),
          }
        : null,
      grupoCantidad: unidad?.grupoCantidad || getCantidadGrupoPorPayload({ unidad, nombre: menuItem?.nombre }),
      grupoVolumen: String(menuItem?.grupoVolumen || "").trim().toLowerCase() || null,
      escalaVolumen: normalizeEscalasVolumen(menuItem?.escalaVolumen || []),
    };
  });
  if (!allowManualItems && comercio.mitadItemRequerido) {
    const halves = nextItems.filter(({ unidad }) => unidad?.esMitad ||
      /(^media$|mitad|1\/2)/.test(normalizeText(unidad?.nombre || "")));
    if (halves.reduce((sum, item) => sum + item.qty, 0) % 2) {
      throw new OrderValidationError("Agregá otra mitad para completar el pedido.");
    }
  }
  const grupos = Object.create(null);
  const sinGrupo = [];
  nextItems.forEach((item) => {
    if (item.grupoVolumen) {
      if (!grupos[item.grupoVolumen]) grupos[item.grupoVolumen] = [];
      grupos[item.grupoVolumen].push(item);
      return;
    }
    sinGrupo.push(item);
  });
  let subtotal = roundMoney(sinGrupo.reduce((acc, item) => acc + (item.precio * item.qty), 0));
  for (const groupedItems of Object.values(grupos)) {
    subtotal = roundMoney(subtotal + calcularTotalGrupo(groupedItems));
  }
  return { items: nextItems, subtotal };
}

function normalizeCuponCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

const CUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

function isValidCuponCode(value) {
  return CUPON_CODE_PATTERN.test(normalizeCuponCode(value));
}

function getRequestedCuponCode(payload = {}) {
  return normalizeCuponCode(
    payload?.cupon?.codigo
    || payload?.cupon?.code
    || payload?.codigoCupon
    || payload?.pago?.cupon?.codigo
    || payload?.pago?.codigoCupon,
  );
}

function calcularDescuentoCupon(cupon = {}, subtotal = 0) {
  const base = roundMoney(subtotal);
  if (base <= 0) return 0;
  const tipo = normalizeText(cupon?.tipo) === "monto" ? "monto" : "porcentaje";
  const valor = roundMoney(cupon?.valor);
  if (valor <= 0) return 0;
  const descuento = tipo === "monto" ? valor : roundMoney(base * Math.min(100, valor) / 100);
  return Math.min(base, roundMoney(descuento));
}

async function cuponYaFueUsado(comercioId, codigo) {
  const row = await queryOne(
    "SELECT 1 FROM comercio_coupon_redemptions WHERE comercio_id = ? AND coupon_code = ? LIMIT 1",
    [Number(comercioId), normalizeCuponCode(codigo)],
  );
  return Boolean(row);
}

async function resolveCuponAplicado(payload = {}, comercio = null, subtotal = 0) {
  const codigo = getRequestedCuponCode(payload);
  if (!codigo) return null;
  if (!isValidCuponCode(codigo)) {
    throw new OrderValidationError("El código de cupón debe tener entre 3 y 32 caracteres: letras, números, guiones o guiones bajos.");
  }
  const cupones = Array.isArray(comercio?.contacto?.cupones) ? comercio.contacto.cupones : [];
  const cupon = cupones.find((entry) => normalizeCuponCode(entry?.codigo) === codigo);
  if (!cupon || cupon.activo === false) {
    throw new OrderValidationError("El cupon ingresado no esta disponible.");
  }
  const minimo = roundMoney(cupon?.minimo);
  if (minimo > 0 && roundMoney(subtotal) < minimo) {
    throw new OrderValidationError(`El cupon requiere una compra minima de $ ${minimo.toLocaleString("es-AR")}.`);
  }
  const descuento = calcularDescuentoCupon(cupon, subtotal);
  if (descuento <= 0) {
    throw new OrderValidationError("El cupon ingresado no genera descuento para este pedido.");
  }
  if (cupon?.usoUnico === true && await cuponYaFueUsado(comercio?.id, codigo)) {
    throw new OrderValidationError("Este cupon ya fue utilizado.");
  }
  return {
    codigo,
    tipo: normalizeText(cupon?.tipo) === "monto" ? "monto" : "porcentaje",
    valor: roundMoney(cupon?.valor),
    minimo,
    descuento,
    usoUnico: cupon?.usoUnico === true,
  };
}

async function sanitizePedidoPayloadForPersist(payload = {}, comercio = null) {
  const isManualPanelPedido = payload?.esPedidoManual === true || String(payload?.origenPedido || "").trim() === "manual_panel";
  if (!comercio || comercio.activo === false || comercio.softDeleted === true) {
    throw new OrderValidationError("El comercio no esta disponible para recibir pedidos.");
  }
  const horariosComercio = sanitizeHorarios(comercio?.contacto?.horarios || []);
  const forzarCierre = Boolean(comercio?.forzarCierre);
  const forzarApertura = Boolean(comercio?.forzarApertura);
  const forzarAperturaModo = getForzarAperturaModo(comercio);
  const comercioAbierto = !forzarCierre && (forzarApertura || horariosComercio.length === 0 || isAbiertoAhora(horariosComercio, new Date(), commerceZone(comercio)));
  if (!isManualPanelPedido && !comercioAbierto) {
    throw new OrderValidationError("El comercio esta cerrado en este momento.");
  }

  const { items, subtotal } = sanitizePedidoItemsForPersist(payload?.items || [], comercio, { allowManualItems: isManualPanelPedido });
  const envioPayload = payload?.envio && typeof payload.envio === "object" ? payload.envio : {};
  const envioId = Number(envioPayload?.id || 0);
  const envios = Array.isArray(comercio?.envios) ? comercio.envios : [];
  const envioConfig = envios.find((entry) => {
    if (envioId > 0 && Number(entry?.id) === envioId) return true;
    return normalizeText(entry?.tipo || "") === normalizeText(envioPayload?.tipo || "");
  });
  if ((!envioConfig || envioConfig.on === false) && !isManualPanelPedido) {
    throw new OrderValidationError("El tipo de envio seleccionado no esta disponible.");
  }
  const envioSource = envioConfig || envioPayload;
  const envioEsRetiro = isRetiroTipo(envioSource?.tipo || envioPayload?.tipo);
  if (!isManualPanelPedido && forzarApertura && forzarAperturaModo === "solo_retiro" && !envioEsRetiro) {
    throw new OrderValidationError("En este horario solo esta disponible el retiro en local.");
  }
  if (!isManualPanelPedido && forzarApertura && forzarAperturaModo === "solo_delivery" && envioEsRetiro) {
    throw new OrderValidationError("En este horario solo esta disponible el delivery.");
  }
  if (!isManualPanelPedido && !forzarApertura && comercio.deliverySuspendido && !envioEsRetiro) {
    throw new OrderValidationError("El delivery no esta disponible en este momento.");
  }
  const horariosEnvio = sanitizeHorarios(envioConfig?.horarios);
  if (!isManualPanelPedido && !forzarApertura && horariosEnvio.length > 0 && !isAbiertoAhora(horariosEnvio, new Date(), commerceZone(comercio))) {
    throw new OrderValidationError("El tipo de envio seleccionado no esta disponible en este horario.");
  }
  const envio = {
    ...envioSource,
    tipo: String(envioSource?.tipo || envioPayload?.tipo || "").trim(),
    costo: isManualPanelPedido ? roundMoney(envioPayload?.costo) : roundMoney(envioConfig?.costo),
  };
  if (isManualPanelPedido && !envioEsRetiro) {
    const direccionManual = String(payload?.cliente?.direccion || "").trim();
    if (!direccionManual || normalizeText(direccionManual) === normalizeText("Compra presencial")) {
      throw new OrderValidationError("Ingresá la dirección para el pedido con delivery.");
    }
  }
  if (!isManualPanelPedido && !envioEsRetiro && items.some((item) => item?.disponibleParaDelivery === false)) {
    throw new OrderValidationError("El pedido incluye productos solo para retiro en local.");
  }
  const pagoPayload = payload?.pago && typeof payload.pago === "object" ? payload.pago : {};
  const pagoId = Number(pagoPayload?.id || 0);
  const pagos = Array.isArray(comercio?.pagos) ? comercio.pagos : [];
  const pagoConfig = pagos.find((entry) => {
    if (pagoId > 0 && Number(entry?.id) === pagoId) return true;
    return normalizeText(entry?.metodo || "") === normalizeText(pagoPayload?.metodo || "");
  });
  if ((!pagoConfig || pagoConfig.on === false) && !isManualPanelPedido) {
    throw new OrderValidationError("El metodo de pago seleccionado no esta disponible.");
  }
  const pagoSource = pagoConfig || pagoPayload;
  const pagoMetodo = normalizeText(pagoSource?.metodo || pagoPayload?.metodo);
  if (!isManualPanelPedido && (pagoMetodo === "transferencia" || pagoMetodo.includes("transfer"))) {
    const transferencia = comercio?.contacto?.transferencia || {};
    if (!String(transferencia.alias || "").trim() && !String(transferencia.cbu || "").trim()) {
      throw new OrderValidationError("El comercio no tiene datos de transferencia configurados.");
    }
  }
  const cuponAplicado = isManualPanelPedido ? null : await resolveCuponAplicado(payload, comercio, subtotal);
  const descuento = roundMoney(cuponAplicado?.descuento);
  const totalBase = roundMoney(Math.max(0, subtotal - descuento) + roundMoney(envio?.costo));
  const transferenciaConfig = comercio?.contacto?.transferencia || {};
  const recargoPorcentaje = (!isManualPanelPedido && (pagoMetodo === "transferencia" || pagoMetodo.includes("transfer")))
    ? Math.min(100, Math.max(0, toNumber(transferenciaConfig.recargoPorcentaje, 0)))
    : 0;
  const recargoMonto = roundMoney(totalBase * recargoPorcentaje / 100);
  const transfer = pagoMetodo.includes("transfer");
  const mp = isMercadoPagoMethod(pagoMetodo);
  if (mp && commerceCurrency(comercio).code !== "ARS") throw new OrderValidationError("Mercado Pago requiere pesos argentinos.");
  const discountConfig = transfer ? transferenciaConfig : pagoMetodo === "efectivo" ? comercio.contacto?.efectivo : null;
  const descuentoPorcentaje = isManualPanelPedido ? 0 : Math.min(100, Math.max(0, toNumber(discountConfig?.descuentoPorcentaje, 0)));
  const descuentoMonto = roundMoney(totalBase * descuentoPorcentaje / 100);
  const total = roundMoney(Math.max(0, totalBase + recargoMonto - descuentoMonto));
  return {
    ...payload,
    items,
    envio,
    pago: {
      ...(isManualPanelPedido ? pagoPayload : {
        estado: mp ? "pendiente_acreditacion" : transfer ? "pendiente_comprobante" : "pendiente_entrega",
        ...(transfer ? { transferencia: transferenciaConfig, comprobanteWhatsapp: transferenciaConfig.whatsappComprobante } : {}),
        ...(pagoMetodo === "efectivo" ? { montoCon: pagoPayload.montoCon ?? null, cambio: Math.max(0, roundMoney(pagoPayload.montoCon) - total) } : {}),
        descuentoPorcentaje, descuentoMonto,
      }),
      ...(pagoSource?.id != null ? { id: pagoSource.id } : {}),
      metodo: pagoSource?.metodo || pagoPayload?.metodo,
      ...(recargoPorcentaje > 0 ? { recargoPorcentaje, recargoMonto } : {}),
      ...(cuponAplicado ? { cupon: cuponAplicado, descuentoCupon: descuento } : {}),
    },
    ...(cuponAplicado ? { cupon: cuponAplicado, descuentoCupon: descuento } : {}),
    total,
  };
}

function sanitizeExistingPedidoPayloadForPersist(payload = {}) {
  const cliente = payload?.cliente && typeof payload.cliente === "object" ? payload.cliente : {};
  const envio = payload?.envio && typeof payload.envio === "object" ? payload.envio : {};
  const pago = payload?.pago && typeof payload.pago === "object" ? payload.pago : {};
  return {
    ...payload,
    estado: String(payload?.estado || "pendiente").trim().toLowerCase().replace(/\s+/g, "_"),
    cliente,
    items: Array.isArray(payload?.items) ? payload.items : [],
    envio,
    pago,
    total: roundMoney(payload?.total),
  };
}

function parseLayoutJson(value) {
  const parsed = parseJsonSafe(value, []);
  if (Array.isArray(parsed)) {
    return { mesas: parsed, objetos: [], plano: null, sectores: null };
  }
  if (parsed && typeof parsed === "object") {
    return {
      mesas: Array.isArray(parsed.mesas) ? parsed.mesas : [],
      objetos: Array.isArray(parsed.objetos) ? parsed.objetos : [],
      plano: parsed.plano && typeof parsed.plano === "object" ? parsed.plano : null,
      sectores: Array.isArray(parsed.sectores) ? parsed.sectores : null,
    };
  }
  return { mesas: [], objetos: [], plano: null, sectores: null };
}

function canAttemptAccountEmail(ip, email, purpose) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const normalizedEmail = toLowerTrim(email);
  const keys = [`ip:${String(ip || "unknown")}:${purpose}`, `email:${sha256Hex(normalizedEmail)}:${purpose}`];
  const limits = [8, 4];
  for (let index = 0; index < keys.length; index += 1) {
    const attempts = (accountEmailAttempts.get(keys[index]) || []).filter((at) => now - at < windowMs);
    if (attempts.length >= limits[index]) {
      accountEmailAttempts.set(keys[index], attempts);
      return false;
    }
  }
  keys.forEach((key) => {
    const attempts = (accountEmailAttempts.get(key) || []).filter((at) => now - at < windowMs);
    attempts.push(now);
    accountEmailAttempts.set(key, attempts);
  });
  return true;
}

function isValidAccountEmail(value) {
  const email = toLowerTrim(value);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function ensureAccountSecurityTokensTable() {
  if (!accountSecurityTableReadyPromise) {
    accountSecurityTableReadyPromise = query(`CREATE TABLE IF NOT EXISTS account_security_tokens (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      purpose VARCHAR(32) NOT NULL,
      user_id VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL,
      token_hash CHAR(64) NOT NULL,
      expires_at DATETIME NOT NULL,
      used_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_account_security_tokens_hash (token_hash),
      KEY idx_account_security_tokens_user_purpose (user_id, purpose, used_at),
      KEY idx_account_security_tokens_expiry (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`).catch((error) => {
      accountSecurityTableReadyPromise = null;
      throw error;
    });
  }
  return accountSecurityTableReadyPromise;
}

async function ensureAuditLogTable() {
  if (!auditLogTableReadyPromise) {
    auditLogTableReadyPromise = query(`CREATE TABLE IF NOT EXISTS audit_log (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      comercio_id BIGINT NULL,
      actor_user_id VARCHAR(255) NULL,
      actor_role VARCHAR(32) NOT NULL DEFAULT 'system',
      actor_name VARCHAR(255) NOT NULL DEFAULT 'Sistema',
      action VARCHAR(64) NOT NULL,
      entity_type VARCHAR(64) NOT NULL,
      entity_id VARCHAR(255) NULL,
      summary VARCHAR(500) NOT NULL,
      before_json LONGTEXT NULL,
      after_json LONGTEXT NULL,
      reversible TINYINT(1) NOT NULL DEFAULT 0,
      restored_at DATETIME NULL,
      restored_by VARCHAR(255) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_audit_comercio_created (comercio_id, created_at),
      INDEX idx_audit_entity (entity_type, entity_id),
      INDEX idx_audit_reversible (reversible, restored_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`).catch((error) => {
      auditLogTableReadyPromise = null;
      throw error;
    });
  }
  return auditLogTableReadyPromise;
}

function jsonForAudit(value) {
  if (value == null) return null;
  try { return JSON.stringify(value); } catch { return null; }
}

async function recordAuditEvent({ actor = null, comercioId = null, action, entityType, entityId = null, summary, before = null, after = null, reversible = false }) {
  try {
    await ensureAuditLogTable();
    await query(
      `INSERT INTO audit_log (comercio_id,actor_user_id,actor_role,actor_name,action,entity_type,entity_id,summary,before_json,after_json,reversible)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        Number(comercioId || actor?.comercioId || 0) || null,
        actor?.id ? String(actor.id).slice(0, 255) : null,
        String(actor?.role || "system").slice(0, 32),
        String(actor?.nombre || actor?.usuario || (actor ? "Operador" : "Cliente")).slice(0, 255),
        String(action || "update").slice(0, 64),
        String(entityType || "unknown").slice(0, 64),
        entityId == null ? null : String(entityId).slice(0, 255),
        String(summary || "Actividad registrada").slice(0, 500),
        jsonForAudit(before),
        jsonForAudit(after),
        reversible ? 1 : 0,
      ],
    );
  } catch (error) {
    console.error("No se pudo registrar auditoria:", error?.message || error);
  }
}

function mapAuditLogRow(row) {
  return {
    id: Number(row?.id || 0),
    comercioId: Number(row?.comercio_id || 0) || null,
    actorUserId: row?.actor_user_id || null,
    actorRole: String(row?.actor_role || "system"),
    actorName: String(row?.actor_name || "Sistema"),
    action: String(row?.action || "update"),
    entityType: String(row?.entity_type || "unknown"),
    entityId: row?.entity_id == null ? null : String(row.entity_id),
    summary: String(row?.summary || "Actividad registrada"),
    before: parseJsonSafe(row?.before_json, null),
    after: parseJsonSafe(row?.after_json, null),
    reversible: Boolean(row?.reversible),
    restoredAt: row?.restored_at ? new Date(row.restored_at).toISOString() : null,
    restoredBy: row?.restored_by || null,
    createdAt: row?.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

async function findRecoverablePanelAccountByEmail(email) {
  const normalizedEmail = toLowerTrim(email);
  if (config.mail.adminRecoveryEmail && normalizedEmail === config.mail.adminRecoveryEmail) {
    const admin = await queryOne("SELECT user_id,role,comercio_id,nombre,usuario FROM panel_users WHERE role = 'superadmin' AND activo = 1 ORDER BY created_at ASC LIMIT 1");
    if (admin) return { ...admin, email: normalizedEmail, slug: "" };
  }
  return queryOne(
    `SELECT pu.user_id,pu.role,pu.comercio_id,pu.nombre,pu.usuario,c.slug,LOWER(JSON_UNQUOTE(JSON_EXTRACT(c.contacto_json, '$.registroEmail'))) AS email
     FROM panel_users pu
     INNER JOIN comercios c ON c.id = pu.comercio_id
     WHERE pu.role = 'comercio' AND pu.activo = 1 AND c.soft_deleted = 0
       AND JSON_VALID(c.contacto_json)
       AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(c.contacto_json, '$.registroEmail'))) = ?
     LIMIT 1`,
    [normalizedEmail],
  );
}

async function createAccountSecurityToken({ purpose, userId, email, ttlMinutes }) {
  await ensureAccountSecurityTokensTable();
  const token = randomHex(32);
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  await transaction(async (execute) => {
    await execute("UPDATE account_security_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND purpose = ? AND used_at IS NULL", [userId, purpose]);
    await execute(
      "INSERT INTO account_security_tokens (purpose,user_id,email,token_hash,expires_at) VALUES (?,?,?,?,?)",
      [purpose, userId, toLowerTrim(email), tokenHash, formatMysqlDate(expiresAt)],
    );
    await execute("DELETE FROM account_security_tokens WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)");
  });
  return token;
}

function getPublicAppBaseUrl(req = null) {
  if (config.appBaseUrl) return normalizeBaseUrl(config.appBaseUrl);
  if (req) {
    const proto = String(req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
    const host = String(req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
    if (host) return `${proto}://${host}`;
  }
  return "https://pedidosimple.online";
}

async function queuePasswordResetEmail(account) {
  const token = await createAccountSecurityToken({
    purpose: "password_reset",
    userId: account.user_id,
    email: account.email,
    ttlMinutes: config.mail.resetTtlMinutes,
  });
  const resetUrl = `${getPublicAppBaseUrl()}/restablecer-contrasena?token=${encodeURIComponent(token)}`;
  await sendPasswordResetEmail({
    to: account.email,
    displayName: account.nombre,
    resetUrl,
    expiresMinutes: config.mail.resetTtlMinutes,
  });
}

async function queueVerificationEmail(account) {
  const token = await createAccountSecurityToken({
    purpose: "email_verification",
    userId: account.user_id,
    email: account.email,
    ttlMinutes: config.mail.verificationTtlMinutes,
  });
  const verificationUrl = `${getPublicAppBaseUrl()}/verificar-email?token=${encodeURIComponent(token)}`;
  await sendVerificationEmail({
    to: account.email,
    displayName: account.nombre,
    verificationUrl,
    expiresMinutes: config.mail.verificationTtlMinutes,
  });
}

function serializeLayoutJson(state) {
  return JSON.stringify({
    mesas: Array.isArray(state?.mesas) ? state.mesas : [],
    objetos: Array.isArray(state?.objetos) ? state.objetos : [],
    plano: state?.plano && typeof state.plano === "object" ? state.plano : normalizePlanoConfig(),
    sectores: Array.isArray(state?.sectores) ? state.sectores : [],
  });
}

function normalizeMesaSectorId(value, fallback = "sector") {
  const id = String(value || "").trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return id || fallback;
}

function normalizeMesaSectores(input, mesas = [], objetos = [], fallbackPlano = null) {
  const legacyPlano = normalizePlanoConfig(fallbackPlano);
  const defaults = [
    { id: "salon", label: "Salón" },
    { id: "vereda", label: "Vereda" },
    { id: "patio", label: "Patio" },
    { id: "planta_alta", label: "Planta alta" },
  ];
  const source = Array.isArray(input) ? input : defaults;
  const result = [];
  const used = new Set();
  const append = (entry, index = 0) => {
    const label = String(typeof entry === "string" ? entry : entry?.label || `Sector ${index + 1}`).trim().slice(0, 48);
    if (!label) return;
    const baseId = normalizeMesaSectorId(typeof entry === "string" ? entry : entry?.id || label, `sector_${index + 1}`);
    let id = baseId;
    let suffix = 2;
    while (used.has(id)) id = `${baseId}_${suffix++}`.slice(0, 40);
    used.add(id);
    result.push({ id, label, plano: normalizePlanoConfig(typeof entry === "string" ? legacyPlano : (entry?.plano || legacyPlano)) });
  };
  source.slice(0, 30).forEach(append);
  [...mesas, ...objetos].forEach((entry) => {
    const id = normalizeMesaSectorId(entry?.sectorSalon || "salon", "salon");
    if (used.has(id) || result.length >= 30) return;
    const known = defaults.find((sector) => sector.id === id);
    append({ id, label: known?.label || String(entry?.sectorSalon || id).replace(/_/g, " ") }, result.length);
  });
  if (!result.length) append(defaults[0]);
  return result;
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
  const fecha = String(reserva?.fecha || "").trim().slice(0, 10);
  const hora = String(reserva?.hora || "").trim();
  const notas = String(reserva?.notas || "").trim();
  const personas = Math.max(0, Math.floor(toNumber(reserva?.personas, 0)));
  const estado = ["pendiente", "confirmada", "presente", "cancelada"].includes(String(reserva?.estado || ""))
    ? String(reserva.estado)
    : "pendiente";
  if (!nombre && !telefono && !fecha && !hora && !notas && personas <= 0) return null;
  return { nombre, telefono, fecha, hora, notas, personas, estado };
}

function normalizeMesaActividad(input = []) {
  return (Array.isArray(input) ? input : []).map((entry) => ({
    id: String(entry?.id || "").slice(0, 80),
    tipo: String(entry?.tipo || "cambio").slice(0, 48),
    detalle: String(entry?.detalle || "").slice(0, 240),
    usuario: String(entry?.usuario || "").slice(0, 120),
    fecha: String(entry?.fecha || new Date().toISOString()),
  })).filter((entry) => entry.detalle).slice(-300);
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
  const ingredientesQuitadosInput = Array.isArray(item?.ingredientesQuitados) ? item.ingredientesQuitados : [];
  const ingredientesQuitados = ingredientesQuitadosInput
    .map((ingrediente, ingrIdx) => {
      const ingrNombre = String(ingrediente?.nombre || "").trim();
      if (!ingrNombre) return null;
      const ingrId = toNumber(ingrediente?.id, ingrIdx + 1);
      return {
        id: Number.isFinite(ingrId) && ingrId > 0 ? ingrId : ingrIdx + 1,
        nombre: ingrNombre,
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
    sector: String(item?.sector || (item?.esTemporario ? "otros" : "cocina")).trim().slice(0, 32),
    ingredientes,
    ingredientesQuitados,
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
  const objetosInput = Array.isArray(input?.objetos)
    ? input.objetos
    : Array.isArray(input?.objetosPlano)
      ? input.objetosPlano
      : [];
  const sectores = normalizeMesaSectores(input?.sectores, mesasInput, objetosInput, plano);
  const sectorIds = new Set(sectores.map((sector) => sector.id));
  const fallbackSectorId = sectores[0]?.id || "salon";
  const sectorPlanoById = new Map(sectores.map((sector) => [sector.id, normalizePlanoConfig(sector.plano || plano)]));
  const resolveSectorId = (value) => {
    const id = normalizeMesaSectorId(value || fallbackSectorId, fallbackSectorId);
    return sectorIds.has(id) ? id : fallbackSectorId;
  };
  const usedMesaNumbers = new Set();
  const mesas = mesasInput
    .map((mesa, idx) => {
      const id = toNumber(mesa?.id, idx + 1);
      if (!Number.isFinite(id) || id <= 0) return null;
      let numero = String(mesa?.numero || id).trim() || String(id);
      if (usedMesaNumbers.has(numero.toLowerCase())) {
        let candidate = 1;
        while (usedMesaNumbers.has(String(candidate))) candidate += 1;
        numero = String(candidate);
      }
      usedMesaNumbers.add(numero.toLowerCase());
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
      const sectorSalon = resolveSectorId(mesa?.sectorSalon);
      const sectorPlano = sectorPlanoById.get(sectorSalon) || plano;
      const size = getMesaServerVisualSize({ forma, sillas, largoFactor, rotacion });
      const maxX = Math.max(PLANO_PADDING, sectorPlano.width - size.width - PLANO_PADDING);
      const maxY = Math.max(PLANO_PADDING, sectorPlano.height - size.height - PLANO_PADDING);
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
        sectorSalon,
        reserva: normalizeMesaReserva(mesa?.reserva),
        bloqueo: normalizeMesaLock(mesa?.bloqueo),
      };
    })
    .filter(Boolean)
    .slice(0, 500);

  const objetos = objetosInput
    .map((objeto, idx) => {
      const rawId = String(objeto?.id || "").trim();
      const id = rawId || `obj-${idx + 1}`;
      const tipo = ALLOWED_PLANO_OBJECT_TYPES.has(String(objeto?.tipo || ""))
        ? String(objeto.tipo)
        : "barra";
      const rotacionValue = Math.round(toNumber(objeto?.rotacion, 0));
      const rotacion = ALLOWED_PLANO_OBJECT_ROTATIONS.has(rotacionValue) ? rotacionValue : 0;
      const sectorSalon = resolveSectorId(objeto?.sectorSalon);
      const sectorPlano = sectorPlanoById.get(sectorSalon) || plano;
      const vertical = rotacion === 90 || rotacion === 270;
      const maxObjectWidth = Math.max(PLANO_OBJECT_MIN_SIZE, Math.min(PLANO_OBJECT_MAX_SIZE, (vertical ? sectorPlano.height : sectorPlano.width) - (PLANO_PADDING * 2)));
      const maxObjectHeight = Math.max(PLANO_OBJECT_MIN_SIZE, Math.min(PLANO_OBJECT_MAX_SIZE, (vertical ? sectorPlano.width : sectorPlano.height) - (PLANO_PADDING * 2)));
      const width = Math.min(
        maxObjectWidth,
        Math.max(PLANO_OBJECT_MIN_SIZE, Math.floor(toNumber(objeto?.width, 120))),
      );
      const height = Math.min(
        maxObjectHeight,
        Math.max(PLANO_OBJECT_MIN_SIZE, Math.floor(toNumber(objeto?.height, 60))),
      );
      const boundsWidth = vertical ? height : width;
      const boundsHeight = vertical ? width : height;
      const maxX = Math.max(PLANO_PADDING, sectorPlano.width - boundsWidth - PLANO_PADDING);
      const maxY = Math.max(PLANO_PADDING, sectorPlano.height - boundsHeight - PLANO_PADDING);
      const x = Math.min(maxX, Math.max(PLANO_PADDING, Math.floor(toNumber(objeto?.x, PLANO_PADDING))));
      const y = Math.min(maxY, Math.max(PLANO_PADDING, Math.floor(toNumber(objeto?.y, PLANO_PADDING))));
      const label = String(objeto?.label || "").trim().slice(0, 80);
      const orientacionTexto = objeto?.orientacionTexto === "vertical" ? "vertical" : "horizontal";
      return { id, tipo, label, x, y, width, height, rotacion, sectorSalon, orientacionTexto };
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
      actividad: normalizeMesaActividad(cuenta?.actividad),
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
        propina: Number(toNumber(entry?.propina, 0).toFixed(2)),
        pagos,
        cierreNota: String(entry?.cierreNota || ""),
        cobradoPor: String(entry?.cobradoPor || ""),
        cobradoPorUsuario: String(entry?.cobradoPorUsuario || ""),
        estadoCierre: String(entry?.estadoCierre || "cerrada"),
        cancelada: entry?.cancelada === true,
        canceladaPor: String(entry?.canceladaPor || ""),
        canceladaPorUsuario: String(entry?.canceladaPorUsuario || ""),
        totalOriginalCancelado: Number(toNumber(entry?.totalOriginalCancelado, 0).toFixed(2)),
        actividad: normalizeMesaActividad(entry?.actividad),
        reserva: normalizeMesaReserva(entry?.reserva),
        items,
        order: idx,
      };
    })
    .filter(Boolean)
    .slice(0, 5000)
    .sort((a, b) => new Date(b.cerradaEn).getTime() - new Date(a.cerradaEn).getTime())
    .map(({ order, ...entry }) => entry);

  return { mesas, cuentas, historial, objetos, plano, sectores };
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
  const sectores = Array.isArray(currentState?.sectores) ? currentState.sectores : normalizeMesaSectores(null, mesas, objetos);
  return { mesas, cuentas, historial, objetos, plano, sectores };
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

async function findPanelUsersByUsername(usuario, comercioId = null) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return [];
  const scopedComercioId = Number(comercioId || 0);
  const rows = Number.isFinite(scopedComercioId) && scopedComercioId > 0
    ? await query("SELECT * FROM panel_users WHERE usuario = ? AND role IN ('superadmin', 'comercio') AND (role = 'superadmin' OR comercio_id = ?) ORDER BY role = 'comercio' DESC", [normalized, scopedComercioId])
    : await query("SELECT * FROM panel_users WHERE usuario = ? AND role IN ('superadmin', 'comercio') ORDER BY role = 'superadmin' DESC", [normalized]);
  return rows.map(mapPanelUserDbRowToModel);
}

async function findDeliveryUserByUsername(usuario, comercioId) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return [];
  if (comercioId) {
    const rows = await query(
      "SELECT * FROM delivery_users WHERE usuario = ? AND activo = 1 AND comercio_id = ? ORDER BY id ASC",
      [normalized, comercioId],
    );
    return rows.map(mapDeliveryUserDbRowToModel);
  }
  const rows = await query(
    "SELECT * FROM delivery_users WHERE usuario = ? AND activo = 1 ORDER BY id ASC",
    [normalized],
  );
  return rows.map(mapDeliveryUserDbRowToModel);
}

async function findMozoUserByUsername(usuario, comercioId) {
  const normalized = toLowerTrim(usuario);
  if (!normalized) return [];
  if (comercioId) {
    const rows = await query(
      "SELECT * FROM mozo_users WHERE usuario = ? AND activo = 1 AND comercio_id = ? ORDER BY id ASC",
      [normalized, comercioId],
    );
    return rows.map(mapMozoUserDbRowToModel);
  }
  const rows = await query(
    "SELECT * FROM mozo_users WHERE usuario = ? AND activo = 1 ORDER BY id ASC",
    [normalized],
  );
  return rows.map(mapMozoUserDbRowToModel);
}

async function resolveComercioIdBySlug(slug) {
  if (!slug) return null;
  const row = await queryOne("SELECT id FROM comercios WHERE slug = ? LIMIT 1", [toLowerTrim(slug)]);
  return row?.id || null;
}

async function enforceSubscriptionForActor(actor) {
  if (!actor || actor.role === "superadmin" || !actor.comercioId) return { actor };

  const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [actor.comercioId]);
  if (!comercioRow) return { error: "Comercio no disponible.", status: 403 };

  const comercio = mapComercioDbRowToModel(comercioRow);
  if (comercio.activo === false || comercio.softDeleted === true || comercio?.contacto?._deleted === true || comercio?.contacto?._deletedAt) {
    return { error: "Comercio no disponible.", status: 403 };
  }
  const subscription = getSubscriptionSnapshot(comercio);
  if (!subscription.canReceiveOrders) {
    return {
      error: "El plan de este comercio está vencido. Contactá al administrador para reactivarlo.",
      status: 402,
      subscription,
    };
  }

  return { actor };
}

async function resolveActor(auth, options = {}) {
  const allowPanel = options.allowPanel !== false;
  const allowDelivery = options.allowDelivery !== false;
  const allowMozo = options.allowMozo !== false;
  const enforceSubscription = options.enforceSubscription !== false;
  const usuario = toLowerTrim(auth?.usuario);
  const password = String(auth?.password || "");
  const requestedRole = ["superadmin", "comercio", "delivery", "mozo"].includes(toLowerTrim(auth?.role))
    ? toLowerTrim(auth?.role)
    : null;
  const authComercioId = Number(auth?.comercioId || 0);
  const scopedComercioId = Number(options.comercioId || authComercioId || 0);
  if (!usuario || !password) return { error: "Credenciales incompletas.", status: 401 };

  if (allowPanel && (!requestedRole || requestedRole === "superadmin" || requestedRole === "comercio")) {
    const panelUsers = await findPanelUsersByUsername(usuario, scopedComercioId || null);
    const matches = panelUsers.filter((panelUser) => {
      if (!panelUser || panelUser.activo === false) return false;
      if (requestedRole && panelUser.role !== requestedRole) return false;
      if (panelUser.role === "comercio" && scopedComercioId > 0 && Number(panelUser.comercioId) !== scopedComercioId) return false;
      const check = sha256Hex(`${panelUser.passwordSalt}:${password}`);
      return check === panelUser.passwordHash;
    });
    if (matches.length === 1) return enforceSubscription ? enforceSubscriptionForActor(matches[0]) : { actor: matches[0] };
    if (matches.length > 1) return { error: "Usuario ambiguo. Ingresa desde el enlace de tu comercio.", status: 409 };
  }

  if (allowDelivery && (!requestedRole || requestedRole === "delivery")) {
    const deliveryUsers = await findDeliveryUserByUsername(usuario, scopedComercioId || null);
    const matches = deliveryUsers.filter((deliveryUser) => {
      if (!deliveryUser || deliveryUser.activo === false) return false;
      const check = sha256Hex(`${deliveryUser.passwordSalt}:${password}`);
      return check === deliveryUser.passwordHash;
    });
    if (matches.length === 1) return enforceSubscription ? enforceSubscriptionForActor(matches[0]) : { actor: matches[0] };
    if (matches.length > 1) {
      return { error: "Usuario delivery ambiguo. Usa un usuario unico por comercio.", status: 409 };
    }
  }

  if (allowMozo && (!requestedRole || requestedRole === "mozo")) {
    const mozoUsers = await findMozoUserByUsername(usuario, scopedComercioId || null);
    const matches = mozoUsers.filter((mozoUser) => {
      if (!mozoUser || mozoUser.activo === false) return false;
      const check = sha256Hex(`${mozoUser.passwordSalt}:${password}`);
      return check === mozoUser.passwordHash;
    });
    if (matches.length === 1) return enforceSubscription ? enforceSubscriptionForActor(matches[0]) : { actor: matches[0] };
    if (matches.length > 1) {
      return { error: "Usuario de mozo ambiguo. Usa un usuario unico por comercio.", status: 409 };
    }
  }

  return { error: "Credenciales invalidas.", status: 401 };
}

async function requireActor(req, res, authOverride = null, options = {}) {
  const auth = authOverride || {
    usuario: req.headers["x-panel-user"],
    password: req.headers["x-panel-password"],
    role: req.headers["x-panel-role"],
    comercioId: req.headers["x-panel-comercio-id"],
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

async function getMesasComercioAccess(comercioId) {
  const row = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
  if (!row) return { enabled: false, status: 404, error: "Comercio no encontrado." };
  const comercio = mapComercioDbRowToModel(row);
  if (comercio.activo === false) return { enabled: false, status: 403, error: "El comercio esta desactivado." };
  if (!getSubscriptionSnapshot(comercio).canReceiveOrders) return { enabled: false, status: 402, error: "El plan de este comercio esta vencido." };
  const mesasEnabled = comercio?.mesasHabilitadas !== false && comercio?.contacto?.mesasHabilitadas !== false;
  if (!mesasEnabled) return { enabled: false, status: 403, error: "El plan de este comercio no incluye Mesas." };
  return { enabled: true, comercio };
}

async function requireMesasComercioAccess(res, comercioId) {
  const access = await getMesasComercioAccess(comercioId);
  if (!access.enabled) {
    fail(res, access.status || 403, access.error || "Mesas no esta habilitado para este comercio.");
    return null;
  }
  return access.comercio;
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
  const trackingToken = pedidoRow.tracking_token;
  if (!trackingToken || trackingToken !== payload.trackingToken) return { error: "Seguimiento inválido.", status: 403 };
  const pedido = mapPedidoDbRowToModel({ ...pedidoRow, tracking_token: trackingToken });
  if (pedido.pago?.estado === "acreditado") return { error: "Pedido ya pagado.", status: 409 };
  if (!isMercadoPagoMethod(pedido?.pago?.metodo)) {
    return { error: "El pedido no esta configurado para Mercado Pago.", status: 400 };
  }

  const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
  if (!comercioRow) return { error: "Comercio no encontrado.", status: 404 };
  const comercio = mapComercioDbRowToModel(comercioRow);
  const subscription = getSubscriptionSnapshot(comercio);
  if (!subscription.canReceiveOrders) {
    return { error: "Este comercio no puede recibir pedidos porque su plan está vencido.", status: 402 };
  }

  const cfg = await fetchMercadoPagoConfig(comercioId);
  if (commerceCurrency(comercio).code !== "ARS") return { error: "Mercado Pago requiere pesos argentinos.", status: 422 };
  if (!cfg.accessToken) return { error: cfg.reason, status: 400 };

  const total = Number(pedido.total || 0);
  if (!Number.isFinite(total) || total <= 0) return { error: "Total de pedido invalido.", status: 400 };

  const baseUrl = config.appBaseUrl || normalizeBaseUrl(req.headers.origin);
  if (!baseUrl) return { error: "No se pudo determinar la URL base para redireccion.", status: 400 };

  const externalReference = String(pedido.id);
  const encodedTracking = encodeURIComponent(String(trackingToken));
  const encodedSlug = encodeURIComponent(String(comercio.slug || ""));
  const backSuccess = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedTracking}&mp=success`;
  const backFailure = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedTracking}&mp=failure`;
  const backPending = `${baseUrl}/menu/${encodedSlug}?seguimiento=${encodedTracking}&mp=pending`;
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

  const saved = await query("UPDATE pedidos SET pago_json = ?, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND comercio_id = ? AND updated_at = ? AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(pago_json, '$.estado')), '') <> 'acreditado'", [JSON.stringify(pagoActualizado), pedidoId, comercioId, pedidoRow.updated_at]);
  if (!saved.affectedRows) return { error: "El pedido cambió. Actualizá antes de pagar.", status: 409 };

  return {
    data: {
      pedidoId,
      comercioId,
      preferenceId,
      initPoint: checkoutUrl,
      useSandbox: cfg.useSandbox,
      publicKey: cfg.publicKey,
      trackingToken,
    },
  };
}

function getSubscriptionMercadoPagoConfig() {
  const accessToken = String(config.mercadoPago.subscriptionAccessToken || "").trim();
  const planId = String(config.mercadoPago.subscriptionPlanId || "").trim();
  return {
    accessToken,
    planId,
    enabled: Boolean(accessToken && planId && config.appBaseUrl),
    reason: !accessToken
      ? "Falta MP_SUBSCRIPTION_ACCESS_TOKEN en el servidor."
      : !planId
        ? "Falta MP_SUBSCRIPTION_PLAN_ID en el servidor."
        : !config.appBaseUrl
          ? "Falta APP_BASE_URL en el servidor."
          : "",
  };
}

async function mercadoPagoSubscriptionRequest(endpoint, options = {}) {
  const subscriptionConfig = getSubscriptionMercadoPagoConfig();
  if (!subscriptionConfig.accessToken) {
    return { error: subscriptionConfig.reason || "Mercado Pago no esta configurado.", status: 503 };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.mercadoPago.timeoutMs);
  const response = await fetch(`https://api.mercadopago.com${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${subscriptionConfig.accessToken}`,
      ...(options.headers || {}),
    },
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      error: String(data?.message || "Mercado Pago no pudo procesar la suscripcion."),
      status: response.status >= 400 && response.status < 500 ? 400 : 502,
      details: data,
    };
  }
  return { data };
}

async function handleCreateSubscriptionCheckout(comercioId, payerEmailOverride = "") {
  const subscriptionConfig = getSubscriptionMercadoPagoConfig();
  if (!subscriptionConfig.enabled) return { error: subscriptionConfig.reason, status: 503 };

  const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
  if (!comercioRow) return { error: "Comercio no encontrado.", status: 404 };
  const comercio = mapComercioDbRowToModel(comercioRow);
  const payerEmail = toLowerTrim(payerEmailOverride) || toLowerTrim(comercio?.contacto?.registroEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) {
    return { error: "Este comercio no tiene un correo valido para crear la suscripcion.", status: 400 };
  }
  if (payerEmail !== toLowerTrim(comercio?.contacto?.registroEmail)) {
    const contacto = { ...(comercio.contacto || {}), registroEmail: payerEmail };
    await query("UPDATE comercios SET contacto_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [JSON.stringify(contacto), comercioId]);
  }

  const existing = await queryOne("SELECT * FROM comercio_mercadopago_subscriptions WHERE comercio_id = ? LIMIT 1", [comercioId]);
  if (existing?.preapproval_id && String(existing.status || "").toLowerCase() !== "cancelled") {
    const existingStatus = String(existing.status || "pending").toLowerCase();
    return {
      data: {
        comercioId,
        preapprovalId: String(existing.preapproval_id),
        initPoint: existingStatus === "authorized" ? "" : String(existing.checkout_url || ""),
        status: existingStatus,
        alreadyCreated: true,
      },
    };
  }

  const notificationUrl = `${config.appBaseUrl}/api/mercadopago/subscriptions/webhook`;
  const request = await mercadoPagoSubscriptionRequest("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      preapproval_plan_id: subscriptionConfig.planId,
      payer_email: payerEmail,
      external_reference: getSubscriptionExternalReference(comercioId),
      back_url: `${config.appBaseUrl}/suscripcion-exitosa`,
      notification_url: notificationUrl,
    }),
  });
  if (request.error) return request;

  const preapprovalId = String(request.data?.id || "").trim();
  const initPoint = String(request.data?.init_point || "").trim();
  if (!preapprovalId || !initPoint) {
    return { error: "Mercado Pago no devolvio el enlace de suscripcion.", status: 502, details: request.data };
  }

  await query(
    `INSERT INTO comercio_mercadopago_subscriptions (comercio_id,preapproval_id,payer_email,checkout_url,status)
     VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE preapproval_id=VALUES(preapproval_id),payer_email=VALUES(payer_email),checkout_url=VALUES(checkout_url),status=VALUES(status),updated_at=CURRENT_TIMESTAMP`,
    [comercioId, preapprovalId, payerEmail, initPoint, String(request.data?.status || "pending").slice(0, 32)],
  );

  return { data: { comercioId, preapprovalId, initPoint, status: String(request.data?.status || "pending"), alreadyCreated: false } };
}

function getWebhookDataId(req, body) {
  return String(req.query?.["data.id"] || req.query?.data_id || body?.data?.id || body?.id || "").trim();
}

function verifySubscriptionWebhookSignature(req, dataId) {
  const secret = String(config.mercadoPago.subscriptionWebhookSecret || "").trim();
  if (!secret) return true;
  const signature = String(req.headers["x-signature"] || "");
  const requestId = String(req.headers["x-request-id"] || "");
  const parts = Object.fromEntries(signature.split(",").map((part) => part.trim().split("=")).filter(([key, value]) => key && value));
  const timestamp = String(parts.ts || "");
  const receivedHash = String(parts.v1 || "");
  if (!dataId || !requestId || !timestamp || !receivedHash) return false;
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const expectedHash = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  const receivedBuffer = Buffer.from(receivedHash, "utf8");
  const expectedBuffer = Buffer.from(expectedHash, "utf8");
  return receivedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

async function processSubscriptionAuthorizedPayment(resourceId) {
  const invoiceRequest = await mercadoPagoSubscriptionRequest(`/authorized_payments/${encodeURIComponent(resourceId)}`);
  if (invoiceRequest.error) return invoiceRequest;
  const invoice = invoiceRequest.data || {};
  const preapprovalId = String(invoice.preapproval_id || "").trim();
  const externalReference = String(invoice.external_reference || "").trim();
  const paymentStatus = String(invoice?.payment?.status || invoice?.summarized || invoice?.status || "").toLowerCase();
  const paymentId = String(invoice?.payment?.id || resourceId).trim();
  const paymentApproved = paymentStatus === "approved" || paymentStatus === "accredited";
  const match = preapprovalId
    ? await queryOne("SELECT * FROM comercio_mercadopago_subscriptions WHERE preapproval_id = ? LIMIT 1", [preapprovalId])
    : null;
  const comercioId = Number(match?.comercio_id || String(externalReference).replace("pedidosimple-subscription:", ""));
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { data: { ignored: true, reason: "subscription_not_found" } };

  await query(
    "UPDATE comercio_mercadopago_subscriptions SET last_payment_id = ?, last_payment_status = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE comercio_id = ?",
    [paymentId.slice(0, 128), paymentStatus.slice(0, 64), paymentApproved ? "authorized" : "pending", comercioId],
  );
  if (!paymentApproved) return { data: { comercioId, ignored: true, reason: `payment_${paymentStatus || "not_approved"}` } };

  const eventKey = `subscription_authorized_payment:${resourceId}`;
  const processed = await transaction(async (execute) => {
    const eventInsert = await execute(
      "INSERT IGNORE INTO comercio_subscription_webhook_events (event_key,comercio_id,event_type,resource_id) VALUES (?,?,?,?)",
      [eventKey, comercioId, "subscription_authorized_payment", String(resourceId).slice(0, 128)],
    );
    if (!eventInsert.affectedRows) return { duplicate: true };
    const comercioRows = await execute("SELECT paid_until FROM comercios WHERE id = ? FOR UPDATE", [comercioId]);
    const currentPaidUntil = toValidDate(comercioRows?.[0]?.paid_until);
    const debitDate = toValidDate(invoice.debit_date) || new Date();
    const periodFrom = currentPaidUntil && currentPaidUntil > debitDate ? currentPaidUntil : debitDate;
    const periodUntil = addOneMonth(periodFrom);
    const amount = Number(invoice.transaction_amount || 0);
    await execute(
      "INSERT INTO comercio_subscription_payments (comercio_id,amount,currency,payment_method,status,period_from,period_until,paid_at,reference,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      [comercioId, Number.isFinite(amount) ? amount : 0, String(invoice.currency_id || "ARS").toUpperCase().slice(0, 3), "Mercado Pago", "confirmed", formatMysqlDate(periodFrom), formatMysqlDate(periodUntil), formatMysqlDate(invoice?.payment?.date_approved || invoice.debit_date || new Date()), paymentId.slice(0, 255), "Renovacion automatica por suscripcion de Mercado Pago.", "mercadopago-webhook"],
    );
    await execute(
      "UPDATE comercios SET subscription_status = 'active', trial_ends_at = NULL, paid_until = ?, billing_amount = ?, billing_currency = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [formatMysqlDate(periodUntil), Number.isFinite(amount) ? amount : 0, String(invoice.currency_id || "ARS").toUpperCase().slice(0, 3), comercioId],
    );
    return { duplicate: false, periodUntil: periodUntil.toISOString() };
  });
  return { data: { comercioId, paymentId, renewed: !processed.duplicate, ...processed } };
}

async function handlePushDispatch(comercioId, pedidoId) {
  if (!config.webPush.publicKey || !config.webPush.privateKey) {
    return { error: "Faltan claves VAPID de Web Push.", status: 500 };
  }

  const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1", [pedidoId, comercioId]);
  if (!pedidoRow) return { error: "Pedido no encontrado.", status: 404 };
  const pedido = mapPedidoDbRowToModel(pedidoRow);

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

  const alreadyNotifiedRow = await queryOne("SELECT pedido_id FROM pedido_push_events WHERE pedido_id = ? LIMIT 1", [pedidoId]);
  if (alreadyNotifiedRow) {
    return { data: { sent: 0, stale: 0, alreadyNotified: true } };
  }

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

  if (sent > 0) {
    try {
      await query("INSERT INTO pedido_push_events (pedido_id) VALUES (?)", [pedidoId]);
    } catch (error) {
      if (String(error?.code || "") === "ER_DUP_ENTRY") {
        return { data: { sent: 0, stale: staleEndpoints.length, alreadyNotified: true, errors: errors.slice(0, 5) } };
      }
      return { error: `No se pudo marcar evento push: ${error.message || error}`, status: 400 };
    }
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

app.get("/api/public/comercios/:slug", async (req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    const slug = toLowerTrim(req.params.slug);
    if (!slug) return fail(res, 400, "Slug de comercio invalido.");
    const row = await queryOne("SELECT * FROM comercios WHERE slug = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1", [slug]);
    if (!row) return fail(res, 404, "Comercio no disponible.");
    const comercio = mapComercioDbRowToModel(row);
    if (!getSubscriptionSnapshot(comercio).canReceiveOrders) {
      return fail(res, 404, "Comercio no disponible.", {
        reason: "subscription_expired",
        logoUrl: comercio.logoUrl || null,
      });
    }
    return ok(res, sanitizePublicComercioForResponse(comercio));
  } catch (error) {
    return fail(res, 500, "No se pudo cargar el comercio.", error?.message || error);
  }
});

app.get([
  "/api/public/comercios/:slug/og-image",
  "/api/public/comercios/:slug/og-image.png",
  "/api/public/comercios/:slug/logo",
  "/api/public/comercios/:slug/logo.png"
], async (req, res) => {
  const origin = getPublicAppBaseUrl(req);
  const fallbackImage = `${origin}/landing-hero-restaurant.jpg`;
  if (!dbReady()) return res.redirect(302, fallbackImage);
  try {
    const slug = toLowerTrim(req.params.slug);
    if (!slug) return res.redirect(302, fallbackImage);
    const row = await queryOne(
      "SELECT logo_url, contacto_json FROM comercios WHERE slug = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1",
      [slug]
    );
    if (!row) return res.redirect(302, fallbackImage);
    const contacto = parseJson(row.contacto_json, {});
    const rawLogo = String(row.logo_url || "").trim();
    const contactoLogo = String(contacto?.logoUrl || "").trim();
    const logoSrc = (contactoLogo && (!rawLogo || contactoLogo.length > rawLogo.length))
      ? contactoLogo
      : (rawLogo || contactoLogo || contacto?.banner || "");
    if (!logoSrc) return res.redirect(302, fallbackImage);

    const match = logoSrc.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      const mimeType = match[1] || "image/png";
      const imageBuffer = Buffer.from(match[2], "base64");
      res.setHeader("Content-Type", mimeType);
      res.setHeader("Content-Length", imageBuffer.length);
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      return res.end(imageBuffer);
    }
    if (/^https?:\/\//i.test(logoSrc)) {
      return res.redirect(302, logoSrc);
    }
    return res.redirect(302, fallbackImage);
  } catch {
    return res.redirect(302, fallbackImage);
  }
});

app.get("/api/public/comercios/:slug/acceso", async (req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    const slug = toLowerTrim(req.params.slug);
    if (!slug) return fail(res, 400, "Slug de comercio invalido.");
    const row = await queryOne("SELECT * FROM comercios WHERE slug = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1", [slug]);
    if (!row) return fail(res, 404, "Comercio no disponible.");
    const comercio = mapComercioDbRowToModel(row);
    return ok(res, {
      id: Number(comercio.id),
      nombre: comercio.nombre,
      slug: comercio.slug,
      siglas: comercio.siglas,
      color: comercio.color,
      textColor: comercio.textColor,
      logoUrl: comercio.logoUrl || null,
      mesasHabilitadas: comercio.mesasHabilitadas !== false && comercio?.contacto?.mesasHabilitadas !== false,
    });
  } catch (error) {
    return fail(res, 500, "No se pudo cargar el acceso del comercio.", error?.message || error);
  }
});

app.post("/api/auth/password/forgot", async (req, res) => {
  const genericResponse = { message: "Si el correo pertenece a una cuenta, te enviaremos un enlace para recuperar el acceso." };
  try {
    const email = toLowerTrim(req.body?.email);
    if (!isValidAccountEmail(email)) return ok(res, genericResponse);
    if (!canAttemptAccountEmail(req.ip, email, "password_reset")) return ok(res, genericResponse);
    const account = await findRecoverablePanelAccountByEmail(email);
    if (account) await queuePasswordResetEmail(account);
    return ok(res, genericResponse);
  } catch (error) {
    console.error("No se pudo enviar la recuperacion de cuenta:", error?.message || error);
    return ok(res, genericResponse);
  }
});

app.post("/api/auth/password/reset", async (req, res) => {
  try {
    await ensureAccountSecurityTokensTable();
    const token = String(req.body?.token || "").trim();
    const password = String(req.body?.password || "");
    if (!/^[a-f0-9]{64}$/i.test(token)) return fail(res, 400, "El enlace de recuperacion no es valido.");
    if (password.length < 10 || password.length > 128) return fail(res, 400, "La nueva contrasena debe tener entre 10 y 128 caracteres.");
    const tokenHash = sha256Hex(token);
    const passwordSalt = randomHex(16);
    const passwordHash = sha256Hex(`${passwordSalt}:${password}`);
    await transaction(async (execute) => {
      const rows = await execute(
        "SELECT * FROM account_security_tokens WHERE token_hash = ? AND purpose = 'password_reset' AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1 FOR UPDATE",
        [tokenHash],
      );
      const securityToken = Array.isArray(rows) ? rows[0] : null;
      if (!securityToken) {
        const error = new Error("El enlace vencio o ya fue utilizado.");
        error.code = "INVALID_ACCOUNT_TOKEN";
        throw error;
      }
      const users = await execute("SELECT user_id,role,comercio_id FROM panel_users WHERE user_id = ? AND activo = 1 LIMIT 1 FOR UPDATE", [securityToken.user_id]);
      const user = Array.isArray(users) ? users[0] : null;
      if (!user) {
        const error = new Error("La cuenta ya no esta disponible.");
        error.code = "INVALID_ACCOUNT_TOKEN";
        throw error;
      }
      await execute("UPDATE panel_users SET password_hash = ?, password_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?", [passwordHash, passwordSalt, user.user_id]);
      if (user.role === "comercio" && Number(user.comercio_id) > 0) {
        await execute(
          "UPDATE comercios SET contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.adminAuth.passwordHash', ?, '$.adminAuth.passwordSalt', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          [passwordHash, passwordSalt, Number(user.comercio_id)],
        );
      }
      await execute("UPDATE account_security_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?", [securityToken.id]);
    });
    return ok(res, { changed: true });
  } catch (error) {
    if (error?.code === "INVALID_ACCOUNT_TOKEN") return fail(res, 400, error.message);
    return fail(res, 500, "No se pudo cambiar la contrasena.", error?.message || error);
  }
});

app.post("/api/auth/email/resend", async (req, res) => {
  const genericResponse = { message: "Si la cuenta necesita verificacion, enviaremos un nuevo enlace." };
  try {
    const email = toLowerTrim(req.body?.email);
    if (!isValidAccountEmail(email)) return ok(res, genericResponse);
    if (!canAttemptAccountEmail(req.ip, email, "email_verification")) return ok(res, genericResponse);
    const account = await findRecoverablePanelAccountByEmail(email);
    if (account?.role === "comercio" && Number(account.comercio_id) > 0) {
      const comercio = await queryOne("SELECT contacto_json FROM comercios WHERE id = ? LIMIT 1", [Number(account.comercio_id)]);
      const contacto = parseJsonSafe(comercio?.contacto_json, {});
      if (contacto?.emailVerificationRequired === true && !contacto?.emailVerifiedAt) await queueVerificationEmail(account);
    }
    return ok(res, genericResponse);
  } catch (error) {
    console.error("No se pudo reenviar la verificacion:", error?.message || error);
    return ok(res, genericResponse);
  }
});

app.post("/api/auth/email/verify", async (req, res) => {
  try {
    await ensureAccountSecurityTokensTable();
    const token = String(req.body?.token || "").trim();
    if (!/^[a-f0-9]{64}$/i.test(token)) return fail(res, 400, "El enlace de verificacion no es valido.");
    const tokenHash = sha256Hex(token);
    await transaction(async (execute) => {
      const rows = await execute(
        "SELECT * FROM account_security_tokens WHERE token_hash = ? AND purpose = 'email_verification' AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1 FOR UPDATE",
        [tokenHash],
      );
      const securityToken = Array.isArray(rows) ? rows[0] : null;
      if (!securityToken) {
        const error = new Error("El enlace vencio o ya fue utilizado.");
        error.code = "INVALID_ACCOUNT_TOKEN";
        throw error;
      }
      const users = await execute("SELECT role,comercio_id FROM panel_users WHERE user_id = ? AND activo = 1 LIMIT 1 FOR UPDATE", [securityToken.user_id]);
      const user = Array.isArray(users) ? users[0] : null;
      if (!user || user.role !== "comercio" || Number(user.comercio_id) <= 0) {
        const error = new Error("La cuenta ya no esta disponible.");
        error.code = "INVALID_ACCOUNT_TOKEN";
        throw error;
      }
      await execute(
        "UPDATE comercios SET contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.emailVerificationRequired', true, '$.emailVerifiedAt', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [new Date().toISOString(), Number(user.comercio_id)],
      );
      await execute("UPDATE account_security_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?", [securityToken.id]);
    });
    return ok(res, { verified: true });
  } catch (error) {
    if (error?.code === "INVALID_ACCOUNT_TOKEN") return fail(res, 400, error.message);
    return fail(res, 500, "No se pudo verificar el correo.", error?.message || error);
  }
});

app.get("/api/public/comercios/id/:id", async (req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    const comercioId = Number(req.params.id || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    const row = await queryOne("SELECT * FROM comercios WHERE id = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1", [comercioId]);
    if (!row) return fail(res, 404, "Comercio no disponible.");
    const comercio = mapComercioDbRowToModel(row);
    if (!getSubscriptionSnapshot(comercio).canReceiveOrders) return fail(res, 404, "Comercio no disponible.");
    return ok(res, sanitizePublicComercioForResponse(comercio));
  } catch (error) {
    return fail(res, 500, "No se pudo cargar el comercio.", error?.message || error);
  }
});

app.post("/api/public/comercios/:slug/cupones/validar", async (req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    const slug = toLowerTrim(req.params.slug);
    if (!slug) return fail(res, 400, "Slug de comercio invalido.");
    const codigo = normalizeCuponCode(req.body?.codigo || req.body?.cupon?.codigo);
    if (!codigo) return fail(res, 400, "Ingresa un cupon.");
    const subtotal = roundMoney(req.body?.subtotal);
    if (subtotal <= 0) return fail(res, 400, "Agrega productos para aplicar el cupon.");
    const row = await queryOne("SELECT * FROM comercios WHERE slug = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1", [slug]);
    if (!row) return fail(res, 404, "Comercio no disponible.");
    const comercio = mapComercioDbRowToModel(row);
    if (!getSubscriptionSnapshot(comercio).canReceiveOrders) return fail(res, 404, "Comercio no disponible.");
    const cupon = await resolveCuponAplicado({ cupon: { codigo } }, comercio, subtotal);
    return ok(res, { cupon });
  } catch (error) {
    return fail(res, 400, error?.message || "No se pudo validar el cupon.", error?.message || error);
  }
});

app.get("/api/public/announcements", async (req, res) => {
  if (!dbReady()) return ok(res, []);
  try {
    const rows = await query("SELECT * FROM global_announcements WHERE active = 1 AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP()) ORDER BY created_at DESC, id DESC");
    return ok(res, rows.map(mapGlobalAnnouncementRow));
  } catch (error) {
    // La tabla se incorpora mediante migración. Si todavía no fue aplicada, no
    // impedimos que los menús públicos sigan funcionando.
    if (error?.code === "ER_NO_SUCH_TABLE") return ok(res, []);
    return fail(res, 500, "No se pudieron cargar los avisos globales.", error?.message || error);
  }
});

app.get("/api/comercios", async (req, res) => {
  if (!dbReady()) return fail(res, 500, "Falta configurar MySQL.");
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const rows = actor.role === "superadmin"
      ? await query("SELECT * FROM comercios ORDER BY id ASC")
      : await query("SELECT * FROM comercios WHERE id = ? ORDER BY id ASC", [actor.comercioId]);
    return ok(res, rows.map(mapComercioDbRowToModel).map(sanitizeComercioForResponse));
  } catch (error) {
    return fail(res, 500, "No se pudieron cargar los comercios.", error?.message || error);
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const requestedSlug = toLowerTrim(req.body?.comercioSlug);
    const comercioId = requestedSlug ? await resolveComercioIdBySlug(requestedSlug) : null;
    if (requestedSlug && !comercioId) return fail(res, 404, "Comercio no encontrado.");
    const auth = {
      usuario: req.body?.usuario,
      password: req.body?.password,
      role: req.body?.role,
      comercioId,
    };
    const result = await resolveActor(auth, { allowMozo: false, comercioId });
    if (result.error) {
      return fail(res, result.status || 401, result.error);
    }
    if (result.actor?.role === "comercio" && Number(result.actor?.comercioId) > 0) {
      const comercio = await queryOne("SELECT contacto_json FROM comercios WHERE id = ? LIMIT 1", [Number(result.actor.comercioId)]);
      const contacto = parseJsonSafe(comercio?.contacto_json, {});
      if (contacto?.emailVerificationRequired === true && !contacto?.emailVerifiedAt) {
        return fail(res, 403, "Verifica tu correo antes de ingresar.", { code: "EMAIL_NOT_VERIFIED", email: contacto?.registroEmail || "" });
      }
    }
    return ok(res, sanitizeUserForResponse(result.actor));
  } catch (error) {
    return fail(res, 500, "No se pudo iniciar sesion.", error?.message || error);
  }
});

app.post("/api/auth/mozo/login", async (req, res) => {
  try {
    if (!MESAS_FEATURE_ENABLED) return fail(res, 503, "El sistema de mesas esta temporalmente deshabilitado.");
    const requestedSlug = toLowerTrim(req.body?.comercioSlug);
    const comercioId = requestedSlug ? await resolveComercioIdBySlug(requestedSlug) : null;
    if (requestedSlug && !comercioId) return fail(res, 404, "Comercio no encontrado.");
    const auth = {
      usuario: req.body?.usuario,
      password: req.body?.password,
      role: "mozo",
      comercioId,
    };
    const result = await resolveActor(auth, { allowPanel: false, allowDelivery: false, allowMozo: true, comercioId });
    if (result.error) {
      return fail(res, result.status || 401, result.error);
    }
    const mesasAccess = await getMesasComercioAccess(result.actor?.comercioId);
    if (!mesasAccess.enabled) return fail(res, mesasAccess.status || 403, mesasAccess.error);
    return ok(res, sanitizeUserForResponse(result.actor));
  } catch (error) {
    return fail(res, 500, "No se pudo iniciar sesion de mozo.", error?.message || error);
  }
});

app.get("/api/pedidos", async (req, res) => {
  try {
    const trackingPedidoToken = normalizeTrackingToken(req.headers["x-tracking-pedido-token"]);
    const authUser = String(req.headers["x-panel-user"] || "").trim();
    if (!authUser && trackingPedidoToken) {
      const row = await queryOne("SELECT * FROM pedidos WHERE BINARY tracking_token = ? LIMIT 1", [trackingPedidoToken]);
      const pedido = row ? await mapPedidoRowWithTracking(row) : null;
      return ok(res, pedido ? [publicOrder(pedido)] : []);
    }

    const actor = await requireActor(req, res);
    if (!actor) return;
    if (actor.role === "mozo") return fail(res, 403, "No autorizado.");
    let rows;
    if (actor.role === "superadmin") {
      rows = await query("SELECT * FROM pedidos ORDER BY created_at DESC LIMIT 5000");
    } else {
      rows = await query("SELECT * FROM pedidos WHERE comercio_id = ? ORDER BY created_at DESC LIMIT 5000", [actor.comercioId]);
    }
    return ok(res, await mapPedidoRowsWithTracking(rows));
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

app.use("/api/mesas", (req, res, next) => {
  if (!MESAS_FEATURE_ENABLED) return fail(res, 503, "El sistema de mesas esta temporalmente deshabilitado.");
  return next();
});

app.get("/api/audit", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (!["superadmin", "comercio"].includes(actor.role)) return fail(res, 403, "No autorizado.");
    await ensureAuditLogTable();
    const requestedComercioId = Number(req.query?.comercioId || actor.comercioId || 0);
    const comercioId = actor.role === "superadmin" ? requestedComercioId : Number(actor.comercioId || 0);
    const limit = Math.min(250, Math.max(1, Number(req.query?.limit || 100) || 100));
    const clauses = [];
    const params = [];
    if (comercioId > 0) {
      clauses.push("comercio_id = ?");
      params.push(comercioId);
    } else if (actor.role !== "superadmin") {
      return fail(res, 403, "No autorizado.");
    }
    if (String(req.query?.deletedOnly || "") === "1") clauses.push("reversible = 1");
    const rows = await query(
      `SELECT * FROM audit_log${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""} ORDER BY created_at DESC, id DESC LIMIT ${limit}`,
      params,
    );
    return ok(res, rows.map(mapAuditLogRow));
  } catch (error) {
    return fail(res, 500, "No se pudo cargar la actividad.", error?.message || error);
  }
});

app.post("/api/audit/:id/restore", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (!["superadmin", "comercio"].includes(actor.role)) return fail(res, 403, "No autorizado.");
    await ensureAuditLogTable();
    const auditId = Number(req.params.id || 0);
    const auditRow = await queryOne("SELECT * FROM audit_log WHERE id = ? LIMIT 1", [auditId]);
    if (!auditRow) return fail(res, 404, "Registro de actividad no encontrado.");
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(auditRow.comercio_id)) return fail(res, 403, "No autorizado.");
    if (!auditRow.reversible || auditRow.restored_at) return fail(res, 409, "Este registro no se puede recuperar.");
    if (String(auditRow.entity_type) !== "pedido" || String(auditRow.action) !== "delete") return fail(res, 400, "Este tipo de registro todavía no admite recuperación.");
    const snapshot = parseJsonSafe(auditRow.before_json, null);
    if (!snapshot?.id || !snapshot?.comercioId) return fail(res, 409, "La copia del pedido no está disponible.");
    const existing = await queryOne("SELECT id FROM pedidos WHERE id = ? LIMIT 1", [snapshot.id]);
    if (existing) return fail(res, 409, "El pedido ya existe y no necesita recuperarse.");
    const pedidoRow = mapPedidoModelToDbRow(snapshot);
    await transaction(async (execute) => {
      await execute(
        `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,tracking_token,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [pedidoRow.id,pedidoRow.comercio_id,pedidoRow.estado,pedidoRow.hora,pedidoRow.cliente_json,pedidoRow.items_json,pedidoRow.envio_json,pedidoRow.pago_json,pedidoRow.total,pedidoRow.rechazado,pedidoRow.urgente,pedidoRow.delivery_at,pedidoRow.delivery_user_id,pedidoRow.tracking_token,pedidoRow.created_at,pedidoRow.updated_at || pedidoRow.created_at,pedidoRow.notas_internas,pedidoRow.nota_interna,pedidoRow.nota_interna_at],
      );
      await execute("UPDATE audit_log SET restored_at = CURRENT_TIMESTAMP, restored_by = ? WHERE id = ? AND restored_at IS NULL", [String(actor.usuario || actor.nombre || actor.id || "Operador").slice(0, 255), auditId]);
    });
    const restored = mapPedidoDbRowToModel(await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [snapshot.id]));
    await recordAuditEvent({ actor, comercioId: snapshot.comercioId, action: "restore", entityType: "pedido", entityId: snapshot.id, summary: `Recuperó el pedido #${snapshot.id}`, after: restored });
    return ok(res, { restored: true, pedido: restored });
  } catch (error) {
    return fail(res, 500, "No se pudo recuperar el registro.", error?.message || error);
  }
});

app.post("/api/account/password", async (req, res) => {
  try {
    const actor = await requireActor(req, res, null, { enforceSubscription: false });
    if (!actor) return;
    if (!['superadmin', 'comercio'].includes(actor.role)) return fail(res, 403, "No autorizado.");
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    if (newPassword.length < 10 || newPassword.length > 128) return fail(res, 400, "La nueva contrasena debe tener entre 10 y 128 caracteres.");
    if (currentPassword === newPassword) return fail(res, 400, "La nueva contrasena debe ser diferente a la actual.");
    const row = await queryOne("SELECT user_id,role,comercio_id,password_hash,password_salt FROM panel_users WHERE user_id = ? AND activo = 1 LIMIT 1", [actor.id]);
    if (!row || sha256Hex(`${row.password_salt}:${currentPassword}`) !== row.password_hash) return fail(res, 401, "La contrasena actual no es correcta.");
    const passwordSalt = randomHex(16);
    const passwordHash = sha256Hex(`${passwordSalt}:${newPassword}`);
    await transaction(async (execute) => {
      await execute("UPDATE panel_users SET password_hash = ?, password_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?", [passwordHash, passwordSalt, row.user_id]);
      if (row.role === "comercio" && Number(row.comercio_id) > 0) {
        await execute(
          "UPDATE comercios SET contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.adminAuth.passwordHash', ?, '$.adminAuth.passwordSalt', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          [passwordHash, passwordSalt, Number(row.comercio_id)],
        );
      }
    });
    return ok(res, { changed: true });
  } catch (error) {
    return fail(res, 500, "No se pudo cambiar la contrasena.", error?.message || error);
  }
});

app.get("/api/public/subscription-plans", async (_req, res) => {
  try {
    const plans = await getSubscriptionPlans();
    return ok(res, Object.values(plans).map((plan) => ({
      id: plan.id,
      amount: plan.amount,
      currency: plan.currency || "ARS",
      mesasHabilitadas: plan.mesasHabilitadas,
    })));
  } catch (error) {
    return fail(res, 500, "No se pudieron cargar los precios de los planes.", error?.message || error);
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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

    const row = await queryOne(
      "SELECT layout_json, cuentas_json, historial_json, updated_at FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      plano: layout.plano,
      sectores: layout.sectores,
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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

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

async function withMesasStateWrite(comercioId, work) {
  return transaction(async execute => {
    // All writers (including locks) use the same existing parent row, even when
    // this commerce has not saved its first layout yet. Works across processes.
    await execute("SELECT id FROM comercios WHERE id = ? FOR UPDATE", [comercioId]);
    return work(execute);
  });
}

app.put("/api/mesas/:comercioId", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (!canAccessMesasComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
    if (actor.role === "delivery") return fail(res, 403, "No autorizado.");
    if (!await requireMesasComercioAccess(res, comercioId)) return;

    const { currentState, state } = await withMesasStateWrite(comercioId, async execute => {
    const [currentRow] = await execute(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const currentLayout = parseLayoutJson(currentRow?.layout_json);
    const currentState = normalizeMesasStatePayload({
      mesas: currentLayout.mesas,
      objetos: currentLayout.objetos,
      plano: currentLayout.plano,
      sectores: currentLayout.sectores,
      cuentas: parseJsonSafe(currentRow?.cuentas_json, {}),
      historial: parseJsonSafe(currentRow?.historial_json, []),
    });
    const incomingState = normalizeMesasStatePayload(req.body || {});
    const requestedState = mergeMesasChanges(
      req.body?._baseState ? normalizeMesasStatePayload(req.body._baseState) : null,
      incomingState,
      currentState,
    );
    const state = mergeMesasLocks(
      actor.role === "mozo"
        ? mergeMesasStateForMozo(requestedState, currentState)
        : requestedState,
      currentState,
    );
    await execute(
      `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
      [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
    );
    return { currentState, state };
    });
    const layoutChanged = serializeLayoutJson(currentState) !== serializeLayoutJson(state);
    const historyChanged = currentState.historial.length !== state.historial.length;
    if (layoutChanged || historyChanged) {
      const summary = layoutChanged && historyChanged
        ? "Actualizó el plano y el historial de mesas"
        : layoutChanged
          ? "Actualizó el plano de mesas"
          : "Actualizó el historial de mesas";
      await recordAuditEvent({ actor, comercioId, action: "update", entityType: "mesas", entityId: comercioId, summary });
    }
    const savedRow = await queryOne(
      "SELECT updated_at FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    return ok(res, {
      comercioId,
      ...state,
      updatedAt: savedRow?.updated_at ? new Date(savedRow.updated_at).toISOString() : new Date().toISOString(),
    });
  } catch (error) {
    return fail(res, error?.status || 500, error?.status === 409 ? error.message : "No se pudo guardar el estado de mesas.", { code: error?.code || "MESAS_SAVE_FAILED" });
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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

    const mesaId = Number(req.body?.mesaId || 0);
    const ownerKey = String(req.body?.ownerKey || "").trim();
    const ownerTab = String(req.body?.ownerTab || "").trim();
    const ownerLabel = String(req.body?.ownerLabel || "").trim();
    const ttlMs = Math.min(MESA_LOCK_TTL_MAX_MS, Math.max(MESA_LOCK_TTL_MIN_MS, Number(req.body?.ttlMs || 45_000) || 45_000));
    if (!Number.isFinite(mesaId) || mesaId <= 0) return fail(res, 400, "mesaId invalido.");
    if (!ownerKey || !ownerTab || !ownerLabel) return fail(res, 400, "Datos de bloqueo incompletos.");

    const result = await withMesasStateWrite(comercioId, async execute => {
    const [row] = await execute(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      plano: layout.plano,
      sectores: layout.sectores,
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

    await execute(
      `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
      [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
    );

    return { comercioId, mesaId, lock: nextLock, state };
    });
    if (!res.headersSent) return ok(res, result);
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
    if (!await requireMesasComercioAccess(res, comercioId)) return;

    const mesaId = Number(req.body?.mesaId || 0);
    const ownerKey = String(req.body?.ownerKey || "").trim();
    const ownerTab = String(req.body?.ownerTab || "").trim();
    if (!Number.isFinite(mesaId) || mesaId <= 0) return fail(res, 400, "mesaId invalido.");
    if (!ownerKey || !ownerTab) return fail(res, 400, "Datos de desbloqueo incompletos.");

    const result = await withMesasStateWrite(comercioId, async execute => {
    const [row] = await execute(
      "SELECT layout_json, cuentas_json, historial_json FROM comercio_mesas_state WHERE comercio_id = ? LIMIT 1",
      [comercioId],
    );
    const layout = parseLayoutJson(row?.layout_json);
    const state = normalizeMesasStatePayload({
      mesas: layout.mesas,
      objetos: layout.objetos,
      plano: layout.plano,
      sectores: layout.sectores,
      cuentas: parseJsonSafe(row?.cuentas_json, {}),
      historial: parseJsonSafe(row?.historial_json, []),
    });
    const index = state.mesas.findIndex((mesa) => Number(mesa.id) === mesaId);
    if (index < 0) return fail(res, 404, "Mesa no encontrada.");

    const currentLock = normalizeMesaLock(state.mesas[index]?.bloqueo);
    if (currentLock && currentLock.ownerKey === ownerKey && currentLock.ownerTab === ownerTab) {
      state.mesas[index] = { ...state.mesas[index], bloqueo: null };
      await execute(
        `INSERT INTO comercio_mesas_state (comercio_id, layout_json, cuentas_json, historial_json)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), cuentas_json = VALUES(cuentas_json), historial_json = VALUES(historial_json), updated_at = CURRENT_TIMESTAMP`,
        [comercioId, serializeLayoutJson(state), JSON.stringify(state.cuentas), JSON.stringify(state.historial)],
      );
    }

    return { comercioId, mesaId, unlocked: true, state };
    });
    if (!res.headersSent) return ok(res, result);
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

const COMERCIO_PATCH_FIELDS = new Set([
  "nombre",
  "siglas",
  "slug",
  "color",
  "textColor",
  "activo",
  "descripcion",
  "softDeleted",
  "softDeletedAt",
  "mitadItemRequerido",
  "forzarCierre",
  "forzarApertura",
  "forzarAperturaModo",
  "forzarAperturaSoloRetiro",
  "avisoDemora",
  "deliverySuspendido",
  "pedidoDemoradoHabilitado",
  "pedidoDemoradoUmbralMinutos",
  "mesasHabilitadas",
  "cierreTemporalNota",
  "ticketAnchoMm",
  "menu",
  "envios",
  "pagos",
  "menuTema",
  "menuFuente",
  "bannerEstilo",
  "logoUrl",
  "logoForma",
  "colorPrimario",
  "colorTexto",
  "colorFondo",
  "colorCard",
  "colorTextoGeneral",
  "colorBordeBtn",
]);
const COMERCIO_CONTACTO_PATCH_FIELDS = new Set([
  "pais",
  "zonaHoraria",
  "moneda",
  "instagram",
  "telefono",
  "direccion",
  "banner",
  "logoUrl",
  "logoForma",
  "horarios",
  "transferencia",
  "menuCategorias",
  "cupones",
  "mesasHabilitadas",
  "tiempoCancelacion",
  "pedidoDemoradoHabilitado",
  "pedidoDemoradoUmbralMinutos",
  "cierreTemporalNota",
]);
const COMERCIO_PATCH_COLUMN_BY_FIELD = {
  nombre: "nombre",
  siglas: "siglas",
  slug: "slug",
  color: "color",
  textColor: "text_color",
  activo: "activo",
  descripcion: "descripcion",
  softDeleted: "soft_deleted",
  softDeletedAt: "soft_deleted_at",
  mitadItemRequerido: "mitad_item_requerido",
  forzarCierre: "forzar_cierre",
  menu: "menu_json",
  envios: "envios_json",
  pagos: "pagos_json",
  menuTema: "menu_tema",
  menuFuente: "menu_fuente",
  bannerEstilo: "banner_estilo",
  logoUrl: "logo_url",
  colorPrimario: "color_primario",
  colorTexto: "color_texto",
  colorFondo: "color_fondo",
  colorCard: "color_card",
  colorTextoGeneral: "color_texto_general",
  colorBordeBtn: "color_borde_btn",
};
const COMERCIO_CONTACTO_BACKED_FIELDS = new Set([
  "forzarCierre",
  "forzarApertura",
  "forzarAperturaModo",
  "forzarAperturaSoloRetiro",
  "avisoDemora",
  "deliverySuspendido",
  "pedidoDemoradoHabilitado",
  "pedidoDemoradoUmbralMinutos",
  "mesasHabilitadas",
  "cierreTemporalNota",
  "ticketAnchoMm",
  "logoForma",
]);

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value || {}, key);
}

function isPlainObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function mergeComercioPatch(current, patch) {
  const next = { ...(current || {}) };
  for (const key of COMERCIO_PATCH_FIELDS) {
    if (hasOwn(patch, key)) next[key] = patch[key];
  }
  if (isPlainObject(patch?.contacto)) {
    const contacto = { ...(current?.contacto || {}) };
    for (const key of COMERCIO_CONTACTO_PATCH_FIELDS) {
      if (hasOwn(patch.contacto, key)) contacto[key] = patch.contacto[key];
    }
    next.contacto = contacto;
  }
  return next;
}

app.patch("/api/comercios/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const comercioId = Number(req.params.id || req.body?.id || 0);
    if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
    const patch = req.body || {};
    if (!isPlainObject(patch)) return fail(res, 400, "Payload invalido.");

    const currentRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
    if (!currentRow) return fail(res, 404, "Comercio no encontrado.");

    const current = mapComercioDbRowToModel(currentRow);
    const next = mergeComercioPatch(current, patch);
    const row = mapComercioModelToDbRow({ ...next, id: comercioId });
    const assignments = [];
    const values = [];

    for (const [field, column] of Object.entries(COMERCIO_PATCH_COLUMN_BY_FIELD)) {
      if (!hasOwn(patch, field)) continue;
      assignments.push(`${column} = ?`);
      values.push(row[column]);
    }

    const shouldUpdateContacto = hasOwn(patch, "contacto")
      || [...COMERCIO_CONTACTO_BACKED_FIELDS].some((field) => hasOwn(patch, field));
    if (shouldUpdateContacto) {
      assignments.push("contacto_json = ?");
      values.push(row.contacto_json);
    }
    if (hasOwn(patch, "tiempoCancelacion") || hasOwn(patch?.contacto, "tiempoCancelacion")) {
      assignments.push("tiempo_cancelacion = ?");
      values.push(row.tiempo_cancelacion);
    }

    if (assignments.length === 0) return ok(res, { id: comercioId, updated: false });

    await query(
      `UPDATE comercios SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [...values, comercioId],
    );
    const changedLabels = Object.keys(patch).filter((field) => field !== "updatedAt").slice(0, 8).join(", ");
    await recordAuditEvent({ actor, comercioId, action: "update", entityType: "comercio", entityId: comercioId, summary: changedLabels ? `Actualizó ${changedLabels}` : "Actualizó el comercio" });
    return ok(res, { id: comercioId, updated: true });
  } catch (error) {
    return fail(res, 500, "No se pudo actualizar el comercio.", error?.message || error);
  }
});

app.post("/api/pedidos", async (req, res) => {
  try {
    const pedido = req.body || {};
    const comercioId = Number(pedido?.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    const isManualPanelPedido = pedido?.esPedidoManual === true || String(pedido?.origenPedido || "").trim() === "manual_panel";
    let pedidoActor = null;
    if (isManualPanelPedido) {
      pedidoActor = await requireActor(req, res);
      if (!pedidoActor) return;
      if (pedidoActor.role !== "superadmin" && Number(pedidoActor.comercioId) !== comercioId) return fail(res, 403, "No autorizado.");
    }
    const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
    if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
    const comercio = mapComercioDbRowToModel(comercioRow);
    const subscription = getSubscriptionSnapshot(comercio);
    if (!subscription.canReceiveOrders) {
      return fail(res, 402, "Este comercio no puede recibir pedidos porque su suscripcion esta vencida.", subscription);
    }
    const token = normalizeTrackingToken(pedido.trackingToken);
    const receipt = existing => {
      if (!token || token !== existing.tracking_token) return fail(res, 409, "El identificador de pedido ya existe.");
      return ok(res, { id: existing.id, hora: existing.hora, created_at: existing.created_at,
        updated_at: existing.updated_at, trackingToken: token });
    };
    if (!Number.isSafeInteger(Number(pedido.id)) || Number(pedido.id) <= 0) return fail(res, 400, "Pedido inválido.");
    const prior = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ?", [pedido.id, comercioId]);
    if (prior) return receipt(prior);
    const sanitizedPedido = await sanitizePedidoPayloadForPersist({
      ...(isManualPanelPedido ? pedido : { ...publicInput(pedido), createdAt: new Date().toISOString() }),
      comercioId,
      trackingToken: /^[a-f0-9]{36}$/i.test(token || "") ? token : generateTrackingToken(),
    }, comercio);
    const row = mapPedidoModelToDbRow(sanitizedPedido);
    row.hora = toValidDate(row.hora) || new Date();
    row.created_at = toValidDate(row.created_at) || new Date();
    row.updated_at = row.created_at;
    try {
      await transaction(async (execute) => {
        await execute(
          `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,tracking_token,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.tracking_token,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at],
        );
        if (sanitizedPedido?.cupon?.usoUnico === true) {
          await execute(
            "INSERT INTO comercio_coupon_redemptions (comercio_id, coupon_code, pedido_id) VALUES (?, ?, ?)",
            [row.comercio_id, normalizeCuponCode(sanitizedPedido.cupon.codigo), row.id],
          );
        }
      });
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        const existing = await queryOne("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1", [row.id, row.comercio_id]);
        if (existing) return receipt(existing);
        if (sanitizedPedido?.cupon?.usoUnico === true) return fail(res, 400, "Este cupón ya fue utilizado.");
        return fail(res, 409, "El identificador de pedido ya existe.");
      }
      throw error;
    }
    await recordAuditEvent({ actor: pedidoActor, comercioId, action: "create", entityType: "pedido", entityId: row.id, summary: `${pedidoActor ? "Creó" : "Cliente creó"} el pedido #${row.id}`, after: sanitizedPedido });
    let push = null;
    try {
      push = await handlePushDispatch(row.comercio_id, row.id);
    } catch {
      push = null;
    }
    return ok(res, {
      id: row.id,
      hora: row.hora,
      created_at: row.created_at,
      updated_at: row.updated_at || row.created_at,
      trackingToken: row.tracking_token,
      ...(push?.data ? { push: push.data } : {}),
    });
  } catch (error) {
    if (error instanceof OrderValidationError) return fail(res, 422, error.message);
    return fail(res, 500, "No se pudo crear el pedido.");
  }
});

app.put("/api/pedidos/:id/upsert", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (!["superadmin", "comercio"].includes(actor.role)) return fail(res, 403, "No autorizado.");
    const pedido = { ...(req.body || {}), id: Number(req.params.id || req.body?.id || 0) };
    const comercioId = Number(pedido?.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== comercioId) return fail(res, 403, "No autorizado.");
    const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
    if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
    const comercio = mapComercioDbRowToModel(comercioRow);
    const subscription = getSubscriptionSnapshot(comercio);
    if (!subscription.canReceiveOrders) {
      return fail(res, 402, "Este comercio no puede operar porque su plan está vencido.", subscription);
    }
    const saved = await transaction(async (execute) => {
    const [currentRow] = await execute("SELECT comercio_id, tracking_token FROM pedidos WHERE id = ? LIMIT 1 FOR UPDATE", [pedido.id]);
    if (currentRow && Number(currentRow.comercio_id) !== comercioId) return { denied: true };
    const sanitizedPedido = await sanitizePedidoPayloadForPersist({
      ...pedido,
      trackingToken: normalizeTrackingToken(pedido?.trackingToken) || normalizeTrackingToken(currentRow?.tracking_token) || generateTrackingToken(),
    }, comercio);
    const row = mapPedidoModelToDbRow(sanitizedPedido);
    await execute(
      `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,tracking_token,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),estado=VALUES(estado),hora=VALUES(hora),cliente_json=VALUES(cliente_json),items_json=VALUES(items_json),envio_json=VALUES(envio_json),pago_json=VALUES(pago_json),total=VALUES(total),rechazado=VALUES(rechazado),urgente=VALUES(urgente),delivery_at=VALUES(delivery_at),delivery_user_id=VALUES(delivery_user_id),tracking_token=VALUES(tracking_token),created_at=VALUES(created_at),updated_at=CURRENT_TIMESTAMP,notas_internas=VALUES(notas_internas),nota_interna=VALUES(nota_interna),nota_interna_at=VALUES(nota_interna_at)`,
      [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.tracking_token,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at],
    );
    return { id: row.id, trackingToken: row.tracking_token };
    });
    if (saved.denied) return fail(res, 403, "El pedido pertenece a otro comercio.");
    return ok(res, saved);
  } catch (error) {
    return fail(res, 500, "No se pudo guardar el pedido.", error?.message || error);
  }
});

app.post("/api/pedidos/:id/calificacion", async (req, res) => {
  try {
    const pedidoId = Number(req.params.id || 0);
    if (!Number.isFinite(pedidoId) || pedidoId <= 0) return fail(res, 400, "pedidoId invalido.");
    const calificacion = normalizePedidoCalificacion(req.body?.calificacion);
    if (calificacion == null) return fail(res, 400, "Calificacion invalida. Debe estar entre 1 y 5.");

    const currentRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
    if (!currentRow) return fail(res, 404, "Pedido no encontrado.");
    const current = mapPedidoDbRowToModel(currentRow);

    const authUser = String(req.headers["x-panel-user"] || "").trim();
    const trackingPedidoToken = normalizeTrackingToken(req.headers["x-tracking-pedido-token"]);
    if (authUser) {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (actor.role === "mozo") return fail(res, 403, "No autorizado.");
      if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(current.comercioId)) return fail(res, 403, "No autorizado.");
    } else {
      if (!trackingPedidoToken) return fail(res, 401, "No autorizado.");
      const pedidoTrackingToken = normalizeTrackingToken(current.trackingToken);
      const isTokenMatch = pedidoTrackingToken && trackingPedidoToken === pedidoTrackingToken;
      if (!isTokenMatch) {
        return fail(res, 403, "No autorizado.");
      }
    }

    const estadoActual = normalizeText(current?.estado).replace(/\s+/g, "_");
    if (estadoActual !== "entregado" || current?.rechazado === true) {
      return fail(res, 409, "Solo se puede calificar un pedido entregado.");
    }
    const calificacionActual = normalizePedidoCalificacion(current?.calificacion);
    if (calificacionActual != null) {
      return fail(res, 409, "Este pedido ya fue calificado.");
    }

    const calificacionAt = new Date().toISOString();
    const row = mapPedidoModelToDbRow({
      ...current,
      calificacion,
      calificacionAt,
    });
    await query(
      "UPDATE pedidos SET cliente_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [row.cliente_json, pedidoId],
    );
    return ok(res, { id: pedidoId, calificacion, calificacionAt });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar la calificacion.", error?.message || error);
  }
});

app.patch("/api/pedidos/:id", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (actor.role === "mozo") return fail(res, 403, "No autorizado.");
    const pedidoId = Number(req.params.id || 0);
    const currentRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
    if (!currentRow) return fail(res, 404, "Pedido no encontrado.");
    const current = mapPedidoDbRowToModel(currentRow);
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(current.comercioId)) return fail(res, 403, "No autorizado.");
    const expectedUpdatedAt = String(req.body?._expectedUpdatedAt || "").trim();
    const { _expectedUpdatedAt: ignoredExpectedUpdatedAt, ...requestedChanges } = req.body || {};
    if (Object.hasOwn(requestedChanges, "comercioId") && Number(requestedChanges.comercioId) !== Number(current.comercioId)) return fail(res, 403, "No se puede mover un pedido a otro comercio.");
    const editsOrderContent = Object.hasOwn(requestedChanges, "items") || Object.hasOwn(requestedChanges, "total");
    if (editsOrderContent) {
      const currentStatus = String(current?.estado || "").trim().toLowerCase();
      if (["en_camino", "entregado", "rechazado"].includes(currentStatus) || current?.rechazado === true) {
        return fail(res, 409, "No se puede editar un pedido despachado o cerrado.");
      }
      if (!Object.hasOwn(requestedChanges, "items") || !Object.hasOwn(requestedChanges, "total")) {
        return fail(res, 400, "Para editar el pedido se deben enviar los productos y el total actualizado.");
      }
      if (!Array.isArray(requestedChanges.items) || requestedChanges.items.length === 0 || requestedChanges.items.length > 300) {
        return fail(res, 400, "El pedido debe tener entre 1 y 300 productos.");
      }
      const invalidItem = requestedChanges.items.some((item) => {
        const nombre = String(item?.nombre || "").trim();
        const qty = Math.floor(Number(item?.qty || 0));
        const precio = Number(item?.precio);
        return !nombre || !Number.isFinite(qty) || qty <= 0 || qty > 999 || !Number.isFinite(precio) || precio < 0;
      });
      const requestedTotal = Number(requestedChanges.total);
      if (invalidItem || !Number.isFinite(requestedTotal) || requestedTotal <= 0) {
        return fail(res, 400, "Los productos, cantidades, precios o el total no son válidos.");
      }
    }
    if (expectedUpdatedAt && current.updatedAt) {
      const expectedMs = new Date(expectedUpdatedAt).getTime();
      const currentMs = new Date(current.updatedAt).getTime();
      if (Number.isFinite(expectedMs) && Number.isFinite(currentMs) && expectedMs !== currentMs) {
        return fail(res, 409, "El pedido cambió en otro dispositivo. Se cargó la versión más reciente.", { code: "EDIT_CONFLICT", current });
      }
    }
    const next = sanitizeExistingPedidoPayloadForPersist({
      ...current,
      ...requestedChanges,
      id: pedidoId,
      comercioId: current.comercioId,
      trackingToken: normalizeTrackingToken(requestedChanges?.trackingToken) || normalizeTrackingToken(current.trackingToken) || generateTrackingToken(),
    });
    const row = mapPedidoModelToDbRow(next);
    const changed = await query(
      `UPDATE pedidos SET comercio_id=?,estado=?,hora=?,cliente_json=?,items_json=?,envio_json=?,pago_json=?,total=?,rechazado=?,urgente=?,delivery_at=?,delivery_user_id=?,tracking_token=?,notas_internas=?,nota_interna=?,nota_interna_at=?,updated_at=GREATEST(CURRENT_TIMESTAMP(3), updated_at + INTERVAL 1000 MICROSECOND) WHERE id=? AND updated_at=?`,
      [row.comercio_id,row.estado,toValidDate(row.hora),row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,toValidDate(row.delivery_at),row.delivery_user_id,row.tracking_token,row.notas_internas,row.nota_interna,toValidDate(row.nota_interna_at),pedidoId,currentRow.updated_at],
    );
    if (!changed.affectedRows) return fail(res, 409, "El pedido cambió en otro dispositivo.", { code: "EDIT_CONFLICT" });
    const savedRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
    const saved = savedRow ? mapPedidoDbRowToModel(savedRow) : next;
    await recordAuditEvent({ actor, comercioId: current.comercioId, action: "update", entityType: "pedido", entityId: pedidoId, summary: `Actualizó el pedido #${pedidoId}`, before: current, after: saved });
    return ok(res, {
      id: pedidoId,
      trackingToken: saved.trackingToken || row.tracking_token,
      estado: saved.estado,
      updatedAt: saved.updatedAt || new Date().toISOString(),
    });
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
    const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [req.params.id]);
    if (!pedidoRow) return ok(res, { deleted: true });
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(pedidoRow.comercio_id)) return fail(res, 403, "No autorizado.");
    const pedidoSnapshot = mapPedidoDbRowToModel(pedidoRow);
    await query("DELETE FROM pedidos WHERE id = ?", [req.params.id]);
    await recordAuditEvent({ actor, comercioId: pedidoRow.comercio_id, action: "delete", entityType: "pedido", entityId: req.params.id, summary: `Eliminó el pedido #${req.params.id} del historial`, before: pedidoSnapshot, reversible: true });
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
    if (!["superadmin", "comercio"].includes(actor.role)) return fail(res, 403, "No autorizado.");
    const user = req.body || {};
    const normalizedRole = String(user.role || "").trim().toLowerCase();
    if (!["superadmin", "comercio", "delivery", "mozo"].includes(normalizedRole)) {
      return fail(res, 400, "Rol de usuario invalido.");
    }
    user.role = normalizedRole;
    if (user.role === "superadmin" && actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede guardar superadministradores.");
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
      const duplicate = await queryOne(
        "SELECT id FROM delivery_users WHERE comercio_id = ? AND usuario = ? AND id <> COALESCE(?, -1) LIMIT 1",
        [row.comercio_id, row.usuario, row.id || null],
      );
      if (duplicate) return fail(res, 409, "Ese usuario de delivery ya existe en este comercio.");
      if (row.id) {
        const existingDelivery = await queryOne("SELECT comercio_id FROM delivery_users WHERE id = ? LIMIT 1", [row.id]);
        if (!existingDelivery) return fail(res, 404, "Usuario delivery no encontrado.");
        if (actor.role !== "superadmin" && Number(existingDelivery.comercio_id) !== Number(actor.comercioId)) return fail(res, 403, "No autorizado.");
        if (actor.role !== "superadmin" && Number(row.comercio_id) !== Number(existingDelivery.comercio_id)) return fail(res, 403, "No se puede mover un repartidor a otro comercio.");
        await query("UPDATE delivery_users SET comercio_id=?,nombre=?,usuario=?,password_hash=?,password_salt=?,activo=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND comercio_id=?", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,row.id,existingDelivery.comercio_id]);
        return ok(res, sanitizeUserForResponse({ ...user, id: `du:${row.id}` }));
      }
      const result = await query("INSERT INTO delivery_users (comercio_id,nombre,usuario,password_hash,password_salt,activo) VALUES (?,?,?,?,?,?)", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo]);
      return ok(res, sanitizeUserForResponse({ ...user, id: `du:${result.insertId}` }));
    }
    if (user.role === "mozo") {
      const mesasAccess = await getMesasComercioAccess(Number(user.comercioId));
      if (!mesasAccess.enabled) return fail(res, mesasAccess.status || 403, mesasAccess.error);
      const rawRow = mapMozoUserModelToDbRow(user);
      const row = await resolveMozoUserDbCredentialsForWrite(rawRow, user);
      if (!row) return fail(res, 400, "Faltan credenciales para guardar el usuario mozo.");
      const duplicate = await queryOne(
        "SELECT id FROM mozo_users WHERE comercio_id = ? AND usuario = ? AND id <> COALESCE(?, -1) LIMIT 1",
        [row.comercio_id, row.usuario, row.id || null],
      );
      if (duplicate) return fail(res, 409, "Ese usuario de mozo ya existe en este comercio.");
      if (row.id) {
        const existingMozo = await queryOne("SELECT comercio_id FROM mozo_users WHERE id = ? LIMIT 1", [row.id]);
        if (!existingMozo) return fail(res, 404, "Usuario mozo no encontrado.");
        if (actor.role !== "superadmin" && Number(existingMozo.comercio_id) !== Number(actor.comercioId)) return fail(res, 403, "No autorizado.");
        if (actor.role !== "superadmin" && Number(row.comercio_id) !== Number(existingMozo.comercio_id)) return fail(res, 403, "No se puede mover un mozo a otro comercio.");
        await query("UPDATE mozo_users SET comercio_id=?,nombre=?,usuario=?,password_hash=?,password_salt=?,activo=?,permissions_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,row.permissions_json,row.id]);
        return ok(res, sanitizeUserForResponse({ ...user, id: `mz:${row.id}` }));
      }
      const result = await query("INSERT INTO mozo_users (comercio_id,nombre,usuario,password_hash,password_salt,activo,permissions_json) VALUES (?,?,?,?,?,?,?)", [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,row.permissions_json]);
      return ok(res, sanitizeUserForResponse({ ...user, id: `mz:${result.insertId}` }));
    }
    const rawRow = mapPanelUserModelToDbRow(user);
    const row = await resolvePanelUserDbCredentialsForWrite(rawRow, user);
    if (!row) return fail(res, 400, "Faltan credenciales para guardar el usuario.");
    await query(
      `INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo,auth_scope_id)
       VALUES (?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE role=VALUES(role),comercio_id=VALUES(comercio_id),nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=VALUES(activo),auth_scope_id=VALUES(auth_scope_id),updated_at=CURRENT_TIMESTAMP`,
      [row.user_id,row.role,row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo,Number(row.comercio_id) || 0],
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
    const seedEnabled = String(process.env.ENABLE_DB_SEED || "").trim().toLowerCase() === "true";
    const configuredSecret = String(process.env.DB_SEED_SECRET || "").trim();
    const requestedSecret = String(req.headers["x-seed-secret"] || "").trim();
    if (!seedEnabled || !configuredSecret || requestedSecret !== configuredSecret) return fail(res, 404, "No disponible.");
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
        const row = mapPedidoModelToDbRow({
          ...pedido,
          trackingToken: normalizeTrackingToken(pedido?.trackingToken) || generateTrackingToken(),
        });
        await query(`INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,tracking_token,created_at,updated_at,notas_internas,nota_interna,nota_interna_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.tracking_token,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at]);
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
    const actor = await requireActor(req, res);
    if (!actor) return;
    const input = req.body || {};
    const requestedComercioId = Number(input.comercioId || actor.comercioId || 0) || null;
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(requestedComercioId)) return fail(res, 403, "No autorizado.");
    const subscription = input.subscription || {};
    const endpoint = String(subscription?.endpoint || "").trim();
    const p256dh = String(subscription?.keys?.p256dh || "").trim();
    const auth = String(subscription?.keys?.auth || "").trim();
    if (!endpoint || !p256dh || !auth) return fail(res, 400, "Suscripcion push invalida.");
    await query(
      `INSERT INTO push_subscriptions (comercio_id,user_id,usuario,endpoint,p256dh,auth,enabled,user_agent,last_seen_at)
       VALUES (?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),user_id=VALUES(user_id),usuario=VALUES(usuario),p256dh=VALUES(p256dh),auth=VALUES(auth),enabled=VALUES(enabled),user_agent=VALUES(user_agent),last_seen_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP`,
      [requestedComercioId, actor.id || input.userId || null, actor.usuario || input.usuario || null, endpoint, p256dh, auth, input.enabled !== false ? 1 : 0, String(input.userAgent || req.headers["user-agent"] || "").slice(0, 500)],
    );
    return ok(res, { endpoint });
  } catch (error) {
    return fail(res, 500, "No se pudo guardar la suscripcion push.", error?.message || error);
  }
});

app.patch("/api/push-subscriptions/by-endpoint", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    const endpoint = String(req.body?.endpoint || "").trim();
    if (!endpoint) return ok(res, { updated: false });
    const subscriptionRow = await queryOne("SELECT comercio_id FROM push_subscriptions WHERE endpoint = ? LIMIT 1", [endpoint]);
    if (!subscriptionRow) return ok(res, { updated: false });
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== Number(subscriptionRow.comercio_id)) return fail(res, 403, "No autorizado.");
    await query("UPDATE push_subscriptions SET enabled = ?, last_seen_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE endpoint = ?", [req.body?.enabled !== false ? 1 : 0, endpoint]);
    return ok(res, { updated: true });
  } catch (error) {
    return fail(res, 500, "No se pudo actualizar la suscripcion push.", error?.message || error);
  }
});

app.post("/api/public-register", async (req, res) => {
  try {
    if (!dbReady()) return fail(res, 503, "El registro online no esta disponible en este momento.");
    const nombre = String(req.body?.nombre || "").trim().replace(/\s+/g, " ");
    const email = toLowerTrim(req.body?.email);
    const telefono = String(req.body?.telefono || "").trim().replace(/\s+/g, " ");
    const telefonoDigits = telefono.replace(/\D/g, "");
    const usuario = toLowerTrim(req.body?.usuario);
    const password = String(req.body?.password || "");
    const selectedPlan = await getSubscriptionPlan(req.body?.planId);
    const slug = publicComercioSlug(nombre);
    if (nombre.length < 2 || nombre.length > 100) return fail(res, 400, "Ingresa un nombre de comercio valido.");
    if (!slug) return fail(res, 400, "No se pudo generar una direccion para el comercio.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail(res, 400, "Ingresa un correo electronico valido.");
    if (!/^[+\d\s().-]+$/.test(telefono) || telefono.length > 32 || telefonoDigits.length < 8 || telefonoDigits.length > 15) return fail(res, 400, "Ingresa un numero de WhatsApp valido, con codigo de area.");
    if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return fail(res, 400, "El usuario no tiene un formato valido.");
    if (password.length < 6 || password.length > 128) return fail(res, 400, "La contrasena debe tener entre 6 y 128 caracteres.");
    if (!canAttemptPublicRegistration(req.ip)) return fail(res, 429, "Alcanzaste el limite de intentos. Intenta nuevamente mas tarde.");

    const passwordSalt = randomHex(16);
    const passwordHash = sha256Hex(`${passwordSalt}:${password}`);
    const registration = await transaction(async (execute) => {
      const one = async (sql, params) => {
        const rows = await execute(sql, params);
        return Array.isArray(rows) ? rows[0] || null : null;
      };
      const existingSlug = await one("SELECT id,nombre,slug,trial_ends_at FROM comercios WHERE slug = ? LIMIT 1", [slug]);
      const existingUser = existingSlug
        ? await one("SELECT user_id,comercio_id FROM panel_users WHERE role = 'comercio' AND usuario = ? AND comercio_id = ? LIMIT 1", [usuario, existingSlug.id])
        : null;
      const existingEmail = await one("SELECT id FROM comercios WHERE JSON_VALID(contacto_json) AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(contacto_json, '$.registroEmail'))) = ? LIMIT 1", [email]);

      if (existingEmail && (!existingSlug || Number(existingEmail.id) !== Number(existingSlug.id))) {
        const error = new Error("Ese correo electronico ya esta asociado a otro comercio.");
        error.code = "PUBLIC_REGISTER_DUPLICATE";
        throw error;
      }

      // Si una respuesta anterior se interrumpio entre ambos INSERT, el reintento
      // completa el acceso del comercio en lugar de dejarlo creado sin poder entrar.
      if (existingSlug) {
        if (existingUser && Number(existingUser.comercio_id) === Number(existingSlug.id)) {
          await execute("UPDATE comercios SET contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.registroEmail', ?, '$.telefono', ?) WHERE id = ?", [email, telefono, existingSlug.id]);
          return { comercioId: Number(existingSlug.id), nombre: existingSlug.nombre, usuario, trialEndsAt: existingSlug.trial_ends_at, menuUrl: `/menu/${existingSlug.slug}`, accessUrl: `/${existingSlug.slug}`, alreadyRegistered: true };
        }
        if (!existingUser) {
          await execute("UPDATE comercios SET contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.registroEmail', ?, '$.telefono', ?) WHERE id = ?", [email, telefono, existingSlug.id]);
          await execute(
            "INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo,auth_scope_id) VALUES (?,?,?,?,?,?,?,1,?) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=1,auth_scope_id=VALUES(auth_scope_id),updated_at=CURRENT_TIMESTAMP",
            [`comercio:${existingSlug.id}`, "comercio", existingSlug.id, existingSlug.nombre, usuario, passwordHash, passwordSalt, Number(existingSlug.id)],
          );
          return { comercioId: Number(existingSlug.id), nombre: existingSlug.nombre, usuario, trialEndsAt: existingSlug.trial_ends_at, menuUrl: `/menu/${existingSlug.slug}`, accessUrl: `/${existingSlug.slug}`, recovered: true };
        }
        const error = new Error("Ya existe un comercio con ese nombre. Usa un nombre diferente.");
        error.code = "PUBLIC_REGISTER_DUPLICATE";
        throw error;
      }
      const comercio = {
        nombre,
        siglas: publicComercioSiglas(nombre),
        slug,
        color: "#E6F1FB",
        textColor: "#0C447C",
        activo: true,
        descripcion: "",
        menu: [],
        envios: [],
        pagos: [],
        mesasHabilitadas: selectedPlan.mesasHabilitadas,
        contacto: {
          instagram: "",
          telefono,
          direccion: "",
          banner: "",
          horarios: [],
          transferencia: {},
          mesasHabilitadas: selectedPlan.mesasHabilitadas,
          registroEmail: email,
          emailVerificationRequired: true,
          emailVerifiedAt: null,
          gestionPedidos: "",
          pedidosWhatsapp: "",
          onboardingRequired: true,
          onboardingDismissed: false,
          adminAuth: { usuario, passwordHash, passwordSalt, activo: true },
        },
      };
      const row = mapComercioModelToDbRow(comercio);
      row.contacto_json = JSON.stringify({
        ...JSON.parse(row.contacto_json),
        registroEmail: email,
        telefono,
        mesasHabilitadas: selectedPlan.mesasHabilitadas,
        emailVerificationRequired: true,
        emailVerifiedAt: null,
        gestionPedidos: "",
        pedidosWhatsapp: "",
        onboardingRequired: true,
        onboardingDismissed: false,
      });
      const trialEndsAt = addOneMonth(new Date()).toISOString();
      const insertResult = await execute(
        "INSERT INTO comercios (nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn,subscription_status,trial_ends_at,paid_until,plan_id,billing_amount,billing_currency,subscription_notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          row.nombre, row.siglas, row.slug, row.color, row.text_color, row.activo, row.descripcion,
          row.soft_deleted, row.soft_deleted_at, row.mitad_item_requerido, row.forzar_cierre, row.tiempo_cancelacion,
          row.contacto_json, row.menu_json, row.envios_json, row.pagos_json, row.menu_tema, row.menu_fuente,
          row.banner_estilo, row.logo_url, row.color_primario, row.color_texto, row.color_fondo, row.color_card,
          row.color_texto_general, row.color_borde_btn, "trial", formatMysqlDate(trialEndsAt), null, selectedPlan.id, selectedPlan.amount, "ARS", null,
        ],
      );
      const comercioId = Number(insertResult?.insertId || 0);
      if (!Number.isFinite(comercioId) || comercioId <= 0) throw new Error("No se pudo generar la ID del comercio.");
      await execute(
        "INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo,auth_scope_id) VALUES (?,?,?,?,?,?,?,1,?)",
        [`comercio:${comercioId}`, "comercio", comercioId, nombre, usuario, passwordHash, passwordSalt, comercioId],
      );
      return { comercioId, nombre, usuario, telefono, email, userId: `comercio:${comercioId}`, trialEndsAt, menuUrl: `/menu/${slug}`, accessUrl: `/${slug}`, planId: selectedPlan.id, emailVerificationRequired: true };
    });
    let verificationEmailSent = false;
    if (registration.emailVerificationRequired && registration.userId) {
      try {
        await queueVerificationEmail({
          user_id: registration.userId,
          role: "comercio",
          comercio_id: registration.comercioId,
          nombre: registration.nombre,
          email: registration.email,
        });
        verificationEmailSent = true;
      } catch (mailError) {
        console.error("El comercio fue creado, pero no se pudo enviar la verificacion:", mailError?.message || mailError);
      }
    }
    const { userId: _userId, ...safeRegistration } = registration;
    return ok(res, { ...safeRegistration, verificationEmailSent });
  } catch (error) {
    if (error?.code === "PUBLIC_REGISTER_DUPLICATE") return fail(res, 409, error.message);
    if (error?.code === "ER_DUP_ENTRY") return fail(res, 409, "Ese nombre de comercio o usuario ya esta en uso.");
    return fail(res, 500, "No se pudo crear el comercio. Intenta nuevamente.", error?.message || error);
  }
});

app.post("/api/panel-admin", async (req, res) => {
  try {
    const action = String(req.body?.action || "");
    const payload = req.body?.payload || {};
    const auth = req.body?.auth || {};
    const actor = await requireActor(req, res, auth, {
      // Un comercio vencido necesita autenticarse para poder iniciar su renovacion.
      enforceSubscription: action !== "create_subscription_checkout",
    });
    if (!actor) return;

    if (action === "get_subscription_plans") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar los precios de los planes.");
      return ok(res, { plans: Object.values(await getSubscriptionPlans()) });
    }

    if (action === "update_subscription_plans") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar los precios de los planes.");
      const requestedPlans = Array.isArray(payload?.plans) ? payload.plans : [];
      const normalizedPlans = ["pedidos", "pedidos_mesas"].map((planId) => {
        const requested = requestedPlans.find((plan) => normalizeSubscriptionPlanId(plan?.id) === planId && String(plan?.id || "").trim().toLowerCase() === planId);
        const amount = Number(requested?.amount);
        if (!requested || !Number.isFinite(amount) || amount < 0 || amount > 999999999) {
          return { error: `Precio invalido para el plan ${planId}.` };
        }
        return { id: planId, amount: Math.round(amount * 100) / 100, currency: "ARS" };
      });
      const invalidPlan = normalizedPlans.find((plan) => plan.error);
      if (invalidPlan) return fail(res, 400, invalidPlan.error);
      await transaction(async (execute) => {
        for (const plan of normalizedPlans) {
          await execute(
            "INSERT INTO subscription_plan_settings (plan_id, amount, currency) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE amount = VALUES(amount), currency = VALUES(currency), updated_at = CURRENT_TIMESTAMP",
            [plan.id, plan.amount, plan.currency],
          );
        }
      });
      return ok(res, { plans: Object.values(await getSubscriptionPlans()) });
    }

    if (action === "get_global_announcements") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar avisos globales.");
      const rows = await query("SELECT * FROM global_announcements ORDER BY active DESC, created_at DESC, id DESC");
      return ok(res, { announcements: rows.map(mapGlobalAnnouncementRow) });
    }

    if (action === "create_global_announcement") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar avisos globales.");
      const announcement = normalizeGlobalAnnouncement(payload.announcement);
      if (announcement.error) return fail(res, 400, announcement.error);
      const expiresAt = announcement.durationHours === null
        ? null
        : formatMysqlDate(new Date(Date.now() + announcement.durationHours * 60 * 60 * 1000));
      await query(
        "INSERT INTO global_announcements (message, tone, active, expires_at, created_by) VALUES (?, ?, ?, ?, ?)",
        [announcement.message, announcement.tone, announcement.active ? 1 : 0, expiresAt, String(actor.usuario || actor.nombre || "superadmin").slice(0, 255)],
      );
      const rows = await query("SELECT * FROM global_announcements ORDER BY active DESC, created_at DESC, id DESC");
      return ok(res, { announcements: rows.map(mapGlobalAnnouncementRow) });
    }

    if (action === "update_global_announcement") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar avisos globales.");
      const announcementId = Number(payload.announcementId || 0);
      if (!Number.isFinite(announcementId) || announcementId <= 0) return fail(res, 400, "announcementId invalido.");
      const current = await queryOne("SELECT * FROM global_announcements WHERE id = ? LIMIT 1", [announcementId]);
      if (!current) return fail(res, 404, "Aviso no encontrado.");
      const announcement = normalizeGlobalAnnouncement({
        message: payload.announcement?.message ?? current.message,
        tone: payload.announcement?.tone ?? current.tone,
        active: payload.announcement?.active ?? Boolean(Number(current.active)),
      });
      if (announcement.error) return fail(res, 400, announcement.error);
      await query(
        "UPDATE global_announcements SET message = ?, tone = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [announcement.message, announcement.tone, announcement.active ? 1 : 0, announcementId],
      );
      const rows = await query("SELECT * FROM global_announcements ORDER BY active DESC, created_at DESC, id DESC");
      return ok(res, { announcements: rows.map(mapGlobalAnnouncementRow) });
    }

    if (action === "delete_global_announcement") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar avisos globales.");
      const announcementId = Number(payload.announcementId || 0);
      if (!Number.isFinite(announcementId) || announcementId <= 0) return fail(res, 400, "announcementId invalido.");
      const result = await query("DELETE FROM global_announcements WHERE id = ?", [announcementId]);
      if (!result?.affectedRows) return fail(res, 404, "Aviso no encontrado.");
      const rows = await query("SELECT * FROM global_announcements ORDER BY active DESC, created_at DESC, id DESC");
      return ok(res, { announcements: rows.map(mapGlobalAnnouncementRow) });
    }

    if (action === "create_subscription_checkout") {
      const comercioId = Number(payload.comercioId || actor.comercioId || 0);
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (!canManageComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
      return fail(res, 410, "Las suscripciones se gestionan unicamente por transferencia.");
    }

    if (action === "create_comercio") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede crear comercios.");
      const comercio = payload.comercio || {};
      const adminUser = payload.adminUser || {};
      const usuario = toLowerTrim(adminUser.usuario);
      const nombre = String(adminUser.nombre || comercio.nombre || "");
      const password = String(adminUser.password || "");
      if (!usuario || password.length < 6) return fail(res, 400, "Usuario/contrasena invalida para comercio.");
      const passwordSalt = randomHex(16);
      const passwordHash = sha256Hex(`${passwordSalt}:${password}`);
      const selectedPlan = await getSubscriptionPlan(comercio.planId || "pedidos");
      const safeSlug = publicComercioSlug(comercio.slug || comercio.nombre);
      if (!safeSlug) return fail(res, 400, "No se pudo generar una direccion valida para el comercio.");
      const row = mapComercioModelToDbRow({
        ...comercio,
        slug: safeSlug,
        contacto: {
          ...(comercio.contacto || {}),
          gestionPedidos: "",
          pedidosWhatsapp: "",
          onboardingRequired: true,
          onboardingDismissed: false,
          adminAuth: { usuario, passwordHash, passwordSalt, activo: true },
        },
      });
      const trialEndsAt = addOneMonth(new Date()).toISOString();
      const comercioId = await transaction(async (execute) => {
        const inserted = await execute(
          "INSERT INTO comercios (nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn,subscription_status,trial_ends_at,paid_until,plan_id,billing_amount,billing_currency,subscription_notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [row.nombre,row.siglas,row.slug,row.color,row.text_color,row.activo,row.descripcion,row.soft_deleted,row.soft_deleted_at,row.mitad_item_requerido,row.forzar_cierre,row.tiempo_cancelacion,row.contacto_json,row.menu_json,row.envios_json,row.pagos_json,row.menu_tema,row.menu_fuente,row.banner_estilo,row.logo_url,row.color_primario,row.color_texto,row.color_fondo,row.color_card,row.color_texto_general,row.color_borde_btn,"trial",formatMysqlDate(trialEndsAt),null,selectedPlan.id,selectedPlan.amount,selectedPlan.currency || "ARS",null],
        );
        const insertedId = Number(inserted?.insertId || 0);
        if (!Number.isFinite(insertedId) || insertedId <= 0) throw new Error("No se pudo generar la ID del comercio.");
        await execute(
          "INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo,auth_scope_id) VALUES (?,?,?,?,?,?,?,1,?)",
          [`comercio:${insertedId}`, "comercio", insertedId, nombre, usuario, passwordHash, passwordSalt, insertedId],
        );
        return insertedId;
      });
      return ok(res, { comercioId, usuario, trialEndsAt });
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
      await query(`INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo,auth_scope_id) VALUES (?,?,?,?,?,?,?,1,?) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=1,auth_scope_id=VALUES(auth_scope_id),updated_at=CURRENT_TIMESTAMP`, [`comercio:${comercioId}`, "comercio", comercioId, comercio.nombre, nextUsuario, passwordHash, passwordSalt, comercioId]);
      return ok(res, { comercioId, usuario: nextUsuario });
    }

    if (action === "get_comercio_subscription") {
      const comercioId = Number(payload.comercioId || 0);
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (actor.role !== "superadmin" && !canManageComercio(actor, comercioId)) return fail(res, 403, "No autorizado.");
      const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
      const payments = await query("SELECT * FROM comercio_subscription_payments WHERE comercio_id = ? ORDER BY paid_at DESC, id DESC", [comercioId]);
      const comercio = sanitizeComercioForResponse(mapComercioDbRowToModel(comercioRow));
      const responsePayments = payments.map(mapSubscriptionPaymentRow).map((payment) => {
        if (actor.role === "superadmin") return payment;
        const { notes, createdBy, ...paymentForComercio } = payment;
        return paymentForComercio;
      });
      if (actor.role !== "superadmin") comercio.subscriptionNotes = "";
      return ok(res, { comercio, payments: responsePayments });
    }

    if (action === "update_comercio_subscription") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede administrar suscripciones.");
      const comercioId = Number(payload.comercioId || 0);
      const subscription = payload.subscription || {};
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      const status = normalizeSubscriptionStatus(subscription.status, "active");
      const trialEndsAt = subscription.trialEndsAt ? formatMysqlDate(subscription.trialEndsAt) : null;
      const paidUntil = subscription.paidUntil ? formatMysqlDate(subscription.paidUntil) : null;
      if (subscription.trialEndsAt && !trialEndsAt) return fail(res, 400, "Fecha de finalizacion de prueba invalida.");
      if (subscription.paidUntil && !paidUntil) return fail(res, 400, "Fecha de vigencia invalida.");
      const amount = Number(subscription.billingAmount || 0);
      if (!Number.isFinite(amount) || amount < 0) return fail(res, 400, "Monto de abono invalido.");
      const selectedPlan = await getSubscriptionPlan(subscription.planId);
      await query(
        "UPDATE comercios SET subscription_status = ?, trial_ends_at = ?, paid_until = ?, plan_id = ?, billing_amount = ?, billing_currency = ?, subscription_notes = ?, contacto_json = JSON_SET(COALESCE(contacto_json, JSON_OBJECT()), '$.mesasHabilitadas', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [status, trialEndsAt, paidUntil, selectedPlan.id, amount, String(subscription.billingCurrency || "ARS").toUpperCase().slice(0, 3), String(subscription.notes || ""), selectedPlan.mesasHabilitadas, comercioId],
      );
      const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
      return ok(res, { comercio: sanitizeComercioForResponse(mapComercioDbRowToModel(comercioRow)) });
    }

    if (action === "register_comercio_payment") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede registrar pagos.");
      const comercioId = Number(payload.comercioId || 0);
      const payment = payload.payment || {};
      const amount = Number(payment.amount || 0);
      const paymentMethod = String(payment.paymentMethod || "").trim();
      const periodUntil = formatMysqlDate(payment.periodUntil);
      const paidAt = formatMysqlDate(payment.paidAt || new Date().toISOString());
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (!Number.isFinite(amount) || amount <= 0) return fail(res, 400, "El monto debe ser mayor a cero.");
      if (!paymentMethod) return fail(res, 400, "Indica el medio de pago.");
      if (!periodUntil) return fail(res, 400, "Indica hasta cuando queda activo el servicio.");
      const comercioRow = await queryOne("SELECT id FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
      await query(
        "INSERT INTO comercio_subscription_payments (comercio_id,amount,currency,payment_method,status,period_from,period_until,paid_at,reference,notes,created_by) VALUES (?,?,?,?, 'confirmed',?,?,?,?,?,?)",
        [comercioId, amount, String(payment.currency || "ARS").toUpperCase().slice(0, 3), paymentMethod.slice(0, 64), formatMysqlDate(payment.periodFrom), periodUntil, paidAt, String(payment.reference || "").slice(0, 255), String(payment.notes || ""), String(actor.usuario || actor.nombre || "superadmin")],
      );
      await query(
        "UPDATE comercios SET subscription_status = 'active', paid_until = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [periodUntil, comercioId],
      );
      const nextComercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      const payments = await query("SELECT * FROM comercio_subscription_payments WHERE comercio_id = ? ORDER BY paid_at DESC, id DESC", [comercioId]);
      return ok(res, { comercio: sanitizeComercioForResponse(mapComercioDbRowToModel(nextComercioRow)), payments: payments.map(mapSubscriptionPaymentRow) });
    }

    if (action === "delete_comercio_payment") {
      if (actor.role !== "superadmin") return fail(res, 403, "Solo superadmin puede eliminar pagos.");
      const comercioId = Number(payload.comercioId || 0);
      const paymentId = Number(payload.paymentId || 0);
      if (!Number.isFinite(comercioId) || comercioId <= 0) return fail(res, 400, "comercioId invalido.");
      if (!Number.isFinite(paymentId) || paymentId <= 0) return fail(res, 400, "paymentId invalido.");

      const comercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      if (!comercioRow) return fail(res, 404, "Comercio no encontrado.");
      const paymentRow = await queryOne("SELECT id FROM comercio_subscription_payments WHERE id = ? AND comercio_id = ? LIMIT 1", [paymentId, comercioId]);
      if (!paymentRow) return fail(res, 404, "Pago no encontrado.");

      await query("DELETE FROM comercio_subscription_payments WHERE id = ? AND comercio_id = ?", [paymentId, comercioId]);
      const payments = await query("SELECT * FROM comercio_subscription_payments WHERE comercio_id = ? ORDER BY paid_at DESC, id DESC", [comercioId]);
      const latestPayment = [...payments].sort((a, b) => {
        const untilA = toValidDate(a?.period_until)?.getTime() || 0;
        const untilB = toValidDate(b?.period_until)?.getTime() || 0;
        return untilB - untilA || Number(b?.id || 0) - Number(a?.id || 0);
      })[0] || null;
      const trialEndsAt = toValidDate(comercioRow.trial_ends_at);
      const hasTrialRemaining = trialEndsAt && trialEndsAt > new Date();
      const nextStatus = latestPayment ? "active" : (hasTrialRemaining ? "trial" : "past_due");
      const paidUntil = latestPayment?.period_until || null;

      await query(
        "UPDATE comercios SET subscription_status = ?, paid_until = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [nextStatus, paidUntil, comercioId],
      );
      const nextComercioRow = await queryOne("SELECT * FROM comercios WHERE id = ? LIMIT 1", [comercioId]);
      return ok(res, {
        comercio: sanitizeComercioForResponse(mapComercioDbRowToModel(nextComercioRow)),
        payments: payments.map(mapSubscriptionPaymentRow),
      });
    }

    if (action === "get_mercadopago_config") {
      const comercioId = Number(payload.comercioId || 0);
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      const cfg = await fetchMercadoPagoConfig(comercioId);
      return ok(res, {
        comercioId, enabled: cfg.enabled, hasAccessToken: cfg.hasAccessToken,
        hasPublicKey: cfg.hasPublicKey, publicKey: cfg.publicKey, useSandbox: cfg.useSandbox,
        accessTokenMasked: cfg.hasAccessToken ? "••••••••" : "",
      });
    }

    if (action === "upsert_mercadopago_config") {
      const comercioId = Number(payload.comercioId || 0);
      if (!canManageComercio(actor, comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      await query(`INSERT INTO comercio_payment_settings (comercio_id,mp_public_key,mp_access_token,mp_use_sandbox) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE mp_public_key=VALUES(mp_public_key),mp_access_token=COALESCE(NULLIF(VALUES(mp_access_token), ''), mp_access_token),mp_use_sandbox=VALUES(mp_use_sandbox),updated_at=CURRENT_TIMESTAMP`, [comercioId, String(payload.publicKey || ""), String(payload.accessToken || "").trim(), payload.useSandbox === true ? 1 : 0]);
      const cfg = await fetchMercadoPagoConfig(comercioId);
      return ok(res, {
        comercioId, enabled: cfg.enabled, hasAccessToken: cfg.hasAccessToken,
        hasPublicKey: cfg.hasPublicKey, publicKey: cfg.publicKey, useSandbox: cfg.useSandbox,
        accessTokenMasked: cfg.hasAccessToken ? "••••••••" : "",
      });
    }

    if (action === "reject_pedido") {
      const pedidoId = Number(payload.pedidoId || 0);
      const pedidoRow = await queryOne("SELECT * FROM pedidos WHERE id = ? LIMIT 1", [pedidoId]);
      if (!pedidoRow) return fail(res, 404, "Pedido no encontrado.");
      const pedido = mapPedidoDbRowToModel(pedidoRow);
      if (!canManageComercio(actor, pedido.comercioId) && actor.role !== "superadmin") return fail(res, 403, "No autorizado.");
      const motivoRechazoCodigo = String(payload.motivoRechazoCodigo || "").trim() || "otro";
      const motivoRechazoTexto = String(payload.motivoRechazoTexto || "").trim();
      if (!motivoRechazoTexto) return fail(res, 400, "El motivo de rechazo es obligatorio.");
      const motivoRechazoAt = new Date().toISOString();
      const row = mapPedidoModelToDbRow({
        ...pedido,
        estado: "rechazado",
        rechazado: true,
        motivoRechazoCodigo,
        motivoRechazoTexto,
        motivoRechazoAt,
      });
      await query(
        "UPDATE pedidos SET estado = 'rechazado', rechazado = 1, cliente_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [row.cliente_json, pedidoId],
      );
      return ok(res, {
        pedidoId,
        estado: "rechazado",
        rechazado: true,
        motivoRechazoCodigo,
        motivoRechazoTexto,
        motivoRechazoAt,
      });
    }

    return fail(res, 400, "Accion no soportada.");
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") return fail(res, 409, "Ya existe un comercio con ese nombre o direccion.");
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
      const row = await queryOne("SELECT * FROM comercios WHERE id = ?", [comercioId]);
      if (!row || commerceCurrency(mapComercioDbRowToModel(row)).code !== "ARS") {
        return ok(res, { enabled: false, reason: "Mercado Pago requiere pesos argentinos." });
      }
      return ok(res, { enabled: cfg.enabled, reason: cfg.reason });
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

app.all("/api/mercadopago/subscriptions/webhook", async (req, res) => {
  try {
    const body = req.method === "POST" ? (req.body || {}) : {};
    const topic = String(body?.type || body?.topic || req.query?.type || req.query?.topic || "").trim().toLowerCase();
    const resourceId = getWebhookDataId(req, body);
    if (!resourceId) return ok(res, { ignored: true, reason: "missing_resource_id" });
    if (!verifySubscriptionWebhookSignature(req, resourceId)) return fail(res, 401, "Firma de webhook de Mercado Pago invalida.");

    if (topic === "subscription_authorized_payment") {
      const result = await processSubscriptionAuthorizedPayment(resourceId);
      if (result.error) return fail(res, result.status || 500, result.error, result.details || null);
      return ok(res, result.data);
    }

    if (topic === "subscription_preapproval") {
      const preapprovalRequest = await mercadoPagoSubscriptionRequest(`/preapproval/${encodeURIComponent(resourceId)}`);
      if (preapprovalRequest.error) return fail(res, preapprovalRequest.status || 500, preapprovalRequest.error, preapprovalRequest.details || null);
      const preapproval = preapprovalRequest.data || {};
      const externalReference = String(preapproval.external_reference || "");
      const comercioId = Number(externalReference.replace("pedidosimple-subscription:", ""));
      if (Number.isFinite(comercioId) && comercioId > 0) {
        await query(
          "UPDATE comercio_mercadopago_subscriptions SET status = ?, checkout_url = COALESCE(?, checkout_url), updated_at = CURRENT_TIMESTAMP WHERE comercio_id = ? AND preapproval_id = ?",
          [String(preapproval.status || "pending").slice(0, 32), String(preapproval.init_point || "").trim() || null, comercioId, resourceId],
        );
      }
      return ok(res, { comercioId: comercioId || null, preapprovalId: resourceId, status: String(preapproval.status || "pending") });
    }

    return ok(res, { ignored: true, reason: "unsupported_topic" });
  } catch (error) {
    return fail(res, 500, "Error en webhook de suscripciones Mercado Pago.", error?.message || error);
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
    const result = await transaction(async execute => {
      const [pedidoRow] = await execute("SELECT * FROM pedidos WHERE id = ? AND comercio_id = ? LIMIT 1 FOR UPDATE", [pedidoId, comercioId]);
      if (!pedidoRow) return { ignored: true, reason: "pedido_not_found" };
      const pedido = mapPedidoDbRowToModel(pedidoRow);
      if (!isMercadoPagoMethod(pedido.pago?.metodo) || !acceptPayment(pedido, payment)) return { ignored: true };
      const pagoActualizado = {
        ...(pedido.pago || {}),
        mpProviderUpdatedAt: payment.date_last_updated || null,
        estado: normalizePaymentState(payment.status),
        mpPaymentId: paymentId,
        mpPaymentStatus: String(payment.status || ""),
        mpStatusDetail: String(payment.status_detail || ""),
        mpApprovedAt: payment.date_approved || null,
        mpUpdatedAt: new Date().toISOString(),
      };
      await execute("UPDATE pedidos SET pago_json = ?, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND comercio_id = ?", [JSON.stringify(pagoActualizado), pedidoId, comercioId]);
      return { pedidoId, comercioId, paymentId, estadoPago: pagoActualizado.estado };
    });
    return ok(res, result);
  } catch (error) {
    return fail(res, 500, "Error en webhook de Mercado Pago.", error?.message || error);
  }
});

app.post("/api/push-dispatch", async (req, res) => {
  try {
    const actor = await requireActor(req, res);
    if (!actor) return;
    if (actor.role === "mozo" || actor.role === "delivery") return fail(res, 403, "No autorizado.");
    const comercioId = Number(req.body?.comercioId || 0);
    const pedidoId = Number(req.body?.pedidoId || 0);
    if (comercioId <= 0 || pedidoId <= 0) return fail(res, 400, "comercioId/pedidoId invalidos.");
    if (actor.role !== "superadmin" && Number(actor.comercioId) !== comercioId) return fail(res, 403, "No autorizado.");
    const result = await handlePushDispatch(comercioId, pedidoId);
    if (result.error) return fail(res, result.status || 400, result.error, result.details || null);
    return ok(res, result.data);
  } catch (error) {
    return fail(res, 500, "No se pudo enviar push.", error?.message || error);
  }
});

if (fs.existsSync(distDir)) {
  const noIndexPaths = ["/login", "/crear-comercio", "/delivery", "/mozo", "/panel", "/mesas", "/suscripcion-exitosa", "/recuperar-cuenta", "/restablecer-contrasena", "/verificar-email", "/menu", "/seguimiento"];
  app.use((req, res, next) => {
    const requestPath = String(req.path || "").replace(/\/+$/, "") || "/";
    const isStaffAccessPath = /^\/[^/]+\/(delivery|mozo)$/i.test(requestPath);
    const shouldNoIndex = noIndexPaths.some((pathPrefix) => {
      if (pathPrefix === "/menu") return requestPath === "/menu";
      return requestPath === pathPrefix || requestPath.startsWith(`${pathPrefix}/`);
    });
    if (isStaffAccessPath || shouldNoIndex) res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
  });
  app.use(express.static(distDir));

  app.get(/^\/menu\/([^/?#]+)/, async (req, res, next) => {
    const rawSlug = req.params[0] || "";
    const slug = toLowerTrim(decodeURIComponent(rawSlug));
    if (!slug || RESERVED_COMERCIO_SLUGS.has(slug)) return next();

    try {
      if (dbReady()) {
        const row = await queryOne(
          "SELECT id, nombre, slug, descripcion, logo_url, contacto_json FROM comercios WHERE slug = ? AND activo = 1 AND (soft_deleted = 0 OR soft_deleted IS NULL) LIMIT 1",
          [slug]
        );
        if (row) {
          const templatePath = path.join(distDir, fs.existsSync(path.join(distDir, "app-shell.html")) ? "app-shell.html" : "index.html");
          const templateHtml = await fs.promises.readFile(templatePath, "utf8");
          const origin = getPublicAppBaseUrl(req);
          const contacto = parseJson(row.contacto_json, {});
          const rawLogo = String(row.logo_url || "").trim();
          const contactoLogo = String(contacto?.logoUrl || "").trim();
          const effectiveLogo = (contactoLogo && (!rawLogo || contactoLogo.length > rawLogo.length))
            ? contactoLogo
            : (rawLogo || contactoLogo || null);
          const customHtml = renderCommerceMenuHtml({
            templateHtml,
            comercio: {
              nombre: row.nombre,
              descripcion: row.descripcion,
              logoUrl: effectiveLogo,
              contacto,
            },
            origin,
            slug,
          });
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
          return res.send(customHtml);
        }
      }
    } catch (error) {
      console.error("Error sirviendo OpenGraph para menu:", error);
    }
    next();
  });

  app.get(/^(?!\/api).*/, (req, res) => {
    const reqPath = String(req.path || "");
    // Never serve index.html for missing static assets/chunks.
    if (reqPath.startsWith("/assets/") || path.extname(reqPath)) {
      return res.status(404).end();
    }
    res.sendFile(path.join(distDir, fs.existsSync(path.join(distDir, "app-shell.html")) ? "app-shell.html" : "index.html"));
  });
}

app.listen(config.port, config.host, () => {
  console.log(`Hostinger API lista en http://${config.host}:${config.port}`);
  ensureComerciosTableReady().catch(() => {});
});

