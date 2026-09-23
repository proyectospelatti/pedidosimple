import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
const normalizeComercioModelFn = source.slice(
  source.indexOf('function normalizeComercioModel('),
  source.indexOf('function getSubscriptionNotice(')
);

function getNormalizeFn() {
  const context = {
    console,
    EMPTY_TRANSFERENCIA_INFO: {},
    normalizeComercioContacto: c => c || {},
    normalizePedidoDemoradoUmbralMinutos: (_val, fallback) => fallback,
    normalizeMenuModel: m => m || [],
    normalizeEnviosModel: e => e || [],
  };
  vm.createContext(context);
  vm.runInContext(normalizeComercioModelFn, context);
  return context.normalizeComercioModel;
}

test('normalizeComercioModel preserva espacios y espacios al final en cierreTemporalNota', () => {
  const normalize = getNormalizeFn();

  // Caso 1: Espacios intermedios ("Cerrado por hoy")
  const c1 = normalize({ id: 1, cierreTemporalNota: "Cerrado por hoy" });
  assert.equal(c1.cierreTemporalNota, "Cerrado por hoy");

  // Caso 2: Espacio al final mientras el usuario escribe ("Cerrado ")
  const c2 = normalize({ id: 1, cierreTemporalNota: "Cerrado " });
  assert.equal(c2.cierreTemporalNota, "Cerrado ");

  // Caso 3: Múltiples palabras y espacios intermedios
  const c3 = normalize({ id: 1, cierreTemporalNota: "Cerrado por mantenimiento. Volvemos a las 20 hs." });
  assert.equal(c3.cierreTemporalNota, "Cerrado por mantenimiento. Volvemos a las 20 hs.");

  // Caso 4: Cadena vacía cuando el usuario borra la nota
  const c4 = normalize({ id: 1, cierreTemporalNota: "" });
  assert.equal(c4.cierreTemporalNota, "");
});

test('mapComercioModelToDbRow desactiva forzarCierre en contacto_json aunque contacto previo lo tuviera en true', async () => {
  const { mapComercioModelToDbRow, mapComercioDbRowToModel } = await import('../server/lib/utils.js');

  const comercioDeshabilitandoCierre = {
    id: 1,
    nombre: "Test",
    forzarCierre: false,
    contacto: {
      forzarCierre: true, // Estado previo guardado en contacto
      telefono: "11223344",
    },
  };

  const dbRow = mapComercioModelToDbRow(comercioDeshabilitandoCierre);
  assert.equal(dbRow.forzar_cierre, 0);

  const contactoSaved = JSON.parse(dbRow.contacto_json);
  assert.equal(contactoSaved.forzarCierre, false, "contacto_json debe guardar forzarCierre en false");

  const restored = mapComercioDbRowToModel({
    ...dbRow,
    forzar_cierre: 0,
    contacto_json: dbRow.contacto_json,
  });
  assert.equal(restored.forzarCierre, false, "El modelo restaurado debe tener forzarCierre en false");
});

