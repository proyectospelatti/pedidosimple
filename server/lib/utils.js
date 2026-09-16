import crypto from "node:crypto";

import { commerceLocation } from '../../src/lib/commerceTime.js';

export function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toLowerTrim(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function serializeJson(value, fallback) {
  return JSON.stringify(value ?? fallback);
}

export function parseJson(value, fallback) {
  if (value == null || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return fallback;
  }
}

function normalizeForzarAperturaModo(value, fallback = "ambos") {
  const key = String(value || "").trim().toLowerCase();
  if (key === "solo_retiro" || key === "solo_delivery" || key === "ambos") return key;
  return fallback;
}

function normalizeTicketAnchoMm(value, fallback = 80) {
  const parsed = Number(value);
  if (parsed === 58) return 58;
  if (parsed === 80) return 80;
  return Number(fallback) === 58 ? 58 : 80;
}

function normalizePedidoDemoradoUmbralMinutos(value, fallback = 45) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(24 * 60, parsed);
}

function normalizeCuponCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function normalizeCupones(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((cupon, index) => {
      const codigo = normalizeCuponCode(cupon?.codigo || cupon?.code);
      if (!codigo || seen.has(codigo)) return null;
      seen.add(codigo);
      const tipoRaw = normalizeText(cupon?.tipo || cupon?.type);
      const tipo = tipoRaw === "monto" || tipoRaw === "fijo" || tipoRaw === "fixed" ? "monto" : "porcentaje";
      const valor = Math.max(0, toNumber(cupon?.valor ?? cupon?.value, 0));
      const minimo = Math.max(0, toNumber(cupon?.minimo ?? cupon?.minimoCompra ?? cupon?.minPurchase, 0));
      if (valor <= 0) return null;
      return {
        id: toNumber(cupon?.id, index + 1) || index + 1,
        codigo,
        tipo,
        valor: tipo === "porcentaje" ? Math.min(100, valor) : valor,
        minimo,
        activo: cupon?.activo !== false && cupon?.on !== false,
        usoUnico: cupon?.usoUnico === true || cupon?.singleUse === true,
      };
    })
    .filter(Boolean);
}

function normalizePanelRoleValue(role) {
  const value = String(role || "").trim().toLowerCase();
  if (value === "delivery") return "delivery";
  if (value === "comercio") return "comercio";
  if (value === "mozo") return "mozo";
  if (value === "superadmin") return "superadmin";
  return null;
}

export function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text || "")).digest("hex");
}

export function randomHex(bytes = 16) {
  return crypto.randomBytes(bytes).toString("hex");
}

