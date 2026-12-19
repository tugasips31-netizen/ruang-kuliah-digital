import "server-only";

import { PENDING_NIM_PREFIX, sb } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { jakartaNow, type Role } from "@/lib/utils";

export type Semester = {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_active: number;
  created_at: string;
};

export type Course = {
  id: string;
  semester_id: string;
  code: string | null;
  name: string;
  lecturer: string;
  day: string | null;
  start_time: string | null;
  end_time: string | null;
  room: string | null;
  online_link: string | null;
  total_meetings: number;
  description: string | null;
  created_at: string;
  semester_name: string;
  pj_name: string | null;
  pj_user_id: string | null;
  student_count: number;
  finished_meetings: number;
  open_tasks: number;
};

export type StudentRow = {
  id: string;
  user_id: string | null;
  nim: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  angkatan: string | null;
  created_at: string;
  account_email: string | null;
  account_active: number | null;
  course_count?: number;
};

export type PjRow = {
  id: string;
  full_name: string;
  email: string;
  is_active: number;
  created_at: string;
  assigned_courses: string | null;
};

export type MeetingRow = {
  id: string;
  course_id: string;
  meeting_no: number;
  date: string | null;
  topic: string | null;
  status: "terjadwal" | "berlangsung" | "selesai";
  created_at: string;
  updated_at: string;
  has_notes: number;
  attendance_count: number;
  present_count: number;
};

export type AttendanceSummaryRow = {
  student_id: string;
  nim: string | null;
  name: string;
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
  sessions: number;
};

export type TaskRow = {
  id: string;
  course_id: string;
  course_name: string;
  course_code: string | null;
  title: string;
  description: string | null;
  given_date: string | null;
  due_date: string | null;
  status: "dibuka" | "ditutup" | "selesai";
  attachment_id: string | null;
  attachment_name: string | null;
  attachment_size: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type PresentationRow = {
  id: string;
  course_id: string;
  course_name: string;
  meeting_no: number | null;
  date: string | null;
  group_name: string | null;
  title: string | null;
  moderator: string | null;
  presenters: string | null;
  members: string | null;
  status: "direncanakan" | "berlangsung" | "selesai";
  execution_notes: string | null;
  created_at: string;
  updated_at: string;
};

export type AnnouncementRow = {
  id: string;
  course_id: string | null;
  course_name: string | null;
  title: string;
  content: string;
  priority: "normal" | "penting";
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type MaterialRow = {
  id: string;
  course_id: string;
  course_name: string;
  title: string;
  description: string | null;
  category: string | null;
  type: "file" | "tautan";
  file_id: string | null;
  file_name: string | null;
  file_size: number | null;
  external_url: string | null;
  created_by_name: string | null;
  created_at: string;
};

export type UserAccountRow = {
  id: string;
  full_name: string;
  email: string;
  nim: string | null;
  phone: string | null;
  role: Role;
  is_active: number;
  access_code_hint: string | null;
  access_code_disabled: number;
  access_code_updated_at: string | null;
  created_at: string;
  student_id: string | null;
  student_nim: string | null;
  student_phone: string | null;
  pj_course_count: number;
  course_count?: number;
};

export type NotificationRow = {
  id: string;
  title: string;
  message: string | null;
  type: string;
  link: string | null;
  is_read: number;
  created_at: string;
};

export type ActivityRow = {
  id: string;
  user_name: string | null;
  user_role: Role | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  description: string | null;
  created_at: string;
};

export type RecoveryRequestRow = {
  id: string;
  user_id: string | null;
  full_name: string;
  contact: string | null;
  matched: boolean;
  status: "pending" | "resolved" | "rejected";
  note: string | null;
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
  user_name: string | null;
  user_email: string | null;
  user_phone: string | null;
};

function publicNim(value: string | null | undefined): string | null {
  if (!value || value.startsWith(PENDING_NIM_PREFIX)) return null;
  return value;
}

function boolInt(v: unknown): number {
  return v ? 1 : 0;
}

function one<T>(arr: T[] | null | undefined): T | null {
  if (!arr) return null;
  return Array.isArray(arr) ? (arr[0] ?? null) : (arr as unknown as T);
}

async function hydrateCourses(rows: Array<Record<string, unknown>>): Promise<Course[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id as string);
  const [studentCounts, meetingCounts, taskCounts] = await Promise.all([
    sb().from("course_students").select("course_id").in("course_id", ids),
    sb().from("meetings").select("course_id, status").in("course_id", ids),
    sb().from("tasks").select("course_id, status").in("course_id", ids),
  ]);
  const sc = new Map<string, number>();
  for (const r of (studentCounts.data ?? []) as Array<{ course_id: string }>) sc.set(r.course_id, (sc.get(r.course_id) ?? 0) + 1);
  const mc = new Map<string, number>();
  for (const r of (meetingCounts.data ?? []) as Array<{ course_id: string; status: string }>) if (r.status === "selesai") mc.set(r.course_id, (mc.get(r.course_id) ?? 0) + 1);
  const tc = new Map<string, number>();
  for (const r of (taskCounts.data ?? []) as Array<{ course_id: string; status: string }>) if (r.status === "dibuka") tc.set(r.course_id, (tc.get(r.course_id) ?? 0) + 1);
  return rows.map((r) => {
    const semester = one(r.semester as any) as { name?: string } | null;
    const pa = one(r.pj_assignment as any) as { user_id?: string; user?: { full_name?: string } | { full_name?: string }[] | null } | null;
    const pjUser = (pa ? one(pa.user as any) : null) as { full_name?: string } | null;
    return {
      id: r.id as string,
      semester_id: r.semester_id as string,
      code: (r.code as string | null) ?? null,
      name: r.name as string,
      lecturer: r.lecturer as string,
      day: (r.day as string | null) ?? null,
      start_time: (r.start_time as string | null) ?? null,
      end_time: (r.end_time as string | null) ?? null,
      room: (r.room as string | null) ?? null,
      online_link: (r.online_link as string | null) ?? null,
      total_meetings: Number(r.total_meetings ?? 16),
      description: (r.description as string | null) ?? null,
      created_at: r.created_at as string,
      semester_name: semester?.name ?? "",
      pj_name: pjUser?.full_name ?? null,
      pj_user_id: pa?.user_id ?? null,
      student_count: sc.get(r.id as string) ?? 0,
      finished_meetings: mc.get(r.id as string) ?? 0,
      open_tasks: tc.get(r.id as string) ?? 0,
    };
  });
}

const COURSE_SELECT = "id, semester_id, code, name, lecturer, day, start_time, end_time, room, online_link, total_meetings, description, created_at, semester:semesters(name), pj_assignment:pj_assignments(user_id, user:users(full_name))";

function sortCourses(courses: Course[]): Course[] {
  return [...courses].sort((a, b) => {
    const da = a.day ?? "Minggu";
    const db = b.day ?? "Minggu";
    if (da !== db) return da.localeCompare(db);
    const ta = a.start_time ?? "23:59";
    const tb = b.start_time ?? "23:59";
    if (ta !== tb) return ta.localeCompare(tb);
    return a.name.localeCompare(b.name, "id");
  });
}
export async function getSemesters(): Promise<Semester[]> {
  const { data } = await sb().from("semesters").select("*").order("is_active", { ascending: false }).order("created_at", { ascending: false });
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({ ...(r as unknown as Semester), is_active: boolInt(r.is_active) }));
}

