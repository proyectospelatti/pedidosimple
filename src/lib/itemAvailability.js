import { commerceZone, zonedClock } from './commerceTime.js';
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

const DIAS_RANGO = {
  "lunes a jueves": [1, 2, 3, 4],
  "lunes a viernes": [1, 2, 3, 4, 5],
  "lunes a sabado": [1, 2, 3, 4, 5, 6],
  "lunes a sabados": [1, 2, 3, 4, 5, 6],
  "lunes a domingo": [0, 1, 2, 3, 4, 5, 6],
  "martes a domingo": [2, 3, 4, 5, 6, 0],
  "martes a sabado": [2, 3, 4, 5, 6],
  "miercoles a domingo": [3, 4, 5, 6, 0],
  "jueves a domingo": [4, 5, 6, 0],
  "viernes a domingo": [5, 6, 0],
  "viernes y sabado": [5, 6],
  "viernes y sabados": [5, 6],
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

export function getScheduleToday(horarios, now = new Date(), timeZone = commerceZone()) {
  const { dow, mins } = zonedClock(now, timeZone);
  const candidatas = [];
  for (const horario of sanitizeHorarios(horarios)) {
    const dia = normalizeText(horario.dia);
    if (!dia) continue;
    const parsed = parseHorario(horario.hora);
    if (!parsed) continue;
    const applies = day => dia === DIAS[day] || DIAS_RANGO[dia]?.includes(day) || dia.includes(DIAS[day]);
    if (applies(dow)) candidatas.push({ franja: horario, parsed: { open: parsed.open, close: parsed.close < parsed.open ? 1440 : parsed.close } });
    if (parsed.close < parsed.open && parsed.close > 0 && applies((dow + 6) % 7)) {
      candidatas.push({ franja: horario, parsed: { open: 0, close: parsed.close }, fromPreviousDay: true });
    }
  }
  if (candidatas.length === 0) return null;
  const selected = candidatas.find(({ parsed }) => isMinutesWithinRange(mins, parsed.open, parsed.close)) || candidatas[0];
  const displayCandidatas = candidatas.filter(c => !c.fromPreviousDay || isMinutesWithinRange(mins, c.parsed.open, c.parsed.close));
  const franjas = (displayCandidatas.length > 0 ? displayCandidatas : candidatas).map(c => c.franja);
  return { ...selected, franjas, parsedFranjas: candidatas.map(c => c.parsed) };
}

export function isAbiertoAhora(horarios, now = new Date(), timeZone = commerceZone()) {
  const today = getScheduleToday(horarios, now, timeZone);
  if (!today) return false;
  const { mins } = zonedClock(now, timeZone);
  return today.parsedFranjas.some(({ open, close }) => isMinutesWithinRange(mins, open, close));
}

export function formatHorarioDisplay(value) {
  const raw = String(value || "").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  const key = normalizeText(raw);
  if (key === "cerrado" || key === "closed") return "Cerrado";
  if (key === "24 horas" || key === "24 hs" || key === "24hs" || key === "24h" || key === "24/7") return "24 Horas";
  const parsed = parseHorario(raw);
  if (!parsed) return raw;
  const h1 = String(Math.floor(parsed.open / 60)).padStart(2, "0");
  const m1 = String(parsed.open % 60).padStart(2, "0");
  const h2 = String(Math.floor(parsed.close / 60)).padStart(2, "0");
  const m2 = String(parsed.close % 60).padStart(2, "0");
  const close = parsed.close === 1440 ? "00:00" : `${h2}:${m2}`;
  return `${h1}:${m1} a ${close}`;
}

export function formatItemScheduleSummary(item, { now = new Date(), timeZone = commerceZone() } = {}) {
  const horarios = sanitizeHorarios(item?.horarios);
  if (horarios.length === 0) return "";

  const today = getScheduleToday(horarios, now, timeZone);
  if (today?.franja) {
    const hora = formatHorarioDisplay(today.franja.hora);
    if (hora && hora !== "Cerrado") {
      return `Hoy: ${hora}`;
    }
  }

  const validHorarios = horarios.filter((h) => normalizeText(h.hora) !== "cerrado");
  const target = validHorarios[0] || horarios[0];
  if (!target) return "";
  const hora = formatHorarioDisplay(target.hora);
  return `${target.dia}: ${hora}`;
}

export function isMenuItemAvailableNow(item, { requireOnline = false, now = new Date(), timeZone = commerceZone() } = {}) {
  if (item?.on === false) return false;
  if (requireOnline && item?.disponibleEnApp === false) return false;
  const horarios = sanitizeHorarios(item?.horarios);
  if (horarios.length === 0) return true;
  return isAbiertoAhora(horarios, now, timeZone);
}
