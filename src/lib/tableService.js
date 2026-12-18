// Integer cents keep allocations exact even when the bill doesn't divide evenly.
export const cents = value => Math.round((Number(value) || 0) * 100);
export const lineTotal = item => cents(item.precio) * item.qty;
export const paid = account => (account?.servicio?.pagos || []).reduce((sum, p) => sum + p.centavos, 0);
export const balance = account => (account?.items || []).reduce((sum, i) => sum + lineTotal(i), 0) - paid(account);
export function remaining(account, item) {
  return lineTotal(item) - (account.servicio?.pagos || []).reduce((sum, p) => sum + (p.lineas[item.id] || 0), 0);
}

export function allocate(account, amount, selection = {}) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > balance(account)) return null;
  const explicit = Object.keys(selection).length > 0;
  const result = {};
  let left = amount;
  for (const item of account.items) {
    const available = remaining(account, item);
    const take = explicit ? selection[item.id] || 0 : Math.min(left, available);
    if (!Number.isSafeInteger(take) || take < 0 || take > available || take > left) return null;
    if (take) result[item.id] = take;
    left -= take;
  }
  return left === 0 ? result : null;
}

export function pendingItems(account) {
  return (account?.items || []).map(i => ({...i, qty:i.qty - (i.enviados || 0)})).filter(i => i.qty > 0);
}
export function sendRound(account, id, time, actor) {
  const items = pendingItems(account);
  if (!items.length) return account;
  const rounds = account.servicio?.rondas || [];
  const round = {id, hora:time, autor:actor, items, listos:[], entregada:false};
  return {...account, items:account.items.map(i=>({...i,enviados:i.qty})),
    servicio:{...account.servicio, rondas:[...rounds,round]}};
}

export function tableStatus(account) {
  const service = account?.servicio;
  if (account?.pideCuenta) return 'Solicita cuenta';
  if (service?.llamada) return 'Llama al mozo';
  if (service?.solicitudes?.length) return 'Pedido QR';
  const active = service?.rondas?.filter(r=>!r.entregada) || [];
  if (active.some(r=>r.listos.length)) return 'Pedido listo';
  if (pendingItems(account).length) return 'Por enviar';
  if (active.length) return 'En preparación';
  return '';
}

export function serviceKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,'0')).join('');
}
