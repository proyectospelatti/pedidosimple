/**
 * Paleta de colores centralizada del proyecto
 * Reemplaza todos los hardcoded #hex con constantes reutilizables
 */

// ─── STATUS COLORS ───────────────────────────────────────────────────────────
export const STATUS = {
  // Verde - Entregado / Success / Completado
  success: {
    main: "#16A34A",
    light: "#10B981",
    lighter: "#1D9E75",
    bg: "#E8F5E9",
    border: "#BFE8D9",
    text: "#085041",
    darkText: "#0B5E52",
    teal: "#00796b",
    tealLight: "#e0f2f1",
  },

  // Rojo - Error / Rechazado / Peligro
  error: {
    main: "#E24B4A",
    urgent: "#E8390E",
    light: "#FF5B37",
    darkText: "#791F1F",
    text: "#A32D2D",
    lightText: "#B63A3A",
    bg: "#FCEBEB",
    border: "#F09595",
    lightBg: "#FFF4F4",
    lightBorder: "#E5A4A4",
  },

  // Naranja - Warning / Demora / Atención
  warning: {
    dark: "#C97B00",
    main: "#7A520D",
    light: "#D97706",
    lightText: "#8A6010",
    veryLight: "#92400E",
    bg: "#FFFBEA",
    border: "#E8C87A",
  },

  // Azul - Info / Información
  info: {
    main: "#3B82F6",
    dark: "#0C447C",
    light: "#0ea5e9",
    cyan: "#06b6d4",
    lighter: "#1D4ED8",
    default: "#174b8a",
    bg: "#EFF6FF",
    border: "#BFDBFE",
  },

  // Morado - Alternativo
  purple: {
    main: "#3C3489",
    bg: "#EEEDFE",
  },

  // Entregado timestamp
  delivered: "#10B981",

  // Cerrado / Inactivo
  closed: "#1D9E75",
};

// ─── BRAND COLORS ────────────────────────────────────────────────────────────
// Paleta de colores para comercios
export const BRAND_PALETTE = [
  { bg: "#E6F1FB", text: "#0C447C", name: "Azul" },
  { bg: "#E1F5EE", text: "#085041", name: "Verde" },
  { bg: "#EEEDFE", text: "#3C3489", name: "Morado" },
  { bg: "#FAEEDA", text: "#633806", name: "Naranja" },
  { bg: "#FAECE7", text: "#712B13", name: "Rosa Naranja" },
  { bg: "#FBEAF0", text: "#72243E", name: "Rosa" },
  { bg: "#FEF3C7", text: "#78350F", name: "Dorado" },
  { bg: "#E0F2FE", text: "#075985", name: "Celeste" },
  { bg: "#F0FDF4", text: "#14532D", name: "Menta" },
  { bg: "#FFF1F2", text: "#881337", name: "Rojo" },
  { bg: "#F5F3FF", text: "#4C1D95", name: "Violeta" },
  { bg: "#1E293B", text: "#F8FAFC", name: "Oscuro" },
];

// ─── MENU THEMES ─────────────────────────────────────────────────────────────
export const MENU_THEMES = {
  clasico: { id: "clasico", name: "Clásico", description: "Limpio y tradicional" },
  moderno: { id: "moderno", name: "Moderno", description: "Bordes suaves, sombras" },
  oscuro: { id: "oscuro", name: "Oscuro", description: "Fondo oscuro, elegante" },
  minimal: { id: "minimal", name: "Minimal", description: "Simple, sin decoración" },
  peso: { id: "peso", name: "Peso", description: "Azul intenso, celeste y blanco", previewBg: "#1E208C", previewText: "#FFFFFF" },
};

export const MENU_FONTS = [
  { id: "default", name: "Por defecto", family: "inherit" },
  { id: "serif", name: "Elegante", family: "Georgia, 'Times New Roman', serif" },
  { id: "rounded", name: "Redondeada", family: "'Nunito', 'Varela Round', system-ui, sans-serif" },
  { id: "modern", name: "Moderna", family: "'Inter', 'Segoe UI', system-ui, sans-serif" },
];

export const BANNER_STYLES = [
  { id: "completo", name: "Completo" },
  { id: "compacto", name: "Compacto" },
  { id: "sin_banner", name: "Sin banner" },
];

