"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import {
  createSession,
  destroySession,
  ensureThemePreference,
  getCurrentUser,
  hashPassword,
  requireUser,
  revokeOtherSessions,
  setThemeCookie,
  userCount,
} from "@/lib/auth";
import { must, newId, nowIso, sb } from "@/lib/db";
import {
  generateAccessCode,
  manualAccessCode,
  normalizeAccessCode,
  verifyAccessCode,
} from "@/lib/access-codes";
import {
  clearCodeFailures,
  clearLoginLock,
  isCodeAttemptBlocked,
  isLoginLocked,
  loginAttemptKey,
  nameLockKey,
  registerCodeFailure,
  registerLoginFailure,
  stageAccessCodeReveal,
} from "@/lib/codes";
import { logActivity, notifyAdmins } from "@/lib/notify";
import { actionError, actionOk, emailError, field, friendlyDbError, validateEmail } from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { getActiveSemester } from "@/lib/data";
import { getTheme, isThemeId } from "@/lib/themes";
import { homeForRole, type Role } from "@/lib/utils";

async function clientIp(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return headerList.get("x-real-ip") ?? "unknown";
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export async function loginAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
  const displayName = field(formData, "name", 120);
  const code = field(formData, "access_code", 40);
  if (!displayName || !code) return actionError("Nama dan kode akses wajib diisi.");

  const ip = await clientIp();
  const ipKey = loginAttemptKey(`ip:${displayName}`, ip);
  if (await isCodeAttemptBlocked(ipKey)) {
    return actionError("Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi.");
  }

  const { data: users } = await sb().from("users").select("id, full_name, role, is_active, access_code_hash, access_code_disabled").ilike("full_name", displayName);
  const matches = ((users ?? []) as Array<{ id: string; full_name: string; role: Role; is_active: boolean; access_code_hash: string | null; access_code_disabled: boolean }>).filter((u) => sameName(u.full_name, displayName));

  if (matches.length === 0) {
    await registerCodeFailure(ipKey);
    return actionError("Nama atau kode akses salah.");
  }

  const normalized = normalizeAccessCode(code);
  if (!normalized) {
    await registerCodeFailure(ipKey);
    return actionError("Format kode akses tidak valid.");
  }

  const nameKey = nameLockKey(displayName);
  const nameLocked = matches.length > 1 && await isLoginLocked(nameKey);
  if (nameLocked) {
    return actionError("Akun dengan nama ini dikunci karena terlalu banyak percobaan salah. Hubungi admin untuk membuka kunci.");
  }

  // find matching user by code
  let matched: typeof matches[number] | null = null;
  for (const u of matches) {
    if (!u.access_code_hash || u.access_code_disabled) continue;
    if (verifyAccessCode(normalized, u.access_code_hash)) { matched = u; break; }
  }

  if (!matched) {
    await registerCodeFailure(ipKey);
    // record failures for candidates (or name lock for ambiguous)
    if (matches.length === 1) {
      const u = matches[0];
      const result = await registerLoginFailure(u.id, u.full_name);
      if (result.justLocked) {
        await notifyAdmins({ title: "Akun terkunci", message: `${u.full_name} terkunci setelah ${result.attempts} kali salah kode.`, type: "warning", link: "/admin/pengguna" });
      }
      if (result.locked) return actionError("Akun ini dikunci karena terlalu banyak percobaan salah. Hubungi admin untuk membuka kunci.");
    } else {
      const result = await registerLoginFailure(nameKey, displayName);
      if (result.justLocked) {
        await notifyAdmins({ title: "Login nama ganda dikunci", message: `Nama "${displayName}" dikunci setelah percobaan kode salah berulang.`, type: "warning", link: "/admin/pengguna" });
      }
      if (result.locked) return actionError("Akun dengan nama ini dikunci karena terlalu banyak percobaan salah. Hubungi admin untuk membuka kunci.");
    }
    return actionError("Nama atau kode akses salah.");
  }

  if (!matched.is_active) return actionError("Akun ini nonaktif. Hubungi admin.");
  if (await isLoginLocked(matched.id)) {
    return actionError("Akun ini dikunci karena terlalu banyak percobaan salah. Hubungi admin untuk membuka kunci.");
  }

  await clearCodeFailures(ipKey);
  await clearLoginLock(matched.id);
  await clearLoginLock(nameKey);
  await ensureThemePreference(matched.id);
  await createSession(matched.id);
  await logActivity(matched.id, "login", "user", matched.id, matched.full_name);
  redirect(homeForRole(matched.role));
  } catch (e: any) {
    // rethrow Next redirect/notFound
    if (e && typeof e === 'object' && ('digest' in e) && String((e as any).digest).startsWith('NEXT_')) throw e;
    console.error('[loginAction] error', e?.stack || e);
    return actionError('Gagal masuk: ' + (e?.message || 'unknown error'));
  }
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) await logActivity(user.id, "logout", "user", user.id, user.full_name);
  await destroySession();
  redirect("/login");
}

export async function setThemeAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const theme = field(formData, "theme", 30);
  if (!isThemeId(theme)) return;
  const next = getTheme(theme);
  const now = nowIso();
  const { data: existing } = await sb().from("theme_preferences").select("user_id").eq("user_id", user.id).maybeSingle();
  if (existing) {
    await sb().from("theme_preferences").update({ theme: next, updated_at: now }).eq("user_id", user.id);
  } else {
    await sb().from("theme_preferences").insert({ user_id: user.id, theme: next, updated_at: now });
  }
  await setThemeCookie(next);
  revalidatePath("/", "layout");
}

