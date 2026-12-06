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
      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F4C5C] text-white">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            ViTrip
          </h1>
        </div>
        <p className="text-sm text-[#475569]">
          Voos, hotéis, mapa do dia e documentos da viagem organizados em um só lugar.
        </p>
      </div>

      {/* Primary Auth Card (flat 1px surface, zero shadow bloat) */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div
          className="mb-5 flex border-b border-[#E2E8F0]"
          role="tablist"
          aria-label="Modo de autenticação"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => setMode("signin")}
            className={`min-h-11 flex-1 border-b-2 text-sm font-semibold transition-colors ${
              mode === "signin"
                ? "border-[#0F4C5C] text-[#0F4C5C]"
                : "border-transparent text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => setMode("signup")}
            className={`min-h-11 flex-1 border-b-2 text-sm font-semibold transition-colors ${
              mode === "signup"
                ? "border-[#0F4C5C] text-[#0F4C5C]"
                : "border-transparent text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Criar conta
          </button>
        </div>

        <form action={activeAction} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[#0F172A]"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className="min-h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[#0F172A]"
            >
              Senha
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#475569]"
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
                className="min-h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          {activeState.error ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900"
            >
              {activeState.error}
            </div>
          ) : null}

          {activeState.message ? (
            <div
              role="status"
              className="rounded-lg border border-[#0F4C5C]/25 bg-[#0F4C5C]/5 px-3.5 py-2.5 text-sm font-medium text-[#0F4C5C]"
            >
              {activeState.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-12 w-full items-center justify-center rounded-lg bg-[#0F4C5C] px-4 text-base font-semibold text-white transition-colors hover:bg-[#0A3642] disabled:opacity-60"
          >
            {isPending
              ? "Entrando..."
              : mode === "signin"
                ? "Entrar"
                : "Criar conta"}
          </button>
        </form>
      </div>

      {/* Zero-account Demo CTA — clean secondary band, zero eyebrow badge spam */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Ver uma viagem pronta antes de criar conta
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          Explore o roteiro fictício de Lisboa e Sintra (4 dias) com carteira, hotéis A/B/C, mapa e alertas, sem gastar cota de IA.
        </p>

        <Link
          href="/demo"
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#C2510E] px-4 text-base font-semibold text-white transition-colors hover:bg-[#A3420A]"
        >
          <span>Ver Demonstração</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
