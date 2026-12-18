"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";

interface ConfirmActionButtonProps {
  label: string;
  confirmLabel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  iconOnly?: boolean;
  size?: "sm" | "md";
  tone?: "danger" | "accent";
  icon?: "trash" | "refresh";
  onConfirm?: () => void;
  formAction?: () => Promise<void> | void;
  testId?: string;
}

/**
 * Accessible two-step inline confirmation for destructive or overwriting actions (Vercel Web Guidelines).
 * Prevents accidental single-tap deletion or itinerary overwrite without blocking browser alert dialogs.
 */
export function ConfirmActionButton({
  label,
  confirmLabel = "Confirmar",
  ariaLabel,
  disabled = false,
  iconOnly = false,
  size = "md",
  tone = "danger",
  icon = "trash",
  onConfirm,
  formAction,
  testId,
}: ConfirmActionButtonProps) {
  const [armed, setArmed] = useState(false);
  const IconComp = icon === "refresh" ? RefreshCw : Trash2;
  const idleToneClasses =
    tone === "accent"
      ? "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
      : "border-[var(--vitrip-danger-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)]";
  const confirmToneClasses =
    tone === "accent"
      ? "bg-[var(--vitrip-accent)] text-white hover:bg-[var(--vitrip-accent-hover)]"
      : "bg-[var(--vitrip-danger-solid)] text-white hover:bg-[var(--vitrip-danger-solid-hover)]";

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 6000);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setArmed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [armed]);

  if (!armed) {
    return (
      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        onClick={() => setArmed(true)}
        aria-label={ariaLabel ?? label}
        className={`vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border font-semibold disabled:opacity-50 ${idleToneClasses} ${
          iconOnly
            ? "min-w-11 px-0"
            : size === "sm"
              ? "px-3.5 text-xs"
              : "px-4 text-sm"
        }`}
      >
        <IconComp className="h-4 w-4 shrink-0" aria-hidden="true" />
        {iconOnly ? null : <span>{label}</span>}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-live="polite"
      aria-label={`Confirmar: ${ariaLabel ?? label}`}
      className="inline-flex flex-wrap items-center gap-1.5"
    >
      {formAction ? (
        <form action={formAction}>
          <button
            type="submit"
            disabled={disabled}
            data-testid={testId ? `${testId}-confirm` : undefined}
            className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-60 ${confirmToneClasses}`}
          >
            <IconComp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{confirmLabel}</span>
          </button>
        </form>
      ) : (
        <button
          type="button"
          disabled={disabled}
          data-testid={testId ? `${testId}-confirm` : undefined}
          onClick={() => {
            setArmed(false);
            onConfirm?.();
          }}
          className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-60 ${confirmToneClasses}`}
        >
          <IconComp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{confirmLabel}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => setArmed(false)}
        className="vitrip-press inline-flex min-h-11 items-center rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
      >
        Cancelar
      </button>
    </div>
  );
}
