import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";

let panelRequestAuth = null;
let publicTrackingPedidoId = null;
const dbChangeListeners = { pedidos: new Set(), comercios: new Set() };
const DB_CHANGE_STORAGE_KEY = "pedidosimple_db_change_v1";
const dbChangeChannel = typeof window !== "undefined" && "BroadcastChannel" in window
  ? new BroadcastChannel("pedidosimple-db-change")
  : null;

function dispatchDbChange(kind) {
  dbChangeListeners[kind]?.forEach((listener) => {
    try { listener(); } catch { /* un listener no debe bloquear los demás */ }
  });
}

function emitDbChange(kind) {
  if (!dbChangeListeners[kind]) return;
  dbChangeChannel?.postMessage({ kind, at: Date.now() });
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DB_CHANGE_STORAGE_KEY, JSON.stringify({ kind, at: Date.now() }));
    } catch {
      // BroadcastChannel sigue funcionando aunque localStorage no esté disponible.
    }
  }
}

if (dbChangeChannel) {
  dbChangeChannel.addEventListener("message", (event) => dispatchDbChange(String(event?.data?.kind || "")));
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== DB_CHANGE_STORAGE_KEY || !event.newValue) return;
    try { dispatchDbChange(String(JSON.parse(event.newValue)?.kind || "")); } catch { /* ignore */ }
  });
}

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
  const result = await apiRequest(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...getScopedHeaders(options.headers || {}),
    },
  });
  if ([401, 402, 403].includes(result.error?.status) && ["mozo","delivery"].includes(panelRequestAuth?.role) && (path === "/api/comercios" || result.error.status === 401)) {
    window.dispatchEvent(new Event("staff-session-ended"));
  }
  if (!result.error && String(options?.method || "GET").toUpperCase() !== "GET") {
    const normalizedPath = String(path || "");
    if (normalizedPath.startsWith("/api/pedidos")) emitDbChange("pedidos");
    if (normalizedPath.startsWith("/api/comercios") || normalizedPath.startsWith("/api/panel-admin")) emitDbChange("comercios");
  }
  return result;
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

export function subscribePedidos(onChange) {
  if (typeof onChange !== "function") return noopSubscription();
  dbChangeListeners.pedidos.add(onChange);
  return { unsubscribe: () => dbChangeListeners.pedidos.delete(onChange) };
}

export function subscribeComercios(onChange) {
  if (typeof onChange !== "function") return noopSubscription();
  dbChangeListeners.comercios.add(onChange);
  return { unsubscribe: () => dbChangeListeners.comercios.delete(onChange) };
}

export async function fetchAuditLog({ comercioId, limit = 100, deletedOnly = false } = {}) {
  const params = new URLSearchParams();
  if (Number(comercioId) > 0) params.set("comercioId", String(Number(comercioId)));
  params.set("limit", String(Math.min(250, Math.max(1, Number(limit) || 100))));
  if (deletedOnly) params.set("deletedOnly", "1");
  return requestDbHttp(`/api/audit?${params.toString()}`);
}

export async function restoreAuditEntry(entryId) {
  return requestDbHttp(`/api/audit/${encodeURIComponent(entryId)}/restore`, { method: "POST" });
}

export async function authenticatePanelUser(auth) {
  return requestDbHttp("/api/auth/login", {
    method: "POST",
    body: auth,
  });
}

export async function fetchComercios() {
  return requestDbHttp("/api/comercios", { timeoutMs: 25000 });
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
  return requestDbHttp("/api/pedidos", { timeoutMs: 25000 });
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
  return requestDbHttp("/api/users", { timeoutMs: 25000 });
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
    timeoutMs: 12000,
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

export function manageStaffPin(comercioId, body) {
  return requestDbHttp('/api/staff/' + comercioId + '/pins', { method: 'POST', body });
}

export function signInStaff(comercioSlug, role, pin) {
  return apiRequest('/api/auth/staff', { method: 'POST', body: { comercioSlug, role, pin } });
}

export function signOutStaff() {
  return requestDbHttp('/api/auth/staff/logout', { method: 'POST' });
}
