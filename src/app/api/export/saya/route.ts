import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStudentCourseAttendance, getStudentCourseIds } from "@/lib/data";
import { buildTablePdf, buildTableWorkbook, exportResponse } from "@/lib/export";
import { percentage } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "mahasiswa" || !user.student_id) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const courseFilter = searchParams.get("course");
  const allowedCourses = new Set(await getStudentCourseIds(user.student_id));

  // Students can only export courses they are enrolled in.
  const courseId =
    courseFilter && allowedCourses.has(courseFilter) ? courseFilter : undefined;

  const summary = (await getStudentCourseAttendance(user.student_id)).filter(
    (row) => !courseId || row.course_id === courseId,
  );

  const rows = summary.map((row, index) => ({
    no: index + 1,
    course: row.course_name,
    sessions: row.sessions,
    hadir: row.hadir,
    izin: row.izin,
    sakit: row.sakit,
    alfa: row.alfa,
    percent: row.sessions ? `${percentage(row.hadir, row.sessions)}%` : "—",
  }));

  const columns = [
    { header: "No", key: "no", width: 8 },
    { header: "Mata Kuliah", key: "course", width: 40 },
    { header: "Pertemuan", key: "sessions", width: 14 },
    { header: "Hadir", key: "hadir", width: 10 },
    { header: "Izin", key: "izin", width: 10 },
    { header: "Sakit", key: "sakit", width: 10 },
    { header: "Alfa", key: "alfa", width: 10 },
    { header: "Kehadiran", key: "percent", width: 14 },
  ];

  const scope = courseId
    ? summary[0]?.course_name ?? "Mata kuliah"
    : "Semua mata kuliah";
  const subtitle = `${user.full_name}${user.nim ? ` · ${user.nim}` : ""} — ${scope}`;
  const filename = courseId ? "Absensi-Saya" : "Absensi-Saya-Semua";

  if (format === "pdf") {
    const buffer = await buildTablePdf({
      title: "Laporan Kehadiran Saya",
      subtitle,
      columns,
      rows,
      footer: "Ruang Kuliah Digital",
    });
    return exportResponse(buffer, `${filename}.pdf`, "pdf");
  }

  const buffer = await buildTableWorkbook({
    title: "Laporan Kehadiran Saya",
    subtitle,
    sheetName: "Absensi Saya",
    columns,
    rows,
  });
  return exportResponse(buffer, `${filename}.xlsx`, "xlsx");
}
