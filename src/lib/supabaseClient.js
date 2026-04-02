import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export function createScopedSupabaseClient(headers = {}) {
  if (!isSupabaseConfigured) return null;
  const cleanedHeaders = Object.fromEntries(
    Object.entries(headers || {})
      .filter(([, value]) => value != null && String(value).trim() !== ""),
  );
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: cleanedHeaders },
  });
}