const EMPTY_TRANSFERENCIA_INFO = {
  titular: "",
  alias: "",
  cbu: "",
  cuit: "",
  whatsappComprobante: "",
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

export function normalizeComercioContacto(contacto) {
  const base = contacto || {};
  const transferencia = base.transferencia || {};
  const recargoTransferencia = Number(transferencia.recargoPorcentaje || 0);
  return {
    ...commerceLocation(base),
    moneda: String(base.moneda || "").trim(),
    instagram: String(base.instagram || ""),
    telefono: String(base.telefono || ""),
    direccion: String(base.direccion || "").trim(),
    banner: String(base.banner || ""),
    logoUrl: String(base.logoUrl || "").trim(),
    logoForma: String(base.logoForma || "").trim().toLowerCase() === "cuadrado" ? "cuadrado" : "circular",
    horarios: Array.isArray(base.horarios) ? base.horarios : [],
    cierreTemporalNota: String(base.cierreTemporalNota || "").trim(),
    transferencia: {
      titular: String(transferencia.titular || EMPTY_TRANSFERENCIA_INFO.titular).trim(),
      alias: String(transferencia.alias || EMPTY_TRANSFERENCIA_INFO.alias).trim(),
      cbu: String(transferencia.cbu || EMPTY_TRANSFERENCIA_INFO.cbu).trim(),
      cuit: String(transferencia.cuit || EMPTY_TRANSFERENCIA_INFO.cuit).trim(),
      whatsappComprobante: String(transferencia.whatsappComprobante || EMPTY_TRANSFERENCIA_INFO.whatsappComprobante).trim(),
      recargoPorcentaje: Number.isFinite(recargoTransferencia) ? Math.min(100, Math.max(0, Math.round(recargoTransferencia * 100) / 100)) : 0,
    },
    ticket: normalizeTicketSettings(base.ticket),
    menuCategorias: Array.isArray(base.menuCategorias) ? base.menuCategorias : [],
    cupones: normalizeCupones(base.cupones),
    mesasHabilitadas: base.mesasHabilitadas !== false,
    tiempoCancelacion: typeof base.tiempoCancelacion === "number" ? base.tiempoCancelacion : 0,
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

export function mapComercioDbRowToModel(row) {
  const contacto = parseJson(row.contacto_json, {});
  const ticketAnchoMm = normalizeTicketAnchoMm(
    row.ticket_ancho_mm ?? contacto?.ticketAnchoMm ?? contacto?.ticketWidthMm ?? 80,
    80,
  );
  const tiempoCancelacion = row.tiempo_cancelacion ?? contacto?.tiempoCancelacion ?? 0;
  const forzarAperturaModo = normalizeForzarAperturaModo(
    contacto?.forzarAperturaModo,
    contacto?.forzarAperturaSoloRetiro ? "solo_retiro" : "ambos",
  );
  const pedidoDemoradoHabilitado = contacto?.pedidoDemoradoHabilitado === true;
  const pedidoDemoradoUmbralMinutos = normalizePedidoDemoradoUmbralMinutos(contacto?.pedidoDemoradoUmbralMinutos, 45);
  return {
    id: toNumber(row.id),
    nombre: row.nombre,
    siglas: row.siglas,
    slug: row.slug,
    color: row.color,
    textColor: row.text_color,
    activo: Boolean(row.activo),
    descripcion: row.descripcion || "",
    contacto: normalizeComercioContacto({
      ...contacto,
      tiempoCancelacion: typeof tiempoCancelacion === "number" ? tiempoCancelacion : 0,
    }),
    menu: parseJson(row.menu_json, []),
    envios: parseJson(row.envios_json, []),
    pagos: parseJson(row.pagos_json, []),
    mesasHabilitadas: contacto?.mesasHabilitadas !== false,
    mitadItemRequerido: Boolean(row.mitad_item_requerido ?? contacto?.mitadItemRequerido ?? contacto?.mitadPizzaRequerida),
    forzarCierre: Boolean(row.forzar_cierre ?? contacto?.forzarCierre),
    forzarApertura: Boolean(contacto?.forzarApertura),
    forzarAperturaModo,
    forzarAperturaSoloRetiro: forzarAperturaModo === "solo_retiro",
    avisoDemora: Boolean(contacto?.avisoDemora),
    deliverySuspendido: Boolean(contacto?.deliverySuspendido),
    pedidoDemoradoHabilitado,
    pedidoDemoradoUmbralMinutos,
    softDeleted: Boolean(row.soft_deleted ?? contacto?._deleted),
    softDeletedAt: row.soft_deleted_at ?? contacto?._deletedAt ?? null,
    menuTema: row.menu_tema || "clasico",
    menuFuente: row.menu_fuente || "default",
    bannerEstilo: row.banner_estilo || "completo",
    logoForma: String(row.logo_forma || contacto?.logoForma || "").trim().toLowerCase() === "cuadrado" ? "cuadrado" : "circular",
    logoUrl: (() => {
      const raw = String(row.logo_url || "").trim();
      const fromContacto = String(contacto?.logoUrl || "").trim();
      if (fromContacto && (!raw || fromContacto.length > raw.length)) return fromContacto;
      return raw || fromContacto || null;
    })(),
    colorPrimario: row.color_primario || null,
    colorTexto: row.color_texto || null,
    colorFondo: row.color_fondo || null,
    colorCard: row.color_card || null,
    colorTextoGeneral: row.color_texto_general || null,
    colorBordeBtn: row.color_borde_btn || null,
    subscriptionStatus: row.subscription_status || "active",
    trialEndsAt: row.trial_ends_at ? new Date(row.trial_ends_at).toISOString() : null,
    paidUntil: row.paid_until ? new Date(row.paid_until).toISOString() : null,
    planId: row.plan_id || "pedidos",
    billingAmount: Number(row.billing_amount || 0),
    billingCurrency: row.billing_currency || "ARS",
    subscriptionNotes: row.subscription_notes || "",
    ticketAnchoMm,
  };
}

export function mapComercioModelToDbRow(comercio) {
  const contacto = normalizeComercioContacto(comercio.contacto);
  const ticketAnchoMm = normalizeTicketAnchoMm(
    comercio?.ticketAnchoMm ?? comercio?.ticketWidthMm ?? comercio?.contacto?.ticketAnchoMm ?? comercio?.contacto?.ticketWidthMm ?? 80,
    80,
  );
  const forzarAperturaModo = normalizeForzarAperturaModo(
    comercio?.forzarAperturaModo,
    comercio?.forzarAperturaSoloRetiro ? "solo_retiro" : "ambos",
  );
  const pedidoDemoradoHabilitado = Boolean(
    comercio?.pedidoDemoradoHabilitado ?? contacto?.pedidoDemoradoHabilitado,
  );
  const pedidoDemoradoUmbralMinutos = normalizePedidoDemoradoUmbralMinutos(
    comercio?.pedidoDemoradoUmbralMinutos ?? contacto?.pedidoDemoradoUmbralMinutos,
    45,
  );
  return {
    id: Number(comercio.id),
    nombre: String(comercio.nombre || ""),
    siglas: String(comercio.siglas || ""),
    slug: String(comercio.slug || ""),
    color: String(comercio.color || "#E6F1FB"),
    text_color: String(comercio.textColor || "#0C447C"),
    activo: comercio.activo !== false ? 1 : 0,
    descripcion: String(comercio.descripcion || ""),
    soft_deleted: Boolean(comercio.softDeleted ?? contacto?._deleted) ? 1 : 0,
    soft_deleted_at: comercio.softDeletedAt ?? contacto?._deletedAt ?? null,
    mitad_item_requerido: Boolean(comercio.mitadItemRequerido) ? 1 : 0,
    forzar_cierre: Boolean(comercio.forzarCierre) ? 1 : 0,
    tiempo_cancelacion: typeof comercio.contacto?.tiempoCancelacion === "number" ? comercio.contacto.tiempoCancelacion : 0,
    contacto_json: serializeJson({
      ...contacto,
      pedidoDemoradoHabilitado,
      pedidoDemoradoUmbralMinutos,
      ...(comercio.mesasHabilitadas === false ? { mesasHabilitadas: false } : { mesasHabilitadas: true }),
      ...(comercio.mitadItemRequerido ? { mitadItemRequerido: true } : {}),
      ...(comercio.forzarCierre ? { forzarCierre: true } : {}),
      ...(String(comercio.cierreTemporalNota || contacto.cierreTemporalNota || "").trim()
        ? { cierreTemporalNota: String(comercio.cierreTemporalNota || contacto.cierreTemporalNota || "").trim() }
        : {}),
      ...(comercio.forzarApertura ? { forzarApertura: true } : {}),
      ...(comercio.forzarApertura ? { forzarAperturaModo } : {}),
      ...(forzarAperturaModo === "solo_retiro" ? { forzarAperturaSoloRetiro: true } : {}),
      ...(comercio.avisoDemora ? { avisoDemora: true } : {}),
      ...(comercio.deliverySuspendido ? { deliverySuspendido: true } : {}),
      logoForma: (comercio.logoForma || contacto.logoForma) === "cuadrado" ? "cuadrado" : "circular",
      ticketAnchoMm,
    }, {}),
    menu_json: serializeJson(comercio.menu || [], []),
    envios_json: serializeJson(comercio.envios || [], []),
    pagos_json: serializeJson(comercio.pagos || [], []),
    menu_tema: comercio.menuTema || "clasico",
    menu_fuente: comercio.menuFuente || "default",
    banner_estilo: comercio.bannerEstilo || "completo",
    logo_url: (() => {
      const raw = String(comercio?.logoUrl || "").trim();
      const fromContacto = String(contacto?.logoUrl || "").trim();
      if (fromContacto && (!raw || fromContacto.length > raw.length)) return fromContacto;
      return raw || fromContacto || null;
    })(),
    color_primario: comercio.colorPrimario || null,
    color_texto: comercio.colorTexto || null,
    color_fondo: comercio.colorFondo || null,
    color_card: comercio.colorCard || null,
    color_texto_general: comercio.colorTextoGeneral || null,
    color_borde_btn: comercio.colorBordeBtn || null,
  };
}

export function mapPedidoDbRowToModel(row) {
  const clienteRaw = parseJson(row.cliente_json, {});
  const calificacionRaw = Math.floor(toNumber(
    row?.calificacion ?? clienteRaw?._pedidoCalificacion ?? clienteRaw?.calificacion,
    0,
  ));
  const calificacion = calificacionRaw >= 1 && calificacionRaw <= 5 ? calificacionRaw : null;
  const calificacionAtIso = (() => {
    const raw = row?.calificacion_at ?? clienteRaw?._pedidoCalificacionAt ?? clienteRaw?.calificacionAt ?? null;
    if (!raw) return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  })();
  const motivoRechazoCodigo = String(
    row?.motivo_rechazo_codigo
    ?? clienteRaw?._motivoRechazoCodigo
    ?? clienteRaw?.motivoRechazoCodigo
    ?? "",
  ).trim();
  const motivoRechazoTexto = String(
    row?.motivo_rechazo_texto
    ?? clienteRaw?._motivoRechazoTexto
    ?? clienteRaw?.motivoRechazoTexto
    ?? "",
  ).trim();
  const motivoRechazoAtIso = (() => {
    const raw = row?.motivo_rechazo_at ?? clienteRaw?._motivoRechazoAt ?? clienteRaw?.motivoRechazoAt ?? null;
    if (!raw) return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  })();
  const cliente = { ...(clienteRaw || {}) };
  const esPedidoManual = row?.es_pedido_manual != null
    ? Boolean(row.es_pedido_manual)
    : clienteRaw?._esPedidoManual === true;
  const origenPedido = String(row?.origen_pedido ?? clienteRaw?._origenPedido ?? "").trim();
  delete cliente._pedidoCalificacion;
  delete cliente._pedidoCalificacionAt;
  delete cliente._motivoRechazoCodigo;
  delete cliente._motivoRechazoTexto;
  delete cliente._motivoRechazoAt;
  delete cliente._esPedidoManual;
  delete cliente._origenPedido;
  const notasInternasRaw = parseJson(row.notas_internas, null);
  const notasInternas = Array.isArray(notasInternasRaw)
    ? notasInternasRaw
    : (typeof notasInternasRaw === "string" && String(notasInternasRaw).trim()
      ? [{ id: "legacy-1", texto: String(notasInternasRaw).trim(), creadoAt: row.nota_interna_at ? new Date(row.nota_interna_at).toISOString() : new Date().toISOString() }]
      : null);
  return {
    id: toNumber(row.id),
    comercioId: toNumber(row.comercio_id),
    estado: row.estado,
    hora: row.hora ? new Date(row.hora).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    cliente,
    items: parseJson(row.items_json, []),
    envio: parseJson(row.envio_json, {}),
    pago: parseJson(row.pago_json, {}),
    total: toNumber(row.total, 0),
    rechazado: Boolean(row.rechazado),
    urgente: Boolean(row.urgente),
    deliveryAt: row.delivery_at ? new Date(row.delivery_at).toISOString() : null,
    deliveryUserId: row.delivery_user_id || null,
    trackingToken: String(row.tracking_token || "").trim() || null,
    ...(esPedidoManual ? { esPedidoManual: true } : {}),
    ...(origenPedido ? { origenPedido } : {}),
    ...(calificacion != null ? { calificacion } : {}),
    ...(calificacionAtIso ? { calificacionAt: calificacionAtIso } : {}),
    ...(motivoRechazoCodigo ? { motivoRechazoCodigo } : {}),
    ...(motivoRechazoTexto ? { motivoRechazoTexto } : {}),
    ...(motivoRechazoAtIso ? { motivoRechazoAt: motivoRechazoAtIso } : {}),
    notasInternas,
    notaInterna: row.nota_interna || null,
    notaInternaAt: row.nota_interna_at ? new Date(row.nota_interna_at).toISOString() : null,
  };
}

export function mapPedidoModelToDbRow(pedido) {
  const clientePayload = { ...(pedido?.cliente || {}) };
  const calificacionRaw = Math.floor(toNumber(
    pedido?.calificacion ?? clientePayload?._pedidoCalificacion ?? clientePayload?.calificacion,
    0,
  ));
  const calificacion = calificacionRaw >= 1 && calificacionRaw <= 5 ? calificacionRaw : null;
  const calificacionAtRaw = pedido?.calificacionAt ?? clientePayload?._pedidoCalificacionAt ?? clientePayload?.calificacionAt ?? null;
  const calificacionAt = (() => {
    if (calificacion == null || !calificacionAtRaw) return null;
    const parsed = new Date(calificacionAtRaw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  })();
  const motivoRechazoCodigo = String(
    pedido?.motivoRechazoCodigo
    ?? clientePayload?._motivoRechazoCodigo
    ?? clientePayload?.motivoRechazoCodigo
    ?? "",
  ).trim();
  const motivoRechazoTexto = String(
    pedido?.motivoRechazoTexto
    ?? clientePayload?._motivoRechazoTexto
    ?? clientePayload?.motivoRechazoTexto
    ?? "",
  ).trim();
  const motivoRechazoAtRaw = (
    pedido?.motivoRechazoAt
    ?? clientePayload?._motivoRechazoAt
    ?? clientePayload?.motivoRechazoAt
    ?? null
  );
  const motivoRechazoAt = (() => {
    if (!motivoRechazoTexto || !motivoRechazoAtRaw) return null;
    const parsed = new Date(motivoRechazoAtRaw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  })();
  if (calificacion == null) {
    delete clientePayload._pedidoCalificacion;
    delete clientePayload._pedidoCalificacionAt;
  } else {
    clientePayload._pedidoCalificacion = calificacion;
    clientePayload._pedidoCalificacionAt = calificacionAt || new Date().toISOString();
  }
  if (!motivoRechazoTexto) {
    delete clientePayload._motivoRechazoCodigo;
    delete clientePayload._motivoRechazoTexto;
    delete clientePayload._motivoRechazoAt;
  } else {
    clientePayload._motivoRechazoCodigo = motivoRechazoCodigo || "otro";
    clientePayload._motivoRechazoTexto = motivoRechazoTexto;
    clientePayload._motivoRechazoAt = motivoRechazoAt || new Date().toISOString();
  }
  if (pedido?.esPedidoManual === true) {
    clientePayload._esPedidoManual = true;
  } else {
    delete clientePayload._esPedidoManual;
  }
  const origenPedido = String(pedido?.origenPedido ?? clientePayload?._origenPedido ?? "").trim();
  if (origenPedido) {
    clientePayload._origenPedido = origenPedido;
  } else {
    delete clientePayload._origenPedido;
  }
  const notasInternasRaw = Array.isArray(pedido?.notasInternas) ? pedido.notasInternas : null;
  const notasInternas = notasInternasRaw && notasInternasRaw.length > 0
    ? serializeJson(notasInternasRaw, [])
    : null;
  return {
    id: Number(pedido.id),
    comercio_id: Number(pedido.comercioId),
    estado: String(pedido.estado || "pendiente"),
    hora: pedido.hora || pedido.createdAt || new Date().toISOString(),
    cliente_json: serializeJson(clientePayload, {}),
    items_json: serializeJson(pedido.items || [], []),
    envio_json: serializeJson(pedido.envio || {}, {}),
    pago_json: serializeJson(pedido.pago || {}, {}),
    total: toNumber(pedido.total, 0),
    rechazado: pedido.rechazado ? 1 : 0,
    urgente: pedido.urgente ? 1 : 0,
    delivery_at: pedido.deliveryAt || null,
    delivery_user_id: pedido.deliveryUserId || null,
    tracking_token: String(pedido.trackingToken || "").trim() || null,
    created_at: pedido.createdAt || pedido.hora || new Date().toISOString(),
    updated_at: pedido.updatedAt || null,
    notas_internas: notasInternas,
    nota_interna: pedido.notaInterna || null,
    nota_interna_at: pedido.notaInternaAt || null,
  };
}

export function mapPanelUserDbRowToModel(row) {
  const role = normalizePanelRoleValue(row.role) || "superadmin";
  return {
    id: row.user_id,
    role,
    comercioId: row.comercio_id != null ? toNumber(row.comercio_id, null) : null,
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== 0,
  };
}

export function mapPanelUserModelToDbRow(user) {
  const role = normalizePanelRoleValue(user.role) || "superadmin";
  const comercioId = (role === "comercio" || role === "delivery" || role === "mozo")
    ? toNumber(user.comercioId ?? user.id, null)
    : null;
  return {
    user_id: role === "comercio" ? `comercio:${comercioId}` : String(user.id ?? "sa"),
    role,
    comercio_id: comercioId,
    nombre: String(user.nombre || ""),
    usuario: String(user.usuario || "").trim().toLowerCase(),
    password_hash: String(user.passwordHash || ""),
    password_salt: String(user.passwordSalt || ""),
    activo: user.activo !== false ? 1 : 0,
  };
}

export function mapDeliveryUserDbRowToModel(row) {
  return {
    id: `du:${row.id}`,
    role: "delivery",
    comercioId: toNumber(row.comercio_id),
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== 0,
  };
}

export function mapDeliveryUserModelToDbRow(user) {
  const rawId = String(user.id || "");
  const numericId = rawId.startsWith("du:") ? parseInt(rawId.slice(3), 10) : null;
  return {
    id: Number.isFinite(numericId) ? numericId : null,
    comercio_id: toNumber(user.comercioId),
    nombre: String(user.nombre || ""),
    usuario: String(user.usuario || "").trim().toLowerCase(),
    password_hash: String(user.passwordHash || ""),
    password_salt: String(user.passwordSalt || ""),
    activo: user.activo !== false ? 1 : 0,
  };
}

export function mapMozoUserDbRowToModel(row) {
  return {
    id: `mz:${row.id}`,
    role: "mozo",
    comercioId: toNumber(row.comercio_id),
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== 0,
    permisosMesas: parseJson(row.permissions_json, { cobrar: true, descuentos: false, cancelar: false }),
  };
}

export function mapMozoUserModelToDbRow(user) {
  const rawId = String(user.id || "");
  const numericId = rawId.startsWith("mz:") ? parseInt(rawId.slice(3), 10) : null;
  return {
    id: Number.isFinite(numericId) ? numericId : null,
    comercio_id: toNumber(user.comercioId),
    nombre: String(user.nombre || ""),
    usuario: String(user.usuario || "").trim().toLowerCase(),
    password_hash: String(user.passwordHash || ""),
    password_salt: String(user.passwordSalt || ""),
    activo: user.activo !== false ? 1 : 0,
    permissions_json: serializeJson(user.permisosMesas || { cobrar: true, descuentos: false, cancelar: false }),
  };
}

export function normalizeBaseUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (!/^https?:\/\//i.test(raw)) return "";
  return raw.replace(/\/+$/, "");
}

export function isMercadoPagoMethod(value) {
  return normalizeText(value) === "mercado pago";
}

export function normalizePaymentState(status) {
  const value = String(status || "").toLowerCase().trim();
  if (value === "approved") return "acreditado";
  if (["rejected", "cancelled", "refunded", "charged_back"].includes(value)) return "rechazado";
  return "pendiente_acreditacion";
}

export function formatMoney(value) {
  return `$ ${toNumber(value, 0).toLocaleString("es-AR")}`;
}

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function renderCommerceMenuHtml({ templateHtml, comercio, origin = "https://pedidosimple.online", slug }) {
  const nombre = comercio?.nombre ? String(comercio.nombre).trim() : "Comercio";
  const pageTitle = `Menú online de ${nombre}`;
  const rawDesc = String(comercio?.descripcion || "").trim();
  const description = rawDesc || `Menú online de ${nombre}. Hacé tu pedido online por WhatsApp o en la app.`;
  const cleanOrigin = normalizeBaseUrl(origin) || "https://pedidosimple.online";
  const cleanSlug = encodeURIComponent(String(slug || comercio?.slug || "").trim());
  const canonicalUrl = `${cleanOrigin}/menu/${cleanSlug}`;
  const imageUrl = `${cleanOrigin}/api/public/comercios/${cleanSlug}/og-image.png`;

  let html = String(templateHtml || "");

  // Title tag
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`);

  // OpenGraph & Twitter title
  html = html.replace(/(<meta\s+property=["']og:title["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(pageTitle)}$2`);
  html = html.replace(/(<meta\s+name=["']twitter:title["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(pageTitle)}$2`);

  // Description
  html = html.replace(/(<meta\s+name=["']description["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(description)}$2`);
  html = html.replace(/(<meta\s+property=["']og:description["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(description)}$2`);
  html = html.replace(/(<meta\s+name=["']twitter:description["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(description)}$2`);

  // Image tags (WhatsApp & social networks compatibility)
  html = html.replace(/(<meta\s+property=["']og:image["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${imageUrl}$2`);
  html = html.replace(/(<meta\s+name=["']twitter:image["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${imageUrl}$2`);
  html = html.replace(/(<meta\s+property=["']og:image:alt["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1Logo de ${escapeHtml(nombre)}$2`);
  html = html.replace(/(<meta\s+name=["']twitter:image:alt["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1Logo de ${escapeHtml(nombre)}$2`);

  // OpenGraph image secure_url, dimensions and type (required by WhatsApp for reliable rich previews)
  if (/<meta\s+property=["']og:image:secure_url["']/i.test(html)) {
    html = html.replace(/(<meta\s+property=["']og:image:secure_url["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${imageUrl}$2`);
  } else {
    html = html.replace(/(<meta\s+property=["']og:image["'][^>]*\/?>)/i, `$1\n    <meta property="og:image:secure_url" content="${imageUrl}" />`);
  }

  if (/<meta\s+property=["']og:image:type["']/i.test(html)) {
    html = html.replace(/(<meta\s+property=["']og:image:type["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1image/png$2`);
  } else {
    html = html.replace(/(<meta\s+property=["']og:image["'][^>]*\/?>)/i, `$1\n    <meta property="og:image:type" content="image/png" />`);
  }

  if (/<meta\s+property=["']og:image:width["']/i.test(html)) {
    html = html.replace(/(<meta\s+property=["']og:image:width["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1400$2`);
  } else {
    html = html.replace(/(<meta\s+property=["']og:image["'][^>]*\/?>)/i, `$1\n    <meta property="og:image:width" content="400" />`);
  }

  if (/<meta\s+property=["']og:image:height["']/i.test(html)) {
    html = html.replace(/(<meta\s+property=["']og:image:height["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1400$2`);
  } else {
    html = html.replace(/(<meta\s+property=["']og:image["'][^>]*\/?>)/i, `$1\n    <meta property="og:image:height" content="400" />`);
  }

  // Canonical & og:url & og:site_name
  html = html.replace(/(<link\s+rel=["']canonical["']\s+href=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${canonicalUrl}$2`);
  html = html.replace(/(<meta\s+property=["']og:url["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${canonicalUrl}$2`);
  html = html.replace(/(<meta\s+property=["']og:site_name["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1${escapeHtml(nombre)}$2`);

  // Robots meta
  html = html.replace(/(<meta\s+name=["']robots["']\s+content=["'])[\s\S]*?(["']\s*\/?>)/i, `$1index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1$2`);

  // Structured Data JSON-LD
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "name": nombre,
    "description": description,
    "url": canonicalUrl,
    "image": imageUrl,
  };
  html = html.replace(
    /(<script\s+id=["']pedidosimple-structured-data["'][^>]*>)[\s\S]*?(<\/script>)/i,
    `$1${JSON.stringify(structuredData).replace(/</g, "\\u003c")}$2`
  );

  return html;
}

