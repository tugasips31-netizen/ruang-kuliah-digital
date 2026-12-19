import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ClipboardList, Download } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import {
  getStudentCourseIds,
  listCoursesForStudent,
  listTasks,
} from "@/lib/data";
import {
  Badge,
  EmptyState,
  PageHeader,
  SearchForm,
} from "@/components/ui/primitives";
import { dueLabel, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Tugas" };

type Search = Promise<{ q?: string; course?: string; status?: string }>;

export default async function StudentTasksPage({ searchParams }: { searchParams: Search }) {
  const user = await requireStudent();
  const sp = await searchParams;
  const courses = user.student_id ? await listCoursesForStudent(user.student_id) : [];
  const courseIds = new Set(user.student_id ? await getStudentCourseIds(user.student_id) : []);
  const courseId = typeof sp.course === "string" && courseIds.has(sp.course) ? sp.course : undefined;
  const query = typeof sp.q === "string" ? sp.q : undefined;
  const status =
    sp.status === "dibuka" || sp.status === "ditutup" || sp.status === "selesai"
      ? sp.status
      : undefined;

  const tasks = ((await listTasks({ courseId, search: query })) as any[]).filter((task: any) => courseIds.has(task.course_id) && (!status || task.status === status),
  );
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="mahasiswa"
        eyebrow="Perkuliahan"
        title="Tugas"
        description="Daftar tugas dari mata kuliah yang Anda ikuti beserta tenggat dan lampirannya."
      />

      <div className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <SearchForm
          action="/mahasiswa/tugas"
          defaultValue={query}
          placeholder="Cari judul tugas…"
          hidden={{ course: courseId, status }}
          className="w-full lg:max-w-sm"
        />
        <form action="/mahasiswa/tugas" className="flex flex-wrap items-center gap-2">
          {query ? <input type="hidden" name="q" value={query} /> : null}
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <select name="status" defaultValue={status ?? ""} className="field py-2 text-xs">
            <option value="">Semua status</option>
            <option value="dibuka">Dibuka</option>
            <option value="ditutup">Ditutup</option>
            <option value="selesai">Selesai</option>
          </select>
          <button className="btn btn-outline btn-sm">Filter</button>
        </form>
      </div>

      {tasks.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tasks.map((task) => {
            const due = dueLabel(task.due_date);
            return (
              <div key={task.id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={task.status === "dibuka" ? "primary" : task.status === "selesai" ? "success" : "neutral"}>
                    {task.status}
                  </Badge>
                  <Badge tone={due.tone === "danger" ? "danger" : due.tone === "warning" ? "warning" : "neutral"}>
                    {due.text}
                  </Badge>
                </div>
                <h2 className="mt-2.5 text-sm font-semibold leading-snug text-ink">{task.title}</h2>
                <p className="mt-0.5 text-[0.68rem] text-muted">
                  {courseMap.get(task.course_id)?.name ?? task.course_name}
                </p>
                {task.description ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{task.description}</p>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.68rem] text-muted">
                  <span>Diberikan: {task.given_date ? formatDate(task.given_date) : "—"}</span>
                  <span>Tenggat: {task.due_date ? formatDate(task.due_date) : "—"}</span>
                </div>
                {task.attachment_id ? (
                  <a
                    href={`/api/files/${task.attachment_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[0.7rem] font-medium text-primary hover:underline"
                  >
                    <Download size={12} /> {task.attachment_name}
                  </a>
                ) : null}
                <div className="mt-auto flex items-center gap-1.5 border-t border-line pt-3">
                  <Link href={`/kelas/${task.course_id}?tab=tugas`} className="btn btn-sm btn-ghost">
                    Buka tugas <ArrowUpRight size={12} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={ClipboardList}
            title="Belum ada tugas"
            description={
              courses.length
                ? "Belum ada tugas yang cocok dengan filter Anda."
                : "Akun Anda belum terhubung dengan mata kuliah mana pun."
            }
          />
        </div>
      )}
    </div>
  );
}
