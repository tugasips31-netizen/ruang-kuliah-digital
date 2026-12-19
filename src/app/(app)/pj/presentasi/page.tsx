import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Pencil, Plus, Presentation, Trash2 } from "lucide-react";
import { requirePj } from "@/lib/auth";
import { getPjCourses, listPresentations, type PresentationRow } from "@/lib/data";
import {
  createPresentationAction,
  deletePresentationAction,
  setPresentationStatusAction,
  updatePresentationAction,
} from "@/lib/actions/presentations";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { CourseSelectField, PresentationFields } from "@/components/forms/entity-fields";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Presentasi" };

type Search = Promise<{ course?: string; status?: string }>;

function statusTone(status: PresentationRow["status"]) {
  if (status === "selesai") return "success" as const;
  if (status === "berlangsung") return "warning" as const;
  return "neutral" as const;
}

export default async function PjPresentationsPage({ searchParams }: { searchParams: Search }) {
  const user = await requirePj();
  const sp = await searchParams;
  const courses = await getPjCourses(user.id);
  const courseIds = new Set(courses.map((course) => course.id));
  const courseId = typeof sp.course === "string" && courseIds.has(sp.course) ? sp.course : undefined;
  const status =
    sp.status === "direncanakan" || sp.status === "berlangsung" || sp.status === "selesai"
      ? sp.status
      : undefined;

  const presentations = ((await listPresentations({ courseId })) as any[]).filter((item: any) => courseIds.has(item.course_id) && (!status || item.status === status),
  );
  const courseMap = new Map(courses.map((course) => [course.id, course]));

  return (
    <div className="space-y-5">
      <PageHeader scene="pj"
        eyebrow="Perkuliahan"
        title="Presentasi"
        description="Atur jadwal presentasi, pemateri, moderator, dan catatan pelaksanaan untuk mata kuliah Anda."
        actions={
          courses.length ? (
            <ModalForm
              title="Tambah presentasi"
              action={createPresentationAction}
              trigger={<><Plus size={15} /> Tambah presentasi</>}
              wide
            >
              <CourseSelectField courses={courses} defaultValue={courseId} />
              <PresentationFields />
            </ModalForm>
          ) : undefined
        }
      />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {presentations.length} sesi presentasi
          {courseId ? ` pada ${courseMap.get(courseId)?.name ?? "mata kuliah terpilih"}` : " di mata kuliah Anda"}.
        </p>
        <form action="/pj/presentasi" className="flex flex-wrap items-center gap-2">
          <select name="course" defaultValue={courseId ?? ""} className="field py-2 text-xs">
            <option value="">Semua mata kuliah saya</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
          <select name="status" defaultValue={status ?? ""} className="field py-2 text-xs">
            <option value="">Semua status</option>
            <option value="direncanakan">Direncanakan</option>
            <option value="berlangsung">Berlangsung</option>
            <option value="selesai">Selesai</option>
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
            description={
              courses.length
                ? "Tambahkan jadwal presentasi kelompok untuk salah satu mata kuliah Anda."
                : "Anda belum memiliki mata kuliah yang diampu."
            }
          />
        </div>
      )}
    </div>
  );
}
