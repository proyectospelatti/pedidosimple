import test from "node:test";
import assert from "node:assert/strict";
import { publicInput, publicOrder, acceptPayment, resolveIngredients } from "../server/lib/orderPolicy.js";
import { enqueueOfflineMutation, writeOfflineQueue } from "../src/lib/offlineQueue.js";

test("public order creation and tracking omit operational fields", () => {
  const order = { id: 1, estado: "entregado", cliente: { nombre: "Ana", _esPedidoManual: true },
    notasInternas: ["privado"], pago: { metodo: "Efectivo", estado: "acreditado", mpPaymentId: 99 } };
  const input = publicInput(order);
  assert.equal(input.estado, "pendiente");
  assert.equal(input.pago.estado, undefined);
  assert.equal(input.cliente._esPedidoManual, undefined);
  assert.equal(input.notasInternas, undefined);
  const view = publicOrder(order);
  assert.equal(view.cliente, undefined);
  assert.equal(view.notasInternas, undefined);
  assert.equal(view.pago.mpPaymentId, undefined);
});

test("a rejected attempt cannot undo another payment and refunds are reconciled", () => {
  const order = { total: 1200, pago: { estado: "acreditado", mpPaymentId: 5 } };
  const refund = { transaction_amount: 1200, currency_id: "ARS", id: 5, status: "refunded" };
  assert.equal(acceptPayment(order, refund), true);
  assert.equal(acceptPayment(order, { ...refund, id: 4, status: "rejected" }), false);
  assert.equal(acceptPayment(order, { ...refund, currency_id: "USD" }), false);
  assert.equal(acceptPayment(order, { ...refund, transaction_amount: 1100 }), false);
});

test("group limits, optional extras and identical names preserve the selected price", () => {
  const item = { nombre: "Combo", gruposOpciones: [
    { nombre: "Guarnición", min: 1, max: 1, ingredientes: [
      { id: 1, nombre: "Papas", on: false, extra: 500 }, { id: 2, nombre: "Ensalada" }] },
    { nombre: "Extra", ingredientes: [{ id: 3, nombre: "Papas", on: false, extra: 300 }] },
  ] };
  const { selected } = resolveIngredients(item, [{ id: 1 }, { id: 3, extra: 0 }]);
  assert.deepEqual(selected.map(option => option.extra), [500, 300]);
  assert.throws(() => resolveIngredients(item, []));
  assert.throws(() => resolveIngredients(item, [{ id: 1 }, { id: 2 }]));
  assert.throws(() => resolveIngredients(item, [{ id: 1 }, { id: 1 }]));
});

test("offline queue preserves the oldest operation beyond 250 entries", () => {
  let queue = [];
  for (let id = 1; id <= 251; id++) {
    queue = enqueueOfflineMutation(queue, { type: "pedido:create", payload: { id } });
  }
  assert.equal(writeOfflineQueue(queue).length, 251);
  assert.equal(queue[0].entityId, "1");
});

import fs from "node:fs";
import vm from "node:vm";

test("una operación agregada durante el envío queda pendiente para la próxima sincronización", async () => {
  const app = fs.readFileSync(new URL("../src/app.jsx", import.meta.url), "utf8");
  const start = app.indexOf("  function queueOfflineMutation(");
  const end = app.indexOf("  useEffect(", start);
  const offlineQueueRef = { current: [] };
  const sent = [];
  const connection = [];
  const noop = () => {};
  const { queueOfflineMutation, flushOfflineQueue } = vm.runInNewContext(
    app.slice(start, end) + "\n({ queueOfflineMutation, flushOfflineQueue })", {
      navigator: { onLine: true }, setIsOnline: value => connection.push(value),
      dbEnabled: true, dbReady: true, offlineQueueRef, offlineSyncRunningRef: { current: false },
      syncPedidosNowRef: {}, enqueueOfflineMutation, writeOfflineQueue, setOfflineQueue: noop,
      setOfflineSyncState: noop, notify: noop, createPedido: async order => {
        sent.push(order.id);
        return { data: order };
      },
    });
  queueOfflineMutation({ type: "pedido:create", payload: { id: 1 } });
  const first = flushOfflineQueue();
  queueOfflineMutation({ type: "pedido:create", payload: { id: 2 } });
  await first;
  assert.deepEqual(sent, [1]);
  assert.equal(offlineQueueRef.current.length, 1);
  assert.equal(offlineQueueRef.current[0].entityId, "2");
  await flushOfflineQueue();
  assert.deepEqual(sent, [1, 2]);
  assert.deepEqual(connection, [true]);
});