export async function getSemester(id: string): Promise<Semester | undefined> {
  const { data } = await sb().from("semesters").select("*").eq("id", id).maybeSingle();
  return data ? ({ ...(data as unknown as Semester), is_active: boolInt((data as Record<string, unknown>).is_active) } as Semester) : undefined;
}

export async function getActiveSemester(): Promise<Semester | undefined> {
  const { data } = await sb().from("semesters").select("*").eq("is_active", true).limit(1).maybeSingle();
  return data ? ({ ...(data as unknown as Semester), is_active: boolInt((data as Record<string, unknown>).is_active) } as Semester) : undefined;
}

export async function listPjUsers(): Promise<PjRow[]> {
  const { data } = await sb().from("users").select("id, full_name, email, is_active, created_at").eq("role", "pj").order("full_name");
  const users = (data ?? []) as Array<{ id: string; full_name: string; email: string; is_active: boolean; created_at: string }>;
  if (users.length === 0) return [];
  const ids = users.map((u) => u.id);
  const { data: assignments } = await sb().from("pj_assignments").select("user_id, course:courses(name)").in("user_id", ids);
  const map = new Map<string, string[]>();
  for (const row of (assignments ?? []) as Array<{ user_id: string; course: { name: string } | { name: string }[] | null }>) {
    const c = one(row.course as any) as { name?: string } | null;
    if (!c?.name) continue;
    const arr = map.get(row.user_id) ?? [];
    arr.push(c.name);
    map.set(row.user_id, arr);
  }
  return users.map((u) => ({
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    is_active: boolInt(u.is_active),
    created_at: u.created_at,
    assigned_courses: (map.get(u.id) ?? []).join(", ") || null,
  }));
}

export async function getPjCourseIds(userId: string): Promise<string[]> {
  const { data } = await sb().from("pj_assignments").select("course_id").eq("user_id", userId);
  return ((data ?? []) as Array<{ course_id: string }>).map((r) => r.course_id);
}

export async function listUserAccounts(search?: string): Promise<UserAccountRow[]> {
  let query = sb().from("users").select("id, full_name, email, nim, phone, role, is_active, access_code_hint, access_code_disabled, access_code_updated_at, created_at");
  const q = search?.trim();
    if (q) query = query.or(`full_name.ilike.%${q}%,nim.ilike.%${q}%,email.ilike.%${q}%`);
  const { data } = await query.order("full_name");
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id as string);
  const [{ data: students }, { data: assignments }, { data: enrolls }] = await Promise.all([
    sb().from("students").select("id, user_id, nim, phone").in("user_id", ids),
    sb().from("pj_assignments").select("user_id, course_id").in("user_id", ids),
    sb().from("course_students").select("student_id").in("student_id", ids),
  ]);
  const studentByUser = new Map<string, { id: string; nim: string | null; phone: string | null }>();
  for (const st of (students ?? []) as Array<{ id: string; user_id: string | null; nim: string | null; phone: string | null }>) {
    if (st.user_id) studentByUser.set(st.user_id, { id: st.id, nim: publicNim(st.nim), phone: (st.phone as string | null) ?? null });
  }
  const pjCount = new Map<string, number>();
  for (const a of (assignments ?? []) as Array<{ user_id: string }>) pjCount.set(a.user_id, (pjCount.get(a.user_id) ?? 0) + 1);
  const courseCount = new Map<string, number>();
  for (const e of (enrolls ?? []) as Array<{ student_id: string }>) courseCount.set(e.student_id, (courseCount.get(e.student_id) ?? 0) + 1);
  return rows.map((r) => {
    const st = studentByUser.get(r.id as string) ?? null;
    return {
      id: r.id as string,
      full_name: r.full_name as string,
      email: (r.email as string | null) ?? "",
      nim: publicNim(r.nim as string | null) ?? st?.nim ?? null,
      phone: (r.phone as string | null) ?? st?.phone ?? null,
      role: (r.role as Role) ?? "mahasiswa",
      is_active: boolInt(r.is_active),
      access_code_hint: (r.access_code_hint as string | null) ?? null,
      access_code_disabled: boolInt(r.access_code_disabled),
      access_code_updated_at: (r.access_code_updated_at as string | null) ?? null,
      created_at: r.created_at as string,
      student_id: st?.id ?? null,
      student_nim: st?.nim ?? null,
      student_phone: st?.phone ?? null,
      pj_course_count: pjCount.get(r.id as string) ?? 0,
      course_count: st ? (courseCount.get(st.id) ?? 0) : 0,
    };
  });
}

