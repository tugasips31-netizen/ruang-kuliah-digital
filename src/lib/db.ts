import "server-only";
import { randomUUID } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export function sb() {
  const client = getSupabaseAdmin();
  if (!client) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return client;
}

export function hasSupabaseAdmin() {
  return Boolean(getSupabaseAdmin());
}

export const PENDING_NIM_PREFIX = "PENDING-";

export function pendingNim(): string {
  return `${PENDING_NIM_PREFIX}${randomUUID().slice(0, 8).toUpperCase()}`;
}

export function newId(): string {
  return randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function clean<T>(value: T | null | undefined): T | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

/** Throw a readable error when a Supabase call fails. */
export function must<T>(
  result: { data: T; error: { message: string; details?: string | null; code?: string } | null },
  context?: string,
): T {
  if (result.error) {
    const err = new Error(result.error.message) as Error & { code?: string; details?: string | null };
    err.code = result.error.code;
    err.details = result.error.details ?? null;
    err.message = context ? `${context}: ${result.error.message}` : result.error.message;
    throw err;
  }
  return result.data;
}

export function maybeCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}
