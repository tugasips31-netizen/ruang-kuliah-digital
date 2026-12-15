import "server-only";

import { nowIso, sb } from "@/lib/db";
import { createNotifications } from "@/lib/notify";
import { jakartaNow } from "@/lib/utils";

const REPEAT_AFTER_MS = 3 * 86400000;

export type PjReportReminder = {
  meetingId: string;
  courseId: string;
  courseName: string;
  courseCode: string | null;
  meetingNo: number;
  meetingDate: string | null;
  pjUserId: string;
  pjName: string | null;
  missing: string[];
  detail: string;
  href: string;
};

function one<T>(arr: T[] | null | undefined): T | null {
  if (!arr) return null;
  return Array.isArray(arr) ? (arr[0] ?? null) : (arr as unknown as T);
}

async function buildReminders(): Promise<PjReportReminder[]> {
  const today = jakartaNow().date;
  const { data: meetings } = await sb()
    .from("meetings")
    .select("id, course_id, meeting_no, date, status, course:courses(name, code, pj_assignment:pj_assignments(user_id, user:users(full_name)))")
    .not("date", "is", null)
    .lte("date", today)
    .order("date", { ascending: false })
    .order("meeting_no", { ascending: false });

  const rows = (meetings ?? []) as Array<Record<string, unknown>>;
  if (rows.length === 0) return [];

  const meetingIds = rows.map((r) => r.id as string);
  const courseIds = [...new Set(rows.map((r) => r.course_id as string))];

  const [{ data: enrolls }, { data: attendance }, { data: notes }, { data: presentations }] = await Promise.all([
    sb().from("course_students").select("course_id, student_id").in("course_id", courseIds),
    sb().from("attendance").select("meeting_id, student_id").in("meeting_id", meetingIds),
    sb().from("meeting_notes").select("meeting_id, materials, notes").in("meeting_id", meetingIds),
    sb().from("presentations").select("id, course_id, meeting_no, title, date, status").in("course_id", courseIds),
  ]);

  const studentCount = new Map<string, number>();
  for (const e of (enrolls ?? []) as Array<{ course_id: string }>) studentCount.set(e.course_id, (studentCount.get(e.course_id) ?? 0) + 1);
  const attCount = new Map<string, number>();
  for (const a of (attendance ?? []) as Array<{ meeting_id: string }>) attCount.set(a.meeting_id, (attCount.get(a.meeting_id) ?? 0) + 1);
  const noteByMeeting = new Map<string, { materials: string | null; notes: string | null }>();
  for (const n of (notes ?? []) as Array<{ meeting_id: string; materials: string | null; notes: string | null }>) noteByMeeting.set(n.meeting_id, n);
  const presByCourseMeeting = new Map<string, { id: string; title: string | null; status: string }>();
  for (const p of (presentations ?? []) as Array<{ id: string; course_id: string; meeting_no: number | null; title: string | null; status: string }>) {
    if (p.meeting_no != null) presByCourseMeeting.set(`${p.course_id}:${p.meeting_no}`, { id: p.id, title: p.title, status: p.status });
  }

  const reminders: PjReportReminder[] = [];
  for (const r of rows) {
    const course = one(r.course as any) as { name?: string; code?: string | null; pj_assignment?: any } | null;
    const pa = one((course as any)?.pj_assignment) as { user_id?: string; user?: any } | null;
    const pjUser = one(pa?.user) as { full_name?: string } | null;
    const pjUserId = pa?.user_id as string | undefined;
    if (!pjUserId) continue;

    const courseId = r.course_id as string;
    const meetingId = r.id as string;
    const meetingNo = Number(r.meeting_no);
    const missing: string[] = [];
    const note = noteByMeeting.get(meetingId);
    const hasNote = Boolean(note && ((note.materials ?? "").trim() || (note.notes ?? "").trim()));
    const sc = studentCount.get(courseId) ?? 0;
    const ac = attCount.get(meetingId) ?? 0;
    if (sc === 0) missing.push("peserta kelas belum diatur");
    else if (ac < sc) missing.push(`absensi ${ac}/${sc} mahasiswa`);
    if (!hasNote) missing.push("catatan perkuliahan");
    const pres = presByCourseMeeting.get(`${courseId}:${meetingNo}`);
    if (pres && pres.status !== "selesai") missing.push(`presentasi "${pres.title ?? "tanpa judul"}" belum selesai`);
    if ((r.status as string) !== "selesai") missing.push("status pertemuan belum selesai");
    if (missing.length === 0) continue;

    const courseName = (course?.name as string) ?? "";
    reminders.push({
      meetingId, courseId, courseName, courseCode: (course?.code as string | null) ?? null,
      meetingNo, meetingDate: (r.date as string | null) ?? null,
      pjUserId, pjName: pjUser?.full_name ?? null,
      missing, detail: missing.join(", "),
      href: `/kelas/${courseId}?tab=pertemuan&meeting=${meetingId}`,
    });
  }
  return reminders;
}

