"use client";

import Link from "next/link";
import {
  Car,
  ChevronDown,
  Compass,
  ExternalLink,
  Footprints,
  Globe,
  MapPin,
  Plane,
  Plus,
  Ticket,
} from "lucide-react";
import type { NextTripOption } from "@/domain/next-trip";
import { pluralize } from "@/domain/format";
import { buildGoogleMapsUrl } from "@/domain/trip";

interface NextTripOptionCardProps {
  index: number;
  option: NextTripOption;
  noCar: boolean;
  durationDays?: number;
}

const COVER_GRADIENTS = [
  "from-[#B12400] via-[#D63C18] to-[#4A170D]",
  "from-[#005F9D] via-[#0B779B] to-[#123047]",
  "from-[#742412] via-[#92400E] to-[#271814]",
] as const;

function buildPlanTripHref(
  option: NextTripOption,
  durationDays?: number
): string {
  const params = new URLSearchParams({ plan: "1" });
  const daysSuffix =
    durationDays && durationDays >= 2 ? `, ${durationDays} dias` : "";
  params.set("title", `${option.destination}${daysSuffix}`);
  params.set("destination", option.destination);
  if (option.country) params.set("country", option.country);

  const noteParts = [
    option.bestDates ? `Melhor época: ${option.bestDates}` : "",
    option.budgetBreakdown?.totalPerPerson || option.estimatedBudget
      ? `Orçamento estimado: ${option.budgetBreakdown?.totalPerPerson || option.estimatedBudget}`
      : "",
    option.howToGetThere ? `Como chegar: ${option.howToGetThere}` : "",
  ].filter(Boolean);

  if (noteParts.length > 0) {
    params.set("notes", noteParts.join(" · "));
  }
  return `/trips?${params.toString()}`;
}

