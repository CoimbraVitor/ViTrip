"use client";

import { useMemo, useState } from "react";
import {
  Car,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Utensils,
} from "lucide-react";
import {
  DINING_CATEGORY_LABELS,
  type DiningCategory,
  type DiningFilter,
} from "@/domain/itinerary";
import { pluralize } from "@/domain/format";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import type {
  ItineraryDayView,
  ItineraryDiningView,
} from "@/components/itinerary/DayItineraryMapView";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

interface FlattenedDiningEntry {
  dining: ItineraryDiningView;
  dayNumber: number;
  dayTitle: string;
  attractionName: string;
}

interface TripDiningTabProps {
  days: ItineraryDayView[];
  destinationContext?: { city?: string; country?: string };
  onOpenDayOnMap?: (dayNumber: number) => void;
  onDeleteDining?: (diningId: string) => void;
}

const CATEGORY_ORDER: readonly DiningCategory[] = [
  "fast_food",
  "cost_benefit",
  "must_try",
  "fine_dining",
];

function categoryBadgeStyle(category: DiningCategory): string {
  switch (category) {
    case "fast_food":
      return "bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]";
    case "cost_benefit":
      return "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]";
    case "must_try":
      return "bg-[var(--vitrip-warning-bg)] text-[var(--vitrip-warning)]";
    case "fine_dining":
      return "bg-[#1C1917] text-[#FAF7F2] dark:bg-[#F5F0E8] dark:text-[#1C1917]";
  }
}

