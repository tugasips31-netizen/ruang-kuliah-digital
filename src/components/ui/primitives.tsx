import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BookOpen, GraduationCap, Search, Sparkles } from "lucide-react";
import { CampusScene, type SceneKind } from "@/components/mascot/campus-scene";
import { cn, initials } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  scene = "default",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  scene?: SceneKind;
}) {
  return (
    <section className="page-hero card animate-up relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full opacity-35 blur-3xl" style={{ background: "var(--glow-1)" }} />
      <div className="pointer-events-none absolute -bottom-24 left-10 h-52 w-52 rounded-full opacity-30 blur-3xl" style={{ background: "var(--glow-3)" }} />
      <div className="pointer-events-none absolute right-5 top-5 hidden select-none sm:block scene-orbit">
        <span className="grid h-11 w-11 place-items-center rounded-2xl border border-line/70 bg-surface/85 text-warning shadow-[0_10px_20px_-12px_rgba(90,70,120,0.35)] backdrop-blur">
          <Sparkles size={18} />
        </span>
      </div>
      <div className="pointer-events-none absolute right-24 top-16 hidden select-none md:block scene-orbit-delayed">
        <span className="grid h-10 w-10 place-items-center rounded-2xl border border-line/70 bg-surface/85 text-primary shadow-[0_10px_20px_-12px_rgba(90,70,120,0.35)] backdrop-blur">
          <BookOpen size={17} />
        </span>
      </div>
      <CampusScene kind={scene} className="page-hero-scene pointer-events-none" />
      <div className="relative grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line/70 bg-surface/75 px-3 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-primary shadow-sm backdrop-blur">
                <GraduationCap size={12} /> {eyebrow}
              </span>
            ) : null}
            <span className="text-[0.64rem] text-muted">Ruang Kuliah Digital</span>
          </div>
          <h1 className="display mt-3 text-[1.7rem] leading-tight text-ink sm:text-[2rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end xl:max-w-[520px]">
            {actions}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function Card({
  children,
  className,
  hover,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div className={cn("card", hover && "card-hover", className)}>{children}</div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  icon: Icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: LucideIcon;
}) {
  return (
    <Card className={cn("flex h-full flex-col", className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-primary-soft text-primary">
              <Icon size={17} strokeWidth={1.9} />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-[0.95rem] font-semibold text-ink">{title}</h2>
            {description ? (
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {action ? <div className="flex-none">{action}</div> : null}
      </div>
      <div className="flex-1 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
    </Card>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: "primary" | "success" | "warning" | "danger" | "neutral";
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
    neutral: "bg-surface-2 text-muted",
  };
  return (
    <div className="card card-hover flex items-start gap-3.5 p-4 sm:p-5">
      <span
        className={cn(
          "grid h-11 w-11 flex-none place-items-center rounded-2xl",
          tones[tone],
        )}
      >
        <Icon size={20} strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-muted">
          {label}
        </p>
        <p className="mt-1 text-[1.45rem] font-bold leading-none tracking-tight text-ink">
          {value}
        </p>
        {hint ? <p className="mt-1.5 text-[0.72rem] text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}

export function Avatar({
  name,
  size = 38,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn("avatar-initial", className)}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  return (
    <span className={cn("badge", tone !== "neutral" && `badge-${tone}`, className)}>
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("progress", className)} role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${safe}%` }} />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={24} strokeWidth={1.7} />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Alert({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    info: "bg-primary-soft text-ink border-primary/20",
    success: "bg-success-soft text-ink border-success/25",
    warning: "bg-warning-soft text-ink border-warning/25",
    danger: "bg-danger-soft text-ink border-danger/25",
  } as const;
  return (
    <div
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed",
        tones[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DetailRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-2", className)}>
      <span className="text-xs text-muted">{label}</span>
      <span className="max-w-[62%] text-right text-xs font-medium text-ink">
        {children}
      </span>
    </div>
  );
}

export function SearchForm({
  action,
  defaultValue,
  placeholder = "Cari…",
  hidden = {},
  className,
}: {
  action: string;
  defaultValue?: string;
  placeholder?: string;
  hidden?: Record<string, string | undefined>;
  className?: string;
}) {
  return (
    <form action={action} className={cn("relative", className)}>
      {Object.entries(hidden).map(([key, value]) =>
        value ? <input key={key} type="hidden" name={key} value={value} /> : null,
      )}
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="field pl-9"
        aria-label={placeholder}
      />
    </form>
  );
}

export function Tabs({
  items,
  className,
}: {
  items: Array<{ href: string; label: string; active: boolean; icon?: LucideIcon }>;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto pb-1", className)}>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn("tab-link", item.active && "active")}
          >
            {Icon ? <Icon size={14} /> : null}
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

export function ToneDot({ tone = "primary" }: { tone?: string }) {
  const colors: Record<string, string> = {
    primary: "var(--primary)",
    success: "var(--success)",
    warning: "var(--warning)",
    danger: "var(--danger)",
    muted: "var(--muted)",
  };
  return (
    <span
      className="dot"
      style={{ background: colors[tone] ?? colors.primary }}
    />
  );
}
