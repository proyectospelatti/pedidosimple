import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changePin, loginStaff, permitsStaff, allowStaffLogin, creditStaffLogin } from '../server/lib/staff.js';

test('solo se generan PIN con nombre y apellido válidos y un rol de equipo', async () => {
  const input = { action: 'generate', nombre: 'José', apellido: 'López', role: 'delivery' };
  for (const invalid of [{nombre:'   '}, {apellido:null}, {apellido:{}}, {role:'comercio'}, {nombre:'x'.repeat(81)}]) {
    assert.equal(await changePin(1, {...input, ...invalid}, assert.fail), null);
  }
});

test('los permisos y los límites de intentos se aplican por rol e IP', () => {
  assert.equal(permitsStaff('mozo','GET','/api/pedidos'), false);
  assert.equal(permitsStaff('delivery','PATCH','/api/pedidos/123'), true);
  assert.equal(permitsStaff('delivery','GET','/api/mesas/1'), false);
  for (const role of ['delivery','mozo']) assert.equal(permitsStaff(role,'POST','/api/staff/1/pins'), false);
  for (let i=0; i<5; i++) assert.ok(allowStaffLogin('a', 0));
  creditStaffLogin('a');
  assert.ok(allowStaffLogin('a', 0));
  assert.equal(allowStaffLogin('a', 0), false);
  assert.ok(allowStaffLogin('b', 0));
  assert.ok(allowStaffLogin('a', 60000));
});

test('dos personas tienen PIN distintos y sesiones independientes por comercio y rol', async t => {
  const sqlite = await import('node:sqlite').catch(() => null);
  if (!sqlite) return t.skip('La base temporal requiere Node 22.13 o superior');
  const db = new sqlite.DatabaseSync(':memory:');
  t.after(() => db.close());
  // Solo se adaptan las diferencias de dialecto para las pruebas locales.
  const schema = readFileSync(new URL('../server/migrations/staff_pins.mysql.sql', import.meta.url),'utf8')
    .replace('UNIQUE KEY uq_staff_pin', 'UNIQUE').replace('INDEX (expires_at),','');
  db.exec('CREATE TABLE comercios(id INTEGER PRIMARY KEY); INSERT INTO comercios VALUES(1),(2);' + schema);
  const run = work => work(async (sql, args=[]) => {
    const stmt = db.prepare(sql.replace(' FOR UPDATE','').replace('NOW() + INTERVAL 12 HOUR',"datetime('now','+12 hours')").replace('NOW()', 'CURRENT_TIMESTAMP'));
    return stmt.all(...args);
  });
  const persona = {action:'generate',nombre:' Ana ',apellido:' Ruiz ',role:'delivery'};
  const a = await changePin(1,persona,run);
  const b = await changePin(1,{...persona,nombre:'Eva',role:'mozo'},run);
  assert.equal(a.person.nombre,'Ana Ruiz');
  assert.match(a.pin,/^\d{8}$/);
  assert.notEqual(a.pin,b.pin);
  assert.equal(await loginStaff(2,'delivery',a.pin,run),null);
  assert.equal(await loginStaff(1,'mozo',a.pin,run),null);
  const session = await loginStaff(1,'delivery',a.pin,run);
  assert.equal(session.id,a.person.id);
  assert.equal((await loginStaff(1,'mozo',b.pin,run)).id,b.person.id);
  const sessions = () => db.prepare('SELECT * FROM comercio_staff_session').all();
  assert.equal(sessions().length,2);
  assert.ok(sessions().every(row => row.token_hash !== session.token));
  assert.ok(db.prepare('SELECT * FROM comercio_staff_pin').all().every(row => row.pin_hash.length===64));
  const rotation = {role:'delivery',id:a.person.id,action:'rotate'};
  assert.equal(await changePin(2,rotation,run),null);
  const rotated = await changePin(1,rotation,run);
  assert.equal(rotated.person.id,a.person.id);
  assert.equal(await loginStaff(1,'delivery',a.pin,run),null);
  assert.ok(await loginStaff(1,'delivery',rotated.pin,run));
  const revoked = await changePin(1,{...rotation,action:'revoke'},run);
  assert.equal(revoked.person.activo,false);
  assert.equal(await loginStaff(1,'delivery',rotated.pin,run),null);
  assert.deepEqual(sessions().map(row => 'pin:'+row.staff_id),[b.person.id]);
});
