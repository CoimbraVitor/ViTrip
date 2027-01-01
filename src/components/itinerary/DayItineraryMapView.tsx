"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Sparkles,
  Utensils,
} from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { UNVERIFIED_AI_BADGE_LABEL } from "@/domain/existence-gate";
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
import {
  computeDaySpatialAnchor,
  isDiningUnconfirmedOnMap,
  UNCONFIRMED_MAP_DINING_BADGE_LABEL,
} from "@/components/map/dining-spatial-guard";
import { AttractionDetailSheet } from "./AttractionDetailSheet";

export interface ItineraryDiningView {
  id: string;
  attractionId?: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  closedDay?: string | null;
  reservationTip?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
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
  verificationStatus?: "verified" | "unverified_ai";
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

type SheetDetent = "peek" | "half" | "full";

const DINING_BADGE_CLASS: Record<DiningCategory, string> = {
  fast_food: "vitrip-badge-economico",
  cost_benefit: "vitrip-badge-custo",
  must_try: "vitrip-badge-indispensavel",
  fine_dining: "vitrip-badge-especial",
};

const DINING_FILTER_ITEMS: ReadonlyArray<{
  id: DiningFilter;
  label: string;
  pillClass: string;
}> = [
  { id: "all", label: "Todos", pillClass: "" },
  {
    id: "fast_food",
    label: "Econômico",
    pillClass: "vitrip-badge-economico",
  },
  {
    id: "cost_benefit",
    label: "Custo-Benefício",
    pillClass: "vitrip-badge-custo",
  },
  {
    id: "must_try",
    label: "Imperdível",
    pillClass: "vitrip-badge-indispensavel",
  },
  {
    id: "fine_dining",
    label: "Famoso / Especial",
    pillClass: "vitrip-badge-especial",
  },
];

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
  const [showDiningLayer, setShowDiningLayer] = useState(false);
  const [foodFilter, setFoodFilter] = useState<DiningFilter>("all");
  const [selectedAttractionId, setSelectedAttractionId] = useState<
    string | null
  >(null);
  const [detailAttractionId, setDetailAttractionId] = useState<string | null>(
    null
  );
  // Airbnb-style bottom sheet detent for mobile stop drawer ("peek" | "half" | "full")
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>("half");
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

