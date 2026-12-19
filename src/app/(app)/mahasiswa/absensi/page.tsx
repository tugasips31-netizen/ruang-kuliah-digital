import type { Metadata } from "next";
import {
  CalendarCheck2,
  ClipboardCheck,
  Download,
  Info,
} from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getStudentCourseAttendance,
  getStudentCourseIds,
  getStudentMeetingAttendance,
  listCoursesForStudent,
} from "@/lib/data";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionCard,
  StatCard,
} from "@/components/ui/primitives";
import {
  ReportDownloads,
  type ReportOption,
} from "@/components/reports/report-downloads";
import {
  ATTENDANCE_LABELS,
  attendanceTone,
  formatDate,
  percentage,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Absensi Saya" };

type Search = Promise<{ course?: string }>;

export default async function StudentAttendancePage({ searchParams }: { searchParams: Search }) {
  const user = await requireStudent();
  const sp = await searchParams;
  const courses = user.student_id ? await listCoursesForStudent(user.student_id) : [];
  const courseIds = new Set(user.student_id ? await getStudentCourseIds(user.student_id) : []);
  const courseId = typeof sp.course === "string" && courseIds.has(sp.course) ? sp.course : undefined;
  const summary = user.student_id ? await getStudentCourseAttendance(user.student_id) : [];
  const selectedCourse = courses.find((course) => course.id === courseId);
  const meetings =
    user.student_id && courseId
      ? await getStudentMeetingAttendance(user.student_id, courseId)
      : [];

  const totals = summary.reduce(
    (acc, row) => ({
      sessions: acc.sessions + row.sessions,
      hadir: acc.hadir + row.hadir,
      izin: acc.izin + row.izin,
      sakit: acc.sakit + row.sakit,
      alfa: acc.alfa + row.alfa,
    }),
    { sessions: 0, hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );

  const reportOptions: ReportOption[] = [
    {
      id: "semua",
      label: "Rekap kehadiran saya · semua mata kuliah",
      detail: `${summary.length} mata kuliah · ${totals.sessions} pertemuan tercatat`,
      viewHref: "/mahasiswa/absensi",
      pdfHref: "/api/export/saya?format=pdf",
      xlsxHref: "/api/export/saya?format=xlsx",
    },
    ...summary.map((row) => ({
      id: `course-${row.course_id}`,
      label: `Absensi · ${row.course_name}`,
      detail: `${row.sessions} pertemuan · hadir ${row.hadir}, izin ${row.izin}, sakit ${row.sakit}, alfa ${row.alfa}`,
      viewHref: `/mahasiswa/absensi?course=${row.course_id}`,
      pdfHref: `/api/export/saya?course=${row.course_id}&format=pdf`,
      xlsxHref: `/api/export/saya?course=${row.course_id}&format=xlsx`,
    })),
  ];

  return (
    <div className="space-y-5">
      <PageHeader scene="mahasiswa"
        eyebrow="Perkuliahan"
        title="Absensi Saya"
        description="Riwayat kehadiran Anda pada setiap mata kuliah dan pertemuan. Data absensi diperbarui oleh PJ mata kuliah atau sekretaris kelas."
        actions={
          <form action="/mahasiswa/absensi" className="flex items-center gap-2">
            <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
              <option value="">Semua mata kuliah</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.name}</option>
              ))}
            </select>
            <button className="btn btn-outline btn-sm">Tampilkan</button>
          </form>
        }
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Pertemuan" value={totals.sessions} hint="Tercatat" icon={CalendarCheck2} tone="neutral" />
        <StatCard label="Hadir" value={totals.hadir} hint={`${percentage(totals.hadir, totals.sessions)}% kehadiran`} icon={ClipboardCheck} tone="success" />
        <StatCard label="Izin" value={totals.izin} hint="Dengan keterangan" icon={Info} tone="warning" />
        <StatCard label="Sakit" value={totals.sakit} hint="Dengan keterangan" icon={Info} tone="warning" />
        <StatCard label="Alfa" value={totals.alfa} hint="Tanpa keterangan" icon={Info} tone="danger" />
      </section>

      {user.student_id ? (
        <SectionCard
          title="Unduh laporan kehadiran"
          description="Pilih laporan, lalu lihat di aplikasi atau unduh sebagai PDF / Excel."
          icon={Download}
        >
          <ReportDownloads options={reportOptions} label="Pilih laporan kehadiran" />
        </SectionCard>
      ) : null}

      {user.student_id ? (
        <SectionCard
          title="Rekap per mata kuliah"
          description="Persentase kehadiran dihitung dari pertemuan yang sudah memiliki catatan absensi."
          icon={ClipboardCheck}
        >
          {summary.length ? (
            <div className="space-y-4">
              {summary.map((row) => {
                const pct = percentage(row.hadir, row.sessions);
                return (
                  <div key={row.course_id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[0.75rem]">
                      <span className="font-medium text-ink">{row.course_name}</span>
                      <span className="text-muted">
                        {row.sessions
                          ? `${pct}% · H ${row.hadir} · I ${row.izin} · S ${row.sakit} · A ${row.alfa}`
                          : "Belum ada catatan absensi"}
                      </span>
                    </div>
                    <ProgressBar value={pct} className="mt-1.5" />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-muted">
              Belum ada catatan absensi untuk mata kuliah Anda.
            </p>
          )}
        </SectionCard>
      ) : (
        <Alert tone="warning">
          Akun Anda belum terhubung dengan data mahasiswa. Hubungi sekretaris kelas agar
          absensi dapat ditampilkan.
        </Alert>
      )}

      {selectedCourse ? (
        <SectionCard
          title={`Riwayat pertemuan · ${selectedCourse.name}`}
          description="Termasuk pertemuan yang belum memiliki catatan absensi."
          icon={CalendarCheck2}
        >
          {meetings.length ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="w-16">Ke</th>
                    <th>Tanggal</th>
                    <th>Topik</th>
                    <th>Status</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {meetings.map((meeting) => (
                    <tr key={meeting.meeting_id}>
                      <td className="font-medium text-ink">{meeting.meeting_no}</td>
                      <td>{meeting.date ? formatDate(meeting.date, { long: true }) : "—"}</td>
                      <td className="max-w-[260px]">
                        <p className="text-xs text-ink">{meeting.topic ?? "Belum ada topik"}</p>
                      </td>
                      <td>
                        {meeting.status ? (
                          <Badge tone={attendanceTone(meeting.status)}>
                            {ATTENDANCE_LABELS[meeting.status] ?? meeting.status}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted">Belum dicatat</span>
                        )}
                      </td>
                      <td className="max-w-[260px]">
                        <p className="text-xs text-muted">{meeting.note ?? "—"}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={CalendarCheck2}
              title="Belum ada pertemuan"
              description="Pertemuan akan tampil setelah PJ atau admin menambahkannya."
            />
          )}
        </SectionCard>
      ) : null}

      <p className="text-center text-[0.68rem] text-muted">
        Jika ada ketidaksesuaian data, hubungi PJ mata kuliah atau sekretaris kelas.
      </p>
    </div>
  );
}
