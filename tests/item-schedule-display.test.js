import test from "node:test";
import assert from "node:assert/strict";
import { formatHorarioDisplay, formatItemScheduleSummary, isMenuItemAvailableNow } from "../src/lib/itemAvailability.js";

test("formatHorarioDisplay: formatea horarios de apertura y cierre", () => {
  assert.equal(formatHorarioDisplay("19:00 23:00"), "19:00 a 23:00");
  assert.equal(formatHorarioDisplay("12:30 15:45"), "12:30 a 15:45");
  assert.equal(formatHorarioDisplay("Cerrado"), "Cerrado");
  assert.equal(formatHorarioDisplay("24 Horas"), "24 Horas");
});

test("formatItemScheduleSummary: genera resumen adecuado si está fuera de horario", () => {
  const itemConHorario = {
    nombre: "Promo Nocturna",
    horarios: [
      { dia: "Viernes y sabados", hora: "21:00 02:00" },
      { dia: "Domingos", hora: "20:00 23:30" }
    ]
  };
  const summary = formatItemScheduleSummary(itemConHorario);
  assert.ok(summary.length > 0);
  assert.ok(summary.includes("21:00 a 02:00") || summary.includes("20:00 a 23:30") || summary.includes("Hoy:"));
});

test("isMenuItemAvailableNow: respeta horarios personalizados del producto", () => {
  const item = {
    nombre: "Almuerzo Ejecutivo",
    horarios: [{ dia: "Lunes a viernes", hora: "12:00 15:00" }]
  };
  // Martes a las 13:00 (dentro)
  const fechaDentro = new Date("2026-09-22T13:00:00-03:00");
  // Martes a las 18:00 (fuera)
  const fechaFuera = new Date("2026-09-22T18:00:00-03:00");

  assert.equal(isMenuItemAvailableNow(item, { now: fechaDentro, timeZone: "America/Argentina/Buenos_Aires" }), true);
  assert.equal(isMenuItemAvailableNow(item, { now: fechaFuera, timeZone: "America/Argentina/Buenos_Aires" }), false);
});