export const LOGO_SHAPES = [
  { id: "circular", name: "Circular", icon: "●" },
  { id: "cuadrado", name: "Cuadrado", icon: "■" },
];


// ─── SOCIAL & SERVICES ───────────────────────────────────────────────────────
export const SOCIAL = {
  whatsapp: "#25D366",
  maps: "#475569",
  paypal: "#0070BA", // Si se agrega
  mercadoPago: "#009EE3", // Si se agrega
};

// ─── STATES & ALERTS ─────────────────────────────────────────────────────────
export const ALERTS = {
  // Nuevo pedido (verde)
  newOrder: {
    bg: "#EAF3DE",
    border: "#97C459",
    text: "#27500A",
    dot: "#1D9E75",
  },

  // Cerrado (rojo)
  closed: {
    bg: "#FCEBEB",
    border: "#F09595",
    text: "#791F1F",
    dot: "#E24B4A",
  },

  // Aviso demora (naranja)
  delay: {
    color: "#7A520D",
    bg: "#FFFBEA",
    border: "#E8C87A",
    icon: "⚠️",
  },

  // Delivery suspendido (azul)
  deliverySuspended: {
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    icon: "🛵",
  },

  // Urgencia (naranja/rojo)
  urgent: {
    gradient: "linear-gradient(90deg, #E8390E, #FF5B37)",
    bg: "rgba(232,57,14,0.05)",
    border: "1.5px solid #E8390E",
    text: "#E8390E",
  },
};

// ─── BACKGROUND / NEUTRAL ────────────────────────────────────────────────────
export const NEUTRAL = {
  // Delivery/Maps button
  maps: "#475569",

  // Delivery screen theme
  deliveryBg: "#1a1a1a",
  deliveryText: "#f1f5f9",
  deliveryTextSecondary: "#94a3b8",
  deliveryTextTertiary: "#7d8da4",
  deliveryInputBg: "rgba(15,23,42,0.6)",
  deliveryInputBorder: "rgba(148,163,184,0.2)",

  // Light backgrounds
  light: "#f8fafc",
  lighter: "#f1f5f9",
  lightest: "#f8fafc",

  // Monospace/Debug
  debugBg: "#1a1a1a",
  debugText: "#00ff00",
  debugLabel: "#ffff00",
};

// ─── GRADIENTS ───────────────────────────────────────────────────────────────
export const GRADIENTS = {
  cyan: "linear-gradient(135deg,#0ea5e9,#06b6d4)",
  urgent: "linear-gradient(90deg, #E8390E, #FF5B37)",
  firePromo: "linear-gradient(90deg, #FF6B00, #E8390E)",
};

// ─── UTILITY FUNCTIONS ───────────────────────────────────────────────────────
/**
 * Obtener color de estado basado en tipo
 * @param {string} tipo - 'success', 'error', 'warning', 'info'
 * @returns {object} Objeto con main, bg, text, border
 */
export function getStatusColor(tipo) {
  return STATUS[tipo] || STATUS.info;
}

/**
 * Obtener color para un estado de pedido
 * @param {string} estado - 'pendiente', 'preparado', 'en_camino', 'entregado', 'rechazado'
 * @returns {object} Objeto con colores apropiados
 */
export function getPedidoStatusColor(estado) {
  const colors = {
    pendiente: STATUS.warning,
    preparado: STATUS.info,
    en_camino: STATUS.info,
    entregado: STATUS.success,
    rechazado: STATUS.error,
  };
  return colors[estado] || STATUS.info;
}

/**
 * Obtener color de pago
 * @param {string} metodo - 'Efectivo', 'Transferencia', 'Mercado Pago'
 * @returns {string} Código de color hex
 */
export function getPagoColor(metodo) {
  if (!metodo) return STATUS.warning.main;

  const lower = metodo.toLowerCase();
  if (lower.includes("efectivo")) return STATUS.warning.main;
  if (lower.includes("transferencia")) return STATUS.info.main;
  if (lower.includes("mercado")) return SOCIAL.mercadoPago || STATUS.info.main;

  return STATUS.warning.main;
}

export default {
  STATUS,
  BRAND_PALETTE,
  SOCIAL,
  ALERTS,
  NEUTRAL,
  GRADIENTS,
  getStatusColor,
  getPedidoStatusColor,
  getPagoColor,
};
