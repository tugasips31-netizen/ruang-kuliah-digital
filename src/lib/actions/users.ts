"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ensureThemePreference, requireAdmin, revokeOtherSessions } from "@/lib/auth";
import { newId, nowIso, pendingNim, sb } from "@/lib/db";
import { actionError, actionOk, emailError, field, friendlyDbError, optionalField } from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { generateAccessCode, manualAccessCode, type GeneratedAccessCode } from "@/lib/access-codes";
import { clearLoginLock, getLoginLock, nameLockKey, stageAccessCodeReveal } from "@/lib/codes";
import { closePjHistoryForCourse, closePjHistoryForUser, recordPjAssignment } from "@/lib/pj-history";
import { logActivity, notifyUser } from "@/lib/notify";
import type { Role } from "@/lib/utils";

const ROLES: Role[] = ["admin", "pj", "mahasiswa"];

function refresh() { revalidatePath("/", "layout"); }

async function invalidateAccess(userId: string, adminId: string, fullName: string) {
  if (userId === adminId) await revokeOtherSessions(userId);
  else await sb().from("sessions").delete().eq("user_id", userId);
  await clearLoginLock(userId);
  await clearLoginLock(nameLockKey(fullName));
}

function readRole(formData: FormData): Role {
  const value = field(formData, "role", 20);
  return ROLES.includes(value as Role) ? (value as Role) : "mahasiswa";
}

function readCourseIds(formData: FormData): string[] {
  return [...new Set(formData.getAll("course_ids").filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean))];
}

async function studentIdentityConflicts(nim: string | null, excludeStudentId?: string | null, excludeUserId?: string | null): Promise<{ id: string; user_id: string | null; nim: string | null } | undefined> {
  if (nim) {
    let q = sb().from("students").select("id, user_id, nim").eq("nim", nim);
    if (excludeStudentId) q = q.neq("id", excludeStudentId);
    const { data } = await q.maybeSingle();
    if (data) return data as { id: string; user_id: string | null; nim: string | null };
  }
  if (excludeUserId) {
    const { data } = await sb().from("students").select("id, user_id, nim").eq("user_id", excludeUserId).maybeSingle();
    if (data) return data as { id: string; user_id: string | null; nim: string | null };
  }
  return undefined;
}

async function enrollStudent(studentId: string, courseIds: string[]) {
  if (courseIds.length === 0) return;
  const rows = courseIds.map((courseId) => ({ course_id: courseId, student_id: studentId, created_at: nowIso() }));
  await sb().from("course_students").upsert(rows, { onConflict: "course_id,student_id", ignoreDuplicates: true });
}

async function assignPjCourses(userId: string, courseIds: string[], assignedBy: string) {
  const { data: current } = await sb().from("pj_assignments").select("course_id").eq("user_id", userId);
  const currentIds = new Set(((current ?? []) as Array<{ course_id: string }>).map((r) => r.course_id));
  const nextIds = new Set(courseIds);

  for (const courseId of currentIds) {
    if (!nextIds.has(courseId)) await closePjHistoryForCourse(courseId, assignedBy);
  }
  await sb().from("pj_assignments").delete().eq("user_id", userId);

  for (const courseId of courseIds) {
    await closePjHistoryForCourse(courseId, assignedBy);
    await sb().from("pj_assignments").upsert({ id: newId(), course_id: courseId, user_id: userId, created_at: nowIso() }, { onConflict: "course_id" });
    await recordPjAssignment(courseId, userId, assignedBy);
  }
}

async function nimClash(nim: string, excludeUserId: string) {
  const { data } = await sb().from("users").select("id").eq("nim", nim).neq("id", excludeUserId).maybeSingle();
  return Boolean(data);
}

function resolveAccessCode(formData: FormData): GeneratedAccessCode | { error: string } {
  const manual = optionalField(formData, "access_code", 64);
  if (manual) {
    const built = manualAccessCode(manual);
    if (!built) return { error: "Kode akses manual tidak valid. Gunakan 6-32 karakter huruf/angka." };
    return built;
  }
  return generateAccessCode();
}