export async function getStudent(id: string): Promise<StudentRow | undefined> {
  const { data } = await sb().from("students").select("id, user_id, nim, name, email, phone, angkatan, created_at, user:users(email, is_active)").eq("id", id).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const u = one(r.user as any) as { email?: string; is_active?: boolean } | null;
  return {
    id: r.id as string, user_id: (r.user_id as string | null) ?? null, nim: publicNim(r.nim as string | null),
    name: r.name as string, email: (r.email as string | null) ?? null, phone: (r.phone as string | null) ?? null,
    angkatan: (r.angkatan as string | null) ?? null, created_at: r.created_at as string,
    account_email: u?.email ?? null, account_active: u ? boolInt(u.is_active) : null,
  };
}

export async function getStudentByUserId(userId: string): Promise<StudentRow | undefined> {
  const { data } = await sb().from("students").select("id, user_id, nim, name, email, phone, angkatan, created_at, user:users(email, is_active)").eq("user_id", userId).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const u = one(r.user as any) as { email?: string; is_active?: boolean } | null;
  return {
    id: r.id as string, user_id: (r.user_id as string | null) ?? null, nim: publicNim(r.nim as string | null),
    name: r.name as string, email: (r.email as string | null) ?? null, phone: (r.phone as string | null) ?? null,
    angkatan: (r.angkatan as string | null) ?? null, created_at: r.created_at as string,
    account_email: u?.email ?? null, account_active: u ? boolInt(u.is_active) : null,
  };
}

export async function listCourses(options?: { semesterId?: string; pjUserId?: string; search?: string; limit?: number; }): Promise<Course[]> {
  let query = sb().from("courses").select(COURSE_SELECT);
  if (options?.semesterId) query = query.eq("semester_id", options.semesterId);
  if (options?.search?.trim()) {
    const q = options.search.trim();
    query = query.or(`name.ilike.%${q}%,lecturer.ilike.%${q}%,code.ilike.%${q}%`);
  }
  const { data } = await query;
  let rows = (data ?? []) as Array<Record<string, unknown>>;
  if (options?.pjUserId) {
    rows = rows.filter((r) => {
      const pa = one(r.pj_assignment as any) as { user_id?: string } | null;
      return pa?.user_id === options.pjUserId;
    });
  }
  let courses = sortCourses(await hydrateCourses(rows));
  if (options?.limit) courses = courses.slice(0, Math.max(1, options.limit));
  return courses;
}

export async function getCourse(id: string): Promise<Course | undefined> {
  const { data } = await sb().from("courses").select(COURSE_SELECT).eq("id", id).maybeSingle();
  if (!data) return undefined;
  const rows = await hydrateCourses([data as unknown as Record<string, unknown>]);
  return rows[0];
}

export async function isCoursePj(userId: string, courseId: string): Promise<boolean> {
  const { data } = await sb().from("pj_assignments").select("id").eq("user_id", userId).eq("course_id", courseId).maybeSingle();
  return Boolean(data);
}

export async function canManageCourse(user: SessionUser, courseId: string): Promise<boolean> {
  if (user.role === "admin") return true;
  if (user.role === "pj") return isCoursePj(user.id, courseId);
  return false;
}

export async function canViewCourse(user: SessionUser, courseId: string): Promise<boolean> {
  if (user.role === "admin") return true;
  if (user.role === "pj") return isCoursePj(user.id, courseId);
  if (!user.student_id) return false;
  const { data } = await sb().from("course_students").select("course_id").eq("course_id", courseId).eq("student_id", user.student_id).maybeSingle();
  return Boolean(data);
}

export async function listMeetings(courseId: string): Promise<MeetingRow[]> {
  const { data } = await sb().from("meetings").select("id, course_id, meeting_no, date, topic, status, created_at, updated_at").eq("course_id", courseId).order("meeting_no");
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id as string);
  const [{ data: notes }, { data: att }] = await Promise.all([
    sb().from("meeting_notes").select("meeting_id").in("meeting_id", ids),
    sb().from("attendance").select("meeting_id, status").in("meeting_id", ids),
  ]);
  const noteSet = new Set(((notes ?? []) as Array<{ meeting_id: string }>).map((n) => n.meeting_id));
  const attCount = new Map<string, number>();
  const presentCount = new Map<string, number>();
  for (const a of (att ?? []) as Array<{ meeting_id: string; status: string }>) {
    attCount.set(a.meeting_id, (attCount.get(a.meeting_id) ?? 0) + 1);
    if (a.status === "hadir") presentCount.set(a.meeting_id, (presentCount.get(a.meeting_id) ?? 0) + 1);
  }
  return rows.map((r) => ({
    id: r.id as string, course_id: r.course_id as string, meeting_no: Number(r.meeting_no),
    date: (r.date as string | null) ?? null, topic: (r.topic as string | null) ?? null,
    status: r.status as MeetingRow["status"], created_at: r.created_at as string, updated_at: r.updated_at as string,
    has_notes: noteSet.has(r.id as string) ? 1 : 0,
    attendance_count: attCount.get(r.id as string) ?? 0,
    present_count: presentCount.get(r.id as string) ?? 0,
  }));
}

export async function getMeeting(id: string): Promise<MeetingRow | undefined> {
  const { data } = await sb().from("meetings").select("id, course_id, meeting_no, date, topic, status, created_at, updated_at").eq("id", id).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const [{ data: note }, { data: att }] = await Promise.all([
    sb().from("meeting_notes").select("id").eq("meeting_id", id).maybeSingle(),
    sb().from("attendance").select("status").eq("meeting_id", id),
  ]);
  const attRows = (att ?? []) as Array<{ status: string }>;
  return {
    id: r.id as string, course_id: r.course_id as string, meeting_no: Number(r.meeting_no),
    date: (r.date as string | null) ?? null, topic: (r.topic as string | null) ?? null,
    status: r.status as MeetingRow["status"], created_at: r.created_at as string, updated_at: r.updated_at as string,
    has_notes: note ? 1 : 0, attendance_count: attRows.length,
    present_count: attRows.filter((a) => a.status === "hadir").length,
  };
}

