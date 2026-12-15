import "server-only";

import { after } from "next/server";
import { newId, nowIso, sb } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

type NotificationPayload = {
  title: string;
  message?: string | null;
  type?: string;
  link?: string | null;
  /** Set to false to store an in-app notification without sending a push. */
  push?: boolean;
};

export async function logActivity(
  userId: string | null,
  action: string,
  entity?: string | null,
  entityId?: string | null,
  description?: string | null,
) {
  await sb().from("activity_logs").insert({
    id: newId(),
    user_id: userId,
    action,
    entity: entity ?? null,
    entity_id: entityId ?? null,
    description: description ?? null,
    created_at: nowIso(),
  });
}

export async function createNotifications(
  userIds: string[],
  payload: NotificationPayload,
) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  const ts = nowIso();
  const rows = unique.map((userId) => ({
    id: newId(),
    user_id: userId,
    title: payload.title,
    message: payload.message ?? null,
    type: payload.type ?? "info",
    link: payload.link ?? null,
    is_read: false,
    created_at: ts,
  }));
  await sb().from("notifications").insert(rows);

  if (payload.push === false) return;

  const message = {
    title: payload.title,
    body: payload.message ?? null,
    url: payload.link ?? null,
    tag: payload.type ?? "info",
  };
  after(async () => {
    await sendPushToUsers(unique, message);
  });
}

export async function notifyCourse(
  courseId: string,
  payload: NotificationPayload & { includeAdmins?: boolean },
) {
  const userIds = new Set<string>();
  const { data: pj } = await sb().from("pj_assignments").select("user_id").eq("course_id", courseId);
  for (const row of (pj ?? []) as Array<{ user_id: string }>) userIds.add(row.user_id);

  const { data: students } = await sb()
    .from("course_students")
    .select("student:students(user_id)")
    .eq("course_id", courseId);
  for (const row of (students ?? []) as Array<{ student: { user_id: string | null } | { user_id: string | null }[] | null }>) {
    const s = Array.isArray(row.student) ? row.student[0] : row.student;
    if (s?.user_id) userIds.add(s.user_id);
  }

  if (payload.includeAdmins) {
    const { data: admins } = await sb().from("users").select("id").eq("role", "admin").eq("is_active", true);
    for (const a of (admins ?? []) as Array<{ id: string }>) userIds.add(a.id);
  }

  await createNotifications([...userIds], payload);
}

export async function notifyAdmins(payload: NotificationPayload) {
  const { data } = await sb().from("users").select("id").eq("role", "admin").eq("is_active", true);
  await createNotifications(((data ?? []) as Array<{ id: string }>).map((r) => r.id), payload);
}

export async function notifyUser(userId: string, payload: NotificationPayload) {
  await createNotifications([userId], payload);
}

export async function markNotificationRead(userId: string, id: string) {
  await sb().from("notifications").update({ is_read: true }).eq("id", id).eq("user_id", userId);
}

export async function markAllNotificationsRead(userId: string) {
  await sb().from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
}

export async function notifyAllUsers(payload: NotificationPayload) {
  const { data } = await sb().from("users").select("id").eq("is_active", true);
  await createNotifications(((data ?? []) as Array<{ id: string }>).map((r) => r.id), payload);
}
