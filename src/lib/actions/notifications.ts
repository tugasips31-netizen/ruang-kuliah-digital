"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notify";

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
