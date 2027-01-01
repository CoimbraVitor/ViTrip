"use client";

import { CheckCheck, CloudSun } from "lucide-react";
import type { AggregatedCountryEssentials } from "@/domain/country-essentials";
import { CountryFlag } from "@/components/ui/CountryFlag";

export interface BeforeDepartureNoticeProps {
  aggregatedCountries: AggregatedCountryEssentials;
  weatherNotice: string | null;
  noticesRead: boolean;
  reviewingNotices: boolean;
  onMarkRead: () => void;
  onToggleReview: (open: boolean) => void;
}

export function BeforeDepartureNotice({
  aggregatedCountries,
  weatherNotice,
  noticesRead,
  reviewingNotices,
  onMarkRead,
  onToggleReview,
}: BeforeDepartureNoticeProps) {
  const hasAnyContent =
    aggregatedCountries.countries.length > 0 || Boolean(weatherNotice);

  if (!hasAnyContent) return null;

  const showExpanded = !noticesRead || reviewingNotices;
  const countryNames = aggregatedCountries.countries
    .map((c) => c.name)
    .join(", ");

  if (!showExpanded) {
    return (
      <div
        data-testid="essentials-notices-collapsed"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 py-2 text-xs text-[var(--vitrip-muted)]"
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <CheckCheck
            className="h-4 w-4 text-[var(--vitrip-success)]"
            aria-hidden="true"
          />
          Avisos de embarque lidos
          {countryNames ? ` (${countryNames})` : ""}
        </span>
        <button
          type="button"
          data-testid="essentials-review-notices-btn"
          onClick={() => onToggleReview(true)}
          className="vitrip-press min-h-11 rounded-lg px-2.5 font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
        >
          Rever avisos
        </button>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="essentials-notices-heading"
      data-testid="essentials-notices-banner"
      className="rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {aggregatedCountries.countries.length > 0 ? (
              <div className="flex items-center gap-1.5">
                {aggregatedCountries.countries.map((c) => (
                  <CountryFlag
                    key={c.code}
                    code={c.code}
                    name={c.name}
                    className="h-5 w-7 rounded-md"
                  />
                ))}
              </div>
            ) : null}
            <h2
              id="essentials-notices-heading"
              className="text-base font-bold tracking-tight text-[var(--vitrip-text)]"
            >
              Antes de embarcar
            </h2>
          </div>
          {countryNames ? (
            <p className="text-xs font-medium text-[var(--vitrip-muted)]">
              Informações práticas para brasileiros em {countryNames}
            </p>
          ) : null}
        </div>

        {!noticesRead ? (
          <button
            type="button"
            data-testid="essentials-mark-read-btn"
            onClick={onMarkRead}
            className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Marcar como lido
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onToggleReview(false)}
            className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            Recolher
          </button>
        )}
      </div>

      <dl className="mt-3.5 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)] text-sm">
        {aggregatedCountries.documentSummary ? (
          <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
              Documentos
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
              {aggregatedCountries.documentSummary}
            </dd>
          </div>
        ) : null}

        {aggregatedCountries.powerSummary ? (
          <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
              Tomadas e energia
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
              {aggregatedCountries.powerSummary}
            </dd>
          </div>
        ) : null}

        {aggregatedCountries.currencySummary ? (
          <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
              Moeda e fuso
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
              <span className="font-semibold">
                {aggregatedCountries.currencySummary}
              </span>
              {aggregatedCountries.timezoneSummary
                ? ` · ${aggregatedCountries.timezoneSummary}`
                : ""}
            </dd>
          </div>
        ) : null}

        {weatherNotice ? (
          <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
            <dt className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--vitrip-secondary)]">
              <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
              Clima previsto
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
              {weatherNotice}
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
