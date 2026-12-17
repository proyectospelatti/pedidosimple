export function publicOrder(order) {
  const { id, comercioId, estado, hora, createdAt, updatedAt, trackingToken, total, items,
    rechazado, motivoRechazoTexto, calificacion, calificacionAt } = order;
  const { metodo, estado: paymentState, transferencia, comprobanteWhatsapp,
    comprobanteTransferenciaRecibido, descuentoMonto, recargoMonto, descuentoCupon, montoCon, cambio } = order.pago || {};
  const { tipo, costo } = order.envio || {};
  return { id, comercioId, estado, hora, createdAt, updatedAt, trackingToken, total, items,
    rechazado, motivoRechazoTexto, calificacion, calificacionAt, envio: { tipo, costo },
    pago: { metodo, estado: paymentState, transferencia, comprobanteWhatsapp,
      comprobanteTransferenciaRecibido, descuentoMonto, recargoMonto, descuentoCupon, montoCon, cambio } };
}

export function publicInput(input) {
  const { id, comercioId, items, envio, cupon, codigoCupon, trackingToken } = input;
  const { nombre, telefono, direccion, referencia, comentario, email } = input.cliente || {};
  const { metodo, id: methodId, montoCon, cupon: paymentCoupon } = input.pago || {};
  return { id, comercioId, items, envio, cupon, codigoCupon, trackingToken,
    estado: "pendiente", cliente: { nombre, telefono, direccion, referencia, comentario, email },
    pago: { id: methodId, metodo, montoCon, cupon: paymentCoupon } };
}

export function acceptPayment(order, payment) {
  const previous = order.pago || {};
  if (payment.currency_id !== "ARS" || !(order.total > 0) ||
      Math.round(Number(payment.transaction_amount) * 100) !== Math.round(order.total * 100)) return false;
  if (previous.estado === "acreditado" && String(previous.mpPaymentId) !== String(payment.id)) return false;
  if (String(previous.mpPaymentId) === String(payment.id)) {
    if (Date.parse(previous.mpProviderUpdatedAt) >= Date.parse(payment.date_last_updated)) return false;
    if (previous.estado === "acreditado" && !["refunded", "charged_back"].includes(payment.status)) return false;
  }
  return true;
}

import { getItemGruposOpciones } from "../../src/lib/pedidoCustomizations.js";

export class OrderValidationError extends Error {}

export function resolveIngredients(item, requested, manual = false) {
  const groups = getItemGruposOpciones(item);
  const options = groups.flatMap(group => group.ingredientes);
  const chosen = new Set();
  for (const entry of requested) {
    const name = String(entry?.nombre ?? entry).trim().toLowerCase();
    const matches = options.filter(option => entry?.id != null
      ? String(option.id) === String(entry.id)
      : option.nombre.toLowerCase() === name && (!entry?.grupoNombre || entry.grupoNombre === option.grupoNombre));
    if (matches.length !== 1 || chosen.has(matches[0])) {
      throw new OrderValidationError("Revisá las opciones de " + item.nombre);
    }
    chosen.add(matches[0]);
  }
  if (!manual) {
    for (const group of groups) {
      const count = group.ingredientes.filter(option => chosen.has(option)).length;
      if (count < group.min || (group.max && count > group.max) ||
          group.ingredientes.some(option => !option.removable && !chosen.has(option))) {
        throw new OrderValidationError("Revisá la selección de " + group.nombre + " en " + item.nombre);
      }
    }
  }
  const detail = ({ id, nombre, grupoNombre, extra }) => ({ id, nombre, grupoNombre, ...(extra ? { extra } : {}) });
  return {
    selected: [...chosen].map(detail),
    removed: options.filter(option => option.on && option.removable && !chosen.has(option)).map(detail),
  };
}