export async function getMeetingNote(meetingId: string): Promise<{ materials: string | null; speaker: string | null; moderator: string | null; questioners: string | null; responders: string | null; quiz_info: string | null; notes: string | null; updated_at: string | null } | undefined> {
  const { data } = await sb().from("meeting_notes").select("materials, speaker, moderator, questioners, responders, quiz_info, notes, updated_at").eq("meeting_id", meetingId).maybeSingle();
  return (data as any) ?? undefined;
}

export async function listCourseStudents(courseId: string, options?: string | { includeNim?: boolean; search?: string }): Promise<Array<StudentRow & { enrolled: number }>> {
  const opts = typeof options === "string" ? { search: options } : (options ?? {});
  const includeNim = opts.includeNim !== false;
  const { data: enrolled } = await sb().from("course_students").select("student_id").eq("course_id", courseId);
  const enrolledSet = new Set(((enrolled ?? []) as Array<{ student_id: string }>).map((r) => r.student_id));
  const q = opts.search?.trim();
  let query = sb().from("students").select("id, user_id, nim, name, email, phone, angkatan, created_at, user:users(email, is_active)");
  if (q) query = query.or(`name.ilike.%${q}%,nim.ilike.%${q}%`);
  const { data } = await query.order("name");
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const u = one(r.user as any) as { email?: string; is_active?: boolean } | null;
    return {
      id: r.id as string, user_id: (r.user_id as string | null) ?? null, nim: includeNim ? publicNim(r.nim as string | null) : null,
      name: r.name as string, email: (r.email as string | null) ?? null, phone: (r.phone as string | null) ?? null,
      angkatan: (r.angkatan as string | null) ?? null, created_at: r.created_at as string,
      account_email: u?.email ?? null, account_active: u ? boolInt(u.is_active) : null,
      enrolled: enrolledSet.has(r.id as string) ? 1 : 0,
    };
  });
}

export async function getAttendanceForMeeting(meetingId: string): Promise<Record<string, { status: string; note: string | null }>> {
  const { data } = await sb().from("attendance").select("student_id, status, note").eq("meeting_id", meetingId);
  const out: Record<string, { status: string; note: string | null }> = {};
  for (const row of (data ?? []) as Array<{ student_id: string; status: string; note: string | null }>) {
    out[row.student_id] = { status: row.status, note: row.note };
  }
  return out;
}

export async function getCourseAttendanceSummary(courseId: string, options?: { includeNim?: boolean }): Promise<AttendanceSummaryRow[]> {
  const [{ data: enrolls }, { data: meetings }] = await Promise.all([
    sb().from("course_students").select("student:students(id, nim, name)").eq("course_id", courseId),
    sb().from("meetings").select("id").eq("course_id", courseId),
  ]);
  const students = ((enrolls ?? []) as Array<Record<string, unknown>>).map((r) => one(r.student as any) as { id: string; nim: string | null; name: string } | null).filter(Boolean) as Array<{ id: string; nim: string | null; name: string }>;
  const meetingIds = ((meetings ?? []) as Array<{ id: string }>).map((m) => m.id);
  const { data: att } = meetingIds.length > 0
    ? await sb().from("attendance").select("student_id, status").in("meeting_id", meetingIds)
    : { data: [] as Array<{ student_id: string; status: string }> };
  const byStudent = new Map<string, { hadir: number; izin: number; sakit: number; alfa: number; sessions: number }>();
  for (const s of students) byStudent.set(s.id, { hadir: 0, izin: 0, sakit: 0, alfa: 0, sessions: 0 });
  for (const a of (att ?? []) as Array<{ student_id: string; status: string }>) {
    const b = byStudent.get(a.student_id);
    if (!b) continue;
    b.sessions++;
    if (a.status === "hadir") b.hadir++; else if (a.status === "izin") b.izin++; else if (a.status === "sakit") b.sakit++; else if (a.status === "alfa") b.alfa++;
  }
  return students.map((s) => ({ student_id: s.id, nim: options?.includeNim === false ? null : publicNim(s.nim), name: s.name, ...(byStudent.get(s.id) ?? { hadir: 0, izin: 0, sakit: 0, alfa: 0, sessions: 0 }) })).sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export async function getCourseAttendanceTotals(courseId: string): Promise<{ meetings: number; hadir: number; izin: number; sakit: number; alfa: number; total: number; records: number; present: number }> {
  const { data: meetings } = await sb().from("meetings").select("id").eq("course_id", courseId);
  const meetingIds = ((meetings ?? []) as Array<{ id: string }>).map((m) => m.id);
  let hadir = 0, izin = 0, sakit = 0, alfa = 0;
  if (meetingIds.length > 0) {
    const { data } = await sb().from("attendance").select("status").in("meeting_id", meetingIds);
    for (const row of (data ?? []) as Array<{ status: string }>) {
      if (row.status === "hadir") hadir++; else if (row.status === "izin") izin++; else if (row.status === "sakit") sakit++; else if (row.status === "alfa") alfa++;
    }
  }
  const total = hadir + izin + sakit + alfa;
  return { meetings: meetingIds.length, hadir, izin, sakit, alfa, total, records: total, present: hadir };
}

export async function getAttendanceOverview(semesterId?: string): Promise<Array<{ course_id: string; course_name: string; meetings: number; hadir: number; izin: number; sakit: number; alfa: number; records: number; present: number }>> {
  let q = sb().from("courses").select("id, name");
  if (semesterId) q = q.eq("semester_id", semesterId);
  const { data: courses } = await q.order("name");
  const result = [];
  for (const c of (courses ?? []) as Array<{ id: string; name: string }>) {
    const totals = await getCourseAttendanceTotals(c.id);
    result.push({ course_id: c.id, course_name: c.name, meetings: totals.meetings, hadir: totals.hadir, izin: totals.izin, sakit: totals.sakit, alfa: totals.alfa, records: totals.total, present: totals.hadir });
  }
  return result;
}

export async function listRecentActivity(limit = 60) { return listActivity(limit); }

export async function getCourseAttendanceOverview(courseId: string) {
  const summary = await getCourseAttendanceSummary(courseId);
  const totalSessions = summary.reduce((sum, row) => sum + row.sessions, 0);
  const totalPresent = summary.reduce((sum, row) => sum + row.hadir, 0);
  return { summary, totalSessions, totalPresent, records: totalSessions, present: totalPresent };
}

export async function getCourseStudentIds(courseId: string): Promise<string[]> {
  const { data } = await sb().from("course_students").select("student_id").eq("course_id", courseId);
  return ((data ?? []) as Array<{ student_id: string }>).map((r) => r.student_id);
}

export async function listCoursesForPj(userId: string) { return listCourses({ pjUserId: userId }); }

export async function listStudentsByCourse(courseId: string) {
  const { data } = await sb().from("course_students").select("student:students(*)").eq("course_id", courseId);
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const s = one(r.student as any) as Record<string, unknown> | null;
    if (!s) return null;
    return { ...s, nim: publicNim(s.nim as string | null) };
  }).filter(Boolean);
}

