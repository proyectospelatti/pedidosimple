import test from "node:test";
import assert from "node:assert/strict";

import { getItemDiscountPercent, getItemUnidadesActivas } from "../src/lib/menuPricing.js";
test("getItemDiscountPercent detecta porcentaje explícito", () => {
  const item = { nombre: "Burger Promo", descuentoPorcentaje: 20 };
  assert.equal(getItemDiscountPercent(item), 20);
});

test("getItemDiscountPercent fallback para precioOriginal clásico", () => {
  const item = { nombre: "Burger Promo", precio: 8000, precioOriginal: 10000 };
  assert.equal(getItemDiscountPercent(item), 20);
});

test("getItemDiscountPercent retorna 0 cuando no hay descuento", () => {
  const item = { nombre: "Burger Normal", precio: 10000 };
  assert.equal(getItemDiscountPercent(item), 0);
});

test("getItemUnidadesActivas aplica porcentaje global a todas las variantes", () => {
  const item = {
    nombre: "Hamburguesa Fuego",
    descuentoPorcentaje: 20,
    unidades: [
      { id: 1, nombre: "Simple", precio: 10000, on: true },
      { id: 2, nombre: "Doble", precio: 12000, on: true },
      { id: 3, nombre: "Triple", precio: 14000, on: true },
    ],
  };

  const unidades = getItemUnidadesActivas(item);
  assert.equal(unidades.length, 3);

  // Simple: 10000 - 20% = 8000; tachado: 10000
  assert.equal(unidades[0].nombre, "Simple");
  assert.equal(unidades[0].precio, 8000);
  assert.equal(unidades[0].precioOriginal, 10000);

  // Doble: 12000 - 20% = 9600; tachado: 12000
  assert.equal(unidades[1].nombre, "Doble");
  assert.equal(unidades[1].precio, 9600);
  assert.equal(unidades[1].precioOriginal, 12000);

  // Triple: 14000 - 20% = 11200; tachado: 14000
  assert.equal(unidades[2].nombre, "Triple");
  assert.equal(unidades[2].precio, 11200);
  assert.equal(unidades[2].precioOriginal, 14000);
});

test("getItemUnidadesActivas conserva precios normales cuando no hay descuento", () => {
  const item = {
    nombre: "Hamburguesa Normal",
    unidades: [
      { id: 1, nombre: "Simple", precio: 10000, on: true },
      { id: 2, nombre: "Doble", precio: 12000, on: true },
    ],
  };

  const unidades = getItemUnidadesActivas(item);
  assert.equal(unidades[0].precio, 10000);
  assert.equal(unidades[0].precioOriginal, undefined);
  assert.equal(unidades[1].precio, 12000);
  assert.equal(unidades[1].precioOriginal, undefined);
});
