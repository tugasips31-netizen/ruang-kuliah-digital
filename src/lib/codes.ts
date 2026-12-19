import "server-only";

import { createHash, randomInt } from "node:crypto";
import { newId, nowIso, sb } from "@/lib/db";
import type { Role } from "@/lib/utils";

/**
 * Registration codes are never stored in plain text. Only a salted SHA-256
 * hash is persisted; the readable code is shown once to the admin who created
 * it and then discarded. Set REGISTRATION_CODE_PEPPER in production so leaked
 * database contents cannot be brute-forced offline.
 */
const CODE_PEPPER =
  process.env.REGISTRATION_CODE_PEPPER ?? "rkd-dev-code-pepper-change-me";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
const CODE_GROUPS = 3;
const GROUP_SIZE = 4;
const CODE_LENGTH = CODE_GROUPS * GROUP_SIZE;

export const CODE_ROLE_LABELS: Record<Role, string> = {
  admin: "Admin / Sekretaris",
  pj: "PJ Mata Kuliah",
  mahasiswa: "Mahasiswa",
};

export const CODE_STATUS_LABELS = {
  unused: "Belum digunakan",
  used: "Sudah digunakan",
  disabled: "Dinonaktifkan",
} as const;

export type CodeStatus = keyof typeof CODE_STATUS_LABELS;

/** Normalize user input into the canonical XXXX-XXXX-XXXX form. */
export function normalizeCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length !== CODE_LENGTH) return null;
  for (const char of raw) {
    if (!ALPHABET.includes(char)) return null;
  }
  const groups: string[] = [];
  for (let i = 0; i < CODE_GROUPS; i += 1) {
    groups.push(raw.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE));
  }
  return groups.join("-");
}

export function hashCode(normalized: string): string {
  return createHash("sha256")
    .update(`${CODE_PEPPER}:${normalized}`)
    .digest("hex");
}

export function generateRawCode(): { raw: string; normalized: string; hash: string } {
  let normalized = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    normalized += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  const groups: string[] = [];
  for (let i = 0; i < CODE_GROUPS; i += 1) {
    groups.push(normalized.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE));
  }
  const raw = groups.join("-");
  return { raw, normalized: raw, hash: hashCode(raw) };
}

/** Masked hint stored next to the hash so admins can tell codes apart. */
export function codeHint(normalized: string): string {
  const parts = normalized.split("-");
  return `${parts[0]}-••••-••••-${parts[2]}`;
}

export type RegistrationCodeRow = {
  id: string;
  code_hint: string;
  role: Role;
  course_id: string | null;
  course_name: string | null;
  note: string | null;
  is_active: number;
  used_by: string | null;
  used_by_name: string | null;
  used_by_email: string | null;
  used_at: string | null;
  created_at: string;
};

export function statusOf(code: {
  is_active: number;
  used_at: string | null;
}): CodeStatus {
  if (code.used_at) return "used";
  if (!code.is_active) return "disabled";
  return "unused";
}

export async function findCodeByRaw(raw: string): Promise<RegistrationCodeRow | undefined> {
  const normalized = normalizeCode(raw);
  if (!normalized) return undefined;
  const { data } = await sb()
    .from("registration_codes")
    .select("id, code_hint, role, course_id, note, is_active, used_by, used_at, created_at, course:courses(name), used_by_user:users!registration_codes_used_by_fkey(full_name, email)")
    .eq("code_hash", hashCode(normalized))
    .maybeSingle();
  if (!data) return undefined;
  const course = Array.isArray(data.course) ? data.course[0] : data.course;
  const used = Array.isArray(data.used_by_user) ? data.used_by_user[0] : data.used_by_user;
  return {
    id: data.id,
    code_hint: data.code_hint,
    role: data.role as Role,
    course_id: data.course_id,
    course_name: (course as { name?: string } | null)?.name ?? null,
    note: data.note,
    is_active: data.is_active ? 1 : 0,
    used_by: data.used_by,
    used_by_name: (used as { full_name?: string } | null)?.full_name ?? null,
    used_by_email: (used as { email?: string } | null)?.email ?? null,
    used_at: data.used_at,
    created_at: data.created_at,
  };
}

// ---------------------------------------------------------------------------
// Failed-attempt throttling (persisted so it survives a server restart)
// ---------------------------------------------------------------------------
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

type AttemptRow = {
  key: string;
  count: number;
  window_start: string;
  blocked_until: string | null;
};

export function attemptKey(ip: string): string {
  return createHash("sha256").update(ip || "unknown").digest("hex").slice(0, 32);
}

/** Throttle sign-in attempts per username + IP without storing the username. */
export function loginAttemptKey(name: string, ip: string): string {
  return createHash("sha256")
    .update(`login:${name.trim().toLowerCase()}:${ip || "unknown"}`)
    .digest("hex")
    .slice(0, 32);
}

export async function isCodeAttemptBlocked(key: string): Promise<boolean> {
  const { data } = await sb().from("code_attempts").select("*").eq("key", key).maybeSingle();
  const row = data as AttemptRow | null;
  if (!row?.blocked_until) return false;
  return new Date(row.blocked_until).getTime() > Date.now();
}