  const daysScrollRef = useRef<HTMLDivElement | null>(null);
  const [dayScrollState, setDayScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const updateDayScrollState = useCallback(() => {
    const el = daysScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 4;
    const canScrollLeft = el.scrollLeft > 2;
    const canScrollRight = el.scrollLeft < maxScroll - 2;
    setDayScrollState((prev) =>
      prev.hasOverflow === hasOverflow &&
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight
        ? prev
        : { hasOverflow, canScrollLeft, canScrollRight }
    );
  }, []);

  useEffect(() => {
    const el = daysScrollRef.current;
    if (!el) return;
    updateDayScrollState();

    const onScroll = () => updateDayScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateDayScrollState);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateDayScrollState())
        : null;
    resizeObserver?.observe(el);

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateDayScrollState);
      resizeObserver?.disconnect();
    };
  }, [days.length, updateDayScrollState]);

  function scrollDaysBy(direction: -1 | 1) {
    const el = daysScrollRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  function handleToggleShowDining(next: boolean) {
    setShowDiningLayer(next);
    if (!next) {
      setFoodFilter("all");
    }
  }

  const activeDayNumber = selectedDayNumber ?? internalDay;
  const currentDay =
    days.find((d) => d.dayNumber === activeDayNumber) ?? days[0] ?? null;

  const dayAnchor = useMemo(
    () => computeDaySpatialAnchor(currentDay?.attractions ?? [], hotel),
    [currentDay, hotel]
  );

  const dayDiningEntries = useMemo(() => {
    if (!currentDay) return [];
    return currentDay.attractions.flatMap((attr) =>
      filterDiningByCategory(attr.diningOptions, foodFilter).map((food) => ({
        food,
        attractionId: attr.id,
        attractionName: attr.name,
        isUnconfirmedOnMap: isDiningUnconfirmedOnMap(food, dayAnchor),
      }))
    );
  }, [currentDay, foodFilter, dayAnchor]);

  const unconfirmedDiningEntries = useMemo(
    () => dayDiningEntries.filter((entry) => entry.isUnconfirmedOnMap),
    [dayDiningEntries]
  );

  function selectDay(dayNumber: number) {
    if (onSelectDayNumber) onSelectDayNumber(dayNumber);
    else setInternalDay(dayNumber);
    setSelectedAttractionId(null);
    setDetailAttractionId(null);
  }

  function cycleSheetDetent() {
    setSheetDetent((prev) =>
      prev === "peek" ? "half" : prev === "half" ? "full" : "peek"
    );
  }

  function handleHandlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleHandlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    // Clamp live visual feedback to [-56px, +56px]
    setDragOffsetY(Math.max(-56, Math.min(56, delta)));
  }

  function handleHandlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    setDragOffsetY(0);

    if (Math.abs(delta) < 18) {
      cycleSheetDetent();
      return;
    }
    if (delta < -18) {
      setSheetDetent((prev) => (prev === "peek" ? "half" : "full"));
    } else {
      setSheetDetent((prev) => (prev === "full" ? "half" : "peek"));
    }
  }

  if (!currentDay) {
    return (
      <div className="vitrip-card rounded-[24px] border-dashed p-6 text-center text-sm text-[var(--vitrip-muted)]">
        Nenhum dia cadastrado ainda.
      </div>
    );
  }

  const allDayDiningPins = dayDiningEntries.map((entry) => ({
    ...entry.food,
    attractionId: entry.attractionId,
  }));

  const visibleDiningListEntries = showDiningLayer
    ? dayDiningEntries
    : unconfirmedDiningEntries;

  const visitedCount = currentDay.attractions.filter((a) => a.visited).length;
  const detailAttraction =
    detailAttractionId
      ? currentDay.attractions.find((a) => a.id === detailAttractionId) ?? null
      : null;

  const otherDays = days.filter((d) => d.dayNumber !== currentDay.dayNumber);

  const diningFilterBar = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[var(--vitrip-muted)]">
        Filtrar no mapa:
      </span>
      <div
        className="vitrip-tabs-scroll flex min-w-0 flex-1 items-center gap-1.5 pb-0.5"
        aria-label="Filtrar restaurantes por categoria"
      >
        {DINING_FILTER_ITEMS.map((item) => {
          const active = foodFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFoodFilter(item.id)}
              aria-pressed={active}
              className={`vitrip-press min-h-11 shrink-0 rounded-full px-3.5 text-xs font-bold transition-colors ${
                active
                  ? "bg-[var(--vitrip-accent)] text-white shadow-sm"
                  : item.pillClass
                    ? `${item.pillClass} opacity-95 hover:opacity-100`
                    : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-high)]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Row 1: Exclusive Day Selector Strip (desktop arrows when overflowing, smooth horizontal scroll on mobile) */}
      <div
        data-testid="day-selector-row"
        className="flex min-w-0 items-center gap-2"
      >
        {dayScrollState.hasOverflow ? (
          <button
            type="button"
            data-testid="days-scroll-prev"
            aria-label="Dias anteriores"
            disabled={!dayScrollState.canScrollLeft}
            onClick={() => scrollDaysBy(-1)}
            className={`vitrip-press hidden min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-xs sm:inline-flex ${
              dayScrollState.canScrollLeft
                ? "hover:border-[var(--vitrip-accent-ink)] hover:text-[var(--vitrip-accent-ink)]"
                : "cursor-not-allowed opacity-35"
            }`}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}

        <div
          ref={daysScrollRef}
          className="vitrip-tabs-scroll flex min-w-0 flex-1 items-center gap-1.5 pb-0.5"
          role="tablist"
          aria-label="Dias do roteiro"
        >
          {days.map((day) => {
            const active = currentDay.dayNumber === day.dayNumber;
            return (
              <button
                key={day.dayNumber}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectDay(day.dayNumber)}
                className={`vitrip-press vitrip-tab-slide min-h-11 shrink-0 snap-start rounded-full px-4 text-xs font-bold tabular-nums sm:text-sm ${
                  active
                    ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)] shadow-sm"
                    : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:border-[var(--vitrip-accent-ink)]"
                }`}
              >
                Dia {day.dayNumber}
              </button>
            );
          })}
        </div>

        {dayScrollState.hasOverflow ? (
          <button
            type="button"
            data-testid="days-scroll-next"
            aria-label="Próximos dias"
            disabled={!dayScrollState.canScrollRight}
            onClick={() => scrollDaysBy(1)}
            className={`vitrip-press hidden min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-xs sm:inline-flex ${
              dayScrollState.canScrollRight
                ? "hover:border-[var(--vitrip-accent-ink)] hover:text-[var(--vitrip-accent-ink)]"
                : "cursor-not-allowed opacity-35"
            }`}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Interactive Cartographic Map (edge-to-edge on mobile < lg, split rail on desktop lg+) */}
      <div className="-mx-4 lg:mx-0">
        <TripDayMap
          hotel={hotel}
          attractions={currentDay.attractions}
          diningPins={allDayDiningPins}
          selectedAttractionId={selectedAttractionId}
          showDining={showDiningLayer}
          onToggleShowDining={handleToggleShowDining}
          diningFilterBar={diningFilterBar}
          diningFilterActive={foodFilter !== "all"}
          destinationContext={destinationContext}
          onSelectAttraction={(id) => {
            setSelectedAttractionId(id);
            if (id && sheetDetent === "peek") setSheetDetent("half");
          }}
          onAddHotelClick={onAddHotelClick}
        />
      </div>

      {/* Airbnb-Style Draggable Bottom Sheet Container (Mobile < lg overlaps map; Desktop lg+ clean editorial panel) */}
      <section
        aria-label={`Paradas do Dia ${currentDay.dayNumber}`}
        data-testid="itinerary-bottom-sheet"
        data-detent={sheetDetent}
        style={
          dragOffsetY !== 0
            ? { transform: `translateY(${dragOffsetY}px)` }
            : undefined
        }
        className={`vitrip-sheet-spring relative z-10 -mx-4 -mt-3 rounded-t-[28px] border border-x-0 border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 pt-2.5 pb-5 shadow-[var(--vitrip-shadow-sheet)] lg:mx-0 lg:mt-0 lg:rounded-[24px] lg:border-x lg:p-5 ${
          sheetDetent === "full" ? "-mt-10 lg:mt-0" : ""
        }`}
      >
        {/* Centered Draggable Handle Pill (mobile < lg detent spring control) */}
        <div className="mb-2 flex justify-center lg:hidden">
          <button
            type="button"
            data-testid="sheet-drag-handle"
            aria-label={
              sheetDetent === "peek"
                ? "Expandir lista de paradas do dia"
                : sheetDetent === "full"
                  ? "Recolher lista de paradas do dia"
                  : "Alternar tamanho da lista de paradas"
            }
            onPointerDown={handleHandlePointerDown}
            onPointerMove={handleHandlePointerMove}
            onPointerUp={handleHandlePointerUp}
            onPointerCancel={() => {
              dragStartYRef.current = null;
              setDragOffsetY(0);
            }}
            className="flex min-h-11 w-36 touch-none flex-col items-center justify-center gap-1 rounded-full"
          >
            <span className="h-1 w-10 rounded-full bg-[var(--vitrip-border-strong)]" />
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--vitrip-muted)]">
              {sheetDetent === "peek" ? (
                <>
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                  Mostrar paradas
                </>
              ) : sheetDetent === "full" ? (
                <>
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  Recolher
                </>
              ) : (
                "Arraste ou toque"
              )}
            </span>
          </button>
        </div>

        {/* Sheet Header: Day Title, Visited Counter, Regenerate & Verified Sources */}
        <div className="space-y-2.5 border-b border-[var(--vitrip-divider)] pb-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold tracking-tight text-[var(--vitrip-text)] sm:text-2xl">
                Dia {currentDay.dayNumber} · {currentDay.title}
              </h2>
              {currentDay.summary ? (
                <p className="mt-0.5 line-clamp-2 text-sm text-[var(--vitrip-muted)]">
                  {currentDay.summary}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onToggleVisited && currentDay.attractions.length > 0 ? (
                <span
                  data-testid="day-visited-counter"
                  className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-1 text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  {visitedCount}/{currentDay.attractions.length} visitadas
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
              <summary className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 text-xs font-bold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                <Globe
                  className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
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

        {/* Peek Mode on Mobile < lg: Compact 1-row summary chip */}
        {sheetDetent === "peek" ? (
          <div className="pt-3 lg:hidden">
            <button
              type="button"
              onClick={() => setSheetDetent("half")}
              className="vitrip-press flex min-h-11 w-full items-center justify-between rounded-2xl bg-[var(--vitrip-surface-low)] px-4 py-3 text-left"
            >
              <span className="font-mono-spec text-xs font-bold text-[var(--vitrip-text)]">
                {currentDay.attractions.length} paradas no Dia {currentDay.dayNumber}
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[var(--vitrip-accent-ink)]">
                Ver lista completa
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        ) : null}

        {/* Photo-First 65/35 Stop Cards Grid (zero walls of text; tap card for full sheet) */}
        <div
          className={`mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 ${
            sheetDetent === "peek" ? "hidden lg:grid" : ""
          }`}
        >
          {currentDay.attractions.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-[var(--vitrip-border)] p-6 text-center text-sm text-[var(--vitrip-muted)]">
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
            const hasPhoto = Boolean(attr.imageUrl?.trim());
            const subtitleLine =
              attr.transportTip || attr.description || attr.address;

            return (
              <article
                key={attr.id}
                data-testid={`attraction-card-${attr.id}`}
                data-selected={isSelected ? "true" : "false"}
                data-visited={isVisited ? "true" : "false"}
                className={`group flex flex-col overflow-hidden rounded-[20px] border bg-[var(--vitrip-bg)] transition-[border-color,opacity,box-shadow] duration-150 ${
                  isSelected
                    ? "border-[var(--vitrip-accent)] ring-2 ring-[var(--vitrip-accent)]/25"
                    : "border-[var(--vitrip-border)] hover:border-[var(--vitrip-accent-ink)]"
                } ${isVisited ? "opacity-75" : ""}`}
              >
                {/* 65% Editorial Photo Area (or clean compact pill header when no verified photo) */}
                {hasPhoto ? (
                  <div className="relative h-[168px] w-full overflow-hidden bg-[var(--vitrip-surface-subtle)]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAttractionId(attr.id);
                        setDetailAttractionId(attr.id);
                      }}
                      aria-label={`Ver detalhes de ${attr.name}`}
                      className="block h-full w-full text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={attr.imageUrl!}
                        alt={attr.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25"
                      />
                    </button>

                    {/* Overlaid Stop Number + Time Pill & Visited Check Toggle */}
                    <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAttractionId(attr.id)}
                        aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                        className={`vitrip-press font-mono-spec pointer-events-auto inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                          isSelected
                            ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                            : "bg-[var(--vitrip-accent)] text-white"
                        }`}
                      >
                        <span>{attr.orderIndex}</span>
                        {attr.bestTimeToVisit ? (
                          <span className="max-w-[170px] truncate font-semibold opacity-95">
                            · {attr.bestTimeToVisit}
                          </span>
                        ) : null}
                      </button>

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
                          className={`vitrip-press pointer-events-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-sm transition-colors ${
                            isVisited
                              ? "vitrip-badge-economico"
                              : "bg-black/45 text-white backdrop-blur-md hover:bg-black/65"
                          }`}
                        >
                          <Check
                            className={`h-4 w-4 ${isVisited ? "stroke-[2.75]" : "opacity-65"}`}
                            aria-hidden="true"
                          />
                        </button>
                      ) : null}
                    </div>

                    {/* Subtle indicator pills at bottom of photo when curiosity/warning exist */}
                    {attr.physicalEffortWarning || attr.curiosities ? (
                      <div className="pointer-events-none absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-2">
                        {attr.curiosities ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                            <Sparkles className="h-3 w-3 text-[#FFB4A3]" aria-hidden="true" />
                            Curiosidade
                          </span>
                        ) : (
                          <span />
                        )}
                        {attr.physicalEffortWarning ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7]/95 px-2 py-0.5 text-[11px] font-bold text-[#92400E]">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Esforço
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--vitrip-divider)] bg-[var(--vitrip-surface-low)] px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedAttractionId(attr.id)}
                      aria-label={`Destacar parada ${attr.orderIndex} no mapa`}
                      className={`vitrip-press font-mono-spec inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        isSelected
                          ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                          : "bg-[var(--vitrip-accent)] text-white"
                      }`}
                    >
                      <span>{attr.orderIndex}</span>
                      {attr.bestTimeToVisit ? (
                        <span className="inline-flex min-w-0 max-w-[185px] items-center gap-1 font-semibold">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{attr.bestTimeToVisit}</span>
                        </span>
                      ) : null}
                    </button>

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
                        className={`vitrip-press inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold ${
                          isVisited
                            ? "vitrip-badge-economico"
                            : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)]"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isVisited ? "Visitada" : "Concluir"}</span>
                      </button>
                    ) : null}
                  </div>
                )}

                {/* 35% Scannable Metadata (strictly 2-3 crisp lines + 1-tap actions) */}
                <div className="flex flex-1 flex-col justify-between gap-2.5 bg-[var(--vitrip-surface)] p-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAttractionId(attr.id);
                      setDetailAttractionId(attr.id);
                    }}
                    className="block w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`font-display text-[17px] font-bold leading-snug tracking-tight ${
                          isVisited
                            ? "text-[var(--vitrip-muted)] line-through decoration-[var(--vitrip-muted)]"
                            : "text-[var(--vitrip-text)] group-hover:text-[var(--vitrip-accent-ink)]"
                        }`}
                      >
                        {attr.name}
                      </h3>
                      <ChevronRight
                        className="mt-1 h-4 w-4 shrink-0 text-[var(--vitrip-muted)]"
                        aria-hidden="true"
                      />
                    </div>

                    {subtitleLine ? (
                      <p
                        data-testid={
                          attr.transportTip ? "attraction-transport-tip" : undefined
                        }
                        className="mt-1 flex items-center gap-1.5 truncate text-xs font-medium text-[var(--vitrip-muted)]"
                      >
                        {attr.transportTip ? (
                          <Navigation
                            className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-secondary)]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="truncate">{subtitleLine}</span>
                      </p>
                    ) : null}

                    {attr.verificationStatus === "unverified_ai" ? (
                      <p
                        data-testid={`unverified-ai-badge-${attr.id}`}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-warning)]"
                      >
                        <AlertTriangle
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{UNVERIFIED_AI_BADGE_LABEL}</span>
                      </p>
                    ) : null}
                  </button>

                  {/* Compact 1-tap Pill Actions Row */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                      className="vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--vitrip-accent-soft)] px-3 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-accent)] hover:text-white"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Maps
                    </a>

                    <a
                      href={buildUberUrl({
                        latitude: attr.latitude,
                        longitude: attr.longitude,
                        nickname: attr.name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                    >
                      <Car className="h-3.5 w-3.5" aria-hidden="true" />
                      Uber
                    </a>

                    <button
                      type="button"
                      data-testid={`open-attraction-detail-${attr.id}`}
                      onClick={() => {
                        setSelectedAttractionId(attr.id);
                        setDetailAttractionId(attr.id);
                      }}
                      className="vitrip-press ml-auto inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 text-xs font-bold text-[var(--vitrip-text)] hover:border-[var(--vitrip-accent-ink)] hover:text-[var(--vitrip-accent-ink)]"
                    >
                      {filteredDining.length > 0 ? (
                        <>
                          <Utensils
                            className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                            aria-hidden="true"
                          />
                          <span>+{filteredDining.length}</span>
                          <span className="sr-only">restaurantes e detalhes</span>
                        </>
                      ) : (
                        <span>Detalhes</span>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Day Dining List (shown when Restaurantes map layer is active or when any dining item is outside the 25 km radius / unverified) */}
        {visibleDiningListEntries.length > 0 ? (
          <div
            data-testid="day-dining-list"
            className={`mt-5 space-y-3 border-t border-[var(--vitrip-divider)] pt-4 ${
              sheetDetent === "peek" ? "hidden lg:block" : ""
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--vitrip-text)]">
                <Utensils
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>
                  {showDiningLayer
                    ? `Restaurantes do Dia ${currentDay.dayNumber} (${visibleDiningListEntries.length})`
                    : `Restaurantes para conferir no Maps (${visibleDiningListEntries.length})`}
                </span>
              </h3>
              {!showDiningLayer ? (
                <p className="text-xs text-[var(--vitrip-muted)]">
                  Pinos omitidos do mapa para manter o foco na região do dia.
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visibleDiningListEntries.map(
                ({ food, attractionName, isUnconfirmedOnMap }) => (
                  <article
                    key={food.id}
                    data-testid={`day-dining-card-${food.id}`}
                    data-unconfirmed-map={isUnconfirmedOnMap ? "true" : "false"}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border bg-[var(--vitrip-surface-low)] p-3.5 ${
                      isUnconfirmedOnMap
                        ? "border-[var(--vitrip-border)] border-l-4 border-l-[var(--vitrip-warning)]"
                        : "border-[var(--vitrip-border)]"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${DINING_BADGE_CLASS[food.category]}`}
                        >
                          {DINING_CATEGORY_LABELS[food.category]}
                        </span>
                        <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-muted)]">
                          {food.priceRange}
                          {food.walkingMinutes > 0
                            ? ` · ${food.walkingMinutes} min a pé`
                            : ""}
                        </span>
                      </div>

                      <h4 className="font-display text-base font-bold leading-snug text-[var(--vitrip-text)]">
                        {food.name}
                      </h4>
                      <p className="text-xs text-[var(--vitrip-muted)]">
                        {[food.specialty, `Perto de ${attractionName}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildGoogleMapsUrl({
                          query: food.name,
                          city: destinationContext?.city,
                          country: destinationContext?.country,
                          latitude: isUnconfirmedOnMap
                            ? undefined
                            : food.latitude,
                          longitude: isUnconfirmedOnMap
                            ? undefined
                            : food.longitude,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`day-dining-maps-link-${food.id}`}
                        className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent-soft)] px-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-accent)] hover:text-white"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        Google Maps
                      </a>

                      {isUnconfirmedOnMap ? (
                        <span
                          data-testid={`dining-unconfirmed-map-badge-${food.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--vitrip-warning)]"
                        >
                          <AlertTriangle
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{UNCONFIRMED_MAP_DINING_BADGE_LABEL}</span>
                        </span>
                      ) : null}
                    </div>
                  </article>
                )
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* Slide-Up Editorial Detail Sheet for Curiosidades, Description, Dining & Edit/Move */}
      <AttractionDetailSheet
        attraction={detailAttraction}
        filteredDining={
          detailAttraction
            ? filterDiningByCategory(detailAttraction.diningOptions, foodFilter)
            : []
        }
        otherDays={otherDays}
        destinationContext={destinationContext}
        onClose={() => setDetailAttractionId(null)}
        onToggleVisited={onToggleVisited}
        onEditAttraction={onEditAttraction}
        onMoveAttraction={onMoveAttraction}
        onDeleteAttraction={onDeleteAttraction}
        onDeleteDining={onDeleteDining}
        extraSlot={
          detailAttraction && renderAttractionExtra
            ? renderAttractionExtra(detailAttraction)
            : null
        }
      />
    </div>
  );
}