export async function createAccountAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const fullName = field(formData, "full_name", 150);
  const nim = field(formData, "nim", 40).toUpperCase() || null;
  const phone = optionalField(formData, "phone", 40);
  const emailInput = optionalField(formData, "email", 160);
  const role = readRole(formData);
  const courseIds = readCourseIds(formData);

  if (fullName.length < 2) return actionError("Nama pengguna wajib diisi.");
  if (role === "pj" && courseIds.length === 0) return actionError("PJ harus ditautkan ke minimal satu mata kuliah.");

  const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "") || "user";
  const email = (emailInput?.toLowerCase() ?? `${slug}.${Date.now().toString(36)}@kelas.local`);
  const emailErr = emailError(email);
  if (emailErr) return actionError(emailErr);

  if (nim) {
    const { data: nimOwner } = await sb().from("users").select("id").eq("nim", nim).maybeSingle();
    if (nimOwner) return actionError("NIM tersebut sudah dipakai akun lain.");
  }

  const { data: existingUser } = await sb().from("users").select("id").eq("email", email).maybeSingle();
  if (existingUser) return actionError("Email sudah terdaftar. Gunakan email lain.");

  const accessCode = resolveAccessCode(formData);
  if ("error" in accessCode) return actionError(accessCode.error);
  const userId = newId();
  const now = nowIso();

  try {
    const { error: insErr } = await sb().from("users").insert({
      id: userId, email, password_hash: "disabled", full_name: fullName, role,
      is_active: true, nim, phone, access_code_hash: accessCode.hash, access_code_hint: accessCode.hint,
            access_code_updated_at: now, access_code_disabled: false, created_at: now, updated_at: now,
    });
    if (insErr) throw insErr;

    await ensureThemePreference(userId);

    if (role === "mahasiswa") {
      const inStudents = await studentIdentityConflicts(nim, null, userId);
      if (inStudents) {
        if (inStudents.user_id && inStudents.user_id !== userId) {
          await sb().from("students").update({ user_id: null, updated_at: now }).eq("id", inStudents.id);
        }
        await sb().from("students").update({ user_id: userId, name: fullName, nim: nim || inStudents.nim, email, phone, updated_at: now }).eq("id", inStudents.id);
        await enrollStudent(inStudents.id, courseIds);
      } else {
        const studentId = newId();
        const { error: sErr } = await sb().from("students").insert({
          id: studentId, user_id: userId, nim: nim || pendingNim(), name: fullName, email, phone, created_at: now, updated_at: now,
        });
        if (sErr) throw sErr;
        await enrollStudent(studentId, courseIds);
      }
    } else if (role === "pj") {
      await assignPjCourses(userId, courseIds, admin.id);
    }

    await logActivity(admin.id, "create", "account", userId, `Menambahkan akun ${role} ${fullName}`);
    await notifyUser(userId, {
      title: "Akun aktif",
      message: "Akun Ruang Kuliah Digital Anda telah dibuat. Minta kode akses ke admin.",
      type: "account",
      link: "/profil",
    });
    refresh();
    const revealId = stageAccessCodeReveal(admin.id, {
      raw: accessCode.raw,
      name: fullName,
      phone: phone || null,
      email,
      role,
      note: "Akun baru dibuat",
    });
    redirect(`/admin/pengguna?ok=created&reveal=${revealId}`);
  } catch (error) {
    const e = error as any;
    if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
    const message = error instanceof Error ? error.message : "";
    if (message.includes("sudah memiliki akun") || message.includes("sudah terdaftar")) return actionError(message);
    return actionError(friendlyDbError(error));
  }
}

export async function updateAccountAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  const { data: existing } = await sb().from("users").select("id, role, email").eq("id", userId).maybeSingle();
  if (!existing) return actionError("Akun tidak ditemukan.");

  const fullName = field(formData, "full_name", 150);
  const nim = field(formData, "nim", 40).toUpperCase();
  const phone = optionalField(formData, "phone", 40);
  const emailInput = optionalField(formData, "email", 160);
  const email = (emailInput?.toLowerCase() ?? (existing.email as string));
  const courseIds = readCourseIds(formData);

  if (fullName.length < 2) return actionError("Nama pengguna wajib diisi.");
  const emailErr = emailError(email);
  if (emailErr) return actionError(emailErr);
  if (nim && await nimClash(nim, userId)) return actionError("NIM tersebut sudah terdaftar.");

  try {
    const { error } = await sb().from("users").update({ full_name: fullName, nim: nim || null, email, phone, updated_at: nowIso() }).eq("id", userId);
    if (error) throw error;

    if (existing.role === "mahasiswa") {
      const { data: student } = await sb().from("students").select("id, nim").eq("user_id", userId).maybeSingle();
      if (student) {
        await sb().from("students").update({ name: fullName, nim: nim || (student.nim as string) || pendingNim(), email, phone, updated_at: nowIso() }).eq("id", student.id);
        // Always replace the enrollment set: an empty selection means "hapus semua".
        await sb().from("course_students").delete().eq("student_id", student.id);
        await enrollStudent(student.id as string, courseIds);
      }
    } else if (existing.role === "pj") {
      await assignPjCourses(userId, courseIds, admin.id);
    }

    await logActivity(admin.id, "update", "account", userId, `Memperbarui akun ${fullName}`);
    refresh();
    return actionOk("Akun berhasil diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function setAccessCodeAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  const raw = field(formData, "new_access_code", 64);
  const { data: user } = await sb().from("users").select("id, full_name, role, phone, email").eq("id", userId).maybeSingle();
  if (!user) return actionError("Akun tidak ditemukan.");

  const code = manualAccessCode(raw);
  if (!code) return actionError("Kode akses tidak valid. Gunakan 6-32 karakter huruf/angka (contoh: AFIFAH2026).");

  const { error } = await sb().from("users").update({
    access_code_hash: code.hash,
    access_code_hint: code.hint,
    access_code_updated_at: nowIso(),
    access_code_disabled: false,
    updated_at: nowIso(),
  }).eq("id", userId);
  if (error) return actionError(friendlyDbError(error));
  await invalidateAccess(userId, admin.id, user.full_name as string);
  await logActivity(admin.id, "update", "account", userId, `Mengatur kode akses manual untuk ${user.full_name}`);
  refresh();
  const revealId = stageAccessCodeReveal(admin.id, {
    raw: code.raw,
    name: user.full_name as string,
    phone: (user.phone as string) || null,
    email: (user.email as string) || null,
        role: user.role as Role,
    note: "Kode akses diatur manual oleh admin",
  });
  redirect(`/admin/pengguna?ok=reset&reveal=${revealId}`);
}

export async function resetAccessCodeAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  const { data: user } = await sb().from("users").select("id, role, full_name, phone, email").eq("id", userId).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound");

  const code = generateAccessCode();
  const { error } = await sb().from("users").update({
    access_code_hash: code.hash, access_code_hint: code.hint, access_code_updated_at: nowIso(),
    access_code_disabled: false, updated_at: nowIso(),
  }).eq("id", userId);
  if (error) redirect("/admin/pengguna?error=db");
  await invalidateAccess(userId, admin.id, user.full_name as string);
  await logActivity(admin.id, "update", "account", userId, `Mereset kode akses ${user.full_name}`);
  refresh();
  const revealId = stageAccessCodeReveal(admin.id, {
    raw: code.raw,
    name: user.full_name as string,
    phone: (user.phone as string) || null,
    email: (user.email as string) || null,
    role: user.role as Role,
    note: "Kode akses dibuat acak oleh admin",
  });
  redirect(`/admin/pengguna?ok=reset&reveal=${revealId}`);
}

