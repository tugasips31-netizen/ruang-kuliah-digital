import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listStudents } from "@/lib/data";
import { buildTablePdf, buildTableWorkbook, exportResponse } from "@/lib/export";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const students = await listStudents();

  const rows = students.map((student, index) => ({
    no: index + 1,
    nim: student.nim ?? "—",
    name: student.name,
    email: student.email ?? student.account_email ?? "—",
    angkatan: student.angkatan ?? "—",
    courses: student.course_count ?? 0,
    account: student.user_id ? (student.account_active ? "Aktif" : "Nonaktif") : "Belum ada",
  }));

  const columns = [
    { header: "No", key: "no", width: 8 },
    { header: "NIM", key: "nim", width: 20 },
    { header: "Nama Mahasiswa", key: "name", width: 38 },
    { header: "Email", key: "email", width: 34 },
    { header: "Angkatan", key: "angkatan", width: 14 },
    { header: "Mata Kuliah", key: "courses", width: 14 },
    { header: "Akun", key: "account", width: 16 },
  ];

  if (format === "pdf") {
    const buffer = await buildTablePdf({
      title: "Daftar Mahasiswa",
      subtitle: `Total ${students.length} mahasiswa`,
      columns,
      rows,
      footer: "Ruang Kuliah Digital",
    });
    return exportResponse(buffer, "Daftar-Mahasiswa.pdf", "pdf");
  }

  const buffer = await buildTableWorkbook({
    title: "Daftar Mahasiswa",
    subtitle: `Total ${students.length} mahasiswa`,
    sheetName: "Mahasiswa",
    columns,
    rows,
  });
  return exportResponse(buffer, "Daftar-Mahasiswa.xlsx", "xlsx");
}
