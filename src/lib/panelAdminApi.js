import { apiRequest } from "./httpBackendClient";

async function invokePanelAdmin(action, payload, auth) {
  const { data, error } = await apiRequest("/api/panel-admin", {
    method: "POST",
    body: {
      action,
      payload,
      auth: {
        usuario: String(auth?.usuario || "").trim().toLowerCase(),
        password: String(auth?.password || ""),
        role: String(auth?.role || "").trim().toLowerCase(),
        comercioId: Number(auth?.comercioId || 0) || null,
      },
    },
  });
  return { data, error };
}

export async function createComercioSecure({ auth, comercio, adminUser }) {
  return invokePanelAdmin("create_comercio", { comercio, adminUser }, auth);
}

export async function registerPublicComercio({ nombre, email, telefono, usuario, password, planId }) {
  const { data, error } = await apiRequest("/api/public-register", {
    method: "POST",
    body: { nombre, email, telefono, usuario, password, planId },
  });
  return { data, error };
}

export async function deleteComercioSecure({ auth, comercioId }) {
  return invokePanelAdmin("delete_comercio", { comercioId }, auth);
}

export async function updateComercioPasswordSecure({ auth, comercioId, newPassword, usuario }) {
  return invokePanelAdmin("update_comercio_password", { comercioId, newPassword, usuario }, auth);
}

export async function getComercioSubscriptionSecure({ auth, comercioId }) {
  return invokePanelAdmin("get_comercio_subscription", { comercioId }, auth);
}

export async function updateComercioSubscriptionSecure({ auth, comercioId, subscription }) {
  return invokePanelAdmin("update_comercio_subscription", { comercioId, subscription }, auth);
}

export async function registerComercioPaymentSecure({ auth, comercioId, payment }) {
  return invokePanelAdmin("register_comercio_payment", { comercioId, payment }, auth);
}

export async function deleteComercioPaymentSecure({ auth, comercioId, paymentId }) {
  return invokePanelAdmin("delete_comercio_payment", { comercioId, paymentId }, auth);
}

export async function getGlobalAnnouncementsSecure({ auth }) {
  return invokePanelAdmin("get_global_announcements", {}, auth);
}

export async function createGlobalAnnouncementSecure({ auth, announcement }) {
  return invokePanelAdmin("create_global_announcement", { announcement }, auth);
}

export async function updateGlobalAnnouncementSecure({ auth, announcementId, announcement }) {
  return invokePanelAdmin("update_global_announcement", { announcementId, announcement }, auth);
}

export async function deleteGlobalAnnouncementSecure({ auth, announcementId }) {
  return invokePanelAdmin("delete_global_announcement", { announcementId }, auth);
}

export async function getSubscriptionPlansSecure({ auth }) {
  return invokePanelAdmin("get_subscription_plans", {}, auth);
}

export async function updateSubscriptionPlansSecure({ auth, plans }) {
  return invokePanelAdmin("update_subscription_plans", { plans }, auth);
}

export async function getMercadoPagoConfigSecure({ auth, comercioId }) {
  return invokePanelAdmin("get_mercadopago_config", { comercioId }, auth);
}

export async function upsertMercadoPagoConfigSecure({ auth, comercioId, publicKey, accessToken, useSandbox }) {
  return invokePanelAdmin("upsert_mercadopago_config", { comercioId, publicKey, accessToken, useSandbox }, auth);
}

export async function rejectPedidoSecure({
  auth,
  pedidoId,
  motivoRechazoCodigo = "",
  motivoRechazoTexto = "",
  motivoRechazoAt = null,
}) {
  return invokePanelAdmin(
    "reject_pedido",
    {
      pedidoId,
      motivoRechazoCodigo,
      motivoRechazoTexto,
      motivoRechazoAt,
    },
    auth,
  );
}