export async function getStudentCourseAttendance(studentId: string, courseId?: string): Promise<Array<{
  course_id: string; course_name: string; sessions: number; hadir: number; izin: number; sakit: number; alfa: number;
}>> {
  let q = sb().from("course_students").select("course_id, course:courses(id, name)").eq("student_id", studentId);
  if (courseId) q = q.eq("course_id", courseId);
  const { data: enrolls } = await q;
  const courses = ((enrolls ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { id: string; name: string } | null;
    return c ? { id: c.id, name: c.name } : null;
  }).filter(Boolean) as Array<{ id: string; name: string }>;
  const result = [];
  for (const c of courses) {
    const { data: meetings } = await sb().from("meetings").select("id").eq("course_id", c.id);
    const meetingIds = ((meetings ?? []) as Array<{ id: string }>).map((m) => m.id);
    let hadir = 0, izin = 0, sakit = 0, alfa = 0, sessions = 0;
    if (meetingIds.length > 0) {
      const { data } = await sb().from("attendance").select("status").in("meeting_id", meetingIds).eq("student_id", studentId);
      for (const row of (data ?? []) as Array<{ status: string }>) {
        sessions++;
        if (row.status === "hadir") hadir++; else if (row.status === "izin") izin++; else if (row.status === "sakit") sakit++; else if (row.status === "alfa") alfa++;
      }
    }
    result.push({ course_id: c.id, course_name: c.name, sessions, hadir, izin, sakit, alfa });
  }
  result.sort((a, b) => a.course_name.localeCompare(b.course_name, "id"));
  return result;
}

export async function getStudentMeetingAttendance(studentId: string, courseId: string): Promise<Array<{
  meeting_id: string; meeting_no: number; date: string | null; topic: string | null; status: string | null; note: string | null;
}>> {
  const { data: meetings } = await sb().from("meetings").select("id, meeting_no, date, topic").eq("course_id", courseId).order("meeting_no");
  const rows = (meetings ?? []) as Array<{ id: string; meeting_no: number; date: string | null; topic: string | null }>;
  if (rows.length === 0) return [];
  const ids = rows.map((m) => m.id);
  const { data: att } = await sb().from("attendance").select("meeting_id, status, note").in("meeting_id", ids).eq("student_id", studentId);
  const map = new Map(((att ?? []) as Array<{ meeting_id: string; status: string; note: string | null }>).map((a) => [a.meeting_id, a]));
  return rows.map((m) => ({ meeting_id: m.id, meeting_no: Number(m.meeting_no), date: m.date, topic: m.topic, status: map.get(m.id)?.status ?? null, note: map.get(m.id)?.note ?? null }));
}

export async function listTasks(options?: { courseId?: string; limit?: number; search?: string; upcoming?: boolean }): Promise<TaskRow[]> {
  let query = sb().from("tasks").select("*, course:courses(name, code), attachment:files(original_name, size), creator:users!tasks_created_by_fkey(full_name)");
  if (options?.courseId) query = query.eq("course_id", options.courseId);
  if (options?.search?.trim()) { const t = options.search.trim(); query = query.or(`title.ilike.%${t}%,description.ilike.%${t}%`); }
  if (options?.upcoming) query = query.neq("status", "selesai");
  const { data } = await query.order("created_at", { ascending: false });
  let rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const course = one(r.course as any) as { name?: string; code?: string | null } | null;
    const attachment = one(r.attachment as any) as { original_name?: string; size?: number } | null;
    const creator = one(r.creator as any) as { full_name?: string } | null;
    return {
      id: r.id as string, course_id: r.course_id as string, course_name: course?.name ?? "", course_code: course?.code ?? null,
      title: r.title as string, description: (r.description as string | null) ?? null,
      given_date: (r.given_date as string | null) ?? null, due_date: (r.due_date as string | null) ?? null,
      status: r.status as TaskRow["status"], attachment_id: (r.attachment_id as string | null) ?? null,
      attachment_name: attachment?.original_name ?? null, attachment_size: (attachment?.size as number | null) ?? null,
      created_by_name: creator?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string,
    };
  });
  if (options?.upcoming) {
    const now = jakartaNow().date;
    rows = rows.filter((r) => !r.due_date || r.due_date >= now);
    rows.sort((a, b) => (a.due_date ?? "9999-99-99").localeCompare(b.due_date ?? "9999-99-99"));
  }
  if (options?.limit) rows = rows.slice(0, options.limit);
  return rows;
}

export async function getTask(id: string): Promise<TaskRow | undefined> {
  const { data } = await sb().from("tasks").select("*, course:courses(name, code), attachment:files(original_name, size), creator:users!tasks_created_by_fkey(full_name)").eq("id", id).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const course = one(r.course as any) as { name?: string; code?: string | null } | null;
  const attachment = one(r.attachment as any) as { original_name?: string; size?: number } | null;
  const creator = one(r.creator as any) as { full_name?: string } | null;
  return {
    id: r.id as string, course_id: r.course_id as string, course_name: course?.name ?? "", course_code: course?.code ?? null,
    title: r.title as string, description: (r.description as string | null) ?? null,
    given_date: (r.given_date as string | null) ?? null, due_date: (r.due_date as string | null) ?? null,
    status: r.status as TaskRow["status"], attachment_id: (r.attachment_id as string | null) ?? null,
    attachment_name: attachment?.original_name ?? null, attachment_size: (attachment?.size as number | null) ?? null,
    created_by_name: creator?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string,
  };
}

