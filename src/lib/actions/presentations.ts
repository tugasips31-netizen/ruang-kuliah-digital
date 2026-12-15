"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCourse, getPresentation } from "@/lib/data";
import { newId, nowIso, sb } from "@/lib/db";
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

function readStatus(value: string) {
  return ["direncanakan", "berlangsung", "selesai"].includes(value) ? value : "direncanakan";
}

export async function createPresentationAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const courseId = field(formData, "course_id", 60);
  const user = await requireCourseManager(courseId);
  const course = await getCourse(courseId);
  if (!course) return actionError("Mata kuliah tidak ditemukan.");
  const title = optionalField(formData, "title", 200);
  const groupName = optionalField(formData, "group_name", 120);
  if (!title && !groupName) return actionError("Isi judul atau nama kelompok.");
  try {
    const id = newId();
    const now = nowIso();
    const { error } = await sb().from("presentations").insert({
      id, course_id: courseId,
      meeting_no: intField(formData, "meeting_no"),
      date: optionalField(formData, "date", 20),
      group_name: groupName, title,
      moderator: optionalField(formData, "moderator", 120),
      presenters: optionalField(formData, "presenters", 500),
      members: optionalField(formData, "members", 1000),
      status: readStatus(field(formData, "status", 20)),
      execution_notes: optionalField(formData, "execution_notes", 5000),
      created_by: user.id, created_at: now, updated_at: now,
    });
    if (error) throw error;
    await logActivity(user.id, "membuat_presentasi", "presentation", id, title ?? groupName ?? "Presentasi");
    await notifyCourse(courseId, {
      title: "Presentasi dijadwalkan",
      message: `${course.name}: ${title ?? groupName ?? "Presentasi kelompok"}`,
      type: "presentation",
      link: `/kelas/${courseId}?tab=presentasi`,
      includeAdmins: false,
    });
    refresh(courseId);
    return actionOk("Presentasi berhasil ditambahkan.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function updatePresentationAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id", 60);
  const existing = await getPresentation(id);
  if (!existing) return actionError("Presentasi tidak ditemukan.");
  const user = await requireCourseManager(existing.course_id);
  const title = optionalField(formData, "title", 200);
  const groupName = optionalField(formData, "group_name", 120);
  if (!title && !groupName) return actionError("Isi judul atau nama kelompok.");
  try {
    const { error } = await sb().from("presentations").update({
      meeting_no: intField(formData, "meeting_no"),
      date: optionalField(formData, "date", 20),
      group_name: groupName, title,
      moderator: optionalField(formData, "moderator", 120),
      presenters: optionalField(formData, "presenters", 500),
      members: optionalField(formData, "members", 1000),
      status: readStatus(field(formData, "status", 20)),
      execution_notes: optionalField(formData, "execution_notes", 5000),
      updated_at: nowIso(),
    }).eq("id", id);
    if (error) throw error;
    await logActivity(user.id, "mengubah_presentasi", "presentation", id, title ?? groupName ?? "Presentasi");
    refresh(existing.course_id);
    return actionOk("Presentasi diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function deletePresentationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const existing = await getPresentation(id);
  if (!existing) return;
  await requireCourseManager(existing.course_id);
  await sb().from("presentations").delete().eq("id", id);
  await logActivity(user.id, "menghapus_presentasi", "presentation", id, existing.title ?? "Presentasi");
  refresh(existing.course_id);
  redirect(`/kelas/${existing.course_id}?tab=presentasi`);
}

export async function setPresentationStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const status = readStatus(field(formData, "status", 20));
  const existing = await getPresentation(id);
  if (!existing) return;
  await requireCourseManager(existing.course_id);
  await sb().from("presentations").update({ status, updated_at: nowIso() }).eq("id", id);
  await logActivity(user.id, "mengubah_status_presentasi", "presentation", id, status);
  refresh(existing.course_id);
}
