import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { must, newId, nowIso, sb } from "@/lib/db";
import { type Role, homeForRole } from "@/lib/utils";
import { getTheme, type ThemeId } from "@/lib/themes";

export const SESSION_COOKIE = "rkd_session";
export const THEME_COOKIE = "rkd_theme";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active: number;
  theme: ThemeId;
  created_at: string;
  student_id: string | null;
  nim: string | null; // own NIM (mahasiswa) / admin view; never expose other users' NIM
  phone: string | null;
  access_code_hint: string | null;
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function cookieIsSecure(): Promise<boolean> {
  const headerList = await headers();
  return headerList.get("x-forwarded-proto") === "https";
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  must(
    await sb().from("sessions").insert({
      id: newId(),
      user_id: userId,
      token_hash: hashToken(token),
      expires_at: expires.toISOString(),
      created_at: nowIso(),
    }),
    "create session",
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await cookieIsSecure(),
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await sb().from("sessions").delete().eq("token_hash", hashToken(token));
  }
  store.delete(SESSION_COOKIE);
}

/** Drop every session of a user except the one tied to the current request. */
export async function revokeOtherSessions(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  let query = sb().from("sessions").delete().eq("user_id", userId);
  if (token) query = query.neq("token_hash", hashToken(token));
  await query;
}

export async function setThemeCookie(theme: ThemeId): Promise<void> {
  const store = await cookies();
  store.set(THEME_COOKIE, theme, {
    httpOnly: false,
    sameSite: "lax",
    secure: await cookieIsSecure(),
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const { data, error } = await sb()
    .from("sessions")
    .select(
      "expires_at, user:users!sessions_user_id_fkey(id, email, full_name, role, is_active, created_at, phone, access_code_hint, theme_preferences(theme), students(id, nim, phone))",
    )
    .eq("token_hash", hashToken(token))
    .maybeSingle();

  if (error || !data) return null;

  const rawUser = data.user as unknown as {
    id: string;
    email: string;
    full_name: string;
    role: Role;
    is_active: boolean;
    created_at: string;
    phone: string | null;
    access_code_hint: string | null;
    theme_preferences: { theme: string | null } | { theme: string | null }[] | null;
    students: { id: string; nim: string | null; phone: string | null } | { id: string; nim: string | null; phone: string | null }[] | null;
  } | null;
  if (!rawUser) return null;

  if (new Date(data.expires_at).getTime() < Date.now()) {
    await sb().from("sessions").delete().eq("token_hash", hashToken(token));
    return null;
  }
  if (!rawUser.is_active) return null;

  const themePref = Array.isArray(rawUser.theme_preferences)
    ? rawUser.theme_preferences[0]
    : rawUser.theme_preferences;
  const student = Array.isArray(rawUser.students) ? rawUser.students[0] : rawUser.students;

  return {
    id: rawUser.id,
    email: rawUser.email,
    full_name: rawUser.full_name,
    role: rawUser.role,
    is_active: rawUser.is_active ? 1 : 0,
    created_at: rawUser.created_at,
    student_id: student?.id ?? null,
    // NIM visible to admin and to the mahasiswa themselves (own profile). Never exposed for other users.
    nim: (rawUser.role === "admin" || rawUser.role === "mahasiswa") ? (student?.nim ?? null) : null,
    phone: rawUser.phone ?? student?.phone ?? null,
    access_code_hint: rawUser.access_code_hint,
    theme: getTheme(themePref?.theme),
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    redirect(homeForRole(user.role));
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  return requireRole("admin");
}

export async function requirePj(): Promise<SessionUser> {
  return requireRole("pj");
}

export async function requireStudent(): Promise<SessionUser> {
  return requireRole("mahasiswa");
}

export async function userCount(): Promise<number> {
  const { count } = await sb().from("users").select("id", { count: "exact", head: true });
  return count ?? 0;
}

export async function ensureThemePreference(userId: string): Promise<void> {
  await sb()
    .from("theme_preferences")
    .upsert(
      { user_id: userId, theme: "lavender", updated_at: nowIso() },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
}

export async function activeThemeForUser(userId: string): Promise<ThemeId> {
  const { data } = await sb()
    .from("theme_preferences")
    .select("theme")
    .eq("user_id", userId)
    .maybeSingle();
  return getTheme(data?.theme);
}

export async function activeSessionsForUser(userId: string): Promise<number> {
  const { count } = await sb()
    .from("sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gt("expires_at", nowIso());
  return count ?? 0;
}
