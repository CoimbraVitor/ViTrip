"use client";

import { ChevronDown, ChevronRight, Loader2, Plus, Route } from "lucide-react";
import type { TripEditorialSummary } from "@/domain/ai";
import type { EssentialsDayLike } from "@/domain/essentials";
import { pluralize } from "@/domain/format";
import { formatTripDateRange } from "@/domain/trip";

export interface TripEditorialDisclosureProps {
  destination: string;
  startDate: string;
  endDate: string;
  hasHotel: boolean;
  days: readonly EssentialsDayLike[];
  summary: TripEditorialSummary | null;
  generating: boolean;
  onGenerate?: () => void;
  onOpenMapDay?: (dayNumber: number) => void;
  onAddHotel?: () => void;
}

export function TripEditorialDisclosure({
  destination,
  startDate,
  endDate,
  hasHotel,
  days,
  summary,
  generating,
  onGenerate,
  onOpenMapDay,
  onAddHotel,
}: TripEditorialDisclosureProps) {
  const totalAttractions = days.reduce(
    (sum, d) => sum + d.attractions.length,
    0
  );

  if (summary || totalAttractions > 0) {
    return (
      <details
        data-testid="essentials-editorial-disclosure"
        className="vitrip-disclosure vitrip-card group rounded-2xl px-4 py-2.5 sm:px-5"
      >
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-[var(--vitrip-text)]">
              Visão geral do roteiro
            </span>
            <span className="ml-2 text-xs text-[var(--vitrip-muted)] tabular-nums">
              {pluralize(days.length, "dia", "dias")} ·{" "}
              {pluralize(totalAttractions, "parada", "paradas")}
            </span>
          </div>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="mt-3 space-y-3 border-t border-[var(--vitrip-divider)] pt-3 pb-2 text-sm">
          {summary?.aboutDestination ? (
            <p className="max-w-[68ch] leading-relaxed text-[var(--vitrip-text)]">
              {summary.aboutDestination}
            </p>
          ) : null}
          {summary?.whatYouWillDo ? (
            <p className="max-w-[68ch] leading-relaxed text-[var(--vitrip-muted)]">
              {summary.whatYouWillDo}
            </p>
          ) : null}
          {days.length > 0 && onOpenMapDay ? (
            <ol className="divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)] pt-2">
              {days.map((day) => (
                <li
                  key={day.dayNumber}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="min-w-0 truncate text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
                    Dia {day.dayNumber} · {day.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenMapDay(day.dayNumber)}
                    className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
                  >
                    Ver no mapa
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </details>
    );
  }

  if (!onGenerate) return null;

  return (
    <section
      aria-labelledby="essentials-generate-heading"
      className="vitrip-card rounded-2xl p-4 sm:p-5"
    >
      <h3
        id="essentials-generate-heading"
        className="text-sm font-bold text-[var(--vitrip-text)]"
      >
        Roteiro ainda não montado
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
        Gere o roteiro de {destination} ({formatTripDateRange(startDate, endDate)})
        para preencher sugestões automáticas de reservas e o mapa dia a dia.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={generating}
          aria-busy={generating}
          data-testid="summary-generate-itinerary-btn"
          onClick={onGenerate}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Route className="h-4 w-4" aria-hidden="true" />
          )}
          {generating ? "Gerando roteiro..." : "Gerar roteiro com IA"}
        </button>

        {!hasHotel && onAddHotel ? (
          <button
            type="button"
            onClick={onAddHotel}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
          >
            <Plus
              className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
              aria-hidden="true"
            />
            Adicionar hotel
          </button>
        ) : null}
      </div>
    </section>
  );
}
