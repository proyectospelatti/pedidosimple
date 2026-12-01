export const SOUTH_AMERICA = [
  ['AR', 'Argentina', [['America/Argentina/Buenos_Aires', 'Buenos Aires / Argentina']]],
  ['BO', 'Bolivia', [['America/La_Paz', 'La Paz']]],
  ['BR', 'Brasil', [['America/Sao_Paulo', 'Brasilia / São Paulo'], ['America/Manaus', 'Manaus / Amazonas'], ['America/Cuiaba', 'Cuiabá'], ['America/Campo_Grande', 'Campo Grande'], ['America/Porto_Velho', 'Porto Velho'], ['America/Boa_Vista', 'Boa Vista'], ['America/Rio_Branco', 'Acre'], ['America/Eirunepe', 'Amazonas occidental'], ['America/Noronha', 'Fernando de Noronha']]],
  ['CL', 'Chile', [['America/Santiago', 'Santiago / Chile continental'], ['America/Punta_Arenas', 'Magallanes'], ['America/Coyhaique', 'Aysén'], ['Pacific/Easter', 'Isla de Pascua']]],
  ['CO', 'Colombia', [['America/Bogota', 'Bogotá']]],
  ['CR', 'Costa Rica', [['America/Costa_Rica', 'Costa Rica / San José']]],
  ['EC', 'Ecuador', [['America/Guayaquil', 'Ecuador continental'], ['Pacific/Galapagos', 'Galápagos']]],
  ['GY', 'Guyana', [['America/Guyana', 'Georgetown']]],
  ['PY', 'Paraguay', [['America/Asuncion', 'Asunción']]],
  ['PE', 'Perú', [['America/Lima', 'Lima']]],
  ['SR', 'Surinam', [['America/Paramaribo', 'Paramaribo']]],
  ['UY', 'Uruguay', [['America/Montevideo', 'Montevideo']]],
  ['VE', 'Venezuela', [['America/Caracas', 'Caracas']]],
];
export function commerceLocation(value = {}) {
  const source = value?.contacto || value || {};
  const country = SOUTH_AMERICA.find(([code]) => code === source.pais) || SOUTH_AMERICA[0];
  return { pais: country[0], zonaHoraria: country[2].some(([zone]) => zone === source.zonaHoraria) ? source.zonaHoraria : country[2][0][0] };
}
export function commerceZone(value) { return commerceLocation(value).zonaHoraria; }
const formatters = new Map();
const dateFormatters = new Map();
export function commerceDateKey(value = new Date(), commerce) {
  // Calendar-only values are already local dates; do not reinterpret as UTC.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const zone = effectiveZone(date, commerceZone(commerce));
  if (!dateFormatters.has(zone)) dateFormatters.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }));
  const parts = dateFormatters.get(zone).formatToParts(date);
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function commerceDateTime(value, commerce, options = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short', ...options, timeZone: effectiveZone(date, commerceZone(commerce)) }).format(date);
}
export function commerceTime(value, commerce, options = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', second: '2-digit', ...options, timeZone: effectiveZone(date, commerceZone(commerce)) }).format(date);
}
function effectiveZone(now, timeZone) {
  if ((timeZone === 'America/Asuncion' && now >= new Date('2024-10-06T04:00:00Z')) || (timeZone === 'America/Coyhaique' && now >= new Date('2025-03-20T03:00:00Z'))) return 'Etc/GMT+3';
  return timeZone;
}
export function zonedClock(now = new Date(), timeZone = commerceZone()) {
  // Protect current schedules from older ICU databases predating IANA 2025a/b.
  timeZone = effectiveZone(now, timeZone);
  if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const parts = formatters.get(timeZone).formatToParts(now);
  const get = type => parts.find(p => p.type === type).value;
  return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), mins: Number(get('hour')) * 60 + Number(get('minute')) };
}
