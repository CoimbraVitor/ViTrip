"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  Car,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Pencil,
  UserCheck,
  Utensils,
} from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { VerifiedPlacePhoto } from "@/components/ui/VerifiedPlacePhoto";
import {
  DINING_CATEGORY_LABELS,
  filterDiningByCategory,
  type DiningCategory,
  type DiningFilter,
  type MapHotelPoint,
  type PlaceSource,
} from "@/domain/itinerary";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import { TripDayMap } from "@/components/map/TripDayMap";

export interface ItineraryDiningView {
  id: string;
  attractionId?: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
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
  transportTip?: string;
  visited?: boolean;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  personaMatch?: string | null;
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
  sources?: PlaceSource[];
  attractions: ItineraryAttractionView[];
}

interface DayItineraryMapViewProps {
  hotel: MapHotelPoint | null;
  days: ItineraryDayView[];
  destinationContext?: { city?: string; country?: string };
  selectedDayNumber?: number;
  onSelectDayNumber?: (dayNumber: number) => void;
  onToggleVisited?: (attractionId: string, visited: boolean) => void;
  onEditAttraction?: (attraction: ItineraryAttractionView) => void;
  onMoveAttraction?: (
    attractionId: string,
    targetDayNumber: number,
    targetDayId?: string
  ) => void;
  onDeleteAttraction?: (attractionId: string) => void;
  onDeleteDining?: (diningId: string) => void;
  onRegenerateDay?: (dayNumber: number) => void;
  regeneratingDay?: boolean;
  onAddHotelClick?: () => void;
  renderAttractionExtra?: (attraction: ItineraryAttractionView) => React.ReactNode;
}

