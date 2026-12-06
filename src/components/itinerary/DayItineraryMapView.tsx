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
      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center text-sm text-[#475569]">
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
      {/* Compact controls bar: Day selector + Dining category filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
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
              className={`min-h-11 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                currentDay.dayNumber === day.dayNumber
                  ? "bg-[#0F4C5C] text-white"
                  : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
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
              className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors ${
                foodFilter === item.id
                  ? "bg-[#C2510E] text-white"
                  : "border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Leaflet Map (ssr: false, OpenStreetMap) */}
      <TripDayMap
        hotel={hotel}
        attractions={currentDay.attractions}
        diningPins={allDayDiningPins}
        selectedAttractionId={selectedAttractionId}
        onSelectAttraction={setSelectedAttractionId}
      />

      {/* Day Header directly on canvas */}
      <div className="pt-1">
        <h2 className="text-lg font-bold text-[#0F172A]">
          Dia {currentDay.dayNumber}: {currentDay.title}
        </h2>
        {currentDay.summary ? (
          <p className="mt-1 text-sm text-[#475569]">{currentDay.summary}</p>
        ) : null}
      </div>

      {/* Attractions — flat 1px cards, zero nested cards inside */}
      {currentDay.attractions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center text-sm text-[#475569]">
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
            className={`rounded-xl bg-[#FFFFFF] p-5 transition-colors ${
              isSelected
                ? "border-2 border-[#0F4C5C]"
                : "border border-[#E2E8F0]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAttractionId(attr.id)}
                  aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F4C5C] text-xs font-bold text-white"
                >
                  {attr.orderIndex}
                </button>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    {attr.name}
                  </h3>
                  {attr.description ? (
                    <p className="mt-1 text-sm text-[#475569]">
                      {attr.description}
                    </p>
                  ) : null}
                </div>
              </div>

              {onDeleteAttraction ? (
                <button
                  type="button"
                  onClick={() => onDeleteAttraction(attr.id)}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-700 transition-colors hover:bg-red-50"
                  aria-label={`Remover atração ${attr.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {attr.bestTimeToVisit || attr.curiosities ? (
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-3.5 text-sm sm:grid-cols-2">
                {attr.bestTimeToVisit ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#0F4C5C]">
                      Melhor horário
                    </dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A]">
                      {attr.bestTimeToVisit}
                    </dd>
                  </div>
                ) : null}
                {attr.curiosities ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#0F4C5C]">
                      Curiosidade
                    </dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A]">
                      {attr.curiosities}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {attr.physicalEffortWarning ? (
              <div className="mt-3.5 flex items-start gap-2.5 rounded-lg bg-[#FFF4EC] p-3 text-sm text-[#0F172A]">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B84B0A]"
                  aria-hidden="true"
                />
                <p className="text-xs leading-relaxed">
                  <strong className="text-[#B84B0A]">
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A3642]"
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8F9FA]"
              >
                <Car className="h-4 w-4" aria-hidden="true" />
                Chamar Uber
              </a>
            </div>

            {/* Nearby Dining — clean hairline-divided rows (zero nested cards!) */}
            <div className="mt-5 border-t border-[#E2E8F0] pt-4">
              <h4 className="text-xs font-semibold text-[#475569]">
                Onde comer por perto ({filteredDining.length})
              </h4>

              {filteredDining.length === 0 ? (
                <p className="mt-2 text-xs text-[#475569]">
                  Nenhuma opção nesta categoria perto desta parada.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[#E2E8F0]">
                  {filteredDining.map((food) => (
                    <li
                      key={food.id}
                      className="flex flex-col gap-2 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {food.name}
                          </span>
                          <span className="text-xs font-semibold text-[#0F4C5C]">
                            {DINING_CATEGORY_LABELS[food.category]}
                          </span>
                          <span className="text-xs text-[#475569]">
                            {food.priceRange} · {food.walkingMinutes} min a pé
                          </span>
                        </div>
                        {food.specialty ? (
                          <p className="mt-0.5 text-xs text-[#475569]">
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
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-xs font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8F9FA]"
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
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8F9FA]"
                        >
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                          Uber
                        </a>
                        {onDeleteDining ? (
                          <button
                            type="button"
                            onClick={() => onDeleteDining(food.id)}
                            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-red-200 text-red-700 transition-colors hover:bg-red-50"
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
