import "server-only";

import { must, newId, nowIso, sb } from "@/lib/db";

export type PjHistoryRow = {
  id: string;
  course_id: string;
  user_id: string;
  pj_name: string | null;
  course_name: string | null;
  assigned_by: string | null;
  ended_by: string | null;
  started_at: string;
  ended_at: string | null;
  created_at: string;
};

/**
 * Closes the currently open history row(s) of a course. History is append-only:
 * rows are never deleted, so the assignment trail stays intact even after a PJ
 * account or course is removed later.
 */
export async function closePjHistoryForCourse(
  courseId: string,
  endedBy?: string | null,
) {
  must(
    await sb()
      .from("pj_assignment_history")
      .update({ ended_at: nowIso(), ended_by: endedBy ?? null })
      .eq("course_id", courseId)
      .is("ended_at", null),
    "close pj history course",
  );
}

/** Closes every open history row for one user (used when the account is removed). */
export async function closePjHistoryForUser(userId: string, endedBy?: string | null) {
  must(
    await sb()
      .from("pj_assignment_history")
      .update({ ended_at: nowIso(), ended_by: endedBy ?? null })
      .eq("user_id", userId)
      .is("ended_at", null),
    "close pj history user",
  );
}

/**
 * Makes `userId` the active PJ of `courseId` and records it in history. If the
 * course already has the same open assignment nothing is written, so saving an
 * unchanged course/account does not create duplicate history rows.
 */
export async function recordPjAssignment(
  courseId: string,
  userId: string,
  assignedBy?: string | null,
) {
  const { data: open } = await sb()
    .from("pj_assignment_history")
    .select("user_id")
    .eq("course_id", courseId)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open?.user_id === userId) return;

  await closePjHistoryForCourse(courseId, assignedBy ?? null);

  const [{ data: pj }, { data: course }] = await Promise.all([
    sb().from("users").select("full_name").eq("id", userId).maybeSingle(),
    sb().from("courses").select("name").eq("id", courseId).maybeSingle(),
  ]);
  const now = nowIso();
  must(
    await sb().from("pj_assignment_history").insert({
      id: newId(),
      course_id: courseId,
      user_id: userId,
      pj_name: pj?.full_name ?? null,
      course_name: course?.name ?? null,
      assigned_by: assignedBy ?? null,
      ended_by: null,
      started_at: now,
      ended_at: null,
      created_at: now,
    }),
    "insert pj history",
  );
}

export async function listPjHistory(courseId: string): Promise<PjHistoryRow[]> {
  const { data } = await sb()
    .from("pj_assignment_history")
    .select("*")
    .eq("course_id", courseId)
    .order("started_at", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as PjHistoryRow[];
}
