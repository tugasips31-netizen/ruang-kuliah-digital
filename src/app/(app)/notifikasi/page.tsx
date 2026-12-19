import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck, CheckCircle2, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listNotifications, unreadNotificationCount } from "@/lib/data";
import {
  markAllReadAction,
  markReadAction,
} from "@/lib/actions/notifications";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifikasi" };

const TYPE_LABELS: Record<string, string> = {
  pengumuman: "Pengumuman",
  tugas: "Tugas",
  presentasi: "Presentasi",
  absensi: "Absensi",
  materi: "Materi",
  pertemuan: "Pertemuan",
  sistem: "Sistem",
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const notifications = await listNotifications(user.id, 100);
  const unread = await unreadNotificationCount(user.id);

  return (
    <div className="space-y-5">
      <PageHeader scene="default"
        eyebrow="Akun"
        title="Notifikasi"
        description="Riwayat pemberitahuan tentang tugas, pengumuman, presentasi, dan aktivitas kelas Anda."
        actions={
          unread > 0 ? (
            <form action={markAllReadAction}>
              <button className="btn btn-outline">
                <CheckCheck size={15} /> Tandai semua dibaca
              </button>
            </form>
          ) : undefined
        }
      />

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary">
          <Bell size={18} />
        </span>
        <div>
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Belum dibaca</p>
          <p className="text-lg font-bold leading-tight text-ink">{unread}</p>
        </div>
        <p className="ml-auto text-xs text-muted">{notifications.length} notifikasi tersimpan</p>
      </div>

      {notifications.length ? (
        <div className="space-y-2.5">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={cn(
                "card p-4",
                !notification.is_read && "border-primary/25 bg-primary-soft/25",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-1 grid h-9 w-9 flex-none place-items-center rounded-xl",
                    notification.is_read
                      ? "bg-surface-2 text-muted"
                      : "bg-primary-soft text-primary",
                  )}
                >
                  {notification.is_read ? <CheckCircle2 size={16} /> : <Bell size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">{notification.title}</h2>
                    {!notification.is_read ? <Badge tone="primary">Baru</Badge> : null}
                    <Badge>{TYPE_LABELS[notification.type] ?? notification.type}</Badge>
                  </div>
                  {notification.message ? (
                    <p className="mt-1 text-xs leading-relaxed text-muted">{notification.message}</p>
                  ) : null}
                  <p className="mt-1 text-[0.65rem] text-muted/80">
                    {relativeTime(notification.created_at)} · {formatDateTime(notification.created_at)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                {notification.link ? (
                  <Link href={notification.link} className="btn btn-sm btn-ghost">
                    Buka <ExternalLink size={12} />
                  </Link>
                ) : null}
                {!notification.is_read ? (
                  <form action={markReadAction.bind(null, notification.id)}>
                    <button className="btn btn-sm btn-outline">
                      <CheckCircle2 size={13} /> Tandai dibaca
                    </button>
                  </form>
                ) : (
                  <span className="text-[0.68rem] text-muted">Sudah dibaca</span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Bell}
            title="Belum ada notifikasi"
            description="Pemberitahuan tentang kelas Anda akan muncul di sini."
          />
        </div>
      )}
    </div>
  );
}
