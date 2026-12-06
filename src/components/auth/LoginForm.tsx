"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Lock, Mail } from "lucide-react";
import {
  signInAction,
  signUpAction,
  type AuthActionState,
} from "@/app/login/actions";

const initialState: AuthActionState = { error: null, message: null };

export function LoginForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signInFormAction, signInPending] = useActionState(
    signInAction,
    initialState
  );
  const [signUpState, signUpFormAction, signUpPending] = useActionState(
    signUpAction,
    initialState
  );

  const activeState = mode === "signin" ? signInState : signUpState;
  const activeAction = mode === "signin" ? signInFormAction : signUpFormAction;
  const isPending = mode === "signin" ? signInPending : signUpPending;

  return (
    <div className="w-full max-w-md space-y-6">
      {/* Brand header directly on the page canvas */}
      <div className="space-y-2.5 text-center sm:text-left">
        <div className="flex items-center justify-center gap-2.5 sm:justify-start">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0066CC] text-white">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F]">
            ViTrip
          </h1>
        </div>
        <p className="text-sm text-[#515154]">
          Voos, hotéis, mapa do dia e documentos da viagem organizados em um só lugar.
        </p>
      </div>

      {/* Primary Auth Sheet — iOS segmented control + 1px hairline surface */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-6">
        <div
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-black/[0.05] p-1"
          role="tablist"
          aria-label="Modo de autenticação"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => setMode("signin")}
            className={`vitrip-press min-h-11 rounded-lg text-sm font-semibold ${
              mode === "signin"
                ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-[0_1px_2px_rgba(29,29,31,0.1)]"
                : "text-[#515154] hover:text-[#1D1D1F]"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => setMode("signup")}
            className={`vitrip-press min-h-11 rounded-lg text-sm font-semibold ${
              mode === "signup"
                ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-[0_1px_2px_rgba(29,29,31,0.1)]"
                : "text-[#515154] hover:text-[#1D1D1F]"
            }`}
          >
            Criar conta
          </button>
        </div>

        <form action={activeAction} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#515154]"
                aria-hidden="true"
              />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className="min-h-11 w-full rounded-xl border border-black/[0.12] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#1D1D1F] placeholder:text-[#6E6E73]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              Senha
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#515154]"
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                placeholder="Mínimo 6 caracteres"
                className="min-h-11 w-full rounded-xl border border-black/[0.12] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#1D1D1F] placeholder:text-[#6E6E73]"
              />
            </div>
          </div>

          {activeState.error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#991B1B]"
            >
              {activeState.error}
            </div>
          ) : null}

          {activeState.message ? (
            <div
              role="status"
              className="rounded-xl border border-[#0066CC]/25 bg-[#0066CC]/5 px-3.5 py-2.5 text-sm font-medium text-[#0066CC]"
            >
              {activeState.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="vitrip-press flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0066CC] px-4 text-base font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {isPending
              ? "Entrando..."
              : mode === "signin"
                ? "Entrar"
                : "Criar conta"}
          </button>
        </form>
      </div>

      {/* Zero-account Demo CTA */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5">
        <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
          Ver uma viagem pronta antes de criar conta
        </h2>
        <p className="mt-1 text-sm text-[#515154]">
          Explore o roteiro fictício de Lisboa e Sintra (4 dias) com carteira, hotéis A/B/C, mapa e alertas, sem gastar cota de IA.
        </p>

        <Link
          href="/demo"
          className="vitrip-press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-base font-semibold text-white hover:bg-[#333336]"
        >
          <span>Ver Demonstração</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
