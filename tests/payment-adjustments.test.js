import test from "node:test";
import assert from "node:assert/strict";

const EMPTY_TRANSFERENCIA_INFO = {
  titular: "",
  alias: "",
  cbu: "",
  cuit: "",
  whatsappComprobante: "",
  tipoAjuste: "ninguno",
  recargoPorcentaje: 0,
  descuentoPorcentaje: 0,
};

const EMPTY_EFECTIVO_INFO = {
  descuentoPorcentaje: 0,
};

function sanitizeTransferenciaInfo(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const rawRecargo = Math.min(100, Math.max(0, Math.round(Number(base.recargoPorcentaje) || 0)));
  const rawDescuento = Math.min(100, Math.max(0, Math.round(Number(base.descuentoPorcentaje) || 0)));
  let tipoAjuste = base.tipoAjuste;
  if (!tipoAjuste) {
    if (rawRecargo > 0) tipoAjuste = "recargo";
    else if (rawDescuento > 0) tipoAjuste = "descuento";
    else tipoAjuste = "ninguno";
  }

  const recargoPorcentaje = tipoAjuste === "recargo" ? rawRecargo : 0;
  const descuentoPorcentaje = tipoAjuste === "descuento" ? rawDescuento : 0;

  return {
    ...EMPTY_TRANSFERENCIA_INFO,
    ...base,
    titular: String(base.titular || "").trim(),
    alias: String(base.alias || "").trim(),
    cbu: String(base.cbu || "").trim(),
    cuit: String(base.cuit || "").trim(),
    whatsappComprobante: String(base.whatsappComprobante || "").trim(),
    tipoAjuste,
    recargoPorcentaje,
    descuentoPorcentaje,
  };
}

function sanitizeEfectivoInfo(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const descuentoPorcentaje = Math.min(100, Math.max(0, Math.round(Number(base.descuentoPorcentaje) || 0)));
  return {
    ...EMPTY_EFECTIVO_INFO,
    ...base,
    descuentoPorcentaje,
  };
}

function calculateOrderTotal({ subtotal, envioCosto = 0, metodo, transferenciaInfo, efectivoInfo }) {
  const totalBase = Math.max(0, subtotal) + Math.max(0, envioCosto);
  const esTransferencia = metodo.toLowerCase().includes("transfer");
  const esEfectivo = metodo.toLowerCase().includes("efectivo");

  let recargoTransferencia = 0;
  let descuentoTransferencia = 0;
  let descuentoEfectivo = 0;

  if (esTransferencia && transferenciaInfo) {
    if (transferenciaInfo.tipoAjuste === "recargo" && transferenciaInfo.recargoPorcentaje > 0) {
      recargoTransferencia = Math.round(totalBase * transferenciaInfo.recargoPorcentaje) / 100;
    } else if (transferenciaInfo.tipoAjuste === "descuento" && transferenciaInfo.descuentoPorcentaje > 0) {
      descuentoTransferencia = Math.round(totalBase * transferenciaInfo.descuentoPorcentaje) / 100;
    }
  }

  if (esEfectivo && efectivoInfo && efectivoInfo.descuentoPorcentaje > 0) {
    descuentoEfectivo = Math.round(totalBase * efectivoInfo.descuentoPorcentaje) / 100;
  }

  const total = Math.max(0, totalBase + recargoTransferencia - descuentoTransferencia - descuentoEfectivo);
  return {
    totalBase,
    recargoTransferencia,
    descuentoTransferencia,
    descuentoEfectivo,
    total,
  };
}

test("sanitizeTransferenciaInfo: maneja comercios existentes con recargo por defecto retrocompatible", () => {
  const sanitized = sanitizeTransferenciaInfo({
    alias: "mimodis.mp",
    recargoPorcentaje: 10,
  });
  assert.equal(sanitized.tipoAjuste, "recargo");
  assert.equal(sanitized.recargoPorcentaje, 10);
  assert.equal(sanitized.descuentoPorcentaje, 0);
});

test("sanitizeTransferenciaInfo: soporta descuento por transferencia", () => {
  const sanitized = sanitizeTransferenciaInfo({
    alias: "mimodis.mp",
    tipoAjuste: "descuento",
    descuentoPorcentaje: 15,
  });
  assert.equal(sanitized.tipoAjuste, "descuento");
  assert.equal(sanitized.descuentoPorcentaje, 15);
  assert.equal(sanitized.recargoPorcentaje, 0);
});

test("sanitizeTransferenciaInfo: sin ajuste limpia ambos porcentajes", () => {
  const sanitized = sanitizeTransferenciaInfo({
    tipoAjuste: "ninguno",
    recargoPorcentaje: 10,
    descuentoPorcentaje: 10,
  });
  assert.equal(sanitized.tipoAjuste, "ninguno");
  assert.equal(sanitized.recargoPorcentaje, 0);
  assert.equal(sanitized.descuentoPorcentaje, 0);
});

test("sanitizeEfectivoInfo: solo permite descuento de 0 a 100%", () => {
  assert.equal(sanitizeEfectivoInfo({ descuentoPorcentaje: 10 }).descuentoPorcentaje, 10);
  assert.equal(sanitizeEfectivoInfo({ descuentoPorcentaje: -5 }).descuentoPorcentaje, 0);
  assert.equal(sanitizeEfectivoInfo({ descuentoPorcentaje: 150 }).descuentoPorcentaje, 100);
  assert.equal(sanitizeEfectivoInfo({ descuentoPorcentaje: "invalid" }).descuentoPorcentaje, 0);
});

test("calculateOrderTotal: calcula recargo en transferencia correctamente", () => {
  const res = calculateOrderTotal({
    subtotal: 10000,
    envioCosto: 1000,
    metodo: "Transferencia bancaria",
    transferenciaInfo: { tipoAjuste: "recargo", recargoPorcentaje: 10 },
  });
  assert.equal(res.totalBase, 11000);
  assert.equal(res.recargoTransferencia, 1100);
  assert.equal(res.total, 12100);
});

test("calculateOrderTotal: calcula descuento en transferencia correctamente", () => {
  const res = calculateOrderTotal({
    subtotal: 10000,
    envioCosto: 1000,
    metodo: "Transferencia bancaria",
    transferenciaInfo: { tipoAjuste: "descuento", descuentoPorcentaje: 10 },
  });
  assert.equal(res.totalBase, 11000);
  assert.equal(res.descuentoTransferencia, 1100);
  assert.equal(res.total, 9900);
});

test("calculateOrderTotal: calcula descuento en efectivo correctamente", () => {
  const res = calculateOrderTotal({
    subtotal: 8000,
    envioCosto: 2000,
    metodo: "Efectivo",
    efectivoInfo: { descuentoPorcentaje: 15 },
  });
  assert.equal(res.totalBase, 10000);
  assert.equal(res.descuentoEfectivo, 1500);
  assert.equal(res.total, 8500);
});
