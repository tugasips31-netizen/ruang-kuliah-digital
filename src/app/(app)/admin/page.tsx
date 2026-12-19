import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Megaphone,
  Presentation,
  Sparkles,
  UserRoundCog,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/db";
import {
  countStats,
  getActiveSemester,
  getAttendanceOverview,
  listActivity,
  listAnnouncements,
  listCourses,
  listPresentations,
  listTasks,
} from "@/lib/data";
import { groupIncompleteReports, getIncompleteReports } from "@/lib/reminders";
import {
  AttendanceBars,
  AttendanceRing,
  AnnouncementListItem,
  PresentationListItem,
  ScheduleList,
  TaskListItem,
} from "@/components/domain";
import { Alert, Avatar, Badge, SectionCard, StatCard } from "@/components/ui/primitives";
import { CampusScene } from "@/components/mascot/campus-scene";
import {
  formatDateTime,
  greeting,
  nextOccurrenceLabel,
  percentage,
  relativeTime,
  todayLong,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Admin" };

export default async function AdminDashboardPage() {
  const user = await requireAdmin();
  const semester = await getActiveSemester();
  const allCourses = await listCourses(
    semester ? { semesterId: semester.id } : undefined,
  );
  const courses = [...allCourses].sort((a, b) => {
    const nextA = nextOccurrenceLabel(a.day, a.start_time).sortKey;
    const nextB = nextOccurrenceLabel(b.day, b.start_time).sortKey;
    return nextA - nextB;
  });
  const stats = await countStats();
  const attendance = await getAttendanceOverview();
  const totalRecords = attendance.reduce((sum, row) => sum + (row.hadir + row.izin + row.sakit + row.alfa), 0);
  const totalPresent = attendance.reduce((sum, row) => sum + row.hadir, 0);
  const attendancePercent = percentage(totalPresent, totalRecords);
  const tasks = await listTasks({ limit: 5 });
  const presentations = await listPresentations({ limit: 4 });
  const announcements = await listAnnouncements({ limit: 4 });
  const activity = await listActivity(5);
  const nextCourse = courses[0];
  const incompleteReports = await getIncompleteReports() as any[];
  const incompleteGroups = (groupIncompleteReports(incompleteReports as any) as any[]).slice(0, 6);
  const { data: adminCode } = await sb().from('users').select('access_code_updated_at, created_at').eq('id', user.id).maybeSingle();
  const initialAdminCode = !adminCode?.access_code_updated_at || (adminCode?.created_at ? adminCode.access_code_updated_at <= adminCode.created_at : false);

  return (
    <div className="space-y-5">
      {initialAdminCode ? (
        <Alert tone="warning">
          Kode akses admin Anda masih kode awal/demo.{" "}
          <Link href="/profil" className="font-semibold underline">
            Ganti sekarang
          </Link>{" "}
          agar kode lama tidak bisa dipakai lagi.
        </Alert>
      ) : null}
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
              Ada {stats.courses} mata kuliah, {stats.students} mahasiswa, dan{" "}
              {stats.tasksOpen} tugas aktif di ruang kelas Anda. Semua kegiatan
              semester ini dapat dipantau dari sini.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/admin/mata-kuliah" className="btn btn-primary">
                <BookOpen size={15} /> Kelola mata kuliah
              </Link>
              <Link href="/admin/laporan" className="btn btn-outline">
                Lihat laporan <ArrowUpRight size={14} />
              </Link>
              {nextCourse ? (
                <Link href={`/kelas/${nextCourse.id}`} className="btn btn-soft">
                  <CalendarDays size={15} /> {nextCourse.day ?? "Jadwal"}{" "}
                  {nextCourse.start_time ?? ""}
                </Link>
              ) : null}
            </div>
          </div>
          <div className="relative">
            <CampusScene kind="admin" className="mb-3 hidden sm:block" />
            <div className="flex items-center gap-5 rounded-2xl bg-surface/75 px-5 py-4 ring-1 ring-line/70 shadow-[0_12px_30px_rgba(90,70,120,0.10)] backdrop-blur-sm sm:gap-7">
            <AttendanceRing value={attendancePercent} label="Rata-rata hadir" />
            <div className="min-w-[130px] space-y-2.5">
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">
                  Pertemuan selesai
                </p>
                <p className="mt-0.5 text-lg font-bold text-ink">
                  {stats.meetingsDone}
                </p>
              </div>
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted">
                  Presentasi mendatang
                </p>
                <p className="mt-0.5 text-lg font-bold text-ink">
                  {stats.presentationsUpcoming}
                </p>
              </div>
            </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Mata kuliah"
          value={stats.courses}
          hint={semester?.name ?? "Semester aktif"}
          icon={BookOpen}
        />
        <StatCard
          label="Mahasiswa"
          value={stats.students}
          hint={`${stats.pj} PJ mata kuliah`}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Tugas aktif"
          value={stats.tasksOpen}
          hint="Belum ditutup"
          icon={ClipboardList}
          tone="warning"
        />
        <StatCard
          label="Pertemuan selesai"
          value={stats.meetingsDone}
          hint={`${attendancePercent}% kehadiran rata-rata`}
          icon={ClipboardCheck}
          tone="neutral"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <SectionCard
            title="Jadwal terdekat"
            description="Urutan kelas berdasarkan jadwal mingguan."
            icon={CalendarDays}
            action={
              <Link href="/admin/mata-kuliah" className="link text-xs">
                Semua
              </Link>
            }
          >
            <ScheduleList courses={courses.slice(0, 5)} />
          </SectionCard>

          <div className="grid gap-5 md:grid-cols-2">
            <SectionCard
              title="Tugas terbaru"
              description="Tenggat terdekat lebih dulu."
              icon={ClipboardList}
              action={
                <Link href="/admin/tugas" className="link text-xs">
                  Semua
                </Link>
              }
            >
              {tasks.length ? (
                <div className="space-y-0.5">
                  {tasks.map((task) => (
                    <TaskListItem key={task.id} task={task} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">
                  Belum ada tugas dosen.
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Presentasi berikutnya"
              description="Jadwal kelompok dan moderator."
              icon={Presentation}
              action={
                <Link href="/admin/presentasi" className="link text-xs">
                  Semua
                </Link>
              }
            >
              {presentations.length ? (
                <div className="space-y-0.5">
                  {presentations.map((item) => (
                    <PresentationListItem key={item.id} item={item} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">
                  Belum ada jadwal presentasi.
                </p>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title="Ringkasan absensi"
            description={`Rata-rata kehadiran ${attendancePercent}% dari ${totalRecords} catatan absensi.`}
            icon={ClipboardCheck}
            action={
              <Link href="/admin/absensi" className="link text-xs">
                Detail
              </Link>
            }
          >
            <AttendanceBars rows={attendance.map((r:any)=>({course_name:r.course_name,course_id:r.course_id,records:r.hadir+r.izin+r.sakit+r.alfa,present:r.hadir}))} />
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-5">
          <SectionCard
            title="Laporan PJ belum lengkap"
            description={
              incompleteReports.length
                ? `${incompleteReports.length} pertemuan menunggu dilengkapi PJ.`
                : "Semua laporan pertemuan sudah lengkap."
            }
            icon={BellRing}
          >
            {incompleteGroups.length ? (
              <div className="space-y-2">
                {incompleteGroups.map((group: any) => (
                  <Link
                    key={group.courseId}
                    href={`/kelas/${group.courseId}?tab=pertemuan`}
                    className="flex flex-col gap-1 rounded-xl border border-warning/25 bg-warning-soft/25 px-3 py-2 transition hover:border-warning/50"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-ink">
                        {group.courseName}
                      </span>
                      <Badge tone="warning">{group.items.length} pertemuan</Badge>
                    </span>
                    <span className="text-[0.68rem] text-muted">
                      PJ: {group.pjName ?? "belum ditugaskan"} Â·{" "}
                      {[...new Set(group.items.flatMap((item: any) => item.missing))].join(", ")}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 text-xs text-muted">
                <CheckCircle2 size={14} className="text-success" />
                Tidak ada laporan yang tertunda.
              </p>
            )}
          </SectionCard>

          <SectionCard
            title="Pengumuman terbaru"
            description="Informasi untuk seluruh kelas."
            icon={Megaphone}
            action={
              <Link href="/admin/pengumuman" className="link text-xs">
                Kelola
              </Link>
            }
          >
            {announcements.length ? (
              <div className="space-y-0.5">
                {announcements.map((item) => (
                  <AnnouncementListItem key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">
                Belum ada pengumuman.
              </p>
            )}
          </SectionCard>

          <SectionCard
            title="Aktivitas terbaru"
            description="Jejak perubahan data di ruang kelas."
            icon={UserRoundCog}
            action={
              <Link href="/admin/aktivitas" className="link text-xs">
                Semua
              </Link>
            }
          >
            {activity.length ? (
              <div className="space-y-3">
                {activity.map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5">
                    <Avatar name={item.user_name ?? "Sistem"} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.72rem] leading-snug text-ink">
                        <span className="font-semibold">
                          {item.user_name ?? "Sistem"}
                        </span>{" "}
                        {item.description ?? item.action}
                      </p>
                      <p className="mt-0.5 text-[0.62rem] text-muted">
                        {relativeTime(item.created_at)} Â·{" "}
                        {formatDateTime(item.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">
                Belum ada aktivitas.
              </p>
            )}
          </SectionCard>

          <SectionCard
            title="Akses cepat"
            description="Menu yang sering digunakan."
            icon={Sparkles}
          >
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/admin/pengguna", label: "Pengguna & akses", icon: Users },
                { href: "/admin/kode-akses", label: "Kode akses saya", icon: UserRoundCog },
                { href: "/admin/presentasi", label: "Jadwal presentasi", icon: Presentation },
                { href: "/admin/pengumuman", label: "Buat pengumuman", icon: Megaphone },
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


