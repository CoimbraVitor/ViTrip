"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { MONTHS_PT, resolveCountryFromNameOrCode } from "@/domain/passport";
import {
  addVisitedPlaceAction,
  type PassportActionResult,
} from "@/app/passport/actions";
import { CountryCombobox } from "@/components/ui/CountryCombobox";
import { CountryFlag } from "@/components/ui/CountryFlag";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

interface AddVisitedPlaceFormProps {
  onClose?: () => void;
  onSuccess?: () => void;
}

const INITIAL_STATE: PassportActionResult = { ok: false, error: null };

export function AddVisitedPlaceForm({
  onClose,
  onSuccess,
}: AddVisitedPlaceFormProps) {
  const [state, formAction, isPending] = useActionState(
    addVisitedPlaceAction,
    INITIAL_STATE
  );
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [visitedMonth, setVisitedMonth] = useState("");
  const [visitedYear, setVisitedYear] = useState("");

  const resolvedCountry = useMemo(
    () => resolveCountryFromNameOrCode(country),
    [country]
  );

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
      setCity("");
      setVisitedMonth("");
      setVisitedYear("");
      onSuccess?.();
    }
  }, [state.ok, onSuccess]);

  function handlePlaceSelect(place: PlacePick) {
    if (place.city) {
      setCity(place.city);
    }
    if (place.country && !country.trim()) {
      const resolved = resolveCountryFromNameOrCode(place.country);
      setCountry(resolved?.name ?? place.country);
    }
  }

  return (
    <form
      action={formAction}
      data-testid="add-visited-place-form"
      className="vitrip-card vitrip-sheet-enter space-y-4 rounded-[20px] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--vitrip-text)]">
            Adicionar lugar visitado
          </h2>
          <p className="text-xs text-[var(--vitrip-muted)]">
            Registre destinos anteriores para completar seu mapa.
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

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="passport-country"
            className="flex items-center gap-2 text-xs font-bold text-[var(--vitrip-text)]"
          >
            <span>País</span>
            {resolvedCountry ? (
              <CountryFlag
                code={resolvedCountry.code}
                name={resolvedCountry.name}
                className="h-4 w-6 rounded-sm"
              />
            ) : null}
          </label>
          <CountryCombobox
            id="passport-country"
            name="country"
            value={country}
            onChange={setCountry}
            placeholder="Ex.: Portugal, Uruguai, Japão"
            required
            disabled={isPending}
            testId="passport-country-input"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="passport-city"
            className="block text-xs font-bold text-[var(--vitrip-text)]"
          >
            Cidade
          </label>
          <PlaceAutocomplete
            id="passport-city"
            name="city"
            mode="city"
            value={city}
            countryHint={resolvedCountry?.name ?? country}
            onChange={setCity}
            onSelect={handlePlaceSelect}
            placeholder="Ex.: Lisboa, Montevidéu, Tóquio"
            required
            disabled={isPending}
            testId="passport-city-input"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="passport-month"
            className="block text-xs font-bold text-[var(--vitrip-text)]"
          >
            Mês <span className="font-normal text-[var(--vitrip-muted)]">(opcional)</span>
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
            Ano <span className="font-normal text-[var(--vitrip-muted)]">(opcional)</span>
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
