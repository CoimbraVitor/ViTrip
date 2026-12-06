"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { createTripAction, type ActionResult } from "@/app/trips/actions";

const initialState: ActionResult = { ok: false, error: null };

export function NewTripForm() {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    createTripAction,
    initialState
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Nova Viagem
      </button>
    );
  }

  return (
    <section
      aria-labelledby="new-trip-heading"
      className="w-full rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="new-trip-heading"
          className="text-lg font-semibold tracking-tight text-[#1D1D1F]"
        >
          Cadastrar nova viagem
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-black/[0.08] text-[#515154] hover:bg-[#F5F5F7]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form action={formAction} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              Título da viagem *
            </label>
            <input
              id="title"
              name="title"
              required
              placeholder="Ex.: Férias Europa 2026"
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F]"
            />
          </div>

          <div>
            <label
              htmlFor="destination"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              Destino *
            </label>
            <input
              id="destination"
              name="destination"
              required
              placeholder="Ex.: Lisboa & Sintra"
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F]"
            />
          </div>

          <div>
            <label
              htmlFor="country"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              País
            </label>
            <input
              id="country"
              name="country"
              placeholder="Ex.: Portugal"
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F]"
            />
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue="planning"
              className="min-h-11 w-full rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3.5 text-sm text-[#1D1D1F]"
            >
              <option value="planning">Planejando</option>
              <option value="confirmed">Confirmada</option>
              <option value="completed">Concluída</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="startDate"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              Data de início *
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              required
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F] tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="endDate"
              className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
            >
              Data de término *
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              required
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="notes"
            className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
          >
            Observações gerais
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            placeholder="Preferências, objetivos ou lembretes desta viagem"
            className="w-full rounded-xl border border-black/[0.12] p-3 text-sm text-[#1D1D1F]"
          />
        </div>

        {state.error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#991B1B]"
          >
            {state.error}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="vitrip-press min-h-11 rounded-xl border border-black/[0.12] px-4 text-sm font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {isPending ? "Salvando..." : "Criar viagem"}
          </button>
        </div>
      </form>
    </section>
  );
}
