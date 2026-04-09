import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabaseDisabled = String(import.meta.env.VITE_DISABLE_SUPABASE || "").trim().toLowerCase() === "true";

export const isSupabaseConfigured = !supabaseDisabled && Boolean(supabaseUrl && supabaseAnonKey);

const GLOBAL_SCOPE = typeof globalThis !== "undefined" ? globalThis : window;
const GLOBAL_BASE_CLIENT_KEY = "__delivery_supabase_base_client_v1__";
const GLOBAL_SCOPED_CACHE_KEY = "__delivery_supabase_scoped_clients_v1__";

function hashString(value) {
  const source = String(value || "");
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash << 5) - hash + source.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function getScopedClientsCache() {
  if (!GLOBAL_SCOPE[GLOBAL_SCOPED_CACHE_KEY]) {
    GLOBAL_SCOPE[GLOBAL_SCOPED_CACHE_KEY] = new Map();
  }
  return GLOBAL_SCOPE[GLOBAL_SCOPED_CACHE_KEY];
}

const baseClientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: "__delivery_supabase_auth_base_v1__",
  },
};

export const supabase = (() => {
  if (!isSupabaseConfigured) return null;
  if (!GLOBAL_SCOPE[GLOBAL_BASE_CLIENT_KEY]) {
    GLOBAL_SCOPE[GLOBAL_BASE_CLIENT_KEY] = createClient(supabaseUrl, supabaseAnonKey, baseClientOptions);
  }
  return GLOBAL_SCOPE[GLOBAL_BASE_CLIENT_KEY];
})();

function normalizeHeaders(headers = {}) {
  const cleanedHeaders = Object.fromEntries(
    Object.entries(headers || {})
      .filter(([, value]) => value != null && String(value).trim() !== "")
      .map(([key, value]) => [String(key).trim().toLowerCase(), String(value).trim()]),
  );
  const normalizedEntries = Object.entries(cleanedHeaders).sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(normalizedEntries);
}

export function createScopedSupabaseClient(headers = {}) {
  if (!isSupabaseConfigured) return null;
  const scopedClientsCache = getScopedClientsCache();
  const normalizedHeaders = normalizeHeaders(headers);
  const cacheKey = JSON.stringify(normalizedHeaders);
  const cachedClient = scopedClientsCache.get(cacheKey);
  if (cachedClient) return cachedClient;

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    ...baseClientOptions,
    auth: {
      ...baseClientOptions.auth,
      storageKey: `__delivery_supabase_auth_scoped_${hashString(cacheKey)}__`,
    },
    global: { headers: normalizedHeaders },
  });
  scopedClientsCache.set(cacheKey, client);
  return client;
}
