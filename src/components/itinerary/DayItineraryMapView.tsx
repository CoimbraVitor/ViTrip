"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Car,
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
      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center text-sm text-[#475569]">
        Nenhum dia de roteiro cadastrado ainda. Crie o Dia 1 para visualizar a rota no mapa e sugestões de alimentação.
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
      {/* Day Selector */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dias do roteiro">
        {days.map((day) => (
          <button
            key={day.dayNumber}
            type="button"
            role="tab"
            aria-selected={currentDay.dayNumber === day.dayNumber}
            onClick={() => selectDay(day.dayNumber)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
              currentDay.dayNumber === day.dayNumber
                ? "bg-[#0F4C5C] text-white"
                : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
            }`}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Dia {day.dayNumber}
          </button>
        ))}
      </div>

      {/* Anti-McDonald's Food Filter */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
        <div className="flex items-center gap-2">
          <Utensils className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
          <p className="text-xs font-bold tracking-wide text-[#475569] uppercase">
            Combate ao &ldquo;Efeito McDonald&apos;s&rdquo; — Filtrar onde comer (mapa + cards)
          </p>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: "Todas" },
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
              className={`min-h-11 rounded-xl px-3.5 text-xs font-bold transition ${
                foodFilter === item.id
                  ? "bg-[#C2510E] text-white"
                  : "border border-[#CBD5E1] bg-[#F8F9FA] text-[#0F172A] hover:bg-[#FFFFFF]"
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

      {/* Day Summary */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
        <h2 className="text-lg font-bold text-[#0F172A]">
          Dia {currentDay.dayNumber}: {currentDay.title}
        </h2>
        {currentDay.summary ? (
          <p className="mt-1 text-sm text-[#475569]">{currentDay.summary}</p>
        ) : null}
      </div>

      {/* Attractions */}
      {currentDay.attractions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center text-sm text-[#475569]">
          Nenhuma atração cadastrada neste dia ainda.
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
            className={`rounded-2xl bg-[#FFFFFF] p-5 transition ${
              isSelected
                ? "border-2 border-[#0F4C5C] shadow-md ring-2 ring-[#E36414]/25"
                : "border border-[#E2E8F0] shadow-xs"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedAttractionId(attr.id)}
                  className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#0F4C5C] px-3 text-xs font-bold text-white"
                >
                  <span>Parada #{attr.orderIndex}</span>
                </button>
                <h3 className="mt-2 text-lg font-bold text-[#0F172A]">
                  {attr.name}
                </h3>
                {attr.description ? (
                  <p className="mt-1 text-sm text-[#475569]">
                    {attr.description}
                  </p>
                ) : null}
              </div>

              {onDeleteAttraction ? (
                <button
                  type="button"
                  onClick={() => onDeleteAttraction(attr.id)}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-red-200 text-red-700 hover:bg-red-50"
                  aria-label={`Remover atração ${attr.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {attr.bestTimeToVisit || attr.curiosities ? (
              <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {attr.bestTimeToVisit ? (
                  <div className="rounded-xl bg-[#F8F9FA] p-3">
                    <span className="font-bold text-[#0F4C5C]">
                      Melhor horário:
                    </span>{" "}
                    <span className="text-[#0F172A]">
                      {attr.bestTimeToVisit}
                    </span>
                  </div>
                ) : null}
                {attr.curiosities ? (
                  <div className="rounded-xl bg-[#F8F9FA] p-3">
                    <span className="font-bold text-[#0F4C5C]">
                      Curiosidade:
                    </span>{" "}
                    <span className="text-[#0F172A]">{attr.curiosities}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {attr.physicalEffortWarning ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#E36414]/40 bg-[#FFF4EC] p-3.5 text-sm text-[#0F172A]">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B84B0A]"
                  aria-hidden="true"
                />
                <p>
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-xs font-bold text-white transition hover:bg-[#0A3642]"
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#0F172A] bg-[#FFFFFF] px-4 text-xs font-bold text-[#0F172A] transition hover:bg-[#F8F9FA]"
              >
                <Car className="h-4 w-4" aria-hidden="true" />
                Chamar Uber
              </a>
            </div>

            {/* Nearby Food */}
            <div className="mt-5 border-t border-[#E2E8F0] pt-4">
              <h4 className="text-sm font-bold text-[#0F172A]">
                Onde comer por perto ({filteredDining.length})
              </h4>

              {filteredDining.length === 0 ? (
                <p className="mt-2 text-xs text-[#475569]">
                  Nenhuma sugestão nesta categoria para esta atração.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {filteredDining.map((food) => (
                    <div
                      key={food.id}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#0F4C5C]/10 px-2 py-0.5 text-xs font-bold text-[#0F4C5C]">
                            {DINING_CATEGORY_LABELS[food.category]}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#475569]">
                              {food.priceRange} • {food.walkingMinutes} min
                            </span>
                            {onDeleteDining ? (
                              <button
                                type="button"
                                onClick={() => onDeleteDining(food.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                                aria-label={`Remover ${food.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <p className="mt-2 text-sm font-bold text-[#0F172A]">
                          {food.name}
                        </p>
                        {food.specialty ? (
                          <p className="mt-1 text-xs text-[#475569]">
                            {food.specialty}
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 pt-1">
                        <a
                          href={buildGoogleMapsUrl({
                            latitude: food.latitude,
                            longitude: food.longitude,
                            query: food.name,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#FFFFFF] px-2.5 text-xs font-bold text-[#0F4C5C] border border-[#CBD5E1]"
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
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#FFFFFF] px-2.5 text-xs font-bold text-[#0F172A] border border-[#CBD5E1]"
                        >
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                          Uber
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {renderAttractionExtra ? renderAttractionExtra(attr) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
