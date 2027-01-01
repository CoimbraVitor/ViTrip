"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Loader2,
  MapPinPlus,
  Pencil,
  Share2,
  X,
} from "lucide-react";
import {
  MONTHS_PT,
  formatVisitedDatePt,
  groupPassportEntriesByCountry,
  type PassportEntry,
  type PassportSummary,
} from "@/domain/passport";
import { pluralize } from "@/domain/format";
import {
  deleteVisitedPlaceAction,
  updateVisitedPlaceAction,
  type PassportActionResult,
} from "@/app/passport/actions";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { CountryFlag } from "@/components/ui/CountryFlag";
import { PlaceAutocomplete } from "@/components/ui/PlaceAutocomplete";
import {
  AddVisitedPlaceForm,
  type InitialCountrySelection,
} from "./AddVisitedPlaceForm";
import { PassportWorldMap } from "./PassportWorldMap";
import { StravaStickerModal } from "./StravaStickerModal";

interface PassportClientProps {
  summary: PassportSummary;
}

const INITIAL_EDIT_STATE: PassportActionResult = { ok: false, error: null };

function InlineEditVisitedPlaceRow({
  entry,
  yearOptions,
  onCancel,
  onSaved,
}: {
  entry: PassportEntry;
  yearOptions: number[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    updateVisitedPlaceAction,
    INITIAL_EDIT_STATE
  );
  const [city, setCity] = useState(entry.city);
  const [visitedMonth, setVisitedMonth] = useState(
    entry.visitedMonth ? String(entry.visitedMonth) : ""
  );
  const [visitedYear, setVisitedYear] = useState(
    entry.visitedYear ? String(entry.visitedYear) : ""
  );

  useEffect(() => {
    if (state.ok) {
      onSaved();
    }
  }, [state.ok, onSaved]);

  if (!entry.visitedPlaceId) return null;

  return (
    <form
      action={formAction}
      data-testid={`edit-visited-place-form-${entry.visitedPlaceId}`}
      className="space-y-3 rounded-xl border border-[var(--vitrip-accent)] bg-[var(--vitrip-surface)] p-3"
    >
      <input type="hidden" name="placeId" value={entry.visitedPlaceId} />

      <div className="space-y-1">
        <label
          htmlFor={`edit-city-${entry.visitedPlaceId}`}
          className="block text-[11px] font-bold text-[var(--vitrip-text)]"
        >
          Cidade em {entry.countryName}
        </label>
        <PlaceAutocomplete
          id={`edit-city-${entry.visitedPlaceId}`}
          name="city"
          mode="city"
          value={city}
          countryCode={entry.countryCode}
          selectedCountryCode={entry.countryCode}
          selectedCountryName={entry.countryName}
          countryHint={entry.countryName}
          onChange={setCity}
          onSelect={(place) => setCity(place.city || place.primaryText)}
          placeholder={`Cidade em ${entry.countryName}`}
          required
          disabled={isPending}
          testId={`edit-visited-place-city-${entry.visitedPlaceId}`}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label
            htmlFor={`edit-month-${entry.visitedPlaceId}`}
            className="block text-[11px] font-bold text-[var(--vitrip-text)]"
          >
            Mês
          </label>
          <select
            id={`edit-month-${entry.visitedPlaceId}`}
            name="visitedMonth"
            value={visitedMonth}
            onChange={(e) => setVisitedMonth(e.target.value)}
            disabled={isPending}
            data-testid={`edit-visited-place-month-${entry.visitedPlaceId}`}
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs sm:text-sm"
          >
            <option value="">Sem mês</option>
            {MONTHS_PT.map((month) => (
              <option key={month.value} value={String(month.value)}>
                {month.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor={`edit-year-${entry.visitedPlaceId}`}
            className="block text-[11px] font-bold text-[var(--vitrip-text)]"
          >
            Ano
          </label>
          <select
            id={`edit-year-${entry.visitedPlaceId}`}
            name="visitedYear"
            value={visitedYear}
            onChange={(e) => setVisitedYear(e.target.value)}
            disabled={isPending}
            data-testid={`edit-visited-place-year-${entry.visitedPlaceId}`}
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs sm:text-sm"
          >
            <option value="">Sem ano</option>
            {yearOptions.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--vitrip-danger)]"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cancelar</span>
        </button>
        <button
          type="submit"
          disabled={isPending}
          data-testid={`edit-visited-place-save-${entry.visitedPlaceId}`}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isPending ? "Salvando..." : "Salvar"}</span>
        </button>
      </div>
    </form>
  );
}

export function PassportClient({ summary }: PassportClientProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [prefilledCountry, setPrefilledCountry] =
    useState<InitialCountrySelection | null>(null);
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const addFormSectionRef = useRef<HTMLDivElement | null>(null);

  const { metrics, entries } = summary;
  const countryGroups = useMemo(
    () => groupPassportEntriesByCountry(entries),
    [entries]
  );

  const [expandedCountries, setExpandedCountries] = useState<
    Record<string, boolean>
  >(() => {
    const firstCode = countryGroups[0]?.countryCode;
    return firstCode ? { [firstCode]: true } : {};
  });

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear; y >= 1950; y -= 1) {
      list.push(y);
    }
    return list;
  }, []);

  const progressWidth = Math.min(
    100,
    metrics.countriesCount > 0 ? Math.max(3, metrics.worldPercent) : 0
  );

  function toggleCountry(code: string) {
    setExpandedCountries((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  }

  function openAddFormForCountry(country: InitialCountrySelection | null) {
    setPrefilledCountry(country);
    setShowAddForm(true);
    if (country) {
      setExpandedCountries((prev) => ({ ...prev, [country.code]: true }));
    }
    window.requestAnimationFrame(() => {
      addFormSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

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
            onClick={() => {
              if (showAddForm) {
                setShowAddForm(false);
                setPrefilledCountry(null);
              } else {
                openAddFormForCountry(null);
              }
            }}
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
      <div ref={addFormSectionRef}>
        {showAddForm ? (
          <AddVisitedPlaceForm
            initialCountry={prefilledCountry}
            onClose={() => {
              setShowAddForm(false);
              setPrefilledCountry(null);
            }}
            onSuccess={() => {
              setShowAddForm(false);
              setPrefilledCountry(null);
            }}
          />
        ) : null}
      </div>

      {/* Country-Grouped Visited Places List */}
      <section aria-labelledby="visited-places-heading" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="visited-places-heading"
            className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
          >
            Lugares visitados
          </h2>
          {countryGroups.length > 0 ? (
            <span className="text-xs font-semibold text-[var(--vitrip-muted)]">
              {pluralize(countryGroups.length, "país", "países")} · Mais recentes
            </span>
          ) : null}
        </div>

        {countryGroups.length === 0 ? (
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
                onClick={() => openAddFormForCountry(null)}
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
            className="space-y-3"
          >
            {countryGroups.map((group, index) => {
              const isExpanded = Boolean(expandedCountries[group.countryCode]);
              const panelId = `passport-country-cities-${group.countryCode}`;
              const visibleCities = group.cities.slice(0, 3).join(", ");
              const extraCitiesCount = group.cities.length - 3;
              const citiesPreview =
                extraCitiesCount > 0
                  ? `${visibleCities} +${extraCitiesCount}`
                  : visibleCities;
              const summaryParts = [
                pluralize(group.cities.length, "cidade", "cidades"),
                citiesPreview,
                group.latestDateLabel,
              ].filter(Boolean);

              return (
                <li
                  key={group.countryCode}
                  data-testid={`passport-country-card-${group.countryCode}`}
                  className="vitrip-card overflow-hidden rounded-[20px]"
                >
                  {/* Country Header Row */}
                  <div className="flex items-center gap-2 p-3 sm:px-4 sm:py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleCountry(group.countryCode)}
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      data-testid={`passport-country-toggle-${group.countryCode}`}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
                    >
                      <CountryFlag
                        code={group.countryCode}
                        name={group.countryName}
                        className="h-7 w-10 shrink-0 rounded-lg"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-display truncate text-sm font-bold text-[var(--vitrip-text)] sm:text-[15px]">
                            {group.countryName}
                          </span>
                          {index === 0 ? (
                            <span className="shrink-0 rounded-full bg-[var(--vitrip-accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                              Mais recente
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--vitrip-muted)]">
                          {summaryParts.join(" · ")}
                        </p>
                      </div>

                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openAddFormForCountry({
                          code: group.countryCode,
                          name: group.countryName,
                        })
                      }
                      aria-label={`Adicionar cidade em ${group.countryName}`}
                      data-testid={`passport-add-city-${group.countryCode}`}
                      className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
                    >
                      + Cidade
                    </button>
                  </div>

                  {/* Expanded Cities List */}
                  {isExpanded ? (
                    <div
                      id={panelId}
                      className="space-y-2 border-t border-[var(--vitrip-divider)] bg-[var(--vitrip-surface-low)] p-2.5 sm:px-4 sm:py-3"
                    >
                      {group.entries.map((entry) => {
                        const dateLabel = formatVisitedDatePt(
                          entry.visitedMonth,
                          entry.visitedYear
                        );
                        const isEditing =
                          Boolean(entry.visitedPlaceId) &&
                          editingPlaceId === entry.visitedPlaceId;

                        if (isEditing) {
                          return (
                            <InlineEditVisitedPlaceRow
                              key={entry.key}
                              entry={entry}
                              yearOptions={yearOptions}
                              onCancel={() => setEditingPlaceId(null)}
                              onSaved={() => setEditingPlaceId(null)}
                            />
                          );
                        }

                        return (
                          <div
                            key={entry.key}
                            data-testid={`passport-city-row-${entry.countryCode}-${entry.city}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-3 py-1.5"
                          >
                            {entry.tripId ? (
                              <Link
                                href={`/trips/${entry.tripId}`}
                                prefetch={true}
                                className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                              >
                                <span className="truncate text-sm font-semibold text-[var(--vitrip-text)] group-hover:text-[var(--vitrip-accent-ink)]">
                                  {entry.city}
                                </span>
                                {dateLabel ? (
                                  <span className="shrink-0 text-xs text-[var(--vitrip-muted)]">
                                    · {dateLabel}
                                  </span>
                                ) : null}
                                <ChevronRight
                                  className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)] transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : (
                              <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
                                <span className="truncate text-sm font-semibold text-[var(--vitrip-text)]">
                                  {entry.city}
                                </span>
                                {dateLabel ? (
                                  <span className="shrink-0 text-xs text-[var(--vitrip-muted)]">
                                    · {dateLabel}
                                  </span>
                                ) : null}
                              </div>
                            )}

                            {entry.visitedPlaceId ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingPlaceId(entry.visitedPlaceId)
                                  }
                                  aria-label={`Editar ${entry.city}`}
                                  data-testid={`edit-visited-place-${entry.visitedPlaceId}`}
                                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Editar</span>
                                </button>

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
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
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