export async function listPresentations(courseId: string): Promise<PresentationRow[]> {
  const { data } = await sb().from("presentations").select("*, course:courses(name)").eq("course_id", courseId).order("meeting_no", { ascending: true, nullsFirst: false }).order("date", { ascending: true, nullsFirst: false });
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { name?: string } | null;
    return {
      id: r.id as string, course_id: r.course_id as string, course_name: c?.name ?? "",
      meeting_no: (r.meeting_no as number | null) ?? null, date: (r.date as string | null) ?? null,
      group_name: (r.group_name as string | null) ?? null, title: (r.title as string | null) ?? null,
      moderator: (r.moderator as string | null) ?? null, presenters: (r.presenters as string | null) ?? null,
      members: (r.members as string | null) ?? null, status: r.status as PresentationRow["status"],
      execution_notes: (r.execution_notes as string | null) ?? null,
      created_at: r.created_at as string, updated_at: r.updated_at as string,
    };
  });
}

export async function getPresentation(id: string): Promise<PresentationRow | undefined> {
  const { data } = await sb().from("presentations").select("*, course:courses(name)").eq("id", id).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const c = one(r.course as any) as { name?: string } | null;
  return {
    id: r.id as string, course_id: r.course_id as string, course_name: c?.name ?? "",
    meeting_no: (r.meeting_no as number | null) ?? null, date: (r.date as string | null) ?? null,
    group_name: (r.group_name as string | null) ?? null, title: (r.title as string | null) ?? null,
    moderator: (r.moderator as string | null) ?? null, presenters: (r.presenters as string | null) ?? null,
    members: (r.members as string | null) ?? null, status: r.status as PresentationRow["status"],
    execution_notes: (r.execution_notes as string | null) ?? null,
    created_at: r.created_at as string, updated_at: r.updated_at as string,
  };
}

export async function listAllPresentations(options?: { courseId?: string; limit?: number; search?: string }): Promise<PresentationRow[]> {
  let query = sb().from("presentations").select("*, course:courses(name)");
  if (options?.courseId) query = query.eq("course_id", options.courseId);
  if (options?.search?.trim()) {
    const t = options.search.trim();
    query = query.or(`title.ilike.%${t}%,group_name.ilike.%${t}%,presenters.ilike.%${t}%,moderator.ilike.%${t}%`);
  }
  const { data } = await query.order("updated_at", { ascending: false });
  let rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { name?: string } | null;
    return {
      id: r.id as string, course_id: r.course_id as string, course_name: c?.name ?? "",
      meeting_no: (r.meeting_no as number | null) ?? null, date: (r.date as string | null) ?? null,
      group_name: (r.group_name as string | null) ?? null, title: (r.title as string | null) ?? null,
      moderator: (r.moderator as string | null) ?? null, presenters: (r.presenters as string | null) ?? null,
      members: (r.members as string | null) ?? null, status: r.status as PresentationRow["status"],
      execution_notes: (r.execution_notes as string | null) ?? null,
      created_at: r.created_at as string, updated_at: r.updated_at as string,
    };
  });
  if (options?.limit) rows = rows.slice(0, options.limit);
  return rows;
}

export async function listAnnouncements(options?: { courseId?: string | null; limit?: number; search?: string }): Promise<AnnouncementRow[]> {
  let query = sb().from("announcements").select("*, course:courses(name), creator:users!announcements_created_by_fkey(full_name)");
  if (options?.courseId !== undefined) {
    query = options.courseId ? query.eq("course_id", options.courseId) : query.is("course_id", null);
  }
  if (options?.search?.trim()) {
    const t = options.search.trim();
    query = query.or(`title.ilike.%${t}%,content.ilike.%${t}%`);
  }
  const { data } = await query.order("created_at", { ascending: false });
  let rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { name?: string } | null;
    const u = one(r.creator as any) as { full_name?: string } | null;
    return {
      id: r.id as string, course_id: (r.course_id as string | null) ?? null, course_name: c?.name ?? null,
      title: r.title as string, content: r.content as string, priority: r.priority as AnnouncementRow["priority"],
      created_by_name: u?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string,
    };
  });
  if (options?.limit) rows = rows.slice(0, options.limit);
  return rows;
}

export async function getAnnouncement(id: string): Promise<AnnouncementRow | undefined> {
  const { data } = await sb().from("announcements").select("*, course:courses(name), creator:users!announcements_created_by_fkey(full_name)").eq("id", id).maybeSingle();
  if (!data) return undefined;
  const r = data as Record<string, unknown>;
  const c = one(r.course as any) as { name?: string } | null;
  const u = one(r.creator as any) as { full_name?: string } | null;
  return {
    id: r.id as string, course_id: (r.course_id as string | null) ?? null, course_name: c?.name ?? null,
    title: r.title as string, content: r.content as string, priority: r.priority as AnnouncementRow["priority"],
    created_by_name: u?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string,
  };
}

export async function listMaterials(options?: { courseId?: string; limit?: number; search?: string }): Promise<MaterialRow[]> {
  let query = sb().from("materials").select("*, course:courses(name), file:files(original_name, size), creator:users!materials_created_by_fkey(full_name)");
  if (options?.courseId) query = query.eq("course_id", options.courseId);
  if (options?.search?.trim()) { const t = options.search.trim(); query = query.or(`title.ilike.%${t}%,description.ilike.%${t}%`); }
  const { data } = await query.order("created_at", { ascending: false });
  let rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { name?: string } | null;
    const f = one(r.file as any) as { original_name?: string; size?: number } | null;
    const u = one(r.creator as any) as { full_name?: string } | null;
    return {
      id: r.id as string, course_id: r.course_id as string, course_name: c?.name ?? "",
      title: r.title as string, description: (r.description as string | null) ?? null,
      category: (r.category as string | null) ?? null, type: r.type as MaterialRow["type"],
      file_id: (r.file_id as string | null) ?? null, file_name: f?.original_name ?? null, file_size: (f?.size as number | null) ?? null,
      external_url: (r.external_url as string | null) ?? null, created_by_name: u?.full_name ?? null,
      created_at: r.created_at as string,
    };
  });
  if (options?.limit) rows = rows.slice(0, options.limit);
  return rows;
}

