import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  Download,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listCourses, listTasks, type TaskRow } from "@/lib/data";
import {
  createTaskAction,
  deleteTaskAction,
  toggleTaskStatusAction,
  updateTaskAction,
} from "@/lib/actions/tasks";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import {
  Badge,
  EmptyState,
  PageHeader,
  SearchForm,
} from "@/components/ui/primitives";
import { CourseSelectField, TaskFields } from "@/components/forms/entity-fields";
import { dueLabel, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Tugas" };

type Search = Promise<{ q?: string; course?: string }>;

function statusTone(status: TaskRow["status"]) {
  if (status === "dibuka") return "primary" as const;
  if (status === "selesai") return "success" as const;
  return "neutral" as const;
}

export default async function AdminTasksPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const courseId = typeof sp.course === "string" ? sp.course : undefined;
  const query = typeof sp.q === "string" ? sp.q : undefined;
  const courses = await listCourses();
  const tasks = await listTasks({ courseId });
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Perkuliahan"
        title="Tugas"
        description="Pantau seluruh tugas beserta tenggat dan lampirannya pada semua mata kuliah."
        actions={
          <ModalForm
            title="Tambah tugas"
            action={createTaskAction}
            trigger={<><Plus size={15} /> Tambah tugas</>}
            wide
          >
            <CourseSelectField courses={courses} defaultValue={courseId} />
            <TaskFields />
          </ModalForm>
        }
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <SearchForm action="/admin/tugas" defaultValue={query} placeholder="Cari judul tugas…" hidden={{ course: courseId }} className="w-full sm:max-w-sm" />
        <form action="/admin/tugas" className="flex items-center gap-2">
          {query ? <input type="hidden" name="q" value={query} /> : null}
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <button className="btn btn-outline btn-sm">Filter</button>
        </form>
      </div>

      {tasks.length ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tugas</th>
                  <th>Mata kuliah</th>
                  <th>Tenggat</th>
                  <th>Status</th>
                  <th>Lampiran</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const due = dueLabel(task.due_date);
                  const course = courseMap.get(task.course_id);
                  return (
                    <tr key={task.id}>
                      <td>
                        <p className="font-medium text-ink">{task.title}</p>
                        <p className="text-[0.68rem] text-muted">
                          {task.created_by_name ?? "Pengelola"} · {formatDate(task.created_at)}
                        </p>
                      </td>
                      <td>{task.course_name}</td>
                      <td>
                        <p>{task.due_date ? formatDate(task.due_date) : "—"}</p>
                        <Badge tone={due.tone === "danger" ? "danger" : due.tone === "warning" ? "warning" : "neutral"}>
                          {due.text}
                        </Badge>
                      </td>
                      <td><Badge tone={statusTone(task.status)}>{task.status}</Badge></td>
                      <td>
                        {task.attachment_id ? (
                          <a href={`/api/files/${task.attachment_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                            <Download size={12} /> Buka
                          </a>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Link href={`/kelas/${task.course_id}?tab=tugas`} className="btn btn-sm btn-ghost">
                            Ruang <ArrowUpRight size={12} />
                          </Link>
                          <ModalForm
                            title="Ubah tugas"
                            action={updateTaskAction}
                            trigger={<Pencil size={13} />}
                            triggerClassName="icon-btn h-8 w-8"
                            wide
                          >
                            <input type="hidden" name="task_id" value={task.id} />
                            {course ? <p className="text-xs text-muted">Mata kuliah: <span className="font-medium text-ink">{course.name}</span></p> : null}
                            <TaskFields task={task} />
                          </ModalForm>
                          <form action={toggleTaskStatusAction}>
                            <input type="hidden" name="task_id" value={task.id} />
                            <button className="btn btn-sm btn-ghost">
                              {task.status === "dibuka" ? "Tutup" : "Buka"}
                            </button>
                          </form>
                          <ConfirmForm
                            action={deleteTaskAction}
                            message={`Hapus tugas "${task.title}"?`}
                            label={<Trash2 size={13} />}
                            className="icon-btn h-8 w-8 text-danger"
                          >
                            <input type="hidden" name="task_id" value={task.id} />
                          </ConfirmForm>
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
          <EmptyState icon={ClipboardList} title="Belum ada tugas" description="Tambahkan tugas untuk salah satu mata kuliah." />
        </div>
      )}
    </div>
  );
}
