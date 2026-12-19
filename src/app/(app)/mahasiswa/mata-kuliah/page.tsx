import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, CalendarDays, MapPin, UserRound, Users } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getActiveSemester,
  getStudentCourseAttendance,
  listCoursesForStudent,
} from "@/lib/data";
import { Badge, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { percentage, scheduleLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "Mata Kuliah Saya" };

export default async function StudentCoursesPage() {
  const user = await requireStudent();
  const semester = await getActiveSemester();
  const courses = user.student_id ? await listCoursesForStudent(user.student_id) : [];
  const attendance = user.student_id ? await getStudentCourseAttendance(user.student_id) : [];
  const attendanceMap = new Map(attendance.map((row) => [row.course_id, row]));

  return (
    <div className="space-y-5">
      <PageHeader scene="mahasiswa"
        eyebrow="Perkuliahan"
        title="Mata Kuliah Saya"
        description={`Mata kuliah yang Anda ikuti${semester ? ` pada ${semester.name}` : ""}. Buka ruang kelas untuk melihat jadwal, tugas, presentasi, pengumuman, dan catatan pertemuan.`}
      />

      {courses.length ? (
        <div className="grid gap-3 xl:grid-cols-2">
          {courses.map((course) => {
            const row = attendanceMap.get(course.id);
            const pct = row && row.sessions ? percentage(row.hadir, row.sessions) : 0;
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
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={12} /> {scheduleLabel(course.day, course.start_time, course.end_time)}
                      </span>
                      {course.room ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={12} /> {course.room}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={12} /> {course.student_count} mahasiswa
                      </span>
                    </p>
                  </div>
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-primary-soft text-primary">
                    <BookOpen size={20} />
                  </span>
                </div>

                {course.description ? (
                  <p className="mt-3 text-xs leading-relaxed text-muted">{course.description}</p>
                ) : null}

                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <div className="soft-panel px-1.5 py-2">
                    <p className="text-[0.58rem] uppercase tracking-[0.06em] text-muted">Hadir</p>
                    <p className="text-sm font-bold text-ink">{row?.hadir ?? 0}</p>
                  </div>
                  <div className="soft-panel px-1.5 py-2">
                    <p className="text-[0.58rem] uppercase tracking-[0.06em] text-muted">Izin</p>
                    <p className="text-sm font-bold text-ink">{row?.izin ?? 0}</p>
                  </div>
                  <div className="soft-panel px-1.5 py-2">
                    <p className="text-[0.58rem] uppercase tracking-[0.06em] text-muted">Sakit</p>
                    <p className="text-sm font-bold text-ink">{row?.sakit ?? 0}</p>
                  </div>
                  <div className="soft-panel px-1.5 py-2">
                    <p className="text-[0.58rem] uppercase tracking-[0.06em] text-muted">Alfa</p>
                    <p className="text-sm font-bold text-ink">{row?.alfa ?? 0}</p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[0.68rem] text-muted">
                    <span>Persentase kehadiran</span>
                    <span className="font-semibold text-ink">
                      {row?.sessions ? `${pct}%` : "Belum ada data"}
                    </span>
                  </div>
                  <ProgressBar value={pct} className="mt-1.5" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <Link href={`/kelas/${course.id}`} className="btn btn-sm btn-primary">
                    <BookOpen size={13} /> Buka ruang kelas
                  </Link>
                  <Link href={`/mahasiswa/tugas?course=${course.id}`} className="btn btn-sm btn-outline">
                    Tugas
                  </Link>
                  <Link href={`/mahasiswa/absensi?course=${course.id}`} className="btn btn-sm btn-ghost">
                    Absensi <ArrowUpRight size={12} />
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
            description="Akun Anda belum terhubung dengan kelas mana pun. Hubungi sekretaris kelas untuk didaftarkan."
          />
        </div>
      )}
    </div>
  );
}
