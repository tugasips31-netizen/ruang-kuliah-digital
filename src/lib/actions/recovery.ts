"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/auth";
import { actionError, actionOk, field, friendlyDbError } from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { generateAccessCode } from "@/lib/access-codes";
import { clearLoginLock, putRevealBatch } from "@/lib/codes";
import { newId, nowIso, sb } from "@/lib/db";
import { logActivity, notifyAdmins, notifyUser } from "@/lib/notify";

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
    const matched = matches.find((u) => {
      const email = (u.email ?? "").trim().toLowerCase();
      const phone = (u.phone ?? "").replace(/[^0-9+]/g, "");
      const phoneNorm = contactNorm.replace(/[^0-9+]/g, "");
      return (email && email === contactNorm) || (phone && phoneNorm && phone === phoneNorm);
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
      return actionOk("Permintaan diterima. Admin akan memverifikasi data Anda. Jika cocok, admin akan mengirim kode akses baru.");
    }

    await notifyAdmins({
      title: "Permintaan lupa kode akses",
      message: matched
        ? matched.full_name + " meminta pemulihan kode akses. Cocokkan data lalu buat kode baru."
        : "Ada permintaan pemulihan kode akses untuk nama \"" + fullName + "\" (perlu verifikasi manual).",
      type: "warning",
      link: "/admin/pengguna#permintaan-pemulihan",
    });

    return actionOk("Permintaan diterima. Admin akan memverifikasi data Anda. Jika cocok, admin akan mengirim kode akses baru melalui kontak yang terdaftar.");
  } catch (e) {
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

  const { data: user } = await sb().from("users").select("id, role, full_name").eq("id", r.user_id).maybeSingle();
  if (!user) redirect("/admin/pengguna?error=notfound#permintaan-pemulihan");
  const u = user as { id: string; role: "admin" | "pj" | "mahasiswa"; full_name: string };

  const code = generateAccessCode();
  const now = nowIso();
  await sb().from("users").update({
    access_code_hash: code.hash,
    access_code_hint: code.hint,
    access_code_updated_at: now,
    access_code_disabled: false,
    updated_at: now,
  }).eq("id", u.id);
  await sb().from("sessions").delete().eq("user_id", u.id);
  await clearLoginLock(u.id);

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

  const batchId = randomUUID();
  putRevealBatch(batchId, admin.id, [{ id: u.id, raw: code.raw, role: u.role, course_name: null, note: u.full_name }]);
  revalidatePath("/", "layout");
  redirect("/admin/pengguna?batch=" + batchId + "&ok=1#permintaan-pemulihan");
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
