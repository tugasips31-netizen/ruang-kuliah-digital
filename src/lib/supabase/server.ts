import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

/**
 * Server-only Supabase client.
 *
 * This client uses the service-role key, bypasses Row Level Security, and must
 * never be imported from a Client Component. Application code is responsible
 * for authorising the current user before issuing queries.
 *
 * Returns `null` when the key is missing so callers can fall back to the local
 * SQLite database during development.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!supabaseUrl || serviceRoleKey.length < 20) return null;

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "ruang-kuliah-digital/server" },
    },
  });
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(supabaseUrl) && serviceRoleKey.length >= 20;
}
