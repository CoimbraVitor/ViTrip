"use client";

import {
  CalendarDays,
  Car,
  ChevronDown,
  ExternalLink,
  Footprints,
  MapPin,
  Plane,
  Ticket,
  Wallet,
} from "lucide-react";
import type { NextTripOption } from "@/domain/next-trip";
import { buildGoogleMapsUrl } from "@/domain/trip";

interface NextTripOptionCardProps {
  index: number;
  option: NextTripOption;
  noCar: boolean;
}

export function NextTripOptionCard({
  index,
  option,
  noCar,
}: NextTripOptionCardProps) {
  const destinationMapsUrl = buildGoogleMapsUrl({
    query: option.destination,
    country: option.country,
  });

  const activities = option.concreteActivities ?? [];
  const breakdown = option.budgetBreakdown;
  const totalDisplay = breakdown?.totalPerPerson || option.estimatedBudget;

  return (
    <article
      data-testid={`next-trip-option-${index + 1}`}
      className="vitrip-card rounded-2xl p-5 sm:p-6"
    >
      {/* Header: Destination + Country + Google Maps shortcut */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
            {index + 1}. {option.destination}
          </h3>
          <p className="text-xs font-medium text-[var(--vitrip-muted)]">
            {option.country}
          </p>
        </div>

        <a
          href={destinationMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid={`next-trip-dest-maps-${index + 1}`}
          className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Ver no Maps
          <ExternalLink className="h-3 w-3 opacity-75" aria-hidden="true" />
        </a>
      </div>

      {/* Key metrics: Best dates + Estimated total */}
      <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
        <p className="inline-flex items-start gap-1.5 font-semibold text-[var(--vitrip-accent-ink)]">
          <CalendarDays
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{option.bestDates}</span>
        </p>
        <p className="inline-flex items-start gap-1.5 font-semibold text-[var(--vitrip-text)] tabular-nums">
          <Wallet
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)]"
            aria-hidden="true"
          />
          <span>{totalDisplay}</span>
        </p>
      </div>

      {/* How to get there + Ticket / Transport Estimate */}
      {option.howToGetThere || option.transportEstimate ? (
        <div className="mt-4 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3.5">
          <div className="flex items-start gap-2.5">
            {noCar ? (
              <Plane
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                aria-hidden="true"
              />
            ) : (
              <Car
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1 text-xs leading-relaxed">
              {option.howToGetThere ? (
                <p className="text-[var(--vitrip-text)]">
                  <strong className="font-semibold">Como chegar:</strong>{" "}
                  {option.howToGetThere}
                </p>
              ) : null}
              {option.transportEstimate ? (
                <p className="inline-flex items-start gap-1.5 font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
                  <Ticket
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{option.transportEstimate}</span>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Approximate Budget Breakdown */}
      {breakdown ? (
        <div
          data-testid={`next-trip-budget-${index + 1}`}
          className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-2.5">
            <p className="text-[11px] font-medium text-[var(--vitrip-muted)]">
              Passagem / Transporte
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
              {breakdown.transport}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-2.5">
            <p className="text-[11px] font-medium text-[var(--vitrip-muted)]">
              Hospedagem
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
              {breakdown.lodging}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-2.5">
            <p className="text-[11px] font-medium text-[var(--vitrip-muted)]">
              Alimentação & Passeios
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
              {breakdown.foodAndActivities}
            </p>
          </div>
        </div>
      ) : null}

      {/* Concrete places & activities with direct Google Maps links */}
      {activities.length > 0 ? (
        <div className="mt-4 border-t border-[var(--vitrip-divider)] pt-4">
          <h4 className="text-xs font-semibold tracking-tight text-[var(--vitrip-text)]">
            O que fazer lá ({activities.length} lugares concretos)
          </h4>
          <ul
            data-testid={`next-trip-activities-${index + 1}`}
            className="mt-2.5 divide-y divide-[var(--vitrip-divider)]"
          >
            {activities.map((act, actIdx) => {
              const placeUrl = buildGoogleMapsUrl({
                query: act.mapsQuery?.trim() || act.name,
                city: act.mapsQuery ? undefined : option.destination,
                country: act.mapsQuery ? undefined : option.country,
              });
              return (
                <li
                  key={`${option.destination}-act-${actIdx}`}
                  className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-sm font-semibold text-[var(--vitrip-text)]">
                        {act.name}
                      </p>
                      <span className="rounded-full bg-[var(--vitrip-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)] tabular-nums">
                        {act.estimatedCost}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                      {act.description}
                    </p>
                  </div>

                  <a
                    href={placeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Abrir ${act.name} no Google Maps`}
                    className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:border-[var(--vitrip-accent-ink)]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Maps
                    <ExternalLink
                      className="h-3 w-3 opacity-75"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Progressive disclosure: Group fit & mobility */}
      <details className="vitrip-disclosure group mt-4 border-t border-[var(--vitrip-divider)] pt-2.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
          <span>Por que combina com o grupo & mobilidade</span>
          <ChevronDown
            className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--vitrip-muted)]">
          <p className="text-[var(--vitrip-text)]">{option.justification}</p>
          <p>
            <strong className="text-[var(--vitrip-text)]">Para o grupo:</strong>{" "}
            {option.personaHighlights}
          </p>
          <p className="flex items-start gap-1.5">
            <Footprints
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
              aria-hidden="true"
            />
            <span>{option.mobilityFit}</span>
          </p>
        </div>
      </details>
    </article>
  );
}
