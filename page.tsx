import type { Metadata } from "next";
import {
  BadgeCheck,
  BellRing,
  KeyRound,
  Palette,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ui/form";
import {
  Alert,
  Avatar,
  Badge,
  PageHeader,
  SectionCard,
} from "@/components/ui/primitives";
import { ThemePicker } from "@/components/theme-picker";
import { PushToggle } from "@/components/push-toggle";
import { countSubscriptions, isPushConfigured } from "@/lib/push";
import { changeOwnAccessCodeAction, updateProfileAction } from "@/lib/actions/auth";
import { saveNotificationPreferencesAction } from "@/lib/actions/notifications";
import { getNotificationPreferences } from "@/lib/data";
import { peekRevealBatch } from "@/lib/codes";
import { ROLE_LABELS, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengaturan" };

type Search = Promise<{ reveal?: string }>;
export default async function ProfilePage({ searchParams }: { searchParams?: Search }) {
  const user = await requireUser();
  const params = (await searchParams) ?? {};
  const revealed = typeof params.reveal === "string" ? peekRevealBatch(params.reveal, user.id) : null;
  const pushReady = await isPushConfigured();
  const pushEnabled = (await countSubscriptions(user.id)) > 0;
  const notifPrefs = await getNotificationPreferences(user.id);
  const missing: string[] = [];
  if (user.role === "mahasiswa" && !user.nim) missing.push("NIM");
  if (!user.email || user.email.endsWith("@kelas.local")) missing.push("email aktif");
  if (!user.phone) missing.push("nomor WhatsApp");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Akun"
        title="Pengaturan"
        description="Perbarui profil, kelola kode akses Anda, dan atur tema tampilan akun."
      />

      {revealed && revealed.length > 0 && (
        <Alert tone="success">
          <div className="space-y-2">
            <p className="font-semibold">Kode akses baru Anda (hanya ditampilkan sekali):</p>
            {revealed.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <code className="rounded-lg bg-surface px-2.5 py-1.5 font-mono text-sm font-semibold tracking-[0.14em] text-ink">{c.raw}</code>
                <span className="text-[0.7rem] text-muted">Simpan sekarang. Kode lama sudah tidak berlaku.</span>
              </div>
            ))}
          </div>
        </Alert>
      )}
      {missing.length > 0 && (
        <Alert tone="warning">
          Lengkapi profil Anda: <span className="font-semibold">{missing.join(", ")}</span>. Data ini membantu admin menghubungi Anda dan memproses pemulihan kode akses dengan aman.
        </Alert>
      )}

      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={user.full_name} size={56} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-ink">{user.full_name}</h2>
              <Badge tone={user.role === "admin" ? "primary" : user.role === "pj" ? "success" : "neutral"}>
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="mt-0.5 text-[0.68rem] text-muted">
              {user.nim ? `NIM ${user.nim} · ` : ""}
              Terdaftar sejak {formatDateTime(user.created_at)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[0.7rem] font-medium text-success">
          <ShieldCheck size={15} /> Sesi aman aktif
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Profil"
          description="Nama tampil dan kontak Anda. Username/peran/hak akses tidak bisa diubah sendiri."
          icon={UserRound}
        >
          <ActionForm action={updateProfileAction} submitLabel="Simpan profil">
            <div>
              <label className="label">Nama lengkap</label>
              <input name="full_name" defaultValue={user.full_name} required className="field" />
            </div>
            {user.role === "mahasiswa" && (
              <div>
                <label className="label">NIM</label>
                <input name="nim" defaultValue={user.nim ?? ""} className="field" placeholder="Nomor Induk Mahasiswa" />
              </div>
            )}
            <div>
              <label className="label">Email aktif</label>
              <input name="email" type="email" defaultValue={user.email} required className="field" />
              <p className="mt-1 text-[0.68rem] text-muted">Dipakai untuk kontak/pemulihan akun.</p>
            </div>
            <div>
              <label className="label">Nomor WhatsApp</label>
              <input name="phone" defaultValue={user.phone ?? ""} className="field" placeholder="08xxxxxxxxxx" />
            </div>
          </ActionForm>
        </SectionCard>

        <SectionCard
          title="Akses masuk"
          description="Ruang Kuliah Digital memakai nama pengguna + kode akses."
          icon={KeyRound}
        >
          <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-surface-2/60 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted">Metode masuk</p>
              <div className="mt-2 flex items-center gap-2">
                <Badge tone="primary">Nama + Kode Akses</Badge>
                <span className="text-xs text-muted">tanpa password</span>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[0.66rem] text-muted">Kode akses Anda (petunjuk)</p>
                <p className="mt-1 font-mono text-sm font-semibold tracking-[0.12em] text-ink">
                  {user.access_code_hint ?? "••••-••••-••••"}
                </p>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[0.66rem] text-muted">Status</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-ink">
                  <BadgeCheck size={15} className="text-success" /> Aktif
                </p>
              </div>
            </div>
            <Alert tone="info">
              Demi keamanan, kode lama tidak bisa ditampilkan (hanya hash yang disimpan). Jika perlu, buat kode baru di bawah — kode baru hanya ditampilkan sekali.
            </Alert>
            <ActionForm action={changeOwnAccessCodeAction as any} submitLabel="Buat kode akses baru saya"  >
              <p className="text-[0.72rem] leading-relaxed text-muted">Kode lama akan langsung tidak berlaku setelah kode baru dibuat.</p>
            </ActionForm>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Tema tampilan" description="Pilih nuansa pastel favorit Anda. Perubahan langsung tersimpan ke akun." icon={Palette}>
        <ThemePicker initialTheme={user.theme} />
      </SectionCard>

      <SectionCard title="Pengaturan notifikasi" description="Pilih jenis info yang ingin Anda terima. Notifikasi penting tetap bisa muncul di dalam aplikasi." icon={BellRing}>
        <ActionForm action={saveNotificationPreferencesAction} submitLabel="Simpan pengaturan notifikasi">
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ["task_reminders","Pengingat tugas/deadline", notifPrefs.task_reminders],
              ["announcements","Pengumuman kelas", notifPrefs.announcements],
              ["schedule_changes","Perubahan jadwal/pertemuan", notifPrefs.schedule_changes],
              ["attendance_reminders","Pengingat absensi/laporan PJ", notifPrefs.attendance_reminders],
              ["recovery_alerts","Permintaan pemulihan kode (admin)", notifPrefs.recovery_alerts],
              ["push_enabled","Izinkan push ke perangkat", notifPrefs.push_enabled],
            ].map(([name,label,checked]) => (
              <label key={String(name)} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-sm text-ink">
                <input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="h-4 w-4 rounded border-line text-primary" />
                <span>{label as string}</span>
              </label>
            ))}
          </div>
          <p className="text-[0.68rem] text-muted">Pengingat terjadwal (deadline/laporan) hanya aktif jika scheduler server/Supabase Edge Function + VAPID dikonfigurasi.</p>
        </ActionForm>
        {pushReady ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-surface-2/30 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted">Status perangkat ini: <span className={pushEnabled ? "font-medium text-success" : "font-medium text-muted"}>{pushEnabled ? "push aktif" : "push belum aktif"}</span></div>
            <PushToggle publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} initiallyEnabled={pushEnabled} />
          </div>
        ) : (
          <p className="mt-3 text-[0.68rem] text-muted">Push perangkat belum dikonfigurasi (VAPID). Notifikasi in-app tetap berjalan.</p>
        )}
      </SectionCard>
    </div>
  );
}
