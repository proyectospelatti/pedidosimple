import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";
import { createScopedSupabaseClient, isSupabaseConfigured, supabase } from "./supabaseClient";

// panel_users is enabled by default and only disabled explicitly with
// VITE_USE_PANEL_USERS=false. If the table/schema is missing, we disable it
// at runtime after the first detectable error.
let panelUsersUnavailable = String(import.meta.env.VITE_USE_PANEL_USERS || "").toLowerCase() === "false";
let deliveryUsersUnavailable = false;
let mozoUsersUnavailable = false;
let panelRequestAuth = null;
let publicTrackingPedidoId = null;

function normalizePanelAuth(auth) {
  const usuario = String(auth?.usuario || "").trim().toLowerCase();
  const password = String(auth?.password || "");
  if (!usuario || !password) return null;
  return { usuario, password };
}

export function setPanelRequestAuth(auth) {
  panelRequestAuth = normalizePanelAuth(auth);
}

export function setPublicTrackingPedidoId(pedidoId) {
  const next = String(pedidoId || "").trim();
  publicTrackingPedidoId = next || null;
}

function getScopedHeaders(extraHeaders = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (panelRequestAuth?.usuario && panelRequestAuth?.password) {
    headers["x-panel-user"] = panelRequestAuth.usuario;
    headers["x-panel-password"] = panelRequestAuth.password;
  }
  if (!panelRequestAuth && publicTrackingPedidoId) {
    headers["x-tracking-pedido-token"] = publicTrackingPedidoId;
  }
  return headers;
}

function getDbClient(extraHeaders = {}) {
  if (!isSupabaseConfigured) return null;
  const headers = getScopedHeaders(extraHeaders);
  if (Object.keys(headers).length === 0) return supabase;
  return createScopedSupabaseClient(headers);
}

function getHttpHeaders(extraHeaders = {}) {
  return getScopedHeaders(extraHeaders);
}

async function requestDbHttp(path, options = {}) {
  return apiRequest(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...getHttpHeaders(options.headers || {}),
    },
  });
}

function isPanelUsersMissingError(error) {
  const msg = String(error?.message || "");
  return msg.includes("public.panel_users") && msg.includes("schema cache");
}

function isDeliveryUsersMissingError(error) {
  const msg = String(error?.message || "");
  return (msg.includes("public.delivery_users") && msg.includes("schema cache")) ||
    msg.includes("relation \"public.delivery_users\" does not exist");
}

