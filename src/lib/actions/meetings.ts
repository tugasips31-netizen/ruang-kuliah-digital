"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { newId, nowIso, sb } from "@/lib/db";
import { getMeeting, canManageCourse } from "@/lib/data";
import {
  actionError,
  actionOk,
  field,
  friendlyDbError,
  intField,
  optionalField,
} from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { requireCourseManager } from "@/lib/actions/guards";
import { logActivity, notifyCourse } from "@/lib/notify";

function refresh(courseId: string) {
  revalidatePath("/", "layout");
  revalidatePath(`/kelas/${courseId}`);
}

export async function createMeetingAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const courseId = field(formData, "course_id", 60);
  const user = await requireCourseManager(courseId);
  const meetingNo = intField(formData, "meeting_no");
  const date = optionalField(formData, "date", 20);
  const topic = optionalField(formData, "topic", 200);
  const status = field(formData, "status", 20) || "terjadwal";
  if (!meetingNo || meetingNo < 1) return actionError("Nomor pertemuan tidak valid.");
  try {
    const { error } = await sb().from("meetings").insert({
      id: newId(), course_id: courseId, meeting_no: meetingNo, date, topic, status,
      created_at: nowIso(), updated_at: nowIso(),
    });
    if (error) throw error;
    await logActivity(user.id, "membuat_pertemuan", "meeting", courseId, `Pertemuan ${meetingNo}`);
    refresh(courseId);
    return actionOk("Pertemuan ditambahkan.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function updateMeetingAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meetingId = field(formData, "id", 60);
  const meeting = await getMeeting(meetingId);
  if (!meeting) return actionError("Pertemuan tidak ditemukan.");
  const user = await requireCourseManager(meeting.course_id);
  const meetingNo = intField(formData, "meeting_no");
  const date = optionalField(formData, "date", 20);
  const topic = optionalField(formData, "topic", 200);
  const status = field(formData, "status", 20) || "terjadwal";
  if (!meetingNo || meetingNo < 1) return actionError("Nomor pertemuan tidak valid.");
  try {
    const { error } = await sb().from("meetings").update({
      meeting_no: meetingNo, date, topic, status, updated_at: nowIso(),
    }).eq("id", meetingId);
    if (error) throw error;
    await logActivity(user.id, "mengubah_pertemuan", "meeting", meetingId, `Pertemuan ${meetingNo}`);
    refresh(meeting.course_id);
    return actionOk("Pertemuan diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function saveAttendanceAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meetingId = field(formData, "meeting_id", 60);
  const meeting = await getMeeting(meetingId);
  if (!meeting) return actionError("Pertemuan tidak ditemukan.");
  const user = await requireCourseManager(meeting.course_id);

  const { data: enrolled } = await sb().from("course_students").select("student_id").eq("course_id", meeting.course_id);
  const ids = ((enrolled ?? []) as Array<{ student_id: string }>).map((r) => r.student_id);

  const now = nowIso();
  const rows = ids.map((studentId) => {
    const raw = field(formData, `status_${studentId}`, 10) || "alfa";
    const status = ["hadir", "izin", "sakit", "alfa"].includes(raw) ? raw : "alfa";
    const note = optionalField(formData, `note_${studentId}`, 300);
    return { id: newId(), meeting_id: meetingId, student_id: studentId, status, note, updated_at: now };
  });

  // Replace attendance for this meeting (simpler and safe)
  const { error: delErr } = await sb().from("attendance").delete().eq("meeting_id", meetingId);
  if (delErr) return actionError(friendlyDbError(delErr));
  if (rows.length > 0) {
    const { error: insErr } = await sb().from("attendance").insert(rows);
    if (insErr) return actionError(friendlyDbError(insErr));
  }

  await logActivity(user.id, "menyimpan_absensi", "meeting", meetingId, `Pertemuan ${meeting.meeting_no}`);
  refresh(meeting.course_id);
  return actionOk("Absensi tersimpan.");
}

export async function saveMeetingNoteAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meetingId = field(formData, "meeting_id", 60);
  const meeting = await getMeeting(meetingId);
  if (!meeting) return actionError("Pertemuan tidak ditemukan.");
  const user = await requireCourseManager(meeting.course_id);
  const payload = {
    meeting_id: meetingId,
    materials: optionalField(formData, "materials", 5000),
    speaker: optionalField(formData, "speaker", 200),
    moderator: optionalField(formData, "moderator", 200),
    questioners: optionalField(formData, "questioners", 1000),
    responders: optionalField(formData, "responders", 1000),
    quiz_info: optionalField(formData, "quiz_info", 2000),
    notes: optionalField(formData, "notes", 5000),
    updated_by: user.id,
    updated_at: nowIso(),
  };
  const { data: existing } = await sb().from("meeting_notes").select("id").eq("meeting_id", meetingId).maybeSingle();
  const { error } = existing
    ? await sb().from("meeting_notes").update(payload).eq("meeting_id", meetingId)
    : await sb().from("meeting_notes").insert({ id: newId(), ...payload });
  if (error) return actionError(friendlyDbError(error));
  await logActivity(user.id, "menyimpan_catatan", "meeting", meetingId, `Pertemuan ${meeting.meeting_no}`);
  refresh(meeting.course_id);
  return actionOk("Catatan perkuliahan disimpan.");
}

export async function deleteMeetingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const meetingId = field(formData, "id", 60);
  const meeting = await getMeeting(meetingId);
  if (!meeting) return;
  if (!(await canManageCourse(user, meeting.course_id))) return;
  await sb().from("meetings").delete().eq("id", meetingId);
  await logActivity(user.id, "menghapus_pertemuan", "meeting", meetingId, `Pertemuan ${meeting.meeting_no}`);
  refresh(meeting.course_id);
  redirect(`/kelas/${meeting.course_id}?tab=pertemuan`);
}
