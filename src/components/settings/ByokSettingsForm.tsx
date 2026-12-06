"use client";

import { useActionState, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  PlugZap,
  Trash2,
  XCircle,
} from "lucide-react";
import type { UserAiKeyStatus } from "@/domain/ai";
import {
  clearByokKeyAction,
  saveByokKeyAction,
  type SettingsActionState,
} from "@/app/settings/actions";
import { ThemeSegmentedControl } from "@/components/theme/ThemeToggle";
import { AiStatusWidget } from "@/components/ai/AiStatusWidget";
import { useAiStatus } from "@/components/ai/AiStatusProvider";

const initialState: SettingsActionState = {
  ok: false,
  error: null,
  message: null,
};

interface KeyTestFeedback {
  ok: boolean;
  message: string;
  actionHint?: string;
}

export function ByokSettingsForm({ status }: { status: UserAiKeyStatus }) {
  const { refreshStatus } = useAiStatus();
  const [state, formAction, pending] = useActionState(
    saveByokKeyAction,
    initialState
  );
  const [draftKey, setDraftKey] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<KeyTestFeedback | null>(null);
  const testLockRef = useRef(false);

  async function handleTestKey() {
    if (testLockRef.current) return;
    testLockRef.current = true;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/settings/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          draftKey.trim() ? { apiKey: draftKey.trim() } : {}
        ),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        actionHint?: string;
      };
      setTestResult({
        ok: Boolean(json.ok),
        message:
          json.message ||
          json.error ||
          "Não foi possível validar a chave agora.",
        actionHint: json.actionHint,
      });
      void refreshStatus();
    } catch {
      setTestResult({
        ok: false,
        message: "Falha de rede ao testar a chave. Tente novamente.",
      });
    } finally {
      setTesting(false);
      testLockRef.current = false;
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)]">
          Ajustes
        </h1>
      </div>

      {/* Appearance / Dark Mode selector */}
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Aparência
        </h2>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          O mapa interativo acompanha automaticamente o tema escolhido.
        </p>
        <div className="mt-4 max-w-sm">
          <ThemeSegmentedControl />
        </div>
      </section>

      {/* AI Status & Usage Indicator */}
      <AiStatusWidget />

      {/* AI Key Status overview */}
      <section className="vitrip-card rounded-2xl">
        <dl className="grid grid-cols-1 divide-y divide-[var(--vitrip-divider)] text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
              Ambiente
            </dt>
            <dd className="mt-1 font-semibold text-[var(--vitrip-text)]">
              {status.mockAiActive
                ? "Modo simulado (sem custo)"
                : "Gemini API ativa"}
            </dd>
          </div>
          <div className="p-4">
            <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
              Sua chave pessoal
            </dt>
            <dd className="mt-1 font-semibold text-[var(--vitrip-text)] tabular-nums">
              {status.hasByokKey
                ? `Salva (••••${status.keyLast4 ?? ""})`
                : "Não configurada"}
            </dd>
          </div>
          <div className="p-4">
            <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
              Chave do servidor
            </dt>
            <dd className="mt-1 font-semibold text-[var(--vitrip-text)]">
              {status.ownerEnvKeyAvailable
                ? "Liberada para sua conta"
                : "Restrita ao administrador"}
            </dd>
          </div>
        </dl>
      </section>

      {/* 3-step visual mini-guide to get a free Gemini API Key */}
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
            Como gerar sua chave gratuita do Gemini
          </h2>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="vitrip-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent-soft)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
          >
            Abrir Google AI Studio
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              step: "1",
              title: "Acesse o AI Studio",
              desc: "Entre com sua conta Google pelo botão acima.",
            },
            {
              step: "2",
              title: "Crie a chave gratuita",
              desc: "Clique em Create API key e copie o código gerado.",
            },
            {
              step: "3",
              title: "Cole e teste abaixo",
              desc: "Salve com criptografia e confirme a conexão.",
            },
          ].map((item) => (
            <li
              key={item.step}
              className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3.5"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0066CC] text-xs font-bold text-white tabular-nums">
                {item.step}
              </span>
              <p className="mt-2 text-sm font-semibold text-[var(--vitrip-text)]">
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                {item.desc}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Save + Test BYOK Form */}
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          {status.hasByokKey ? "Gerenciar chave salva" : "Adicionar chave do Gemini"}
        </h2>

        <form action={formAction} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="byok-key"
              className="mb-1.5 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Chave da API do Google AI Studio
            </label>
            <input
              id="byok-key"
              name="apiKey"
              type="password"
              required
              autoComplete="off"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="Cole sua chave (AIza...)"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          {state.error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {state.error}
            </div>
          ) : null}
          {state.message ? (
            <div
              role="status"
              className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-success)]"
            >
              {state.message}
            </div>
          ) : null}

          {testResult ? (
            <div
              role={testResult.ok ? "status" : "alert"}
              data-testid="key-test-result"
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                testResult.ok
                  ? "border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
                  : "border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] text-[var(--vitrip-danger)]"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-semibold">{testResult.message}</p>
                {testResult.actionHint ? (
                  <p className="mt-0.5 text-xs opacity-90">
                    {testResult.actionHint}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
            >
              {pending ? "Salvando..." : "Salvar chave"}
            </button>

            <button
              type="button"
              disabled={testing}
              aria-busy={testing}
              onClick={handleTestKey}
              data-testid="test-key-button"
              className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60"
            >
              <PlugZap
                className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                aria-hidden="true"
              />
              {testing ? "Testando..." : "Testar chave"}
            </button>
          </div>
        </form>

        {status.hasByokKey ? (
          <form
            action={clearByokKeyAction}
            className="mt-5 border-t border-[var(--vitrip-divider)] pt-4"
          >
            <button
              type="submit"
              className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 text-xs font-semibold text-[var(--vitrip-danger)]"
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
