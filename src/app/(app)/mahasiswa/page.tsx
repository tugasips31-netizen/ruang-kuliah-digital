import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Megaphone,
  Presentation,
  Sparkles,
} from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getActiveSemester,
  getStudentAttendanceTotals,
  getStudentCourseAttendance,
  getStudentOpenTaskCount,
  listAnnouncements,
  listCoursesForStudent,
  listPresentations,
  listTasks,
} from "@/lib/data";
import {
  AnnouncementListItem,
  AttendanceBars,
  AttendanceRing,
  CourseListCard,
  PresentationListItem,
  ScheduleList,
  TaskListItem,
} from "@/components/domain";
import { Badge, EmptyState, SectionCard, StatCard } from "@/components/ui/primitives";
import { CampusScene } from "@/components/mascot/campus-scene";
import { greeting, percentage, todayLong } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Mahasiswa" };

export default async function StudentDashboardPage() {
  const user = await requireStudent();
  const semester = await getActiveSemester();
  const studentId = user.student_id;
  const courses = studentId ? await listCoursesForStudent(studentId) : [];
  const courseIds = new Set(courses.map((course) => course.id));

  const attendance: any = studentId ? await getStudentCourseAttendance(studentId) : [];
  const totals: any = studentId ? await getStudentAttendanceTotals(studentId) : { hadir: 0, sessions: 0, izin: 0, sakit: 0, alfa: 0 };
  const attendancePercent = percentage(totals.hadir, (totals.sessions ?? totals.total ?? 0));
  const openTasks = studentId ? await getStudentOpenTaskCount(studentId) : 0;
  const tasks = ((await listTasks()) as any[]).filter((task: any) => courseIds.has(task.course_id) && task.status === "dibuka").slice(0, 5);
  const presentations = ((await listPresentations({})) as any[]).filter((item: any) => courseIds.has(item.course_id)).slice(0, 4);
  const announcements = ((await listAnnouncements()) as any[]).filter((item: any) => !item.course_id || courseIds.has(item.course_id)).slice(0, 4);

  return (
    <div className="space-y-5">
      <section className="hero-gradient card animate-up relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full opacity-40 blur-3xl"
          style={{ background: "var(--glow-2)" }}
        />
        <div className="relative grid gap-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">
                <Sparkles size={12} /> {semester?.name ?? "Semester aktif"}
              </Badge>
              <span className="text-[0.68rem] text-muted">{todayLong()}</span>
            </div>
            <h1 className="display mt-4 text-[1.9rem] leading-tight text-ink sm:text-[2.4rem]">
              {greeting()}, {user.full_name.split(" ")[0]}.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              {courses.length
                ? `Anda mengikuti ${courses.length} mata kuliah dengan ${openTasks} tugas aktif. Semua tugas dan jadwal ada di satu tempat.`
                : "Akun Anda belum terhubung ke mata kuliah. Hubungi sekretaris kelas untuk pendaftaran."}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/mahasiswa/mata-kuliah" className="btn btn-primary">
                <BookOpen size={15} /> Mata kuliah saya
              </Link>
              <Link href="/mahasiswa/tugas" className="btn btn-outline">
                Lihat tugas <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
          <div className="relative">
            <CampusScene kind="mahasiswa" className="mb-3 hidden sm:block" />
            <div className="flex items-center gap-5 rounded-2xl bg-surface/75 px-5 py-4 ring-1 ring-line/70 shadow-[0_12px_30px_rgba(90,70,120,0.10)] backdrop-blur-sm sm:gap-7">
            <AttendanceRing value={attendancePercent} label="Kehadiran saya" />
            <div className="min-w-[130px] space-y-2.5">
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">Hadir</p>
                <p className="mt-0.5 text-lg font-bold text-ink">
                  {totals.hadir}
                  <span className="text-xs font-medium text-muted">/{totals.sessions}</span>
                </p>
              </div>
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">Alfa</p>
                <p className="mt-0.5 text-lg font-bold text-ink">{totals.alfa}</p>
              </div>
            </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Mata kuliah" value={courses.length} hint="Diikuti" icon={BookOpen} />
        <StatCard label="Tugas aktif" value={openTasks} hint="Belum lewat tenggat" icon={ClipboardList} tone="warning" />
        <StatCard label="Presentasi" value={presentations.length} hint="Mendatang" icon={Presentation} tone="success" />
        <StatCard label="Kehadiran" value={`${attendancePercent}%`} hint={`${totals.sessions} pertemuan tercatat`} icon={ClipboardCheck} tone="neutral" />
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <SectionCard
            title="Mata kuliah saya"
            description="Kelas yang Anda ikuti pada semester ini."
            icon={BookOpen}
            action={<Link href="/mahasiswa/mata-kuliah" className="link text-xs">Semua</Link>}
          >
            {courses.length ? (
              <div className="grid gap-2.5">
                {courses.map((course) => {
                  const row = (attendance as any[]).find((item: any) => item.course_id === course.id);
                  const pct = row && row.sessions ? percentage(row.hadir, row.sessions) : 0;
                  return (
                    <CourseListCard
                      key={course.id}
                      course={course}
                      attendancePercent={row?.sessions ? pct : undefined}
                      href={`/kelas/${course.id}`}
                    />
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title="Belum ada mata kuliah"
                description="Akun Anda belum terhubung dengan kelas mana pun. Hubungi sekretaris kelas."
              />
            )}
          </SectionCard>

          <div className="grid gap-5 md:grid-cols-2">
            <SectionCard
              title="Tugas terdekat"
              description="Tenggat yang perlu diperhatikan."
              icon={ClipboardList}
              action={<Link href="/mahasiswa/tugas" className="link text-xs">Semua</Link>}
            >
              {tasks.length ? (
                <div className="space-y-0.5">
                  {tasks.map((task) => (
                    <TaskListItem key={task.id} task={task} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Tidak ada tugas aktif.</p>
              )}
            </SectionCard>

            <SectionCard
              title="Presentasi berikutnya"
              description="Jadwal kelompok Anda."
              icon={Presentation}
              action={<Link href="/mahasiswa/presentasi" className="link text-xs">Semua</Link>}
            >
              {presentations.length ? (
                <div className="space-y-0.5">
                  {presentations.map((item) => (
                    <PresentationListItem key={item.id} item={item} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada jadwal presentasi.</p>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title="Kehadiran per mata kuliah"
            description={`Total ${totals.hadir} hadir dari ${totals.sessions} pertemuan tercatat.`}
            icon={ClipboardCheck}
            action={<Link href="/mahasiswa/absensi" className="link text-xs">Detail</Link>}
          >
            <AttendanceBars
              rows={(attendance as any[]).map((row: any) => ({
                course_id: row.course_id,
                course_name: row.course_name,
                records: row.sessions,
                present: row.hadir,
              }))}
            />
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-5">
          <SectionCard
            title="Pengumuman"
            description="Informasi terbaru untuk kelas Anda."
            icon={Megaphone}
          >
            {announcements.length ? (
              <div className="space-y-0.5">
                {announcements.map((item) => (
                  <AnnouncementListItem
                    key={item.id}
                    item={item}
                    href="/mahasiswa/pengumuman"
                  />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">Belum ada pengumuman.</p>
            )}
          </SectionCard>

          <SectionCard
            title="Jadwal mingguan"
            description="Urutan kelas Anda."
            icon={CalendarDays}
          >
            <ScheduleList courses={courses} emptyText="Belum ada jadwal mata kuliah." />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}


