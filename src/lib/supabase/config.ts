/**
 * Public Supabase configuration.
 *
 * Only the project URL and the publishable/anon key are read here, so this
 * module is safe to import from the browser. The service-role key must never
 * reach this file or any `NEXT_PUBLIC_*` variable; see `server.ts`.
 *
 * The dashboard also shows the URL with a `/rest/v1/` suffix when you copy it
 * from the API settings. `supabase-js` expects the bare project URL, so the
 * suffix and any trailing slash are stripped here.
 */
const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

function normalizeUrl(value: string): string {
  return value
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/rest\/v1$/i, "")
    .replace(/\/+$/, "");
}

/** Project URL without `/rest/v1` or a trailing slash, e.g. https://abcd.supabase.co */
export const supabaseUrl = normalizeUrl(rawUrl);

/** Publishable/anon key. Safe for the browser; protected by RLS. */
export const supabaseAnonKey = rawKey.trim();

/**
 * True only when both values look usable. Placeholder/empty values are treated
 * as "not configured" so the app keeps working without Supabase credentials.
 */
export function isSupabaseConfigured(): boolean {
  return /^https?:\/\/[^\s/]+/.test(supabaseUrl) && supabaseAnonKey.length > 40;
}
