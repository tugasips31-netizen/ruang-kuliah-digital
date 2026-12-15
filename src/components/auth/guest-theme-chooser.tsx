"use client";

import { useState } from "react";
import {
  THEMES,
  applyThemeToDocument,
  type ThemeId,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

export function GuestThemeChooser({
  initialTheme,
}: {
  initialTheme: ThemeId;
}) {
  const [current, setCurrent] = useState<ThemeId>(initialTheme);

  function choose(theme: ThemeId) {
    setCurrent(theme);
    applyThemeToDocument(theme, { cookie: true });
  }

  return (
    <div className="flex items-center justify-center gap-1.5">
      {THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          onClick={() => choose(theme.id)}
          className={cn(
            "grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110",
            current === theme.id && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
          )}
          style={{ background: theme.colors[1] }}
          title={theme.name}
          aria-label={`Gunakan tema ${theme.name}`}
        />
      ))}
    </div>
  );
}
