import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getActiveSemester, getSemesters, listCourseStudents, listCourses, listPjUsers, listStudents, type Course } from "@/lib/data";
import { createCourseAction, deleteCourseAction, updateCourseAction } from "@/lib/actions/courses";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import { Badge, EmptyState, PageHeader, ProgressBar, SearchForm } from "@/components/ui/primitives";
import { DAYS, scheduleLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "Mata Kuliah" };
type Search = Promise<{ q?: string; semester?: string }>;

function CourseFields({ course, semesters, pjUsers, students, enrolled, activeSemesterId }: { course?: Course; semesters: Awaited<ReturnType<typeof getSemesters>>; pjUsers: Awaited<ReturnType<typeof listPjUsers>>; students: any[]; enrolled: string[]; activeSemesterId?: string; }) {
  return (<>
    <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
      <div><label className="label">Nama mata kuliah</label><input name="name" defaultValue={course?.name ?? ""} className="field" required /></div>
      <div><label className="label">Kode</label><input name="code" defaultValue={course?.code ?? ""} className="field" /></div>
    </div>
    <div><label className="label">Dosen pengampu</label><input name="lecturer" defaultValue={course?.lecturer ?? ""} className="field" /></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="label">Semester</label>
        <select name="semester_id" defaultValue={course?.semester_id ?? activeSemesterId ?? ""} className="field">
          <option value="">Tanpa semester</option>
          {semesters.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}{semester.is_active ? " (aktif)" : ""}</option>)}
        </select>
      </div>
      <div><label className="label">SKS</label><input name="sks" type="number" min={0} defaultValue={(course as any)?.sks ?? ""} className="field" /></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <div><label className="label">Hari</label><select name="schedule_day" defaultValue={(course as any)?.day_of_week ?? ""} className="field"><option value="">Pilih hari</option>{DAYS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
      <div><label className="label">Mulai</label><input name="schedule_time" type="time" defaultValue={(course as any)?.start_time ?? ""} className="field" /></div>
      <div><label className="label">Selesai</label><input name="schedule_end_time" type="time" defaultValue={(course as any)?.end_time ?? ""} className="field" /></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="label">Ruangan</label><input name="room" defaultValue={course?.room ?? ""} className="field" /></div>
      <div><label className="label">PJ (opsional)</label>
        <select name="pj_user_id" defaultValue={course?.pj_user_id ?? ""} className="field"><option value="">Belum ditetapkan</option>{pjUsers.map((pj) => <option key={pj.id} value={pj.id}>{pj.full_name}</option>)}</select>
      </div>
    </div>
    <div><label className="label">Catatan</label><textarea name="notes" defaultValue={(course as any)?.notes ?? ""} className="field min-h-24" /></div>
    <div><label className="label">Mahasiswa terdaftar</label>
      <div className="max-h-44 space-y-2 overflow-auto rounded-[14px] border border-border/80 bg-white p-3">
        {students.length ? students.map((student: any) => (
          <label key={student.id} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" name="student_ids" value={student.id} defaultChecked={enrolled.includes(student.id)} className="accent-brand" />{student.name}</label>
        )) : <p className="text-xs text-muted">Belum ada mahasiswa.</p>}
      </div>
    </div>
  </>);
}