export async function syncPjReportReminders(): Promise<PjReportReminder[]> {
  let reminders: PjReportReminder[] = [];
  try { reminders = await buildReminders(); } catch { return []; }
  const active = new Set(reminders.map((r) => `${r.pjUserId}::${r.meetingId}`));

  // prune reminders that are now complete
  const { data: existing } = await sb().from("pj_reminders").select("id, user_id, meeting_id, parts, sent_at");
  for (const row of (existing ?? []) as Array<{ id: string; user_id: string; meeting_id: string; parts: string; sent_at: string }>) {
    if (!active.has(`${row.user_id}::${row.meeting_id}`)) {
      await sb().from("pj_reminders").delete().eq("id", row.id);
    }
  }

  const byKey = new Map(((existing ?? []) as Array<{ user_id: string; meeting_id: string; parts: string; sent_at: string }>).map((r) => [`${r.user_id}::${r.meeting_id}`, r]));
  const now = Date.now();

  for (const reminder of reminders) {
    const key = `${reminder.pjUserId}::${reminder.meetingId}`;
    const prev = byKey.get(key);
    const changed = !prev || prev.parts !== reminder.detail;
    const due = !prev || now - new Date(prev.sent_at).getTime() >= REPEAT_AFTER_MS;
    if (changed || due) {
      await createNotifications([reminder.pjUserId], {
        title: `Laporan pertemuan ${reminder.meetingNo} belum lengkap`,
        message: `${reminder.courseName}: ${reminder.detail}.`,
        type: "warning",
        link: reminder.href,
      });
      await sb().from("pj_reminders").upsert({
        id: (prev as any)?.id ?? crypto.randomUUID(),
        user_id: reminder.pjUserId,
        meeting_id: reminder.meetingId,
        parts: reminder.detail,
        link: reminder.href,
        sent_at: nowIso(),
      }, { onConflict: "user_id,meeting_id" });
    }
  }
  return reminders;
}

export async function listPjReportReminders(userId: string): Promise<PjReportReminder[]> {
  const reminders = await buildReminders();
  return reminders.filter((r) => r.pjUserId === userId);
}


export async function getIncompleteReports() { return buildReminders(); }
export function groupIncompleteReports(items: PjReportReminder[]) {
  const map = new Map<string, { courseId: string; courseName: string; courseCode: string | null; pjName: string | null; items: PjReportReminder[] }>();
  for (const item of items) {
    const g = map.get(item.courseId) ?? { courseId: item.courseId, courseName: item.courseName, courseCode: item.courseCode, pjName: item.pjName, items: [] };
    g.items.push(item);
    map.set(item.courseId, g);
  }
  return [...map.values()].map((g) => ({
    ...g,
    course_id: g.courseId,
    course_name: g.courseName,
    meetings: g.items.map((item) => ({
      meeting_id: item.meetingId,
      meeting_no: item.meetingNo,
      meeting_date: item.meetingDate,
      missing: item.missing,
      link: item.href,
    })),
  }));
}

export async function syncPjReminders(userId?: string) {
  const items = await syncPjReportReminders();
  return userId ? items.filter((r) => r.pjUserId === userId) : items;
}
