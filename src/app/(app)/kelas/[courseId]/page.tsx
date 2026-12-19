import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Download,
  MapPin,
  Megaphone,
  MessageSquareText,
  Pencil,
  Presentation,
  Plus,
  Trash2,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  canManageCourse,
  canViewCourse,
  getAttendanceForMeeting,
  getCourse,
  getCourseAttendanceSummary,
  getMeeting,
  getMeetingNote,
  getStudentMeetingAttendance,
  listAnnouncements,
  listCourseStudents,
  listMeetings,
  listPresentations,
  listTasks,
} from "@/lib/data";
import {
  createMeetingAction,
  updateMeetingAction,
  deleteMeetingAction,
  saveAttendanceAction,
  saveMeetingNoteAction,
} from "@/lib/actions/meetings";
import {
  createTaskAction,
  updateTaskAction,
  deleteTaskAction,
  toggleTaskStatusAction,
} from "@/lib/actions/tasks";
import {
  createPresentationAction,
  updatePresentationAction,
  deletePresentationAction,
  setPresentationStatusAction,
} from "@/lib/actions/presentations";
import {
  createAnnouncementAction,
  updateAnnouncementAction,
  deleteAnnouncementAction,
} from "@/lib/actions/announcements";
import { ActionForm, ConfirmForm, ModalForm } from "@/components/ui/form";
import {
  Badge,
  DetailRow,
  EmptyState,
  ProgressBar,
  SectionCard,
  StatCard,
  Tabs,
} from "@/components/ui/primitives";
import { AttendanceSheet } from "@/components/forms/dynamic-fields";
import {
  AnnouncementFields,
  PresentationFields,
  TaskFields,
} from "@/components/forms/entity-fields";
import { AttendanceRing } from "@/components/domain";
import { CampusScene } from "@/components/mascot/campus-scene";
import {
  ATTENDANCE_LABELS,
  cn,
  dueLabel,
  formatDate,
  formatBytes,
  homeForRole,
  percentage,
  relativeTime,
  scheduleLabel,
  truncate,
} from "@/lib/utils";

type TabId =
  | "ringkasan"
  | "pertemuan"
  | "absensi"
  | "tugas"
  | "presentasi"
  | "pengumuman"
  | "laporan";

const TABS: Array<{ id: TabId; label: string; icon: typeof BookOpen; managerOnly?: boolean }> = [
  { id: "ringkasan", label: "Ringkasan", icon: BookOpen },
  { id: "pertemuan", label: "Pertemuan", icon: CalendarDays },
  { id: "absensi", label: "Absensi", icon: ClipboardCheck },
  { id: "tugas", label: "Tugas", icon: ClipboardList },
  { id: "presentasi", label: "Presentasi", icon: Presentation },
  { id: "pengumuman", label: "Pengumuman", icon: Megaphone },
  { id: "laporan", label: "Laporan", icon: BarChart3, managerOnly: true },
];

const STATUS_TONE: Record<string, "neutral" | "primary" | "success" | "warning"> = {
  terjadwal: "neutral",
  berlangsung: "warning",
  selesai: "success",
  dibuka: "primary",
  ditutup: "neutral",
  direncanakan: "neutral",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseId: string }>;
}): Promise<Metadata> {
  const { courseId } = await params;
  const course = await getCourse(courseId);
  return { title: course?.name ?? "Mata Kuliah" };
}

