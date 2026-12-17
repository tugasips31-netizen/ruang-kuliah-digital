"use client";

import { useState } from "react";
import { ActionForm, type StateAction } from "@/components/ui/form";

type StudentRef = { id: string; name: string };

export function AttendanceSheet({
  action,
  meetingId,
  students,
  existing,
}: {
  action: StateAction;
  meetingId: string;
  students: StudentRef[];
  existing: Record<string, { status: string; note: string | null }>;
}) {
  const [statuses, setStatuses] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      students.map((student) => [student.id, existing[student.id]?.status ?? "hadir"]),
    ),
  );
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      students.map((student) => [student.id, existing[student.id]?.note ?? ""]),
    ),
  );

  function setAll(status: string) {
    setStatuses(Object.fromEntries(students.map((student) => [student.id, status])));
  }

  return (
    <ActionForm action={action} submitLabel="Simpan absensi">
      <input type="hidden" name="meeting_id" value={meetingId} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.7rem] font-medium text-muted">Tandai semua:</span>
        {["hadir", "izin", "sakit", "alfa"].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setAll(status)}
            className="btn btn-sm btn-outline capitalize"
          >
            {status}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-10">No</th>
              <th>Mahasiswa</th>
              <th className="w-32">Status</th>
              <th className="w-64">Catatan</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, index) => (
              <tr key={student.id}>
                <td className="text-muted">{index + 1}</td>
                <td>
                  <p className="font-medium text-ink">{student.name}</p>
                </td>
                <td>
                  <select
                    name={`status_${student.id}`}
                    value={statuses[student.id] ?? "hadir"}
                    onChange={(event) =>
                      setStatuses((prev) => ({ ...prev, [student.id]: event.target.value }))
                    }
                    className="field py-1.5 text-xs"
                  >
                    <option value="hadir">Hadir</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                    <option value="alfa">Alfa</option>
                  </select>
                </td>
                <td>
                  <input
                    name={`note_${student.id}`}
                    value={notes[student.id] ?? ""}
                    onChange={(event) =>
                      setNotes((prev) => ({ ...prev, [student.id]: event.target.value }))
                    }
                    placeholder="Opsional"
                    className="field py-1.5 text-xs"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ActionForm>
  );
}

type CourseOption = { id: string; name: string; code: string | null };


export function UserAccountFields({
  courses,
  role: initialRole = "mahasiswa",
  fullName = "",
  nim = "",
  email = "",
  phone = "",
  courseIds = [],
  lockRole = false,
}: {
  courses: CourseOption[];
  role?: "admin" | "pj" | "mahasiswa";
  fullName?: string;
  nim?: string;
  email?: string;
  phone?: string;
  courseIds?: string[];
  lockRole?: boolean;
}) {
  const [role, setRole] = useState(initialRole);
  const needsCourses = role === "pj" || role === "mahasiswa";

  return (
    <>
      <div>
        <label className="label">Peran akun</label>
        {lockRole ? (
          <>
            <input type="hidden" name="role" value={role} />
            <input
              value={role === "admin" ? "Admin / Sekretaris" : role === "pj" ? "PJ Mata Kuliah" : "Mahasiswa"}
              readOnly
              className="field bg-surface-2/60"
            />
            <p className="mt-1 text-[0.65rem] text-muted">Peran tidak diubah dari sini agar data akademik tetap aman.</p>
          </>
        ) : (
          <select name="role" value={role} onChange={(event) => setRole(event.target.value as "admin" | "pj" | "mahasiswa")} className="field">
            <option value="mahasiswa">Mahasiswa</option>
            <option value="pj">PJ Mata Kuliah</option>
            <option value="admin">Admin / Sekretaris</option>
          </select>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Nama pengguna</label>
          <input name="full_name" defaultValue={fullName} className="field" required autoComplete="off" placeholder="Nama yang dipakai untuk masuk" />
        </div>
        <div>
          <label className="label">NIM (opsional)</label>
          <input name="nim" defaultValue={nim} className="field" autoComplete="off" placeholder="Boleh dikosongkan, isi nanti" />
          <p className="mt-1.5 text-[0.68rem] text-muted">Hanya admin yang dapat melihat dan mengubah NIM.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Email kontak (opsional)</label>
          <input name="email" type="email" defaultValue={email} className="field" autoComplete="off" placeholder="nama@contoh.com" />
        </div>
        <div>
          <label className="label">No. WhatsApp (opsional)</label>
          <input name="phone" defaultValue={phone} className="field" autoComplete="off" placeholder="08xxxxxxxxxx" />
        </div>
      </div>

      {needsCourses && (
        <div>
          <label className="label">{role === "pj" ? "Mata kuliah yang diampu" : "Mata kuliah yang diikuti"}</label>
          <div className="max-h-44 space-y-1 overflow-auto rounded-xl border border-line bg-surface p-2">
            {courses.length === 0 ? (
              <p className="px-2 py-2 text-xs text-muted">Belum ada mata kuliah.</p>
            ) : courses.map((course) => (
              <label key={course.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                <input type="checkbox" name="course_ids" value={course.id} defaultChecked={courseIds.includes(course.id)} className="h-4 w-4 rounded border-line text-primary" />
                <span className="min-w-0 truncate"><span className="font-medium text-ink">{course.name}</span>{course.code ? <span className="text-muted"> · {course.code}</span> : null}</span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[0.68rem] text-muted">{role === "pj" ? "PJ bisa ditautkan ke lebih dari satu mata kuliah." : "Pilih mata kuliah yang diikuti mahasiswa ini (bisa lebih dari satu)."}</p>
        </div>
      )}

      <p className="rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-[0.68rem] leading-relaxed text-muted">
        Kode akses akan dibuat otomatis. Kode hanya ditampilkan sekali setelah akun disimpan — salin dan kirim ke pemilik akun.
      </p>
    </>
  );
}
