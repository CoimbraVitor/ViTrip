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
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
      >
        <h2 className="text-base font-bold text-[#0F172A]">
          Dados da viagem, Seguro e Agência
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            name="title"
            required
            defaultValue={trip.title}
            placeholder="Título *"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="destination"
            required
            defaultValue={trip.destination}
            placeholder="Destino *"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="country"
            defaultValue={trip.country}
            placeholder="País"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <select
            name="status"
            defaultValue={trip.status}
            className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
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
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="endDate"
            type="date"
            required
            defaultValue={trip.endDate}
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-3">
          <input
            name="insuranceProvider"
            defaultValue={trip.insuranceProvider}
            placeholder="Seguradora"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="insurancePolicyNumber"
            defaultValue={trip.insurancePolicyNumber}
            placeholder="Nº da apólice"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="insurancePhone"
            defaultValue={trip.insurancePhone}
            placeholder="Telefone emergência seguro"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="agencyName"
            defaultValue={trip.agencyName}
            placeholder="Agência de viagens"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="agencyContact"
            defaultValue={trip.agencyContact}
            placeholder="Nome do(a) consultor(a)"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
          <input
            name="agencyPhone"
            defaultValue={trip.agencyPhone}
            placeholder="Telefone/WhatsApp agência"
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        <textarea
          name="notes"
          rows={3}
          defaultValue={trip.notes}
          placeholder="Notas da viagem"
          className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
        />

        {walletFormState.error ? (
          <p className="text-sm font-medium text-red-700">
            {walletFormState.error}
          </p>
        ) : null}
        {walletFormState.ok ? (
          <p className="text-sm font-semibold text-emerald-800">
            Dados salvos com sucesso.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={walletFormPending}
          className="min-h-11 rounded-xl bg-[#0F4C5C] px-5 text-sm font-bold text-white transition hover:bg-[#0A3642] disabled:opacity-60"
        >
          {walletFormPending ? "Salvando..." : "Salvar alterações"}
        </button>
      </form>

      <div className="rounded-2xl border border-red-200 bg-[#FFFFFF] p-5">
        <h3 className="text-sm font-bold text-red-900">Zona de perigo</h3>
        <p className="mt-1 text-xs text-[#475569]">
          Excluir esta viagem remove permanentemente seus hotéis, voos, roteiro, documentos e alertas associados.
        </p>
        <form action={deleteTripAction.bind(null, trip.id)} className="mt-3">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-bold text-red-800 hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Excluir viagem
          </button>
        </form>
      </div>
    </div>
  );
}
