"use client";

import {
  AlertTriangle,
  BedDouble,
  CalendarCheck,
  Car,
  Clock,
  Flame,
  Landmark,
  MapPin,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import {
  DINING_CATEGORY_LABELS,
  type DiningCategory,
  type MapHotelPoint,
  type ResolvedRouteOrigin,
} from "@/domain/itinerary";
import { formatDistanceKm } from "@/domain/format";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import type { MapAttractionPin, MapDiningPin } from "./TripDayMapClient";

type MapStopDiningPin = MapDiningPin & {
  whyRecommended?: string;
  closedDay?: string | null;
  reservationTip?: string | null;
};

const DINING_BADGE_CLASS: Record<DiningCategory, string> = {
  fast_food: "vitrip-badge-economico",
  cost_benefit: "vitrip-badge-custo",
  must_try: "vitrip-badge-indispensavel",
  fine_dining: "vitrip-badge-especial",
};

interface MapStopSheetProps {
  activeHotel: MapHotelPoint | null;
  activeAttraction: MapAttractionPin | null;
  activeDining: MapStopDiningPin | null;
  activeDistanceKm: number | null;
  resolvedOrigin: ResolvedRouteOrigin;
  hasSafeHotel: boolean;
  destinationContext?: { city?: string; country?: string };
  onClose: () => void;
}

export function MapStopSheet({
  activeHotel,
  activeAttraction,
  activeDining,
  activeDistanceKm,
  resolvedOrigin,
  hasSafeHotel,
  destinationContext,
  onClose,
}: MapStopSheetProps) {
  if (!activeHotel && !activeAttraction && !activeDining) return null;

  const mapsTarget = activeHotel
    ? {
        query: activeHotel.name,
        latitude: activeHotel.latitude,
        longitude: activeHotel.longitude,
        nickname: activeHotel.name,
      }
    : activeAttraction
      ? {
          query: activeAttraction.name,
          latitude: activeAttraction.latitude,
          longitude: activeAttraction.longitude,
          nickname: activeAttraction.name,
        }
      : {
          query: activeDining!.name,
          latitude: activeDining!.latitude,
          longitude: activeDining!.longitude,
          nickname: activeDining!.name,
        };

  return (
    <div
      data-testid="map-floating-sheet"
      className="vitrip-glass-strong vitrip-sheet-enter absolute inset-x-3 bottom-3 z-[1100] max-h-[75%] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--vitrip-border)] p-3.5 shadow-[0_8px_24px_rgba(28,25,23,0.18)] sm:left-3 sm:right-auto sm:w-[380px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {activeHotel ? (
            <>
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                Hotel base · Opção {activeHotel.optionLabel}
              </p>
              <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
                {activeHotel.name}
              </h3>
              {activeHotel.address ? (
                <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                  {activeHotel.address}
                </p>
              ) : null}
            </>
          ) : activeAttraction ? (
            <>
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                Parada #{activeAttraction.orderIndex}
                {activeDistanceKm !== null &&
                (resolvedOrigin.mode === "gps" ||
                  (resolvedOrigin.mode === "hotel" && hasSafeHotel))
                  ? ` · ${formatDistanceKm(activeDistanceKm)} ${resolvedOrigin.mode === "gps" ? "de você" : "do hotel"}`
                  : ""}
              </p>
              <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
                {activeAttraction.name}
              </h3>
              {activeAttraction.bestTimeToVisit ? (
                <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                  Melhor horário: {activeAttraction.bestTimeToVisit}
                </p>
              ) : null}
            </>
          ) : activeDining ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${DINING_BADGE_CLASS[activeDining.category]}`}
                >
                  {activeDining.category === "must_try" ? (
                    <Flame className="h-3 w-3" aria-hidden="true" />
                  ) : activeDining.category === "fine_dining" ? (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Utensils className="h-3 w-3" aria-hidden="true" />
                  )}
                  {DINING_CATEGORY_LABELS[activeDining.category]}
                </span>
                {activeDistanceKm !== null ? (
                  <span className="font-mono-spec text-[11px] font-semibold text-[var(--vitrip-muted)]">
                    {formatDistanceKm(activeDistanceKm)}
                  </span>
                ) : null}
              </div>
              <h3 className="font-display mt-1.5 text-base font-bold leading-snug text-[var(--vitrip-text)]">
                {activeDining.name}
              </h3>
              <p className="font-mono-spec mt-0.5 text-xs font-semibold text-[var(--vitrip-muted)] tabular-nums">
                {activeDining.priceRange} · {activeDining.walkingMinutes} min a pé
              </p>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do pino"
          className="vitrip-press flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {activeDining?.specialty ? (
        <div
          data-testid="map-dining-specialty"
          className="mt-2.5 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--vitrip-text)] dark:bg-[var(--vitrip-surface-subtle)]"
        >
          <strong className="font-bold text-[var(--vitrip-accent-ink)]">
            O que pedir:
          </strong>{" "}
          {activeDining.specialty}
        </div>
      ) : null}

      {activeDining?.whyRecommended ? (
        <p
          data-testid="map-dining-why"
          className="mt-2 text-[13px] leading-relaxed text-[var(--vitrip-muted)]"
        >
          <strong className="font-bold text-[var(--vitrip-text)]">
            Por que vale:
          </strong>{" "}
          {activeDining.whyRecommended}
        </p>
      ) : null}

      {activeDining && (activeDining.closedDay || activeDining.reservationTip) ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {activeDining.closedDay ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              {activeDining.closedDay}
            </span>
          ) : null}
          {activeDining.reservationTip ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-secondary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-secondary)]">
              <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              {activeDining.reservationTip}
            </span>
          ) : null}
        </div>
      ) : null}

      {activeAttraction?.physicalEffortWarning ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-2 text-xs text-[var(--vitrip-text)]">
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-warning)]"
            aria-hidden="true"
          />
          <span>{activeAttraction.physicalEffortWarning}</span>
        </p>
      ) : null}

      <div className="mt-3 flex gap-2">
        <a
          href={buildGoogleMapsUrl({
            query: mapsTarget.query,
            city: destinationContext?.city,
            country: destinationContext?.country,
            latitude: mapsTarget.latitude,
            longitude: mapsTarget.longitude,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Google Maps
        </a>
        <a
          href={buildUberUrl({
            latitude: mapsTarget.latitude,
            longitude: mapsTarget.longitude,
            nickname: mapsTarget.nickname,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <Car className="h-3.5 w-3.5" aria-hidden="true" />
          Uber
        </a>
      </div>
    </div>
  );
}
