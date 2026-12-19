"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, revokeOtherSessions } from "@/lib/auth";
import { actionError, actionOk, field } from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { generateAccessCode } from "@/lib/access-codes";
import { clearLoginLock, nameLockKey, stageAccessCodeReveal } from "@/lib/codes";
import { newId, nowIso, sb } from "@/lib/db";
import { logActivity, notifyAdmins, notifyUser } from "@/lib/notify";
import { normalizeWaNumber } from "@/lib/utils";

function normalizeContact(value: string) {
  return value.trim().toLowerCase();
}

export async function submitRecoveryRequestAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const fullName = field(formData, "full_name", 150);
    const contact = field(formData, "contact", 160);
    if (!fullName || !contact) return actionError("Nama dan email/nomor WhatsApp wajib diisi.");

    const contactNorm = normalizeContact(contact);
    const { data: users } = await sb()
      .from("users")
      .select("id, full_name, email, phone, role, is_active")
      .ilike("full_name", fullName);
    const matches = ((users ?? []) as Array<{ id: string; full_name: string; email: string | null; phone: string | null; role: string; is_active: boolean }>)
      .filter((u) => u.full_name.trim().toLowerCase() === fullName.trim().toLowerCase());
    const contactWa = normalizeWaNumber(contactNorm);
    const matched = matches.find((u) => {
      const email = (u.email ?? "").trim().toLowerCase();
      const userWa = normalizeWaNumber(u.phone);
      return (email && email === contactNorm) || Boolean(contactWa && userWa && contactWa === userWa);
    }) ?? null;

    const now = nowIso();
    const { error } = await sb().from("access_code_recovery_requests").insert({
      id: newId(),
      user_id: matched?.id ?? null,
      full_name: fullName,
      contact,
      matched: Boolean(matched),
      status: "pending",
      note: matched ? null : "Data tidak cocok otomatis; perlu verifikasi manual admin.",
      created_at: now,
    });
    if (error) {
      await notifyAdmins({
        title: "Permintaan lupa kode akses",
        message: "Ada permintaan pemulihan kode akses untuk nama \"" + fullName + "\". (Penyimpanan request gagal: " + error.message + ")",
        type: "warning",
        link: "/admin/pengguna#permintaan-pemulihan",
      });
      return actionOk("Permintaan diterima. Admin akan memverifikasi data Anda. Jika cocok, admin akan mengatur kode akses baru.");
    }

    await notifyAdmins({
      title: "Permintaan lupa kode akses",
      message: matched
        ? matched.full_name + " meminta pemulihan kode akses. Cocokkan data lalu atur kode baru (manual)."
        : "Ada permintaan pemulihan kode akses untuk nama \"" + fullName + "\" (perlu verifikasi manual).",
      type: "warning",
      link: "/admin/pengguna#permintaan-pemulihan",
    });

    return actionOk("Permintaan diterima. Admin akan memverifikasi data Anda. Jika cocok, admin akan mengatur kode akses baru.");
  } catch {
    return actionError("Permintaan tidak dapat diproses saat ini. Coba lagi atau hubungi admin.");
  }
}

export async function resolveRecoveryRequestAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const requestId = field(formData, "request_id", 80);
  const { data: req } = await sb().from("access_code_recovery_requests").select("id, user_id, full_name, contact, status").eq("id", requestId).maybeSingle();
  if (!req) redirect("/admin/pengguna?error=notfound#permintaan-pemulihan");
  const r = req as { id: string; user_id: string | null; full_name: string; contact: string | null; status: string };
  if (r.status !== "pending") redirect("/admin/pengguna?ok=1#permintaan-pemulihan");
  if (!r.user_id) redirect("/admin/pengguna?error=notfound#permintaan-pemulihan");

  const { data: user } = await sb().from("users").select("id, role, full_name, phone, email").eq("id", r.user_id).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound#permintaan-pemulihan");
  const u = user as { id: string; role: "admin" | "pj" | "mahasiswa"; full_name: string; phone: string | null; email: string | null };

  const code = generateAccessCode();
  const now = nowIso();
  const { error: codeError } = await sb().from("users").update({
    access_code_hash: code.hash,
    access_code_hint: code.hint,
    access_code_updated_at: now,
    access_code_disabled: false,
    updated_at: now,
  }).eq("id", u.id);
  if (codeError) redirect("/admin/pengguna?error=db#permintaan-pemulihan");
  if (u.id === admin.id) await revokeOtherSessions(u.id);
  else await sb().from("sessions").delete().eq("user_id", u.id);
  await clearLoginLock(u.id);
  await clearLoginLock(nameLockKey(u.full_name));

  await sb().from("access_code_recovery_requests").update({
    status: "resolved",
    resolved_by: admin.id,
    resolved_at: now,
    note: "Kode akses baru dibuat oleh admin.",
  }).eq("id", r.id);

  await logActivity(admin.id, "recovery_resolve", "user", u.id, "Memproses pemulihan kode akses untuk " + u.full_name);
  await notifyUser(u.id, {
    title: "Kode akses baru dibuat",
    message: "Admin telah memproses permintaan pemulihan kode akses Anda. Gunakan kode baru dari admin untuk masuk.",
    type: "warning",
    link: "/profil",
  });

  revalidatePath("/", "layout");
  const revealId = stageAccessCodeReveal(admin.id, {
    raw: code.raw,
    name: u.full_name,
    phone: u.phone,
    email: u.email,
    role: u.role,
    note: "Pemulihan kode akses diproses admin",
  });
  redirect(`/admin/pengguna?ok=reset&reveal=${revealId}#permintaan-pemulihan`);
}

export async function rejectRecoveryRequestAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const requestId = field(formData, "request_id", 80);
  const note = field(formData, "note", 300) || "Permintaan ditolak / data tidak cocok.";
  const now = nowIso();
  await sb().from("access_code_recovery_requests").update({
    status: "rejected",
    resolved_by: admin.id,
    resolved_at: now,
    note,
  }).eq("id", requestId).eq("status", "pending");
  await logActivity(admin.id, "recovery_reject", "recovery", requestId, note);
  revalidatePath("/", "layout");
  redirect("/admin/pengguna?ok=1#permintaan-pemulihan");
}
