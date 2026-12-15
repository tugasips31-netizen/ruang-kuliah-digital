"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { newId, nowIso, sb } from "@/lib/db";
import { getCourse } from "@/lib/data";
import {
  actionError,
  actionOk,
  field,
  friendlyDbError,
  intField,
  optionalField,
} from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { closePjHistoryForCourse, recordPjAssignment } from "@/lib/pj-history";
import { logActivity, notifyCourse } from "@/lib/notify";

function refresh(courseId?: string) {
  revalidatePath("/", "layout");
  if (courseId) revalidatePath(`/kelas/${courseId}`);
}

async function ensureMeetings(courseId: string, total: number) {
  const { count } = await sb().from("meetings").select("id", { count: "exact", head: true }).eq("course_id", courseId);
  const existing = count ?? 0;
  if (existing >= total) return;
  const now = nowIso();
  const rows = [];
  for (let index = existing + 1; index <= total; index += 1) {
    rows.push({ id: newId(), course_id: courseId, meeting_no: index, status: "terjadwal", created_at: now, updated_at: now });
  }
  if (rows.length > 0) {
    const { error } = await sb().from("meetings").insert(rows);
    if (error) throw error;
  }
}

function schedule(formData: FormData) {
  return {
    day: optionalField(formData, "day", 20),
    startTime: optionalField(formData, "start_time", 10),
    endTime: optionalField(formData, "end_time", 10),
    room: optionalField(formData, "room", 120),
    onlineLink: optionalField(formData, "online_link", 500),
  };
}

