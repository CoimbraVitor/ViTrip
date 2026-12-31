"use client";

import { ChevronDown, MapPin } from "lucide-react";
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
      className="vitrip-hero-surface rounded-[24px] border border-[var(--vitrip-border)] p-4 shadow-[var(--vitrip-shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vitrip-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--vitrip-accent-ink)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{locationText}</span>
        </span>
        <span className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-1 text-xs font-semibold text-[var(--vitrip-muted)]">
          {dateRangeText}
        </span>
        {subtitleSuffix ? (
          <span className="text-xs font-semibold text-[var(--vitrip-muted)]">
            {subtitleSuffix}
          </span>
        ) : null}
      </div>

      <h1 className="font-display mt-2.5 text-[26px] font-bold leading-[1.12] tracking-tight text-[var(--vitrip-text)] sm:text-4xl">
        {title}
      </h1>

      {metrics.length > 0 ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2.5 border-t border-[var(--vitrip-divider)] pt-3.5 sm:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="min-w-0">
              <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
                {metric.label}
              </dt>
              <dd className="font-mono-spec mt-0.5 truncate text-xs font-bold text-[var(--vitrip-text)] sm:text-sm">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {notes ? (
        <details className="vitrip-disclosure group mt-3.5 border-t border-[var(--vitrip-divider)] pt-2.5">
          <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-bold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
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
