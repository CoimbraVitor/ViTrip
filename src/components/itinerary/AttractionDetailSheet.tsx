"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CalendarCheck,
  Car,
  Check,
  Clock,
  Flame,
  MapPin,
  Navigation,
  Pencil,
  Sparkles,
  UserCheck,
  Utensils,
  X,
} from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { VerifiedPlacePhoto } from "@/components/ui/VerifiedPlacePhoto";
import { UNVERIFIED_AI_BADGE_LABEL } from "@/domain/existence-gate";
import {
  DINING_CATEGORY_LABELS,
  type DiningCategory,
} from "@/domain/itinerary";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import type {
  ItineraryAttractionView,
  ItineraryDayView,
  ItineraryDiningView,
} from "./DayItineraryMapView";

const DINING_BADGE_CLASS: Record<DiningCategory, string> = {
  fast_food: "vitrip-badge-economico",
  cost_benefit: "vitrip-badge-custo",
  must_try: "vitrip-badge-indispensavel",
  fine_dining: "vitrip-badge-especial",
};

interface AttractionDetailSheetProps {
  attraction: ItineraryAttractionView | null;
  filteredDining: ItineraryDiningView[];
  otherDays: ItineraryDayView[];
  destinationContext?: { city?: string; country?: string };
  onClose: () => void;
  onToggleVisited?: (attractionId: string, visited: boolean) => void;
  onEditAttraction?: (attraction: ItineraryAttractionView) => void;
  onMoveAttraction?: (
    attractionId: string,
    targetDayNumber: number,
    targetDayId?: string
  ) => void;
  onDeleteAttraction?: (attractionId: string) => void;
  onDeleteDining?: (diningId: string) => void;
  extraSlot?: React.ReactNode;
}

