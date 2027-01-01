"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Plus, X } from "lucide-react";
import {
  MONTHS_PT,
  normalizeCity,
  resolveCountryFromNameOrCode,
} from "@/domain/passport";
import { pluralize } from "@/domain/format";
import {
  addVisitedPlacesBatchAction,
  type PassportActionResult,
} from "@/app/passport/actions";
import { CountryCombobox } from "@/components/ui/CountryCombobox";
import { CountryFlag } from "@/components/ui/CountryFlag";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

export interface InitialCountrySelection {
  code: string;
  name: string;
}

interface AddVisitedPlaceFormProps {
  initialCountry?: InitialCountrySelection | null;
  onClose?: () => void;
  onSuccess?: () => void;
}

const INITIAL_STATE: PassportActionResult = { ok: false, error: null };

export function AddVisitedPlaceForm({
  initialCountry = null,
  onClose,
  onSuccess,
}: AddVisitedPlaceFormProps) {
  const [state, formAction, isPending] = useActionState(
    addVisitedPlacesBatchAction,
    INITIAL_STATE
  );
  const [country, setCountry] = useState(initialCountry?.name ?? "");
  const [cityInput, setCityInput] = useState("");
  const [pendingCities, setPendingCities] = useState<string[]>([]);
  const [visitedMonth, setVisitedMonth] = useState("");
  const [visitedYear, setVisitedYear] = useState("");

  useEffect(() => {
    if (!initialCountry) return;
    setCountry(initialCountry.name);
    setCityInput("");
    setPendingCities([]);
  }, [initialCountry]);

  const resolvedCountry = useMemo(
    () => resolveCountryFromNameOrCode(country),
    [country]
  );

  const isCityLocked = !resolvedCountry || isPending;

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear; y >= 1950; y -= 1) {
      list.push(y);
    }
    return list;
  }, []);

  useEffect(() => {
    if (state.ok) {
      setCountry("");
      setCityInput("");
      setPendingCities([]);
      setVisitedMonth("");
      setVisitedYear("");
      onSuccess?.();
    }
  }, [state.ok, onSuccess]);

  function handleCountryChange(nextCountry: string) {
    const nextResolved = resolveCountryFromNameOrCode(nextCountry);
    if (
      !nextCountry.trim() ||
      nextResolved?.code !== resolvedCountry?.code
    ) {
      setCityInput("");
      setPendingCities([]);
    }
    setCountry(nextCountry);
  }

  function addCityChip(rawCity: string) {
    const clean = rawCity.trim();
    const norm = normalizeCity(clean);
    if (clean.length < 2 || !norm) return;

    setPendingCities((prev) => {
      if (prev.some((existing) => normalizeCity(existing) === norm)) {
        return prev;
      }
      return [...prev, clean];
    });
    setCityInput("");
  }

  function removeCityChip(cityToRemove: string) {
    const normTarget = normalizeCity(cityToRemove);
    setPendingCities((prev) =>
      prev.filter((item) => normalizeCity(item) !== normTarget)
    );
  }

  function handlePlaceSelect(place: PlacePick) {
    const pickedCity = (place.city || place.primaryText).trim();
    if (pickedCity) {
      addCityChip(pickedCity);
    }
  }

  const canAddTypedCity = !isCityLocked && cityInput.trim().length >= 2;
  const totalQueuedCount = useMemo(() => {
    const seen = new Set(pendingCities.map((item) => normalizeCity(item)));
    const typedNorm = normalizeCity(cityInput);
    if (cityInput.trim().length >= 2 && typedNorm && !seen.has(typedNorm)) {
      return pendingCities.length + 1;
    }
    return pendingCities.length;
  }, [pendingCities, cityInput]);

  return (
    <form
      action={formAction}
      data-testid="add-visited-place-form"
      className="vitrip-card vitrip-sheet-enter space-y-4 rounded-[20px] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-[var(--vitrip-text)]">
            {resolvedCountry
              ? `Adicionar cidades em ${resolvedCountry.name}`
              : "Adicionar lugares visitados"}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
            Escolha o país e adicione uma ou mais cidades de uma só vez.
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="vitrip-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <input
        type="hidden"
        name="countryCode"
        value={resolvedCountry?.code ?? ""}
      />
      {pendingCities.map((cityName) => (
        <input key={cityName} type="hidden" name="cities" value={cityName} />
      ))}

      <div className="space-y-4">
        {/* Step 1: Country */}
        <div className="space-y-1.5">
          <label
            htmlFor="passport-country"
            className="flex items-center gap-2 text-xs font-bold text-[var(--vitrip-text)]"
          >
            <span>1. País</span>
            {resolvedCountry ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vitrip-surface-low)] px-2 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
                <CountryFlag
                  code={resolvedCountry.code}
                  name={resolvedCountry.name}
                  className="h-3.5 w-5 rounded-[3px]"
                />
                <span>{resolvedCountry.code}</span>
              </span>
            ) : null}
          </label>
          <CountryCombobox
            id="passport-country"
            name="country"
            value={country}
            onChange={handleCountryChange}
            placeholder="Ex.: Reino Unido, Portugal, Uruguai"
            required
            disabled={isPending}
            testId="passport-country-input"
          />
        </div>

        {/* Step 2: Cities (Locked until valid country is selected) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="passport-city"
              className="flex items-center gap-1.5 text-xs font-bold text-[var(--vitrip-text)]"
            >
              <span>2. Cidades visitadas</span>
              {!resolvedCountry ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vitrip-muted)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Aguardando país</span>
                </span>
              ) : null}
            </label>
            {pendingCities.length > 0 ? (
              <span
                data-testid="passport-queued-cities-count"
                className="text-[11px] font-bold text-[var(--vitrip-accent-ink)]"
              >
                {pluralize(pendingCities.length, "cidade na lista", "cidades na lista")}
              </span>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <PlaceAutocomplete
                id="passport-city"
                name="city"
                mode="city"
                value={cityInput}
                countryCode={resolvedCountry?.code}
                selectedCountryCode={resolvedCountry?.code}
                selectedCountryName={resolvedCountry?.name}
                countryHint={resolvedCountry?.name ?? ""}
                onChange={setCityInput}
                onSelect={handlePlaceSelect}
                placeholder={
                  resolvedCountry
                    ? `Buscar cidade em ${resolvedCountry.name}`
                    : "Selecione um país primeiro"
                }
                required={pendingCities.length === 0}
                disabled={isCityLocked}
                testId="passport-city-input"
              />
            </div>

            <button
              type="button"
              onClick={() => addCityChip(cityInput)}
              disabled={!canAddTypedCity}
              data-testid="passport-add-city-chip"
              className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-low)] px-4 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Incluir cidade</span>
            </button>
          </div>

          <p className="text-[11px] text-[var(--vitrip-muted)]">
            {resolvedCountry
              ? `Mostrando cidades em ${resolvedCountry.name}. Selecione uma sugestão ou clique em Incluir cidade para montar a lista.`
              : "Selecione um país acima para buscar cidades."}
          </p>

          {pendingCities.length > 0 ? (
            <div
              role="list"
              aria-label="Cidades selecionadas para salvar"
              data-testid="passport-city-chips"
              className="flex flex-wrap gap-2 pt-0.5"
            >
              {pendingCities.map((cityName, idx) => (
                <span
                  key={cityName}
                  role="listitem"
                  data-testid={`passport-city-chip-${idx}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] py-1 pr-1.5 pl-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)]"
                >
                  <span className="max-w-[200px] truncate">{cityName}</span>
                  <button
                    type="button"
                    onClick={() => removeCityChip(cityName)}
                    disabled={isPending}
                    aria-label={`Remover ${cityName}`}
                    data-testid={`passport-remove-chip-${idx}`}
                    className="vitrip-press inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-high)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {/* Step 3: Optional Month and Year applied to the batch */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="passport-month"
              className="block text-xs font-bold text-[var(--vitrip-text)]"
            >
              Mês{" "}
              <span className="font-normal text-[var(--vitrip-muted)]">
                (opcional)
              </span>
            </label>
            <select
              id="passport-month"
              name="visitedMonth"
              value={visitedMonth}
              onChange={(e) => setVisitedMonth(e.target.value)}
              disabled={isPending}
              data-testid="passport-month-select"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            >
              <option value="">Sem mês definido</option>
              {MONTHS_PT.map((month) => (
                <option key={month.value} value={String(month.value)}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="passport-year"
              className="block text-xs font-bold text-[var(--vitrip-text)]"
            >
              Ano{" "}
              <span className="font-normal text-[var(--vitrip-muted)]">
                (opcional)
              </span>
            </label>
            <select
              id="passport-year"
              name="visitedYear"
              value={visitedYear}
              onChange={(e) => setVisitedYear(e.target.value)}
              disabled={isPending}
              data-testid="passport-year-select"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            >
              <option value="">Sem ano definido</option>
              {yearOptions.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
        {totalQueuedCount > 1 ? (
          <p className="text-[11px] text-[var(--vitrip-muted)]">
            Mês e ano selecionados valem para todas as{" "}
            {pluralize(totalQueuedCount, "cidade", "cidades")} deste envio.
          </p>
        ) : null}
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--vitrip-danger)]"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
          >
            Cancelar
          </button>
        ) : null}
        <button
          type="submit"
          disabled={isPending}
          data-testid="passport-submit-place"
          className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isPending ? "Salvando..." : "Salvar no passaporte"}</span>
        </button>
      </div>
    </form>
  );
}