export default async function CourseWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { courseId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const course = await getCourse(courseId);
  if (!course) notFound();
  if (!await canViewCourse(user, courseId)) redirect(homeForRole(user.role));

  const manage = await canManageCourse(user, courseId);
  const requested = typeof sp.tab === "string" ? (sp.tab as TabId) : "ringkasan";
  const allowedTabs = TABS.filter((tab) => !tab.managerOnly || manage).map((tab) => tab.id);
  const tab: TabId = allowedTabs.includes(requested) ? requested : "ringkasan";

  const meetings = await listMeetings(courseId);
  const students = await listCourseStudents(courseId, {
    includeNim: user.role === "admin",
  });
  const tasks = await listTasks({ courseId });
  const presentations = await listPresentations({ courseId });
  const announcements = await listAnnouncements({ courseId });
  const attendanceSummary = await getCourseAttendanceSummary(courseId, {
    includeNim: user.role === "admin",
  });
  const totalAttendance = attendanceSummary.reduce((sum, row) => sum + row.hadir + row.izin + row.sakit + row.alfa, 0);
  const totalPresent = attendanceSummary.reduce((sum, row) => sum + row.hadir, 0);
  const attendancePercent = percentage(totalPresent, totalAttendance);
  const finishedMeetings = meetings.filter((meeting) => meeting.status === "selesai").length;
  const nextMeeting = meetings.find((meeting) => meeting.status !== "selesai");

  const base = `/kelas/${courseId}`;
  const tabHref = (id: TabId) => `${base}?tab=${id}`;

  const selectedMeetingId =
    typeof sp.meeting === "string" ? sp.meeting : undefined;
  const meetingId = selectedMeetingId && meetings.some((m) => m.id === selectedMeetingId)
    ? selectedMeetingId
    : meetings[0]?.id;
  const activeMeeting = meetingId ? await getMeeting(meetingId) : undefined;
  const activeNote = activeMeeting ? await getMeetingNote(activeMeeting.id) : undefined;
  const meetingAttendance = activeMeeting ? await getAttendanceForMeeting(activeMeeting.id) : {};
  const studentAttendanceDetail = !manage && user.student_id ? await getStudentMeetingAttendance(user.student_id, courseId) : [];

  const backHref =
    user.role === "admin" ? "/admin/mata-kuliah" : user.role === "pj" ? "/pj/mata-kuliah" : "/mahasiswa/mata-kuliah";

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-muted">
        <Link href={backHref} className="inline-flex items-center gap-1 hover:text-ink">
          <ArrowLeft size={13} /> Kembali
        </Link>
        <span>/</span>
        <span className="truncate font-medium text-ink">{course.name}</span>
      </div>

      <section className="hero-gradient hero-3d card relative overflow-hidden p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-40 blur-3xl"
          style={{ background: "var(--glow-2)" }}
        />
        <div className="pointer-events-none absolute -bottom-16 left-8 h-40 w-40 rounded-full opacity-25 blur-3xl" style={{ background: "var(--glow-3)" }} />
        <CampusScene kind={user.role === "admin" ? "admin" : user.role === "pj" ? "pj" : "mahasiswa"} className="page-hero-scene pointer-events-none" />
        <div className="relative z-[2] flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {course.code ? <Badge tone="primary">{course.code}</Badge> : null}
              <Badge>{course.semester_name}</Badge>
              {manage ? <Badge tone="success">Anda pengelola</Badge> : null}
            </div>
            <h1 className="display mt-3 text-[1.75rem] leading-tight text-ink sm:text-[2.15rem]">
              {course.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <UserRound size={13} /> {course.lecturer}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} /> {scheduleLabel(course.day, course.start_time, course.end_time)}
              </span>
              {course.room ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} /> {course.room}
                </span>
              ) : null}
              {course.online_link ? (
                <a
                  href={course.online_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary hover:underline"
                >
                  <Video size={13} /> Tautan daring
                </a>
              ) : null}
            </div>
            {course.description ? (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                {course.description}
              </p>
            ) : null}
          </div>
          <div className="flex flex-none items-center gap-4 rounded-2xl bg-surface/75 px-4 py-3 ring-1 ring-line/70 backdrop-blur-sm">
            <AttendanceRing value={attendancePercent} size={92} />
            <div className="space-y-2 text-xs">
              <div>
                <p className="text-[0.6rem] uppercase tracking-[0.1em] text-muted">Mahasiswa</p>
                <p className="font-semibold text-ink">{course.student_count} orang</p>
              </div>
              <div>
                <p className="text-[0.6rem] uppercase tracking-[0.1em] text-muted">PJ</p>
                <p className="font-semibold text-ink">{course.pj_name ?? "Belum diatur"}</p>
              </div>
              <div>
                <p className="text-[0.6rem] uppercase tracking-[0.1em] text-muted">Pertemuan</p>
                <p className="font-semibold text-ink">
                  {finishedMeetings}/{course.total_meetings} selesai
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Tabs
        items={TABS.filter((item) => !item.managerOnly || manage).map((item) => ({
          href: tabHref(item.id),
          label: item.label,
          active: tab === item.id,
          icon: item.icon,
        }))}
      />

      {tab === "ringkasan" ? (
        <div className="grid gap-5 xl:grid-cols-3">
          <div className="space-y-5 xl:col-span-2">
            <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <StatCard label="Pertemuan" value={`${finishedMeetings}/${course.total_meetings}`} hint="Selesai" icon={CalendarDays} />
              <StatCard label="Kehadiran" value={`${attendancePercent}%`} hint={`${totalAttendance} catatan`} icon={ClipboardCheck} tone="success" />
              <StatCard label="Tugas aktif" value={tasks.filter((task) => task.status === "dibuka").length} hint={`${tasks.length} total`} icon={ClipboardList} tone="warning" />
              <StatCard label="Presentasi" value={presentations.length} hint="Terjadwal" icon={Presentation} tone="neutral" />
            </section>

            <SectionCard
              title="Pertemuan terdekat"
              description={nextMeeting ? `Pertemuan ke-${nextMeeting.meeting_no}` : "Semua pertemuan selesai"}
              icon={CalendarDays}
              action={
                <Link href={tabHref("pertemuan")} className="link text-xs">
                  Semua
                </Link>
              }
            >
              {activeMeeting ? (
                <div className="space-y-3">
                  <div className="soft-panel p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        Pertemuan {activeMeeting.meeting_no}
                        {activeMeeting.topic ? ` Â· ${activeMeeting.topic}` : ""}
                      </p>
                      <Badge tone={STATUS_TONE[activeMeeting.status] ?? "neutral"}>
                        {activeMeeting.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {activeMeeting.date ? formatDate(activeMeeting.date, { long: true }) : "Tanggal belum diatur"}
                      {" Â· "}
                      {activeMeeting.present_count}/{students.length} hadir
                    </p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Link href={tabHref("pertemuan")} className="btn btn-outline btn-sm justify-start">
                      <MessageSquareText size={14} /> Catatan pertemuan
                    </Link>
                    <Link href={`${tabHref("absensi")}&meeting=${activeMeeting.id}`} className="btn btn-outline btn-sm justify-start">
                      <ClipboardCheck size={14} /> Lihat absensi
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada pertemuan.</p>
              )}
            </SectionCard>

            <div className="grid gap-5 md:grid-cols-2">
              <SectionCard
                title="Tugas"
                description="Tenggat terdekat."
                icon={ClipboardList}
                action={<Link href={tabHref("tugas")} className="link text-xs">Semua</Link>}
              >
                {tasks.length ? (
                  <div className="space-y-1">
                    {tasks.slice(0, 4).map((task) => {
                      const due = dueLabel(task.due_date);
                      return (
                        <div key={task.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 hover:bg-surface-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-ink">{task.title}</p>
                            <p className="text-[0.65rem] text-muted">{task.due_date ? formatDate(task.due_date) : "Tanpa tenggat"}</p>
                          </div>
                          <Badge tone={due.tone === "danger" ? "danger" : due.tone === "warning" ? "warning" : "neutral"}>
                            {due.text}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-muted">Belum ada tugas.</p>
                )}
              </SectionCard>
              <SectionCard
                title="Presentasi"
                description="Jadwal kelompok."
                icon={Presentation}
                action={<Link href={tabHref("presentasi")} className="link text-xs">Semua</Link>}
              >
                {presentations.length ? (
                  <div className="space-y-1">
                    {presentations.slice(0, 4).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 hover:bg-surface-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-ink">{item.title || item.group_name || "Sesi presentasi"}</p>
                          <p className="text-[0.65rem] text-muted">{item.date ? formatDate(item.date) : "Tanggal menyusul"}</p>
                        </div>
                        <Badge tone={STATUS_TONE[item.status] ?? "neutral"}>{item.status}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-muted">Belum ada presentasi.</p>
                )}
              </SectionCard>
            </div>
          </div>

          <div className="space-y-5">
            <SectionCard
              title="Catatan pertemuan"
              description="Ringkasan materi dan diskusi."
              icon={MessageSquareText}
              action={<Link href={tabHref("pertemuan")} className="link text-xs">Buka</Link>}
            >
              {activeNote ? (
                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-ink">
                    Pertemuan {activeMeeting?.meeting_no}
                    {activeMeeting?.topic ? ` Â· ${activeMeeting.topic}` : ""}
                  </p>
                  {activeNote.materials ? <p className="leading-relaxed text-muted">{truncate(activeNote.materials, 220)}</p> : null}
                  <p className="text-[0.65rem] text-muted">Diperbarui {relativeTime(activeNote.updated_at)}</p>
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada catatan pertemuan.</p>
              )}
            </SectionCard>

            <SectionCard
              title="Pengumuman"
              description="Informasi mata kuliah ini."
              icon={Megaphone}
              action={<Link href={tabHref("pengumuman")} className="link text-xs">Semua</Link>}
            >
              {announcements.length ? (
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((item) => (
                    <div key={item.id} className="border-b border-line/70 pb-2.5 last:border-0 last:pb-0">
                      <div className="flex items-center gap-1.5">
                        {item.priority === "penting" ? <Badge tone="danger">Penting</Badge> : null}
                        <p className="truncate text-xs font-semibold text-ink">{item.title}</p>
                      </div>
                      <p className="mt-0.5 text-[0.68rem] leading-relaxed text-muted">{truncate(item.content, 100)}</p>
                      <p className="mt-1 text-[0.62rem] text-muted/80">{relativeTime(item.created_at)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-muted">Belum ada pengumuman.</p>
              )}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === "pertemuan" ? (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <SectionCard
            title="Daftar pertemuan"
            description={`${meetings.length} pertemuan`}
            icon={CalendarDays}
            action={
              manage ? (
                <ModalForm
                  title="Tambah pertemuan"
                  action={createMeetingAction}
                  trigger={<><Plus size={14} /> Tambah</>}
                  triggerClassName="btn btn-sm btn-primary"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label">Nomor pertemuan</label>
                      <input name="meeting_no" type="number" min={1} max={40} defaultValue={meetings.length + 1} className="field" required />
                    </div>
                    <div>
                      <label className="label">Tanggal</label>
                      <input name="date" type="date" className="field" />
                    </div>
                  </div>
                  <div>
                    <label className="label">Topik</label>
                    <input name="topic" className="field" placeholder="Topik pertemuan" />
                  </div>
                  <div>
                    <label className="label">Status</label>
                    <select name="status" className="field" defaultValue="terjadwal">
                      <option value="terjadwal">Terjadwal</option>
                      <option value="berlangsung">Berlangsung</option>
                      <option value="selesai">Selesai</option>
                    </select>
                  </div>
                  <input type="hidden" name="course_id" value={courseId} />
                </ModalForm>
              ) : undefined
            }
          >
            {meetings.length ? (
              <div className="space-y-1.5">
                {meetings.map((meeting) => (
                  <Link
                    key={meeting.id}
                    href={`${tabHref("pertemuan")}&meeting=${meeting.id}`}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition",
                      meeting.id === activeMeeting?.id
                        ? "border-primary/40 bg-primary-soft/60"
                        : "border-transparent hover:border-line hover:bg-surface-2",
                    )}
                  >
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-surface text-[0.7rem] font-bold text-primary">
                      {meeting.meeting_no}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-ink">
                        {meeting.topic || `Pertemuan ${meeting.meeting_no}`}
                      </span>
                      <span className="block text-[0.62rem] text-muted">
                        {meeting.date ? formatDate(meeting.date) : "Tanggal menyusul"}
                        {meeting.has_notes ? " Â· ada catatan" : ""}
                      </span>
                    </span>
                    <Badge tone={STATUS_TONE[meeting.status] ?? "neutral"}>{meeting.status}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted">Belum ada pertemuan.</p>
            )}
          </SectionCard>

          <div className="space-y-5">
            {activeMeeting ? (
              <>
                <SectionCard
                  title={`Pertemuan ${activeMeeting.meeting_no}${activeMeeting.topic ? ` Â· ${activeMeeting.topic}` : ""}`}
                  description={activeMeeting.date ? formatDate(activeMeeting.date, { long: true }) : "Tanggal belum diatur"}
                  icon={CalendarDays}
                  action={
                    manage ? (
                      <div className="flex items-center gap-1.5">
                        <ModalForm
                          title="Ubah pertemuan"
                          action={updateMeetingAction}
                          trigger={<Pencil size={13} />}
                          triggerClassName="icon-btn h-8 w-8"
                        >
                          <input type="hidden" name="meeting_id" value={activeMeeting.id} />
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="label">Nomor pertemuan</label>
                              <input name="meeting_no" type="number" defaultValue={activeMeeting.meeting_no} className="field" disabled />
                            </div>
                            <div>
                              <label className="label">Tanggal</label>
                              <input name="date" type="date" defaultValue={activeMeeting.date ?? ""} className="field" />
                            </div>
                          </div>
                          <div>
                            <label className="label">Topik</label>
                            <input name="topic" defaultValue={activeMeeting.topic ?? ""} className="field" />
                          </div>
                          <div>
                            <label className="label">Status</label>
                            <select name="status" defaultValue={activeMeeting.status} className="field">
                              <option value="terjadwal">Terjadwal</option>
                              <option value="berlangsung">Berlangsung</option>
                              <option value="selesai">Selesai</option>
                            </select>
                          </div>
                          <input type="hidden" name="meeting_id" value={activeMeeting.id} />
                        </ModalForm>
                        <ConfirmForm
                          action={deleteMeetingAction}
                          message={`Hapus pertemuan ${activeMeeting.meeting_no} beserta absensi dan catatannya?`}
                          label={<Trash2 size={14} />}
                          className="icon-btn h-8 w-8 text-danger"
                        >
                          <input type="hidden" name="meeting_id" value={activeMeeting.id} />
                        </ConfirmForm>
                      </div>
                    ) : undefined
                  }
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <DetailRow label="Status">
                      <Badge tone={STATUS_TONE[activeMeeting.status] ?? "neutral"}>{activeMeeting.status}</Badge>
                    </DetailRow>
                    <DetailRow label="Kehadiran">
                      {activeMeeting.present_count}/{students.length} hadir
                    </DetailRow>
                    <DetailRow label="Catatan">
                      {activeMeeting.has_notes ? "Tersedia" : "Belum ada"}
                    </DetailRow>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Catatan pertemuan"
                  description="Materi, pembicara, moderator, dan hasil diskusi."
                  icon={MessageSquareText}
                >
                  {manage ? (
                    <ActionForm action={saveMeetingNoteAction} submitLabel="Simpan catatan">
                      <input type="hidden" name="meeting_id" value={activeMeeting.id} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="label">Materi yang dibahas</label>
                          <textarea name="materials" defaultValue={activeNote?.materials ?? ""} className="field" rows={3} />
                        </div>
                        <div>
                          <label className="label">Pembicara</label>
                          <input name="speaker" defaultValue={activeNote?.speaker ?? ""} className="field" />
                        </div>
                        <div>
                          <label className="label">Moderator</label>
                          <input name="moderator" defaultValue={activeNote?.moderator ?? ""} className="field" />
                        </div>
                        <div>
                          <label className="label">Penanya</label>
                          <textarea name="questioners" defaultValue={activeNote?.questioners ?? ""} className="field" rows={2} />
                        </div>
                        <div>
                          <label className="label">Penanggap</label>
                          <textarea name="responders" defaultValue={activeNote?.responders ?? ""} className="field" rows={2} />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label">Kuis / latihan</label>
                          <textarea name="quiz_info" defaultValue={activeNote?.quiz_info ?? ""} className="field" rows={2} />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label">Catatan tambahan</label>
                          <textarea name="notes" defaultValue={activeNote?.notes ?? ""} className="field" rows={3} />
                        </div>
                      </div>
                    </ActionForm>
                  ) : activeNote ? (
                    <div className="space-y-3 text-xs">
                      {[
                        ["Materi", activeNote.materials],
                        ["Pembicara", activeNote.speaker],
                        ["Moderator", activeNote.moderator],
                        ["Penanya", activeNote.questioners],
                        ["Penanggap", activeNote.responders],
                        ["Kuis", activeNote.quiz_info],
                        ["Catatan", activeNote.notes],
                      ].map(([label, value]) =>
                        value ? (
                          <div key={label}>
                            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
                            <p className="mt-0.5 whitespace-pre-line leading-relaxed text-ink">{value}</p>
                          </div>
                        ) : null,
                      )}
                    </div>
                  ) : (
                    <EmptyState icon={MessageSquareText} title="Catatan belum tersedia" description="Catatan akan muncul setelah PJ atau admin mengisinya." />
                  )}
                </SectionCard>
              </>
            ) : (
              <SectionCard title="Pertemuan" icon={CalendarDays}>
                <EmptyState icon={CalendarDays} title="Belum ada pertemuan" description="Tambahkan pertemuan untuk mulai mencatat absensi dan materi." />
              </SectionCard>
            )}
          </div>
        </div>
      ) : null}

      {tab === "absensi" ? (
        <div className="space-y-5">
          {manage ? (
            <>
              <div className="card flex flex-wrap items-center gap-2 p-3">
                <span className="px-1 text-[0.7rem] font-medium text-muted">Pilih pertemuan:</span>
                {meetings.length ? (
                  meetings.map((meeting) => (
                    <Link
                      key={meeting.id}
                      href={`${tabHref("absensi")}&meeting=${meeting.id}`}
                      className={cn("tab-link", meeting.id === activeMeeting?.id && "active")}
                    >
                      {meeting.meeting_no}
                    </Link>
                  ))
                ) : (
                  <span className="text-xs text-muted">Belum ada pertemuan.</span>
                )}
              </div>
              {activeMeeting ? (
                <SectionCard
                  title={`Absensi pertemuan ${activeMeeting.meeting_no}`}
                  description={activeMeeting.date ? formatDate(activeMeeting.date, { long: true }) : "Tanggal belum diatur"}
                  icon={ClipboardCheck}
                >
                  {students.length ? (
                    <AttendanceSheet
                      action={saveAttendanceAction}
                      meetingId={activeMeeting.id}
                      students={students.map((student) => ({ id: student.id, name: student.name }))}
                      existing={meetingAttendance}
                    />
                  ) : (
                    <EmptyState icon={Users} title="Belum ada mahasiswa" description="Daftarkan mahasiswa ke mata kuliah ini terlebih dahulu." />
                  )}
                </SectionCard>
              ) : null}
            </>
          ) : null}

          <SectionCard
            title={manage ? "Rekap kehadiran mahasiswa" : "Riwayat kehadiran Anda"}
            description={`${attendancePercent}% kehadiran dari ${totalAttendance} catatan`}
            icon={ClipboardCheck}
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mahasiswa</th>
                    <th>Hadir</th>
                    <th>Izin</th>
                    <th>Sakit</th>
                    <th>Alfa</th>
                    <th>Sesi</th>
                    <th className="w-40">Kehadiran</th>
                  </tr>
                </thead>
                <tbody>
                  {(manage
                    ? attendanceSummary
                    : attendanceSummary.filter((row) => row.student_id === user.student_id)
                  ).map((row: any) => {
                    const pct = percentage(row.hadir, row.sessions);
                    return (
                      <tr key={row.student_id}>
                        <td>
                          <p className="font-medium text-ink">{row.name}</p>
                          {row.nim ? (
                            <p className="text-[0.68rem] text-muted">{row.nim}</p>
                          ) : null}
                        </td>
                        <td>{row.hadir}</td>
                        <td>{row.izin}</td>
                        <td>{row.sakit}</td>
                        <td>{row.alfa}</td>
                        <td>{row.sessions}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <ProgressBar value={pct} className="w-24" />
                            <span className="text-xs font-semibold text-ink">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {!manage && user.student_id ? (
            <SectionCard title="Detail per pertemuan" icon={CalendarDays}>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pertemuan</th>
                      <th>Tanggal</th>
                      <th>Topik</th>
                      <th>Status</th>
                      <th>Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(studentAttendanceDetail as any[]).map((row: any) => (
                      <tr key={row.meeting_id}>
                        <td>{row.meeting_no}</td>
                        <td>{row.date ? formatDate(row.date) : "â€”"}</td>
                        <td>{row.topic ?? "â€”"}</td>
                        <td>
                          {row.status ? (
                            <Badge tone={row.status === "hadir" ? "success" : row.status === "alfa" ? "danger" : "warning"}>
                              {ATTENDANCE_LABELS[row.status] ?? row.status}
                            </Badge>
                          ) : (
                            <span className="text-muted">Belum dicatat</span>
                          )}
                        </td>
                        <td className="text-muted">{row.note ?? "â€”"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {tab === "tugas" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Daftar tugas</h2>
              <p className="text-xs text-muted">{tasks.length} tugas Â· {tasks.filter((task) => task.status === "dibuka").length} masih dibuka</p>
            </div>
            {manage ? (
              <ModalForm
                title="Tambah tugas"
                action={createTaskAction}
                trigger={<><Plus size={14} /> Tambah tugas</>}
              >
                <input type="hidden" name="course_id" value={courseId} />
                <TaskFields />
              </ModalForm>
            ) : null}
          </div>
          {tasks.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {tasks.map((task) => {
                const due = dueLabel(task.due_date);
                return (
                  <div key={task.id} className="card card-hover flex flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Badge tone={STATUS_TONE[task.status] ?? "neutral"}>{task.status}</Badge>
                      <Badge tone={due.tone === "danger" ? "danger" : due.tone === "warning" ? "warning" : "neutral"}>{due.text}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold leading-snug text-ink">{task.title}</h3>
                    {task.description ? <p className="mt-1 text-xs leading-relaxed text-muted">{truncate(task.description, 160)}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[0.68rem] text-muted">
                      <span>Diberikan: {task.given_date ? formatDate(task.given_date) : "â€”"}</span>
                      <span>Tenggat: {task.due_date ? formatDate(task.due_date) : "â€”"}</span>
                    </div>
                    {task.attachment_id ? (
                      <a
                        href={`/api/files/${task.attachment_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 text-[0.7rem] font-medium text-primary hover:underline"
                      >
                        <Download size={12} /> {task.attachment_name}
                        {task.attachment_size ? ` (${formatBytes(task.attachment_size)})` : ""}
                      </a>
                    ) : null}
                    {manage ? (
                      <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3">
                        <ModalForm
                          title="Ubah tugas"
                          action={updateTaskAction}
                          trigger={<><Pencil size={13} /> Ubah</>}
                          triggerClassName="btn btn-sm btn-outline"
                        >
                          <input type="hidden" name="task_id" value={task.id} />
                          <TaskFields task={task} />
                        </ModalForm>
                        <form action={toggleTaskStatusAction}>
                          <input type="hidden" name="task_id" value={task.id} />
                          <button className="btn btn-sm btn-ghost">{task.status === "dibuka" ? "Tutup" : "Buka"}</button>
                        </form>
                        <ConfirmForm
                          action={deleteTaskAction}
                          message={`Hapus tugas "${task.title}"?`}
                          label={<Trash2 size={13} />}
                          className="btn btn-sm btn-danger-soft ml-auto"
                        >
                          <input type="hidden" name="task_id" value={task.id} />
                        </ConfirmForm>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={ClipboardList} title="Belum ada tugas" description={manage ? "Tambahkan tugas pertama untuk mata kuliah ini." : "Tugas akan muncul di sini setelah ditambahkan."} />
          )}
        </div>
      ) : null}

      {tab === "presentasi" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Jadwal presentasi</h2>
              <p className="text-xs text-muted">{presentations.length} sesi terjadwal</p>
            </div>
            {manage ? (
              <ModalForm
                title="Tambah presentasi"
                action={createPresentationAction}
                trigger={<><Plus size={14} /> Tambah presentasi</>}
              >
                <input type="hidden" name="course_id" value={courseId} />
                <PresentationFields />
              </ModalForm>
            ) : null}
          </div>
          {presentations.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {presentations.map((item) => (
                <div key={item.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{item.title || item.group_name || "Sesi presentasi"}</p>
                      <p className="mt-0.5 text-[0.7rem] text-muted">
                        {item.group_name ? `Kelompok ${item.group_name}` : ""}
                        {item.meeting_no ? ` Â· Pertemuan ${item.meeting_no}` : ""}
                      </p>
                    </div>
                    <Badge tone={STATUS_TONE[item.status] ?? "neutral"}>{item.status}</Badge>
                  </div>
                  <div className="mt-2.5 space-y-1 text-[0.7rem] text-muted">
                    <p>Tanggal: {item.date ? formatDate(item.date, { long: true }) : "Menyusul"}</p>
                    {item.presenters ? <p>Pemateri: {item.presenters}</p> : null}
                    {item.moderator ? <p>Moderator: {item.moderator}</p> : null}
                    {item.members ? <p>Anggota: {item.members}</p> : null}
                    {item.execution_notes ? <p className="text-ink">Catatan: {item.execution_notes}</p> : null}
                  </div>
                  {manage ? (
                    <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3">
                      <ModalForm
                        title="Ubah presentasi"
                        action={updatePresentationAction}
                        trigger={<><Pencil size={13} /> Ubah</>}
                        triggerClassName="btn btn-sm btn-outline"
                      >
                        <input type="hidden" name="presentation_id" value={item.id} />
                        <PresentationFields presentation={item} />
                      </ModalForm>
                      <form action={setPresentationStatusAction}>
                        <input type="hidden" name="presentation_id" value={item.id} />
                        <input type="hidden" name="status" value={item.status === "selesai" ? "direncanakan" : "selesai"} />
                        <button className="btn btn-sm btn-ghost">{item.status === "selesai" ? "Buka lagi" : "Selesai"}</button>
                      </form>
                      <ConfirmForm
                        action={deletePresentationAction}
                        message="Hapus jadwal presentasi ini?"
                        label={<Trash2 size={13} />}
                        className="btn btn-sm btn-danger-soft ml-auto"
                      >
                        <input type="hidden" name="presentation_id" value={item.id} />
                      </ConfirmForm>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Presentation} title="Belum ada presentasi" description="Jadwal presentasi kelompok akan tampil di sini." />
          )}
        </div>
      ) : null}

      {tab === "pengumuman" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Pengumuman</h2>
              <p className="text-xs text-muted">Informasi untuk peserta mata kuliah ini.</p>
            </div>
            {manage ? (
              <ModalForm
                title="Buat pengumuman"
                action={createAnnouncementAction}
                trigger={<><Plus size={14} /> Buat pengumuman</>}
                wide
              >
                <input type="hidden" name="course_id" value={courseId} />
                <AnnouncementFields />
              </ModalForm>
            ) : null}
          </div>
          {announcements.length ? (
            <div className="space-y-3">
              {announcements.map((item) => (
                <div key={item.id} className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", item.priority === "penting" ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary")}>
                        <Megaphone size={16} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">{item.title}</p>
                        <p className="text-[0.65rem] text-muted">
                          {item.course_name ?? "Seluruh kelas"} Â· {item.created_by_name ?? "Pengelola"} Â· {relativeTime(item.created_at)}
                        </p>
                      </div>
                    </div>
                    {item.priority === "penting" ? <Badge tone="danger">Penting</Badge> : null}
                  </div>
                  <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-ink">{item.content}</p>
                  {manage ? (
                    <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3">
                      <ModalForm
                        title="Ubah pengumuman"
                        action={updateAnnouncementAction}
                        trigger={<><Pencil size={13} /> Ubah</>}
                        triggerClassName="btn btn-sm btn-outline"
                        wide
                      >
                        <input type="hidden" name="announcement_id" value={item.id} />
                        <AnnouncementFields announcement={item} />
                      </ModalForm>
                      <ConfirmForm
                        action={deleteAnnouncementAction}
                        message={`Hapus pengumuman "${item.title}"?`}
                        label={<Trash2 size={13} />}
                        className="btn btn-sm btn-danger-soft ml-auto"
                      >
                        <input type="hidden" name="announcement_id" value={item.id} />
                      </ConfirmForm>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Megaphone} title="Belum ada pengumuman" description="Pengumuman mata kuliah akan tampil di sini." />
          )}
        </div>
      ) : null}

      {tab === "laporan" && manage ? (
        <div className="space-y-5">
          <SectionCard title="Unduh laporan" description="Ekspor data mata kuliah ini ke Excel atau PDF." icon={BarChart3}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="soft-panel p-4">
                <p className="text-xs font-semibold text-ink">Laporan absensi</p>
                <p className="mt-0.5 text-[0.7rem] text-muted">Rekap kehadiran seluruh mahasiswa.</p>
                <div className="mt-3 flex gap-2">
                  <a href={`/api/export/attendance?course=${courseId}&format=xlsx`} className="btn btn-sm btn-primary">
                    <Download size={13} /> Excel
                  </a>
                  <a href={`/api/export/attendance?course=${courseId}&format=pdf`} className="btn btn-sm btn-outline">
                    <Download size={13} /> PDF
                  </a>
                </div>
              </div>
              <div className="soft-panel p-4">
                <p className="text-xs font-semibold text-ink">Daftar tugas</p>
                <p className="mt-0.5 text-[0.7rem] text-muted">Seluruh tugas beserta tenggat.</p>
                <div className="mt-3 flex gap-2">
                  <a href={`/api/export/tugas?course=${courseId}&format=xlsx`} className="btn btn-sm btn-primary">
                    <Download size={13} /> Excel
                  </a>
                  <a href={`/api/export/tugas?course=${courseId}&format=pdf`} className="btn btn-sm btn-outline">
                    <Download size={13} /> PDF
                  </a>
                </div>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Rekap kehadiran" description={`${attendancePercent}% rata-rata kehadiran`} icon={ClipboardCheck}>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    {user.role === "admin" ? <th>NIM</th> : null}
                    <th>Nama</th>
                    <th>Hadir</th>
                    <th>Izin</th>
                    <th>Sakit</th>
                    <th>Alfa</th>
                    <th>Sesi</th>
                    <th>Kehadiran</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceSummary.map((row: any) => (
                    <tr key={row.student_id}>
                      {user.role === "admin" ? <td>{row.nim ?? "—"}</td> : null}
                      <td className="font-medium text-ink">{row.name}</td>
                      <td>{row.hadir}</td>
                      <td>{row.izin}</td>
                      <td>{row.sakit}</td>
                      <td>{row.alfa}</td>
                      <td>{row.sessions}</td>
                      <td className="font-semibold">{percentage(row.hadir, row.sessions)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
