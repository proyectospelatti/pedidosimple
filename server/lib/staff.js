import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { query, queryOne, transaction } from './mysql.js';

const derive = promisify(crypto.scrypt);
const digest = token => crypto.createHash('sha256').update(token).digest('hex');
const hashPin = async (id, pin) => (await derive(pin, 'PedidoSimple/staff/' + id, 32)).toString('hex');
export const staffRole = role => role === 'delivery' || role === 'mozo';
export const validPin = pin => typeof pin === 'string' && /^\d{8}$/.test(pin);

export function staffActor(row) {
  const id = 'pin:' + row.id;
  return { id, comercioId: Number(row.comercio_id), role: row.role, usuario: id,
    nombre: row.nombre + ' ' + row.apellido, activo: Boolean(row.enabled) };
}

export async function changePin(comercioId, input, run = transaction) {
  const { role, action } = input;
  if (!staffRole(role) || !['generate','rotate','revoke'].includes(action)) return null;
  const nombre = typeof input.nombre === 'string' ? input.nombre.trim() : '';
  const apellido = typeof input.apellido === 'string' ? input.apellido.trim() : '';
  if (action === 'generate' && (!nombre || !apellido || nombre.length > 80 || apellido.length > 80)) return null;
  return run(async execute => {
    const id = action === 'generate' ? crypto.randomUUID() : String(input.id || '').replace(/^pin:/, '');
    const [store] = await execute('SELECT id FROM comercios WHERE id=? FOR UPDATE', [comercioId]);
    if (!store) return null;
    if (action !== 'generate') {
      const [row] = await execute('SELECT id FROM comercio_staff_pin WHERE id=? AND comercio_id=? AND role=? FOR UPDATE', [id, comercioId, role]);
      if (!row) return null;
      await execute('DELETE FROM comercio_staff_session WHERE staff_id=?', [id]);
    }
    let pin, hash = null;
    if (action !== 'revoke') {
      do {
        pin = String(crypto.randomInt(10000000, 100000000));
        hash = await hashPin(comercioId, pin);
      } while ((await execute('SELECT id FROM comercio_staff_pin WHERE comercio_id=? AND pin_hash=?', [comercioId, hash])).length);
    }
    if (action === 'generate') {
      await execute('INSERT INTO comercio_staff_pin (id,comercio_id,role,nombre,apellido,pin_hash) VALUES (?,?,?,?,?,?)', [id, comercioId, role, nombre, apellido, hash]);
    } else {
      await execute('UPDATE comercio_staff_pin SET pin_hash=? WHERE id=?', [hash, id]);
    }
    const [person] = await execute('SELECT *,pin_hash IS NOT NULL AS enabled FROM comercio_staff_pin WHERE id=?', [id]);
    return { person: staffActor(person), pin };
  });
}

const attempts = new Map();
export function allowStaffLogin(ip, now = Date.now()) {
  const bucket = attempts.get(ip);
  if (bucket && bucket.until > now) return ++bucket.count <= 5;
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  attempts.set(ip, { count: 1, until: now + 60000 });
  return true;
}

export function creditStaffLogin(ip) {
  const bucket = attempts.get(ip);
  if (bucket && bucket.count > 0) bucket.count--;
}

export async function loginStaff(comercioId, role, pin, run = transaction) {
  if (!comercioId || !staffRole(role) || !validPin(pin)) return null;
  const hash = await hashPin(comercioId, pin);
  return run(async execute => {
    const [row] = await execute('SELECT *,1 AS enabled FROM comercio_staff_pin WHERE comercio_id=? AND role=? AND pin_hash=? FOR UPDATE', [comercioId, role, hash]);
    if (!row) return null;
    const token = crypto.randomBytes(32).toString('hex');
    await execute('DELETE FROM comercio_staff_session WHERE expires_at <= NOW()');
    await execute('INSERT INTO comercio_staff_session (token_hash,staff_id,expires_at) VALUES (?,?,NOW() + INTERVAL 12 HOUR)', [digest(token), row.id]);
    return { ...staffActor(row), token };
  });
}

export async function staffSession(comercioId, role, token) {
  if (!staffRole(role) || !comercioId || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await queryOne('SELECT p.*,1 AS enabled FROM comercio_staff_session s JOIN comercio_staff_pin p ON p.id=s.staff_id WHERE s.token_hash=? AND p.comercio_id=? AND p.role=? AND p.pin_hash IS NOT NULL AND s.expires_at>NOW()', [digest(token), comercioId, role]);
  return row ? staffActor(row) : null;
}

export function logoutStaff(token) {
  return query('DELETE FROM comercio_staff_session WHERE token_hash=?', [digest(token)]);
}

export function permitsStaff(role, method, path) {
  if (method === 'GET' && path === '/api/comercios') return true;
  if (role === 'mozo') return path.startsWith('/api/mesas/');
  return role === 'delivery' && ((method === 'GET' && path === '/api/pedidos') ||
    (method === 'PATCH' && /^\/api\/pedidos\/\d+$/.test(path)));
}
