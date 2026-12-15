import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock3,
  MapPin,
  Megaphone,
  Presentation,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import type { Course, AnnouncementRow, PresentationRow, TaskRow } from "@/lib/data";
import { Badge, ProgressBar } from "@/components/ui/primitives";
import {
  cn,
  dueLabel,
  formatDate,
  percentage,
  relativeTime,
  scheduleLabel,
  truncate,
} from "@/lib/utils";

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link
      href={`/kelas/${course.id}`}
      className="card card-hover group flex h-full flex-col overflow-hidden"
    >
      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-primary-soft text-primary">
            <BookOpen size={20} strokeWidth={1.8} />
          </span>
          <div className="flex items-center gap-1.5">
            {course.code ? <Badge>{course.code}</Badge> : null}
            <ArrowUpRight
              size={17}
              className="text-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
            />
          </div>
        </div>
        <h3 className="mt-4 text-[0.98rem] font-semibold leading-snug text-ink">
          {course.name}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <UserRound size={13} /> {course.lecturer}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[0.72rem] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={12} /> {scheduleLabel(course.day, course.start_time, course.end_time)}
          </span>
          {course.room ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={12} /> {course.room}
            </span>
          ) : null}
          {course.online_link ? (
            <span className="inline-flex items-center gap-1.5 text-primary">
              <Video size={12} /> Daring
            </span>
          ) : null}
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line bg-surface-2/50 px-5 py-3 text-[0.7rem] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Users size={12} /> {course.student_count} mahasiswa
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList size={12} /> {course.open_tasks} tugas aktif
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          PJ: <span className="font-medium text-ink">{course.pj_name ?? "belum diatur"}</span>
        </span>
      </div>
    </Link>
  );
}

