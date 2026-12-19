export type Role = "admin" | "pj" | "mahasiswa";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin / Sekretaris Kelas",
  pj: "PJ Mata Kuliah",
  mahasiswa: "Mahasiswa",
};

export const ATTENDANCE_LABELS: Record<string, string> = {
  hadir: "Hadir",
  izin: "Izin",
  sakit: "Sakit",
  alfa: "Alfa",
};

export const DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function homeForRole(role: Role): string {
  if (role === "admin") return "/admin";
  if (role === "pj") return "/pj";
  return "/mahasiswa";
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Normalize Indonesian phone numbers to the international wa.me format. */
export function normalizeWaNumber(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8") && raw.replace(/\D/g, "").length >= 9) digits = `62${digits}`;
  if (!/^62\d{8,15}$/.test(digits)) return null;
  return digits;
}

export function whatsappHref(value: string | null | undefined, message: string): string {
  const number = normalizeWaNumber(value);
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(message)}`;
}

export function mailtoHref(
  value: string | null | undefined,
  subject: string,
  body: string,
): string {
  const email = (value ?? "").trim();
  const safe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  return `mailto:${safe}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const normalized = value.includes("T")
    ? value
    : /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T12:00:00+07:00`
      : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  value: string | Date | null | undefined,
  options?: { withYear?: boolean; long?: boolean },
): string {
  const date = toDate(value);
  if (!date) return "—";
  const withYear = options?.withYear ?? true;
  const long = options?.long ?? false;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: long ? "long" : "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTimeRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start && !end) return "Jadwal menyusul";
  if (start && end) return `${start}–${end}`;
  return start || end || "—";
}

export function relativeTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return formatDate(date);
}

export function jakartaNow(): {
  date: string;
  time: string;
  weekday: string;
  dayIndex: number;
  hour: number;
  minute: number;
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "long",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const time = `${get("hour")}:${get("minute")}`;
  const weekday = get("weekday");
  const dayIndex = DAYS.findIndex(
    (day) => day.toLowerCase() === weekday.toLowerCase(),
  );
  return {
    date,
    time,
    weekday,
    dayIndex: dayIndex >= 0 ? dayIndex : 0,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr.slice(0, 10)}T00:00:00+07:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = jakartaNow();
  const today = new Date(`${now.date}T00:00:00+07:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function dueLabel(dateStr: string | null | undefined): {
  text: string;
  tone: "muted" | "warning" | "danger" | "success";
} {
  if (!dateStr) return { text: "Tanpa tenggat", tone: "muted" };
  const days = daysUntil(dateStr);
  if (days === null) return { text: "Tanpa tenggat", tone: "muted" };
  if (days < 0) return { text: `Terlambat ${Math.abs(days)} hari`, tone: "danger" };
  if (days === 0) return { text: "Jatuh tempo hari ini", tone: "danger" };
  if (days === 1) return { text: "Besok", tone: "warning" };
  if (days <= 3) return { text: `${days} hari lagi`, tone: "warning" };
  return { text: `${days} hari lagi`, tone: "muted" };
}

export function attendanceTone(status: string) {
  if (status === "hadir") return "success" as const;
  if (status === "izin" || status === "sakit") return "warning" as const;
  return "danger" as const;
}

export function percentage(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function greeting(): string {
  const { hour } = jakartaNow();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function todayLong(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function truncate(text: string, max = 110): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export function scheduleLabel(
  day: string | null | undefined,
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const dayText = day || "Hari menyusul";
  const timeText = formatTimeRange(start, end);
  if (!day && !start) return "Jadwal menyusul";
  return `${dayText}, ${timeText}`;
}

export function nextOccurrenceLabel(
  day: string | null | undefined,
  start: string | null | undefined,
): { text: string; sortKey: number } {
  if (!day) return { text: "Jadwal menyusul", sortKey: 9999 };
  const now = jakartaNow();
  const targetDay = DAYS.findIndex((item) => item.toLowerCase() === day.toLowerCase());
  if (targetDay < 0) return { text: "Jadwal menyusul", sortKey: 9999 };
  let offset = (targetDay - now.dayIndex + 7) % 7;
  if (offset === 0 && start && start <= now.time) offset = 7;
  const sortKey = offset * 10000 + (Number((start || "23:59").replace(":", "")) || 0);
  let text = "";
  if (offset === 0) text = "Hari ini";
  else if (offset === 1) text = "Besok";
  else text = `${offset} hari lagi`;
  if (start) text += ` · ${start}`;
  return { text, sortKey };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function formatBytes(size: number | null | undefined): string {
  if (!size) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function dayShort(day: string | null | undefined): string {
  if (!day) return "—";
  return day.slice(0, 3);
}
