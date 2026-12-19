import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarDays, ClipboardList, MapPin, UserRound } from "lucide-react";
import { requirePj } from "@/lib/auth";
import {
  getActiveSemester,
  getCourseAttendanceTotals,
  getCourseTasksCount,
  getPjCourses,
} from "@/lib/data";
import { Badge, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { percentage, scheduleLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "Mata Kuliah Saya" };

export default async function PjCoursesPage() {
  const user = await requirePj();
  const semester = await getActiveSemester();
  const courses = await getPjCourses(user.id);

  return (
    <div className="space-y-5">
      <PageHeader scene="pj"
        eyebrow="Perkuliahan"
        title="Mata Kuliah Saya"
        description={`Mata kuliah yang Anda ampu${semester ? ` pada ${semester.name}` : ""}. Buka ruang kelas untuk mengelola absensi, tugas, presentasi, dan pengumuman.`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Mata kuliah</p>
          <p className="mt-1 text-2xl font-bold text-ink">{courses.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Mahasiswa</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {courses.reduce((sum, course) => sum + course.student_count, 0)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Pertemuan selesai</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {courses.reduce((sum, course) => sum + course.finished_meetings, 0)}
          </p>
        </div>
      </div>

      {courses.length ? (
        <div className="grid gap-3 xl:grid-cols-2">
          {(await Promise.all(courses.map(async (course) => {
            const totals: any = await getCourseAttendanceTotals(course.id);
            const pct = percentage(totals.hadir ?? 0, totals.total ?? 0);
            const taskCount = await getCourseTasksCount(course.id);
            return { course, totals, pct, taskCount };
          }))).map(({ course, totals, pct, taskCount }) => {
            return (
              <div key={course.id} className="card flex flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {course.code ? <Badge tone="primary">{course.code}</Badge> : null}
                      <Badge>{course.semester_name}</Badge>
                    </div>
                    <h2 className="mt-2 text-base font-semibold leading-snug text-ink">{course.name}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <UserRound size={12} /> {course.lecturer}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarDays size={12} /> {scheduleLabel(course.day, course.start_time, course.end_time)}
                      {course.room ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={12} /> {course.room}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-primary-soft text-primary">
                    <BookOpen size={20} />
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="soft-panel px-2 py-2">
                    <p className="text-[0.6rem] uppercase tracking-[0.08em] text-muted">Mahasiswa</p>
                    <p className="text-sm font-bold text-ink">{course.student_count}</p>
                  </div>
                  <div className="soft-panel px-2 py-2">
                    <p className="text-[0.6rem] uppercase tracking-[0.08em] text-muted">Pertemuan</p>
                    <p className="text-sm font-bold text-ink">{course.finished_meetings}/{course.total_meetings}</p>
                  </div>
                  <div className="soft-panel px-2 py-2">
                    <p className="text-[0.6rem] uppercase tracking-[0.08em] text-muted">Tugas</p>
                    <p className="text-sm font-bold text-ink">{taskCount}</p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[0.68rem] text-muted">
                    <span>Kehadiran mahasiswa</span>
                    <span className="font-semibold text-ink">{(totals.total ?? 0) ? `${pct}%` : "Belum ada data"}</span>
                  </div>
                  <ProgressBar value={pct} className="mt-1.5" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <Link href={`/kelas/${course.id}`} className="btn btn-sm btn-primary">
                    <BookOpen size={13} /> Buka ruang kelas
                  </Link>
                  <Link href={`/kelas/${course.id}?tab=absensi`} className="btn btn-sm btn-outline">
                    Absensi
                  </Link>
                  <Link href={`/kelas/${course.id}?tab=tugas`} className="btn btn-sm btn-ghost">
                    <ClipboardList size={13} /> Tugas
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="Belum ada mata kuliah"
            description="Anda belum ditugaskan sebagai PJ pada mata kuliah mana pun. Hubungi admin untuk penugasan."
          />
        </div>
      )}
    </div>
  );
}