export async function unlockLoginAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const lockKey = field(formData, "user_id", 80);
  const lock = await getLoginLock(lockKey);
  if (!lock) redirect("/admin/pengguna?error=notfound");
  await clearLoginLock(lockKey);
  await logActivity(admin.id, "security", "account", lockKey.startsWith("name:") ? null : lockKey, `Membuka kunci login ${lock.display_name}`);
  refresh();
  redirect("/admin/pengguna?ok=unlock");
}

export async function toggleAccountActiveAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  if (userId === admin.id) redirect("/admin/pengguna?error=self");
  const { data: user } = await sb().from("users").select("id, is_active, role, full_name").eq("id", userId).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound");

  if (user.is_active && user.role === "admin") {
    const { count } = await sb().from("users").select("id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true).neq("id", userId);
    if ((count ?? 0) === 0) redirect("/admin/pengguna?error=lastAdmin");
  }

  const { error } = await sb().from("users").update({ is_active: !user.is_active, updated_at: nowIso() }).eq("id", userId);
  if (error) redirect("/admin/pengguna?error=db");
  if (user.is_active) await sb().from("sessions").delete().eq("user_id", userId);
  await logActivity(admin.id, "update", "account", userId, `${user.is_active ? "Menonaktifkan" : "Mengaktifkan"} akun ${user.full_name}`);
  refresh();
  redirect("/admin/pengguna?ok=status");
}

export async function toggleAccessCodeAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  if (userId === admin.id) redirect("/admin/pengguna?error=self");
  const { data: user } = await sb().from("users").select("id, access_code_disabled, full_name").eq("id", userId).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound");

  const { error } = await sb().from("users").update({ access_code_disabled: !user.access_code_disabled, updated_at: nowIso() }).eq("id", userId);
  if (error) redirect("/admin/pengguna?error=db");
  await sb().from("sessions").delete().eq("user_id", userId);
  await logActivity(admin.id, "update", "account", userId, `${user.access_code_disabled ? "Mengaktifkan" : "Menonaktifkan"} kode akses ${user.full_name}`);
  refresh();
  redirect("/admin/pengguna?ok=code");
}

export async function deleteAccountAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = field(formData, "user_id", 60);
  if (userId === admin.id) redirect("/admin/pengguna?error=self");
  const { data: user } = await sb().from("users").select("id, role, full_name").eq("id", userId).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound");

  if (user.role === "admin") {
    const { count } = await sb().from("users").select("id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true).neq("id", userId);
    if ((count ?? 0) === 0) redirect("/admin/pengguna?error=lastAdmin");
  }

  await closePjHistoryForUser(userId, admin.id);
  await sb().from("students").update({ user_id: null, updated_at: nowIso() }).eq("user_id", userId);
  const { error } = await sb().from("users").delete().eq("id", userId);
  if (error) redirect("/admin/pengguna?error=db");
  await logActivity(admin.id, "delete", "account", userId, `Menghapus akun ${user.full_name}`);
  refresh();
  redirect("/admin/pengguna?ok=deleted");
}
