"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import type { TripWithDetails } from "@/domain/trip";
import {
  deleteTripAction,
  updateTripWalletAction,
  type ActionResult,
} from "@/app/trips/actions";

const initialResult: ActionResult = { ok: false, error: null };

export function TripSettingsTab({ trip }: { trip: TripWithDetails }) {
  const [walletFormState, walletFormAction, walletFormPending] = useActionState(
    updateTripWalletAction.bind(null, trip.id),
    initialResult
  );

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
          <input
            name="title"
            required
            defaultValue={trip.title}
            placeholder="Título *"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <input
            name="destination"
            required
            defaultValue={trip.destination}
            placeholder="Destino *"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <input
            name="country"
            defaultValue={trip.country}
            placeholder="País"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <select
            name="status"
            defaultValue={trip.status}
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          >
            <option value="planning">Planejando</option>
            <option value="confirmed">Confirmada</option>
            <option value="completed">Concluída</option>
          </select>
          <input
            name="startDate"
            type="date"
            required
            defaultValue={trip.startDate}
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
          />
          <input
            name="endDate"
            type="date"
            required
            defaultValue={trip.endDate}
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[var(--vitrip-divider)] pt-4 sm:grid-cols-3">
          <input
            name="insuranceProvider"
            defaultValue={trip.insuranceProvider}
            placeholder="Seguradora"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <input
            name="insurancePolicyNumber"
            defaultValue={trip.insurancePolicyNumber}
            placeholder="Nº da apólice"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
          />
          <input
            name="insurancePhone"
            defaultValue={trip.insurancePhone}
            placeholder="Telefone emergência seguro"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
          />
          <input
            name="agencyName"
            defaultValue={trip.agencyName}
            placeholder="Agência de viagens"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <input
            name="agencyContact"
            defaultValue={trip.agencyContact}
            placeholder="Nome do(a) consultor(a)"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          />
          <input
            name="agencyPhone"
            defaultValue={trip.agencyPhone}
            placeholder="Telefone/WhatsApp agência"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
          />
        </div>

        <textarea
          name="notes"
          rows={3}
          defaultValue={trip.notes}
          placeholder="Notas da viagem"
          className="vitrip-input w-full rounded-xl p-3 text-sm"
        />

        {walletFormState.error ? (
          <p className="text-sm font-medium text-[var(--vitrip-danger)]">
            {walletFormState.error}
          </p>
        ) : null}
        {walletFormState.ok ? (
          <p className="text-sm font-semibold text-[var(--vitrip-accent-ink)]">
            Dados salvos com sucesso.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={walletFormPending}
          className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
        >
          {walletFormPending ? "Salvando..." : "Salvar alterações"}
        </button>
      </form>

      <div className="vitrip-card rounded-2xl border-[var(--vitrip-danger-border)] p-5">
        <h3 className="text-sm font-semibold text-[var(--vitrip-danger)]">
          Zona de perigo
        </h3>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          Excluir esta viagem remove permanentemente hotéis, voos, roteiro e documentos associados.
        </p>
        <form action={deleteTripAction.bind(null, trip.id)} className="mt-3">
          <button
            type="submit"
            className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 text-sm font-semibold text-[var(--vitrip-danger)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Excluir viagem
          </button>
        </form>
      </div>
    </div>
  );
}
