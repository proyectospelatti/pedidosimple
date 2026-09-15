import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUTH_AMERICA, commerceLocation, commerceZone, zonedClock, commerceDateKey } from '../src/lib/commerceTime.js';
import { whatsappNumber } from '../src/lib/commercePhone.js';
import { isAbiertoAhora, isMenuItemAvailableNow, getScheduleToday } from '../src/lib/itemAvailability.js';
import { normalizeComercioContacto } from '../server/lib/utils.js';

test('13 países y todas las regiones seleccionables producen una hora válida', () => {
  assert.equal(SOUTH_AMERICA.length, 13);
  for (const [pais, , zones] of SOUTH_AMERICA) for (const [zonaHoraria] of zones) {
    assert.equal(commerceZone({ contacto: { pais, zonaHoraria } }), zonaHoraria);
    for (const date of ['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z']) {
      const clock = zonedClock(new Date(date), zonaHoraria);
      assert.ok(clock.dow >= 0 && clock.dow <= 6 && clock.mins >= 0 && clock.mins < 1440);
    }
  }
});
test('comercios existentes mantienen Buenos Aires y sus franjas sin cambios', () => {
  const horarios = [{ dia: 'Lunes a viernes', hora: '08:00 12:00' }, { dia: 'Lunes a viernes', hora: '18:00 23:00' }, { dia: 'Sábado', hora: '20:00 02:00' }];
  const input = { horarios, telefono: '123' };
  const snapshot = JSON.stringify(input);
  const result = normalizeComercioContacto(input);
  assert.equal(result.zonaHoraria, 'America/Argentina/Buenos_Aires');
  assert.deepEqual(result.horarios, horarios);
  assert.equal(JSON.stringify(input), snapshot);
  // Compare the previous server clock for every hour over a whole year.
  const legacy = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (let hour = 0; hour < 8760; hour++) {
    const date = new Date(Date.UTC(2026, 0, 1, hour));
    const parts = legacy.formatToParts(date);
    const get = type => parts.find(p => p.type === type).value;
    assert.deepEqual(zonedClock(date), { dow: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(get('weekday')), mins: Number(get('hour')) * 60 + Number(get('minute')) });
  }
});
test('país y región sobreviven a la normalización de persistencia', () => {
  const input = { pais: 'EC', zonaHoraria: 'Pacific/Galapagos', horarios: [{ dia: 'lunes', hora: '09:00 18:00' }] };
  assert.deepEqual(commerceLocation(normalizeComercioContacto(input)), commerceLocation(input));
  assert.equal(commerceZone({ pais: 'EC', zonaHoraria: 'invalid' }), 'America/Guayaquil');
});
test('apertura y productos usan la zona del comercio y no la del proceso', () => {
  const horarios = [{ dia: 'lunes', hora: '09:00 10:00' }];
  const now = new Date('2026-09-14T12:30:00Z');
  assert.equal(isAbiertoAhora(horarios, now), true);
  assert.equal(isAbiertoAhora(horarios, now, 'America/Lima'), false);
  assert.equal(isAbiertoAhora(horarios, new Date('2026-09-14T14:30:00Z'), 'America/Lima'), true);
  assert.equal(isMenuItemAvailableNow({ horarios }, { now, timeZone: 'America/Lima' }), false);
  assert.equal(isMenuItemAvailableNow({ horarios: [], on: false }, { now }), false);
  assert.equal(isMenuItemAvailableNow({ horarios: [] }, { now }), true);
});
test('cambio de día, horario de verano y regiones independientes', () => {
  const date = new Date('2026-09-14T02:00:00Z');
  assert.equal(zonedClock(date, 'America/Lima').dow, 0);
  assert.equal(zonedClock(new Date('2026-07-15T12:00:00Z'), 'America/Santiago').mins, 480);
  assert.equal(zonedClock(new Date('2026-01-15T12:00:00Z'), 'America/Santiago').mins, 540);
  assert.equal(zonedClock(new Date('2026-07-15T12:00:00Z'), 'America/Asuncion').mins, 540);
  assert.equal(zonedClock(new Date('2026-07-15T12:00:00Z'), 'America/Coyhaique').mins, 540);
  assert.equal(zonedClock(date, 'Pacific/Galapagos').mins, 1200);
  assert.equal(zonedClock(new Date('2026-09-14T18:00:00Z'), 'America/Costa_Rica').mins, 720);
});

test('horario nocturno pertenece al día en que abre, incluyendo cambio de semana', () => {
  const schedule = [{ dia: 'viernes', hora: '20:00 02:00' }];
  for (const [date, expected] of [['2026-09-11T04:00Z', false], ['2026-09-11T22:59Z', false], ['2026-09-11T23:00Z', true], ['2026-09-12T04:59Z', true], ['2026-09-12T05:00Z', false]]) {
    assert.equal(isAbiertoAhora(schedule, new Date(date)), expected, date);
  }
  assert.equal(isAbiertoAhora([{ dia: 'domingo', hora: '22:00 03:00' }], new Date('2026-09-14T05:00Z')), true);
  assert.equal(isAbiertoAhora([{ dia: 'lunes a viernes', hora: '20:00 02:00' }], new Date('2026-09-12T04:00Z')), true);
  assert.equal(isAbiertoAhora([{ dia: 'viernes', hora: '20:00 00:00' }], new Date('2026-09-12T03:00Z')), false);
  assert.equal(isAbiertoAhora([{ dia: 'viernes', hora: '24 horas' }], new Date('2026-09-12T03:00Z')), false);
});
test('fechas de reportes y teléfonos respetan el país sin alterar datos guardados', () => {
  assert.equal(commerceDateKey('2026-09-14T03:30Z', { pais: 'PE' }), '2026-09-13');
  assert.equal(commerceDateKey('2026-09-14T03:30Z'), '2026-09-14');
  assert.equal(commerceDateKey('2026-09-14', { pais: 'PE' }), '2026-09-14');
  assert.equal(whatsappNumber('+51 912 345 678', { pais: 'AR' }), '51912345678');
  assert.equal(whatsappNumber('912345678', { pais: 'PE' }), '51912345678');
  assert.equal(whatsappNumber('11 2345 6789'), '541123456789');
  assert.equal(whatsappNumber('542352487435'), '542352487435');
  assert.equal(whatsappNumber('0051 912345678'), '51912345678');
  assert.equal(whatsappNumber('123'), '');
});

test('horario que cruza medianoche no duplica franjas para display', () => {
  const schedule = [{ dia: 'lunes a domingo', hora: '07:00 a 01:45' }];
  const today = getScheduleToday(schedule, new Date('2026-09-15T18:00:00Z'), 'America/Costa_Rica');
  assert.ok(today);
  assert.equal(today.franjas.length, 1);
  assert.equal(today.franjas[0].hora, '07:00 a 01:45');
  assert.equal(today.parsedFranjas.length, 2);
});