export function AttractionDetailSheet({
  attraction,
  filteredDining,
  otherDays,
  destinationContext,
  onClose,
  onToggleVisited,
  onEditAttraction,
  onMoveAttraction,
  onDeleteAttraction,
  onDeleteDining,
  extraSlot,
}: AttractionDetailSheetProps) {
  useEffect(() => {
    if (!attraction) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [attraction, onClose]);

  if (!attraction || typeof document === "undefined") return null;

  const isVisited = Boolean(attraction.visited);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attraction-detail-title"
      data-testid="attraction-detail-sheet"
    >
      {/* Dimmed Backdrop */}
      <button
        type="button"
        aria-label="Fechar detalhes da atração"
        onClick={onClose}
        className="fixed inset-0 h-full w-full bg-black/55 backdrop-blur-[3px]"
      />

      {/* Slide-up Sheet (Mobile) / Centered Editorial Dialog (Desktop) */}
      <div className="vitrip-modal-up relative z-10 flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] shadow-[var(--vitrip-shadow-float)] sm:rounded-[28px]">
        {/* Mobile drag affordance + sticky header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--vitrip-divider)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`font-mono-spec flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                isVisited
                  ? "bg-[var(--vitrip-success)]"
                  : "bg-[var(--vitrip-accent)]"
              }`}
            >
              {isVisited ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                attraction.orderIndex
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="attraction-detail-title"
                className="font-display truncate text-lg font-bold text-[var(--vitrip-text)]"
              >
                {attraction.name}
              </h2>
              {attraction.bestTimeToVisit ? (
                <p className="font-mono-spec flex items-center gap-1 text-xs font-medium text-[var(--vitrip-accent-ink)]">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{attraction.bestTimeToVisit}</span>
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="attraction-detail-close"
            aria-label="Fechar detalhes"
            className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-surface-low)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <VerifiedPlacePhoto
            imageUrl={attraction.imageUrl}
            imageAttribution={attraction.imageAttribution}
            alt={attraction.name}
          />

          {attraction.transportTip ? (
            <div className="flex items-start gap-2 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 py-2.5 text-xs font-medium text-[var(--vitrip-text)]">
              <Navigation
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-secondary)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-bold">Como chegar:</strong>{" "}
                {attraction.transportTip}
              </span>
            </div>
          ) : null}

          {attraction.verificationStatus === "unverified_ai" ? (
            <div
              data-testid="detail-unverified-ai-notice"
              className="flex items-start gap-2 rounded-2xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--vitrip-warning)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                {UNVERIFIED_AI_BADGE_LABEL}. Confirme endereço e funcionamento
                antes de sair.
              </span>
            </div>
          ) : null}

          {attraction.description ? (
            <p className="text-sm leading-relaxed text-[var(--vitrip-muted)]">
              {attraction.description}
            </p>
          ) : null}

          {attraction.personaMatch ? (
            <div
              data-testid="attraction-persona-match"
              className="flex items-start gap-2 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-secondary-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--vitrip-secondary)]"
            >
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-bold">Para o grupo:</strong>{" "}
                {attraction.personaMatch}
              </span>
            </div>
          ) : null}

          {attraction.curiosities ? (
            <div
              data-testid="attraction-curiosity-block"
              className="rounded-2xl border border-[var(--vitrip-curiosity-border)] bg-[var(--vitrip-curiosity-bg)] p-4"
            >
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vitrip-accent-ink)]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Curiosidade do local
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--vitrip-text)]">
                {attraction.curiosities}
              </p>
            </div>
          ) : null}

          {attraction.physicalEffortWarning ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] p-3.5 text-xs leading-relaxed text-[var(--vitrip-text)]">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
                aria-hidden="true"
              />
              <p>
                <strong className="text-[var(--vitrip-warning)]">
                  Esforço físico:
                </strong>{" "}
                {attraction.physicalEffortWarning}
              </p>
            </div>
          ) : null}

          {/* Primary Actions Row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={buildGoogleMapsUrl({
                query: attraction.name,
                city: destinationContext?.city,
                country: destinationContext?.country,
                latitude: attraction.latitude,
                longitude: attraction.longitude,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Google Maps
            </a>

            <a
              href={buildUberUrl({
                latitude: attraction.latitude,
                longitude: attraction.longitude,
                nickname: attraction.name,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              <Car className="h-4 w-4" aria-hidden="true" />
              Uber
            </a>

            {onToggleVisited ? (
              <button
                type="button"
                onClick={() => onToggleVisited(attraction.id, !isVisited)}
                className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold ${
                  isVisited
                    ? "vitrip-badge-economico"
                    : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)]"
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {isVisited ? "Visitada" : "Marcar visitada"}
              </button>
            ) : null}
          </div>

          {/* Management Actions (Edit / Move / Delete) */}
          {(onEditAttraction || (onMoveAttraction && otherDays.length > 0) || onDeleteAttraction) ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--vitrip-divider)] pt-3">
              {onEditAttraction ? (
                <button
                  type="button"
                  data-testid={`edit-attraction-${attraction.id}`}
                  onClick={() => {
                    onClose();
                    onEditAttraction(attraction);
                  }}
                  className="vitrip-press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar
                </button>
              ) : null}

              {onMoveAttraction && otherDays.length > 0 ? (
                <label className="relative inline-flex min-h-10 items-center">
                  <ArrowRightLeft
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--vitrip-muted)]"
                    aria-hidden="true"
                  />
                  <select
                    aria-label={`Mover ${attraction.name} para outro dia`}
                    data-testid={`move-attraction-${attraction.id}`}
                    value=""
                    onChange={(e) => {
                      const targetNum = Number(e.target.value);
                      if (!targetNum) return;
                      const targetDay = otherDays.find(
                        (d) => d.dayNumber === targetNum
                      );
                      onMoveAttraction(attraction.id, targetNum, targetDay?.id);
                      onClose();
                    }}
                    className="vitrip-input min-h-10 cursor-pointer rounded-full py-0 pr-7 pl-8 text-xs font-bold text-[var(--vitrip-text)]"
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

              {onDeleteAttraction ? (
                <div className="ml-auto">
                  <ConfirmActionButton
                    label={`Remover atração ${attraction.name}`}
                    confirmLabel="Remover"
                    ariaLabel={`Remover atração ${attraction.name}`}
                    iconOnly
                    onConfirm={() => {
                      onDeleteAttraction(attraction.id);
                      onClose();
                    }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Nearby Dining Section */}
          {(filteredDining.length > 0 || extraSlot) ? (
            <section className="space-y-3 border-t border-[var(--vitrip-divider)] pt-4">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--vitrip-text)]">
                <Utensils
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Onde comer perto ({filteredDining.length})</span>
              </h3>

              {filteredDining.length === 0 ? (
                <p className="text-xs text-[var(--vitrip-muted)]">
                  Nenhuma opção nesta categoria perto desta parada.
                </p>
              ) : (
                <ul className="space-y-3">
                  {filteredDining.map((food) => (
                    <li
                      key={food.id}
                      className="rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-3.5 shadow-[var(--vitrip-shadow-card)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${DINING_BADGE_CLASS[food.category]}`}
                        >
                          {food.category === "must_try" ? (
                            <Flame className="h-3 w-3" aria-hidden="true" />
                          ) : food.category === "fine_dining" ? (
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                          ) : null}
                          {DINING_CATEGORY_LABELS[food.category]}
                        </span>
                        <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-muted)]">
                          {food.priceRange} · {food.walkingMinutes} min a pé
                        </span>
                      </div>

                      <p className="font-display mt-2 text-base font-bold leading-snug text-[var(--vitrip-text)]">
                        {food.name}
                      </p>

                      {food.specialty ? (
                        <div
                          data-testid="dining-specialty"
                          className="mt-2 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--vitrip-text)] dark:bg-[var(--vitrip-surface-subtle)]"
                        >
                          <strong className="font-bold text-[var(--vitrip-accent-ink)]">
                            O que pedir:
                          </strong>{" "}
                          {food.specialty}
                        </div>
                      ) : null}

                      {food.whyRecommended ? (
                        <p
                          data-testid="dining-why-recommended"
                          className="mt-2 text-[13px] leading-relaxed text-[var(--vitrip-muted)]"
                        >
                          <strong className="font-bold text-[var(--vitrip-text)]">
                            Por que vale:
                          </strong>{" "}
                          {food.whyRecommended}
                        </p>
                      ) : null}

                      {food.closedDay || food.reservationTip ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {food.closedDay ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
                              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {food.closedDay}
                            </span>
                          ) : null}
                          {food.reservationTip ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-secondary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-secondary)]">
                              <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {food.reservationTip}
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {food.verificationStatus === "unverified_ai" ? (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-warning)]">
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{UNVERIFIED_AI_BADGE_LABEL}</span>
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--vitrip-divider)] pt-2.5">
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
                          className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--vitrip-accent)] px-3.5 text-xs font-bold text-white hover:bg-[var(--vitrip-accent-hover)]"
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
                          className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                        >
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                          Uber
                        </a>
                        {onDeleteDining ? (
                          <div className="ml-auto">
                            <ConfirmActionButton
                              label={`Remover ${food.name}`}
                              confirmLabel="Remover"
                              ariaLabel={`Remover ${food.name}`}
                              iconOnly
                              onConfirm={() => onDeleteDining(food.id)}
                            />
                          </div>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {extraSlot}
            </section>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
