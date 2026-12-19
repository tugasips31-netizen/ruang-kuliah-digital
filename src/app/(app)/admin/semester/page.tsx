import type { Metadata } from "next";
import {
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getActiveSemester, getSemesters, listCourses, type Semester } from "@/lib/data";
import {
  activateSemesterAction,
  createSemesterAction,
  deleteSemesterAction,
  updateSemesterAction,
} from "@/lib/actions/courses";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Semester" };

type Search = Promise<{ error?: string }>;

function SemesterFields({ semester }: { semester?: Semester }) {
  return (
    <>
      <div>
        <label className="label">Nama semester</label>
        <input
          name="name"
          defaultValue={semester?.name ?? ""}
          className="field"
          placeholder="Contoh: Ganjil 2025/2026"
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Tanggal mulai</label>
          <input name="start_date" type="date" defaultValue={semester?.start_date ?? ""} className="field" />
        </div>
        <div>
          <label className="label">Tanggal selesai</label>
          <input name="end_date" type="date" defaultValue={semester?.end_date ?? ""} className="field" />
        </div>
      </div>
    </>
  );
}

export default async function AdminSemesterPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const semesters = await getSemesters();
  const active = await getActiveSemester();
  const allCourses = await listCourses();
  const coursesBySemester = new Map<string, number>();
  for (const c of allCourses) { const sid = (c as any).semester_id as string | null; if (sid) coursesBySemester.set(sid, (coursesBySemester.get(sid) ?? 0) + 1); }

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Administrasi"
        title="Semester"
        description="Atur semester akademik dan tentukan semester aktif yang digunakan di seluruh aplikasi."
        actions={
          <ModalForm
            title="Tambah semester"
            action={createSemesterAction}
            trigger={<><Plus size={15} /> Tambah semester</>}
          >
            <SemesterFields />
          </ModalForm>
        }
      />

      {sp.error ? <Alert tone="danger">{decodeURIComponent(sp.error)}</Alert> : null}

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-success-soft text-success">
          <CheckCircle2 size={18} />
        </span>
        <div>
          <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">Semester aktif</p>
          <p className="text-sm font-semibold text-ink">{active?.name ?? "Belum ditentukan"}</p>
        </div>
        {active ? (
          <p className="ml-auto text-xs text-muted">
            {active.start_date ? formatDate(active.start_date) : "Tanpa tanggal mulai"} –{" "}
            {active.end_date ? formatDate(active.end_date) : "tanpa tanggal selesai"}
          </p>
        ) : null}
      </div>

      {semesters.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {semesters.map((semester) => {
            const courseCount = (coursesBySemester.get(semester.id) ?? 0);
            return (
              <div key={semester.id} className="card flex flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-primary-soft text-primary">
                      <CalendarClock size={18} />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-ink">{semester.name}</h2>
                        {semester.is_active ? <Badge tone="success">Aktif</Badge> : <Badge>Arsip</Badge>}
                      </div>
                      <p className="mt-1 text-[0.7rem] text-muted">
                        {semester.start_date ? formatDate(semester.start_date) : "Tanggal mulai belum diisi"} –{" "}
                        {semester.end_date ? formatDate(semester.end_date) : "tanggal selesai belum diisi"}
                      </p>
                      <p className="mt-0.5 text-[0.68rem] text-muted">{courseCount} mata kuliah</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  {!semester.is_active ? (
                    <form action={activateSemesterAction}>
                      <input type="hidden" name="semester_id" value={semester.id} />
                      <button className="btn btn-sm btn-primary">
                        <Power size={13} /> Aktifkan
                      </button>
                    </form>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[0.7rem] font-medium text-success">
                      <CheckCircle2 size={13} /> Sedang digunakan
                    </span>
                  )}
                  <ModalForm
                    title="Ubah semester"
                    action={updateSemesterAction}
                    trigger={<><Pencil size={13} /> Ubah</>}
                    triggerClassName="btn btn-sm btn-outline"
                  >
                    <input type="hidden" name="semester_id" value={semester.id} />
                    <SemesterFields semester={semester} />
                  </ModalForm>
                  {!semester.is_active ? (
                    <ConfirmForm
                      action={deleteSemesterAction}
                      message={
                        courseCount > 0
                          ? `Semester "${semester.name}" masih memiliki ${courseCount} mata kuliah dan tidak dapat dihapus.`
                          : `Hapus semester "${semester.name}"?`
                      }
                      label={<Trash2 size={13} />}
                      className="btn btn-sm btn-danger-soft ml-auto"
                    >
                      <input type="hidden" name="semester_id" value={semester.id} />
                    </ConfirmForm>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={CalendarClock}
            title="Belum ada semester"
            description="Tambahkan semester akademik untuk mulai mengelompokkan mata kuliah."
          />
        </div>
      )}
    </div>
  );
}