function isMozoUsersMissingError(error) {
  const msg = String(error?.message || "");
  return (msg.includes("public.mozo_users") && msg.includes("schema cache")) ||
    msg.includes("relation \"public.mozo_users\" does not exist");
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

const EMPTY_TRANSFERENCIA_INFO = {
  titular: "",
  alias: "",
  cbu: "",
  cuit: "",
  whatsappComprobante: "",
};

function normalizeComercioContacto(contacto) {
  const base = contacto || {};
  const transferencia = base.transferencia || {};
  return {
    instagram: String(base.instagram || ""),
    telefono: String(base.telefono || ""),
    direccion: String(base.direccion || "").trim(),
    banner: String(base.banner || ""),
    horarios: Array.isArray(base.horarios) ? base.horarios : [],
    transferencia: {
      titular: String(transferencia.titular || EMPTY_TRANSFERENCIA_INFO.titular).trim(),
      alias: String(transferencia.alias || EMPTY_TRANSFERENCIA_INFO.alias).trim(),
      cbu: String(transferencia.cbu || EMPTY_TRANSFERENCIA_INFO.cbu).trim(),
      cuit: String(transferencia.cuit || EMPTY_TRANSFERENCIA_INFO.cuit).trim(),
      whatsappComprobante: String(transferencia.whatsappComprobante || EMPTY_TRANSFERENCIA_INFO.whatsappComprobante).trim(),
    },
    menuCategorias: Array.isArray(base.menuCategorias) ? base.menuCategorias : [],
    mesasHabilitadas: base.mesasHabilitadas !== false,
    tiempoCancelacion: typeof base.tiempoCancelacion === "number" ? base.tiempoCancelacion : 0,
    ...(base._deleted ? { _deleted: true } : {}),
    ...(base._deletedAt ? { _deletedAt: base._deletedAt } : {}),
    ...(base.adminAuth ? { adminAuth: base.adminAuth } : {}),
  };
}

function mapComercioRowToModel(row) {
  // Columnas propias tienen prioridad; caen a JSONB como fallback para DBs viejas sin migrar
  const tiempoCancelacion = row.tiempo_cancelacion ?? row.contacto?.tiempoCancelacion ?? 0;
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
      ...row.contacto,
      tiempoCancelacion: typeof tiempoCancelacion === "number" ? tiempoCancelacion : 0,
    }),
    menu: row.menu || [],
    envios: row.envios || [],
    pagos: row.pagos || [],
    mesasHabilitadas: row.contacto?.mesasHabilitadas !== false,
    mitadItemRequerido: Boolean(row.mitad_item_requerido ?? row.contacto?.mitadItemRequerido ?? row.contacto?.mitadPizzaRequerida),
    forzarCierre: Boolean(row.forzar_cierre ?? row.contacto?.forzarCierre),
    avisoDemora: Boolean(row.contacto?.avisoDemora),
    deliverySuspendido: Boolean(row.contacto?.deliverySuspendido),
    softDeleted: Boolean(row.soft_deleted ?? row.contacto?._deleted),
    softDeletedAt: row.soft_deleted_at ?? row.contacto?._deletedAt ?? null,
    // Personalización del menú
    menuTema: row.menu_tema || "clasico",
    menuFuente: row.menu_fuente || "default",
    bannerEstilo: row.banner_estilo || "completo",
    logoUrl: row.logo_url || null,
    colorPrimario: row.color_primario || null,
    colorTexto: row.color_texto || null,
    colorFondo: row.color_fondo || null,
    colorCard: row.color_card || null,
    colorTextoGeneral: row.color_texto_general || null,
    colorBordeBtn: row.color_borde_btn || null,
  };
}

function mapComercioModelToRow(comercio) {
  return {
    id: comercio.id,
    nombre: comercio.nombre,
    siglas: comercio.siglas,
    slug: comercio.slug,
    color: comercio.color,
    text_color: comercio.textColor,
    activo: comercio.activo,
    descripcion: comercio.descripcion || "",
    // columnas propias (dual-write: también se mantienen en contacto como fallback)
    soft_deleted: Boolean(comercio.softDeleted ?? comercio.contacto?._deleted),
    soft_deleted_at: comercio.softDeletedAt ?? comercio.contacto?._deletedAt ?? null,
    mitad_item_requerido: Boolean(comercio.mitadItemRequerido),
    forzar_cierre: Boolean(comercio.forzarCierre),
    tiempo_cancelacion: typeof comercio.contacto?.tiempoCancelacion === "number" ? comercio.contacto.tiempoCancelacion : 0,
    contacto: {
      ...normalizeComercioContacto(comercio.contacto),
      ...(comercio.mesasHabilitadas === false ? { mesasHabilitadas: false } : { mesasHabilitadas: true }),
      ...(comercio.mitadItemRequerido ? { mitadItemRequerido: true } : {}),
      ...(comercio.forzarCierre ? { forzarCierre: true } : {}),
      ...(comercio.avisoDemora ? { avisoDemora: true } : {}),
      ...(comercio.deliverySuspendido ? { deliverySuspendido: true } : {}),
    },
    menu: comercio.menu || [],
    envios: comercio.envios || [],
    pagos: comercio.pagos || [],
    // Personalización del menú
    menu_tema: comercio.menuTema || "clasico",
    menu_fuente: comercio.menuFuente || "default",
    banner_estilo: comercio.bannerEstilo || "completo",
    logo_url: comercio.logoUrl || null,
    color_primario: comercio.colorPrimario || null,
    color_texto: comercio.colorTexto || null,
    color_fondo: comercio.colorFondo || null,
    color_card: comercio.colorCard || null,
    color_texto_general: comercio.colorTextoGeneral || null,
    color_borde_btn: comercio.colorBordeBtn || null,
  };
}

