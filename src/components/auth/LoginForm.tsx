"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Mail } from "lucide-react";
import {
  signInAction,
  signUpAction,
  type AuthActionState,
} from "@/app/login/actions";
import { ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeHeaderButton } from "@/components/theme/ThemeToggle";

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
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="sr-only">ViTrip</h1>
          <ViTripWordmark size="lg" />
          <p className="text-sm text-[var(--vitrip-muted)]">
            Voos, hotéis, mapa do dia e documentos no bolso.
          </p>
        </div>
        <ThemeHeaderButton />
      </div>

      {/* Primary Auth Sheet */}
      <div className="vitrip-card rounded-2xl p-6">
        <div
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[var(--vitrip-surface-subtle)] p-1"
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
                ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
                ? "bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
            }`}
          >
            Criar conta
          </button>
        </div>

        <form action={activeAction} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[var(--vitrip-text)]"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--vitrip-muted)]"
                aria-hidden="true"
              />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className="vitrip-input min-h-11 w-full rounded-xl py-2.5 pr-3.5 pl-10 text-base"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[var(--vitrip-text)]"
            >
              Senha
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--vitrip-muted)]"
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
                className="vitrip-input min-h-11 w-full rounded-xl py-2.5 pr-3.5 pl-10 text-base"
              />
            </div>
          </div>

          {activeState.error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {activeState.error}
            </div>
          ) : null}

          {activeState.message ? (
            <div
              role="status"
              className="rounded-xl border border-[var(--vitrip-curiosity-border)] bg-[var(--vitrip-accent-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-accent-ink)]"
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
      <div className="vitrip-card rounded-2xl p-5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Explorar sem criar conta
        </h2>
        <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
          Veja o roteiro pronto de Lisboa e Sintra com carteira, hotéis A/B/C e mapa.
        </p>

        <Link
          href="/demo"
          prefetch={true}
          className="vitrip-press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-base font-semibold text-white hover:bg-[#333336] dark:bg-[#F5F5F7] dark:text-[#1D1D1F] dark:hover:bg-[#E5E5EA]"
        >
          <span>Ver Demonstração</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
