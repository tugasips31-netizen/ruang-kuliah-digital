import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getCourse,
  getCourseAttendanceSummary,
  canManageCourse,
} from "@/lib/data";
import { buildTablePdf, buildTableWorkbook, exportResponse } from "@/lib/export";
import { percentage } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("course") ?? "";
  const format = searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const course = await getCourse(courseId);
  if (!course) {
    return NextResponse.json({ error: "Mata kuliah tidak ditemukan." }, { status: 404 });
  }
  if (!await canManageCourse(user, courseId)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const includeNim = user.role === "admin";
  const summary = await getCourseAttendanceSummary(courseId, { includeNim });
  const rows = summary.map((row, index) => ({
    no: index + 1,
    nim: row.nim ?? "—",
    name: row.name,
    hadir: row.hadir,
    izin: row.izin,
    sakit: row.sakit,
    alfa: row.alfa,
    sessions: row.sessions,
    persen: row.sessions ? `${percentage(row.hadir, row.sessions)}%` : "—",
  }));

  const columns = [
    { header: "No", key: "no", width: 8 },
    ...(includeNim
      ? [{ header: "NIM", key: "nim", width: 20 }]
      : []),
    { header: "Nama Mahasiswa", key: "name", width: 40 },
    { header: "Hadir", key: "hadir", width: 12 },
    { header: "Izin", key: "izin", width: 12 },
    { header: "Sakit", key: "sakit", width: 12 },
    { header: "Alfa", key: "alfa", width: 12 },
    { header: "Sesi", key: "sessions", width: 12 },
    { header: "Kehadiran", key: "persen", width: 16 },
  ];
  const subtitle = `${course.name} · ${course.lecturer} · ${course.semester_name}`;
  const safeName = course.name.replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");

  if (format === "pdf") {
    const buffer = await buildTablePdf({
      title: "Laporan Absensi Mata Kuliah",
      subtitle,
      columns,
      rows,
      footer: "Ruang Kuliah Digital",
    });
    return exportResponse(buffer, `Absensi-${safeName}.pdf`, "pdf");
  }

  const buffer = await buildTableWorkbook({
    title: "Laporan Absensi Mata Kuliah",
    subtitle,
    sheetName: "Absensi",
    columns,
    rows,
  });
  return exportResponse(buffer, `Absensi-${safeName}.xlsx`, "xlsx");
}
