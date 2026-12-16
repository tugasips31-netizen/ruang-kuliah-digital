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
import {
  countSubscriptions,
  isPushConfigured,
  pushPublicKey,
} from "@/lib/push";
import { updateProfileAction } from "@/lib/actions/auth";
import { ROLE_LABELS, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function ProfilePage() {
  const user = await requireUser();
  const pushReady = await isPushConfigured();
  const pushEnabled = (await countSubscriptions(user.id)) > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Akun"
        title="Pengaturan"
        description="Perbarui profil, lihat info akses masuk, dan atur tema tampilan akun Anda."
      />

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
          description="Nama pengguna dipakai untuk masuk bersama kode akses Anda."
          icon={UserRound}
        >
          <ActionForm action={updateProfileAction} submitLabel="Simpan profil">
            <div>
              <label className="label">Nama pengguna</label>
              <input name="full_name" defaultValue={user.full_name} className="field" required />
              <p className="mt-1 text-[0.65rem] text-muted">
                Jika nama diubah, gunakan nama baru saat masuk.
              </p>
            </div>
            <div>
              <label className="label">Email kontak (opsional)</label>
              <input name="email" type="email" defaultValue={user.email} className="field" required />
            </div>
            <div>
              <label className="label">Peran</label>
              <input value={ROLE_LABELS[user.role]} readOnly className="field bg-surface-2/60" />
              <p className="mt-1 text-[0.65rem] text-muted">
                Peran hanya dapat diubah oleh admin melalui menu Pengguna &amp; Akses.
              </p>
            </div>
          </ActionForm>
        </SectionCard>

        <SectionCard
          title="Kode akses"
          description="Kode ini yang Anda pakai untuk masuk, bersama nama pengguna."
          icon={KeyRound}
        >
          <div className="space-y-3">
            <div className="soft-panel p-3.5">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-muted">
                Kode akses Anda
              </p>
              <code className="mt-1 block select-all font-mono text-lg font-bold tracking-[0.18em] text-ink">
                {user.access_code_hint ?? "Belum diatur"}
              </code>
              <p className="mt-1.5 text-[0.7rem] leading-relaxed text-muted">
                Hanya sebagian kode yang ditampilkan demi keamanan. Kode lengkap
                diberikan oleh admin saat akun dibuat.
              </p>
            </div>
            <Alert tone="warning">
              Lupa kode akses? Minta admin / sekretaris kelas meresetnya. Kode
              lama akan langsung tidak berlaku setelah direset.
            </Alert>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Tema tampilan"
        description="Pilih suasana yang paling nyaman. Pilihan tersimpan pada akun Anda dan mengikuti perangkat."
        icon={Palette}
      >
        <ThemePicker initialTheme={user.theme} variant="grid" />
        <p className="mt-4 flex items-center gap-1.5 text-[0.68rem] text-muted">
          <BadgeCheck size={13} className="text-success" />
          Tema dapat diganti kapan saja dari menu palet di bagian atas.
        </p>
      </SectionCard>

      {pushReady && pushPublicKey() ? (
        <SectionCard
          title="Notifikasi push"
          description="Aktifkan per perangkat untuk menerima pengingat dan pengumuman penting sebagai notifikasi sistem."
          icon={BellRing}
        >
          <PushToggle
            publicKey={pushPublicKey()}
            initiallyEnabled={pushEnabled}
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