export default async function AdminCoursesPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const activeSemester = await getActiveSemester();
  const [semesters, pjUsers, students, courses] = await Promise.all([
    getSemesters(),
    listPjUsers(),
    listStudents(),
    listCourses({ search: typeof sp.q === "string" ? sp.q : undefined, semesterId: typeof sp.semester === "string" ? sp.semester : undefined }),
  ]);
  const enrolledMap = new Map<string, string[]>();
  for (const course of courses) {
    const enrolled = await listCourseStudents(course.id);
    enrolledMap.set(course.id, enrolled.map((st) => st.id));
  }
  return (
    <div className="space-y-5">
      <PageHeader scene="admin" eyebrow="Administrasi" title="Mata Kuliah" description="Kelola mata kuliah, jadwal, PJ, dan mahasiswa terdaftar." actions={
        <ModalForm action={createCourseAction} title="Tambah mata kuliah" description="Isi detail mata kuliah baru." submitLabel="Simpan" trigger={<button type="button" className="btn-primary"><Plus className="h-4 w-4" />Tambah</button>}>
          <CourseFields semesters={semesters} pjUsers={pjUsers} students={students as any[]} enrolled={[]} activeSemesterId={activeSemester?.id} />
        </ModalForm>
      } />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SearchForm action="/admin/mata-kuliah" placeholder="Cari mata kuliah..." defaultValue={typeof sp.q === "string" ? sp.q : ""} />
        <form className="flex items-center gap-2">
          <select name="semester" defaultValue={typeof sp.semester === "string" ? sp.semester : ""} className="field w-auto">
            <option value="">Semua semester</option>
            {semesters.map((sem) => <option key={sem.id} value={sem.id}>{sem.name}</option>)}
          </select>
          <button className="btn-secondary" type="submit">Filter</button>
        </form>
      </div>
      {courses.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {courses.map((course) => {
            const enrolled = enrolledMap.get(course.id) ?? [];
            const progress = (course as any).meeting_count ? Math.round(((course as any).done_meetings / (course as any).meeting_count) * 100) : 0;
            return (
              <div key={course.id} className="card-surface space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-lg font-semibold text-ink">{course.name}</p>
                      {course.code ? <Badge tone="neutral">{course.code}</Badge> : null}
                      {course.semester_name ? <Badge tone="primary">{course.semester_name}</Badge> : null}
                    </div>
                    <p className="mt-1 text-sm text-muted">{course.lecturer || "Dosen belum diisi"} ? {scheduleLabel((course as any).day_of_week, (course as any).start_time, (course as any).end_time)}{course.room ? ` ? ${course.room}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={"/kelas/" + course.id} className="btn-ghost" aria-label="Buka"><ArrowUpRight className="h-4 w-4" /></Link>
                    <ModalForm action={updateCourseAction} title="Edit mata kuliah" description="Perbarui detail mata kuliah." submitLabel="Simpan perubahan" trigger={<button type="button" className="btn-ghost" aria-label="Edit"><Pencil className="h-4 w-4" /></button>}>
                      <input type="hidden" name="id" value={course.id} />
                      <CourseFields course={course} semesters={semesters} pjUsers={pjUsers} students={students as any[]} enrolled={enrolled} activeSemesterId={activeSemester?.id} />
                    </ModalForm>
                    <ConfirmForm action={deleteCourseAction} message={"Hapus mata kuliah \"" + course.name + "\"?"} label="Hapus"><input type="hidden" name="id" value={course.id} />
                      <button type="button" className="btn-ghost text-danger-600" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </ConfirmForm>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-[14px] bg-brand-50/70 p-3"><p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">PJ</p><p className="mt-1 text-sm font-medium text-ink">{course.pj_name || "Belum ada"}</p></div>
                  <div className="rounded-[14px] bg-brand-50/70 p-3"><p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">Mahasiswa</p><p className="mt-1 text-sm font-medium text-ink">{course.student_count}</p></div>
                  <div className="rounded-[14px] bg-brand-50/70 p-3"><p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">Pertemuan</p><p className="mt-1 text-sm font-medium text-ink">{(course as any).done_meetings}/{(course as any).meeting_count}</p></div>
                </div>
                <div><div className="mb-1.5 flex items-center justify-between text-[0.72rem] text-muted"><span>Progress pertemuan</span><span>{progress}%</span></div><ProgressBar value={progress} /></div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={BookOpen} title="Belum ada mata kuliah" description="Tambah mata kuliah pertama untuk mulai mengatur perkuliahan." />
      )}
    </div>
  );
}
