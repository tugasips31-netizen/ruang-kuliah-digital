import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canManageCourse, getCourse, listTasks } from "@/lib/data";
import { buildTablePdf, buildTableWorkbook, exportResponse } from "@/lib/export";
import { formatDate } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  dibuka: "Dibuka",
  ditutup: "Ditutup",
  selesai: "Selesai",
};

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

  const tasks = await listTasks({ courseId });
  const rows = tasks.map((task, index) => ({
    no: index + 1,
    title: task.title,
    given: task.given_date ? formatDate(task.given_date) : "—",
    due: task.due_date ? formatDate(task.due_date) : "—",
    status: STATUS_LABELS[task.status] ?? task.status,
  }));

  const columns = [
    { header: "No", key: "no", width: 8 },
    { header: "Judul Tugas", key: "title", width: 52 },
    { header: "Diberikan", key: "given", width: 20 },
    { header: "Tenggat", key: "due", width: 20 },
    { header: "Status", key: "status", width: 16 },
  ];
  const subtitle = `${course.name} · ${course.lecturer}`;
  const safeName = course.name.replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");

  if (format === "pdf") {
    const buffer = await buildTablePdf({
      title: "Daftar Tugas Mata Kuliah",
      subtitle,
      columns,
      rows,
      footer: "Ruang Kuliah Digital",
    });
    return exportResponse(buffer, `Tugas-${safeName}.pdf`, "pdf");
  }

  const buffer = await buildTableWorkbook({
    title: "Daftar Tugas Mata Kuliah",
    subtitle,
    sheetName: "Tugas",
    columns,
    rows,
  });
  return exportResponse(buffer, `Tugas-${safeName}.xlsx`, "xlsx");
}
