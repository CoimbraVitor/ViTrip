"use client";

import { ArrowRight, Car, Compass, ExternalLink, MapPin, Plane } from "lucide-react";
import {
  formatRouteDistanceKm,
  formatRouteDuration,
  type TripRouteSegment,
} from "@/domain/essentials";

export interface TripRoutesSectionProps {
  routeSegments: readonly TripRouteSegment[];
}

export function TripRoutesSection({ routeSegments }: TripRoutesSectionProps) {
  if (routeSegments.length === 0) return null;

  return (
    <section
      aria-labelledby="essentials-routes-heading"
      data-testid="essentials-routes-section"
      className="vitrip-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-accent-ink)]">
          <Compass className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="essentials-routes-heading"
            className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
          >
            Trajetos da viagem
          </h2>
          <p className="text-xs text-[var(--vitrip-muted)]">
            Deslocamentos reais entre suas cidades, aeroportos e hospedagens
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-3">
        {routeSegments.map((seg) => {
          const distLabel = formatRouteDistanceKm(seg.distanceKm);
          const durationLabel = formatRouteDuration(seg.durationMinutes);

          let metricLine: string | null = null;
          if (seg.distanceSource === "osrm" && distLabel && durationLabel) {
            metricLine = `${distLabel} · ${durationLabel} de carro`;
          } else if (seg.distanceSource === "geodesic" && distLabel) {
            metricLine = `${distLabel} em linha reta`;
          }

          return (
            <li
              key={seg.id}
              data-testid={`route-segment-${seg.id}`}
              className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-4"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--vitrip-surface)] text-[var(--vitrip-secondary)]">
                  {seg.kind === "airport_transfer" ? (
                    <Plane className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Car className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--vitrip-text)]">
                    <span>{seg.fromLabel}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)]"
                      aria-hidden="true"
                    />
                    <span>{seg.toLabel}</span>
                  </p>

                  {metricLine || seg.subtitle ? (
                    <p className="mt-1 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                      {[metricLine, seg.subtitle].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={seg.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <MapPin
                    className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  />
                  <span>Google Maps</span>
                  <ExternalLink
                    className="h-3 w-3 text-[var(--vitrip-muted)]"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href={seg.rome2RioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-secondary)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ônibus / Carro (Rome2Rio)</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