export function CourseListCard({
  course,
  attendancePercent,
  href,
}: {
  course: Course;
  attendancePercent?: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="card card-hover flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-primary-soft text-primary">
          <BookOpen size={20} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-ink">{course.name}</p>
            {course.code ? <Badge>{course.code}</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-muted">
            {course.lecturer} · {scheduleLabel(course.day, course.start_time, course.end_time)}
          </p>
          <p className="mt-1 text-[0.7rem] text-muted">
            {course.student_count} mahasiswa · PJ {course.pj_name ?? "belum diatur"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 sm:flex-none sm:flex-col sm:items-end">
        {typeof attendancePercent === "number" ? (
          <div className="min-w-[110px] flex-1 sm:w-[130px]">
            <div className="flex items-center justify-between text-[0.65rem] text-muted">
              <span>Kehadiran</span>
              <span className="font-semibold text-ink">{attendancePercent}%</span>
            </div>
            <ProgressBar value={attendancePercent} className="mt-1.5" />
          </div>
        ) : null}
        <span className="btn btn-sm btn-soft">
          Buka <ArrowUpRight size={14} />
        </span>
      </div>
    </Link>
  );
}

export function ScheduleList({
  courses,
  emptyText = "Belum ada jadwal pada semester aktif.",
}: {
  courses: Course[];
  emptyText?: string;
}) {
  if (courses.length === 0) {
    return <p className="py-6 text-center text-xs text-muted">{emptyText}</p>;
  }
  return (
    <div className="space-y-2">
      {courses.map((course) => (
        <Link
          key={course.id}
          href={`/kelas/${course.id}`}
          className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition hover:border-line hover:bg-surface-2"
        >
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-primary-soft text-[0.62rem] font-bold uppercase text-primary">
            {course.day?.slice(0, 3) ?? "—"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-ink">
              {course.name}
            </span>
            <span className="mt-0.5 flex items-center gap-2 text-[0.68rem] text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock3 size={11} />
                {course.start_time ?? "—"}
                {course.end_time ? `–${course.end_time}` : ""}
              </span>
              {course.room ? <span>· {course.room}</span> : null}
            </span>
          </span>
          <ArrowUpRight size={14} className="flex-none text-muted" />
        </Link>
      ))}
    </div>
  );
}

export function TaskListItem({ task }: { task: TaskRow }) {
  const due = dueLabel(task.due_date);
  return (
    <Link
      href={`/kelas/${task.course_id}?tab=tugas`}
      className="flex items-start gap-3 rounded-xl border border-transparent px-2 py-2.5 transition hover:border-line hover:bg-surface-2"
    >
      <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-warning-soft text-warning">
        <ClipboardList size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-ink">
          {task.title}
        </span>
        <span className="mt-0.5 block truncate text-[0.68rem] text-muted">
          {task.course_name}
        </span>
      </span>
      <span
        className={cn(
          "badge flex-none",
          due.tone === "danger" && "badge-danger",
          due.tone === "warning" && "badge-warning",
        )}
      >
        {due.text}
      </span>
    </Link>
  );
}

export function PresentationListItem({ item }: { item: PresentationRow }) {
  return (
    <Link
      href={`/kelas/${item.course_id}?tab=presentasi`}
      className="flex items-start gap-3 rounded-xl border border-transparent px-2 py-2.5 transition hover:border-line hover:bg-surface-2"
    >
      <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-primary-soft text-primary">
        <Presentation size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-ink">
          {item.title || item.group_name || "Sesi presentasi"}
        </span>
        <span className="mt-0.5 block truncate text-[0.68rem] text-muted">
          {item.course_name}
          {item.moderator ? ` · Moderator: ${item.moderator}` : ""}
        </span>
      </span>
      <span className="flex-none text-right">
        <span className="block text-[0.68rem] font-semibold text-ink">
          {formatDate(item.date, { withYear: false })}
        </span>
        <span className="mt-0.5 block text-[0.62rem] text-muted">
          Pertemuan {item.meeting_no ?? "—"}
        </span>
      </span>
    </Link>
  );
}

export function AnnouncementListItem({
  item,
  href,
}: {
  item: AnnouncementRow;
  href?: string;
}) {
  const content = (
    <div className="flex items-start gap-3 rounded-xl border border-transparent px-2 py-2.5 transition hover:border-line hover:bg-surface-2">
      <span
        className={cn(
          "grid h-9 w-9 flex-none place-items-center rounded-xl",
          item.priority === "penting"
            ? "bg-danger-soft text-danger"
            : "bg-primary-soft text-primary",
        )}
      >
        <Megaphone size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-ink">
            {item.title}
          </span>
          {item.priority === "penting" ? (
            <Badge tone="danger">Penting</Badge>
          ) : null}
        </span>
        <span className="mt-0.5 block text-[0.68rem] text-muted">
          {truncate(item.content, 90)}
        </span>
        <span className="mt-1 block text-[0.62rem] text-muted/80">
          {item.course_name ?? "Seluruh kelas"} · {relativeTime(item.created_at)}
        </span>
      </span>
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

export function AttendanceRing({
  value,
  size = 104,
  label = "Kehadiran",
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  return (
    <div
      className="relative flex-none rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--primary) ${Math.min(100, Math.max(0, value))}%, color-mix(in srgb, var(--line) 70%, transparent) 0)`,
      }}
    >
      <div className="absolute inset-[9px] flex flex-col items-center justify-center rounded-full bg-surface text-center">
        <span className="text-lg font-bold leading-none text-ink">{value}%</span>
        <span className="mt-1 text-[0.56rem] uppercase tracking-[0.1em] text-muted">
          {label}
        </span>
      </div>
    </div>
  );
}

export function AttendanceBars({
  rows,
}: {
  rows: Array<{ course_name: string; course_id: string; records: number; present: number }>;
}) {
  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted">
        Belum ada absensi yang tercatat.
      </p>
    );
  }
  return (
    <div className="space-y-3.5">
      {rows.map((row) => {
        const pct = percentage(row.present, row.records);
        return (
          <div key={row.course_id}>
            <div className="flex items-center justify-between gap-3 text-[0.72rem]">
              <span className="truncate font-medium text-ink">{row.course_name}</span>
              <span className="flex-none text-muted">
                {row.records ? `${pct}%` : "Belum ada data"}
              </span>
            </div>
            <ProgressBar value={pct} className="mt-1.5" />
          </div>
        );
      })}
    </div>
  );
}
