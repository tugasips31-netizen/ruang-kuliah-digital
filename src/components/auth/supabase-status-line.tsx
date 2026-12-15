import type { SupabaseStatus } from "@/lib/supabase/status";

/**
 * Small readiness indicator for the login page. It reports whether the
 * Supabase project is connected, without exposing any credential or changing
 * the access-code login flow (the local database is still the auth source).
 */
export function SupabaseStatusLine({ status }: { status: SupabaseStatus }) {
  const view = {
    connected: {
      dot: "bg-success",
      label: "Supabase terhubung",
    },
    unreachable: {
      dot: "bg-warning",
      label: "Supabase belum dapat dijangkau",
    },
    unconfigured: {
      dot: "bg-muted/50",
      label: "Supabase belum dikonfigurasi · login memakai database lokal",
    },
  }[status];

  return (
    <p className="flex items-center justify-center gap-1.5 text-center text-[0.62rem] leading-relaxed text-muted/80">
      <span aria-hidden="true" className={`h-1.5 w-1.5 flex-none rounded-full ${view.dot}`} />
      <span>{view.label}</span>
    </p>
  );
}
