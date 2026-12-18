"use client";

import { ChevronRight, Loader2, Plus, Route } from "lucide-react";
import type { TripEditorialSummary } from "@/domain/ai";
import type { TripWeatherSnapshot } from "@/domain/travel-pulse";
import { pluralize } from "@/domain/format";
import { formatTripDateRange } from "@/domain/trip";
import type { ItineraryDayView } from "@/components/itinerary/DayItineraryMapView";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { TripWeatherCard } from "@/components/pulse/TripWeatherCard";

interface TripSummaryTabProps {
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  hasHotel: boolean;
  days: ItineraryDayView[];
  summary: TripEditorialSummary | null;
  weather?: TripWeatherSnapshot | null;
  generating?: boolean;
  generateError?: UiAiError | null;
  generateNote?: string | null;
  onGenerate?: () => void;
  onOpenMapDay?: (dayNumber: number) => void;
  onAddHotel?: () => void;
}

function buildFallbackSummary(
  destination: string,
  country: string,
  days: ItineraryDayView[]
): TripEditorialSummary {
  const totalStops = days.reduce((acc, d) => acc + d.attractions.length, 0);
  const totalDining = days.reduce(
    (acc, d) =>
      acc + d.attractions.reduce((s, a) => s + a.diningOptions.length, 0),
    0
  );
  const dayThemes = days
    .slice(0, 4)
    .map((d) => `Dia ${d.dayNumber} (${d.title})`)
    .join(", ");

  return {
    aboutDestination: `${destination}${country ? `, em ${country},` : ""} reúne patrimônio local, bairros caminháveis e gastronomia autêntica para explorar em ritmo confortável.`,
    whatYouWillDo: `O roteiro atual organiza ${pluralize(days.length, "dia", "dias")} com ${pluralize(totalStops, "parada", "paradas")} e ${pluralize(totalDining, "sugestão gastronômica", "sugestões gastronômicas")}, passando por ${dayThemes}.`,
    whyDoIt:
      "As paradas estão distribuídas por proximidade e período do dia para reduzir deslocamentos longos e encaixar cada experiência no melhor horário.",
  };
}

