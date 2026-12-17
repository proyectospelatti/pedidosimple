// A lost response is ambiguous. Repeat the same ID/token until the API returns a receipt.
// Only a digest and the two identifiers survive a reload in this tab.
const memory = new Map();
const inFlight = new Map();
const lifetime = 24 * 60 * 60 * 1000;

function remember(key, value) {
  if (value) memory.set(key, value);
  else memory.delete(key);
  try {
    if (!key.startsWith('order-retry:')) return;
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch { /* Private browsing can disable sessionStorage. Keep the in-memory key. */ }
}

export async function submitOrder(order, { digest, generateId, generateToken, send }) {
  for (const [key, attempt] of memory) {
    if (attempt.expires <= Date.now() && !inFlight.has(key)) remember(key, null);
  }
  const { hora, createdAt, fechaDia, ...content } = order;
  // Opening hours and display labels can refresh while the checkout is open.
  if (content.envio) {
    const { id, tipo, costo } = content.envio;
    content.envio = { id, tipo, costo };
  }
  const serialized = JSON.stringify(content, (key, value) => {
    if (key === 'grupoNombre' || key === 'tituloUnidades') return undefined;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]));
  });
  const hash = await digest(serialized).catch(() => '');
  const key = hash ? 'order-retry:' + hash : 'memory:' + serialized;
  if (inFlight.has(key)) return inFlight.get(key);
  const request = async () => {
    let attempt = memory.get(key);
    if (hash && !attempt) {
      try { attempt = JSON.parse(sessionStorage.getItem(key)); } catch { /* No stored receipt. */ }
    }
    if (!Number.isSafeInteger(attempt?.id) || !/^[0-9a-f]{36}$/.test(attempt?.trackingToken) || !(attempt.expires > Date.now())) {
      attempt = {id:generateId(), trackingToken:generateToken(), expires:Date.now()+lifetime};
      remember(key, attempt);
    }
    const payload = {...order, id:attempt.id, trackingToken:attempt.trackingToken};
    let response;
    try {
      response = await send(payload);
    } catch (error) {
      response = {error};
    }
    const {data, error} = response || {};
    if (error && error.status >= 400 && error.status < 500 && error.status !== 408) {
      if (error.status === 409) remember(key, null);
      return {ok:false, error};
    }
    if (error || Number(data?.id) !== payload.id || data?.trackingToken !== payload.trackingToken) {
      const uncertain = new Error('No recibimos la confirmación del servidor. El pedido podría haber llegado. Mantené esta pestaña abierta y volvé a confirmar con los mismos datos cuando tengas conexión.');
      uncertain.status = error?.status || 0;
      return {ok:false, error:uncertain};
    }
    remember(key,null);
    return {ok:true, data, payload};
  };
  const pending = request().finally(() => inFlight.delete(key));
  inFlight.set(key, pending);
  return pending;
}
