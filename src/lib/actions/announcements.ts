"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { getCourse, getAnnouncement } from "@/lib/data";
import { newId, nowIso, sb } from "@/lib/db";
import {
  actionError,
  actionOk,
  field,
  friendlyDbError,
  optionalField,
} from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";
import { requireCourseManager } from "@/lib/actions/guards";
import { logActivity, notifyAllUsers, notifyCourse } from "@/lib/notify";

function refresh(courseId?: string | null) {
  revalidatePath("/", "layout");
  if (courseId) revalidatePath(`/kelas/${courseId}`);
}

async function authorize(courseId: string | null) {
  if (courseId) return requireCourseManager(courseId);
  return requireAdmin();
}

function readPriority(value: string) {
  return value === "penting" ? "penting" : "normal";
}

export async function createAnnouncementAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const courseId = optionalField(formData, "course_id", 60);
  await authorize(courseId);
  const title = field(formData, "title", 200);
  const content = field(formData, "content", 10000);
  const priority = readPriority(field(formData, "priority", 20));
  if (!title) return actionError("Judul pengumuman wajib diisi.");
  if (!content) return actionError("Isi pengumuman wajib diisi.");
  try {
    const id = newId();
    const now = nowIso();
    const { error } = await sb().from("announcements").insert({
      id,
      course_id: courseId,
      title,
      content,
      priority,
      created_by: user.id,
      created_at: now,
      updated_at: now,
    });
    if (error) throw error;
    await logActivity(user.id, "membuat_pengumuman", "announcement", id, title);
    if (courseId) {
      const course = await getCourse(courseId);
      await notifyCourse(courseId, {
        title: "Pengumuman baru",
        message: `${course?.name ?? "Mata kuliah"}: ${title}`,
        type: "announcement",
        link: `/kelas/${courseId}?tab=pengumuman`,
        includeAdmins: false,
      });
    } else {
      await notifyAllUsers({
        title: "Pengumuman umum",
        message: title,
        type: "announcement",
        link: "/mahasiswa/pengumuman",
      });
    }
    refresh(courseId);
    return actionOk("Pengumuman dipublikasikan.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function updateAnnouncementAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const existing = await getAnnouncement(id);
  if (!existing) return actionError("Pengumuman tidak ditemukan.");
  await authorize(existing.course_id);
  const title = field(formData, "title", 200);
  const content = field(formData, "content", 10000);
  const priority = readPriority(field(formData, "priority", 20));
  if (!title || !content) return actionError("Judul dan isi wajib diisi.");
  try {
    const { error } = await sb().from("announcements").update({
      title, content, priority, updated_at: nowIso(),
    }).eq("id", id);
    if (error) throw error;
    await logActivity(user.id, "mengubah_pengumuman", "announcement", id, title);
    refresh(existing.course_id);
    return actionOk("Pengumuman diperbarui.");
  } catch (error) {
    return actionError(friendlyDbError(error));
  }
}

export async function deleteAnnouncementAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = field(formData, "id", 60);
  const existing = await getAnnouncement(id);
  if (!existing) return;
  await authorize(existing.course_id);
  await sb().from("announcements").delete().eq("id", id);
  await logActivity(user.id, "menghapus_pengumuman", "announcement", id, existing.title);
  refresh(existing.course_id);
  redirect(existing.course_id ? `/kelas/${existing.course_id}?tab=pengumuman` : "/admin/pengumuman");
}
