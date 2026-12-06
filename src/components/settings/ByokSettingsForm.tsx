"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import type { UserAiKeyStatus } from "@/domain/ai";
import {
  clearByokKeyAction,
  saveByokKeyAction,
  type SettingsActionState,
} from "@/app/settings/actions";

const initialState: SettingsActionState = {
  ok: false,
  error: null,
  message: null,
};

export function ByokSettingsForm({ status }: { status: UserAiKeyStatus }) {
  const [state, formAction, pending] = useActionState(
    saveByokKeyAction,
    initialState
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F]">
          Chave de IA (Google AI Studio)
        </h1>
        <p className="mt-1 text-sm text-[#515154]">
          Configure sua própria chave do Gemini. Ela fica criptografada no servidor e nunca volta em texto plano para o navegador.
        </p>
      </div>

      {/* Status overview — single flat surface with hairline dividers */}
      <section className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF]">
        <dl className="grid grid-cols-1 divide-y divide-black/[0.06] text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <dt className="text-xs font-medium text-[#515154]">Ambiente</dt>
            <dd className="mt-1 font-semibold text-[#1D1D1F]">
              {status.mockAiActive ? "Modo simulado (sem custo)" : "Gemini API ativa"}
            </dd>
          </div>
          <div className="p-4">
            <dt className="text-xs font-medium text-[#515154]">Sua chave pessoal</dt>
            <dd className="mt-1 font-semibold text-[#1D1D1F] tabular-nums">
              {status.hasByokKey
                ? `Salva (••••${status.keyLast4 ?? ""})`
                : "Não configurada"}
            </dd>
          </div>
          <div className="p-4">
            <dt className="text-xs font-medium text-[#515154]">Chave do servidor</dt>
            <dd className="mt-1 font-semibold text-[#1D1D1F]">
              {status.ownerEnvKeyAvailable
                ? "Liberada para sua conta"
                : "Restrita ao administrador"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Save BYOK Form */}
      <section className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
          {status.hasByokKey ? "Trocar chave salva" : "Adicionar chave do Gemini"}
        </h2>

        <form action={formAction} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="byok-key"
              className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]"
            >
              Chave da API (gerada em aistudio.google.com/apikey)
            </label>
            <input
              id="byok-key"
              name="apiKey"
              type="password"
              required
              autoComplete="off"
              placeholder="Cole sua chave do Google AI Studio"
              className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6E6E73]"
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
          {state.message ? (
            <div
              role="status"
              className="rounded-xl border border-[#0066CC]/25 bg-[#0066CC]/5 px-3.5 py-2.5 text-sm font-medium text-[#0066CC]"
            >
              {state.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {pending ? "Salvando..." : "Salvar chave"}
          </button>
        </form>

        {status.hasByokKey ? (
          <form
            action={clearByokKeyAction}
            className="mt-5 border-t border-black/[0.06] pt-4"
          >
            <button
              type="submit"
              className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-[#C91D2A] hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remover chave salva
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
