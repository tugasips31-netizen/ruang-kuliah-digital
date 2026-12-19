import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Download,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  getActiveSemester,
  getAttendanceOverview,
  getSemesters,
  listCourses,
} from "@/lib/data";
import {
  PageHeader,
  ProgressBar,
  SectionCard,
  StatCard,
} from "@/components/ui/primitives";
import {
  ReportDownloads,
  type ReportOption,
} from "@/components/reports/report-downloads";
import { percentage } from "@/lib/utils";

export const metadata: Metadata = { title: "Laporan" };

type Search = Promise<{ semester?: string }>;

export default async function AdminReportsPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const semesters = await getSemesters();
  const active = await getActiveSemester();
  const semesterId = typeof sp.semester === "string" ? sp.semester : active?.id;
  const semester = semesters.find((item) => item.id === semesterId) ?? active;
  const courses = await listCourses(semesterId ? { semesterId } : undefined);
  const overview = await getAttendanceOverview();
  const students = [];
  const totalRecords = overview.reduce((sum, row) => sum + (row.hadir + row.izin + row.sakit + row.alfa), 0);
  const totalPresent = overview.reduce((sum, row) => sum + row.hadir, 0);

  const semesterParam = semesterId ? `semester=${encodeURIComponent(semesterId)}` : "";
  const reportOptions: ReportOption[] = [
    {
      id: "rekap",
      label: "Rekap kehadiran seluruh mata kuliah",
      detail: `${semester?.name ?? "Semester aktif"} · ${overview.length} mata kuliah`,
      viewHref: `/admin/absensi${semesterParam ? `?${semesterParam}` : ""}`,
      pdfHref: `/api/export/rekap?${semesterParam}${semesterParam ? "&" : ""}format=pdf`,
      xlsxHref: `/api/export/rekap?${semesterParam}${semesterParam ? "&" : ""}format=xlsx`,
    },
    {
      id: "students",
      label: "Daftar seluruh mahasiswa",
      detail: `${students.length} mahasiswa terdaftar`,
      pdfHref: "/api/export/students?format=pdf",
      xlsxHref: "/api/export/students?format=xlsx",
    },
    ...courses.flatMap((course) => [
      {
        id: `absensi-${course.id}`,
        label: `Absensi · ${course.name}`,
        detail: `${course.code ? `${course.code} · ` : ""}${course.student_count} mahasiswa`,
        viewHref: `/admin/absensi?course=${course.id}`,
        pdfHref: `/api/export/attendance?course=${course.id}&format=pdf`,
        xlsxHref: `/api/export/attendance?course=${course.id}&format=xlsx`,
      },
      {
        id: `tugas-${course.id}`,
        label: `Tugas · ${course.name}`,
        detail: `${course.code ? `${course.code} · ` : ""}Daftar tugas dan deadline`,
        viewHref: `/admin/tugas?course=${course.id}`,
        xlsxHref: `/api/export/tugas?course=${course.id}&format=xlsx`,
      },
    ]),
  ];

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Administrasi"
        title="Laporan"
        description="Unduh rekapitulasi data kelas dalam format Excel atau PDF."
        actions={
          <form action="/admin/laporan" className="flex items-center gap-2">
            <select name="semester" defaultValue={semesterId ?? ""} className="field py-2 text-xs">
              {semesters.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <button className="btn btn-outline btn-sm">Pilih</button>
          </form>
        }
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Mata kuliah" value={courses.length} hint={semester?.name ?? "Semester"} icon={BookOpen} />
        <StatCard label="Mahasiswa" value={students.length} hint="Terdaftar" icon={Users} tone="success" />
        <StatCard label="Catatan absensi" value={totalRecords} hint={`${totalPresent} hadir`} icon={ClipboardCheck} tone="warning" />
        <StatCard label="Rata-rata hadir" value={`${percentage(totalPresent, totalRecords)}%`} hint="Semua mata kuliah" icon={BarChart3} tone="neutral" />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Unduh laporan"
          description="Pilih laporan, lalu lihat di aplikasi atau unduh sebagai PDF / Excel."
          icon={Download}
        >
          <ReportDownloads options={reportOptions} />
        </SectionCard>

        <SectionCard
          title="Rekap kehadiran per mata kuliah"
          description={`${overview.length} mata kuliah pada ${semester?.name ?? "semester aktif"}.`}
          icon={ClipboardCheck}
        >
          {overview.length ? (
            <div className="space-y-3.5">
              {overview.map((row) => {
                const pct = percentage(row.hadir, (row.hadir + row.izin + row.sakit + row.alfa));
                return (
                  <div key={row.course_id}>
                    <div className="flex items-center justify-between gap-3 text-[0.72rem]">
                      <Link href={`/admin/absensi?course=${row.course_id}`} className="truncate font-medium text-ink hover:text-primary">
                        {row.course_name}
                      </Link>
                      <span className="flex-none text-muted">
                        {(row.hadir + row.izin + row.sakit + row.alfa) ? `${pct}% · ${(row.hadir + row.izin + row.sakit + row.alfa)} catatan` : "Belum ada data"}
                      </span>
                    </div>
                    <ProgressBar value={pct} className="mt-1.5" />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-muted">Belum ada data absensi pada semester ini.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Ringkasan per mata kuliah"
        description="Gunakan dropdown di atas untuk mengunduh absensi atau daftar tugas tiap mata kuliah."
        icon={ClipboardList}
      >
        {courses.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mata kuliah</th>
                  <th>Dosen</th>
                  <th>Mahasiswa</th>
                  <th>Pertemuan</th>
                  <th className="text-right">Kelas</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td>
                      <Link href={`/kelas/${course.id}`} className="font-medium text-ink hover:text-primary">
                        {course.name}
                      </Link>
                      {course.code ? <p className="text-[0.65rem] text-muted">{course.code}</p> : null}
                    </td>
                    <td>{course.lecturer}</td>
                    <td>{course.student_count}</td>
                    <td>{course.finished_meetings}/{course.total_meetings}</td>
                    <td className="text-right">
                      <Link href={`/kelas/${course.id}`} className="btn btn-sm btn-ghost">
                        Buka kelas
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-muted">Belum ada mata kuliah pada semester ini.</p>
        )}
      </SectionCard>
    </div>
  );
}
