import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const scopedClientsCache = new Map();

const baseClientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, baseClientOptions)
  : null;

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
  const normalizedHeaders = normalizeHeaders(headers);
  const cacheKey = JSON.stringify(normalizedHeaders);
  const cachedClient = scopedClientsCache.get(cacheKey);
  if (cachedClient) return cachedClient;

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    ...baseClientOptions,
    global: { headers: normalizedHeaders },
  });
  scopedClientsCache.set(cacheKey, client);
  return client;
}
