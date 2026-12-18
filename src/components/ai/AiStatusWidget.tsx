"use client";

import { Activity, ExternalLink, RefreshCw } from "lucide-react";
import {
  useAiStatus,
  type AiConnectionHealth,
  type AiKeySource,
} from "./AiStatusProvider";

const HEALTH_META: Record<
  AiConnectionHealth,
  { label: string; dotClass: string; badgeClass: string }
> = {
  active: {
    label: "Ativa",
    dotClass: "bg-emerald-500",
    badgeClass:
      "bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)] border-[var(--vitrip-success-border)]",
  },
  demo: {
    label: "Modo Demo",
    dotClass: "bg-[var(--vitrip-accent)]",
    badgeClass:
      "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] border-[var(--vitrip-curiosity-border)]",
  },
  quota_exceeded: {
    label: "Cota atingida (429)",
    dotClass: "bg-amber-500",
    badgeClass:
      "bg-[var(--vitrip-warning-bg)] text-[var(--vitrip-warning)] border-[var(--vitrip-warning-border)]",
  },
  invalid_key: {
    label: "Chave inválida",
    dotClass: "bg-red-500",
    badgeClass:
      "bg-[var(--vitrip-danger-bg)] text-[var(--vitrip-danger)] border-[var(--vitrip-danger-border)]",
  },
  unconfigured: {
    label: "Sem chave",
    dotClass: "bg-zinc-400",
    badgeClass:
      "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] border-[var(--vitrip-border)]",
  },
};

const SOURCE_LABELS: Record<AiKeySource, string> = {
  byok: "Sua chave (BYOK)",
  server_env: "Chave do servidor",
  mock: "Simulado (0 tokens)",
  demo: "Simulado (0 tokens)",
  unconfigured: "Não configurada",
};

export function AiStatusWidget({ compact = false }: { compact?: boolean }) {
  const {
    health,
    keySource,
    keyLast4,
    sessionCalls,
    monthlyCalls,
    checking,
    lastCheckMessage,
    verifyNow,
  } = useAiStatus();

  const meta = HEALTH_META[health];

  return (
    <div
      data-testid="ai-status-widget"
      data-ai-health={health}
      className={`rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] ${
        compact ? "p-3.5" : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vitrip-text)]">
          <Activity
            className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
            aria-hidden="true"
          />
          <span>Status da IA</span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
          {meta.label}
        </span>
      </div>

      <dl className="mt-2.5 space-y-1 text-xs text-[var(--vitrip-muted)] tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt>Origem</dt>
          <dd className="font-semibold text-[var(--vitrip-text)]">
            {SOURCE_LABELS[keySource]}
            {keySource === "byok" && keyLast4 ? ` (••${keyLast4})` : ""}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt>Consumo local</dt>
          <dd className="font-semibold text-[var(--vitrip-text)]">
            {monthlyCalls} no mês · {sessionCalls} na sessão
          </dd>
        </div>
      </dl>

      {lastCheckMessage ? (
        <p className="mt-2 text-xs font-medium text-[var(--vitrip-text)]">
          {lastCheckMessage}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={checking}
          aria-busy={checking}
          onClick={verifyNow}
          className="vitrip-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[var(--vitrip-accent-ink)] ${
              checking ? "animate-spin" : ""
            }`}
            aria-hidden="true"
          />
          {checking ? "Verificando..." : "Verificar agora"}
        </button>

        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="vitrip-press inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          Painel AI Studio
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
