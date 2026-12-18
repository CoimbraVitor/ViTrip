"use client";

import { useActionState, useEffect, useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import type { ExchangeRate } from "@/domain/travel-pulse";
import type { HotelOption } from "@/domain/trip";
import { addHotelOptionAction, type ActionResult } from "@/app/trips/actions";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";
import { HotelOptionsBoard } from "@/components/wallet/HotelOptionsBoard";

const initialResult: ActionResult = { ok: false, error: null };

interface TripHotelsSectionProps {
  tripId: string;
  tripStartDate: string;
  tripEndDate: string;
  countryHint: string;
  options: HotelOption[];
  exchangeRates?: ExchangeRate[];
  onSelect: (optionId: string) => void;
  onDelete: (optionId: string) => void;
  busyOptionId: string | null;
}

export function TripHotelsSection({
  tripId,
  tripStartDate,
  tripEndDate,
  countryHint,
  options,
  exchangeRates = [],
  onSelect,
  onDelete,
  busyOptionId,
}: TripHotelsSectionProps) {
  const isFirstHotel = options.length === 0;
  const [showForm, setShowForm] = useState(isFirstHotel);
  const [hotelName, setHotelName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [checkIn, setCheckIn] = useState(tripStartDate);
  const [checkOut, setCheckOut] = useState(tripEndDate);
  const [notes, setNotes] = useState("");
  const [priceTotal, setPriceTotal] = useState("");
  const [currency, setCurrency] = useState("BRL");
  const [mealPlan, setMealPlan] = useState("");
  const [makePrimary, setMakePrimary] = useState(isFirstHotel);

  const [hotelFormState, hotelFormAction, hotelFormPending] = useActionState(
    addHotelOptionAction.bind(null, tripId),
    initialResult
  );

  const datesInvalid = Boolean(checkIn && checkOut && checkOut < checkIn);
  const hasCoordinates = Boolean(latitude.trim() && longitude.trim());

  // Close and reset form after successful save
  useEffect(() => {
    if (hotelFormState.ok) {
      setHotelName("");
      setCity("");
      setAddress("");
      setLatitude("");
      setLongitude("");
      setCheckIn(tripStartDate);
      setCheckOut(tripEndDate);
      setNotes("");
      setPriceTotal("");
      setMealPlan("");
      setMakePrimary(false);
      setShowForm(false);
    }
  }, [hotelFormState, tripStartDate, tripEndDate]);

  function handlePlaceSelect(place: PlacePick) {
    setLatitude(String(place.latitude));
    setLongitude(String(place.longitude));
    if (place.city && !city.trim()) {
      setCity(place.city);
    }
    if (!hotelName.trim() && place.primaryText) {
      setHotelName(place.primaryText.split(" · ")[0] ?? place.primaryText);
    }
  }

  return (
    <div className="space-y-4">
      {options.length > 0 ? (
        <HotelOptionsBoard
          options={options}
          country={countryHint}
          exchangeRates={exchangeRates}
          onSelect={onSelect}
          onDelete={onDelete}
          busyOptionId={busyOptionId}
        />
      ) : null}

      {!showForm ? (
        <div className="flex flex-wrap items-center justify-start">
          <button
            type="button"
            data-testid="add-compare-hotel-btn"
            onClick={() => {
              setMakePrimary(options.length === 0);
              setShowForm(true);
            }}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {options.length === 0
              ? "Adicionar hotel"
              : "Adicionar hotel ou outra cidade"}
          </button>
        </div>
      ) : (
        <form
          action={hotelFormAction}
          data-testid="single-hotel-form"
          className="vitrip-card space-y-4 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
                {isFirstHotel
                  ? "Hotel da viagem"
                  : "Adicionar hotel ou opção"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                {isFirstHotel
                  ? "Este hotel já será definido como o principal na carteira e no mapa."
                  : "Compare opções na mesma cidade ou cadastre a hospedagem de outra cidade da viagem."}
              </p>
            </div>
            {!isFirstHotel ? (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Fechar formulário de hotel"
                className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hotel-name"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Nome do hotel *
              </label>
              <input
                id="hotel-name"
                name="hotelName"
                required
                autoComplete="off"
                value={hotelName}
                onChange={(e) => setHotelName(e.target.value)}
                placeholder="Ex.: Hotel Avenida Palace…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="hotel-city"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Cidade / Estadia (opcional)
              </label>
              <input
                id="hotel-city"
                name="city"
                autoComplete="off"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: Montevidéu, Punta del Este…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="hotel-addr"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Endereço (com busca automática para o mapa)
              </label>
              <PlaceAutocomplete
                id="hotel-addr"
                name="address"
                mode="address"
                value={address}
                countryHint={countryHint}
                hasCoordinates={hasCoordinates}
                onChange={(val) => {
                  setAddress(val);
                  if (!val.trim()) {
                    setLatitude("");
                    setLongitude("");
                  }
                }}
                onSelect={handlePlaceSelect}
                placeholder="Digite o nome da rua ou hotel…"
                testId="hotel-address-autocomplete"
              />
              {hasCoordinates ? (
                <p
                  data-testid="hotel-coords-badge"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-success)] tabular-nums"
                >
                  Localização pronta para o mapa ({Number(latitude).toFixed(4)},{" "}
                  {Number(longitude).toFixed(4)})
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="hotel-checkin"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Check-in
              </label>
              <input
                id="hotel-checkin"
                name="checkIn"
                type="date"
                value={checkIn}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckIn(nextIn);
                  if (checkOut && nextIn && checkOut < nextIn) {
                    setCheckOut(nextIn);
                  }
                }}
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="hotel-checkout"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Check-out
              </label>
              <input
                id="hotel-checkout"
                name="checkOut"
                type="date"
                min={checkIn || undefined}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                aria-invalid={datesInvalid}
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
              />
              {datesInvalid ? (
                <p
                  role="alert"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  O check-out deve ser igual ou posterior ao check-in.
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="hotel-notes"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Notas (opcional)
            </label>
            <textarea
              id="hotel-notes"
              name="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Cancelamento gratuito, distância do metrô, horário de check-in…"
              className="vitrip-input w-full rounded-xl p-3 text-sm"
            />
          </div>

          {/* Progressive disclosure for optional pricing, meal plan & manual coords */}
          <details className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-4 py-2">
            <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span>Detalhes opcionais (valor, regime e coordenadas)</span>
              <ChevronDown
                className="h-4 w-4 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="mt-3 grid grid-cols-1 gap-3 pb-2 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="hotel-price"
                  className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
                >
                  Valor total
                </label>
                <input
                  id="hotel-price"
                  name="priceTotal"
                  type="number"
                  step="0.01"
                  min="0"
                  value={priceTotal}
                  onChange={(e) => setPriceTotal(e.target.value)}
                  placeholder="Ex.: 890.00…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="hotel-curr"
                  className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
                >
                  Moeda
                </label>
                <input
                  id="hotel-curr"
                  name="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  maxLength={3}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="BRL/EUR/USD…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                />
              </div>
              <div>
                <label
                  htmlFor="hotel-meal"
                  className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
                >
                  Regime
                </label>
                <input
                  id="hotel-meal"
                  name="mealPlan"
                  value={mealPlan}
                  onChange={(e) => setMealPlan(e.target.value)}
                  autoComplete="off"
                  placeholder="Ex.: Café da manhã…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="hotel-lat"
                  className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
                >
                  Latitude (preenchida pelo endereço)
                </label>
                <input
                  id="hotel-lat"
                  name="latitude"
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="Ex.: 38.7155…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="hotel-lng"
                  className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
                >
                  Longitude (preenchida pelo endereço)
                </label>
                <input
                  id="hotel-lng"
                  name="longitude"
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="Ex.: -9.1419…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              {!isFirstHotel ? (
                <label className="vitrip-input flex min-h-11 cursor-pointer items-center gap-2 self-end rounded-xl px-3 text-xs font-medium">
                  <input
                    type="checkbox"
                    name="isSelected"
                    checked={makePrimary}
                    onChange={(e) => setMakePrimary(e.target.checked)}
                    className="h-4 w-4 accent-[var(--vitrip-accent)]"
                  />
                  Definir como principal
                </label>
              ) : (
                <input type="hidden" name="isSelected" value="on" />
              )}
            </div>
          </details>

          {/* Keep hidden inputs when <details> is closed? Native inputs inside <details> are always submitted in FormData! */}

          {hotelFormState.error ? (
            <p
              role="alert"
              className="text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {hotelFormState.error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2">
            {!isFirstHotel ? (
              <button
                type="button"
                disabled={hotelFormPending}
                onClick={() => setShowForm(false)}
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Cancelar
              </button>
            ) : null}
            <button
              type="submit"
              disabled={hotelFormPending || datesInvalid}
              aria-busy={hotelFormPending}
              data-testid="save-hotel-btn"
              className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {hotelFormPending
                ? "Salvando…"
                : isFirstHotel
                  ? "Salvar hotel"
                  : "Salvar opção"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