export function TripSummaryTab({
  destination,
  country,
  startDate,
  endDate,
  hasHotel,
  days,
  summary,
  weather = null,
  generating = false,
  generateError = null,
  generateNote = null,
  onGenerate,
  onOpenMapDay,
  onAddHotel,
}: TripSummaryTabProps) {
  const totalAttractions = days.reduce((sum, d) => sum + d.attractions.length, 0);
  const totalDining = days.reduce(
    (sum, d) =>
      sum + d.attractions.reduce((acc, a) => acc + a.diningOptions.length, 0),
    0
  );

  const hasPersistedSummary = Boolean(
    summary &&
      (summary.aboutDestination || summary.whatYouWillDo || summary.whyDoIt)
  );

  // Clean editorial empty state when the trip has neither summary nor itinerary yet
  if (!hasPersistedSummary && totalAttractions === 0) {
    return (
      <div className="space-y-4">
        {weather ? <TripWeatherCard weather={weather} /> : null}
        <section
          aria-labelledby="summary-empty-heading"
          data-testid="trip-summary-empty"
          className="vitrip-card rounded-2xl p-6 sm:p-8"
        >
          <div className="max-w-[65ch] space-y-3">
            <h2
              id="summary-empty-heading"
              className="text-xl font-semibold tracking-tight text-[var(--vitrip-text)]"
            >
              Resumo editorial da viagem
            </h2>
            <p className="text-sm leading-relaxed text-[var(--vitrip-muted)]">
              Gere o roteiro com IA para montar a visão completa de{" "}
              <strong className="font-semibold text-[var(--vitrip-text)]">
                {destination}
                {country ? `, ${country}` : ""}
              </strong>{" "}
              ({formatTripDateRange(startDate, endDate)}): sobre o destino, o que
              fazer em cada período do dia (3 a 5 atrações + 2 a 3 restaurantes
              locais) e os principais destaques.
            </p>

            {!hasHotel ? (
              <p className="text-xs text-[var(--vitrip-muted)]">
                Sem hotel cadastrado ainda — a IA monta o roteiro a partir das
                regiões centrais sem inventar hospedagem.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {onGenerate ? (
                <button
                  type="button"
                  disabled={generating}
                  aria-busy={generating}
                  data-testid="summary-generate-itinerary-btn"
                  onClick={onGenerate}
                  className="vitrip-press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                >
                  {generating ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Route className="h-4 w-4" aria-hidden="true" />
                  )}
                  {generating
                    ? "Gerando roteiro e resumo…"
                    : "Gerar roteiro e resumo com IA"}
                </button>
              ) : null}

              {!hasHotel && onAddHotel ? (
                <button
                  type="button"
                  onClick={onAddHotel}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <Plus className="h-4 w-4 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                  Adicionar hotel
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {generateError ? (
          <AiErrorCallout
            error={generateError}
            onRetry={onGenerate}
            retrying={generating}
          />
        ) : null}
      </div>
    );
  }

  const editorial = hasPersistedSummary
    ? summary!
    : buildFallbackSummary(destination, country, days);

  return (
    <div className="space-y-4">
      {generateNote ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-success)]"
        >
          {generateNote}
        </div>
      ) : null}

      {generateError ? (
        <AiErrorCallout
          error={generateError}
          onRetry={onGenerate}
          retrying={generating}
        />
      ) : null}

      {weather ? <TripWeatherCard weather={weather} /> : null}

      {/* Single cohesive editorial surface with hairline dividers (no nested cards, 68ch reading measure) */}
      <article
        data-testid="trip-summary-editorial"
        className="vitrip-card divide-y divide-[var(--vitrip-divider)] rounded-2xl"
      >
        {/* 1. Sobre o destino */}
        <section aria-labelledby="summary-about-heading" className="p-6 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="summary-about-heading"
              className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]"
            >
              Sobre o destino
            </h2>
            <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
              {pluralize(days.length, "dia", "dias")} ·{" "}
              {pluralize(totalAttractions, "parada", "paradas")} ·{" "}
              {pluralize(totalDining, "restaurante", "restaurantes")}
            </span>
          </div>
          <p className="mt-2.5 max-w-[68ch] text-[15px] leading-relaxed text-[var(--vitrip-text)]">
            {editorial.aboutDestination}
          </p>
        </section>

        {/* 2. O que vai ser feito */}
        <section aria-labelledby="summary-plan-heading" className="p-6 sm:p-7">
          <h2
            id="summary-plan-heading"
            className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]"
          >
            O que vai ser feito
          </h2>
          <p className="mt-2.5 max-w-[68ch] text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
            {editorial.whatYouWillDo}
          </p>

          {days.length > 0 ? (
            <ol className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
              {days.map((day) => {
                const diningCount = day.attractions.reduce(
                  (acc, a) => acc + a.diningOptions.length,
                  0
                );
                return (
                  <li key={day.dayNumber} className="py-3 first:pt-3 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--vitrip-text)] tabular-nums">
                          Dia {day.dayNumber} · {day.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--vitrip-muted)] tabular-nums">
                          {pluralize(day.attractions.length, "atração", "atrações")} ·{" "}
                          {pluralize(diningCount, "restaurante", "restaurantes")}
                          {day.summary ? ` — ${day.summary}` : ""}
                        </p>
                      </div>
                      {onOpenMapDay ? (
                        <button
                          type="button"
                          onClick={() => onOpenMapDay(day.dayNumber)}
                          aria-label={`Abrir Dia ${day.dayNumber} no mapa e roteiro`}
                          className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
                        >
                          Ver dia
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </section>

        {/* 3. Por que fazer (destaques) */}
        <section aria-labelledby="summary-why-heading" className="p-6 sm:p-7">
          <h2
            id="summary-why-heading"
            className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]"
          >
            Por que fazer
          </h2>
          <p className="mt-2.5 max-w-[68ch] text-[15px] leading-relaxed text-[var(--vitrip-text)]">
            {editorial.whyDoIt}
          </p>
        </section>

        {/* Discreet footer bar for missing hotel shortcut or map navigation */}
        {!hasHotel && onAddHotel ? (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--vitrip-surface-tint)] px-6 py-4">
            <p className="text-xs text-[var(--vitrip-muted)]">
              Nenhum hotel definido ainda — este roteiro foi planejado pelas
              regiões centrais de {destination}.
            </p>
            <button
              type="button"
              data-testid="summary-add-hotel-btn"
              onClick={onAddHotel}
              className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Adicionar hotel
            </button>
          </div>
        ) : null}
      </article>
    </div>
  );
}
