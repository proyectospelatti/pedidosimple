import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";

let panelRequestAuth = null;
let publicTrackingPedidoId = null;

function normalizePanelAuth(auth) {
  const usuario = String(auth?.usuario || "").trim().toLowerCase();
  const password = String(auth?.password || "");
  if (!usuario || !password) return null;
  const role = String(auth?.role || "").trim().toLowerCase();
  const comercioId = toNumber(auth?.comercioId, 0);
  return {
    usuario,
    password,
    ...(role ? { role } : {}),
    ...(comercioId > 0 ? { comercioId } : {}),
  };
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getScopedHeaders(extraHeaders = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (panelRequestAuth?.usuario && panelRequestAuth?.password) {
    headers["x-panel-user"] = panelRequestAuth.usuario;
    headers["x-panel-password"] = panelRequestAuth.password;
    if (panelRequestAuth.role) headers["x-panel-role"] = panelRequestAuth.role;
    if (panelRequestAuth.comercioId) headers["x-panel-comercio-id"] = String(panelRequestAuth.comercioId);
  }
  if (!panelRequestAuth && publicTrackingPedidoId) {
    headers["x-tracking-pedido-token"] = publicTrackingPedidoId;
  }
  return headers;
}

async function requestDbHttp(path, options = {}) {
  return apiRequest(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...getScopedHeaders(options.headers || {}),
    },
  });
}

function noopSubscription() {
  return { unsubscribe: () => {} };
}

export function setPanelRequestAuth(auth) {
  panelRequestAuth = normalizePanelAuth(auth);
}

export function setPublicTrackingPedidoId(pedidoId) {
  const next = String(pedidoId || "").trim();
  publicTrackingPedidoId = next || null;
}

export function canUseDb() {
  return isHttpBackendConfigured;
}

export function subscribePedidos(_onChange) {
  return noopSubscription();
}

export function subscribeComercios(_onChange) {
  return noopSubscription();
}

export async function authenticatePanelUser(auth) {
  return requestDbHttp("/api/auth/login", {
    method: "POST",
    body: auth,
  });
}

export async function authenticateMozoUser(auth) {
  return requestDbHttp("/api/auth/mozo/login", {
    method: "POST",
    body: auth,
  });
}

export async function fetchComercios() {
  return requestDbHttp("/api/comercios");
}

export async function fetchPublicComercioBySlug(slug) {
  const normalizedSlug = String(slug || "").trim();
  if (!normalizedSlug) {
    return { data: null, error: new Error("Slug de comercio invalido.") };
  }
  return requestDbHttp(`/api/public/comercios/${encodeURIComponent(normalizedSlug)}`);
}

export async function requestPasswordRecovery(email) {
  return requestDbHttp("/api/auth/password/forgot", {
    method: "POST",
    body: { email },
  });
}

export async function resetAccountPassword(token, password) {
  return requestDbHttp("/api/auth/password/reset", {
    method: "POST",
    body: { token, password },
  });
}

export async function verifyAccountEmail(token) {
  return requestDbHttp("/api/auth/email/verify", {
    method: "POST",
    body: { token },
  });
}

export async function resendAccountVerification(email) {
  return requestDbHttp("/api/auth/email/resend", {
    method: "POST",
    body: { email },
  });
}

export async function changeOwnPassword(currentPassword, newPassword) {
  return requestDbHttp("/api/account/password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export async function fetchPublicComercioAccessBySlug(slug) {
  const normalizedSlug = String(slug || "").trim();
  if (!normalizedSlug) {
    return { data: null, error: new Error("Slug de comercio invalido.") };
  }
  return requestDbHttp(`/api/public/comercios/${encodeURIComponent(normalizedSlug)}/acceso`);
}

export async function fetchPublicComercioById(comercioId) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/public/comercios/id/${id}`);
}

export async function fetchPublicGlobalAnnouncements() {
  return requestDbHttp("/api/public/announcements");
}

export async function fetchPublicSubscriptionPlans() {
  return requestDbHttp("/api/public/subscription-plans");
}

export async function validatePublicCuponBySlug(slug, payload) {
  const normalizedSlug = String(slug || "").trim();
  if (!normalizedSlug) {
    return { data: null, error: new Error("Slug de comercio invalido.") };
  }
  return requestDbHttp(`/api/public/comercios/${encodeURIComponent(normalizedSlug)}/cupones/validar`, {
    method: "POST",
    body: payload || {},
  });
}

export async function fetchPedidos() {
  return requestDbHttp("/api/pedidos");
}

export async function fetchMesasState(comercioId) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}`);
}