export async function registerCodeFailure(key: string): Promise<void> {
  const now = Date.now();
  const { data } = await sb().from("code_attempts").select("*").eq("key", key).maybeSingle();
  const row = data as AttemptRow | null;
  if (!row) {
    await sb().from("code_attempts").insert({
      key,
      count: 1,
      window_start: new Date(now).toISOString(),
      blocked_until: null,
    });
    return;
  }
  const windowStart = new Date(row.window_start).getTime();
  const expired = now - windowStart > WINDOW_MS;
  const count = expired ? 1 : row.count + 1;
  const blockedUntil =
    !expired && count >= MAX_ATTEMPTS
      ? new Date(now + BLOCK_MS).toISOString()
      : row.blocked_until && new Date(row.blocked_until).getTime() > now
        ? row.blocked_until
        : null;
  await sb().from("code_attempts").upsert(
    {
      key,
      count,
      window_start: expired ? new Date(now).toISOString() : row.window_start,
      blocked_until: blockedUntil,
    },
    { onConflict: "key" },
  );
}

export async function clearCodeFailures(key: string): Promise<void> {
  await sb().from("code_attempts").delete().eq("key", key);
}

// ---------------------------------------------------------------------------
// Account lockout after repeated wrong codes (verified unlock by an admin)
// ---------------------------------------------------------------------------
export const MAX_LOGIN_FAILURES = 3;

