const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

const DIAS_RANGO = {
  "lunes a viernes": [1, 2, 3, 4, 5],
  "lunes a sabado": [1, 2, 3, 4, 5, 6],
  "lunes a sabados": [1, 2, 3, 4, 5, 6],
  "lunes a domingo": [0, 1, 2, 3, 4, 5, 6],
  "martes a domingo": [2, 3, 4, 5, 6, 0],
  "martes a sabado": [2, 3, 4, 5, 6],
  "sabados y domingos": [6, 0],
  "fines de semana": [6, 0],
  "todos los dias": [0, 1, 2, 3, 4, 5, 6],
};

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseHorario(value) {
  const raw = String(value || "").trim();
  const normalized = normalizeText(raw);
  if (!raw || normalized === "cerrado" || normalized === "closed") return null;
  if (
    normalized === "24 horas"
    || normalized === "24 hs"
    || normalized === "24hs"
    || normalized === "24h"
    || normalized === "24/7"
  ) {
    return { open: 0, close: 1440 };
  }
  const matches = [...normalized.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(?:hs?|h)?/g)];
  if (matches.length < 2) return null;
  const h1 = Number(matches[0][1]);
  const m1 = Number(matches[0][2] || "0");
  const h2 = Number(matches[1][1]);
  const m2 = Number(matches[1][2] || "0");
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return null;
  if (h1 < 0 || h1 > 23 || h2 < 0 || h2 > 23 || m1 < 0 || m1 > 59 || m2 < 0 || m2 > 59) return null;
  return { open: h1 * 60 + m1, close: h2 * 60 + m2 };
}

export function sanitizeHorarios(horarios) {
  if (!Array.isArray(horarios)) return [];
  return horarios
    .map((h) => ({ dia: String(h?.dia || "").trim(), hora: String(h?.hora || "").trim() }))
    .filter((h) => h.dia && h.hora);
}

function isMinutesWithinRange(mins, open, close) {
  return close < open ? mins >= open || mins < close : mins >= open && mins < close;
}

function getHorarioHoy(horarios, now = new Date()) {
  const dow = now.getDay();
  const dayLabel = DIAS[dow];
  const mins = now.getHours() * 60 + now.getMinutes();
  const candidatas = [];
  for (const horario of sanitizeHorarios(horarios)) {
    const dia = normalizeText(horario.dia);
    if (!dia) continue;
    const aplica = dia === dayLabel || DIAS_RANGO[dia]?.includes(dow) || dia.includes(dayLabel);
    if (!aplica) continue;
    const parsed = parseHorario(horario.hora);
    if (!parsed) continue;
    candidatas.push(parsed);
  }
  if (candidatas.length === 0) return null;
  return candidatas.find((parsed) => isMinutesWithinRange(mins, parsed.open, parsed.close)) || candidatas[0];
}

export function isAbiertoAhora(horarios, now = new Date()) {
  const parsed = getHorarioHoy(horarios, now);
  if (!parsed) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  const { open, close } = parsed;
  return isMinutesWithinRange(mins, open, close);
}

export function isMenuItemAvailableNow(item, { requireOnline = false, now = new Date() } = {}) {
  if (item?.on === false) return false;
  if (requireOnline && item?.disponibleEnApp === false) return false;
  const horarios = sanitizeHorarios(item?.horarios);
  if (horarios.length === 0) return true;
  return isAbiertoAhora(horarios, now);
}
