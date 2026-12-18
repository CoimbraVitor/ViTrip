"use client";

import { ChevronDown } from "lucide-react";
import { formatTripDateRange } from "@/domain/trip";

export interface TripHeroMetric {
  label: string;
  value: string;
}

interface TripHeroBannerProps {
  title: string;
  destination: string;
  country?: string;
  startDate: string;
  endDate: string;
  subtitleSuffix?: string;
  notes?: string;
  metrics: readonly TripHeroMetric[];
}

export function computeTripDurationDays(
  startDate: string,
  endDate: string
): number | null {
  const s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate.trim());
  if (!s || !e) return null;
  const startMs = Date.UTC(Number(s[1]), Number(s[2]) - 1, Number(s[3]));
  const endMs = Date.UTC(Number(e[1]), Number(e[2]) - 1, Number(e[3]));
  const diff = Math.round((endMs - startMs) / 86_400_000) + 1;
  return diff >= 1 ? diff : null;
}

export function TripHeroBanner({
  title,
  destination,
  country,
  startDate,
  endDate,
  subtitleSuffix,
  notes,
  metrics,
}: TripHeroBannerProps) {
  const locationText = country ? `${destination}, ${country}` : destination;
  const dateRangeText = formatTripDateRange(startDate, endDate);

  return (
    <section
      aria-label="Cabeçalho da viagem"
      className="vitrip-hero-surface rounded-2xl border border-[var(--vitrip-border)] p-5 sm:p-7"
    >
      <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[var(--vitrip-text)] leading-[1.12] sm:text-4xl">
        {title}
      </h1>

      <p className="mt-2 text-sm font-medium text-[var(--vitrip-accent-ink)] tabular-nums">
        <span>{locationText}</span>
        <span aria-hidden="true" className="mx-1.5 opacity-55">
          ·
        </span>
        <span>{dateRangeText}</span>
        {subtitleSuffix ? (
          <>
            <span aria-hidden="true" className="mx-1.5 opacity-55">
              ·
            </span>
            <span className="text-[var(--vitrip-muted)]">{subtitleSuffix}</span>
          </>
        ) : null}
      </p>

      {metrics.length > 0 ? (
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[var(--vitrip-divider)] pt-4 sm:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="min-w-0">
              <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
                {metric.label}
              </dt>
              <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--vitrip-text)] tabular-nums">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {notes ? (
        <details className="vitrip-disclosure group mt-4 border-t border-[var(--vitrip-divider)] pt-3">
          <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
            <span>Notas da viagem</span>
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--vitrip-muted)]">
            {notes}
          </p>
        </details>
      ) : null}
    </section>
  );
}
