import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
const implementation = source.slice(source.indexOf('  function persistComercio('), source.indexOf('  function retryCommerceSave('));
function setup({ enabled = true } = {}) {
  let states = {};
  const requests = [];
  const context = {
    console: { error() {} }, dbEnabled: enabled, dbReady: enabled,
    normalizeComercioModel: x => x, markComercioLocalDirty: x => x, buildComercioSyncSignature: JSON.stringify,
    isPlainObject: x => x && typeof x === 'object', setCommerceSaveStates: fn => { states = fn(states); },
    commerceSavePendingRef: { current: new Map() }, commerceSaveFailedRef: { current: new Map() },
    dirtyComercioStateRef: { current: new Map() }, comercioUpdateInFlightRef: { current: 0 },
    lastPersistComercioErrorAtRef: { current: 0 }, syncComerciosNowRef: { current() {} },
    setLastMenuSavedAt() {}, notify() {},
    updateComercio: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    upsertComercio: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
  };
  vm.createContext(context);
  vm.runInContext(implementation, context);
  return { context, requests, status: () => states[1], save: options => context.persistComercio({ id: 1 }, { nombre: 'Nuevo' }, options) };
}
test('no confirma guardado hasta que responde el servidor', async () => {
  const t = setup(); const promise = t.save();
  assert.equal(t.status(), 'saving');
  t.requests[0].resolve({ error: null }); await promise;
  assert.equal(t.status(), 'saved');
});
test('fallo de un cambio no se oculta por el éxito de otro; reintento recupera', async () => {
  const t = setup(); const first = t.save(); const second = t.save();
  t.requests[0].resolve({ error: { message: 'Sin conexión', status: 500 } }); await first;
  assert.equal(t.status(), 'saving');
  t.requests[1].resolve({ error: null }); await second;
  assert.equal(t.status(), 'error');
  const retry = t.save({ retryFailed: true });
  t.requests[2].resolve({ error: null }); await retry;
  assert.equal(t.status(), 'saved');
});
test('rechazo de red y modo local no aparentan guardado remoto', async () => {
  const t = setup(); const promise = t.save(); t.requests[0].reject(new Error('network')); await promise;
  assert.equal(t.status(), 'error');
  const local = setup({ enabled: false }); local.save(); assert.equal(local.status(), 'local');
});