export function DayItineraryMapView({
  hotel,
  days,
  destinationContext,
  selectedDayNumber,
  onSelectDayNumber,
  onToggleVisited,
  onEditAttraction,
  onMoveAttraction,
  onDeleteAttraction,
  onDeleteDining,
  onRegenerateDay,
  regeneratingDay = false,
  onAddHotelClick,
  renderAttractionExtra,
}: DayItineraryMapViewProps) {
  const [internalDay, setInternalDay] = useState<number>(
    days[0]?.dayNumber ?? 1
  );
  const [foodFilter, setFoodFilter] = useState<DiningFilter>("all");
  const [selectedAttractionId, setSelectedAttractionId] = useState<
    string | null
  >(null);
  const [expandedDescriptions, setExpandedDescriptions] = useState<
    Record<string, boolean>
  >({});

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
              { id: "fast_food", label: "Econômico" },
              { id: "cost_benefit", label: "Custo-Benefício" },
              { id: "must_try", label: "Indispensável" },
              { id: "fine_dining", label: "Famoso / Especial" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFoodFilter(item.id)}
              aria-pressed={foodFilter === item.id}
              className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold ${
                foodFilter === item.id
                  ? "bg-[var(--vitrip-accent)] text-white"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editorial Cartographic Map + Interactive Stop Sequence Rail */}
      <TripDayMap
        hotel={hotel}
        attractions={currentDay.attractions}
        diningPins={allDayDiningPins}
        selectedAttractionId={selectedAttractionId}
        diningFilterActive={foodFilter !== "all"}
        destinationContext={destinationContext}
        onSelectAttraction={setSelectedAttractionId}
        onAddHotelClick={onAddHotelClick}
      />

      {/* Clean Day Title + subtle visited counter + per-day regeneration + sources */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
              Dia {currentDay.dayNumber}: {currentDay.title}
            </h2>
            {currentDay.summary ? (
              <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
                {currentDay.summary}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onToggleVisited && currentDay.attractions.length > 0 ? (
              <span
                data-testid="day-visited-counter"
                className="text-xs font-semibold text-[var(--vitrip-muted)] tabular-nums"
              >
                {currentDay.attractions.filter((a) => a.visited).length}/
                {currentDay.attractions.length} visitadas
              </span>
            ) : null}

            {onRegenerateDay ? (
              <ConfirmActionButton
                label="Refazer este dia"
                confirmLabel="Confirmar refazer"
                ariaLabel={`Refazer apenas o Dia ${currentDay.dayNumber} mantendo visitadas e manuais`}
                tone="accent"
                icon="refresh"
                size="sm"
                disabled={regeneratingDay}
                testId="regenerate-day-btn"
                onConfirm={() => onRegenerateDay(currentDay.dayNumber)}
              />
            ) : null}
          </div>
        </div>

        {currentDay.sources && currentDay.sources.length > 0 ? (
          <details
            data-testid="day-sources-disclosure"
            className="vitrip-disclosure group"
          >
            <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <Globe className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
              <span>Fontes consultadas ({currentDay.sources.length})</span>
              <ChevronDown
                className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <ul className="mt-1.5 flex flex-wrap gap-2 pb-1">
              {currentDay.sources.map((src, idx) => (
                <li key={`${src.url}-${idx}`}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 text-xs font-medium text-[var(--vitrip-accent-ink)] hover:border-[var(--vitrip-accent-ink)]"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="h-3 w-3 opacity-75" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {/* Attractions — clean visual hierarchy + visited checkbox + transport tip + progressive disclosure */}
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
        const isVisited = Boolean(attr.visited);
        const otherDays = days.filter(
          (d) => d.dayNumber !== currentDay.dayNumber
        );
        const descExpanded = Boolean(expandedDescriptions[attr.id]);
        const isLongDesc = attr.description.length > 170;

        return (
          <article
            key={attr.id}
            data-testid={`attraction-card-${attr.id}`}
            data-selected={isSelected ? "true" : "false"}
            data-visited={isVisited ? "true" : "false"}
            className={`vitrip-card rounded-2xl p-5 transition-[opacity,border-color] duration-150 ${
              isSelected ? "ring-2 ring-[var(--vitrip-accent)]" : ""
            } ${isVisited ? "opacity-75" : ""}`}
          >
            {/* Essential header: Visited Checkbox, Stop #, Name, Best Time, Edit & Delete */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                {onToggleVisited ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isVisited}
                    aria-label={
                      isVisited
                        ? `Desmarcar ${attr.name} como visitada`
                        : `Marcar ${attr.name} como visitada`
                    }
                    data-testid={`toggle-visited-${attr.id}`}
                    onClick={() => onToggleVisited(attr.id, !isVisited)}
                    className="vitrip-press flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl hover:bg-[var(--vitrip-surface-subtle)]"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                        isVisited
                          ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white"
                          : "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)]"
                      }`}
                    >
                      {isVisited ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setSelectedAttractionId(attr.id)}
                  aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                  className={`vitrip-press flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white tabular-nums ${
                    isSelected
                      ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                      : isVisited
                        ? "bg-[var(--vitrip-secondary)]"
                        : "bg-[var(--vitrip-accent)]"
                  }`}
                >
                  {attr.orderIndex}
                </button>

                <div className="min-w-0 flex-1 pt-0.5">
                  <h3
                    className={`text-base font-semibold tracking-tight sm:text-lg ${
                      isVisited
                        ? "text-[var(--vitrip-muted)] line-through decoration-[var(--vitrip-muted)]"
                        : "text-[var(--vitrip-text)]"
                    }`}
                  >
                    {attr.name}
                  </h3>
                  {attr.bestTimeToVisit ? (
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vitrip-accent-ink)]">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{attr.bestTimeToVisit}</span>
                    </p>
                  ) : null}
                  {attr.transportTip ? (
                    <p
                      data-testid="attraction-transport-tip"
                      className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[var(--vitrip-muted)]"
                    >
                      <Navigation
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      <span>Como chegar: {attr.transportTip}</span>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {onEditAttraction ? (
                  <button
                    type="button"
                    data-testid={`edit-attraction-${attr.id}`}
                    onClick={() => onEditAttraction(attr)}
                    aria-label={`Editar atração ${attr.name}`}
                    className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}

                {onDeleteAttraction ? (
                  <ConfirmActionButton
                    label={`Remover atração ${attr.name}`}
                    confirmLabel="Remover"
                    ariaLabel={`Remover atração ${attr.name}`}
                    iconOnly
                    onConfirm={() => onDeleteAttraction(attr.id)}
                  />
                ) : null}
              </div>
            </div>

            {/* Verified Wikimedia landmark photograph (rendered only when verified) */}
            <VerifiedPlacePhoto
              imageUrl={attr.imageUrl}
              imageAttribution={attr.imageAttribution}
              alt={attr.name}
              className="mt-3.5"
            />

            {/* Practical Description with progressive disclosure */}
            {attr.description ? (
              <div className="mt-3">
                <p
                  className={`text-sm leading-relaxed text-[var(--vitrip-muted)] ${
                    isLongDesc && !descExpanded ? "line-clamp-2" : ""
                  }`}
                >
                  {attr.description}
                </p>
                {isLongDesc ? (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedDescriptions((prev) => ({
                        ...prev,
                        [attr.id]: !prev[attr.id],
                      }))
                    }
                    className="mt-1 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:underline"
                  >
                    {descExpanded ? "Mostrar menos" : "Ler descrição completa"}
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Persona match editorial highlight */}
            {attr.personaMatch ? (
              <p
                data-testid="attraction-persona-match"
                className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--vitrip-secondary)]"
              >
                <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Para o grupo:</strong>{" "}
                  {attr.personaMatch}
                </span>
              </p>
            ) : null}

            {/* Dedicated Editorial Highlight for Curiosidades */}
            {attr.curiosities ? (
              <div
                data-testid="attraction-curiosity-block"
                className="mt-3.5 rounded-xl border border-[var(--vitrip-curiosity-border)] bg-[var(--vitrip-curiosity-bg)] p-4"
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

            {/* Primary 1-tap Navigation Actions + Move to Another Day */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href={buildGoogleMapsUrl({
                  query: attr.name,
                  city: destinationContext?.city,
                  country: destinationContext?.country,
                  latitude: attr.latitude,
                  longitude: attr.longitude,
                })}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`attraction-maps-link-${attr.id}`}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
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

              {onMoveAttraction && otherDays.length > 0 ? (
                <label className="relative inline-flex min-h-11 items-center">
                  <ArrowRightLeft
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--vitrip-muted)]"
                    aria-hidden="true"
                  />
                  <select
                    aria-label={`Mover ${attr.name} para outro dia`}
                    data-testid={`move-attraction-${attr.id}`}
                    value=""
                    onChange={(e) => {
                      const targetNum = Number(e.target.value);
                      if (!targetNum) return;
                      const targetDay = otherDays.find(
                        (d) => d.dayNumber === targetNum
                      );
                      onMoveAttraction(attr.id, targetNum, targetDay?.id);
                    }}
                    className="vitrip-input min-h-11 cursor-pointer rounded-xl py-0 pr-7 pl-8 text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    <option value="">Mover para…</option>
                    {otherDays.map((d) => (
                      <option key={d.dayNumber} value={d.dayNumber}>
                        Dia {d.dayNumber}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>

            {/* Progressive Disclosure: Nearby Dining & Add Restaurant */}
            {filteredDining.length > 0 || renderAttractionExtra ? (
              <details className="vitrip-disclosure group mt-4 border-t border-[var(--vitrip-divider)] pt-3">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Utensils className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                    Onde comer perto ({filteredDining.length})
                  </span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>

                <div className="mt-3 space-y-3">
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
                                    : food.category === "fine_dining"
                                      ? "text-[var(--vitrip-text)]"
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
                            {food.whyRecommended ? (
                              <p
                                data-testid="dining-why-recommended"
                                className="mt-1 text-xs leading-relaxed text-[var(--vitrip-text)]"
                              >
                                <span className="font-semibold text-[var(--vitrip-secondary)]">
                                  Por que vale a pena:
                                </span>{" "}
                                {food.whyRecommended}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <a
                              href={buildGoogleMapsUrl({
                                query: food.name,
                                city: destinationContext?.city,
                                country: destinationContext?.country,
                                latitude: food.latitude,
                                longitude: food.longitude,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--vitrip-border-strong)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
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
                              className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--vitrip-border-strong)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                            >
                              <Car className="h-3.5 w-3.5" aria-hidden="true" />
                              Uber
                            </a>
                            {onDeleteDining ? (
                              <ConfirmActionButton
                                label={`Remover ${food.name}`}
                                confirmLabel="Remover"
                                ariaLabel={`Remover ${food.name}`}
                                iconOnly
                                onConfirm={() => onDeleteDining(food.id)}
                              />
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
