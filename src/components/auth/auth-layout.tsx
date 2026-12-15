import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, GraduationCap } from "lucide-react";
import type { ThemeId } from "@/lib/themes";
import { GuestThemeChooser } from "@/components/auth/guest-theme-chooser";
import {
  ChibiMascot,
  MascotDecor,
  type MascotPose,
} from "@/components/mascot/chibi-mascot";

export function AuthLayout({
  eyebrow,
  title,
  description,
  theme,
  children,
  footer,
  mascotPose,
  mascotGreeting,
}: {
  eyebrow: string;
  title: string;
  description: string;
  theme: ThemeId;
  children: ReactNode;
  footer?: ReactNode;
  mascotPose?: MascotPose;
  mascotGreeting?: string;
}) {
  return (
    <div className="app-canvas grid min-h-dvh lg:grid-cols-[0.95fr_1.05fr]">
      {/* mascot side */}
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 lg:flex lg:flex-col xl:p-14">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(720px 460px at 14% 0%, rgba(182,155,215,0.36) 0%, transparent 62%), radial-gradient(620px 520px at 100% 100%, rgba(180,123,117,0.22) 0%, transparent 62%)",
          }}
        />
        <div
          className="pointer-events-none absolute -right-24 top-16 h-80 w-80 rounded-full opacity-25 blur-3xl"
          style={{ background: "var(--primary)" }}
        />
        <div className="pointer-events-none absolute left-10 top-28 text-2xl text-white/15 mascot-float select-none">
          ✦
        </div>
        <div className="pointer-events-none absolute right-16 top-24 text-xl text-white/10 mascot-float-delayed select-none">
          ♡
        </div>
        <div className="pointer-events-none absolute bottom-24 right-12 text-3xl text-white/10 mascot-float select-none">
          ☁
        </div>

        <Link
          href="/"
          className="relative flex items-center gap-2.5 text-sidebar-ink"
        >
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <GraduationCap size={23} strokeWidth={1.7} />
          </span>
          <span className="leading-none">
            <span className="display block text-[1.15rem]">Ruang Kuliah</span>
            <span className="mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.26em] text-sidebar-muted">
              Digital
            </span>
          </span>
        </Link>

        <div className="relative flex flex-1 flex-col items-center justify-center py-8">
          <div className="relative w-full max-w-[370px]">
            <div className="mascot-blob absolute left-1/2 top-1/2 -z-0 h-[88%] w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-[46%_54%_52%_48%/52%_44%_56%_48%] bg-white/[0.07]" />
            <div className="mascot-float absolute -left-1 top-10 z-10 select-none">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/15 bg-white/10 text-lg text-white/80 backdrop-blur">
                ✦
              </span>
            </div>
            <div className="mascot-float-delayed absolute -right-1 bottom-16 z-10 select-none">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white/75 backdrop-blur">
                ♡
              </span>
            </div>

            {mascotPose ? (
              <div className="relative z-10">
                {mascotGreeting ? (
                  <div className="mascot-float absolute -top-1 right-0 z-20 rounded-2xl rounded-br-md border border-white/20 bg-white/95 px-3.5 py-2 text-[0.72rem] font-semibold text-ink shadow-lg">
                    {mascotGreeting}
                  </div>
                ) : null}
                <ChibiMascot
                  pose={mascotPose}
                  size={330}
                  className="mx-auto drop-shadow-xl"
                  showNote={false}
                />
              </div>
            ) : null}
          </div>

          <p className="mt-2 text-center text-[0.72rem] font-medium tracking-wide text-sidebar-muted/80">
            Tempat seru untuk aktivitas perkuliahanmu ✨
          </p>
        </div>
      </aside>

      {/* form side */}
      <section className="relative flex min-h-dvh flex-col overflow-hidden px-5 py-6 sm:px-8 lg:px-12">
        <MascotDecor className="opacity-60" />

        <div className="relative flex items-center justify-between lg:hidden">
          <Link href="/" className="flex items-center gap-2.5 text-ink">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-primary-ink">
              <GraduationCap size={21} strokeWidth={1.8} />
            </span>
            <span className="leading-none">
              <span className="display block text-[1rem]">Ruang Kuliah</span>
              <span className="mt-1 block text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-muted">
                Digital
              </span>
            </span>
          </Link>
          <Link href="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Beranda
          </Link>
        </div>

        <div className="relative flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[440px]">
            {mascotPose ? (
              <div className="mb-3 flex justify-center lg:hidden">
                <div className="relative">
                  <ChibiMascot pose={mascotPose} size={172} showNote={false} />
                  {mascotGreeting ? (
                    <span className="mascot-float absolute -right-3 top-2 rounded-2xl rounded-br-md border border-line bg-surface/95 px-2.5 py-1.5 text-[0.62rem] font-semibold text-primary shadow-sm">
                      {mascotGreeting}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="mb-5 text-center">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary">
                {eyebrow}
              </p>
              <h2 className="display mt-2 text-[1.85rem] leading-tight text-ink sm:text-[2.05rem]">
                {title}
              </h2>
              <p className="mx-auto mt-2 max-w-[360px] text-sm leading-relaxed text-muted">
                {description}
              </p>
            </div>

            <div className="card relative overflow-hidden p-6 shadow-sm sm:p-7">
              <div
                className="absolute inset-x-0 top-0 h-1.5"
                style={{
                  background:
                    "linear-gradient(90deg, var(--primary), #d79ab2, #f2c98a, var(--primary))",
                }}
              />
              {children}
            </div>

            {footer ? <div className="mt-4">{footer}</div> : null}

            <div className="mt-5">
              <p className="mb-2 text-center text-[0.65rem] font-medium text-muted">
                Tema tampilan
              </p>
              <GuestThemeChooser initialTheme={theme} />
            </div>

            <div className="mt-6 flex items-center justify-between text-[0.62rem] text-muted/80">
              <span>© {new Date().getFullYear()} Ruang Kuliah Digital</span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 hover:text-ink"
              >
                <ArrowLeft size={11} /> Beranda
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
