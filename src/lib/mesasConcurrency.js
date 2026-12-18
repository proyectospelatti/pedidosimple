function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().filter(key => key !== 'bloqueo').map(key => [key, stable(value[key])]));
  return value;
}
const equal = (a, b) => JSON.stringify(stable(a ?? null)) === JSON.stringify(stable(b ?? null));

// Three-way merge: only changes made since this client's last acknowledged state
// may replace remote data. Different tables merge; the same table conflicts.
export function mergeMesasChanges(base, incoming, current) {
  if (!base || typeof base !== 'object') {
    const error = new Error('Actualizá la aplicación antes de guardar mesas. Se conservan tus cambios locales.');
    error.status = 409;
    error.code = 'MESAS_BASE_REQUIRED';
    throw error;
  }
  const conflict = () => {
    const error = new Error('Otra persona modificó estas mesas. Tus cambios siguen guardados en este dispositivo; revisá el conflicto antes de sincronizar.');
    error.status = 409;
    error.code = 'MESAS_CONFLICT';
    throw error;
  };
  const choose = (previous, local, remote) => {
    if (equal(previous, local)) return remote;
    if (equal(previous, remote) || equal(local, remote)) return local;
    return conflict();
  };
  const tables = state => new Map((state.mesas || []).map(mesa => [String(mesa.id), { mesa, cuenta: state.cuentas?.[String(mesa.id)] ?? null }]));
  const before = tables(base), local = tables(incoming), remote = tables(current);
  const merged = new Map();
  for (const id of new Set([...before.keys(), ...local.keys(), ...remote.keys()])) {
    const value = choose(before.get(id), local.get(id), remote.get(id));
    if (value) merged.set(id, value);
  }
  const cuentas = {};
  for (const [id, value] of merged) if (value.cuenta != null) cuentas[id] = value.cuenta;
  const historyKey = entry => JSON.stringify(stable(entry));
  const previousHistory = new Set((base.historial || []).map(historyKey));
  const localHistory = new Set((incoming.historial || []).map(historyKey));
  const remoteHistory = new Set((current.historial || []).map(historyKey));
  // Both terminals can produce the same empty table but different receipts.
  const visit = h => JSON.stringify([String(h.mesaId),h.abiertaEn]);
  const remoteClosures = new Map((current.historial || [])
    .filter(h=>h.abiertaEn && !previousHistory.has(historyKey(h)))
    .map(h=>[visit(h),historyKey(h)]));
  for (const entry of incoming.historial || []) {
    const other = remoteClosures.get(visit(entry));
    if (other && !previousHistory.has(historyKey(entry)) && other !== historyKey(entry)) conflict();
  }
  const appendOnly = [...previousHistory].every(key => localHistory.has(key) && remoteHistory.has(key));
  const historial = appendOnly
    ? [...new Map([...(current.historial || []), ...(incoming.historial || [])].map(entry => [historyKey(entry), entry])).values()]
    : choose(base.historial, incoming.historial, current.historial);
  return {
    mesas: [...merged.values()].map(value => value.mesa), cuentas,
    historial,
    objetos: choose(base.objetos, incoming.objetos, current.objetos),
    plano: choose(base.plano, incoming.plano, current.plano),
    sectores: choose(base.sectores, incoming.sectores, current.sectores),
  };
}
