import { allocate, balance } from '../../src/lib/tableService.js';

const text = (s, max=100) => String(s ?? '').trim().slice(0,max);
const array = a => Array.isArray(a) ? a : [];
const validKey = s => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
const conflict = () => {
  throw Object.assign(new Error('Revisá los pagos de la mesa antes de continuar.'), {status:409});
};

export function normalizeService(input, items, normalizeItem, history=false) {
  if (!input) return {};
  const pagos = [];
  const ids = new Set();
  for (const p of array(input.pagos)) {
    const lineas = p?.lineas && allocate({items, servicio:{pagos}},p.centavos,p.lineas);
    if (!lineas || !validKey(p.id) || ids.has(p.id) || !['efectivo','tarjeta','transferencia','otro'].includes(p.metodo)) conflict();
    ids.add(p.id);
    pagos.push({id:p.id,nombre:text(p.nombre),metodo:p.metodo,centavos:p.centavos,lineas,hora:text(p.hora),autor:text(p.autor)});
  }
  if (history) return {servicio:{pagos}};
  const rondas = array(input.rondas).map(r=>{
    const lines = array(r?.items).map(normalizeItem).filter(Boolean);
    const sectors = new Set(lines.map(i=>i.sector));
    return {id:text(r?.id),hora:text(r?.hora),autor:text(r?.autor),items:lines,
      listos:[...new Set(array(r?.listos).filter(s=>sectors.has(s)))],entregada:r?.entregada===true};
  });
  const qr = validKey(input.qr) ? input.qr : '';
  const solicitudes = array(input.solicitudes).filter(s=>validKey(s?.id)).slice(0,20)
    .map(s=>({id:s.id,producto:Number(s.producto),nombre:text(s.nombre),cantidad:Number(s.cantidad),nota:text(s.nota,180)}));
  return {servicio:{pagos,rondas,qr,solicitudes,llamada:!!input.llamada,pedidos:!!input.pedidos,
    personas:Math.max(1,Math.min(999,Math.trunc(input.personas)||1))}};
}

export function checkPayments(before, after) {
  for (const [id, cuenta] of Object.entries(before.cuentas)) {
    const prior = cuenta.servicio?.pagos;
    if (!prior?.length) continue;
    const next = after.cuentas[id] || after.historial.find(h=>String(h.mesaId)===id && h.abiertaEn===cuenta.abiertaEn && h.estadoCierre==='cerrada');
    if (!next || JSON.stringify(next.servicio?.pagos?.slice(0,prior.length)) !== JSON.stringify(prior) || balance(next)<0) conflict();
  }
}

// The guest's QR is scoped to one open bill. Guests never write prices or account items.
export function guestAction(cuenta, body, menu) {
  const s = cuenta?.servicio;
  if (!validKey(body?.token) || !s || s.qr !== body.token) return null;
  const action = body.action;
  if (action === 'llamar') s.llamada = true;
  else if (action === 'cuenta') cuenta.pideCuenta = true;
  else if (action === 'pedir') {
    if (!s.pedidos || !validKey(body.id)) return null;
    if (!s.solicitudes.some(x=>x.id===body.id)) {
      const product = menu.find(i=>Number(i.id)===Number(body.producto));
      if (!product || !Number.isInteger(body.cantidad) || body.cantidad<1 || body.cantidad>20 || s.solicitudes.length>=20) return null;
      s.solicitudes.push({id:body.id,producto:Number(product.id),nombre:text(product.nombre),cantidad:body.cantidad,nota:text(body.nota,180)});
    }
  } else if (action !== 'ver') return null;
  return {llamada:s.llamada,pideCuenta:cuenta.pideCuenta,pedidos:s.pedidos,saldo:balance(cuenta)/100,
    items:cuenta.items.map(({nombre,qty,precio})=>({nombre,qty,precio})),
    menu:menu.map(({id,nombre,precio})=>({id,nombre,precio}))};
}
