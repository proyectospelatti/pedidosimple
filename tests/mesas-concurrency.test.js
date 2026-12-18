import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMesasChanges } from '../src/lib/mesasConcurrency.js';
const initial = () => ({ mesas: [{ id: 1, estado: 'libre' }, { id: 2, estado: 'libre' }], cuentas: {}, historial: [], objetos: [], plano: {}, sectores: [] });
test('dos mozos en mesas diferentes no pierden cuentas ni estados', () => {
  const base = initial(), a = initial(), b = initial();
  a.mesas[0].estado = 'ocupada'; a.cuentas[1] = { items: ['pedido A'] };
  b.mesas[1].estado = 'ocupada'; b.cuentas[2] = { items: ['pedido B'] };
  const result = mergeMesasChanges(base, b, a);
  assert.equal(result.mesas[0].estado, 'ocupada');
  assert.equal(result.mesas[1].estado, 'ocupada');
  assert.deepEqual(result.cuentas, { 1: a.cuentas[1], 2: b.cuentas[2] });
});
test('dos cambios distintos en la misma mesa producen conflicto sin sobrescribir', () => {
  const base = initial(), a = initial(), b = initial();
  a.cuentas[1] = { items: ['A'] }; b.cuentas[1] = { items: ['B'] };
  assert.throws(() => mergeMesasChanges(base, b, a), { code: 'MESAS_CONFLICT', status: 409 });
  assert.deepEqual(a.cuentas[1].items, ['A']);
});
test('reintento idéntico es idempotente y los bloqueos no producen conflictos', () => {
  const base = initial(), changed = initial();
  changed.cuentas[1] = { items: ['A'] };
  changed.mesas[0].bloqueo = { ownerTab: 'uno' };
  const remote = structuredClone(changed); remote.mesas[0].bloqueo = { ownerTab: 'dos' };
  assert.deepEqual(mergeMesasChanges(base, changed, remote).cuentas, changed.cuentas);
});
test('cierres de mesas diferentes conservan ambas entradas de historial', () => {
  const base = initial(), a = initial(), b = initial();
  a.historial.push({ mesaId: 1, total: 100 }); b.historial.push({ mesaId: 2, total: 200 });
  assert.equal(mergeMesasChanges(base, b, a).historial.length, 2);
});
test('un cliente antiguo sin base no puede reemplazar el salón', () => {
  assert.throws(() => mergeMesasChanges(null, initial(), initial()), { code: 'MESAS_BASE_REQUIRED' });
});

test('un segundo cierre de la misma apertura entra en conflicto y el reintento idéntico es seguro',()=>{
  const base=initial(), a=initial(), b=initial();
  base.cuentas[1]={abiertaEn:'2026-10-10T12:00:00Z',items:[]};
  a.historial.push({mesaId:1,abiertaEn:base.cuentas[1].abiertaEn,cerradaEn:'2026-10-10T13:01:00Z'});
  b.historial.push({...a.historial[0],cerradaEn:'2026-10-10T13:02:00Z'});
  assert.throws(()=>mergeMesasChanges(base,b,a),{status:409});
  assert.equal(mergeMesasChanges(base,a,a).historial.length,1);
});