function mapPedidoRowToModel(row) {
  return {
    id: toNumber(row.id),
    comercioId: toNumber(row.comercio_id),
    estado: row.estado,
    hora: row.hora,
    createdAt: row.created_at || row.hora || null,
    updatedAt: row.updated_at || null,
    cliente: row.cliente || {},
    items: row.items || [],
    envio: row.envio || {},
    pago: row.pago,
    total: row.total,
    rechazado: Boolean(row.rechazado),
    urgente: Boolean(row.urgente),
    deliveryAt: row.delivery_at,
    deliveryUserId: row.delivery_user_id,
    trackingToken: String(row.tracking_token || row.trackingToken || "").trim() || null,
    notasInternas: row.notas_internas || null,
    notaInterna: row.nota_interna || null,
    notaInternaAt: row.nota_interna_at || null
  };
}

function mapPedidoModelToRow(pedido) {
  const hora = pedido.hora || pedido.createdAt || new Date().toISOString();
  const row = {
    id: pedido.id,
    comercio_id: pedido.comercioId,
    estado: pedido.estado,
    hora,
    cliente: pedido.cliente || {},
    items: pedido.items || [],
    envio: pedido.envio || {},
    pago: pedido.pago,
    total: pedido.total,
    rechazado: Boolean(pedido.rechazado),
    urgente: Boolean(pedido.urgente),
    delivery_at: pedido.deliveryAt,
    delivery_user_id: pedido.deliveryUserId,
    tracking_token: String(pedido.trackingToken || "").trim() || null,
  };
  if (pedido.createdAt) row.created_at = pedido.createdAt;
  if (pedido.updatedAt) row.updated_at = pedido.updatedAt;
  if (pedido.notasInternas) row.notas_internas = pedido.notasInternas;
  if (pedido.notaInterna) row.nota_interna = pedido.notaInterna;
  if (pedido.notaInternaAt) row.nota_interna_at = pedido.notaInternaAt;
  return row;
}

function mapPanelUserRowToModel(row) {
  const rawRole = String(row.role || "").trim().toLowerCase();
  let role = "delivery";
  if (rawRole === "comercio") role = "comercio";
  else if (rawRole === "mozo") role = "mozo";
  else if (rawRole === "superadmin") role = "superadmin";

  const comercioId = row.comercio_id != null ? toNumber(row.comercio_id, null) : null;
  const fallbackComercioId = (role === "comercio" || role === "delivery" || role === "mozo") && String(row.user_id || "").startsWith("comercio:")
    ? toNumber(String(row.user_id).split(":")[1], null)
    : null;
  const resolvedComercioId = (role === "comercio" || role === "delivery" || role === "mozo") ? (comercioId ?? fallbackComercioId) : null;
  
  // For delivery, the ID might be delivery_{comercioId} which we use in app.jsx
  // but in the DB it might be stored differently. 
  // We keep the mapping consistent with how ensureDeliveryPrefix works.
  const id = row.user_id;
  
  return {
    id: row.user_id, // Use user_id as primary unique ID
    role,
    comercioId: resolvedComercioId,
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== false,
  };
}

function normalizePanelUserId(role, id, comercioId) {
  if (role === "comercio") {
    const cid = toNumber(comercioId ?? id, 0);
    return `comercio:${cid}`;
  }
  if (role === "mozo") {
    return String(id || `mozo_${comercioId || 0}_${Math.random().toString(36).slice(2, 8)}`);
  }
  if (role === "delivery") {
    // For delivery we use the id provided which is usually 'delivery_{comercioId}'
    return String(id || `delivery_${comercioId||0}`);
  }
  return String(id ?? "sa");
}

function mapPanelUserModelToRow(user) {
  const rawRole = String(user.role || "").trim().toLowerCase();
  let role = rawRole === "delivery"
    ? "delivery"
    : rawRole === "comercio"
      ? "comercio"
      : rawRole === "mozo"
        ? "mozo"
        : "superadmin";

  const comercioId = (role === "comercio" || role === "delivery" || role === "mozo") ? toNumber(user.comercioId ?? user.id, null) : null;
  return {
    user_id: normalizePanelUserId(user.role, user.id, comercioId),
    role,
    comercio_id: comercioId,
    nombre: user.nombre,
    usuario: user.usuario,
    password_hash: user.passwordHash || "",
    password_salt: user.passwordSalt || "",
    activo: user.activo !== false,
  };
}

