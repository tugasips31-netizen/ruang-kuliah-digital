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
import { requirePj } from "@/lib/auth";
import { getPjCourses, listTasks } from "@/lib/data";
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

type Search = Promise<{ q?: string; course?: string; status?: string }>;

export default async function PjTasksPage({ searchParams }: { searchParams: Search }) {
  const user = await requirePj();
  const sp = await searchParams;
  const courses = await getPjCourses(user.id);
  const courseIds = new Set(courses.map((course) => course.id));
  const courseId = typeof sp.course === "string" && courseIds.has(sp.course) ? sp.course : undefined;
  const query = typeof sp.q === "string" ? sp.q : undefined;
  const status = sp.status === "dibuka" || sp.status === "ditutup" || sp.status === "selesai" ? sp.status : undefined;

  const tasks = ((await listTasks({ courseId, search: query })) as any[]).filter((task: any) =>
      courseIds.has(task.course_id) && (!status || task.status === status),
  );
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="pj"
        eyebrow="Perkuliahan"
        title="Tugas"
        description="Kelola tugas untuk mata kuliah yang Anda ampu beserta tenggat dan lampirannya."
        actions={
          courses.length ? (
            <ModalForm
              title="Tambah tugas"
              action={createTaskAction}
              trigger={<><Plus size={15} /> Tambah tugas</>}
              wide
            >
              <CourseSelectField courses={courses} defaultValue={courseId} />
              <TaskFields />
            </ModalForm>
          ) : undefined
        }
      />

      <div className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <SearchForm
          action="/pj/tugas"
          defaultValue={query}
          placeholder="Cari judul tugas…"
          hidden={{ course: courseId, status }}
          className="w-full lg:max-w-sm"
        />
        <form action="/pj/tugas" className="flex flex-wrap items-center gap-2">
          {query ? <input type="hidden" name="q" value={query} /> : null}
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah saya</option>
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
                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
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
                    <TaskFields task={task} />
                  </ModalForm>
                  <form action={toggleTaskStatusAction}>
                    <input type="hidden" name="task_id" value={task.id} />
                    <button className="btn btn-sm btn-ghost" title="Ubah status">
                      {task.status === "dibuka" ? "Tutup" : "Buka"}
                    </button>
                  </form>
                  <ConfirmForm
                    action={deleteTaskAction}
                    message={`Hapus tugas "${task.title}"?`}
                    label={<Trash2 size={13} />}
                    className="icon-btn h-8 w-8 text-danger ml-auto"
                  >
                    <input type="hidden" name="task_id" value={task.id} />
                  </ConfirmForm>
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
                ? "Tambahkan tugas untuk salah satu mata kuliah Anda."
                : "Anda belum memiliki mata kuliah yang diampu."
            }
          />
        </div>
      )}
    </div>
  );
}
