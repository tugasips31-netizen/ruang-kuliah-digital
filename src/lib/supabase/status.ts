import "server-only";

import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./config";

export type SupabaseStatus = "unconfigured" | "connected" | "unreachable";

/**
 * Lightweight readiness probe used by the login page. It asks Supabase Auth for
 * its health endpoint rather than querying application tables, so it works
 * before `supabase/schema.sql` is applied and never touches private data.
 */
export async function getSupabaseStatus(): Promise<SupabaseStatus> {
  if (!isSupabaseConfigured()) return "unconfigured";

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseAnonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    return response.ok ? "connected" : "unreachable";
  } catch {
    return "unreachable";
  }
}
