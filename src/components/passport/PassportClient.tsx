"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronRight,
  Compass,
  MapPinPlus,
  Share2,
} from "lucide-react";
import {
  formatVisitedDatePt,
  type PassportSummary,
} from "@/domain/passport";
import { deleteVisitedPlaceAction } from "@/app/passport/actions";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { CountryFlag } from "@/components/ui/CountryFlag";
import { AddVisitedPlaceForm } from "./AddVisitedPlaceForm";
import { PassportWorldMap } from "./PassportWorldMap";
import { StravaStickerModal } from "./StravaStickerModal";

interface PassportClientProps {
  summary: PassportSummary;
}

export function PassportClient({ summary }: PassportClientProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);

  const { metrics, entries } = summary;
  const progressWidth = Math.min(
    100,
    metrics.countriesCount > 0 ? Math.max(3, metrics.worldPercent) : 0
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-bold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
            Passaporte
          </h1>
          <p className="mt-0.5 text-sm text-[var(--vitrip-muted)]">
            Seu mapa de lugares visitados.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStickerOpen(true)}
          data-testid="passport-open-sticker-header"
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)] sm:text-sm"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>Postar no Instagram</span>
        </button>
      </section>

      {/* World Map + 4 Metrics Card */}
      <section
        aria-label="Resumo do passaporte"
        className="vitrip-card space-y-4 rounded-[22px] p-4 sm:p-5"
      >
        <PassportWorldMap
          visitedNumericIds={summary.visitedNumericIds}
          entries={entries}
        />

        {/* 4 Key Metrics */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-[var(--vitrip-surface-low)] px-3 py-3 text-center">
            <p
              data-testid="passport-metric-countries"
              className="font-display text-2xl font-extrabold tabular-nums text-[var(--vitrip-accent-ink)]"
            >
              {metrics.countriesCount}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-muted)]">
              Países
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--vitrip-surface-low)] px-3 py-3 text-center">
            <p
              data-testid="passport-metric-cities"
              className="font-display text-2xl font-extrabold tabular-nums text-[var(--vitrip-text)]"
            >
              {metrics.citiesCount}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-muted)]">
              Cidades
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--vitrip-surface-low)] px-3 py-3 text-center">
            <p
              data-testid="passport-metric-world"
              className="font-display text-2xl font-extrabold tabular-nums text-[var(--vitrip-secondary)]"
            >
              {metrics.worldPercentLabel}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-muted)]">
              Do mundo
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--vitrip-surface-low)] px-3 py-3 text-center">
            <p
              data-testid="passport-metric-continents"
              className="font-display text-2xl font-extrabold tabular-nums text-[var(--vitrip-text)]"
            >
              {metrics.continentsCount}/{metrics.totalContinentsReference}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--vitrip-muted)]">
              Continentes
            </p>
          </div>
        </div>

        {/* World Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="text-[var(--vitrip-muted)]">
              Progresso ({metrics.countriesCount} de{" "}
              {metrics.totalCountriesReference} países)
            </span>
            <span className="font-mono-spec font-bold text-[var(--vitrip-accent-ink)]">
              {metrics.continentsCount}/{metrics.totalContinentsReference}{" "}
              continentes
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--vitrip-surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--vitrip-accent)] transition-[width] duration-300"
              style={{ width: `${progressWidth}%` }}
            />
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-expanded={showAddForm}
            data-testid="passport-toggle-add-form"
            className="vitrip-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--vitrip-text)] px-4 text-xs font-bold text-[var(--vitrip-bg)] hover:opacity-90 sm:text-sm"
          >
            <MapPinPlus className="h-4 w-4" aria-hidden="true" />
            <span>{showAddForm ? "Fechar cadastro" : "Adicionar lugar"}</span>
          </button>

          <button
            type="button"
            onClick={() => setStickerOpen(true)}
            data-testid="passport-open-sticker"
            className="vitrip-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--vitrip-accent-soft)] px-4 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-high)] sm:text-sm"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Postar no Instagram</span>
          </button>
        </div>
      </section>

      {/* Expandable Add Visited Place Form */}
      {showAddForm ? (
        <AddVisitedPlaceForm
          onClose={() => setShowAddForm(false)}
          onSuccess={() => setShowAddForm(false)}
        />
      ) : null}

      {/* Unified Visited Places List (NO "Manual" vs "ViTrip" badges) */}
      <section aria-labelledby="visited-places-heading" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="visited-places-heading"
            className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
          >
            Lugares visitados
          </h2>
          {entries.length > 0 ? (
            <span className="text-xs font-semibold text-[var(--vitrip-muted)]">
              Mais recentes
            </span>
          ) : null}
        </div>

        {entries.length === 0 ? (
          <div className="vitrip-card rounded-[20px] border-dashed p-7 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-[var(--vitrip-text)]">
              Seu passaporte ainda está em branco
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--vitrip-muted)]">
              Viagens concluídas entram automaticamente aqui. Você também pode
              registrar lugares anteriores para preencher seu mapa.
            </p>
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
              >
                <MapPinPlus className="h-4 w-4" aria-hidden="true" />
                <span>Adicionar primeiro lugar</span>
              </button>
            </div>
          </div>
        ) : (
          <ul
            data-testid="passport-places-list"
            className="vitrip-card divide-y divide-[var(--vitrip-divider)] overflow-hidden rounded-[20px]"
          >
            {entries.map((entry, index) => {
              const dateLabel = formatVisitedDatePt(
                entry.visitedMonth,
                entry.visitedYear
              );
              const subtitle = dateLabel
                ? `${entry.countryName} · ${dateLabel}`
                : entry.countryName;

              return (
                <li
                  key={entry.key}
                  data-testid={`passport-entry-${entry.countryCode}-${index}`}
                  className="flex items-center gap-3 p-3.5 sm:px-4"
                >
                  <CountryFlag
                    code={entry.countryCode}
                    name={entry.countryName}
                    className="h-8 w-11 rounded-xl"
                  />

                  {entry.tripId ? (
                    <Link
                      href={`/trips/${entry.tripId}`}
                      prefetch={true}
                      className="group flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl py-0.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display truncate text-sm font-bold text-[var(--vitrip-text)] group-hover:text-[var(--vitrip-accent-ink)] sm:text-[15px]">
                            {entry.city}
                          </span>
                          {index === 0 ? (
                            <span className="shrink-0 rounded-full bg-[var(--vitrip-accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                              Mais recente
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--vitrip-muted)]">
                          {subtitle}
                        </p>
                      </div>

                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-display truncate text-sm font-bold text-[var(--vitrip-text)] sm:text-[15px]">
                          {entry.city}
                        </p>
                        {index === 0 ? (
                          <span className="shrink-0 rounded-full bg-[var(--vitrip-accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                            Mais recente
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--vitrip-muted)]">
                        {subtitle}
                      </p>
                    </div>
                  )}

                  {entry.visitedPlaceId ? (
                    <ConfirmActionButton
                      label={`Excluir ${entry.city}`}
                      confirmLabel="Excluir"
                      ariaLabel={`Excluir ${entry.city} do passaporte`}
                      iconOnly
                      formAction={deleteVisitedPlaceAction.bind(
                        null,
                        entry.visitedPlaceId
                      )}
                      testId={`delete-visited-place-${entry.visitedPlaceId}`}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <StravaStickerModal
        open={stickerOpen}
        onClose={() => setStickerOpen(false)}
        summary={summary}
      />
    </div>
  );
}
