"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "./ThemeProvider";

const THEME_LABELS: Record<ThemePreference, string> = {
  light: "Claro",
  dark: "Escuro",
  system: "Sistema",
};

export function ThemeHeaderButton() {
  const { preference, resolvedTheme, cyclePreference } = useTheme();

  return (
    <button
      type="button"
      onClick={cyclePreference}
      data-testid="theme-toggle-button"
      data-theme-preference={preference}
      data-theme-resolved={resolvedTheme}
      aria-label={`Alternar tema (atual: ${THEME_LABELS[preference]})`}
      title={`Tema: ${THEME_LABELS[preference]} (clique para alternar)`}
      className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-2.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
    >
      {preference === "system" ? (
        <Monitor className="h-4 w-4 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
      ) : resolvedTheme === "dark" ? (
        <Moon className="h-4 w-4 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{THEME_LABELS[preference]}</span>
    </button>
  );
}

export function ThemeSegmentedControl() {
  const { preference, setPreference } = useTheme();

  const options: Array<{
    id: ThemePreference;
    label: string;
    Icon: typeof Sun;
  }> = [
    { id: "light", label: "Claro", Icon: Sun },
    { id: "dark", label: "Escuro", Icon: Moon },
    { id: "system", label: "Sistema", Icon: Monitor },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Aparência do ViTrip"
      className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--vitrip-surface-subtle)] p-1"
    >
      {options.map(({ id, label, Icon }) => {
        const active = preference === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(id)}
            className={`vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
              active
                ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