export async function bootstrapAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const count = await userCount();
  if (count > 0) return actionError("Setup awal sudah dilakukan. Silakan masuk.");

  const fullName = field(formData, "full_name", 120);
    const email = field(formData, "email", 120).toLowerCase();
  const nim = field(formData, "nim", 40) || null;
  if (!fullName) return actionError("Nama wajib diisi.");
  if (!email || !validateEmail(email)) return actionError("Email tidak valid.");

  const generated = generateAccessCode();
  const adminId = newId();
  const now = nowIso();
  const semesterId = newId();

  const { error: userErr } = await sb().from("users").insert({
    id: adminId, email, password_hash: hashPassword(randomBytes(24).toString("hex")),
    full_name: fullName, role: "admin", is_active: true, nim,
    access_code_hash: generated.hash, access_code_hint: generated.hint,
    access_code_updated_at: now, access_code_disabled: false, created_at: now, updated_at: now,
  });
  if (userErr) return actionError(friendlyDbError(userErr));

  await sb().from("theme_preferences").insert({ user_id: adminId, theme: "lavender", updated_at: now });
  await sb().from("semesters").insert({ id: semesterId, name: "Semester Aktif", is_active: true, created_at: now });
  await logActivity(adminId, "bootstrap", "user", adminId, fullName);

  await createSession(adminId);
  const revealId = stageAccessCodeReveal(adminId, {
    raw: generated.raw,
    name: fullName,
    phone: null,
    email,
    role: "admin",
    note: "Akun admin awal",
  });
  redirect(`/admin/pengguna?ok=created&reveal=${revealId}&new=1`);
}

export async function setupInitialAccessAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  // Alias of bootstrap for older form
  return bootstrapAction(_state, formData);
}

export async function setupAction(state: ActionState, formData: FormData): Promise<ActionState> { return bootstrapAction(state, formData); }
export async function saveThemeAction(theme: string): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  if (!isThemeId(theme)) return { ok: false, message: "Tema tidak dikenal." };
  const next = getTheme(theme);
  const now = nowIso();
  const { data: existing } = await sb().from("theme_preferences").select("user_id").eq("user_id", user.id).maybeSingle();
  if (existing) {
    await sb().from("theme_preferences").update({ theme: next, updated_at: now }).eq("user_id", user.id);
  } else {
    await sb().from("theme_preferences").insert({ user_id: user.id, theme: next, updated_at: now });
  }
  await setThemeCookie(next);
  revalidatePath("/", "layout");
  return { ok: true, message: "" };
}

export async function changeOwnAccessCodeAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const raw = field(formData, "new_access_code", 64);
  const confirm = field(formData, "confirm_access_code", 64);
  const code = manualAccessCode(raw);
  if (!code) return actionError("Kode akses tidak valid. Gunakan 6-32 karakter huruf/angka.");
  if (normalizeAccessCode(raw) !== normalizeAccessCode(confirm)) return actionError("Konfirmasi kode akses tidak sama.");
  const now = nowIso();
  const { error } = await sb().from("users").update({
    access_code_hash: code.hash,
    access_code_hint: code.hint,
    access_code_updated_at: now,
    access_code_disabled: false,
    updated_at: now,
  }).eq("id", user.id);
  if (error) return actionError(friendlyDbError(error));
  await revokeOtherSessions(user.id);
  await clearLoginLock(user.id);
  await clearLoginLock(nameLockKey(user.full_name));
  await logActivity(user.id, "self_change_access_code", "user", user.id, user.full_name);
  refresh();
  const revealId = stageAccessCodeReveal(user.id, {
    raw: code.raw,
    name: user.full_name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    note: "Kode akses akun Anda",
  });
  redirect(`/profil?reveal=${revealId}`);
}

export async function updateProfileAction(state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  // Users may not change their own role/access. Name is kept editable as profile display name,
  // but we keep it consistent across user/student records.
  const fullName = field(formData, "full_name", 150);
  const email = field(formData, "email", 150).toLowerCase();
  const phone = field(formData, "phone", 40);
  const nim = field(formData, "nim", 40).toUpperCase();
  if (!fullName) return actionError("Nama wajib diisi.");
  const emailErr = emailError(email);
  if (emailErr) return actionError(emailErr);

  const now = nowIso();
  const userPatch: Record<string, unknown> = { full_name: fullName, email, phone: phone || null, updated_at: now };
  if (user.role === "mahasiswa") {
    // NIM belongs to the mahasiswa's own profile; admins manage others via admin panel.
    if (nim) {
      const { data: nimOwner } = await sb().from("users").select("id").eq("nim", nim).neq("id", user.id).maybeSingle();
      if (nimOwner) return actionError("NIM tersebut sudah dipakai akun lain.");
      const { data: stuOwner } = await sb().from("students").select("id, user_id").eq("nim", nim).neq("user_id", user.id).maybeSingle();
      if (stuOwner && (stuOwner as { user_id?: string | null }).user_id && (stuOwner as { user_id?: string | null }).user_id !== user.id) {
        return actionError("NIM tersebut sudah dipakai data mahasiswa lain.");
      }
      userPatch.nim = nim;
    }
  }

  const { error } = await sb().from("users").update(userPatch).eq("id", user.id);
  if (error) return actionError(friendlyDbError(error));

  // Keep linked student record in sync (mahasiswa only has student row usually).
  const studentPatch: Record<string, unknown> = { name: fullName, email, updated_at: now };
  if (phone !== undefined) studentPatch.phone = phone || null;
  if (user.role === "mahasiswa" && nim) studentPatch.nim = nim;
  if (user.student_id) {
    await sb().from("students").update(studentPatch).eq("id", user.student_id);
  } else {
    await sb().from("students").update(studentPatch).eq("user_id", user.id);
  }

  await logActivity(user.id, "profile_update", "user", user.id, fullName);
  refresh();
  return actionOk("Profil berhasil diperbarui.");
}
function refresh() { revalidatePath("/", "layout"); }
