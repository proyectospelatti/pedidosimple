import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

function toError(message, details) {
  const error = new Error(message);
  if (details) error.details = details;
  return error;
}

async function invokeMercadoPagoCheckout(action, payload) {
  if (isHttpBackendConfigured) {
    const { data, error } = await apiRequest("/api/mercadopago", {
      method: "POST",
      body: { action, payload },
    });
    if (error) return { data: null, error };
    return { data, error: null };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: toError("Supabase no configurado.") };
  }

  const { data, error } = await supabase.functions.invoke("mercadopago-checkout", {
    body: { action, payload },
  });

  if (error) return { data: null, error };
  if (data?.ok === false) {
    return { data: null, error: toError(String(data.error || "Error en Mercado Pago."), data.details) };
  }
  return { data: data?.data ?? data ?? null, error: null };
}

export async function createMercadoPagoCheckout({ pedidoId, comercioId, baseUrl }) {
  return invokeMercadoPagoCheckout("create_checkout", { pedidoId, comercioId, baseUrl });
}

export async function getMercadoPagoCheckoutAvailability({ comercioId }) {
  return invokeMercadoPagoCheckout("check_config", { comercioId });
}