// IDs de delivery_users se exponen con prefijo "du:" para distinguirlos
// de los IDs de panel_users (que eran strings como "delivery_1_abc")
function mapDeliveryUserRowToModel(row) {
  return {
    id: `du:${row.id}`,
    role: "delivery",
    comercioId: toNumber(row.comercio_id),
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== false,
  };
}

function mapDeliveryUserModelToRow(user) {
  const raw = String(user.id || "");
  const numericId = raw.startsWith("du:") ? parseInt(raw.slice(3), 10) : null;
  const row = {
    comercio_id: toNumber(user.comercioId),
    nombre: user.nombre,
    usuario: user.usuario,
    password_hash: user.passwordHash || "",
    password_salt: user.passwordSalt || "",
    activo: user.activo !== false,
  };
  if (numericId && Number.isFinite(numericId)) row.id = numericId;
  return row;
}

function mapMozoUserRowToModel(row) {
  return {
    id: `mz:${row.id}`,
    role: "mozo",
    comercioId: toNumber(row.comercio_id),
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== false,
  };
}

function mapMozoUserModelToRow(user) {
  const raw = String(user.id || "");
  const numericId = raw.startsWith("mz:") ? parseInt(raw.slice(3), 10) : null;
  const row = {
    comercio_id: toNumber(user.comercioId),
    nombre: user.nombre,
    usuario: user.usuario,
    password_hash: user.passwordHash || "",
    password_salt: user.passwordSalt || "",
    activo: user.activo !== false,
  };
  if (numericId && Number.isFinite(numericId)) row.id = numericId;
  return row;
}

function mapPushSubscriptionModelToRow(input) {
  const subscription = input?.subscription || {};
  const keys = subscription?.keys || {};
  const endpoint = String(subscription?.endpoint || "").trim();
  const p256dh = String(keys?.p256dh || "").trim();
  const auth = String(keys?.auth || "").trim();
  if (!endpoint || !p256dh || !auth) return null;
  const comercioIdRaw = input?.comercioId;
  const comercioIdNum = Number(comercioIdRaw);
  const comercioId = Number.isFinite(comercioIdNum) && comercioIdNum > 0 ? comercioIdNum : null;
  return {
    comercio_id: comercioId,
    user_id: String(input?.userId || "").trim() || null,
    usuario: String(input?.usuario || "").trim().toLowerCase() || null,
    endpoint,
    p256dh,
    auth,
    enabled: input?.enabled !== false,
    user_agent: String(input?.userAgent || (typeof navigator !== "undefined" ? navigator.userAgent : "") || "").slice(0, 500),
    last_seen_at: new Date().toISOString(),
  };
}

export function canUseDb() {
  return isHttpBackendConfigured || isSupabaseConfigured;
}

function noopSubscription() {
  return { unsubscribe: () => {} };
}

export function subscribePedidos(onChange) {
  if (isHttpBackendConfigured) return noopSubscription();
  if (!canUseDb()) return noopSubscription();
  const client = getDbClient();
  if (!client) return noopSubscription();
  const channelName = `rt-pedidos-${Math.random().toString(36).slice(2, 10)}`;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "pedidos" },
      (payload) => {
        try {
          onChange?.(payload);
        } catch (error) {
          console.error("Error procesando evento realtime de pedidos:", error);
        }
      },
    )
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR") {
        console.error("Error en suscripcion realtime de pedidos.");
      }
    });

  return {
    unsubscribe: () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    },
  };
}

export function subscribeComercios(onChange) {
  if (isHttpBackendConfigured) return noopSubscription();
  if (!canUseDb()) return noopSubscription();
  const client = getDbClient();
  if (!client) return noopSubscription();
  const channelName = `rt-comercios-${Math.random().toString(36).slice(2, 10)}`;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "comercios" },
      (payload) => {
        try {
          onChange?.(payload);
        } catch (error) {
          console.error("Error procesando evento realtime de comercios:", error);
        }
      },
    )
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR") {
        console.error("Error en suscripcion realtime de comercios.");
      }
    });

  return {
    unsubscribe: () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    },
  };
}

