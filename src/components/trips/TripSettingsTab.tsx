"use client";

import { useActionState, useState } from "react";
import {
  buildInitialTripLegsFromTrip,
  DEFAULT_TRIP_PROFILE,
  formatTripProfileSummary,
  type TripLegDraft,
  type TripProfile,
  type TripWithDetails,
} from "@/domain/trip";
import {
  deleteTripAction,
  updateTripWalletAction,
  type ActionResult,
} from "@/app/trips/actions";
import {
  hasInvalidTripLegs,
  TripLegsEditor,
} from "@/components/trips/TripLegsEditor";
import { TripProfileEditor } from "@/components/trips/TripProfileEditor";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

const initialResult: ActionResult = { ok: false, error: null };

export function TripSettingsTab({ trip }: { trip: TripWithDetails }) {
  const [legs, setLegs] = useState<TripLegDraft[]>(() =>
    buildInitialTripLegsFromTrip(trip)
  );
  const [hasProfile, setHasProfile] = useState<boolean>(
    Boolean(trip.tripProfile)
  );
  const [tripProfile, setTripProfile] = useState<TripProfile>(() =>
    trip.tripProfile
      ? {
          ...trip.tripProfile,
          interests: [...(trip.tripProfile.interests ?? [])],
        }
      : {
          ...DEFAULT_TRIP_PROFILE,
          interests: [...DEFAULT_TRIP_PROFILE.interests],
        }
  );
  const [walletFormState, walletFormAction, walletFormPending] = useActionState(
    updateTripWalletAction.bind(null, trip.id),
    initialResult
  );

  const dateInvalid = hasInvalidTripLegs(legs);

  return (
    <div className="space-y-6">
      <form
        action={walletFormAction}
        className="vitrip-card space-y-5 rounded-2xl p-5 sm:p-6"
      >
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Dados da viagem, Seguro e Agência
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="edit-title" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Nome da viagem *
            </label>
            <input
              id="edit-title"
              name="title"
              required
              autoComplete="off"
              defaultValue={trip.title}
              placeholder="Ex.: Eurotrip 2027, Férias em Lisboa"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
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
        </div>

        <TripLegsEditor
          legs={legs}
          onChange={setLegs}
          idPrefix="edit-trip"
          disabled={walletFormPending}
        />

        {/* Per-trip profile editor */}
        <div
          className="space-y-4 border-t border-[var(--vitrip-divider)] pt-4"
          data-testid="trip-settings-profile-section"
        >
          <input
            type="hidden"
            name="tripProfile"
            value={hasProfile ? JSON.stringify(tripProfile) : ""}
          />

          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--vitrip-text)]">
                Perfil desta viagem
              </h3>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                {hasProfile
                  ? formatTripProfileSummary(tripProfile)
                  : "Defina companhia, ritmo e interesses para guiar o roteiro e as sugestões de restaurantes."}
              </p>
            </div>

            {hasProfile ? (
              <button
                type="button"
                disabled={walletFormPending}
                onClick={() => setHasProfile(false)}
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border)] px-3 text-xs font-semibold text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)]"
              >
                Limpar perfil
              </button>
            ) : (
              <button
                type="button"
                disabled={walletFormPending}
                onClick={() => setHasProfile(true)}
                data-testid="enable-trip-profile-btn"
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-accent-soft)]"
              >
                Definir estilo desta viagem
              </button>
            )}
          </div>

          {hasProfile ? (
            <TripProfileEditor
              value={tripProfile}
              onChange={setTripProfile}
              disabled={walletFormPending}
              idPrefix="edit-trip-profile"
            />
          ) : null}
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