export function TripDiningTab({
  days,
  destinationContext,
  onOpenDayOnMap,
  onDeleteDining,
}: TripDiningTabProps) {
  const [viewMode, setViewMode] = useState<"by_day" | "all">("by_day");
  const [categoryFilter, setCategoryFilter] = useState<DiningFilter>("all");
  const [dayFilter, setDayFilter] = useState<number | "all">("all");

  const allEntries = useMemo<FlattenedDiningEntry[]>(() => {
    const list: FlattenedDiningEntry[] = [];
    for (const day of days) {
      for (const attr of day.attractions) {
        for (const dining of attr.diningOptions) {
          list.push({
            dining,
            dayNumber: day.dayNumber,
            dayTitle: day.title,
            attractionName: attr.name,
          });
        }
      }
    }
    return list;
  }, [days]);

  const countsByCategory = useMemo(() => {
    const counts: Record<DiningCategory, number> = {
      fast_food: 0,
      cost_benefit: 0,
      must_try: 0,
      fine_dining: 0,
    };
    for (const entry of allEntries) {
      if (dayFilter !== "all" && entry.dayNumber !== dayFilter) continue;
      counts[entry.dining.category] = (counts[entry.dining.category] ?? 0) + 1;
    }
    return counts;
  }, [allEntries, dayFilter]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (categoryFilter !== "all" && entry.dining.category !== categoryFilter) {
        return false;
      }
      if (dayFilter !== "all" && entry.dayNumber !== dayFilter) {
        return false;
      }
      return true;
    });
  }, [allEntries, categoryFilter, dayFilter]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<
      number,
      { dayNumber: number; dayTitle: string; entries: FlattenedDiningEntry[] }
    >();
    for (const entry of filteredEntries) {
      const existing = groups.get(entry.dayNumber);
      if (existing) {
        existing.entries.push(entry);
      } else {
        groups.set(entry.dayNumber, {
          dayNumber: entry.dayNumber,
          dayTitle: entry.dayTitle,
          entries: [entry],
        });
      }
    }
    return Array.from(groups.values()).sort(
      (a, b) => a.dayNumber - b.dayNumber
    );
  }, [filteredEntries]);

  if (allEntries.length === 0) {
    return (
      <section
        data-testid="trip-dining-empty"
        className="vitrip-card rounded-2xl border-dashed p-6 text-center"
      >
        <Utensils
          className="mx-auto h-6 w-6 text-[var(--vitrip-muted)]"
          aria-hidden="true"
        />
        <h2 className="mt-2.5 text-base font-semibold text-[var(--vitrip-text)]">
          Nenhum restaurante recomendado ainda
        </h2>
        <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
          Gere ou refaça o roteiro em Mapa & Roteiro para receber opções
          econômicas, custo-benefício, indispensáveis e famosas por toda a viagem.
        </p>
        {onOpenDayOnMap ? (
          <button
            type="button"
            onClick={() => onOpenDayOnMap(days[0]?.dayNumber ?? 1)}
            className="vitrip-press mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Ir para Mapa & Roteiro
          </button>
        ) : null}
      </section>
    );
  }

  function renderDiningItem(entry: FlattenedDiningEntry) {
    const { dining, dayNumber, attractionName } = entry;
    const mapsUrl = buildGoogleMapsUrl({
      query: dining.name,
      city: destinationContext?.city,
      country: destinationContext?.country,
      latitude: dining.latitude,
      longitude: dining.longitude,
    });

    return (
      <li
        key={dining.id}
        data-testid={`dining-guide-item-${dining.id}`}
        className="py-4 first:pt-1 last:pb-0"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
                {dining.name}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${categoryBadgeStyle(
                  dining.category
                )}`}
              >
                {DINING_CATEGORY_LABELS[dining.category]}
              </span>
              {dining.priceRange ? (
                <span className="text-xs font-semibold text-[var(--vitrip-muted)] tabular-nums">
                  {dining.priceRange}
                </span>
              ) : null}
            </div>

            {/* Clear location anchor: Day + nearby attraction + walking time */}
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--vitrip-muted)]">
              <span className="inline-flex items-center gap-1 text-[var(--vitrip-accent-ink)]">
                <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Dia {dayNumber} · Perto de {attractionName} ({dining.walkingMinutes} min a pé)
                </span>
              </span>
              {dining.address ? <span>· {dining.address}</span> : null}
            </p>

            {dining.specialty ? (
              <p className="text-xs font-medium text-[var(--vitrip-text)]">
                {dining.specialty}
              </p>
            ) : null}

            {dining.whyRecommended ? (
              <p className="text-xs leading-relaxed text-[var(--vitrip-muted)]">
                <strong className="font-semibold text-[var(--vitrip-secondary)]">
                  Por que vale a pena:
                </strong>{" "}
                {dining.whyRecommended}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Maps
              <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
            </a>
            <a
              href={buildUberUrl({
                latitude: dining.latitude,
                longitude: dining.longitude,
                nickname: dining.name,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              <Car className="h-3.5 w-3.5" aria-hidden="true" />
              Uber
            </a>
            {onOpenDayOnMap ? (
              <button
                type="button"
                onClick={() => onOpenDayOnMap(dayNumber)}
                className="vitrip-press inline-flex min-h-11 items-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Dia {dayNumber}
              </button>
            ) : null}
            {onDeleteDining ? (
              <ConfirmActionButton
                label={`Remover ${dining.name}`}
                confirmLabel="Remover"
                ariaLabel={`Remover ${dining.name}`}
                iconOnly
                onConfirm={() => onDeleteDining(dining.id)}
              />
            ) : null}
          </div>
        </div>
      </li>
    );
  }

  return (
    <div data-testid="trip-dining-tab" className="space-y-5">
      {/* Header + View switcher + Category & Day filters */}
      <section className="vitrip-card rounded-2xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold tracking-tight text-[var(--vitrip-text)]">
              Guia de restaurantes da viagem
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)] tabular-nums">
              {pluralize(allEntries.length, "lugar recomendado", "lugares recomendados")} em{" "}
              {pluralize(days.length, "dia", "dias")} — navegue por dia ou explore todos juntos para comer onde der vontade.
            </p>
          </div>

          {/* Toggle: Grouped by Day vs Flat Trip-Wide List */}
          <div
            role="group"
            aria-label="Modo de visualização dos restaurantes"
            className="inline-flex shrink-0 rounded-xl bg-[var(--vitrip-surface-subtle)] p-1"
          >
            <button
              type="button"
              data-testid="dining-view-by-day"
              aria-pressed={viewMode === "by_day"}
              onClick={() => setViewMode("by_day")}
              className={`vitrip-press min-h-11 rounded-lg px-3.5 text-xs font-semibold ${
                viewMode === "by_day"
                  ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                  : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              Por dia
            </button>
            <button
              type="button"
              data-testid="dining-view-all"
              aria-pressed={viewMode === "all"}
              onClick={() => setViewMode("all")}
              className={`vitrip-press min-h-11 rounded-lg px-3.5 text-xs font-semibold ${
                viewMode === "all"
                  ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                  : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              Todos da viagem
            </button>
          </div>
        </div>

        {/* Category Filter Pills (4 balanced tiers) */}
        <div
          className="mt-4 flex flex-wrap items-center gap-1.5"
          aria-label="Filtrar restaurantes por faixa e estilo"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold tabular-nums ${
              categoryFilter === "all"
                ? "bg-[var(--vitrip-accent)] text-white"
                : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
            }`}
          >
            Todos ({allEntries.filter((e) => dayFilter === "all" || e.dayNumber === dayFilter).length})
          </button>

          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat}
              type="button"
              data-testid={`dining-filter-${cat}`}
              onClick={() => setCategoryFilter(cat)}
              aria-pressed={categoryFilter === cat}
              className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold tabular-nums ${
                categoryFilter === cat
                  ? "bg-[var(--vitrip-accent)] text-white"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              }`}
            >
              {DINING_CATEGORY_LABELS[cat]} ({countsByCategory[cat]})
            </button>
          ))}
        </div>

        {/* Optional Day Filter strip */}
        {days.length > 1 ? (
          <div
            className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--vitrip-divider)] pt-3"
            aria-label="Filtrar por dia"
          >
            <button
              type="button"
              onClick={() => setDayFilter("all")}
              aria-pressed={dayFilter === "all"}
              className={`vitrip-press min-h-10 rounded-xl px-3 text-xs font-semibold ${
                dayFilter === "all"
                  ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                  : "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              Todos os dias
            </button>
            {days.map((d) => (
              <button
                key={d.dayNumber}
                type="button"
                onClick={() => setDayFilter(d.dayNumber)}
                aria-pressed={dayFilter === d.dayNumber}
                className={`vitrip-press min-h-10 rounded-xl px-3 text-xs font-semibold tabular-nums ${
                  dayFilter === d.dayNumber
                    ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                    : "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                }`}
              >
                Dia {d.dayNumber}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {/* Filtered Results */}
      {filteredEntries.length === 0 ? (
        <div className="vitrip-card rounded-2xl border-dashed p-6 text-center text-sm text-[var(--vitrip-muted)]">
          Nenhum restaurante encontrado para esse filtro. Experimente selecionar{" "}
          <strong>Todos</strong> ou <strong>Todos os dias</strong>.
        </div>
      ) : viewMode === "by_day" ? (
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <section
              key={group.dayNumber}
              data-testid={`dining-day-group-${group.dayNumber}`}
              className="vitrip-card rounded-2xl p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--vitrip-divider)] pb-3">
                <h3 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
                  Dia {group.dayNumber}: {group.dayTitle}
                </h3>
                <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                  {pluralize(group.entries.length, "opção", "opções")}
                </span>
              </div>
              <ul className="mt-2 divide-y divide-[var(--vitrip-divider)]">
                {group.entries.map(renderDiningItem)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <section
          data-testid="dining-all-list"
          className="vitrip-card rounded-2xl p-5"
        >
          <ul className="divide-y divide-[var(--vitrip-divider)]">
            {filteredEntries.map(renderDiningItem)}
          </ul>
        </section>
      )}
    </div>
  );
}