export type LoginLockRow = {
  key: string;
  display_name: string;
  attempts: number;
  locked_at: string | null;
  last_attempt_at: string;
  role: Role | null;
  is_active: number | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getLoginLock(userId: string): Promise<LoginLockRow | undefined> {
  const { data, error } = await sb().from("login_locks").select("*").eq("key", userId).maybeSingle();
  if (error || !data) return undefined;
  // Best-effort role lookup (key may be a name-lock hash, not a user id).
  let role: Role | null = null;
  let isActive: number | null = null;
  if (UUID_RE.test(userId)) {
    const { data: user } = await sb().from("users").select("role, is_active").eq("id", userId).maybeSingle();
    if (user) {
      role = user.role as Role;
      isActive = user.is_active ? 1 : 0;
    }
  }
  return {
    key: data.key,
    display_name: data.display_name,
    attempts: data.attempts,
    locked_at: data.locked_at,
    last_attempt_at: data.last_attempt_at,
    role,
    is_active: isActive,
  };
}

export async function isLoginLocked(userId: string): Promise<boolean> {
  const lock = await getLoginLock(userId);
  return Boolean(lock?.locked_at);
}

/**
 * Records a wrong access code for one account. After MAX_LOGIN_FAILURES wrong
 * codes the account is locked until an admin unlocks it. Returns the resulting
 * state so the caller can notify the admins exactly once.
 */
export async function registerLoginFailure(
  userId: string,
  displayName: string,
): Promise<{ locked: boolean; justLocked: boolean; attempts: number }> {
  const existing = await getLoginLock(userId);
  const now = nowIso();
  const attempts = (existing?.attempts ?? 0) + 1;
  const justLocked = !existing?.locked_at && attempts >= MAX_LOGIN_FAILURES;
  if (!existing) {
    await sb().from("login_locks").insert({
      key: userId,
      display_name: displayName,
      attempts,
      locked_at: justLocked ? now : null,
      last_attempt_at: now,
    });
  } else {
    await sb()
      .from("login_locks")
      .update({
        display_name: displayName,
        attempts,
        locked_at: existing.locked_at ?? (justLocked ? now : null),
        last_attempt_at: now,
      })
      .eq("key", userId);
  }
  return { locked: Boolean(existing?.locked_at) || justLocked, justLocked, attempts };
}

export async function clearLoginLock(userId: string): Promise<void> {
  await sb().from("login_locks").delete().eq("key", userId);
}

/**
 * Lock key for a display name shared by more than one account. The code still
 * decides which account is meant, but wrong codes against that name lock the
 * name as a whole until an admin verifies and unlocks it.
 */
export function nameLockKey(name: string): string {
  return `name:${createHash("sha256")
    .update(name.trim().toLowerCase())
    .digest("hex")
    .slice(0, 32)}`;
}

export async function listLoginLocks(): Promise<LoginLockRow[]> {
  const { data } = await sb()
    .from("login_locks")
    .select("*")
    .not("locked_at", "is", null)
    .order("locked_at", { ascending: false });
  const rows = (data ?? []) as Array<{
    key: string; display_name: string; attempts: number; locked_at: string | null; last_attempt_at: string;
  }>;
  const out: LoginLockRow[] = [];
  for (const row of rows) {
    let role: Role | null = null;
    let isActive: number | null = null;
    if (UUID_RE.test(row.key)) {
      const { data: user } = await sb().from("users").select("role, is_active").eq("id", row.key).maybeSingle();
      if (user) { role = user.role as Role; isActive = user.is_active ? 1 : 0; }
    }
    out.push({ ...row, role, is_active: isActive });
  }
  return out;
}

export async function countLoginLocks(): Promise<number> {
  const { count } = await sb()
    .from("login_locks")
    .select("key", { count: "exact", head: true })
    .not("locked_at", "is", null);
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// One-time reveal of freshly generated raw codes (memory only, never the DB)
// ---------------------------------------------------------------------------
export type RevealedCode = {
  id: string;
  raw: string;
  role: Role;
  course_name: string | null;
  note: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
};

/** One freshly set access code, handed to its owner exactly once. */
export type RevealedAccessCode = {
  raw: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  note: string | null;
};

type RevealBatch = { adminId: string; createdAt: number; codes: RevealedCode[] };

const revealStore = new Map<string, RevealBatch>();
const REVEAL_TTL = 20 * 60 * 1000;

export function putRevealBatch(batchId: string, adminId: string, codes: RevealedCode[]) {
  const now = Date.now();
  for (const [id, batch] of revealStore) {
    if (now - batch.createdAt > REVEAL_TTL) revealStore.delete(id);
  }
  revealStore.set(batchId, { adminId, createdAt: now, codes });
}

export function peekRevealBatch(batchId: string, adminId: string): RevealedCode[] | null {
  const batch = revealStore.get(batchId);
  if (!batch || batch.adminId !== adminId) return null;
  if (Date.now() - batch.createdAt > REVEAL_TTL) {
    revealStore.delete(batchId);
    return null;
  }
  return batch.codes;
}

export function clearRevealBatch(batchId: string, adminId: string): void {
  const batch = revealStore.get(batchId);
  if (batch && batch.adminId === adminId) revealStore.delete(batchId);
}

/** Stage a single access-code reveal and return an opaque, short-lived id. */
export function stageAccessCodeReveal(ownerId: string, entry: RevealedAccessCode): string {
  const id = newId();
  putRevealBatch(id, ownerId, [
    {
      id,
      raw: entry.raw,
      role: entry.role,
      course_name: null,
      note: entry.note,
      name: entry.name,
      phone: entry.phone,
      email: entry.email,
    },
  ]);
  return id;
}

/** Read a staged reveal. Must be called by its owner. Kept until TTL so
 *  server-component double renders in dev don't consume the one-time code. */
export function takeAccessCodeReveal(revealId: string, ownerId: string): RevealedAccessCode | null {
  const batch = peekRevealBatch(revealId, ownerId);
  if (!batch?.length) return null;
  const entry = batch[0];
  return {
    raw: entry.raw,
    name: entry.name ?? "",
    phone: entry.phone ?? null,
    email: entry.email ?? null,
    role: entry.role,
    note: entry.note,
  };
}

export async function countCodesByRole(): Promise<Record<Role, { total: number; unused: number }>> {
  const { data } = await sb().from("registration_codes").select("role, is_active, used_at");
  const result: Record<Role, { total: number; unused: number }> = {
    admin: { total: 0, unused: 0 },
    pj: { total: 0, unused: 0 },
    mahasiswa: { total: 0, unused: 0 },
  };
  for (const row of (data ?? []) as Array<{ role: Role; is_active: boolean; used_at: string | null }>) {
    const bucket = result[row.role] ?? (result[row.role] = { total: 0, unused: 0 });
    bucket.total += 1;
    if (!row.used_at && row.is_active) bucket.unused += 1;
  }
  return result;
}

export async function listRegistrationCodes(): Promise<RegistrationCodeRow[]> {
  const { data } = await sb()
    .from("registration_codes")
    .select("id, code_hint, role, course_id, note, is_active, used_by, used_at, created_at, course:courses(name), used_by_user:users!registration_codes_used_by_fkey(full_name, email)")
    .order("created_at", { ascending: false });
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const course = Array.isArray(row.course) ? row.course[0] : row.course;
    const used = Array.isArray(row.used_by_user) ? row.used_by_user[0] : row.used_by_user;
    return {
      id: row.id as string,
      code_hint: row.code_hint as string,
      role: row.role as Role,
      course_id: (row.course_id as string | null) ?? null,
      course_name: (course as { name?: string } | null)?.name ?? null,
      note: (row.note as string | null) ?? null,
      is_active: row.is_active ? 1 : 0,
      used_by: (row.used_by as string | null) ?? null,
      used_by_name: (used as { full_name?: string } | null)?.full_name ?? null,
      used_by_email: (used as { email?: string } | null)?.email ?? null,
      used_at: (row.used_at as string | null) ?? null,
      created_at: row.created_at as string,
    };
  }).sort((a, b) => {
    const aUnused = !a.used_at ? 0 : 1;
    const bUnused = !b.used_at ? 0 : 1;
    if (aUnused !== bUnused) return aUnused - bUnused;
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function codeTotals(): Promise<{
  total: number;
  unused: number;
  used: number;
  disabled: number;
}> {
  const { data } = await sb().from("registration_codes").select("is_active, used_at");
  let total = 0, used = 0, unused = 0, disabled = 0;
  for (const row of (data ?? []) as Array<{ is_active: boolean; used_at: string | null }>) {
    total += 1;
    if (row.used_at) used += 1;
    else if (row.is_active) unused += 1;
    else disabled += 1;
  }
  return { total, used, unused, disabled };
}
