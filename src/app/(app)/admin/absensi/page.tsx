import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  ClipboardCheck,
  Download,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  getActiveSemester,
  getAttendanceOverview,
  getCourse,
  getCourseAttendanceSummary,
} from "@/lib/data";
import {
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionCard,
} from "@/components/ui/primitives";
import { percentage } from "@/lib/utils";

export const metadata: Metadata = { title: "Absensi" };

type Search = Promise<{ course?: string }>;

export default async function AdminAttendancePage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const courseId = typeof sp.course === "string" ? sp.course : undefined;
  const semester = await getActiveSemester();

  if (courseId) {
    const course = await getCourse(courseId);
    if (course) {
      const summary = await getCourseAttendanceSummary(courseId);
      const totalSessions = summary.reduce((sum, row) => sum + row.sessions, 0);
      const totalPresent = summary.reduce((sum, row) => sum + row.hadir, 0);
      const overall = percentage(totalPresent, totalSessions);
      return (
        <div className="space-y-5">
          <Link href="/admin/absensi" className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft size={13} /> Semua mata kuliah
          </Link>
          <PageHeader scene="admin"
            eyebrow="Rekap absensi"
            title={course.name}
            description={`${course.lecturer} · ${course.semester_name} · ${overall}% kehadiran rata-rata`}
            actions={
              <>
                <a href={`/api/export/attendance?course=${course.id}&format=xlsx`} className="btn btn-primary">
                  <Download size={14} /> Excel
                </a>
                <a href={`/api/export/attendance?course=${course.id}&format=pdf`} className="btn btn-outline">
                  <Download size={14} /> PDF
                </a>
                <Link href={`/kelas/${course.id}?tab=absensi`} className="btn btn-soft">
                  Kelola absensi <ArrowUpRight size={14} />
                </Link>
              </>
            }
          />
          <SectionCard title="Rekap per mahasiswa" description={`${summary.length} mahasiswa · ${totalSessions} catatan absensi`} icon={ClipboardCheck}>
            {summary.length ? (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>NIM</th>
                      <th>Nama</th>
                      <th>Hadir</th>
                      <th>Izin</th>
                      <th>Sakit</th>
                      <th>Alfa</th>
                      <th>Sesi</th>
                      <th className="w-40">Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.map((row) => {
                      const pct = percentage(row.hadir, row.sessions);
                      return (
                        <tr key={row.student_id}>
                          <td>{row.nim}</td>
                          <td className="font-medium text-ink">{row.name}</td>
                          <td>{row.hadir}</td>
                          <td>{row.izin}</td>
                          <td>{row.sakit}</td>
                          <td>{row.alfa}</td>
                          <td>{row.sessions}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <ProgressBar value={pct} className="w-24" />
                              <span className="text-xs font-semibold text-ink">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={ClipboardCheck} title="Belum ada data absensi" description="Mulai isi absensi dari ruang mata kuliah." />
            )}
          </SectionCard>
        </div>
      );
    }
  }

  const overview = await getAttendanceOverview();
  const totalRecords = overview.reduce((sum, row) => sum + (row.hadir + row.izin + row.sakit + row.alfa), 0);
  const totalPresent = overview.reduce((sum, row) => sum + row.hadir, 0);

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Perkuliahan"
        title="Absensi"
        description={`Pantau kehadiran seluruh mata kuliah pada ${semester?.name ?? "semester aktif"}.`}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Mata kuliah</p>
          <p className="mt-1 text-2xl font-bold text-ink">{overview.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Catatan absensi</p>
          <p className="mt-1 text-2xl font-bold text-ink">{totalRecords}</p>
        </div>
        <div className="card p-4">
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Rata-rata hadir</p>
          <p className="mt-1 text-2xl font-bold text-ink">{percentage(totalPresent, totalRecords)}%</p>
        </div>
      </div>

      {overview.length ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mata kuliah</th>
                  <th>Catatan</th>
                  <th>Hadir</th>
                  <th className="w-56">Kehadiran</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {overview.map((row) => {
                  const pct = percentage(row.hadir, (row.hadir + row.izin + row.sakit + row.alfa));
                  return (
                    <tr key={row.course_id}>
                      <td className="font-medium text-ink">{row.course_name}</td>
                      <td>{(row.hadir + row.izin + row.sakit + row.alfa)}</td>
                      <td>{row.hadir}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={pct} className="w-32" />
                          <span className="text-xs font-semibold text-ink">{pct}%</span>
                        </div>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          <Link href={`/admin/absensi?course=${row.course_id}`} className="btn btn-sm btn-outline">
                            Rekap
                          </Link>
                          <Link href={`/kelas/${row.course_id}?tab=absensi`} className="btn btn-sm btn-primary">
                            Isi absensi
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <EmptyState icon={ClipboardCheck} title="Belum ada mata kuliah" description="Tambahkan mata kuliah dan pertemuan untuk mulai mencatat absensi." />
        </div>
      )}
    </div>
  );
}
