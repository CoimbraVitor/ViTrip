"use client";

import Link from "next/link";
import { AlertTriangle, KeyRound, RotateCcw } from "lucide-react";

export interface UiAiError {
  message: string;
  actionHint?: string;
  needsSettings?: boolean;
}

export function AiErrorCallout({
  error,
  onRetry,
  retrying = false,
}: {
  error: UiAiError;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      data-testid="ai-error-callout"
      className="rounded-2xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] p-4 text-sm"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-danger)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold text-[var(--vitrip-text)]">
            {error.message}
          </p>
          {error.actionHint ? (
            <p className="text-xs text-[var(--vitrip-muted)]">
              {error.actionHint}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-2">
            {onRetry ? (
              <button
                type="button"
                disabled={retrying}
                onClick={onRetry}
                className="vitrip-press inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Tentar novamente
              </button>
            ) : null}

            {error.needsSettings ? (
              <Link
                href="/settings"
                prefetch={false}
                className="vitrip-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Configurar chave em /settings
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
