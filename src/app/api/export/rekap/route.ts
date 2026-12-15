import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSemester, getAttendanceOverview, getSemesters } from "@/lib/data";
import { buildTablePdf, buildTableWorkbook, exportResponse } from "@/lib/export";
import { percentage } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const activeSemester = await getActiveSemester();
  const semesterId = searchParams.get("semester") || activeSemester?.id;
  const semesters = await getSemesters();
  const semester = semesters.find((item: any) => item.id === semesterId);
  const overview = await getAttendanceOverview(semesterId);

  const rows = overview.map((row, index) => ({
    no: index + 1,
    course: row.course_name,
    records: row.records,
    present: row.present,
    percent: row.records ? `${percentage(row.present, row.records)}%` : "—",
  }));

  const columns = [
    { header: "No", key: "no", width: 8 },
    { header: "Mata Kuliah", key: "course", width: 46 },
    { header: "Catatan Absensi", key: "records", width: 20 },
    { header: "Hadir", key: "present", width: 14 },
    { header: "Rata-rata Kehadiran", key: "percent", width: 24 },
  ];
  const subtitle = semester?.name ?? "Semester aktif";

  if (format === "pdf") {
    const buffer = await buildTablePdf({
      title: "Rekap Kehadiran Seluruh Mata Kuliah",
      subtitle,
      columns,
      rows,
      footer: "Ruang Kuliah Digital",
    });
    return exportResponse(buffer, "Rekap-Kehadiran.pdf", "pdf");
  }

  const buffer = await buildTableWorkbook({
    title: "Rekap Kehadiran Seluruh Mata Kuliah",
    subtitle,
    sheetName: "Rekap",
    columns,
    rows,
  });
  return exportResponse(buffer, "Rekap-Kehadiran.xlsx", "xlsx");
}
