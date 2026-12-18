"use client";

import { useActionState, useState } from "react";
import { resolvePortugueseCountryName } from "@/domain/countries";
import type { TripWithDetails } from "@/domain/trip";
import {
  deleteTripAction,
  updateTripWalletAction,
  type ActionResult,
} from "@/app/trips/actions";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { CountryCombobox } from "@/components/ui/CountryCombobox";
import { PlaceAutocomplete } from "@/components/ui/PlaceAutocomplete";

const initialResult: ActionResult = { ok: false, error: null };

export function TripSettingsTab({ trip }: { trip: TripWithDetails }) {
  const [destination, setDestination] = useState(trip.destination);
  const [country, setCountry] = useState(trip.country);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [walletFormState, walletFormAction, walletFormPending] = useActionState(
    updateTripWalletAction.bind(null, trip.id),
    initialResult
  );

  const dateInvalid = Boolean(startDate && endDate && endDate < startDate);

  return (
    <div className="space-y-6">
      <form
        action={walletFormAction}
        className="vitrip-card space-y-4 rounded-2xl p-5 sm:p-6"
      >
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Dados da viagem, Seguro e Agência
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-title" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Título da viagem *
            </label>
            <input
              id="edit-title"
              name="title"
              required
              autoComplete="off"
              defaultValue={trip.title}
              placeholder="Ex.: Férias Europa 2026…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-dest" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Cidade / Destino *
            </label>
            <PlaceAutocomplete
              id="edit-dest"
              name="destination"
              mode="city"
              required
              value={destination}
              countryHint={country}
              onChange={setDestination}
              onSelect={(place) => {
                if (place.country && !country.trim()) {
                  setCountry(resolvePortugueseCountryName(place.country));
                }
              }}
              placeholder="Ex.: Lisboa & Sintra…"
            />
          </div>
          <div>
            <label htmlFor="edit-country" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              País
            </label>
            <CountryCombobox
              id="edit-country"
              name="country"
              value={country}
              onChange={setCountry}
              placeholder="Ex.: Portugal…"
            />
          </div>
          <div>
            <label htmlFor="edit-status" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Status
            </label>
            <select
              id="edit-status"
              name="status"
              defaultValue={trip.status}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            >
              <option value="planning">Planejando</option>
              <option value="confirmed">Confirmada</option>
              <option value="completed">Concluída</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit-start" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Data de início *
            </label>
            <input
              id="edit-start"
              name="startDate"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (endDate && nextStart && endDate < nextStart) {
                  setEndDate(nextStart);
                }
              }}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="edit-end" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Data de término *
            </label>
            <input
              id="edit-end"
              name="endDate"
              type="date"
              required
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-invalid={dateInvalid}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
            {dateInvalid ? (
              <p role="alert" className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]">
                A data de término deve ser igual ou posterior à data de início.
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[var(--vitrip-divider)] pt-4 sm:grid-cols-3">
          <div>
            <label htmlFor="edit-ins-provider" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Seguradora
            </label>
            <input
              id="edit-ins-provider"
              name="insuranceProvider"
              autoComplete="off"
              defaultValue={trip.insuranceProvider}
              placeholder="Ex.: Assist Card…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-ins-policy" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Nº da apólice
            </label>
            <input
              id="edit-ins-policy"
              name="insurancePolicyNumber"
              autoComplete="off"
              spellCheck={false}
              defaultValue={trip.insurancePolicyNumber}
              placeholder="Ex.: AC-998812…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="edit-ins-phone" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Telefone emergência seguro
            </label>
            <input
              id="edit-ins-phone"
              name="insurancePhone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              defaultValue={trip.insurancePhone}
              placeholder="Ex.: +55 11 4003-0000…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="edit-agency-name" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Agência de viagens
            </label>
            <input
              id="edit-agency-name"
              name="agencyName"
              autoComplete="off"
              defaultValue={trip.agencyName}
              placeholder="Ex.: Viagens & Cia…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-agency-contact" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Nome do(a) consultor(a)
            </label>
            <input
              id="edit-agency-contact"
              name="agencyContact"
              autoComplete="off"
              defaultValue={trip.agencyContact}
              placeholder="Ex.: Marina…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-agency-phone" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Telefone/WhatsApp agência
            </label>
            <input
              id="edit-agency-phone"
              name="agencyPhone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              defaultValue={trip.agencyPhone}
              placeholder="Ex.: +55 11 99999-0000…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="edit-notes" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
            Notas da viagem
          </label>
          <textarea
            id="edit-notes"
            name="notes"
            rows={3}
            defaultValue={trip.notes}
            placeholder="Lembretes rápidos, restrições ou observações…"
            className="vitrip-input w-full rounded-xl p-3 text-sm"
          />
        </div>

        {walletFormState.error ? (
          <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
            {walletFormState.error}
          </p>
        ) : null}
        {walletFormState.ok ? (
          <p role="status" aria-live="polite" className="text-sm font-semibold text-[var(--vitrip-success)]">
            Dados salvos com sucesso.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={walletFormPending || dateInvalid}
          aria-busy={walletFormPending}
          className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {walletFormPending ? "Salvando…" : "Salvar alterações"}
        </button>
      </form>

      <div className="vitrip-card rounded-2xl border-[var(--vitrip-danger-border)] p-5">
        <h3 className="text-sm font-semibold text-[var(--vitrip-danger)]">
          Zona de perigo
        </h3>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          Excluir esta viagem remove permanentemente hotéis, voos, roteiro e documentos associados.
        </p>
        <div className="mt-3">
          <ConfirmActionButton
            label="Excluir viagem"
            confirmLabel="Confirmar exclusão permanente"
            formAction={deleteTripAction.bind(null, trip.id)}
            testId="delete-trip-btn"
          />
        </div>
      </div>
    </div>
  );
}
