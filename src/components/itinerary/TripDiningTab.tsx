"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  Car,
  Clock,
  Compass,
  ExternalLink,
  Flame,
  MapPin,
  Navigation,
  Sparkles,
  Utensils,
} from "lucide-react";
import { UNVERIFIED_AI_BADGE_LABEL } from "@/domain/existence-gate";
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
      return "vitrip-badge-economico";
    case "cost_benefit":
      return "vitrip-badge-custo";
    case "must_try":
      return "vitrip-badge-indispensavel";
    case "fine_dining":
      return "vitrip-badge-especial";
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
      if (
        categoryFilter !== "all" &&
        entry.dining.category !== categoryFilter
      ) {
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
        className="vitrip-card rounded-[24px] border-dashed p-8 text-center"
      >
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]">
          <Utensils className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display text-lg font-bold text-[var(--vitrip-text)]">
          Nenhum restaurante recomendado ainda
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--vitrip-muted)]">
          Gere ou refaça o roteiro em Mapa &amp; Roteiro para receber opções
          econômicas, custo-benefício, imperdíveis e especiais por toda a
          viagem.
        </p>
        {onOpenDayOnMap ? (
          <button
            type="button"
            onClick={() => onOpenDayOnMap(days[0]?.dayNumber ?? 1)}
            className="vitrip-press mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-xs font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Ir para Mapa &amp; Roteiro
          </button>
        ) : null}
      </section>
    );
  }

  function renderDiningCard(entry: FlattenedDiningEntry) {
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
        className="flex flex-col justify-between gap-3 rounded-[20px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-4 shadow-[var(--vitrip-shadow-card)] transition-[border-color] hover:border-[var(--vitrip-accent-ink)]"
      >
        <div className="space-y-2">
          {/* Tier Badge + Price Level Row */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${categoryBadgeStyle(
                dining.category
              )}`}
            >
              {dining.category === "must_try" ? (
                <Flame className="h-3 w-3" aria-hidden="true" />
              ) : dining.category === "fine_dining" ? (
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              ) : null}
              {DINING_CATEGORY_LABELS[dining.category]}
            </span>

            {dining.priceRange ? (
              <span className="font-mono-spec rounded-full bg-[var(--vitrip-surface-low)] px-2.5 py-0.5 text-xs font-bold text-[var(--vitrip-text)]">
                {dining.priceRange}
              </span>
            ) : null}
          </div>

          {/* Restaurant Name + Spatial Anchor */}
          <div>
            <h3 className="font-display text-[17px] font-bold leading-snug text-[var(--vitrip-text)]">
              {dining.name}
            </h3>
            <p className="font-mono-spec mt-1 flex items-start gap-1.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
              <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                Dia {dayNumber} · Perto de {attractionName} ·{" "}
                {dining.walkingMinutes} min a pé
              </span>
            </p>
          </div>

          {dining.specialty ? (
            <div
              data-testid={`dining-specialty-${dining.id}`}
              className="rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--vitrip-text)] dark:bg-[var(--vitrip-surface-subtle)]"
            >
              <strong className="font-bold text-[var(--vitrip-accent-ink)]">
                O que pedir:
              </strong>{" "}
              {dining.specialty}
            </div>
          ) : null}

          {dining.whyRecommended ? (
            <p
              data-testid={`dining-why-${dining.id}`}
              className="text-[13px] leading-relaxed text-[var(--vitrip-muted)]"
            >
              <strong className="font-bold text-[var(--vitrip-text)]">
                Por que vale:
              </strong>{" "}
              {dining.whyRecommended}
            </p>
          ) : null}

          {dining.closedDay || dining.reservationTip ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {dining.closedDay ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {dining.closedDay}
                </span>
              ) : null}
              {dining.reservationTip ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-secondary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-secondary)]">
                  <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {dining.reservationTip}
                </span>
              ) : null}
            </div>
          ) : null}

          {dining.verificationStatus === "unverified_ai" ? (
            <p
              data-testid={`dining-unverified-badge-${dining.id}`}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-warning)]"
            >
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{UNVERIFIED_AI_BADGE_LABEL}</span>
            </p>
          ) : null}
        </div>

        {/* 1-Tap Action Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--vitrip-divider)] pt-2.5">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--vitrip-accent)] px-3.5 text-xs font-bold text-white hover:bg-[var(--vitrip-accent-hover)]"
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
            className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <Car className="h-3.5 w-3.5" aria-hidden="true" />
            Uber
          </a>

          {onOpenDayOnMap ? (
            <button
              type="button"
              onClick={() => onOpenDayOnMap(dayNumber)}
              className="vitrip-press font-mono-spec inline-flex min-h-11 items-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:border-[var(--vitrip-accent-ink)]"
            >
              Dia {dayNumber}
            </button>
          ) : null}

          {onDeleteDining ? (
            <div className="ml-auto">
              <ConfirmActionButton
                label={`Remover ${dining.name}`}
                confirmLabel="Remover"
                ariaLabel={`Remover ${dining.name}`}
                iconOnly
                onConfirm={() => onDeleteDining(dining.id)}
              />
            </div>
          ) : null}
        </div>
      </li>
    );
  }

  return (
    <div data-testid="trip-dining-tab" className="space-y-5">
      {/* Header + Segmented View Toggle + 4 Color-Coded Tier Pills + Day Strip */}
      <section className="vitrip-card rounded-[24px] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-display text-xl font-bold tracking-tight text-[var(--vitrip-text)] sm:text-2xl">
                Guia de restaurantes
              </h2>
              <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                {pluralize(allEntries.length, "local", "locais")}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Veja por dia ou explore todos juntos para comer onde der vontade.
            </p>
          </div>

          {/* Segmented Control: Por dia vs Todos da viagem */}
          <div
            role="group"
            aria-label="Modo de visualização dos restaurantes"
            className="grid shrink-0 grid-cols-2 gap-1 rounded-full bg-[var(--vitrip-surface-subtle)] p-1"
          >
            <button
              type="button"
              data-testid="dining-view-by-day"
              aria-pressed={viewMode === "by_day"}
              onClick={() => setViewMode("by_day")}
              className={`vitrip-press vitrip-tab-slide min-h-10 rounded-full px-4 text-xs font-bold ${
                viewMode === "by_day"
                  ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-sm"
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
              className={`vitrip-press vitrip-tab-slide min-h-10 rounded-full px-4 text-xs font-bold ${
                viewMode === "all"
                  ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-sm"
                  : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              Todos da viagem
            </button>
          </div>
        </div>

        {/* 4 Distinct Proposta A Tier Filter Pills */}
        <div
          className="vitrip-tabs-scroll mt-4 flex items-center gap-1.5 pb-0.5"
          aria-label="Filtrar restaurantes por faixa e estilo"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={`vitrip-press font-mono-spec min-h-10 shrink-0 rounded-full px-3.5 text-xs font-bold ${
              categoryFilter === "all"
                ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)] shadow-sm"
                : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
            }`}
          >
            Todos (
            {
              allEntries.filter(
                (e) => dayFilter === "all" || e.dayNumber === dayFilter
              ).length
            }
            )
          </button>

          {CATEGORY_ORDER.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`dining-filter-${cat}`}
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={active}
                className={`vitrip-press font-mono-spec min-h-10 shrink-0 rounded-full px-3.5 text-xs font-bold transition-all ${
                  active
                    ? "bg-[var(--vitrip-accent)] text-white shadow-sm"
                    : `${categoryBadgeStyle(cat)} opacity-95 hover:opacity-100`
                }`}
              >
                {DINING_CATEGORY_LABELS[cat]} ({countsByCategory[cat]})
              </button>
            );
          })}
        </div>

        {/* Compact Day Filter Pills */}
        {days.length > 1 ? (
          <div
            className="vitrip-tabs-scroll mt-3 flex items-center gap-1.5 border-t border-[var(--vitrip-divider)] pt-3"
            aria-label="Filtrar por dia"
          >
            <button
              type="button"
              onClick={() => setDayFilter("all")}
              aria-pressed={dayFilter === "all"}
              className={`vitrip-press min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                dayFilter === "all"
                  ? "bg-[var(--vitrip-surface-high)] text-[var(--vitrip-text)] ring-1 ring-inset ring-[var(--vitrip-border)]"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
                className={`vitrip-press font-mono-spec min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                  dayFilter === d.dayNumber
                    ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                    : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
        <div className="vitrip-card rounded-[20px] border-dashed p-6 text-center text-sm text-[var(--vitrip-muted)]">
          Nenhum restaurante encontrado para esse filtro. Experimente selecionar{" "}
          <strong>Todos</strong> ou <strong>Todos os dias</strong>.
        </div>
      ) : viewMode === "by_day" ? (
        <div className="space-y-5">
          {groupedByDay.map((group) => (
            <section
              key={group.dayNumber}
              data-testid={`dining-day-group-${group.dayNumber}`}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <h3 className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]">
                  Dia {group.dayNumber} · {group.dayTitle}
                </h3>
                <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-muted)]">
                  {pluralize(group.entries.length, "opção", "opções")}
                </span>
              </div>
              <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {group.entries.map(renderDiningCard)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <section data-testid="dining-all-list">
          <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {filteredEntries.map(renderDiningCard)}
          </ul>
        </section>
      )}
    </div>
  );
}