export async function upsertMesasState(comercioId, state) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}`, {
    method: "PUT",
    body: state || {},
  });
}

export async function acquireMesaLock(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}/lock`, {
    method: "POST",
    body: payload || {},
  });
}

export async function releaseMesaLock(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}/unlock`, {
    method: "POST",
    body: payload || {},
  });
}

export async function fetchMesasPresence(comercioId) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}/presence`);
}

export async function heartbeatMesasPresence(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}/presence`, {
    method: "POST",
    body: payload || {},
  });
}

export async function unregisterMesasPresence(comercioId, payload) {
  const id = toNumber(comercioId, 0);
  if (!Number.isFinite(id) || id <= 0) {
    return { data: null, error: new Error("comercioId invalido.") };
  }
  return requestDbHttp(`/api/mesas/${id}/presence`, {
    method: "DELETE",
    body: payload || {},
  });
}

export async function upsertComercio(comercio) {
  return requestDbHttp(`/api/comercios/${comercio?.id}`, {
    method: "PUT",
    body: comercio,
  });
}

export async function updateComercio(comercioId, changes) {
  return requestDbHttp(`/api/comercios/${comercioId}`, {
    method: "PATCH",
    body: changes || {},
  });
}

export async function upsertPedido(pedido) {
  return requestDbHttp(`/api/pedidos/${pedido?.id}/upsert`, {
    method: "PUT",
    body: pedido,
  });
}

export async function createPedido(pedido) {
  return requestDbHttp("/api/pedidos", {
    method: "POST",
    body: pedido,
  });
}

export async function fetchPanelUsers() {
  return requestDbHttp("/api/users");
}

export async function upsertPanelUser(user) {
  return requestDbHttp("/api/users", {
    method: "PUT",
    body: user,
  });
}

export async function deletePanelUserByComercio(comercioId) {
  return requestDbHttp(`/api/users/by-comercio/${comercioId}`, {
    method: "DELETE",
  });
}

export async function deletePanelUserById(userId) {
  return requestDbHttp(`/api/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export async function updatePedido(id, changes) {
  return requestDbHttp(`/api/pedidos/${id}`, {
    method: "PATCH",
    body: changes,
  });
}

export async function ratePedido(id, payload) {
  return requestDbHttp(`/api/pedidos/${id}/calificacion`, {
    method: "POST",
    body: payload,
  });
}

export async function deletePedidosByComercio(comercioId) {
  return requestDbHttp(`/api/comercios/${comercioId}/pedidos`, {
    method: "DELETE",
  });
}

export async function deletePedidoById(pedidoId) {
  return requestDbHttp(`/api/pedidos/${pedidoId}`, {
    method: "DELETE",
  });
}

export async function deleteComercioById(comercioId) {
  return requestDbHttp(`/api/comercios/${comercioId}`, {
    method: "DELETE",
  });
}

export async function seedIfEmpty({ comercios, pedidos, users }) {
  return requestDbHttp("/api/seed", {
    method: "POST",
    body: { comercios, pedidos, users },
  });
}

export async function upsertPushSubscription(input) {
  return requestDbHttp("/api/push-subscriptions", {
    method: "PUT",
    body: input,
  });
}

export async function setPushSubscriptionEnabledByEndpoint(endpoint, enabled) {
  return requestDbHttp("/api/push-subscriptions/by-endpoint", {
    method: "PATCH",
    body: { endpoint, enabled },
  });
}
