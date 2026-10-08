import { Children, Suspense, lazy, useState, useEffect, useRef } from "react";
import { useLayoutEffect } from "react";
import { trackAcquisition } from './lib/acquisition';
import ColorfulIcon from './components/ColorfulIcon';
import VistaSeguimiento from "./views/VistaSeguimiento";
import { DEMO_COMMERCE, DEMO_MENU_SLUG } from "./demoMenu";
import {
  canUseDb,
  authenticatePanelUser,
  authenticateMozoUser,
  changeOwnPassword,
  deleteComercioById,
  deletePedidoById,
  deletePanelUserByComercio,
  deletePanelUserById,
  deletePedidosByComercio,
  fetchComercios,
  fetchAuditLog,
  fetchPublicComercioById,
  fetchPublicComercioAccessBySlug,
  fetchPublicGlobalAnnouncements,
  fetchPublicSubscriptionPlans,
  fetchPublicComercioBySlug,
  fetchPanelUsers,
  fetchPedidos,
  requestPasswordRecovery,
  resendAccountVerification,
  resetAccountPassword,
  setPanelRequestAuth,
  setPublicTrackingPedidoId,
  createPedido,
  ratePedido,
  restoreAuditEntry,
  subscribeComercios,
  subscribePedidos,
  setPushSubscriptionEnabledByEndpoint,
  updatePedido,
  updateComercio,
  upsertComercio,
  upsertPanelUser,
  upsertPushSubscription,
  verifyAccountEmail,
} from "./lib/db";
import { enqueueOfflineMutation, isOfflineConnectionError, readOfflineQueue, writeOfflineQueue } from "./lib/offlineQueue";
import {
  createComercioSecure,
  registerPublicComercio,
  deleteComercioSecure,
  getMercadoPagoConfigSecure,
  rejectPedidoSecure,
  upsertMercadoPagoConfigSecure,
  updateComercioPasswordSecure,
  getComercioSubscriptionSecure,
  updateComercioSubscriptionSecure,
  registerComercioPaymentSecure,
  deleteComercioPaymentSecure,
  getGlobalAnnouncementsSecure,
  createGlobalAnnouncementSecure,
  updateGlobalAnnouncementSecure,
  deleteGlobalAnnouncementSecure,
  getSubscriptionPlansSecure,
  updateSubscriptionPlansSecure,
} from "./lib/panelAdminApi";
import { createMercadoPagoCheckout, getMercadoPagoCheckoutAvailability } from "./lib/mercadoPagoApi";
import {
  canUseWebPush,
  ensureWebPushSubscription,
  getExistingWebPushSubscription,
  getWebPushPublicKey,
} from "./lib/webPushClient";
import {
  AppCard,
  DangerButton,
  PrimaryButton,
  ResponsiveTabs,
  SecondaryButton,
  SectionHeader,
  StatusChip,
} from "./ui/designSystem";
import { BRAND_PALETTE, STATUS, SOCIAL, ALERTS, NEUTRAL, GRADIENTS, MENU_THEMES, BANNER_STYLES, LOGO_SHAPES } from "./ui/colors";
import { isMenuItemAvailableNow, getScheduleToday } from "./lib/itemAvailability";
import { commerceLocation, commerceZone, zonedClock, commerceDateKey } from './lib/commerceTime';
import { formatCommercePrice, commerceCurrency } from './lib/commerceCurrency';
import { whatsappNumber } from './lib/commercePhone';
import CommerceLocationFields from './views/CommerceLocationFields';
import QRCode from "qrcode";
import KeyboardArrowUpRoundedIcon from "@mui/icons-material/KeyboardArrowUpRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";

// Se mantiene el codigo de mesas para una futura etapa, pero no se expone
// ni permite acceder mientras la funcionalidad esta pausada.
const MESAS_FEATURE_ENABLED = true;

function getGlobalAnnouncementExpiry(announcement, now = Date.now()) {
  const expiresAt = announcement?.expiresAt ? new Date(announcement.expiresAt).getTime() : NaN;
  return {
    hasExpiry: Number.isFinite(expiresAt),
    expired: Number.isFinite(expiresAt) && expiresAt <= now,
    expiresAt,
  };
}

function formatGlobalAnnouncementExpiry(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const LazyVistaPedidos = lazy(() => import("./views/VistaPedidos"));
const LazyVistaCliente = lazy(() => import("./views/VistaCliente"));
const LazyVistaMesas = lazy(() => import("./views/VistaMesas"));
const MerchantSetupWizard = lazy(() => import("./views/MerchantSetupWizard"));
const LazyLanding = lazy(() => import("./Landing"));

//  DATA 
const USERS_INIT = [
  { id: "sa", role: "superadmin", usuario: "admin", password: "admin123", nombre: "Super Admin" },
];

const USERS_STORAGE_KEY = "delivery_admin_users_v1";
const COMERCIOS_STORAGE_KEY = "delivery_admin_comercios_cache_v2";
const PEDIDOS_STORAGE_KEY = "delivery_admin_pedidos_cache_v2";
const PEDIDO_RATINGS_STORAGE_KEY = "delivery_admin_pedido_ratings_v1";
const SESSION_STORAGE_KEY = "delivery_admin_session_v1";
const SESSION_TAB_STORAGE_KEY = "delivery_admin_session_tab_v1";
const SESSION_TAB_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const NOTIFICATIONS_STORAGE_KEY = "delivery_admin_notifications_enabled_v1";
const TRACKING_BY_COMERCIO_KEY = "delivery_tracking_by_comercio_v1";
const SELECTED_COMERCIO_STORAGE_KEY = "delivery_admin_selected_comercio_v1";
const LEGACY_LOCAL_KEYS = [
  "delivery_admin_pedidos_v1",
  "delivery_admin_comercios_v1",
  "delivery_admin_data_v1",
  "pedidos",
  "comercios",
];

function loadNotificationsEnabled() {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (raw == null) return true;
    return raw === "1" || raw === "true";
  } catch {
    return true;
  }
}

function saveNotificationsEnabled(value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, value ? "1" : "0");
  } catch {
    // ignore
  }
}

function loadPersistedSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_TAB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const savedAt = Date.parse(parsed.at || "");
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > SESSION_TAB_MAX_AGE_MS) {
      window.sessionStorage.removeItem(SESSION_TAB_STORAGE_KEY);
      return null;
    }
    if (!parsed.usuario || !parsed.authPassword || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadPersistedComercios() {
  if (typeof window === "undefined") return INIT;
  try {
    const raw = window.localStorage.getItem(COMERCIOS_STORAGE_KEY);
    if (!raw) return INIT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INIT;
    return parsed.map((c) => {
      if (c?.slug === "fuego-hamburguesas" || Number(c?.id) === 3) {
        const currentHora = c?.contacto?.horarios?.[0]?.hora;
        if (!currentHora || currentHora !== "24 Horas") {
          return {
            ...c,
            forzarCierre: false,
            contacto: {
              ...c.contacto,
              horarios: [{ dia: "Lunes a domingo", hora: "24 Horas" }],
            },
          };
        }
      }
      if (c?.slug === "pizzeria-napolitana" || Number(c?.id) === 2) {
        return {
          ...c,
          forzarCierre: false,
          contacto: {
            ...c.contacto,
            horarios: [{ dia: "Lunes a domingo", hora: "24 Horas" }],
          },
        };
      }
      if (c?.slug === "parrilla-del-sur" || Number(c?.id) === 1) {
        return {
          ...c,
          forzarCierre: false,
          contacto: {
            ...c.contacto,
            horarios: [{ dia: "Lunes a domingo", hora: "24 Horas" }],
          },
        };
      }
      return c;
    });
  } catch {
    return INIT;
  }
}

function savePersistedComercios(comercios) {
  if (typeof window === "undefined") return;
  try {
    const payload = Array.isArray(comercios) ? comercios : [];
    if (payload.length === 0) {
      window.localStorage.removeItem(COMERCIOS_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(COMERCIOS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

function loadPersistedPedidos() {
  if (typeof window === "undefined") return PEDIDOS_INIT;
  try {
    const raw = window.localStorage.getItem(PEDIDOS_STORAGE_KEY);
    if (!raw) return PEDIDOS_INIT;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : PEDIDOS_INIT;
  } catch {
    return PEDIDOS_INIT;
  }
}

function savePersistedPedidos(pedidos) {
  if (typeof window === "undefined") return;
  try {
    const payload = Array.isArray(pedidos)
      ? pedidos.map(({ _localSyncLockedUntil, ...pedido }) => pedido)
      : [];
    if (payload.length === 0) {
      window.localStorage.removeItem(PEDIDOS_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(PEDIDOS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

let pedidoRatingsCache = null;

function normalizePedidoCalificacionValue(value) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
  return parsed;
}

function normalizePedidoCalificacionAtValue(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function loadPersistedPedidoRatings() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PEDIDO_RATINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function savePersistedPedidoRatings(ratings) {
  if (typeof window === "undefined") return;
  try {
    const payload = ratings && typeof ratings === "object" ? ratings : {};
    if (Object.keys(payload).length === 0) {
      window.localStorage.removeItem(PEDIDO_RATINGS_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(PEDIDO_RATINGS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

function getPedidoRatingsCache() {
  if (!pedidoRatingsCache) pedidoRatingsCache = loadPersistedPedidoRatings();
  return pedidoRatingsCache;
}

function getPedidoRatingKeys(pedido) {
  const keys = [];
  const tracking = String(pedido?.trackingToken || pedido?.tracking_token || "").trim();
  const id = String(pedido?.id || "").trim();
  if (tracking) keys.push(`tracking:${tracking}`);
  if (id) keys.push(`id:${id}`);
  return keys;
}

function getPersistedPedidoRating(pedido) {
  const keys = getPedidoRatingKeys(pedido);
  if (keys.length === 0) return null;
  const cache = getPedidoRatingsCache();
  for (const key of keys) {
    const entry = cache?.[key];
    if (!entry || typeof entry !== "object") continue;
    const calificacion = normalizePedidoCalificacionValue(entry?.calificacion);
    if (calificacion == null) continue;
    const calificacionAt = normalizePedidoCalificacionAtValue(entry?.calificacionAt);
    return {
      calificacion,
      ...(calificacionAt ? { calificacionAt } : {}),
    };
  }
  return null;
}

function persistPedidoRating(pedido, calificacionValue, calificacionAtValue = null) {
  const calificacion = normalizePedidoCalificacionValue(calificacionValue);
  if (calificacion == null) return;
  const keys = getPedidoRatingKeys(pedido);
  if (keys.length === 0) return;
  const nextAt = normalizePedidoCalificacionAtValue(calificacionAtValue) || new Date().toISOString();
  const cache = getPedidoRatingsCache();
  let changed = false;
  keys.forEach((key) => {
    const prev = cache[key];
    if (
      prev
      && Number(prev.calificacion) === calificacion
      && String(prev.calificacionAt || "") === String(nextAt || "")
    ) {
      return;
    }
    cache[key] = { calificacion, calificacionAt: nextAt };
    changed = true;
  });
  if (changed) savePersistedPedidoRatings(cache);
}

function savePersistedSession(session) {
  if (typeof window === "undefined") return;
  try {
    const payload = {
      id: session?.id,
      role: session?.role,
      nombre: String(session?.nombre || ""),
      usuario: String(session?.usuario || ""),
      comercioId: session?.comercioId ?? null,
      deliveryUserId: session?.role === "delivery" ? (session?.deliveryUserId ?? null) : null,
      at: new Date().toISOString(),
    };
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    window.sessionStorage.setItem(SESSION_TAB_STORAGE_KEY, JSON.stringify({
      ...payload,
      authPassword: String(session?.authPassword || ""),
    }));
  } catch {
    // ignore
  }
}

function clearPersistedSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(SESSION_TAB_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function loadPersistedSelectedComercioId() {
  if (typeof window === "undefined") return null;
  try {
    const raw = String(window.localStorage.getItem(SELECTED_COMERCIO_STORAGE_KEY) || "").trim();
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function savePersistedSelectedComercioId(comercioId) {
  if (typeof window === "undefined") return;
  try {
    const parsed = Number(comercioId);
    if (Number.isFinite(parsed) && parsed > 0) {
      window.localStorage.setItem(SELECTED_COMERCIO_STORAGE_KEY, String(parsed));
    } else {
      window.localStorage.removeItem(SELECTED_COMERCIO_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

function getBrowserNotificationPermission() {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

async function requestBrowserNotificationPermission() {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function showBrowserNotification({ title, body, tag }) {
  if (typeof window === "undefined" || typeof Notification === "undefined") return false;
  if (Notification.permission !== "granted") return false;
  if (typeof document !== "undefined" && document.visibilityState === "visible") return false;
  try {
    const n = new Notification(String(title || "Nuevo pedido"), {
      body: String(body || ""),
      tag: String(tag || "pedido_alert"),
      icon: "/pedidosimple-icon.png",
      badge: "/pedidosimple-icon.png",
      renotify: true,
      silent: false,
    });
    n.onclick = () => {
      try { window.focus(); } catch {
        // ignore
      }
      n.close();
    };
    window.setTimeout(() => {
      try { n.close(); } catch {
        // ignore
      }
    }, 12000);
    return true;
  } catch {
    return false;
  }
}

const EMPTY_TRANSFERENCIA_INFO = {
  titular: "",
  alias: "",
  whatsappComprobante: "",
  tipoAjuste: "ninguno",
  recargoPorcentaje: 0,
  descuentoPorcentaje: 0,
};

const EMPTY_EFECTIVO_INFO = {
  descuentoPorcentaje: 0,
};

function normalizeTicketSettings(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  return {
    logoUrl: String(base.logoUrl || "").trim(),
    header: String(base.header || "").trim().slice(0, 90),
    footer: String(base.footer || "Gracias por tu compra").trim().slice(0, 180) || "Gracias por tu compra",
    showPhone: base.showPhone !== false,
    showAddress: base.showAddress !== false,
    showOrderNote: base.showOrderNote !== false,
  };
}

const SUBSCRIPTION_SUPPORT_WHATSAPP = "542352487435";

function getSubscriptionTransferUrl(comercio) {
  const commerceName = String(comercio?.nombre || "mi comercio").trim();
  const message = `Hola, quiero pagar o renovar el plan de ${commerceName} por transferencia.`;
  return `https://wa.me/${SUBSCRIPTION_SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

function getComercioSupportUrl(comercio, topic = "") {
  const commerceName = String(comercio?.nombre || "mi comercio").trim();
  const suffix = String(topic || "").trim();
  const message = `Hola, necesito ayuda con ${commerceName}.${suffix ? ` Tema: ${suffix}.` : ""}`;
  return `https://wa.me/${SUBSCRIPTION_SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

function sanitizeTransferenciaInfo(raw) {
  const base = raw || {};
  const recargoRaw = Number(base.recargoPorcentaje || 0);
  const descuentoRaw = Number(base.descuentoPorcentaje || 0);
  let tipoAjuste = String(base.tipoAjuste || "").trim().toLowerCase();
  if (tipoAjuste !== "recargo" && tipoAjuste !== "descuento" && tipoAjuste !== "ninguno") {
    if (descuentoRaw > 0 && recargoRaw <= 0) tipoAjuste = "descuento";
    else if (recargoRaw > 0) tipoAjuste = "recargo";
    else tipoAjuste = "ninguno";
  }
  const recargoPorcentaje = tipoAjuste === "recargo"
    ? (Number.isFinite(recargoRaw) ? Math.min(100, Math.max(0, Math.round(recargoRaw * 100) / 100)) : 0)
    : 0;
  const descuentoPorcentaje = tipoAjuste === "descuento"
    ? (Number.isFinite(descuentoRaw) ? Math.min(100, Math.max(0, Math.round(descuentoRaw * 100) / 100)) : 0)
    : 0;

  return {
    titular: String(base.titular || "").trim(),
    alias: String(base.alias || "").trim(),
    whatsappComprobante: String(base.whatsappComprobante || "").trim(),
    tipoAjuste,
    recargoPorcentaje,
    descuentoPorcentaje,
  };
}

function sanitizeEfectivoInfo(raw) {
  const base = raw || {};
  const descRaw = Number(base.descuentoPorcentaje || 0);
  return {
    descuentoPorcentaje: Number.isFinite(descRaw) ? Math.min(100, Math.max(0, Math.round(descRaw * 100) / 100)) : 0,
  };
}

function isRetiroEnLocalTipo(tipo) {
  return normalizeText(tipo) === "retiro en local";
}

function normalizeEnvioModel(envio) {
  const base = envio || {};
  const costoRaw = Number(base.costo || 0);
  const costo = Number.isFinite(costoRaw) ? costoRaw : 0;
  return {
    ...base,
    tipo: String(base.tipo || ""),
    costo: isRetiroEnLocalTipo(base.tipo) ? 0 : Math.max(0, costo),
  };
}

function normalizeEnviosModel(envios) {
  if (!Array.isArray(envios)) return [];
  return envios.map(normalizeEnvioModel);
}

function normalizeIngredientExtra(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100) / 100;
}

function normalizeMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num);
}

function normalizeMenuUnidadModel(unidad, index = 0) {
  const base = unidad || {};
  const grupoCantidad = Math.floor(Number(base.grupoCantidad || base.cantidad || 0));
  const hasEsMitad = Object.prototype.hasOwnProperty.call(base, "esMitad");
  const precioOriginal = normalizeMoney(base.precioOriginal);
  return {
    id: Number(base.id) || index + 1,
    nombre: String(base.nombre || "").trim(),
    precio: normalizeMoney(base.precio),
    ...(precioOriginal > 0 ? { precioOriginal } : {}),
    ...(Number.isFinite(grupoCantidad) && grupoCantidad > 0 ? { grupoCantidad } : {}),
    ...(hasEsMitad ? { esMitad: base.esMitad === true } : {}),
    on: base.on !== false,
  };
}

function normalizeMenuUnidadesModel(unidades) {
  if (!Array.isArray(unidades)) return [];
  return unidades
    .map((u, idx) => normalizeMenuUnidadModel(u, idx))
    .filter(u => u.nombre && u.precio > 0)
    .map((u, idx) => ({ ...u, id: idx + 1 }));
}

function getItemUnidadesActivas(item) {
  const units = normalizeMenuUnidadesModel(item?.unidades);
  return units.filter(u => u.on !== false && u.precio > 0);
}

function getItemPrecioBase(item) {
  const units = getItemUnidadesActivas(item);
  if (units.length > 0) return Number(units[0].precio) || 0;
  return normalizeMoney(item?.precio);
}

function getPrecioResumen(item, commerce) {
  const units = getItemUnidadesActivas(item);
  if (units.length === 0) return formatCommercePrice(getItemPrecioBase(item), commerce);
  return units.map(u => `${u.nombre}: ${formatCommercePrice(u.precio, commerce)}`).join("  ·  ");
}

function getUnidadPrecio(item, nombre) {
  const key = normalizeText(nombre);
  const unidad = getItemUnidadesActivas(item).find(u => normalizeText(u.nombre) === key);
  return unidad ? Number(unidad.precio || 0) : "";
}

function buildUnidadesFromForm(form) {
  return (form?.variantes || [])
    .filter(v => String(v.nombre || "").trim() && normalizeMoney(v.precio) > 0)
    .map((v, i) => {
      const grupoCantidad = Math.floor(Number(v.grupoCantidad || v.cantidad || 0));
      const hasEsMitad = Object.prototype.hasOwnProperty.call(v || {}, "esMitad");
      return {
        id: i + 1,
        nombre: String(v.nombre).trim(),
        precio: normalizeMoney(v.precio),
        ...(Number.isFinite(grupoCantidad) && grupoCantidad > 0 ? { grupoCantidad } : {}),
        ...(hasEsMitad ? { esMitad: v?.esMitad === true } : {}),
        on: true,
      };
    });
}

function normalizeIngredientGroup(value, extra = 0) {
  const raw = String(value || "").trim().toLowerCase();
  if (["base", "toppings", "salsas", "guarnicion"].includes(raw)) return raw;
  return Number(extra || 0) > 0 ? "toppings" : "base";
}

function parsePositiveInt(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function normalizeIngredientLimits(minRaw, maxRaw) {
  const minIngredientes = parsePositiveInt(minRaw);
  let maxIngredientes = parsePositiveInt(maxRaw);
  if (minIngredientes !== null && maxIngredientes !== null && minIngredientes > maxIngredientes) {
    maxIngredientes = minIngredientes;
  }
  return { minIngredientes, maxIngredientes };
}

function normalizeItemGruposOpciones(item) {
  const rawGrupos = item?.gruposOpciones;
  if (Array.isArray(rawGrupos) && rawGrupos.length > 0) {
    return rawGrupos.map((g, idx) => {
      const limits = normalizeIngredientLimits(g?.min, g?.max);
      return {
        id: String(g?.id || `grp_${idx + 1}`),
        nombre: String(g?.nombre || (idx === 0 ? "Ingredientes" : `Grupo ${idx + 1}`)).trim() || `Grupo ${idx + 1}`,
        min: limits.minIngredientes,
        max: limits.maxIngredientes,
        ingredientes: (Array.isArray(g?.ingredientes) ? g.ingredientes : []).map((ing, iIdx) => ({
          id: ing?.id != null ? ing.id : (Date.now() + iIdx),
          nombre: String(ing?.nombre || "").trim(),
          on: ing?.on !== false,
          removable: ing?.removable !== false,
          extra: normalizeIngredientExtra(ing?.extra),
        })),
      };
    });
  }

  // Fallback para productos existentes con item.ingredientes
  const legacyIngs = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
  if (legacyIngs.length > 0) {
    const groupsMap = new Map();
    legacyIngs.forEach((ing) => {
      const gKey = String(ing?.grupo || "base").trim().toLowerCase();
      if (!groupsMap.has(gKey)) groupsMap.set(gKey, []);
      groupsMap.get(gKey).push({
        id: ing?.id != null ? ing.id : (Date.now() + Math.random()),
        nombre: String(ing?.nombre || "").trim(),
        on: ing?.on !== false,
        removable: ing?.removable !== false,
        extra: normalizeIngredientExtra(ing?.extra),
      });
    });

    const defaultNames = {
      base: "Ingredientes base",
      toppings: "Toppings & Extras",
      salsas: "Salsas & Dips",
      guarnicion: "Guarnición",
    };

    if (groupsMap.size === 1 && groupsMap.has("base")) {
      const limits = normalizeIngredientLimits(item?.minIngredientes, item?.maxIngredientes);
      return [{
        id: "grp_1",
        nombre: "Ingredientes",
        min: limits.minIngredientes,
        max: limits.maxIngredientes,
        ingredientes: groupsMap.get("base"),
      }];
    }

    return Array.from(groupsMap.entries()).map(([gKey, ings], idx) => ({
      id: `grp_${idx + 1}`,
      nombre: defaultNames[gKey] || (idx === 0 ? "Ingredientes base" : `Grupo ${idx + 1}`),
      min: idx === 0 ? parsePositiveInt(item?.minIngredientes) : null,
      max: idx === 0 ? parsePositiveInt(item?.maxIngredientes) : null,
      ingredientes: ings,
    }));
  }

  return [{
    id: "grp_1",
    nombre: "Ingredientes",
    min: null,
    max: null,
    ingredientes: [],
  }];
}

function syncItemIngredientesFromGrupos(grupos) {
  return (grupos || []).flatMap((g, gIdx) => (g.ingredientes || []).map(ing => ({
    ...ing,
    grupo: g.id || `grp_${gIdx + 1}`,
    grupoNombre: g.nombre,
  })));
}

function normalizeMenuIngredientModel(ingrediente) {
  const base = ingrediente || {};
  const extra = normalizeIngredientExtra(base.extra);
  const grupo = normalizeIngredientGroup(base.grupo, extra);
  return {
    ...base,
    nombre: String(base.nombre || ""),
    on: base.on !== false,
    removable: base.removable !== false,
    extra,
    grupo,
  };
}

function normalizeEscalaVolumenModel(escala) {
  const base = escala || {};
  const desde = Math.floor(Number(base.desde || 0));
  const precioPorUnidad = Number(base.precioPorUnidad || 0);
  const precioTotal = Number(base.precioTotal || 0);
  const precioPorUnidadValido = Number.isFinite(precioPorUnidad) && precioPorUnidad > 0 ? Math.round(precioPorUnidad * 100) / 100 : 0;
  const precioTotalValido = Number.isFinite(precioTotal) && precioTotal > 0 ? Math.round(precioTotal * 100) / 100 : 0;
  if (!Number.isFinite(desde) || desde <= 0) return null;
  if (precioPorUnidadValido <= 0 && precioTotalValido <= 0) return null;
  return {
    desde,
    ...(precioPorUnidadValido > 0 ? { precioPorUnidad: precioPorUnidadValido } : {}),
    ...(precioTotalValido > 0 ? { precioTotal: precioTotalValido } : {}),
  };
}

function normalizeEscalaVolumenList(escalas) {
  if (!Array.isArray(escalas)) return [];
  const map = new Map();
  escalas.forEach((escala) => {
    const normalizada = normalizeEscalaVolumenModel(escala);
    if (!normalizada) return;
    const key = `${normalizada.desde}|${normalizada.precioPorUnidad || ""}|${normalizada.precioTotal || ""}`;
    if (!map.has(key)) map.set(key, normalizada);
  });
  return Array.from(map.values()).sort((a, b) => b.desde - a.desde);
}

const MENU_SECTORES = [
  { id: "cocina", label: "Cocina" },
  { id: "barra", label: "Barra" },
  { id: "cafeteria", label: "Cafeteria" },
  { id: "caja", label: "Caja" },
  { id: "otros", label: "Otros" },
];

function normalizeMenuSector(sector) {
  const value = String(sector || "").trim().toLowerCase();
  return MENU_SECTORES.some((entry) => entry.id === value) ? value : "cocina";
}

function getMenuSectorLabel(sector) {
  return MENU_SECTORES.find((entry) => entry.id === sector)?.label || "Cocina";
}

function normalizeMenuItemModel(item) {
  const base = item || {};
  const gruposOpciones = normalizeItemGruposOpciones(base);
  const ingredientes = syncItemIngredientesFromGrupos(gruposOpciones);
  const unidades = normalizeMenuUnidadesModel(base.unidades);
  const precio = normalizeMoney(base.precio);
  return {
    ...base,
    disponibleEnApp: base.disponibleEnApp !== false,
    disponibleParaDelivery: base.disponibleParaDelivery !== false,
    imagen: String(base.imagen || "").trim(),
    precio: precio > 0 ? precio : (unidades[0]?.precio || 0),
    unidades,
    gruposOpciones,
    ingredientes,
    horarios: sanitizeHorarios(base.horarios),
    etiqueta: String(base.etiqueta || "").trim(),
    precioOriginal: normalizeMoney(base.precioOriginal),
    menuDelDia: base.menuDelDia === true,
    menuDelDiaNota: String(base.menuDelDiaNota || "").trim(),
    sector: normalizeMenuSector(base.sector),
    grupoVolumen: String(base.grupoVolumen || "").trim().toLowerCase() || null,
    escalaVolumen: normalizeEscalaVolumenList(base.escalaVolumen),
  };
}

function normalizeMenuModel(menu) {
  if (!Array.isArray(menu)) return [];
  return menu.map(normalizeMenuItemModel);
}

function isMenuItemAvailableInApp(item, comercio) {
  return isMenuItemAvailableNow(item, { requireOnline: true, timeZone: commerceZone(comercio) });
}

function normalizePedidoDemoradoUmbralMinutos(value, fallback = 45) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(24 * 60, parsed);
}

function getPedidoDemoradoUnidad(umbralMinutos) {
  return Number(umbralMinutos) % 60 === 0 ? "horas" : "minutos";
}

function getPedidoDemoradoValor(umbralMinutos, unidad) {
  if (unidad === "horas") return Math.max(1, Math.round(Number(umbralMinutos) / 60));
  return Math.max(1, Math.floor(Number(umbralMinutos) || 0));
}

function pedidoDemoradoValueToMinutes(value, unidad) {
  const base = Math.max(1, Math.floor(Number(value) || 0));
  return unidad === "horas" ? base * 60 : base;
}

function normalizeComercioContacto(contacto) {
  const base = contacto || {};
  return {
    ...commerceLocation(base),
    moneda: String(base.moneda || "").trim(),
    instagram: String(base.instagram || ""),
    telefono: String(base.telefono || ""),
    direccion: String(base.direccion || ""),
    banner: String(base.banner || ""),
    logoUrl: String(base.logoUrl || "").trim(),
    logoForma: String(base.logoForma || "").trim().toLowerCase() === "cuadrado" ? "cuadrado" : "circular",
    horarios: Array.isArray(base.horarios) ? base.horarios : [],
    transferencia: sanitizeTransferenciaInfo(base.transferencia || EMPTY_TRANSFERENCIA_INFO),
    efectivo: sanitizeEfectivoInfo(base.efectivo || EMPTY_EFECTIVO_INFO),
    ticket: normalizeTicketSettings(base.ticket),
    menuCategorias: Array.isArray(base.menuCategorias) ? base.menuCategorias : [],
    cupones: normalizeCupones(base.cupones),
    cuponesHabilitados: base.cuponesHabilitados === true,
    mesasHabilitadas: base.mesasHabilitadas !== false,
    pedidoDemoradoHabilitado: base.pedidoDemoradoHabilitado === true,
    pedidoDemoradoUmbralMinutos: normalizePedidoDemoradoUmbralMinutos(base.pedidoDemoradoUmbralMinutos, 45),
    gestionPedidos: base.gestionPedidos === "whatsapp" ? "whatsapp" : (base.gestionPedidos === "app" ? "app" : ""),
    pedidosWhatsapp: String(base.pedidosWhatsapp || "").trim(),
    onboardingRequired: base.onboardingRequired === true,
    onboardingDismissed: base.onboardingDismissed === true,
    ...(String(base.registroEmail || base.email || base.mail || "").trim() ? { registroEmail: String(base.registroEmail || base.email || base.mail).trim().toLowerCase(), email: String(base.registroEmail || base.email || base.mail).trim().toLowerCase() } : {}),
    ...(Object.prototype.hasOwnProperty.call(base, "emailVerificationRequired") ? { emailVerificationRequired: base.emailVerificationRequired === true } : {}),
    ...(base.emailVerifiedAt ? { emailVerifiedAt: String(base.emailVerifiedAt) } : {}),
    ...(base._deleted ? { _deleted: true } : {}),
    ...(base._deletedAt ? { _deletedAt: base._deletedAt } : {}),
    ...(base.adminAuth ? { adminAuth: base.adminAuth } : {}),
  };
}

function normalizeComercioModel(comercio) {
  if (!comercio) return comercio;
  const forzarAperturaModoBase = String(comercio?.forzarAperturaModo || "").trim().toLowerCase();
  const forzarAperturaModo = (
    forzarAperturaModoBase === "solo_retiro" || forzarAperturaModoBase === "solo_delivery" || forzarAperturaModoBase === "ambos"
      ? forzarAperturaModoBase
      : (Boolean(comercio?.forzarAperturaSoloRetiro) ? "solo_retiro" : "ambos")
  );
  const ticketAnchoRaw = Number(
    comercio?.ticketAnchoMm
    || comercio?.ticketWidthMm
    || comercio?.contacto?.ticketAnchoMm
    || comercio?.contacto?.ticketWidthMm
    || 80,
  );
  const ticketAnchoMm = ticketAnchoRaw === 58 ? 58 : 80;
  const contacto = normalizeComercioContacto(comercio.contacto);
  const pedidoDemoradoUmbralMinutos = normalizePedidoDemoradoUmbralMinutos(
    comercio?.pedidoDemoradoUmbralMinutos ?? contacto?.pedidoDemoradoUmbralMinutos,
    45,
  );
  const pedidoDemoradoHabilitado = Boolean(
    comercio?.pedidoDemoradoHabilitado ?? contacto?.pedidoDemoradoHabilitado,
  );
  const subscription = comercio?.subscription || {};
  const subscriptionStatus = String(subscription?.status || comercio?.subscriptionStatus || "active").toLowerCase();
  return {
    ...comercio,
    mesasHabilitadas: comercio?.mesasHabilitadas !== false && comercio?.contacto?.mesasHabilitadas !== false,
    mitadItemRequerido: Boolean(comercio?.mitadItemRequerido),
    forzarCierre: Boolean(comercio?.forzarCierre),
    cierreTemporalNota: String(
      comercio?.cierreTemporalNota != null
        ? comercio.cierreTemporalNota
        : (comercio?.notaCierreTemporal != null
          ? comercio.notaCierreTemporal
          : (comercio?.contacto?.cierreTemporalNota || ""))
    ),
    forzarApertura: Boolean(comercio?.forzarApertura),
    forzarAperturaModo,
    forzarAperturaSoloRetiro: forzarAperturaModo === "solo_retiro",
    avisoDemora: Boolean(comercio?.avisoDemora),
    deliverySuspendido: Boolean(comercio?.deliverySuspendido),
    pedidoDemoradoHabilitado,
    pedidoDemoradoUmbralMinutos,
    menu: normalizeMenuModel(comercio.menu),
    envios: normalizeEnviosModel(comercio.envios),
    email: comercio?.email || contacto?.registroEmail || null,
    contacto: {
      ...contacto,
      pedidoDemoradoHabilitado,
      pedidoDemoradoUmbralMinutos,
    },
    // Personalización del menú
    menuTema: comercio?.menuTema || "clasico",
    menuFuente: comercio?.menuFuente || "default",
    bannerEstilo: comercio?.bannerEstilo || "completo",
    logoUrl: comercio?.logoUrl || null,
    logoForma: (comercio?.logoForma || comercio?.contacto?.logoForma) === "cuadrado" ? "cuadrado" : "circular",
    colorPrimario: comercio?.colorPrimario || null,
    colorTexto: comercio?.colorTexto || null,
    colorFondo: comercio?.colorFondo || null,
    colorCard: comercio?.colorCard || null,
    colorTextoGeneral: comercio?.colorTextoGeneral || null,
    colorBordeBtn: comercio?.colorBordeBtn || null,
    menuPaletaPreset: comercio?.menuPaletaPreset || null,
    subscriptionStatus,
    trialEndsAt: subscription?.trialEndsAt || comercio?.trialEndsAt || null,
    paidUntil: subscription?.paidUntil || comercio?.paidUntil || null,
    planId: comercio?.planId || "pedidos",
    billingAmount: Number(comercio?.billingAmount || 0),
    billingCurrency: comercio?.billingCurrency || "ARS",
    subscriptionNotes: comercio?.subscriptionNotes || "",
    subscription: {
      ...subscription,
      status: subscriptionStatus,
      canReceiveOrders: subscription?.canReceiveOrders !== false,
    },
    ticketAnchoMm,
    gruposExtras: {
      modoPersonalizacion: comercio?.gruposExtras?.modoPersonalizacion === "lista" ? "lista" : "etapas",
      base: {
        label: String(comercio?.gruposExtras?.base?.label || "Ingredientes base").trim() || "Ingredientes base",
        help: String(comercio?.gruposExtras?.base?.help || "Desmarcá lo que prefieras retirar").trim() || "Desmarcá lo que prefieras retirar",
        icon: String(comercio?.gruposExtras?.base?.icon || "🥬").trim() || "🥬",
      },
      toppings: {
        label: String(comercio?.gruposExtras?.toppings?.label || "Toppings & Extras").trim() || "Toppings & Extras",
        help: String(comercio?.gruposExtras?.toppings?.help || "Sumale ingredientes adicionales").trim() || "Sumale ingredientes adicionales",
        icon: String(comercio?.gruposExtras?.toppings?.icon || "🧀").trim() || "🧀",
      },
      salsas: {
        label: String(comercio?.gruposExtras?.salsas?.label || "Salsas & Dips").trim() || "Salsas & Dips",
        help: String(comercio?.gruposExtras?.salsas?.help || "Elegí tus salsas o aderezos").trim() || "Elegí tus salsas o aderezos",
        icon: String(comercio?.gruposExtras?.salsas?.icon || "🥫").trim() || "🥫",
      },
      guarnicion: {
        label: String(comercio?.gruposExtras?.guarnicion?.label || "Guarnición").trim() || "Guarnición",
        help: String(comercio?.gruposExtras?.guarnicion?.help || "Acompañá tu plato").trim() || "Acompañá tu plato",
        icon: String(comercio?.gruposExtras?.guarnicion?.icon || "🍟").trim() || "🍟",
      },
    },
  };
}

function getSubscriptionNotice(comercio) {
  const subscription = comercio?.subscription || {};
  const status = String(subscription?.status || comercio?.subscriptionStatus || "active").toLowerCase();
  const canReceiveOrders = subscription?.canReceiveOrders !== false && (status === "trial" || status === "active");
  const expiresAt = subscription?.expiresAt
    || (status === "trial" ? (subscription?.trialEndsAt || comercio?.trialEndsAt) : (subscription?.paidUntil || comercio?.paidUntil));
  const expiresWith = subscription?.expiresWith || (status === "trial" ? "trial" : (expiresAt ? "plan" : null));
  const expiryDate = expiresAt ? new Date(expiresAt) : null;
  const isValidExpiry = expiryDate && !Number.isNaN(expiryDate.getTime());

  if (!canReceiveOrders) {
    return {
      tone: "red",
      title: "Tu suscripcion esta vencida",
      message: "No se pueden recibir pedidos hasta registrar la renovacion.",
      expiresAt: null,
      daysRemaining: null,
    };
  }
  if (!isValidExpiry) return null;

  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startExpiry = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
  const daysRemaining = Math.round((startExpiry.getTime() - startToday.getTime()) / (24 * 60 * 60 * 1000));
  if (daysRemaining < 0 || daysRemaining > 3) return null;

  const expiresLabel = expiryDate.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
  const remainingLabel = daysRemaining === 0 ? "vence hoy" : daysRemaining === 1 ? "vence mañana" : `vence en ${daysRemaining} días`;
  const periodLabel = expiresWith === "trial" ? "prueba gratuita" : "plan";
  return {
    tone: daysRemaining <= 1 ? "red" : "amber",
    title: `Tu ${periodLabel} ${remainingLabel}`,
    message: `Vence el ${expiresLabel}. Renova antes de esa fecha para no interrumpir la recepcion de pedidos.`,
    expiresAt: expiryDate.toISOString(),
    daysRemaining,
  };
}

function getDateInputAfterMonths(months) {
  const today = new Date();
  const targetMonthLastDay = new Date(today.getFullYear(), today.getMonth() + Number(months || 0) + 1, 0);
  const target = new Date(
    targetMonthLastDay.getFullYear(),
    targetMonthLastDay.getMonth(),
    Math.min(today.getDate(), targetMonthLastDay.getDate()),
  );
  const pad = (value) => String(value).padStart(2, "0");
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
}

function hasMesasSubscriptionPlan(comercio) {
  if (!comercio) return false;
  const planId = normalizeSubscriptionPlanId(comercio?.planId || comercio?.subscription?.planId);
  return planId === "pedidos_mesas";
}

function isMesasFeatureEnabled(comercio) {
  if (!MESAS_FEATURE_ENABLED || !comercio) return false;
  return comercio?.mesasHabilitadas !== false
    && comercio?.contacto?.mesasHabilitadas !== false;
}

function canAccessMesas(comercio, role) {
  if (role === "superadmin") return Boolean(MESAS_FEATURE_ENABLED && comercio);
  return hasMesasSubscriptionPlan(comercio) && isMesasFeatureEnabled(comercio);
}

const SUBSCRIPTION_PLAN_DETAILS = Object.freeze({
  pedidos: { id: "pedidos", name: "Menú online", amount: 25000, description: "Menú digital, pedidos, delivery y retiro.", mesasHabilitadas: false },
  pedidos_mesas: { id: "pedidos_mesas", name: "Menú online + mesas", amount: 50000, description: "Todo lo anterior más salón, planos, reservas y acceso para mozos.", mesasHabilitadas: true },
});

function normalizeSubscriptionPlanId(value) {
  return String(value || "").trim().toLowerCase() === "pedidos_mesas" ? "pedidos_mesas" : "pedidos";
}

function mergeSubscriptionPlanDetails(plans) {
  const merged = Object.fromEntries(Object.entries(SUBSCRIPTION_PLAN_DETAILS).map(([id, plan]) => [id, { ...plan }]));
  for (const plan of Array.isArray(plans) ? plans : []) {
    const id = normalizeSubscriptionPlanId(plan?.id);
    if (String(plan?.id || "").trim().toLowerCase() !== id) continue;
    const amount = Number(plan?.amount);
    if (!Number.isFinite(amount) || amount < 0) continue;
    merged[id] = { ...merged[id], amount, currency: String(plan?.currency || "ARS").toUpperCase() };
  }
  return merged;
}

function getSubscriptionPlanDetails(value, plans = SUBSCRIPTION_PLAN_DETAILS) {
  return plans[normalizeSubscriptionPlanId(value)] || SUBSCRIPTION_PLAN_DETAILS[normalizeSubscriptionPlanId(value)];
}

function clearLegacyLocalOrderStorage() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_LOCAL_KEYS) {
      window.localStorage.removeItem(key);
    }
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i);
      if (!k || k === USERS_STORAGE_KEY) continue;
      if (k.startsWith("delivery_admin_pedidos_") || k.startsWith("delivery_admin_comercios_")) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

const INIT = [
  {
    id: 1, nombre: "La Parrilla del Sur", siglas: "PS", slug: "parrilla-del-sur", color: "#FEE2E2", textColor: "#991B1B", activo: true,
    colorPrimario: "#DC2626",
    logoUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=360&auto=format&fit=crop&q=80",
    bannerEstilo: "completo",
    descripcion: "Parrilla tradicional argentina • Cortes premium a las brasas de quebracho blanco, empanadas criollas y vinos selectos.",
    contacto: {
      instagram: "laparrilladelsur.ba",
      telefono: "11 4523-8899",
      direccion: "Av. Corrientes 1234, CABA",
      banner: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
      logoUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=360&auto=format&fit=crop&q=80",
      horarios: [{ dia: "Lunes a domingo", hora: "12:00 a 00:00" }],
      transferencia: { ...EMPTY_TRANSFERENCIA_INFO, alias: "parrilla.sur.mp" },
    },
    menu: [
      {
        id: 1, cat: "Parrilla", nombre: "Ojo de Bife con Papas Rústicas (450g)", precio: 16500, precioOriginal: 18500, descuentoPorcentaje: 10, on: true,
        descripcion: "Corte premium a la parrilla servido en su punto ideal de terneza, con papas rústicas al romero y dip de chimichurri casero.",
        imagen: "https://images.unsplash.com/photo-1558030006-450675393462?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Ojo de Bife 450g", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Punto: Jugoso", on: true, removable: true, extra: 0, grupo: "punto" },
          { id: 3, nombre: "Punto: A punto", on: false, removable: true, extra: 0, grupo: "punto" },
          { id: 4, nombre: "Punto: Bien cocido", on: false, removable: true, extra: 0, grupo: "punto" },
          { id: 5, nombre: "Guarnición: Papas rústicas", on: true, removable: true, extra: 0, grupo: "guarnicion" },
          { id: 6, nombre: "Extra Chimichurri ahumado", on: false, removable: true, extra: 500, grupo: "salsas" },
          { id: 7, nombre: "Extra Salsa Criolla", on: false, removable: true, extra: 500, grupo: "salsas" },
        ]
      },
      {
        id: 2, cat: "Parrilla", nombre: "Asado de Tira al Quebracho (500g)", precio: 15200, on: true,
        descripcion: "Costillar vacuno asado lentamente a las brasas de quebracho blanco, dorado por fuera y tierno con sal marina.",
        imagen: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Asado de tira 500g", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Sal parrillera", on: true, removable: true, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 3, cat: "Entradas", nombre: "Provoleta Especial a las Brasas", precio: 7800, on: true,
        descripcion: "Queso provolone fundido con costra dorada crocante, tomates secos confitados, orégano silvestre y aceite de oliva virgen.",
        imagen: "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Provolone fundido", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Tomates confitados", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 3, nombre: "Orégano silvestre", on: true, removable: true, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 4, cat: "Entradas", nombre: "Empanadas Criollas de Lomo (x3)", precio: 4500, on: true,
        descripcion: "Carne de lomo cortada a cuchillo, cebolla de verdeo, huevo duro y pimentón de Cachi. Horneadas a leña.",
        imagen: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Carne a cuchillo", on: true, removable: false, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 5, cat: "Postres", nombre: "Flan Casero con Dulce de Leche y Crema", precio: 4200, on: true,
        descripcion: "Flan casero tradicional de huevos de campo y vainilla, acompañado de generoso dulce de leche colonial y crema chantilly.",
        imagen: "https://images.unsplash.com/photo-1528975604071-b4dc52a2d18c?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      }
    ],
    envios: [{ id: 1, tipo: "Delivery propio", costo: 1200, on: true }, { id: 2, tipo: "Retiro en local", costo: 0, on: true }],
    pagos: [{ id: 1, metodo: "Efectivo", on: true }, { id: 2, metodo: "Mercado Pago", on: true }, { id: 3, metodo: "Transferencia", on: true }],
  },
  {
    id: 2, nombre: "Pizzeria Napolitana", siglas: "PN", slug: "pizzeria-napolitana", color: "#DCFCE7", textColor: "#166534", activo: true,
    colorPrimario: "#16A34A",
    logoUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=360&auto=format&fit=crop&q=80",
    bannerEstilo: "completo",
    descripcion: "Pizzería Napolitana Auténtica • Masa madre con 48hs de fermentación, salsa de tomates San Marzano y horno a leña a 450°C.",
    contacto: {
      instagram: "pizzerianapolitana.ba",
      telefono: "11 3087-4421",
      direccion: "Av. Cabildo 2450, Belgrano",
      banner: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80",
      logoUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=360&auto=format&fit=crop&q=80",
      horarios: [{ dia: "Martes a domingo", hora: "19:00 a 00:30" }, { dia: "Lunes", hora: "Cerrado" }],
      transferencia: { ...EMPTY_TRANSFERENCIA_INFO, alias: "pizzeria.napolitana.mp" },
    },
    menu: [
      {
        id: 1, cat: "Pizzas Napolitanas", nombre: "Pizza Margherita D.O.P.", precio: 11500, precioOriginal: 13000, descuentoPorcentaje: 12, on: true,
        descripcion: "Salsa de tomate San Marzano D.O.P., mozzarella fior di latte artesanal, albahaca fresca de huerta orgánica y aceite de oliva extra virgen.",
        imagen: "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Salsa San Marzano", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Fior di latte artesanal", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 3, nombre: "Albahaca fresca", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 4, nombre: "Aceite de oliva virgen", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 5, nombre: "Extra Burrata fresca 120g", on: false, removable: true, extra: 2400, grupo: "toppings" },
          { id: 6, nombre: "Extra Jamón Crudo Prosciutto", on: false, removable: true, extra: 1900, grupo: "toppings" },
          { id: 7, nombre: "Extra Hongos Portobello salteados", on: false, removable: true, extra: 1200, grupo: "toppings" },
        ]
      },
      {
        id: 2, cat: "Pizzas Napolitanas", nombre: "Pizza Cuatro Quesos con Miel & Nueces", precio: 13200, on: true,
        descripcion: "Fior di latte, provolone estacionado, gorgonzola suave y reggianito rallado con lluvia de nueces tostadas y toque de miel.",
        imagen: "https://images.unsplash.com/photo-1573821663912-569905455b1c?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Cuatro quesos seleccionados", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Nueces tostadas", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 3, nombre: "Toque de miel orgánica", on: true, removable: true, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 3, cat: "Pizzas Napolitanas", nombre: "Fugazzeta Rellena Artesanal", precio: 12800, on: true,
        descripcion: "Doble masa rellena con 500g de mozzarella y jamón cocido natural, cubierta con abundante cebolla caramelizada y orégano.",
        imagen: "https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "500g Mozzarella", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Jamón cocido natural", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 3, nombre: "Cebolla caramelizada", on: true, removable: true, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 4, cat: "Calzones", nombre: "Calzone Tradizionale Napolitano", precio: 11900, on: true,
        descripcion: "Masa plegada rellena de ricota cremosa, fior di latte, jamón cocido natural, salame napolitano y pimienta negra molida.",
        imagen: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Ricota cremosa y fior di latte", on: true, removable: false, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 5, cat: "Postres", nombre: "Tiramisú Tradicional della Casa", precio: 5400, on: true,
        descripcion: "Vainillas embebidas en café espresso italiano y Amaretto, suave crema de queso mascarpone y cacao amargo espolvoreado.",
        imagen: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      }
    ],
    envios: [{ id: 1, tipo: "Delivery propio", costo: 1100, on: true }, { id: 2, tipo: "Retiro en pizzería", costo: 0, on: true }],
    pagos: [{ id: 1, metodo: "Efectivo", on: true }, { id: 2, metodo: "Mercado Pago", on: true }, { id: 3, metodo: "Transferencia", on: true }],
  },
  {
    id: 3, nombre: "Fuego Hamburguesas & Brasas", siglas: "FH", slug: "fuego-hamburguesas", color: "#FFECE5", textColor: "#8A2A0D", activo: true,
    colorPrimario: "#EA580C",
    logoUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=360&auto=format&fit=crop&q=80",
    bannerEstilo: "completo",
    descripcion: "Hamburguesería artesanal a las brasas • Carnes seleccionadas, pan brioche horneado diario y salsas de autor.",
    contacto: {
      instagram: "fuegoburgers.ba",
      telefono: "11 5566-7788",
      direccion: "Av. Del Libertador 1850, Recoleta",
      banner: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80",
      logoUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=360&auto=format&fit=crop&q=80",
      horarios: [{ dia: "Lunes a domingo", hora: "12:00 a 01:00" }],
      transferencia: {
        ...EMPTY_TRANSFERENCIA_INFO,
        alias: "fuego.hamburguesas.mp",
        titular: "Fuego Brasas SRL",
        tipoAjuste: "descuento",
        descuentoPorcentaje: 10,
      },
      efectivo: {
        descuentoPorcentaje: 15,
      },
    },
    menu: [
      {
        id: 1, cat: "Hamburguesas", nombre: "Fuego BBQ Triple Bacon", precio: 7200, precioOriginal: 8500, descuentoPorcentaje: 15, on: true,
        descripcion: "Doble medallón 120g smash a las brasas, queso cheddar inglés fundido, triple panceta crocante ahumada, cebolla crispy y barbacoa casera al bourbon en pan brioche artesanal.",
        imagen: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Doble medallón de res (120g c/u)", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Pan brioche artesanal", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 3, nombre: "Queso Cheddar fundido", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 4, nombre: "Triple Bacon crocante", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 5, nombre: "Cebolla crispy", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 6, nombre: "Salsa Barbacoa al bourbon", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 7, nombre: "Extra Medallón de Res 120g", on: false, removable: true, extra: 1800, grupo: "toppings" },
          { id: 8, nombre: "Doble Cheddar extra", on: false, removable: true, extra: 1100, grupo: "toppings" },
          { id: 9, nombre: "Huevo frito a la chapa", on: false, removable: true, extra: 900, grupo: "toppings" },
          { id: 10, nombre: "Dip salsa BBQ ahumada", on: false, removable: true, extra: 600, grupo: "salsas" },
          { id: 11, nombre: "Dip mayonesa con ajo asado", on: false, removable: true, extra: 600, grupo: "salsas" },
          { id: 12, nombre: "Sumar Papas rústicas clásicas", on: false, removable: true, extra: 1900, grupo: "guarnicion" }
        ]
      },
      {
        id: 2, cat: "Hamburguesas", nombre: "Fuego Clásica Cheese Burger", precio: 5900, precioOriginal: 6800, descuentoPorcentaje: 13, on: true,
        descripcion: "Medallón 150g a la parrilla, triple queso cheddar suave, pepinillos agridulces encurtidos, mostaza Dijon y salsa especial.",
        imagen: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Medallón de res 150g", on: true, removable: false, extra: 0, grupo: "base" },
          { id: 2, nombre: "Triple Cheddar inglés", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 3, nombre: "Pepinillos agridulces", on: true, removable: true, extra: 0, grupo: "base" },
          { id: 4, nombre: "Cebolla morada braseada", on: true, removable: true, extra: 0, grupo: "base" }
        ]
      },
      {
        id: 3, cat: "Hamburguesas", nombre: "Fuego Serranito Gourmet", precio: 6600, on: true,
        descripcion: "Medallón de entraña y bife a la leña, provoleta crocante fundida, jamón crudo serrano, rúcula selvática fresca y chimichurri ahumado.",
        imagen: "https://images.unsplash.com/photo-1572802419224-296b0aeee0d9?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Carne a las brasas", on: true, removable: false, extra: 0 },
          { id: 2, nombre: "Provoleta fundida", on: true, removable: true, extra: 0 },
          { id: 3, nombre: "Jamón serrano", on: true, removable: true, extra: 0 },
          { id: 4, nombre: "Rúcula fresca", on: true, removable: true, extra: 0 }
        ]
      },
      {
        id: 4, cat: "Hamburguesas", nombre: "Fuego Ranchera Doble Huevo", precio: 6900, on: true,
        descripcion: "Doble carne a la leña, huevo de campo a la chapa con yema tierna, panceta ahumada, lechuga capuchina y emulsión de pimientos.",
        imagen: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Doble carne a las brasas", on: true, removable: false, extra: 0 },
          { id: 2, nombre: "Huevo a la plancha", on: true, removable: true, extra: 0 },
          { id: 3, nombre: "Panceta crocante", on: true, removable: true, extra: 0 }
        ]
      },
      {
        id: 5, cat: "Hamburguesas", nombre: "Fuego Explosiva Cuádruple Smash", precio: 8900, precioOriginal: 10500, descuentoPorcentaje: 15, on: true,
        descripcion: "Para los más exigentes: 4 medallones smash ultrafinos con costra caramelizada, 4 fetas de cheddar americano derretido, pulled pork y jalapeños.",
        imagen: "https://images.unsplash.com/photo-1583032015879-c5c8397a76d8?w=800&auto=format&fit=crop&q=80",
        ingredientes: [
          { id: 1, nombre: "Cuádruple medallón smash", on: true, removable: false, extra: 0 },
          { id: 2, nombre: "Cuádruple Cheddar", on: true, removable: true, extra: 0 },
          { id: 3, nombre: "Pulled pork ahumado", on: true, removable: true, extra: 0 },
          { id: 4, nombre: "Jalapeños encurtidos", on: true, removable: true, extra: 0 }
        ]
      },
      {
        id: 6, cat: "Acompañamientos", nombre: "Papas Fuego Cheddar & Bacon Especial", precio: 4500, precioOriginal: 5200, descuentoPorcentaje: 13, on: true,
        descripcion: "Porción gigante de papas rústicas de triple cocción bañadas en queso cheddar fundido, abundante panceta crocante y verdeo fresco picado.",
        imagen: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 7, cat: "Acompañamientos", nombre: "Aros de Cebolla Crispy Dorados", precio: 3900, on: true,
        descripcion: "Aros de cebolla morada rebozados con panko extra crujiente, servidos con dip de barbacoa ahumada artesanal.",
        imagen: "https://images.unsplash.com/photo-1639024471287-032f66e7456e?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 8, cat: "Acompañamientos", nombre: "Bastoncitos de Mozzarella Hilada x6", precio: 4200, on: true,
        descripcion: "6 bastones de mozzarella artesanal con costra crocante de hierbas, acompañados con salsa pomodoro italiana.",
        imagen: "https://images.unsplash.com/photo-1548340748-6d2b7d7da280?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 9, cat: "Bebidas", nombre: "Cerveza Artesanal IPA 473ml", precio: 3800, on: true,
        descripcion: "Lata 473ml helada. Amargor cítrico pronunciado con aromas frutales de lúpulo patagónico, maridaje ideal para smash burgers.",
        imagen: "https://images.unsplash.com/photo-1608270114002-36c5b964aa8a?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 10, cat: "Bebidas", nombre: "Coca-Cola Sabor Original 354ml", precio: 1800, on: true,
        descripcion: "Lata 354ml fría al instante.",
        imagen: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 11, cat: "Postres", nombre: "Volcán Tibio de Chocolate Belga", precio: 4600, precioOriginal: 5400, descuentoPorcentaje: 15, on: true,
        descripcion: "Bizcochuelo tibio con corazón fluido de chocolate 70% cacao, acompañado de bocha artesanal de crema americana.",
        imagen: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
      {
        id: 12, cat: "Postres", nombre: "Chocotorta Clásica en Frasco", precio: 4200, on: true,
        descripcion: "Capas de galletitas Chocolinas mojadas en café suave, dulce de leche repostero premium y crema mascarpone.",
        imagen: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=800&auto=format&fit=crop&q=80",
        ingredientes: []
      },
    ],
    envios: [{ id: 1, tipo: "Delivery express (30-40 min)", costo: 800, on: true }, { id: 2, tipo: "Retiro en el local (Take Away)", costo: 0, on: true }],
    pagos: [{ id: 1, metodo: "Efectivo", on: true }, { id: 2, metodo: "Transferencia Bancaria", on: true }, { id: 3, metodo: "Mercado Pago", on: false }],
  },
];

// Pedidos de ejemplo
const PEDIDOS_INIT = [];

const PALETA = BRAND_PALETTE.map(p => ({ color: p.bg, text: p.text }));
const MENU_COLOR_PRESETS = [
  {
    id: "pizzeria_calida",
    name: "Pizzeria calida",
    description: "Crema, tomate y dorado. Mas artesanal y cercano.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#D94A2B",
      colorTexto: "#FFFFFF",
      colorFondo: "#FFF8F0",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#2B2118",
      colorBordeBtn: "#D94A2B",
    },
    swatches: ["#FFF8F0", "#FFFFFF", "#D94A2B", "#F4B04F", "#2B2118"],
  },
  {
    id: "oliva_italiano",
    name: "Oliva italiano",
    description: "Verde oliva con acento terracota, estilo trattoria.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#4F7C45",
      colorTexto: "#FFFFFF",
      colorFondo: "#F7F5EC",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#263326",
      colorBordeBtn: "#4F7C45",
    },
    swatches: ["#F7F5EC", "#FFFFFF", "#4F7C45", "#C75D2C", "#263326"],
  },
  {
    id: "azul_petroleo",
    name: "Azul petroleo",
    description: "Limpio, moderno y suave, con acento calido.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#1E6F6A",
      colorTexto: "#FFFFFF",
      colorFondo: "#F4F7F6",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#183234",
      colorBordeBtn: "#1E6F6A",
    },
    swatches: ["#F4F7F6", "#FFFFFF", "#1E6F6A", "#E07A3F", "#183234"],
  },
  {
    id: "brasa_suave",
    name: "Brasa suave",
    description: "Carbon claro, vino y crema. Ideal para parrillas y comidas caseras.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#8F2F24",
      colorTexto: "#FFFFFF",
      colorFondo: "#FBF3EA",
      colorCard: "#FFFDF9",
      colorTextoGeneral: "#2D211B",
      colorBordeBtn: "#8F2F24",
    },
    swatches: ["#FBF3EA", "#FFFDF9", "#8F2F24", "#D98B55", "#2D211B"],
  },
  {
    id: "mercado_fresco",
    name: "Mercado fresco",
    description: "Verde menta y lima suave, fresco y luminoso.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#20855F",
      colorTexto: "#FFFFFF",
      colorFondo: "#F2FBF5",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#193629",
      colorBordeBtn: "#20855F",
    },
    swatches: ["#F2FBF5", "#FFFFFF", "#20855F", "#A8D75E", "#193629"],
  },
  {
    id: "cafeteria_clara",
    name: "Cafeteria clara",
    description: "Marfil, cacao y caramelo para una estetica calida y simple.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#7B4A2A",
      colorTexto: "#FFFFFF",
      colorFondo: "#FFF9F1",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#32251C",
      colorBordeBtn: "#7B4A2A",
    },
    swatches: ["#FFF9F1", "#FFFFFF", "#7B4A2A", "#D9A15F", "#32251C"],
  },
  {
    id: "dorado_alegre",
    name: "Dorado alegre",
    description: "Amarillo suave con contraste oscuro, calido y llamativo sin saturar.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#D99A00",
      colorTexto: "#2B2118",
      colorFondo: "#FFF8D8",
      colorCard: "#FFFFFF",
      colorTextoGeneral: "#2B2118",
      colorBordeBtn: "#D99A00",
    },
    swatches: ["#FFF8D8", "#FFFFFF", "#D99A00", "#FFE07A", "#2B2118"],
  },
  {
    id: "noir_dorado",
    name: "Noir dorado",
    description: "Negro carbon con acentos dorados, elegante y nocturno.",
    colors: {
      menuTema: "moderno",
      colorPrimario: "#D6A83A",
      colorTexto: "#111111",
      colorFondo: "#111111",
      colorCard: "#1C1C1A",
      colorTextoGeneral: "#F7F1E3",
      colorBordeBtn: "#D6A83A",
    },
    swatches: ["#111111", "#1C1C1A", "#D6A83A", "#F7F1E3", "#4A3520"],
  },
  {
    id: "peso",
    name: "Peso",
    description: "Azul profundo, celeste y blanco inspirado en la nueva identidad visual.",
    colors: {
      menuTema: "peso",
      colorPrimario: null,
      colorTexto: null,
      colorFondo: null,
      colorCard: null,
      colorTextoGeneral: null,
      colorBordeBtn: null,
    },
    swatches: ["#1E208C", "#C7D7F2", "#2020D4", "#FFFFFF", "#171B80"],
  },
];
function getActiveMenuColorPresetId(comercio) {
  if (comercio?.menuPaletaPreset) return comercio.menuPaletaPreset;
  return MENU_COLOR_PRESETS.find(preset => {
    return Object.entries(preset.colors).every(([key, value]) => {
      return String(comercio?.[key] || "").toLowerCase() === String(value || "").toLowerCase();
    });
  })?.id || null;
}
const ENVIOS_OPT = ["Delivery", "Retiro en local"];
const PAGOS_OPT = ["Efectivo", "Mercado Pago", "Transferencia"];

const ESTADOS = [
  { id: "pendiente", label: "Pendiente", color: "amber", next: "preparado", nextLabel: "Tomar pedido" },
  { id: "preparado", label: "Preparado", color: "blue", next: "listo", nextLabel: "Marcar listo" },
  { id: "listo", label: "Listo", color: "green", next: "en_camino", nextLabel: "Despachar" },
  { id: "en_camino", label: "En camino", color: "teal", next: "entregado", nextLabel: "Marcar entregado" },
  { id: "entregado", label: "Entregado", color: "gray", next: null, nextLabel: null },
];

function loadUsersRaw() {
  if (typeof window === "undefined") return USERS_INIT;
  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return USERS_INIT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return USERS_INIT;
    return parsed;
  } catch {
    return USERS_INIT;
  }
}

function getCryptoApi() {
  return globalThis.crypto || null;
}
function toHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}
function randomSaltHex(size = 16) {
  const out = new Uint8Array(size);
  const c = getCryptoApi();
  if (c?.getRandomValues) {
    c.getRandomValues(out);
  } else {
    for (let i = 0; i < out.length; i += 1) out[i] = Math.floor(Math.random() * 256);
  }
  return toHex(out);
}
async function sha256Hex(text) {
  const c = getCryptoApi();
  if (!c?.subtle) return "";
  const data = new TextEncoder().encode(String(text));
  const digest = await c.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}
async function createPasswordCredentials(password) {
  const passwordSalt = randomSaltHex(16);
  const passwordHash = await sha256Hex(`${passwordSalt}:${password}`);
  return { passwordHash, passwordSalt };
}
async function secureUser(user) {
  if (user?.passwordHash && user?.passwordSalt) {
    const { password, ...rest } = user;
    return { ...rest };
  }
  const basePassword = String(user?.password || "");
  const creds = await createPasswordCredentials(basePassword);
  const { password, ...rest } = user;
  return { ...rest, ...creds };
}
async function secureUsers(users) {
  const next = await Promise.all((users || []).map(secureUser));
  return next.map(u => ({
    id: u.id,
    role: normalizePanelRole(u.role),
    comercioId: isComercioScopedRole(u.role) ? Number(u.comercioId ?? parseComercioScopedId(u.id) ?? 0) || null : null,
    usuario: String(u.usuario || "").trim(),
    nombre: String(u.nombre || ""),
    passwordHash: String(u.passwordHash || ""),
    passwordSalt: String(u.passwordSalt || ""),
    activo: u.activo !== false,
  }));
}
async function verifyUserPassword(user, password) {
  if (!user?.passwordSalt || !user?.passwordHash) return false;
  const check = await sha256Hex(`${user.passwordSalt}:${password}`);
  return check === user.passwordHash;
}
function normalizePanelRole(role) {
  const value = String(role || "").trim().toLowerCase();
  if (value === "delivery") return "delivery";
  if (value === "comercio") return "comercio";
  if (value === "mozo") return "mozo";
  return "superadmin";
}
function isComercioScopedRole(role) {
  const normalized = normalizePanelRole(role);
  return normalized === "comercio" || normalized === "delivery" || normalized === "mozo";
}
function toSessionUser(user, password = "") {
  const role = normalizePanelRole(user?.role);
  const comercioId = isComercioScopedRole(role)
    ? Number(user?.comercioId ?? parseComercioScopedId(user?.id) ?? 0) || null
    : null;
  return {
    id: role === "comercio" ? Number(comercioId ?? user?.id) : user.id,
    role,
    nombre: user.nombre,
    usuario: user.usuario,
    comercioId,
    deliveryUserId: role === "delivery" ? user.id : undefined,
    authPassword: String(password || ""),
    activo: user?.activo !== false,
  };
}
function resolveSessionDeliveryUserId(session, users = []) {
  if (session?.role !== "delivery") return null;
  const explicit = String(session?.deliveryUserId || "").trim();
  if (explicit) return explicit;
  const rawId = String(session?.id || "").trim();
  if (rawId.startsWith("du:")) return rawId;
  const usuario = String(session?.usuario || "").trim().toLowerCase();
  if (!usuario) return null;
  const matched = (users || []).find(u =>
    u?.role === "delivery" &&
    u?.activo !== false &&
    Number(u?.comercioId) === Number(session?.comercioId) &&
    String(u?.usuario || "").trim().toLowerCase() === usuario
  );
  return matched?.id ? String(matched.id) : null;
}
function isComercioSoftDeleted(comercio) {
  const contacto = comercio?.contacto || {};
  return contacto?._deleted === true || Boolean(contacto?._deletedAt);
}
function getComercioAdminUser(comercio) {
  if (isComercioSoftDeleted(comercio)) return null;
  const auth = comercio?.contacto?.adminAuth;
  if (!auth || !auth.usuario || !auth.passwordHash || !auth.passwordSalt) return null;
  const id = Number(comercio?.id || 0);
  if (!Number.isFinite(id) || id <= 0) return null;
  return {
    id,
    role: "comercio",
    comercioId: id,
    nombre: String(comercio?.nombre || ""),
    usuario: String(auth.usuario || "").trim(),
    passwordHash: String(auth.passwordHash || ""),
    passwordSalt: String(auth.passwordSalt || ""),
    activo: auth.activo !== false,
  };
}
function mergeFetchedUsers(usersDesdeDb, comercios = []) {
  const usersList = Array.isArray(usersDesdeDb) ? usersDesdeDb : [];
  const comerciosNoEliminados = (comercios || []).filter(c => !isComercioSoftDeleted(c));
  const comercioUsersDesdeComercios = comerciosNoEliminados.map(getComercioAdminUser).filter(Boolean);
  const superAdmins = usersList.filter(u => normalizePanelRole(u?.role) === "superadmin");
  const deliveries = usersList.filter(u => normalizePanelRole(u?.role) === "delivery");
  const mozos = usersList.filter(u => normalizePanelRole(u?.role) === "mozo");
  const comercioUsersMap = new Map();
  for (const user of usersList) {
    if (normalizePanelRole(user?.role) !== "comercio") continue;
    const key = Number(user?.comercioId ?? parseComercioScopedId(user?.id) ?? 0);
    if (Number.isFinite(key) && key > 0) comercioUsersMap.set(key, user);
  }
  for (const user of comercioUsersDesdeComercios) {
    const key = Number(user?.comercioId ?? parseComercioScopedId(user?.id) ?? 0);
    if (Number.isFinite(key) && key > 0 && !comercioUsersMap.has(key)) {
      comercioUsersMap.set(key, user);
    }
  }
  return [...superAdmins, ...mozos, ...deliveries, ...comercioUsersMap.values()];
}
function withComercioAdminAuth(comercio, user) {
  const contacto = { ...(comercio?.contacto || {}) };
  contacto.adminAuth = {
    usuario: String(user?.usuario || "").trim(),
    passwordHash: String(user?.passwordHash || ""),
    passwordSalt: String(user?.passwordSalt || ""),
    activo: user?.activo !== false,
  };
  return { ...comercio, contacto };
}

//  HORARIO UTILS 
function normalizeText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function inferGrupoCantidadDesdeNombre(nombre) {
  const texto = normalizeText(nombre || "");
  if (!texto) return 0;
  if (texto.includes("media docena") || texto.includes("1/2 docena") || texto.includes("half dozen")) return 6;
  if (texto.includes("docena")) return 12;
  if (texto === "unidad" || texto === "unitario") return 1;
  const patrones = [
    /(?:^|\s)x\s*(\d+)(?:\s|$)/,
    /(?:^|\s)(\d+)\s*(?:u|ud|uds|unidad|unidades|pieza|piezas|items?)(?:\s|$)/,
  ];
  for (const patron of patrones) {
    const match = texto.match(patron);
    const cantidad = Number(match?.[1] || 0);
    if (Number.isFinite(cantidad) && cantidad > 0) return Math.floor(cantidad);
  }
  return 0;
}
function completarGrupoCantidadVariantes(variantes) {
  if (!Array.isArray(variantes)) return [];
  return variantes.map((v) => {
    const actual = Math.floor(Number(v?.grupoCantidad || 0));
    if (Number.isFinite(actual) && actual > 0) return v;
    const sugerida = inferGrupoCantidadDesdeNombre(v?.nombre);
    return { ...v, grupoCantidad: sugerida > 0 ? String(sugerida) : "" };
  });
}
function inferEsMitadDesdeNombre(nombre) {
  const texto = normalizeText(nombre || "");
  if (!texto) return false;
  return texto === "media" || texto.startsWith("medi") || texto.includes("mitad") || texto.includes("1/2");
}
function completarEsMitadVariantes(variantes) {
  if (!Array.isArray(variantes)) return [];
  return variantes.map((v) => {
    if (typeof v?.esMitad === "boolean") return v;
    return { ...v, esMitad: inferEsMitadDesdeNombre(v?.nombre) };
  });
}
function getUserComercioId(user) {
  return Number(user?.comercioId ?? parseComercioScopedId(user?.id) ?? user?.id ?? 0);
}
function parseComercioScopedId(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (raw.startsWith("comercio:")) {
    const scoped = Number(raw.slice("comercio:".length));
    return Number.isFinite(scoped) && scoped > 0 ? scoped : null;
  }
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}
function userSame(a, b) {
  const roleA = normalizePanelRole(a?.role);
  const roleB = normalizePanelRole(b?.role);
  if (roleA !== roleB) return false;
  const comercioIdA = isComercioScopedRole(roleA) ? getUserComercioId(a) : null;
  const comercioIdB = isComercioScopedRole(roleB) ? getUserComercioId(b) : null;
  const idA = roleA === "comercio"
    ? (comercioIdA || parseComercioScopedId(a?.id) || 0)
    : String(a?.id ?? "");
  const idB = roleB === "comercio"
    ? (comercioIdB || parseComercioScopedId(b?.id) || 0)
    : String(b?.id ?? "");
  return (
    idA === idB &&
    roleA === roleB &&
    comercioIdA === comercioIdB &&
    String(a?.usuario || "") === String(b?.usuario || "") &&
    String(a?.nombre || "") === String(b?.nombre || "") &&
    String(a?.passwordHash || "") === String(b?.passwordHash || "") &&
    String(a?.passwordSalt || "") === String(b?.passwordSalt || "") &&
    (a?.activo !== false) === (b?.activo !== false)
  );
}
function usersListSame(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!userSame(a[i], b[i])) return false;
  }
  return true;
}
const DISABLED_PAYMENT_METHODS = new Set(["tarjeta de credito", "debito", "naranja x"]);
function stripDisabledPaymentMethods(pagos) {
  return (pagos || []).filter(p => !DISABLED_PAYMENT_METHODS.has(normalizeText(p?.metodo)));
}
function ensureTransferenciaPago(pagos) {
  const list = Array.isArray(pagos) ? pagos : [];
  const idx = list.findIndex(p => normalizeText(p?.metodo) === "transferencia");
  if (idx < 0) return list;

  // Transferencia es una opción configurable: no debe reactivarse ni
  // recrearse automáticamente después de que el comercio la pause o elimine.
  const found = list[idx] || {};
  if (found.metodo === "Transferencia") return list;
  const copy = [...list];
  copy[idx] = { ...found, metodo: "Transferencia" };
  return copy;
}
function normalizeCategoriaNombre(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}
function uniqueCategorias(values) {
  const seen = new Set();
  const out = [];
  for (const raw of values || []) {
    const cat = normalizeCategoriaNombre(raw);
    if (!cat) continue;
    const key = normalizeText(cat);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cat);
  }
  return out;
}
function getStoredMenuCategorias(comercio) {
  return uniqueCategorias(comercio?.contacto?.menuCategorias || []);
}
function getMenuCategorias(comercio) {
  const fromStored = getStoredMenuCategorias(comercio);
  const fromMenu = uniqueCategorias((comercio?.menu || []).map(i => i?.cat));
  return uniqueCategorias([...fromStored, ...fromMenu]);
}
function withMenuCategoria(comercio, categoria) {
  const merged = uniqueCategorias([
    ...getStoredMenuCategorias(comercio),
    ...((comercio?.menu || []).map(i => i?.cat)),
    categoria,
  ]);
  return {
    ...comercio,
    contacto: {
      ...(comercio?.contacto || {}),
      menuCategorias: merged,
    },
  };
}
function resolveReplacementCategoria(categorias, categoriaAEliminar) {
  const key = normalizeText(categoriaAEliminar);
  const candidatas = uniqueCategorias(categorias).filter(cat => normalizeText(cat) !== key);
  if (candidatas.length > 0) return candidatas[0];
  return null;
}
function withoutMenuCategoria(comercio, categoria, replacementCategoria = null) {
  const key = normalizeText(categoria);
  const menuOriginal = Array.isArray(comercio?.menu) ? comercio.menu : [];
  const replacement = normalizeCategoriaNombre(replacementCategoria);
  const menu = (replacement
    ? menuOriginal.map(item => normalizeText(item?.cat) === key ? { ...item, cat: replacement } : item)
    : menuOriginal
  );
  const stored = getStoredMenuCategorias(comercio).filter(cat => normalizeText(cat) !== key);
  const merged = uniqueCategorias([
    ...stored,
    ...menu.map(i => i?.cat),
  ]);
  return {
    ...comercio,
    menu,
    contacto: {
      ...(comercio?.contacto || {}),
      menuCategorias: merged,
    },
  };
}

function normalizeCuponCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}
const CUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

function normalizeCupones(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((cupon, index) => {
      const codigo = normalizeCuponCode(cupon?.codigo || cupon?.code);
      if (!codigo || seen.has(codigo)) return null;
      seen.add(codigo);
      const tipo = String(cupon?.tipo || "").trim().toLowerCase() === "monto" ? "monto" : "porcentaje";
      const valor = Math.max(0, Number(cupon?.valor ?? cupon?.value ?? 0));
      const minimo = Math.max(0, Number(cupon?.minimo ?? cupon?.minimoCompra ?? 0));
      if (!Number.isFinite(valor) || valor <= 0) return null;
        return {
          id: Number(cupon?.id) || index + 1,
          codigo,
          tipo,
          valor: tipo === "porcentaje" ? Math.min(100, valor) : valor,
          minimo: Number.isFinite(minimo) ? minimo : 0,
          activo: cupon?.activo !== false && cupon?.on !== false,
          usoUnico: cupon?.usoUnico === true || cupon?.singleUse === true,
        };
    })
    .filter(Boolean);
}
function renameMenuCategoria(comercio, categoriaActual, categoriaNueva) {
  const oldKey = normalizeText(categoriaActual);
  const nextCategoria = normalizeCategoriaNombre(categoriaNueva);
  if (!oldKey || !nextCategoria) return comercio;
  const menuOriginal = Array.isArray(comercio?.menu) ? comercio.menu : [];
  const menu = menuOriginal.map(item => (
    normalizeText(item?.cat) === oldKey ? { ...item, cat: nextCategoria } : item
  ));
  const stored = getStoredMenuCategorias(comercio).map(cat => (
    normalizeText(cat) === oldKey ? nextCategoria : cat
  ));
  const merged = uniqueCategorias([
    ...stored,
    ...menu.map(i => i?.cat),
  ]);
  return {
    ...comercio,
    menu,
    contacto: {
      ...(comercio?.contacto || {}),
      menuCategorias: merged,
    },
  };
}

function parseHorario(s) {
  if (!s) return null;
  const l = normalizeText(s);
  if (!l || l === "cerrado" || l === "closed") return null;
  if (l === "24 horas" || l === "24 hs" || l === "24hs" || l === "24h" || l === "24/7") return { open: 0, close: 1440 };

  // Accepts formats like:
  // "08:00-21:00", "08:00 21:00", "8 a 21hs", "de 8 a 21", "8-21"
  const matches = [...l.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(?:hs?|h)?/g)];
  if (matches.length < 2) return null;

  const h1 = Number(matches[0][1]);
  const m1 = Number(matches[0][2] || 0);
  const h2 = Number(matches[1][1]);
  const m2 = Number(matches[1][2] || 0);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return null;
  if (h1 < 0 || h1 > 23 || h2 < 0 || h2 > 23 || m1 < 0 || m1 > 59 || m2 < 0 || m2 > 59) return null;

  return { open: h1 * 60 + m1, close: h2 * 60 + m2 };
}
function sanitizeHorarios(horarios) {
  if (!Array.isArray(horarios)) return [];
  return horarios
    .map(h => ({ dia: String(h?.dia || "").trim(), hora: String(h?.hora || "").trim() }))
    .filter(h => h.dia && h.hora);
}

const DIAS_ES = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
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
const HORARIO_DIA_OPTIONS = [
  "Lunes",
  "Martes",
  "Miercoles",
  "Jueves",
  "Viernes",
  "Sabado",
  "Domingo",
  "Lunes a jueves",
  "Lunes a viernes",
  "Lunes a sabado",
  "Lunes a domingo",
  "Martes a sabado",
  "Martes a domingo",
  "Miercoles a domingo",
  "Jueves a domingo",
  "Viernes a domingo",
  "Viernes y sabado",
  "Sabados y domingos",
  "Fines de semana",
];
const HORARIO_DIA_MAP = HORARIO_DIA_OPTIONS.reduce((acc, label) => {
  acc[normalizeText(label)] = label;
  return acc;
}, {});
function normalizeDiaLabel(dia) {
  return HORARIO_DIA_MAP[normalizeText(dia)] || "";
}
function minutesToHHMM(mins) {
  const m = ((Number(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function formatHorarioDisplay(value) {
  const raw = String(value || "").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  const key = normalizeText(raw);
  if (key === "cerrado" || key === "closed") return "Cerrado";
  if (key === "24 horas" || key === "24 hs" || key === "24hs" || key === "24h" || key === "24/7") return "24 Horas";
  const parsed = parseHorario(raw);
  if (!parsed) return raw;
  const open = minutesToHHMM(parsed.open);
  const close = parsed.close === 1440 ? "00:00" : minutesToHHMM(parsed.close);
  return `${open} a ${close}`;
}
function groupHorariosForDisplay(horarios) {
  if (!Array.isArray(horarios) || horarios.length === 0) return [];
  const DIAS_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
  const DIAS_LABEL = {
    lunes: "Lunes",
    martes: "Martes",
    miercoles: "Miércoles",
    jueves: "Jueves",
    viernes: "Viernes",
    sabado: "Sábado",
    domingo: "Domingo",
  };
  const isAllSingleDays = horarios.every(h => {
    const key = normalizeText(h?.dia);
    return DIAS_ORDER.includes(key);
  });
  if (!isAllSingleDays) return horarios;
  const normalizedDayKeys = horarios.map(h => normalizeText(h?.dia));
  const hasDuplicates = new Set(normalizedDayKeys).size !== horarios.length;
  if (hasDuplicates) return horarios;
  const sorted = [...horarios].sort((a, b) => {
    return DIAS_ORDER.indexOf(normalizeText(a.dia)) - DIAS_ORDER.indexOf(normalizeText(b.dia));
  });
  const groups = [];
  let current = null;
  for (const item of sorted) {
    const dayKey = normalizeText(item.dia);
    const dayIdx = DIAS_ORDER.indexOf(dayKey);
    const horaNorm = normalizeText(item.hora);
    if (!current) {
      current = { days: [dayIdx], hora: item.hora, horaNorm };
    } else if (current.horaNorm === horaNorm && dayIdx === current.days[current.days.length - 1] + 1) {
      current.days.push(dayIdx);
    } else {
      groups.push(current);
      current = { days: [dayIdx], hora: item.hora, horaNorm };
    }
  }
  if (current) groups.push(current);
  return groups.map(g => {
    if (g.days.length === 1) {
      return { dia: DIAS_LABEL[DIAS_ORDER[g.days[0]]], hora: g.hora };
    }
    if (g.days.length === 2 && g.days[0] === 5 && g.days[1] === 6) {
      return { dia: "Sábado y Domingo", hora: g.hora };
    }
    if (g.days.length === 7) {
      return { dia: "Todos los días", hora: g.hora };
    }
    const firstDay = DIAS_LABEL[DIAS_ORDER[g.days[0]]];
    const lastDay = DIAS_LABEL[DIAS_ORDER[g.days[g.days.length - 1]]];
    return { dia: `${firstDay} a ${lastDay}`, hora: g.hora };
  });
}
function normalizeHorarioRowsForEditor(horarios) {
  return sanitizeHorarios(horarios).map(h => {
    const dia = normalizeDiaLabel(h.dia) || "";
    const norm = normalizeText(h.hora);
    if (norm === "cerrado" || norm === "closed") {
      return { dia, closed: true, allDay: false, openTime: "08:00", closeTime: "21:00" };
    }
    if (norm === "24 horas" || norm === "24 hs" || norm === "24hs" || norm === "24h" || norm === "24/7") {
      return { dia, closed: false, allDay: true, openTime: "00:00", closeTime: "23:59" };
    }
    const parsed = parseHorario(h.hora);
    if (parsed) {
      return {
        dia,
        closed: false,
        allDay: parsed.open === 0 && parsed.close === 1440,
        openTime: minutesToHHMM(parsed.open),
        closeTime: minutesToHHMM(parsed.close === 1440 ? 1439 : parsed.close),
      };
    }
    return { dia, closed: false, allDay: false, openTime: "", closeTime: "" };
  });
}
function getDiaIndexesForHorario(diaLabel) {
  const key = normalizeText(diaLabel);
  if (!key) return [];
  if (Array.isArray(DIAS_RANGO[key])) return [...new Set(DIAS_RANGO[key])];
  const singleIndex = DIAS_ES.indexOf(key);
  if (singleIndex >= 0) return [singleIndex];
  const found = [];
  for (let i = 0; i < DIAS_ES.length; i += 1) {
    if (key.includes(DIAS_ES[i])) found.push(i);
  }
  return [...new Set(found)];
}
function hhmmToMinutes(hhmm) {
  const parts = String(hhmm || "").split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}
function expandHorarioSegments(open, close) {
  if (close < open) return [[open, 1440], [0, close]];
  return [[open, close]];
}
function intervalsOverlap(a, b) {
  return a[0] < b[1] && b[0] < a[1];
}
function validateHorarioRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const errors = [];
  const horarios = [];
  const parsedRows = [];
  for (let i = 0; i < list.length; i += 1) {
    const row = list[i] || {};
    const idx = i + 1;
    const dia = normalizeDiaLabel(row.dia);
    if (!dia) {
      errors.push(`Franja ${idx}: selecciona un dia valido.`);
      continue;
    }
    const closed = row.closed === true;
    const allDay = row.allDay === true;
    const dias = getDiaIndexesForHorario(dia);
    if (closed) {
      horarios.push({ dia, hora: "Cerrado" });
      parsedRows.push({ idx, dia, dias, segments: [[0, 1440]] });
      continue;
    }
    if (allDay) {
      horarios.push({ dia, hora: "24 Horas" });
      parsedRows.push({ idx, dia, dias, segments: [[0, 1440]] });
      continue;
    }
    const openTime = String(row.openTime || "").trim();
    const closeTime = String(row.closeTime || "").trim();
    const validHHMM = /^\d{2}:\d{2}$/;
    if (!validHHMM.test(openTime) || !validHHMM.test(closeTime)) {
      errors.push(`Franja ${idx}: completa hora desde/hasta.`);
      continue;
    }
    if (openTime === closeTime) {
      errors.push(`Franja ${idx}: desde y hasta no pueden ser iguales.`);
      continue;
    }
    horarios.push({ dia, hora: `${openTime} ${closeTime}` });
    const openMins = hhmmToMinutes(openTime);
    const closeMins = hhmmToMinutes(closeTime);
    if (openMins == null || closeMins == null) {
      errors.push(`Franja ${idx}: hora invalida.`);
      continue;
    }
    parsedRows.push({
      idx,
      dia,
      dias,
      segments: expandHorarioSegments(openMins, closeMins),
    });
  }
  if (errors.length > 0) {
    return { horarios, errors };
  }
  for (let i = 0; i < parsedRows.length; i += 1) {
    for (let j = i + 1; j < parsedRows.length; j += 1) {
      const a = parsedRows[i];
      const b = parsedRows[j];
      const sameDay = a.dias.some(d => b.dias.includes(d));
      if (!sameDay) continue;
      const overlap = a.segments.some(sa => b.segments.some(sb => intervalsOverlap(sa, sb)));
      if (!overlap) continue;
      errors.push(`Franja ${a.idx} y ${b.idx}: los horarios se solapan para el mismo dia.`);
      return { horarios, errors };
    }
  }
  return { horarios, errors };
}
const RESERVED_COMMERCE_ACCESS_SLUGS = new Set([
  "api", "crear-comercio", "delivery", "login", "menu", "menu-digital", "menu-online", "mesas", "mozo", "mozos", "panel", "recuperar-cuenta", "registro", "restablecer-contrasena", "seguimiento", "suscripcion-exitosa", "verificar-email",
]);
function createSafeComercioSlug(value) {
  const slug = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return RESERVED_COMMERCE_ACCESS_SLUGS.has(slug) ? `${slug}-comercio` : slug;
}
function decodePathSegment(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}
function getComercioLoginSlugFromPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  const match = clean.match(/^\/([^/]+)$/i);
  if (!match) return null;
  const slug = String(decodePathSegment(match[1]) || "").trim().toLowerCase();
  return slug && !RESERVED_COMMERCE_ACCESS_SLUGS.has(slug) ? slug : null;
}
function normalizeComercioAccessInput(value) {
  let candidate = String(value || "").trim();
  if (!candidate) return "";
  try {
    if (/^https?:\/\//i.test(candidate)) candidate = new URL(candidate).pathname;
  } catch {
    return "";
  }
  candidate = candidate.split(/[?#]/, 1)[0];
  const segments = candidate.split("/").map((part) => part.trim()).filter(Boolean);
  if (segments[0]?.toLowerCase() === "menu") segments.shift();
  if (["delivery", "mozo", "mozos"].includes(String(segments.at(-1) || "").toLowerCase())) segments.pop();
  return createSafeComercioSlug(segments[0] || candidate);
}
function isDeliveryLoginPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/delivery$/i.test(clean) || /^\/[^/]+\/delivery$/i.test(clean);
}
function isMozoLoginPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/mozo$/i.test(clean) || /^\/[^/]+\/mozos?$/i.test(clean);
}
function getStaffSlugFromPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  const match = clean.match(/^\/([^/]+)\/(mozos?|delivery)$/i);
  if (!match) return null;
  return decodePathSegment(match[1]);
}
function isLoginPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/login$/i.test(clean);
}
function isLandingPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return clean === "/";
}
function isSignupPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/(crear-comercio|registro)$/i.test(clean);
}
function isSubscriptionSuccessPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/suscripcion-exitosa$/i.test(clean);
}
function isAdminLoginPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/login$/i.test(clean);
}
function isMesasPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/mesas$/i.test(clean);
}
function getMenuSlugFromPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  const match = clean.match(/^\/menu\/([^/]+)$/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
function getPublicMenuUrlFromSlug(slug) {
  const normalizedSlug = String(slug || "").trim();
  if (!normalizedSlug) return "";
  const encodedSlug = encodeURIComponent(normalizedSlug);
  if (typeof window === "undefined") return `/menu/${encodedSlug}`;
  try {
    return new URL(`/menu/${encodedSlug}`, window.location.origin).toString();
  } catch {
    return `${window.location.origin.replace(/\/+$/, "")}/menu/${encodedSlug}`;
  }
}
function getTrackingFromSearch(search) {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const value = String(params.get("seguimiento") || params.get("pedidoConfirmado") || "").trim();
    return value || null;
  } catch {
    return null;
  }
}
function getTrackingPedidoIdFromPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  const match = clean.match(/^\/seguimiento\/([^/]+)$/i);
  if (!match) return null;
  try {
    return String(decodeURIComponent(match[1] || "")).trim() || null;
  } catch {
    return String(match[1] || "").trim() || null;
  }
}
function normalizePedidoEstado(estado) {
  const key = normalizeText(estado).replace(/\s+/g, "_");
  if (key === "preparando") return "preparado";
  if (key === "en_camino" || key === "encamino") return "en_camino";
  if (key === "pendiente" || key === "preparado" || key === "listo" || key === "en_camino" || key === "entregado" || key === "rechazado") return key;
  return "pendiente";
}
function isTransferenciaMetodo(metodo) {
  const key = normalizeText(metodo);
  return key === "transferencia" || key.includes("transfer");
}
function hasTransferenciaDatosValidos(raw) {
  const t = sanitizeTransferenciaInfo(raw);
  return Boolean(t.alias);
}
function normalizePagoEstado(estado, metodo) {
  const key = normalizeText(estado).replace(/\s+/g, "_");
  if (key === "acreditado" || key === "cobrado" || key === "pendiente_acreditacion" || key === "pendiente_comprobante" || key === "pendiente_entrega" || key === "rechazado") {
    return key;
  }
  const metodoKey = normalizeText(metodo);
  if (isTransferenciaMetodo(metodoKey)) return "pendiente_comprobante";
  if (metodoKey === "mercado pago") return "pendiente_acreditacion";
  if (metodoKey === "efectivo") return "pendiente_entrega";
  return "";
}
function normalizePagoModel(pago) {
  const base = { ...(pago || {}) };
  return {
    ...base,
    estado: normalizePagoEstado(base.estado, base.metodo),
  };
}
function getPagoEstadoInfo(estado, metodo) {
  const key = normalizeText(estado).replace(/\s+/g, "_");
  if (key === "acreditado") return { id: "acreditado", label: "Acreditado", color: "green" };
  if (key === "cobrado") return { id: "cobrado", label: "Cobrado", color: "green" };
  if (key === "pendiente_acreditacion") return { id: "pendiente_acreditacion", label: "Pendiente acreditacion", color: "amber" };
  if (key === "pendiente_comprobante") return { id: "pendiente_comprobante", label: "Pendiente comprobante", color: "amber" };
  if (key === "pendiente_entrega") return { id: "pendiente_entrega", label: "Pendiente entrega", color: "gray" };
  if (key === "rechazado") return { id: "rechazado", label: "Rechazado", color: "red" };
  const metodoKey = normalizeText(metodo);
  if (metodoKey === "efectivo") return { id: "pendiente_entrega", label: "Pendiente entrega", color: "gray" };
  if (metodoKey === "mercado pago") return { id: "pendiente_acreditacion", label: "Pendiente acreditacion", color: "amber" };
  if (isTransferenciaMetodo(metodoKey)) return { id: "pendiente_comprobante", label: "Pendiente comprobante", color: "amber" };
  return { id: "", label: "Sin estado", color: "gray" };
}
function toIsoOrNull(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const str = String(value).trim();
  if (!str) return null;
  const normalized = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function toLocalDateKey(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function normalizePedidoModel(pedido) {
  const createdAtIso = toIsoOrNull(pedido?.createdAt) || toIsoOrNull(pedido?.created_at);
  const horaIso = toIsoOrNull(pedido?.hora) || createdAtIso || new Date().toISOString();
  const createdAt = createdAtIso || horaIso;
  const updatedAt = toIsoOrNull(pedido?.updatedAt) || toIsoOrNull(pedido?.updated_at);
  const fechaDia = String(pedido?.fechaDia || "").trim() || toLocalDateKey(createdAt || horaIso);
  const clienteRaw = pedido?.cliente && typeof pedido.cliente === "object" ? { ...pedido.cliente } : {};
  const calificacionRaw = Math.floor(Number(
    pedido?.calificacion ?? clienteRaw?._pedidoCalificacion ?? clienteRaw?.calificacion ?? 0,
  ));
  const calificacion = Number.isFinite(calificacionRaw) && calificacionRaw >= 1 && calificacionRaw <= 5
    ? calificacionRaw
    : null;
  const calificacionAt = toIsoOrNull(
    pedido?.calificacionAt ?? clienteRaw?._pedidoCalificacionAt ?? clienteRaw?.calificacionAt,
  );
  const motivoRechazoCodigo = String(
    pedido?.motivoRechazoCodigo
    ?? clienteRaw?._motivoRechazoCodigo
    ?? clienteRaw?.motivoRechazoCodigo
    ?? "",
  ).trim();
  const motivoRechazoTexto = String(
    pedido?.motivoRechazoTexto
    ?? clienteRaw?._motivoRechazoTexto
    ?? clienteRaw?.motivoRechazoTexto
    ?? "",
  ).trim();
  const motivoRechazoAt = toIsoOrNull(
    pedido?.motivoRechazoAt
    ?? clienteRaw?._motivoRechazoAt
    ?? clienteRaw?.motivoRechazoAt,
  );
  const persistedRating = getPersistedPedidoRating(pedido);
  const calificacionFinal = calificacion ?? persistedRating?.calificacion ?? null;
  const calificacionAtFinal = calificacionAt || persistedRating?.calificacionAt || null;
  if (calificacionFinal != null) {
    persistPedidoRating(pedido, calificacionFinal, calificacionAtFinal);
  }
  if (Object.prototype.hasOwnProperty.call(clienteRaw, "_pedidoCalificacion")) delete clienteRaw._pedidoCalificacion;
  if (Object.prototype.hasOwnProperty.call(clienteRaw, "_pedidoCalificacionAt")) delete clienteRaw._pedidoCalificacionAt;
  if (Object.prototype.hasOwnProperty.call(clienteRaw, "_motivoRechazoCodigo")) delete clienteRaw._motivoRechazoCodigo;
  if (Object.prototype.hasOwnProperty.call(clienteRaw, "_motivoRechazoTexto")) delete clienteRaw._motivoRechazoTexto;
  if (Object.prototype.hasOwnProperty.call(clienteRaw, "_motivoRechazoAt")) delete clienteRaw._motivoRechazoAt;
  return {
    ...pedido,
    hora: horaIso,
    createdAt,
    ...(updatedAt ? { updatedAt } : {}),
    fechaDia,
    cliente: clienteRaw,
    ...(calificacionFinal != null ? { calificacion: calificacionFinal } : {}),
    ...(calificacionAtFinal ? { calificacionAt: calificacionAtFinal } : {}),
    ...(motivoRechazoCodigo ? { motivoRechazoCodigo } : {}),
    ...(motivoRechazoTexto ? { motivoRechazoTexto } : {}),
    ...(motivoRechazoAt ? { motivoRechazoAt } : {}),
    estado: normalizePedidoEstado(pedido?.estado),
    pago: normalizePagoModel(pedido?.pago),
    esWhatsapp: Boolean(pedido?.esWhatsapp || pedido?.origen === "whatsapp" || clienteRaw?.origen === "whatsapp"),
    origen: pedido?.origen || (pedido?.esWhatsapp || clienteRaw?.origen === "whatsapp" ? "whatsapp" : "web"),
    deliveryAt: toIsoOrNull(pedido?.deliveryAt || pedido?.delivery_at),
    pendingSync: Boolean(pedido?.pendingSync || pedido?.localOnly),
  };
}
function isPedidoRechazado(pedido) {
  return normalizePedidoEstado(pedido?.estado) === "rechazado" || pedido?.rechazado === true;
}
function isPedidoFinalizado(pedido) {
  const estado = normalizePedidoEstado(pedido?.estado);
  return estado === "entregado" || estado === "rechazado" || pedido?.rechazado === true;
}
function getPedidoTrackingKey(pedido) {
  const token = String(pedido?.trackingToken || pedido?.tracking_token || "").trim();
  if (token) return token;
  const fallbackId = String(pedido?.id || "").trim();
  return fallbackId || null;
}
function getPedidoIdentityKeys(pedido) {
  const keys = [];
  const trackingKey = getPedidoTrackingKey(pedido);
  if (trackingKey) keys.push(`tracking:${trackingKey}`);
  const id = String(pedido?.id || "").trim();
  if (id) keys.push(`id:${id}`);
  return keys;
}
function sortPedidosByRecency(list) {
  return [...list].sort((a, b) => {
    const timeA = new Date(a?.createdAt || a?.hora || 0).getTime();
    const timeB = new Date(b?.createdAt || b?.hora || 0).getTime();
    return timeB - timeA;
  });
}
function mergeFetchedPedidos(remotePedidos, localPedidos = [], options = {}) {
  const localLocks = options?.localLocks instanceof Map ? options.localLocks : null;
  const now = Date.now();
  const remote = Array.isArray(remotePedidos) ? remotePedidos.map(normalizePedidoModel) : [];
  const local = Array.isArray(localPedidos) ? localPedidos.map(normalizePedidoModel) : [];
  const localByKey = new Map();
  for (const pedido of local) {
    for (const key of getPedidoIdentityKeys(pedido)) localByKey.set(key, pedido);
  }
  const merged = remote.map((remotePedido) => {
    const localPedido = getPedidoIdentityKeys(remotePedido)
      .map((key) => localByKey.get(key))
      .find(Boolean);
    if (!localPedido) return remotePedido;
    const lockId = String(localPedido.id || remotePedido.id || "");
    const lock = lockId && localLocks ? localLocks.get(lockId) : null;
    const lockedUntil = Number(lock?.until || localPedido?._localSyncLockedUntil || 0);
    if (!lockedUntil || now >= lockedUntil) return remotePedido;
    const remoteUpdated = new Date(remotePedido?.updatedAt || remotePedido?.updated_at || remotePedido?.hora || 0).getTime();
    const localUpdated = Number(lock?.updatedAtMs || 0) || new Date(localPedido?.updatedAt || localPedido?.hora || 0).getTime();
    if (Number.isFinite(remoteUpdated) && Number.isFinite(localUpdated) && remoteUpdated > localUpdated) return remotePedido;
    return normalizePedidoModel({ ...localPedido, _localSyncLockedUntil: lockedUntil });
  });
  const knownKeys = new Set(remote.flatMap(getPedidoIdentityKeys));

  for (const pedido of local) {
    const lockId = String(pedido?.id || "");
    const lockedUntil = Number(localLocks?.get(lockId)?.until || pedido?._localSyncLockedUntil || 0);
    const isLocked = Boolean(lockedUntil && now < lockedUntil);
    const createdAtMs = new Date(pedido?.createdAt || pedido?.hora || 0).getTime();
    const isRecentLocal = Number.isFinite(createdAtMs) && (now - createdAtMs < 24 * 60 * 60 * 1000);
    if (!pedido?.pendingSync && !isLocked && options?.preserveLocal !== true && !isRecentLocal) continue;
    const identityKeys = getPedidoIdentityKeys(pedido);
    if (identityKeys.some(key => knownKeys.has(key))) continue;
    merged.push(normalizePedidoModel({ ...pedido, pendingSync: pedido?.pendingSync === true, _localSyncLockedUntil: lockedUntil || undefined }));
    identityKeys.forEach(key => knownKeys.add(key));
  }

  return sortPedidosByRecency(merged);
}
function resolveActiveTrackingId(id, pedidos) {
  if (!id) return null;
  const pedido = pedidos.find(p => getPedidoTrackingKey(p) === String(id) || String(p.id) === String(id));
  if (pedido && (isPedidoFinalizado(pedido) || pedido?.esWhatsapp || pedido?.origen === "whatsapp")) return null;
  return pedido ? getPedidoTrackingKey(pedido) : id;
}
function generatePedidoId() {
  return Number(`${Date.now()}${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`);
}
function generateTrackingToken() {
  return randomSaltHex(18);
}
function isMinutesWithinRange(mins, open, close) {
  return close < open ? mins >= open || mins < close : mins >= open && mins < close;
}
function getHorarioHoy(hs, timeZone = commerceZone()) {
  return getScheduleToday(hs, new Date(), timeZone);
}

function buildComercioSyncSignature(comercio) {
  const normalized = normalizeComercioModel(comercio);
  if (!normalized || typeof normalized !== "object") return "";
  const contacto = normalizeComercioContacto(normalized.contacto || {});
  if (Object.prototype.hasOwnProperty.call(contacto, "adminAuth")) {
    delete contacto.adminAuth;
  }
  const payload = {
    ...normalized,
    contacto,
  };
  if (Object.prototype.hasOwnProperty.call(payload, "forzarAperturaSoloRetiro")) {
    delete payload.forzarAperturaSoloRetiro;
  }
  if (Object.prototype.hasOwnProperty.call(payload, "menuPaletaPreset")) {
    delete payload.menuPaletaPreset;
  }
  return JSON.stringify(payload);
}
function mergeFetchedComercios(remoteComercios, localComercios = [], options = {}) {
  const remote = Array.isArray(remoteComercios) ? remoteComercios.map(normalizeComercioModel) : [];
  const local = Array.isArray(localComercios) ? localComercios.map(normalizeComercioModel) : [];
  const dirtyIds = options?.dirtyIds instanceof Set ? options.dirtyIds : new Set();
  const dirtyState = options?.dirtyState instanceof Map ? options.dirtyState : new Map();
  const now = Date.now();
  const localById = new Map(local.map((c) => [Number(c?.id), c]));
  const merged = remote.map((remoteComercio) => {
    const id = Number(remoteComercio?.id);
    if (!Number.isFinite(id) || !dirtyIds.has(id)) return remoteComercio;
    const localComercio = localById.get(id);
    if (!localComercio) return remoteComercio;
    const state = dirtyState.get(id) || {};
    const expectedSignature = String(state.signature || "").trim();
    const remoteSignature = buildComercioSyncSignature(remoteComercio);
    if (expectedSignature && remoteSignature === expectedSignature) {
      dirtyIds.delete(id);
      dirtyState.delete(id);
      return remoteComercio;
    }
    const lockedUntil = Number(state.until || 0);
    if (lockedUntil && now < lockedUntil) return localComercio;
    dirtyState.set(id, { ...state, mismatchCount: Number(state.mismatchCount || 0) + 1 });
    return localComercio;
  });
  for (const [localId, localComercio] of localById.entries()) {
    if (!Number.isFinite(localId) || !dirtyIds.has(localId)) continue;
    if (merged.some((c) => Number(c?.id) === localId)) continue;
    merged.push(localComercio);
  }
  return merged;
}
function isPlainObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
function arePatchValuesEqual(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
const COMERCIO_PATCH_FIELDS = [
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
  "gruposExtras",
];
const COMERCIO_CONTACTO_PATCH_FIELDS = [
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
];
function buildComercioPatch(prevComercio, nextComercio) {
  const prev = normalizeComercioModel(prevComercio);
  const next = normalizeComercioModel(nextComercio);
  const patch = {};
  for (const field of COMERCIO_PATCH_FIELDS) {
    if (!arePatchValuesEqual(prev?.[field], next?.[field])) {
      patch[field] = next?.[field];
    }
  }
  const prevContacto = normalizeComercioContacto(prev?.contacto || {});
  const nextContacto = normalizeComercioContacto(next?.contacto || {});
  const contactoPatch = {};
  for (const field of COMERCIO_CONTACTO_PATCH_FIELDS) {
    if (!arePatchValuesEqual(prevContacto?.[field], nextContacto?.[field])) {
      contactoPatch[field] = nextContacto?.[field];
    }
  }
  if (Object.keys(contactoPatch).length > 0) {
    patch.contacto = contactoPatch;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
function getHorarioHoyDisplay(hoy) {
  if (!hoy) return "";
  const franjas = Array.isArray(hoy?.franjas) && hoy.franjas.length > 0
    ? hoy.franjas
    : (hoy?.franja ? [hoy.franja] : []);
  const labels = franjas
    .map((franja) => formatHorarioDisplay(franja?.hora))
    .filter(Boolean);
  return Array.from(new Set(labels)).join("  |  ");
}
function isAbierto(hs, timeZone = commerceZone()) {
  const hoy = getHorarioHoy(hs, timeZone);
  const parsedFranjas = Array.isArray(hoy?.parsedFranjas) && hoy.parsedFranjas.length > 0
    ? hoy.parsedFranjas
    : (hoy?.parsed ? [hoy.parsed] : []);
  if (parsedFranjas.length === 0) return false;
  const now = new Date();
  const { mins } = zonedClock(now, timeZone);
  return parsedFranjas.some(({ open, close }) => isMinutesWithinRange(mins, open, close));
}
function timeAgo(iso) {
  if (!iso) return "";
  const timeMs = new Date(iso).getTime();
  if (!Number.isFinite(timeMs)) return "";
  const diff = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
  if (diff <= 5) return "recién";
  if (diff < 60) return `hace ${diff}s`;
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  if (diff < 86400) {
    return m > 0 ? `hace ${h}h ${m}min` : `hace ${h}h`;
  }
  const d = Math.floor(diff / 86400);
  return `hace ${d}d`;
}
function normalizeInstagramHandle(value) {
  return String(value || "").trim().replace(/^@+/, "").replace(/\s+/g, "");
}
function getInstagramUrl(handle) {
  const clean = normalizeInstagramHandle(handle);
  if (!clean) return "";
  return `https://www.instagram.com/${encodeURIComponent(clean)}`;
}
function getWhatsAppUrl(phone, message, commerce) {
  const normalized = whatsappNumber(phone, commerce);
  if (!normalized) return "";
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
function getWhatsAppComprobanteUrl(value, message) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  return getWhatsAppUrl(raw, message);
}

//  DESIGN TOKENS 
const R = { sm: "8px", md: "10px", lg: "14px", xl: "18px" };
const S = { card: { background: "rgba(255,255,255,0.92)", border: "1px solid var(--color-border-tertiary)", borderRadius: R.lg, boxShadow: "0 14px 34px rgba(31,63,110,0.08)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" } };

//  ATOMS 
function Toggle({ val, onChange, size = 22, disabled = false, ariaLabel }) {
  const [optimisticVal, setOptimisticVal] = useState(Boolean(val));
  useEffect(() => {
    setOptimisticVal(Boolean(val));
  });
  const handleClick = () => {
    if (disabled) return;
    const next = !optimisticVal;
    setOptimisticVal(next);
    const runChange = () => {
      if (typeof onChange === "function") onChange(next);
    };
    if (typeof window !== "undefined") window.setTimeout(runChange, 0);
    else runChange();
  };
  return (
    <button
      type="button"
      aria-pressed={optimisticVal}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={handleClick}
      style={{
        appearance: "none",
        border: "none",
        padding: 0,
        cursor: disabled ? "not-allowed" : "pointer",
        width: size * 1.9,
        height: size,
        minWidth: size * 1.9,
        minHeight: size,
        maxWidth: size * 1.9,
        maxHeight: size,
        borderRadius: 99,
        background: optimisticVal ? "#1D9E75" : "var(--color-border-secondary)",
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-start",
        boxSizing: "border-box",
        lineHeight: 0,
        overflow: "hidden",
        transition: "background .12s",
        flex: `0 0 ${size * 1.9}px`,
        verticalAlign: "middle",
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <span style={{ position: "absolute", top: size * .13, left: optimisticVal ? size * .9 : size * .13, width: size * .72, height: size * .72, borderRadius: 99, background: "#fff", transition: "left .12s" }} />
    </button>
  );
}

function Chip({ c = "gray", small, children, ...props }) {
  return <StatusChip tone={c} small={small} {...props}>{children}</StatusChip>;
}

function Dot({ color }) { return <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 99, background: color, flexShrink: 0 }} />; }
function Avatar({ siglas, color, textColor, size = 40 }) { return <div style={{ width: size, height: size, borderRadius: size * .36, background: `linear-gradient(145deg, ${color}, ${color})`, color: textColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * .28, fontWeight: 800, flexShrink: 0, letterSpacing: .5, boxShadow: "0 10px 22px rgba(36,74,126,0.18)", border: "1px solid rgba(255,255,255,0.48)" }}>{siglas}</div>; }
function Divider({ m }) { return <div style={{ height: "0.5px", background: "var(--color-border-tertiary)", margin: m || 0 }} />; }
function Checkbox({ checked, onChange, label, muted, disabled, accentColor = "#1D9E75", checkColor = "#fff", labelColor, mutedColor, borderColor }) {
  const toggle = () => {
    if (disabled) return;
    if (typeof onChange === "function") onChange();
  };
  return <label
    onClick={toggle}
    onKeyDown={(e) => {
      if (disabled) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        toggle();
      }
    }}
    tabIndex={disabled ? -1 : 0}
    style={{ display: "flex", alignItems: "center", gap: 9, cursor: disabled ? "default" : "pointer", userSelect: "none", opacity: disabled ? .5 : 1, padding: "7px 0" }}
  >
    <div style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${checked ? accentColor : (borderColor || "var(--color-border-secondary)")}`, background: checked ? accentColor : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}>{checked && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke={checkColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}</div>
    <span style={{ fontSize: 14, color: muted ? (mutedColor || "var(--color-text-tertiary)") : (labelColor || "var(--color-text-primary)"), textDecoration: "none", lineHeight: 1.4 }}>{label}</span>
  </label>;
}
function IconBtn({ onClick, children, danger, title }) {
  const label = String(title || "");
  const l = label.toLowerCase();
  let icon = children;
  if (l.includes("subir")) icon = <KeyboardArrowUpRoundedIcon sx={{ fontSize: 18 }} />;
  else if (l.includes("bajar")) icon = <KeyboardArrowDownRoundedIcon sx={{ fontSize: 18 }} />;
  else if (l.includes("editar")) icon = <EditOutlinedIcon sx={{ fontSize: 16 }} />;
  else if (l.includes("eliminar")) icon = <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />;
  else if (l.includes("cerrar")) icon = <CloseRoundedIcon sx={{ fontSize: 16 }} />;

  return <button
    title={title}
    aria-label={title}
    onClick={onClick}
    style={{
      background: "none",
      border: "none",
      cursor: "pointer",
      padding: "7px 9px",
      borderRadius: R.sm,
      color: danger ? "var(--color-text-danger)" : "var(--color-text-secondary)",
      fontSize: 13,
      lineHeight: 1,
      minHeight: 34,
      minWidth: 34,
      display: "inline-flex",
      alignItems: "center",
      gap: danger ? 5 : 0,
      justifyContent: "center",
    }}
  >{icon}{danger && <span style={{ fontSize: 12, fontWeight: 700 }}>Eliminar</span>}</button>;
}
function Btn({ onClick, children, small, danger, ghost, primary, full, disabled, ...buttonProps }) {
  if (primary) return <PrimaryButton {...buttonProps} onClick={onClick} small={small} full={full} disabled={disabled}>{children}</PrimaryButton>;
  if (danger) return <DangerButton {...buttonProps} onClick={onClick} small={small} full={full} disabled={disabled} ghost={ghost}>{children}</DangerButton>;
  if (ghost) return <SecondaryButton {...buttonProps} onClick={onClick} small={small} full={full} disabled={disabled} sx={{ borderColor: "transparent", backgroundColor: "transparent", borderRadius: "6px", ...(buttonProps.sx || {}) }}>{children}</SecondaryButton>;
  return <SecondaryButton {...buttonProps} onClick={onClick} small={small} full={full} disabled={disabled}>{children}</SecondaryButton>;
}

function QuickStateButton({ active, activeLabel, inactiveLabel, onClick, activeTone = "green", inactiveTone = "gray" }) {
  const palettes = {
    green: { border: "#B7D9C3", background: "#EDF8F1", color: "#176437", dot: "#1D9E75" },
    blue: { border: "#B8CCE8", background: "#EFF5FD", color: "#315D99", dot: "#3F6FB5" },
    amber: { border: "#E8D1A8", background: "#FFF6E9", color: "#7A520D", dot: "#D58A0A" },
    red: { border: "#E9B9B5", background: "#FFF1EF", color: "#9E342E", dot: "#D84B43" },
    gray: { border: "#D0D7E2", background: "#F7F9FC", color: "#526071", dot: "#8A97A8" },
  };
  const palette = palettes[active ? activeTone : inactiveTone] || palettes.gray;
  const label = active ? activeLabel : inactiveLabel;
  const nextLabel = active ? inactiveLabel : activeLabel;
  return <button
    type="button"
    aria-pressed={Boolean(active)}
    aria-label={`${label}. Cambiar a ${nextLabel.toLowerCase()}`}
    title={`Estado actual: ${label}. Tocá para cambiar a ${nextLabel.toLowerCase()}.`}
    onClick={onClick}
    style={{ minHeight: 32, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 10px", border: `1px solid ${palette.border}`, borderRadius: 9, background: palette.background, color: palette.color, fontSize: 11, fontWeight: 850, lineHeight: 1.15, cursor: "pointer", whiteSpace: "nowrap" }}
  >
    <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 99, background: palette.dot, flexShrink: 0 }} />
    {label}
  </button>;
}

function FastInput({
  value,
  onCommit,
  disabled,
  placeholder,
  style,
  title,
  debounceMs = 350,
  ...rest
}) {
  const [localVal, setLocalVal] = useState(value ?? "");
  const localValRef = useRef(localVal);
  localValRef.current = localVal;
  const timerRef = useRef(null);

  useEffect(() => {
    setLocalVal(value ?? "");
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerCommit = (val) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (val !== value) {
      onCommit?.(val);
    }
  };

  const handleChange = (e) => {
    const next = e.target.value;
    setLocalVal(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      triggerCommit(next);
    }, debounceMs);
  };

  const handleBlur = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    triggerCommit(localValRef.current);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    }
    rest.onKeyDown?.(e);
  };

  return (
    <input
      {...rest}
      value={localVal}
      disabled={disabled}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      style={style}
      title={title}
    />
  );
}

function FastNumberInput({
  value,
  onCommit,
  disabled,
  placeholder,
  style,
  title,
  min = 0,
  step = 1,
  debounceMs = 350,
  ...rest
}) {
  const [localVal, setLocalVal] = useState(value == null ? "" : String(value));
  const localValRef = useRef(localVal);
  localValRef.current = localVal;
  const timerRef = useRef(null);

  useEffect(() => {
    setLocalVal(value == null ? "" : String(value));
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerCommit = (rawStr) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const trimmed = String(rawStr ?? "").trim();
    const parsed = trimmed === "" ? null : Math.max(0, parseInt(trimmed, 10));
    const finalVal = Number.isNaN(parsed) ? null : parsed;
    if (finalVal !== value) {
      onCommit?.(finalVal);
    }
  };

  const handleChange = (e) => {
    const next = e.target.value;
    setLocalVal(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      triggerCommit(next);
    }, debounceMs);
  };

  const handleBlur = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    triggerCommit(localValRef.current);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    }
    rest.onKeyDown?.(e);
  };

  return (
    <input
      {...rest}
      type="number"
      min={min}
      step={step}
      value={localVal}
      disabled={disabled}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      style={style}
      title={title}
    />
  );
}

function EditIngredienteRow({ g, onSave, onCancel, isMobile }) {
  const [nombre, setNombre] = useState(g.nombre || "");
  const [extra, setExtra] = useState(g.extra ?? 0);
  const [removable, setRemovable] = useState(g.removable !== false);
  const [on, setOn] = useState(g.on !== false);

  const handleSave = () => {
    const trimmed = nombre.trim();
    if (!trimmed) return;
    onSave({
      nombre: trimmed,
      extra,
      removable,
      on: removable ? on : true,
    });
  };

  return (
    <div style={{ display: "grid", gap: 8, padding: "8px 0" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: isMobile ? "wrap" : "nowrap" }}>
        <input
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") onCancel(); }}
          style={{ flex: "1 1 180px", fontSize: 13 }}
          autoFocus
        />
        <input
          type="number"
          min="0"
          step="1"
          value={extra}
          onChange={e => setExtra(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") onCancel(); }}
          placeholder="Precio extra ($)"
          style={{ width: isMobile ? "100%" : 110, fontSize: 13 }}
        />
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", userSelect: "none" }}>
          <div
            onClick={() => setRemovable(v => {
              const next = !v;
              if (!next) setOn(true);
              return next;
            })}
            style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${!removable ? "#1D9E75" : "var(--color-border-secondary)"}`, background: !removable ? "#1D9E75" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}
          >
            {!removable && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Ingrediente obligatorio</span>
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: !removable ? "default" : "pointer", userSelect: "none", opacity: !removable ? 0.6 : 1 }}>
          <div
            onClick={!removable ? undefined : () => setOn(v => !v)}
            style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${on ? "#1D9E75" : "var(--color-border-secondary)"}`, background: on ? "#1D9E75" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}
          >
            {on && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Seleccionado por defecto</span>
        </label>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Btn small primary onClick={handleSave}>Guardar</Btn>
        <Btn ghost small onClick={onCancel}>Cancelar</Btn>
      </div>
    </div>
  );
}

function AddIngredienteRow({ item, grupo, onAdd, menuEditMode, isMobile, notify }) {
  const [nombre, setNombre] = useState("");
  const [extra, setExtra] = useState("");
  const [removable, setRemovable] = useState(true);
  const [on, setOn] = useState(true);

  const handleAdd = () => {
    if (!menuEditMode) {
      notify?.("Activá el modo edición para realizar cambios", "warning");
      return;
    }
    const trimmed = nombre.trim();
    if (!trimmed) return;
    onAdd(item, grupo.id, {
      nombre: trimmed,
      extra,
      removable,
      on,
    });
    setNombre("");
    setExtra("");
    setRemovable(true);
    setOn(true);
  };

  return (
    <div style={{ marginTop: 6, borderTop: "0.5px solid var(--color-border-tertiary)", paddingTop: 8, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: isMobile ? "wrap" : "nowrap" }}>
        <input
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") handleAdd(); }}
          placeholder={`Nueva opción para ${grupo.nombre}...`}
          style={{ flex: "1 1 180px", fontSize: 13 }}
        />
        <input
          type="number"
          min="0"
          step="1"
          value={extra}
          onChange={e => setExtra(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") handleAdd(); }}
          placeholder="Extra $"
          style={{ width: isMobile ? "100%" : 95, fontSize: 13 }}
        />
        <Btn small onClick={handleAdd}>Agregar</Btn>
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 7, cursor: "pointer", userSelect: "none" }}>
          <div
            onClick={() => {
              if (!menuEditMode) { notify?.("Activá el modo edición para realizar cambios", "warning"); return; }
              setRemovable(v => !v);
            }}
            style={{ width: 17, height: 17, borderRadius: 5, border: `1.5px solid ${removable === false ? "#1D9E75" : "var(--color-border-secondary)"}`, background: removable === false ? "#1D9E75" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}
          >
            {removable === false && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          <span style={{ fontSize: 12.5, color: "var(--color-text-secondary)" }}>Ingrediente obligatorio</span>
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 7, cursor: "pointer", userSelect: "none" }}>
          <div
            onClick={() => {
              if (!menuEditMode) { notify?.("Activá el modo edición para realizar cambios", "warning"); return; }
              setOn(v => !v);
            }}
            style={{ width: 17, height: 17, borderRadius: 5, border: `1.5px solid ${on !== false ? "#1D9E75" : "var(--color-border-secondary)"}`, background: on !== false ? "#1D9E75" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}
          >
            {on !== false && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          <span style={{ fontSize: 12.5, color: "var(--color-text-secondary)" }}>Seleccionado por defecto</span>
        </label>
      </div>
    </div>
  );
}

function AddCategoryRow({ onAdd, disabled, isMobile, buttonLabel = "+ Categoria", inputStyle }) {
  const [val, setVal] = useState("");
  const handleAdd = () => {
    const trimmed = val.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setVal("");
  };
  return (
    <>
      <input
        value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
        placeholder="Nueva categoria (ej: Hamburguesas)"
        disabled={disabled}
        style={inputStyle || { fontSize: 13, minWidth: isMobile ? 0 : 250, flex: isMobile ? "1 1 auto" : "0 0 250px" }}
      />
      <Btn small disabled={disabled} onClick={handleAdd}>{buttonLabel}</Btn>
    </>
  );
}

function ConnectionSyncBanner({ online, pendingCount, state, onRetry }) {
  if (online && pendingCount === 0 && state !== "syncing") return null;
  const syncing = state === "syncing";
  const title = !online
    ? "Sin conexión"
    : syncing
      ? "Sincronizando cambios"
      : `${pendingCount} cambio${pendingCount === 1 ? "" : "s"} pendiente${pendingCount === 1 ? "" : "s"}`;
  const detail = !online
    ? "Podés seguir trabajando. Los cambios se enviarán automáticamente cuando vuelva internet."
    : syncing
      ? "Estamos enviando los cambios guardados en este dispositivo."
      : "Todavía no llegaron al servidor.";
  return <div role="status" aria-live="polite" style={{ position: "fixed", left: 14, bottom: 14, zIndex: 5000, width: "min(390px, calc(100vw - 28px))", display: "flex", alignItems: "center", gap: 11, padding: "12px 13px", borderRadius: 13, border: `1px solid ${online ? "#A9C4EA" : "#F0C36A"}`, background: online ? "#F5F9FF" : "#FFF8E8", color: "#17213F", boxShadow: "0 16px 36px rgba(31,63,110,.18)" }}>
    <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 99, flexShrink: 0, background: online ? "#315D99" : "#D58A0A", boxShadow: `0 0 0 4px ${online ? "#DFEAFA" : "#FCEBC5"}` }} />
    <span style={{ minWidth: 0, flex: 1 }}><strong style={{ display: "block", fontSize: 13 }}>{title}</strong><span style={{ display: "block", marginTop: 2, color: "#5C6B82", fontSize: 11.5, lineHeight: 1.4 }}>{detail}</span></span>
    {online && pendingCount > 0 && !syncing && <button type="button" onClick={onRetry} style={{ minHeight: 38, padding: "0 11px", border: "1px solid #A9C4EA", borderRadius: 9, background: "#fff", color: "#315D99", fontSize: 12, fontWeight: 800 }}>Reintentar</button>}
  </div>;
}
function isPasswordRecoveryPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/recuperar-cuenta$/i.test(clean);
}
function isPasswordResetPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/restablecer-contrasena$/i.test(clean);
}
function isEmailVerificationPath(pathname) {
  const raw = String(pathname || "/");
  const clean = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  return /^\/verificar-email$/i.test(clean);
}
function Field({ label, hint, children }) { return <div><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "baseline", flexWrap: "wrap", gap: 6 }}><span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-secondary)" }}>{label}</span>{hint && <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>{hint}</span>}</div>{children}</div>; }

const AUTH_THEMES = {
  admin: {
    page: "radial-gradient(circle at 14% 12%, #4668e9 0%, transparent 32%), radial-gradient(circle at 86% 88%, #39b99a 0%, transparent 30%), linear-gradient(135deg, #111b4d 0%, #18285f 50%, #0f1c49 100%)",
    card: "rgba(255,255,255,0.96)",
    border: "rgba(255,255,255,0.46)",
    title: "#10205a",
    muted: "#66708d",
    accent: "#3157d6",
    accent2: "#20a886",
    button: "linear-gradient(135deg, #3157d6, #237ebc)",
    buttonText: "#ffffff",
    inputBg: "#f7f9ff",
    inputBorder: "#dce3f5",
    inputText: "#17224a",
    iconBg: "linear-gradient(135deg, #e7edff, #d9f5ed)",
    iconColor: "#3157d6",
    glow: "rgba(18,42,121,0.32)",
  },
  delivery: {
    page: "linear-gradient(145deg, #08111f 0%, #123044 48%, #0b3b3e 100%)",
    card: "rgba(13,28,43,0.78)",
    border: "rgba(125,211,252,0.2)",
    title: "#f8fafc",
    muted: "#b9cad7",
    accent: "#38bdf8",
    accent2: "#2dd4bf",
    button: "linear-gradient(135deg, #0ea5e9, #14b8a6)",
    buttonText: "#ffffff",
    inputBg: "rgba(8,17,31,0.56)",
    inputBorder: "rgba(186,230,253,0.2)",
    inputText: "#f8fafc",
    iconBg: "linear-gradient(135deg, #0ea5e9, #14b8a6)",
    iconColor: "#ffffff",
    glow: "rgba(20,184,166,0.22)",
  },
  mozo: {
    page: "linear-gradient(145deg, #17110b 0%, #3a2415 48%, #4b341d 100%)",
    card: "rgba(42,27,17,0.82)",
    border: "rgba(252,211,77,0.24)",
    title: "#fff7ed",
    muted: "#f6d8a8",
    accent: "#f59e0b",
    accent2: "#fb7185",
    button: "linear-gradient(135deg, #f59e0b, #e86b44)",
    buttonText: "#23160c",
    inputBg: "rgba(24,18,12,0.52)",
    inputBorder: "rgba(253,230,138,0.24)",
    inputText: "#fff7ed",
    iconBg: "linear-gradient(135deg, #f59e0b, #ef7b45)",
    iconColor: "#23160c",
    glow: "rgba(245,158,11,0.24)",
  },
};

function AuthShell({ themeName = "admin", icon, title, subtitle, commerceName, children, footer }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  const isAdminAuth = themeName === "admin";
  return <div style={{ width: "100vw", minHeight: "100vh", margin: "-10px 0 -24px calc(50% - 50vw)", display: "grid", placeItems: "center", padding: "32px 16px", background: theme.page, position: "relative", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: 0, opacity: 0.16, backgroundImage: "linear-gradient(rgba(255,255,255,.55) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.55) 1px, transparent 1px)", backgroundSize: "42px 42px", maskImage: "linear-gradient(to bottom, black, transparent 78%)", pointerEvents: "none" }} />
    <div style={{ position: "absolute", width: 280, height: 280, borderRadius: "50%", border: "1px solid rgba(255,255,255,.16)", top: -120, right: -72, pointerEvents: "none" }} />
    <div style={{ width: "100%", maxWidth: 448, position: "relative", zIndex: 1 }}>
      {isAdminAuth && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, color: "#ffffff", marginBottom: 26, fontWeight: 800, letterSpacing: -0.4 }}>
        <div style={{ width: 30, height: 30, borderRadius: 10, background: "rgba(255,255,255,.16)", border: "1px solid rgba(255,255,255,.22)", display: "grid", placeItems: "center" }}><StorefrontRoundedIcon sx={{ fontSize: 18 }} /></div>
        <span>PedidoSimple</span><span style={{ fontSize: 11, opacity: 0.72, fontWeight: 700, letterSpacing: 0.3 }}>GESTIÓN GASTRONÓMICA</span>
      </div>}
      <div style={{ display: "grid", justifyItems: "center", textAlign: "center", gap: 10, marginBottom: 22 }}>
        <div style={{ width: 66, height: 66, borderRadius: 21, background: theme.iconBg, color: theme.iconColor, display: "grid", placeItems: "center", boxShadow: `0 20px 46px ${theme.glow}`, border: "1px solid rgba(255,255,255,.7)" }}>{icon}</div>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, fontWeight: 850, letterSpacing: -0.7, color: isAdminAuth ? "#ffffff" : theme.title }}>{title}</h1>
          {commerceName && <div style={{ fontSize: 14, color: isAdminAuth ? "rgba(255,255,255,.86)" : theme.muted, marginTop: 7, fontWeight: 800 }}>{commerceName}</div>}
          <div style={{ fontSize: 14, color: isAdminAuth ? "rgba(255,255,255,.76)" : theme.muted, marginTop: 7, lineHeight: 1.45 }}>{subtitle}</div>
        </div>
      </div>
      <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 25, padding: "28px 26px 26px", boxShadow: "0 26px 76px rgba(0,0,0,0.25), 0 2px 10px rgba(0,0,0,0.12)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", display: "grid", gap: 17 }}>
        {isAdminAuth && <div style={{ display: "flex", alignItems: "center", gap: 7, color: "#41705f", fontSize: 12, fontWeight: 800, letterSpacing: 0.15 }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: "#27a77f", boxShadow: "0 0 0 4px rgba(39,167,127,.12)" }} /> Acceso seguro a tu operación</div>}
        {children}
      </div>
      {footer && <div style={{ display: "grid", gap: 8, justifyItems: "center", marginTop: 17 }}>{footer}</div>}
    </div>
  </div>;
}

const UNIFIED_AUTH_COPY = {
  login: {
    kicker: "Acceso a PedidoSimple",
    headline: "Todo tu local, en un solo lugar.",
    description: "Pedidos, menú y delivery en un solo panel.",
    benefits: [],
  },
  signup: {
    kicker: "Empezá hoy",
    headline: "Tu comercio online en minutos.",
    description: "Configurá el menú, recibí pedidos y organizá tu operación desde un panel simple.",
    benefits: ["Menú guiado desde el inicio", "Pedidos por WhatsApp o desde el panel", "Soporte directo por WhatsApp"],
  },
  delivery: {
    kicker: "Acceso delivery",
    headline: "Cada entrega, clara y a tiempo.",
    description: "Consultá tus pedidos asignados y actualizá el recorrido desde cualquier celular.",
    benefits: ["Entregas asignadas", "Datos del cliente a mano", "Estados sincronizados al instante"],
  },
  mozo: {
    kicker: "Acceso salón",
    headline: "Las mesas, siempre bajo control.",
    description: "Abrí mesas, cargá comandas y gestioná cobros desde una experiencia rápida y simple.",
    benefits: ["Plano y mesas en tiempo real", "Comandas organizadas", "Bloqueo para trabajo simultáneo"],
  },
};

function UnifiedAuthShell({ kind = "login", title, subtitle, commerceName, children, footer, compact = false }) {
  const copy = UNIFIED_AUTH_COPY[kind] || UNIFIED_AUTH_COPY.login;
  return <main className={`merchant-login-page merchant-login-page--${kind}`}>
    <div className={`merchant-login-shell${compact ? " merchant-login-shell--compact" : ""}`}>
      <section className="merchant-login-intro" aria-label="PedidoSimple">
        <a href="/" className="merchant-login-brand" aria-label="Volver a PedidoSimple" style={{ textDecoration: "none" }}>
          <img src="/pedidosimple-logo-white.svg" alt="PedidoSimple.online" style={{ height: 42, width: "auto", display: "block" }} />
        </a>
        <div className="merchant-login-pitch">
          <span className="merchant-login-kicker">{copy.kicker}</span>
          <h1>{copy.headline}</h1>
          <p>{copy.description}</p>
        </div>
        {copy.benefits.length > 0 && <div className="merchant-login-benefits" aria-label="Funciones principales">
          {copy.benefits.map((benefit) => (
            <span key={benefit}>
              <ColorfulIcon name="check" size={18} />
              <span>{benefit}</span>
            </span>
          ))}
        </div>}
      </section>

      <section className="merchant-login-form" aria-labelledby={`${kind}-access-title`}>
        <div className="merchant-login-mobile-brand">
          <img src="/pedidosimple-logo.svg" alt="PedidoSimple.online" style={{ height: 36, width: "auto", display: "block" }} />
        </div>
        <div className="merchant-login-heading">
          <span className="merchant-login-secure"><i /> Acceso seguro</span>
          <h2 id={`${kind}-access-title`}>{title}</h2>
          {commerceName && <div className="merchant-login-commerce-name">{commerceName}</div>}
          <p>{subtitle}</p>
        </div>
        <div className="merchant-login-fields">{children}</div>
        {footer && <div className="merchant-login-form-footer">{footer}</div>}
      </section>
    </div>
  </main>;
}

function AuthField({ themeName = "admin", label, icon, prefix, children }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  const childNodes = Children.toArray(children);
  const fieldControls = childNodes.filter(child => child.type !== "small");
  const fieldHelpers = childNodes.filter(child => child.type === "small");
  return <label style={{ display: "grid", gap: 8 }}>
    <span style={{ fontSize: 13, fontWeight: 800, color: theme.muted }}>{label}</span>
    <div style={{ position: "relative" }}>
      <span className="auth-field-icon" style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: theme.accent, display: "inline-flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>{icon}</span>
      {prefix && <span style={{ position: "absolute", left: 42, top: "50%", transform: "translateY(-50%)", fontSize: 14, fontWeight: 800, color: theme.muted, pointerEvents: "none" }}>{prefix}</span>}
      {fieldControls}
    </div>
    {fieldHelpers}
  </label>;
}

function authInputStyle(themeName, extra = {}) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  return {
    width: "100%",
    minHeight: 52,
    borderRadius: 14,
    paddingLeft: extra.prefix ? 62 : 44,
    paddingRight: extra.password ? 52 : 14,
    background: theme.inputBg,
    border: `1px solid ${theme.inputBorder}`,
    color: theme.inputText,
    boxShadow: "0 1px 0 rgba(255,255,255,0.75) inset",
    fontSize: 15,
    boxSizing: "border-box",
  };
}

function AuthPasswordField({ themeName, value, onChange, onKeyDown, show, onToggle, required = false, autoComplete, inputId, describedBy }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  return <AuthField themeName={themeName} label="Contraseña" icon={<ColorfulIcon name="lock" size={20} />}>
    <input id={inputId} aria-describedby={describedBy} type={show ? "text" : "password"} value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder="Tu contraseña" style={authInputStyle(themeName, { password: true })} required={required} aria-required={required || undefined} minLength={required ? 6 : undefined} autoComplete={autoComplete} />
    <button type="button" title={show ? "Ocultar contraseña" : "Ver contraseña"} aria-label={show ? "Ocultar contraseña" : "Ver contraseña"} onClick={onToggle} style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", width: 36, height: 36, minHeight: 36, border: "none", borderRadius: 10, background: "transparent", color: theme.muted, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{show ? <VisibilityOffRoundedIcon sx={{ fontSize: 20 }} /> : <VisibilityRoundedIcon sx={{ fontSize: 20 }} />}</button>
  </AuthField>;
}

function AuthButton({ themeName = "admin", loading, children, onClick }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  return <button onClick={onClick} disabled={loading} style={{ width: "100%", minHeight: 52, border: "none", borderRadius: 14, background: theme.button, color: theme.buttonText, fontSize: 15, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: `0 14px 30px ${theme.glow}`, opacity: loading ? 0.68 : 1, cursor: loading ? "wait" : "pointer" }}>
    {children}
    {!loading && <ArrowForwardRoundedIcon sx={{ fontSize: 20 }} />}
  </button>;
}

function AuthError({ themeName = "admin", children }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  return <div role="alert" style={{ fontSize: 13, color: themeName === "admin" ? "var(--color-text-danger)" : "#fecaca", background: themeName === "admin" ? "var(--color-background-danger)" : "rgba(239,68,68,0.16)", border: "1px solid rgba(239,68,68,0.24)", borderRadius: 12, padding: "10px 12px", lineHeight: 1.4 }}>{children}</div>;
}

function AuthRoleIcon({ name, size = 20 }) {
  const paths = {
    store: <><path d="M4 10.5 6 4h12l2 6.5" /><path d="M5 10v9h14v-9M9 19v-6h6v6M4 10a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0" /></>,
    waiter: <><circle cx="12" cy="6" r="2.5" /><path d="M7 20v-2.5a5 5 0 0 1 10 0V20M5 10h14M12 10v3" /></>,
    delivery: <><circle cx="6.5" cy="17.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /><path d="M9 17.5h5l2-5h-5l-2-3H5v5h2M16 12.5h2.5l2 3v2h-1" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name] || null}</svg>;
}

function AuthLinkButton({ themeName = "admin", children, onClick }) {
  const theme = AUTH_THEMES[themeName] || AUTH_THEMES.admin;
  return <button type="button" onClick={onClick} style={{ border: `1px solid ${themeName === "admin" ? "rgba(255,255,255,.22)" : theme.border}`, background: themeName === "admin" ? "rgba(255,255,255,.12)" : "rgba(255,255,255,0.1)", color: themeName === "admin" ? "#ffffff" : theme.muted, minHeight: 38, borderRadius: 999, padding: "0 15px", fontSize: 13, fontWeight: 750, cursor: "pointer" }}>{children}</button>;
}

//  MODAL 
function Modal({ title, onClose, children, size, fullScreenMobile = false, zIndex = 200, maxHeight = "88vh" }) {
  const fullScreen = Boolean(fullScreenMobile);
  return <div style={{ position: "fixed", inset: 0, zIndex, display: "flex", alignItems: fullScreen ? "stretch" : "center", justifyContent: "center", padding: fullScreen ? 0 : 16, background: "rgba(0,0,0,.4)", backdropFilter: "blur(4px)" }}>
    <div role="dialog" aria-modal="true" aria-label={String(title || "Ventana")} style={{ background: "var(--color-background-primary)", borderRadius: fullScreen ? 0 : 20, border: fullScreen ? "none" : "0.5px solid var(--color-border-secondary)", width: "100%", maxWidth: fullScreen ? "none" : (size || 460), height: fullScreen ? "100dvh" : "auto", maxHeight: fullScreen ? "100dvh" : maxHeight, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: fullScreen ? "none" : "0 20px 60px rgba(0,0,0,0.16), 0 4px 16px rgba(0,0,0,0.08)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: fullScreen ? "calc(12px + env(safe-area-inset-top)) 16px 12px" : "17px 22px 16px", borderBottom: "0.5px solid var(--color-border-tertiary)", flexShrink: 0 }}><h2 style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere", lineHeight: 1.25, fontWeight: 700, fontSize: fullScreen ? 15 : 16 }}>{title}</h2><button aria-label="Cerrar" onClick={onClose} style={{ background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)", width: 40, height: 40, flex: "0 0 40px", borderRadius: 8, cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button></div>
      <div style={{ overflowY: "auto", overflowX: "hidden", flex: 1, display: "flex", flexDirection: "column" }}><div style={{ padding: fullScreen ? "16px 16px calc(24px + env(safe-area-inset-bottom))" : "20px 22px", display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>{children}</div></div>
    </div>
  </div>;
}

function ToastStack({ toasts, onClose }) {
  if (!Array.isArray(toasts) || toasts.length === 0) return null;
  return <div style={{ position: "fixed", top: 14, right: 14, left: 14, zIndex: 360, display: "grid", gap: 8, pointerEvents: "none" }}>
    {toasts.map(t => {
      const tone = t.tone || "info";
      const bg = tone === "success" ? "#EAF6EE" : tone === "error" ? "#FCEBEB" : "#ECF2FF";
      const border = tone === "success" ? "#9CCFB1" : tone === "error" ? "#E7A6A6" : "#B8CBEA";
      const fg = tone === "success" ? "#14522A" : tone === "error" ? "#7C1C1C" : "#184A87";
      return <div key={t.id} style={{ pointerEvents: "auto", marginLeft: "auto", maxWidth: 520, width: "100%", background: bg, color: fg, border: `1px solid ${border}`, borderRadius: 12, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 10px 26px rgba(0,0,0,0.14)" }}>
        <span style={{ fontSize: 13, lineHeight: 1.45, flex: 1 }}>{t.message}</span>
        <button onClick={() => onClose(t.id)} aria-label="Cerrar notificacion" style={{ border: "none", background: "transparent", color: fg, cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2 }}>x</button>
      </div>;
    })}
  </div>;
}

//  HORARIO STATUS 
function HorarioStatus({ horarios, forzarApertura = false, forzarCierre = false }) {
  const a = forzarCierre ? false : (forzarApertura || isAbierto(horarios));
  const h = getHorarioHoy(horarios);
  const hoyLabel = getHorarioHoyDisplay(h);
  return <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
    <Dot color={a ? "#1D9E75" : "#E24B4A"} />
    <span style={{ fontSize: 13, color: a ? "#27500A" : "#791F1F", fontWeight: 500 }}>
      {a ? "Tomando pedidos ahora" : "Fuera de horario de pedidos"}
    </span>
    {hoyLabel && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}> Hoy {hoyLabel}</span>}
  </div>;
}

//  INFO ROW 
function InfoActionLink({ href, label, tone = "gray", icon }) {
  if (!href) return null;
  const tones = {
    gray: { bg: "var(--color-background-primary)", border: "var(--color-border-secondary)", color: "var(--color-text-secondary)" },
    pink: { bg: "#FBEAF0", border: "#F0CBD9", color: "#72243E" },
    green: { bg: "#E1F5EE", border: "#BFE8D9", color: "#085041" },
  };
  const t = tones[tone] || tones.gray;
  return <a href={href} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 9px", borderRadius: 999, border: `1px solid ${t.border}`, background: t.bg, color: t.color, textDecoration: "none", fontSize: 12, fontWeight: 500, lineHeight: 1 }}>
    {icon}
    <span>{label}</span>
  </a>;
}
function InfoRow({ icon, bg, label, actions }) { return <div style={{ display: "grid", gridTemplateColumns: actions ? "32px minmax(0, 1fr) auto" : "32px minmax(0, 1fr)", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)" }}><div style={{ width: 32, height: 32, borderRadius: 999, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div><span style={{ fontSize: 14, minWidth: 0, overflowWrap: "anywhere", color: "var(--color-text-primary)", fontWeight: 650, lineHeight: 1.35 }}>{label}</span>{actions && <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: "max-content" }}>{actions}</div>}</div>; }

function TransferenciaPagosPanel({ comercio, onSave, editEnabled = true }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => sanitizeTransferenciaInfo(comercio?.contacto?.transferencia));
  const transferencia = sanitizeTransferenciaInfo(comercio?.contacto?.transferencia);
  const hasTransferInfo = Boolean(transferencia.alias);
  const whatsappComprobanteUrl = getWhatsAppComprobanteUrl(
    transferencia.whatsappComprobante,
    `Hola! Te envio el comprobante de transferencia para ${comercio?.nombre || "el pedido"}.`,
  );

  useEffect(() => {
    if (editing) return;
    setDraft(sanitizeTransferenciaInfo(comercio?.contacto?.transferencia));
  }, [comercio?.id, comercio?.contacto?.transferencia, editing]);
  useEffect(() => {
    if (!editEnabled && editing) setEditing(false);
  }, [editEnabled, editing]);

  return <AppCard sx={{ overflow: "hidden", mb: 1.5, borderColor: hasTransferInfo ? "rgba(29,158,117,.24)" : "rgba(49,93,153,.22)", background: hasTransferInfo ? "linear-gradient(135deg, #FFFFFF, #F4FCF8)" : "linear-gradient(135deg, #FFFFFF, #F5F8FE)" }}>
    <div style={{ padding: "12px 14px", display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}><span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", background: hasTransferInfo ? "#E6F8F1" : "#EAF0FB", color: hasTransferInfo ? "#17744C" : "#315D99", fontWeight: 900 }}>$</span><div><div style={{ fontSize: 13, fontWeight: 800 }}>Transferencia bancaria</div><div style={{ fontSize: 11.5, color: "var(--color-text-secondary)", marginTop: 2 }}>{hasTransferInfo ? "Cuenta configurada" : "Falta cargar una cuenta"}</div></div></div>
        {!editing && <Btn small primary={!hasTransferInfo} disabled={!editEnabled} onClick={() => { if (!editEnabled) return; setDraft(transferencia); setEditing(true); }}>{hasTransferInfo ? "Editar cuenta" : "Cargar cuenta"}</Btn>}
      </div>
      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
        Estos datos se muestran al cliente cuando elige pagar con Transferencia.
      </div>
    </div>
    {!editing && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "12px 14px", background: "var(--color-background-secondary)" }}>
      {!hasTransferInfo && <div style={{ fontSize: 13, color: "#315D99", fontWeight: 650 }}>Todavía no hay datos de cuenta. Cargalos para que tus clientes puedan enviarte comprobantes.</div>}
      {hasTransferInfo && <div style={{ display: "grid", gap: 7 }}>
        {transferencia.titular && <div style={{ fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Titular: </span><span>{transferencia.titular}</span></div>}
        {transferencia.alias && <div style={{ fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Alias: </span><span>{transferencia.alias}</span></div>}
        {transferencia.recargoPorcentaje > 0 && <div style={{ fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Recargo transferencia: </span><span>+{transferencia.recargoPorcentaje}%</span></div>}
        {transferencia.descuentoPorcentaje > 0 && <div style={{ fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>Descuento transferencia: </span><span style={{ color: "#16A34A", fontWeight: 700 }}>-{transferencia.descuentoPorcentaje}%</span></div>}
        {whatsappComprobanteUrl && <div>
          <InfoActionLink
            href={whatsappComprobanteUrl}
            label="WhatsApp comprobante"
            tone="green"
            icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>}
          />
        </div>}
      </div>}
    </div>}
    {editing && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "12px 14px", background: "var(--color-background-secondary)", display: "grid", gap: 10 }}>
      <input
        value={draft.titular || ""}
        onChange={e => setDraft(d => ({ ...d, titular: e.target.value }))}
        placeholder="Titular de la cuenta"
        style={{ width: "100%", boxSizing: "border-box" }}
      />
      <input
        value={draft.alias || ""}
        onChange={e => setDraft(d => ({ ...d, alias: e.target.value }))}
        placeholder="Alias"
        style={{ width: "100%", boxSizing: "border-box" }}
      />
      <input
        value={draft.whatsappComprobante || ""}
        onChange={e => setDraft(d => ({ ...d, whatsappComprobante: e.target.value }))}
        placeholder="WhatsApp para comprobantes (link o numero)"
        style={{ width: "100%", boxSizing: "border-box" }}
      />
      <div style={{ display: "grid", gap: 6, fontSize: 12, color: "var(--color-text-secondary)", background: "var(--color-background-primary)", padding: "10px 12px", borderRadius: 10, border: "0.5px solid var(--color-border-tertiary)" }}>
        <span style={{ fontWeight: 700, color: "var(--color-text-primary)" }}>Ajuste de precio por transferencia</span>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", margin: "2px 0" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5 }}>
            <input
              type="radio"
              name="transfTipoAjuste"
              checked={draft.tipoAjuste === "ninguno" || (!draft.tipoAjuste && !draft.recargoPorcentaje && !draft.descuentoPorcentaje)}
              onChange={() => setDraft(d => ({ ...d, tipoAjuste: "ninguno", recargoPorcentaje: 0, descuentoPorcentaje: 0 }))}
            />
            Sin ajuste
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5 }}>
            <input
              type="radio"
              name="transfTipoAjuste"
              checked={draft.tipoAjuste === "recargo"}
              onChange={() => setDraft(d => ({ ...d, tipoAjuste: "recargo", descuentoPorcentaje: 0 }))}
            />
            Recargo (+)
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5 }}>
            <input
              type="radio"
              name="transfTipoAjuste"
              checked={draft.tipoAjuste === "descuento"}
              onChange={() => setDraft(d => ({ ...d, tipoAjuste: "descuento", recargoPorcentaje: 0 }))}
            />
            Descuento (-)
          </label>
        </div>
        {draft.tipoAjuste === "recargo" && (
          <div style={{ display: "grid", gap: 4, marginTop: 4 }}>
            <span style={{ fontSize: 11.5 }}>Porcentaje de recargo (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.recargoPorcentaje ?? 0}
              onChange={e => setDraft(d => ({ ...d, recargoPorcentaje: e.target.value }))}
              placeholder="0"
              style={{ width: "100%", boxSizing: "border-box" }}
            />
            <span style={{ fontSize: 11 }}>Se suma al total del pedido solo cuando el cliente elige Transferencia.</span>
          </div>
        )}
        {draft.tipoAjuste === "descuento" && (
          <div style={{ display: "grid", gap: 4, marginTop: 4 }}>
            <span style={{ fontSize: 11.5 }}>Porcentaje de descuento (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.descuentoPorcentaje ?? 0}
              onChange={e => setDraft(d => ({ ...d, descuentoPorcentaje: e.target.value }))}
              placeholder="0"
              style={{ width: "100%", boxSizing: "border-box" }}
            />
            <span style={{ fontSize: 11, color: "#16A34A" }}>Se resta del total del pedido solo cuando el cliente elige Transferencia.</span>
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Btn primary full onClick={() => {
          const cleaned = sanitizeTransferenciaInfo(draft);
          onSave(cleaned);
          setEditing(false);
        }}>Guardar cuenta</Btn>
        <Btn onClick={() => { setDraft(transferencia); setEditing(false); }}>Cancelar</Btn>
      </div>
    </div>}
  </AppCard>;
}

function EfectivoPagosPanel({ comercio, onSave, editEnabled = true }) {
  const [editing, setEditing] = useState(false);
  const efectivo = sanitizeEfectivoInfo(comercio?.contacto?.efectivo);
  const [draft, setDraft] = useState(efectivo);
  const hasDescuento = Number(efectivo.descuentoPorcentaje || 0) > 0;

  useEffect(() => {
    if (editing) return;
    setDraft(sanitizeEfectivoInfo(comercio?.contacto?.efectivo));
  }, [comercio?.id, comercio?.contacto?.efectivo, editing]);
  useEffect(() => {
    if (!editEnabled && editing) setEditing(false);
  }, [editEnabled, editing]);

  return <AppCard sx={{ overflow: "hidden", mb: 1.5, borderColor: hasDescuento ? "rgba(16,185,129,.24)" : "rgba(127,143,169,.22)", background: hasDescuento ? "linear-gradient(135deg, #FFFFFF, #F2FCF7)" : "linear-gradient(135deg, #FFFFFF, #F8FAFC)" }}>
    <div style={{ padding: "12px 14px", display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", background: hasDescuento ? "#D1FAE5" : "#F1F5F9", color: hasDescuento ? "#047857" : "#475569", fontWeight: 900 }}>$</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800 }}>Pago en efectivo</div>
            <div style={{ fontSize: 11.5, color: "var(--color-text-secondary)", marginTop: 2 }}>
              {hasDescuento ? `Descuento del ${efectivo.descuentoPorcentaje}% activo` : "Sin descuento configurado"}
            </div>
          </div>
        </div>
        {!editing && <Btn small disabled={!editEnabled} onClick={() => { if (!editEnabled) return; setDraft(efectivo); setEditing(true); }}>{hasDescuento ? "Modificar descuento" : "Configurar descuento"}</Btn>}
      </div>
      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
        Configurá un descuento para los clientes que eligen abonar en efectivo.
      </div>
    </div>
    {!editing && hasDescuento && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "10px 14px", background: "var(--color-background-secondary)", fontSize: 13 }}>
      <span style={{ color: "var(--color-text-secondary)" }}>Descuento en efectivo: </span>
      <span style={{ color: "#10B981", fontWeight: 700 }}>{efectivo.descuentoPorcentaje}% OFF</span>
    </div>}
    {editing && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "12px 14px", background: "var(--color-background-secondary)", display: "grid", gap: 10 }}>
      <label style={{ display: "grid", gap: 5, fontSize: 12, color: "var(--color-text-secondary)" }}>
        <span style={{ fontWeight: 700, color: "var(--color-text-primary)" }}>Descuento por pago en efectivo (%)</span>
        <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={draft.descuentoPorcentaje ?? 0}
          onChange={e => setDraft(d => ({ ...d, descuentoPorcentaje: e.target.value }))}
          placeholder="0"
          style={{ width: "100%", boxSizing: "border-box" }}
        />
        <span style={{ fontSize: 11 }}>Se descuenta automáticamente del total del pedido cuando el cliente elige Efectivo. Dejá en 0 para no aplicar descuento.</span>
      </label>
      <div style={{ display: "flex", gap: 8 }}>
        <Btn primary full onClick={() => {
          const cleaned = sanitizeEfectivoInfo(draft);
          onSave(cleaned);
          setEditing(false);
        }}>Guardar descuento</Btn>
        <Btn onClick={() => { setDraft(efectivo); setEditing(false); }}>Cancelar</Btn>
      </div>
    </div>}
  </AppCard>;
}

//  CONTACTO PANEL (admin) 
function ContactoPanel({ comercio, onSave, isMobile, editEnabled = false }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [bannerMsg, setBannerMsg] = useState("");
  const [bannerBusy, setBannerBusy] = useState(false);
  const [logoMsg, setLogoMsg] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  const [horarioErr, setHorarioErr] = useState("");

  const getEffectiveLogo = () => {
    const raw = String(comercio?.logoUrl || "").trim();
    const fromContacto = String(comercio?.contacto?.logoUrl || "").trim();
    if (fromContacto && (!raw || fromContacto.length > raw.length)) return fromContacto;
    return raw || fromContacto || "";
  };

  function startEdit() {
    const base = JSON.parse(JSON.stringify(normalizeComercioContacto(comercio.contacto)));
    base.horarios = normalizeHorarioRowsForEditor(base.horarios);
    base.logoUrl = getEffectiveLogo();
    base.logoForma = comercio?.logoForma || comercio?.contacto?.logoForma || "circular";
    setDraft(base);
    setLogoMsg("");
    setLogoBusy(false);
    setBannerMsg("");
    setBannerBusy(false);
    setHorarioErr("");
    setEditing(true);
  }

  useEffect(() => {
    if (!editEnabled) {
      setEditing(false);
      return;
    }
    const base = JSON.parse(JSON.stringify(normalizeComercioContacto(comercio.contacto)));
    base.horarios = normalizeHorarioRowsForEditor(base.horarios);
    base.logoUrl = getEffectiveLogo();
    base.logoForma = comercio?.logoForma || comercio?.contacto?.logoForma || "circular";
    setDraft(base);
    setLogoMsg("");
    setLogoBusy(false);
    setBannerMsg("");
    setBannerBusy(false);
    setHorarioErr("");
    setOpen(true);
    setEditing(true);
  }, [editEnabled, comercio?.id, comercio?.logoUrl]);
  function addH() { setDraft(d => ({ ...d, horarios: [...(d.horarios || []), { dia: "", closed: false, allDay: false, openTime: "08:00", closeTime: "21:00" }] })); setHorarioErr(""); }
  function removeH(i) { setDraft(d => ({ ...d, horarios: d.horarios.filter((_, j) => j !== i) })); setHorarioErr(""); }
  function updH(i, f, v) { setDraft(d => ({ ...d, horarios: d.horarios.map((h, j) => j === i ? { ...h, [f]: v } : h) })); setHorarioErr(""); }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
      reader.readAsDataURL(file);
    });
  }

  async function optimizeBanner(file) {
    const base = await fileToDataUrl(file);
    if (typeof window === "undefined") return base;

    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo cargar la imagen"));
      i.src = base;
    });

    const maxWidth = 1600;
    const maxHeight = 520;
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return base;
    ctx.drawImage(img, 0, 0, width, height);

    const format = file.type === "image/png" ? "image/png" : "image/jpeg";
    return format === "image/png"
      ? canvas.toDataURL(format)
      : canvas.toDataURL(format, 0.86);
  }

  async function onBannerFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      setBannerMsg("El archivo debe ser una imagen.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setBannerMsg("La imagen es muy pesada (max. 8MB).");
      return;
    }

    setBannerBusy(true);
    setBannerMsg("");
    setDraft(d => ({ ...d, banner: "" })); // Al cambiar, se borra el banner anterior.
    try {
      const data = await optimizeBanner(file);
      setDraft(d => ({ ...d, banner: data }));
      setBannerMsg("Banner cargado.");
    } catch {
      setBannerMsg("No se pudo cargar la imagen.");
    } finally {
      setBannerBusy(false);
    }
  }

  function clearBanner() {
    setDraft(d => ({ ...d, banner: "" }));
    setBannerMsg("Banner eliminado.");
  }

  async function optimizeLogo(file) {
    const base = await fileToDataUrl(file);
    if (typeof window === "undefined") return base;

    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo cargar la imagen"));
      i.src = base;
    });

    const maxDim = 512;
    const scale = Math.min(1, maxDim / img.naturalWidth, maxDim / img.naturalHeight);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return base;
    ctx.drawImage(img, 0, 0, width, height);

    const format = file.type === "image/png" ? "image/png" : "image/jpeg";
    return format === "image/png"
      ? canvas.toDataURL(format)
      : canvas.toDataURL(format, 0.88);
  }

  async function onLogoFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      setLogoMsg("El archivo debe ser una imagen.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setLogoMsg("La imagen es muy pesada (max. 8MB).");
      return;
    }

    setLogoBusy(true);
    setLogoMsg("");
    setDraft(d => ({ ...d, logoUrl: "" }));
    try {
      const data = await optimizeLogo(file);
      setDraft(d => ({ ...d, logoUrl: data }));
      setLogoMsg("Logo cargado.");
    } catch {
      setLogoMsg("No se pudo cargar la imagen.");
    } finally {
      setLogoBusy(false);
    }
  }

  function clearLogo() {
    setDraft(d => ({ ...d, logoUrl: "" }));
    setLogoMsg("Logo eliminado.");
  }

  const c = normalizeComercioContacto(comercio.contacto);
  const instagramUrl = getInstagramUrl(c.instagram);
  const whatsappUrl = getWhatsAppUrl(c.telefono, `Hola! Te escribo desde el menu de ${comercio?.nombre || "tu comercio"}.`);
  const mapsUrl = c.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.direccion)}` : "";
  const currentLogo = draft?.logoUrl || getEffectiveLogo();
  const hasInfo = c.instagram || c.telefono || c.direccion || c.banner || currentLogo || c.horarios?.length > 0;
  const completionItems = [c.instagram, c.telefono, c.direccion, currentLogo, c.banner, c.horarios?.length > 0];
  const profileCompletion = Math.round((completionItems.filter(Boolean).length / completionItems.length) * 100);
  return <div style={{ ...S.card, overflow: "hidden" }}>
    <div onClick={() => setOpen(o => !o)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", cursor: "pointer", userSelect: "none" }}>
      <div style={{ width: 38, height: 38, borderRadius: 11, background: profileCompletion === 100 ? "#E6F8F1" : "#EAF0FB", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke={profileCompletion === 100 ? "#17744C" : "#315D99"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="10" r="3" stroke={profileCompletion === 100 ? "#17744C" : "#315D99"} strokeWidth="1.8" /></svg></div>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}><div style={{ fontSize: 14, fontWeight: 800 }}>Perfil del comercio</div><Chip c={profileCompletion === 100 ? "green" : "blue"} small>{profileCompletion}% completo</Chip></div><div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{!open && hasInfo ? [c.instagram && `@${c.instagram}`, c.telefono, c.direccion && "dirección cargada", currentLogo && "logo cargado", c.banner && "banner cargado"].filter(Boolean).join(" · ") : "Datos de contacto, horarios y presentación pública."}</div></div>
      <svg width="14" height="14" viewBox="0 0 12 12" fill="none" style={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "rotate(0)", flexShrink: 0 }}><path d="M2 4l4 4 4-4" stroke="var(--color-text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
    {open && !editing && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "14px 16px", background: "var(--color-background-secondary)" }}>
      {!hasInfo && <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: "0 0 12px" }}>Sin informacion cargada.</p>}
      {hasInfo && <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
        {currentLogo && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#0C447C" strokeWidth="1.8" /><circle cx="12" cy="10" r="3" stroke="#0C447C" strokeWidth="1.8" /><path d="M6.5 19a6 6 0 0111 0" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" /></svg>} bg="#E6F1FB" label={c.logoForma === "cuadrado" ? "Logo cuadrado cargado" : "Logo circular cargado"} />}
        {c.instagram && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="5" stroke="#72243E" strokeWidth="1.8" /><circle cx="12" cy="12" r="5" stroke="#72243E" strokeWidth="1.8" /><circle cx="17.5" cy="6.5" r="1" fill="#72243E" /></svg>} bg="#FBEAF0" label={`@${c.instagram}`} actions={<InfoActionLink href={instagramUrl} label="Instagram" tone="pink" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>} />} />}
        {c.telefono && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.85 13 19.79 19.79 0 01.77 4.38 2 2 0 012.76 2.2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.06 6.06l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="#085041" strokeWidth="1.8" /></svg>} bg="#E1F5EE" label={c.telefono} actions={<InfoActionLink href={whatsappUrl} label="WhatsApp" tone="green" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>} />} />}
        {c.direccion && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="10" r="3" stroke="#0C447C" strokeWidth="1.8" /></svg>} bg="#E6F1FB" label={c.direccion} actions={<InfoActionLink href={mapsUrl} label="Ver mapa" tone="gray" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 4v14M15 6v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>} />} />}
        {c.registroEmail && <InfoRow icon={<EmailRoundedIcon sx={{ fontSize: 16 }} />} bg="#EAF0FB" label={c.registroEmail} />}
        {c.banner && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="#0C447C" strokeWidth="1.8" /><circle cx="9" cy="10" r="1.5" fill="#0C447C" /><path d="M5 16l4-4 3 3 3-2 4 3" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>} bg="#E6F1FB" label="Banner cargado" />}
        {c.horarios?.length > 0 && <div style={{ display: "flex", gap: 10 }}><div style={{ width: 28, height: 28, borderRadius: 8, background: "#E6F1FB", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#0C447C" strokeWidth="1.8" /><path d="M12 6v6l4 2" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></div><div style={{ display: "grid", gap: 2 }}>{groupHorariosForDisplay(c.horarios).map((h, i) => <div key={i} style={{ fontSize: 13 }}><span style={{ color: "var(--color-text-secondary)" }}>{h.dia}: </span><span>{formatHorarioDisplay(h.hora)}</span></div>)}</div></div>}
      </div>}
      <Btn small disabled={!editEnabled} onClick={startEdit}>{editEnabled ? "Editar información" : "Activá la edición para modificar"}</Btn>
    </div>}
    {open && editing && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "16px", background: "var(--color-background-secondary)", display: "grid", gap: 14 }}>
      <Field label="Instagram"><div style={{ display: "flex", border: "0.5px solid var(--color-border-secondary)", borderRadius: R.md, overflow: "hidden", background: "var(--color-background-primary)" }}><span style={{ padding: "0 10px", fontSize: 14, color: "var(--color-text-secondary)", borderRight: "0.5px solid var(--color-border-tertiary)", height: 36, display: "flex", alignItems: "center" }}>@</span><input value={draft.instagram || ""} onChange={e => setDraft(d => ({ ...d, instagram: e.target.value.replace("@", "") }))} placeholder="nombrecomercio" style={{ border: "none", flex: 1, padding: "0 10px", fontSize: 14, background: "transparent", outline: "none", height: 36 }} /></div></Field>
      <Field label="Telefono"><input value={draft.telefono || ""} onChange={e => setDraft(d => ({ ...d, telefono: e.target.value }))} placeholder="11 XXXX-XXXX" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
      <Field label="Direccion del comercio"><input value={draft.direccion || ""} onChange={e => setDraft(d => ({ ...d, direccion: e.target.value }))} placeholder="Ej: Av. Corrientes 1234, CABA" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
      <Field label="Correo electrónico (Email)" hint="Para notificaciones y recuperación de acceso"><input type="email" value={draft.registroEmail || draft.email || ""} onChange={e => setDraft(d => ({ ...d, registroEmail: e.target.value.trim().toLowerCase(), email: e.target.value.trim().toLowerCase() }))} placeholder="contacto@comercio.com" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
      <CommerceLocationFields value={draft} onChange={location => setDraft(d => ({ ...d, ...location }))} />
      <Field label="Cómo querés recibir los pedidos" hint="Podés cambiar esta opción cuando lo necesites">
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          <button type="button" aria-pressed={draft.gestionPedidos !== "whatsapp"} onClick={() => setDraft(current => ({ ...current, gestionPedidos: "app" }))} style={{ minHeight: 70, padding: "10px 12px", display: "grid", gap: 3, textAlign: "left", border: draft.gestionPedidos !== "whatsapp" ? "2px solid #315D99" : "1px solid var(--color-border-secondary)", borderRadius: 11, background: draft.gestionPedidos !== "whatsapp" ? "#F1F6FF" : "var(--color-background-primary)", color: "var(--color-text-primary)", cursor: "pointer" }}><strong style={{ fontSize: 13 }}>Desde PedidoSimple</strong><span style={{ color: "var(--color-text-secondary)", fontSize: 11.5, lineHeight: 1.4 }}>Panel, estados, historial y seguimiento.</span></button>
          <button type="button" aria-pressed={draft.gestionPedidos === "whatsapp"} onClick={() => setDraft(current => ({ ...current, gestionPedidos: "whatsapp", pedidosWhatsapp: current.pedidosWhatsapp || current.telefono || "" }))} style={{ minHeight: 70, padding: "10px 12px", display: "grid", gap: 3, textAlign: "left", border: draft.gestionPedidos === "whatsapp" ? "2px solid #1D9E75" : "1px solid var(--color-border-secondary)", borderRadius: 11, background: draft.gestionPedidos === "whatsapp" ? "#F0FBF5" : "var(--color-background-primary)", color: "var(--color-text-primary)", cursor: "pointer" }}><strong style={{ fontSize: 13 }}>Por WhatsApp</strong><span style={{ color: "var(--color-text-secondary)", fontSize: 11.5, lineHeight: 1.4 }}>Mensaje directo y flujo simplificado en tu panel.</span></button>
        </div>
        {draft.gestionPedidos === "whatsapp" && <input value={draft.pedidosWhatsapp || ""} onChange={event => setDraft(current => ({ ...current, pedidosWhatsapp: event.target.value }))} inputMode="tel" placeholder="WhatsApp que recibirá los pedidos" style={{ width: "100%", marginTop: 8, boxSizing: "border-box" }} />}
      </Field>
      <Field label="Logo del comercio" hint="JPG / PNG / WebP — elegí formato circular o cuadrado">
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 8 }}>
            {LOGO_SHAPES.map(f => (
              <button
                type="button"
                key={f.id}
                onClick={() => setDraft(d => ({ ...d, logoForma: f.id }))}
                style={{
                  flex: 1,
                  padding: "7px 12px",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 12.5,
                  fontWeight: (draft.logoForma || "circular") === f.id ? 700 : 500,
                  border: (draft.logoForma || "circular") === f.id ? "2px solid #315D99" : "1.5px solid var(--color-border-tertiary)",
                  background: (draft.logoForma || "circular") === f.id ? "#EEF4FF" : "var(--color-background-primary)",
                  color: (draft.logoForma || "circular") === f.id ? "#1E429F" : "var(--color-text-primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <span>{f.icon}</span>
                <span>{f.name}</span>
              </button>
            ))}
          </div>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogoFileChange} style={{ width: "100%", boxSizing: "border-box" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Btn small onClick={clearLogo} disabled={!draft?.logoUrl || logoBusy}>Quitar logo</Btn>
            {logoBusy && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Procesando imagen...</span>}
            {!logoBusy && logoMsg && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{logoMsg}</span>}
          </div>
          {draft?.logoUrl && <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderRadius: R.md, background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)" }}>
            <div style={{
              width: 56,
              height: 56,
              borderRadius: (draft.logoForma || "circular") === "cuadrado" ? 12 : "50%",
              overflow: "hidden",
              border: "2px solid var(--color-border-secondary)",
              background: "#fff",
              flexShrink: 0,
              boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
              transition: "border-radius 0.2s ease"
            }}>
              <img src={draft.logoUrl} alt="Preview del logo" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
              Vista previa {(draft.logoForma || "circular") === "cuadrado" ? "cuadrada (esquinas redondeadas)" : "circular"} en la cabecera del menú
            </div>
          </div>}
        </div>
      </Field>
      <Field label="Banner superior (imagen)" hint="JPG / PNG / WebP">
        <div style={{ display: "grid", gap: 8 }}>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onBannerFileChange} style={{ width: "100%", boxSizing: "border-box" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Btn small onClick={clearBanner} disabled={!draft.banner || bannerBusy}>Quitar banner</Btn>
            {bannerBusy && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Procesando imagen...</span>}
            {!bannerBusy && bannerMsg && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{bannerMsg}</span>}
          </div>
          {draft.banner && <div style={{ border: "0.5px solid var(--color-border-tertiary)", borderRadius: R.md, overflow: "hidden", background: "var(--color-background-primary)" }}>
            <img src={draft.banner} alt="Preview del banner" style={{ display: "block", width: "100%", height: 110, objectFit: "cover" }} />
          </div>}
        </div>
      </Field>
      <Field label="Horario de pedidos" hint={<button onClick={addH} style={{ fontSize: 12, padding: "2px 9px", borderRadius: R.sm, border: "0.5px solid var(--color-border-secondary)", background: "transparent", cursor: "pointer", color: "var(--color-text-secondary)" }}>+ Agregar</button>}>
        <div style={{ display: "grid", gap: 7 }}>
          {draft.horarios.map((h, i) => <div key={i} style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
            <select value={h.dia || ""} onChange={e => updH(i, "dia", e.target.value)} style={{ flex: isMobile ? "1 1 100%" : "1.3", minWidth: 0, fontSize: 13 }}>
              <option value="">Seleccionar dia</option>
              {HORARIO_DIA_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap", flex: "0 0 auto" }}>
              <input type="checkbox" checked={h.closed === true} onChange={e => setDraft(d => ({ ...d, horarios: d.horarios.map((x, j) => j === i ? { ...x, closed: e.target.checked, allDay: e.target.checked ? false : (x.allDay === true) } : x) }))} />
              Cerrado
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap", flex: "0 0 auto" }}>
              <input type="checkbox" checked={h.allDay === true} onChange={e => setDraft(d => ({ ...d, horarios: d.horarios.map((x, j) => j === i ? { ...x, allDay: e.target.checked, closed: e.target.checked ? false : (x.closed === true) } : x) }))} />
              24 Horas
            </label>
            <input type="time" value={h.openTime || ""} onChange={e => updH(i, "openTime", e.target.value)} disabled={h.closed === true || h.allDay === true} style={{ flex: "1 1 100px", minWidth: 0, fontSize: 13, opacity: (h.closed === true || h.allDay === true) ? 0.6 : 1 }} />
            <input type="time" value={h.closeTime || ""} onChange={e => updH(i, "closeTime", e.target.value)} disabled={h.closed === true || h.allDay === true} style={{ flex: "1 1 100px", minWidth: 0, fontSize: 13, opacity: (h.closed === true || h.allDay === true) ? 0.6 : 1 }} />
            <IconBtn danger title="Eliminar horario" onClick={() => removeH(i)}>x</IconBtn>
          </div>)}
          {draft.horarios.length === 0 && <p style={{ fontSize: 13, color: "var(--color-text-tertiary)", margin: 0 }}>Sin horario de pedidos.</p>}
        </div>
      </Field>
      {horarioErr && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>{horarioErr}</div>}
      <div style={{ display: "flex", gap: 8 }}><Btn primary full onClick={() => {
        const checked = validateHorarioRows(draft.horarios);
        if (checked.errors.length > 0) {
          setHorarioErr(checked.errors[0]);
          return;
        }
        const logoFormaClean = (draft.logoForma || "circular") === "cuadrado" ? "cuadrado" : "circular";
        const cleaned = normalizeComercioContacto({
          ...draft,
          banner: String(draft.banner || ""),
          logoUrl: String(draft.logoUrl || ""),
          logoForma: logoFormaClean,
          horarios: checked.horarios,
        });
        onSave(cleaned, { logoUrl: String(draft.logoUrl || ""), logoForma: logoFormaClean });
        setEditing(false);
      }}>Guardar</Btn><Btn onClick={() => { setHorarioErr(""); setEditing(false); }}>Cancelar</Btn></div>
    </div>}
  </div>;
}

//  CONTACTO PANEL (cliente) 
function ContactoClientePanel({ contacto, abierto = null, theme = null, envios = [] }) {
  const [open, setOpen] = useState(false); const c = contacto || {};
  const instagramUrl = getInstagramUrl(c.instagram);
  const whatsappUrl = getWhatsAppUrl(c.telefono, "Hola! Quiero hacer una consulta.");
  const mapsUrl = c.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.direccion)}` : "";
  const panelBg = theme?.bgCard || "var(--color-background-primary)";
  const panelSoftBg = theme?.softBg || "var(--color-background-secondary)";
  const panelText = theme?.text || "var(--color-text-primary)";
  const panelTextSec = theme?.textSec || "var(--color-text-secondary)";
  const panelBorder = theme?.border || "var(--color-border-secondary)";
  const subtitleText = c.direccion || (Array.isArray(envios) && envios.length > 0 ? `${envios.join(" · ")} y horarios` : "Ubicación, WhatsApp y horarios semanales");
  return <div style={{ ...S.card, "--color-background-primary": panelBg, "--color-background-secondary": panelSoftBg, "--color-text-primary": panelText, "--color-text-secondary": panelTextSec, "--color-border-secondary": panelBorder, "--color-border-tertiary": panelBorder, overflow: "hidden", marginBottom: 12, borderRadius: 14, border: `1px solid ${panelBorder}`, background: panelBg, boxShadow: "0 2px 10px rgba(0,0,0,0.03)" }}>
    <div onClick={() => setOpen(o => !o)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", cursor: "pointer", userSelect: "none", background: panelBg }}>
      <div style={{ width: 28, height: 28, borderRadius: 8, background: panelSoftBg, color: panelTextSec, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="1.8" /></svg>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 750, color: panelText, lineHeight: 1.2 }}>Info del local y horarios</span>
          <span style={{ fontSize: 10.5, fontWeight: 700, padding: "1px 6px", borderRadius: 999, background: panelSoftBg, color: panelTextSec, border: `0.5px solid ${panelBorder}`, flexShrink: 0 }}>{open ? "Cerrar" : "Ver"}</span>
        </div>
        <div style={{ fontSize: 11.5, color: panelTextSec, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.2 }}>{subtitleText}</div>
      </div>
      <svg width="13" height="13" viewBox="0 0 12 12" fill="none" style={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "rotate(0)", color: panelTextSec, flexShrink: 0 }}><path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
    {open && <div style={{ borderTop: `1px solid ${panelBorder}`, padding: "10px 12px", background: panelBg, display: "grid", gap: 8 }}>
      {Array.isArray(envios) && envios.length > 0 && (
        <InfoRow
          icon={<span style={{ fontSize: 15 }} role="img" aria-label="Modalidades de entrega">🛵</span>}
          bg="#FEF3C7"
          label={envios.join(" · ")}
          actions={<span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: panelSoftBg, color: panelTextSec, border: `0.5px solid ${panelBorder}` }}>Entrega</span>}
        />
      )}
      {c.instagram && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="5" stroke="#72243E" strokeWidth="1.8" /><circle cx="12" cy="12" r="5" stroke="#72243E" strokeWidth="1.8" /><circle cx="17.5" cy="6.5" r="1" fill="#72243E" /></svg>} bg="#FBEAF0" label={`@${c.instagram}`} actions={<InfoActionLink href={instagramUrl} label="Instagram" tone="pink" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>} />} />}
      {c.telefono && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.85 13 19.79 19.79 0 01.77 4.38 2 2 0 012.76 2.2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.06 6.06l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="#085041" strokeWidth="1.8" /></svg>} bg="#E1F5EE" label={c.telefono} actions={<InfoActionLink href={whatsappUrl} label="WhatsApp" tone="green" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>} />} />}
      {c.direccion && <InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="10" r="3" stroke="#0C447C" strokeWidth="1.8" /></svg>} bg="#E6F1FB" label={c.direccion} actions={<InfoActionLink href={mapsUrl} label="Ver mapa" tone="gray" icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 4v14M15 6v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>} />} />}
      {c.horarios?.length > 0 && <div style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 12, background: panelSoftBg, border: `1px solid ${panelBorder}` }}><div style={{ width: 30, height: 30, borderRadius: 8, background: panelBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" /><path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></div><div style={{ display: "grid", gap: 3 }}>{groupHorariosForDisplay(c.horarios).map((h, i) => <div key={i} style={{ fontSize: 12.5 }}><span style={{ color: panelTextSec }}>{h.dia}: </span><span style={{ fontWeight: 600, color: panelText }}>{formatHorarioDisplay(h.hora)}</span></div>)}</div></div>}
    </div>}
  </div>;
}

//  AI AGENT 
function AIAgent({ comercio, onUpdateComercio, onClose }) {
  const [msgs, setMsgs] = useState([{ role: "assistant", text: `Hola! Soy tu asistente para **${comercio.nombre}**. Puedo ayudarte a gestionar tu menu, ingredientes, envios y metodos de pago.\n\nQue necesitas?` }]);
  const [input, setInput] = useState(""); const [loading, setLoading] = useState(false); const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  async function send() {
    if (!input.trim() || loading) return; const userMsg = input.trim(); setInput(""); setMsgs(p => [...p, { role: "user", text: userMsg }]); setLoading(true);
    const sys = `Sos un asistente para "${comercio.nombre}". Estado: ${JSON.stringify({ menu: comercio.menu.map(i => ({ id: i.id, nombre: i.nombre, cat: i.cat, precio: i.precio, activo: i.on, minIngredientes: i.minIngredientes || null, maxIngredientes: i.maxIngredientes || null })), envios: comercio.envios, pagos: comercio.pagos })}. Acciones: toggle_item{itemId,on}, toggle_envio{envioId,on}, toggle_pago{pagoId,on}, update_precio{itemId,precio}, add_item{nombre,cat,precio,descripcion,minIngredientes,maxIngredientes,ingredientes:[{nombre,on,removable}]}. Formato: <action>{...}</action>. Responde en espanol.`;
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 800, system: sys, messages: [...msgs.filter((_, i) => i > 0).map(m => ({ role: m.role, content: m.text })), { role: "user", content: userMsg }] }) });
      const d = await res.json(); const full = d.content?.[0]?.text || "Sin respuesta."; const am = full.match(/<action>([\s\S]*?)<\/action>/); const text = full.replace(/<action>[\s\S]*?<\/action>/g, "").trim();
      if (am) { try { const a = JSON.parse(am[1].trim()); let u = { ...comercio }; if (a.type === "toggle_item") u = { ...u, menu: u.menu.map(i => i.id === a.itemId ? { ...i, on: a.on } : i) }; else if (a.type === "toggle_envio") u = { ...u, envios: u.envios.map(e => e.id === a.envioId ? { ...e, on: a.on } : e) }; else if (a.type === "toggle_pago") u = { ...u, pagos: u.pagos.map(p => p.id === a.pagoId ? { ...p, on: a.on } : p) }; else if (a.type === "update_precio") u = { ...u, menu: u.menu.map(i => i.id === a.itemId ? { ...i, precio: a.precio } : i) }; else if (a.type === "add_item") { const id = Math.max(0, ...u.menu.map(i => i.id)) + 1; const categoriaIA = normalizeCategoriaNombre(a.cat) || getMenuCategorias(u)[0] || "Sin categoria"; const { minIngredientes, maxIngredientes } = normalizeIngredientLimits(a.minIngredientes, a.maxIngredientes); u = { ...withMenuCategoria(u, categoriaIA), menu: [...u.menu, { id, cat: categoriaIA, nombre: a.nombre, precio: a.precio || 0, on: true, descripcion: a.descripcion || "", minIngredientes, maxIngredientes, ingredientes: (a.ingredientes || []).map((g, j) => ({ id: j + 1, nombre: g.nombre, on: g.on !== false, removable: g.removable !== false, extra: normalizeIngredientExtra(g.extra) })) }] }; } onUpdateComercio(u); } catch (e) { } }
      setMsgs(p => [...p, { role: "assistant", text }]);
    } catch (e) { setMsgs(p => [...p, { role: "assistant", text: "Error. Intenta de nuevo." }]); } setLoading(false);
  }
  function renderText(t) { return t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>); }
  return <Modal title={`Asistente IA  ${comercio.nombre}`} onClose={onClose} size={500}>
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, maxHeight: 320, paddingBottom: 4 }}>
        {msgs.map((m, i) => <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}><div style={{ maxWidth: "85%", padding: "10px 14px", borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: m.role === "user" ? "var(--color-text-primary)" : "var(--color-background-secondary)", color: m.role === "user" ? "var(--color-background-primary)" : "var(--color-text-primary)", fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{renderText(m.text)}</div></div>)}
        {loading && <div style={{ display: "flex", justifyContent: "flex-start" }}><div style={{ padding: "10px 14px", borderRadius: "14px 14px 14px 4px", background: "var(--color-background-secondary)", fontSize: 14, color: "var(--color-text-secondary)" }}>Pensando...</div></div>}
        <div ref={bottomRef} />
      </div>
      <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "0.5px solid var(--color-border-tertiary)", marginTop: 4 }}>
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder="Escribi tu consulta..." style={{ flex: 1, fontSize: 14 }} />
        <Btn primary small onClick={send} disabled={!input.trim() || loading}>Enviar</Btn>
      </div>
    </div>
  </Modal>;
}

function DeliveryUserCard({ comercioId, comercioSlug, users, setUsers, notify, askConfirm }) {
  const deliveryUsers = users.filter(u =>
    (Number(u.comercioId) === Number(comercioId) && u.role === "delivery") ||
    (String(u.usuario || "").startsWith("d.") && Number(u.comercioId) === Number(comercioId))
  );
  const [mode, setMode] = useState(null); // null | "create" | "edit"
  const [editId, setEditId] = useState(null);
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [loading, setLoading] = useState(false);

  function ensureDeliveryPrefix(val) {
    const clean = val.trim().toLowerCase().replace(/^d\./, "");
    return clean ? `d.${clean}` : "";
  }
  function displayUsuario(val) {
    return String(val || "").replace(/^d\./, "");
  }

  async function guardar() {
    const rawInput = usuario.trim().toLowerCase();
    if (!rawInput || (mode === "create" && !pass) || pass !== pass2) {
      notify("Revisá los campos", "error");
      return;
    }
    if (pass && pass.length < 6) {
      notify("La contraseña debe tener al menos 6 caracteres", "error");
      return;
    }

    const u = ensureDeliveryPrefix(rawInput);
    const duplicado = users.some(x => x.id !== editId && normalizePanelRole(x?.role) === "delivery" && Number(x?.comercioId) === Number(comercioId) && String(x.usuario || "").trim().toLowerCase() === u);
    if (duplicado) {
      notify("Ese usuario ya existe", "error");
      return;
    }

    setLoading(true);
    try {
      const existingUser = editId ? users.find(x => x.id === editId) : null;
      let creds = {};
      if (pass) {
        creds = await createPasswordCredentials(pass);
      } else if (existingUser) {
        creds = { passwordHash: existingUser.passwordHash, passwordSalt: existingUser.passwordSalt };
      }

      const newUser = {
        id: editId || `delivery_${comercioId}_${Math.random().toString(36).substr(2, 9)}`,
        role: "delivery",
        comercioId: Number(comercioId),
        usuario: u,
        nombre: nombre.trim() || "Repartidor",
        activo: true,
        ...creds
      };

      let errorPersistencia = null;
      let persistedUser = newUser;
      if (typeof upsertPanelUser === "function") {
        const res = await upsertPanelUser(newUser);
        errorPersistencia = res.error;
        if (!res.error && res.data) persistedUser = { ...newUser, ...res.data };
      }

      if (errorPersistencia) {
        console.error("Error al guardar repartidor en backend:", errorPersistencia);
        notify("No se pudo guardar en la nube. Se guardo localmente.", "warning");
      }

      setUsers(prev => {
        const filtered = prev.filter(x => x.id !== newUser.id && x.id !== persistedUser.id);
        return [...filtered, persistedUser];
      });

      setMode(null); setEditId(null); setUsuario(""); setNombre(""); setPass(""); setPass2("");
      notify("Usuario de repartidor guardado", "success");
    } catch (e) {
      console.error("Error guardando repartidor:", e);
      notify("Error al procesar la solicitud", "error");
    } finally {
      setLoading(false);
    }
  }

  async function eliminar(targetId) {
    askConfirm({
      title: "Eliminar repartidor",
      message: "Seguro que queres eliminar este repartidor?",
      confirmLabel: "Eliminar repartidor",
      danger: true,
      onConfirm: async () => {
        setLoading(true);
        try {
          const { error } = await deletePanelUserById(targetId);
          if (error) {
            console.error("Error eliminando repartidor en backend:", error);
            if (!canUseDb()) {
              setUsers(prev => prev.filter(x => String(x.id) !== String(targetId)));
              notify("Repartidor eliminado", "success");
              return;
            }
            notify(error.message || "No se pudo eliminar el repartidor.", "error");
            return;
          }

          const usersRes = await fetchPanelUsers();
          if (!usersRes.error && Array.isArray(usersRes.data)) {
            setUsers(usersRes.data);
          } else {
            setUsers(prev => prev.filter(x => String(x.id) !== String(targetId)));
          }
          notify("Repartidor eliminado", "success");
        } catch (e) {
          console.error("Error eliminando repartidor:", e);
          notify("Error al procesar la solicitud", "error");
        } finally {
          setLoading(false);
        }
      },
    });
  }

  return <div style={{ ...S.card, padding: "16px 18px" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Usuarios repartidores ({deliveryUsers.length})</div>
      {mode === null && <Btn small primary onClick={() => { setMode("create"); setEditId(null); setUsuario(""); setNombre(""); setPass(""); setPass2(""); }}>+ Agregar</Btn>}
    </div>

    <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 12 }}>
      Administrá el personal de delivery. Acceden desde <a href={comercioSlug ? `/${encodeURIComponent(comercioSlug)}/delivery` : "/delivery"} target="_blank" rel="noreferrer" style={{ color: "#17744C", fontWeight: 850 }}>{comercioSlug ? `/${comercioSlug}/delivery` : "/delivery"}</a>.
    </div>

    {mode === null && (
      <div style={{ display: "grid", gap: 8 }}>
        {deliveryUsers.length === 0 && <div style={{ display: "grid", justifyItems: "center", gap: 6, padding: "18px 10px", borderRadius: 10, border: "1px dashed #9BCDBB", background: "#F1FBF6", textAlign: "center" }}><span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "#DDF4E8", color: "#17744C" }}>+</span><div style={{ fontSize: 13, fontWeight: 800, color: "#17744C" }}>Todavía no hay repartidores</div><div style={{ fontSize: 12, color: "var(--color-text-secondary)", maxWidth: 320 }}>Creá un acceso para que cada repartidor vea y gestione sus entregas.</div></div>}
        {deliveryUsers.map(u => (
          <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: "var(--color-background-secondary)", borderRadius: 8, flexWrap: "wrap" }}>
            <Avatar siglas={u.nombre.split(" ").map(n => n[0]).join("").toUpperCase() || "R"} size={28} color="#e0f2f1" textColor="#00796b" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{u.nombre}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>@{displayUsuario(u.usuario)}</div>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              <Btn small onClick={() => { setMode("edit"); setEditId(u.id); setUsuario(displayUsuario(u.usuario)); setNombre(u.nombre); setPass(""); setPass2(""); }}>Editar</Btn>
              <Btn small danger ghost onClick={() => eliminar(u.id)}>Eliminar</Btn>
            </div>
          </div>
        ))}
      </div>
    )}

    {(mode === "create" || mode === "edit") && (
      <div style={{ display: "grid", gap: 10, marginTop: 4, padding: 12, background: "var(--color-background-secondary)", borderRadius: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{mode === "create" ? "Nuevo repartidor" : "Editar repartidor"}</div>
        <Field label="Nombre y Apellido"><input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Juan Pérez" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Usuario" hint="Se agregará d. automáticamente">
          <div style={{ position: "relative" }}>
            <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "var(--color-text-secondary)", fontWeight: 500, pointerEvents: "none" }}>d.</span>
            <input value={usuario} onChange={e => setUsuario(e.target.value.toLowerCase().replace(/^d\./, ""))} placeholder="juan.delivery" style={{ width: "100%", boxSizing: "border-box", paddingLeft: 28 }} />
          </div>
        </Field>
        <Field label={mode === "edit" ? "Nueva contraseña (opcional)" : "Contraseña"}>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder={mode === "edit" ? "Dejá vacío para no cambiar" : "mínimo 6 caracteres"} style={{ width: "100%", boxSizing: "border-box" }} />
        </Field>
        {pass.length > 0 && <Field label="Repetir contraseña"><input type="password" value={pass2} onChange={e => setPass2(e.target.value)} placeholder="repetir" style={{ width: "100%", boxSizing: "border-box" }} /></Field>}

        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <Btn small onClick={() => { setMode(null); setEditId(null); setUsuario(""); setNombre(""); setPass(""); setPass2(""); }}>Cancelar</Btn>
          <Btn small primary disabled={loading} onClick={guardar}>{loading ? "Guardando..." : "Guardar repartidor"}</Btn>
        </div>
      </div>
    )}
  </div>;
}
function MozoUserCard({ comercioId, comercioSlug, users, setUsers, notify, askConfirm }) {
  const mozoUsers = users.filter(u =>
    normalizePanelRole(u?.role) === "mozo" &&
    Number(u?.comercioId) === Number(comercioId)
  );
  const [mode, setMode] = useState(null);
  const [editId, setEditId] = useState(null);
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [permisos, setPermisos] = useState({ cobrar: true, descuentos: false, cancelar: false });
  const [loading, setLoading] = useState(false);

  async function guardar() {
    const inputUser = usuario.trim().toLowerCase();
    if (!inputUser || !nombre.trim() || (mode === "create" && !pass) || pass !== pass2) {
      notify("Revisá los campos", "error");
      return;
    }
    if (pass && pass.length < 6) {
      notify("La contraseña debe tener al menos 6 caracteres", "error");
      return;
    }

    const duplicado = users.some(x =>
      x.id !== editId &&
      normalizePanelRole(x?.role) === "mozo" &&
      Number(x?.comercioId) === Number(comercioId) &&
      String(x.usuario || "").trim().toLowerCase() === inputUser
    );
    if (duplicado) {
      notify("Ese usuario ya existe", "error");
      return;
    }

    setLoading(true);
    try {
      const existingUser = editId ? users.find(x => x.id === editId) : null;
      let creds = {};
      if (pass) {
        creds = await createPasswordCredentials(pass);
      } else if (existingUser) {
        creds = { passwordHash: existingUser.passwordHash, passwordSalt: existingUser.passwordSalt };
      }

      const newUser = {
        ...(editId ? { id: editId } : {}),
        role: "mozo",
        comercioId: Number(comercioId),
        usuario: inputUser,
        nombre: nombre.trim(),
        activo: true,
        permisosMesas: permisos,
        ...creds,
      };

      const { data: savedUser, error } = await upsertPanelUser(newUser);
      if (error) {
        console.error("Error al guardar mozo:", error);
        notify(error.message || "No se pudo guardar el mozo. No se realizaron cambios.", "error");
        return;
      }

      const usersRes = await fetchPanelUsers();
      if (usersRes.error || !Array.isArray(usersRes.data)) {
        notify("Se guardo, pero no se pudo verificar el usuario. Reintenta.", "warning");
      } else {
        const expectedId = String(savedUser?.id || newUser.id || "").trim();
        const persisted = usersRes.data.find((x) => {
          if (normalizePanelRole(x?.role) !== "mozo") return false;
          if (Number(x?.comercioId) !== Number(comercioId)) return false;
          if (String(x?.usuario || "").trim().toLowerCase() !== inputUser) return false;
          if (!expectedId) return true;
          return String(x?.id || "").trim() === expectedId;
        });
        if (!persisted || normalizePanelRole(persisted?.role) !== "mozo") {
          notify("No se pudo persistir como mozo. Revisa backend/schema.", "error");
          return;
        }
        setUsers(prev => {
          const filtered = prev.filter(x => x.id !== persisted.id);
          return [...filtered, persisted];
        });
      }
      setMode(null);
      setEditId(null);
      setUsuario("");
      setNombre("");
      setPass("");
      setPass2("");
      setPermisos({ cobrar: true, descuentos: false, cancelar: false });
      notify("Mozo guardado", "success");
    } catch (error) {
      console.error("Error guardando mozo:", error);
      notify("Error al procesar la solicitud", "error");
    } finally {
      setLoading(false);
    }
  }

  async function cambiarEstado(user) {
    if (!user || loading) return;
    setLoading(true);
    try {
      const nextUser = { ...user, role: "mozo", comercioId: Number(comercioId), activo: user.activo === false };
      const { data: savedUser, error } = await upsertPanelUser(nextUser);
      if (error) {
        notify(error.message || "No se pudo cambiar el acceso del mozo.", "error");
        return;
      }
      setUsers(prev => prev.map(entry => String(entry.id) === String(user.id) ? { ...entry, ...(savedUser || nextUser), activo: nextUser.activo } : entry));
      notify(nextUser.activo ? "Acceso del mozo activado." : "Acceso del mozo pausado.", "success");
    } finally {
      setLoading(false);
    }
  }

  async function eliminar(targetId) {
    askConfirm({
      title: "Eliminar mozo",
      message: "Seguro que queres eliminar este mozo?",
      confirmLabel: "Eliminar mozo",
      danger: true,
      onConfirm: async () => {
        setLoading(true);
        try {
          const { error } = await deletePanelUserById(targetId);
          if (error) {
            console.error("Error eliminando mozo:", error);
            if (!canUseDb()) {
              setUsers(prev => prev.filter(x => String(x.id) !== String(targetId)));
              notify("Mozo eliminado", "success");
              return;
            }
            notify(error.message || "No se pudo eliminar el mozo.", "error");
            return;
          }
          const usersRes = await fetchPanelUsers();
          if (!usersRes.error && Array.isArray(usersRes.data)) {
            setUsers(usersRes.data);
          } else {
            setUsers(prev => prev.filter(x => String(x.id) !== String(targetId)));
          }
          notify("Mozo eliminado", "success");
        } catch (error) {
          console.error("Error eliminando mozo:", error);
          notify("Error al procesar la solicitud", "error");
        } finally {
          setLoading(false);
        }
      },
    });
  }

  return <div style={{ ...S.card, padding: "16px 18px" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Usuarios mozos ({mozoUsers.length})</div>
      {mode === null && <Btn small primary onClick={() => { setMode("create"); setEditId(null); setUsuario(""); setNombre(""); setPass(""); setPass2(""); setPermisos({ cobrar: true, descuentos: false, cancelar: false }); }}>+ Agregar</Btn>}
    </div>

    <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 12 }}>
      Cada mozo entra con usuario y contraseña desde <a href={comercioSlug ? `/${encodeURIComponent(comercioSlug)}/mozos` : "/mozo"} target="_blank" rel="noreferrer" style={{ color: "#8A5A08", fontWeight: 850 }}>{comercioSlug ? `/${comercioSlug}/mozos` : "/mozo"}</a>. Puede trabajar las mesas del comercio; el sistema bloquea una mesa mientras otro usuario la está usando.
    </div>

    {mode === null && (
      <div style={{ display: "grid", gap: 8 }}>
        {mozoUsers.length === 0 && <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", textAlign: "center", padding: "10px 0" }}>No hay mozos creados.</div>}
        {mozoUsers.map(u => (
          <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: "var(--color-background-secondary)", borderRadius: 8, flexWrap: "wrap" }}>
            <Avatar siglas={u.nombre.split(" ").map(n => n[0]).join("").toUpperCase() || "M"} size={28} color="#FEF3C7" textColor="#B45309" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{u.nombre}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>@{u.usuario} · {u.activo === false ? "Acceso pausado" : "Activo"}</div>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              <Btn small onClick={() => cambiarEstado(u)} disabled={loading}>{u.activo === false ? "Activar" : "Pausar"}</Btn>
              <Btn small onClick={() => { setMode("edit"); setEditId(u.id); setUsuario(u.usuario || ""); setNombre(u.nombre || ""); setPass(""); setPass2(""); setPermisos({ cobrar: u?.permisosMesas?.cobrar !== false, descuentos: u?.permisosMesas?.descuentos === true, cancelar: u?.permisosMesas?.cancelar === true }); }}>Editar</Btn>
              <Btn small danger ghost onClick={() => eliminar(u.id)}>Eliminar</Btn>
            </div>
          </div>
        ))}
      </div>
    )}

    {(mode === "create" || mode === "edit") && (
      <div style={{ display: "grid", gap: 10, marginTop: 4, padding: 12, background: "var(--color-background-secondary)", borderRadius: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{mode === "create" ? "Nuevo mozo" : "Editar mozo"}</div>
        <Field label="Nombre y Apellido"><input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Juan Pérez" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Usuario"><input value={usuario} onChange={e => setUsuario(e.target.value.toLowerCase().replace(/\s+/g, ""))} placeholder="juan" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label={mode === "edit" ? "Nueva contraseña (opcional)" : "Contraseña"}>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder={mode === "edit" ? "Dejá vacío para no cambiar" : "mínimo 6 caracteres"} style={{ width: "100%", boxSizing: "border-box" }} />
        </Field>
        {pass.length > 0 && <Field label="Repetir contraseña"><input type="password" value={pass2} onChange={e => setPass2(e.target.value)} placeholder="repetir" style={{ width: "100%", boxSizing: "border-box" }} /></Field>}

        <div style={{ display: "grid", gap: 7 }}>
          <div style={{ fontSize: 12, fontWeight: 750 }}>Permisos en mesas</div>
          {[
            ["cobrar", "Cobrar y cerrar cuentas"],
            ["descuentos", "Aplicar descuentos"],
            ["cancelar", "Anular mesas"],
          ].map(([key, label]) => <label key={key} style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 36, fontSize: 12.5, cursor: "pointer" }}>
            <input type="checkbox" checked={Boolean(permisos[key])} onChange={(event) => setPermisos((prev) => ({ ...prev, [key]: event.target.checked }))} />
            <span>{label}</span>
          </label>)}
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <Btn small onClick={() => { setMode(null); setEditId(null); setUsuario(""); setNombre(""); setPass(""); setPass2(""); setPermisos({ cobrar: true, descuentos: false, cancelar: false }); }}>Cancelar</Btn>
          <Btn small primary disabled={loading} onClick={guardar}>{loading ? "Guardando..." : "Guardar mozo"}</Btn>
        </div>
      </div>
    )}
  </div>;
}
function getDeliveryNavigationUrl(address) {
  const destination = String(address || "").trim();
  if (!destination) return "#";
  const encodedDestination = encodeURIComponent(destination);
  const userAgent = typeof navigator !== "undefined" ? String(navigator.userAgent || "") : "";
  const platform = typeof navigator !== "undefined" ? String(navigator.platform || "") : "";
  const isAppleMobile = /iPhone|iPad|iPod/i.test(userAgent)
    || (platform === "MacIntel" && typeof navigator !== "undefined" && Number(navigator.maxTouchPoints || 0) > 1);
  if (isAppleMobile) {
    return `https://maps.apple.com/?daddr=${encodedDestination}&dirflg=d`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodedDestination}&travelmode=driving&dir_action=navigate`;
}

function VistaDelivery({ comercio, pedidos, repartidorNombre, onMarcarEntregado, onLogout }) {
  const [confirming, setConfirming] = useState(null);
  const [orden, setOrden] = useState("nuevo");

  function tiempoTranscurrido(hora) {
    if (!hora) return "";
    const timeMs = new Date(hora).getTime();
    if (!Number.isFinite(timeMs)) return "";
    const diff = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
    if (diff < 60) return "recién";
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) {
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      return m > 0 ? `hace ${h}h ${m}min` : `hace ${h}h`;
    }
    return `hace ${Math.floor(diff / 86400)}d`;
  }

  const pedidosOrdenados = [...pedidos].sort((a, b) => {
    if (Boolean(a.urgente) !== Boolean(b.urgente)) return a.urgente ? -1 : 1;
    const ta = new Date(a.hora).getTime();
    const tb = new Date(b.hora).getTime();
    return orden === "nuevo" ? tb - ta : ta - tb;
  });

  return <div style={{ minHeight: "100vh", background: "var(--color-background-secondary)", padding: "16px", maxWidth: 480, margin: "0 auto" }}>
    <div style={{ ...S.card, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar siglas={comercio?.siglas || "?"} color={comercio?.color || "#e67e22"} textColor={comercio?.textColor || "#fff"} size={32} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{comercio?.nombre || "Comercio"}</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{repartidorNombre ? `Vista repartidor • ${repartidorNombre}` : "Vista repartidor"}</div>
      </div>
      {pedidos.length > 1 && <button
        onClick={() => setOrden(o => o === "nuevo" ? "viejo" : "nuevo")}
        style={{ fontSize: 12, fontWeight: 600, background: "var(--color-background-tertiary)", border: "1px solid var(--color-border-secondary)", borderRadius: 8, padding: "5px 10px", cursor: "pointer", color: "var(--color-text-secondary)", fontFamily: "inherit", whiteSpace: "nowrap" }}
      >
        {orden === "nuevo" ? "↑ Más nuevo" : "↓ Más viejo"}
      </button>}
      <Btn small onClick={onLogout}>Salir</Btn>
    </div>
    {pedidosOrdenados.length === 0
      ? <div style={{ ...S.card, padding: "40px 16px", textAlign: "center", color: "var(--color-text-secondary)" }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>🛵</div>
        <div style={{ fontSize: 14, fontWeight: 500 }}>Sin pedidos para entregar</div>
        <div style={{ fontSize: 12, marginTop: 4 }}>Cuando el comercio despache un pedido, aparece acá.</div>
      </div>
      : <div style={{ display: "grid", gap: 10 }}>
        {pedidosOrdenados.map(p => {
          const isConfirming = confirming === p.id;
          const isUrgente = p.urgente;
          const cardBorderColor = isUrgente ? "#E8390E" : p.estado === "en_camino" ? "#0ea5e9" : "#22c55e";
          return <div key={p.id} style={{ background: "var(--color-background-primary)", borderRadius: 16, padding: "18px", border: isUrgente ? "2px solid rgba(232,57,14,0.15)" : "1px solid var(--color-border-secondary)", borderLeft: `5px solid ${cardBorderColor}`, boxShadow: isUrgente ? "0 8px 24px rgba(232,57,14,0.12)" : "0 8px 24px rgba(0,0,0,0.06)", position: "relative", overflow: "hidden", marginBottom: "16px" }}>
            {isUrgente && <div style={{ background: "linear-gradient(90deg, #E8390E, #FF5B37)", color: "#fff", fontSize: 11, fontWeight: 800, padding: "5px 14px", margin: "-18px -18px 14px", letterSpacing: 1, textAlign: "center", textTransform: "uppercase", boxShadow: "0 2px 8px rgba(232,57,14,0.3)" }}>⚡ Pedido Urgente</div>}
            
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "var(--color-text-primary)", marginBottom: 4 }}>{p.cliente?.nombre || "Cliente"}</div>
                <div style={{ fontSize: 13, color: "var(--color-text-tertiary)", fontWeight: 500 }}>{tiempoTranscurrido(p.hora)} • #{String(p.id).padStart(4, "0")}</div>
              </div>
              <Chip c={p.estado === "en_camino" ? "teal" : "green"} small>{p.estado === "en_camino" ? "En camino" : "Listo"}</Chip>
            </div>

            {p.cliente?.direccion && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12, background: isUrgente ? "rgba(232,57,14,0.05)" : "var(--color-background-secondary)", padding: "10px 14px", borderRadius: 12 }}>
              <div style={{ fontSize: 13, color: "var(--color-text-primary)", fontWeight: 500, lineHeight: 1.4, display: "flex", alignItems: "flex-start", gap: 8 }}>
                <span style={{ fontSize: 16 }}>📍</span> 
                {p.cliente.direccion}
              </div>
              <a href={getDeliveryNavigationUrl(p.cliente.direccion)} target="_blank" rel="noreferrer" aria-label={`Iniciar navegacion a ${p.cliente.direccion}`} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: "#fff", textDecoration: "none", background: NEUTRAL.maps, padding: "6px 12px", borderRadius: 8, flexShrink: 0, boxShadow: `0 2px 4px rgba(71,85,105,0.2)` }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Navegar
              </a>
            </div>}

            {p.cliente?.telefono && <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap", padding: "0 4px" }}>
              <span style={{ fontSize: 13, color: "var(--color-text-secondary)", fontWeight: 500, marginRight: 4 }}>📞 {p.cliente.telefono}</span>
              <a
                href={`https://wa.me/${String(p.cliente.telefono).replace(/\D/g, "")}?text=${encodeURIComponent(`Tu pedido #${String(p.id).padStart(4, "0")} está afuera 🛵`)}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#fff", background: SOCIAL.whatsapp, borderRadius: 8, padding: "6px 14px", textDecoration: "none", boxShadow: `0 2px 6px rgba(37,211,102,0.3)` }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
                WhatsApp
              </a>
              <a
                href={`tel:${p.cliente.telefono}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#fff", background: "#3B82F6", borderRadius: 8, padding: "6px 14px", textDecoration: "none", boxShadow: "0 2px 6px rgba(59,130,246,0.3)" }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.5 19.79 19.79 0 01.22 4 2 2 0 012.18 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.35 6.35l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Llamar
              </a>
            </div>}

            {p.cliente?.comentario && String(p.cliente.comentario).trim() && <div style={{ fontSize: 13, color: "#856404", fontStyle: "italic", background: "#FFF3CD", border: "1px solid #FFE69C", padding: "10px 14px", borderRadius: 10, marginBottom: 14 }}>
              <span style={{fontWeight: 600, marginRight: 6}}>💬 Nota:</span>{String(p.cliente.comentario).trim()}
            </div>}

            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 16, background: "var(--color-background-secondary)", padding: "12px 14px", borderRadius: 10, lineHeight: 1.5 }}>
              <div style={{fontWeight: 600, color: "var(--color-text-primary)", marginBottom: 4}}>Artículos:</div>
              {(p.items || []).map(i => `${i.nombre} x${i.qty}`).join(" · ")}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 16, padding: "0 4px" }}>
              {String(p.pago?.metodo || "").toLowerCase().includes("transferencia") || String(p.pago?.metodo || "").toLowerCase().includes("mercado") || p.pago?.pagado ? (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#10B981" fillOpacity="0.1"/><path d="M16 8l-6.5 7L7 12.5" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  <span style={{ fontSize: 13, fontWeight: 700, color: STATUS.success.main, textTransform: "uppercase", letterSpacing: 0.5 }}>Pagado</span>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 11, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 700, marginBottom: 4 }}>A cobrar</span>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 18, fontWeight: 800, color: "var(--color-text-primary)" }}>${Number(p.total || 0).toLocaleString("es-AR")}</span>
                  </div>
                  {Number(p.pago?.montoCon) > Number(p.total) && <div style={{ fontSize: 13, color: "#9A3412", fontWeight: 600, background: "#FFEDD5", padding: "3px 8px", borderRadius: 6, marginTop: 6, display: "inline-block" }}>
                    💳 Paga con ${Number(p.pago.montoCon).toLocaleString("es-AR")} <span style={{ margin: "0 4px", opacity: 0.5 }}>|</span> Vuelto: ${Number(p.pago.cambio || (p.pago.montoCon - p.total)).toLocaleString("es-AR")}
                  </div>}
                </div>
              )}
              <span style={{ fontSize: 13, fontWeight: 600, color: (String(p.pago?.metodo || "").toLowerCase().includes("transferencia") || String(p.pago?.metodo || "").toLowerCase().includes("mercado") || p.pago?.pagado) ? "#059669" : "var(--color-text-secondary)", background: (String(p.pago?.metodo || "").toLowerCase().includes("transferencia") || String(p.pago?.metodo || "").toLowerCase().includes("mercado") || p.pago?.pagado) ? "#D1FAE5" : "var(--color-background-tertiary)", padding: "6px 12px", borderRadius: 8 }}>{p.pago?.metodo || ""}</span>
            </div>

            {isConfirming
              ? <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#7A520D", background: "#FFF6E9", border: "1px solid #E8C87A", borderRadius: 8, padding: "8px 12px", marginBottom: 8, textAlign: "center" }}>
                  ¿Confirmar entrega del pedido de <strong>{p.cliente?.nombre || "este cliente"}</strong>?
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small danger ghost onClick={() => setConfirming(null)} style={{ flex: 1 }}>Cancelar</Btn>
                  <Btn small primary onClick={() => { onMarcarEntregado(p.id); setConfirming(null); }} style={{ flex: 1 }}>Sí, entregado</Btn>
                </div>
              </div>
              : <Btn primary full disabled={confirming !== null && confirming !== p.id} onClick={() => setConfirming(p.id)} style={{ padding: "12px", fontSize: 15, borderRadius: 10 }}>Marcar como entregado</Btn>
            }
          </div>;
        })}
      </div>
    }
  </div>;
}
//  LOGIN
function LoginScreen({ onLogin, users, comercios = [], comercio = null }) {
  const comercioId = Number(comercio?.id || 0);
  const adminUsers = users.filter(x => {
    if (x.role === "delivery" || x.role === "mozo") return false;
    if (!comercioId) return true;
    return x.role === "comercio" && Number(x.comercioId ?? x.id) === comercioId;
  });
  const comercioSlug = String(comercio?.slug || "").trim();
  const deliveryAccessUrl = comercioSlug ? `/${encodeURIComponent(comercioSlug)}/delivery` : "/delivery";
  const mozoAccessUrl = comercioSlug ? `/${encodeURIComponent(comercioSlug)}/mozos` : "/mozo";
  const [accessRole, setAccessRole] = useState("comercio");
  const [accessComercio, setAccessComercio] = useState("");
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState(""); const [show, setShow] = useState(false); const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resendingVerification, setResendingVerification] = useState(false);
  const selectedRole = comercioSlug ? "comercio" : accessRole;
  const requiresComercio = !comercioSlug && (selectedRole === "delivery" || selectedRole === "mozo");
  const selectedRoleLabel = selectedRole === "mozo" ? "mozo" : selectedRole === "delivery" ? "delivery" : "comercio";
  function selectRole(role) {
    if (loading) return;
    setAccessRole(role);
    setErr("");
    setUnverifiedEmail("");
  }
  async function go() {
    if (loading) return;
    const rawInputUser = u.trim().toLowerCase();
    const inputUser = selectedRole === "delivery"
      ? `d.${rawInputUser.replace(/^d\./, "")}`
      : rawInputUser;
    if (requiresComercio && !normalizeComercioAccessInput(accessComercio)) {
      setErr("Ingresá el nombre que aparece en el enlace de tu comercio.");
      return;
    }
    if (!rawInputUser && !p) {
      setErr("Completá tu usuario y contraseña.");
      return;
    }
    if (!rawInputUser) {
      setErr("Ingresá tu usuario.");
      return;
    }
    if (!p) {
      setErr("Ingresá tu contraseña.");
      return;
    }
    const requestedComercioSlug = comercioSlug || (requiresComercio ? normalizeComercioAccessInput(accessComercio) : "");
    setLoading(true);
    setUnverifiedEmail("");
    try {
      const requestedRole = selectedRole === "comercio" && !comercioSlug ? undefined : selectedRole;
      const loginRequest = { usuario: inputUser, password: p, comercioSlug: requestedComercioSlug || undefined, role: requestedRole };
      const { data, error } = selectedRole === "mozo"
        ? await authenticateMozoUser(loginRequest)
        : await authenticatePanelUser(loginRequest);
      if (data?.role === selectedRole || (selectedRole === "comercio" && data?.role === "superadmin" && !comercioSlug)) {
        setErr("");
        onLogin(toSessionUser(data, p));
        return;
      }
      if (error) {
        console.error("Error iniciando sesion admin:", error.message || error);
        if (error.status === 402) {
          setErr(error.message || "El plan de este comercio está vencido.");
          return;
        }
        if (error.status === 403 && error?.details?.code === "EMAIL_NOT_VERIFIED") {
          setUnverifiedEmail(String(error?.details?.email || ""));
        }
      }
      if (canUseDb() && !adminUsers.some(x => x.usuario === inputUser)) {
        setErr(error?.message || "Usuario o contraseña incorrectos.");
        return;
      }
      const requestedComercioId = requiresComercio
        ? Number(comercios.find((entry) => createSafeComercioSlug(entry?.slug || entry?.nombre) === requestedComercioSlug)?.id || 0)
        : Number(comercio?.id || 0);
      const user = selectedRole === "comercio"
        ? adminUsers.find(x => x.usuario === inputUser && x.activo !== false)
        : users.find(x => normalizePanelRole(x?.role) === selectedRole
          && x.usuario === inputUser
          && Number(x.comercioId) === requestedComercioId
          && x.activo !== false);
      if (!user) {
        setErr("Usuario o contraseña incorrectos.");
        return;
      }
      const ok = await verifyUserPassword(user, p);
      if (ok) {
        setErr("");
        onLogin(toSessionUser(user, p));
      } else {
        setErr("Usuario o contraseña incorrectos.");
      }
    } finally {
      setLoading(false);
    }
  }
  return <UnifiedAuthShell
    kind="login"
    title="Bienvenido"
    commerceName={comercio?.nombre}
    subtitle={comercio?.nombre ? "Ingresá con tus datos para continuar." : <>Elegí tu función e ingresá como <strong>{selectedRoleLabel}</strong>.</>}
    footer={<div className="merchant-auth-footer-copy merchant-auth-footer-links"><a href="/recuperar-cuenta">¿Olvidaste tu contraseña?</a><span>¿No tenés cuenta? <a href="/crear-comercio">Creá tu comercio</a></span></div>}
  >
    {!comercioSlug && <div className="merchant-login-role-selector" role="group" aria-label="Tipo de acceso">
      <button type="button" className={selectedRole === "comercio" ? "is-active" : ""} aria-pressed={selectedRole === "comercio"} onClick={() => selectRole("comercio")}><AuthRoleIcon name="store" /> Comercio</button>
      <button type="button" className={selectedRole === "mozo" ? "is-active" : ""} aria-pressed={selectedRole === "mozo"} onClick={() => selectRole("mozo")}><AuthRoleIcon name="waiter" /> Mozo</button>
      <button type="button" className={selectedRole === "delivery" ? "is-active" : ""} aria-pressed={selectedRole === "delivery"} onClick={() => selectRole("delivery")}><AuthRoleIcon name="delivery" /> Delivery</button>
    </div>}
    {requiresComercio && <div className="merchant-login-commerce-field">
      <AuthField themeName="admin" label="Comercio" icon={<ColorfulIcon name="store" size={20} />}>
        <input value={accessComercio} onChange={e => { setAccessComercio(e.target.value); setErr(""); }} onKeyDown={e => e.key === "Enter" && go()} placeholder="Ej: roma-empanadas" style={authInputStyle("admin")} autoComplete="organization" autoFocus />
      </AuthField>
      <small className="merchant-login-commerce-help">Es el nombre que aparece en tu enlace: pedidosimple.online/<strong>roma-empanadas</strong></small>
    </div>}
    <AuthField themeName="admin" label="Usuario" icon={<ColorfulIcon name="user" size={20} />}>
      <input value={u} onChange={e => { setU(e.target.value); setErr(""); }} onKeyDown={e => e.key === "Enter" && go()} placeholder={selectedRole === "delivery" ? "Ej: repartidor" : selectedRole === "mozo" ? "Ej: juan" : "Ej: parrilla"} style={authInputStyle("admin")} autoComplete="username" autoFocus={!requiresComercio} />
    </AuthField>
    <AuthPasswordField themeName="admin" value={p} onChange={e => { setP(e.target.value); setErr(""); }} onKeyDown={e => e.key === "Enter" && go()} show={show} onToggle={() => setShow(s => !s)} />
    {err && <AuthError themeName="admin">{err}</AuthError>}
    {unverifiedEmail && <button type="button" className="merchant-auth-secondary-action" disabled={resendingVerification} onClick={async () => {
      setResendingVerification(true);
      const { error } = await resendAccountVerification(unverifiedEmail);
      setResendingVerification(false);
      setErr(error?.message || "Si la cuenta necesita verificación, enviamos un enlace nuevo. Revisá tu correo.");
    }}>{resendingVerification ? "Enviando..." : "Reenviar correo de verificación"}</button>}
    <AuthButton themeName="admin" onClick={go} loading={loading}>{loading ? "Ingresando..." : selectedRole === "comercio" ? "Ingresar al panel" : `Ingresar como ${selectedRoleLabel}`}</AuthButton>
    {comercioSlug && <nav className="merchant-login-other-access" aria-label="Otros accesos">
      <span>Otros accesos</span>
      <div>
        <a href={deliveryAccessUrl}><ColorfulIcon name="delivery" size={18} /> Repartidor</a>
        {MESAS_FEATURE_ENABLED && <a href={mozoAccessUrl}><ColorfulIcon name="waiter" size={18} /> Mozo</a>}
      </div>
    </nav>}
  </UnifiedAuthShell>;
}

function PublicSignupScreen({ subscriptionPlans = SUBSCRIPTION_PLAN_DETAILS }) {
  const [planId, setPlanId] = useState(() => {
    if (typeof window === "undefined") return "pedidos";
    return normalizeSubscriptionPlanId(new URLSearchParams(window.location.search).get("plan"));
  });
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (loading) return;
    const normalizedName = nombre.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = telefono.trim().replace(/\s+/g, " ");
    const phoneDigits = normalizedPhone.replace(/\D/g, "");
    const normalizedUser = usuario.trim().toLowerCase();
    if (normalizedName.length < 2) return setError("Ingresa el nombre de tu comercio.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return setError("Ingresa un correo electronico valido.");
    if (!/^[+\d\s().-]+$/.test(normalizedPhone) || phoneDigits.length < 8 || phoneDigits.length > 15) return setError("Ingresá un número de WhatsApp válido, con código de área.");
    if (!/^[a-z0-9._-]{3,40}$/.test(normalizedUser)) return setError("El usuario debe tener entre 3 y 40 caracteres: letras, numeros, punto, guion o guion bajo.");
    if (password.length < 6) return setError("La contrasena debe tener al menos 6 caracteres.");
    if (password !== confirm) return setError("Las contrasenas no coinciden.");
    setLoading(true);
    setError("");
    try {
      const { data, error: requestError } = await registerPublicComercio({
        nombre: normalizedName,
        email: normalizedEmail,
        telefono: normalizedPhone,
        usuario: normalizedUser,
        password,
        planId,
      });
      if (requestError) {
        setError(requestError.message || "No se pudo crear el comercio.");
        return;
      }
      setSuccess(data || { nombre: normalizedName });
      trackAcquisition('registration_completed', { plan: planId });
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return <UnifiedAuthShell
      kind="signup"
      compact
      title="Revisá tu correo"
      subtitle={`Creamos ${success.nombre || nombre.trim()} con 1 mes de prueba gratuita.`}
      footer={<a className="merchant-auth-inline-link" href="/">Volver al inicio</a>}
    >
      <div style={{ display: "grid", gap: 10, textAlign: "center", color: AUTH_THEMES.admin.muted, fontSize: 14, lineHeight: 1.5 }}>
        <div>Enviamos un enlace a <strong style={{ color: AUTH_THEMES.admin.title }}>{email.trim().toLowerCase()}</strong>. Confirmalo para habilitar el ingreso.</div>
        {!success.verificationEmailSent && <div style={{ color: "#9a5a00" }}>No pudimos enviar el primer mensaje. Podés solicitar uno nuevo desde la pantalla de acceso.</div>}
        {success.menuUrl && <div style={{ fontSize: 12 }}>Tu menú público quedó disponible en <strong style={{ color: AUTH_THEMES.admin.title }}>{success.menuUrl}</strong>.</div>}
      </div>
      <AuthButton themeName="admin" onClick={() => { if (typeof window !== "undefined") window.location.href = success.accessUrl || "/login"; }}>Ir a verificar mi acceso</AuthButton>
    </UnifiedAuthShell>;
  }

  return <UnifiedAuthShell
    kind="signup"
    title="Empezá a vender hoy"
    subtitle="Elegí el plan y completá tus datos. No necesitás tarjeta para empezar."
    footer={<a className="merchant-auth-inline-link" href="/login">Ya tengo cuenta</a>}
  >
    <div className="merchant-signup-plan-field">
      <span className="merchant-signup-plan-label">Plan elegido</span>
      <div className="merchant-signup-plan-options" role="radiogroup" aria-label="Plan elegido">
        {Object.values(subscriptionPlans).map(plan => {
          const selected = planId === plan.id;
          return <button key={plan.id} type="button" role="radio" aria-checked={selected} className={`merchant-signup-plan-option${selected ? " is-active" : ""}`} onClick={() => { setPlanId(plan.id); setError(""); }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
              <ColorfulIcon name={plan.id === "pedidos_mesas" ? "tables" : "qr"} size={22} />
              <strong>{plan.name}</strong>
            </div>
            <span className="merchant-signup-plan-price">1 mes gratis · luego ${plan.amount.toLocaleString("es-AR")}/mes</span>
            <small className="merchant-signup-plan-description">{plan.description}</small>
          </button>;
        })}
      </div>
    </div>
    <section className="merchant-signup-section" aria-labelledby="signup-business-title">
      <div className="merchant-signup-section-heading">
        <h3 id="signup-business-title">Datos del comercio</h3>
        <p>Nombre y formas de contacto del local.</p>
      </div>
      <AuthField themeName="admin" label="Nombre del comercio" icon={<ColorfulIcon name="store" size={20} />}>
        <input value={nombre} onChange={e => { setNombre(e.target.value); setError(""); }} placeholder="Ej: La Parrilla del Sur" style={authInputStyle("admin")} autoComplete="organization" autoFocus required aria-required="true" />
      </AuthField>
      <AuthField themeName="admin" label="Correo electrónico" icon={<ColorfulIcon name="mail" size={20} />}>
        <input type="email" value={email} onChange={e => { setEmail(e.target.value); setError(""); }} placeholder="nombre@comercio.com" style={authInputStyle("admin")} autoComplete="email" required aria-required="true" />
      </AuthField>
      <AuthField themeName="admin" label="WhatsApp de contacto" icon={<ColorfulIcon name="phone" size={20} />}>
        <input type="tel" value={telefono} onChange={e => { setTelefono(e.target.value); setError(""); }} placeholder="Ej: +54 9 11 1234-5678" style={authInputStyle("admin")} autoComplete="tel" inputMode="tel" required aria-required="true" />
        <small className="merchant-signup-field-help">Se mostrará como contacto en tu menú público y podremos escribirte para ayudarte con tu comercio.</small>
      </AuthField>
    </section>
    <section className="merchant-signup-section" aria-labelledby="signup-access-details-title">
      <div className="merchant-signup-section-heading">
        <h3 id="signup-access-details-title">Acceso al panel</h3>
        <p>Estos datos te servirán para iniciar sesión.</p>
      </div>
      <AuthField themeName="admin" label="Usuario administrador" icon={<ColorfulIcon name="user" size={20} />}>
        <input value={usuario} onChange={e => { setUsuario(e.target.value.toLowerCase().replace(/\s+/g, "")); setError(""); }} placeholder="Ej: parrilla_sur" style={authInputStyle("admin")} autoComplete="username" required aria-required="true" />
        <small className="merchant-signup-field-help">De 3 a 40 caracteres, sin espacios: letras, números, punto, guion o guion bajo.</small>
      </AuthField>
      <div className="merchant-signup-password-field">
        <AuthPasswordField themeName="admin" value={password} onChange={e => { setPassword(e.target.value); setError(""); }} show={show} onToggle={() => setShow(v => !v)} required autoComplete="new-password" inputId="signup-password" describedBy="signup-password-help" />
        <small id="signup-password-help" className={`merchant-signup-field-help${password.length >= 6 ? " is-valid" : ""}`}>{password.length >= 6 ? "Contraseña lista: tiene al menos 6 caracteres." : "Usá al menos 6 caracteres."}</small>
      </div>
      <AuthField themeName="admin" label="Repetir contraseña" icon={<ColorfulIcon name="lock" size={20} />}>
        <input id="signup-confirm-password" aria-describedby={confirm.length > 0 ? "signup-confirm-password-help" : undefined} aria-invalid={confirm.length > 0 && password !== confirm} minLength={6} type={show ? "text" : "password"} value={confirm} onChange={e => { setConfirm(e.target.value); setError(""); }} onKeyDown={e => e.key === "Enter" && submit()} placeholder="Repetí tu contraseña" style={authInputStyle("admin", { password: true })} autoComplete="new-password" required aria-required="true" />
        {confirm.length > 0 && <small id="signup-confirm-password-help" className={`merchant-signup-field-help${password === confirm ? " is-valid" : " is-invalid"}`}>{password === confirm ? "Las contraseñas coinciden." : "Todavía no coinciden."}</small>}
      </AuthField>
    </section>
    {error && <AuthError themeName="admin">{error}</AuthError>}
    <AuthButton themeName="admin" onClick={submit} loading={loading}>{loading ? "Creando comercio..." : "Crear mi comercio"}</AuthButton>
    <div className="merchant-signup-next-step">Después del mes gratis, el servicio continúa al precio mensual indicado para el plan elegido. Para ingresar, verificá el correo que te enviaremos.</div>
  </UnifiedAuthShell>;
}

function PasswordRecoveryScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (loading) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return setError("Ingresá un correo electrónico válido.");
    setLoading(true);
    setError("");
    try {
      const { error: requestError } = await requestPasswordRecovery(normalizedEmail);
      if (requestError) return setError(requestError.message || "No se pudo procesar la solicitud.");
      setSent(true);
    } finally {
      setLoading(false);
    }
  }
  return <UnifiedAuthShell kind="login" compact title={sent ? "Revisá tu correo" : "Recuperá tu cuenta"} subtitle={sent ? "Si encontramos una cuenta, vas a recibir un enlace válido por 30 minutos." : "Ingresá el correo registrado en tu comercio."} footer={<a className="merchant-auth-inline-link" href="/login">Volver al inicio de sesión</a>}>
    {!sent && <>
      <AuthField themeName="admin" label="Correo electrónico" icon={<ColorfulIcon name="mail" size={20} />}>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} onKeyDown={event => event.key === "Enter" && submit()} placeholder="nombre@comercio.com" style={authInputStyle("admin")} autoComplete="email" autoFocus />
      </AuthField>
      {error && <AuthError themeName="admin">{error}</AuthError>}
      <AuthButton themeName="admin" onClick={submit} loading={loading}>{loading ? "Enviando..." : "Enviar enlace"}</AuthButton>
    </>}
    {sent && <div className="merchant-auth-status-card">Por seguridad mostramos el mismo resultado aunque el correo no esté registrado. Revisá también la carpeta de correo no deseado.</div>}
  </UnifiedAuthShell>;
}

function PasswordResetScreen() {
  const token = typeof window !== "undefined" ? String(new URLSearchParams(window.location.search).get("token") || "") : "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (loading) return;
    if (!token) return setError("El enlace no contiene un código válido.");
    if (password.length < 10) return setError("La contraseña debe tener al menos 10 caracteres.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    setLoading(true);
    setError("");
    try {
      const { error: requestError } = await resetAccountPassword(token, password);
      if (requestError) return setError(requestError.message || "No se pudo cambiar la contraseña.");
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  }
  return <UnifiedAuthShell kind="login" compact title={success ? "Contraseña actualizada" : "Creá una nueva contraseña"} subtitle={success ? "Ya podés volver a ingresar a PedidoSimple." : "Usá al menos 10 caracteres y guardala en un lugar seguro."} footer={<a className="merchant-auth-inline-link" href="/login">Volver al inicio de sesión</a>}>
    {!success && <>
      <AuthPasswordField themeName="admin" value={password} onChange={event => setPassword(event.target.value)} show={show} onToggle={() => setShow(value => !value)} />
      <AuthField themeName="admin" label="Repetir contraseña" icon={<ColorfulIcon name="lock" size={20} />}>
        <input type={show ? "text" : "password"} value={confirm} onChange={event => setConfirm(event.target.value)} onKeyDown={event => event.key === "Enter" && submit()} placeholder="Repetí la nueva contraseña" style={authInputStyle("admin", { password: true })} autoComplete="new-password" />
      </AuthField>
      {error && <AuthError themeName="admin">{error}</AuthError>}
      <AuthButton themeName="admin" onClick={submit} loading={loading}>{loading ? "Guardando..." : "Cambiar contraseña"}</AuthButton>
    </>}
    {success && <div className="merchant-auth-status-card merchant-auth-status-card--success">El enlace quedó invalidado y tu nueva contraseña ya está activa.</div>}
  </UnifiedAuthShell>;
}

function EmailVerificationScreen() {
  const token = typeof window !== "undefined" ? String(new URLSearchParams(window.location.search).get("token") || "") : "";
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("Estamos confirmando tu correo...");
  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setStatus("error");
        setMessage("El enlace no contiene un código válido.");
        return;
      }
      const { error } = await verifyAccountEmail(token);
      if (!active) return;
      if (error) {
        setStatus("error");
        setMessage(error.message || "No se pudo verificar el correo.");
      } else {
        setStatus("success");
        setMessage("Tu correo quedó verificado. Ya podés ingresar a tu panel.");
        trackAcquisition('email_verified');
      }
    }
    verify();
    return () => { active = false; };
  }, [token]);
  return <UnifiedAuthShell kind="signup" compact title={status === "success" ? "Correo verificado" : status === "error" ? "No pudimos verificarlo" : "Verificando correo"} subtitle={message} footer={<a className="merchant-auth-inline-link" href="/login">Ir al inicio de sesión</a>}>
    <div className={`merchant-auth-status-card${status === "success" ? " merchant-auth-status-card--success" : status === "error" ? " merchant-auth-status-card--error" : ""}`}>{status === "loading" ? "Esto puede tardar unos segundos." : status === "success" ? "La cuenta está lista para usar." : "Solicitá un enlace nuevo desde el inicio de sesión."}</div>
  </UnifiedAuthShell>;
}

function SubscriptionPaymentSuccessScreen() {
  useEffect(() => {
    document.title = "Suscripción recibida | PedidoSimple";
    const robots = document.querySelector('meta[name="robots"]');
    const previousRobots = robots?.getAttribute("content");
    robots?.setAttribute("content", "noindex, nofollow");
    return () => {
      document.title = "Menú digital y menú online para restaurantes | PedidoSimple";
      if (previousRobots) robots?.setAttribute("content", previousRobots);
    };
  }, []);

  return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "28px 16px", background: "radial-gradient(circle at 15% 10%, #dfe9ff 0%, transparent 34%), linear-gradient(145deg, #f8fafc, #eef5ff)" }}>
    <main style={{ width: "100%", maxWidth: 520, padding: "36px 30px", textAlign: "center", background: "rgba(255,255,255,.94)", border: "1px solid #dce5f4", borderRadius: 26, boxShadow: "0 22px 60px rgba(43, 69, 124, .14)", display: "grid", gap: 18 }}>
      <div style={{ width: 66, height: 66, margin: "0 auto", display: "grid", placeItems: "center", borderRadius: "50%", color: "#16765a", background: "#e4f7ef", fontSize: 32, fontWeight: 800 }}>✓</div>
      <div style={{ display: "grid", gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 800, color: "#17224a" }}>Recibimos tu suscripción</h1>
        <p style={{ margin: 0, color: "#5d6785", fontSize: 15, lineHeight: 1.6 }}>Estamos confirmando el pago y activaremos tu plan. Si necesitás ayuda, escribinos por WhatsApp.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <a href="/login" style={{ minHeight: 46, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 12, color: "#ffffff", background: "#3157d6", textDecoration: "none", fontWeight: 800 }}>Iniciar sesión</a>
        <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer" style={{ minHeight: 46, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 12, border: "1px solid #cfd9ed", color: "#3157d6", textDecoration: "none", fontWeight: 800 }}>Contactar soporte</a>
      </div>
    </main>
  </div>;
}

//  DELIVERY LOGIN
function DeliveryLoginScreen({ onLogin, users, comercio }) {
  const comercioId = Number(comercio?.id || 0);
  const deliveryUsers = users.filter(x => x.role === "delivery" && (!comercioId || Number(x.comercioId) === comercioId));
  const comercioAccessUrl = comercio?.slug ? `/${encodeURIComponent(comercio.slug)}` : "/login";
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState(""); const [show, setShow] = useState(false); const [loading, setLoading] = useState(false);
  async function go() {
    if (loading) return;
    const inputUser = `d.${u.trim().toLowerCase().replace(/^d\./, "")}`;
    if (!u.trim() || !p) {
      setErr("Usuario o contrasena incorrectos.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await authenticatePanelUser({ usuario: inputUser, password: p, comercioSlug: comercio?.slug || undefined, role: "delivery" });
      if (data?.role === "delivery") {
        setErr("");
        onLogin(toSessionUser(data, p));
        return;
      }
      if (error) {
        console.error("Error iniciando sesion delivery:", error.message || error);
        if (error.status === 402) {
          setErr(error.message || "El plan de este comercio está vencido.");
          return;
        }
      }
      if (canUseDb()) {
        setErr(error?.message || "Usuario o contrasena incorrectos.");
        return;
      }
      const user = deliveryUsers.find(x => x.usuario === inputUser && x.activo !== false);
      if (!user) {
        setErr("Usuario o contrasena incorrectos.");
        return;
      }
      const ok = await verifyUserPassword(user, p);
      if (ok) {
        setErr("");
        onLogin(toSessionUser(user, p));
      } else {
        setErr("Usuario o contrasena incorrectos.");
      }
    } finally {
      setLoading(false);
    }
  }
  return <UnifiedAuthShell
    kind="delivery"
    compact
    title="Panel Repartidor"
    commerceName={comercio?.nombre}
    subtitle="Ingresá con tu usuario de delivery para ver tus entregas."
    footer={<a className="merchant-auth-inline-link" href={comercioAccessUrl}>Entrar como comerciante</a>}
  >
    <AuthField themeName="admin" label="Usuario" icon={<PersonRoundedIcon sx={{ fontSize: 20 }} />} prefix="d.">
      <input value={u} onChange={e => setU(e.target.value.toLowerCase().replace(/^d\./, ""))} onKeyDown={e => e.key === "Enter" && go()} placeholder="tu usuario" style={authInputStyle("admin", { prefix: true })} autoFocus />
    </AuthField>
    <AuthPasswordField themeName="admin" value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} show={show} onToggle={() => setShow(s => !s)} />
    {err && <AuthError themeName="admin">{err}</AuthError>}
    <AuthButton themeName="admin" onClick={go} loading={loading}>{loading ? "Ingresando..." : "Ingresar como delivery"}</AuthButton>
  </UnifiedAuthShell>;
  return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px", background: "linear-gradient(145deg, #0f172a 0%, #1e293b 100%)" }}>
    <div style={{ width: "100%", maxWidth: 380 }}>
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ width: 56, height: 56, borderRadius: 16, background: "linear-gradient(135deg, #0ea5e9, #06b6d4)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: 28, boxShadow: "0 4px 20px rgba(14,165,233,0.35)" }}>🛵</div>
        <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 4, color: "#f1f5f9" }}>Panel Repartidor</div>
        {comercio && <div style={{ fontSize: 14, color: "#e2e8f0", marginBottom: 4 }}>{comercio.nombre}</div>}
        <div style={{ fontSize: 13, color: "#a8b5c6" }}>Ingresá con tu usuario de delivery</div>
      </div>
      <div style={{ background: "rgba(30,41,59,0.8)", backdropFilter: "blur(16px)", borderRadius: R.xl, padding: "28px 24px", border: "1px solid rgba(148,163,184,0.15)", boxShadow: "0 8px 32px rgba(0,0,0,0.3), 0 2px 8px rgba(0,0,0,0.2)", display: "grid", gap: 14 }}>
        <Field label="Usuario"><div style={{ position: "relative" }}><span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "#94a3b8", fontWeight: 600, pointerEvents: "none" }}>d.</span><input value={u} onChange={e => setU(e.target.value.toLowerCase().replace(/^d\./, ""))} onKeyDown={e => e.key === "Enter" && go()} placeholder="tu usuario" style={{ width: "100%", boxSizing: "border-box", paddingLeft: 28, background: "rgba(15,23,42,0.6)", border: "1px solid rgba(148,163,184,0.34)", color: "#f1f5f9", borderRadius: R.md }} autoFocus /></div></Field>
        <Field label="Contrasena"><div style={{ position: "relative" }}><input type={show ? "text" : "password"} value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} placeholder="" style={{ width: "100%", boxSizing: "border-box", paddingRight: 50, background: "rgba(15,23,42,0.6)", border: "1px solid rgba(148,163,184,0.34)", color: "#f1f5f9", borderRadius: R.md }} /><button onClick={() => setShow(s => !s)} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 12, fontWeight: 700 }}>{show ? "Ocultar" : "Ver"}</button></div></Field>
        {err && <div style={{ fontSize: 13, color: "#fca5a5", background: "rgba(239,68,68,0.15)", borderRadius: R.md, padding: "9px 12px", border: "1px solid rgba(239,68,68,0.25)" }}>{err}</div>}
        <button onClick={go} disabled={loading} style={{ width: "100%", padding: "12px 0", borderRadius: R.md, border: "none", cursor: loading ? "not-allowed" : "pointer", fontSize: 15, fontWeight: 600, background: "linear-gradient(135deg,#0ea5e9,#06b6d4)", color: "#fff", boxShadow: "0 4px 14px rgba(14,165,233,0.3)", opacity: loading ? 0.6 : 1, transition: "opacity .15s" }}>{loading ? "Ingresando..." : "Ingresar"}</button>
      </div>
      <div style={{ textAlign: "center", marginTop: 16 }}>
        <button onClick={() => { if (typeof window !== "undefined") window.location.href = "/login"; }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#94a3b8", fontWeight: 650, textDecoration: "underline" }}>¿Sos comerciante? Ingresá desde acá</button>
      </div>
    </div>
  </div>;
}

function MozoLoginScreen({ onLogin, users, comercio }) {
  const comercioId = Number(comercio?.id || 0);
  const mozoUsers = users.filter(x => normalizePanelRole(x?.role) === "mozo" && (!comercioId || Number(x.comercioId) === comercioId));
  const comercioAccessUrl = comercio?.slug ? `/${encodeURIComponent(comercio.slug)}` : "/login";
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  async function go() {
    if (loading) return;
    const inputUser = u.trim().toLowerCase();
    if (!inputUser || !p) {
      setErr("Usuario o contrasena incorrectos.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await authenticateMozoUser({ usuario: inputUser, password: p, comercioSlug: comercio?.slug || undefined, role: "mozo" });
      if (data?.role === "mozo") {
        setErr("");
        onLogin(toSessionUser(data, p));
        return;
      }
      if (error) {
        console.error("Error iniciando sesion de mozo:", error.message || error);
        if (error.status === 402) {
          setErr(error.message || "El plan de este comercio está vencido.");
          return;
        }
      }
      if (canUseDb()) {
        setErr(error?.message || "Usuario o contrasena incorrectos.");
        return;
      }
      const user = mozoUsers.find(x => String(x?.usuario || "").trim().toLowerCase() === inputUser && x.activo !== false);
      if (!user) {
        setErr("Usuario o contrasena incorrectos.");
        return;
      }
      const ok = await verifyUserPassword(user, p);
      if (!ok) {
        setErr("Usuario o contrasena incorrectos.");
        return;
      }
      setErr("");
      onLogin(toSessionUser(user, p));
    } finally {
      setLoading(false);
    }
  }

  return <UnifiedAuthShell
    kind="mozo"
    compact
    title="Panel Mozo"
    commerceName={comercio?.nombre}
    subtitle="Ingresá con tu usuario de salón para tomar mesas."
    footer={<a className="merchant-auth-inline-link" href={comercioAccessUrl}>Entrar como comerciante</a>}
  >
    <AuthField themeName="admin" label="Usuario" icon={<PersonRoundedIcon sx={{ fontSize: 20 }} />}>
      <input value={u} onChange={e => setU(e.target.value.toLowerCase().replace(/\s+/g, ""))} onKeyDown={e => e.key === "Enter" && go()} placeholder="juan" style={authInputStyle("admin")} autoFocus />
    </AuthField>
    <AuthPasswordField themeName="admin" value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} show={show} onToggle={() => setShow(s => !s)} />
    {err && <AuthError themeName="admin">{err}</AuthError>}
    <AuthButton themeName="admin" onClick={go} loading={loading}>{loading ? "Ingresando..." : "Ingresar como mozo"}</AuthButton>
  </UnifiedAuthShell>;

  return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px", background: "linear-gradient(145deg, #1b1305 0%, #35260d 100%)" }}>
    <div style={{ width: "100%", maxWidth: 380 }}>
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ width: 56, height: 56, borderRadius: 16, background: "linear-gradient(135deg, #f59e0b, #d97706)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: 28, boxShadow: "0 4px 20px rgba(245,158,11,0.35)" }}>🍽️</div>
        <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 4, color: "#fef3c7" }}>Panel Mozo</div>
        {comercio && <div style={{ fontSize: 14, color: "#fef3c7", marginBottom: 4 }}>{comercio.nombre}</div>}
        <div style={{ fontSize: 13, color: "#fcd34d" }}>Ingresá con tu usuario de salón</div>
      </div>
      <div style={{ background: "rgba(68,47,12,0.82)", backdropFilter: "blur(12px)", borderRadius: R.xl, padding: "28px 24px", border: "1px solid rgba(252,211,77,0.22)", boxShadow: "0 8px 32px rgba(0,0,0,0.32)", display: "grid", gap: 14 }}>
        <Field label="Usuario">
          <input value={u} onChange={e => setU(e.target.value.toLowerCase().replace(/\s+/g, ""))} onKeyDown={e => e.key === "Enter" && go()} placeholder="juan" style={{ width: "100%", boxSizing: "border-box", background: "rgba(17,24,39,0.45)", border: "1px solid rgba(252,211,77,0.2)", color: "#fffbeb", borderRadius: R.md }} autoFocus />
        </Field>
        <Field label="Contrasena">
          <div style={{ position: "relative" }}>
            <input type={show ? "text" : "password"} value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} placeholder="" style={{ width: "100%", boxSizing: "border-box", paddingRight: 50, background: "rgba(17,24,39,0.45)", border: "1px solid rgba(252,211,77,0.2)", color: "#fffbeb", borderRadius: R.md }} />
            <button onClick={() => setShow(s => !s)} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#fcd34d", fontSize: 12 }}>{show ? "Ocultar" : "Ver"}</button>
          </div>
        </Field>
        {err && <div style={{ fontSize: 13, color: "#fecaca", background: "rgba(220,38,38,0.2)", borderRadius: R.md, padding: "9px 12px", border: "1px solid rgba(248,113,113,0.35)" }}>{err}</div>}
        <button onClick={go} disabled={loading} style={{ width: "100%", padding: "12px 0", borderRadius: R.md, border: "none", cursor: loading ? "not-allowed" : "pointer", fontSize: 15, fontWeight: 600, background: "linear-gradient(135deg,#f59e0b,#d97706)", color: "#111827", boxShadow: "0 4px 14px rgba(245,158,11,0.35)", opacity: loading ? 0.6 : 1, transition: "opacity .15s" }}>{loading ? "Ingresando..." : "Ingresar"}</button>
      </div>
      <div style={{ textAlign: "center", marginTop: 16 }}>
        <button onClick={() => { if (typeof window !== "undefined") window.location.href = "/login"; }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#fcd34d", textDecoration: "underline" }}>¿Sos comerciante? Ingresá desde acá</button>
      </div>
    </div>
  </div>;
}


//  VISTA CLIENTE 
function VistaCliente({ comercio, onBack, onNuevoPedido, hideBack = false, backLabel = "Volver", orderBackendReady = true }) {
  const [carrito, setCarrito] = useState([]);
  const [personalizando, setPersonalizando] = useState(null);
  const [ingrTemp, setIngrTemp] = useState({});
  const [step, setStep] = useState("menu");
  const [sendingPedido, setSendingPedido] = useState(false);
  const [envioSel, setEnvioSel] = useState(null);
  const [pagoSel, setPagoSel] = useState(null);
  const [efectivoCon, setEfectivoCon] = useState("");
  const [catActiva, setCatActiva] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [clienteForm, setClienteForm] = useState({ nombre: "", telefono: "", direccion: "" });

  const menuActivos = comercio.menu.filter(i => i.on && isMenuItemAvailableInApp(i));
  const busquedaNorm = normalizeText(busqueda);
  const menuFiltrado = menuActivos.filter(item => {
    if (!busquedaNorm) return true;
    const ingredientes = (item.ingredientes || []).map(g => g?.nombre || "").join(" ");
    const texto = normalizeText(`${item.nombre || ""} ${item.descripcion || ""} ${item.cat || ""} ${ingredientes}`);
    return texto.includes(busquedaNorm);
  });
  const menuDelDiaItems = menuFiltrado.filter(item => item.menuDelDia === true);
  const cats = [...new Set(menuActivos.map(i => i.cat))];
  const categoriasVisibles = cats.filter(cat => {
    if (catActiva && cat !== catActiva) return false;
    return menuFiltrado.some(i => i.cat === cat);
  });
  const totalItems = carrito.reduce((a, i) => a + i.qty, 0);
  const subtotal = carrito.reduce((a, i) => a + i.precio * i.qty, 0);
  const forzarCierre = Boolean(comercio?.forzarCierre);
  const forzarApertura = Boolean(comercio?.forzarApertura);
  const forzarAperturaModoRaw = String(comercio?.forzarAperturaModo || "").trim().toLowerCase();
  const forzarAperturaModo = (forzarAperturaModoRaw === "solo_retiro" || forzarAperturaModoRaw === "solo_delivery" || forzarAperturaModoRaw === "ambos")
    ? forzarAperturaModoRaw
    : (Boolean(comercio?.forzarAperturaSoloRetiro) ? "solo_retiro" : "ambos");
  const limitarDeliveryPorApertura = forzarApertura && forzarAperturaModo === "solo_retiro";
  const limitarRetiroPorApertura = forzarApertura && forzarAperturaModo === "solo_delivery";
  const enviosActivos = (comercio.envios || []).filter(e => {
    if (!e.on) return false;
    const isRetiro = normalizeText(e.tipo).includes("retiro");
    if (forzarApertura) {
      if (limitarDeliveryPorApertura && !isRetiro) return false;
      if (limitarRetiroPorApertura && isRetiro) return false;
      return true;
    }
    if (comercio.deliverySuspendido && !isRetiro) return false;
    return true;
  }).map(e => {
    const horarios = sanitizeHorarios(e.horarios);
    const usaHorarioPropio = horarios.length > 0;
    const abierto = forzarApertura || (usaHorarioPropio ? isAbierto(horarios) : true);
    const hoyHorario = usaHorarioPropio ? getHorarioHoy(horarios) : null;
    return { ...e, horarios, usaHorarioPropio, abierto, hoyHorario };
  });
  const envioSelActual = envioSel ? enviosActivos.find(e => e.id === envioSel.id) || null : null;
  const envioSeleccionado = envioSelActual || envioSel || null;
  const total = subtotal + Number(envioSeleccionado?.costo ?? 0);
  const pagoEsEfectivo = normalizeText(pagoSel?.metodo) === "efectivo";
  const montoEfectivo = Number(efectivoCon || 0);
  const montoEfectivoValido = !pagoEsEfectivo || (Number.isFinite(montoEfectivo) && montoEfectivo >= total);
  const subscriptionBlocked = comercio?.subscription?.canReceiveOrders === false;
  const cerrado = subscriptionBlocked || (forzarCierre ? true : (forzarApertura ? false : (comercio.contacto?.horarios?.length > 0 && !isAbierto(comercio.contacto.horarios))));
  const cierreTemporalNota = String(comercio?.cierreTemporalNota || comercio?.notaCierreTemporal || comercio?.contacto?.cierreTemporalNota || "").trim();
  const hoy = getHorarioHoy(comercio.contacto?.horarios || []);
  const bannerUrl = String(comercio.contacto?.banner || "").trim();
  const [showBanner, setShowBanner] = useState(Boolean(bannerUrl));

  useEffect(() => {
    if (!envioSel?.id) return;
    const vigente = (comercio.envios || []).find(e => e.id === envioSel.id && e.on);
    if (!vigente) {
      setEnvioSel(null);
      return;
    }
    const horarios = sanitizeHorarios(vigente.horarios);
    if (!forzarApertura && horarios.length > 0 && !isAbierto(horarios)) {
      setEnvioSel(null);
    }
  }, [comercio.envios, envioSel?.id, forzarApertura]);

  useEffect(() => {
    setShowBanner(Boolean(bannerUrl));
  }, [bannerUrl]);

  function abrirPersonalizar(item) {
    if (cerrado) return;
    const grupos = normalizeItemGruposOpciones(item);
    const inicial = {};
    grupos.forEach((grp) => {
      let seleccionadosEnGrupo = 0;
      const limiteGrupo = grp.max;
      const minimoGrupo = grp.min;
      (grp.ingredientes || []).forEach((g) => {
        if (g.removable === false) {
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        }
      });
      (grp.ingredientes || []).forEach((g) => {
        if (g.removable === false) return;
        if (g.on !== false && (!limiteGrupo || seleccionadosEnGrupo < limiteGrupo)) {
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        } else {
          inicial[g.id] = false;
        }
      });
      if (minimoGrupo && seleccionadosEnGrupo < minimoGrupo) {
        for (const g of grp.ingredientes || []) {
          if (seleccionadosEnGrupo >= minimoGrupo) break;
          if (inicial[g.id] !== false) continue;
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        }
      }
    });
    setIngrTemp(inicial);
    setPersonalizando(item);
  }
  function agregarAlCarrito(item, ingr) {
    const grupos = normalizeItemGruposOpciones(item);
    const todosIngredientes = grupos.flatMap(g => g.ingredientes || []);
    for (const grp of grupos) {
      if (grp.min) {
        const count = (grp.ingredientes || []).filter(g => ingr[g.id] !== false).length;
        if (count < grp.min) return;
      }
    }
    const ingActivos = todosIngredientes.filter(g => ingr[g.id] !== false);
    const key = item.id + "_" + todosIngredientes.map(g => ingr[g.id] !== false ? 1 : 0).join("");
    setCarrito(p => { const ex = p.find(c => c.key === key); return ex ? p.map(c => c.key === key ? { ...c, qty: c.qty + 1 } : c) : [...p, { key, itemId: item.id, nombre: item.nombre, precio: item.precio, qty: 1, ingredientes: ingActivos }]; });
    setPersonalizando(null);
  }
  const previewGrupos = personalizando ? normalizeItemGruposOpciones(personalizando) : [];
  const previewGrupoInvalido = previewGrupos.find(grp => {
    if (!grp.min) return false;
    const count = (grp.ingredientes || []).filter(g => ingrTemp[g.id] !== false).length;
    return count < grp.min;
  });

  const STEPS = ["menu", "carrito", "envio", "datos", "pago", "confirmado"];
  const si = STEPS.indexOf(step);
  function StepBar() {
    if (step === "menu" || step === "confirmado") return null;
    const labels = ["Pedido", "Envío", "Tus datos", "Pago"];
    return <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 20 }}>
      {labels.map((l, i) => <div key={l} style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 22, height: 22, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 500, background: i < si - 1 ? "#1D9E75" : i === si - 1 ? "var(--color-text-primary)" : "var(--color-background-secondary)", color: i <= si - 1 ? "#fff" : "var(--color-text-secondary)" }}>{i < si - 1 ? "" : i + 1}</div>
          <span style={{ fontSize: 12, color: i === si - 1 ? "var(--color-text-primary)" : "var(--color-text-secondary)", fontWeight: i === si - 1 ? 500 : 400 }}>{l}</span>
        </div>
        {i < labels.length - 1 && <div style={{ width: 16, height: "0.5px", background: "var(--color-border-secondary)", margin: "0 2px" }} />}
      </div>)}
    </div>;
  }

  if (step === "menu") return <div style={{ maxWidth: 480, margin: "0 auto", paddingBottom: 100 }}>
    {personalizando && <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(0,0,0,.4)" }}>
      <div style={{ background: "var(--color-background-primary)", borderRadius: "20px 20px 0 0", width: "100%", maxWidth: 480, maxHeight: "80vh", display: "flex", flexDirection: "column" }}><div style={{ width: 36, height: 4, borderRadius: 99, background: "var(--color-border-secondary)", margin: "12px auto 0" }} />
        <div style={{ padding: "14px 20px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}><div><div style={{ fontWeight: 500, fontSize: 17 }}>{personalizando.nombre}</div>{personalizando.descripcion && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{personalizando.descripcion}</div>}</div><button aria-label="Cerrar" onClick={() => setPersonalizando(null)} style={{ background: "var(--color-background-secondary)", border: "none", width: 28, height: 28, borderRadius: 99, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)" }}>x</button></div>
        {previewGrupos.length > 0 && <div style={{ padding: "12px 20px", overflowY: "auto", flex: 1, display: "grid", gap: 16 }}>
          {previewGrupos.map((grp) => {
            const seleccionadosEnGrupo = (grp.ingredientes || []).filter(g => ingrTemp[g.id] !== false).length;
            const limiteAlcanzado = grp.max && seleccionadosEnGrupo >= grp.max;

            return (
              <div key={grp.id} style={{ background: "var(--color-background-secondary)", borderRadius: 12, padding: "12px 14px", border: "1px solid var(--color-border-tertiary)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--color-text-primary)" }}>{grp.nombre}</div>
                    <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>
                      {grp.min && grp.max && grp.min === grp.max ? `Elegí exactamente ${grp.min}` : grp.min ? `Mínimo ${grp.min}` : grp.max ? `Hasta ${grp.max}` : "Opciones"}
                    </div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "var(--color-background-primary)", color: "var(--color-text-secondary)" }}>
                    {seleccionadosEnGrupo} {grp.max ? `/ ${grp.max}` : ""}
                  </span>
                </div>
                {(grp.ingredientes || []).map((g, i, arr) => {
                  const seleccionado = ingrTemp[g.id] !== false;
                  const bloqueadoPorLimite = g.removable !== false && !seleccionado && limiteAlcanzado;
                  return (
                    <div key={g.id}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0" }}>
                        <Checkbox
                          checked={seleccionado}
                          onChange={() => {
                            if (g.removable === false) return;
                            setIngrTemp(prev => {
                              const estabaSeleccionado = prev[g.id] !== false;
                              if (estabaSeleccionado) return { ...prev, [g.id]: false };
                              const seleccionadosPrev = (grp.ingredientes || []).reduce((acc, x) => acc + (prev[x.id] !== false ? 1 : 0), 0);
                              if (grp.max && seleccionadosPrev >= grp.max) return prev;
                              return { ...prev, [g.id]: true };
                            });
                          }}
                          label={g.nombre}
                          muted={!seleccionado}
                          disabled={g.removable === false || bloqueadoPorLimite}
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {Number(g.extra || 0) > 0 && <span style={{ fontSize: 11, fontWeight: 700, color: "#1D9E75" }}>+${Number(g.extra)}</span>}
                          {g.removable === false && <Chip c="amber" small>obligatorio</Chip>}
                        </div>
                      </div>
                      {i < arr.length - 1 && <Divider />}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>}
        <div style={{ padding: "14px 20px 20px" }}>
          {previewGrupoInvalido && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8 }}>Debes seleccionar al menos {previewGrupoInvalido.min} {previewGrupoInvalido.min === 1 ? "opción" : "opciones"} en "{previewGrupoInvalido.nombre}".</div>}
          <Btn primary full disabled={Boolean(previewGrupoInvalido)} onClick={() => agregarAlCarrito(personalizando, ingrTemp)}>Agregar  $ {personalizando.precio.toLocaleString("es-AR")}</Btn>
        </div>
      </div>
    </div>}
    {bannerUrl && showBanner && <div style={{ marginBottom: 14, borderRadius: 14, overflow: "hidden", border: "0.5px solid var(--color-border-tertiary)", background: "var(--color-background-secondary)" }}>
      <img src={bannerUrl} alt={`Banner ${comercio.nombre}`} onError={() => setShowBanner(false)} style={{ display: "block", width: "100%", height: 150, objectFit: "cover" }} />
    </div>}
    {comercio.avisoDemora && <div style={{ marginBottom: 14, borderRadius: 12, border: "1px solid #E8C87A", background: "#FFFBEA", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
      <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>⚠️</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#7A520D" }}>Aviso importante</div>
        <div style={{ fontSize: 13, color: "#8A6010", marginTop: 3, lineHeight: 1.5 }}>Los pedidos pueden presentar demoras debido a las condiciones climáticas. Agradecemos su comprensión y paciencia.</div>
      </div>
    </div>}
    <div style={{ padding: "22px 0 16px", display: "flex", alignItems: "center", gap: 14 }}>
      {!hideBack && <Btn ghost small onClick={onBack}>{backLabel}</Btn>}
      <div><div style={{ fontWeight: 500, fontSize: 18 }}>{comercio.nombre}</div>{comercio.descripcion && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2, marginBottom: 4 }}>{comercio.descripcion}</div>}{comercio.contacto?.horarios?.length > 0 && <HorarioStatus horarios={comercio.contacto.horarios} forzarApertura={forzarApertura} forzarCierre={forzarCierre} />}</div>
    </div>
    {(comercio.contacto?.instagram || comercio.contacto?.telefono || comercio.contacto?.direccion || comercio.contacto?.horarios?.length > 0) && <ContactoClientePanel contacto={comercio.contacto} />}
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, border: "0.5px solid var(--color-border-secondary)", borderRadius: 12, padding: "0 10px", background: "var(--color-background-primary)" }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ color: "var(--color-text-secondary)", flexShrink: 0 }}><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar productos..." style={{ border: "none", background: "transparent", outline: "none", fontSize: 14, height: 36, flex: 1, minWidth: 0, padding: 0 }} />
        {busqueda && <button aria-label="Limpiar busqueda" onClick={() => setBusqueda("")} style={{ border: "none", background: "none", color: "var(--color-text-secondary)", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2 }}>x</button>}
      </div>
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 12, scrollbarWidth: "none" }}>
      <button onClick={() => setCatActiva(null)} style={{ flexShrink: 0, background: !catActiva ? "var(--color-text-primary)" : "var(--color-background-secondary)", color: !catActiva ? "var(--color-background-primary)" : "var(--color-text-secondary)", border: "none", borderRadius: 99, fontSize: 13, padding: "6px 14px", cursor: "pointer" }}>Todo</button>
      {cats.map(cat => <button key={cat} onClick={() => setCatActiva(catActiva === cat ? null : cat)} style={{ flexShrink: 0, background: catActiva === cat ? "var(--color-text-primary)" : "var(--color-background-secondary)", color: catActiva === cat ? "var(--color-background-primary)" : "var(--color-text-secondary)", border: "none", borderRadius: 99, fontSize: 13, padding: "6px 14px", cursor: "pointer" }}>{cat}</button>)}
    </div>
    {!catActiva && !busquedaNorm && menuDelDiaItems.length > 0 && <div style={{ marginBottom: 24 }}>
      <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1E3A8A", borderRadius: 10, padding: "9px 14px", fontSize: 12, fontWeight: 850, textTransform: "uppercase", letterSpacing: 1.4, marginBottom: 10 }}>Menu del dia</div>
      <div style={{ display: "grid", gap: 8 }}>
        {menuDelDiaItems.map(item => {
          const enC = carrito.filter(c => c.itemId === item.id).reduce((a, c) => a + c.qty, 0);
          return <div key={`daily-${item.id}`} style={{ ...S.card, padding: "14px 16px", display: "flex", alignItems: "center", gap: 14, opacity: cerrado ? .55 : 1, border: "1px solid #BFDBFE", background: "#F8FBFF" }}>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 15, fontWeight: 700 }}>{item.nombre}</div>{(item.menuDelDiaNota || item.descripcion) && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3, lineHeight: 1.4 }}>{item.menuDelDiaNota || item.descripcion}</div>}<div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}><span style={{ fontSize: 15, fontWeight: 700 }}>$ {item.precio.toLocaleString("es-AR")}</span>{enC > 0 && <Chip c="green">{enC} en pedido</Chip>}</div></div>
            <button onClick={() => abrirPersonalizar(item)} style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 99, background: cerrado ? "var(--color-background-secondary)" : "var(--color-text-primary)", color: cerrado ? "var(--color-text-secondary)" : "var(--color-background-primary)", border: "none", cursor: "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
          </div>;
        })}
      </div>
    </div>}
    {menuFiltrado.length === 0 && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 13, color: "var(--color-text-secondary)" }}>No encontramos productos para esa busqueda.</div>}
    {menuFiltrado.length > 0 && categoriasVisibles.length === 0 && catActiva && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 13, color: "var(--color-text-secondary)" }}>No hay productos en {catActiva} para esa busqueda.</div>}
    {categoriasVisibles.map(cat => <div key={cat} style={{ marginBottom: 28 }}>
      <div style={{ fontSize: 11, fontWeight: 500, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 10px 2px" }}>{cat}</div>
      <div style={{ display: "grid", gap: 8 }}>
        {menuFiltrado.filter(i => i.cat === cat).map(item => {
          const enC = carrito.filter(c => c.itemId === item.id).reduce((a, c) => a + c.qty, 0); return <div key={item.id} style={{ ...S.card, padding: "14px 16px", display: "flex", alignItems: "center", gap: 14, opacity: cerrado ? .55 : 1 }}>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 15 }}>{item.nombre}</div>{item.descripcion && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3, lineHeight: 1.4 }}>{item.descripcion}</div>}<div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}><span style={{ fontSize: 15, fontWeight: 500 }}>$ {item.precio.toLocaleString("es-AR")}</span>{item.menuDelDia === true && <Chip c="blue">Hoy</Chip>}{enC > 0 && <Chip c="green">{enC} en pedido</Chip>}</div></div>
            <button onClick={() => abrirPersonalizar(item)} style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 99, background: cerrado ? "var(--color-background-secondary)" : "var(--color-text-primary)", color: cerrado ? "var(--color-text-secondary)" : "var(--color-background-primary)", border: "none", cursor: "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
          </div>;
        })}
      </div>
    </div>)}
    {cerrado ? <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", width: "calc(100% - 32px)", maxWidth: 440, zIndex: 50 }}><div style={{ background: "#FCEBEB", border: "0.5px solid #F09595", borderRadius: 14, padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}><Dot color="#E24B4A" /><div><div style={{ fontSize: 14, fontWeight: 500, color: "#791F1F" }}>{subscriptionBlocked ? "Pedidos no disponibles" : "Cerrado en este momento"}</div><div style={{ fontSize: 12, color: "#A32D2D", marginTop: 1 }}>{subscriptionBlocked ? "Este comercio no esta recibiendo pedidos por el momento." : forzarCierre ? (cierreTemporalNota || "Volvemos pronto. Gracias por tu paciencia!") : getHorarioHoyDisplay(hoy) ? `Hoy: ${getHorarioHoyDisplay(hoy)}` : "Sin horario para hoy"}</div></div></div></div>
      : totalItems > 0 && <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", width: "calc(100% - 32px)", maxWidth: 440, zIndex: 50 }}><button onClick={() => setStep("carrito")} style={{ width: "100%", background: "var(--color-text-primary)", color: "var(--color-background-primary)", border: "none", borderRadius: 16, padding: "15px 20px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 15, fontWeight: 500, boxShadow: "0 8px 32px rgba(0,0,0,0.22), 0 2px 8px rgba(0,0,0,0.12)" }}><span style={{ background: "rgba(255,255,255,.2)", borderRadius: 99, padding: "3px 11px", fontSize: 13, fontWeight: 400 }}>{totalItems} {totalItems === 1 ? "item" : "items"}</span><span>Ver pedido</span><span>$ {subtotal.toLocaleString("es-AR")}</span></button></div>}
  </div>;

  if (step === "carrito") return <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 0" }}>
    <StepBar />
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}><Btn ghost small onClick={() => setStep("menu")}> Seguir eligiendo</Btn><div style={{ flex: 1, fontWeight: 500, fontSize: 18 }}>Tu pedido</div><Chip c="gray">{totalItems} {totalItems === 1 ? "item" : "items"}</Chip></div>
    <div style={{ ...S.card, overflow: "hidden", marginBottom: 16 }}>
      {carrito.map((c, idx, arr) => <div key={c.key}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 16px" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15 }}>{c.nombre}</div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3 }}>{c.ingredientes.map(g => g.nombre).join(", ")}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button onClick={() => setCarrito(p => p.map(x => x.key === c.key ? { ...x, qty: x.qty - 1 } : x).filter(x => x.qty > 0))} style={{ width: 30, height: 30, borderRadius: 99, border: "0.5px solid var(--color-border-secondary)", background: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
            <span style={{ fontSize: 15, fontWeight: 500, minWidth: 18, textAlign: "center" }}>{c.qty}</span>
            <button onClick={() => setCarrito(p => p.map(x => x.key === c.key ? { ...x, qty: x.qty + 1 } : x))} style={{ width: 30, height: 30, borderRadius: 99, border: "0.5px solid var(--color-border-secondary)", background: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
            <button title="Eliminar item" onClick={() => setCarrito(p => p.filter(x => x.key !== c.key))} style={{ height: 30, padding: "0 10px", borderRadius: 99, border: "0.5px solid #E5A4A4", background: "#FFF4F4", color: "#B63A3A", cursor: "pointer", fontSize: 12, fontWeight: 500 }}>Quitar</button>
          </div>
          <span style={{ fontSize: 14, fontWeight: 500, minWidth: 80, textAlign: "right" }}>$ {(c.precio * c.qty).toLocaleString("es-AR")}</span>
        </div>
        {idx < arr.length - 1 && <Divider />}
      </div>)}
    </div>
    {carrito.length === 0 && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-secondary)" }}>Tu carrito esta vacio. Agrega productos para continuar.</div>}
    <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 4px 16px", fontSize: 15 }}><span style={{ color: "var(--color-text-secondary)" }}>Subtotal</span><span style={{ fontWeight: 500 }}>$ {subtotal.toLocaleString("es-AR")}</span></div>
    <Btn primary full disabled={carrito.length === 0} onClick={() => setStep("envio")}>Continuar </Btn>
  </div>;

  const esRetiro = envioSeleccionado ? isRetiroEnLocalTipo(envioSeleccionado.tipo) : false;

  if (step === "datos") return <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 0" }}>
    <StepBar />
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}><Btn ghost small onClick={() => setStep("envio")}>Atras</Btn><div style={{ fontWeight: 500, fontSize: 18 }}>Tus datos</div></div>
    <div style={{ display: "grid", gap: 14, marginBottom: 20 }}>
      <Field label="Nombre completo"><input value={clienteForm.nombre} onChange={e => setClienteForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Maria Garcia" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
      <Field label="Telefono"><input type="tel" value={clienteForm.telefono || ""} onChange={e => setClienteForm(f => ({ ...f, telefono: e.target.value }))} placeholder="11 4567-8901" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
      {!esRetiro && <Field label="Direccion / referencia"><input value={clienteForm.direccion} onChange={e => setClienteForm(f => ({ ...f, direccion: e.target.value }))} placeholder="Av. Corrientes 1234, CABA" style={{ width: "100%", boxSizing: "border-box" }} /></Field>}
    </div>
    <Btn primary full disabled={!clienteForm.nombre.trim() || !clienteForm.telefono?.trim() || (!esRetiro && !clienteForm.direccion.trim())} onClick={() => setStep("pago")}>Continuar </Btn>
  </div>;

  if (step === "envio") return <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 0" }}>
    <StepBar />
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}><Btn ghost small onClick={() => setStep("carrito")}>Atras</Btn><div style={{ fontWeight: 500, fontSize: 18 }}>Tipo de envio</div></div>
    <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
      {enviosActivos.map(e => {
        const estaCerrado = !e.abierto;
        return <div
          key={e.id}
          onClick={() => { if (!estaCerrado) setEnvioSel(e); }}
          style={{
            ...S.card,
            padding: "14px 16px",
            cursor: estaCerrado ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: estaCerrado ? 0.6 : 1,
            border: envioSelActual?.id === e.id ? "2px solid var(--color-text-primary)" : "0.5px solid var(--color-border-tertiary)"
          }}
        >
          <div style={{ width: 20, height: 20, borderRadius: 99, border: `2px solid ${envioSelActual?.id === e.id ? "var(--color-text-primary)" : "var(--color-border-secondary)"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{envioSelActual?.id === e.id && <div style={{ width: 8, height: 8, borderRadius: 99, background: "var(--color-text-primary)" }} />}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15 }}>{e.tipo}</div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{e.costo === 0 ? "Sin costo adicional" : `+ $ ${e.costo.toLocaleString("es-AR")}`}</div>
            {e.usaHorarioPropio && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>{e.abierto ? "Disponible ahora" : "Cerrado ahora"}{getHorarioHoyDisplay(e.hoyHorario) ? `  Hoy: ${getHorarioHoyDisplay(e.hoyHorario)}` : ""}</div>}
          </div>
          {envioSelActual?.id === e.id && <Chip c="green">Seleccionado</Chip>}
          {estaCerrado && <Chip c="red">Cerrado</Chip>}
        </div>;
      })}
    </div>
    {enviosActivos.length === 0 && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-secondary)" }}>No hay tipos de envio activos.</div>}
    {envioSelActual && <div style={{ background: "var(--color-background-secondary)", borderRadius: R.lg, padding: "12px 16px", marginBottom: 16, display: "flex", justifyContent: "space-between", fontSize: 14 }}><span style={{ color: "var(--color-text-secondary)" }}>Total estimado</span><span style={{ fontWeight: 500 }}>$ {(subtotal + envioSelActual.costo).toLocaleString("es-AR")}</span></div>}
    <Btn primary full disabled={!envioSelActual} onClick={() => setStep("datos")}>Continuar </Btn>
  </div>;

  if (step === "pago") return <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 0" }}>
    <StepBar />
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}><Btn ghost small onClick={() => setStep("datos")}>Atras</Btn><div style={{ fontWeight: 500, fontSize: 18 }}>Método de pago</div></div>
    <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>{comercio.pagos.filter(p => p.on).map(p => <div key={p.id} onClick={() => { setPagoSel(p); if (normalizeText(p.metodo) !== "efectivo") setEfectivoCon(""); }} style={{ ...S.card, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 14, border: pagoSel?.id === p.id ? "2px solid var(--color-text-primary)" : "0.5px solid var(--color-border-tertiary)" }}><div style={{ width: 20, height: 20, borderRadius: 99, border: `2px solid ${pagoSel?.id === p.id ? "var(--color-text-primary)" : "var(--color-border-secondary)"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{pagoSel?.id === p.id && <div style={{ width: 8, height: 8, borderRadius: 99, background: "var(--color-text-primary)" }} />}</div><span style={{ flex: 1, fontSize: 15 }}>{p.metodo}</span>{pagoSel?.id === p.id && <Chip c="green">Seleccionado</Chip>}</div>)}</div>
    {!envioSeleccionado && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-secondary)" }}>Selecciona un tipo de envio disponible para continuar.</div>}
    {!orderBackendReady && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-danger)", background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)" }}>Conexion con base de datos no disponible. No se pueden enviar pedidos ahora.</div>}
    {pagoSel && envioSeleccionado && <><div style={{ background: "var(--color-background-secondary)", borderRadius: R.lg, padding: "14px 16px", marginBottom: 16 }}>{carrito.map(c => <div key={c.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>{c.nombre} {c.qty}</span><span>$ {(c.precio * c.qty).toLocaleString("es-AR")}</span></div>)}<Divider m="8px 0" /><div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>{envioSeleccionado?.tipo}</span><span>{envioSeleccionado?.costo === 0 ? "Gratis" : `$ ${envioSeleccionado?.costo?.toLocaleString("es-AR")}`}</span></div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 500, paddingTop: 8 }}><span>Total</span><span>$ {total.toLocaleString("es-AR")}</span></div></div>
      {pagoEsEfectivo && <div style={{ marginBottom: 14 }}>
        <Field label="Pagas con ($)" hint={`Total: $ ${total.toLocaleString("es-AR")}`}>
          <input type="number" min={total} step="1" value={efectivoCon} onChange={e => setEfectivoCon(e.target.value)} placeholder={`Ej: ${Math.ceil(total / 1000) * 1000}`} style={{ width: "100%", boxSizing: "border-box" }} />
        </Field>
        {!montoEfectivoValido && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginTop: 4 }}>Ingresa un monto igual o mayor al total.</div>}
      </div>}
      <Btn primary full disabled={sendingPedido || !orderBackendReady || !montoEfectivoValido} onClick={async () => {
        if (sendingPedido) return;
        setSendingPedido(true);
        const pagoPedido = pagoEsEfectivo ? { ...pagoSel, estado: "pendiente_entrega", montoCon: montoEfectivo, cambio: Math.max(0, montoEfectivo - total) } : pagoSel;
        const result = await onNuevoPedido({
          comercioId: comercio.id, estado: "pendiente", hora: new Date().toISOString(),
          cliente: clienteForm,
          items: carrito.map(c => ({ nombre: c.nombre, qty: c.qty, precio: c.precio, ingredientes: c.ingredientes.map(g => g.nombre) })),
          envio: envioSeleccionado, pago: pagoPedido, total
        });
        setSendingPedido(false);
        if (result?.ok) {
          setStep("confirmado");
        } else if (typeof window !== "undefined") {
          console.error("No se pudo guardar el pedido. Verifica la conexion e intenta nuevamente.");
        }
      }}>{sendingPedido ? "Guardando..." : "Confirmar pedido"}</Btn></>}
  </div>;

  return <div style={{ maxWidth: 480, margin: "0 auto", padding: "48px 0", textAlign: "center" }}>
    <div style={{ width: 72, height: 72, borderRadius: 99, background: "#EAF3DE", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}><svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="#27500A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    <div style={{ fontWeight: 500, fontSize: 22, marginBottom: 8 }}>Pedido confirmado!</div>
    <div style={{ fontSize: 14, color: "var(--color-text-secondary)", marginBottom: 4 }}>Tu pedido en {comercio.nombre} fue recibido.</div>
    <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 28 }}>El comercio lo esta revisando.</div>
    <div style={{ ...S.card, padding: "18px 20px", marginBottom: 20, textAlign: "left" }}>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>Para: {clienteForm.nombre}  Tel: {clienteForm.telefono}{clienteForm.direccion ? `  ${clienteForm.direccion}` : ""}</div>
      {carrito.map(c => <div key={c.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "4px 0" }}><span>{c.nombre} {c.qty}</span><span style={{ color: "var(--color-text-secondary)" }}>$ {(c.precio * c.qty).toLocaleString("es-AR")}</span></div>)}
      <Divider m="10px 0" />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>{envioSeleccionado?.tipo}</span><span>{envioSeleccionado?.costo === 0 ? "Gratis" : `$ ${envioSeleccionado?.costo?.toLocaleString("es-AR")}`}</span></div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 500, paddingTop: 8 }}><span>Total</span><span>$ {total.toLocaleString("es-AR")}</span></div>
    </div>
    <Btn full onClick={() => { setCarrito([]); setStep("menu"); setEnvioSel(null); setPagoSel(null); setEfectivoCon(""); setClienteForm({ nombre: "", telefono: "", direccion: "" }); }}>Hacer otro pedido</Btn>
  </div>;
}

//  APP 
export default function App() {
  const [data, setData] = useState(() => loadPersistedComercios().map(normalizeComercioModel));
  const [pedidos, setPedidos] = useState(() => loadPersistedPedidos().map(normalizePedidoModel));
  const [users, setUsers] = useState([]);
  const [usersReady, setUsersReady] = useState(false);
  const [session, setSession] = useState(() => {
    const stored = loadPersistedSession();
    return stored ? toSessionUser(stored, stored.authPassword) : null;
  });
  const [sessionRestoreDone, setSessionRestoreDone] = useState(() => typeof window !== "undefined" && Boolean(loadPersistedSession()));
  // Evita montar una pantalla equivocada mientras se resuelve la URL inicial.
  // Es especialmente importante en enlaces públicos /menu/<slug>.
  const [routeReady, setRouteReady] = useState(() => typeof window === "undefined");
  const [appView, setAppView] = useState("home");
  const [cid, setCid] = useState(() => loadPersistedSelectedComercioId());
  const [tab, setTab] = useState("pedidos");
  const [editTab, setEditTab] = useState("menu");
  const [menuEditMode, setMenuEditMode] = useState(true);
  const [configurationDirty, setConfigurationDirty] = useState(false);
  const [configurationChangeVersion, setConfigurationChangeVersion] = useState(0);
  const configurationDraftBaseRef = useRef(null);
  const [menuSortMode, setMenuSortMode] = useState(false);
  const [menuDragData, setMenuDragData] = useState(null);
  const [menuDropTarget, setMenuDropTarget] = useState(null);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [subscriptionPayments, setSubscriptionPayments] = useState([]);
  const [subscriptionBusy, setSubscriptionBusy] = useState(false);
  const [subscriptionPlans, setSubscriptionPlans] = useState(() => mergeSubscriptionPlanDetails([]));
  const [subscriptionPlansBusy, setSubscriptionPlansBusy] = useState(false);
  const [deletingSubscriptionPaymentId, setDeletingSubscriptionPaymentId] = useState(null);
  const [merchantSubscriptionPayments, setMerchantSubscriptionPayments] = useState([]);
  const [merchantSubscriptionBusy, setMerchantSubscriptionBusy] = useState(false);
  const [merchantSubscriptionLoaded, setMerchantSubscriptionLoaded] = useState(false);
  const [globalAnnouncements, setGlobalAnnouncements] = useState([]);
  const [globalAnnouncementDraft, setGlobalAnnouncementDraft] = useState({ message: "", tone: "info", durationHours: "" });
  const [globalAnnouncementsBusy, setGlobalAnnouncementsBusy] = useState(false);
  const [globalAnnouncementClock, setGlobalAnnouncementClock] = useState(() => Date.now());
  const [dismissedPanelNotices, setDismissedPanelNotices] = useState(() => new Set());
  const [itemImageMsg, setItemImageMsg] = useState("");
  const [itemImageMsgTone, setItemImageMsgTone] = useState("info");
  const [itemImageBusy, setItemImageBusy] = useState(false);
  const [itemImageProgress, setItemImageProgress] = useState(0);
  const [ticketLogoBusy, setTicketLogoBusy] = useState(false);
  const [editId, setEditId] = useState(null);
  const [expandedItem, setExpandedItem] = useState(null);
  const [newIngr, setNewIngr] = useState({});
  const [newCatName, setNewCatName] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [bulkPriceForm, setBulkPriceForm] = useState({ percent: "10", scope: "all", round: "100" });
  const [productAdvancedOpen, setProductAdvancedOpen] = useState(false);
  const [productEditorStep, setProductEditorStep] = useState("basico");
  const [productFormInitialSignature, setProductFormInitialSignature] = useState("");
  const [lastMenuSavedAt, setLastMenuSavedAt] = useState(null);
  const [menuSaveClock, setMenuSaveClock] = useState(Date.now());
  const [lastDeletedMenuItem, setLastDeletedMenuItem] = useState(null);
  const [lastEditedMenuCategory, setLastEditedMenuCategory] = useState("");
  const [menuItemFilter, setMenuItemFilter] = useState("all");
  const [menuCompactMode, setMenuCompactMode] = useState(false);
  const [reportFilters, setReportFilters] = useState({ period: "30", from: "", to: "", status: "valid", shipping: "all", payment: "all" });
  const [mobileSettingsNavOpen, setMobileSettingsNavOpen] = useState(false);
  const [panelMoreOpen, setPanelMoreOpen] = useState(false);
  const [selectedMenuItems, setSelectedMenuItems] = useState(() => new Set());
  const [bulkMenuAction, setBulkMenuAction] = useState({ cat: "", sector: "cocina" });
  const [editIngr, setEditIngr] = useState(null);
  const [showAI, setShowAI] = useState(false);
  const [setupWizardOpen, setSetupWizardOpen] = useState(false);
  const [opcionesTemasOpen, setOpcionesTemasOpen] = useState(false);
  const [opcionesExtrasOpen, setOpcionesExtrasOpen] = useState(false);
  const [newPedidoAlert, setNewPedidoAlert] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => loadNotificationsEnabled());
  const [notificationPermission, setNotificationPermission] = useState(() => getBrowserNotificationPermission());
  const [pushEndpoint, setPushEndpoint] = useState("");
  const [pushSupported, setPushSupported] = useState(() => canUseWebPush());
  const [pendingPedidoIds, setPendingPedidoIds] = useState(() => new Set());
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState(() => readOfflineQueue());
  const [offlineSyncState, setOfflineSyncState] = useState("idle");
  const offlineQueueRef = useRef(offlineQueue);
  const offlineSyncRunningRef = useRef(false);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditBusy, setAuditBusy] = useState(false);
  const [dbEnabled, setDbEnabled] = useState(false);
  const [dbReady, setDbReady] = useState(false);
  const [panelHydrating, setPanelHydrating] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" ? window.innerWidth <= 760 : false);
  const [publicMenuSlug, setPublicMenuSlug] = useState(() => typeof window !== "undefined" ? getMenuSlugFromPath(window.location.pathname) : null);
  const [publicMenuUnavailable, setPublicMenuUnavailable] = useState(null);
  const [trackingPedidoId, setTrackingPedidoId] = useState(() => typeof window !== "undefined" ? getTrackingPedidoIdFromPath(window.location.pathname) : null);
  const [menuTrackingPedidoId, setMenuTrackingPedidoId] = useState(() => typeof window !== "undefined" ? getTrackingFromSearch(window.location.search) : null);
  const [staffSlug, setStaffSlug] = useState(() => typeof window !== "undefined" ? getStaffSlugFromPath(window.location.pathname) : null);
  const [comercioLoginSlug, setComercioLoginSlug] = useState(() => typeof window !== "undefined" ? getComercioLoginSlugFromPath(window.location.pathname) : null);
  const [isDeliveryRoute, setIsDeliveryRoute] = useState(() => typeof window !== "undefined" ? isDeliveryLoginPath(window.location.pathname) : false);
  const [isMozoRoute, setIsMozoRoute] = useState(() => typeof window !== "undefined" ? isMozoLoginPath(window.location.pathname) : false);
  const [isLoginRoute, setIsLoginRoute] = useState(() => typeof window !== "undefined" ? isAdminLoginPath(window.location.pathname) : false);
  const [isSignupRoute, setIsSignupRoute] = useState(() => typeof window !== "undefined" ? isSignupPath(window.location.pathname) : false);
  const [isPasswordRecoveryRoute, setIsPasswordRecoveryRoute] = useState(() => typeof window !== "undefined" ? isPasswordRecoveryPath(window.location.pathname) : false);
  const [isPasswordResetRoute, setIsPasswordResetRoute] = useState(() => typeof window !== "undefined" ? isPasswordResetPath(window.location.pathname) : false);
  const [isEmailVerificationRoute, setIsEmailVerificationRoute] = useState(() => typeof window !== "undefined" ? isEmailVerificationPath(window.location.pathname) : false);
  const [isSubscriptionSuccessRoute, setIsSubscriptionSuccessRoute] = useState(() => typeof window !== "undefined" ? isSubscriptionSuccessPath(window.location.pathname) : false);
  const [isMesasRoute, setIsMesasRoute] = useState(() => typeof window !== "undefined" ? isMesasPath(window.location.pathname) : false);
  const [isLandingRoute, setIsLandingRoute] = useState(() => typeof window !== "undefined" ? isLandingPath(window.location.pathname) : false);
  const [lastTrackingByComercio, setLastTrackingByComercio] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(TRACKING_BY_COMERCIO_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });
  const [showMenuQrModal, setShowMenuQrModal] = useState(false);
  const [menuQrDataUrl, setMenuQrDataUrl] = useState("");
  const [menuQrLoading, setMenuQrLoading] = useState(false);
  const [menuQrError, setMenuQrError] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmActionBusy, setConfirmActionBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const hasPanelAuth = Boolean(session?.usuario && session?.authPassword);
  const canUsePedidosPanel = hasPanelAuth && session?.role !== "mozo";
  const canUseUsersPanel = hasPanelAuth
    && session?.role !== "mozo"
    && (session?.role !== "delivery" || !session?.deliveryUserId);
  const scopedAccessSlug = comercioLoginSlug || staffSlug;
  const isScopedAccessRoute = !session && Boolean(scopedAccessSlug);
  const isAccountEmailRoute = isPasswordRecoveryRoute || isPasswordResetRoute || isEmailVerificationRoute;
  const isAuthOnlyRoute = !session && (isLoginRoute || isSignupRoute || isAccountEmailRoute || ((isDeliveryRoute || isMozoRoute) && !staffSlug));
  const isPublicLandingRoute = !session && isLandingRoute;
  const isDemoMenuRoute = publicMenuSlug === DEMO_MENU_SLUG;
  const isPublicSignupRoute = !session && isSignupRoute;
  const publicComercioSlug = publicMenuSlug;
  const isPublicComercioRoute = !session && Boolean(publicMenuSlug);
  const isPublicTrackingRoute = !session && Boolean(trackingPedidoId);
  const isAnonymousNonPublicRoute = !session && !isScopedAccessRoute && !isPublicComercioRoute && !isPublicTrackingRoute && !isPublicLandingRoute && !isPublicSignupRoute;
  const publicPedidoTrackingId = !session ? (trackingPedidoId || menuTrackingPedidoId || null) : null;
  const syncPedidosNowRef = useRef(() => { });
  const syncComerciosNowRef = useRef(() => { });
  const syncUsersNowRef = useRef(() => { });
  const dataRef = useRef(data);
  const pedidoUpdateInFlightRef = useRef(0);
  const dirtyPedidoStateRef = useRef(new Map());
  const comercioUpdateInFlightRef = useRef(0);
  const commerceSavePendingRef = useRef(new Map());
  const commerceSaveFailedRef = useRef(new Map());
  const [commerceSaveStates, setCommerceSaveStates] = useState({});
  const lastPersistComercioErrorAtRef = useRef(0);
  const dirtyComercioIdsRef = useRef(new Set());
  const dirtyComercioStateRef = useRef(new Map());
  const lastLocalComercioMutationAtRef = useRef(0);
  const commercePersistTimerRef = useRef(null);
  const pendingPersistComercioRef = useRef(null);
  const pedidosSeenRef = useRef(new Set());
  const pedidosSeenReadyRef = useRef(false);
  const pedidosPanelScopeKeyRef = useRef("");
  const pedidosPanelOpenedAtRef = useRef(0);
  const pushSyncingRef = useRef(false);
  const webPushKeyWarnedRef = useRef(false);
  const panelMoreRef = useRef(null);
  const mobileMoreRef = useRef(null);
  const mobileMoreTriggerRef = useRef(null);
  const mobileSettingsNavTriggerRef = useRef(null);
  const isHttpBackendConfigured = Boolean(String(import.meta.env.VITE_API_BASE_URL || "").trim());
  function notify(message, tone = "info") {
    const text = String(message || "").trim();
    if (!text) return;
    const id = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    setToasts(prev => [...prev, { id, message: text, tone }].slice(-4));
    if (typeof window !== "undefined") {
      window.setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4200);
    }
  }
  function closeToast(id) {
    setToasts(prev => prev.filter(t => t.id !== id));
  }
  function closeConfirmAction() {
    if (confirmActionBusy) return;
    const action = confirmAction;
    if (typeof action?.onCancel === "function") action.onCancel();
    setConfirmAction(null);
  }
  function askAlert({ title, message, confirmLabel = "Entendido", tone = "info" }) {
    setConfirmAction({
      title: String(title || "Aviso"),
      message: String(message || ""),
      confirmLabel: String(confirmLabel || "Entendido"),
      cancelLabel: "",
      onConfirm: () => { },
      onCancel: null,
      danger: tone === "error",
      alertOnly: true,
    });
  }
  function askConfirm({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel, danger = true }) {
    setConfirmActionBusy(false);
    setConfirmAction({
      title: String(title || "Confirmar accion"),
      message: String(message || ""),
      confirmLabel: String(confirmLabel || "Confirmar"),
      cancelLabel: String(cancelLabel || "Cancelar"),
      onConfirm: typeof onConfirm === "function" ? onConfirm : () => { },
      onCancel: typeof onCancel === "function" ? onCancel : null,
      danger: danger !== false,
      alertOnly: false,
    });
  }
  function confirmAsync({ title, message, confirmLabel, cancelLabel, danger = true }) {
    return new Promise((resolve) => {
      askConfirm({
        title,
        message,
        confirmLabel,
        cancelLabel,
        danger,
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
  }
  function markComercioLocalDirty(comercio, options = {}) {
    const normalized = normalizeComercioModel(comercio);
    const comercioId = Number(normalized?.id);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return normalized;
    const computeSignature = options?.computeSignature !== false;
    const previousState = dirtyComercioStateRef.current.get(comercioId) || {};
    lastLocalComercioMutationAtRef.current = Date.now();
    dirtyComercioIdsRef.current.add(comercioId);
    dirtyComercioStateRef.current.set(comercioId, {
      ...previousState,
      signature: computeSignature ? buildComercioSyncSignature(normalized) : (previousState.signature || ""),
      until: Date.now() + 8000,
      mismatchCount: 0,
      warned: false,
      lastSaveOk: false,
    });
    return normalized;
  }
  async function runConfirmAction() {
    const action = confirmAction;
    if (!action || confirmActionBusy) return;
    setConfirmActionBusy(true);
    try {
      await action.onConfirm();
    } finally {
      setConfirmActionBusy(false);
      setConfirmAction(null);
    }
  }
  function fileToDataUrl(file, onProgress) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (event) => {
        if (!event?.lengthComputable || typeof onProgress !== "function") return;
        const ratio = event.total > 0 ? event.loaded / event.total : 0;
        const percent = Math.max(0, Math.min(100, Math.round(ratio * 100)));
        onProgress(percent);
      };
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
      reader.readAsDataURL(file);
    });
  }
  function getDataUrlApproxBytes(dataUrl) {
    const raw = String(dataUrl || "");
    const commaIdx = raw.indexOf(",");
    if (commaIdx < 0) return raw.length;
    const base64 = raw.slice(commaIdx + 1);
    const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
    return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  }
  async function optimizeMenuItemImage(file, onProgress) {
    if (typeof onProgress === "function") onProgress(8);
    const base = await fileToDataUrl(file, (filePercent) => {
      if (typeof onProgress !== "function") return;
      const mapped = 8 + Math.round((Math.max(0, Math.min(100, filePercent)) * 54) / 100);
      onProgress(mapped);
    });
    if (typeof window === "undefined") return base;
    if (typeof onProgress === "function") onProgress(70);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo cargar la imagen"));
      i.src = base;
    });
    if (typeof onProgress === "function") onProgress(84);
    const maxWidth = 900;
    const maxHeight = 900;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return base;

    const maxBytes = 420 * 1024;
    let scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    let quality = 0.86;
    let output = "";

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      output = canvas.toDataURL("image/jpeg", quality);
      const approxBytes = getDataUrlApproxBytes(output);
      if (approxBytes <= maxBytes) break;
      if (quality > 0.58) {
        quality = Math.max(0.58, quality - 0.08);
      } else {
        scale *= 0.84;
      }
    }
    if (typeof onProgress === "function") onProgress(95);
    return output || base;
  }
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
  function withToasts(node) {
    return <>{node}<ConnectionSyncBanner online={isOnline} pendingCount={offlineQueue.length} state={offlineSyncState} onRetry={() => flushOfflineQueue(true)} /><ToastStack toasts={toasts} onClose={closeToast} /></>;
  }
  const lazySharedUi = {
    Btn,
    Chip,
    Dot,
    Avatar,
    Divider,
    Checkbox,
    Field,
    Modal,
    ContactoClientePanel,
    HorarioStatus,
    notify,
    askAlert,
    askConfirm,
    confirmAsync,
    S,
    R,
  };
  const lazySharedUtils = {
    timeAgo,
    normalizeText,
    sanitizeHorarios,
    formatHorarioDisplay,
    isAbierto,
    getHorarioHoy,
    getHorarioHoyDisplay,
    parsePositiveInt,
    getWhatsAppUrl,
    getWhatsAppComprobanteUrl,
    getPagoEstadoInfo,
  };

  useEffect(() => {
    clearLegacyLocalOrderStorage();
  }, []);

  useEffect(() => {
    offlineQueueRef.current = offlineQueue;
  }, [offlineQueue]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const updateConnection = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      if (online) window.setTimeout(() => flushOfflineQueue(), 150);
    };
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    const interval = window.setInterval(() => {
      if (navigator.onLine && offlineQueueRef.current.length > 0) flushOfflineQueue();
    }, 12000);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
      window.clearInterval(interval);
    };
  }, [dbEnabled, dbReady]);

  useEffect(() => {
    if (!panelMoreOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!panelMoreRef.current?.contains(event.target) && !mobileMoreRef.current?.contains(event.target)) setPanelMoreOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setPanelMoreOpen(false);
      (mobileMoreTriggerRef.current || panelMoreRef.current?.querySelector('[aria-haspopup="menu"]'))?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [panelMoreOpen]);

  useEffect(() => {
    if (!mobileSettingsNavOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setMobileSettingsNavOpen(false);
      mobileSettingsNavTriggerRef.current?.focus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileSettingsNavOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => setGlobalAnnouncementClock(Date.now()), 30 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!dbEnabled || !dbReady) return undefined;
    let cancelled = false;
    fetchPublicSubscriptionPlans().then(({ data: plans, error }) => {
      if (cancelled || error || !Array.isArray(plans)) return;
      setSubscriptionPlans(mergeSubscriptionPlanDetails(plans));
    });
    return () => { cancelled = true; };
  }, [dbEnabled, dbReady]);

  useEffect(() => {
    if (!dbEnabled || !dbReady) {
      setGlobalAnnouncements([]);
      return undefined;
    }
    // En la consola de Superadmin necesitamos conservar también los avisos
    // pausados; allí se cargan con el endpoint administrativo.
    if (appView === "admin-sa" && session?.role === "superadmin") return undefined;
    let cancelled = false;
    const load = async () => {
      const { data: result, error } = await fetchPublicGlobalAnnouncements();
      if (!cancelled && !error) setGlobalAnnouncements(Array.isArray(result) ? result : []);
    };
    load();
    const timer = window.setInterval(load, 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [dbEnabled, dbReady, appView, session?.role]);

  useEffect(() => {
    if (appView !== "admin-sa" || session?.role !== "superadmin" || !(dbEnabled && dbReady) || !session?.usuario || !session?.authPassword) return;
    let cancelled = false;
    getGlobalAnnouncementsSecure({ auth: { usuario: session.usuario, password: session.authPassword, role: session.role, comercioId: session.comercioId || null } }).then(({ data: result, error }) => {
      if (!cancelled && !error && Array.isArray(result?.announcements)) setGlobalAnnouncements(result.announcements);
    });
    return () => { cancelled = true; };
  }, [appView, session?.role, session?.usuario, session?.authPassword, dbEnabled, dbReady]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const base = loadUsersRaw();
      const secured = await secureUsers(base);
      if (cancelled) return;
      setUsers(secured);
      setUsersReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !usersReady) return;
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }, [users, usersReady]);

  useEffect(() => {
    if (modal === "addItem" || modal === "editItem") return;
    setItemImageBusy(false);
    setItemImageMsg("");
    setItemImageMsgTone("info");
    setItemImageProgress(0);
  }, [modal]);

  useEffect(() => {
    if (modal === "addItem") setProductAdvancedOpen(false);
    if (modal === "editItem") setProductAdvancedOpen(true);
  }, [modal]);

  useEffect(() => {
    if (modal !== "addItem" && modal !== "editItem") {
      setProductFormInitialSignature("");
      return;
    }
    setProductEditorStep("basico");
    setProductFormInitialSignature(JSON.stringify(form));
  }, [modal]);

  useEffect(() => {
    if (tab !== "edicion" || editTab !== "menu") return undefined;
    const timer = window.setInterval(() => setMenuSaveClock(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, [tab, editTab]);

  useEffect(() => {
    const expiresAt = Number(lastDeletedMenuItem?.expiresAt || 0);
    if (!expiresAt) return undefined;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      setLastDeletedMenuItem(null);
      return undefined;
    }
    const timer = window.setTimeout(() => setLastDeletedMenuItem(null), remaining);
    return () => window.clearTimeout(timer);
  }, [lastDeletedMenuItem]);

  useEffect(() => {
    if (menuEditMode && tab === "edicion" && editTab === "menu") return;
    setMenuSortMode(false);
    setMenuDragData(null);
    setMenuDropTarget(null);
    setSelectedMenuItems(new Set());
  }, [menuEditMode, tab, editTab]);

  useEffect(() => {
    if (tab === "edicion") setMenuEditMode(true);
  }, [tab, editTab]);

  useEffect(() => {
    if (session?.role === "comercio" && configurationDirty) return;
    savePersistedComercios(data);
  }, [data, configurationDirty, session?.role, tab]);

  useEffect(() => {
    savePersistedPedidos(pedidos);
  }, [pedidos]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    if (typeof window === "undefined" || Object.keys(lastTrackingByComercio).length === 0) return;
    window.localStorage.setItem(TRACKING_BY_COMERCIO_KEY, JSON.stringify(lastTrackingByComercio));
  }, [lastTrackingByComercio]);

  useEffect(() => {
    if (!usersReady) {
      setSessionRestoreDone(typeof window === "undefined");
      return;
    }
    let cancelled = false;
    (async () => {
      if (session) {
        if (!cancelled) setSessionRestoreDone(true);
        return;
      }
      const stored = loadPersistedSession();
      if (cancelled) return;
      if (stored) {
        const restored = toSessionUser(stored, stored.authPassword);
        setSession(restored);
        const storedComercioId = Number(stored.comercioId ?? (restored.role === "comercio" ? restored.id : 0));
        if (Number.isFinite(storedComercioId) && storedComercioId > 0) {
          setCid(storedComercioId);
        }
      }
      setSessionRestoreDone(true);
    })();
    return () => { cancelled = true; };
  }, [usersReady, users, session, isHttpBackendConfigured]);

  useEffect(() => {
    if (typeof window === "undefined" || !sessionRestoreDone) return;
    if (session && session.usuario) {
      savePersistedSession(session);
      return;
    }
    clearPersistedSession();
  }, [session, sessionRestoreDone]);

  useEffect(() => {
    if (typeof window === "undefined" || !sessionRestoreDone) return;
    savePersistedSelectedComercioId(cid);
  }, [cid, sessionRestoreDone]);

  useEffect(() => {
    if (!session || session.role !== "delivery") return;
    if (session.deliveryUserId) return;
    const resolvedDeliveryUserId = resolveSessionDeliveryUserId(session, users);
    if (!resolvedDeliveryUserId) return;
    setSession(prev => {
      if (!prev || prev.role !== "delivery" || prev.deliveryUserId) return prev;
      return { ...prev, deliveryUserId: resolvedDeliveryUserId };
    });
  }, [session, users]);

  useEffect(() => {
    saveNotificationsEnabled(notificationsEnabled);
  }, [notificationsEnabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncPermission = () => setNotificationPermission(getBrowserNotificationPermission());
    const syncPushSupport = () => setPushSupported(canUseWebPush());
    syncPermission();
    syncPushSupport();
    window.addEventListener("focus", syncPermission);
    window.addEventListener("focus", syncPushSupport);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", syncPermission);
      document.addEventListener("visibilitychange", syncPushSupport);
    }
    return () => {
      window.removeEventListener("focus", syncPermission);
      window.removeEventListener("focus", syncPushSupport);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", syncPermission);
        document.removeEventListener("visibilitychange", syncPushSupport);
      }
    };
  }, []);

  useEffect(() => {
    const canPrompt = Boolean(session && (session.role === "comercio" || session.role === "superadmin"));
    if (!canPrompt || !notificationsEnabled) return;
    if (notificationPermission !== "default") return;
    let cancelled = false;
    requestBrowserNotificationPermission().then(permission => {
      if (cancelled) return;
      setNotificationPermission(permission);
      if (permission === "granted") {
        notify("Notificaciones activadas para pedidos nuevos.", "success");
      } else if (permission === "denied") {
        setNotificationsEnabled(false);
        notify("Notificaciones bloqueadas. Activalas en tu navegador.", "error");
      }
    });
    return () => { cancelled = true; };
  }, [session, notificationsEnabled, notificationPermission]);

  useEffect(() => {
    const isPanelSesion = Boolean(session && (session.role === "comercio" || session.role === "superadmin"));
    if (!isPanelSesion || !pushSupported) return;
    let cancelled = false;
    (async () => {
      const current = await getExistingWebPushSubscription();
      if (cancelled) return;
      if (current?.endpoint) {
        setPushEndpoint(String(current.endpoint));
      }
      if (!notificationsEnabled && current?.endpoint) {
        const { error } = await setPushSubscriptionEnabledByEndpoint(current.endpoint, false);
        if (error) console.error("No se pudo desactivar suscripcion push por endpoint:", error.message || error);
      }
    })();
    return () => { cancelled = true; };
  }, [session, pushSupported, notificationsEnabled]);

  useEffect(() => {
    const isPanelSesion = Boolean(session && (session.role === "comercio" || session.role === "superadmin"));
    if (!isPanelSesion || !notificationsEnabled || notificationPermission !== "granted") return;
    if (!pushSupported) return;
    if (!getWebPushPublicKey()) {
      webPushKeyWarnedRef.current = true;
      return;
    }
    if (!dbEnabled || !dbReady) return;
    let cancelled = false;
    (async () => {
      if (pushSyncingRef.current) return;
      pushSyncingRef.current = true;
      const ensured = await ensureWebPushSubscription();
      pushSyncingRef.current = false;
      if (cancelled) return;
      if (ensured.error) {
        console.error("No se pudo registrar Web Push:", ensured.error.message || ensured.error);
        notify("No se pudieron activar las notificaciones push. Recarga la pagina e intenta nuevamente.", "error");
        return;
      }
      const endpoint = String(ensured.endpoint || "").trim();
      if (!endpoint) return;
      setPushEndpoint(endpoint);
      const scopeComercioId = session.role === "comercio"
        ? Number(session.comercioId ?? session.id)
        : null;
      const { error } = await upsertPushSubscription({
        comercioId: scopeComercioId,
        userId: session.id,
        usuario: session.usuario,
        subscription: ensured.subscription,
        enabled: true,
      });
      if (cancelled) return;
      if (error) {
        console.error("No se pudo guardar suscripcion push:", error.message || error);
        notify("Las notificaciones push se activaron pero no se pudieron sincronizar. Pueden no llegar si cerras la app.", "error");
      }
    })();
    return () => { cancelled = true; };
  }, [
    session,
    notificationsEnabled,
    notificationPermission,
    pushSupported,
    dbEnabled,
    dbReady,
  ]);

  useLayoutEffect(() => {
    if (hasPanelAuth) {
      setPanelRequestAuth({
        usuario: String(session?.usuario || ""),
        password: String(session?.authPassword || ""),
        role: String(session?.role || ""),
        comercioId: Number(session?.comercioId || 0) || null,
      });
    } else {
      setPanelRequestAuth(null);
    }
  }, [hasPanelAuth, session?.usuario, session?.authPassword, session?.role, session?.comercioId]);

  useEffect(() => {
    if (!hasPanelAuth && publicPedidoTrackingId) {
      setPublicTrackingPedidoId(publicPedidoTrackingId);
    } else {
      setPublicTrackingPedidoId(null);
    }
  }, [hasPanelAuth, publicPedidoTrackingId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsMobile(window.innerWidth <= 760);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      setPanelMoreOpen(false);
      setMobileSettingsNavOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    if (!usersReady || !sessionRestoreDone) return;
    let cancelled = false;

    async function initDb() {
      try {
        if (isDemoMenuRoute) {
          setDbEnabled(false);
          setPublicMenuUnavailable(null);
          return;
        }
        if (!canUseDb()) {
          setDbEnabled(false);
          return;
        }

        setDbEnabled(true);

        if (isAuthOnlyRoute || isPublicLandingRoute || isAnonymousNonPublicRoute) return;

        const canLoadPedidos = canUsePedidosPanel || Boolean(publicPedidoTrackingId);
        const canLoadUsers = canUseUsersPanel;
        const pedidosPromise = canLoadPedidos ? fetchPedidos() : Promise.resolve({ data: [], error: null });
        const usersPromise = canLoadUsers ? fetchPanelUsers() : Promise.resolve({ data: null, error: null });
        const comerciosPromise = isScopedAccessRoute
          ? fetchPublicComercioAccessBySlug(scopedAccessSlug)
          : isPublicComercioRoute
            ? fetchPublicComercioBySlug(publicComercioSlug)
          : isPublicTrackingRoute
            ? Promise.resolve({ data: [], error: null })
          : fetchComercios();
        const [comerciosRes, pedidosRes, usersRes] = await Promise.all([comerciosPromise, pedidosPromise, usersPromise]);
        if (cancelled) return;

        const unavailableMenu = isPublicComercioRoute && comerciosRes.error?.details?.reason === "subscription_expired"
          ? comerciosRes.error.details
          : null;
        if (unavailableMenu) {
          setPublicMenuUnavailable(unavailableMenu);
          comerciosRes.error = null;
        } else if (isPublicComercioRoute) {
          setPublicMenuUnavailable(null);
        }

        if (comerciosRes.error) { console.error("Error cargando comercios:", comerciosRes.error.message); notify("Error al cargar los comercios. Verifica la conexión.", "error"); }
        if (pedidosRes.error) { console.error("Error cargando pedidos:", pedidosRes.error.message); notify("Error al cargar los pedidos. Verifica la conexión.", "error"); }
        if (usersRes.error) { console.error("Error cargando usuarios:", usersRes.error.message); notify("Error al cargar los usuarios.", "error"); }

        const comerciosDesdeDb = isPublicComercioRoute || isScopedAccessRoute
          ? (comerciosRes.data ? [comerciosRes.data] : [])
          : (Array.isArray(comerciosRes.data) ? comerciosRes.data : []);
        const comerciosNoEliminados = comerciosDesdeDb.filter(c => !isComercioSoftDeleted(c));
        if (comerciosDesdeDb.length > 0 || (Array.isArray(comerciosRes.data) && !isPublicTrackingRoute)) {
          setData(prev => mergeFetchedComercios(comerciosDesdeDb, prev, {
            dirtyIds: dirtyComercioIdsRef.current,
            dirtyState: dirtyComercioStateRef.current,
          }));
        }
        if (Array.isArray(pedidosRes.data)) {
          setPedidos(prev => mergeFetchedPedidos(pedidosRes.data, prev, {
            localLocks: dirtyPedidoStateRef.current,
            preserveLocal: isPublicTrackingRoute || Boolean(publicPedidoTrackingId),
          }));
        }
        if (Array.isArray(usersRes.data)) {
          setUsers(mergeFetchedUsers(usersRes.data, comerciosNoEliminados));
        }
      } catch (error) {
        console.error("Error durante la inicializacion de datos:", error?.message || error);
      } finally {
        if (!cancelled) {
          setDbReady(true);
          if (session) setPanelHydrating(false);
        }
      }
    }

    initDb();
    return () => { cancelled = true; };
  }, [usersReady, sessionRestoreDone, canUsePedidosPanel, canUseUsersPanel, publicPedidoTrackingId, isAuthOnlyRoute, isPublicLandingRoute, isAnonymousNonPublicRoute, isScopedAccessRoute, scopedAccessSlug, isPublicComercioRoute, isPublicTrackingRoute, publicComercioSlug, isDemoMenuRoute]);

  useEffect(() => {
    if (!trackingPedidoId) return;
    const pedido = pedidos.find(p => getPedidoTrackingKey(p) === String(trackingPedidoId) || String(p.id) === String(trackingPedidoId));
    const targetCid = Number(pedido?.comercioId);
    if (!Number.isFinite(targetCid) || targetCid <= 0) return;
    if (data.some(c => Number(c.id) === targetCid)) return;
    let cancelled = false;
    fetchPublicComercioById(targetCid).then(({ data: comercio, error }) => {
      if (cancelled || error || !comercio) return;
      setData(prev => {
        if (prev.some(c => Number(c.id) === Number(comercio.id))) return prev;
        return [...prev, normalizeComercioModel(comercio)];
      });
    });
    return () => { cancelled = true; };
  }, [trackingPedidoId, pedidos, data]);



  useEffect(() => {
    if (!usersReady) return;
    const nonComercioUsers = users.filter(u => normalizePanelRole(u?.role) !== "comercio");
    const comercioUsersFromData = (data || []).map(getComercioAdminUser).filter(Boolean);

    if (comercioUsersFromData.length > 0) {
      const next = [...nonComercioUsers, ...comercioUsersFromData];
      if (!usersListSame(next, users)) setUsers(next);
      return;
    }

    const comercioIds = new Set((data || []).filter(c => !isComercioSoftDeleted(c)).map(c => Number(c.id)));
    const filtered = users.filter(u => {
      const role = normalizePanelRole(u?.role);
      if (!isComercioScopedRole(role)) return true;
      return comercioIds.has(getUserComercioId(u));
    });
    if (!usersListSame(filtered, users)) setUsers(filtered);
  }, [data, users, usersReady]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncPath = () => {
      let path = window.location.pathname;
      const legacyMozoMatch = path.match(/^\/([^/]+)\/mozo\/?$/i);
      if (legacyMozoMatch) {
        path = `/${legacyMozoMatch[1]}/mozos`;
        window.history.replaceState({}, "", `${path}${window.location.search || ""}`);
      }
      setPublicMenuSlug(getMenuSlugFromPath(path));
      setPublicMenuUnavailable(null);
      setTrackingPedidoId(getTrackingPedidoIdFromPath(path));
      setMenuTrackingPedidoId(getTrackingFromSearch(window.location.search));
      setStaffSlug(getStaffSlugFromPath(path));
      setComercioLoginSlug(getComercioLoginSlugFromPath(path));
      setIsDeliveryRoute(isDeliveryLoginPath(path));
      setIsMozoRoute(isMozoLoginPath(path));
      setIsLoginRoute(isAdminLoginPath(path));
      setIsSignupRoute(isSignupPath(path));
      setIsPasswordRecoveryRoute(isPasswordRecoveryPath(path));
      setIsPasswordResetRoute(isPasswordResetPath(path));
      setIsEmailVerificationRoute(isEmailVerificationPath(path));
      setIsSubscriptionSuccessRoute(isSubscriptionSuccessPath(path));
      setIsMesasRoute(isMesasPath(path));
      setIsLandingRoute(isLandingPath(path));
      setRouteReady(true);
    };
    syncPath();
    window.addEventListener("popstate", syncPath);
    return () => window.removeEventListener("popstate", syncPath);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !usersReady || !sessionRestoreDone) return;
    const path = window.location.pathname;
    const isPublicPath = getMenuSlugFromPath(path) !== null || getTrackingPedidoIdFromPath(path) !== null;
    const scopedLoginSlug = getComercioLoginSlugFromPath(path);
    const scopedStaffSlug = getStaffSlugFromPath(path);
    const isScopedAccess = Boolean(scopedLoginSlug || scopedStaffSlug);
    const isMesas = isMesasPath(path);

    if (!session && isMesas) {
      window.history.pushState({}, "", "/login");
      setIsLoginRoute(true);
      setIsDeliveryRoute(false);
      setIsMozoRoute(false);
      setIsMesasRoute(false);
      return;
    }
    const isAccountEmailPath = isPasswordRecoveryPath(path) || isPasswordResetPath(path) || isEmailVerificationPath(path);
    if (!session && path !== "/" && path !== "/login" && !isSignupPath(path) && path !== "/delivery" && path !== "/mozo" && !isAccountEmailPath && !isPublicPath && !isScopedAccess) {
      window.history.pushState({}, "", "/login");
      setIsLoginRoute(true);
      setIsDeliveryRoute(false);
      setIsMozoRoute(false);
      return;
    }
    if (isMesas && session) {
      // Mesas requiere un comercio en contexto. Para comercio, lo inferimos del login;
      // para superadmin, si no hay comercio seleccionado volvemos al panel de comercios.
      if (session.role === "comercio" || session.role === "mozo") {
        const sessionComercioId = Number(session.comercioId ?? getUserComercioId(session) ?? 0);
        if (Number.isFinite(sessionComercioId) && sessionComercioId > 0 && Number(cid) !== sessionComercioId) {
          setCid(sessionComercioId);
        }
      }
      if (session.role === "superadmin") {
        const hasSelectedComercio = Number.isFinite(Number(cid)) && Number(cid) > 0;
        if (!hasSelectedComercio) {
          setAppView("admin-sa");
          setIsMesasRoute(false);
          if (path !== "/login") {
            window.history.pushState({}, "", "/login");
            setIsLoginRoute(true);
            setIsLandingRoute(false);
            setIsDeliveryRoute(false);
          }
          return;
        }
      }
      setAppView("mesas");
      setIsMesasRoute(true);
      return;
    }
    if (session && isScopedAccess) {
      if (session.role === "superadmin") {
        setAppView("admin-sa");
        return;
      }
      const sessionComercioId = Number(session.comercioId ?? getUserComercioId(session) ?? session.id ?? 0);
      if (Number.isFinite(sessionComercioId) && sessionComercioId > 0) setCid(sessionComercioId);
      if (session.role === "delivery") setAppView("delivery");
      else if (session.role === "mozo") setAppView("mesas");
      else setAppView("admin-c");
      return;
    }
    if (session && !isDeliveryRoute && !isMozoRoute && !isPublicPath && !isMesas && path !== "/panel") {
      window.history.pushState({}, "", "/panel");
      setIsLoginRoute(false);
      setIsLandingRoute(false);
      setIsDeliveryRoute(false);
      setIsMozoRoute(false);
    }
  }, [session, usersReady, sessionRestoreDone, isDeliveryRoute, isMozoRoute, isSignupRoute, cid]);

  useEffect(() => {
    if (!session || !sessionRestoreDone || appView !== "home") return;
    if (session.role === "superadmin") {
      setAppView("admin-sa");
      return;
    }
    const sessionComercioId = Number(session.comercioId ?? getUserComercioId(session) ?? session.id ?? 0);
    if (Number.isFinite(sessionComercioId) && sessionComercioId > 0) setCid(sessionComercioId);
    if (session.role === "delivery") setAppView("delivery");
    else if (session.role === "mozo") setAppView("mesas");
    else setAppView("admin-c");
  }, [session, sessionRestoreDone, appView]);

  useEffect(() => {
    if (!trackingPedidoId) return;
    const trackingPedido = pedidos.find(p => getPedidoTrackingKey(p) === String(trackingPedidoId) || String(p.id) === String(trackingPedidoId));
    if (!trackingPedido?.comercioId) return;
    const key = String(trackingPedido.comercioId);
    const pid = String(getPedidoTrackingKey(trackingPedido) || trackingPedido.id);
    setLastTrackingByComercio(prev => prev[key] === pid ? prev : { ...prev, [key]: pid });
  }, [trackingPedidoId, pedidos]);

  useEffect(() => {
    if (!dbEnabled || !dbReady || session || !trackingPedidoId) return;
    const trackingPedido = pedidos.find(p => getPedidoTrackingKey(p) === String(trackingPedidoId) || String(p.id) === String(trackingPedidoId));
    const comercioId = Number(trackingPedido?.comercioId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) return;
    if (data.some(c => Number(c?.id) === comercioId)) return;
    let cancelled = false;
    (async () => {
      const { data: comercioPublico, error } = await fetchPublicComercioById(comercioId);
      if (cancelled || error || !comercioPublico) return;
      const normalized = normalizeComercioModel(comercioPublico);
      setData(prev => prev.some(c => Number(c?.id) === comercioId) ? prev : [...prev, normalized]);
    })();
    return () => { cancelled = true; };
  }, [dbEnabled, dbReady, session, trackingPedidoId, pedidos, data]);

  useEffect(() => {
    if (!dbEnabled || !dbReady || isAuthOnlyRoute || isScopedAccessRoute || isPublicLandingRoute || isAnonymousNonPublicRoute || isDemoMenuRoute) return;
    let cancelled = false;
    let pedidosSyncTimer = null;
    let comerciosSyncTimer = null;
    let usersSyncTimer = null;
    let syncingPedidos = false;
    let syncingComercios = false;
    let syncingUsers = false;
    let pedidosErrorStreak = 0;
    let comerciosErrorStreak = 0;
    let usersErrorStreak = 0;
    let pedidosForcePending = false;
    let comerciosForcePending = false;
    let usersForcePending = false;
    const allowPedidosSync = canUsePedidosPanel || Boolean(publicPedidoTrackingId);
    const allowUsersSync = canUseUsersPanel;
    const getRetryDelayMs = (streak) => Math.min(120000, 4000 * (2 ** Math.min(5, Math.max(0, streak - 1))));
    const pageCanSync = () => {
      const visible = typeof document === "undefined" || document.visibilityState === "visible";
      const online = typeof navigator === "undefined" || navigator.onLine !== false;
      return visible && online;
    };
    const reportSyncError = (resource, error, streak) => {
      if (streak !== 1 && streak % 5 !== 0) return;
      console.warn(`Sincronizacion de ${resource} pendiente; se reintentara automaticamente:`, error?.message || error);
    };

    const syncPedidos = async (force = false) => {
      if (!allowPedidosSync) return;
      if (!pageCanSync()) return;
      if (syncingPedidos) return;
      if (pedidoUpdateInFlightRef.current > 0) {
        if (force) queuePedidosSync({ force: true, delayMs: 220 });
        return;
      }
      syncingPedidos = true;
      const pedidosRes = await fetchPedidos();
      syncingPedidos = false;
      if (cancelled) return;
      if (pedidoUpdateInFlightRef.current > 0) return;
      if (pedidosRes.error) {
        pedidosErrorStreak += 1;
        reportSyncError("pedidos", pedidosRes.error, pedidosErrorStreak);
        queuePedidosSync({ force: true, delayMs: getRetryDelayMs(pedidosErrorStreak) });
      } else if (Array.isArray(pedidosRes.data)) {
        pedidosErrorStreak = 0;
        setPedidos(prev => mergeFetchedPedidos(pedidosRes.data, prev, {
          localLocks: dirtyPedidoStateRef.current,
          preserveLocal: isPublicTrackingRoute || Boolean(publicPedidoTrackingId),
        }));
      }
    };

    const syncComercios = async (force = false) => {
      if (!pageCanSync()) return;
      if (syncingComercios) return;
      if (comercioUpdateInFlightRef.current > 0) return;
      if (!force && Date.now() - lastLocalComercioMutationAtRef.current < 1200) return;
      if (isPublicTrackingRoute && !isPublicComercioRoute) return;
      syncingComercios = true;
      const comerciosRes = isPublicComercioRoute
        ? await fetchPublicComercioBySlug(publicComercioSlug)
        : await fetchComercios();
      syncingComercios = false;
      if (cancelled) return;
      if (comercioUpdateInFlightRef.current > 0) return;
      if (!force && Date.now() - lastLocalComercioMutationAtRef.current < 1200) return;
      if (comerciosRes.error) {
        const unavailableMenu = isPublicComercioRoute && comerciosRes.error?.details?.reason === "subscription_expired"
          ? comerciosRes.error.details
          : null;
        if (unavailableMenu) {
          setPublicMenuUnavailable(unavailableMenu);
          return;
        }
        comerciosErrorStreak += 1;
        reportSyncError("comercios", comerciosRes.error, comerciosErrorStreak);
        queueComerciosSync({ force: true, delayMs: getRetryDelayMs(comerciosErrorStreak) });
      } else if (isPublicComercioRoute || Array.isArray(comerciosRes.data)) {
        comerciosErrorStreak = 0;
        if (isPublicComercioRoute) setPublicMenuUnavailable(null);
        const remoteComercios = (isPublicComercioRoute
          ? (comerciosRes.data ? [comerciosRes.data] : [])
          : comerciosRes.data
        ).map(normalizeComercioModel);
        setData(prev => mergeFetchedComercios(remoteComercios, prev, {
          dirtyIds: dirtyComercioIdsRef.current,
          dirtyState: dirtyComercioStateRef.current,
        }));
      }
    };

    const syncUsers = async (force = false) => {
      if (!allowUsersSync) return;
      if (!pageCanSync()) return;
      if (syncingUsers) return;
      syncingUsers = true;
      const usersRes = await fetchPanelUsers();
      syncingUsers = false;
      if (cancelled) return;
      if (usersRes.error) {
        usersErrorStreak += 1;
        reportSyncError("usuarios", usersRes.error, usersErrorStreak);
        queueUsersSync({ force: true, delayMs: getRetryDelayMs(usersErrorStreak) });
        return;
      }
      if (!Array.isArray(usersRes.data)) return;
      usersErrorStreak = 0;

      const comerciosNoEliminados = (dataRef.current || []).filter(c => !isComercioSoftDeleted(c));
      setUsers(mergeFetchedUsers(usersRes.data, comerciosNoEliminados));
    };

    const queuePedidosSync = (options = {}) => {
      const force = options?.force === true;
      const delayMs = Number.isFinite(Number(options?.delayMs)) ? Math.max(0, Number(options.delayMs)) : 180;
      if (pedidosSyncTimer) {
        if (force) pedidosForcePending = true;
        return;
      }
      pedidosForcePending = force;
      pedidosSyncTimer = setTimeout(() => {
        const shouldForce = pedidosForcePending === true;
        pedidosForcePending = false;
        pedidosSyncTimer = null;
        syncPedidos(shouldForce);
      }, delayMs);
    };
    const queueComerciosSync = (options = {}) => {
      const force = options?.force === true;
      const delayMs = Number.isFinite(Number(options?.delayMs)) ? Math.max(0, Number(options.delayMs)) : 180;
      if (comerciosSyncTimer) {
        if (force) comerciosForcePending = true;
        return;
      }
      comerciosForcePending = force;
      comerciosSyncTimer = setTimeout(() => {
        const shouldForce = comerciosForcePending === true;
        comerciosForcePending = false;
        comerciosSyncTimer = null;
        syncComercios(shouldForce);
      }, delayMs);
    };
    const queueUsersSync = (options = {}) => {
      const force = options?.force === true;
      const delayMs = Number.isFinite(Number(options?.delayMs)) ? Math.max(0, Number(options.delayMs)) : 180;
      if (usersSyncTimer) {
        if (force) usersForcePending = true;
        return;
      }
      usersForcePending = force;
      usersSyncTimer = setTimeout(() => {
        const shouldForce = usersForcePending === true;
        usersForcePending = false;
        usersSyncTimer = null;
        syncUsers(shouldForce);
      }, delayMs);
    };

    const pedidosSub = allowPedidosSync ? subscribePedidos(() => queuePedidosSync()) : null;
    const comerciosSub = subscribeComercios(() => queueComerciosSync());
    const pedidosPollMs = session?.role === "superadmin" ? 5000 : 2800;
    const pedidosPoll = allowPedidosSync ? setInterval(() => queuePedidosSync(), pedidosPollMs) : null;
    const comerciosPoll = setInterval(() => queueComerciosSync(), 30000);
    const usersPoll = allowUsersSync ? setInterval(() => queueUsersSync(), 60000) : null;

    syncPedidosNowRef.current = (options = {}) => queuePedidosSync(options);
    syncComerciosNowRef.current = (options = {}) => queueComerciosSync(options);
    syncUsersNowRef.current = (options = {}) => queueUsersSync(options);

    const onWake = () => {
      if (allowPedidosSync) queuePedidosSync();
      queueComerciosSync();
      if (allowUsersSync) queueUsersSync();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") onWake();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("focus", onWake);
      window.addEventListener("online", onWake);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    onWake();

    return () => {
      cancelled = true;
      if (pedidosSyncTimer) clearTimeout(pedidosSyncTimer);
      if (comerciosSyncTimer) clearTimeout(comerciosSyncTimer);
      if (usersSyncTimer) clearTimeout(usersSyncTimer);
      if (pedidosPoll) clearInterval(pedidosPoll);
      clearInterval(comerciosPoll);
      if (usersPoll) clearInterval(usersPoll);
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onWake);
        window.removeEventListener("online", onWake);
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      syncPedidosNowRef.current = () => { };
      syncComerciosNowRef.current = () => { };
      syncUsersNowRef.current = () => { };
      pedidosSub?.unsubscribe?.();
      comerciosSub?.unsubscribe?.();
    };
  }, [dbEnabled, dbReady, canUsePedidosPanel, canUseUsersPanel, publicPedidoTrackingId, isAuthOnlyRoute, isScopedAccessRoute, isPublicLandingRoute, isAnonymousNonPublicRoute, isPublicComercioRoute, isPublicTrackingRoute, publicComercioSlug, session?.role]);

  useEffect(() => {
    const isPanelSesion = Boolean(session && (session.role === "comercio" || session.role === "superadmin"));
    const panelVisible = appView === "admin-c" || appView === "admin-sa";
    const scopeKey = (isPanelSesion && panelVisible)
      ? `${session.role}:${session.comercioId ?? session.id}:${appView}`
      : "";
    if (scopeKey !== pedidosPanelScopeKeyRef.current) {
      pedidosPanelScopeKeyRef.current = scopeKey;
      if (scopeKey) {
        pedidosPanelOpenedAtRef.current = Date.now();
      }
    }
  }, [session, appView]);

  useEffect(() => {
    const isPanelSesion = Boolean(session && (session.role === "comercio" || session.role === "superadmin"));
    const panelVisible = appView === "admin-c" || appView === "admin-sa";
    if (!(isPanelSesion && panelVisible)) {
      pedidosSeenRef.current = new Set();
      pedidosSeenReadyRef.current = false;
      return;
    }
    const pedidosScope = (session.role === "comercio"
      ? pedidos.filter(p => Number(p.comercioId) === Number(session.comercioId ?? session.id))
      : pedidos
    ).filter(p => !isPedidoFinalizado(p));

    const idsActuales = new Set(pedidosScope.map(p => String(p.id)));
    if (!pedidosSeenReadyRef.current) {
      pedidosSeenRef.current = idsActuales;
      pedidosSeenReadyRef.current = true;
      return;
    }

    const nuevos = pedidosScope.filter(p => !pedidosSeenRef.current.has(String(p.id)));
    pedidosSeenRef.current = idsActuales;
    const openedAt = Number(pedidosPanelOpenedAtRef.current || 0);
    const nuevosDesdeApertura = nuevos.filter(p => {
      const ts = new Date(p?.createdAt || p?.hora || 0).getTime();
      return Number.isFinite(ts) && ts >= openedAt;
    });
    if (nuevosDesdeApertura.length === 0) return;

    setNewPedidoAlert(true);
    if (typeof window !== "undefined") {
      window.setTimeout(() => setNewPedidoAlert(false), 4000);
    }
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([90, 60, 120]);
    }
    if (!notificationsEnabled || notificationPermission !== "granted") return;
    if (pushEndpoint) return;

    const ultimoNuevo = [...nuevosDesdeApertura].sort((a, b) => {
      const aTs = new Date(a?.createdAt || a?.hora || 0).getTime();
      const bTs = new Date(b?.createdAt || b?.hora || 0).getTime();
      return bTs - aTs;
    })[0];
    const comercioNombre = data.find(c => Number(c.id) === Number(ultimoNuevo?.comercioId))?.nombre || "Comercio";

    if (nuevosDesdeApertura.length === 1) {
      const cliente = String(ultimoNuevo?.cliente?.nombre || "Cliente");
      const total = Number(ultimoNuevo?.total || 0);
      const totalLabel = Number.isFinite(total) && total > 0 ? `$ ${total.toLocaleString("es-AR")}` : "Nuevo pedido";
      showBrowserNotification({
        title: `Nuevo pedido - ${comercioNombre}`,
        body: `${cliente} - ${totalLabel}`,
        tag: `pedido_${ultimoNuevo?.id || Date.now()}`,
      });
    } else {
      showBrowserNotification({
        title: `${nuevosDesdeApertura.length} pedidos nuevos`,
        body: `Revisa la bandeja de ${comercioNombre}.`,
        tag: `pedidos_batch_${Date.now()}`,
      });
    }
  }, [pedidos, session, appView, notificationsEnabled, notificationPermission, data]);

  useEffect(() => {
    if (!newPedidoAlert || !session) return;
    const panelVisible = appView === "admin-c" || appView === "admin-sa";
    if (!panelVisible) {
      setNewPedidoAlert(false);
      return;
    }
    const pedidosActivos = (session.role === "comercio"
      ? pedidos.filter(p => Number(p.comercioId) === Number(session.comercioId ?? session.id))
      : pedidos
    ).filter(p => !isPedidoFinalizado(p));
    if (pedidosActivos.length === 0) {
      setNewPedidoAlert(false);
    }
  }, [newPedidoAlert, pedidos, session, appView]);

  function persistComercio(comercio, changes = null, options = {}) {
    const normalized = options?.alreadyMarked ? normalizeComercioModel(comercio) : markComercioLocalDirty(comercio);
    const comercioId = Number(normalized?.id);
    const reportSaveState = (state) => setCommerceSaveStates(prev => ({ ...prev, [comercioId]: state }));
    if (!dbEnabled || !dbReady) {
      reportSaveState('local');
      return;
    }
    commerceSavePendingRef.current.set(comercioId, (commerceSavePendingRef.current.get(comercioId) || 0) + 1);
    reportSaveState('saving');
    const signature = buildComercioSyncSignature(normalized);
    const hasPatch = Number.isFinite(comercioId) && comercioId > 0 && isPlainObject(changes) && Object.keys(changes).length > 0;
    if (Number.isFinite(comercioId) && comercioId > 0) {
      dirtyComercioStateRef.current.set(comercioId, {
        ...(dirtyComercioStateRef.current.get(comercioId) || {}),
        signature,
        mismatchCount: 0,
        warned: false,
        lastSaveOk: false,
        until: Date.now() + 8000,
      });
    }
    comercioUpdateInFlightRef.current += 1;
    let syncDelayMs = 1400;
    let forceSync = false;
    const persistRequest = hasPatch
      ? updateComercio(comercioId, changes).then((result) => {
        if (result?.error && [404, 405].includes(Number(result.error.status))) {
          return upsertComercio(normalized);
        }
        return result;
      })
      : upsertComercio(normalized);
    const rememberFailure = () => {
      const existingFailed = commerceSaveFailedRef.current.get(comercioId) || {};
      const currentFailure = changes || normalized;
      commerceSaveFailedRef.current.set(comercioId, {
        ...existingFailed,
        ...currentFailure,
        ...(currentFailure?.contacto ? { contacto: { ...(existingFailed?.contacto || {}), ...currentFailure.contacto } } : {}),
      });
    };
    return persistRequest
      .then(({ error } = {}) => {
        if (error) {
          rememberFailure();
          console.error("Error guardando comercio:", error.message);
          const now = Date.now();
          if (now - lastPersistComercioErrorAtRef.current > 3500) {
            if (Number(error?.status) === 413) {
              notify("No se pudo guardar: la imagen es demasiado pesada para el servidor. Probá con una más liviana.", "error");
            } else {
              notify(`No se pudo guardar en servidor: ${error.message || "error de sincronización"}`, "error");
            }
            lastPersistComercioErrorAtRef.current = now;
          }
          syncDelayMs = 220;
          forceSync = true;
          if (Number.isFinite(comercioId) && comercioId > 0) {
            const currentState = dirtyComercioStateRef.current.get(comercioId) || {};
            dirtyComercioStateRef.current.set(comercioId, {
              ...currentState,
              signature,
              lastSaveOk: false,
            });
          }
        } else {
          if (options?.retryFailed) {
            commerceSaveFailedRef.current.delete(comercioId);
          }
          if (Number.isFinite(comercioId) && comercioId > 0) {
            const currentState = dirtyComercioStateRef.current.get(comercioId) || {};
            dirtyComercioStateRef.current.set(comercioId, {
              ...currentState,
              signature,
              mismatchCount: 0,
              warned: false,
              lastSaveOk: true,
            });
            setLastMenuSavedAt(Date.now());
          }
        }
      })
      .catch((error) => {
        rememberFailure();
        notify(`No se pudo guardar en servidor: ${error?.message || 'Error de conexión'}`, 'error');
      })
      .finally(() => {
        const remaining = Math.max(0, (commerceSavePendingRef.current.get(comercioId) || 1) - 1);
        commerceSavePendingRef.current.set(comercioId, remaining);
        reportSaveState(remaining ? 'saving' : commerceSaveFailedRef.current.has(comercioId) ? 'error' : 'saved');
        comercioUpdateInFlightRef.current = Math.max(0, comercioUpdateInFlightRef.current - 1);
        syncComerciosNowRef.current?.({ force: forceSync, delayMs: syncDelayMs });
      });
  }

  function retryCommerceSave() {
    const current = dataRef.current.find(c => Number(c.id) === Number(cid));
    if (!current || commerceSavePendingRef.current.get(Number(cid))) return;
    const failed = commerceSaveFailedRef.current.get(Number(cid));
    const changes = failed ? Object.fromEntries(Object.keys(failed).map(key => [key, key === 'contacto'
      ? Object.fromEntries(Object.keys(failed.contacto || {}).map(field => [field, current.contacto?.[field]]))
      : current[key]])) : null;
    persistComercio(current, changes, { retryFailed: true });
  }

  function commerceSaveLabel() {
    if (configurationDirty || commerceSaveStates[cid] === 'saving') return 'Guardando…';
    if (commerceSaveStates[cid] === 'error') return 'No se pudo guardar · Reintentar';
    if (commerceSaveStates[cid] === 'local') return 'Guardado en este dispositivo';
    return 'Guardado automáticamente';
  }

  async function persistPedido(pedido, { queueOffline = true } = {}) {
    if (!dbEnabled || !dbReady) {
      return { ok: queueOffline, localOnly: true, data: null, ...(queueOffline ? {} : { error: new Error("No hay conexión con el servidor para registrar el pedido.") }) };
    }
    const { error, data: insertedData } = await createPedido(pedido);
    if (error) {
      console.error("Error guardando pedido:", error.message);
      if (isOfflineConnectionError(error)) {
        if (queueOffline) {
          queueOfflineMutation({ type: "pedido:create", comercioId: pedido?.comercioId, entityId: pedido?.id, payload: pedido, lastError: error.message });
          return { ok: true, localOnly: true, syncError: error, data: null };
        }
        return { ok: false, localOnly: true, syncError: error, error, data: null };
      }
      return { ok: false, error, data: null };
    }
    syncPedidosNowRef.current?.();
    return { ok: true, data: insertedData || null };
  }

  async function persistPedidoChanges(id, changes) {
    if (!dbEnabled || !dbReady) return { ok: true, localOnly: true };
    const { error, data } = await updatePedido(id, changes);
    if (error) {
      console.error("Error actualizando pedido:", error.message);
      if (isOfflineConnectionError(error)) {
        const pedidoActual = pedidos.find((pedido) => String(pedido?.id) === String(id));
        queueOfflineMutation({ type: "pedido:update", comercioId: pedidoActual?.comercioId, entityId: id, payload: changes, lastError: error.message });
        return { ok: true, localOnly: true };
      }
      return { ok: false, error };
    }
    syncPedidosNowRef.current?.();
    return { ok: true, data };
  }

  async function persistDeletePedido(id) {
    if (!dbEnabled || !dbReady) {
      return { ok: true, localOnly: true };
    }
    const { error } = await deletePedidoById(id);
    if (error) {
      console.error("Error eliminando pedido:", error.message);
      if (isOfflineConnectionError(error)) {
        const pedidoActual = pedidos.find((pedido) => String(pedido?.id) === String(id));
        queueOfflineMutation({ type: "pedido:delete", comercioId: pedidoActual?.comercioId, entityId: id, payload: { id }, lastError: error.message });
        return { ok: true, localOnly: true, syncError: error };
      }
      return { ok: false, error };
    }
    syncPedidosNowRef.current?.();
    return { ok: true, data: data || null };
  }

  function queueOfflineMutation(mutation) {
    setOfflineQueue((current) => {
      const next = writeOfflineQueue(enqueueOfflineMutation(current, mutation));
      offlineQueueRef.current = next;
      return next;
    });
    setOfflineSyncState("pending");
  }

  async function flushOfflineQueue(showFeedback = false) {
    if (offlineSyncRunningRef.current || !dbEnabled || !dbReady) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
      return;
    }
    const queued = [...offlineQueueRef.current];
    if (queued.length === 0) {
      setOfflineSyncState("idle");
      return;
    }
    offlineSyncRunningRef.current = true;
    setOfflineSyncState("syncing");
    const remaining = [];
    let completed = 0;
    let conflictFound = false;
    for (let index = 0; index < queued.length; index += 1) {
      const entry = queued[index];
      let result;
      if (entry.type === "pedido:create") result = await createPedido(entry.payload);
      else if (entry.type === "pedido:update") result = await updatePedido(entry.entityId, entry.payload);
      else result = await deletePedidoById(entry.entityId);
      if (!result?.error) {
        completed += 1;
        continue;
      }
      if (Number(result.error.status || 0) === 409) {
        conflictFound = true;
        continue;
      }
      remaining.push({ ...entry, attempts: Number(entry.attempts || 0) + 1, lastError: String(result.error.message || "No se pudo sincronizar") });
      if (isOfflineConnectionError(result.error)) {
        remaining.push(...queued.slice(index + 1));
        setIsOnline(false);
        break;
      }
    }
    const normalizedRemaining = writeOfflineQueue(remaining);
    offlineQueueRef.current = normalizedRemaining;
    setOfflineQueue(normalizedRemaining);
    offlineSyncRunningRef.current = false;
    setOfflineSyncState(normalizedRemaining.length > 0 ? "pending" : "idle");
    if (completed > 0) syncPedidosNowRef.current?.({ force: true, delayMs: 80 });
    if (conflictFound) {
      notify("Un pedido había cambiado en otro dispositivo. Conservamos la versión más reciente del servidor.", "warning");
      syncPedidosNowRef.current?.({ force: true, delayMs: 80 });
    } else if (showFeedback && completed > 0 && normalizedRemaining.length === 0) {
      notify("Todos los cambios pendientes se sincronizaron.", "success");
    }
  }

  useEffect(() => {
    const changed = [];
    const next = data.map(c => {
      const pagosLimpios = stripDisabledPaymentMethods(c.pagos);
      const pagosNormalizados = ensureTransferenciaPago(pagosLimpios);
      if (JSON.stringify(c.pagos || []) === JSON.stringify(pagosNormalizados)) return c;
      const actualizado = normalizeComercioModel({ ...c, pagos: pagosNormalizados });
      changed.push(actualizado);
      return actualizado;
    });

    if (changed.length === 0) return;
    setData(next);
    if (dbEnabled && dbReady) {
      changed.forEach(persistComercio);
    }
  }, [data, dbEnabled, dbReady]);

  // Limpiar notificaciones cuando la app se abre
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.serviceWorker) return;
    const clearNotifications = () => {
      navigator.serviceWorker.controller?.postMessage({ type: "NOTIFICATION_CLEARED" });
    };
    // Enviar mensaje múltiples veces para asegurar que se cierren
    clearNotifications();
    const t1 = setTimeout(clearNotifications, 100);
    const t2 = setTimeout(clearNotifications, 300);
    const t3 = setTimeout(clearNotifications, 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  function schedulePersistComercio(prevComercio, nextComercio, options = {}) {
    const isDebounced = options?.debounce === true;
    const cidNum = Number(nextComercio?.id);
    if (!isDebounced) {
      if (commercePersistTimerRef.current) {
        clearTimeout(commercePersistTimerRef.current);
        commercePersistTimerRef.current = null;
      }
      const base = pendingPersistComercioRef.current?.prev || prevComercio;
      pendingPersistComercioRef.current = null;
      setCommerceSaveStates(previous => ({ ...previous, [cidNum]: 'saving' }));
      const runPersist = () => {
        const normalized = markComercioLocalDirty(nextComercio);
        const changes = buildComercioPatch(base, normalized);
        persistComercio(normalized, changes, { alreadyMarked: true });
      };
      if (typeof window !== "undefined") window.setTimeout(runPersist, 0);
      else runPersist();
      return;
    }

    if (!pendingPersistComercioRef.current) {
      pendingPersistComercioRef.current = { prev: prevComercio, next: nextComercio };
    } else {
      pendingPersistComercioRef.current.next = nextComercio;
    }

    if (commercePersistTimerRef.current) clearTimeout(commercePersistTimerRef.current);
    commercePersistTimerRef.current = setTimeout(() => {
      commercePersistTimerRef.current = null;
      const pending = pendingPersistComercioRef.current;
      pendingPersistComercioRef.current = null;
      if (!pending) return;
      setCommerceSaveStates(previous => ({ ...previous, [cidNum]: 'saving' }));
      const normalized = markComercioLocalDirty(pending.next);
      const changes = buildComercioPatch(pending.prev, normalized);
      persistComercio(normalized, changes, { alreadyMarked: true });
    }, 600);
  }

  const upd = (id, fn) => {
    const deferConfigurationSave = session?.role === "comercio" && tab === "edicion";
    if (deferConfigurationSave && (!configurationDraftBaseRef.current || Number(configurationDraftBaseRef.current.id) !== Number(id))) {
      const current = dataRef.current.find(entry => Number(entry.id) === Number(id));
      configurationDraftBaseRef.current = current ? JSON.parse(JSON.stringify(current)) : null;
    }
    setData(prev => {
      let previous = null;
      let updated = null;
      const next = prev.map(c => {
        if (c.id !== id) return c;
        previous = c;
        updated = markComercioLocalDirty(fn(c), { computeSignature: false });
        return updated;
      });
      if (updated && previous && !deferConfigurationSave) schedulePersistComercio(previous, updated, { debounce: true });
      return next;
    });
    if (deferConfigurationSave) {
      setConfigurationDirty(true);
      setConfigurationChangeVersion(version => version + 1);
    }
    setLastMenuSavedAt(Date.now());
  };

  function saveMerchantConfiguration({ silent = false } = {}) {
    const current = dataRef.current.find(entry => Number(entry.id) === Number(cid));
    if (!current) return;
    const previous = configurationDraftBaseRef.current && Number(configurationDraftBaseRef.current.id) === Number(cid)
      ? configurationDraftBaseRef.current
      : current;
    schedulePersistComercio(previous, current);
    savePersistedComercios(dataRef.current);
    configurationDraftBaseRef.current = JSON.parse(JSON.stringify(current));
    setConfigurationDirty(false);
    setLastMenuSavedAt(Date.now());
    if (!silent) notify("Guardando cambios…", "info");
  }
  useEffect(() => {
    if (session?.role !== "comercio" || !configurationDirty || configurationChangeVersion <= 0) return undefined;
    const timeoutId = window.setTimeout(() => saveMerchantConfiguration({ silent: true }), 700);
    return () => window.clearTimeout(timeoutId);
  }, [configurationChangeVersion, configurationDirty, session?.role, cid]);
  const comercio = data.find(c => c.id === cid);
  useEffect(() => {
    if (session?.role !== "comercio" || !comercio) return;
    if (comercio.contacto?.onboardingRequired === true && comercio.contacto?.onboardingDismissed !== true) {
      setSetupWizardOpen(true);
    }
  }, [session?.role, comercio?.id, comercio?.contacto?.onboardingRequired, comercio?.contacto?.onboardingDismissed]);
  const activeMenuColorPresetId = getActiveMenuColorPresetId(comercio);
  const comercioMenuPublicUrl = getPublicMenuUrlFromSlug(comercio?.slug || "");
  useEffect(() => {
    if (!showMenuQrModal) return;
    if (!comercio?.slug || !comercioMenuPublicUrl) {
      setMenuQrDataUrl("");
      setMenuQrError("Este comercio no tiene un link de menú público válido.");
      return;
    }
    let cancelled = false;
    setMenuQrLoading(true);
    setMenuQrError("");
    QRCode.toDataURL(comercioMenuPublicUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 920,
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl) => {
        if (cancelled) return;
        setMenuQrDataUrl(String(dataUrl || ""));
      })
      .catch((error) => {
        if (cancelled) return;
        setMenuQrDataUrl("");
        setMenuQrError(String(error?.message || "No se pudo generar el QR."));
      })
      .finally(() => {
        if (!cancelled) setMenuQrLoading(false);
      });
    return () => { cancelled = true; };
  }, [showMenuQrModal, comercio?.slug, comercioMenuPublicUrl]);

  function downloadMenuQrPng() {
    if (typeof window === "undefined" || !menuQrDataUrl) return;
    const slugPart = String(comercio?.slug || comercio?.id || "comercio").trim() || "comercio";
    const link = document.createElement("a");
    link.href = menuQrDataUrl;
    link.download = `qr-menu-${slugPart}.png`;
    link.click();
  }

  function openMenuQrPrintView() {
    if (typeof window === "undefined" || !menuQrDataUrl || !comercioMenuPublicUrl) return;
    const nombre = String(comercio?.nombre || "Comercio").trim();
    const printWin = window.open("", "_blank", "width=920,height=1080");
    if (!printWin) {
      notify("No se pudo abrir la ventana de impresión. Habilitá popups.", "error");
      return;
    }
    const title = `QR menú - ${nombre}`;
    const escapedNombre = nombre.replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
    const escapedUrl = comercioMenuPublicUrl.replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
    printWin.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
    <style>
      @page { margin: 12mm; }
      * { box-sizing: border-box; }
      body { margin: 0; font-family: "Nunito", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; }
      .wrap { min-height: 100vh; display: grid; place-items: center; padding: 18px; }
      .card { border: 1px solid #cbd5e1; border-radius: 14px; padding: 22px 24px; text-align: center; width: min(520px, 100%); }
      h1 { margin: 0 0 6px; font-size: 26px; }
      p { margin: 0; color: #475569; font-size: 15px; }
      .qr { margin: 18px auto 12px; width: 320px; height: 320px; border: 1px solid #e2e8f0; border-radius: 10px; display: block; }
      .url { margin-top: 8px; font-size: 13px; color: #334155; word-break: break-all; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="card">
        <h1>${escapedNombre}</h1>
        <p>Escaneá para ver el menú y hacer tu pedido</p>
        <img class="qr" src="${menuQrDataUrl}" alt="QR menú" />
        <div class="url">${escapedUrl}</div>
      </div>
    </div>
    <script>
      window.onload = function() { window.print(); };
    </script>
  </body>
</html>`);
    printWin.document.close();
  }

  async function copyMenuQrLink() {
    if (typeof window === "undefined" || !comercioMenuPublicUrl) return;
    try {
      await navigator.clipboard.writeText(comercioMenuPublicUrl);
      notify("Link del menú copiado.", "success");
    } catch {
      notify("No se pudo copiar el link del menú.", "error");
    }
  }

  function renderMenuQrModal() {
    if (!showMenuQrModal) return null;
    return <Modal title={`QR del menú${comercio?.nombre ? ` - ${comercio.nombre}` : ""}`} onClose={() => setShowMenuQrModal(false)} size={560}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
          Usá este QR para mesas, mostrador o redes. Lleva directo al menú público del comercio.
        </div>
        <div style={{ display: "grid", gap: 10, justifyItems: "center", padding: "8px 0" }}>
          {(menuQrLoading && !menuQrDataUrl) && <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Generando QR...</div>}
          {menuQrError && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>{menuQrError}</div>}
          {menuQrDataUrl && (
            <img
              src={menuQrDataUrl}
              alt="QR menú"
              style={{ width: 300, height: 300, maxWidth: "100%", border: "1px solid var(--color-border-secondary)", borderRadius: 10, background: "#fff" }}
            />
          )}
          {comercioMenuPublicUrl && (
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", wordBreak: "break-all", textAlign: "center" }}>
              {comercioMenuPublicUrl}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Btn small onClick={copyMenuQrLink} disabled={!comercioMenuPublicUrl}>Copiar link</Btn>
          <Btn small onClick={() => { if (comercioMenuPublicUrl && typeof window !== "undefined") window.open(comercioMenuPublicUrl, "_blank", "noopener,noreferrer"); }} disabled={!comercioMenuPublicUrl}>Abrir menú</Btn>
          <Btn small onClick={downloadMenuQrPng} disabled={!menuQrDataUrl}>Descargar PNG</Btn>
          <Btn small onClick={openMenuQrPrintView} disabled={!menuQrDataUrl}>Imprimir / PDF</Btn>
        </div>
      </div>
    </Modal>;
  }
  const sessionScopedComercioId = session?.role === "comercio" || session?.role === "mozo"
    ? Number(session?.comercioId ?? getUserComercioId(session) ?? 0)
    : null;
  const mesasWaitingForScopeSync = appView === "mesas"
    && Number.isFinite(Number(sessionScopedComercioId))
    && Number(sessionScopedComercioId) > 0
    && Number(cid) !== Number(sessionScopedComercioId);
  const mesasWaitingForAuth = appView === "mesas"
    && Boolean(session)
    && !hasPanelAuth;
  const adminComercioWaitingForHydration = appView === "admin-c"
    && !comercio
    && Boolean(session)
    && !dbReady;
  const comerciosVisibles = data.filter(c => !isComercioSoftDeleted(c));
  const comerciosVisiblesIds = new Set(comerciosVisibles.map(c => Number(c.id)));
  const pedidosVisibles = pedidos.filter(p => comerciosVisiblesIds.has(Number(p?.comercioId)));
  function updItem(iid, fn) { upd(cid, c => ({ ...c, menu: c.menu.map(i => i.id === iid ? fn(i) : i) })); }
  function setSelectedMenuItem(itemId, selected) {
    setSelectedMenuItems(prev => {
      const next = new Set(prev);
      if (selected) next.add(Number(itemId));
      else next.delete(Number(itemId));
      return next;
    });
  }
  function duplicateMenuItem(item) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    upd(cid, c => {
      const menu = Array.isArray(c.menu) ? c.menu : [];
      const newId = Math.max(0, ...menu.map(i => Number(i.id) || 0)) + 1;
      const sourceIndex = menu.findIndex(i => Number(i.id) === Number(item.id));
      const gruposOrig = normalizeItemGruposOpciones(item);
      let counter = 0;
      const copyGrupos = gruposOrig.map((g, gIdx) => ({
        ...g,
        id: `grp_${Date.now()}_${gIdx}`,
        ingredientes: (g.ingredientes || []).map(ing => ({
          ...ing,
          id: Date.now() + (++counter),
        })),
      }));
      const copy = {
        ...item,
        id: newId,
        nombre: `${item.nombre || "Producto"} copia`,
        gruposOpciones: copyGrupos,
        ingredientes: syncItemIngredientesFromGrupos(copyGrupos),
      };
      const nextMenu = [...menu];
      nextMenu.splice(sourceIndex >= 0 ? sourceIndex + 1 : nextMenu.length, 0, copy);
      return withMenuCategoria({ ...c, menu: nextMenu }, copy.cat);
    });
    notify("Producto duplicado.", "success");
  }
  function deleteMenuItemWithUndo(item) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const snapshot = {
      ...item,
      gruposOpciones: [...(item.gruposOpciones || [])],
      ingredientes: [...(item.ingredientes || [])],
      unidades: [...(item.unidades || [])],
    };
    upd(cid, c => ({ ...c, menu: (c.menu || []).filter(i => Number(i.id) !== Number(item.id)) }));
    setLastDeletedMenuItem({ item: snapshot, expiresAt: Date.now() + 10000 });
    notify(`“${item.nombre}” fue eliminado. Podés deshacerlo durante 10 segundos.`, "info");
  }
  function restoreDeletedMenuItem() {
    const deleted = lastDeletedMenuItem?.item;
    if (!deleted || Date.now() > Number(lastDeletedMenuItem?.expiresAt || 0)) {
      setLastDeletedMenuItem(null);
      return;
    }
    upd(cid, c => ({ ...c, menu: [...(c.menu || []), deleted] }));
    setLastDeletedMenuItem(null);
    notify("Producto restaurado.", "success");
  }
  function sortMenuAutomatically() {
    if (!menuEditMode) { notify("Activá el modo edición para ordenar el menú", "warning"); return; }
    upd(cid, c => {
      const categorias = getMenuCategorias(c).slice().sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
      const categoryOrder = new Map(categorias.map((cat, index) => [normalizeText(cat), index]));
      const menu = [...(c.menu || [])].sort((a, b) => {
        const categoryDiff = (categoryOrder.get(normalizeText(a?.cat)) ?? 999) - (categoryOrder.get(normalizeText(b?.cat)) ?? 999);
        return categoryDiff || String(a?.nombre || "").localeCompare(String(b?.nombre || ""), "es", { sensitivity: "base" });
      });
      return { ...c, menu, contacto: { ...(c.contacto || {}), menuCategorias: categorias } };
    });
    notify("Menú ordenado alfabéticamente por categoría y producto.", "success");
  }
  function applyBulkMenuPatch(patch, label = "Productos actualizados.") {
    const ids = new Set([...selectedMenuItems].map(Number));
    if (!menuEditMode || ids.size === 0) return;
    upd(cid, c => ({ ...c, menu: (c.menu || []).map(item => ids.has(Number(item.id)) ? { ...item, ...patch } : item) }));
    setSelectedMenuItems(new Set());
    notify(label, "success");
  }
  function applyBulkMenuCategory(cat) {
    const category = normalizeCategoriaNombre(cat);
    const ids = new Set([...selectedMenuItems].map(Number));
    if (!menuEditMode || ids.size === 0 || !category) return;
    upd(cid, c => {
      const updated = withMenuCategoria(c, category);
      return { ...updated, menu: (updated.menu || []).map(item => ids.has(Number(item.id)) ? { ...item, cat: category } : item) };
    });
    setBulkMenuAction(prev => ({ ...prev, cat: "" }));
    setSelectedMenuItems(new Set());
    notify("Categoria actualizada.", "success");
  }
  function applyBulkMenuSector(sector) {
    applyBulkMenuPatch({ sector: normalizeMenuSector(sector) }, "Sector actualizado.");
  }
  function deleteSelectedMenuItems() {
    const ids = new Set([...selectedMenuItems].map(Number));
    if (!menuEditMode || ids.size === 0) return;
    askConfirm({
      title: "Eliminar productos seleccionados",
      message: `Se eliminaran ${ids.size} productos del menu. Esta accion no se puede deshacer.`,
      confirmLabel: "Eliminar productos",
      danger: true,
      onConfirm: () => {
        upd(cid, c => ({ ...c, menu: (c.menu || []).filter(item => !ids.has(Number(item.id))) }));
        setSelectedMenuItems(new Set());
        notify("Productos eliminados.", "success");
      },
    });
  }
  function getBulkPriceSettings() {
    const percent = Number(String(bulkPriceForm.percent || "").replace(",", "."));
    const round = Math.max(0, Math.floor(Number(bulkPriceForm.round || 0)));
    return {
      percent: Number.isFinite(percent) ? percent : 0,
      multiplier: Number.isFinite(percent) ? 1 + (percent / 100) : 1,
      round,
      scope: String(bulkPriceForm.scope || "all"),
    };
  }
  function roundBulkPrice(value, roundStep) {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    const adjusted = Math.max(1, parsed);
    if (!roundStep) return Math.round(adjusted);
    return Math.max(roundStep, Math.round(adjusted / roundStep) * roundStep);
  }
  function adjustBulkPriceValue(value, settings) {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return parsed || 0;
    return roundBulkPrice(parsed * settings.multiplier, settings.round);
  }
  function isItemInBulkPriceScope(item, settings) {
    if (settings.scope === "all") return true;
    return normalizeText(item?.cat) === normalizeText(settings.scope);
  }
  function getBulkPricePreview(comercioActual = comercio) {
    const settings = getBulkPriceSettings();
    const menu = Array.isArray(comercioActual?.menu) ? comercioActual.menu : [];
    const affectedItems = menu.filter(item => isItemInBulkPriceScope(item, settings));
    let pricePoints = 0;
    const samples = [];
    affectedItems.forEach(item => {
      const basePrice = Number(item?.precio || 0);
      if (basePrice > 0) {
        pricePoints += 1;
        if (samples.length < 3) {
          samples.push({
            nombre: item.nombre || "Producto",
            before: basePrice,
            after: adjustBulkPriceValue(basePrice, settings),
          });
        }
      }
      (Array.isArray(item?.unidades) ? item.unidades : []).forEach(unidad => {
        const unitPrice = Number(unidad?.precio || 0);
        if (unitPrice > 0) {
          pricePoints += 1;
          if (samples.length < 3) {
            samples.push({
              nombre: `${item.nombre || "Producto"} (${unidad.nombre || "variante"})`,
              before: unitPrice,
              after: adjustBulkPriceValue(unitPrice, settings),
            });
          }
        }
      });
    });
    return { ...settings, affectedItems, affectedCount: affectedItems.length, pricePoints, samples };
  }
  function applyBulkPriceAdjust() {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const preview = getBulkPricePreview();
    if (!Number.isFinite(preview.percent) || preview.percent === 0) {
      notify("Indica un porcentaje distinto de 0.", "warning");
      return;
    }
    if (preview.percent <= -100) {
      notify("El porcentaje no puede dejar precios en cero.", "error");
      return;
    }
    if (preview.pricePoints <= 0) {
      notify("No hay precios para ajustar en ese alcance.", "warning");
      return;
    }
    const scopeLabel = preview.scope === "all" ? "todo el menu" : `la categoria ${preview.scope}`;
    const actionLabel = preview.percent > 0 ? `subir ${preview.percent}%` : `bajar ${Math.abs(preview.percent)}%`;
    setModal(null);
    askConfirm({
      title: "Ajustar precios del menu",
      message: `Se van a ${actionLabel} ${preview.pricePoints} precios en ${preview.affectedCount} productos de ${scopeLabel}. Esta accion modifica precios base y variantes.`,
      confirmLabel: "Aplicar ajuste",
      danger: false,
      onConfirm: () => {
        upd(cid, c => ({
          ...c,
          menu: (c.menu || []).map(item => {
            if (!isItemInBulkPriceScope(item, preview)) return item;
            const unidades = Array.isArray(item.unidades)
              ? item.unidades.map(unidad => ({
                ...unidad,
                precio: adjustBulkPriceValue(unidad.precio, preview),
              }))
              : [];
            return {
              ...item,
              precio: adjustBulkPriceValue(item.precio, preview),
              unidades,
            };
          }),
        }));
        notify("Precios actualizados.", "success");
      },
    });
  }
  function saveEditIngr(customPayload) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const target = customPayload || editIngr;
    if (!target?.nombre?.trim()) return;
    const itemId = target.itemId ?? editIngr?.itemId;
    const ingrId = target.ingrId ?? editIngr?.ingrId;
    if (itemId == null || ingrId == null) return;
    const esRemovible = target.removable !== false;
    const porDefecto = esRemovible ? (target.on !== false) : true;
    const extra = normalizeIngredientExtra(target.extra);
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const nextGrupos = grupos.map(g => {
        const nextIngs = g.ingredientes.map(x => {
          if (x.id !== ingrId) return x;
          return {
            ...x,
            nombre: target.nombre.trim(),
            removable: esRemovible,
            on: porDefecto,
            extra,
          };
        });
        return { ...g, ingredientes: nextIngs };
      });
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
    setEditIngr(null);
  }

  function addGroupToItem(itemId) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const newGroup = {
        id: "grp_" + Date.now(),
        nombre: `Grupo ${grupos.length + 1}`,
        min: null,
        max: null,
        ingredientes: [],
      };
      const nextGrupos = [...grupos, newGroup];
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
    notify("Grupo añadido. Podés personalizar su nombre, mínimos y opciones.", "success");
  }

  function updateGroupInItem(itemId, grupoId, patch) {
    if (!menuEditMode) return;
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const nextGrupos = grupos.map(g => {
        if (g.id !== grupoId) return g;
        const updated = { ...g, ...patch };
        const limits = normalizeIngredientLimits(updated.min, updated.max);
        return {
          ...updated,
          min: limits.minIngredientes,
          max: limits.maxIngredientes,
        };
      });
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
  }

  function moveGroupInItem(itemId, fromIndex, delta) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const target = fromIndex + delta;
      if (fromIndex < 0 || fromIndex >= grupos.length || target < 0 || target >= grupos.length) return itm;
      const nextGrupos = [...grupos];
      [nextGrupos[fromIndex], nextGrupos[target]] = [nextGrupos[target], nextGrupos[fromIndex]];
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
  }

  function deleteGroupFromItem(itemId, grupoId) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const itm = (comercio?.menu || []).find(i => i.id === itemId);
    const grupos = normalizeItemGruposOpciones(itm);
    const grp = grupos.find(g => g.id === grupoId);
    const grpNombre = grp?.nombre || "este grupo";

    askConfirm({
      title: "Eliminar grupo de opciones",
      message: `¿Estás seguro de eliminar "${grpNombre}" y todas sus opciones?`,
      confirmLabel: "Eliminar grupo",
      danger: true,
      onConfirm: () => {
        updItem(itemId, itemCurrent => {
          const curGrupos = normalizeItemGruposOpciones(itemCurrent);
          const nextGrupos = curGrupos.filter(g => g.id !== grupoId);
          return {
            ...itemCurrent,
            gruposOpciones: nextGrupos.length > 0 ? nextGrupos : [{ id: "grp_1", nombre: "Ingredientes", min: null, max: null, ingredientes: [] }],
            ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
          };
        });
        notify(`Grupo "${grpNombre}" eliminado.`, "info");
      },
    });
  }

  function addIngredienteToGroup(item, grupoId, draftPayload) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const draftKey = `${item.id}_${grupoId}`;
    const draft = draftPayload || newIngr[draftKey] || {};
    const nombre = (draft.nombre || "").trim();
    if (!nombre) return;

    updItem(item.id, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const allIngs = syncItemIngredientesFromGrupos(grupos);
      const nid = Math.max(0, ...allIngs.map(g => Number(g.id) || 0)) + 1;
      const extra = normalizeIngredientExtra(draft.extra);
      const newIng = {
        id: nid,
        nombre,
        on: draft.on !== false,
        removable: draft.removable !== false,
        extra,
      };

      const nextGrupos = grupos.map(g => {
        if (g.id !== grupoId) return g;
        return { ...g, ingredientes: [...g.ingredientes, newIng] };
      });

      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });

    if (!draftPayload) {
      setNewIngr(prev => ({
        ...prev,
        [draftKey]: { nombre: "", extra: "", removable: true, on: true },
      }));
    }
  }

  function moveIngredienteInGroup(itemId, grupoId, fromIndex, delta) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const nextGrupos = grupos.map(g => {
        if (g.id !== grupoId) return g;
        const target = fromIndex + delta;
        if (fromIndex < 0 || fromIndex >= g.ingredientes.length || target < 0 || target >= g.ingredientes.length) return g;
        const nextIngs = [...g.ingredientes];
        [nextIngs[fromIndex], nextIngs[target]] = [nextIngs[target], nextIngs[fromIndex]];
        return { ...g, ingredientes: nextIngs };
      });
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
  }

  function deleteIngredienteFromGroup(itemId, grupoId, ingrId, ingrNombre) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    askConfirm({
      title: "Eliminar ingrediente",
      message: `Se eliminará la opción "${ingrNombre}".`,
      confirmLabel: "Eliminar opción",
      danger: true,
      onConfirm: () => {
        updItem(itemId, itm => {
          const grupos = normalizeItemGruposOpciones(itm);
          const nextGrupos = grupos.map(g => {
            if (g.id !== grupoId) return g;
            return { ...g, ingredientes: g.ingredientes.filter(x => x.id !== ingrId) };
          });
          return {
            ...itm,
            gruposOpciones: nextGrupos,
            ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
          };
        });
      },
    });
  }

  function toggleIngredienteInGroup(itemId, grupoId, ingrId, field) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    updItem(itemId, itm => {
      const grupos = normalizeItemGruposOpciones(itm);
      const nextGrupos = grupos.map(g => {
        if (g.id !== grupoId) return g;
        return {
          ...g,
          ingredientes: g.ingredientes.map(x => {
            if (x.id !== ingrId) return x;
            if (field === "on") return { ...x, on: x.on === false };
            if (field === "removable") return { ...x, removable: x.removable === false };
            return x;
          }),
        };
      });
      return {
        ...itm,
        gruposOpciones: nextGrupos,
        ingredientes: syncItemIngredientesFromGrupos(nextGrupos),
      };
    });
  }
  function addMenuCategoria(rawName) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const categoria = normalizeCategoriaNombre(rawName);
    if (!categoria) return;
    upd(cid, c => {
      const existentes = getMenuCategorias(c);
      const existe = existentes.some(cat => normalizeText(cat) === normalizeText(categoria));
      if (existe) return c;
      return withMenuCategoria(c, categoria);
    });
    setNewCatName("");
  }
  function openEditMenuCategoria(categoria) {
    if (!menuEditMode) { notify("Activ\u00e1 el modo edici\u00f3n para realizar cambios", "warning"); return; }
    const normalized = normalizeCategoriaNombre(categoria);
    if (!normalized) return;
    setEditingCategory({ original: normalized, nombre: normalized });
    setModal("editCategoria");
  }
  function saveEditMenuCategoria() {
    if (!menuEditMode) { notify("Activ\u00e1 el modo edici\u00f3n para realizar cambios", "warning"); return; }
    const original = normalizeCategoriaNombre(editingCategory?.original);
    const nombre = normalizeCategoriaNombre(editingCategory?.nombre);
    if (!original || !nombre) {
      notify("Escribi un nombre para la categoria.", "warning");
      return;
    }
    if (normalizeText(original) === normalizeText(nombre)) {
      setEditingCategory(null);
      setModal(null);
      return;
    }
    const duplicada = getMenuCategorias(comercio).some(cat => (
      normalizeText(cat) !== normalizeText(original)
      && normalizeText(cat) === normalizeText(nombre)
    ));
    if (duplicada) {
      notify("Ya existe una categoria con ese nombre.", "error");
      return;
    }
    upd(cid, c => renameMenuCategoria(c, original, nombre));
    setEditingCategory(null);
    setModal(null);
    notify("Categoria actualizada.", "success");
  }
  function requestDeleteMenuCategoria(rawCategoria) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    const categoria = normalizeCategoriaNombre(rawCategoria);
    if (!categoria) return;
    const key = normalizeText(categoria);
    const productosEnCategoria = (comercio?.menu || []).filter(item => normalizeText(item?.cat) === key).length;
    const reemplazo = resolveReplacementCategoria(getMenuCategorias(comercio), categoria);
    if (productosEnCategoria > 0 && !reemplazo) {
      notify("No podes eliminar esta categoria porque tiene productos y no hay otra categoria para moverlos. Crea otra categoria primero.", "error");
      return;
    }
    const mensaje = productosEnCategoria > 0
      ? `La categoria \"${categoria}\" tiene ${productosEnCategoria} producto${productosEnCategoria === 1 ? "" : "s"}. Se moveran a \"${reemplazo}\" para no perderlos.`
      : `Se eliminará la categoria \"${categoria}\".`;

    askConfirm({
      title: "Eliminar categoria",
      message: mensaje,
      confirmLabel: "Eliminar categoria",
      onConfirm: () => upd(cid, c => {
        const productosActuales = (c?.menu || []).filter(item => normalizeText(item?.cat) === key).length;
        if (productosActuales > 0) {
          const fallback = resolveReplacementCategoria(getMenuCategorias(c), categoria);
          if (!fallback) return c;
          return withoutMenuCategoria(c, categoria, fallback);
        }
        return withoutMenuCategoria(c, categoria, null);
      }),
      danger: true,
    });
  }
  function moveMenuItem(itemId, categoria, delta) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    upd(cid, c => {
      const menu = [...(c.menu || [])];
      const idxs = [];
      for (let i = 0; i < menu.length; i += 1) {
        if (menu[i]?.cat === categoria) idxs.push(i);
      }
      const pos = idxs.findIndex(i => menu[i]?.id === itemId);
      if (pos < 0) return c;
      const targetPos = pos + delta;
      if (targetPos < 0 || targetPos >= idxs.length) return c;
      const fromIdx = idxs[pos];
      const toIdx = idxs[targetPos];
      [menu[fromIdx], menu[toIdx]] = [menu[toIdx], menu[fromIdx]];
      return { ...c, menu };
    });
  }
  function moveMenuCategoriaTo(sourceCategoria, targetCategoria) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    if (!sourceCategoria || !targetCategoria || sourceCategoria === targetCategoria) return;
    upd(cid, c => {
      const arr = getMenuCategorias(c);
      const from = arr.indexOf(sourceCategoria);
      const to = arr.indexOf(targetCategoria);
      if (from < 0 || to < 0 || from === to) return c;
      const next = [...arr];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { ...c, contacto: { ...(c.contacto || {}), menuCategorias: next } };
    });
  }
  function moveMenuItemTo(itemId, targetCategoria, targetItemId = null) {
    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
    if (!targetCategoria) return;
    upd(cid, c => {
      const menu = [...(c.menu || [])];
      const fromIdx = menu.findIndex(i => Number(i?.id) === Number(itemId));
      if (fromIdx < 0) return c;
      const [rawDragged] = menu.splice(fromIdx, 1);
      const dragged = rawDragged?.cat === targetCategoria ? rawDragged : { ...rawDragged, cat: targetCategoria };
      let insertIdx = menu.length;
      if (targetItemId != null) {
        const idx = menu.findIndex(i => Number(i?.id) === Number(targetItemId));
        if (idx >= 0) {
          insertIdx = idx;
        } else {
          let lastTarget = -1;
          for (let i = 0; i < menu.length; i += 1) {
            if (menu[i]?.cat === targetCategoria) lastTarget = i;
          }
          insertIdx = lastTarget >= 0 ? lastTarget + 1 : menu.length;
        }
      } else {
        let lastTarget = -1;
        for (let i = 0; i < menu.length; i += 1) {
          if (menu[i]?.cat === targetCategoria) lastTarget = i;
        }
        insertIdx = lastTarget >= 0 ? lastTarget + 1 : menu.length;
      }
      menu.splice(insertIdx, 0, dragged);
      return { ...c, menu };
    });
  }
  function onMenuDragStart(event, payload) {
    if (!menuEditMode) return;
    if (!payload || !payload.type) return;
    setMenuDragData(payload);
    setMenuDropTarget(null);
    if (event?.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      try {
        event.dataTransfer.setData("text/plain", JSON.stringify(payload));
      } catch { }
    }
  }
  function readMenuDragPayload(event) {
    if (menuDragData?.type) return menuDragData;
    const raw = event?.dataTransfer?.getData?.("text/plain");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed?.type ? parsed : null;
    } catch {
      return null;
    }
  }
  function resetMenuDragState() {
    setMenuDragData(null);
    setMenuDropTarget(null);
  }

  async function onNuevoPedido(pedido, options = {}) {
    const isMercadoPago = normalizeText(pedido?.pago?.metodo) === "mercado pago";
    const requireMercadoPagoCheckout = options?.requireMercadoPagoCheckout === true;
    const skipTransferenciaValidation = options?.skipTransferenciaValidation === true;
    if (isMercadoPago && !(dbEnabled && dbReady)) {
      return { ok: false, error: new Error("Mercado Pago requiere conexion con la base de datos.") };
    }
    if (isMercadoPago) {
      const { data, error } = await getMercadoPagoCheckoutAvailability({ comercioId: Number(pedido?.comercioId) });
      if (error) {
        return { ok: false, error: new Error(`No se pudo validar Mercado Pago: ${error.message || error}`) };
      }
      if (data?.enabled !== true) {
        const reason = String(data?.reason || "Mercado Pago no esta configurado para este comercio.");
        return { ok: false, error: new Error(reason) };
      }
    }
    if (options?.requireRemotePersist === true && !(dbEnabled && dbReady)) {
      return { ok: false, error: new Error("No hay conexión con el servidor para registrar el pedido. Revisá tu conexión e intentá de nuevo.") };
    }
    if (!skipTransferenciaValidation && isTransferenciaMetodo(pedido?.pago?.metodo)) {
      const comercioPedido = data.find(c => Number(c.id) === Number(pedido?.comercioId));
      const comercioConTransferencia = hasTransferenciaDatosValidos(comercioPedido?.contacto?.transferencia);
      const payloadConTransferencia = hasTransferenciaDatosValidos(pedido?.pago?.transferencia);
      if (!(comercioConTransferencia && payloadConTransferencia)) {
        return { ok: false, error: new Error("No se puede crear pedido por transferencia: el comercio todavía no configuró un alias.") };
      }
    }
    const maxAttempts = (dbEnabled && dbReady) ? 4 : 1;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      let createdAt = toIsoOrNull(pedido?.createdAt) || nowIso;
      if (new Date(createdAt).getTime() > nowMs) {
        createdAt = nowIso;
      }
      let hora = toIsoOrNull(pedido?.hora) || createdAt;
      if (new Date(hora).getTime() > nowMs) {
        hora = nowIso;
      }
      const fechaDia = String(pedido?.fechaDia || "").trim() || toLocalDateKey(createdAt);
      const nuevoPedido = normalizePedidoModel({
        ...pedido,
        id: generatePedidoId(),
        trackingToken: String(pedido?.trackingToken || "").trim() || generateTrackingToken(),
        hora,
        createdAt,
        fechaDia,
        estado: normalizePedidoEstado(pedido?.estado),
        pago: normalizePagoModel(pedido?.pago),
      });
      const persisted = await persistPedido(nuevoPedido, { queueOffline: options?.requireRemotePersist !== true });
      if (persisted.localOnly === true && options?.requireRemotePersist === true) {
        return {
          ok: false,
          error: persisted.syncError || persisted.error || new Error("No se pudo guardar el pedido en la base de datos."),
        };
      }
      if (persisted.ok) {
        const normalizedPedido = normalizePedidoModel({
          ...nuevoPedido,
          pendingSync: persisted.localOnly === true,
          ...(persisted?.data?.hora ? { hora: persisted.data.hora } : {}),
          ...(persisted?.data?.created_at ? { createdAt: persisted.data.created_at } : {}),
          ...(persisted?.data?.updated_at ? { updatedAt: persisted.data.updated_at } : {}),
          ...(persisted?.data?.trackingToken || persisted?.data?.tracking_token ? { trackingToken: persisted.data.trackingToken || persisted.data.tracking_token } : {}),
        });
        const registerCreatedPedido = (pedidoGuardado) => {
          setPedidos(prev => {
            const next = [pedidoGuardado, ...prev];
            savePersistedPedidos(next);
            return next;
          });
          if (pedidoGuardado?.comercioId != null && !pedidoGuardado?.esWhatsapp && pedidoGuardado?.origen !== "whatsapp") {
            const trackingKey = getPedidoTrackingKey(pedidoGuardado);
            if (trackingKey) {
              setLastTrackingByComercio(prev => ({ ...prev, [String(pedidoGuardado.comercioId)]: trackingKey }));
            }
            setMenuTrackingPedidoId(trackingKey || null);
            if (typeof window !== "undefined") {
              const url = new URL(window.location.href);
              if (url.searchParams.has("seguimiento")) {
                url.searchParams.delete("seguimiento");
                window.history.replaceState({}, "", url.pathname + (url.search || ""));
              }
            }
          }
          setNewPedidoAlert(true);
          setTimeout(() => setNewPedidoAlert(false), 4000);
        };

        if (isMercadoPago && requireMercadoPagoCheckout) {
          const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
          const { data: checkoutData, error: checkoutError } = await createMercadoPagoCheckout({
            pedidoId: normalizedPedido.id,
            comercioId: Number(normalizedPedido.comercioId),
            baseUrl,
          });
          const initPoint = String(checkoutData?.initPoint || "").trim();
          if (checkoutError || !initPoint) {
            const rollback = await persistDeletePedido(normalizedPedido.id);
            if (!rollback.ok) {
              console.error("No se pudo revertir pedido tras fallo de Mercado Pago:", rollback.error?.message || rollback.error);
            }
            syncPedidosNowRef.current?.();
            const baseMsg = checkoutError
              ? String(checkoutError.message || checkoutError)
              : "Mercado Pago no devolvio URL de pago.";
            return {
              ok: false,
              error: new Error(`No se pudo iniciar Mercado Pago. El pedido no se genero. ${baseMsg}`.trim()),
            };
          }
          registerCreatedPedido(normalizedPedido);
          syncPedidosNowRef.current?.();
          return { ok: true, pedido: normalizedPedido, checkout: checkoutData };
        }

        registerCreatedPedido(normalizedPedido);
        if (persisted.localOnly && persisted.syncError) {
          console.warn("Pedido guardado solo en local:", persisted.syncError.message || persisted.syncError);
        }
        return { ok: true, pedido: normalizedPedido };
      }
      const message = String(persisted.error?.message || "");
      const isDuplicate = message.includes("duplicate key") || message.includes("23505");
      if (!(dbEnabled && dbReady && isDuplicate && attempt < maxAttempts)) {
        return { ok: false, error: persisted.error || new Error("No se pudo guardar el pedido") };
      }
    }
    return { ok: false, error: new Error("No se pudo generar un ID unico para el pedido") };
  }

  async function onUpdatePedido(id, changes) {
    const pedidoIdKey = String(id || "");
    const snapshot = pedidos.find(x => String(x.id) === String(id));
    const localUpdatedAt = new Date().toISOString();
    const localUpdatedAtMs = new Date(localUpdatedAt).getTime();
    if (pedidoIdKey) {
      dirtyPedidoStateRef.current.set(pedidoIdKey, {
        until: Date.now() + 6000,
        updatedAtMs: localUpdatedAtMs,
      });
      setPendingPedidoIds(prev => {
        const next = new Set(prev);
        next.add(pedidoIdKey);
        return next;
      });
    }
    const normalizedChanges = { ...changes };
    const expectedUpdatedAt = snapshot?.updatedAt || normalizedChanges._expectedUpdatedAt || null;
    delete normalizedChanges._expectedUpdatedAt;
    if (!Object.hasOwn(normalizedChanges, "updatedAt")) {
      normalizedChanges.updatedAt = localUpdatedAt;
    }
    if (Object.hasOwn(normalizedChanges, "estado")) {
      normalizedChanges.estado = normalizePedidoEstado(normalizedChanges.estado);
    }
    if (Object.hasOwn(normalizedChanges, "pago")) {
      normalizedChanges.pago = normalizePagoModel(normalizedChanges.pago);
    }
    const esRechazo = normalizePedidoEstado(normalizedChanges?.estado) === "rechazado" || normalizedChanges?.rechazado === true;
    const motivoRechazoCodigo = String(normalizedChanges?.motivoRechazoCodigo || "").trim();
    const motivoRechazoTexto = String(normalizedChanges?.motivoRechazoTexto || "").trim();
    const motivoRechazoAt = toIsoOrNull(normalizedChanges?.motivoRechazoAt) || new Date().toISOString();

    pedidoUpdateInFlightRef.current += 1;
    try {
      if (esRechazo && dbEnabled && dbReady && panelAdminAuth) {
        const { data, error } = await rejectPedidoSecure({
          auth: panelAdminAuth,
          pedidoId: id,
          motivoRechazoCodigo,
          motivoRechazoTexto,
          motivoRechazoAt,
        });
        if (error) {
          notify(`No se pudo rechazar el pedido: ${error.message || error}`, "error");
          return { ok: false, error };
        }
        const patch = {
          estado: "rechazado",
          rechazado: true,
          updatedAt: localUpdatedAt,
        };
        if (motivoRechazoTexto) {
          const motivoCodigoFinal = String(data?.motivoRechazoCodigo || motivoRechazoCodigo || "otro").trim();
          const motivoTextoFinal = String(data?.motivoRechazoTexto || motivoRechazoTexto).trim();
          const motivoAtFinal = toIsoOrNull(data?.motivoRechazoAt || motivoRechazoAt) || motivoRechazoAt;
          const pedidoActual = pedidos.find((x) => x.id === id);
          patch.motivoRechazoCodigo = motivoCodigoFinal;
          patch.motivoRechazoTexto = motivoTextoFinal;
          patch.motivoRechazoAt = motivoAtFinal;
          patch.cliente = {
            ...(pedidoActual?.cliente && typeof pedidoActual.cliente === "object" ? pedidoActual.cliente : {}),
            _motivoRechazoCodigo: motivoCodigoFinal,
            _motivoRechazoTexto: motivoTextoFinal,
            _motivoRechazoAt: motivoAtFinal,
          };
        }
        if (data?.pago) patch.pago = normalizePagoModel(data.pago);
        setPedidos(prev => prev.map(x => x.id === id ? normalizePedidoModel({ ...x, ...patch }) : x));
        syncPedidosNowRef.current?.();
        if (data?.refunded === true) {
          notify("Pedido rechazado y dinero devuelto por Mercado Pago.", "success");
        } else {
          notify("Pedido rechazado.", "success");
        }
        return { ok: true, data };
      }
      if (esRechazo && dbEnabled && dbReady && !panelAdminAuth) {
        const pedidoActual = pedidos.find(x => x.id === id);
        const metodoKey = normalizeText(pedidoActual?.pago?.metodo || "");
        if (metodoKey === "mercado pago") {
          notify("Pedido rechazado, pero no se pudo devolver el pago de Mercado Pago (sesion admin faltante).", "warning");
        }
      }
      if (esRechazo) {
        normalizedChanges.updatedAt = localUpdatedAt;
      }

      // Al marcar entregado, si el pago es en efectivo actualizar estado a cobrado
      if (normalizedChanges.estado === "entregado") {
        const pedidoActual = pedidos.find(x => x.id === id);
        const metodoKey = normalizeText(pedidoActual?.pago?.metodo || "");
        if (metodoKey === "efectivo" && pedidoActual?.pago?.estado === "pendiente_entrega") {
          normalizedChanges.pago = normalizePagoModel({ ...pedidoActual.pago, estado: "cobrado" });
        }
      }
      setPedidos(p => p.map(x => String(x.id) === String(id) ? normalizePedidoModel({ ...x, ...normalizedChanges }) : x));
      const result = await persistPedidoChanges(id, {
        ...normalizedChanges,
        ...(expectedUpdatedAt ? { _expectedUpdatedAt: expectedUpdatedAt } : {}),
      });
      if (!result.ok) {
        if (snapshot) setPedidos(p => p.map(x => String(x.id) === String(id) ? snapshot : x));
        if (pedidoIdKey) dirtyPedidoStateRef.current.delete(pedidoIdKey);
        if (Number(result.error?.status || 0) === 409) {
          notify("Otro usuario actualizó este pedido primero. Se cargará la versión más reciente.", "warning");
          syncPedidosNowRef.current?.({ force: true, delayMs: 80 });
        } else {
          notify("No se pudo actualizar el pedido en la base de datos.", "error");
        }
        return { ok: false, error: result.error };
      } else {
        const authoritativeUpdatedAt = toIsoOrNull(result.data?.updatedAt);
        if (pedidoIdKey && authoritativeUpdatedAt) {
          const currentLock = dirtyPedidoStateRef.current.get(pedidoIdKey) || {};
          dirtyPedidoStateRef.current.set(pedidoIdKey, {
            ...currentLock,
            updatedAtMs: new Date(authoritativeUpdatedAt).getTime(),
          });
        }
        setPedidos(prev => prev.map(x => (
          String(x.id) === String(id)
            ? normalizePedidoModel({
              ...x,
              ...(authoritativeUpdatedAt ? { updatedAt: authoritativeUpdatedAt } : {}),
              pendingSync: result.localOnly === true,
            })
            : x
        )));
        return { ok: true, data: result.data, localOnly: result.localOnly === true };
      }
    } finally {
      pedidoUpdateInFlightRef.current -= 1;
      if (pedidoIdKey) {
        window.setTimeout(() => {
          setPendingPedidoIds(prev => {
            if (!prev.has(pedidoIdKey)) return prev;
            const next = new Set(prev);
            next.delete(pedidoIdKey);
            return next;
          });
        }, 250);
        window.setTimeout(() => {
          const lock = dirtyPedidoStateRef.current.get(pedidoIdKey);
          if (lock && Date.now() >= Number(lock.until || 0)) dirtyPedidoStateRef.current.delete(pedidoIdKey);
        }, 6200);
      }
      syncPedidosNowRef.current?.({ force: true, delayMs: 120 });
    }
  }

  async function onRatePedido(id, calificacion) {
    const pedidoId = Number(id || 0);
    if (!Number.isFinite(pedidoId) || pedidoId <= 0) {
      return { ok: false, error: new Error("Pedido invalido.") };
    }
    const pedidoActual = pedidos.find((p) => Number(p?.id) === pedidoId);
    if (!pedidoActual) {
      return { ok: false, error: new Error("No se encontro el pedido.") };
    }
    const estado = normalizePedidoEstado(pedidoActual?.estado);
    if (estado !== "entregado" || isPedidoRechazado(pedidoActual)) {
      return { ok: false, error: new Error("Solo se puede calificar un pedido entregado.") };
    }
    const calificacionActual = Math.floor(Number(pedidoActual?.calificacion || 0));
    if (calificacionActual >= 1 && calificacionActual <= 5) {
      return { ok: false, error: new Error("Este pedido ya fue calificado.") };
    }
    const score = Math.floor(Number(calificacion || 0));
    if (!Number.isFinite(score) || score < 1 || score > 5) {
      return { ok: false, error: new Error("La calificacion debe ser de 1 a 5 estrellas.") };
    }
    if (!(dbEnabled && dbReady)) {
      return { ok: false, error: new Error("No hay conexion con la base de datos para guardar la calificacion.") };
    }

    const { data: ratedData, error } = await ratePedido(pedidoId, { calificacion: score });
    if (error) {
      return { ok: false, error: error instanceof Error ? error : new Error(String(error || "No se pudo guardar la calificacion.")) };
    }

    const calificacionFinal = Math.floor(Number(ratedData?.calificacion || score));
    const calificacionAtFinal = toIsoOrNull(ratedData?.calificacionAt) || new Date().toISOString();
    persistPedidoRating(
      {
        id: pedidoId,
        trackingToken: String(pedidoActual?.trackingToken || pedidoActual?.tracking_token || "").trim() || null,
      },
      calificacionFinal,
      calificacionAtFinal,
    );
    setPedidos((prev) => prev.map((p) => (
      Number(p?.id) === pedidoId
        ? normalizePedidoModel({ ...p, calificacion: calificacionFinal, calificacionAt: calificacionAtFinal })
        : p
    )));
    syncPedidosNowRef.current?.();
    return {
      ok: true,
      data: {
        id: pedidoId,
        calificacion: calificacionFinal,
        calificacionAt: calificacionAtFinal,
      },
    };
  }

  async function onDeletePedido(id) {
    const pedidoSnapshot = pedidos.find((pedido) => String(pedido?.id) === String(id));
    if (!pedidoSnapshot) {
      const error = new Error("Pedido no encontrado");
      notify(error.message, "error");
      return { ok: false, error };
    }
    setPedidos((prev) => prev.filter((pedido) => String(pedido?.id) !== String(id)));
    const result = await persistDeletePedido(id);
    if (!result.ok) {
      setPedidos((prev) => (
        prev.some((pedido) => String(pedido?.id) === String(id))
          ? prev
          : sortPedidosByRecency([...prev, pedidoSnapshot])
      ));
      notify("No se pudo eliminar el pedido.", "error");
      syncPedidosNowRef.current?.();
      return result;
    }
    notify("Pedido eliminado.", "success");
    return { ok: true };
  }

  async function onCreateMercadoPagoCheckout({ pedidoId, comercioId }) {
    if (!dbEnabled || !dbReady) {
      return { ok: false, error: new Error("Base de datos no disponible") };
    }
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    const { data, error } = await createMercadoPagoCheckout({ pedidoId, comercioId, baseUrl });
    if (error) {
      console.error("Error creando checkout Mercado Pago:", error.message || error);
      return { ok: false, error };
    }
    if (!data?.initPoint) {
      return { ok: false, error: new Error("Mercado Pago no devolvio URL de pago.") };
    }
    syncPedidosNowRef.current?.();
    return { ok: true, data };
  }

  async function onCheckMercadoPagoConfig({ comercioId }) {
    if (!dbEnabled || !dbReady) {
      return { ok: false, error: new Error("Base de datos no disponible") };
    }
    const { data, error } = await getMercadoPagoCheckoutAvailability({ comercioId });
    if (error) {
      return { ok: false, error };
    }
    return { ok: true, data };
  }

  async function openMercadoPagoConfigModal(comercioId) {
    if (!menuEditMode) {
      notify("Activa el modo edicion para modificar pagos.", "error");
      return;
    }
    if (!panelAdminAuth) {
      notify("Debes iniciar sesion para configurar Mercado Pago.", "error");
      return;
    }
    const { data, error } = await getMercadoPagoConfigSecure({ auth: panelAdminAuth, comercioId });
    if (error) {
      notify(`No se pudo cargar configuracion de Mercado Pago: ${error.message || error}`, "error");
      return;
    }
    setEditId(comercioId);
    setForm({
      mpPublicKey: data?.publicKey || "",
      mpAccessToken: "",
      mpUseSandbox: data?.useSandbox === true,
      mpHasAccessToken: data?.hasAccessToken === true,
      mpAccessTokenMasked: data?.accessTokenMasked || "",
    });
    setModal("mercadoPagoConfig");
  }

  function isPanelUsersMissingError(error) {
    const msg = String(error?.message || error || "");
    return msg.includes("Could not find the table 'public.panel_users'");
  }
  function isComercioDeletePolicyError(error) {
    const msg = String(error?.message || error || "").toLowerCase();
    return (
      msg.includes("policy delete") ||
      msg.includes("row-level security") ||
      msg.includes("permission denied") ||
      msg.includes("42501")
    );
  }

  async function onChangeUserPassword(userId, newPassword) {
    const current = users.find(u => u.id === userId && u.role === "comercio");
    if (!current) return false;
    const comercioId = Number(getUserComercioId(current) || parseComercioScopedId(userId) || userId || 0);
    if (!Number.isFinite(comercioId) || comercioId <= 0) {
      notify("No se pudo identificar el comercio para actualizar la contrasena.", "error");
      return false;
    }
    let creds = null;
    let edgePasswordUpdated = false;

    if (dbEnabled && dbReady && panelAdminAuth) {
      const { data, error } = await updateComercioPasswordSecure({
        auth: panelAdminAuth,
        comercioId,
        newPassword,
        usuario: current.usuario,
      });
      if (error) {
        console.warn("No se pudo actualizar contrasena por Edge Function. Se usa fallback local/db.", error.message || error);
      } else if (data?.passwordHash && data?.passwordSalt) {
        creds = { passwordHash: data.passwordHash, passwordSalt: data.passwordSalt };
        edgePasswordUpdated = true;
      }
    }

    if (!creds) {
      creds = await createPasswordCredentials(newPassword);
    }

    const updated = { ...current, ...creds };
    if (dbEnabled && dbReady && !edgePasswordUpdated) {
      const { error } = await upsertPanelUser(updated);
      if (error) {
        if (isPanelUsersMissingError(error)) {
          console.warn("Tabla panel_users no disponible. Se guarda la contrasena solo localmente.");
        } else {
          console.error("Error actualizando contrasena:", error.message);
          notify("No se pudo guardar la contrasena en la base de datos.", "error");
          return false;
        }
      }
    }
    setData(prev => {
      let changed = null;
      const next = prev.map(c => {
        if (Number(c.id) !== comercioId) return c;
        changed = withComercioAdminAuth(c, updated);
        return changed;
      });
      if (changed) persistComercio(changed);
      return next;
    });
    setUsers(prev => prev.map(u => (u.role === "comercio" && Number(getUserComercioId(u)) === comercioId) ? { ...u, ...updated, comercioId } : u));
    notify("Contrasena actualizada correctamente.", "success");
    return true;
  }

  function openPasswordModal(userId) {
    setEditId(userId);
    setForm({ password: "", confirm: "" });
    setModal("editPassword");
  }

  function openDeleteComercioModal(comercioId) {
    setEditId(comercioId);
    setForm({ confirmNombre: "" });
    setModal("deleteComercio");
  }

  async function openSubscriptionPlansModal() {
    const openWithPlans = (plans) => {
      const normalized = mergeSubscriptionPlanDetails(plans);
      setSubscriptionPlans(normalized);
      setForm({
        planPrices: {
          pedidos: String(normalized.pedidos.amount),
          pedidos_mesas: String(normalized.pedidos_mesas.amount),
        },
      });
      setModal("subscriptionPlans");
    };
    openWithPlans(Object.values(subscriptionPlans));
    if (!(dbEnabled && dbReady && panelAdminAuth)) return;
    setSubscriptionPlansBusy(true);
    const { data: result, error } = await getSubscriptionPlansSecure({ auth: panelAdminAuth });
    setSubscriptionPlansBusy(false);
    if (error) {
      notify(error.message || "No se pudieron cargar los precios de los planes.", "error");
      return;
    }
    if (Array.isArray(result?.plans)) openWithPlans(result.plans);
  }

  async function saveSubscriptionPlans() {
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      notify("Configura la conexion al backend para guardar los precios.", "error");
      return;
    }
    const requestedPlans = Object.keys(SUBSCRIPTION_PLAN_DETAILS).map((id) => ({
      id,
      amount: Number(form?.planPrices?.[id]),
      currency: "ARS",
    }));
    if (requestedPlans.some((plan) => !Number.isFinite(plan.amount) || plan.amount < 0)) {
      notify("Ingresa un precio valido para cada plan.", "error");
      return;
    }
    setSubscriptionPlansBusy(true);
    const { data: result, error } = await updateSubscriptionPlansSecure({ auth: panelAdminAuth, plans: requestedPlans });
    setSubscriptionPlansBusy(false);
    if (error) {
      notify(error.message || "No se pudieron guardar los precios.", "error");
      return;
    }
    const updatedPlans = mergeSubscriptionPlanDetails(result?.plans || requestedPlans);
    setSubscriptionPlans(updatedPlans);
    setForm(prev => ({
      ...prev,
      planPrices: {
        pedidos: String(updatedPlans.pedidos.amount),
        pedidos_mesas: String(updatedPlans.pedidos_mesas.amount),
      },
    }));
    notify("Precios actualizados en el registro y la landing.", "success");
  }

  async function openSubscriptionModal(comercioId) {
    const comercioTarget = data.find(c => Number(c.id) === Number(comercioId));
    if (!comercioTarget) return;
    setEditId(comercioId);
    setSubscriptionPayments([]);
    setForm({
      subscriptionStatus: comercioTarget.subscriptionStatus || "active",
      trialEndsAt: comercioTarget.trialEndsAt ? String(comercioTarget.trialEndsAt).slice(0, 10) : "",
      paidUntil: comercioTarget.paidUntil ? String(comercioTarget.paidUntil).slice(0, 10) : "",
      planId: normalizeSubscriptionPlanId(comercioTarget.planId),
      billingAmount: String(comercioTarget.billingAmount || getSubscriptionPlanDetails(comercioTarget.planId, subscriptionPlans).amount),
      billingCurrency: comercioTarget.billingCurrency || "ARS",
      subscriptionNotes: comercioTarget.subscriptionNotes || "",
      paymentAmount: "",
      paymentMethod: "Transferencia",
      paymentUntil: comercioTarget.paidUntil ? String(comercioTarget.paidUntil).slice(0, 10) : "",
      paymentReference: "",
      paymentNotes: "",
    });
    setModal("subscription");
    if (!(dbEnabled && dbReady && panelAdminAuth)) return;
    setSubscriptionBusy(true);
    const { data: result, error } = await getComercioSubscriptionSecure({ auth: panelAdminAuth, comercioId });
    setSubscriptionBusy(false);
    if (error) {
      notify(`No se pudo cargar la suscripcion: ${error.message || error}`, "error");
      return;
    }
    if (result?.comercio) {
      const updated = normalizeComercioModel(result.comercio);
      setData(prev => prev.map(c => Number(c.id) === Number(comercioId) ? updated : c));
      setForm(prev => ({
        ...prev,
        subscriptionStatus: updated.subscriptionStatus || "active",
        trialEndsAt: updated.trialEndsAt ? String(updated.trialEndsAt).slice(0, 10) : "",
        paidUntil: updated.paidUntil ? String(updated.paidUntil).slice(0, 10) : "",
        planId: normalizeSubscriptionPlanId(updated.planId),
        comercioEmail: updated.contacto?.registroEmail || updated.contacto?.email || updated.email || "",
        billingAmount: String(updated.billingAmount || getSubscriptionPlanDetails(updated.planId, subscriptionPlans).amount),
        billingCurrency: updated.billingCurrency || "ARS",
        subscriptionNotes: updated.subscriptionNotes || "",
      }));
    }
    setSubscriptionPayments(Array.isArray(result?.payments) ? result.payments : []);
  }

  async function saveComercioSubscription() {
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      notify("Configura la conexion al backend para administrar suscripciones.", "error");
      return;
    }
    setSubscriptionBusy(true);
    const { data: result, error } = await updateComercioSubscriptionSecure({
      auth: panelAdminAuth,
      comercioId: editId,
      subscription: {
        status: form.subscriptionStatus,
        trialEndsAt: form.trialEndsAt || null,
        paidUntil: form.paidUntil || null,
        planId: form.planId,
        billingAmount: Number(form.billingAmount || 0),
        billingCurrency: form.billingCurrency || "ARS",
        notes: form.subscriptionNotes || "",
      },
    });
    setSubscriptionBusy(false);
    if (error) { notify(error.message || "No se pudo guardar la suscripcion.", "error"); return; }
    if (form.comercioEmail !== undefined) {
      const normEmail = String(form.comercioEmail || "").trim().toLowerCase();
      upd(editId, c => {
        const currentContacto = normalizeComercioContacto(c.contacto);
        return {
          ...c,
          email: normEmail,
          contacto: {
            ...currentContacto,
            registroEmail: normEmail,
            email: normEmail,
          },
        };
      });
    }
    if (result?.comercio) setData(prev => prev.map(c => Number(c.id) === Number(editId) ? normalizeComercioModel(result.comercio) : c));
    notify("Suscripcion actualizada.", "success");
  }

  async function registerComercioPayment() {
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      notify("Configura la conexion al backend para registrar pagos.", "error");
      return;
    }
    setSubscriptionBusy(true);
    const { data: result, error } = await registerComercioPaymentSecure({
      auth: panelAdminAuth,
      comercioId: editId,
      payment: {
        amount: Number(form.paymentAmount || 0),
        currency: form.billingCurrency || "ARS",
        paymentMethod: form.paymentMethod,
        periodUntil: form.paymentUntil,
        reference: form.paymentReference,
        notes: form.paymentNotes,
      },
    });
    setSubscriptionBusy(false);
    if (error) { notify(error.message || "No se pudo registrar el pago.", "error"); return; }
    if (result?.comercio) setData(prev => prev.map(c => Number(c.id) === Number(editId) ? normalizeComercioModel(result.comercio) : c));
    setSubscriptionPayments(Array.isArray(result?.payments) ? result.payments : []);
    setForm(prev => ({ ...prev, paymentAmount: "", paymentReference: "", paymentNotes: "", paidUntil: prev.paymentUntil, subscriptionStatus: "active" }));
    notify("Pago registrado y servicio activado.", "success");
  }

  async function deleteComercioPayment(payment) {
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      notify("Configura la conexion al backend para eliminar pagos.", "error");
      return;
    }
    const comercioId = Number(editId);
    const paymentId = Number(payment?.id);
    if (!Number.isFinite(comercioId) || comercioId <= 0 || !Number.isFinite(paymentId) || paymentId <= 0) {
      notify("No se pudo identificar el pago a eliminar. Volvé a abrir la suscripcion e intentá de nuevo.", "error");
      return;
    }

    const previousPayments = subscriptionPayments;
    const remainingPayments = previousPayments.filter(entry => Number(entry?.id) !== paymentId);
    // La respuesta del servidor puede llegar con una lista anterior por una sincronizacion demorada.
    // Sacamos el pago enseguida y lo restauramos solo si la eliminacion falla.
    setSubscriptionPayments(remainingPayments);
    setDeletingSubscriptionPaymentId(paymentId);
    setSubscriptionBusy(true);
    try {
      const { data: result, error } = await deleteComercioPaymentSecure({
        auth: panelAdminAuth,
        comercioId,
        paymentId,
      });
      if (error) {
        setSubscriptionPayments(previousPayments);
        notify(error.message || "No se pudo eliminar el pago.", "error");
        return;
      }
      if (result?.comercio) {
        const updated = normalizeComercioModel(result.comercio);
        setData(prev => prev.map(c => Number(c.id) === comercioId ? updated : c));
        setForm(prev => ({
          ...prev,
          subscriptionStatus: updated.subscriptionStatus || "past_due",
          paidUntil: updated.paidUntil ? String(updated.paidUntil).slice(0, 10) : "",
          paymentUntil: updated.paidUntil ? String(updated.paidUntil).slice(0, 10) : "",
        }));
      }
      const serverPayments = Array.isArray(result?.payments) ? result.payments : remainingPayments;
      setSubscriptionPayments(serverPayments.filter(entry => Number(entry?.id) !== paymentId));
      notify("Pago eliminado y vigencia recalculada.", "success");
    } catch (error) {
      setSubscriptionPayments(previousPayments);
      notify(error?.message || "No se pudo eliminar el pago.", "error");
    } finally {
      setSubscriptionBusy(false);
      setDeletingSubscriptionPaymentId(null);
    }
  }

  async function loadMerchantSubscription(comercioId = cid) {
    const targetId = Number(comercioId);
    if (!Number.isFinite(targetId) || targetId <= 0) return;
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      setMerchantSubscriptionPayments([]);
      setMerchantSubscriptionLoaded(true);
      return;
    }
    setMerchantSubscriptionBusy(true);
    try {
      const { data: result, error } = await getComercioSubscriptionSecure({ auth: panelAdminAuth, comercioId: targetId });
      if (error) {
        notify(error.message || "No se pudo cargar el estado de tu cuenta.", "error");
        return;
      }
      if (result?.comercio) {
        const updated = normalizeComercioModel(result.comercio);
        setData(prev => prev.map(entry => Number(entry.id) === targetId ? updated : entry));
      }
      setMerchantSubscriptionPayments(Array.isArray(result?.payments) ? result.payments : []);
      setMerchantSubscriptionLoaded(true);
    } finally {
      setMerchantSubscriptionBusy(false);
    }
  }

  function openMerchantAccount() {
    openConfigSection("cuenta");
  }

  function openMesasFromPanel() {
    if (!canAccessMesas(comercio, session?.role)) {
      notify("Para abrir Mesas, necesitás el plan Menú online + mesas.", "warning");
      if (session?.role === "comercio") openMerchantAccount();
      return;
    }
    setPanelMoreOpen(false);
    setMobileSettingsNavOpen(false);
    if (typeof window !== "undefined") {
      // El navegador copia sessionStorage al crear la pestaña. Luego cortamos
      // la referencia con el panel para que ambas ventanas queden aisladas.
      const mesasWindow = window.open("/mesas", "_blank");
      if (mesasWindow) {
        try { mesasWindow.opener = null; } catch { /* navegador sin soporte */ }
      } else {
        notify("El navegador bloqueó la pestaña de Mesas. Habilitá las ventanas emergentes para este sitio.", "warning");
      }
    }
  }

  async function processTicketLogoFile(file) {
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      notify("El archivo debe ser una imagen.", "error");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify("La imagen es muy pesada. Elegí una de hasta 8 MB.", "error");
      return;
    }
    setTicketLogoBusy(true);
    try {
      const logoUrl = await optimizeMenuItemImage(file);
      upd(cid, current => ({
        ...current,
        contacto: {
          ...normalizeComercioContacto(current.contacto),
          ticket: normalizeTicketSettings({ ...current?.contacto?.ticket, logoUrl }),
        },
      }));
      notify("Imagen del ticket actualizada.", "success");
    } catch (error) {
      notify(error?.message || "No se pudo cargar la imagen del ticket.", "error");
    } finally {
      setTicketLogoBusy(false);
    }
  }

  function applyGlobalAnnouncements(result) {
    if (Array.isArray(result?.announcements)) setGlobalAnnouncements(result.announcements);
  }

  async function refreshGlobalAnnouncementsAdmin() {
    if (!(dbEnabled && dbReady && panelAdminAuth)) return;
    setGlobalAnnouncementsBusy(true);
    const { data: result, error } = await getGlobalAnnouncementsSecure({ auth: panelAdminAuth });
    setGlobalAnnouncementsBusy(false);
    if (error) {
      notify(error.message || "No se pudieron cargar los avisos globales.", "error");
      return;
    }
    applyGlobalAnnouncements(result);
  }

  async function createGlobalAnnouncement() {
    const message = String(globalAnnouncementDraft.message || "").trim();
    if (!message) {
      notify("Escribe el aviso que querés publicar.", "warning");
      return;
    }
    if (!(dbEnabled && dbReady && panelAdminAuth)) {
      notify("Configura la conexión al backend para publicar avisos.", "error");
      return;
    }
    setGlobalAnnouncementsBusy(true);
    const { data: result, error } = await createGlobalAnnouncementSecure({
      auth: panelAdminAuth,
      announcement: {
        message,
        tone: globalAnnouncementDraft.tone || "info",
        durationHours: globalAnnouncementDraft.durationHours,
      },
    });
    setGlobalAnnouncementsBusy(false);
    if (error) {
      notify(error.message || "No se pudo publicar el aviso.", "error");
      return;
    }
    applyGlobalAnnouncements(result);
    setGlobalAnnouncementDraft({ message: "", tone: "info", durationHours: "" });
    notify("Aviso global publicado.", "success");
  }

  async function updateGlobalAnnouncement(announcement, changes) {
    if (!(dbEnabled && dbReady && panelAdminAuth)) return;
    setGlobalAnnouncementsBusy(true);
    const { data: result, error } = await updateGlobalAnnouncementSecure({
      auth: panelAdminAuth,
      announcementId: announcement.id,
      announcement: { message: announcement.message, tone: announcement.tone, active: announcement.active, ...changes },
    });
    setGlobalAnnouncementsBusy(false);
    if (error) {
      notify(error.message || "No se pudo actualizar el aviso.", "error");
      return;
    }
    applyGlobalAnnouncements(result);
    notify(changes.active === false ? "Aviso pausado." : "Aviso actualizado.", "success");
  }

  async function deleteGlobalAnnouncement(announcement) {
    const confirmed = await confirmAsync({
      title: "Eliminar aviso global",
      message: "Este aviso dejará de verse inmediatamente en los comercios y sus menús.",
      confirmLabel: "Eliminar aviso",
      danger: true,
    });
    if (!confirmed || !(dbEnabled && dbReady && panelAdminAuth)) return;
    setGlobalAnnouncementsBusy(true);
    const { data: result, error } = await deleteGlobalAnnouncementSecure({ auth: panelAdminAuth, announcementId: announcement.id });
    setGlobalAnnouncementsBusy(false);
    if (error) {
      notify(error.message || "No se pudo eliminar el aviso.", "error");
      return;
    }
    applyGlobalAnnouncements(result);
    notify("Aviso eliminado.", "success");
  }

  function openTrackingPedido(pedidoId) {
    const ref = String(pedidoId || "").trim();
    if (!ref) return;
    const pedido = pedidos.find(p => getPedidoTrackingKey(p) === ref || String(p.id) === ref);
    const trackingKey = getPedidoTrackingKey(pedido) || ref;
    if (!trackingKey) return;
    if (pedido?.comercioId != null) {
      setLastTrackingByComercio(prev => ({ ...prev, [String(pedido.comercioId)]: trackingKey }));
    }
    setPublicTrackingPedidoId(trackingKey);
    if (typeof window !== "undefined") {
      const target = `/seguimiento/${encodeURIComponent(trackingKey)}`;
      if (window.location.pathname !== target) {
        window.history.pushState({}, "", target);
      }
      setTrackingPedidoId(trackingKey);
      setMenuTrackingPedidoId(null);
      setPublicMenuSlug(null);
    }
  }

  async function confirmDeleteComercio() {
    const comercioAEliminar = data.find(c => c.id === editId);
    if (!comercioAEliminar) return;
    const confirmado = (form.confirmNombre || "").trim() === comercioAEliminar.nombre;
    if (!confirmado) return;

    if (dbEnabled && dbReady && panelAdminAuth) {
      const { error } = await deleteComercioSecure({
        auth: panelAdminAuth,
        comercioId: comercioAEliminar.id,
      });
      if (!error) {
        setData(prev => prev.filter(c => c.id !== comercioAEliminar.id));
        setPedidos(prev => prev.filter(p => p.comercioId !== comercioAEliminar.id));
        setUsers(prev => prev.filter(u => !(isComercioScopedRole(u?.role) && getUserComercioId(u) === Number(comercioAEliminar.id))));
        if (cid === comercioAEliminar.id) setCid(null);
        setModal(null);
        setEditId(null);
        setForm({});
        notify("Comercio eliminado correctamente.", "success");
        return;
      }
      console.warn("No se pudo eliminar comercio por Edge Function. Se usa fallback.", error.message || error);
    }

    if (dbEnabled && dbReady) {
      const warnings = [];
      const { error: deleteUserError } = await deletePanelUserByComercio(comercioAEliminar.id);
      if (deleteUserError) {
        if (isPanelUsersMissingError(deleteUserError)) {
          console.warn("Tabla panel_users no disponible. Se omite borrado de usuario del comercio.");
        } else {
          console.error("Error eliminando usuario del comercio:", deleteUserError.message);
          warnings.push(`Usuario: ${deleteUserError.message || "error desconocido"}`);
        }
      }

      const { error: deletePedidosError } = await deletePedidosByComercio(comercioAEliminar.id);
      if (deletePedidosError) {
        console.error("Error eliminando pedidos del comercio:", deletePedidosError.message);
        warnings.push(`Pedidos: ${deletePedidosError.message || "error desconocido"}`);
      }

      const { error: deleteComercioError } = await deleteComercioById(comercioAEliminar.id);
      if (deleteComercioError) {
        if (isComercioDeletePolicyError(deleteComercioError)) {
          const contactoPrevio = { ...(comercioAEliminar.contacto || {}) };
          delete contactoPrevio.adminAuth;
          const softDeleted = {
            ...comercioAEliminar,
            activo: false,
            contacto: {
              ...contactoPrevio,
              _deleted: true,
              _deletedAt: new Date().toISOString(),
            },
          };
          const { error: softDeleteError } = await upsertComercio(softDeleted);
          if (softDeleteError) {
            console.error("Error marcando comercio como eliminado:", softDeleteError.message);
            notify(`No se pudo eliminar el comercio en la base de datos.\n${softDeleteError.message || ""}`.trim(), "error");
            return;
          }
        } else {
          console.error("Error eliminando comercio:", deleteComercioError.message);
          notify(`No se pudo eliminar el comercio en la base de datos.\n${deleteComercioError.message || ""}`.trim(), "error");
          return;
        }
      }
      if (warnings.length > 0) {
        console.warn("El comercio se oculto correctamente, pero hubo advertencias al limpiar datos asociados:", warnings.join(" | "));
      }
    }

    setData(prev => prev.filter(c => c.id !== comercioAEliminar.id));
    setPedidos(prev => prev.filter(p => p.comercioId !== comercioAEliminar.id));
    setUsers(prev => prev.filter(u => !(isComercioScopedRole(u?.role) && getUserComercioId(u) === Number(comercioAEliminar.id))));
    if (cid === comercioAEliminar.id) setCid(null);
    setModal(null);
    setEditId(null);
    setForm({});
    notify("Comercio eliminado correctamente.", "success");
  }

  if (trackingPedidoId) {
    let pedidoSeguimiento = pedidos.find(p => getPedidoTrackingKey(p) === String(trackingPedidoId) || String(p.id) === String(trackingPedidoId));
    if (!pedidoSeguimiento) {
      const persisted = loadPersistedPedidos();
      const fromCache = persisted.find(p => getPedidoTrackingKey(p) === String(trackingPedidoId) || String(p.id) === String(trackingPedidoId));
      if (fromCache) {
        pedidoSeguimiento = fromCache;
        setPedidos(prev => [fromCache, ...prev.filter(p => p.id !== fromCache.id)]);
      }
    }

    if (!pedidoSeguimiento && !dbReady) {
      return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
        <div style={{ ...S.card, padding: "20px 22px", maxWidth: 420, width: "100%", display: "grid", gap: 10, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Cargando seguimiento...</div>
          <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>Sincronizando estado del pedido en tiempo real.</div>
        </div>
      </div>);
    }
    if (!pedidoSeguimiento) {
      return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
        <div style={{ ...S.card, padding: "20px 22px", maxWidth: 420, width: "100%", display: "grid", gap: 10, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Pedido no encontrado</div>
          <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>El enlace de seguimiento no existe o el pedido ya no esta disponible.</div>
          <Btn onClick={() => {
            if (typeof window !== "undefined") {
              window.history.pushState({}, "", "/");
            }
            setTrackingPedidoId(null);
          }}>Ir al inicio</Btn>
        </div>
      </div>);
    }
    const comercioPedido = data.find(c => Number(c.id) === Number(pedidoSeguimiento.comercioId));
    return withToasts(
      <VistaSeguimiento
        pedido={pedidoSeguimiento}
        comercio={comercioPedido || null}
        estados={ESTADOS}
        ui={lazySharedUi}
        utils={lazySharedUtils}
        onRatePedido={onRatePedido}
        onBack={() => {
          const key = String(comercioPedido?.id ?? pedidoSeguimiento?.comercioId ?? "");
          const pid = String(getPedidoTrackingKey(pedidoSeguimiento) || trackingPedidoId || pedidoSeguimiento?.id || "");
          const finalizado = isPedidoFinalizado(pedidoSeguimiento);
          if (key && pid && !finalizado) {
            setLastTrackingByComercio(prev => ({ ...prev, [key]: pid }));
          } else if (key && finalizado) {
            setLastTrackingByComercio(prev => {
              const next = { ...prev };
              delete next[key];
              if (typeof window !== "undefined") {
                if (Object.keys(next).length > 0) {
                  window.localStorage.setItem(TRACKING_BY_COMERCIO_KEY, JSON.stringify(next));
                } else {
                  window.localStorage.removeItem(TRACKING_BY_COMERCIO_KEY);
                }
              }
              return next;
            });
          }
          if (typeof window !== "undefined") {
            const target = comercioPedido?.slug
              ? `/menu/${comercioPedido.slug}${!finalizado && pid ? `?seguimiento=${encodeURIComponent(pid)}` : ""}`
              : "/";
            window.history.pushState({}, "", target);
          }
          setTrackingPedidoId(null);
          setMenuTrackingPedidoId(!finalizado ? (pid || null) : null);
          setPublicMenuSlug(comercioPedido?.slug || null);
        }}
      />
    );
  }

  const appIsBooting = !routeReady || !usersReady || !sessionRestoreDone || panelHydrating;

  if (appIsBooting) {
    const loadingMessage = !routeReady
      ? "Preparando tu experiencia..."
      : !usersReady
        ? "Cargando acceso seguro..."
        : "Restaurando tu sesión...";
    return withToasts(<div className="app-initial-loader" role="status" aria-live="polite" aria-label={loadingMessage}>
      <div className="app-initial-loader__brand" aria-hidden="true">P</div>
      <div className="app-initial-loader__spinner" aria-hidden="true" />
      <div className="app-initial-loader__message">{loadingMessage}</div>
    </div>);
  }

  const comercioPublico = isDemoMenuRoute
    ? DEMO_COMMERCE
    : publicMenuSlug ? data.find(c => c.slug === publicMenuSlug && c.activo) : null;

  if (publicMenuSlug) {
    if (!dbReady) {
      return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
        <div style={{ ...S.card, padding: "20px 22px", maxWidth: 420, width: "100%", display: "grid", gap: 10, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Cargando menu...</div>
          <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>Sincronizando datos del comercio.</div>
        </div>
      </div>);
    }
    if (publicMenuUnavailable) {
      return withToasts(<div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "28px 20px", background: "var(--color-background-secondary)" }}>
        <div style={{ display: "grid", justifyItems: "center", gap: 20, textAlign: "center" }}>
          {publicMenuUnavailable.logoUrl && <img src={publicMenuUnavailable.logoUrl} alt="Logo del comercio" style={{ width: 112, height: 112, objectFit: "contain", borderRadius: 24 }} />}
          <div style={{ fontSize: 18, fontWeight: 650, color: "var(--color-text-primary)" }}>El menú de este comercio no está disponible</div>
        </div>
      </div>);
    }
    if (!comercioPublico) {
      return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
        <div style={{ ...S.card, padding: "20px 22px", maxWidth: 420, width: "100%", display: "grid", gap: 10, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Menu no disponible</div>
          <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>El enlace solicitado no existe o el comercio esta inactivo.</div>
        </div>
      </div>);
    }
    return withToasts(<Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px", color: "var(--color-text-secondary)" }}>Cargando menu...</div>}>
      <LazyVistaCliente
        comercio={comercioPublico}
        demoMode={isDemoMenuRoute}
        hideBack
        onBack={() => { }}
        onNuevoPedido={onNuevoPedido}
        onRatePedido={onRatePedido}
        onCheckMercadoPagoConfig={onCheckMercadoPagoConfig}
        onCreateMercadoPagoCheckout={onCreateMercadoPagoCheckout}
        onOpenTracking={openTrackingPedido}
        lastTrackingPedidoId={resolveActiveTrackingId(menuTrackingPedidoId || lastTrackingByComercio[String(comercioPublico.id)] || null, pedidos)}
        pedidos={pedidos}
        orderBackendReady={!isDemoMenuRoute && dbEnabled && dbReady}
        ui={lazySharedUi}
        utils={lazySharedUtils}
      />
    </Suspense>);
  }

  if (isLandingRoute && !session) {
    return <Suspense fallback={null}><LazyLanding subscriptionPlans={subscriptionPlans} /></Suspense>;
  }

  if (isSignupRoute && !session) {
    return <PublicSignupScreen subscriptionPlans={subscriptionPlans} />;
  }

  if (isPasswordRecoveryRoute && !session) {
    return <PasswordRecoveryScreen />;
  }

  if (isPasswordResetRoute && !session) {
    return <PasswordResetScreen />;
  }

  if (isEmailVerificationRoute && !session) {
    return <EmailVerificationScreen />;
  }

  if (isSubscriptionSuccessRoute) {
    return <SubscriptionPaymentSuccessScreen />;
  }

  if (!MESAS_FEATURE_ENABLED && (isMozoRoute || isMesasRoute || session?.role === "mozo")) {
    return withToasts(<div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "28px 16px", background: "var(--color-background-secondary)" }}>
      <div style={{ ...S.card, width: "min(440px, 100%)", padding: "30px 26px", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>Sistema de mesas próximamente</div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: "var(--color-text-secondary)" }}>Estamos enfocando PedidoSimple en menú online, pedidos y delivery. El sistema de salón volverá en una próxima etapa.</div>
        <a href="/" style={{ display: "inline-flex", justifyContent: "center", alignItems: "center", minHeight: 42, borderRadius: 9, background: "#3157D6", color: "#ffffff", textDecoration: "none", fontWeight: 800 }}>Volver al inicio</a>
      </div>
    </div>);
  }

  const scopedAccessComercio = scopedAccessSlug ? data.find(c => String(c.slug || "").toLowerCase() === String(scopedAccessSlug).toLowerCase()) : null;
  if (isScopedAccessRoute && !dbReady) {
    return withToasts(<div className="app-initial-loader" role="status" aria-live="polite" aria-label="Cargando acceso del comercio">
      <div className="app-initial-loader__brand" aria-hidden="true">P</div>
      <div className="app-initial-loader__spinner" aria-hidden="true" />
      <div className="app-initial-loader__message">Cargando acceso del comercio...</div>
    </div>);
  }
  if (isScopedAccessRoute && !scopedAccessComercio) {
    return withToasts(<div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "28px 16px", background: "var(--color-background-secondary)" }}>
      <div style={{ ...S.card, width: "min(440px, 100%)", padding: "28px 24px", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 850 }}>Acceso no disponible</div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: "var(--color-text-secondary)" }}>Revisá el enlace del comercio o pedile al administrador que te comparta uno nuevo.</div>
        <a href="/login" style={{ minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 10, background: "#3157D6", color: "#fff", fontWeight: 800, textDecoration: "none" }}>Ir al acceso general</a>
      </div>
    </div>);
  }

  if (!session || (isDeliveryRoute && session.role !== "delivery") || (isMozoRoute && session.role !== "mozo")) {
    if (isDeliveryRoute) {
      const staffComercio = staffSlug ? scopedAccessComercio : null;
      return withToasts(<DeliveryLoginScreen users={users} comercio={staffComercio} onLogin={user => { setPanelHydrating(true); setSession(user); setCid(Number(user.comercioId ?? user.id)); setAppView("delivery"); }} />);
    }
    if (isMozoRoute) {
      const staffComercio = staffSlug ? scopedAccessComercio : null;
      return withToasts(<MozoLoginScreen users={users} comercio={staffComercio} onLogin={user => {
        setPanelHydrating(true);
        setSession(user);
        setCid(Number(user.comercioId ?? getUserComercioId(user)));
        setAppView("mesas");
        if (!staffSlug && typeof window !== "undefined" && window.location.pathname !== "/mesas") {
          window.history.pushState({}, "", "/mesas");
        }
        setIsMozoRoute(false);
        setIsMesasRoute(true);
      }} />);
    }
    return withToasts(<LoginScreen comercio={comercioLoginSlug ? scopedAccessComercio : null} comercios={data} users={users} onLogin={user => {
      setPanelHydrating(true);
      setSession(user);
      if (user.role === "superadmin") {
        setCid(null);
        setAppView("admin-sa");
        if (typeof window !== "undefined") window.history.replaceState({}, "", "/panel");
        setComercioLoginSlug(null);
        setStaffSlug(null);
        setIsLoginRoute(false);
        return;
      }
      if (user.role === "mozo") {
        setCid(Number(user.comercioId ?? getUserComercioId(user)));
        setAppView("mesas");
        if (typeof window !== "undefined" && window.location.pathname !== "/mesas") {
          window.history.pushState({}, "", "/mesas");
        }
        setIsMozoRoute(false);
        setIsMesasRoute(true);
        return;
      }
      if (user.role === "delivery") {
        setCid(Number(user.comercioId ?? getUserComercioId(user)));
        setAppView("delivery");
        if (typeof window !== "undefined") window.history.replaceState({}, "", "/delivery");
        setComercioLoginSlug(null);
        setStaffSlug(null);
        setIsLoginRoute(false);
        setIsDeliveryRoute(true);
        setIsMozoRoute(false);
        return;
      }
      setCid(Number(user.comercioId ?? user.id));
      setTab("pedidos");
      setEditTab("menu");
      setMenuEditMode(false);
      setAppView("admin-c");
      if (typeof window !== "undefined") window.history.replaceState({}, "", "/panel");
      setComercioLoginSlug(null);
      setStaffSlug(null);
      setIsLoginRoute(false);
    }} />);
  }

  const misPedidosActivos = session.role === "comercio"
    ? pedidos.filter(p => p.comercioId === Number(session.comercioId ?? session.id) && !isPedidoFinalizado(p)).length
    : 0;
  const panelAdminAuth = session?.usuario && session?.authPassword
    ? { usuario: String(session.usuario || ""), password: String(session.authPassword || ""), role: String(session.role || ""), comercioId: Number(session.comercioId || 0) || null }
    : null;

  function Topbar() {
    return <AppCard sx={{ mb: 2.5, p: "10px 12px", borderRadius: 4, background: "rgba(255,255,255,0.86)", borderColor: "rgba(89,62,36,0.14)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: isMobile ? "stretch" : "center", flexDirection: isMobile ? "column" : "row", gap: isMobile ? 10 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ width: 34, height: 34, borderRadius: 12, background: "linear-gradient(135deg, #fff7ed, #eef4ff)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(89,62,36,0.1)" }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" stroke="#315d99" strokeWidth="2" /><path d="M7 11V7a5 5 0 0110 0v4" stroke="#315d99" strokeWidth="2" strokeLinecap="round" /></svg></div>
          <span style={{ fontSize: 13, color: "var(--color-text-primary)", fontWeight: 800 }}>{session.nombre}</span>
          <Chip c={session.role === "superadmin" ? "purple" : session.role === "mozo" ? "amber" : "teal"} small>{session.role === "superadmin" ? "Super admin" : session.role === "mozo" ? "Mozo" : "Comercio"}</Chip>
          <Chip c={dbEnabled ? "green" : "gray"} small>{dbEnabled ? "Online" : "Local"}</Chip>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: isMobile ? "stretch" : "flex-end" }}>
          {MESAS_FEATURE_ENABLED && (session.role === "superadmin" || session.role === "mozo" || (session.role === "comercio" && isMesasFeatureEnabled(comercio))) && <Btn small full={isMobile} onClick={() => {
            const targetComercio = session.role === "superadmin"
              ? (
                (Number.isFinite(Number(cid)) && Number(cid) > 0
                  ? data.find(c => Number(c.id) === Number(cid))
                  : null)
                || (comerciosVisibles || []).find(c => c?.activo && isMesasFeatureEnabled(c))
                || (comerciosVisibles || []).find(c => isMesasFeatureEnabled(c))
                || null
              )
              : comercio;
            if (!isMesasFeatureEnabled(targetComercio)) {
              notify("El sistema de mesas no esta habilitado para este comercio.", "warning");
              return;
            }
            if (session.role === "superadmin" && (!Number.isFinite(Number(cid)) || Number(cid) <= 0)) {
              const fallbackComercio = targetComercio;
              if (!fallbackComercio?.id) {
                notify("No hay comercios con mesas habilitadas para abrir Mesas.", "warning");
                return;
              }
              setCid(Number(fallbackComercio.id));
            }
            setAppView("mesas");
            window.history.pushState({}, "", "/mesas");
            setIsMozoRoute(false);
            setIsMesasRoute(true);
          }}>Mesas</Btn>}
          <Btn small full={isMobile} onClick={logout}>Cerrar sesion</Btn>
        </div>
      </div>
    </AppCard>;
  }

  function logout() {
    clearPersistedSession();
    savePersistedSelectedComercioId(null);
    if (pushEndpoint) {
      setPushSubscriptionEnabledByEndpoint(pushEndpoint, false).catch(error => {
        console.error("No se pudo desactivar push al cerrar sesion:", error?.message || error);
      });
    }
    setPushEndpoint("");
    setPanelHydrating(false);
    setSession(null);
    setCid(null);
    setAppView("home");
    setTab("pedidos");
    setEditTab("menu");
    setMenuEditMode(false);
    setModal(null);
    setEditId(null);
    setForm({});
    if (typeof window !== "undefined") {
      const logoutTarget = "/login";
      if (window.location.pathname !== logoutTarget) {
        window.history.pushState({}, "", logoutTarget);
      }
      setStaffSlug(getStaffSlugFromPath(logoutTarget));
      setComercioLoginSlug(getComercioLoginSlugFromPath(logoutTarget));
      setIsDeliveryRoute(isDeliveryLoginPath(logoutTarget));
      setIsMozoRoute(isMozoLoginPath(logoutTarget));
      setIsLoginRoute(isAdminLoginPath(logoutTarget));
      setIsLandingRoute(false);
      setIsSignupRoute(false);
      setIsMesasRoute(false);
      setPublicMenuSlug(null);
      setTrackingPedidoId(null);
      setMenuTrackingPedidoId(null);
    }
  }

  async function openAuditLog(comercioId = cid, deletedOnly = false) {
    setModal("auditLog");
    setForm({ auditComercioId: Number(comercioId || 0) || null, auditDeletedOnly: deletedOnly });
    setAuditBusy(true);
    const { data: entries, error } = await fetchAuditLog({ comercioId, limit: 150, deletedOnly });
    setAuditBusy(false);
    if (error) {
      setAuditEntries([]);
      notify(error.message || "No se pudo cargar la actividad.", "error");
      return;
    }
    setAuditEntries(Array.isArray(entries) ? entries : []);
  }

  async function restoreFromAudit(entry) {
    if (!entry?.id || auditBusy) return;
    const confirmed = await confirmAsync({
      title: "Recuperar pedido",
      message: `Se volverá a incorporar el pedido #${entry.entityId} al historial.`,
      confirmLabel: "Recuperar",
    });
    if (!confirmed) return;
    setAuditBusy(true);
    const { error } = await restoreAuditEntry(entry.id);
    setAuditBusy(false);
    if (error) {
      notify(error.message || "No se pudo recuperar el pedido.", "error");
      return;
    }
    notify(`Pedido #${entry.entityId} recuperado.`, "success");
    syncPedidosNowRef.current?.({ force: true, delayMs: 80 });
    await openAuditLog(form?.auditComercioId || cid, form?.auditDeletedOnly === true);
  }

  function renderModal() {
    if (!modal) return null;

    if (modal === "auditLog") {
      const actionLabel = { create: "Creación", update: "Modificación", delete: "Eliminación", restore: "Recuperación" };
      return <Modal title="Actividad y papelera" onClose={() => { if (!auditBusy) { setModal(null); setAuditEntries([]); setForm({}); } }} size={760}>
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ color: "var(--color-text-secondary)", fontSize: 12.5, lineHeight: 1.45 }}>Consultá quién realizó cada cambio y recuperá pedidos eliminados.</div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <Btn small primary={!form?.auditDeletedOnly} onClick={() => openAuditLog(form?.auditComercioId || cid, false)}>Toda la actividad</Btn>
              <Btn small primary={form?.auditDeletedOnly === true} onClick={() => openAuditLog(form?.auditComercioId || cid, true)}>Papelera</Btn>
            </div>
          </div>
          {auditBusy && <div role="status" style={{ padding: 18, textAlign: "center", color: "var(--color-text-secondary)" }}>Cargando actividad...</div>}
          {!auditBusy && auditEntries.length === 0 && <div style={{ padding: 20, border: "1px dashed var(--color-border-secondary)", borderRadius: 12, textAlign: "center", color: "var(--color-text-secondary)", fontSize: 13 }}>Todavía no hay actividad registrada en esta vista.</div>}
          {!auditBusy && auditEntries.length > 0 && <div style={{ display: "grid", gap: 8, maxHeight: "min(62vh, 560px)", overflowY: "auto", paddingRight: 3 }}>
            {auditEntries.map(entry => {
              const restored = Boolean(entry.restoredAt);
              const canRestore = entry.reversible && !restored;
              const date = entry.createdAt ? new Date(entry.createdAt).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }) : "";
              return <div key={entry.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "11px 12px", border: "1px solid var(--color-border-tertiary)", borderRadius: 11, background: "var(--color-background-primary)" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}><Chip c={entry.action === "delete" ? "red" : entry.action === "restore" ? "green" : entry.action === "create" ? "blue" : "gray"} small>{actionLabel[entry.action] || entry.action}</Chip>{restored && <Chip c="green" small>Recuperado</Chip>}<span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>{date}</span></div>
                  <div style={{ marginTop: 5, fontSize: 13.5, fontWeight: 750, color: "var(--color-text-primary)" }}>{entry.summary}</div>
                  <div style={{ marginTop: 3, fontSize: 11.5, color: "var(--color-text-secondary)" }}>{entry.actorName || "Sistema"} · {entry.actorRole || "system"}</div>
                </div>
                {canRestore && <Btn small primary disabled={auditBusy} onClick={() => restoreFromAudit(entry)}>Recuperar</Btn>}
              </div>;
            })}
          </div>}
        </div>
      </Modal>;
    }

    if (modal === "ownPassword") {
      const busy = form?.passwordBusy === true;
      const saveOwnPassword = async () => {
        const currentPassword = String(form?.currentPassword || "");
        const newPassword = String(form?.newPassword || "");
        const confirmPassword = String(form?.confirmPassword || "");
        if (!currentPassword) return notify("Ingresá tu contraseña actual.", "warning");
        if (newPassword.length < 10) return notify("La nueva contraseña debe tener al menos 10 caracteres.", "warning");
        if (newPassword !== confirmPassword) return notify("Las contraseñas nuevas no coinciden.", "warning");
        setForm(previous => ({ ...previous, passwordBusy: true }));
        const { error } = await changeOwnPassword(currentPassword, newPassword);
        if (error) {
          notify(error.message || "No se pudo cambiar la contraseña.", "error");
          setForm(previous => ({ ...previous, passwordBusy: false }));
          return;
        }
        setSession(previous => previous ? { ...previous, authPassword: newPassword } : previous);
        setPanelRequestAuth({ ...session, password: newPassword });
        setModal(null);
        setForm({});
        notify("Contraseña actualizada correctamente.", "success");
      };
      return <Modal title="Mi cuenta · Cambiar contraseña" onClose={() => { if (!busy) { setModal(null); setForm({}); } }} size={480}>
        <div style={{ display: "grid", gap: 13 }}>
          <Field label="Contraseña actual"><input type="password" autoComplete="current-password" value={form?.currentPassword || ""} onChange={event => setForm(previous => ({ ...previous, currentPassword: event.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <Field label="Nueva contraseña" hint="Mínimo 10 caracteres"><input type="password" autoComplete="new-password" value={form?.newPassword || ""} onChange={event => setForm(previous => ({ ...previous, newPassword: event.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <Field label="Repetir nueva contraseña"><input type="password" autoComplete="new-password" value={form?.confirmPassword || ""} onChange={event => setForm(previous => ({ ...previous, confirmPassword: event.target.value }))} onKeyDown={event => event.key === "Enter" && saveOwnPassword()} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <div style={{ padding: "10px 12px", borderRadius: 9, background: "var(--color-background-info)", color: "var(--color-text-secondary)", fontSize: 12.5, lineHeight: 1.45 }}>Cuando la guardes, esta sesión seguirá activa con la contraseña nueva.</div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}><Btn disabled={busy} onClick={() => { setModal(null); setForm({}); }}>Cancelar</Btn><Btn primary disabled={busy} onClick={saveOwnPassword}>{busy ? "Guardando..." : "Cambiar contraseña"}</Btn></div>
        </div>
      </Modal>;
    }

    if (modal === "subscriptionPlans") {
      return <Modal title="Precios de los planes" onClose={() => { setModal(null); setForm({}); }} size={620}>
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ padding: "11px 13px", borderRadius: 10, background: "var(--color-background-info)", color: "var(--color-text-secondary)", fontSize: 12.5, lineHeight: 1.5 }}>
            Estos valores se muestran en la landing, en el registro y al elegir un plan para un comercio. Los importes personalizados que ya tenga un comercio no se modifican automáticamente.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            {Object.values(subscriptionPlans).map((plan) => <div key={plan.id} style={{ display: "grid", gap: 10, padding: 15, border: "1px solid var(--color-border-secondary)", borderRadius: 13, background: "var(--color-background-primary)" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 850 }}>{plan.name}</div>
                <div style={{ marginTop: 4, fontSize: 12, lineHeight: 1.4, color: "var(--color-text-secondary)" }}>{plan.description}</div>
              </div>
              <Field label="Precio mensual (ARS)">
                <input
                  type="number"
                  min="0"
                  step="100"
                  inputMode="numeric"
                  aria-label={`Precio mensual de ${plan.name}`}
                  value={form?.planPrices?.[plan.id] ?? ""}
                  onChange={event => setForm(prev => ({ ...prev, planPrices: { ...(prev.planPrices || {}), [plan.id]: event.target.value } }))}
                  style={{ width: "100%", boxSizing: "border-box" }}
                />
              </Field>
            </div>)}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
            <Btn onClick={() => { setModal(null); setForm({}); }}>Cancelar</Btn>
            <Btn primary disabled={subscriptionPlansBusy} onClick={saveSubscriptionPlans}>{subscriptionPlansBusy ? "Guardando..." : "Guardar precios"}</Btn>
          </div>
        </div>
      </Modal>;
    }

    if (modal === "subscription") {
      const comercioSubscription = data.find(c => Number(c.id) === Number(editId));
      const currentStatus = String(comercioSubscription?.subscription?.status || comercioSubscription?.subscriptionStatus || "active");
      const statusLabel = { trial: "En prueba", active: "Activa", past_due: "Vencida", suspended: "Suspendida", cancelled: "Cancelada" }[currentStatus] || currentStatus;
      const statusColor = currentStatus === "active" ? "#1D9E75" : currentStatus === "trial" ? "#315D99" : "#C45151";
      return <Modal title={`Suscripcion · ${comercioSubscription?.nombre || "Comercio"}`} onClose={() => { setModal(null); setForm({}); setSubscriptionPayments([]); }} size={720}>
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 10, background: "var(--color-background-secondary)", border: "1px solid var(--color-border-tertiary)" }}>
            <div><div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Estado operativo actual</div><div style={{ fontWeight: 800, color: statusColor, marginTop: 2 }}>{statusLabel}</div></div>
            {subscriptionBusy && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Actualizando...</span>}
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Plan y vigencia</div>
            <div role="radiogroup" aria-label="Plan de suscripción" style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              {Object.values(subscriptionPlans).map(plan => {
                const selected = normalizeSubscriptionPlanId(form.planId) === plan.id;
                return <button
                  key={plan.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setForm(prev => ({ ...prev, planId: plan.id, billingAmount: String(plan.amount) }))}
                  style={{ minHeight: 118, padding: "14px 15px", textAlign: "left", borderRadius: 13, border: `2px solid ${selected ? "var(--color-text-info)" : "var(--color-border-secondary)"}`, background: selected ? "var(--color-background-info)" : "var(--color-background-primary)", color: "var(--color-text-primary)", cursor: "pointer", boxShadow: selected ? "0 8px 24px rgba(49, 93, 153, .12)" : "none" }}
                >
                  <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{plan.name}</strong>
                    <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${selected ? "var(--color-text-info)" : "var(--color-border-primary)"}`, background: selected ? "var(--color-text-info)" : "transparent", boxShadow: selected ? "inset 0 0 0 4px var(--color-background-primary)" : "none", flexShrink: 0 }} />
                  </span>
                  <span style={{ display: "block", marginTop: 7, fontSize: 18, fontWeight: 800 }}>$ {plan.amount.toLocaleString("es-AR")} <small style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-secondary)" }}>/ mes</small></span>
                  <span style={{ display: "block", marginTop: 6, fontSize: 12, lineHeight: 1.4, color: "var(--color-text-secondary)" }}>{plan.description}</span>
                </button>;
              })}
            </div>
            <div style={{ padding: "9px 11px", borderRadius: 9, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", fontSize: 12, lineHeight: 1.4 }}>
              {getSubscriptionPlanDetails(form.planId, subscriptionPlans).mesasHabilitadas ? "Al guardar, el comercio tendrá habilitados el menú online y la gestión de mesas." : "Al guardar, el comercio tendrá el menú online y la gestión de mesas quedará deshabilitada."}
            </div>
            <Field label="Email del comercio (contacto y pagos)"><input type="email" value={form.comercioEmail || ""} onChange={e => setForm(prev => ({ ...prev, comercioEmail: e.target.value }))} placeholder="correo@comercio.com" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 10 }}>
              <Field label="Estado"><select value={form.subscriptionStatus || "active"} onChange={e => setForm(prev => ({ ...prev, subscriptionStatus: e.target.value }))} style={{ width: "100%" }}><option value="trial">Prueba</option><option value="active">Activa</option><option value="past_due">Vencida</option><option value="suspended">Suspendida</option><option value="cancelled">Cancelada</option></select></Field>
              <Field label="Fin de prueba"><input type="date" value={form.trialEndsAt || ""} onChange={e => setForm(prev => ({ ...prev, trialEndsAt: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
              <Field label="Servicio pago hasta"><input type="date" value={form.paidUntil || ""} onChange={e => setForm(prev => ({ ...prev, paidUntil: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
              <Field label="Abono mensual"><input type="number" min="0" value={form.billingAmount || ""} onChange={e => setForm(prev => ({ ...prev, billingAmount: e.target.value }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
              <Field label="Moneda"><select value={form.billingCurrency || "ARS"} onChange={e => setForm(prev => ({ ...prev, billingCurrency: e.target.value }))} style={{ width: "100%" }}><option value="ARS">ARS</option><option value="USD">USD</option></select></Field>
            </div>
            <Field label="Notas internas"><textarea value={form.subscriptionNotes || ""} onChange={e => setForm(prev => ({ ...prev, subscriptionNotes: e.target.value }))} rows={2} style={{ width: "100%", boxSizing: "border-box", resize: "vertical" }} placeholder="Acuerdos, observaciones o seguimiento" /></Field>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><Btn primary disabled={subscriptionBusy} onClick={saveComercioSubscription}>Guardar suscripcion</Btn></div>
          </div>
          <div style={{ borderTop: "1px solid var(--color-border-tertiary)" }} />
          <div style={{ display: "grid", gap: 10 }}>
            <div><div style={{ fontSize: 14, fontWeight: 800 }}>Registrar pago</div><div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Al registrarlo, el comercio queda activo hasta la fecha indicada.</div></div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 10 }}>
              <Field label="Monto"><input type="number" min="0" value={form.paymentAmount || ""} onChange={e => setForm(prev => ({ ...prev, paymentAmount: e.target.value }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
              <Field label="Medio de pago"><input value="Transferencia" readOnly aria-readonly="true" style={{ width: "100%", boxSizing: "border-box", background: "var(--color-background-secondary)" }} /></Field>
              <Field label="Activo hasta">
                <div style={{ display: "grid", gap: 7 }}>
                  <input type="date" value={form.paymentUntil || ""} onChange={e => setForm(prev => ({ ...prev, paymentUntil: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} />
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }} aria-label="Fechas rápidas">
                    {[1, 2, 3].map(months => <button key={months} type="button" onClick={() => setForm(prev => ({ ...prev, paymentUntil: getDateInputAfterMonths(months) }))} style={{ border: "1px solid var(--color-border-tertiary)", background: "var(--color-background-secondary)", color: "var(--color-text-primary)", borderRadius: 7, padding: "5px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{months} {months === 1 ? "mes" : "meses"}</button>)}
                  </div>
                </div>
              </Field>
              <Field label="Comprobante / referencia"><input value={form.paymentReference || ""} onChange={e => setForm(prev => ({ ...prev, paymentReference: e.target.value }))} placeholder="Opcional" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
            </div>
            <Field label="Nota del pago"><input value={form.paymentNotes || ""} onChange={e => setForm(prev => ({ ...prev, paymentNotes: e.target.value }))} placeholder="Opcional" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><Btn primary disabled={subscriptionBusy || !form.paymentAmount || !form.paymentUntil} onClick={registerComercioPayment}>Registrar pago</Btn></div>
          </div>
          <div style={{ borderTop: "1px solid var(--color-border-tertiary)" }} />
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Historial de pagos</div>
            {subscriptionPayments.length === 0 ? <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Todavia no hay pagos registrados.</div> : subscriptionPayments.map(payment => {
              const isDeleting = Number(deletingSubscriptionPaymentId) === Number(payment.id);
              return <div key={payment.id} aria-busy={isDeleting || undefined} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(110px, 1fr) 1fr 1fr auto", gap: 8, alignItems: "center", padding: "9px 10px", borderRadius: 9, background: "var(--color-background-secondary)", fontSize: 12 }}>
                <strong>$ {Number(payment.amount || 0).toLocaleString("es-AR")} {payment.currency}</strong><span>{payment.paymentMethod}</span><span style={{ color: "var(--color-text-secondary)" }}>Hasta {payment.periodUntil ? new Date(payment.periodUntil).toLocaleDateString("es-AR") : "-"}{payment.reference ? ` · ${payment.reference}` : ""}</span><Btn small danger ghost disabled={subscriptionBusy || isDeleting} onClick={() => askConfirm({ title: "Eliminar pago", message: "Se eliminara este pago registrado y la vigencia del comercio se recalculara con los pagos restantes.", confirmLabel: "Eliminar pago", onConfirm: () => deleteComercioPayment(payment), danger: true })}>{isDeleting ? "Eliminando..." : "Eliminar"}</Btn>
              </div>;
            })}
          </div>
        </div>
      </Modal>;
    }

    if (modal === "addComercio" || modal === "editComercio") {
      const isEdit = modal === "editComercio";
      const usuarioNuevo = String(form.usuario || "").trim().toLowerCase();
      const passNuevo = String(form.password || "");
      const passConfirm = String(form.confirm || "");
      const duplicateUsuario = false;
      const passShort = !isEdit && passNuevo.length > 0 && passNuevo.length < 6;
      const passMismatch = !isEdit && passConfirm.length > 0 && passNuevo !== passConfirm;
      const invalidNewUser = !isEdit && (!usuarioNuevo || !passNuevo || passShort || passMismatch || duplicateUsuario);
      return <Modal title={isEdit ? "Editar comercio" : "Nuevo comercio"} onClose={() => setModal(null)}>
        <Field label="Nombre"><input value={form.nombre || ""} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="La Parrilla del Sur" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Siglas" hint="2 letras"><input value={form.siglas || ""} onChange={e => setForm(f => ({ ...f, siglas: e.target.value.toUpperCase().slice(0, 2) }))} placeholder="PS" style={{ width: 72 }} /></Field>
        <Field label="Correo electrónico (Email)" hint="Para recuperación de cuenta, avisos y pagos"><input type="email" aria-label="Correo electrónico" value={form.email || ""} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="contacto@comercio.com" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Descripcion"><input value={form.descripcion || ""} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Breve descripcion" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        {!isEdit && <>
          <Field label="Usuario administrador" hint="Único dentro del comercio"><input value={form.usuario || ""} onChange={e => setForm(f => ({ ...f, usuario: e.target.value.toLowerCase() }))} placeholder="parrilla_centro" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <Field label="Contrasena" hint="Minimo 6 caracteres"><input type="password" value={form.password || ""} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Contrasena inicial" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <Field label="Repetir contrasena"><input type="password" value={form.confirm || ""} onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))} placeholder="Repetir contrasena" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          {duplicateUsuario && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Ese usuario ya existe. Elige otro.</div>}
          {passShort && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>La contrasena debe tener al menos 6 caracteres.</div>}
          {passMismatch && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Las contrasenas no coinciden.</div>}
          <div style={{ fontSize: 12, color: "#315D99", background: "#EEF4FF", border: "1px solid #C9DCF8", borderRadius: 8, padding: "9px 10px" }}>El comercio se crea con una prueba gratuita de 1 mes. Después podrás gestionar su suscripción desde el panel.</div>
        </>}
        <Field label="Color"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{PALETA.map(p => <div key={p.color} onClick={() => setForm(f => ({ ...f, color: p.color, textColor: p.text }))} style={{ width: 32, height: 32, borderRadius: 9, background: p.color, cursor: "pointer", border: form.color === p.color ? "2px solid var(--color-text-primary)" : "2px solid transparent" }} />)}</div></Field>

        {/* -- Personalización del menú -- */}
        {isEdit && <>
          <div style={{ borderTop: "1px solid var(--color-border-tertiary)", margin: "4px 0" }} />
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)", letterSpacing: 0.3 }}>Personalizar menú</div>

          <Field label="Tema visual">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {Object.values(MENU_THEMES).map(t => (
                <div key={t.id} onClick={() => setForm(f => ({ ...f, menuTema: t.id }))}
                  style={{
                    padding: "10px 12px", borderRadius: 10, cursor: "pointer", textAlign: "center",
                    border: (form.menuTema || "clasico") === t.id ? "2px solid var(--color-text-primary)" : "1.5px solid var(--color-border-tertiary)",
                    background: t.previewBg || (t.id === "oscuro" ? "#1E293B" : "var(--color-background-secondary)"),
                    color: t.previewText || (t.id === "oscuro" ? "#F8FAFC" : "var(--color-text-primary)"),
                  }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{t.name}</div>
                  <div style={{ fontSize: 11, opacity: .7, marginTop: 2 }}>{t.description}</div>
                </div>
              ))}
            </div>
          </Field>

          <Field label="Estilo del banner">
            <div style={{ display: "flex", gap: 8 }}>
              {BANNER_STYLES.map(b => (
                <div key={b.id} onClick={() => setForm(prev => ({ ...prev, bannerEstilo: b.id }))}
                  style={{
                    padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500,
                    border: (form.bannerEstilo || "completo") === b.id ? "2px solid var(--color-text-primary)" : "1.5px solid var(--color-border-tertiary)",
                    background: "var(--color-background-secondary)", color: "var(--color-text-primary)",
                  }}>
                  {b.name}
                </div>
              ))}
            </div>
          </Field>

          <Field label="Formato del logo">
            <div style={{ display: "flex", gap: 8 }}>
              {LOGO_SHAPES.map(f => (
                <div key={f.id} onClick={() => setForm(prev => ({ ...prev, logoForma: f.id }))}
                  style={{
                    padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500,
                    border: (form.logoForma || "circular") === f.id ? "2px solid var(--color-text-primary)" : "1.5px solid var(--color-border-tertiary)",
                    background: "var(--color-background-secondary)", color: "var(--color-text-primary)",
                    display: "flex", alignItems: "center", gap: 6,
                  }}>
                  <span>{f.icon}</span>
                  <span>{f.name}</span>
                </div>
              ))}
            </div>
          </Field>

          <Field label="Colores del menú" hint="Personaliza cada elemento">
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
              {[
                { key: "colorPrimario", label: "Botones", hint: "Fondo del botón" },
                { key: "colorTexto", label: "Texto btn", hint: "Texto del botón" },
                { key: "colorFondo", label: "Fondo", hint: "Fondo del menú" },
                { key: "colorCard", label: "Cards", hint: "Fondo de items" },
                { key: "colorTextoGeneral", label: "Texto", hint: "Texto principal" },
                { key: "colorBordeBtn", label: "Borde btn", hint: "Borde de botones" },
              ].map(({ key, label, hint }) => (
                <div key={key} style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center", minWidth: 56 }}>
                  <div style={{ position: "relative", width: 40, height: 40, borderRadius: 10, overflow: "hidden", border: "1.5px solid var(--color-border-tertiary)", cursor: "pointer", background: form[key] || "linear-gradient(135deg, #ccc 25%, #eee 25%, #eee 50%, #ccc 50%, #ccc 75%, #eee 75%)", backgroundSize: form[key] ? undefined : "8px 8px" }}>
                    <input
                      type="color"
                      value={form[key] || "#ffffff"}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      style={{ position: "absolute", inset: 0, width: "140%", height: "140%", top: "-20%", left: "-20%", opacity: 0, cursor: "pointer" }}
                      title={hint}
                    />
                  </div>
                  <div style={{ fontSize: 10, color: "var(--color-text-secondary)", textAlign: "center", lineHeight: 1.2 }}>{label}</div>
                  {form[key] && (
                    <button onClick={() => setForm(f => ({ ...f, [key]: null }))} title="Resetear" style={{ fontSize: 9, color: "var(--color-text-tertiary)", background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1 }}>auto</button>
                  )}
                </div>
              ))}
            </div>
          </Field>
        </>}

        <Btn primary full disabled={!form.nombre || !form.siglas || invalidNewUser} onClick={async () => {
          if (!form.nombre || !form.siglas) return;
          const slug = createSafeComercioSlug(form.nombre);
          const normalizedEmail = String(form.email || "").trim().toLowerCase();
          if (isEdit) {
            upd(editId, c => {
              const currentContacto = normalizeComercioContacto(c.contacto);
              return {
                ...c,
                ...form,
                email: normalizedEmail,
                contacto: {
                  ...currentContacto,
                  registroEmail: normalizedEmail,
                  email: normalizedEmail,
                },
              };
            });
            setModal(null);
            notify("Comercio actualizado correctamente.", "success");
          } else {
            if (invalidNewUser) return;
            const trialEndDate = new Date();
            const trialStartDay = trialEndDate.getDate();
            trialEndDate.setDate(1);
            trialEndDate.setMonth(trialEndDate.getMonth() + 1);
            const lastTrialMonthDay = new Date(trialEndDate.getFullYear(), trialEndDate.getMonth() + 1, 0).getDate();
            trialEndDate.setDate(Math.min(trialStartDay, lastTrialMonthDay));
            const trialEndsAt = trialEndDate.toISOString();
            const nuevoComercio = { nombre: form.nombre, siglas: form.siglas, slug, email: normalizedEmail, descripcion: form.descripcion || "", color: form.color || PALETA[0].color, textColor: form.textColor || PALETA[0].text, activo: true, menu: [], envios: [], pagos: [], subscriptionStatus: "trial", trialEndsAt, planId: "pedidos", billingAmount: getSubscriptionPlanDetails("pedidos", subscriptionPlans).amount, billingCurrency: "ARS", contacto: { instagram: "", telefono: "", direccion: "", banner: "", horarios: [], transferencia: { ...EMPTY_TRANSFERENCIA_INFO }, gestionPedidos: "", pedidosWhatsapp: "", onboardingRequired: true, onboardingDismissed: false, registroEmail: normalizedEmail, email: normalizedEmail } };
            let creds = await createPasswordCredentials(passNuevo);
            let createdWithEdge = false;
            let id = null;

            if (dbEnabled && dbReady && panelAdminAuth) {
              const { data, error } = await createComercioSecure({
                auth: panelAdminAuth,
                comercio: nuevoComercio,
                adminUser: { usuario: usuarioNuevo, nombre: form.nombre, password: passNuevo },
              });
              if (error) {
                console.error("No se pudo crear el comercio en el servidor.", error.message || error);
                notify(error.message || "No se pudo crear el comercio.", "error");
                return;
              } else {
                createdWithEdge = true;
                id = Number(data?.comercioId || 0) || null;
                if (data?.trialEndsAt) nuevoComercio.trialEndsAt = data.trialEndsAt;
                if (data?.passwordHash && data?.passwordSalt) {
                  creds = { passwordHash: data.passwordHash, passwordSalt: data.passwordSalt };
                }
              }
            }

            // Sin backend seguro se conserva el modo local, que necesita una ID estable.
            if (!id) {
              const maxComercioId = Math.max(
                0,
                ...data.map(c => Number(c.id) || 0),
                ...users.filter(u => u.role === "comercio").map(u => getUserComercioId(u) || 0),
              );
              id = maxComercioId + 1;
            }
            nuevoComercio.id = id;

            const nuevoUser = {
              id,
              role: "comercio",
              comercioId: id,
              nombre: form.nombre,
              usuario: usuarioNuevo,
              passwordHash: creds.passwordHash,
              passwordSalt: creds.passwordSalt,
              activo: true,
            };
            const nuevoComercioConAdmin = withComercioAdminAuth(nuevoComercio, nuevoUser);
            setData(p => [...p, normalizeComercioModel(nuevoComercioConAdmin)]);
            setUsers(prev => [...prev, nuevoUser]);
            notify("Comercio creado correctamente.", "success");

            if (dbEnabled && dbReady && !createdWithEdge) {
              persistComercio(nuevoComercioConAdmin);
              const { error } = await upsertPanelUser(nuevoUser);
              if (error) {
                if (isPanelUsersMissingError(error)) {
                  console.warn("Tabla panel_users no disponible. Usuario guardado localmente.");
                } else {
                  console.error("Error creando usuario del comercio:", error.message);
                  notify("Comercio creado, pero no se pudo guardar el usuario en la base de datos. Se guardo localmente.", "error");
                }
              }
            }
          }
          setModal(null);
          setForm({});
        }}>{isEdit ? "Guardar cambios" : "Crear comercio"}</Btn>
      </Modal>;
    }

    if (modal === "editCategoria") {
      const nombre = String(editingCategory?.nombre || "");
      const original = String(editingCategory?.original || "");
      const normalizedNombre = normalizeCategoriaNombre(nombre);
      const sinCambios = normalizeText(original) === normalizeText(normalizedNombre);
      const duplicada = normalizedNombre && getMenuCategorias(comercio).some(cat => (
        normalizeText(cat) !== normalizeText(original)
        && normalizeText(cat) === normalizeText(normalizedNombre)
      ));
      return <Modal title="Editar categoria" onClose={() => { setEditingCategory(null); setModal(null); }}>
        <Field label="Nombre de la categoria">
          <input
            value={nombre}
            onChange={e => setEditingCategory(prev => ({ ...(prev || {}), nombre: e.target.value }))}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); saveEditMenuCategoria(); } }}
            placeholder="Ej: Hamburguesas"
            style={{ width: "100%", boxSizing: "border-box" }}
            autoFocus
          />
        </Field>
        {duplicada && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Ya existe una categoria con ese nombre.</div>}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn onClick={() => { setEditingCategory(null); setModal(null); }}>Cancelar</Btn>
          <Btn primary disabled={!normalizedNombre || duplicada || sinCambios} onClick={saveEditMenuCategoria}>Guardar nombre</Btn>
        </div>
      </Modal>;
    }

    if (modal === "adminCategorias") {
      const cats = getMenuCategorias(comercio);
      return <Modal title="Administrar categorias" onClose={() => setModal(null)} size={620}>
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>
            Ordena, renombra o elimina categorias desde un solo lugar. Si eliminas una categoria con productos, se moveran a otra categoria disponible.
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: isMobile ? "wrap" : "nowrap" }}>
            <AddCategoryRow
              onAdd={addMenuCategoria}
              disabled={!menuEditMode}
              isMobile={isMobile}
              buttonLabel="Agregar categoria"
              inputStyle={{ flex: "1 1 220px", minWidth: 0 }}
            />
          </div>
          {!menuEditMode && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para modificar categorias.</div>}
          <div style={{ display: "grid", gap: 8 }}>
            {cats.length === 0 && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", padding: "14px 0" }}>Todavia no hay categorias.</div>}
            {cats.map((cat, idx) => {
              const count = (comercio.menu || []).filter(item => normalizeText(item?.cat) === normalizeText(cat)).length;
              const isCatDropTarget = menuDropTarget?.type === "category" && menuDropTarget?.categoria === cat;
              return <div
                key={cat}
                draggable={menuEditMode}
                onDragStart={event => onMenuDragStart(event, { type: "category", categoria: cat })}
                onDragEnd={resetMenuDragState}
                onDragOver={event => {
                  const payload = readMenuDragPayload(event);
                  if (!menuEditMode || payload?.type !== "category" || payload?.categoria === cat) return;
                  event.preventDefault();
                  if (!isCatDropTarget) setMenuDropTarget({ type: "category", categoria: cat });
                }}
                onDragLeave={() => { if (isCatDropTarget) setMenuDropTarget(null); }}
                onDrop={event => {
                  const payload = readMenuDragPayload(event);
                  event.preventDefault();
                  if (payload?.type === "category" && payload?.categoria && payload?.categoria !== cat) moveMenuCategoriaTo(payload.categoria, cat);
                  resetMenuDragState();
                }}
                style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) auto", gap: 10, alignItems: "center", padding: "10px 12px", border: isCatDropTarget ? "1px dashed #1D9E75" : "0.5px solid var(--color-border-secondary)", borderRadius: R.md, background: isCatDropTarget ? "rgba(29,158,117,0.08)" : "var(--color-background-secondary)", cursor: menuEditMode ? "grab" : "default" }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span style={{ color: "var(--color-text-tertiary)", fontSize: 12, lineHeight: 1, fontWeight: 800 }}>::</span>
                    <span style={{ fontSize: 14, fontWeight: 800, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cat}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{count} producto{count === 1 ? "" : "s"}</div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: isMobile ? "flex-start" : "flex-end" }}>
                  <Btn small disabled={!menuEditMode} onClick={() => openEditMenuCategoria(cat)}>Renombrar</Btn>
                  <Btn small disabled={!menuEditMode || idx === 0} onClick={() => moveMenuCategoriaTo(cat, cats[idx - 1])}>Subir</Btn>
                  <Btn small disabled={!menuEditMode || idx === cats.length - 1} onClick={() => moveMenuCategoriaTo(cat, cats[idx + 1])}>Bajar</Btn>
                  <Btn small danger disabled={!menuEditMode} onClick={() => requestDeleteMenuCategoria(cat)}>Eliminar</Btn>
                </div>
              </div>;
            })}
          </div>
        </div>
      </Modal>;
    }

    if (modal === "bulkPriceAdjust") {
      const cats = getMenuCategorias(comercio);
      const preview = getBulkPricePreview(comercio);
      return <Modal title="Ajuste masivo de precios" onClose={() => setModal(null)} size={560}>
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
            Configura el porcentaje y revisa la vista previa. Antes de aplicar, te vamos a pedir confirmacion.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "120px minmax(160px, 1fr) 150px", gap: 10, alignItems: "end" }}>
            <Field label="Porcentaje">
              <input
                type="number"
                step="0.1"
                value={bulkPriceForm.percent}
                onChange={e => setBulkPriceForm(prev => ({ ...prev, percent: e.target.value }))}
                placeholder="10"
                style={{ width: "100%", boxSizing: "border-box" }}
              />
            </Field>
            <Field label="Aplicar a">
              <select
                value={bulkPriceForm.scope}
                onChange={e => setBulkPriceForm(prev => ({ ...prev, scope: e.target.value }))}
                style={{ width: "100%", boxSizing: "border-box" }}
              >
                <option value="all">Todo el menu</option>
                {cats.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </Field>
            <Field label="Redondear">
              <select
                value={bulkPriceForm.round}
                onChange={e => setBulkPriceForm(prev => ({ ...prev, round: e.target.value }))}
                style={{ width: "100%", boxSizing: "border-box" }}
              >
                <option value="0">Sin redondeo</option>
                <option value="10">A $10</option>
                <option value="50">A $50</option>
                <option value="100">A $100</option>
                <option value="500">A $500</option>
              </select>
            </Field>
          </div>
          <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: R.md, padding: "12px 14px", background: "var(--color-background-secondary)", display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>
              Vista previa: {preview.pricePoints} precios en {preview.affectedCount} productos
              {preview.scope !== "all" ? ` de ${preview.scope}` : ""}.
            </div>
            {preview.samples.length > 0 ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {preview.samples.map(sample => (
                <span key={`${sample.nombre}-${sample.before}`} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 9px", borderRadius: 999, background: "var(--color-background-primary)", border: "1px solid var(--color-border-secondary)", fontSize: 12, color: "var(--color-text-secondary)" }}>
                  <strong style={{ color: "var(--color-text-primary)" }}>{sample.nombre}</strong>
                  $ {Number(sample.before || 0).toLocaleString("es-AR")} → $ {Number(sample.after || 0).toLocaleString("es-AR")}
                </span>
              ))}
            </div> : <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>No hay precios para ajustar con esta configuracion.</div>}
          </div>
          {!menuEditMode && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para poder aplicar el ajuste.</div>}
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 10 }}>
            <Btn full onClick={() => setModal(null)}>Cancelar</Btn>
            <Btn full primary disabled={!menuEditMode || preview.pricePoints <= 0 || Number(preview.percent) === 0} onClick={applyBulkPriceAdjust}>
              Continuar
            </Btn>
          </div>
        </div>
      </Modal>;
    }

    if (modal === "customTheme") {
      const colors = [
        { key: "colorFondo", label: "Fondo" },
        { key: "colorCard", label: "Tarjetas" },
        { key: "colorPrimario", label: "Botones" },
        { key: "colorTexto", label: "Texto de botones" },
        { key: "colorTextoGeneral", label: "Texto general" },
        { key: "colorBordeBtn", label: "Bordes" },
      ];
      return <Modal title="Paleta personalizada" onClose={() => { setModal(null); setForm({}); }} size={460}>
        <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.45, marginBottom: 4 }}>Elegí los colores del menú. Los cambios se aplican al guardar.</div>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 10 }}>
          {colors.map(({ key, label }) => <label key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", border: "1px solid var(--color-border-tertiary)", borderRadius: 10, fontSize: 13 }}>
            <span>{label}</span>
            <input type="color" value={form[key] || "#FFFFFF"} onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))} style={{ width: 38, height: 30, padding: 0, border: "none", background: "transparent", cursor: "pointer" }} />
          </label>)}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
          <Btn onClick={() => { setModal(null); setForm({}); }}>Cancelar</Btn>
          <Btn primary onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } upd(cid, c => ({ ...c, ...form, menuTema: "moderno", menuPaletaPreset: "personalizado" })); setModal(null); setForm({}); }}>Guardar paleta</Btn>
        </div>
      </Modal>;
    }

    if (modal === "addItem" || modal === "editItem") {
      const isEdit = modal === "editItem";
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
      const productHasUnsavedChanges = Boolean(productFormInitialSignature) && productFormInitialSignature !== JSON.stringify(form);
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
      const goToProductEditorStep = (step) => {
        setProductEditorStep(step);
        window.requestAnimationFrame(() => {
          const dialog = document.querySelector('[role="dialog"]');
          const scrollable = dialog?.querySelector('.overflow-y-auto') || dialog?.querySelector('div');
          if (scrollable) scrollable.scrollTop = 0;
        });
      };
      const resetProductForm = () => {
        setItemImageMsg("");
        setItemImageMsgTone("info");
        setItemImageBusy(false);
        setItemImageProgress(0);
        setProductAdvancedOpen(false);
        setForm({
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
        });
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
        const unidades = buildUnidadesFromForm(form);
        const precioBase = normalizeMoney(form.precio);
        const precioFinal = precioBase > 0 ? precioBase : (unidades[0]?.precio || 0);
        const imagenFinal = String(form.imagen || "").trim();
        const imagenVersionNueva = Date.now();
        const nombreFinal = String(form.nombre || "").trim();
        if (!nombreFinal) {
          setProductEditorStep("basico");
          notify("Escribí un nombre para el producto.", "warning");
          return;
        }
        if (variantesSinPrecio.length > 0 || variantesSinNombre.length > 0) {
          setProductEditorStep("venta");
          notify("Revisá las variantes: todas necesitan nombre y precio.", "warning");
          return;
        }
        if (precioFinal <= 0) {
          setProductEditorStep("basico");
          notify("Indicá un precio o una variante con precio.", "warning");
          return;
        }
        const isOferta = form.enOferta === true || (form.enOferta === undefined && Boolean((form.descuentoPorcentaje && Number(form.descuentoPorcentaje) > 0) || (form.precioOriginal && Number(form.precioOriginal) > 0)));
        const pctRaw = Math.floor(Number(form.descuentoPorcentaje || 0));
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
          notify("Debés indicar una categoría para el producto.", "error");
          return;
        }
        setLastEditedMenuCategory(categoriaSeleccionada);
        if (horariosCheck.errors.length > 0) {
          setProductEditorStep("avanzado");
          notify(horariosCheck.errors[0], "error");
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
            menu: [...updated.menu, { id, cat: categoriaSeleccionada, nombre: nombreFinal, descripcion: form.descripcion || "", imagen: imagenFinal, imagenVersion: imagenFinal ? imagenVersionNueva : null, precio: precioFinalGuardado, descuentoPorcentaje: descuentoPorcentajeFinal, unidades, tituloUnidades: String(form.tituloUnidades || "").trim() || null, minIngredientes, maxIngredientes, on: true, ingredientes: [], disponibleEnApp: form.disponibleEnApp !== false, disponibleParaDelivery: form.disponibleParaDelivery !== false, sector: normalizeMenuSector(form.sector), etiqueta: String(form.etiqueta || "").trim(), precioOriginal: precioOriginalFinal, menuDelDia: form.menuDelDia === true, menuDelDiaNota: String(form.menuDelDiaNota || "").trim(), grupoVolumen: String(form.grupoVolumen || "").trim().toLowerCase() || null, escalaVolumen: escalasVolumen, horarios }],
          };
        });
        notify("Producto agregado.", "success");
        if (keepOpen) {
          resetProductForm();
        } else {
          setModal(null);
        }
      };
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

        {/* PASO 1: BÁSICO & FOTO */}
        {productEditorStep === "basico" && (
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 320px", gap: 18, alignItems: "start" }}>
            {/* Columna Izquierda: Formulario Principal */}
            <div style={{ display: "grid", gap: 14 }}>
              <div style={{ padding: "9px 12px", border: "1px solid #BFDBFE", borderRadius: 10, background: "#EFF6FF", color: "#1E40AF", fontSize: 12.5, lineHeight: 1.45, display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>⚡</span>
                <div>
                  <strong>Empezá por lo esencial:</strong> nombre, categoría y precio. La foto, las variantes y las promociones son opcionales.
                </div>
              </div>

              <Field label="Nombre del producto">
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
                  Tamaños, Variantes o Presentaciones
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
                      Configurar venta por volumen ➔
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
            <div style={{ border: "1px solid var(--color-border-secondary)", borderRadius: 12, background: "var(--color-background-primary, #fff)", padding: "16px", display: "grid", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 750, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--color-text-tertiary)" }}>
                    📦 Combos y Venta por Volumen (Docenas, Packs, etc.)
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
                        No hay escalas configuradas aún. Elegí una plantilla rápida arriba o hacé clic en "+ Agregar escala".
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
                      + Agregar otra escala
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
              <Btn onClick={() => saveProduct({ keepOpen: true })}>
                Guardar y crear otro
              </Btn>
            )}

            {productEditorStep !== "avanzado" && (
              <Btn onClick={() => goToProductEditorStep(productEditorStep === "basico" ? "venta" : "avanzado")}>
                {productEditorStep === "basico" ? "Variantes →" : "Promos →"}
              </Btn>
            )}

            <Btn primary onClick={() => saveProduct()}>
              {isEdit ? "Guardar cambios" : "Agregar producto"}
            </Btn>
          </div>
        </div>
      </Modal>;
    }

    if (modal === "addEnvio") {
      const editLocked = !menuEditMode;
      const horariosDraft = form.horarios || [];
      const horariosCheck = validateHorarioRows(horariosDraft);
      const tipoEnvio = form.tipo || ENVIOS_OPT[0];
      const retiroEnLocal = isRetiroEnLocalTipo(tipoEnvio);
      return <Modal title="Nuevo tipo de envio" onClose={() => setModal(null)}>
        {editLocked && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para guardar cambios en envios.</div>}
        <Field label="Tipo"><select value={tipoEnvio} onChange={e => setForm(f => { const nextTipo = e.target.value; return { ...f, tipo: nextTipo, costo: isRetiroEnLocalTipo(nextTipo) ? "0" : (f.costo || "") }; })} style={{ width: "100%", boxSizing: "border-box" }}>{ENVIOS_OPT.map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Costo ($)" hint={retiroEnLocal ? "Retiro en local siempre es gratis." : undefined}><input type="number" value={retiroEnLocal ? "0" : (form.costo || "")} onChange={e => setForm(f => ({ ...f, costo: e.target.value }))} placeholder="0" disabled={retiroEnLocal} style={{ width: "100%", boxSizing: "border-box", opacity: retiroEnLocal ? 0.7 : 1, cursor: retiroEnLocal ? "not-allowed" : "text" }} /></Field>
        <Field label="Horario para este envio (opcional)" hint={<button disabled={editLocked} onClick={() => { if (editLocked) return; setForm(f => ({ ...f, horarios: [...(f.horarios || []), { dia: "", closed: false, allDay: false, openTime: "08:00", closeTime: "21:00" }] })); }} style={{ fontSize: 12, padding: "2px 9px", borderRadius: R.sm, border: "0.5px solid var(--color-border-secondary)", background: "transparent", cursor: editLocked ? "not-allowed" : "pointer", color: "var(--color-text-secondary)", opacity: editLocked ? 0.6 : 1 }}>+ Agregar</button>}>
          <div style={{ display: "grid", gap: 7 }}>
            {(form.horarios || []).map((h, i) => <div key={i} style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
              <select value={h.dia || ""} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, dia: e.target.value } : x) }))} style={{ flex: isMobile ? "1 1 100%" : "1 1 180px", minWidth: isMobile ? "100%" : "160px", fontSize: 13, boxSizing: "border-box" }}>
                <option value="">Seleccionar dia</option>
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
              <div style={{ marginLeft: "auto", flex: "0 0 auto" }}><IconBtn danger title="Eliminar horario" onClick={() => setForm(f => ({ ...f, horarios: (f.horarios || []).filter((_, j) => j !== i) }))}>x</IconBtn></div>
            </div>)}
            {(form.horarios || []).length === 0 && <p style={{ fontSize: 13, color: "var(--color-text-tertiary)", margin: 0 }}>Sin horario propio. Usa el horario de pedidos del comercio.</p>}
          </div>
        </Field>
        {horariosCheck.errors.length > 0 && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>{horariosCheck.errors[0]}</div>}
        <Btn primary full disabled={editLocked} onClick={() => {
          if (editLocked) {
            notify("Activa el modo edicion para modificar envios.", "error");
            return;
          }
          const id = Math.max(0, ...(comercio.envios || []).map(e => e.id)) + 1;
          const tipo = tipoEnvio;
          if (horariosCheck.errors.length > 0) {
            notify(horariosCheck.errors[0], "error");
            return;
          }
          const horarios = horariosCheck.horarios;
          const costo = retiroEnLocal ? 0 : Number(form.costo || 0);
          upd(cid, c => ({ ...c, envios: [...c.envios, { id, tipo, costo, horarios, on: true }] }));
          setModal(null);
        }}>Agregar envio</Btn>
      </Modal>;
    }

    if (modal === "editEnvio") {
      const editLocked = !menuEditMode;
      const envio = comercio?.envios?.find(e => e.id === editId);
      if (!envio) {
        return <Modal title="Editar envio" onClose={() => setModal(null)}>
          <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: 0 }}>No se encontro el envio seleccionado.</p>
        </Modal>;
      }

      const horariosDraft = form.horarios || [];
      const horariosCheck = validateHorarioRows(horariosDraft);
      const retiroEnLocal = isRetiroEnLocalTipo(envio.tipo);

      return <Modal title={`Editar envio - ${envio.tipo}`} onClose={() => setModal(null)}>
        {editLocked && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para guardar cambios en envios.</div>}
        <Field label="Tipo"><input value={envio.tipo} disabled style={{ width: "100%", boxSizing: "border-box", opacity: .7, cursor: "not-allowed" }} /></Field>
        <Field label="Costo ($)" hint={retiroEnLocal ? "Retiro en local siempre es gratis." : undefined}><input type="number" value={retiroEnLocal ? "0" : (form.costo ?? envio.costo)} onChange={e => setForm(f => ({ ...f, costo: e.target.value }))} placeholder="0" disabled={retiroEnLocal} style={{ width: "100%", boxSizing: "border-box", opacity: retiroEnLocal ? 0.7 : 1, cursor: retiroEnLocal ? "not-allowed" : "text" }} /></Field>
        <Field label="Horario para este envio (opcional)" hint={<button disabled={editLocked} onClick={() => { if (editLocked) return; setForm(f => ({ ...f, horarios: [...(f.horarios || []), { dia: "", closed: false, allDay: false, openTime: "08:00", closeTime: "21:00" }] })); }} style={{ fontSize: 12, padding: "2px 9px", borderRadius: R.sm, border: "0.5px solid var(--color-border-secondary)", background: "transparent", cursor: editLocked ? "not-allowed" : "pointer", color: "var(--color-text-secondary)", opacity: editLocked ? 0.6 : 1 }}>+ Agregar</button>}>
          <div style={{ display: "grid", gap: 7 }}>
            {(form.horarios || []).map((h, i) => <div key={i} style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
              <select value={h.dia || ""} onChange={e => setForm(f => ({ ...f, horarios: (f.horarios || []).map((x, j) => j === i ? { ...x, dia: e.target.value } : x) }))} style={{ flex: isMobile ? "1 1 100%" : "1 1 180px", minWidth: isMobile ? "100%" : "160px", fontSize: 13, boxSizing: "border-box" }}>
                <option value="">Seleccionar dia</option>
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
              <div style={{ marginLeft: "auto", flex: "0 0 auto" }}><IconBtn danger title="Eliminar horario" onClick={() => setForm(f => ({ ...f, horarios: (f.horarios || []).filter((_, j) => j !== i) }))}>x</IconBtn></div>
            </div>)}
            {(form.horarios || []).length === 0 && <p style={{ fontSize: 13, color: "var(--color-text-tertiary)", margin: 0 }}>Sin horario propio. Usa el horario de pedidos del comercio.</p>}
          </div>
        </Field>
        {horariosCheck.errors.length > 0 && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>{horariosCheck.errors[0]}</div>}
        <Btn primary full disabled={editLocked} onClick={() => {
          if (editLocked) {
            notify("Activa el modo edicion para modificar envios.", "error");
            return;
          }
          const costo = retiroEnLocal ? 0 : Number((form.costo ?? envio.costo) || 0);
          if (horariosCheck.errors.length > 0) {
            notify(horariosCheck.errors[0], "error");
            return;
          }
          const horarios = horariosCheck.horarios;
          upd(cid, c => ({ ...c, envios: c.envios.map(x => x.id === editId ? { ...x, costo, horarios } : x) }));
          setModal(null);
          setEditId(null);
          setForm({});
        }}>Guardar envio</Btn>
      </Modal>;
    }

    if (modal === "addPago") {
      const editLocked = !menuEditMode;
      const disp = PAGOS_OPT.filter(m => !comercio.pagos.find(p => p.metodo === m));
      return <Modal title="Nuevo metodo de pago" onClose={() => setModal(null)}>
        {editLocked && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para guardar cambios en pagos.</div>}
        <Field label="Método"><select value={form.metodo || disp[0]} onChange={e => setForm(f => ({ ...f, metodo: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }}>{disp.map(m => <option key={m}>{m}</option>)}</select></Field>
        <Btn primary full disabled={editLocked} onClick={() => {
          if (editLocked) {
            notify("Activa el modo edicion para modificar pagos.", "error");
            return;
          }
          const id = Math.max(0, ...(comercio.pagos || []).map(p => p.id)) + 1;
          upd(cid, c => ({ ...c, pagos: [...c.pagos, { id, metodo: form.metodo || disp[0], on: true }] }));
          setModal(null);
        }}>Agregar metodo</Btn>
      </Modal>;
    }

    if (modal === "addCupon" || modal === "editCupon") {
      const isEdit = modal === "editCupon";
      const cupones = normalizeCupones(comercio?.contacto?.cupones || []);
      const saveCupon = () => {
        const codigo = normalizeCuponCode(form.codigo);
        const tipo = String(form.tipo || "porcentaje") === "monto" ? "monto" : "porcentaje";
        const valor = Number(form.valor || 0);
        const minimo = Number(form.minimo || 0);
        if (!codigo) {
          notify("Ingresa un codigo para el cupon.", "error");
          return;
        }
        if (!CUPON_CODE_PATTERN.test(codigo)) {
          notify("El código debe tener entre 3 y 32 caracteres: letras, números, guiones o guiones bajos.", "error");
          return;
        }
        if (!Number.isFinite(valor) || valor <= 0) {
          notify("Ingresa un valor de descuento valido.", "error");
          return;
        }
        if (tipo === "porcentaje" && valor > 100) {
          notify("El descuento porcentual no puede superar el 100%.", "error");
          return;
        }
        const duplicated = cupones.some((cupon) => normalizeCuponCode(cupon.codigo) === codigo && Number(cupon.id) !== Number(editId));
        if (duplicated) {
          notify("Ya existe un cupon con ese codigo.", "error");
          return;
        }
        const nextCupon = {
          id: isEdit ? editId : Math.max(0, ...cupones.map(cupon => Number(cupon.id) || 0)) + 1,
          codigo,
          tipo,
          valor,
          minimo: Number.isFinite(minimo) && minimo > 0 ? minimo : 0,
          activo: form.activo !== false,
          usoUnico: form.usoUnico === true,
        };
        upd(cid, c => {
          const contacto = normalizeComercioContacto(c.contacto);
          const actuales = normalizeCupones(contacto.cupones);
          const nextCupones = isEdit
            ? actuales.map(cupon => Number(cupon.id) === Number(editId) ? nextCupon : cupon)
            : [...actuales, nextCupon];
          return { ...c, contacto: { ...contacto, cupones: normalizeCupones(nextCupones) } };
        });
        setModal(null);
      };
      return <Modal title={isEdit ? "Editar cupon" : "Nuevo cupon"} onClose={() => setModal(null)}>
        <Field label="Codigo"><input value={form.codigo || ""} onChange={e => setForm(f => ({ ...f, codigo: normalizeCuponCode(e.target.value) }))} placeholder="PROMO10" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Tipo"><select value={form.tipo || "porcentaje"} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }}><option value="porcentaje">Porcentaje</option><option value="monto">Monto fijo</option></select></Field>
        <Field label={form.tipo === "monto" ? "Descuento ($)" : "Descuento (%)"}><input type="number" min="0" step="1" value={form.valor || ""} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} placeholder={form.tipo === "monto" ? "1000" : "10"} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Compra minima ($)" hint="Opcional"><input type="number" min="0" step="1" value={form.minimo || ""} onChange={e => setForm(f => ({ ...f, minimo: e.target.value }))} placeholder="0" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--color-text-secondary)", cursor: "pointer" }}>
          <input type="checkbox" checked={form.activo !== false} onChange={e => setForm(f => ({ ...f, activo: e.target.checked }))} />
          Cupon activo
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--color-text-secondary)", cursor: "pointer" }}>
          <input type="checkbox" checked={form.usoUnico === true} onChange={e => setForm(f => ({ ...f, usoUnico: e.target.checked }))} />
          Uso único total (solo un pedido podrá usarlo)
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn full onClick={() => setModal(null)}>Cancelar</Btn>
          <Btn full primary onClick={saveCupon}>{isEdit ? "Guardar" : "Crear cupon"}</Btn>
        </div>
      </Modal>;
    }

    if (modal === "mercadoPagoConfig") {
      const comercioId = Number(editId || cid || 0);
      const publicKey = String(form.mpPublicKey || "").trim();
      const accessToken = String(form.mpAccessToken || "").trim();
      const useSandbox = form.mpUseSandbox === true;
      const hasAccessToken = form.mpHasAccessToken === true;
      const masked = String(form.mpAccessTokenMasked || "").trim();
      const needsToken = !hasAccessToken && accessToken.length === 0;
      const editLocked = !menuEditMode;

      return <Modal title="Configurar Mercado Pago" onClose={() => setModal(null)}>
        <Field label="Public key (opcional)">
          <input
            value={form.mpPublicKey || ""}
            onChange={e => setForm(f => ({ ...f, mpPublicKey: e.target.value }))}
            disabled={editLocked}
            placeholder="APP_USR-..."
            style={{ width: "100%", boxSizing: "border-box" }}
          />
        </Field>
        <Field label="Access token" hint="Requerido para cobrar">
          <input
            value={form.mpAccessToken || ""}
            onChange={e => setForm(f => ({ ...f, mpAccessToken: e.target.value }))}
            disabled={editLocked}
            placeholder={hasAccessToken ? "Deja vacio para mantener el actual" : "APP_USR-..."}
            style={{ width: "100%", boxSizing: "border-box" }}
          />
          {hasAccessToken && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 6 }}>
            Token actual guardado: {masked || "configurado"}
          </div>}
        </Field>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--color-text-secondary)" }}>
          <input
            type="checkbox"
            checked={useSandbox}
            disabled={editLocked}
            onChange={e => setForm(f => ({ ...f, mpUseSandbox: e.target.checked }))}
          />
          Usar entorno Sandbox/Test
        </label>
        {editLocked && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Activa el modo edicion para guardar cambios en pagos.</div>}
        {needsToken && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Debes ingresar un Access Token para habilitar Mercado Pago.</div>}
        <Btn primary full disabled={!panelAdminAuth || needsToken || editLocked} onClick={async () => {
          if (editLocked) {
            notify("Activa el modo edicion para modificar pagos.", "error");
            return;
          }
          if (!panelAdminAuth) {
            notify("Sesion invalida para guardar Mercado Pago.", "error");
            return;
          }
          const { data, error } = await upsertMercadoPagoConfigSecure({
            auth: panelAdminAuth,
            comercioId,
            publicKey,
            accessToken,
            useSandbox,
          });
          if (error) {
            notify(`No se pudo guardar Mercado Pago: ${error.message || error}`, "error");
            return;
          }
          setForm({
            mpPublicKey: data?.publicKey || publicKey,
            mpAccessToken: "",
            mpUseSandbox: data?.useSandbox === true,
            mpHasAccessToken: data?.hasAccessToken === true,
            mpAccessTokenMasked: data?.accessTokenMasked || "",
          });
          notify("Configuracion de Mercado Pago guardada.", "success");
          setModal(null);
        }}>
          Guardar configuracion
        </Btn>
      </Modal>;
    }

    if (modal === "editPassword") {
      const editComercioId = Number(parseComercioScopedId(editId) || editId || 0);
      const user = users.find(u => u.role === "comercio" && Number(getUserComercioId(u)) === editComercioId);
      if (!user) {
        return <Modal title="Cambiar contrasena" onClose={() => setModal(null)}>
          <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: 0 }}>No se encontro la cuenta de este comercio.</p>
        </Modal>;
      }

      const pass = form.password || "";
      const confirm = form.confirm || "";
      const minLen = 6;
      const tooShort = pass.length > 0 && pass.length < minLen;
      const mismatch = confirm.length > 0 && pass !== confirm;
      const invalid = !pass || tooShort || mismatch;

      return <Modal title={`Contrasena - ${user.nombre}`} onClose={() => setModal(null)}>
        <Field label="Usuario"><input value={user.usuario} disabled style={{ width: "100%", boxSizing: "border-box", opacity: .7, cursor: "not-allowed" }} /></Field>
        <Field label="Nueva contrasena" hint={`Minimo ${minLen} caracteres`}><input type="password" value={pass} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Nueva contrasena" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        <Field label="Repetir contrasena"><input type="password" value={confirm} onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))} placeholder="Confirmar contrasena" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        {tooShort && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>La contrasena es demasiado corta.</div>}
        {mismatch && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>Las contrasenas no coinciden.</div>}
        <Btn primary full disabled={invalid} onClick={async () => {
          const ok = await onChangeUserPassword(user.id, pass);
          if (!ok) return;
          setModal(null);
          setForm({});
          setEditId(null);
        }}>Guardar contrasena</Btn>
      </Modal>;
    }

    if (modal === "deleteComercio") {
      const comercioAEliminar = data.find(c => c.id === editId);
      if (!comercioAEliminar) {
        return <Modal title="Eliminar comercio" onClose={() => setModal(null)}>
          <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: 0 }}>No se encontro el comercio seleccionado.</p>
        </Modal>;
      }

      const nombreIngresado = (form.confirmNombre || "").trim();
      const confirmado = nombreIngresado === comercioAEliminar.nombre;

      return <Modal title="Eliminar comercio" onClose={() => setModal(null)}>
        <div style={{ fontSize: 13, color: "#791F1F", background: "#FCEBEB", border: "0.5px solid #F09595", borderRadius: R.md, padding: "10px 12px", lineHeight: 1.45 }}>
          Esta accion eliminara el comercio, su usuario administrador y todos sus pedidos.
        </div>
        <Field label="Nombre del comercio" hint="Escribilo exacto para confirmar">
          <input
            value={form.confirmNombre || ""}
            onChange={e => setForm(f => ({ ...f, confirmNombre: e.target.value }))}
            placeholder={comercioAEliminar.nombre}
            style={{ width: "100%", boxSizing: "border-box" }}
          />
        </Field>
        {!confirmado && nombreIngresado.length > 0 && <div style={{ fontSize: 12, color: "var(--color-text-danger)" }}>El nombre no coincide exactamente.</div>}
        <Btn danger full disabled={!confirmado} onClick={confirmDeleteComercio}>Eliminar comercio</Btn>
      </Modal>;
    }

    return null;
  }

  function renderConfirmActionModal() {
    if (!confirmAction) return null;
    return <Modal title={confirmAction.title} onClose={confirmActionBusy ? () => {} : closeConfirmAction} size={420}>
      <div style={{ fontSize: 14, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
        {confirmAction.message}
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        {!confirmAction.alertOnly && <Btn full disabled={confirmActionBusy} onClick={closeConfirmAction}>{confirmAction.cancelLabel || "Cancelar"}</Btn>}
        <Btn danger={confirmAction.danger} primary={!confirmAction.danger} full disabled={confirmActionBusy} onClick={runConfirmAction}>
          {confirmActionBusy ? "Procesando..." : (confirmAction.confirmLabel || "Confirmar")}
        </Btn>
      </div>
    </Modal>;
  }
  const debugState = {
    appView,
    sessionRole: session?.role,
    cid,
    usersReady,
    sessionRestoreDone,
    dataLength: data.length,
    pedidosLength: pedidos.length,
    lazySharedUi: !!lazySharedUi,
    lazySharedUtils: !!lazySharedUtils,
    comerciosVisibles: data.filter(c => !isComercioSoftDeleted(c)).length,
  };
  if (typeof window !== "undefined") {
    window.debugAppState = debugState;
  }

  const DebugPanel = ({ state, title }) => (
    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#1a1a1a", color: "#00ff00", padding: "10px", fontSize: "10px", fontFamily: "monospace", zIndex: 9999, maxHeight: "200px", overflow: "auto", lineHeight: 1.4 }}>
      <div style={{ fontWeight: "bold", marginBottom: "5px", color: "#ffff00" }}>{title}</div>
      {Object.entries(state).map(([k, v]) => (
        <div key={k}>{k}: {String(v)}</div>
      ))}
    </div>
  );
  if (appView === "mesas" && (mesasWaitingForScopeSync || mesasWaitingForAuth)) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
      <div style={{ ...S.card, padding: "20px 22px", maxWidth: 420, width: "100%", display: "grid", gap: 10, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Sincronizando mesas...</div>
        <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>
          Preparando el comercio y la sesion antes de cargar el salon.
        </div>
      </div>
    </div>);
  }
  if (appView === "mesas" && comercio && !canAccessMesas(comercio, session?.role)) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
      <div style={{ ...S.card, padding: "20px 22px", maxWidth: 460, width: "100%", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Mesas no habilitadas</div>
        <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>
          El sistema de mesas esta desactivado para {comercio?.nombre || "este comercio"}.
        </div>
        <Btn onClick={() => {
          const backTo = session?.role === "superadmin" ? "admin-sa" : session?.role === "mozo" ? "mesas" : "admin-c";
          setAppView(backTo);
          if (typeof window !== "undefined" && window.location.pathname !== "/panel") {
            window.history.pushState({}, "", "/panel");
          }
          setIsMesasRoute(false);
        }}>
          Volver
        </Btn>
      </div>
    </div>);
  }
  if (appView === "mesas" && comercio) {
    return withToasts(<Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)" }}>Cargando mesas...</div>}>
      <LazyVistaMesas
        comercio={comercio}
        actor={{ id: session?.id, nombre: session?.nombre, usuario: session?.usuario, role: session?.role }}
        onLogout={logout}
        onBack={() => {
          const nextView = session?.role === "mozo" ? "home" : "admin-c";
          setAppView(nextView);
          window.history.pushState({}, "", "/panel");
          setIsMesasRoute(false);
        }}
        ui={lazySharedUi}
        utils={lazySharedUtils}
      />
    </Suspense>);
  }
  if (appView === "mesas" && !comercio) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
      <div style={{ ...S.card, padding: "20px 22px", maxWidth: 460, width: "100%", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>No hay comercio seleccionado</div>
        <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>
          {session?.role === "mozo" ? "La sesión del mozo no tiene un comercio válido asociado." : "Para abrir Mesas, primero seleccioná un comercio desde administración."}
        </div>
        <Btn onClick={() => {
          const backTo = session?.role === "superadmin" ? "admin-sa" : session?.role === "mozo" ? "home" : "admin-c";
          setAppView(backTo);
          if (typeof window !== "undefined" && window.location.pathname !== "/panel") {
            window.history.pushState({}, "", "/panel");
          }
          setIsMesasRoute(false);
        }}>
          Volver al panel
        </Btn>
      </div>
    </div>);
  }
  if (appView === "delivery" && session?.role === "delivery") {
    const comercioDelivery = data.find(c => Number(c.id) === Number(cid));
    const deliveryUserIdSesion = resolveSessionDeliveryUserId(session, users);
    const pedidosDelivery = !deliveryUserIdSesion ? [] : pedidos.filter(p =>
      Number(p.comercioId) === Number(cid) &&
      p.estado === "en_camino" &&
      !p.rechazado &&
      String(p.deliveryUserId) === String(deliveryUserIdSesion)
    );
    return withToasts(<VistaDelivery
      comercio={comercioDelivery}
      pedidos={pedidosDelivery}
      repartidorNombre={session?.nombre || ""}
      onMarcarEntregado={id => {
        const p = pedidos.find(x => x.id === id);
        const updates = {
          estado: "entregado",
          deliveryAt: new Date().toISOString()
        };
        // Si el pago es en efectivo, se marca como pagado al entregar
        const metodoLower = String(p?.pago?.metodo || "").toLowerCase();
        if (metodoLower === "efectivo") {
          updates.pago = { ...(p?.pago || {}), estado: "cobrado" };
        }
        onUpdatePedido(id, updates);
      }}
      onLogout={logout}
    />);
  }
  if (appView === "home") return withToasts(<div className="app-initial-loader" role="status" aria-live="polite" aria-label="Abriendo panel">
    <div className="app-initial-loader__brand" aria-hidden="true">P</div>
    <div className="app-initial-loader__spinner" aria-hidden="true" />
    <div className="app-initial-loader__message">Abriendo tu panel...</div>
  </div>);

  if (appView === "cliente") return withToasts(<Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px", color: "var(--color-text-secondary)" }}>Cargando vista cliente...</div>}>
    <LazyVistaCliente
      comercio={data.find(c => c.id === cid)}
      onBack={() => session?.role === "comercio" ? setAppView("admin-c") : session?.role === "mozo" ? setAppView("mesas") : setAppView("admin-sa")}
      backLabel={session ? "Panel" : "Inicio"}
      onNuevoPedido={onNuevoPedido}
      onRatePedido={onRatePedido}
      onCheckMercadoPagoConfig={onCheckMercadoPagoConfig}
      onCreateMercadoPagoCheckout={onCreateMercadoPagoCheckout}
      onOpenTracking={openTrackingPedido}
      lastTrackingPedidoId={resolveActiveTrackingId(menuTrackingPedidoId || lastTrackingByComercio[String(data.find(c => c.id === cid)?.id)] || null, pedidos)}
      pedidos={pedidos}
      orderBackendReady={dbEnabled && dbReady}
      ui={lazySharedUi}
      utils={lazySharedUtils}
    />
  </Suspense>);

  //  SUPER ADMIN
  if (appView === "admin-sa") {
    if (!lazySharedUi || !data || data.length === 0) {
      return withToasts(<>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px", background: "#ffcccc", color: "#cc0000", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 24, fontWeight: "bold" }}>❌ ERROR</div>
          <div style={{ fontSize: 16, fontWeight: "bold" }}>Error cargando datos</div>
        </div>
      </>);
    }
    return withToasts(<div style={{ padding: isMobile ? "16px 0" : "24px", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
    {renderModal()}{renderMenuQrModal()}{renderConfirmActionModal()}<Topbar />
    <SectionHeader title="Comercios" subtitle={`${comerciosVisibles.length} comercios registrados, ${pedidosVisibles.length} pedidos totales`} sx={{ mb: 2.25 }} actions={<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><SecondaryButton small onClick={() => openAuditLog(null, false)}>Actividad</SecondaryButton><SecondaryButton small onClick={() => { setForm({ currentPassword: "", newPassword: "", confirmPassword: "" }); setModal("ownPassword"); }}>Mi cuenta</SecondaryButton><SecondaryButton small onClick={openSubscriptionPlansModal}>Precios de planes</SecondaryButton><PrimaryButton small onClick={() => { setForm({ nombre: "", siglas: "", descripcion: "", email: "", color: PALETA[0].color, textColor: PALETA[0].text }); setModal("addComercio"); }}>+ Nuevo comercio</PrimaryButton></div>} />
    <AppCard sx={{ p: isMobile ? "15px" : "18px", mb: 2.25, borderColor: "rgba(49, 93, 153, .22)", background: "linear-gradient(135deg, #f8fbff 0%, #ffffff 72%)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap", marginBottom: 13 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 850, color: "var(--color-text-primary)" }}>Avisos globales</div>
          <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.45, color: "var(--color-text-secondary)" }}>Se muestran anclados únicamente en los paneles de todos los comercios.</div>
        </div>
        <Btn small disabled={globalAnnouncementsBusy} onClick={refreshGlobalAnnouncementsAdmin}>Actualizar</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 150px 132px auto", gap: 9, alignItems: "end" }}>
        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 750, color: "var(--color-text-secondary)" }}>
          Mensaje
          <textarea value={globalAnnouncementDraft.message} maxLength={500} rows={2} onChange={event => setGlobalAnnouncementDraft(prev => ({ ...prev, message: event.target.value }))} placeholder="Ej.: Estaremos en mantenimiento hoy de 2 a 3 h." style={{ resize: "vertical", minHeight: 48, boxSizing: "border-box", width: "100%", border: "1px solid var(--color-border-secondary)", borderRadius: 9, padding: "10px 11px", color: "var(--color-text-primary)", background: "var(--color-background-primary)", font: "inherit", fontSize: 13.5, lineHeight: 1.35 }} />
        </label>
        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 750, color: "var(--color-text-secondary)" }}>
          Tipo
          <select value={globalAnnouncementDraft.tone} onChange={event => setGlobalAnnouncementDraft(prev => ({ ...prev, tone: event.target.value }))} style={{ height: 42, border: "1px solid var(--color-border-secondary)", borderRadius: 9, padding: "0 9px", color: "var(--color-text-primary)", background: "var(--color-background-primary)", font: "inherit", fontSize: 13.5 }}>
            <option value="info">Informativo</option>
            <option value="warning">Importante</option>
            <option value="error">Urgente</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 750, color: "var(--color-text-secondary)" }}>
          {"Duraci\u00f3n (horas)"}
          <input type="number" min="1" max="720" step="1" inputMode="numeric" value={globalAnnouncementDraft.durationHours} onChange={event => setGlobalAnnouncementDraft(prev => ({ ...prev, durationHours: event.target.value }))} placeholder={"Sin límite"} aria-label={"Duración del aviso en horas"} style={{ height: 42, minWidth: 0, boxSizing: "border-box", border: "1px solid var(--color-border-secondary)", borderRadius: 9, padding: "0 9px", color: "var(--color-text-primary)", background: "var(--color-background-primary)", font: "inherit", fontSize: 13.5 }} />
        </label>
        <PrimaryButton small disabled={globalAnnouncementsBusy || !String(globalAnnouncementDraft.message || "").trim()} onClick={createGlobalAnnouncement}>{globalAnnouncementsBusy ? "Publicando..." : "Publicar aviso"}</PrimaryButton>
      </div>
      <div style={{ marginTop: 7, fontSize: 12, lineHeight: 1.4, color: "var(--color-text-secondary)" }}>{String(globalAnnouncementDraft.durationHours || "").trim() ? "El aviso se ocultar\u00e1 autom\u00e1ticamente al cumplirse esa duraci\u00f3n." : "Dej\u00e1 la duraci\u00f3n vac\u00eda para publicar un aviso permanente."}</div>
      <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
        {globalAnnouncements.length === 0 && <div style={{ padding: "12px", borderRadius: 9, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", fontSize: 13 }}>No hay avisos globales creados.</div>}
        {globalAnnouncements.map(announcement => {
          const expiry = getGlobalAnnouncementExpiry(announcement, globalAnnouncementClock);
          const status = expiry.expired ? "Vencido" : announcement.active ? "Visible" : "Pausado";
          const statusColor = expiry.expired ? "amber" : announcement.active ? "green" : "gray";
          return <div key={announcement.id} style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", gap: 12, padding: "11px 12px", borderRadius: 10, border: "1px solid var(--color-border-secondary)", background: announcement.active && !expiry.expired ? "var(--color-background-primary)" : "var(--color-background-secondary)", opacity: announcement.active && !expiry.expired ? 1 : .7 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}><Chip c={announcement.tone === "error" ? "red" : announcement.tone === "warning" ? "amber" : "blue"} small>{{ info: "Informativo", warning: "Importante", error: "Urgente" }[announcement.tone] || "Informativo"}</Chip><Chip c={statusColor} small>{status}</Chip>{expiry.hasExpiry && <Chip c="gray" small>{expiry.expired ? `Venci\u00f3 ${formatGlobalAnnouncementExpiry(announcement.expiresAt)}` : `Vence ${formatGlobalAnnouncementExpiry(announcement.expiresAt)}`}</Chip>}</div>
              <div style={{ marginTop: 6, fontSize: 13.5, lineHeight: 1.4, color: "var(--color-text-primary)", overflowWrap: "anywhere" }}>{announcement.message}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <Toggle val={Boolean(announcement.active)} onChange={active => updateGlobalAnnouncement(announcement, { active })} />
              <Btn small danger disabled={globalAnnouncementsBusy} onClick={() => deleteGlobalAnnouncement(announcement)}>Eliminar</Btn>
            </div>
          </div>;
        })}
      </div>
    </AppCard>
    <div style={{ display: "grid", gap: 10, marginBottom: 24 }}>{comerciosVisibles.map(c => <AppCard key={c.id} sx={{ p: "16px 18px", display: "flex", alignItems: isMobile ? "flex-start" : "center", flexWrap: isMobile ? "wrap" : "nowrap", gap: 1.75 }}>
      <Avatar siglas={c.siglas} color={c.color} textColor={c.textColor} />
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 500, fontSize: 15, marginBottom: 5 }}>{c.nombre}</div><div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
          {(c.contacto?.registroEmail || c.email) ? <Chip c="blue" small title={c.contacto?.registroEmail || c.email}>✉ {c.contacto?.registroEmail || c.email}</Chip> : <Chip c="gray" small title="Sin correo asignado">Sin email</Chip>}
          <Chip c="gray" small>{c.menu.length} productos</Chip><Chip c="gray" small>{pedidosVisibles.filter(p => p.comercioId === c.id && !isPedidoFinalizado(p)).length} pedidos activos</Chip><Chip c={c.activo ? "green" : "red"} small>{c.activo ? "Activo" : "Inactivo"}</Chip>{MESAS_FEATURE_ENABLED && <Chip c={getSubscriptionPlanDetails(c.planId || c.subscription?.planId, subscriptionPlans).mesasHabilitadas ? "blue" : "gray"} small>{getSubscriptionPlanDetails(c.planId || c.subscription?.planId, subscriptionPlans).name}</Chip>}<Chip c={(c.subscription?.status || c.subscriptionStatus) === "active" ? "green" : (c.subscription?.status || c.subscriptionStatus) === "trial" ? "blue" : "red"} small>{{ trial: "Prueba", active: "Suscripcion activa", past_due: "Suscripcion vencida", suspended: "Suspendida", cancelled: "Cancelada" }[c.subscription?.status || c.subscriptionStatus] || "Suscripcion activa"}</Chip></div></div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, flexWrap: "wrap", width: isMobile ? "100%" : "auto", justifyContent: "flex-start" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 36, padding: "4px 9px", borderRadius: 999, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)" }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--color-text-secondary)" }}>Comercio</span>
          <Toggle ariaLabel={`${c.activo ? "Desactivar" : "Activar"} comercio ${c.nombre}`} val={c.activo} onChange={v => upd(c.id, x => ({ ...x, activo: v }))} />
        </div>
        {MESAS_FEATURE_ENABLED && <div style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 36, padding: "4px 9px", borderRadius: 999, border: `1px solid ${isMesasFeatureEnabled(c) ? "#9EDAB9" : "var(--color-border-secondary)"}`, background: isMesasFeatureEnabled(c) ? "#F0FBF5" : "var(--color-background-primary)" }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, color: isMesasFeatureEnabled(c) ? "#17744C" : "var(--color-text-secondary)" }}>Mesas</span>
          <Toggle ariaLabel={`${isMesasFeatureEnabled(c) ? "Deshabilitar" : "Habilitar"} mesas de ${c.nombre}`} val={isMesasFeatureEnabled(c)} onChange={value => upd(c.id, current => ({
            ...current,
            mesasHabilitadas: value,
            contacto: { ...normalizeComercioContacto(current.contacto), mesasHabilitadas: value },
          }))} />
        </div>}
        {c.contacto?.telefono && <a href={getWhatsAppUrl(c.contacto.telefono, `Hola ${c.nombre}, te escribo desde PedidoSimple.`, c)} target="_blank" rel="noreferrer" aria-label={`Contactar a ${c.nombre} por WhatsApp`} style={{ minHeight: 34, display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 999, border: "1px solid #8bd9ad", background: "#e9f9f0", color: "#137a42", fontSize: 12, fontWeight: 750, textDecoration: "none" }}><PhoneRoundedIcon sx={{ fontSize: 16 }} />WhatsApp · {c.contacto.telefono}</a>}
        <Btn small onClick={() => { setForm({ nombre: c.nombre, siglas: c.siglas, descripcion: c.descripcion || "", email: c.contacto?.registroEmail || c.contacto?.email || c.email || "", color: c.color, textColor: c.textColor, menuTema: c.menuTema || "clasico", menuFuente: c.menuFuente || "default", bannerEstilo: c.bannerEstilo || "completo", logoUrl: c.logoUrl || "", logoForma: c.logoForma || c.contacto?.logoForma || "circular", colorPrimario: c.colorPrimario || null, colorTexto: c.colorTexto || null, colorFondo: c.colorFondo || null, colorCard: c.colorCard || null, colorTextoGeneral: c.colorTextoGeneral || null, colorBordeBtn: c.colorBordeBtn || null }); setEditId(c.id); setModal("editComercio"); }}>Editar</Btn>
        <Btn small onClick={() => openSubscriptionModal(c.id)}>Suscripcion</Btn>
        <Btn small onClick={() => openPasswordModal(c.id)}>Contrasena</Btn>
        <Btn small danger onClick={() => openDeleteComercioModal(c.id)}>Eliminar</Btn>
        <Btn small onClick={() => { setCid(c.id); setTab("pedidos"); setEditTab("menu"); setMenuEditMode(false); setAppView("admin-c"); }}>Gestionar </Btn>
      </div>
    </AppCard>)}</div>
    <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3,1fr)", gap: 10 }}>{[["Activos", comerciosVisibles.filter(c => c.activo).length], ["Pedidos hoy", pedidosVisibles.length], ["Preparados", pedidosVisibles.filter(p => p.estado === "preparado").length]].map(([l, v]) => <div key={l} style={{ background: "var(--color-background-secondary)", borderRadius: R.lg, padding: "16px" }}><div style={{ fontSize: 26, fontWeight: 500, marginBottom: 4 }}>{v}</div><div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{l}</div></div>)}</div>
  </div>);
  }

  //  ADMIN COMERCIO
  if (appView === "admin-c" && adminComercioWaitingForHydration) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
      <div style={{ ...S.card, padding: "20px 22px", maxWidth: 460, width: "100%", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Cargando comercio...</div>
        <div style={{ fontSize: 14, color: "var(--color-text-secondary)" }}>
          Estamos restaurando el contexto del comercio para que no pierdas la vista al refrescar.
        </div>
      </div>
    </div>);
  }

  if (appView === "admin-c" && !comercio) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px" }}>
      <div style={{ ...S.card, padding: "20px 22px", maxWidth: 460, width: "100%", display: "grid", gap: 12, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Comercio no disponible</div>
        <div style={{ fontSize: 14, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
          {session?.role === "superadmin"
            ? "No encontramos el comercio seleccionado. Volvé a la lista de comercios para elegir otro."
            : "No pudimos recuperar tu comercio. Tu sesión puede haber quedado desactualizada o el comercio ya no estar disponible."}
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
          {session?.role === "superadmin" ? <Btn onClick={() => {
            setAppView("admin-sa");
            if (typeof window !== "undefined" && window.location.pathname !== "/panel") window.history.pushState({}, "", "/panel");
          }}>Ver comercios</Btn> : <Btn primary onClick={logout}>Iniciar sesión nuevamente</Btn>}
          {session?.role !== "superadmin" && <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer" style={{ alignSelf: "center", color: "#315D99", fontSize: 13, fontWeight: 700 }}>Contactar soporte</a>}
        </div>
      </div>
    </div>);
  }

  if (appView === "admin-c" && session?.role === "comercio" && comercio?.subscription?.canReceiveOrders === false) {
    return withToasts(<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 16px", background: "linear-gradient(145deg, #fffaf7 0%, #f5f7ff 100%)" }}>
      <div style={{ ...S.card, padding: isMobile ? "26px 20px" : "34px 38px", maxWidth: 520, width: "100%", display: "grid", gap: 16, textAlign: "center", boxShadow: "0 16px 44px rgba(40, 48, 92, .12)" }}>
        <div style={{ width: 62, height: 62, margin: "0 auto", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", color: "#B5453D", background: "#FFF0EE" }}><LockRoundedIcon sx={{ fontSize: 31 }} /></div>
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 22, fontWeight: 750, color: "var(--color-text-primary)" }}>Tu plan está vencido</div>
          <div style={{ fontSize: 14, lineHeight: 1.55, color: "var(--color-text-secondary)" }}>
            El panel y el menú online quedaron desactivados. Pagá por transferencia para reactivar tu comercio.
          </div>
        </div>
        <a href={getSubscriptionTransferUrl(comercio)} target="_blank" rel="noreferrer" style={{ minHeight: 46, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 11, border: 0, color: "#ffffff", background: "#3157D6", textDecoration: "none", fontWeight: 800 }}>Pagar por transferencia</a>
        <Btn onClick={logout}>Cerrar sesión</Btn>
      </div>
    </div>);
  }

  const comercioStats = comercio ? {
    pedidosActivos: pedidos.filter(p => Number(p.comercioId) === Number(cid) && !isPedidoFinalizado(p)).length,
    productos: (comercio.menu || []).length,
    productosActivos: (comercio.menu || []).filter(i => i.on).length,
    productosVisibles: (comercio.menu || []).filter(i => i.on && isMenuItemAvailableInApp(i, comercio)).length,
    productosSinImagen: (comercio.menu || []).filter(i => !String(i.imagen || "").trim()).length,
    enviosActivos: (comercio.envios || []).filter(i => i.on).length,
    pagosActivos: (comercio.pagos || []).filter(i => i.on).length,
    cupones: normalizeCupones(comercio?.contacto?.cupones || []).length,
    usuariosEquipo: users.filter(u => Number(u.comercioId) === Number(cid) && ["delivery", "mozo"].includes(normalizePanelRole(u?.role))).length,
  } : {
    pedidosActivos: 0,
    productos: 0,
    productosActivos: 0,
    productosVisibles: 0,
    productosSinImagen: 0,
    enviosActivos: 0,
    pagosActivos: 0,
    cupones: 0,
    usuariosEquipo: 0,
  };
  const comercioStatusLabel = comercio?.forzarCierre
    ? "Cerrado"
    : comercio?.deliverySuspendido
      ? "Solo retiro"
      : comercio?.forzarApertura
        ? "Abierto forzado"
        : "Operando";
  const comercioStatusTone = comercio?.forzarCierre ? "red" : comercio?.deliverySuspendido ? "amber" : "green";
  const subscriptionNotice = session?.role === "comercio" ? getSubscriptionNotice(comercio) : null;
  const onboardingContacto = normalizeComercioContacto(comercio?.contacto);
  const onboardingSteps = comercio && session?.role === "comercio" ? [
    { id: "contacto", label: "Cargá un contacto", detail: "Teléfono o WhatsApp para tus clientes", done: Boolean(String(onboardingContacto.telefono || "").trim()) },
    { id: "horarios", label: "Definí tus horarios", detail: "Indicá cuándo recibís pedidos", done: onboardingContacto.horarios.length > 0 },
    { id: "menu", label: "Creá un producto", detail: "Visible y con un precio de venta", done: (comercio.menu || []).some(item => item.on !== false && item.disponibleEnApp !== false && (Number(item.precio || 0) > 0 || getItemUnidadesActivas(item).some(unit => Number(unit.precio || 0) > 0))) },
    { id: "pagos", label: "Activá un medio de pago", detail: "Efectivo, transferencia o Mercado Pago", done: (comercio.pagos || []).some(pago => pago.on !== false) },
  ] : [];
  const onboardingCompleted = onboardingSteps.filter(step => step.done).length;
  const onboardingVisible = onboardingSteps.length > 0 && onboardingCompleted < onboardingSteps.length && comercio?.contacto?.onboardingDismissed !== true;
  const setupWizardMandatory = session?.role === "comercio"
    && comercio?.contacto?.onboardingRequired === true
    && comercio?.contacto?.onboardingDismissed !== true;
  const visibleGlobalAnnouncements = globalAnnouncements.filter(announcement => {
    const expiry = getGlobalAnnouncementExpiry(announcement, globalAnnouncementClock);
    const noticeKey = `global-${announcement?.id || announcement?.message}`;
    return announcement?.active !== false && !expiry.expired && String(announcement?.message || "").trim() && !dismissedPanelNotices.has(noticeKey);
  });
  const subscriptionNoticeKey = subscriptionNotice ? `subscription-${subscriptionNotice.title}-${subscriptionNotice.message}` : "";
  const visibleSubscriptionNotice = subscriptionNotice && !dismissedPanelNotices.has(subscriptionNoticeKey) ? subscriptionNotice : null;
  const dismissPanelNotice = noticeKey => setDismissedPanelNotices(previous => {
    const next = new Set(previous);
    next.add(noticeKey);
    return next;
  });
  const pedidosComercio = pedidos.filter(p => Number(p.comercioId) === Number(cid));
  const pedidosActivos = pedidosComercio.filter(p => !isPedidoFinalizado(p));
  const pedidosPendientes = pedidosActivos.filter(p => normalizePedidoEstado(p?.estado) === "pendiente");
  const pedidosEnDelivery = pedidosActivos.filter(p => normalizePedidoEstado(p?.estado) === "en_camino");
  const pedidosHoy = pedidosComercio.filter(p => commerceDateKey(p?.createdAt || p?.hora, comercio) === commerceDateKey(new Date(), comercio));
  const totalHoy = pedidosHoy.filter(p => !isPedidoRechazado(p)).reduce((total, p) => total + (Number(p?.total) || 0), 0);
  const getReportShippingKey = (pedido) => {
    const tipo = normalizeText(pedido?.envio?.tipo || pedido?.envio?.metodo || "");
    if (tipo.includes("retiro") || tipo.includes("local")) return "pickup";
    if (tipo.includes("mesa") || tipo.includes("salon")) return "tables";
    if (tipo.includes("delivery") || tipo.includes("envio")) return "delivery";
    return "other";
  };
  const getReportPaymentKey = (pedido) => normalizeText(pedido?.pago?.metodo || pedido?.pago?.tipo || "sin especificar") || "sin especificar";
  const reportPaymentOptions = [...new Map(pedidosComercio.map((pedido) => {
    const key = getReportPaymentKey(pedido);
    const label = String(pedido?.pago?.metodo || pedido?.pago?.tipo || "Sin especificar").trim() || "Sin especificar";
    return [key, label];
  })).entries()].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const reportToday = new Date();
  const reportPeriodDays = Number(reportFilters.period || 0);
  let reportFromKey = "";
  let reportToKey = "";
  if (reportFilters.period === "custom") {
    reportFromKey = String(reportFilters.from || "");
    reportToKey = String(reportFilters.to || "");
    if (reportFromKey && reportToKey && reportFromKey > reportToKey) {
      [reportFromKey, reportToKey] = [reportToKey, reportFromKey];
    }
  } else if (reportPeriodDays > 0) {
    const reportStart = new Date(reportToday.getFullYear(), reportToday.getMonth(), reportToday.getDate());
    reportStart.setDate(reportStart.getDate() - (reportPeriodDays - 1));
    reportFromKey = toLocalDateKey(reportStart);
    reportToKey = toLocalDateKey(reportToday);
  }
  const pedidosReporte = pedidosComercio.filter((pedido) => {
    const dateKey = toLocalDateKey(pedido?.createdAt || pedido?.hora);
    if (reportFromKey && (!dateKey || dateKey < reportFromKey)) return false;
    if (reportToKey && (!dateKey || dateKey > reportToKey)) return false;
    if (reportFilters.status === "valid" && isPedidoRechazado(pedido)) return false;
    if (reportFilters.status !== "all" && reportFilters.status !== "valid" && normalizePedidoEstado(pedido?.estado) !== reportFilters.status) return false;
    if (reportFilters.shipping !== "all" && getReportShippingKey(pedido) !== reportFilters.shipping) return false;
    if (reportFilters.payment !== "all" && getReportPaymentKey(pedido) !== reportFilters.payment) return false;
    return true;
  });
  const pedidosVentaReporte = pedidosReporte.filter((pedido) => !isPedidoRechazado(pedido));
  const reportPeriodLabel = reportFilters.period === "custom"
    ? (reportFromKey || reportToKey ? `${reportFromKey || "inicio"} a ${reportToKey || "hoy"}` : "Período personalizado")
    : reportFilters.period === "all"
      ? "Todo el historial"
      : reportPeriodDays === 1 ? "Hoy" : `Últimos ${reportPeriodDays} días`;
  const reporteProductos = (() => {
    const registros = new Map();
    const getProductKey = (item) => {
      const itemId = Number(item?.itemId || item?.id || 0);
      return itemId > 0 ? `id:${itemId}` : `nombre:${normalizeText(item?.nombre || "")}`;
    };
    const menu = Array.isArray(comercio?.menu) ? comercio.menu : [];
    menu.forEach((item) => {
      const key = getProductKey(item);
      if (!key || key === "nombre:") return;
      registros.set(key, { key, nombre: String(item?.nombre || "Producto sin nombre"), unidades: 0, ventas: 0, pedidos: 0, enMenu: true });
    });
    pedidosVentaReporte.forEach((pedido) => {
      const vistosEnPedido = new Set();
      (Array.isArray(pedido?.items) ? pedido.items : []).forEach((item) => {
        const key = getProductKey(item);
        if (!key || key === "nombre:") return;
        const actual = registros.get(key) || { key, nombre: String(item?.nombre || "Producto sin nombre"), unidades: 0, ventas: 0, pedidos: 0, enMenu: false };
        const cantidad = Math.max(0, Number(item?.qty || item?.cantidad || 0));
        actual.unidades += cantidad;
        actual.ventas += Math.max(0, Number(item?.precio || 0)) * cantidad;
        if (!vistosEnPedido.has(key)) actual.pedidos += 1;
        vistosEnPedido.add(key);
        registros.set(key, actual);
      });
    });
    const todos = [...registros.values()];
    const vendidos = todos.filter((producto) => producto.unidades > 0);
    const ventasTotales = pedidosVentaReporte.reduce((total, pedido) => total + Math.max(0, Number(pedido?.total || 0)), 0);
    const unidadesTotales = vendidos.reduce((total, producto) => total + producto.unidades, 0);
    return {
      totalPedidos: pedidosVentaReporte.length,
      totalFiltrados: pedidosReporte.length,
      ventasTotales,
      ticketPromedio: pedidosVentaReporte.length > 0 ? ventasTotales / pedidosVentaReporte.length : 0,
      unidadesTotales,
      top: [...vendidos].sort((a, b) => b.unidades - a.unidades || b.ventas - a.ventas).slice(0, 5),
      bajoMovimiento: [...vendidos].sort((a, b) => a.unidades - b.unidades || a.ventas - b.ventas).slice(0, 5),
      sinMovimiento: todos.filter((producto) => producto.enMenu && producto.unidades === 0).slice(0, 8),
    };
  })();
  const pedidoMasAntiguo = pedidosActivos.reduce((oldest, p) => {
    const time = new Date(p?.createdAt || p?.hora || 0).getTime();
    if (!Number.isFinite(time)) return oldest;
    if (!oldest || time < oldest.time) return { time };
    return oldest;
  }, null);
  const minutosPedidoMasAntiguo = pedidoMasAntiguo ? Math.max(0, Math.floor((Date.now() - pedidoMasAntiguo.time) / 60000)) : 0;
  const editTabs = [
    { id: "comercio", group: "Información básica", label: "Perfil del comercio", detail: "Datos, horarios y contacto", description: "Presentación pública, banner, dirección y horarios.", tone: "blue" },
    { id: "delivery", group: "Ventas", label: "Delivery y retiro", detail: `${comercioStats.enviosActivos} activos`, description: "Modalidades, costos y horarios de entrega.", tone: comercioStats.enviosActivos > 0 ? "green" : "amber" },
    { id: "pagos", group: "Ventas", label: "Medios de pago", detail: `${comercioStats.pagosActivos} activos`, description: "Efectivo, transferencia y medios disponibles.", tone: comercioStats.pagosActivos > 0 ? "green" : "amber" },
    { id: "cupones", group: "Ventas", label: "Cupones", detail: `${comercioStats.cupones} creados`, description: "Descuentos y promociones por código.", tone: "purple" },
    { id: "equipo", group: "Equipo", label: "Usuarios y accesos", detail: `${comercioStats.usuariosEquipo} usuarios`, description: "Mozos y repartidores del comercio.", tone: "teal" },
    { id: "ajustes", group: "Operación", label: "Operación y apariencia", detail: comercioStatusLabel, description: "Estado, mesas, tema, ticket y acciones avanzadas.", tone: comercioStatusTone },
    ...(session?.role === "comercio" ? [{ id: "cuenta", group: "Cuenta", label: "Plan y cuenta", detail: subscriptionNotice?.title || "Estado y pagos", description: "Suscripción, pagos y seguridad de la cuenta.", tone: subscriptionNotice?.tone === "red" ? "red" : "blue", readOnly: true }] : []),
  ];
  const configurationGroups = [...new Set(editTabs.map(section => section.group))].map(group => ({
    group,
    sections: editTabs.filter(section => section.group === group),
  }));
  const activeEditSection = editTabs.find(section => section.id === editTab) || null;
  const contextualEditSection = editTab === "menu"
    ? { id: "menu", label: "Menú y productos", detail: `${comercioStats.productosVisibles}/${comercioStats.productos} visibles`, description: "Productos, categorías, variantes, imágenes y precios." }
    : activeEditSection;
  const profileChecks = [
    { section: "comercio", label: "Agregar teléfono o WhatsApp", detail: "Para que tus clientes puedan contactarte.", done: Boolean(String(onboardingContacto.telefono || "").trim()) },
    { section: "comercio", label: "Definir los horarios", detail: "Así tus clientes saben cuándo pueden pedir.", done: onboardingContacto.horarios.length > 0 },
    { section: "menu", label: "Publicar un producto con precio", detail: "Es lo primero que verán en tu menú online.", done: comercioStats.productosVisibles > 0 },
    { section: "delivery", label: "Configurar cómo entregás", detail: "Activá delivery, retiro o ambos.", done: comercioStats.enviosActivos > 0 },
    { section: "pagos", label: "Activar un medio de pago", detail: "Elegí cómo pueden pagarte tus clientes.", done: comercioStats.pagosActivos > 0 },
  ];
  const profileCompletion = Math.round((profileChecks.filter(check => check.done).length / profileChecks.length) * 100);
  const nextProfileAction = profileChecks.find(check => !check.done) || null;
  function performPanelNavigation(target = {}) {
    if (target.tab) setTab(target.tab);
    if (target.editTab) setEditTab(target.editTab);
    if (target.appView) setAppView(target.appView);
    setMenuEditMode(true);
    setMobileSettingsNavOpen(false);
    setPanelMoreOpen(false);
    if (target.editTab === "cuenta") loadMerchantSubscription(Number(cid));
  }
  function requestPanelNavigation(target) {
    const changesSection = (target.tab && target.tab !== tab) || (target.editTab && target.editTab !== editTab) || Boolean(target.appView);
    if (configurationDirty && changesSection) {
      saveMerchantConfiguration({ silent: true });
    }
    performPanelNavigation(target);
  }
  function openConfigSection(sectionId) {
    setMobileSettingsNavOpen(false);
    requestPanelNavigation({ tab: "edicion", editTab: sectionId });
  }
  function openConfigurationHome() {
    openConfigSection("configuracion");
  }

  function completeMerchantSetup() {
    const previous = configurationDraftBaseRef.current && Number(configurationDraftBaseRef.current.id) === Number(comercio.id)
      ? configurationDraftBaseRef.current
      : comercio;
    const completed = normalizeComercioModel({
      ...comercio,
      contacto: {
        ...normalizeComercioContacto(comercio.contacto),
        onboardingRequired: false,
        onboardingDismissed: true,
      },
    });
    setData(current => {
      const next = current.map(entry => Number(entry.id) === Number(completed.id) ? completed : entry);
      savePersistedComercios(next);
      return next;
    });
    schedulePersistComercio(previous, completed);
    configurationDraftBaseRef.current = JSON.parse(JSON.stringify(completed));
    setConfigurationDirty(false);
    setSetupWizardOpen(false);
    performPanelNavigation({ tab: "edicion", editTab: "menu" });
  }

  return withToasts(<div className="merchant-panel-shell" style={{ padding: isMobile ? "14px 0 112px" : "22px 0 34px", width: "100%", maxWidth: 1500, margin: "0 auto", boxSizing: "border-box" }}>
    {renderModal()}
    {renderMenuQrModal()}
    {renderConfirmActionModal()}
    {setupWizardOpen && comercio && session?.role === "comercio" && <Suspense fallback={null}>
      <MerchantSetupWizard
        open
        comercio={comercio}
        mandatory={setupWizardMandatory}
        onSave={updated => upd(comercio.id, () => normalizeComercioModel(updated))}
        onClose={() => setSetupWizardOpen(false)}
        onFinish={completeMerchantSetup}
      />
    </Suspense>}
    {showAI && <AIAgent comercio={comercio} onUpdateComercio={u => { const normalized = normalizeComercioModel(u); setData(p => p.map(c => c.id === cid ? normalized : c)); persistComercio(normalized); }} onClose={() => setShowAI(false)} />}
    {(visibleGlobalAnnouncements.length > 0 || visibleSubscriptionNotice || newPedidoAlert) && <div className="merchant-floating-notices" aria-live="polite" aria-label="Notificaciones del panel">
      {newPedidoAlert && <div role="status" className="merchant-floating-notice" style={{ "--notice-bg": "#EAF6EE", "--notice-border": "#9CCFB1", "--notice-color": "#14522A" }}>
        <span className="merchant-floating-notice__icon" aria-hidden="true">✓</span>
        <div className="merchant-floating-notice__body"><strong>Nuevo pedido recibido</strong><span>Hay un pedido esperando tu atención.</span><button type="button" onClick={() => { requestPanelNavigation({ tab: "pedidos" }); setNewPedidoAlert(false); }}>Ver pedido</button></div>
        <button type="button" className="merchant-floating-notice__close" aria-label="Cerrar aviso de nuevo pedido" onClick={() => setNewPedidoAlert(false)}>×</button>
      </div>}
      {visibleGlobalAnnouncements.map(announcement => {
        const tone = announcement.tone === "error" ? { background: "#FFF1F0", border: "#F3B7B0", color: "#9F2D24", icon: "!" } : announcement.tone === "warning" ? { background: "#FFF8E7", border: "#F0D18A", color: "#815A08", icon: "!" } : { background: "#EEF5FF", border: "#B8D3FA", color: "#244F91", icon: "i" };
        const noticeKey = `global-${announcement?.id || announcement?.message}`;
        return <div key={noticeKey} role="status" className="merchant-floating-notice" style={{ "--notice-bg": tone.background, "--notice-border": tone.border, "--notice-color": tone.color }}>
          <span className="merchant-floating-notice__icon" aria-hidden="true">{tone.icon}</span>
          <div className="merchant-floating-notice__body"><strong>Aviso de PedidoSimple</strong><span>{announcement.message}</span></div>
          <button type="button" className="merchant-floating-notice__close" aria-label="Cerrar aviso de PedidoSimple" onClick={() => dismissPanelNotice(noticeKey)}>×</button>
        </div>;
      })}
      {visibleSubscriptionNotice && <div role="status" className="merchant-floating-notice" style={{ "--notice-bg": visibleSubscriptionNotice.tone === "red" ? "#FFF1F0" : "#FFF8E7", "--notice-border": visibleSubscriptionNotice.tone === "red" ? "#F3B7B0" : "#F0D18A", "--notice-color": visibleSubscriptionNotice.tone === "red" ? "#9F2D24" : "#815A08" }}>
        <span className="merchant-floating-notice__icon" aria-hidden="true">!</span>
        <div className="merchant-floating-notice__body"><strong>{visibleSubscriptionNotice.title}</strong><span>{visibleSubscriptionNotice.message}</span><a href={getSubscriptionTransferUrl(comercio)} target="_blank" rel="noreferrer">Pagar por transferencia</a></div>
        <button type="button" className="merchant-floating-notice__close" aria-label="Cerrar aviso de suscripción" onClick={() => dismissPanelNotice(subscriptionNoticeKey)}>×</button>
      </div>}
    </div>}
    {onboardingVisible && <AppCard sx={{ mb: 1.5, overflow: "hidden", borderColor: "rgba(63,111,181,.28)", background: "linear-gradient(135deg, #FFFFFF 0%, #F3F7FF 100%)" }}>
      <div style={{ padding: isMobile ? "13px" : "15px 16px", display: "grid", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 850, color: "#244F91" }}>Prepará tu comercio para publicar</div>
            <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.45, color: "var(--color-text-secondary)" }}>{onboardingCompleted} de {onboardingSteps.length} requisitos mínimos listos. Completalos para que tu menú dé una buena primera impresión.</div>
          </div>
          <span style={{ flexShrink: 0, padding: "5px 8px", borderRadius: 99, background: "#EAF0FB", color: "#315D99", fontSize: 11, fontWeight: 850 }}>Requerido</span>
        </div>
        <div aria-label="Progreso de configuración" style={{ height: 7, borderRadius: 99, overflow: "hidden", background: "#DCE7F8" }}><div style={{ height: "100%", width: `${Math.round((onboardingCompleted / onboardingSteps.length) * 100)}%`, borderRadius: 99, background: "#315D99", transition: "width .2s ease" }} /></div>
        <button type="button" onClick={() => setSetupWizardOpen(true)} style={{ minHeight: 46, borderRadius: 11, border: 0, background: "#315D99", color: "#fff", padding: "0 16px", fontSize: 13, fontWeight: 850, cursor: "pointer" }}>Completar con la guía paso a paso →</button>
      </div>
    </AppCard>}
    {comercio && <AppCard sx={{ position: "sticky", top: 8, zIndex: 60, mb: 1.5, p: isMobile ? "11px 12px" : "12px 14px", borderColor: "rgba(63,111,181,0.22)", background: "rgba(255,255,255,0.94)" }}>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(240px, 1fr) auto", gap: 10, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          {session.role === "superadmin" && <Btn ghost small onClick={() => setAppView("admin-sa")}>Comercios</Btn>}
          <Avatar siglas={comercio?.siglas || "?"} color={comercio?.color || "#3f6fb5"} textColor={comercio?.textColor || "#fff"} size={38} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 15, fontWeight: 850, color: "var(--color-text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: isMobile ? 190 : 320 }}>{comercio?.nombre || "Comercio"}</span>
              <Chip c={comercioStatusTone} small>{comercioStatusLabel}</Chip>
            </div>
            <div style={{ marginTop: 4, fontSize: 12, color: "var(--color-text-secondary)" }}>{comercioStats.pedidosActivos > 0 ? `${comercioStats.pedidosActivos} pedido${comercioStats.pedidosActivos === 1 ? "" : "s"} activo${comercioStats.pedidosActivos === 1 ? "" : "s"}` : "Sin pedidos activos"}</div>
          </div>
        </div>
        <div style={{ display: isMobile ? "none" : "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {session.role === "comercio" && <a href={getComercioSupportUrl(comercio, "consulta desde el panel")} target="_blank" rel="noreferrer" aria-label="Abrir soporte directo por WhatsApp" style={{ minHeight: 42, padding: "0 15px 0 12px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 12, border: "1px solid rgba(20, 151, 88, 0.32)", background: "linear-gradient(135deg, #25D366, #128C4C)", color: "#fff", textDecoration: "none", fontSize: 13, fontWeight: 850, letterSpacing: "-0.01em", boxShadow: "0 6px 14px rgba(18, 140, 76, 0.2)", flex: isMobile ? "1 1 100%" : "0 0 auto" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
            <span>Soporte directo</span>
          </a>}
          {!isMobile && <>
            <Btn small primary={tab === "pedidos"} onClick={() => requestPanelNavigation({ tab: "pedidos" })}>Pedidos</Btn>
            <Btn small primary={tab === "reportes"} onClick={() => requestPanelNavigation({ tab: "reportes" })}>Reportes</Btn>
            {canAccessMesas(comercio, session.role) && <Btn small onClick={openMesasFromPanel} title="Abrir gestión de mesas">Mesas</Btn>}
            <Btn small primary={tab === "edicion" && editTab === "menu"} onClick={() => openConfigSection("menu")}>Menú</Btn>
            <Btn small onClick={() => { if (comercioMenuPublicUrl && typeof window !== "undefined") window.open(comercioMenuPublicUrl, "_blank", "noopener,noreferrer"); }} disabled={!comercioMenuPublicUrl}>Ver menú</Btn>
            <div ref={panelMoreRef} style={{ position: "relative", flexShrink: 0 }}>
              <Btn
                small
                primary={panelMoreOpen}
                aria-haspopup="menu"
                aria-expanded={panelMoreOpen}
                aria-controls={panelMoreOpen ? "merchant-more-menu" : undefined}
                onClick={() => setPanelMoreOpen(v => !v)}
              >
                Más <span aria-hidden="true" style={{ display: "inline-block", marginLeft: 5, transform: panelMoreOpen ? "rotate(180deg)" : "none", transition: "transform .16s ease" }}>⌄</span>
              </Btn>
              {panelMoreOpen && <div
                id="merchant-more-menu"
                role="menu"
                aria-label="Más opciones"
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  right: 0,
                  zIndex: 120,
                  width: 208,
                  display: "grid",
                  gap: 5,
                  padding: 8,
                  border: "1px solid rgba(63,111,181,0.2)",
                  borderRadius: 12,
                  background: "var(--color-background-primary)",
                  boxShadow: "0 18px 42px rgba(31,63,110,0.18)",
                }}
              >
                <Btn role="menuitem" small full sx={{ justifyContent: "flex-start", minHeight: 38 }} onClick={() => {
                  if (!comercio?.slug) {
                    notify("Este comercio no tiene slug para generar el QR.", "error");
                    return;
                  }
                  setPanelMoreOpen(false);
                  setShowMenuQrModal(true);
                }}>QR del menú</Btn>
                <Btn role="menuitem" small full sx={{ justifyContent: "flex-start", minHeight: 38 }} onClick={() => { setPanelMoreOpen(false); openAuditLog(cid, false); }}>Actividad y papelera</Btn>
                <Btn role="menuitem" small full primary={tab === "edicion" && editTab !== "menu"} sx={{ justifyContent: "flex-start", minHeight: 38 }} onClick={openConfigurationHome}>Configuración</Btn>
                {session.role === "comercio" && <Btn role="menuitem" small full primary={tab === "edicion" && editTab === "cuenta"} sx={{ justifyContent: "flex-start", minHeight: 38 }} onClick={openMerchantAccount}>Mi plan</Btn>}
                <div style={{ borderTop: "1px solid var(--color-border-tertiary)", marginTop: 2, paddingTop: 5 }}>
                  <Btn role="menuitem" ghost small full sx={{ justifyContent: "flex-start", minHeight: 38, color: "var(--color-text-danger)" }} onClick={() => { setPanelMoreOpen(false); logout(); }}>Salir</Btn>
                </div>
              </div>}
            </div>
          </>}
        </div>
      </div>
    </AppCard>}

    {tab === "pedidos" && <AppCard component="section" aria-label="Resumen operativo" sx={{ mb: 1.5, p: isMobile ? "7px" : "8px 10px", borderColor: "rgba(63,111,181,0.2)", background: "rgba(255,255,255,.78)" }}>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, minmax(0, 1fr))" }}>
      {[
        { label: "Pendientes", value: pedidosPendientes.length, detail: pedidosPendientes.length === 1 ? "requiere atención" : "requieren atención", tone: pedidosPendientes.length > 0 ? "#9A5B00" : "#315D99", primary: true },
        { label: "En delivery", value: pedidosEnDelivery.length, detail: pedidosEnDelivery.length === 1 ? "pedido en ruta" : "pedidos en ruta", tone: "#087E8B" },
        { label: "Más antiguo", value: pedidoMasAntiguo ? `${minutosPedidoMasAntiguo} min` : "—", detail: pedidoMasAntiguo ? "pedido activo" : "sin pedidos activos", tone: minutosPedidoMasAntiguo >= 45 ? "#B5453D" : "#315D99", primary: true },
        { label: "Ventas hoy", value: formatCommercePrice(totalHoy, comercio), detail: `${pedidosHoy.length} pedido${pedidosHoy.length === 1 ? "" : "s"}`, tone: "#17744C" },
      ].map((metric, index) => <div key={metric.label} style={{ minWidth: 0, padding: isMobile ? "8px 9px" : "7px 12px", borderLeft: index % (isMobile ? 2 : 4) === 0 ? 0 : "1px solid var(--color-border-tertiary)", borderTop: isMobile && index >= 2 ? "1px solid var(--color-border-tertiary)" : 0, borderRadius: metric.label === "Pendientes" && pedidosPendientes.length > 0 ? 8 : 0, background: metric.label === "Pendientes" && pedidosPendientes.length > 0 ? "var(--color-background-warning)" : "transparent", display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: 7 }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 10.5, textTransform: "uppercase", letterSpacing: .5, fontWeight: 850, color: "var(--color-text-secondary)" }}>{metric.label}</span>
          <div style={{ marginTop: 3, fontSize: 10.5, color: "var(--color-text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{metric.detail}</div>
        </div>
        <strong style={{ alignSelf: "center", fontSize: isMobile ? 18 : 19, lineHeight: 1, color: metric.tone, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{metric.value}</strong>
      </div>)}
      </div>
    </AppCard>}

    {/* PEDIDOS - alertas de opciones activas */}
    {tab === "pedidos" && (() => {
      const alertas = [
        comercio?.forzarCierre && { color: STATUS.error.urgent, bg: ALERTS.closed.bg, border: ALERTS.closed.border, icon: "🔴", texto: "Comercio cerrado temporalmente", sub: "Los clientes no pueden hacer pedidos." },
        comercio?.forzarApertura && !comercio?.forzarCierre && { color: STATUS.success.main, bg: "#EAF9EE", border: "#B7E6C5", icon: "🟢", texto: "Forzar apertura activo", sub: comercio?.forzarAperturaModo === "solo_retiro" ? "Se aceptan pedidos fuera de horario, solo con retiro en local." : comercio?.forzarAperturaModo === "solo_delivery" ? "Se aceptan pedidos fuera de horario, solo con delivery." : "Se aceptan pedidos aunque esté fuera de horario, con delivery y retiro." },
        comercio?.deliverySuspendido && { color: STATUS.info.lighter, bg: ALERTS.deliverySuspended.bg, border: ALERTS.deliverySuspended.border, icon: "🛵", texto: "Delivery suspendido", sub: "Solo está disponible el retiro en local." },
        comercio?.avisoDemora && { color: STATUS.warning.main, bg: ALERTS.delay.bg, border: ALERTS.delay.border, icon: "⚠️", texto: "Aviso de demora activo", sub: "Los clientes ven un aviso por condiciones climáticas." },
      ].filter(Boolean);
      if (!alertas.length) return null;
      return <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
        {alertas.map((a, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, background: a.bg, border: `1px solid ${a.border}`, borderRadius: 10, padding: "11px 14px" }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>{a.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: a.color }}>{a.texto}</div>
            <div style={{ fontSize: 12, color: a.color, opacity: 0.8, marginTop: 1 }}>{a.sub}</div>
          </div>
          <button onClick={() => openConfigSection("ajustes")} style={{ fontSize: 12, fontWeight: 600, background: "transparent", border: `1px solid ${a.border}`, borderRadius: 7, padding: "4px 10px", cursor: "pointer", color: a.color, fontFamily: "inherit", whiteSpace: "nowrap", flexShrink: 0 }}>
            Ir a ajustes
          </button>
        </div>)}
      </div>;
    })()}
    {tab === "pedidos" && <Suspense fallback={<div style={{ ...S.card, padding: "16px", fontSize: 13, color: "var(--color-text-secondary)" }}>Cargando pedidos...</div>}>
      <LazyVistaPedidos
        comercioId={cid}
        comercioNombre={comercio?.nombre}
        comercioLocation={comercio?.contacto}
        comercioTicketAnchoMm={comercio?.ticketAnchoMm || 80}
        comercioTicket={normalizeTicketSettings(comercio?.contacto?.ticket)}
        pedidoDemoradoHabilitado={Boolean(comercio?.pedidoDemoradoHabilitado ?? comercio?.contacto?.pedidoDemoradoHabilitado)}
        pedidoDemoradoUmbralMinutos={normalizePedidoDemoradoUmbralMinutos(comercio?.pedidoDemoradoUmbralMinutos ?? comercio?.contacto?.pedidoDemoradoUmbralMinutos, 45)}
        pedidos={pedidos}
        comercioMenu={comercio?.menu || []}
        comercioEnvios={comercio?.envios || []}
        comercioPagos={comercio?.pagos || []}
        onCreateManualPedido={onNuevoPedido}
        onUpdatePedido={onUpdatePedido}
        onDeletePedido={onDeletePedido}
        pendingPedidoIds={pendingPedidoIds}
        isMobile={isMobile}
        estados={ESTADOS}
        deliveryUsers={users.filter(u => Number(u.comercioId) === Number(cid) && u.role === "delivery")}
        ui={lazySharedUi}
        utils={lazySharedUtils}
      />
    </Suspense>}


    <div className={`merchant-settings-workspace${editTab === "menu" ? " merchant-settings-workspace--menu" : ""}`} style={tab === "edicion" ? undefined : { display: "contents" }}>
      {tab === "edicion" && editTab !== "menu" && <aside className="merchant-settings-sidebar" aria-label="Secciones de configuración">
        <button type="button" className={`merchant-settings-home${editTab === "configuracion" ? " is-active" : ""}`} onClick={openConfigurationHome}>
          <span className="merchant-settings-home__icon" aria-hidden="true">PS</span>
          <span><strong>Configuración</strong><small>Resumen del comercio</small></span>
        </button>
        {isMobile ? <div className="merchant-settings-mobile-switch">
          <span>Estás en</span>
          <button
            ref={mobileSettingsNavTriggerRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={mobileSettingsNavOpen}
            aria-controls={mobileSettingsNavOpen ? "merchant-mobile-settings-sheet" : undefined}
            onClick={() => setMobileSettingsNavOpen(true)}
          >
            <strong>{editTab === "configuracion" ? "Resumen" : activeEditSection?.label || "Configuración"}</strong>
            <span>Cambiar sección <span aria-hidden="true">⌄</span></span>
          </button>
        </div> : <nav className="merchant-settings-groups" aria-label="Secciones de configuración">
          {configurationGroups.map(group => <div key={group.group} className="merchant-settings-group">
            <div className="merchant-settings-group__label">{group.group}</div>
            {group.sections.map(section => {
              const active = editTab === section.id;
              const tone = section.tone === "red" ? "#B5453D" : section.tone === "amber" ? "#9A5B00" : section.tone === "green" ? "#17744C" : section.tone === "teal" ? "#087E8B" : "#315D99";
              return <button key={section.id} type="button" className={`merchant-settings-link${active ? " is-active" : ""}`} onClick={() => openConfigSection(section.id)}>
                <span aria-hidden="true" style={{ background: active ? "#fff" : tone }} />
                <span><strong>{section.label}</strong><small>{section.detail}</small></span>
              </button>;
            })}
          </div>)}
        </nav>}
      </aside>}
      <main className="merchant-settings-content" style={tab === "edicion" ? undefined : { display: "contents" }}>
        {tab === "edicion" && editTab === "configuracion" && <div className="merchant-settings-overview">
          <section className="merchant-flat-surface merchant-settings-summary">
            <div className="merchant-settings-summary__intro">
              <div>
                <div className="merchant-settings-eyebrow">Configuración del comercio</div>
                <h2>{nextProfileAction ? "Terminá lo esencial para recibir pedidos." : "Tu configuración esencial está completa."}</h2>
                <p>{nextProfileAction ? "Te guiamos con el próximo paso; podés cambiar el resto cuando quieras." : "El comercio ya tiene lo necesario para mostrar el menú y recibir pedidos."}</p>
              </div>
              <div className="merchant-profile-progress">
                <div><span>Listo para recibir pedidos</span><strong style={{ color: profileCompletion === 100 ? "#17744C" : "#315D99" }}>{profileCompletion}%</strong></div>
                <span aria-hidden="true"><i style={{ width: `${profileCompletion}%`, background: profileCompletion === 100 ? "#1D9E75" : "#315D99" }} /></span>
              </div>
            </div>

            {nextProfileAction && <button type="button" className="merchant-settings-next-step" onClick={() => openConfigSection(nextProfileAction.section)}>
              <span><small>SIGUIENTE PASO</small><strong>{nextProfileAction.label}</strong><em>{nextProfileAction.detail}</em></span>
              <b>Configurar <span aria-hidden="true">→</span></b>
            </button>}

            <div aria-label="Estado de configuración" className="merchant-settings-status">
            {[
              { label: "Comercio", value: comercioStatusLabel, tone: comercioStatusTone === "red" ? "#B5453D" : comercioStatusTone === "amber" ? "#9A5B00" : "#17744C" },
              { label: "Menú online", value: `${comercioStats.productosVisibles} visibles`, tone: comercioStats.productosVisibles > 0 ? "#17744C" : "#9A5B00" },
              { label: "Entregas", value: `${comercioStats.enviosActivos} activas`, tone: comercioStats.enviosActivos > 0 ? "#17744C" : "#9A5B00" },
              { label: "Pagos", value: `${comercioStats.pagosActivos} activos`, tone: comercioStats.pagosActivos > 0 ? "#17744C" : "#9A5B00" },
              { label: "Equipo", value: `${comercioStats.usuariosEquipo} usuarios`, tone: "#315D99" },
            ].map(status => <div key={status.label} className="merchant-settings-status__item"><span>{status.label}</span><strong style={{ color: status.tone }}><i aria-hidden="true" style={{ background: status.tone }} />{status.value}</strong></div>)}
            </div>
          </section>

          <div className="merchant-flat-surface merchant-settings-directory">
          {configurationGroups.map(group => <section key={group.group} aria-labelledby={`settings-group-${normalizeText(group.group).replace(/\s+/g, "-")}`} className="merchant-settings-directory__group">
            <div id={`settings-group-${normalizeText(group.group).replace(/\s+/g, "-")}`} className="merchant-settings-directory__title">{group.group}</div>
            <div className="merchant-settings-directory__links">
              {group.sections.map(section => {
                const tone = section.tone === "red" ? "#B5453D" : section.tone === "amber" ? "#9A5B00" : section.tone === "green" ? "#17744C" : section.tone === "teal" ? "#087E8B" : "#315D99";
                return <button key={section.id} type="button" onClick={() => openConfigSection(section.id)} className="merchant-settings-directory__link">
                  <span aria-hidden="true" style={{ background: `${tone}15`, color: tone }}>{section.label.slice(0, 2).toUpperCase()}</span>
                  <span><strong>{section.label}</strong><small>{section.description}</small><em style={{ color: tone }}>{section.detail}</em></span>
                  <span aria-hidden="true">›</span>
                </button>;
              })}
            </div>
          </section>)}
          </div>
        </div>}

        {tab === "edicion" && editTab !== "configuracion" && contextualEditSection && <div className={`merchant-context-header${menuEditMode ? " is-editing" : ""}`}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : editTab === "menu" ? "minmax(0, 1fr) auto" : "auto minmax(0, 1fr) auto", gap: 12, alignItems: "center" }}>
            {editTab !== "menu" && <Btn ghost small full={isMobile} onClick={openConfigurationHome}>← Resumen</Btn>}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span style={{ fontSize: 16, fontWeight: 900, color: "var(--color-text-primary)" }}>{contextualEditSection.label}</span>{configurationDirty && <Chip c="amber" small>Guardando automáticamente…</Chip>}</div>
              <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.45, color: "var(--color-text-secondary)" }}>{contextualEditSection.readOnly ? contextualEditSection.description : "Los cambios se guardan automáticamente mientras editás."}</div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {editTab === "menu" && comercio?.contacto?.onboardingDismissed !== true && <Btn small full={isMobile} onClick={() => setSetupWizardOpen(true)}>Guía paso a paso</Btn>}
              {!contextualEditSection.readOnly && <Btn small full={isMobile} primary={commerceSaveStates[cid] !== "error"} disabled={configurationDirty || commerceSaveStates[cid] !== "error"} onClick={retryCommerceSave}>{commerceSaveLabel()}</Btn>}
            </div>
          </div>
        </div>}

    {/* MENU */}
    {tab === "edicion" && editTab === "comercio" && <div style={{ display: "grid", gap: 12 }}>
      <ContactoPanel comercio={comercio} isMobile={isMobile} editEnabled={menuEditMode} onSave={(contacto, extra) => upd(cid, c => ({ ...c, contacto, ...(extra?.logoUrl !== undefined ? { logoUrl: extra.logoUrl } : {}), ...(extra?.logoForma !== undefined ? { logoForma: extra.logoForma } : {}) }))} />
      <AppCard sx={{ p: "16px 18px" }}>
        <div style={{ display: "grid", gap: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "var(--color-text-primary)" }}>Accesos del comercio</div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>
              Desde aca se concentran datos publicos, horarios y accesos rapidos de configuracion.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn small onClick={() => openConfigSection("delivery")}>Delivery/retiro</Btn>
            <Btn small onClick={() => openConfigSection("pagos")}>Pagos</Btn>
            <Btn small onClick={() => openConfigSection("equipo")}>Equipo</Btn>
            {session?.role === "comercio" && <Btn small onClick={openMerchantAccount}>Mi plan</Btn>}
          </div>
        </div>
      </AppCard>
    </div>}

    {tab === "edicion" && editTab === "cuenta" && session?.role === "comercio" && (() => {
      const accountComercio = data.find(entry => Number(entry.id) === Number(cid)) || comercio;
      const accountSubscription = accountComercio?.subscription || {};
      const accountStatus = String(accountSubscription.status || accountComercio?.subscriptionStatus || "active").toLowerCase();
      const accountStatusLabel = { trial: "Prueba gratuita", active: "Plan activo", past_due: "Plan vencido", suspended: "Plan suspendido", cancelled: "Plan cancelado" }[accountStatus] || "Plan activo";
      const accountStatusColor = accountStatus === "active" ? "#17744C" : accountStatus === "trial" ? "#244F91" : "#9F2D24";
      const accountStatusBg = accountStatus === "active" ? "#F0FBF5" : accountStatus === "trial" ? "#EEF5FF" : "#FFF1F0";
      const accountPlan = getSubscriptionPlanDetails(accountComercio?.planId, subscriptionPlans);
      const activeUntil = accountStatus === "trial" ? accountComercio?.trialEndsAt : accountComercio?.paidUntil;
      const activeUntilLabel = activeUntil && !Number.isNaN(new Date(activeUntil).getTime()) ? new Date(activeUntil).toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" }) : "Sin fecha informada";
      const planAmount = Number(accountComercio?.billingAmount || 0);
      const planCurrency = String(accountComercio?.billingCurrency || "ARS");
      const formatPaymentDate = value => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "-";
      return <div style={{ display: "grid", gap: 12 }}>
        <AppCard sx={{ p: isMobile ? "15px" : "18px", borderColor: "rgba(63,111,181,.28)", background: "linear-gradient(135deg, #FFFFFF 0%, #F2F6FF 100%)" }}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) auto", gap: 14, alignItems: "start" }}>
            <div style={{ display: "grid", gap: 7 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", fontWeight: 800, textTransform: "uppercase", letterSpacing: .55 }}>Mi cuenta</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: "var(--color-text-primary)" }}>{accountPlan.name}</div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>{accountPlan.description}</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 3 }}>
                <span style={{ padding: "5px 9px", borderRadius: 999, background: accountStatusBg, color: accountStatusColor, fontSize: 12, fontWeight: 850 }}>{accountStatusLabel}</span>
                <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{accountStatus === "trial" ? "Prueba hasta" : "Vigente hasta"} <strong style={{ color: "var(--color-text-primary)" }}>{activeUntilLabel}</strong></span>
              </div>
            </div>
            <div style={{ padding: "11px 13px", borderRadius: 11, background: "rgba(255,255,255,.86)", border: "1px solid #D8E3F5", textAlign: isMobile ? "left" : "right" }}>
              <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 800, textTransform: "uppercase", letterSpacing: .45 }}>Abono mensual</div>
              <div style={{ marginTop: 3, fontSize: 19, color: "#244F91", fontWeight: 900 }}>{planAmount > 0 ? `$ ${planAmount.toLocaleString("es-AR")} ${planCurrency}` : "A confirmar"}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 15 }}>
            <a href={getSubscriptionTransferUrl(accountComercio)} target="_blank" rel="noreferrer" style={{ minHeight: 42, padding: "0 13px", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 9, border: 0, color: "#fff", background: "#3157D6", textDecoration: "none", fontSize: 13, fontWeight: 850 }}>{accountStatus === "active" ? "Renovar por transferencia" : "Pagar por transferencia"}</a>
            <Btn small onClick={() => { setForm({ currentPassword: "", newPassword: "", confirmPassword: "" }); setModal("ownPassword"); }}>Cambiar contraseña</Btn>
          </div>
        </AppCard>

        <AppCard sx={{ p: isMobile ? "15px" : "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div><div style={{ fontSize: 15, fontWeight: 850 }}>Historial de pagos</div><div style={{ marginTop: 2, fontSize: 12, color: "var(--color-text-secondary)" }}>Cobros, pagos manuales y referencias de tu cuenta.</div></div>
            <Btn small disabled={merchantSubscriptionBusy} onClick={() => loadMerchantSubscription(Number(cid))}>{merchantSubscriptionBusy ? "Actualizando..." : "Actualizar"}</Btn>
          </div>
          {!merchantSubscriptionLoaded && merchantSubscriptionBusy ? <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Cargando historial...</div> : merchantSubscriptionPayments.length === 0 ? <div style={{ padding: "14px", borderRadius: 10, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", fontSize: 13 }}>Todavía no hay pagos registrados. Cuando se acredite un pago o el equipo registre una transferencia, aparecerá acá.</div> : <div style={{ display: "grid", gap: 8 }}>
            {merchantSubscriptionPayments.map(payment => {
              const reference = String(payment.reference || "").trim();
              const referenceUrl = /^https?:\/\//i.test(reference) ? reference : "";
              return <div key={payment.id} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(128px, 1fr) minmax(110px, .8fr) minmax(140px, 1fr) auto", gap: 8, alignItems: "center", padding: "10px 11px", borderRadius: 10, border: "1px solid var(--color-border-tertiary)", background: "var(--color-background-primary)", fontSize: 12.5 }}>
                <div><strong>$ {Number(payment.amount || 0).toLocaleString("es-AR")} {payment.currency || "ARS"}</strong><div style={{ marginTop: 2, color: "var(--color-text-secondary)", fontSize: 11.5 }}>{payment.paymentMethod || "Pago"}</div></div>
                <span style={{ color: "var(--color-text-secondary)" }}>Pagado {formatPaymentDate(payment.paidAt)}</span>
                <span style={{ color: "var(--color-text-secondary)" }}>Vigente hasta {formatPaymentDate(payment.periodUntil)}</span>
                {referenceUrl ? <a href={referenceUrl} target="_blank" rel="noreferrer" style={{ color: "#315D99", fontWeight: 800, textDecoration: "none" }}>Ver comprobante</a> : reference ? <span title={reference} style={{ maxWidth: isMobile ? "100%" : 145, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#315D99", fontWeight: 750 }}>Ref. {reference}</span> : <span style={{ color: "var(--color-text-tertiary)" }}>Sin comprobante</span>}
              </div>;
            })}
          </div>}
        </AppCard>

        <AppCard sx={{ p: "14px 16px", borderColor: "rgba(29,158,117,.27)", background: "#F3FCF7" }}>
          <div style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", flexDirection: isMobile ? "column" : "row", gap: 10 }}><div><div style={{ fontSize: 14, fontWeight: 850, color: "#17744C" }}>¿Necesitás una mano?</div><div style={{ marginTop: 2, fontSize: 12.5, color: "#426457" }}>Consultanos por pagos, tu suscripción o la configuración del comercio.</div></div><a href={getComercioSupportUrl(accountComercio, "consulta sobre mi cuenta")} target="_blank" rel="noreferrer" style={{ minHeight: 40, padding: "0 12px", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 9, background: "#17744C", color: "#fff", fontSize: 12.5, fontWeight: 850, textDecoration: "none" }}>Consultar soporte</a></div>
        </AppCard>
      </div>;
    })()}

    {tab === "edicion" && editTab === "menu" && (() => {
      const cats = getMenuCategorias(comercio);
      const menuSearchNorm = normalizeText(menuSearch);
      const menuFilterGroups = [
        {
          label: "Estado",
          options: [
            { value: "all", label: "Todos los productos", title: "Mostrar el menú completo", count: (comercio.menu || []).length },
            { value: "active", label: "Habilitados", title: "Productos habilitados para vender", count: (comercio.menu || []).filter(item => item.on !== false).length },
            { value: "hidden", label: "Pausados", title: "Productos pausados temporalmente", count: (comercio.menu || []).filter(item => item.on === false).length },
            { value: "noapp", label: "Ocultos en menú online", title: "No aparecen en el menú que ven los clientes", count: (comercio.menu || []).filter(item => item.disponibleEnApp === false).length },
            { value: "nodelivery", label: "No disponibles para delivery", title: "Solo pueden venderse por otras modalidades", count: (comercio.menu || []).filter(item => item.disponibleParaDelivery === false).length },
          ],
        },
        {
          label: "Revisar",
          options: [
            { value: "daily", label: "Menú del día", title: "Productos destacados como menú del día", count: (comercio.menu || []).filter(item => item.menuDelDia === true).length },
            { value: "promo", label: "Con promoción", title: "Productos que tienen una promoción o etiqueta", count: (comercio.menu || []).filter(item => Boolean(String(item.etiqueta || "").trim())).length },
            { value: "noimage", label: "Falta foto", title: "Productos que todavía no tienen imagen", count: (comercio.menu || []).filter(item => !String(item.imagen || "").trim()).length },
            { value: "noprice", label: "Falta precio", title: "Productos sin precio principal ni variantes con precio", count: (comercio.menu || []).filter(item => Number(item.precio || 0) <= 0 && getItemUnidadesActivas(item).length === 0).length },
          ],
        },
      ];
      const menuItemsFiltrados = (comercio.menu || []).filter(item => {
        const filterMatch = (
          menuItemFilter === "all"
          || (menuItemFilter === "active" && item.on !== false)
          || (menuItemFilter === "hidden" && item.on === false)
          || (menuItemFilter === "noapp" && item.disponibleEnApp === false)
          || (menuItemFilter === "nodelivery" && item.disponibleParaDelivery === false)
          || (menuItemFilter === "daily" && item.menuDelDia === true)
          || (menuItemFilter === "promo" && Boolean(String(item.etiqueta || "").trim()))
          || (menuItemFilter === "noimage" && !String(item.imagen || "").trim())
          || (menuItemFilter === "noprice" && Number(item.precio || 0) <= 0 && getItemUnidadesActivas(item).length === 0)
        );
        if (!filterMatch) return false;
        if (!menuSearchNorm) return true;
        const ingredientes = (item.ingredientes || []).map(g => g?.nombre || "").join(" ");
        const texto = normalizeText(`${item.nombre || ""} ${item.descripcion || ""} ${item.cat || ""} ${ingredientes}`);
        return texto.includes(menuSearchNorm);
      });
      const filteredIds = new Set(menuItemsFiltrados.map(item => Number(item.id)));
      const selectedVisibleCount = [...selectedMenuItems].filter(id => filteredIds.has(Number(id))).length;
      const allVisibleSelected = menuItemsFiltrados.length > 0 && selectedVisibleCount === menuItemsFiltrados.length;
      const catsVisibles = cats.filter(cat => menuItemsFiltrados.some(i => i.cat === cat));
      const sinImagen = (comercio.menu || []).filter(item => !String(item.imagen || "").trim()).length;
      const sinPrecio = (comercio.menu || []).filter(item => Number(item.precio || 0) <= 0 && getItemUnidadesActivas(item).length === 0).length;
      const ocultos = (comercio.menu || []).filter(item => item.on === false || item.disponibleEnApp === false).length;
      const problemasMenu = [
        sinImagen > 0 && { label: "Sin imagen", value: sinImagen, filter: "noimage" },
        sinPrecio > 0 && { label: "Sin precio", value: sinPrecio, filter: "noprice" },
        ocultos > 0 && { label: "Ocultos", value: ocultos, filter: "hidden" },
      ].filter(Boolean);
      const secondsSinceMenuSave = lastMenuSavedAt ? Math.max(0, Math.floor((menuSaveClock - lastMenuSavedAt) / 1000)) : null;
      const menuSaveLabel = commerceSaveLabel();
      return <div className={`merchant-menu-editor${menuEditMode ? " is-editing" : ""}`}>
        <section className="merchant-flat-surface merchant-menu-summary">
          <div style={{ display: "flex", alignItems: isMobile ? "stretch" : "center", justifyContent: "space-between", gap: 12, flexDirection: isMobile ? "column" : "row" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--color-text-primary)" }}>Menú</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3 }}>
                Añadí productos o abrí uno para editar sus detalles. <span aria-live="polite" style={{ color: commerceSaveStates[cid] === "error" ? "#B42318" : "var(--color-text-secondary)", fontWeight: 800 }}>{menuSaveLabel}</span>
              </div>
            </div>
            <span style={{ fontSize: 12, color: "var(--color-text-secondary)", fontWeight: 750 }}>{(comercio.menu || []).length} productos</span>
          </div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 10 }}>
            <Chip c="green" small>{(comercio.menu || []).filter(i => i.on && isMenuItemAvailableInApp(i, comercio)).length} visibles</Chip>
            <Chip c="gray" small>{(comercio.menu || []).filter(i => i.on === false).length} pausados</Chip>
            <Chip c="blue" small>{(comercio.menu || []).filter(i => i.menuDelDia === true).length} del día</Chip>
          </div>
          {problemasMenu.length > 0 ? <div role="status" style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", flexDirection: isMobile ? "column" : "row", gap: 10, marginTop: 12, padding: "10px 11px", borderRadius: 10, border: "1px solid #F1C8C3", background: "#FFF5F3", color: "#8E332A" }}>
            <div><strong style={{ fontSize: 13 }}>Tenés {problemasMenu.reduce((total, issue) => total + issue.value, 0)} productos incompletos</strong><div style={{ fontSize: 12, marginTop: 2 }}>{problemasMenu.map(issue => `${issue.value} ${issue.label.toLowerCase()}`).join(" · ")}</div></div>
            <Btn small onClick={() => setMenuItemFilter(problemasMenu[0].filter)}>Resolver</Btn>
          </div> : <div style={{ marginTop: 12, padding: "9px 10px", borderRadius: 10, background: "#F0FBF5", color: "#17744C", fontSize: 12.5, fontWeight: 800 }}>Tu menú está listo para recibir pedidos.</div>}
        </section>
        {lastDeletedMenuItem && <div role="status" style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", flexDirection: isMobile ? "column" : "row", gap: 10, marginBottom: 14, padding: "11px 12px", borderRadius: R.md, border: "1px solid #B8D3FA", background: "#EEF5FF", color: "#244F91" }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Producto eliminado. Podés recuperarlo durante unos segundos.</span>
          <Btn small onClick={restoreDeletedMenuItem}>Deshacer</Btn>
        </div>}
        <details className="merchant-flat-surface merchant-menu-categories merchant-menu-tools">
          <summary><span><strong>Categorías y orden</strong><small>{cats.length} categorías · {(comercio.menu || []).length} productos</small></span><b>Gestionar</b></summary>
          <div className="merchant-menu-tools__content">
          <div style={{ display: "flex", alignItems: isMobile ? "stretch" : "center", justifyContent: "space-between", gap: 12, flexDirection: isMobile ? "column" : "row" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--color-text-primary)" }}>Categorias del menu</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3 }}>
                {cats.length} categorias - {(comercio.menu || []).length} productos. Administra nombres, orden y eliminacion desde una ventana dedicada.
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: isMobile ? "stretch" : "flex-end" }}>
              <Btn small disabled={!menuEditMode} onClick={() => setModal("adminCategorias")}>Administrar categorias</Btn>
              <Btn small disabled={!menuEditMode} onClick={sortMenuAutomatically}>Ordenar automáticamente</Btn>
            </div>
          </div>
          {cats.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
            {cats.map(cat => {
              const count = (comercio.menu || []).filter(item => normalizeText(item?.cat) === normalizeText(cat)).length;
              return <Chip key={cat} c="gray" small>{cat} - {count}</Chip>;
            })}
          </div>}
          {menuEditMode && <div style={{ marginTop: 12, padding: "9px 10px", borderRadius: R.md, border: "1px dashed rgba(29,158,117,0.45)", background: "rgba(29,158,117,0.08)", fontSize: 12, color: "#14795B", fontWeight: 700 }}>
            Para ordenar categorias, entra a Administrar categorias y arrastra las filas. Los productos se pueden arrastrar entre categorias desde la lista.
          </div>}
          </div>
        </details>
        {false && <div style={{ marginBottom: 14, display: "grid", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap", gap: isMobile ? 8 : 0 }}>
            <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Categorias del menu ({cats.length})</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: isMobile ? "100%" : "auto", flexWrap: isMobile ? "wrap" : "nowrap", justifyContent: isMobile ? "flex-end" : "flex-start" }}>
              <Btn
                small
                disabled={!menuEditMode}
                onClick={() => {
                  if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                  setMenuSortMode(v => !v);
                  setMenuDropTarget(null);
                }}
              >
                {menuSortMode ? "Finalizar orden" : "Modo ordenar"}
              </Btn>
              <AddCategoryRow
                onAdd={addMenuCategoria}
                disabled={!menuEditMode}
                isMobile={isMobile}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {cats.map((cat, idx) => {
              const count = (comercio.menu || []).filter(item => normalizeText(item?.cat) === normalizeText(cat)).length;
              const isCatDropTarget = menuDropTarget?.type === "category" && menuDropTarget?.categoria === cat;
              return <div
                key={cat}
                draggable={menuEditMode && menuSortMode}
                onDragStart={event => onMenuDragStart(event, { type: "category", categoria: cat })}
                onDragEnd={resetMenuDragState}
                onDragOver={event => {
                  const payload = readMenuDragPayload(event);
                  if (!menuEditMode || !menuSortMode || payload?.type !== "category" || payload?.categoria === cat) return;
                  event.preventDefault();
                  if (!isCatDropTarget) setMenuDropTarget({ type: "category", categoria: cat });
                }}
                onDragLeave={() => {
                  if (isCatDropTarget) setMenuDropTarget(null);
                }}
                onDrop={event => {
                  const payload = readMenuDragPayload(event);
                  event.preventDefault();
                  if (payload?.type === "category" && payload?.categoria && payload?.categoria !== cat) {
                    moveMenuCategoriaTo(payload.categoria, cat);
                  }
                  resetMenuDragState();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 2,
                  border: isCatDropTarget ? "1px dashed #1D9E75" : "1px solid transparent",
                  borderRadius: R.sm,
                  padding: "2px 3px",
                  background: isCatDropTarget ? "rgba(29,158,117,0.08)" : "transparent",
                  cursor: menuEditMode && menuSortMode ? "grab" : "default",
                }}
              >
                <Chip c="gray" small>{count > 0 ? `${cat} (${count})` : cat}</Chip>
                {menuEditMode && <IconBtn title={`Editar categoria ${cat}`} onClick={() => openEditMenuCategoria(cat)} />}
                {menuEditMode && idx > 0 && <IconBtn title={`Subir ${cat}`} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } upd(cid, c => { const arr = getMenuCategorias(c); const i = arr.indexOf(cat); if (i <= 0) return c; const next = [...arr];[next[i - 1], next[i]] = [next[i], next[i - 1]]; return { ...c, contacto: { ...(c.contacto || {}), menuCategorias: next } }; }); }}>↑</IconBtn>}
                {menuEditMode && idx < cats.length - 1 && <IconBtn title={`Bajar ${cat}`} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } upd(cid, c => { const arr = getMenuCategorias(c); const i = arr.indexOf(cat); if (i >= arr.length - 1) return c; const next = [...arr];[next[i], next[i + 1]] = [next[i + 1], next[i]]; return { ...c, contacto: { ...(c.contacto || {}), menuCategorias: next } }; }); }}>↓</IconBtn>}
                {menuEditMode && <IconBtn danger title={`Eliminar categoria ${cat}`} onClick={() => requestDeleteMenuCategoria(cat)}>x</IconBtn>}
              </div>;
            })}
          </div>
          {menuEditMode && menuSortMode && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Arrastra una categoria sobre otra para cambiar su posición. También podes arrastrar productos entre categorias.</div>}
        </div>}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{menuSearchNorm || menuItemFilter !== "all" ? `${menuItemsFiltrados.length} de ${(comercio.menu || []).length} productos` : "Productos de la carta"}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8, width: isMobile ? "100%" : "auto", justifyContent: isMobile ? "flex-end" : "flex-start", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, border: "0.5px solid var(--color-border-secondary)", borderRadius: 12, padding: "0 10px", background: "var(--color-background-primary)", height: 36, width: isMobile ? "100%" : 280, boxSizing: "border-box" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ color: "var(--color-text-secondary)", flexShrink: 0 }}><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              <input value={menuSearch} onChange={e => setMenuSearch(e.target.value)} placeholder="Buscar productos..." style={{ border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 14, height: 34, flex: 1, minWidth: 0, padding: 0 }} />
              {menuSearch && <button aria-label="Limpiar busqueda de productos" onClick={() => setMenuSearch("")} style={{ border: "none", background: "none", color: "var(--color-text-secondary)", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2 }}>x</button>}
            </div>
            <Btn small disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activa el modo edicion para realizar cambios", "warning"); return; } setModal("bulkPriceAdjust"); }}>Ajuste masivo</Btn>
            <Btn small primary disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } setItemImageMsg(""); setItemImageMsgTone("info"); setItemImageBusy(false); setItemImageProgress(0); setForm({ nombre: "", cat: cats.includes(lastEditedMenuCategory) ? lastEditedMenuCategory : (cats[0] || ""), catCustom: cats.length === 0, descripcion: "", imagen: "", precio: "", variantes: [], tituloUnidades: "", minIngredientes: "", maxIngredientes: "", grupoVolumen: "", escalaVolumen: [], menuDelDia: false, menuDelDiaNota: "", disponibleEnApp: true, disponibleParaDelivery: true, sector: "cocina", horarios: [] }); setModal("addItem"); }}><span aria-hidden="true" style={{ fontSize: 17, lineHeight: 1 }}>+</span> Añadir producto</Btn>
          </div>
        </div>
        <div className="merchant-menu-filters" aria-label="Filtros de productos">
          {menuFilterGroups.map(group => <div key={group.label} className="merchant-menu-filters__row" role="group" aria-label={`Filtros de ${group.label.toLowerCase()}`}>
            <span className="merchant-menu-filters__label">{group.label}</span>
            {group.options.map(option => <button key={option.value} type="button" className={`merchant-menu-filter${menuItemFilter === option.value ? " is-active" : ""}`} aria-pressed={menuItemFilter === option.value} title={option.title} onClick={() => setMenuItemFilter(option.value)}>
              <span>{option.label}</span><span className="merchant-menu-filter__count">{option.count}</span>
            </button>)}
            {group.label === "Estado" && <button type="button" onClick={() => setMenuCompactMode(value => !value)} className={`merchant-menu-filter${menuCompactMode ? " is-active" : ""}`} aria-pressed={menuCompactMode} title="Cambiar el tamaño de las tarjetas de productos">
              {menuCompactMode ? "Vista compacta" : "Vista cómoda"}
            </button>}
          </div>)}
          {isMobile && <div className="merchant-menu-filters__hint" aria-hidden="true">Deslizá para ver más filtros <span>→</span></div>}
        </div>
        {menuEditMode && selectedMenuItems.size > 0 && <AppCard sx={{ p: "10px 12px", mb: 2, border: "1px solid rgba(29,158,117,0.28)", background: "rgba(29,158,117,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)", cursor: "pointer" }}>
              <input type="checkbox" checked={allVisibleSelected} onChange={e => setSelectedMenuItems(prev => { const next = new Set(prev); menuItemsFiltrados.forEach(item => { if (e.target.checked) next.add(Number(item.id)); else next.delete(Number(item.id)); }); return next; })} />
              Seleccionar visibles ({selectedVisibleCount}/{menuItemsFiltrados.length})
            </label>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ on: true }, "Productos activados.")}>Activar</Btn>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ on: false }, "Productos ocultados.")}>Ocultar</Btn>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ disponibleEnApp: true }, "Visibles en app.")}>App on</Btn>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ disponibleEnApp: false }, "Ocultos en app.")}>App off</Btn>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ disponibleParaDelivery: true }, "Delivery activado.")}>Delivery on</Btn>
            <Btn small disabled={selectedMenuItems.size === 0} onClick={() => applyBulkMenuPatch({ disponibleParaDelivery: false }, "Delivery desactivado.")}>Delivery off</Btn>
            <select value={bulkMenuAction.cat} disabled={selectedMenuItems.size === 0} onChange={e => { setBulkMenuAction(prev => ({ ...prev, cat: e.target.value })); applyBulkMenuCategory(e.target.value); }} style={{ height: 34, fontSize: 12, minWidth: isMobile ? "100%" : 150 }}>
              <option value="">Cambiar categoria</option>
              {cats.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
            <select value={bulkMenuAction.sector} disabled={selectedMenuItems.size === 0} onChange={e => { setBulkMenuAction(prev => ({ ...prev, sector: e.target.value })); applyBulkMenuSector(e.target.value); }} style={{ height: 34, fontSize: 12, minWidth: isMobile ? "100%" : 140 }}>
              {MENU_SECTORES.map(sector => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
            </select>
            <Btn small danger disabled={selectedMenuItems.size === 0} onClick={deleteSelectedMenuItems}>Eliminar</Btn>
          </div>
        </AppCard>}
        {cats.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: "var(--color-text-secondary)" }}><div style={{ fontSize: 28, marginBottom: 8, opacity: .3 }}></div><div style={{ fontSize: 13 }}>Sin productos.</div></div>}
        {cats.length > 0 && menuItemsFiltrados.length === 0 && <AppCard sx={{ p: "14px 16px", mb: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", color: "text.secondary", fontSize: 13 }}>
          <span>No encontramos productos con esos filtros.</span>
          <Btn small onClick={() => { setMenuSearch(""); setMenuItemFilter("all"); }}>Mostrar todos los productos</Btn>
        </AppCard>}
        {cats.length > 0 && menuItemsFiltrados.length > 0 && catsVisibles.length === 0 && <AppCard sx={{ p: "14px 16px", mb: 2, color: "text.secondary", fontSize: 13 }}>No hay productos para esa busqueda en las categorias cargadas.</AppCard>}
        {catsVisibles.map(cat => <div key={cat} style={{ marginBottom: 22 }}>
          {(() => {
            const itemsCat = menuItemsFiltrados.filter(i => i.cat === cat);
            const isCategoryEndDropTarget = menuDropTarget?.type === "category-end" && menuDropTarget?.categoria === cat;
            return <>
              <div
                onDragOver={event => {
                  const payload = readMenuDragPayload(event);
                  if (!menuEditMode || payload?.type !== "item") return;
                  event.preventDefault();
                  if (!isCategoryEndDropTarget) setMenuDropTarget({ type: "category-end", categoria: cat });
                }}
                onDragLeave={() => {
                  if (isCategoryEndDropTarget) setMenuDropTarget(null);
                }}
                onDrop={event => {
                  const payload = readMenuDragPayload(event);
                  event.preventDefault();
                  if (payload?.type === "item" && payload?.itemId != null) {
                    moveMenuItemTo(payload.itemId, cat, null);
                  }
                  resetMenuDragState();
                }}
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  color: "var(--color-text-secondary)",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  marginBottom: 8,
                  paddingLeft: 2,
                  border: isCategoryEndDropTarget ? "1px dashed #1D9E75" : "1px solid transparent",
                  borderRadius: R.sm,
                  paddingTop: isCategoryEndDropTarget ? 6 : 0,
                  paddingBottom: isCategoryEndDropTarget ? 6 : 0,
                  background: isCategoryEndDropTarget ? "rgba(29,158,117,0.08)" : "transparent",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <span>{cat} · {itemsCat.length} producto{itemsCat.length === 1 ? "" : "s"}</span>
                  {menuEditMode && <button
                    type="button"
                    onClick={() => {
                      setItemImageMsg("");
                      setItemImageMsgTone("info");
                      setItemImageBusy(false);
                      setItemImageProgress(0);
                      setProductAdvancedOpen(false);
                      setForm({ nombre: "", cat, catCustom: false, descripcion: "", imagen: "", precio: "", variantes: [], tituloUnidades: "", minIngredientes: "", maxIngredientes: "", grupoVolumen: "", escalaVolumen: [], menuDelDia: false, menuDelDiaNota: "", disponibleEnApp: true, disponibleParaDelivery: true, sector: "cocina", horarios: [] });
                      setModal("addItem");
                    }}
                    style={{ minHeight: 34, border: "1px solid #315D99", background: "#315D99", color: "#fff", borderRadius: 10, padding: "0 11px", fontSize: 11.5, fontWeight: 850, cursor: "pointer", textTransform: "none", letterSpacing: 0, boxShadow: "0 5px 12px rgba(49,93,153,.18)" }}
                  >
                    + Añadir producto
                  </button>}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {itemsCat.length === 0 && <AppCard
                  sx={{
                    overflow: "hidden",
                    borderColor: isCategoryEndDropTarget ? "#1D9E75" : "divider",
                    backgroundColor: isCategoryEndDropTarget ? "rgba(29,158,117,0.08)" : "background.paper",
                  }}
                >
                  <div style={{ padding: "14px 16px", fontSize: 13, color: "var(--color-text-secondary)" }}>
                    {menuEditMode ? "Solta un producto aca para agregarlo en esta categoria." : "Sin productos en esta categoria."}
                  </div>
                </AppCard>}
                {itemsCat.map((item, idx, arr) => {
                  const expanded = expandedItem === item.id;
                  const isItemDropTarget = menuDropTarget?.type === "item" && Number(menuDropTarget?.itemId) === Number(item.id);
                  const isDraggedItem = menuDragData?.type === "item" && Number(menuDragData?.itemId) === Number(item.id);
                  const selected = selectedMenuItems.has(Number(item.id));
                  const missingImage = !String(item.imagen || "").trim();
                  const missingPrice = Number(item.precio || 0) <= 0 && getItemUnidadesActivas(item).length === 0;
                  return <AppCard
                    key={item.id}
                    draggable={menuEditMode}
                    onDragStart={event => onMenuDragStart(event, { type: "item", itemId: item.id, categoria: item.cat })}
                    onDragEnd={resetMenuDragState}
                    onDragOver={event => {
                      const payload = readMenuDragPayload(event);
                      if (!menuEditMode || payload?.type !== "item") return;
                      if (Number(payload.itemId) === Number(item.id)) return;
                      event.preventDefault();
                      event.stopPropagation();
                      if (!isItemDropTarget) setMenuDropTarget({ type: "item", itemId: item.id, categoria: cat });
                    }}
                    onDragLeave={() => {
                      if (isItemDropTarget) setMenuDropTarget(null);
                    }}
                    onDrop={event => {
                      const payload = readMenuDragPayload(event);
                      event.preventDefault();
                      event.stopPropagation();
                      if (payload?.type === "item" && payload?.itemId != null && Number(payload.itemId) !== Number(item.id)) {
                        moveMenuItemTo(payload.itemId, cat, item.id);
                      }
                      resetMenuDragState();
                    }}
                    sx={{
                      overflow: "hidden",
                      borderColor: isItemDropTarget ? "#1D9E75" : "divider",
                      backgroundColor: selected ? "rgba(29,158,117,0.1)" : isItemDropTarget ? "rgba(29,158,117,0.08)" : "background.paper",
                      opacity: isDraggedItem ? 0.66 : 1,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", flexDirection: isMobile ? "column" : "row", gap: menuCompactMode ? 8 : 12, padding: menuCompactMode ? "9px 12px" : "14px 16px" }}>
                      {menuEditMode && <input type="checkbox" checked={selected} onChange={e => setSelectedMenuItem(item.id, e.target.checked)} style={{ width: 18, height: 18, flexShrink: 0, marginTop: isMobile ? 2 : 0 }} />}
                      <div aria-label={missingImage ? "Producto sin imagen" : `Imagen de ${item.nombre}`} style={{ width: menuCompactMode ? 42 : 58, height: menuCompactMode ? 42 : 58, flexShrink: 0, overflow: "hidden", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: missingImage ? "linear-gradient(135deg, #F1F4F8, #E6ECF3)" : "#F1F4F8", color: "#718096", border: "1px solid var(--color-border-tertiary)", fontSize: 10, fontWeight: 800 }}>
                        {missingImage ? "SIN FOTO" : <img src={item.imagen} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                      </div>
                      <div style={{ flex: 1, width: "100%", minWidth: 0 }}>
                        <div style={{ fontSize: menuCompactMode ? 13 : 14, color: item.on ? "var(--color-text-primary)" : "var(--color-text-secondary)", fontWeight: 700 }}>{item.nombre}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3, flexWrap: "wrap" }}>
                          <span title="El precio se modifica desde Editar producto" style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 28, padding: "0 8px", borderRadius: 8, background: "var(--color-background-secondary)", color: "var(--color-text-primary)", fontSize: 13, fontWeight: 750 }}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7M4.2 7h7.6v6H4.2z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>{getPrecioResumen(item, comercio)}</span>
                          {item.minIngredientes > 0 && <Chip c="amber" small>min {item.minIngredientes}</Chip>}
                          {item.maxIngredientes > 0 && <Chip c="blue" small>max {item.maxIngredientes}</Chip>}
                          {!menuCompactMode && item.descripcion && <span style={{ fontSize: 12, color: "var(--color-text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: isMobile ? "100%" : 180 }}>{item.descripcion}</span>}
                        </div>
                        {!menuCompactMode && item.ingredientes.length > 0 && <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap" }}>{item.ingredientes.slice(0, 3).map(g => <Chip key={g.id} c={g.on ? "gray" : "red"} small>{g.nombre}{Number(g.extra || 0) > 0 ? ` (+ $ ${Number(g.extra || 0).toLocaleString("es-AR")})` : ""}</Chip>)}{item.ingredientes.length > 3 && <Chip c="gray" small>+{item.ingredientes.length - 3}</Chip>}</div>}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, alignSelf: isMobile ? "flex-end" : "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        {!menuEditMode && item.on === false && <Chip c="red" small>Producto pausado</Chip>}
                        {!menuEditMode && item.disponibleEnApp === false && <Chip c="gray" small>Oculto del menú</Chip>}
                        {!menuEditMode && item.disponibleParaDelivery === false && <Chip c="amber" small>Sin delivery</Chip>}
                        {!menuEditMode && item.menuDelDia === true && <Chip c="blue" small>Menú del día</Chip>}
                        {String(item.etiqueta || "").trim() && <Chip c="purple" small>Promo</Chip>}
                        {missingImage && <Chip c="amber" small>Falta imagen</Chip>}
                        {missingPrice && <Chip c="red" small>Falta precio</Chip>}
                        {menuEditMode && <QuickStateButton active={item.on !== false} activeLabel="Producto activo" inactiveLabel="Producto pausado" inactiveTone="red" onClick={() => updItem(item.id, i => ({ ...i, on: i.on === false }))} />}
                        {menuEditMode && <QuickStateButton active={item.menuDelDia === true} activeLabel="Menú del día" inactiveLabel="No es del día" activeTone="blue" onClick={() => updItem(item.id, i => ({ ...i, menuDelDia: i.menuDelDia !== true }))} />}
                        {menuEditMode && <QuickStateButton active={item.disponibleEnApp !== false} activeLabel="Visible en menú" inactiveLabel="Oculto del menú" onClick={() => updItem(item.id, i => ({ ...i, disponibleEnApp: i.disponibleEnApp === false }))} />}
                        {menuEditMode && <QuickStateButton active={item.disponibleParaDelivery !== false} activeLabel="Con delivery" inactiveLabel="Sin delivery" inactiveTone="amber" onClick={() => updItem(item.id, i => ({ ...i, disponibleParaDelivery: i.disponibleParaDelivery === false }))} />}
                        <IconBtn title={expanded ? "Ocultar ingredientes y opciones" : "Ver ingredientes y opciones"} onClick={() => setExpandedItem(expanded ? null : item.id)}><svg width="14" height="14" viewBox="0 0 12 12" fill="none" style={{ transition: "transform .2s", transform: expanded ? "rotate(180deg)" : "rotate(0)" }}><path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></IconBtn>
                        <IconBtn title="Duplicar producto" onClick={() => duplicateMenuItem(item)}><svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="7" y="3" width="10" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M13 17H4a1.5 1.5 0 0 1-1.5-1.5V5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></IconBtn>
                        <IconBtn title="Editar producto" onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } const variantesDraft = getItemUnidadesActivas(item).map(u => ({ nombre: u.nombre, precio: String(u.precio), grupoCantidad: u.grupoCantidad ? String(u.grupoCantidad) : "", ...(Object.prototype.hasOwnProperty.call(u, "esMitad") ? { esMitad: u.esMitad === true } : {}) })); const variantesConSugerencias = item.grupoVolumen ? completarGrupoCantidadVariantes(variantesDraft) : variantesDraft; const itemPct = item.descuentoPorcentaje != null && Number(item.descuentoPorcentaje) > 0 ? String(item.descuentoPorcentaje) : (item.precioOriginal > item.precio && item.precio > 0 ? String(Math.round((1 - (Number(item.precio) / Number(item.precioOriginal))) * 100)) : ""); const isItemOferta = Boolean(Number(itemPct) > 0 || (item.precioOriginal && Number(item.precioOriginal) > 0)); setItemImageMsg(""); setItemImageMsgTone("info"); setItemImageBusy(false); setItemImageProgress(0); setForm({ nombre: item.nombre, cat: item.cat, descripcion: item.descripcion || "", imagen: item.imagen || "", precio: item.precio, variantes: comercio?.mitadItemRequerido ? completarEsMitadVariantes(variantesConSugerencias) : variantesConSugerencias, tituloUnidades: item.tituloUnidades || "", minIngredientes: item.minIngredientes || "", maxIngredientes: item.maxIngredientes || "", etiqueta: item.etiqueta || "", descuentoPorcentaje: itemPct, precioOriginal: item.precioOriginal || "", enOferta: isItemOferta, menuDelDia: item.menuDelDia === true, menuDelDiaNota: item.menuDelDiaNota || "", grupoVolumen: item.grupoVolumen || "", escalaVolumen: (item.escalaVolumen || []).map(e => ({ desde: String(e.desde), precioPorUnidad: e.precioPorUnidad ? String(e.precioPorUnidad) : "", precioTotal: e.precioTotal ? String(e.precioTotal) : "" })), disponibleEnApp: item.disponibleEnApp !== false, disponibleParaDelivery: item.disponibleParaDelivery !== false, sector: normalizeMenuSector(item.sector), horarios: normalizeHorarioRowsForEditor(item.horarios || []) }); setEditId(item.id); setModal("editItem"); }}><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></IconBtn>
                        <IconBtn danger title="Eliminar producto" onClick={() => deleteMenuItemWithUndo(item)}>x</IconBtn>
                      </div>
                    </div>
                    {expanded && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", background: "var(--color-background-secondary)", padding: "14px 16px" }}>
                      {(() => {
                        const itemGrupos = normalizeItemGruposOpciones(item);
                        return (
                          <div style={{ display: "grid", gap: 14 }}>
                            {itemGrupos.map((grupo, grpIdx) => {
                              const draftKey = `${item.id}_${grupo.id}`;
                              const currentDraft = newIngr[draftKey] || {};
                              return (
                                <div
                                  key={grupo.id}
                                  style={{
                                    background: "var(--color-background-primary)",
                                    border: "1px solid var(--color-border-secondary)",
                                    borderRadius: 12,
                                    padding: "12px 14px",
                                    display: "grid",
                                    gap: 10,
                                  }}
                                >
                                  {/* Encabezado del grupo: Nombre editable, Mínimo, Máximo, Subir/Bajar, Eliminar */}
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 200px" }}>
                                      <FastInput
                                        type="text"
                                        value={grupo.nombre}
                                        disabled={!menuEditMode}
                                        onCommit={val => updateGroupInItem(item.id, grupo.id, { nombre: val })}
                                        placeholder="Nombre del apartado (ej: Toppings, Salsas, Sabores...)"
                                        style={{
                                          fontWeight: 750,
                                          fontSize: 13.5,
                                          padding: "5px 9px",
                                          borderRadius: 8,
                                          border: "1px solid var(--color-border-secondary)",
                                          background: "var(--color-background-secondary)",
                                          color: "var(--color-text-primary)",
                                          width: "100%",
                                          maxWidth: 320,
                                        }}
                                        title="Nombre visible de este apartado en el menú del cliente"
                                      />
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                      <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)" }}>
                                        <span style={{ fontWeight: 500 }}>Mínimo:</span>
                                        <FastNumberInput
                                          min="0"
                                          step="1"
                                          value={grupo.min}
                                          disabled={!menuEditMode}
                                          onCommit={val => updateGroupInItem(item.id, grupo.id, { min: val })}
                                          placeholder="Sin mín."
                                          style={{ width: 68, height: 26, fontSize: 12, padding: "0 6px", textAlign: "center", borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)" }}
                                          title="Cantidad mínima de opciones que el cliente debe seleccionar en este apartado"
                                        />
                                      </label>
                                      <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--color-text-secondary)" }}>
                                        <span style={{ fontWeight: 500 }}>Máximo:</span>
                                        <FastNumberInput
                                          min="0"
                                          step="1"
                                          value={grupo.max}
                                          disabled={!menuEditMode}
                                          onCommit={val => updateGroupInItem(item.id, grupo.id, { max: val })}
                                          placeholder="Sin máx."
                                          style={{ width: 68, height: 26, fontSize: 12, padding: "0 6px", textAlign: "center", borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)" }}
                                          title="Cantidad máxima de opciones que el cliente puede seleccionar en este apartado"
                                        />
                                      </label>
                                      {grpIdx > 0 && (
                                        <IconBtn title="Subir apartado" onClick={() => moveGroupInItem(item.id, grpIdx, -1)}>↑</IconBtn>
                                      )}
                                      {grpIdx < itemGrupos.length - 1 && (
                                        <IconBtn title="Bajar apartado" onClick={() => moveGroupInItem(item.id, grpIdx, 1)}>↓</IconBtn>
                                      )}
                                      {itemGrupos.length > 1 && (
                                        <IconBtn danger title="Eliminar este apartado" onClick={() => deleteGroupFromItem(item.id, grupo.id)}>x</IconBtn>
                                      )}
                                    </div>
                                  </div>

                                  {/* Listado de opciones del grupo */}
                                  {grupo.ingredientes.length === 0 && (
                                    <p style={{ fontSize: 12.5, color: "var(--color-text-tertiary)", margin: "4px 0 6px" }}>
                                      Sin opciones en este apartado. Agregá una abajo.
                                    </p>
                                  )}
                                  <div style={{ display: "grid", gap: 0 }}>
                                    {grupo.ingredientes.map((g, gi, ga) => (
                                      <div key={g.id}>
                                        {editIngr?.itemId === item.id && editIngr?.ingrId === g.id ? (
                                          <EditIngredienteRow
                                            g={editIngr}
                                            onSave={saveEditIngr}
                                            onCancel={() => setEditIngr(null)}
                                            isMobile={isMobile}
                                          />
                                        ) : (
                                          <div style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", flexDirection: isMobile ? "column" : "row", justifyContent: "space-between", padding: "6px 0", gap: 8 }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, width: "100%", minWidth: 0, flexWrap: "wrap" }}>
                                              <Checkbox
                                                checked={g.on !== false}
                                                onChange={() => toggleIngredienteInGroup(item.id, grupo.id, g.id, "on")}
                                                label={g.nombre}
                                                muted={g.on === false}
                                              />
                                              {g.removable === false && <Chip c="amber" small>oblig.</Chip>}
                                              <Chip c={g.on === false ? "gray" : "green"} small>{g.on === false ? "por defecto: no" : "por defecto: si"}</Chip>
                                              {Number(g.extra || 0) > 0 && <Chip c="blue" small>+ $ {Number(g.extra || 0).toLocaleString("es-AR")}</Chip>}
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", flexShrink: 0, alignSelf: isMobile ? "flex-end" : "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                              <IconBtn title="Editar ingrediente" onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } setEditIngr({ itemId: item.id, grupoId: grupo.id, ingrId: g.id, nombre: g.nombre, on: g.on !== false, removable: g.removable !== false, extra: g.extra ?? 0 }); }}>
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                              </IconBtn>
                                              {gi > 0 && <IconBtn title="Subir ingrediente" onClick={() => moveIngredienteInGroup(item.id, grupo.id, gi, -1)}>↑</IconBtn>}
                                              {gi < ga.length - 1 && <IconBtn title="Bajar ingrediente" onClick={() => moveIngredienteInGroup(item.id, grupo.id, gi, 1)}>↓</IconBtn>}
                                              <IconBtn title={g.removable === false ? "Marcar como opcional" : "Marcar como obligatorio"} onClick={() => toggleIngredienteInGroup(item.id, grupo.id, g.id, "removable")}>
                                                {g.removable === false ? "Opc." : "Oblig."}
                                              </IconBtn>
                                              <IconBtn danger title="Eliminar ingrediente" onClick={() => deleteIngredienteFromGroup(item.id, grupo.id, g.id, g.nombre)}>
                                                x
                                              </IconBtn>
                                            </div>
                                          </div>
                                        )}
                                        <Divider />
                                      </div>
                                    ))}
                                  </div>

                                  {/* Agregar opción a este grupo */}
                                  <AddIngredienteRow
                                    item={item}
                                    grupo={grupo}
                                    onAdd={addIngredienteToGroup}
                                    menuEditMode={menuEditMode}
                                    isMobile={isMobile}
                                    notify={notify}
                                  />
                                </div>
                              );
                            })}

                            {/* Botón para añadir otro grupo de opciones */}
                            <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 4 }}>
                              <button
                                type="button"
                                onClick={() => addGroupToItem(item.id)}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 8,
                                  padding: "9px 16px",
                                  borderRadius: 10,
                                  border: "1.5px dashed var(--color-border-secondary)",
                                  background: "var(--color-background-primary)",
                                  color: "var(--color-text-primary)",
                                  fontSize: 13,
                                  fontWeight: 750,
                                  cursor: "pointer",
                                  transition: "all .15s ease",
                                }}
                                onMouseEnter={e => { e.currentTarget.style.borderColor = "#1D9E75"; e.currentTarget.style.color = "#1D9E75"; }}
                                onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--color-border-secondary)"; e.currentTarget.style.color = "var(--color-text-primary)"; }}
                              >
                                <span style={{ fontSize: 17, lineHeight: 1 }}>+</span> Añadir otro grupo de opciones (Toppings, Salsas, Sabores...)
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>}
                  </AppCard>;
                })}
                {itemsCat.length > 0 && menuEditMode && <div
                  onDragOver={event => {
                    const payload = readMenuDragPayload(event);
                    if (payload?.type !== "item") return;
                    event.preventDefault();
                    if (!isCategoryEndDropTarget) setMenuDropTarget({ type: "category-end", categoria: cat });
                  }}
                  onDragLeave={() => {
                    if (isCategoryEndDropTarget) setMenuDropTarget(null);
                  }}
                  onDrop={event => {
                    const payload = readMenuDragPayload(event);
                    event.preventDefault();
                    if (payload?.type === "item" && payload?.itemId != null) {
                      moveMenuItemTo(payload.itemId, cat, null);
                    }
                    resetMenuDragState();
                  }}
                  style={{
                    padding: "8px 10px",
                    borderRadius: R.sm,
                    border: "1px dashed #1D9E75",
                    fontSize: 12,
                    color: "var(--color-text-secondary)",
                    background: isCategoryEndDropTarget ? "rgba(29,158,117,0.12)" : "transparent",
                  }}
                >
                  Soltar aca para enviar al final de {cat}.
                </div>}
              </div>
            </>;
          })()}
        </div>)}
      </div>;
    })()}

    {tab === "edicion" && editTab === "delivery" && <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap", gap: isMobile ? 8 : 0, marginBottom: 16 }}>
        <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{comercio.envios.length} tipos</span>
        <Btn small disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } setForm({ tipo: ENVIOS_OPT[0], costo: "", horarios: [] }); setModal("addEnvio"); }}>+ Envío</Btn>
      </div>
      <AppCard sx={{ overflow: "hidden", background: "linear-gradient(180deg, #FFFFFF 0%, #F9FBFD 100%)" }}>
        {comercio.envios.length === 0 && <div style={{ padding: "18px 16px", display: "grid", gap: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Todavia no hay opciones de entrega</div>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Agrega delivery, retiro en local o ambas opciones para que el cliente pueda finalizar pedidos.</div>
          <div><Btn small primary disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activa el modo edicion para realizar cambios", "warning"); return; } setForm({ tipo: ENVIOS_OPT[0], costo: "", horarios: [] }); setModal("addEnvio"); }}>Agregar envio/retiro</Btn></div>
        </div>}
        {comercio.envios.map((e, idx, arr) => {
          const horariosEnvio = sanitizeHorarios(e.horarios);
          const esRetiro = normalizeText(e.tipo).includes("retiro");
          return <div key={e.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", flexWrap: isMobile ? "wrap" : "nowrap" }}>
              <div aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: esRetiro ? "#EEF4FF" : "#EAF9F3", color: esRetiro ? "#315D99" : "#17744C" }}>{esRetiro ? <StorefrontRoundedIcon sx={{ fontSize: 21 }} /> : <LocalShippingRoundedIcon sx={{ fontSize: 22 }} />}</div>
              <div style={{ flex: 1, minWidth: isMobile ? "calc(100% - 54px)" : "0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", fontSize: 14, fontWeight: 800 }}>{e.tipo}<Chip c={e.on ? "green" : "gray"} small>{e.on ? "Disponible" : "Pausado"}</Chip></div>
                <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>{e.costo === 0 ? "Gratis para el cliente" : `$ ${e.costo.toLocaleString("es-AR")}`}</div>
                {horariosEnvio.length > 0 && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3 }}>Horario propio: {horariosEnvio.length} franja{horariosEnvio.length === 1 ? "" : "s"}</div>}
              </div>
              <Btn small disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } setEditId(e.id); setForm({ costo: e.costo, horarios: normalizeHorarioRowsForEditor(horariosEnvio) }); setModal("editEnvio"); }}>Editar</Btn>
              <Toggle val={e.on} onChange={v => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } upd(cid, c => ({ ...c, envios: c.envios.map(x => x.id === e.id ? { ...x, on: v } : x) })); }} />
              <IconBtn danger title="Eliminar envio" onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } askConfirm({ title: "Eliminar envio", message: `Se eliminará el tipo de envio \"${e.tipo}\".`, confirmLabel: "Eliminar envio", onConfirm: () => upd(cid, c => ({ ...c, envios: c.envios.filter(x => x.id !== e.id) })), danger: true }); }}>x</IconBtn>
            </div>
            {idx < arr.length - 1 && <Divider />}
          </div>;
        })}
      </AppCard>
    </div>}

    {tab === "edicion" && editTab === "pagos" && (() => {
      const disp = PAGOS_OPT.filter(m => !comercio.pagos.find(p => p.metodo === m));
      const tieneMercadoPago = comercio.pagos.some(p => normalizeText(p?.metodo) === "mercado pago");
      return <fieldset disabled={!menuEditMode} className="merchant-settings-edit-guard"><div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap", gap: isMobile ? 8 : 0, marginBottom: 16 }}>
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{comercio.pagos.length} metodos</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: isMobile ? "flex-end" : "flex-start" }}>
            {tieneMercadoPago && <Btn small disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } openMercadoPagoConfigModal(cid); }}>Configurar Mercado Pago</Btn>}
            {disp.length > 0 && <Btn small disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } setForm({ metodo: disp[0] }); setModal("addPago"); }}>+ Método</Btn>}
          </div>
        </div>
        <TransferenciaPagosPanel
          comercio={comercio}
          editEnabled={menuEditMode}
          onSave={transferencia => upd(cid, c => ({ ...c, contacto: { ...normalizeComercioContacto(c.contacto), transferencia: sanitizeTransferenciaInfo(transferencia) } }))}
        />
        <EfectivoPagosPanel
          comercio={comercio}
          editEnabled={menuEditMode}
          onSave={efectivo => upd(cid, c => ({ ...c, contacto: { ...normalizeComercioContacto(c.contacto), efectivo: sanitizeEfectivoInfo(efectivo) } }))}
        />
        {tieneMercadoPago && <AppCard sx={{ p: "13px 14px", mb: 1.5, display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", flexDirection: isMobile ? "column" : "row", gap: 12, borderColor: "rgba(0,149,210,.34)", background: "linear-gradient(135deg, #F2FBFF, #FFFFFF)" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}><span aria-hidden="true" style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 11, background: "#DDF5FF", color: "#0477A6", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>MP</span><div><div style={{ fontSize: 13, fontWeight: 850 }}>Mercado Pago</div><div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3 }}>Generá links de pago y acreditá pagos automáticamente.</div></div></div>
          <Btn small primary disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activá la edición para configurar Mercado Pago.", "warning"); return; } openMercadoPagoConfigModal(cid); }}>Configurar</Btn>
        </AppCard>}
        <AppCard sx={{ overflow: "hidden" }}>
          {comercio.pagos.length === 0 && <div style={{ padding: "18px 16px", display: "grid", gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>No hay metodos de pago activos</div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Agrega efectivo, transferencia o Mercado Pago para habilitar el checkout del cliente.</div>
            {disp.length > 0 && <div><Btn small primary disabled={!menuEditMode} onClick={() => { if (!menuEditMode) { notify("Activa el modo edicion para realizar cambios", "warning"); return; } setForm({ metodo: disp[0] }); setModal("addPago"); }}>Agregar metodo</Btn></div>}
          </div>}
          {comercio.pagos.map((p, idx, arr) => {
            const isEfectivo = normalizeText(p.metodo) === "efectivo";
            const isTransf = isTransferenciaMetodo(p.metodo);
            const descEfectivo = isEfectivo && Number(comercio.contacto?.efectivo?.descuentoPorcentaje || 0);
            const transfAjuste = isTransf ? sanitizeTransferenciaInfo(comercio.contacto?.transferencia) : null;
            const subtitle = !p.on
              ? "Pausado"
              : descEfectivo > 0
                ? `Disponible (${descEfectivo}% OFF en efectivo)`
                : transfAjuste?.tipoAjuste === "descuento" && transfAjuste.descuentoPorcentaje > 0
                  ? `Disponible (${transfAjuste.descuentoPorcentaje}% OFF)`
                  : transfAjuste?.tipoAjuste === "recargo" && transfAjuste.recargoPorcentaje > 0
                    ? `Disponible (+${transfAjuste.recargoPorcentaje}% recargo)`
                    : "Disponible para tus clientes";
            return <div key={p.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", flexWrap: isMobile ? "wrap" : "nowrap" }}>
                <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 10, background: normalizeText(p.metodo).includes("mercado") ? "#DDF5FF" : normalizeText(p.metodo).includes("transfer") ? "#EAF0FB" : "#EAF9F3", color: normalizeText(p.metodo).includes("mercado") ? "#0477A6" : normalizeText(p.metodo).includes("transfer") ? "#315D99" : "#17744C", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>{normalizeText(p.metodo).includes("mercado") ? "MP" : normalizeText(p.metodo).includes("transfer") ? "$" : "$"}</span>
                <div style={{ flex: 1, minWidth: isMobile ? "calc(100% - 48px)" : "0" }}>
                  <div style={{ fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span>{p.metodo}</span>
                    {descEfectivo > 0 && p.on && <Chip c="green" small>{descEfectivo}% OFF</Chip>}
                    {transfAjuste?.tipoAjuste === "descuento" && transfAjuste.descuentoPorcentaje > 0 && p.on && <Chip c="green" small>{transfAjuste.descuentoPorcentaje}% OFF</Chip>}
                    {transfAjuste?.tipoAjuste === "recargo" && transfAjuste.recargoPorcentaje > 0 && p.on && <span style={{ fontSize: 11.5, color: "var(--color-text-secondary)", fontWeight: 600 }}>(+{transfAjuste.recargoPorcentaje}%)</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{subtitle}</div>
                </div>
                <Toggle val={p.on} onChange={v => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } upd(cid, c => ({ ...c, pagos: c.pagos.map(x => x.id === p.id ? { ...x, on: v } : x) })); }} />
                <IconBtn danger title="Eliminar metodo" onClick={() => { if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; } askConfirm({ title: "Eliminar metodo de pago", message: `Se eliminará \"${p.metodo}\" de las opciones disponibles.`, confirmLabel: "Eliminar metodo", onConfirm: () => upd(cid, c => ({ ...c, pagos: c.pagos.filter(x => x.id !== p.id) })), danger: true }); }}>x</IconBtn>
              </div>
              {idx < arr.length - 1 && <Divider />}
            </div>;
          })}
        </AppCard>
      </div></fieldset>;
    })()}

    {tab === "reportes" && <div style={{ display: "grid", gap: 12 }}>
      <AppCard sx={{ p: isMobile ? "15px" : "18px", borderColor: "rgba(126,87,194,.25)", background: "linear-gradient(135deg, #FAF8FF, #FFFFFF)" }}>
        <div style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", gap: 10, flexDirection: isMobile ? "column" : "row" }}>
          <div><div style={{ fontSize: 16, fontWeight: 850, color: "#563C91" }}>Reportes de ventas y productos</div><div style={{ marginTop: 4, fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.45 }}>Todos los indicadores respetan los filtros seleccionados. Período actual: <strong>{reportPeriodLabel}</strong>.</div></div>
          <Chip c="purple" small>{reporteProductos.totalFiltrados} pedidos encontrados</Chip>
        </div>
      </AppCard>

      <AppCard sx={{ p: isMobile ? "14px" : "15px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
          <div><div style={{ fontSize: 14, fontWeight: 850 }}>Filtrar reporte</div><div style={{ marginTop: 2, fontSize: 12, color: "var(--color-text-secondary)" }}>Combiná período, estado, entrega y pago.</div></div>
          <Btn small ghost onClick={() => setReportFilters({ period: "30", from: "", to: "", status: "valid", shipping: "all", payment: "all" })}>Restablecer</Btn>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          <Field label="Período">
            <select aria-label="Período del reporte" value={reportFilters.period} onChange={e => setReportFilters(prev => ({ ...prev, period: e.target.value }))} style={{ width: "100%", minHeight: 42 }}>
              <option value="1">Hoy</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="all">Todo el historial</option><option value="custom">Personalizado</option>
            </select>
          </Field>
          <Field label="Estado del pedido">
            <select aria-label="Estado del pedido" value={reportFilters.status} onChange={e => setReportFilters(prev => ({ ...prev, status: e.target.value }))} style={{ width: "100%", minHeight: 42 }}>
              <option value="valid">Todos, sin rechazados</option><option value="all">Todos, incluso rechazados</option><option value="pendiente">Pendientes</option><option value="preparado">Preparando</option><option value="listo">Listos</option><option value="en_camino">En camino</option><option value="entregado">Entregados</option><option value="rechazado">Rechazados</option>
            </select>
          </Field>
          <Field label="Tipo de entrega">
            <select aria-label="Tipo de entrega" value={reportFilters.shipping} onChange={e => setReportFilters(prev => ({ ...prev, shipping: e.target.value }))} style={{ width: "100%", minHeight: 42 }}>
              <option value="all">Todos</option><option value="delivery">Delivery</option><option value="pickup">Retiro en local</option><option value="tables">Salón / mesas</option><option value="other">Sin clasificar</option>
            </select>
          </Field>
          <Field label="Medio de pago">
            <select aria-label="Medio de pago" value={reportFilters.payment} onChange={e => setReportFilters(prev => ({ ...prev, payment: e.target.value }))} style={{ width: "100%", minHeight: 42 }}>
              <option value="all">Todos</option>{reportPaymentOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </Field>
        </div>
        {reportFilters.period === "custom" && <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 220px))", gap: 10, marginTop: 10 }}>
          <Field label="Desde"><input aria-label="Fecha inicial del reporte" type="date" value={reportFilters.from} onChange={e => setReportFilters(prev => ({ ...prev, from: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
          <Field label="Hasta"><input aria-label="Fecha final del reporte" type="date" value={reportFilters.to} onChange={e => setReportFilters(prev => ({ ...prev, to: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
        </div>}
      </AppCard>

      <div aria-label="Resumen del reporte" style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))", gap: 10 }}>
        {[
          { label: "Ventas", value: `$ ${Math.round(reporteProductos.ventasTotales).toLocaleString("es-AR")}`, detail: "sin pedidos rechazados", color: "#17744C" },
          { label: "Pedidos válidos", value: reporteProductos.totalPedidos.toLocaleString("es-AR"), detail: `${reporteProductos.totalFiltrados} encontrados`, color: "#315D99" },
          { label: "Ticket promedio", value: `$ ${Math.round(reporteProductos.ticketPromedio).toLocaleString("es-AR")}`, detail: "por pedido válido", color: "#563C91" },
          { label: "Unidades vendidas", value: reporteProductos.unidadesTotales.toLocaleString("es-AR"), detail: "productos incluidos", color: "#A56800" },
        ].map(metric => <AppCard key={metric.label} sx={{ p: isMobile ? "12px" : "14px 15px" }}><div style={{ fontSize: 11, fontWeight: 850, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .45 }}>{metric.label}</div><div style={{ marginTop: 6, fontSize: isMobile ? 18 : 21, fontWeight: 900, color: metric.color, lineHeight: 1 }}>{metric.value}</div><div style={{ marginTop: 5, fontSize: 11, color: "var(--color-text-tertiary)" }}>{metric.detail}</div></AppCard>)}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        {[{ title: "Más vendidos", subtitle: "Los que más unidades movieron", products: reporteProductos.top, tone: "#17744C", bg: "#F0FBF5", empty: "No hay ventas que coincidan con estos filtros." }, { title: "Menor movimiento", subtitle: "Vendieron, pero muy poco", products: reporteProductos.bajoMovimiento, tone: "#A56800", bg: "#FFF9ED", empty: "No hay suficientes ventas para comparar con estos filtros." }].map((section) => <AppCard key={section.title} sx={{ overflow: "hidden" }}>
          <div style={{ padding: "13px 15px", background: section.bg, borderBottom: "1px solid var(--color-border-tertiary)" }}><div style={{ fontSize: 14, fontWeight: 850, color: section.tone }}>{section.title}</div><div style={{ marginTop: 2, fontSize: 12, color: "var(--color-text-secondary)" }}>{section.subtitle}</div></div>
          {section.products.length === 0 ? <div style={{ padding: "18px 15px", fontSize: 13, color: "var(--color-text-secondary)" }}>{section.empty}</div> : section.products.map((producto, index) => <div key={producto.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 15px", borderBottom: index < section.products.length - 1 ? "1px solid var(--color-border-tertiary)" : "none" }}><span aria-hidden="true" style={{ width: 25, height: 25, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 8, background: section.bg, color: section.tone, fontSize: 12, fontWeight: 900 }}>{index + 1}</span><div style={{ minWidth: 0, flex: 1 }}><div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13, fontWeight: 800 }}>{producto.nombre}</div><div style={{ marginTop: 2, fontSize: 11.5, color: "var(--color-text-secondary)" }}>{producto.pedidos} pedido{producto.pedidos === 1 ? "" : "s"} · $ {producto.ventas.toLocaleString("es-AR")}</div></div><span style={{ flexShrink: 0, fontSize: 13, fontWeight: 850, color: section.tone }}>{producto.unidades} u.</span></div>)}</AppCard>)}
      </div>
      <AppCard sx={{ overflow: "hidden" }}>
        <div style={{ padding: "13px 15px", background: "#F4F6FA", borderBottom: "1px solid var(--color-border-tertiary)" }}><div style={{ fontSize: 14, fontWeight: 850 }}>Productos sin movimiento</div><div style={{ marginTop: 2, fontSize: 12, color: "var(--color-text-secondary)" }}>No registraron ventas en el período y filtros seleccionados.</div></div>
        {reporteProductos.sinMovimiento.length === 0 ? <div style={{ padding: "18px 15px", fontSize: 13, color: "#17744C" }}>¡Bien! Todos los productos de tu menú registraron movimiento en este período.</div> : <div style={{ padding: "13px 15px", display: "flex", gap: 8, flexWrap: "wrap" }}>{reporteProductos.sinMovimiento.map((producto) => <button key={producto.key} type="button" onClick={() => openConfigSection("menu")} style={{ minHeight: 36, maxWidth: "100%", border: "1px solid #D7DDE8", borderRadius: 9, padding: "0 10px", background: "#fff", color: "var(--color-text-primary)", fontSize: 12, fontWeight: 750, cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{producto.nombre}</button>)}</div>}
      </AppCard>
    </div>}

    {tab === "edicion" && editTab === "cupones" && (() => {
      const cupones = normalizeCupones(comercio?.contacto?.cupones || []);
      const formatCupon = (cupon) => cupon.tipo === "monto"
        ? `$ ${Number(cupon.valor || 0).toLocaleString("es-AR")}`
        : `${Number(cupon.valor || 0).toLocaleString("es-AR")}%`;
      return <fieldset disabled={!menuEditMode} className="merchant-settings-edit-guard"><div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap", gap: isMobile ? 8 : 0, marginBottom: 16 }}>
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{cupones.length} cupon{cupones.length === 1 ? "" : "es"}</span>
          <Btn small onClick={() => { setForm({ codigo: "", tipo: "porcentaje", valor: "", minimo: "", activo: true, usoUnico: false }); setEditId(null); setModal("addCupon"); }}>+ Cupón</Btn>
        </div>
        <AppCard sx={{ overflow: "hidden" }}>
          {cupones.length === 0 && <div style={{ padding: isMobile ? "20px 16px" : "24px", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "auto minmax(0, 1fr) auto", alignItems: "center", gap: 14, background: "linear-gradient(135deg, #FFF9ED, #FFFFFF)" }}>
            <div aria-hidden="true" style={{ width: 52, height: 52, borderRadius: 16, background: "#FFF0CC", color: "#A56800", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 900 }}>%</div>
            <div><div style={{ fontSize: 15, fontWeight: 850 }}>Creá tu primera promoción</div><div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 4, lineHeight: 1.45 }}>Usá un código como <strong>BIENVENIDA10</strong> para impulsar el primer pedido o una campaña puntual.</div></div>
            <Btn small primary onClick={() => { setForm({ codigo: "", tipo: "porcentaje", valor: "", minimo: "", activo: true, usoUnico: false }); setEditId(null); setModal("addCupon"); }}>Crear cupón</Btn>
          </div>}
          {cupones.map((cupon, idx, arr) => <div key={cupon.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", flexWrap: isMobile ? "wrap" : "nowrap" }}>
              <div aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 11, flexShrink: 0, background: "#FFF0CC", color: "#A56800", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 900 }}>%</div>
              <div style={{ flex: 1, minWidth: isMobile ? "calc(100% - 50px)" : "0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 0 }}>{cupon.codigo}</span>
                  <Chip c={cupon.activo ? "green" : "gray"} small>{cupon.activo ? "Activo" : "Pausado"}</Chip>
                  {cupon.usoUnico && <Chip c="amber" small>Uso único</Chip>}
                </div>
                <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>
                  Descuento: {formatCupon(cupon)}{Number(cupon.minimo || 0) > 0 ? ` · Minimo $ ${Number(cupon.minimo).toLocaleString("es-AR")}` : ""}
                </div>
              </div>
              <Btn small onClick={() => { setEditId(cupon.id); setForm({ codigo: cupon.codigo, tipo: cupon.tipo, valor: String(cupon.valor || ""), minimo: cupon.minimo ? String(cupon.minimo) : "", activo: cupon.activo !== false, usoUnico: cupon.usoUnico === true }); setModal("editCupon"); }}>Editar</Btn>
              <Toggle val={cupon.activo !== false} onChange={v => { upd(cid, c => ({ ...c, contacto: { ...normalizeComercioContacto(c.contacto), cupones: normalizeCupones(c.contacto?.cupones).map(x => Number(x.id) === Number(cupon.id) ? { ...x, activo: v } : x) } })); }} />
              <IconBtn danger title="Eliminar cupon" onClick={() => { askConfirm({ title: "Eliminar cupon", message: `Se eliminará el cupon \"${cupon.codigo}\".`, confirmLabel: "Eliminar cupon", onConfirm: () => upd(cid, c => ({ ...c, contacto: { ...normalizeComercioContacto(c.contacto), cupones: normalizeCupones(c.contacto?.cupones).filter(x => Number(x.id) !== Number(cupon.id)) } })), danger: true }); }}>x</IconBtn>
            </div>
            {idx < arr.length - 1 && <Divider />}
          </div>)}
        </AppCard>
      </div></fieldset>;
    })()}

    {tab === "edicion" && editTab === "equipo" && <fieldset disabled={!menuEditMode} className="merchant-settings-edit-guard"><div style={{ display: "grid", gap: 12 }}>
      <AppCard sx={{ p: "16px 18px", background: "linear-gradient(135deg, #F7FBFF, #FFFFFF)" }}>
        <div style={{ fontSize: 15, fontWeight: 850, color: "var(--color-text-primary)" }}>Equipo</div>
        <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Dale a cada persona el acceso justo para su tarea.</div>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 8, marginTop: 13 }}>
          <div style={{ padding: "10px 11px", borderRadius: 10, border: "1px solid #C9DCF8", background: "#F3F8FF" }}><div style={{ fontSize: 12.5, fontWeight: 850, color: "#315D99" }}>Administrador</div><div style={{ fontSize: 11.5, color: "var(--color-text-secondary)", marginTop: 3 }}>Gestiona menú, pedidos, horarios y cobros.</div></div>
          <div style={{ padding: "10px 11px", borderRadius: 10, border: "1px solid #BCE8D6", background: "#F1FBF6" }}><div style={{ fontSize: 12.5, fontWeight: 850, color: "#17744C" }}>Repartidor</div><div style={{ fontSize: 11.5, color: "var(--color-text-secondary)", marginTop: 3 }}>Ve sus entregas asignadas y actualiza su estado.</div></div>
          {isMesasFeatureEnabled(comercio) && <div style={{ padding: "10px 11px", borderRadius: 10, border: "1px solid #F2D49B", background: "#FFF9EC" }}><div style={{ fontSize: 12.5, fontWeight: 850, color: "#8A5A08" }}>Mozo</div><div style={{ fontSize: 11.5, color: "var(--color-text-secondary)", marginTop: 3 }}>Toma mesas, carga comandas y consulta reservas del salón.</div></div>}
        </div>
      </AppCard>
      {MESAS_FEATURE_ENABLED && (isMesasFeatureEnabled(comercio)
        ? <MozoUserCard comercioId={cid} comercioSlug={comercio?.slug} users={users} setUsers={setUsers} notify={notify} askConfirm={askConfirm} />
        : <AppCard sx={{ p: "15px 17px", borderColor: "#D7E2F5", background: "#F7FAFF" }}><div style={{ fontSize: 14, fontWeight: 850, color: "#244F91" }}>Usuarios de salón</div><div style={{ marginTop: 4, fontSize: 12.5, lineHeight: 1.5, color: "var(--color-text-secondary)" }}>Los accesos para mozos están disponibles con el plan Menú online + mesas.</div></AppCard>)}
      <DeliveryUserCard comercioId={cid} comercioSlug={comercio?.slug} users={users} setUsers={setUsers} notify={notify} askConfirm={askConfirm} />
    </div></fieldset>}

    {tab === "edicion" && editTab === "ajustes" && <div className="merchant-settings-edit-guard"><div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {MESAS_FEATURE_ENABLED && <AppCard sx={{ p: "15px 17px", borderColor: isMesasFeatureEnabled(comercio) ? "#BCE8D6" : "var(--color-border-secondary)", background: isMesasFeatureEnabled(comercio) ? "#F3FCF7" : "var(--color-background-primary)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span style={{ fontSize: 14, fontWeight: 850 }}>Sistema de mesas</span><Chip c={isMesasFeatureEnabled(comercio) ? "green" : "gray"} small>{isMesasFeatureEnabled(comercio) ? "Activo" : "Desactivado"}</Chip></div>
            <div style={{ marginTop: 3, color: "var(--color-text-secondary)", fontSize: 12.5, lineHeight: 1.45 }}>{hasMesasSubscriptionPlan(comercio) ? "Activá o pausá manualmente el salón, el acceso de mozos y la gestión de mesas." : "El acceso a Mesas está incluido en el plan Menú online + mesas. Al cambiar de plan, vas a poder habilitarlo desde acá."}</div>
          </div>
          <Toggle ariaLabel="Activar o desactivar sistema de mesas" disabled={session?.role === "comercio" && !hasMesasSubscriptionPlan(comercio)} val={isMesasFeatureEnabled(comercio)} onChange={value => {
            if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
            upd(cid, current => ({
              ...current,
              mesasHabilitadas: value,
              contacto: { ...normalizeComercioContacto(current.contacto), mesasHabilitadas: value },
            }));
          }} />
        </div>
      </AppCard>}
      <AppCard sx={{ overflow: "hidden" }}>
        <button
          type="button"
          onClick={() => setOpcionesTemasOpen(v => !v)}
          style={{ width: "100%", border: "none", background: "transparent", color: "var(--color-text-primary)", padding: "16px 18px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, textAlign: "left" }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Temas</span>
              {activeMenuColorPresetId && <span style={{ borderRadius: 999, padding: "3px 8px", background: "#E6F8F1", border: "1px solid #BCE8D6", color: "#0E7A5F", fontSize: 11, fontWeight: 800 }}>Activo</span>}
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Paletas listas para el menu del cliente.</div>
          </div>
          <span style={{ width: 28, height: 28, borderRadius: 999, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", display: "inline-flex", alignItems: "center", justifyContent: "center", transform: opcionesTemasOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }}>▼</span>
        </button>
        {opcionesTemasOpen && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "14px 18px 16px", display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 10 }}>
            {MENU_COLOR_PRESETS.map(preset => {
              const active = activeMenuColorPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                    upd(cid, c => ({ ...c, ...preset.colors, menuPaletaPreset: preset.id }));
                  }}
                  style={{
                    textAlign: "left",
                    border: active ? "2px solid var(--color-text-primary)" : "1px solid var(--color-border-tertiary)",
                    background: "var(--color-background-primary)",
                    color: "var(--color-text-primary)",
                    borderRadius: 16,
                    padding: 12,
                    cursor: "pointer",
                    boxShadow: active ? "0 10px 24px rgba(15,23,42,0.12)" : "none",
                  }}
                >
                  <div style={{ display: "flex", gap: 5, marginBottom: 10 }}>
                    {preset.swatches.map(color => <span key={color} style={{ width: 20, height: 20, borderRadius: 999, background: color, border: "1px solid rgba(15,23,42,0.16)", flexShrink: 0 }} />)}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 13, fontWeight: 800 }}>{preset.name}</span>
                    {active && <span style={{ borderRadius: 999, padding: "3px 7px", background: "#E6F8F1", border: "1px solid #BCE8D6", color: "#0E7A5F", fontSize: 10.5, fontWeight: 800 }}>Activo</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4, lineHeight: 1.35 }}>{preset.description}</div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                setForm({ menuTema: "moderno", colorFondo: comercio?.colorFondo || "#FFFFFF", colorCard: comercio?.colorCard || "#FFFFFF", colorPrimario: comercio?.colorPrimario || "#1D9E75", colorTexto: comercio?.colorTexto || "#FFFFFF", colorTextoGeneral: comercio?.colorTextoGeneral || "#172B4D", colorBordeBtn: comercio?.colorBordeBtn || "#1D9E75" });
                setModal("customTheme");
              }}
              style={{
                textAlign: "left",
                border: activeMenuColorPresetId === "personalizado" ? "2px solid var(--color-text-primary)" : "1px solid var(--color-border-tertiary)",
                background: "var(--color-background-primary)",
                color: "var(--color-text-primary)",
                borderRadius: 16,
                padding: 12,
                cursor: "pointer",
                boxShadow: activeMenuColorPresetId === "personalizado" ? "0 10px 24px rgba(15,23,42,0.12)" : "none",
              }}
            >
              <div style={{ display: "flex", gap: 5, marginBottom: 10 }}>
                {[comercio?.colorFondo, comercio?.colorCard, comercio?.colorPrimario, comercio?.colorTextoGeneral].map((color, index) => <span key={`${color || "auto"}-${index}`} style={{ width: 20, height: 20, borderRadius: 999, background: color || "linear-gradient(135deg, #e2e8f0 50%, #fff 50%)", border: "1px solid rgba(15,23,42,0.16)", flexShrink: 0 }} />)}
              </div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Personalizado</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4, lineHeight: 1.35 }}>Elegí manualmente los colores del menú.</div>
            </button>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Btn
              small
              onClick={() => {
                if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                upd(cid, c => ({
                  ...c,
                  menuPaletaPreset: null,
                  colorPrimario: null,
                  colorTexto: null,
                  colorFondo: null,
                  colorCard: null,
                  colorTextoGeneral: null,
                  colorBordeBtn: null,
                }));
              }}
            >
              Volver a automatico
            </Btn>
          </div>
        </div>}
      </AppCard>
      <AppCard sx={{ overflow: "hidden" }}>
        <button
          type="button"
          onClick={() => setOpcionesExtrasOpen(v => !v)}
          style={{ width: "100%", border: "none", background: "transparent", color: "var(--color-text-primary)", padding: "16px 18px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, textAlign: "left" }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Formato de Personalización en el Menú</span>
              <span style={{ borderRadius: 999, padding: "3px 8px", background: comercio?.gruposExtras?.modoPersonalizacion === "lista" ? "var(--color-background-secondary)" : "#E6F8F1", border: comercio?.gruposExtras?.modoPersonalizacion === "lista" ? "1px solid var(--color-border-secondary)" : "1px solid #BCE8D6", color: comercio?.gruposExtras?.modoPersonalizacion === "lista" ? "var(--color-text-secondary)" : "#0E7A5F", fontSize: 11, fontWeight: 800 }}>
                {comercio?.gruposExtras?.modoPersonalizacion === "lista" ? "Lista continua" : "Por etapas (Wizard)"}
              </span>
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>
              Elegí si los clientes avanzan paso a paso o ven todas las opciones en una pantalla.
            </div>
          </div>
          <span style={{ width: 28, height: 28, borderRadius: 999, background: "var(--color-background-secondary)", color: "var(--color-text-secondary)", display: "inline-flex", alignItems: "center", justifyContent: "center", transform: opcionesExtrasOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }}>▼</span>
        </button>
        {opcionesExtrasOpen && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "14px 18px 16px", display: "grid", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 14px", background: "var(--color-background-secondary)", borderRadius: 12, border: "1px solid var(--color-border-tertiary)", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Flujo de personalización</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                {comercio?.gruposExtras?.modoPersonalizacion === "lista"
                  ? "Los clientes ven todos los apartados agrupados en una sola pantalla con scroll."
                  : "Los clientes avanzan paso a paso (Wizard estilo McDonald's): cada grupo es una etapa."}
              </div>
            </div>
            <select
              value={comercio?.gruposExtras?.modoPersonalizacion || "etapas"}
              onChange={e => {
                if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                const val = e.target.value;
                upd(cid, c => ({
                  ...c,
                  gruposExtras: {
                    ...(c.gruposExtras || {}),
                    modoPersonalizacion: val,
                  },
                }));
                notify(val === "etapas" ? "Flujo por etapas (Wizard) activado" : "Flujo en lista continua activado", "success");
              }}
              style={{ fontSize: 13, padding: "7px 12px", borderRadius: 8, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-primary)", color: "var(--color-text-primary)", fontWeight: 600 }}
            >
              <option value="etapas">✨ Por etapas (Wizard paso a paso)</option>
              <option value="lista">📜 Lista continua en una pantalla</option>
            </select>
          </div>

          <div style={{ padding: "12px 14px", background: "var(--color-background-primary)", borderRadius: 12, border: "1px dashed var(--color-border-secondary)", display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 22, flexShrink: 0 }}>💡</span>
            <div style={{ fontSize: 12.5, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
              <strong>Grupos de opciones y extras:</strong> Podés crear todos los apartados que quieras (ej: Sabores de empanadas, Toppings, Salsas, Guarnición) con sus propios mínimos y máximos directamente dentro de cada producto en la sección <strong>Menú</strong>.
            </div>
          </div>
        </div>}
      </AppCard>
      <div style={{ marginTop: 4, padding: "11px 13px", borderRadius: 10, border: "1px solid #F3C7C2", background: "#FFF7F6" }}><div style={{ fontSize: 13, fontWeight: 850, color: "#9F2D24" }}>Zona de riesgo</div><div style={{ fontSize: 12, color: "#9F2D24", marginTop: 2 }}>Estas acciones afectan inmediatamente la posibilidad de pedir online.</div></div>
      <AppCard sx={{ p: "16px 18px", border: comercio?.forzarCierre ? "2px solid #E8390E" : "1px solid #F3C7C2", background: "#FFFDFD" }}>
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
                {comercio?.forzarCierre && <span style={{ background: "#E8390E", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99 }}>CERRADO</span>}
                Cerrar comercio temporalmente
              </div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Cuando está activado, los clientes no pueden hacer pedidos. Útil para cuando no podés atender.</div>
            </div>
            <Toggle val={Boolean(comercio?.forzarCierre)} onChange={v => { upd(cid, c => ({ ...c, forzarCierre: v, forzarApertura: v ? false : Boolean(c?.forzarApertura), forzarAperturaModo: v ? "ambos" : String(c?.forzarAperturaModo || "ambos"), forzarAperturaSoloRetiro: false })); }} />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.5 }}>Mensaje para clientes</label>
            <textarea
              value={String(comercio?.cierreTemporalNota || "")}
              maxLength={180}
              onChange={(e) => {
                upd(cid, c => ({
                  ...c,
                  cierreTemporalNota: e.target.value.slice(0, 180),
                  contacto: {
                    ...c?.contacto,
                    cierreTemporalNota: e.target.value.slice(0, 180),
                  },
                }));
              }}
              placeholder="Ej: Cerrado por mantenimiento. Volvemos a las 20 hs."
              style={{ width: "100%", boxSizing: "border-box", minHeight: 76, resize: "vertical" }}
            />
            <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
              Se muestra en el menú online solo mientras el comercio está cerrado temporalmente.
            </div>
          </div>
        </div>
      </AppCard>
      <div style={{ marginTop: 4, padding: "11px 13px", borderRadius: 10, border: "1px solid #C9DCF8", background: "#F7FAFF" }}><div style={{ fontSize: 13, fontWeight: 850, color: "#315D99" }}>Operación diaria</div><div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Ajustá cómo recibe y prepara pedidos tu comercio.</div></div>
      <AppCard sx={{ p: "16px 18px", border: comercio?.forzarApertura && !comercio?.forzarCierre ? "2px solid #2D8A43" : undefined }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: isMobile ? "wrap" : "nowrap" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
              {comercio?.forzarApertura && !comercio?.forzarCierre && <span style={{ background: "#2D8A43", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99 }}>ACTIVO</span>}
              Forzar apertura fuera de horario
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Permite recibir pedidos online aunque el horario diga cerrado. Podés elegir entre ambos, solo delivery o solo retiro en local.</div>
            {Boolean(comercio?.forzarApertura) && !Boolean(comercio?.forzarCierre) && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              <button
                type="button"
                onClick={() => {
                  upd(cid, c => ({ ...c, forzarAperturaModo: "ambos", forzarAperturaSoloRetiro: false }));
                }}
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: `1px solid ${String(comercio?.forzarAperturaModo || "ambos") === "ambos" ? "#2D8A43" : "#9CA3AF"}`,
                  background: String(comercio?.forzarAperturaModo || "ambos") === "ambos" ? "#2D8A43" : "transparent",
                  color: String(comercio?.forzarAperturaModo || "ambos") === "ambos" ? "#fff" : "var(--color-text-secondary)",
                  cursor: "pointer",
                }}
              >
                Ambos
              </button>
              <button
                type="button"
                onClick={() => {
                  upd(cid, c => ({ ...c, forzarAperturaModo: "solo_delivery", forzarAperturaSoloRetiro: false }));
                }}
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: `1px solid ${String(comercio?.forzarAperturaModo || "ambos") === "solo_delivery" ? "#2D8A43" : "#9CA3AF"}`,
                  background: String(comercio?.forzarAperturaModo || "ambos") === "solo_delivery" ? "#2D8A43" : "transparent",
                  color: String(comercio?.forzarAperturaModo || "ambos") === "solo_delivery" ? "#fff" : "var(--color-text-secondary)",
                  cursor: "pointer",
                }}
              >
                Solo delivery
              </button>
              <button
                type="button"
                onClick={() => {
                  upd(cid, c => ({ ...c, forzarAperturaModo: "solo_retiro", forzarAperturaSoloRetiro: true }));
                }}
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: `1px solid ${String(comercio?.forzarAperturaModo || "ambos") === "solo_retiro" ? "#2D8A43" : "#9CA3AF"}`,
                  background: String(comercio?.forzarAperturaModo || "ambos") === "solo_retiro" ? "#2D8A43" : "transparent",
                  color: String(comercio?.forzarAperturaModo || "ambos") === "solo_retiro" ? "#fff" : "var(--color-text-secondary)",
                  cursor: "pointer",
                }}
              >
                Solo retiro
              </button>
            </div>}
          </div>
          <Btn
            small
            primary={!Boolean(comercio?.forzarApertura) || Boolean(comercio?.forzarCierre)}
            onClick={() => {
              upd(cid, c => {
                const nextForzarApertura = !Boolean(c?.forzarApertura);
                return {
                  ...c,
                  forzarApertura: nextForzarApertura,
                  forzarAperturaModo: nextForzarApertura ? String(c?.forzarAperturaModo || "ambos") : "ambos",
                  forzarAperturaSoloRetiro: false,
                  forzarCierre: nextForzarApertura ? false : Boolean(c?.forzarCierre),
                };
              });
            }}
          >
            {Boolean(comercio?.forzarApertura) ? "Quitar Forzar Apertura" : "Forzar Apertura"}
          </Btn>
        </div>
      </AppCard>
      {(() => {
        const demoraUmbralActual = normalizePedidoDemoradoUmbralMinutos(
          comercio?.pedidoDemoradoUmbralMinutos ?? comercio?.contacto?.pedidoDemoradoUmbralMinutos,
          45,
        );
        const demoraUnidadActual = getPedidoDemoradoUnidad(demoraUmbralActual);
        const demoraValorActual = getPedidoDemoradoValor(demoraUmbralActual, demoraUnidadActual);
        return (
          <AppCard sx={{ p: "16px 18px", border: comercio?.pedidoDemoradoHabilitado ? "2px solid #DC2626" : undefined }}>
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
                    {comercio?.pedidoDemoradoHabilitado && <span style={{ background: "#DC2626", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99 }}>ACTIVO</span>}
                    Resaltar pedidos demorados
                  </div>
                  <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>
                    Marca visualmente los pedidos activos cuando superan el tiempo configurado desde su creación.
                  </div>
                </div>
                <Toggle
                  val={Boolean(comercio?.pedidoDemoradoHabilitado)}
                  onChange={v => {
                    if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                    upd(cid, c => ({
                      ...c,
                      pedidoDemoradoHabilitado: v,
                      contacto: { ...normalizeComercioContacto(c.contacto), pedidoDemoradoHabilitado: v },
                    }));
                  }}
                />
              </div>
              <div style={{ display: "grid", gap: 8, opacity: comercio?.pedidoDemoradoHabilitado ? 1 : 0.78 }}>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 600 }}>
                  Umbral de demora
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={demoraValorActual}
                    disabled={!menuEditMode}
                    onChange={(e) => {
                      if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                      const nextMinutes = normalizePedidoDemoradoUmbralMinutos(
                        pedidoDemoradoValueToMinutes(e.target.value, demoraUnidadActual),
                        demoraUmbralActual,
                      );
                      upd(cid, c => ({
                        ...c,
                        pedidoDemoradoUmbralMinutos: nextMinutes,
                        contacto: { ...normalizeComercioContacto(c.contacto), pedidoDemoradoUmbralMinutos: nextMinutes },
                      }));
                    }}
                    style={{ width: isMobile ? "100%" : 110, boxSizing: "border-box" }}
                  />
                  <select
                    value={demoraUnidadActual}
                    disabled={!menuEditMode}
                    onChange={(e) => {
                      if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                      const nextUnidad = String(e.target.value || "minutos");
                      const valorBase = getPedidoDemoradoValor(demoraUmbralActual, nextUnidad);
                      const nextMinutes = normalizePedidoDemoradoUmbralMinutos(
                        pedidoDemoradoValueToMinutes(valorBase, nextUnidad),
                        demoraUmbralActual,
                      );
                      upd(cid, c => ({
                        ...c,
                        pedidoDemoradoUmbralMinutos: nextMinutes,
                        contacto: { ...normalizeComercioContacto(c.contacto), pedidoDemoradoUmbralMinutos: nextMinutes },
                      }));
                    }}
                    style={{ width: isMobile ? "100%" : 130, boxSizing: "border-box" }}
                  >
                    <option value="minutos">Minutos</option>
                    <option value="horas">Horas</option>
                  </select>
                </div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                  Ejemplo: si configurás {demoraValorActual} {demoraUnidadActual === "horas" ? "hora(s)" : "minuto(s)"}, cualquier pedido activo por encima de ese tiempo se verá destacado.
                </div>
              </div>
            </div>
          </AppCard>
        );
      })()}
      <AppCard sx={{ p: "16px 18px", border: comercio?.avisoDemora ? "2px solid #C97B00" : undefined }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
              {comercio?.avisoDemora && <span style={{ background: "#C97B00", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99 }}>ACTIVO</span>}
              Puede haber demora por lluvias
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Cuando está activado, los clientes ven un aviso formal sobre posibles demoras en sus pedidos.</div>
          </div>
          <Toggle val={Boolean(comercio?.avisoDemora)} onChange={v => { upd(cid, c => ({ ...c, avisoDemora: v })); }} />
        </div>
      </AppCard>
      <AppCard sx={{ p: "16px 18px", border: comercio?.deliverySuspendido ? "2px solid #3B82F6" : undefined }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
              {comercio?.deliverySuspendido && <span style={{ background: "#3B82F6", color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99 }}>ACTIVO</span>}
              Suspender delivery (mantener retiro)
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Desactiva todos los envíos de delivery. El retiro en local sigue disponible para los clientes.</div>
          </div>
          <Toggle val={Boolean(comercio?.deliverySuspendido)} onChange={v => { upd(cid, c => ({ ...c, deliverySuspendido: v })); }} />
        </div>
      </AppCard>
      <AppCard sx={{ p: "16px 18px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>Exigir completar mitades</div>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 3 }}>Si el cliente pide una mitad, debe agregar otra mitad para completar la pizza antes de confirmar el pedido.</div>
          </div>
          <Toggle val={Boolean(comercio?.mitadItemRequerido)} onChange={v => { upd(cid, c => ({ ...c, mitadItemRequerido: v })); }} />
        </div>
      </AppCard>
      <AppCard sx={{ p: "16px 18px" }}>
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 500 }}>Tamaño de ticket</div>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
            Define el ancho del ticket para impresión térmica desde este comercio.
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                upd(cid, c => ({ ...c, ticketAnchoMm: 58 }));
              }}
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: 999,
                border: `1px solid ${Number(comercio?.ticketAnchoMm || 80) === 58 ? "#2D8A43" : "#9CA3AF"}`,
                background: Number(comercio?.ticketAnchoMm || 80) === 58 ? "#2D8A43" : "transparent",
                color: Number(comercio?.ticketAnchoMm || 80) === 58 ? "#fff" : "var(--color-text-secondary)",
                cursor: "pointer",
              }}
            >
              58 mm
            </button>
            <button
              type="button"
              onClick={() => {
                if (!menuEditMode) { notify("Activá el modo edición para realizar cambios", "warning"); return; }
                upd(cid, c => ({ ...c, ticketAnchoMm: 80 }));
              }}
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: 999,
                border: `1px solid ${Number(comercio?.ticketAnchoMm || 80) === 80 ? "#2D8A43" : "#9CA3AF"}`,
                background: Number(comercio?.ticketAnchoMm || 80) === 80 ? "#2D8A43" : "transparent",
                color: Number(comercio?.ticketAnchoMm || 80) === 80 ? "#fff" : "var(--color-text-secondary)",
                cursor: "pointer",
              }}
            >
              80 mm
            </button>
          </div>
        </div>
      </AppCard>
      {(() => {
        const ticket = normalizeTicketSettings(comercio?.contacto?.ticket);
        const updateTicket = patch => {
          if (!menuEditMode) { notify("Activá el modo edición para personalizar el ticket", "warning"); return; }
          upd(cid, current => ({
            ...current,
            contacto: {
              ...normalizeComercioContacto(current.contacto),
              ticket: normalizeTicketSettings({ ...current?.contacto?.ticket, ...patch }),
            },
          }));
        };
        const ticketLogo = ticket.logoUrl || comercio?.logoUrl || "";
        return <AppCard sx={{ p: isMobile ? "15px" : "18px", borderColor: "rgba(63,111,181,.24)", background: "linear-gradient(135deg, #FFFFFF, #F7F9FE)" }}>
          <div style={{ display: "grid", gap: 14 }}>
            <div><div style={{ fontSize: 15, fontWeight: 850 }}>Personalizá tu ticket</div><div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.45, color: "var(--color-text-secondary)" }}>Agregá tu imagen, encabezado y mensaje final. Se aplicará al imprimir los pedidos.</div></div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) 230px", gap: 14, alignItems: "start" }}>
              <div style={{ display: "grid", gap: 10 }}>
                <Field label="Encabezado del ticket" hint="Si queda vacío, se usa el nombre del comercio"><input value={ticket.header} disabled={!menuEditMode} onChange={event => updateTicket({ header: event.target.value })} placeholder={comercio?.nombre || "Nombre del comercio"} style={{ width: "100%", boxSizing: "border-box" }} /></Field>
                <Field label="Mensaje al final"><input value={ticket.footer} disabled={!menuEditMode} onChange={event => updateTicket({ footer: event.target.value })} placeholder="Gracias por tu compra" style={{ width: "100%", boxSizing: "border-box" }} /></Field>
                <Field label="Imagen o logo">
                  <div style={{ display: "grid", gap: 8 }}>
                    <input value={ticket.logoUrl} disabled={!menuEditMode} onChange={event => updateTicket({ logoUrl: event.target.value })} placeholder="Pegá una URL o cargá una imagen" style={{ width: "100%", boxSizing: "border-box" }} />
                    <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                      <label style={{ minHeight: 36, padding: "0 10px", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 8, border: "1px solid #B8C9E4", background: menuEditMode ? "#fff" : "var(--color-background-secondary)", color: "#244F91", fontSize: 12, fontWeight: 800, cursor: menuEditMode ? "pointer" : "not-allowed", opacity: menuEditMode ? 1 : .65 }}>
                        {ticketLogoBusy ? "Procesando imagen..." : "Cargar imagen"}
                        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!menuEditMode || ticketLogoBusy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; processTicketLogoFile(file); }} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
                      </label>
                      {comercio?.logoUrl && <button type="button" disabled={!menuEditMode} onClick={() => updateTicket({ logoUrl: comercio.logoUrl })} style={{ minHeight: 36, padding: "0 10px", borderRadius: 8, border: "1px solid #B8C9E4", background: "#fff", color: "#244F91", fontSize: 12, fontWeight: 800, cursor: menuEditMode ? "pointer" : "not-allowed", opacity: menuEditMode ? 1 : .65 }}>Usar logo del menú</button>}
                      {ticket.logoUrl && <button type="button" disabled={!menuEditMode} onClick={() => updateTicket({ logoUrl: "" })} style={{ minHeight: 36, padding: "0 10px", borderRadius: 8, border: "1px solid #E7B5B0", background: "#FFF7F6", color: "#9F2D24", fontSize: 12, fontWeight: 800, cursor: menuEditMode ? "pointer" : "not-allowed", opacity: menuEditMode ? 1 : .65 }}>Quitar imagen</button>}
                    </div>
                  </div>
                </Field>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 7 }}>
                  {[
                    ["showPhone", "Mostrar teléfono"],
                    ["showAddress", "Mostrar dirección"],
                    ["showOrderNote", "Mostrar comentario"],
                  ].map(([key, label]) => <label key={key} style={{ minHeight: 42, display: "flex", alignItems: "center", gap: 8, padding: "7px 9px", border: "1px solid var(--color-border-tertiary)", borderRadius: 8, color: "var(--color-text-secondary)", fontSize: 12, cursor: menuEditMode ? "pointer" : "not-allowed" }}><input type="checkbox" checked={ticket[key] !== false} disabled={!menuEditMode} onChange={event => updateTicket({ [key]: event.target.checked })} />{label}</label>)}
                </div>
              </div>
              <div aria-label="Vista previa del ticket" style={{ width: "100%", maxWidth: 230, justifySelf: isMobile ? "center" : "end", padding: "12px", borderRadius: 9, background: "#fff", border: "1px dashed #95A7C6", color: "#111", fontFamily: "'Courier New', monospace", fontSize: 10.5, lineHeight: 1.35, boxShadow: "0 5px 16px rgba(36,50,77,.08)" }}>
                {ticketLogo && <img src={ticketLogo} alt="Logo del ticket" style={{ display: "block", width: "auto", maxWidth: "100%", maxHeight: 46, objectFit: "contain", margin: "0 auto 7px" }} />}
                <div style={{ textAlign: "center", fontWeight: 800, fontSize: 12 }}>{ticket.header || comercio?.nombre || "Comercio"}</div>
                <div style={{ textAlign: "center", color: "#555" }}>TICKET PEDIDO #0001</div>
                <div style={{ borderTop: "1px dashed #111", margin: "8px 0" }} />
                <div>Cliente: Nombre cliente</div>
                {ticket.showPhone !== false && <div style={{ color: "#555" }}>Tel: 11 5555-5555</div>}
                {ticket.showAddress !== false && <div style={{ color: "#555" }}>Dirección del pedido</div>}
                {ticket.showOrderNote !== false && <div style={{ color: "#555" }}>Comentario: sin cebolla</div>}
                <div style={{ borderTop: "1px dashed #111", margin: "8px 0" }} />
                <div style={{ display: "flex", justifyContent: "space-between" }}><b>Total</b><b>$ 12.000</b></div>
                <div style={{ marginTop: 9, textAlign: "center", color: "#444" }}>{ticket.footer}</div>
              </div>
            </div>
          </div>
        </AppCard>;
      })()}
    </div></div>}
      </main>
    </div>
    {isMobile && <nav className="merchant-mobile-nav" aria-label="Navegación principal del comercio">
      {[
        { id: "pedidos", label: "Pedidos", onClick: () => requestPanelNavigation({ tab: "pedidos" }), active: tab === "pedidos" },
        { id: "menu", label: "Menú", onClick: () => openConfigSection("menu"), active: tab === "edicion" && editTab === "menu" },
        canAccessMesas(comercio, session?.role)
          ? { id: "mesas", label: "Mesas", onClick: openMesasFromPanel, active: false }
          : { id: "reportes", label: "Reportes", onClick: () => requestPanelNavigation({ tab: "reportes" }), active: tab === "reportes" },
        { id: "more", label: "Más", onClick: () => setPanelMoreOpen(value => !value), active: panelMoreOpen || (canAccessMesas(comercio, session?.role) && tab === "reportes") || (tab === "edicion" && editTab !== "menu") },
      ].map(item => (
        <button
          key={item.id}
          ref={item.id === "more" ? mobileMoreTriggerRef : undefined}
          type="button"
          onClick={item.onClick}
          className={`merchant-mobile-nav__item${item.active ? " is-active" : ""}`}
          aria-current={item.active && item.id !== "more" ? "page" : undefined}
          aria-label={item.label}
          aria-haspopup={item.id === "more" ? "dialog" : undefined}
          aria-expanded={item.id === "more" ? panelMoreOpen : undefined}
          aria-controls={item.id === "more" && panelMoreOpen ? "merchant-mobile-more-sheet" : undefined}
          title={item.label}
        >
          <svg className="merchant-mobile-nav__icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            {item.id === "pedidos" && <><path d="M6 3.5h8A1.5 1.5 0 0 1 15.5 5v11a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 16V5A1.5 1.5 0 0 1 6 3.5Z"/><path d="M7.5 7h5m-5 3h5m-5 3h3"/></>}
            {item.id === "menu" && <><path d="M6 5h10M6 10h10M6 15h7"/><circle cx="3.5" cy="5" r=".6" fill="currentColor" stroke="none"/><circle cx="3.5" cy="10" r=".6" fill="currentColor" stroke="none"/><circle cx="3.5" cy="15" r=".6" fill="currentColor" stroke="none"/></>}
            {item.id === "mesas" && <><rect x="3" y="3" width="5" height="5" rx="1"/><rect x="12" y="3" width="5" height="5" rx="1"/><rect x="3" y="12" width="5" height="5" rx="1"/><rect x="12" y="12" width="5" height="5" rx="1"/></>}
            {item.id === "reportes" && <><path d="M3 16.5h14M5 14V9m5 5V4m5 10V7"/></>}
            {item.id === "more" && <><circle cx="4" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none"/></>}
          </svg>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>}
    {isMobile && panelMoreOpen && <div className="merchant-mobile-sheet-backdrop" onClick={() => setPanelMoreOpen(false)}>
      <section
        ref={mobileMoreRef}
        id="merchant-mobile-more-sheet"
        className="merchant-mobile-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="merchant-mobile-more-title"
        onPointerDown={event => event.stopPropagation()}
        onClick={event => event.stopPropagation()}
      >
        <div className="merchant-mobile-sheet__heading">
          <div><span>ATAJOS DEL COMERCIO</span><h2 id="merchant-mobile-more-title">Más opciones</h2></div>
          <button type="button" aria-label="Cerrar más opciones" onClick={() => setPanelMoreOpen(false)}>×</button>
        </div>
        <div className="merchant-mobile-sheet__group">
          <h3>Herramientas</h3>
          {canAccessMesas(comercio, session?.role) && <button type="button" className="merchant-mobile-sheet__action" onClick={() => { setPanelMoreOpen(false); requestPanelNavigation({ tab: "reportes" }); }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5m0 14h17M8 15v-4m5 4V7m5 8V9" /></svg></span><span><strong>Reportes</strong><small>Ventas y productos</small></span><b aria-hidden="true">›</b>
          </button>}
          <button type="button" className="merchant-mobile-sheet__action" disabled={!comercioMenuPublicUrl} onClick={() => { if (comercioMenuPublicUrl) window.open(comercioMenuPublicUrl, "_blank", "noopener,noreferrer"); setPanelMoreOpen(false); }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5" /></svg></span><span><strong>Ver menú online</strong><small>Abrir la vista de tus clientes</small></span><b aria-hidden="true">↗</b>
          </button>
          <button type="button" className="merchant-mobile-sheet__action" onClick={() => {
            if (!comercio?.slug) { notify("Este comercio no tiene slug para generar el QR.", "error"); return; }
            setPanelMoreOpen(false);
            setShowMenuQrModal(true);
          }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14h2m-7 4v3m5-3v3h2" /></svg></span><span><strong>QR del menú</strong><small>Compartir o imprimir el código</small></span><b aria-hidden="true">›</b>
          </button>
          <button type="button" className="merchant-mobile-sheet__action" onClick={() => { setPanelMoreOpen(false); openAuditLog(cid, false); }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5M12 7v5l3 2" /></svg></span><span><strong>Actividad y papelera</strong><small>Consultar cambios y recuperar pedidos</small></span><b aria-hidden="true">›</b>
          </button>
        </div>
        <div className="merchant-mobile-sheet__group">
          <h3>Tu cuenta</h3>
          <button type="button" className="merchant-mobile-sheet__action" onClick={() => { setPanelMoreOpen(false); openConfigurationHome(); }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1.8-1.1 1.9-1.3-.6a7 7 0 0 1-1.5.9l-.2 1.4h-2.2l-.2-1.4a7 7 0 0 1-1.5-.9l-1.3.6-1.1-1.9 1.1-.8a7 7 0 0 1 0-1.8l-1.1-.8 1.1-1.9 1.3.6a7 7 0 0 1 1.5-.9l.2-1.4h2.2l.2 1.4a7 7 0 0 1 1.5.9l1.3-.6 1.1 1.9-1.1.8a7 7 0 0 1 0 1.7Z" transform="translate(-2 -2)" /></svg></span><span><strong>Configuración</strong><small>Datos, entregas, pagos y equipo</small></span><b aria-hidden="true">›</b>
          </button>
          {session.role === "comercio" && <button type="button" className="merchant-mobile-sheet__action" onClick={() => { setPanelMoreOpen(false); openMerchantAccount(); }}>
            <span className="merchant-mobile-sheet__action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-13 5h4" /></svg></span><span><strong>Mi plan</strong><small>Suscripción y pagos</small></span><b aria-hidden="true">›</b>
          </button>}
          {session.role === "comercio" && <a className="merchant-mobile-sheet__action" href={getComercioSupportUrl(comercio, "consulta desde el panel")} target="_blank" rel="noreferrer" onClick={() => setPanelMoreOpen(false)}>
            <span className="merchant-mobile-sheet__action-icon is-whatsapp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a8.5 8.5 0 1 0-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 0 0 20 11.5Z"/><path d="M9 8.5c.3-.4.8-.4 1 0l.7 1.6c.1.3.1.5-.1.7l-.5.5c.4.8 1 1.4 1.9 1.8l.5-.5c.2-.2.5-.2.7-.1l1.6.7c.4.2.4.7 0 1-.5.6-1.2.8-2 .6-2.8-.7-4.8-2.7-5.5-5.5-.2-.7 0-1.4.7-1.8Z" /></svg></span><span><strong>Soporte por WhatsApp</strong><small>Contactar al equipo de PedidoSimple</small></span><b aria-hidden="true">↗</b>
          </a>}
        </div>
        <button type="button" className="merchant-mobile-sheet__logout" onClick={() => { setPanelMoreOpen(false); logout(); }}>Cerrar sesión</button>
      </section>
    </div>}
    {isMobile && mobileSettingsNavOpen && <div className="merchant-mobile-sheet-backdrop merchant-mobile-sheet-backdrop--settings" onClick={() => setMobileSettingsNavOpen(false)}>
      <section
        id="merchant-mobile-settings-sheet"
        className="merchant-mobile-sheet merchant-mobile-settings-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="merchant-mobile-settings-title"
        onPointerDown={event => event.stopPropagation()}
        onClick={event => event.stopPropagation()}
      >
        <div className="merchant-mobile-sheet__heading">
          <div><span>CONFIGURACIÓN</span><h2 id="merchant-mobile-settings-title">Cambiar sección</h2></div>
          <button type="button" aria-label="Cerrar secciones" onClick={() => { setMobileSettingsNavOpen(false); mobileSettingsNavTriggerRef.current?.focus(); }}>×</button>
        </div>
        <button type="button" className={`merchant-mobile-settings-home${editTab === "configuracion" ? " is-active" : ""}`} onClick={() => { setMobileSettingsNavOpen(false); openConfigurationHome(); }}>
          <strong>Resumen del comercio</strong><small>Ver el estado general de la configuración</small>
        </button>
        {configurationGroups.map(group => <div key={group.group} className="merchant-mobile-settings-group">
          <h3>{group.group}</h3>
          {group.sections.map(section => <button key={section.id} type="button" className={`merchant-mobile-settings-link${editTab === section.id ? " is-active" : ""}`} onClick={() => openConfigSection(section.id)}>
            <span><strong>{section.label}</strong><small>{section.detail}</small></span><b aria-hidden="true">›</b>
          </button>)}
        </div>)}
      </section>
    </div>}
  </div>);
}

