"use client";

import { useActionState } from "react";
import { KeyRound, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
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
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
          Configurações de IA (BYOK)
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Traga sua própria chave gratuita do Google AI Studio. Ela é criptografada com AES-256-GCM no servidor e nunca volta em texto plano ao navegador.
        </p>
      </div>

      {/* Status Card */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Status atual do provedor de IA
          </h2>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-xl bg-[#F8F9FA] p-3.5 border border-[#E2E8F0]">
            <dt className="text-xs font-bold text-[#475569]">Modo de Execução</dt>
            <dd className="mt-1 font-bold text-[#0F172A]">
              {status.mockAiActive
                ? "MOCK_AI=true (0 tokens)"
                : "Gemini API (Server-side)"}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F8F9FA] p-3.5 border border-[#E2E8F0]">
            <dt className="text-xs font-bold text-[#475569]">Chave BYOK Pessoal</dt>
            <dd className="mt-1 font-bold text-[#0F172A]">
              {status.hasByokKey
                ? `Configurada (••••${status.keyLast4 ?? ""})`
                : "Não configurada"}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F8F9FA] p-3.5 border border-[#E2E8F0]">
            <dt className="text-xs font-bold text-[#475569]">
              Chave do Ambiente (.env)
            </dt>
            <dd className="mt-1 font-bold text-[#0F172A]">
              {status.ownerEnvKeyAvailable
                ? "Disponível para sua conta"
                : "Restrita ao proprietário"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Save BYOK Form */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#0F172A]">
            {status.hasByokKey
              ? "Atualizar chave do Google AI Studio"
              : "Cadastrar chave do Google AI Studio"}
          </h2>
        </div>

        <form action={formAction} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="byok-key"
              className="mb-1.5 block text-xs font-bold text-[#0F172A]"
            >
              Chave da Gemini API (aistudio.google.com/apikey)
            </label>
            <input
              id="byok-key"
              name="apiKey"
              type="password"
              required
              autoComplete="off"
              placeholder="Cole sua chave do Google AI Studio"
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
            />
          </div>

          {state.error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900"
            >
              {state.error}
            </div>
          ) : null}
          {state.message ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900"
            >
              {state.message}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F4C5C] px-5 text-sm font-bold text-white transition hover:bg-[#0A3642] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {pending ? "Criptografando..." : "Salvar chave com segurança"}
            </button>
          </div>
        </form>

        {status.hasByokKey ? (
          <form action={clearByokKeyAction} className="mt-4 border-t border-[#E2E8F0] pt-4">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-xs font-bold text-red-800 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remover chave BYOK salva
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