export async function listRecentMaterialsByCourse(courseId: string, limit = 6): Promise<MaterialRow[]> {
  return listMaterials({ courseId, limit });
}

export async function listNotifications(userId: string, limit = 40): Promise<NotificationRow[]> {
  const { data } = await sb().from("notifications").select("id, title, message, type, link, is_read, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({ ...r, is_read: boolInt(r.is_read) } as NotificationRow));
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const { count } = await sb().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_read", false);
  return count ?? 0;
}

export async function listActivity(limit = 80, courseId?: string): Promise<ActivityRow[]> {
  let query = sb().from("activity_log").select("id, action, entity, entity_id, description, created_at, user:users(full_name, role)");
  if (courseId) query = query.eq("course_id", courseId);
  const { data } = await query.order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const u = one(r.user as any) as { full_name?: string; role?: Role } | null;
    return { id: r.id as string, user_name: u?.full_name ?? null, user_role: u?.role ?? null, action: r.action as string, entity: (r.entity as string | null) ?? null, entity_id: (r.entity_id as string | null) ?? null, description: (r.description as string | null) ?? null, created_at: r.created_at as string };
  });
}

export async function getCourseSubmissionSummary(courseId: string): Promise<{ meetings: number; notes: number; tasks: number; presentations: number; announcements: number; attendance: number; materials: number }> {
  const [meetings, notes, tasks, presentations, announcements, attendance, materials] = await Promise.all([
    sb().from("meetings").select("id", { count: "exact", head: true }).eq("course_id", courseId),
    sb().from("meeting_notes").select("id, meeting:meetings!inner(course_id)", { count: "exact", head: true }).eq("meeting.course_id", courseId),
    sb().from("tasks").select("id", { count: "exact", head: true }).eq("course_id", courseId),
    sb().from("presentations").select("id", { count: "exact", head: true }).eq("course_id", courseId),
    sb().from("announcements").select("id", { count: "exact", head: true }).eq("course_id", courseId),
    sb().from("attendance").select("id, meeting:meetings!inner(course_id)", { count: "exact", head: true }).eq("meeting.course_id", courseId),
    sb().from("materials").select("id", { count: "exact", head: true }).eq("course_id", courseId),
  ]);
  return { meetings: meetings.count ?? 0, notes: notes.count ?? 0, tasks: tasks.count ?? 0, presentations: presentations.count ?? 0, announcements: announcements.count ?? 0, attendance: attendance.count ?? 0, materials: materials.count ?? 0 };
}

export async function getCourseReportSummary() {
  const courses = await listCourses();
  return Promise.all(courses.map(async (c) => ({ course: c, totals: await getCourseSubmissionSummary(c.id) })));
}

export async function listRecoveryRequests(): Promise<RecoveryRequestRow[]> {
  const { data } = await sb().from("account_recovery_requests").select("*, user:users!account_recovery_requests_user_id_fkey(full_name, email, phone)").order("created_at", { ascending: false });
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const u = one(r.user as any) as { full_name?: string; email?: string; phone?: string } | null;
    return {
      id: r.id as string, user_id: (r.user_id as string | null) ?? null, full_name: r.full_name as string,
      contact: (r.contact as string | null) ?? null, matched: Boolean(r.matched),
      status: r.status as RecoveryRequestRow["status"], note: (r.note as string | null) ?? null,
      resolved_by: (r.resolved_by as string | null) ?? null, created_at: r.created_at as string,
      resolved_at: (r.resolved_at as string | null) ?? null,
      user_name: u?.full_name ?? null, user_email: u?.email ?? null, user_phone: u?.phone ?? null,
    };
  });
}

export async function listUserRecoveryRequests(userId: string): Promise<RecoveryRequestRow[]> {
  const rows = await listRecoveryRequests();
  return rows.filter((r) => r.user_id === userId);
}

