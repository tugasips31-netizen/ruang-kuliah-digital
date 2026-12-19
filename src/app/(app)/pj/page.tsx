import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  BellRing,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Megaphone,
  MessageSquareText,
  Presentation,
  Sparkles,
} from "lucide-react";
import { requirePj } from "@/lib/auth";
import {
  countPjStats,
  getActiveSemester,
  getAttendanceOverview,
  getCourseAttendanceTotals,
  getPjCourses,
  listAnnouncements,
  listMeetings,
  listPresentations,
  listTasks,
} from "@/lib/data";
import {
  AttendanceBars,
  AttendanceRing,
  AnnouncementListItem,
  PresentationListItem,
  ScheduleList,
  TaskListItem,
} from "@/components/domain";
import { Badge, EmptyState, SectionCard, StatCard } from "@/components/ui/primitives";
import { CampusScene } from "@/components/mascot/campus-scene";
import { getIncompleteReports, groupIncompleteReports } from "@/lib/reminders";
import {
  formatDate,
  greeting,
  percentage,
  todayLong,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard PJ" };

export default async function PjDashboardPage() {
  const user = await requirePj();
  const semester = await getActiveSemester();
  const courses = await getPjCourses(user.id);
  const courseIds = new Set(courses.map((course) => course.id));
  const stats = await countPjStats(user.id);
  const reminders = (await getIncompleteReports()).filter((r:any)=> courseIds.has(r.courseId));
  const reminderGroups = groupIncompleteReports(reminders as any) as any[];

  const attendance = (await getAttendanceOverview()).filter((row: any) =>
    courseIds.has(row.course_id),
  );
  const totalRecords = attendance.reduce((sum: number, row: any) => sum + (row.hadir + row.izin + row.sakit + row.alfa), 0);
  const totalPresent = attendance.reduce((sum: number, row: any) => sum + row.hadir, 0);
  const attendancePercent = percentage(totalPresent, totalRecords);

  const tasks = ((await listTasks()) as any[]).filter((task: any) => courseIds.has(task.course_id));
  const openTasks = tasks.filter((task: any) => task.status === "dibuka");
  const presentations = ((await listPresentations({})) as any[]).filter((item: any) =>
    courseIds.has(item.course_id),
  );
  const announcements = ((await listAnnouncements()) as any[]).filter((item: any) => !item.course_id || courseIds.has(item.course_id)).slice(0, 4);

  const upcomingMeetings = (await Promise.all(courses.map(async (course) => {
      const ms = await listMeetings(course.id);
      return ms.filter((meeting: any) => meeting.status !== "selesai").slice(0, 1).map((meeting: any) => ({ course, meeting }));
    }))).flat()
    .sort((a, b) => {
      const dateA = a.meeting.date ?? "9999-12-31";
      const dateB = b.meeting.date ?? "9999-12-31";
      return dateA.localeCompare(dateB) || a.meeting.meeting_no - b.meeting.meeting_no;
    })
    .slice(0, 5);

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
              Anda mengelola {stats.courses} mata kuliah dengan {openTasks.length} tugas aktif.
              Pantau kehadiran, catatan pertemuan, dan presentasi dari satu tempat.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/pj/mata-kuliah" className="btn btn-primary">
                <BookOpen size={15} /> Mata kuliah saya
              </Link>
              <Link href="/pj/laporan" className="btn btn-outline">
                Unduh laporan <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
          <div className="relative">
            <CampusScene kind="pj" className="mb-3 hidden sm:block" />
            <div className="flex items-center gap-5 rounded-2xl bg-surface/75 px-5 py-4 ring-1 ring-line/70 shadow-[0_12px_30px_rgba(90,70,120,0.10)] backdrop-blur-sm sm:gap-7">
            <AttendanceRing value={attendancePercent} label="Rata-rata hadir" />
            <div className="min-w-[130px] space-y-2.5">
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">Pertemuan selesai</p>
                <p className="mt-0.5 text-lg font-bold text-ink">{stats.meetingsDone}</p>
              </div>
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">Presentasi mendatang</p>
                <p className="mt-0.5 text-lg font-bold text-ink">{stats.presentationsUpcoming}</p>
              </div>
            </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Mata kuliah" value={stats.courses} hint="Diampu" icon={BookOpen} />
        <StatCard label="Mahasiswa" value={courses.reduce((sum, course) => sum + course.student_count, 0)} hint="Total peserta" icon={ClipboardCheck} tone="success" />
        <StatCard label="Tugas aktif" value={openTasks.length} hint={`${tasks.length} total tugas`} icon={ClipboardList} tone="warning" />
        <StatCard label="Presentasi" value={presentations.length} hint="Mendatang" icon={Presentation} tone="neutral" />
      </section>

      <SectionCard
        title="Pengingat laporan"
        description={
          reminderGroups.length
            ? `${reminders.length} pertemuan masih perlu dilengkapi.`
            : "Semua laporan pertemuan yang sudah berlangsung lengkap."
        }
        icon={BellRing}
      >
        {reminderGroups.length ? (
          <div className="space-y-4">
            {reminderGroups.map((group) => (
              <div key={group.course_id}>
                <p className="mb-2 text-xs font-semibold text-ink">{group.course_name}</p>
                <div className="space-y-2">
                  {group.meetings.map((meeting: any) => (
                    <Link
                      key={meeting.meeting_id}
                      href={meeting.link}
                      className="flex flex-col gap-2 rounded-xl border border-warning/30 bg-warning-soft/30 px-3.5 py-2.5 transition hover:border-warning/60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-ink">
                          Pertemuan {meeting.meeting_no}
                          {meeting.meeting_date
                            ? ` Â· ${formatDate(meeting.meeting_date)}`
                            : ""}
                        </span>
                        <span className="mt-0.5 block text-[0.68rem] text-muted">
                          Belum lengkap: {meeting.missing.join(", ")}
                        </span>
                      </span>
                      <span className="inline-flex flex-none items-center gap-1 text-[0.7rem] font-semibold text-primary">
                        Lengkapi <ArrowUpRight size={13} />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 py-4 text-xs text-muted">
            <CheckCircle2 size={15} className="text-success" />
            Tidak ada pengingat. Absensi, catatan pertemuan, dan presentasi sudah lengkap.
          </p>
        )}
      </SectionCard>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <SectionCard
            title="Mata kuliah saya"
            description="Kelas yang Anda kelola pada semester ini."
            icon={BookOpen}
            action={<Link href="/pj/mata-kuliah" className="link text-xs">Semua</Link>}
          >
            {courses.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {(await Promise.all(courses.map(async (course) => {
                  const totals: any = await getCourseAttendanceTotals(course.id);
                  const pct = percentage(totals.present ?? totals.hadir ?? 0, totals.records ?? totals.total ?? 0);
                  return { course, totals, pct };
                }))).map(({ course, pct }) => {
                  return (
                    <Link
                      key={course.id}
                      href={`/kelas/${course.id}`}
                      className="soft-panel group flex flex-col gap-2 p-3.5 transition hover:border-primary/40 hover:bg-primary-soft/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold leading-snug text-ink">{course.name}</p>
                        <ArrowUpRight size={14} className="flex-none text-muted group-hover:text-primary" />
                      </div>
                      <p className="text-[0.68rem] text-muted">
                        {course.student_count} mahasiswa Â· {course.finished_meetings}/{course.total_meetings} pertemuan
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="progress flex-1">
                          <span style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[0.65rem] font-semibold text-ink">{pct}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title="Belum ada mata kuliah"
                description="Hubungi admin untuk menugaskan Anda sebagai PJ mata kuliah."
              />
            )}
          </SectionCard>

          <SectionCard
            title="Pertemuan berikutnya"
            description="Lanjutkan pencatatan absensi dan catatan kelas."
            icon={CalendarDays}
          >
            {upcomingMeetings.length ? (
              <div className="space-y-2">
                {upcomingMeetings.map(({ course, meeting }) => (
                  <Link
                    key={meeting.id}
                    href={`/kelas/${course.id}?tab=pertemuan&meeting=${meeting.id}`}
                    className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition hover:border-line hover:bg-surface-2"
                  >
                    <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-primary-soft text-xs font-bold text-primary">
                      {meeting.meeting_no}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-ink">
                        {course.name}
                      </span>
                      <span className="block truncate text-[0.68rem] text-muted">
                        {meeting.topic ?? `Pertemuan ke-${meeting.meeting_no}`} Â·{" "}
                        {meeting.date ? formatDate(meeting.date) : "tanggal menyusul"}
                      </span>
                    </span>
                    <Badge tone={meeting.status === "berlangsung" ? "warning" : "neutral"}>
                      {meeting.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">Semua pertemuan telah selesai.</p>
            )}
          </SectionCard>

          <div className="grid gap-5 md:grid-cols-2">
            <SectionCard
              title="Tugas"
              description="Tenggat terdekat."
              icon={ClipboardList}
              action={<Link href="/pj/tugas" className="link text-xs">Semua</Link>}
            >
              {tasks.length ? (
                <div className="space-y-0.5">
                  {tasks.slice(0, 5).map((task) => (
                    <TaskListItem key={task.id} task={task} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada tugas.</p>
              )}
            </SectionCard>

            <SectionCard
              title="Presentasi berikutnya"
              description="Jadwal kelompok."
              icon={Presentation}
              action={<Link href="/pj/presentasi" className="link text-xs">Semua</Link>}
            >
              {presentations.length ? (
                <div className="space-y-0.5">
                  {presentations.slice(0, 5).map((item) => (
                    <PresentationListItem key={item.id} item={item} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada jadwal presentasi.</p>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title="Ringkasan absensi"
            description={`Rata-rata kehadiran ${attendancePercent}% dari ${totalRecords} catatan.`}
            icon={BarChart3}
            action={<Link href="/pj/laporan" className="link text-xs">Laporan</Link>}
          >
            <AttendanceBars rows={attendance} />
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
                    href={item.course_id ? `/kelas/${item.course_id}?tab=pengumuman` : "/notifikasi"}
                  />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">Belum ada pengumuman.</p>
            )}
          </SectionCard>

          <SectionCard
            title="Jadwal mingguan"
            description="Urutan kelas yang Anda ampu."
            icon={CalendarDays}
          >
            <ScheduleList courses={courses} emptyText="Belum ada jadwal mata kuliah." />
          </SectionCard>

          <SectionCard
            title="Akses cepat"
            description="Menu yang sering digunakan."
            icon={Sparkles}
          >
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/pj/tugas", label: "Kelola tugas", icon: ClipboardList },
                { href: "/pj/presentasi", label: "Presentasi", icon: Presentation },
                { href: "/pj/laporan", label: "Laporan", icon: BarChart3 },
                { href: "/profil", label: "Pengaturan", icon: MessageSquareText },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="soft-panel flex flex-col gap-2 p-3 text-xs font-medium text-ink transition hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    <Icon size={16} className="text-primary" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}


