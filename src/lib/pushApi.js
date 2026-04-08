import { apiRequest, isHttpBackendConfigured } from "./httpBackendClient";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

function toError(message, details) {
  const error = new Error(String(message || "Error de push."));
  if (details) error.details = details;
  return error;
}

export async function dispatchPushForPedido({ comercioId, pedidoId }) {
  if (isHttpBackendConfigured) {
    const { data, error } = await apiRequest("/api/push-dispatch", {
      method: "POST",
      body: {
        comercioId: Number(comercioId || 0),
        pedidoId: Number(pedidoId || 0),
      },
    });
    if (error) return { data: null, error };
    return { data, error: null };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: toError("Supabase no configurado.") };
  }

  const body = {
    comercioId: Number(comercioId || 0),
    pedidoId: Number(pedidoId || 0),
  };

  const { data, error } = await supabase.functions.invoke("push-dispatch", { body });

  if (error) {
    let message = String(error?.message || "No se pudo enviar push.");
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
        // ignore
      }
    }
    return { data: null, error: toError(message, details) };
  }

  if (data?.ok === false) {
    return { data: null, error: toError(data?.error || "No se pudo enviar push.", data?.details) };
  }

  return { data: data?.data ?? data ?? null, error: null };
}