export async function authenticatePanelUser(auth) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/auth/login", {
      method: "POST",
      body: auth,
    });
  }
  return { data: null, error: null };
}

export async function authenticateMozoUser(auth) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/auth/mozo/login", {
      method: "POST",
      body: auth,
    });
  }
  return { data: null, error: null };
}

export async function fetchComercios() {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/comercios");
  }
  if (!canUseDb()) return { data: null, error: null };
  const client = getDbClient();
  if (!client) return { data: null, error: null };
  const { data, error } = await client.from("comercios").select("*").order("id");
  if (error) return { data: null, error };
  return { data: (data || []).map(mapComercioRowToModel), error: null };
}

export async function fetchPedidos() {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/pedidos");
  }
  if (!canUseDb()) return { data: null, error: null };
  const client = getDbClient();
  if (!client) return { data: null, error: null };
  let queryBuilder = client
    .from("pedidos")
    .select("*")
    .order("created_at", { ascending: false });
  if (!panelRequestAuth && publicTrackingPedidoId) {
    queryBuilder = queryBuilder.eq("tracking_token", publicTrackingPedidoId).limit(1);
  } else {
    queryBuilder = queryBuilder.limit(5000);
  }
  const { data, error } = await queryBuilder;
  if (error) return { data: null, error };
  return { data: (data || []).map(mapPedidoRowToModel), error: null };
}

export async function fetchMesasState(comercioId) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}`);
  }
  return { data: null, error: null };
}

export async function upsertMesasState(comercioId, state) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}`, {
      method: "PUT",
      body: state || {},
    });
  }
  return { data: state || null, error: null };
}

export async function acquireMesaLock(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}/lock`, {
      method: "POST",
      body: payload || {},
    });
  }
  return { data: { ok: true }, error: null };
}

export async function releaseMesaLock(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}/unlock`, {
      method: "POST",
      body: payload || {},
    });
  }
  return { data: { ok: true }, error: null };
}

export async function fetchMesasPresence(comercioId) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}/presence`);
  }
  return { data: { entries: [] }, error: null };
}

export async function heartbeatMesasPresence(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}/presence`, {
      method: "POST",
      body: payload || {},
    });
  }
  return { data: { entries: [] }, error: null };
}

