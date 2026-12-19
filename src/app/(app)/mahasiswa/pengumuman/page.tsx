import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Megaphone } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getStudentCourseIds,
  listAnnouncements,
} from "@/lib/data";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengumuman" };

type Search = Promise<{ q?: string; scope?: string }>;

export default async function StudentAnnouncementsPage({ searchParams }: { searchParams: Search }) {
  const user = await requireStudent();
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const scope = sp.scope === "global" || sp.scope === "course" ? sp.scope : "all";
  const courseIds = new Set(user.student_id ? await getStudentCourseIds(user.student_id) : []);

  const all = ((await listAnnouncements()) as any[]).filter((item: any) => !item.course_id || courseIds.has(item.course_id),
  );
  const announcements = all.filter((item) => {
    if (scope === "global" && item.course_id) return false;
    if (scope === "course" && !item.course_id) return false;
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.content.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-5">
      <PageHeader scene="mahasiswa"
        eyebrow="Informasi"
        title="Pengumuman"
        description="Kabar terbaru dari seluruh kelas dan mata kuliah yang Anda ikuti."
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <form action="/mahasiswa/pengumuman" className="relative w-full sm:max-w-sm">
          {scope !== "all" ? <input type="hidden" name="scope" value={scope} /> : null}
          <Megaphone size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Cari pengumuman…"
            className="field pl-9"
            aria-label="Cari pengumuman"
          />
        </form>
        <form action="/mahasiswa/pengumuman" className="flex items-center gap-2">
          {query ? <input type="hidden" name="q" value={query} /> : null}
          <select name="scope" defaultValue={scope} className="field py-2 text-xs">
            <option value="all">Semua pengumuman</option>
            <option value="global">Global kelas</option>
            <option value="course">Per mata kuliah</option>
          </select>
          <button className="btn btn-outline btn-sm">Filter</button>
        </form>
      </div>

      {announcements.length ? (
        <div className="space-y-3">
          {announcements.map((item) => (
            <article key={item.id} className="card p-4 sm:p-5">
              <div className="flex items-start gap-2.5">
                <span
                  className={
                    item.priority === "penting"
                      ? "grid h-10 w-10 flex-none place-items-center rounded-xl bg-danger-soft text-danger"
                      : "grid h-10 w-10 flex-none place-items-center rounded-xl bg-primary-soft text-primary"
                  }
                >
                  <Megaphone size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">{item.title}</h2>
                    {item.priority === "penting" ? <Badge tone="danger">Penting</Badge> : null}
                    <Badge tone={item.course_id ? "primary" : "neutral"}>
                      {item.course_name ?? "Global"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[0.68rem] text-muted">
                    {item.created_by_name ?? "Pengelola"} · {relativeTime(item.created_at)} ·{" "}
                    {formatDateTime(item.created_at)}
                  </p>
                  <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-ink">
                    {item.content}
                  </p>
                  {item.course_id ? (
                    <div className="mt-3 border-t border-line pt-3">
                      <Link
                        href={`/kelas/${item.course_id}?tab=pengumuman`}
                        className="btn btn-sm btn-ghost"
                      >
                        Buka mata kuliah <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Megaphone}
            title="Belum ada pengumuman"
            description="Pengumuman dari pengelola kelas akan tampil di sini."
          />
        </div>
      )}
    </div>
  );
}
