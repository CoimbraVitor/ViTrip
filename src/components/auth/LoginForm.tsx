"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Lock, Mail, Sparkles } from "lucide-react";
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
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F4C5C] text-white">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              ViTrip
            </h1>
            <p className="text-sm text-[#475569]">
              Gestão inteligente de viagens
            </p>
          </div>
        </div>

        <div
          className="mb-5 grid grid-cols-2 rounded-xl bg-[#F8F9FA] p-1 border border-[#E2E8F0]"
          role="tablist"
          aria-label="Modo de autenticação"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => setMode("signin")}
            className={`min-h-11 rounded-lg text-sm font-semibold transition ${
              mode === "signin"
                ? "bg-[#0F4C5C] text-white shadow-xs"
                : "text-[#0F172A] hover:bg-[#FFFFFF]"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => setMode("signup")}
            className={`min-h-11 rounded-lg text-sm font-semibold transition ${
              mode === "signup"
                ? "bg-[#0F4C5C] text-white shadow-xs"
                : "text-[#0F172A] hover:bg-[#FFFFFF]"
            }`}
          >
            Criar conta
          </button>
        </div>

        <form action={activeAction} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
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
                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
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
                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 pr-3.5 pl-10 text-base text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          {activeState.error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-900"
            >
              {activeState.error}
            </div>
          ) : null}

          {activeState.message ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-900"
            >
              {activeState.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-base font-semibold text-white transition hover:bg-[#0A3642] disabled:opacity-60"
          >
            {isPending
              ? "Processando..."
              : mode === "signin"
                ? "Entrar na minha conta"
                : "Criar minha conta"}
          </button>
        </form>
      </div>

      {/* Zero-token Demo Mode CTA */}
      <div className="rounded-2xl border-2 border-[#E36414]/40 bg-[#FFFFFF] p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4EC] px-2.5 py-1 text-xs font-bold text-[#B84B0A]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Sem conta • 0 tokens
            </span>
            <h2 className="mt-2 text-lg font-bold text-[#0F172A]">
              Explore antes de cadastrar
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Veja uma viagem completa fictícia para <strong>Lisboa &amp; Sintra (4 dias)</strong> com Carteira, opções de hotel A/B/C, personas e alertas da IA.
            </p>
          </div>
        </div>

        <Link
          href="/demo"
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C2510E] px-4 text-base font-bold text-white transition hover:bg-[#A3420A]"
        >
          <span>Ver Demonstração</span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
