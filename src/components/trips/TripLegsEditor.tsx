"use client";

import { ArrowDownUp, Moon, Plus, X } from "lucide-react";
import { resolvePortugueseCountryName } from "@/domain/countries";
import { resolveCountryFromNameOrCode } from "@/domain/passport";
import {
  computeLegNights,
  createNextTripLeg,
  deriveTripSummaryFromLegs,
  formatLegTransferLabel,
  removeTripLeg,
  updateTripLegDates,
  type TripLeg,
  type TripLegDraft,
} from "@/domain/trip";
import { CountryCombobox } from "@/components/ui/CountryCombobox";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

interface TripLegsEditorProps {
  legs: TripLegDraft[];
  onChange: (next: TripLegDraft[]) => void;
  idPrefix: string;
  disabled?: boolean;
  isNewTrip?: boolean;
}

export function hasInvalidTripLegs(legs: readonly TripLegDraft[]): boolean {
  for (let i = 0; i < legs.length; i += 1) {
    const leg = legs[i];
    if (leg.startDate && leg.endDate && leg.endDate < leg.startDate) {
      return true;
    }
    if (i > 0) {
      const prev = legs[i - 1];
      if (prev.endDate && leg.startDate && leg.startDate < prev.endDate) {
        return true;
      }
    }
  }
  return false;
}

export function serializeTripLegsForSubmit(
  legs: readonly TripLegDraft[]
): TripLeg[] {
  return legs
    .filter((leg) => leg.city.trim().length > 0)
    .map((leg) => {
      const resolved = resolveCountryFromNameOrCode(
        leg.country,
        leg.countryCode
      );
      return {
        city: leg.city.trim(),
        country: resolved?.name ?? leg.country.trim(),
        countryCode: resolved?.code ?? (leg.countryCode ?? "").trim().toUpperCase(),
        startDate: leg.startDate.trim(),
        endDate: leg.endDate.trim(),
        latitude: leg.latitude ?? null,
        longitude: leg.longitude ?? null,
      };
    });
}

function formatNightsBadge(nights: number): string {
  if (nights === 0) return "Mesmo dia";
  return nights === 1 ? "1 noite" : `${nights} noites`;
}

