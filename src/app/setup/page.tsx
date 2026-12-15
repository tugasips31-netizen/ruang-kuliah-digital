import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  ShieldCheck,
  Sparkles,
  UserRoundCog,
} from "lucide-react";
import { userCount } from "@/lib/auth";
import { getActiveSemester } from "@/lib/data";
import { setupAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/ui/form";
import { Badge } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Siapkan Aplikasi",
};

export default async function SetupPage() {
  if ((await userCount()) > 0) redirect("/login");
  const semester = await getActiveSemester();

  return (
    <div className="app-canvas grid min-h-dvh lg:grid-cols-[0.85fr_minmax(480px,1.15fr)]">
      <section className="relative hidden overflow-hidden bg-sidebar p-10 lg:flex lg:flex-col xl:p-14">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(700px 500px at 10% 0%, rgba(182,155,215,0.3) 0%, transparent 60%), radial-gradient(500px 400px at 100% 100%, rgba(113,134,104,0.2) 0%, transparent 55%)",
          }}
        />
        <div className="relative flex items-center gap-2.5 text-sidebar-ink">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <GraduationCap size={23} strokeWidth={1.7} />
          </span>
          <span className="leading-none">
            <span className="display block text-[1.15rem]">Ruang Kuliah</span>
            <span className="mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.26em] text-sidebar-muted">
              Digital
            </span>
          </span>
        </div>

        <div className="relative mt-16 max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[0.68rem] font-medium text-sidebar-muted">
            <Sparkles size={13} /> Langkah pertama
          </span>
          <h1 className="display mt-5 text-[2.9rem] leading-[1.06] text-sidebar-ink">
            Mulai ruang kuliahmu dengan satu akun pengelola.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-muted">
            Akun pertama menjadi Admin / Sekretaris Kelas. Setelah itu, Anda
            dapat menambahkan PJ mata kuliah, data mahasiswa, dan seluruh
            kegiatan perkuliahan.
          </p>

          <div className="mt-8 space-y-3">
            {[
              {
                icon: UserRoundCog,
                title: "Akun admin",
                text: "Mengelola seluruh kelas dan mata kuliah.",
              },
              {
                icon: ShieldCheck,
                title: "Hak akses aman",
                text: "Peran diperiksa di server setiap permintaan.",
              },
              {
                icon: KeyRound,
                title: "Data milik Anda",
                text: "Tersimpan di database aplikasi, bukan data contoh.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-white/10 text-sidebar-ink">
                  <Icon size={17} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-sidebar-ink">{title}</p>
                  <p className="mt-0.5 text-[0.7rem] leading-relaxed text-sidebar-muted">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative mt-auto pt-10 text-[0.65rem] text-sidebar-muted/70">
          Ruang Kuliah Digital · Satu kelas, seluruh semester.
        </p>
      </section>

      <section className="flex min-h-dvh items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[560px]">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-primary-ink">
                <GraduationCap size={21} />
              </span>
              <span className="display text-[1.05rem] text-ink">Ruang Kuliah Digital</span>
            </div>
          </div>

          <Badge tone="primary">
            <CheckCircle2 size={12} /> Persiapan awal
          </Badge>
          <h2 className="display mt-3 text-[2rem] leading-tight text-ink">
            Buat akun sekretaris kelas
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Halaman ini hanya muncul sekali, saat aplikasi belum memiliki akun.
            Isi data dengan benar — akun ini memiliki akses penuh.
          </p>

          <div className="card mt-6 p-6 sm:p-7">
            <ActionForm action={setupAction} submitLabel="Buat akun & mulai">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="full_name" className="label">
                    Nama lengkap
                  </label>
                  <input
                    id="full_name"
                    name="full_name"
                    className="field"
                    required
                    autoFocus
                    placeholder="Contoh: Alya Putri"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="email" className="label">
                    Email admin
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="field"
                    required
                    autoComplete="email"
                    placeholder="sekretaris@kelas.ac.id"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="semester_name" className="label">
                    Nama semester aktif
                  </label>
                  <input
                    id="semester_name"
                    name="semester_name"
                    className="field"
                    required
                    defaultValue={semester?.name ?? "Semester Ganjil 2026/2027"}
                  />
                  <p className="mt-1.5 text-[0.7rem] text-muted">
                    Bisa diubah nanti di menu Semester.
                  </p>
                </div>
                <div className="sm:col-span-2 rounded-xl border border-primary/25 bg-primary-soft/50 px-3.5 py-3 text-[0.72rem] leading-relaxed text-ink">
                  Kode akses admin akan dibuat otomatis dan ditampilkan sekali
                  setelah akun tersimpan. Simpan kode itu untuk masuk.
                </div>
              </div>
            </ActionForm>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[0.68rem] text-muted">
            <ShieldCheck size={12} /> Kode akses disimpan sebagai hash, bukan teks
            biasa.
          </p>
        </div>
      </section>
    </div>
  );
}
