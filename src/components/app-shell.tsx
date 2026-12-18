"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  History,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Megaphone,
  Menu,
  Palette,
  Presentation,
  Settings,
  UserCog,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import {
  markAllReadAction,
  markReadAction,
} from "@/lib/actions/notifications";
import { ThemePicker } from "@/components/theme-picker";
import { ChibiMascot } from "@/components/mascot/chibi-mascot";
import { Avatar } from "@/components/ui/primitives";
import type { NotificationRow } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { ROLE_LABELS, cn, relativeTime, todayLong } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const NAV: Record<string, NavGroup[]> = {
  admin: [
    {
      label: "Utama",
      items: [
        { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
        { href: "/admin/mata-kuliah", label: "Mata Kuliah", icon: BookOpen },
        { href: "/admin/pengguna", label: "Pengguna & Akses", icon: UserCog },
      ],
    },
    {
      label: "Perkuliahan",
      items: [
        { href: "/admin/absensi", label: "Absensi", icon: ClipboardCheck },
        { href: "/admin/tugas", label: "Tugas", icon: ClipboardList },
        { href: "/admin/presentasi", label: "Presentasi", icon: Presentation },
        { href: "/admin/pengumuman", label: "Pengumuman", icon: Megaphone },
      ],
    },
    {
      label: "Administrasi",
      items: [
        { href: "/admin/laporan", label: "Laporan", icon: BarChart3 },
        { href: "/admin/semester", label: "Semester", icon: CalendarClock },
        { href: "/admin/aktivitas", label: "Aktivitas", icon: History },
        { href: "/admin/kode-akses", label: "Kode Akses Saya", icon: LockKeyhole },
        { href: "/profil", label: "Pengaturan", icon: Settings },
      ],
    },
  ],
  pj: [
    {
      label: "Utama",
      items: [
        { href: "/pj", label: "Ringkasan", icon: LayoutDashboard, exact: true },
        { href: "/pj/mata-kuliah", label: "Mata Kuliah Saya", icon: BookOpen },
      ],
    },
    {
      label: "Perkuliahan",
      items: [
        { href: "/pj/tugas", label: "Tugas", icon: ClipboardList },
        { href: "/pj/presentasi", label: "Presentasi", icon: Presentation },
        { href: "/pj/laporan", label: "Laporan", icon: BarChart3 },
      ],
    },
    {
      label: "Akun",
      items: [{ href: "/profil", label: "Pengaturan", icon: Settings }],
    },
  ],
  mahasiswa: [
    {
      label: "Utama",
      items: [
        { href: "/mahasiswa", label: "Ringkasan", icon: LayoutDashboard, exact: true },
        { href: "/mahasiswa/mata-kuliah", label: "Mata Kuliah", icon: BookOpen },
        { href: "/mahasiswa/tugas", label: "Tugas", icon: ClipboardList },
        { href: "/mahasiswa/presentasi", label: "Presentasi", icon: Presentation },
      ],
    },
    {
      label: "Informasi",
      items: [
        { href: "/mahasiswa/absensi", label: "Absensi", icon: ClipboardCheck },
        { href: "/mahasiswa/pengumuman", label: "Pengumuman", icon: Megaphone },
      ],
    },
    {
      label: "Akun",
      items: [{ href: "/profil", label: "Pengaturan", icon: Settings }],
    },
  ],
};

const ROLE_GREETING: Record<string, string> = {
  admin: "Semangat mengelola kelas hari ini!",
  pj: "Mata kuliahmu menanti!",
  mahasiswa: "Semangat kuliah hari ini!",
};

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function pageLabel(pathname: string): string {
  if (pathname.startsWith("/kelas/")) return "Ruang Mata Kuliah";
  if (pathname.startsWith("/notifikasi")) return "Notifikasi";
  if (pathname.startsWith("/profil")) return "Pengaturan";
  const all = Object.values(NAV).flatMap((groups) =>
    groups.flatMap((group) => group.items),
  );
  const match = all
    .filter((item) => isActive(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? "Ruang Kuliah Digital";
}

export function AppShell({
  user,
  notifications,
  unreadCount,
  children,
}: {
  user: SessionUser;
  notifications: NotificationRow[];
  unreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const groups = NAV[user.role] ?? NAV.mahasiswa;
  const flat = groups.flatMap((group) => group.items);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menu, setMenu] = useState<"theme" | "notif" | "user" | null>(null);
  const [pending, startTransition] = useTransition();

  function handleNotification(notification: NotificationRow) {
    setMenu(null);
    startTransition(async () => {
      if (!notification.is_read) await markReadAction(notification.id);
      if (notification.link) router.push(notification.link);
      else router.refresh();
    });
  }

  const brand = (
    <Link
      href={`/${user.role === "admin" ? "admin" : user.role}`}
      className="flex items-center gap-2.5"
            onClick={() => setDrawerOpen(false)}
    >
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-white/25 to-white/5 shadow-inner ring-1 ring-white/15">
        <GraduationCap size={21} strokeWidth={1.8} />
      </span>
      <span className="leading-none">
        <span className="display block text-[1.05rem] text-sidebar-ink">
          Ruang Kuliah
        </span>
        <span className="mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-sidebar-muted">
          Digital
        </span>
      </span>
    </Link>
  );

  const navList = (
    <nav className="mt-6 space-y-5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-sidebar-muted/70">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={cn("nav-link", active && "active")}
                >
                  <Icon size={17} strokeWidth={active ? 2.1 : 1.8} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const userCard = (
    <div className="mt-6 rounded-2xl bg-white/[0.055] p-3 ring-1 ring-white/10">
      <div className="flex items-center gap-2.5">
        <Avatar name={user.full_name} size={34} className="bg-white/15 text-white ring-1 ring-white/20" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-sidebar-ink">
            {user.full_name}
          </p>
          <p className="truncate text-[0.66rem] text-sidebar-muted">
            {ROLE_LABELS[user.role]}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Link
          href="/profil"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-[0.7rem] font-medium text-sidebar-ink transition hover:bg-white/15"
          onClick={() => setDrawerOpen(false)}
        >
          <Settings size={12} /> Profil
        </Link>
        <form action={logoutAction} className="flex-1">
          <button className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 px-2 py-1.5 text-[0.7rem] font-medium text-sidebar-muted transition hover:bg-white/10 hover:text-sidebar-ink">
            <LogOut size={12} /> Keluar
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="app-canvas min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[276px] flex-col bg-sidebar px-4 py-5 lg:flex">
        <div className="px-1 text-sidebar-ink">{brand}</div>
        <div className="mt-1 flex-1 overflow-y-auto pr-0.5">{navList}</div>
        {userCard}
        <div className="mt-3 hidden items-center gap-2 rounded-2xl bg-white/[0.04] p-2.5 xl:flex">
          <ChibiMascot pose="welcome" size={58} showNote={false} className="shrink-0" />
          <p className="text-[0.62rem] leading-relaxed text-sidebar-muted">
            {ROLE_GREETING[user.role] ?? "Selamat datang kembali!"}
          </p>
        </div>
        <p className="mt-4 px-1 text-[0.6rem] text-sidebar-muted/60">
          Satu ruang, seluruh ritme kuliah.
        </p>
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            aria-label="Tutup menu"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] animate-[slide-in_220ms_ease] flex-col bg-sidebar px-4 py-5 shadow-2xl">
            <div className="flex items-start justify-between px-1 text-sidebar-ink">
              {brand}
              <button
                onClick={() => setDrawerOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-sidebar-muted"
                aria-label="Tutup menu"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-0.5">{navList}</div>
            {userCard}
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[276px]">
        <header
          className="sticky top-0 z-30 border-b border-line/70 backdrop-blur-xl"
          style={{ backgroundColor: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
        >
          <div className="flex h-[64px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="icon-btn lg:hidden"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu"
              >
                <Menu size={19} />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {pageLabel(pathname)}
                </p>
                <p className="hidden text-[0.68rem] text-muted sm:block">
                  {todayLong()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="relative">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setMenu(menu === "theme" ? null : "theme")}
                  aria-label="Ganti tema"
                >
                  <Palette size={18} />
                </button>
                {menu === "theme" ? (
                  <>
                    <button
                      className="fixed inset-0 z-40 cursor-default"
                      aria-label="Tutup"
                      onClick={() => setMenu(null)}
                    />
                    <div className="dropdown absolute right-0 top-full z-50 mt-2 w-[250px] p-2.5">
                      <ThemePicker initialTheme={user.theme} variant="list" />
                    </div>
                  </>
                ) : null}
              </div>

              <div className="relative">
                <button
                  type="button"
                  className="icon-btn relative"
                  onClick={() => setMenu(menu === "notif" ? null : "notif")}
                  aria-label="Notifikasi"
                >
                  <Bell size={18} />
                  {unreadCount > 0 ? (
                                      <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[0.6rem] font-bold text-primary-ink ring-2 ring-bg">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </button>
                {menu === "notif" ? (
                  <>
                    <button
                      className="fixed inset-0 z-40 cursor-default"
                      aria-label="Tutup"
                      onClick={() => setMenu(null)}
                    />
                    <div className="dropdown absolute right-0 top-full z-50 mt-2 w-[min(370px,calc(100vw-2rem))]">
                      <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <p className="text-sm font-semibold text-ink">Notifikasi</p>
                        {unreadCount > 0 ? (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                await markAllReadAction();
                                router.refresh();
                              })
                            }
                            className="flex items-center gap-1 text-[0.68rem] font-semibold text-primary hover:underline"
                          >
                            <CheckCheck size={13} /> Tandai dibaca
                          </button>
                        ) : null}
                      </div>
                      <div className="max-h-[380px] overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-xs text-muted">
                            Belum ada notifikasi.
                          </div>
                        ) : (
                          notifications.slice(0, 8).map((notification) => (
                            <button
                              key={notification.id}
                              type="button"
                              onClick={() => handleNotification(notification)}
                              className="flex w-full items-start gap-2.5 border-b border-line/60 px-4 py-3 text-left transition hover:bg-surface-2 last:border-0"
                            >
                              <span
                                className={cn(
                                  "mt-1.5 h-1.5 w-1.5 flex-none rounded-full",
                                  notification.is_read ? "bg-line" : "bg-primary",
                                )}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-semibold leading-snug text-ink">
                                  {notification.title}
                                </span>
                                {notification.message ? (
                                  <span className="mt-0.5 block truncate text-[0.7rem] text-muted">
                                    {notification.message}
                                  </span>
                                ) : null}
                                <span className="mt-1 block text-[0.62rem] text-muted/80">
                                  {relativeTime(notification.created_at)}
                                </span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                      <Link
                        href="/notifikasi"
                        onClick={() => setMenu(null)}
                        className="block border-t border-line px-4 py-2.5 text-center text-[0.7rem] font-semibold text-primary hover:bg-surface-2"
                      >
                        Lihat semua notifikasi
                      </Link>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu(menu === "user" ? null : "user")}
                  className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pl-1 pr-2 transition hover:bg-surface-2"
                >
                  <Avatar name={user.full_name} size={30} />
                  <span className="hidden max-w-[120px] truncate text-xs font-semibold text-ink sm:block">
                    {user.full_name.split(" ")[0]}
                  </span>
                  <ChevronDown size={14} className="hidden text-muted sm:block" />
                </button>
                {menu === "user" ? (
                  <>
                    <button
                      className="fixed inset-0 z-40 cursor-default"
                      aria-label="Tutup"
                      onClick={() => setMenu(null)}
                    />
                    <div className="dropdown absolute right-0 top-full z-50 mt-2 w-[245px]">
                      <div className="border-b border-line px-4 py-3">
                        <p className="truncate text-sm font-semibold text-ink">
                          {user.full_name}
                        </p>
                        <p className="truncate text-[0.7rem] text-muted">
                          {user.email}
                        </p>
                        <span className="badge badge-primary mt-2">
                          {ROLE_LABELS[user.role]}
                        </span>
                      </div>
                      <div className="p-1.5">
                        <Link
                          href="/profil"
                          onClick={() => setMenu(null)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
                        >
                          <Settings size={14} /> Pengaturan profil
                        </Link>
                        <form action={logoutAction}>
                          <button className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-danger transition hover:bg-danger-soft">
                            <LogOut size={14} /> Keluar dari akun
                          </button>
                        </form>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="dashboard-enter mx-auto w-full max-w-[1420px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        aria-label="Navigasi utama"
      >
        <div className="grid grid-cols-5">
          {flat.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[0.62rem] font-medium transition-colors",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <Icon size={19} strokeWidth={active ? 2.2 : 1.8} />
                <span className="max-w-[68px] truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[0.62rem] font-medium text-muted"
          >
            <Menu size={19} strokeWidth={1.8} />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