export function TripLegsEditor({
  legs,
  onChange,
  idPrefix,
  disabled = false,
  isNewTrip = false,
}: TripLegsEditorProps) {
  const summary = deriveTripSummaryFromLegs(legs);
  const serializedLegs = serializeTripLegsForSubmit(legs);
  const cityCount = legs.length;
  const summaryParts: string[] = [];
  if (summary.totalDays > 0) {
    summaryParts.push(
      summary.totalDays === 1 ? "1 dia" : `${summary.totalDays} dias`
    );
  }
  summaryParts.push(cityCount === 1 ? "1 cidade" : `${cityCount} cidades`);

  function updateLegField(index: number, patch: Partial<TripLegDraft>) {
    onChange(
      legs.map((leg, idx) => (idx === index ? { ...leg, ...patch } : leg))
    );
  }

  function handleCitySelect(index: number, place: PlacePick) {
    const resolved = resolveCountryFromNameOrCode(
      place.country,
      place.countryCode
    );
    const countryName =
      resolved?.name ??
      (place.country ? resolvePortugueseCountryName(place.country) : "");

    updateLegField(index, {
      city: place.city || place.primaryText,
      country: countryName || legs[index].country,
      countryCode: resolved?.code ?? legs[index].countryCode ?? "",
      latitude: place.latitude,
      longitude: place.longitude,
    });
  }

  function handleCountryChange(index: number, value: string) {
    const resolved = resolveCountryFromNameOrCode(value);
    updateLegField(index, {
      country: value,
      countryCode: resolved?.code ?? "",
    });
  }

  return (
    <section
      aria-label="Cidades e datas da viagem"
      className="space-y-2.5"
      data-testid={`${idPrefix}-legs-editor`}
    >
      {/* Hidden derived summary & structured legs for Server Actions */}
      <input type="hidden" name="destination" value={summary.destination} />
      <input type="hidden" name="country" value={summary.country} />
      <input type="hidden" name="startDate" value={summary.startDate} />
      <input type="hidden" name="endDate" value={summary.endDate} />
      <input
        type="hidden"
        name="tripLegs"
        value={JSON.stringify(serializedLegs)}
      />

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
          Cidades e datas
        </h3>
        <span className="font-mono text-xs font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
          {summaryParts.join(" · ")}
        </span>
      </div>

      <div className="space-y-2">
        {legs.map((leg, index) => {
          const prevLeg = index > 0 ? legs[index - 1] : null;
          const transfer = prevLeg
            ? formatLegTransferLabel(prevLeg, leg)
            : null;
          const nights = computeLegNights(leg.startDate, leg.endDate);
          const legDateInvalid = Boolean(
            leg.startDate && leg.endDate && leg.endDate < leg.startDate
          );
          const prevDateConflict = Boolean(
            prevLeg?.endDate && leg.startDate && leg.startDate < prevLeg.endDate
          );
          const resolvedCountry = resolveCountryFromNameOrCode(
            leg.country,
            leg.countryCode
          );

          return (
            <div key={index} className="space-y-2">
              {index > 0 ? (
                <div
                  data-testid={`leg-transfer-connector-${index}`}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-center text-xs font-semibold ${
                    transfer?.kind === "invalid"
                      ? "bg-[var(--vitrip-danger-bg)] text-[var(--vitrip-danger)]"
                      : transfer?.kind === "overnight"
                        ? "bg-[var(--vitrip-surface-low)] text-[var(--vitrip-secondary)]"
                        : "text-[var(--vitrip-secondary)]"
                  }`}
                >
                  {transfer?.kind === "overnight" ? (
                    <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowDownUp
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {transfer
                      ? transfer.label
                      : "Preencha saída anterior e chegada para ver o deslocamento"}
                  </span>
                </div>
              ) : null}

              <article
                data-testid={`trip-leg-card-${index}`}
                className="space-y-3 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-3.5 shadow-xs sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${
                        index === 0
                          ? "bg-[var(--vitrip-accent)] text-white"
                          : "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="text-xs font-bold text-[var(--vitrip-muted)]">
                      {index === 0 ? "Primeira cidade" : `Parada ${index + 1}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {nights !== null ? (
                      <span className="rounded-full bg-[var(--vitrip-surface-low)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--vitrip-text)] tabular-nums">
                        {formatNightsBadge(nights)}
                      </span>
                    ) : null}

                    {legs.length > 1 ? (
                      <button
                        type="button"
                        disabled={disabled}
                        data-testid={`remove-leg-btn-${index}`}
                        aria-label={`Remover parada ${index + 1}${leg.city ? `: ${leg.city}` : ""}`}
                        onClick={() => onChange(removeTripLeg(legs, index))}
                        className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)] disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor={`${idPrefix}-leg-city-${index}`}
                      className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                    >
                      Cidade *
                    </label>
                    <PlaceAutocomplete
                      id={`${idPrefix}-leg-city-${index}`}
                      name={`leg_city_${index}`}
                      mode="city"
                      required
                      disabled={disabled}
                      value={leg.city}
                      countryHint={leg.country}
                      selectedCountryCode={resolvedCountry?.code}
                      selectedCountryName={resolvedCountry?.name ?? leg.country}
                      onChange={(val) => updateLegField(index, { city: val })}
                      onSelect={(place) => handleCitySelect(index, place)}
                      placeholder={
                        index === 0
                          ? "Ex.: Londres, Lisboa, Tóquio"
                          : "Ex.: Paris, Roma, Porto"
                      }
                      testId={
                        isNewTrip && index === 0
                          ? "new-trip-destination-input"
                          : `${idPrefix}-leg-city-${index}`
                      }
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`${idPrefix}-leg-country-${index}`}
                      className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                    >
                      País
                    </label>
                    <CountryCombobox
                      id={`${idPrefix}-leg-country-${index}`}
                      name={`leg_country_${index}`}
                      disabled={disabled}
                      value={leg.country}
                      onChange={(val) => handleCountryChange(index, val)}
                      placeholder="Preenchido pela cidade"
                      testId={
                        isNewTrip && index === 0
                          ? "new-trip-country-input"
                          : `${idPrefix}-leg-country-${index}`
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor={`${idPrefix}-leg-start-${index}`}
                      className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                    >
                      Chegada *
                    </label>
                    <input
                      id={`${idPrefix}-leg-start-${index}`}
                      type="date"
                      required
                      disabled={disabled}
                      min={prevLeg?.endDate || undefined}
                      value={leg.startDate}
                      aria-invalid={prevDateConflict}
                      data-testid={`${idPrefix}-leg-start-${index}`}
                      onChange={(e) =>
                        onChange(
                          updateTripLegDates(
                            legs,
                            index,
                            "startDate",
                            e.target.value
                          )
                        )
                      }
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${idPrefix}-leg-end-${index}`}
                      className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                    >
                      Saída *
                    </label>
                    <input
                      id={`${idPrefix}-leg-end-${index}`}
                      type="date"
                      required
                      disabled={disabled}
                      min={leg.startDate || prevLeg?.endDate || undefined}
                      value={leg.endDate}
                      aria-invalid={legDateInvalid}
                      data-testid={`${idPrefix}-leg-end-${index}`}
                      onChange={(e) =>
                        onChange(
                          updateTripLegDates(
                            legs,
                            index,
                            "endDate",
                            e.target.value
                          )
                        )
                      }
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                    />
                  </div>
                </div>

                {legDateInvalid ? (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[var(--vitrip-danger)]"
                  >
                    A data de saída precisa ser igual ou posterior à chegada.
                  </p>
                ) : null}
                {prevDateConflict ? (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[var(--vitrip-danger)]"
                  >
                    A chegada nesta cidade não pode ser anterior à saída da parada anterior.
                  </p>
                ) : null}
              </article>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={disabled || legs.length >= 20}
        data-testid="add-trip-leg-btn"
        onClick={() =>
          onChange([...legs, createNextTripLeg(legs[legs.length - 1])])
        }
        className="vitrip-press inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-bold text-[var(--vitrip-accent-ink)] transition-colors hover:bg-[var(--vitrip-surface-low)] disabled:opacity-50"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Adicionar outra cidade
      </button>
    </section>
  );
}
