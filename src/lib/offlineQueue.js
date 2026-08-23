const STORAGE_KEY = "pedidosimple_offline_queue_v1";
const MAX_ENTRIES = 250;

function isBrowser() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function normalizeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const type = String(entry.type || "");
  if (!["pedido:create", "pedido:update", "pedido:delete"].includes(type)) return null;
  return {
    id: String(entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    type,
    comercioId: Number(entry.comercioId || 0) || null,
    entityId: String(entry.entityId || entry.payload?.id || ""),
    payload: entry.payload && typeof entry.payload === "object" ? entry.payload : {},
    createdAt: String(entry.createdAt || new Date().toISOString()),
    attempts: Math.max(0, Number(entry.attempts || 0) || 0),
    lastError: String(entry.lastError || ""),
  };
}

export function readOfflineQueue() {
  if (!isBrowser()) return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return (Array.isArray(parsed) ? parsed : []).map(normalizeEntry).filter(Boolean).slice(-MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function writeOfflineQueue(entries) {
  const normalized = (Array.isArray(entries) ? entries : []).map(normalizeEntry).filter(Boolean).slice(-MAX_ENTRIES);
  if (!isBrowser()) return normalized;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Si el almacenamiento está lleno, el estado en memoria sigue siendo utilizable.
  }
  return normalized;
}

export function enqueueOfflineMutation(currentEntries, mutation) {
  const entries = (Array.isArray(currentEntries) ? currentEntries : []).map(normalizeEntry).filter(Boolean);
  const next = normalizeEntry(mutation);
  if (!next) return entries;

  const sameEntity = (entry) => entry.entityId && entry.entityId === next.entityId;
  const createIndex = entries.findIndex((entry) => entry.type === "pedido:create" && sameEntity(entry));

  if (next.type === "pedido:update" && createIndex >= 0) {
    entries[createIndex] = {
      ...entries[createIndex],
      payload: { ...entries[createIndex].payload, ...next.payload },
      lastError: next.lastError,
    };
    return entries.slice(-MAX_ENTRIES);
  }

  if (next.type === "pedido:delete" && createIndex >= 0) {
    return entries.filter((entry) => !sameEntity(entry));
  }

  if (next.type === "pedido:update") {
    const updateIndex = entries.findIndex((entry) => entry.type === "pedido:update" && sameEntity(entry));
    if (updateIndex >= 0) {
      entries[updateIndex] = {
        ...entries[updateIndex],
        payload: { ...entries[updateIndex].payload, ...next.payload },
        lastError: next.lastError,
      };
      return entries.slice(-MAX_ENTRIES);
    }
  }

  if (next.type === "pedido:delete") {
    return [...entries.filter((entry) => !sameEntity(entry)), next].slice(-MAX_ENTRIES);
  }

  return [...entries, next].slice(-MAX_ENTRIES);
}

export function isOfflineConnectionError(error) {
  const status = Number(error?.status || 0);
  if (status === 0) return true;
  const message = String(error?.message || "").toLowerCase();
  return message.includes("fetch") || message.includes("network") || message.includes("conex") || message.includes("internet");
}
