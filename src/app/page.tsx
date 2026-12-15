import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { GraduationCap, LogIn, Sparkles } from "lucide-react";
import { getCurrentUser, userCount } from "@/lib/auth";
import { getTheme } from "@/lib/themes";
import { homeForRole } from "@/lib/utils";
import { GuestThemeChooser } from "@/components/auth/guest-theme-chooser";
import { ChibiMascot, MascotDecor } from "@/components/mascot/chibi-mascot";

export const metadata: Metadata = {
  title: "Ruang Kuliah Digital",
  description:
    "Tempat seru untuk menemani aktivitas perkuliahanmu. Masuk dengan nama pengguna dan kode akses dari admin kelas.",
};

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeForRole(user.role));

  const cookiesStore = await cookies();
  const theme = getTheme(cookiesStore.get("rkd_theme")?.value);
  const empty = (await userCount()) === 0;

  return (
    <div className="app-canvas relative flex min-h-dvh flex-col overflow-hidden">
      {/* pastel backdrop */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(760px 460px at 8% -4%, var(--glow-1) 0%, transparent 62%), radial-gradient(680px 500px at 96% 6%, var(--glow-2) 0%, transparent 60%), radial-gradient(520px 340px at 50% 108%, color-mix(in srgb, var(--primary) 12%, transparent) 0%, transparent 72%)",
        }}
      />
      <MascotDecor className="opacity-80" />

      <header className="relative z-20">
        <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-primary-ink shadow-sm">
              <GraduationCap size={21} strokeWidth={1.8} />
            </span>
            <span className="leading-none">
              <span className="display block text-[1.05rem] text-ink">
                Ruang Kuliah
              </span>
              <span className="mt-1 block text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-muted">
                Digital
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <GuestThemeChooser initialTheme={theme} />
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-7 px-4 pb-14 pt-6 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pb-20 lg:pt-8">
          {/* mascot */}
          <div className="animate-up relative order-1 mx-auto w-full max-w-[330px] sm:max-w-[400px] lg:order-2">
            <div className="mascot-float absolute -left-3 top-6 hidden select-none sm:block">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-line bg-surface/85 text-warning shadow-sm backdrop-blur">
                <Sparkles size={18} />
              </span>
            </div>
            <div className="mascot-float-delayed absolute -right-2 top-16 hidden select-none sm:block">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface/85 text-[#d79ab2] shadow-sm backdrop-blur">
                <span className="text-lg leading-none">♡</span>
              </span>
            </div>
            <div className="mascot-blob absolute left-1/2 top-1/2 z-0 h-[86%] w-[96%] -translate-x-1/2 -translate-y-1/2 rounded-[46%_54%_52%_48%/52%_44%_56%_48%] bg-primary-soft/70 blur-[2px]" />
            <ChibiMascot pose="welcome" size={380} className="drop-shadow-sm" />
          </div>

          {/* greeting */}
          <div className="animate-up animate-up-2 order-2 text-center lg:order-1 lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-line/70 bg-surface/70 px-3.5 py-1.5 text-[0.72rem] font-semibold text-primary shadow-sm backdrop-blur">
              <span className="mascot-twinkle inline-block h-1.5 w-1.5 rounded-full bg-primary" />
              Ruang Kuliah Digital
            </span>

            <h1 className="display mt-5 text-[2.4rem] leading-[1.06] text-ink sm:text-[3.15rem] xl:text-[3.65rem]">
              Haii, Selamat Datang di{" "}
              <span className="relative inline-block">
                <span className="relative z-10 bg-gradient-to-r from-primary via-[color:color-mix(in_srgb,var(--primary)_62%,#d79ab2)] to-[#d79ab2] bg-clip-text text-transparent">
                  Ruang Kuliah Digital!
                </span>
                <span
                  className="absolute inset-x-0 bottom-1 -z-0 h-3 rounded-full opacity-50"
                  style={{ background: "var(--glow-1)" }}
                />
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-md text-[1rem] leading-relaxed text-muted lg:mx-0">
              Tempat seru untuk menemani aktivitas perkuliahanmu.
            </p>

            <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
              <Link href="/login" className="btn btn-primary btn-lg group">
                <LogIn size={18} />
                Log In
              </Link>
            </div>

            {empty ? (
              <p className="mx-auto mt-6 max-w-md rounded-2xl border border-warning/20 bg-warning-soft px-4 py-3 text-[0.75rem] leading-relaxed text-ink lg:mx-0">
                Aplikasi belum punya akun.{" "}
                <Link href="/setup" className="link">
                  Siapkan admin pertama
                </Link>{" "}
                untuk mulai mengelola akun kelas.
              </p>
            ) : null}
          </div>
        </section>
      </main>

      <footer className="relative z-10 px-4 pb-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 text-[0.68rem] text-muted/80">
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap size={13} /> Ruang Kuliah Digital
          </span>
          <span className="inline-flex items-center gap-1.5">
            dibuat dengan <span className="text-[#d79ab2]">♡</span> ·{" "}
            {new Date().getFullYear()}
          </span>
        </div>
      </footer>
    </div>
  );
}
