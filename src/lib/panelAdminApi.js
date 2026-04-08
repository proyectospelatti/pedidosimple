import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

function toError(message, details) {
  const error = new Error(message);
  if (details) error.details = details;
  return error;
}

async function invokePanelAdmin(action, payload, auth) {
  if (isHttpBackendConfigured) {
    const { data, error } = await apiRequest("/api/panel-admin", {
      method: "POST",
      body: {
        action,
        payload,
        auth: {
          usuario: String(auth?.usuario || "").trim().toLowerCase(),
          password: String(auth?.password || ""),
        },
      },
    });
    if (error) return { data: null, error };
    return { data, error: null };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: toError("Supabase no configurado.") };
  }
  if (!auth?.usuario || !auth?.password) {
    return { data: null, error: toError("Sesion admin incompleta para accion segura.") };
  }

  const { data, error } = await supabase.functions.invoke("panel-admin", {
    body: {
      action,
      payload,
      auth: {
        usuario: String(auth.usuario || "").trim().toLowerCase(),
        password: String(auth.password || ""),
      },
    },
  });

  if (error) {
    let message = String(error?.message || "Error llamando panel-admin.");
    let details = null;
    const context = error?.context;
    if (context && typeof context.json === "function") {
      try {
        const payload = await context.json();
        if (payload && typeof payload === "object") {
          message = String(payload.error || message);
          details = payload.details ?? null;
        }
      } catch {
        if (context && typeof context.text === "function") {
          try {
            const txt = await context.text();
            if (txt) message = txt;
          } catch {
            // keep original message
          }
        }
      }
    }
    return { data: null, error: toError(message, details) };
  }
  if (data?.ok === false) {
    return { data: null, error: toError(String(data.error || "Error en accion segura."), data.details) };
  }
  return { data: data?.data ?? data ?? null, error: null };
}

export async function createComercioSecure({ auth, comercio, adminUser }) {
  return invokePanelAdmin("create_comercio", { comercio, adminUser }, auth);
}

export async function deleteComercioSecure({ auth, comercioId }) {
  return invokePanelAdmin("delete_comercio", { comercioId }, auth);
}

export async function updateComercioPasswordSecure({ auth, comercioId, newPassword, usuario }) {
  return invokePanelAdmin("update_comercio_password", { comercioId, newPassword, usuario }, auth);
}

export async function getMercadoPagoConfigSecure({ auth, comercioId }) {
  return invokePanelAdmin("get_mercadopago_config", { comercioId }, auth);
}

export async function upsertMercadoPagoConfigSecure({ auth, comercioId, publicKey, accessToken, useSandbox }) {
  return invokePanelAdmin("upsert_mercadopago_config", { comercioId, publicKey, accessToken, useSandbox }, auth);
}

export async function rejectPedidoSecure({ auth, pedidoId }) {
  return invokePanelAdmin("reject_pedido", { pedidoId }, auth);
}
