import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _server: SupabaseClient | null = null;
let _definy: SupabaseClient | null = null;

export function getServerSupabase(): SupabaseClient {
  if (_server) return _server;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server env vars are not configured.");
  _server = createClient(url, key, { auth: { persistSession: false } });
  return _server;
}

export function getDefinySupabase(): SupabaseClient | null {
  if (_definy) return _definy;
  const url = process.env.DEFINY_SUPABASE_URL;
  const key = process.env.DEFINY_SUPABASE_KEY;
  if (!url || !key) return null;
  _definy = createClient(url, key, { auth: { persistSession: false } });
  return _definy;
}

export function hasServerSupabase(): boolean {
  return Boolean((process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