export async function unregisterMesasPresence(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/mesas/${id}/presence`, {
      method: "DELETE",
      body: payload || {},
    });
  }
  return { data: { entries: [] }, error: null };
}

export async function upsertComercio(comercio) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/comercios/${comercio?.id}`, {
      method: "PUT",
      body: comercio,
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const row = mapComercioModelToRow(comercio);
  const { error } = await client
    .from("comercios")
    .upsert(row, { onConflict: "id" });
  return { error };
}

export async function upsertPedido(pedido) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/pedidos/${pedido?.id}/upsert`, {
      method: "PUT",
      body: pedido,
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const row = mapPedidoModelToRow(pedido);
  const { error } = await client
    .from("pedidos")
    .upsert(row, { onConflict: "id" });
  return { error };
}

export async function createPedido(pedido) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/pedidos", {
      method: "POST",
      body: pedido,
    });
  }
  if (!canUseDb()) return { error: null, data: null };
  const client = getDbClient();
  if (!client) return { error: null, data: null };
  const row = mapPedidoModelToRow(pedido);
  const { data, error } = await client
    .from("pedidos")
    .insert(row)
    .select("id, hora, created_at, updated_at, tracking_token")
    .single();
  return { data, error };
}

export async function fetchPanelUsers() {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/users");
  }
  if (!canUseDb()) return { data: null, error: null };
  const client = getDbClient();
  if (!client) return { data: null, error: null };

  // Fetch superadmins + comercio users from panel_users
  let panelData = [];
  if (!panelUsersUnavailable) {
    const { data, error } = await client.from("panel_users").select("*").order("usuario");
    if (error) {
      if (isPanelUsersMissingError(error)) {
        panelUsersUnavailable = true;
      } else {
        return { data: null, error };
      }
    } else {
      panelData = (data || []).map(mapPanelUserRowToModel);
    }
  }

  // Fetch delivery users from delivery_users
  let deliveryData = [];
  if (!deliveryUsersUnavailable) {
    const { data, error } = await client.from("delivery_users").select("*").order("usuario");
    if (error) {
      if (isDeliveryUsersMissingError(error)) {
        deliveryUsersUnavailable = true;
      } else {
        return { data: null, error };
      }
    } else {
      deliveryData = (data || []).map(mapDeliveryUserRowToModel);
    }
  }

  // Fetch mozo users from mozo_users
  let mozoData = [];
  if (!mozoUsersUnavailable) {
    const { data, error } = await client.from("mozo_users").select("*").order("usuario");
    if (error) {
      if (isMozoUsersMissingError(error)) {
        mozoUsersUnavailable = true;
      } else {
        return { data: null, error };
      }
    } else {
      mozoData = (data || []).map(mapMozoUserRowToModel);
    }
  }

  return { data: [...panelData, ...mozoData, ...deliveryData], error: null };
}

// Ruteado por rol: delivery → delivery_users, el resto → panel_users
// Para delivery devuelve { error, data: userConIdAsignado } en creación
export async function upsertPanelUser(user) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/users", {
      method: "PUT",
      body: user,
    });
  }
  if (!canUseDb()) return { error: null, data: user };
  const client = getDbClient();
  if (!client) return { error: null, data: user };

  if (user.role === "delivery") {
    if (deliveryUsersUnavailable) return { error: null, data: user };
    const row = mapDeliveryUserModelToRow(user);
    if (row.id) {
      // Update existente
      const { id, ...updates } = row;
      const { error } = await client.from("delivery_users").update(updates).eq("id", id);
      if (error && isDeliveryUsersMissingError(error)) { deliveryUsersUnavailable = true; return { error: null, data: user }; }
      return { error, data: user };
    } else {
      // Insert nuevo → DB asigna el ID (bigserial)
      const { data, error } = await client
        .from("delivery_users")
        .insert(row)
        .select("id")
        .single();
      if (error && isDeliveryUsersMissingError(error)) { deliveryUsersUnavailable = true; return { error: null, data: user }; }
      if (error) return { error, data: null };
      return { error: null, data: { ...user, id: `du:${data.id}` } };
    }
  }

  if (user.role === "mozo") {
    if (mozoUsersUnavailable) return { error: null, data: user };
    const row = mapMozoUserModelToRow(user);
    if (row.id) {
      const { id, ...updates } = row;
      const { error } = await client.from("mozo_users").update(updates).eq("id", id);
      if (error && isMozoUsersMissingError(error)) { mozoUsersUnavailable = true; return { error: null, data: user }; }
      return { error, data: user };
    } else {
      const { data, error } = await client
        .from("mozo_users")
        .insert(row)
        .select("id")
        .single();
      if (error && isMozoUsersMissingError(error)) { mozoUsersUnavailable = true; return { error: null, data: user }; }
      if (error) return { error, data: null };
      return { error: null, data: { ...user, id: `mz:${data.id}` } };
    }
  }

  if (panelUsersUnavailable) return { error: null, data: user };
  const row = mapPanelUserModelToRow(user);
  const { error } = await client.from("panel_users").upsert(row, { onConflict: "user_id" });
  if (error && isPanelUsersMissingError(error)) { panelUsersUnavailable = true; return { error: null, data: user }; }
  return { error, data: user };
}

export async function deletePanelUserByComercio(comercioId) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/users/by-comercio/${comercioId}`, {
      method: "DELETE",
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };

  // Borrar usuario de comercio de panel_users
  if (!panelUsersUnavailable) {
    const { error } = await client.from("panel_users").delete().eq("role", "comercio").eq("comercio_id", comercioId);
    if (error && isPanelUsersMissingError(error)) { panelUsersUnavailable = true; }
    else if (error) return { error };
  }

  // Borrar repartidores del comercio de delivery_users
  if (!deliveryUsersUnavailable) {
    const { error } = await client.from("delivery_users").delete().eq("comercio_id", comercioId);
    if (error && isDeliveryUsersMissingError(error)) { deliveryUsersUnavailable = true; }
    else if (error) return { error };
  }

  // Borrar mozos del comercio de mozo_users
  if (!mozoUsersUnavailable) {
    const { error } = await client.from("mozo_users").delete().eq("comercio_id", comercioId);
    if (error && isMozoUsersMissingError(error)) { mozoUsersUnavailable = true; }
    else if (error) return { error };
  }

  return { error: null };
}

