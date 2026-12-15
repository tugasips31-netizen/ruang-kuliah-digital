"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Palette } from "lucide-react";
import { saveThemeAction } from "@/lib/actions/auth";
import { THEMES, applyThemeToDocument, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

export function ThemePicker({
  initialTheme,
  variant = "grid",
  compact = false,
}: {
  initialTheme: ThemeId;
  variant?: "grid" | "list";
  compact?: boolean;
}) {
  const [current, setCurrent] = useState<ThemeId>(initialTheme);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function choose(theme: ThemeId) {
    setCurrent(theme);
    setError("");
    applyThemeToDocument(theme);
    startTransition(async () => {
      const result = await saveThemeAction(theme);
      if (!result.ok) setError(result.message);
    });
  }

  if (variant === "list") {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between px-1 pb-1.5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted">
            <Palette size={13} /> Tema tampilan
          </p>
          {pending ? <Loader2 size={12} className="animate-spin text-muted" /> : null}
        </div>
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            onClick={() => choose(theme.id)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors",
              current === theme.id
                ? "bg-primary-soft text-ink"
                : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <span className="theme-swatch h-5 w-5" style={{ background: theme.colors[1] }} />
            <span className="flex-1 font-medium">{theme.name}</span>
            {current === theme.id ? <Check size={14} className="text-primary" /> : null}
          </button>
        ))}
        {error ? <p className="px-1 pt-1 text-[0.68rem] text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div>
      <div
        className={cn(
          "grid gap-2.5",
          compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            onClick={() => choose(theme.id)}
            aria-pressed={current === theme.id}
            className={cn(
              "group flex items-center gap-3 rounded-2xl border p-3 text-left transition-all",
              current === theme.id
                ? "border-primary bg-primary-soft/60 shadow-sm"
                : "border-line bg-surface hover:border-primary/40 hover:bg-surface-2",
            )}
          >
            <span className="relative flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-xl border border-line/80">
              <span
                className="absolute inset-0"
                style={{ background: theme.colors[0] }}
              />
              <span
                className="absolute -bottom-2 -right-2 h-7 w-7 rounded-full"
                style={{ background: theme.colors[1] }}
              />
              <span
                className="absolute left-2 top-2 h-3.5 w-3.5 rounded-full"
                style={{ background: theme.colors[2] }}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                {theme.name}
                {current === theme.id ? (
                  <Check size={13} className="text-primary" />
                ) : null}
              </span>
              <span className="mt-0.5 block text-[0.7rem] leading-snug text-muted">
                {theme.description}
              </span>
            </span>
            {pending && current === theme.id ? (
              <Loader2 size={13} className="animate-spin text-muted" />
            ) : null}
          </button>
        ))}
      </div>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
    </div>
  );
}
