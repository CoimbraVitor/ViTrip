"use client";

import { useState } from "react";
import { AlertTriangle, Car, MapPin, Trash2 } from "lucide-react";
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
      <div className="rounded-2xl border border-dashed border-black/[0.12] bg-[#FFFFFF] p-6 text-center text-sm text-[#515154]">
        Nenhum dia cadastrado ainda. Crie o Dia 1 para ver a rota no mapa e onde comer por perto.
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
      {/* Segmented day selector + compact dining filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap gap-1 rounded-2xl bg-black/[0.05] p-1"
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
                  ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-[0_1px_2px_rgba(29,29,31,0.1)]"
                  : "text-[#515154] hover:text-[#1D1D1F]"
              }`}
            >
              Dia {day.dayNumber}
            </button>
          ))}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Filtrar onde comer por categoria"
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
                  : "border border-black/[0.08] bg-[#FFFFFF] text-[#1D1D1F] hover:bg-[#F5F5F7]"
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

      {/* Day Header directly on canvas */}
      <div className="pt-1">
        <h2 className="text-xl font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
          Dia {currentDay.dayNumber}: {currentDay.title}
        </h2>
        {currentDay.summary ? (
          <p className="mt-1 text-sm text-[#515154]">{currentDay.summary}</p>
        ) : null}
      </div>

      {/* Attractions — flat 1px Apple HIG cards, zero nested cards inside */}
      {currentDay.attractions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/[0.12] bg-[#FFFFFF] p-6 text-center text-sm text-[#515154]">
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
            className={`rounded-2xl bg-[#FFFFFF] p-5 transition-[border-color] duration-150 ${
              isSelected
                ? "border-2 border-[#0066CC]"
                : "border border-black/[0.08]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAttractionId(attr.id)}
                  aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                  className={`vitrip-press mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white tabular-nums ${
                    isSelected ? "bg-[#1D1D1F]" : "bg-[#0066CC]"
                  }`}
                >
                  {attr.orderIndex}
                </button>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
                    {attr.name}
                  </h3>
                  {attr.description ? (
                    <p className="mt-1 text-sm text-[#515154]">
                      {attr.description}
                    </p>
                  ) : null}
                </div>
              </div>

              {onDeleteAttraction ? (
                <button
                  type="button"
                  onClick={() => onDeleteAttraction(attr.id)}
                  className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-red-200 text-[#C91D2A] hover:bg-red-50"
                  aria-label={`Remover atração ${attr.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {attr.bestTimeToVisit || attr.curiosities ? (
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-3.5 text-sm sm:grid-cols-2">
                {attr.bestTimeToVisit ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#0066CC]">
                      Melhor horário
                    </dt>
                    <dd className="mt-0.5 text-xs text-[#1D1D1F]">
                      {attr.bestTimeToVisit}
                    </dd>
                  </div>
                ) : null}
                {attr.curiosities ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#0066CC]">
                      Curiosidade
                    </dt>
                    <dd className="mt-0.5 text-xs text-[#1D1D1F]">
                      {attr.curiosities}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {attr.physicalEffortWarning ? (
              <div className="mt-3.5 flex items-start gap-2.5 rounded-xl bg-[#FFF7ED] p-3 text-sm text-[#1D1D1F]">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B94A00]"
                  aria-hidden="true"
                />
                <p className="text-xs leading-relaxed">
                  <strong className="text-[#B94A00]">
                    Alerta de esforço físico:
                  </strong>{" "}
                  {attr.physicalEffortWarning}
                </p>
              </div>
            ) : null}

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
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
              >
                <Car className="h-4 w-4" aria-hidden="true" />
                Chamar Uber
              </a>
            </div>

            {/* Nearby Dining — clean hairline-divided rows (zero nested cards!) */}
            <div className="mt-5 border-t border-black/[0.06] pt-4">
              <h4 className="text-xs font-semibold text-[#515154] tabular-nums">
                Onde comer por perto ({filteredDining.length})
              </h4>

              {filteredDining.length === 0 ? (
                <p className="mt-2 text-xs text-[#515154]">
                  Nenhuma opção nesta categoria perto desta parada.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-black/[0.06]">
                  {filteredDining.map((food) => (
                    <li
                      key={food.id}
                      className="flex flex-col gap-2 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-semibold text-[#1D1D1F]">
                            {food.name}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              food.category === "must_try"
                                ? "text-[#B94A00]"
                                : "text-[#0066CC]"
                            }`}
                          >
                            {DINING_CATEGORY_LABELS[food.category]}
                          </span>
                          <span className="text-xs text-[#515154] tabular-nums">
                            {food.priceRange} · {food.walkingMinutes} min a pé
                          </span>
                        </div>
                        {food.specialty ? (
                          <p className="mt-0.5 text-xs text-[#515154]">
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
                          className="vitrip-press inline-flex min-h-10 items-center gap-1 rounded-xl border border-black/[0.1] px-3 text-xs font-semibold text-[#0066CC] hover:bg-[#F5F5F7]"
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
                          className="vitrip-press inline-flex min-h-10 items-center gap-1 rounded-xl border border-black/[0.1] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
                        >
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                          Uber
                        </a>
                        {onDeleteDining ? (
                          <button
                            type="button"
                            onClick={() => onDeleteDining(food.id)}
                            className="vitrip-press inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-red-200 text-[#C91D2A] hover:bg-red-50"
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
          </article>
        );
      })}
    </div>
  );
}
