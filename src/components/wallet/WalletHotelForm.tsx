"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

const MEAL_PLAN_SUGGESTIONS = [
  "Café da manhã incluído",
  "Meia pensão",
  "Pensão completa",
  "All inclusive",
  "Sem refeições",
] as const;

export interface WalletHotelFormValues {
  hotelName: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string;
  checkOut: string;
  mealPlan: string;
  notes: string;
}

interface WalletHotelFormProps {
  title: string;
  submitLabel: string;
  countryHint: string;
  initialValues: WalletHotelFormValues;
  saving?: boolean;
  error?: string | null;
  onSubmit: (values: WalletHotelFormValues) => Promise<void> | void;
  onCancel: () => void;
  testId?: string;
}

export function WalletHotelForm({
  title,
  submitLabel,
  countryHint,
  initialValues,
  saving = false,
  error = null,
  onSubmit,
  onCancel,
  testId = "wallet-hotel-form",
}: WalletHotelFormProps) {
  const [hotelName, setHotelName] = useState(initialValues.hotelName);
  const [city, setCity] = useState(initialValues.city);
  const [address, setAddress] = useState(initialValues.address);
  const [latitude, setLatitude] = useState<number | null>(
    initialValues.latitude
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialValues.longitude
  );
  const [checkIn, setCheckIn] = useState(initialValues.checkIn);
  const [checkOut, setCheckOut] = useState(initialValues.checkOut);
  const [mealPlan, setMealPlan] = useState(initialValues.mealPlan);
  const [notes, setNotes] = useState(initialValues.notes);
  const [localError, setLocalError] = useState<string | null>(null);

  const dateInvalid = Boolean(checkIn && checkOut && checkOut < checkIn);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!hotelName.trim()) {
      setLocalError("Informe o nome do hotel.");
      return;
    }
    if (dateInvalid) {
      setLocalError("A data de check-out deve ser igual ou posterior ao check-in.");
      return;
    }
    setLocalError(null);
    await onSubmit({
      hotelName: hotelName.trim(),
      city: city.trim(),
      address: address.trim(),
      latitude,
      longitude,
      checkIn,
      checkOut,
      mealPlan: mealPlan.trim(),
      notes: notes.trim(),
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid={testId}
      className="mt-4 space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
          {title}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Fechar formulário de hotel"
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="wallet-hotel-name"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Nome do hotel *
          </label>
          <input
            id="wallet-hotel-name"
            required
            autoComplete="off"
            value={hotelName}
            onChange={(e) => setHotelName(e.target.value)}
            placeholder="Ex.: Smart Hotel Montevideo…"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="wallet-hotel-city"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Cidade / Estadia
          </label>
          <PlaceAutocomplete
            id="wallet-hotel-city"
            name="city"
            mode="city"
            value={city}
            countryHint={countryHint}
            onChange={setCity}
            onSelect={(place: PlacePick) => {
              setCity(place.city || place.primaryText);
            }}
            placeholder="Ex.: Montevidéu, Lisboa, Paris"
            testId="wallet-hotel-city-input"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wallet-hotel-address"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Endereço (preenche o pino do mapa automaticamente)
          </label>
          <PlaceAutocomplete
            id="wallet-hotel-address"
            name="address"
            mode="address"
            value={address}
            countryHint={countryHint}
            hasCoordinates={latitude !== null && longitude !== null}
            onChange={(val) => {
              setAddress(val);
              if (!val.trim()) {
                setLatitude(null);
                setLongitude(null);
              }
            }}
            onSelect={(place: PlacePick) => {
              setLatitude(place.latitude);
              setLongitude(place.longitude);
              if (place.city && !city.trim()) {
                setCity(place.city);
              }
            }}
            placeholder="Busque a rua ou nome do hotel…"
            testId="wallet-hotel-address-input"
          />
          {latitude !== null && longitude !== null ? (
            <p className="mt-1 text-xs font-medium text-[var(--vitrip-success)] tabular-nums">
              Localização no mapa confirmada ({latitude.toFixed(4)},{" "}
              {longitude.toFixed(4)})
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="wallet-hotel-checkin"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Check-in
          </label>
          <input
            id="wallet-hotel-checkin"
            type="date"
            value={checkIn}
            onChange={(e) => {
              const next = e.target.value;
              setCheckIn(next);
              if (checkOut && next && checkOut < next) setCheckOut(next);
            }}
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="wallet-hotel-checkout"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Check-out
          </label>
          <input
            id="wallet-hotel-checkout"
            type="date"
            min={checkIn || undefined}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wallet-hotel-meal"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Regime / Café da manhã (opcional)
          </label>
          <input
            id="wallet-hotel-meal"
            autoComplete="off"
            value={mealPlan}
            onChange={(e) => setMealPlan(e.target.value)}
            placeholder="Ex.: Café da manhã incluído"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
          />
          <div
            className="mt-2 flex flex-wrap gap-1.5"
            aria-label="Sugestões rápidas de regime"
          >
            {MEAL_PLAN_SUGGESTIONS.map((option) => {
              const active =
                mealPlan.trim().toLowerCase() === option.toLowerCase();
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMealPlan(active ? "" : option)}
                  className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--vitrip-accent)] text-white"
                      : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wallet-hotel-notes"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Observações (opcional)
          </label>
          <textarea
            id="wallet-hotel-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Horário de check-in, reserva, transfer…"
            className="vitrip-input w-full rounded-xl p-3 text-sm"
          />
        </div>
      </div>

      {localError || error ? (
        <p role="alert" className="text-xs font-medium text-[var(--vitrip-danger)]">
          {localError || error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          data-testid="wallet-hotel-save-btn"
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : null}
          {saving ? "Salvando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
