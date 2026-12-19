import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Presentation,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listCourses, listPresentations, type PresentationRow } from "@/lib/data";
import {
  createPresentationAction,
  deletePresentationAction,
  setPresentationStatusAction,
  updatePresentationAction,
} from "@/lib/actions/presentations";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import {
  Badge,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import { CourseSelectField, PresentationFields } from "@/components/forms/entity-fields";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Presentasi" };

type Search = Promise<{ course?: string }>;

function statusTone(status: PresentationRow["status"]) {
  if (status === "selesai") return "success" as const;
  if (status === "berlangsung") return "warning" as const;
  return "neutral" as const;
}

export default async function AdminPresentationsPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const courseId = typeof sp.course === "string" ? sp.course : undefined;
  const courses = await listCourses();
  const presentations = await listPresentations({ courseId });
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Perkuliahan"
        title="Presentasi"
        description="Kelola jadwal presentasi seluruh mata kuliah beserta kelompok, pemateri, dan moderator."
        actions={
          <ModalForm
            title="Tambah presentasi"
            action={createPresentationAction}
            trigger={<><Plus size={15} /> Tambah presentasi</>}
            wide
          >
            <CourseSelectField courses={courses} defaultValue={courseId} />
            <PresentationFields />
          </ModalForm>
        }
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {presentations.length} sesi presentasi
          {courseId ? ` pada ${courseMap.get(courseId)?.name ?? "mata kuliah terpilih"}` : " di semua mata kuliah"}.
        </p>
        <form action="/admin/presentasi" className="flex items-center gap-2">
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <button className="btn btn-outline btn-sm">Filter</button>
        </form>
      </div>

      {presentations.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {presentations.map((item) => (
            <div key={item.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.title || item.group_name || "Sesi presentasi"}
                  </p>
                  <p className="mt-0.5 truncate text-[0.7rem] text-muted">
                    {item.course_name}
                    {item.group_name ? ` · Kelompok ${item.group_name}` : ""}
                  </p>
                </div>
                <Badge tone={statusTone(item.status)}>{item.status}</Badge>
              </div>

              <div className="mt-3 space-y-1.5 text-[0.72rem] text-muted">
                <p>Tanggal: {item.date ? formatDate(item.date, { long: true }) : "Menyusul"}</p>
                {item.meeting_no ? <p>Pertemuan ke-{item.meeting_no}</p> : null}
                {item.presenters ? <p>Pemateri: <span className="text-ink">{item.presenters}</span></p> : null}
                {item.moderator ? <p>Moderator: <span className="text-ink">{item.moderator}</span></p> : null}
                {item.members ? <p>Anggota: <span className="text-ink">{item.members}</span></p> : null}
                {item.execution_notes ? (
                  <p className="leading-relaxed text-ink">Catatan: {item.execution_notes}</p>
                ) : null}
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <Link href={`/kelas/${item.course_id}?tab=presentasi`} className="btn btn-sm btn-ghost">
                  Ruang <ArrowUpRight size={12} />
                </Link>
                <ModalForm
                  title="Ubah presentasi"
                  action={updatePresentationAction}
                  trigger={<Pencil size={13} />}
                  triggerClassName="icon-btn h-8 w-8"
                  wide
                >
                  <input type="hidden" name="presentation_id" value={item.id} />
                  {courseMap.get(item.course_id) ? (
                    <p className="text-xs text-muted">
                      Mata kuliah:{" "}
                      <span className="font-medium text-ink">{courseMap.get(item.course_id)?.name}</span>
                    </p>
                  ) : null}
                  <PresentationFields presentation={item} />
                </ModalForm>
                <form action={setPresentationStatusAction}>
                  <input type="hidden" name="presentation_id" value={item.id} />
                  <input type="hidden" name="status" value={item.status === "selesai" ? "direncanakan" : "selesai"} />
                  <button className="btn btn-sm btn-ghost">
                    {item.status === "selesai" ? "Buka lagi" : "Tandai selesai"}
                  </button>
                </form>
                <ConfirmForm
                  action={deletePresentationAction}
                  message="Hapus jadwal presentasi ini?"
                  label={<Trash2 size={13} />}
                  className="icon-btn h-8 w-8 text-danger ml-auto"
                >
                  <input type="hidden" name="presentation_id" value={item.id} />
                </ConfirmForm>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Presentation}
            title="Belum ada presentasi"
            description="Tambahkan jadwal presentasi kelompok untuk mulai mengaturnya."
          />
        </div>
      )}
    </div>
  );
}