export async function createCourseAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireAdmin();
  const semesterId = field(formData, "semester_id", 60);
  const code = optionalField(formData, "code", 40);
  const name = field(formData, "name", 120);
  const lecturer = field(formData, "lecturer", 120);
  const totalMeetings = Math.min(60, Math.max(1, intField(formData, "total_meetings") ?? 16));
  const description = optionalField(formData, "description", 5000);
  const pjUserId = optionalField(formData, "pj_user_id", 60);
  const { day, startTime, endTime, room, onlineLink } = schedule(formData);
  if (!semesterId || !name || !lecturer) {
    return actionError("Semester, nama mata kuliah, dan dosen wajib diisi.");
  }
  try {
    const id = newId();
    const now = nowIso();
    const { error } = await sb().from("courses").insert({
      id, semester_id: semesterId, code, name, lecturer,
      day, start_time: startTime, end_time: endTime, room, online_link: onlineLink,
      total_meetings: totalMeetings, description, created_at: now, updated_at: now,
    });
    if (error) throw error;
    if (pjUserId) {
      const { error: pjErr } = await sb().from("pj_assignments").insert({ id: newId(), course_id: id, user_id: pjUserId, created_at: now });
      if (pjErr) throw pjErr;
      await recordPjAssignment(id, pjUserId, user.id);
    }
    await ensureMeetings(id, totalMeetings);
    await logActivity(user.id, "membuat_kelas", "course", id, name);
    refresh(id);
    return actionOk("Mata kuliah berhasil dibuat.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function updateCourseAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireAdmin();
  const id = field(formData, "id", 60);
  const semesterId = field(formData, "semester_id", 60);
  const code = optionalField(formData, "code", 40);
  const name = field(formData, "name", 120);
  const lecturer = field(formData, "lecturer", 120);
  const totalMeetings = Math.min(60, Math.max(1, intField(formData, "total_meetings") ?? 16));
  const description = optionalField(formData, "description", 5000);
  const pjUserId = optionalField(formData, "pj_user_id", 60);
  const { day, startTime, endTime, room, onlineLink } = schedule(formData);
  if (!id || !semesterId || !name || !lecturer) {
    return actionError("Data mata kuliah belum lengkap.");
  }
  try {
    const { error } = await sb().from("courses").update({
      semester_id: semesterId, code, name, lecturer,
      day, start_time: startTime, end_time: endTime, room, online_link: onlineLink,
      total_meetings: totalMeetings, description, updated_at: nowIso(),
    }).eq("id", id);
    if (error) throw error;

    // replace PJ assignment
    await sb().from("pj_assignments").delete().eq("course_id", id);
    if (pjUserId) {
      const { error: pjErr } = await sb().from("pj_assignments").insert({ id: newId(), course_id: id, user_id: pjUserId, created_at: nowIso() });
      if (pjErr) throw pjErr;
      await recordPjAssignment(id, pjUserId, user.id);
    } else {
      await closePjHistoryForCourse(id, user.id);
    }

    await ensureMeetings(id, totalMeetings);
    await logActivity(user.id, "mengubah_kelas", "course", id, name);
    await notifyCourse(id, {
      title: "Info mata kuliah diperbarui",
      message: `Informasi ${name} baru saja diperbarui.`,
      type: "course",
      link: `/kelas/${id}`,
      includeAdmins: false,
    });
    refresh(id);
    return actionOk("Mata kuliah diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function deleteCourseAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = field(formData, "id", 60);
  if (!id) return;
  const course = await getCourse(id);
  await closePjHistoryForCourse(id, user.id);
  await sb().from("courses").delete().eq("id", id);
  await logActivity(user.id, "menghapus_kelas", "course", id, course?.name ?? "Mata kuliah");
  refresh();
  redirect("/admin/mata-kuliah");
}

export async function updateCourseScheduleAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const courseId = field(formData, "course_id", 60);
  const { day, startTime, endTime, room, onlineLink } = schedule(formData);
  const course = await getCourse(courseId);
  if (!course) return actionError("Mata kuliah tidak ditemukan.");
  if (user.role !== "admin") {
    const { data: pj } = await sb().from("pj_assignments").select("id").eq("course_id", courseId).eq("user_id", user.id).maybeSingle();
    if (!pj) return actionError("Anda tidak berhak mengubah jadwal ini.");
  }
  const { error } = await sb().from("courses").update({
    day, start_time: startTime, end_time: endTime, room, online_link: onlineLink, updated_at: nowIso(),
  }).eq("id", courseId);
  if (error) return actionError(friendlyDbError(error));
  await logActivity(user.id, "mengubah_jadwal", "course", courseId, course.name);
  await notifyCourse(courseId, {
    title: "Jadwal diperbarui",
    message: `Jadwal ${course.name} diperbarui.`,
    type: "schedule",
    link: `/kelas/${courseId}`,
    includeAdmins: false,
  });
  refresh(courseId);
  return actionOk("Jadwal berhasil diperbarui.");
}

export async function createSemesterAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const name = field(formData, "name", 120);
  const startDate = optionalField(formData, "start_date", 20);
  const endDate = optionalField(formData, "end_date", 20);
  const isActive = formData.get("is_active") === "on";
  if (!name) return actionError("Nama semester wajib diisi.");
  try {
    const id = newId();
    if (isActive) await sb().from("semesters").update({ is_active: false }).eq("is_active", true);
    const { error } = await sb().from("semesters").insert({ id, name, start_date: startDate, end_date: endDate, is_active: isActive, created_at: nowIso() });
    if (error) throw error;
    await logActivity(user.id, "membuat_semester", "semester", id, name);
    refresh();
    return actionOk("Semester dibuat.");
  } catch (error) { return actionError(friendlyDbError(error)); }
}

export async function updateSemesterAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const id = field(formData, "id", 60);
  const name = field(formData, "name", 120);
  const startDate = optionalField(formData, "start_date", 20);
  const endDate = optionalField(formData, "end_date", 20);
  if (!id || !name) return actionError("Data semester belum lengkap.");
  const { error } = await sb().from("semesters").update({ name, start_date: startDate, end_date: endDate }).eq("id", id);
  if (error) return actionError(friendlyDbError(error));
  await logActivity(user.id, "mengubah_semester", "semester", id, name);
  refresh();
  return actionOk("Semester diperbarui.");
}

export async function activateSemesterAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = field(formData, "id", 60);
  if (!id) return;
  await sb().from("semesters").update({ is_active: false }).eq("is_active", true);
  await sb().from("semesters").update({ is_active: true }).eq("id", id);
  refresh();
}

export async function deleteSemesterAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = field(formData, "id", 60);
  if (!id) return;
  const { count } = await sb().from("courses").select("id", { count: "exact", head: true }).eq("semester_id", id);
  if ((count ?? 0) > 0) { redirect("/admin/semester?error=used"); }
  await sb().from("semesters").delete().eq("id", id);
  await logActivity(user.id, "menghapus_semester", "semester", id, null);
  refresh();
}
