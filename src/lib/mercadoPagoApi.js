import { apiRequest } from "./httpBackendClient";

async function invokeMercadoPagoCheckout(action, payload) {
  const { data, error } = await apiRequest("/api/mercadopago", {
    method: "POST",
    body: { action, payload },
  });
  return { data, error };
}

export async function createMercadoPagoCheckout({ pedidoId, comercioId, baseUrl, trackingToken }) {
  return invokeMercadoPagoCheckout("create_checkout", { pedidoId, comercioId, baseUrl, trackingToken });
}

export async function getMercadoPagoCheckoutAvailability({ comercioId }) {
  return invokeMercadoPagoCheckout("check_config", { comercioId });
}
