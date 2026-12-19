import type { Metadata } from "next";
import Link from "next/link";
import {
  Megaphone,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  listAnnouncements,
  listCourses,
  type AnnouncementRow,
} from "@/lib/data";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  updateAnnouncementAction,
} from "@/lib/actions/announcements";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import {
  Badge,
  EmptyState,
  PageHeader,
  SearchForm,
} from "@/components/ui/primitives";
import { AnnouncementFields } from "@/components/forms/entity-fields";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengumuman" };

type Search = Promise<{ q?: string; scope?: string }>;

function AnnouncementComposer({
  courses,
  announcement,
}: {
  courses: any[];
  announcement?: AnnouncementRow;
}) {
  return (
    <>
      {!announcement ? (
        <div>
          <label className="label">Tujuan pengumuman</label>
          <select name="course_id" defaultValue="" className="field">
            <option value="">Seluruh kelas (global)</option>
            {(courses as any[]).map((course: any) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <p className="mt-1.5 text-[0.68rem] text-muted">
            Pengumuman global tampil untuk semua pengguna. Pengumuman mata kuliah hanya untuk peserta mata kuliah tersebut.
          </p>
        </div>
      ) : (
        <p className="rounded-xl bg-surface-2/70 px-3 py-2 text-xs text-muted">
          Tujuan: <span className="font-medium text-ink">{announcement.course_name ?? "Seluruh kelas"}</span>
        </p>
      )}
      <AnnouncementFields announcement={announcement} />
    </>
  );
}

export default async function AdminAnnouncementsPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const scope = sp.scope === "global" || sp.scope === "course" ? sp.scope : "all";
  const courses = (await listCourses()) as any[];
  const all = await listAnnouncements();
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
      <PageHeader scene="admin"
        eyebrow="Informasi"
        title="Pengumuman"
        description="Buat pengumuman global untuk seluruh kelas atau khusus untuk mata kuliah tertentu."
        actions={
          <ModalForm
            title="Buat pengumuman"
            description="Pengumuman akan dikirim sebagai notifikasi ke pengguna terkait."
            action={createAnnouncementAction}
            trigger={<><Plus size={15} /> Buat pengumuman</>}
            wide
          >
            <AnnouncementComposer courses={courses as any} />
          </ModalForm>
        }
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <SearchForm
          action="/admin/pengumuman"
          defaultValue={query || undefined}
          placeholder="Cari pengumuman…"
          hidden={{ scope: scope !== "all" ? scope : undefined }}
          className="w-full sm:max-w-sm"
        />
        <form action="/admin/pengumuman" className="flex items-center gap-2">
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
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "grid h-10 w-10 flex-none place-items-center rounded-xl",
                      item.priority === "penting" ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary",
                    )}
                  >
                    <Megaphone size={17} />
                  </span>
                  <div className="min-w-0">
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
                  </div>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-ink">{item.content}</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                {item.course_id ? (
                  <Link href={`/kelas/${item.course_id}?tab=pengumuman`} className="btn btn-sm btn-ghost">
                    Buka mata kuliah
                  </Link>
                ) : null}
                <ModalForm
                  title="Ubah pengumuman"
                  action={updateAnnouncementAction}
                  trigger={<><Pencil size={13} /> Ubah</>}
                  triggerClassName="btn btn-sm btn-outline"
                  wide
                >
                  <input type="hidden" name="announcement_id" value={item.id} />
                  <AnnouncementComposer courses={courses} announcement={item} />
                </ModalForm>
                <ConfirmForm
                  action={deleteAnnouncementAction}
                  message={`Hapus pengumuman "${item.title}"?`}
                  label={<><Trash2 size={13} /> Hapus</>}
                  className="btn btn-sm btn-danger-soft ml-auto"
                >
                  <input type="hidden" name="announcement_id" value={item.id} />
                </ConfirmForm>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Megaphone}
            title="Belum ada pengumuman"
            description="Buat pengumuman untuk membagikan informasi penting kepada kelas."
          />
        </div>
      )}
    </div>
  );
}
