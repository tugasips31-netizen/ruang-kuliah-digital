import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Download,
} from "lucide-react";
import { requirePj } from "@/lib/auth";
import {
  getActiveSemester,
  getCourseAttendanceSummary,
  getCourseAttendanceTotals,
  getPjCourses,
  getCourseAttendanceOverview,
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

export default async function PjReportsPage() {
  const user = await requirePj();
  const semester = await getActiveSemester();
  const courses = await getPjCourses(user.id);

  const totalsByCourse = await Promise.all(courses.map(async (course) => {
    const totals = await getCourseAttendanceOverview(course.id);
    return {
      course,
      totals,
      pct: percentage((totals as any).totalPresent, (totals as any).totalSessions),
    };
  }));
  const totalRecords = totalsByCourse.reduce((sum, row) => sum + ((row.totals as any).totalSessions ?? 0), 0);
  const totalPresent = totalsByCourse.reduce((sum, row) => sum + ((row.totals as any).totalPresent ?? 0), 0);
  const totalStudents = courses.reduce((sum, course) => sum + course.student_count, 0);

  const reportOptions: ReportOption[] = totalsByCourse.flatMap(({ course }) => [
    {
      id: `absensi-${course.id}`,
      label: `Absensi · ${course.name}`,
      detail: `${course.code ? `${course.code} · ` : ""}${course.student_count} mahasiswa · ${(course as any).finished_meetings ?? (course as any).done_meetings ?? 0}/${(course as any).total_meetings ?? (course as any).meeting_count ?? 0} pertemuan`,
      viewHref: `/kelas/${course.id}?tab=absensi`,
      pdfHref: `/api/export/attendance?course=${course.id}&format=pdf`,
      xlsxHref: `/api/export/attendance?course=${course.id}&format=xlsx`,
    },
    {
      id: `tugas-${course.id}`,
      label: `Tugas · ${course.name}`,
      detail: `${course.code ? `${course.code} · ` : ""}Daftar tugas dan deadline`,
      viewHref: `/pj/tugas?course=${course.id}`,
      xlsxHref: `/api/export/tugas?course=${course.id}&format=xlsx`,
    },
  ]);

  return (
    <div className="space-y-5">
      <PageHeader scene="pj"
        eyebrow="Perkuliahan"
        title="Laporan"
        description={`Unduh rekapitulasi absensi dan tugas mata kuliah yang Anda ampu${semester ? ` pada ${semester.name}` : ""}.`}
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Mata kuliah" value={courses.length} hint={semester?.name ?? "Semester aktif"} icon={BookOpen} />
        <StatCard label="Mahasiswa" value={totalStudents} hint="Total peserta" icon={ClipboardCheck} tone="success" />
        <StatCard label="Catatan absensi" value={totalRecords} hint={`${totalPresent} hadir`} icon={ClipboardList} tone="warning" />
        <StatCard label="Rata-rata hadir" value={`${percentage(totalPresent, totalRecords)}%`} hint="Semua mata kuliah" icon={BarChart3} tone="neutral" />
      </section>

      <SectionCard
        title="Rekap kehadiran"
        description="Persentase kehadiran mahasiswa per mata kuliah."
        icon={BarChart3}
      >
        {totalsByCourse.length ? (
          <div className="space-y-4">
            {totalsByCourse.map(({ course, totals, pct }) => (
              <div key={course.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[0.75rem]">
                  <Link href={`/kelas/${course.id}?tab=absensi`} className="font-medium text-ink hover:text-primary">
                    {course.name}
                  </Link>
                  <span className="text-muted">
                    {totals.records ? `${pct}% · ${totals.present}/${totals.records} hadir` : "Belum ada data absensi"}
                  </span>
                </div>
                <ProgressBar value={pct} className="mt-1.5" />
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-muted">
            Belum ada mata kuliah yang Anda ampu.
          </p>
        )}
      </SectionCard>

      <SectionCard
        title="Unduh laporan"
        description="Pilih mata kuliah dan jenis laporan, lalu lihat atau unduh sebagai PDF / Excel."
        icon={Download}
      >
        <ReportDownloads options={reportOptions} />
      </SectionCard>

      <SectionCard
        title="Ringkasan per mata kuliah"
        description="Rincian kehadiran tiap mahasiswa."
        icon={ClipboardCheck}
      >
        {courses.length ? (
          <div className="space-y-5">
            {(await Promise.all(courses.map(async (course) => ({ course, rows: await getCourseAttendanceSummary(course.id) })))).map(({ course, rows }) => {
              return (
                <div key={course.id}>
                  <p className="mb-2 text-xs font-semibold text-ink">{course.name}</p>
                  {rows.length ? (
                    <div className="overflow-x-auto">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Nama</th>
                            <th className="text-center">Hadir</th>
                            <th className="text-center">Izin</th>
                            <th className="text-center">Sakit</th>
                            <th className="text-center">Alfa</th>
                            <th className="text-right">Kehadiran</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => (
                            <tr key={row.student_id}>
                              <td className="font-medium text-ink">{row.name}</td>
                              <td className="text-center">{row.hadir}</td>
                              <td className="text-center">{row.izin}</td>
                              <td className="text-center">{row.sakit}</td>
                              <td className="text-center">{row.alfa}</td>
                              <td className="text-right font-medium text-ink">
                                {row.sessions ? `${percentage(row.hadir, row.sessions)}%` : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">Belum ada mahasiswa terdaftar pada mata kuliah ini.</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-muted">Belum ada data untuk ditampilkan.</p>
        )}
      </SectionCard>
    </div>
  );
}