export async function deletePanelUserById(userId) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };

  // IDs de delivery_users tienen prefijo "du:"
  if (String(userId || "").startsWith("du:")) {
    if (deliveryUsersUnavailable) return { error: null };
    const numericId = parseInt(String(userId).slice(3), 10);
    if (!Number.isFinite(numericId)) return { error: null };
    const { error } = await client.from("delivery_users").delete().eq("id", numericId);
    if (error && isDeliveryUsersMissingError(error)) { deliveryUsersUnavailable = true; return { error: null }; }
    return { error };
  }

  if (String(userId || "").startsWith("mz:")) {
    if (mozoUsersUnavailable) return { error: null };
    const numericId = parseInt(String(userId).slice(3), 10);
    if (!Number.isFinite(numericId)) return { error: null };
    const { error } = await client.from("mozo_users").delete().eq("id", numericId);
    if (error && isMozoUsersMissingError(error)) { mozoUsersUnavailable = true; return { error: null }; }
    return { error };
  }

  if (panelUsersUnavailable) return { error: null };
  const { error } = await client.from("panel_users").delete().eq("user_id", userId);
  if (error && isPanelUsersMissingError(error)) { panelUsersUnavailable = true; return { error: null }; }
  return { error };
}

export async function updatePedido(id, changes) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/pedidos/${id}`, {
      method: "PATCH",
      body: changes,
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };

  const row = {};
  if (Object.hasOwn(changes, "comercioId")) row.comercio_id = changes.comercioId;
  if (Object.hasOwn(changes, "estado")) row.estado = changes.estado;
  if (Object.hasOwn(changes, "hora")) row.hora = changes.hora;
  if (Object.hasOwn(changes, "cliente")) row.cliente = changes.cliente;
  if (Object.hasOwn(changes, "items")) row.items = changes.items;
  if (Object.hasOwn(changes, "envio")) row.envio = changes.envio;
  if (Object.hasOwn(changes, "pago")) row.pago = changes.pago;
  if (Object.hasOwn(changes, "total")) row.total = changes.total;
  if (Object.hasOwn(changes, "deliveryUserId")) row.delivery_user_id = changes.deliveryUserId;
  if (Object.hasOwn(changes, "rechazado")) row.rechazado = changes.rechazado;
  if (Object.hasOwn(changes, "urgente")) row.urgente = changes.urgente;
  if (Object.hasOwn(changes, "deliveryAt")) row.delivery_at = changes.deliveryAt;
  if (Object.hasOwn(changes, "notasInternas")) row.notas_internas = changes.notasInternas;
  if (Object.hasOwn(changes, "notaInterna")) row.nota_interna = changes.notaInterna;
  if (Object.hasOwn(changes, "notaInternaAt")) row.nota_interna_at = changes.notaInternaAt;

  if (Object.keys(row).length === 0) return { error: null };
  const { error } = await client.from("pedidos").update(row).eq("id", id);
  return { error };
}

export async function deletePedidosByComercio(comercioId) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/comercios/${comercioId}/pedidos`, {
      method: "DELETE",
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const { error } = await client
    .from("pedidos")
    .delete()
    .eq("comercio_id", comercioId);
  return { error };
}

