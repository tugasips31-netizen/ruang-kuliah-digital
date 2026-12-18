"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notify";
import { nowIso, sb } from "@/lib/db";
import { actionError, actionOk } from "@/lib/action-utils";
import type { ActionState } from "@/lib/action-state";

export async function markAllReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllNotificationsRead(user.id);
  revalidatePath("/", "layout");
}

export async function markReadAction(notificationId: string): Promise<void> {
  const user = await requireUser();
  await markNotificationRead(user.id, notificationId);
  revalidatePath("/", "layout");
}


export async function saveNotificationPreferencesAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const row = {
    user_id: user.id,
    push_enabled: formData.get("push_enabled") === "on",
    task_reminders: formData.get("task_reminders") === "on",
    announcements: formData.get("announcements") === "on",
    schedule_changes: formData.get("schedule_changes") === "on",
    attendance_reminders: formData.get("attendance_reminders") === "on",
    recovery_alerts: formData.get("recovery_alerts") === "on",
    updated_at: nowIso(),
  };
  const { error } = await sb().from("notification_preferences").upsert(row, { onConflict: "user_id" });
  if (error) return actionError("Pengaturan notifikasi belum bisa disimpan. Pastikan migration SQL sudah dijalankan.");
  revalidatePath("/", "layout");
  return actionOk("Pengaturan notifikasi disimpan.");
}
