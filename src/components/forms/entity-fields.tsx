import { DAYS } from "@/lib/utils";
import type { AnnouncementRow, PresentationRow, TaskRow } from "@/lib/data";

export function TaskFields({ task }: { task?: TaskRow }) {
  return (
    <>
      <div>
        <label className="label">Judul tugas</label>
        <input name="title" defaultValue={task?.title ?? ""} className="field" required />
      </div>
      <div>
        <label className="label">Deskripsi</label>
        <textarea name="description" defaultValue={task?.description ?? ""} className="field" rows={3} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Tanggal diberikan</label>
          <input name="given_date" type="date" defaultValue={task?.given_date ?? ""} className="field" />
        </div>
        <div>
          <label className="label">Tenggat</label>
          <input name="due_date" type="date" defaultValue={task?.due_date ?? ""} className="field" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Status</label>
          <select name="status" defaultValue={task?.status ?? "dibuka"} className="field">
            <option value="dibuka">Dibuka</option>
            <option value="ditutup">Ditutup</option>
            <option value="selesai">Selesai</option>
          </select>
        </div>
        <div>
          <label className="label">Lampiran (opsional)</label>
          <input type="file" name="attachment" className="field py-2 text-xs" />
        </div>
      </div>
      {task?.attachment_id ? (
        <p className="text-[0.68rem] text-muted">Lampiran saat ini: {task.attachment_name}</p>
      ) : null}
    </>
  );
}

export function PresentationFields({ presentation }: { presentation?: PresentationRow }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Nama kelompok</label>
          <input name="group_name" defaultValue={presentation?.group_name ?? ""} className="field" />
        </div>
        <div>
          <label className="label">Pertemuan ke</label>
          <input name="meeting_no" type="number" min={1} defaultValue={presentation?.meeting_no ?? ""} className="field" />
        </div>
      </div>
      <div>
        <label className="label">Judul presentasi</label>
        <input name="title" defaultValue={presentation?.title ?? ""} className="field" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Tanggal</label>
          <input name="date" type="date" defaultValue={presentation?.date ?? ""} className="field" />
        </div>
        <div>
          <label className="label">Status</label>
          <select name="status" defaultValue={presentation?.status ?? "direncanakan"} className="field">
            <option value="direncanakan">Direncanakan</option>
            <option value="berlangsung">Berlangsung</option>
            <option value="selesai">Selesai</option>
          </select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Pemateri</label>
          <input name="presenters" defaultValue={presentation?.presenters ?? ""} className="field" />
        </div>
        <div>
          <label className="label">Moderator</label>
          <input name="moderator" defaultValue={presentation?.moderator ?? ""} className="field" />
        </div>
      </div>
      <div>
        <label className="label">Anggota kelompok</label>
        <input name="members" defaultValue={presentation?.members ?? ""} className="field" />
      </div>
      <div>
        <label className="label">Catatan pelaksanaan</label>
        <textarea name="execution_notes" defaultValue={presentation?.execution_notes ?? ""} className="field" rows={3} />
      </div>
    </>
  );
}

export function AnnouncementFields({ announcement }: { announcement?: AnnouncementRow }) {
  return (
    <>
      <div>
        <label className="label">Judul pengumuman</label>
        <input name="title" defaultValue={announcement?.title ?? ""} className="field" required />
      </div>
      <div>
        <label className="label">Isi pengumuman</label>
        <textarea name="content" defaultValue={announcement?.content ?? ""} className="field" rows={5} required />
      </div>
      <div>
        <label className="label">Prioritas</label>
        <select name="priority" defaultValue={announcement?.priority ?? "normal"} className="field">
          <option value="normal">Normal</option>
          <option value="penting">Penting</option>
        </select>
      </div>
    </>
  );
}

export function CourseSelectField({
  courses,
  defaultValue,
}: {
  courses: Array<{ id: string; name: string; code: string | null }>;
  defaultValue?: string;
}) {
  return (
    <div>
      <label className="label">Mata kuliah</label>
      <select name="course_id" defaultValue={defaultValue ?? ""} className="field" required>
        <option value="" disabled>
          Pilih mata kuliah
        </option>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.name}
            {course.code ? ` (${course.code})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DaySelect({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <select name="day" defaultValue={defaultValue ?? ""} className="field">
      <option value="">Belum diatur</option>
      {DAYS.map((day) => (
        <option key={day} value={day}>
          {day}
        </option>
      ))}
    </select>
  );
}
