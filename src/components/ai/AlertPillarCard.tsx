"use client";

import {
  CalendarClock,
  ChevronDown,
  CloudRain,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import {
  ALERT_PILLAR_LABELS,
  getAlertPillar,
  type AlertCategory,
  type AlertPillar,
  type AlertSeverity,
  type AlertSource,
} from "@/domain/ai";

interface AlertPillarCardProps {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendation: string;
  sources?: AlertSource[];
  sourceLabel?: string;
}

const PILLAR_ICON: Record<AlertPillar, typeof CloudRain> = {
  clima: CloudRain,
  seguranca: ShieldAlert,
  logistica: CalendarClock,
};

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  critical: "Crítico",
  warning: "Atenção",
  info: "Informativo",
};

export function AlertPillarCard({
  id,
  category,
  severity,
  title,
  description,
  recommendation,
  sources = [],
  sourceLabel,
}: AlertPillarCardProps) {
  const pillar = getAlertPillar({ category, title });
  const Icon = PILLAR_ICON[pillar];
  const isCritical = severity === "critical";
  const isWarn = severity === "warning";

  const surfaceClass = isCritical
    ? "border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)]"
    : isWarn
      ? "border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)]"
      : "vitrip-card";

  const iconColor = isCritical
    ? "text-[var(--vitrip-danger)]"
    : isWarn
      ? "text-[var(--vitrip-warning)]"
      : "text-[var(--vitrip-accent-ink)]";

  return (
    <article
      data-testid="trip-alert-card"
      data-alert-pillar={pillar}
      className={`rounded-2xl border p-4 ${surfaceClass}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface)] ${iconColor}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wide ${iconColor}`}
            >
              {ALERT_PILLAR_LABELS[pillar]} · {SEVERITY_LABEL[severity]}
            </span>
          </div>

          <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
            {title}
          </h3>

          {recommendation ? (
            <p className="mt-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
              Ação sugerida: {recommendation}
            </p>
          ) : null}

          <details className="vitrip-disclosure group mt-2">
            <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span>Ver detalhes</span>
              <ChevronDown
                className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--vitrip-text)]">
              {description}
            </p>
            {sourceLabel ? (
              <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
                {sourceLabel}
              </p>
            ) : null}
            {sources.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-3">
                {sources.map((src, idx) =>
                  src.url ? (
                    <a
                      key={`${id}-src-${idx}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      {src.title}
                    </a>
                  ) : (
                    <span
                      key={`${id}-src-${idx}`}
                      className="text-xs text-[var(--vitrip-muted)]"
                    >
                      {src.title}
                    </span>
                  )
                )}
              </div>
            ) : null}
          </details>
        </div>
      </div>
    </article>
  );
}
