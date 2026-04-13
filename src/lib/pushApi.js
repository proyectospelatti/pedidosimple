import { apiRequest } from "./httpBackendClient";

export async function dispatchPushForPedido({ comercioId, pedidoId }) {
  const { data, error } = await apiRequest("/api/push-dispatch", {
    method: "POST",
    body: {
      comercioId: Number(comercioId || 0),
      pedidoId: Number(pedidoId || 0),
    },
  });
  return { data, error };
}
