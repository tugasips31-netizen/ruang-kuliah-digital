import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Presentation, UserRound } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getStudentCourseIds,
  listCoursesForStudent,
  listPresentations,
} from "@/lib/data";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Presentasi" };

type Search = Promise<{ course?: string; status?: string }>;

function statusTone(status: string) {
  if (status === "selesai") return "success" as const;
  if (status === "berlangsung") return "warning" as const;
  return "neutral" as const;
}

export default async function StudentPresentationsPage({ searchParams }: { searchParams: Search }) {
  const user = await requireStudent();
  const sp = await searchParams;
  const courses = user.student_id ? await listCoursesForStudent(user.student_id) : [];
  const courseIds = new Set(user.student_id ? await getStudentCourseIds(user.student_id) : []);
  const courseId = typeof sp.course === "string" && courseIds.has(sp.course) ? sp.course : undefined;
  const status =
    sp.status === "direncanakan" || sp.status === "berlangsung" || sp.status === "selesai"
      ? sp.status
      : undefined;

  const presentations = ((await listPresentations({ courseId })) as any[]).filter((item: any) => courseIds.has(item.course_id) && (!status || item.status === status),
  );
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="mahasiswa"
        eyebrow="Perkuliahan"
        title="Presentasi"
        description="Jadwal presentasi kelompok pada mata kuliah yang Anda ikuti, lengkap dengan pemateri dan moderator."
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {presentations.length} sesi presentasi
          {courseId ? ` pada ${courseMap.get(courseId)?.name ?? "mata kuliah terpilih"}` : " di mata kuliah Anda"}.
        </p>
        <form action="/mahasiswa/presentasi" className="flex flex-wrap items-center gap-2">
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <select name="status" defaultValue={status ?? ""} className="field py-2 text-xs">
            <option value="">Semua status</option>
            <option value="direncanakan">Direncanakan</option>
            <option value="berlangsung">Berlangsung</option>
            <option value="selesai">Selesai</option>
          </select>
          <button className="btn btn-outline btn-sm">Filter</button>
        </form>
      </div>

      {presentations.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {presentations.map((item) => (
            <div key={item.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.title || item.group_name || "Sesi presentasi"}
                  </p>
                  <p className="mt-0.5 truncate text-[0.7rem] text-muted">
                    {item.course_name}
                    {item.group_name ? ` · Kelompok ${item.group_name}` : ""}
                  </p>
                </div>
                <Badge tone={statusTone(item.status)}>{item.status}</Badge>
              </div>

              <div className="mt-3 space-y-1.5 text-[0.72rem] text-muted">
                <p className="flex items-center gap-1.5">
                  <CalendarDays size={12} />
                  {item.date ? formatDate(item.date, { long: true }) : "Tanggal menyusul"}
                  {item.meeting_no ? ` · Pertemuan ${item.meeting_no}` : ""}
                </p>
                {item.presenters ? <p>Pemateri: <span className="text-ink">{item.presenters}</span></p> : null}
                {item.moderator ? <p>Moderator: <span className="text-ink">{item.moderator}</span></p> : null}
                {item.members ? <p>Anggota: <span className="text-ink">{item.members}</span></p> : null}
                {item.execution_notes ? (
                  <p className="leading-relaxed text-ink">Catatan: {item.execution_notes}</p>
                ) : null}
              </div>

              <div className="mt-auto flex items-center gap-1.5 border-t border-line pt-3">
                <Link href={`/kelas/${item.course_id}?tab=presentasi`} className="btn btn-sm btn-ghost">
                  Buka ruang kelas <ArrowUpRight size={12} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Presentation}
            title="Belum ada presentasi"
            description={
              courses.length
                ? "Belum ada jadwal presentasi yang cocok dengan filter Anda."
                : "Akun Anda belum terhubung dengan mata kuliah mana pun."
            }
          />
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 text-center text-[0.68rem] text-muted">
        <UserRound size={12} /> Pantau perubahan jadwal dari pengumuman kelas.
      </p>
    </div>
  );
}
