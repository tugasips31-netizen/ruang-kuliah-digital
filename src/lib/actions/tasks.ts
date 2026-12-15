"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { newId, nowIso, sb } from "@/lib/db";
import { getCourse, getTask } from "@/lib/data";
import {
  actionError,
  actionOk,
  deleteStoredFile,
  field,
  friendlyDbError,
  optionalField,
  saveUploadedFile,
} from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { requireCourseManager } from "@/lib/actions/guards";
import { logActivity, notifyCourse } from "@/lib/notify";

function refresh(courseId: string) {
  revalidatePath("/", "layout");
  revalidatePath(`/kelas/${courseId}`);
}

export async function createTaskAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const courseId = field(formData, "course_id", 60);
  const user = await requireCourseManager(courseId);
  const course = await getCourse(courseId);
  if (!course) return actionError("Mata kuliah tidak ditemukan.");
  const title = field(formData, "title", 200);
  const description = optionalField(formData, "description", 5000);
  const givenDate = optionalField(formData, "given_date", 20);
  const dueDate = optionalField(formData, "due_date", 20);
  const status = field(formData, "status", 20) || "dibuka";
  if (!title) return actionError("Judul tugas wajib diisi.");
  try {
    const id = newId();
    const attachmentId = await saveUploadedFile(formData.get("attachment"), user.id);
    const now = nowIso();
    const { error } = await sb().from("tasks").insert({
      id, course_id: courseId, title, description,
      given_date: givenDate, due_date: dueDate, status,
      attachment_id: attachmentId, created_by: user.id, created_at: now, updated_at: now,
    });
    if (error) throw error;
    await logActivity(user.id, "membuat_tugas", "task", id, title);
    await notifyCourse(courseId, {
      title: "Tugas baru",
      message: `${course.name}: ${title}`,
      type: "task",
      link: `/kelas/${courseId}?tab=tugas`,
      includeAdmins: false,
    });
    refresh(courseId);
    return actionOk("Tugas berhasil dibuat.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function updateTaskAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id", 60);
  const existing = await getTask(id);
  if (!existing) return actionError("Tugas tidak ditemukan.");
  const user = await requireCourseManager(existing.course_id);
  const title = field(formData, "title", 200);
  const description = optionalField(formData, "description", 5000);
  const givenDate = optionalField(formData, "given_date", 20);
  const dueDate = optionalField(formData, "due_date", 20);
  const status = field(formData, "status", 20) || "dibuka";
  if (!title) return actionError("Judul tugas wajib diisi.");
  try {
    const newAttachment = await saveUploadedFile(formData.get("attachment"), user.id);
    const removeAttachment = formData.get("remove_attachment") === "on";
    let attachmentId = existing.attachment_id;
    if (newAttachment) {
      await deleteStoredFile(existing.attachment_id);
      attachmentId = newAttachment;
    } else if (removeAttachment) {
      await deleteStoredFile(existing.attachment_id);
      attachmentId = null;
    }
    const { error } = await sb().from("tasks").update({
      title, description, given_date: givenDate, due_date: dueDate, status,
      attachment_id: attachmentId, updated_at: nowIso(),
    }).eq("id", id);
    if (error) throw error;
    await logActivity(user.id, "mengubah_tugas", "task", id, title);
    await notifyCourse(existing.course_id, {
      title: "Tugas diperbarui",
      message: `${existing.course_name}: ${title}`,
      type: "task",
      link: `/kelas/${existing.course_id}?tab=tugas`,
      includeAdmins: false,
    });
    refresh(existing.course_id);
    return actionOk("Tugas diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const existing = await getTask(id);
  if (!existing) return;
  await requireCourseManager(existing.course_id);
  await deleteStoredFile(existing.attachment_id);
  await sb().from("tasks").delete().eq("id", id);
  await logActivity(user.id, "menghapus_tugas", "task", id, existing.title);
  refresh(existing.course_id);
  redirect(`/kelas/${existing.course_id}?tab=tugas`);
}

export async function toggleTaskStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const existing = await getTask(id);
  if (!existing) return;
  await requireCourseManager(existing.course_id);
  const next = existing.status === "selesai" ? "dibuka" : "selesai";
  await sb().from("tasks").update({ status: next, updated_at: nowIso() }).eq("id", id);
  await logActivity(user.id, "mengubah_status_tugas", "task", id, next);
  refresh(existing.course_id);
}
