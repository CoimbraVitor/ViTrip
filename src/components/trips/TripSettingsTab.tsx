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
        className="space-y-4 rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-6"
      >
        <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
          Dados da viagem, Seguro e Agência
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            name="title"
            required
            defaultValue={trip.title}
            placeholder="Título *"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <input
            name="destination"
            required
            defaultValue={trip.destination}
            placeholder="Destino *"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <input
            name="country"
            defaultValue={trip.country}
            placeholder="País"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <select
            name="status"
            defaultValue={trip.status}
            className="min-h-11 rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3 text-sm text-[#1D1D1F]"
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
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
          />
          <input
            name="endDate"
            type="date"
            required
            defaultValue={trip.endDate}
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-4 sm:grid-cols-3">
          <input
            name="insuranceProvider"
            defaultValue={trip.insuranceProvider}
            placeholder="Seguradora"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <input
            name="insurancePolicyNumber"
            defaultValue={trip.insurancePolicyNumber}
            placeholder="Nº da apólice"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
          />
          <input
            name="insurancePhone"
            defaultValue={trip.insurancePhone}
            placeholder="Telefone emergência seguro"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
          />
          <input
            name="agencyName"
            defaultValue={trip.agencyName}
            placeholder="Agência de viagens"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <input
            name="agencyContact"
            defaultValue={trip.agencyContact}
            placeholder="Nome do(a) consultor(a)"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
          />
          <input
            name="agencyPhone"
            defaultValue={trip.agencyPhone}
            placeholder="Telefone/WhatsApp agência"
            className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
          />
        </div>

        <textarea
          name="notes"
          rows={3}
          defaultValue={trip.notes}
          placeholder="Notas da viagem"
          className="w-full rounded-xl border border-black/[0.12] p-3 text-sm text-[#1D1D1F]"
        />

        {walletFormState.error ? (
          <p className="text-sm font-medium text-[#C91D2A]">
            {walletFormState.error}
          </p>
        ) : null}
        {walletFormState.ok ? (
          <p className="text-sm font-semibold text-[#0066CC]">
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

      <div className="rounded-2xl border border-red-200 bg-[#FFFFFF] p-5">
        <h3 className="text-sm font-semibold text-[#991B1B]">Zona de perigo</h3>
        <p className="mt-1 text-xs text-[#515154]">
          Excluir esta viagem remove permanentemente seus hotéis, voos, roteiro, documentos e alertas associados.
        </p>
        <form action={deleteTripAction.bind(null, trip.id)} className="mt-3">
          <button
            type="submit"
            className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-semibold text-[#C91D2A] hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Excluir viagem
          </button>
        </form>
      </div>
    </div>
  );
}