export async function deletePedidoById(pedidoId) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/pedidos/${pedidoId}`, {
      method: "DELETE",
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const id = toNumber(pedidoId, pedidoId);
  const { error } = await client
    .from("pedidos")
    .delete()
    .eq("id", id);
  return { error };
}

export async function deleteComercioById(comercioId) {
  if (isHttpBackendConfigured) {
    return requestDbHttp(`/api/comercios/${comercioId}`, {
      method: "DELETE",
    });
  }
  if (!canUseDb()) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const id = toNumber(comercioId, comercioId);
  const { error } = await client
    .from("comercios")
    .delete()
    .eq("id", id);
  if (error) return { error };

  // Verify persisted state explicitly. Some Supabase/RLS setups can return no delete
  // effect without a hard error, so we must ensure the row is truly gone.
  const { data: remaining, error: verifyError } = await client
    .from("comercios")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (verifyError && verifyError.code !== "PGRST116") {
    return { error: verifyError };
  }
  if (remaining?.id != null) {
    return {
      error: new Error("No se elimino el comercio en la base de datos. Verifica la policy DELETE en Supabase y ejecuta supabase/schema.sql."),
    };
  }
  return { error: null };
}

export async function seedIfEmpty({ comercios, pedidos, users }) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/seed", {
      method: "POST",
      body: { comercios, pedidos, users },
    });
  }
  if (!canUseDb()) return { error: null, seeded: false };
  const client = getDbClient();
  if (!client) return { error: null, seeded: false };
  let seeded = false;

  const { count, error: countError } = await client
    .from("comercios")
    .select("id", { count: "exact", head: true });

  if (countError) return { error: countError, seeded: false };
  if ((count || 0) === 0) {
    const comerciosRows = comercios.map(mapComercioModelToRow);
    const pedidosRows = pedidos.map(mapPedidoModelToRow);

    const { error: insertComerciosError } = await client
      .from("comercios")
      .upsert(comerciosRows, { onConflict: "id" });
    if (insertComerciosError) return { error: insertComerciosError, seeded: false };

    const { error: insertPedidosError } = await client
      .from("pedidos")
      .upsert(pedidosRows, { onConflict: "id" });
    if (insertPedidosError) return { error: insertPedidosError, seeded: false };
    seeded = true;
  }

  if (Array.isArray(users) && users.length > 0) {
    if (panelUsersUnavailable) return { error: null, seeded };

    const { count: usersCount, error: usersCountError } = await client
      .from("panel_users")
      .select("user_id", { count: "exact", head: true });
    if (usersCountError) {
      if (isPanelUsersMissingError(usersCountError)) {
        panelUsersUnavailable = true;
        return { error: null, seeded };
      }
      return { error: usersCountError, seeded: false };
    }

    if ((usersCount || 0) === 0) {
      const usersRows = users.map(mapPanelUserModelToRow);
      const { error: insertUsersError } = await client
        .from("panel_users")
        .upsert(usersRows, { onConflict: "user_id" });
      if (insertUsersError) {
        if (isPanelUsersMissingError(insertUsersError)) {
          panelUsersUnavailable = true;
          return { error: null, seeded };
        }
        return { error: insertUsersError, seeded: false };
      }
      seeded = true;
    }
  }

  return { error: null, seeded };
}

export async function upsertPushSubscription(input) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/push-subscriptions", {
      method: "PUT",
      body: input,
    });
  }
  if (!canUseDb()) return { error: null, data: null };
  const row = mapPushSubscriptionModelToRow(input);
  if (!row) return { error: new Error("Suscripcion push invalida."), data: null };
  const client = getDbClient();
  if (!client) return { error: null, data: row };
  const { error } = await client
    .from("push_subscriptions")
    .upsert(row, { onConflict: "endpoint" });
  return { error, data: row };
}

export async function setPushSubscriptionEnabledByEndpoint(endpoint, enabled) {
  if (isHttpBackendConfigured) {
    return requestDbHttp("/api/push-subscriptions/by-endpoint", {
      method: "PATCH",
      body: { endpoint, enabled },
    });
  }
  if (!canUseDb()) return { error: null };
  const endpointValue = String(endpoint || "").trim();
  if (!endpointValue) return { error: null };
  const client = getDbClient();
  if (!client) return { error: null };
  const { error } = await client
    .from("push_subscriptions")
    .update({
      enabled: enabled !== false,
      last_seen_at: new Date().toISOString(),
    })
    .eq("endpoint", endpointValue);
  return { error };
}
