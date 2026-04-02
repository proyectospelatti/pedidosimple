import { isSupabaseConfigured, supabase } from "./supabaseClient";

const MP_CHECKOUT_FUNCTION = "mercadopago-checkout";

function toError(message, details) {
  const error = new Error(message);
  if (details) error.details = details;
  return error;
}

async function invokeMercadoPagoCheckout(action, payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: toError("Supabase no configurado.") };
  }

  const { data, error } = await supabase.functions.invoke(MP_CHECKOUT_FUNCTION, {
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