export async function getPendingRecoveryRequestCount(): Promise<number> {
  const { count } = await sb().from("account_recovery_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  return count ?? 0;
}

export async function getCourseStudentStats(courseId: string) {
  const summary = await getCourseAttendanceSummary(courseId);
  const total = summary.length;
  const atRisk = summary.filter((r) => r.sessions > 0 && (r.hadir / r.sessions) < 0.75).length;
  return { total, atRisk };
}

export async function getAdminDashboardStats() {
  const semester = await getActiveSemester();
  const [courses, pjs, students, locks, recovery, codes] = await Promise.all([
    listCourses(semester ? { semesterId: semester.id } : undefined),
    listPjUsers(),
    sb().from("students").select("id", { count: "exact", head: true }),
    countLoginLocks(),
    getPendingRecoveryRequestCount(),
    codeTotals(),
  ]);
  const { count: courseCount } = await sb().from("courses").select("id", { count: "exact", head: true });
  return { semester, courses, pjCount: pjs.length, studentCount: students.count ?? 0, lockCount: locks, pendingRecovery: recovery, codeTotals: codes, courseCount: courseCount ?? 0 };
}

export type DashboardSchedule = Course & { next: { text: string; sortKey: number } };

export function sortCoursesByUpcoming(courses: Course[]): DashboardSchedule[] {
  return courses
    .map((course) => ({ ...course, next: (require("@/lib/utils") as typeof import("@/lib/utils")).nextOccurrenceLabel(course.day, course.start_time) }))
    .sort((a, b) => a.next.sortKey - b.next.sortKey || a.name.localeCompare(b.name, "id"));
}

// helper used by admin pages
export async function getStudentStats() {
  const { count } = await sb().from("students").select("id", { count: "exact", head: true });
  const { data: users } = await sb().from("users").select("id").eq("role", "mahasiswa").eq("is_active", true);
  return { students: count ?? 0, activeAccounts: (users ?? []).length };
}
export async function countPjUsers() { const { count } = await sb().from("users").select("id", { count: "exact", head: true }).eq("role", "pj"); return count ?? 0; }
export async function countStudents() { const { count } = await sb().from("students").select("id", { count: "exact", head: true }); return count ?? 0; }
export async function countStudentsByAngkatan() { const { data } = await sb().from("students").select("angkatan"); const map = new Map<string, number>(); for (const r of (data ?? []) as Array<{angkatan:string|null}>) { const k = r.angkatan || "Belum diisi"; map.set(k,(map.get(k)??0)+1);} return Array.from(map, ([angkatan,count])=>({angkatan,count})).sort((a,b)=>b.angkatan.localeCompare(a.angkatan)); }
export async function countCourses() { const { count } = await sb().from("courses").select("id", { count: "exact", head: true }); return count ?? 0; }
export async function countAnnouncements() { const { count } = await sb().from("announcements").select("id", { count: "exact", head: true }); return count ?? 0; }

export async function getCourseStudentProfile(studentId: string, courseId: string): Promise<StudentRow | undefined> {
  const { data: enroll } = await sb().from("course_students").select("student_id").eq("course_id", courseId).eq("student_id", studentId).maybeSingle();
  if (!enroll) return undefined;
  return getStudent(studentId);
}

export async function listStudentCourseIds(studentId: string): Promise<string[]> {
  const { data } = await sb().from("course_students").select("course_id").eq("student_id", studentId);
  return ((data ?? []) as Array<{ course_id: string }>).map((r) => r.course_id);
}

export async function listAllStudents(search?: string): Promise<StudentRow[]> {
  let query = sb().from("students").select("id, user_id, nim, name, email, phone, angkatan, created_at, user:users(email, is_active)");
  const q = search?.trim();
  if (q) query = query.or(`name.ilike.%${q}%,nim.ilike.%${q}%,email.ilike.%${q}%`);
  const { data } = await query.order("name");
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id as string);
  const { data: enrolls } = await sb().from("course_students").select("student_id").in("student_id", ids);
  const counts = new Map<string, number>();
  for (const e of (enrolls ?? []) as Array<{ student_id: string }>) counts.set(e.student_id, (counts.get(e.student_id) ?? 0) + 1);
  return rows.map((r) => {
    const u = one(r.user as any) as { email?: string; is_active?: boolean } | null;
    return {
      id: r.id as string, user_id: (r.user_id as string | null) ?? null, nim: publicNim(r.nim as string | null),
      name: r.name as string, email: (r.email as string | null) ?? null, phone: (r.phone as string | null) ?? null,
      angkatan: (r.angkatan as string | null) ?? null, created_at: r.created_at as string,
      account_email: u?.email ?? null, account_active: u ? boolInt(u.is_active) : null,
      course_count: counts.get(r.id as string) ?? 0,
    };
  });
}

export async function listStudentCourses(studentId: string): Promise<Course[]> {
  const { data } = await sb().from("course_students").select("course_id").eq("student_id", studentId);
  const ids = ((data ?? []) as Array<{ course_id: string }>).map((r) => r.course_id);
  if (ids.length === 0) return [];
  const { data: rows } = await sb().from("courses").select(COURSE_SELECT).in("id", ids);
  return sortCourses(await hydrateCourses((rows ?? []) as Array<Record<string, unknown>>));
}

export async function listStudentTasks(studentId: string, limit?: number): Promise<TaskRow[]> {
  const { data } = await sb().from("course_students").select("course_id").eq("student_id", studentId);
  const ids = ((data ?? []) as Array<{ course_id: string }>).map((r) => r.course_id);
  if (ids.length === 0) return [];
  const { data: rows } = await sb().from("tasks").select("*, course:courses(name, code), attachment:files(original_name, size), creator:users!tasks_created_by_fkey(full_name)").in("course_id", ids).order("created_at", { ascending: false });
  let result = ((rows ?? []) as Array<Record<string, unknown>>).map((r) => {
    const course = one(r.course as any) as { name?: string; code?: string | null } | null;
    const attachment = one(r.attachment as any) as { original_name?: string; size?: number } | null;
    const creator = one(r.creator as any) as { full_name?: string } | null;
    return {
      id: r.id as string, course_id: r.course_id as string, course_name: course?.name ?? "", course_code: course?.code ?? null,
      title: r.title as string, description: (r.description as string | null) ?? null,
      given_date: (r.given_date as string | null) ?? null, due_date: (r.due_date as string | null) ?? null,
      status: r.status as TaskRow["status"], attachment_id: (r.attachment_id as string | null) ?? null,
      attachment_name: attachment?.original_name ?? null, attachment_size: (attachment?.size as number | null) ?? null,
      created_by_name: creator?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string,
    };
  });
  if (limit) result = result.slice(0, limit);
  return result;
}

export async function listStudentAnnouncements(studentId: string, limit?: number): Promise<AnnouncementRow[]> {
  const { data } = await sb().from("course_students").select("course_id").eq("student_id", studentId);
  const ids = ((data ?? []) as Array<{ course_id: string }>).map((r) => r.course_id);
  // announcements for enrolled courses OR global (course_id is null)
  let query = sb().from("announcements").select("*, course:courses(name), creator:users!announcements_created_by_fkey(full_name)");
  const { data: rows } = await query.order("created_at", { ascending: false });
  let result = ((rows ?? []) as Array<Record<string, unknown>>).map((r) => {
    const c = one(r.course as any) as { name?: string } | null;
    const u = one(r.creator as any) as { full_name?: string } | null;
    return { id: r.id as string, course_id: (r.course_id as string | null) ?? null, course_name: c?.name ?? null, title: r.title as string, content: r.content as string, priority: r.priority as AnnouncementRow["priority"], created_by_name: u?.full_name ?? null, created_at: r.created_at as string, updated_at: r.updated_at as string };
  }).filter((a) => a.course_id === null || ids.includes(a.course_id));
  if (limit) result = result.slice(0, limit);
  return result;
}