export function NextTripOptionCard({
  index,
  option,
  noCar,
  durationDays,
}: NextTripOptionCardProps) {
  const destinationMapsUrl = buildGoogleMapsUrl({
    query: option.destination,
    country: option.country,
  });
  const planHref = buildPlanTripHref(option, durationDays);

  const activities = option.concreteActivities ?? [];
  const breakdown = option.budgetBreakdown;
  const totalDisplay = breakdown?.totalPerPerson || option.estimatedBudget;
  const coverGradient = COVER_GRADIENTS[index % COVER_GRADIENTS.length];

  return (
    <article
      data-testid={`next-trip-option-${index + 1}`}
      className="vitrip-card group overflow-hidden rounded-[24px]"
    >
      {/* Dramatic Full-Bleed Cover Photo with Floating Budget & Season Pills (GetYourGuide style) */}
      <div
        className={`relative h-[220px] w-full overflow-hidden bg-gradient-to-br sm:h-[250px] ${coverGradient}`}
      >
        {option.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={option.imageUrl}
            alt={`${option.destination}, ${option.country}`}
            loading="eager"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(255,218,210,0.22),transparent_55%)]"
          >
            <Compass className="h-14 w-14 text-white/25" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/25"
        />

        {/* Top Floating Pills: Estimated Budget + Best Season */}
        <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
          {totalDisplay ? (
            <span className="font-mono-spec rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#271814] shadow-sm">
              {totalDisplay}
            </span>
          ) : (
            <span />
          )}
          {option.bestDates ? (
            <span className="rounded-full bg-[var(--vitrip-accent)] px-3 py-1 text-xs font-bold text-white shadow-sm">
              {option.bestDates}
            </span>
          ) : null}
        </div>

        {/* Bottom-Left Editorial Title over Scrim */}
        <div className="absolute right-4 bottom-3.5 left-4">
          <p className="font-mono-spec text-[11px] font-bold uppercase tracking-wider text-[#FFB4A3]">
            {index + 1}. Destino recomendado
          </p>
          <h3 className="font-display mt-0.5 text-2xl font-bold leading-tight text-white sm:text-[28px]">
            {option.destination}
            {option.country ? ` · ${option.country}` : ""}
          </h3>
          {option.imageAttribution ? (
            <p className="mt-0.5 truncate text-[10px] font-medium text-white/70">
              Foto: {option.imageAttribution}
            </p>
          ) : null}
        </div>
      </div>

      {/* Card Body */}
      <div className="space-y-4 p-4 sm:p-5">
        {/* Concise Flight / Road Route + Ticket Pill */}
        {option.howToGetThere || option.transportEstimate ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5">
            {noCar ? (
              <Plane
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-secondary)]"
                aria-hidden="true"
              />
            ) : (
              <Car
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-secondary)]"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1 text-xs leading-relaxed">
              {option.howToGetThere ? (
                <p className="font-medium text-[var(--vitrip-text)]">
                  <strong className="font-bold">Como chegar:</strong>{" "}
                  {option.howToGetThere}
                </p>
              ) : null}
              {option.transportEstimate ? (
                <p className="font-mono-spec inline-flex items-start gap-1.5 font-bold text-[var(--vitrip-accent-ink)]">
                  <Ticket
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{option.transportEstimate}</span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Crisp 3-Column Budget Breakdown */}
        {breakdown ? (
          <dl
            data-testid={`next-trip-budget-${index + 1}`}
            className="grid grid-cols-1 gap-x-5 gap-y-2.5 border-t border-[var(--vitrip-divider)] pt-3.5 sm:grid-cols-3"
          >
            <div>
              <dt className="text-xs font-semibold text-[var(--vitrip-muted)]">
                Passagem / Transporte
              </dt>
              <dd className="font-mono-spec mt-0.5 text-xs font-bold text-[var(--vitrip-text)]">
                {breakdown.transport}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[var(--vitrip-muted)]">
                Hospedagem
              </dt>
              <dd className="font-mono-spec mt-0.5 text-xs font-bold text-[var(--vitrip-text)]">
                {breakdown.lodging}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[var(--vitrip-muted)]">
                Alimentação &amp; Passeios
              </dt>
              <dd className="font-mono-spec mt-0.5 text-xs font-bold text-[var(--vitrip-text)]">
                {breakdown.foodAndActivities}
              </dd>
            </div>
          </dl>
        ) : null}

        {/* Concrete Places & Activities with Direct Google Maps Links */}
        {activities.length > 0 ? (
          <div className="border-t border-[var(--vitrip-divider)] pt-3.5">
            <h4 className="text-xs font-bold tracking-tight text-[var(--vitrip-text)]">
              O que fazer lá (
              {pluralize(activities.length, "lugar concreto", "lugares concretos")}
              )
            </h4>
            <ul
              data-testid={`next-trip-activities-${index + 1}`}
              className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2"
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
                    className="flex items-start justify-between gap-2 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-bg)] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <p className="text-xs font-bold text-[var(--vitrip-text)]">
                          {act.name}
                        </p>
                        <span className="font-mono-spec rounded-full bg-[var(--vitrip-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
                          {act.estimatedCost}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                        {act.description}
                      </p>
                    </div>

                    <a
                      href={placeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir ${act.name} no Google Maps`}
                      className="vitrip-press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--vitrip-accent-soft)] px-2.5 text-[11px] font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-accent)] hover:text-white"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Maps
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {/* Prominent Primary CTA + Secondary Maps Pill */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link
            href={planHref}
            prefetch={false}
            data-testid={`next-trip-plan-btn-${index + 1}`}
            className="vitrip-press inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            Planejar esta viagem
          </Link>

          <a
            href={destinationMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`next-trip-dest-maps-${index + 1}`}
            className="vitrip-press inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Maps
            <ExternalLink className="h-3 w-3 opacity-75" aria-hidden="true" />
          </a>
        </div>

        {/* Progressive disclosure: Group fit & mobility */}
        <details className="vitrip-disclosure group border-t border-[var(--vitrip-divider)] pt-2">
          <summary className="flex min-h-10 cursor-pointer items-center justify-between text-xs font-bold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
            <span>Por que combina com o grupo &amp; mobilidade</span>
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

        {/* Progressive disclosure: Grounded research sources */}
        {option.sources && option.sources.length > 0 ? (
          <details
            data-testid={`next-trip-sources-${index + 1}`}
            className="vitrip-disclosure group border-t border-[var(--vitrip-divider)] pt-2"
          >
            <summary className="flex min-h-10 cursor-pointer items-center justify-between text-xs font-bold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span className="inline-flex items-center gap-1.5">
                <Globe
                  className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                Fontes da pesquisa ({option.sources.length})
              </span>
              <ChevronDown
                className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2 pb-1">
              {option.sources.map((src, sIdx) => (
                <li key={`${src.url}-${sIdx}`}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:border-[var(--vitrip-accent-ink)]"
                  >
                    <span>{src.title}</span>
                    <ExternalLink
                      className="h-3 w-3 opacity-75"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </article>
  );
}
