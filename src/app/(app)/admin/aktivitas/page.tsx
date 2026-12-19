import type { Metadata } from "next";
import { History } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listActivity } from "@/lib/data";
import { Avatar, Badge, EmptyState, PageHeader, SectionCard } from "@/components/ui/primitives";
import { ROLE_LABELS, formatDateTime, relativeTime } from "@/lib/utils";
import type { Role } from "@/lib/utils";

export const metadata: Metadata = { title: "Aktivitas" };

export default async function AdminActivityPage() {
  await requireAdmin();
  const activity = await listActivity(200);
  return (
    <div className="space-y-5">
      <PageHeader scene="admin" eyebrow="Administrasi" title="Aktivitas" description="Jejak perubahan data dan aktivitas penting di sistem." />
      <SectionCard title="Riwayat aktivitas" description="Paling baru di atas." icon={History}>
        {activity.length ? (
          <div className="space-y-3">
            {activity.map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-[16px] border border-border/70 p-3">
                <Avatar name={item.user_name ?? "Sistem"} className="h-8 w-8" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-ink">{item.user_name ?? "Sistem"}</p>
                    {item.user_role ? <Badge tone="neutral">{ROLE_LABELS[item.user_role as Role]}</Badge> : null}
                    <Badge tone="primary">{item.action}</Badge>
                    <span className="text-[0.68rem] text-muted">{formatDateTime(item.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{item.description ?? item.action}</p>
                </div>
                <span className="shrink-0 text-[0.68rem] text-muted">{relativeTime(item.created_at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={History} title="Belum ada aktivitas" description="Aktivitas akan muncul saat pengguna menggunakan sistem." />
        )}
      </SectionCard>
    </div>
  );
}
