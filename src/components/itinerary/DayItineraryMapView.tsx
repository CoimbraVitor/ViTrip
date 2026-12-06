"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Car,
  ChevronDown,
  Clock,
  MapPin,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  DINING_CATEGORY_LABELS,
  filterDiningByCategory,
  type DiningCategory,
  type DiningFilter,
  type MapHotelPoint,
} from "@/domain/itinerary";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import { TripDayMap } from "@/components/map/TripDayMap";

export interface ItineraryDiningView {
  id: string;
  attractionId?: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface ItineraryAttractionView {
  id: string;
  orderIndex: number;
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  latitude: number;
  longitude: number;
  address: string;
  diningOptions: ItineraryDiningView[];
}

export interface ItineraryDayView {
  id?: string;
  dayNumber: number;
  date: string | null;
  title: string;
  summary: string;
  attractions: ItineraryAttractionView[];
}

interface DayItineraryMapViewProps {
  hotel: MapHotelPoint | null;
  days: ItineraryDayView[];
  selectedDayNumber?: number;
  onSelectDayNumber?: (dayNumber: number) => void;
  onDeleteAttraction?: (attractionId: string) => void;
  onDeleteDining?: (diningId: string) => void;
  renderAttractionExtra?: (attraction: ItineraryAttractionView) => React.ReactNode;
}

export function DayItineraryMapView({
  hotel,
  days,
  selectedDayNumber,
  onSelectDayNumber,
  onDeleteAttraction,
  onDeleteDining,
  renderAttractionExtra,
}: DayItineraryMapViewProps) {
  const [internalDay, setInternalDay] = useState<number>(
    days[0]?.dayNumber ?? 1
  );
  const [foodFilter, setFoodFilter] = useState<DiningFilter>("all");
  const [selectedAttractionId, setSelectedAttractionId] = useState<
    string | null
  >(null);

  const activeDayNumber = selectedDayNumber ?? internalDay;
  const currentDay =
    days.find((d) => d.dayNumber === activeDayNumber) ?? days[0] ?? null;

  function selectDay(dayNumber: number) {
    if (onSelectDayNumber) onSelectDayNumber(dayNumber);
    else setInternalDay(dayNumber);
    setSelectedAttractionId(null);
  }

  if (!currentDay) {
    return (
      <div className="vitrip-card rounded-2xl border-dashed p-6 text-center text-sm text-[var(--vitrip-muted)]">
        Nenhum dia cadastrado ainda.
      </div>
    );
  }

  const allDayDiningPins = currentDay.attractions.flatMap((attr) =>
    filterDiningByCategory(attr.diningOptions, foodFilter).map((d) => ({
      ...d,
      attractionId: attr.id,
    }))
  );

  return (
    <div className="space-y-5">
      {/* Segmented day selector + compact dining category filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap gap-1 rounded-2xl bg-[var(--vitrip-surface-subtle)] p-1"
          role="tablist"
          aria-label="Dias do roteiro"
        >
          {days.map((day) => (
            <button
              key={day.dayNumber}
              type="button"
              role="tab"
              aria-selected={currentDay.dayNumber === day.dayNumber}
              onClick={() => selectDay(day.dayNumber)}
              className={`vitrip-press min-h-11 rounded-xl px-4 text-sm font-semibold tabular-nums ${
                currentDay.dayNumber === day.dayNumber
                  ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                  : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              Dia {day.dayNumber}
            </button>
          ))}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Filtrar restaurantes por categoria"
        >
          {(
            [
              { id: "all", label: "Todos" },
              { id: "fast_food", label: "Fast Food" },
              { id: "cost_benefit", label: "Custo-Benefício" },
              { id: "must_try", label: "Indispensável" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFoodFilter(item.id)}
              aria-pressed={foodFilter === item.id}
              className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold ${
                foodFilter === item.id
                  ? "bg-[#0066CC] text-white"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Apple Maps-style Leaflet Map */}
      <TripDayMap
        hotel={hotel}
        attractions={currentDay.attractions}
        diningPins={allDayDiningPins}
        selectedAttractionId={selectedAttractionId}
        onSelectAttraction={setSelectedAttractionId}
      />

      {/* Clean Day Title */}
      <div className="pt-1">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
          Dia {currentDay.dayNumber}: {currentDay.title}
        </h2>
        {currentDay.summary ? (
          <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
            {currentDay.summary}
          </p>
        ) : null}
      </div>

      {/* Attractions — clean visual hierarchy + dedicated Curiosidades highlight + progressive disclosure */}
      {currentDay.attractions.length === 0 ? (
        <div className="vitrip-card rounded-2xl border-dashed p-6 text-center text-sm text-[var(--vitrip-muted)]">
          Nenhuma atração cadastrada neste dia.
        </div>
      ) : null}

      {currentDay.attractions.map((attr) => {
        const filteredDining = filterDiningByCategory(
          attr.diningOptions,
          foodFilter
        );
        const isSelected = selectedAttractionId === attr.id;

        return (
          <article
            key={attr.id}
            data-selected={isSelected ? "true" : "false"}
            className={`vitrip-card rounded-2xl p-5 transition-[border-color] duration-150 ${
              isSelected ? "ring-2 ring-[#0066CC]" : ""
            }`}
          >
            {/* Essential header: Stop #, Name, Best Time */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAttractionId(attr.id)}
                  aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                  className={`vitrip-press mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white tabular-nums ${
                    isSelected
                      ? "bg-[#1D1D1F] dark:bg-[#F5F5F7] dark:text-[#1D1D1F]"
                      : "bg-[#0066CC]"
                  }`}
                >
                  {attr.orderIndex}
                </button>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-lg">
                    {attr.name}
                  </h3>
                  {attr.bestTimeToVisit ? (
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vitrip-accent-ink)]">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{attr.bestTimeToVisit}</span>
                    </p>
                  ) : null}
                </div>
              </div>

              {onDeleteAttraction ? (
                <button
                  type="button"
                  onClick={() => onDeleteAttraction(attr.id)}
                  className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--vitrip-danger-border)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)]"
                  aria-label={`Remover atração ${attr.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Dedicated Editorial Highlight for Curiosidades */}
            {attr.curiosities ? (
              <div
                data-testid="attraction-curiosity-block"
                className="mt-4 rounded-xl border border-[var(--vitrip-curiosity-border)] bg-[var(--vitrip-curiosity-bg)] p-4"
              >
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Curiosidade do local
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--vitrip-text)]">
                  {attr.curiosities}
                </p>
              </div>
            ) : null}

            {/* Mobility / Effort Warning */}
            {attr.physicalEffortWarning ? (
              <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] p-3 text-xs leading-relaxed text-[var(--vitrip-text)]">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-[var(--vitrip-warning)]">
                    Esforço físico:
                  </strong>{" "}
                  {attr.physicalEffortWarning}
                </p>
              </div>
            ) : null}

            {/* Primary 1-tap Navigation Actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={buildGoogleMapsUrl({
                  latitude: attr.latitude,
                  longitude: attr.longitude,
                  query: attr.name,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3]"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Google Maps
              </a>
              <a
                href={buildUberUrl({
                  latitude: attr.latitude,
                  longitude: attr.longitude,
                  nickname: attr.name,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                <Car className="h-4 w-4" aria-hidden="true" />
                Uber
              </a>
            </div>

            {/* Progressive Disclosure: Description & Nearby Dining */}
            {attr.description ||
            filteredDining.length > 0 ||
            renderAttractionExtra ? (
              <details className="vitrip-disclosure group mt-4 border-t border-[var(--vitrip-divider)] pt-3">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Utensils className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                    Detalhes e onde comer perto ({filteredDining.length})
                  </span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>

                <div className="mt-3 space-y-3">
                  {attr.description ? (
                    <p className="text-sm leading-relaxed text-[var(--vitrip-muted)]">
                      {attr.description}
                    </p>
                  ) : null}

                  {filteredDining.length === 0 ? (
                    <p className="text-xs text-[var(--vitrip-muted)]">
                      Nenhuma opção nesta categoria perto desta parada.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--vitrip-divider)]">
                      {filteredDining.map((food) => (
                        <li
                          key={food.id}
                          className="flex flex-col gap-2 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-sm font-semibold text-[var(--vitrip-text)]">
                                {food.name}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  food.category === "must_try"
                                    ? "text-[var(--vitrip-warning)]"
                                    : "text-[var(--vitrip-accent-ink)]"
                                }`}
                              >
                                {DINING_CATEGORY_LABELS[food.category]}
                              </span>
                              <span className="text-xs text-[var(--vitrip-muted)] tabular-nums">
                                {food.priceRange} · {food.walkingMinutes} min a pé
                              </span>
                            </div>
                            {food.specialty ? (
                              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                                {food.specialty}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <a
                              href={buildGoogleMapsUrl({
                                latitude: food.latitude,
                                longitude: food.longitude,
                                query: food.name,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vitrip-press inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--vitrip-border-strong)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
                            >
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              Maps
                            </a>
                            <a
                              href={buildUberUrl({
                                latitude: food.latitude,
                                longitude: food.longitude,
                                nickname: food.name,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vitrip-press inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--vitrip-border-strong)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                            >
                              <Car className="h-3.5 w-3.5" aria-hidden="true" />
                              Uber
                            </a>
                            {onDeleteDining ? (
                              <button
                                type="button"
                                onClick={() => onDeleteDining(food.id)}
                                className="vitrip-press inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--vitrip-danger-border)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)]"
                                aria-label={`Remover ${food.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {renderAttractionExtra ? renderAttractionExtra(attr) : null}
                </div>
              </details>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
