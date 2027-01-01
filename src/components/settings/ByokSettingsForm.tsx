"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_IDS,
  type AiProviderConfig,
  type AiProviderId,
  type UserAiKeyStatus,
} from "@/domain/ai";
import {
  deleteAiProviderAction,
  saveAiProviderAction,
  swapAiPrioritiesAction,
  toggleFallbackAction,
  type SettingsActionState,
} from "@/app/settings/actions";
import { ThemeSegmentedControl } from "@/components/theme/ThemeToggle";
import { AiStatusWidget } from "@/components/ai/AiStatusWidget";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import {
  AiProviderLogo,
  ProviderCardAccordion,
  type ProviderDraft,
  type ProviderFeedback,
} from "./ProviderCardAccordion";
import { AccountSecuritySection } from "./AccountSecuritySection";

function buildInitialDrafts(
  providers: AiProviderConfig[]
): Record<AiProviderId, ProviderDraft> {
  const byId = new Map(providers.map((p) => [p.provider, p]));
  const result = {} as Record<AiProviderId, ProviderDraft>;

  for (const id of AI_PROVIDER_IDS) {
    const saved = byId.get(id);
    const defaultPriority: "1" | "2" | "none" = saved
      ? saved.priority === 1
        ? "1"
        : saved.priority === 2
          ? "2"
          : "none"
      : providers.length === 0 && id === "gemini"
        ? "1"
        : providers.length === 1 && !byId.has(id)
          ? "2"
          : "none";

    result[id] = {
      apiKey: "",
      model: saved?.model || AI_PROVIDER_CATALOG[id].defaultModel,
      priority: defaultPriority,
      showKey: false,
    };
  }

  return result;
}

export function ByokSettingsForm({ status }: { status: UserAiKeyStatus }) {
  const router = useRouter();
  const { refreshStatus } = useAiStatus();
  const savedProviders = status.providers ?? [];
  const savedById = new Map(savedProviders.map((p) => [p.provider, p]));

  const primaryProvider = status.primaryProvider ?? null;
  const reserveProvider = status.reserveProvider ?? null;
  const fallbackEnabled = Boolean(status.fallbackEnabled);

  const [expandedProvider, setExpandedProvider] = useState<AiProviderId | null>(
    primaryProvider ?? "gemini"
  );
  const [drafts, setDrafts] = useState<Record<AiProviderId, ProviderDraft>>(
    () => buildInitialDrafts(savedProviders)
  );
  const providersSyncKey = savedProviders
    .map((p) => `${p.provider}:${p.model}:${p.priority ?? "n"}:${p.enabled}`)
    .join("|");

  useEffect(() => {
    const fresh = buildInitialDrafts(status.providers ?? []);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of AI_PROVIDER_IDS) {
        next[id] = {
          ...prev[id],
          model: fresh[id].model,
          priority: fresh[id].priority,
        };
      }
      return next;
    });
  }, [providersSyncKey, status.providers]);

  const [feedbackByProvider, setFeedbackByProvider] = useState<
    Partial<Record<AiProviderId, ProviderFeedback>>
  >({});
  const [testingProvider, setTestingProvider] = useState<AiProviderId | null>(
    null
  );
  const [savingProvider, setSavingProvider] = useState<AiProviderId | null>(
    null
  );
  const [barFeedback, setBarFeedback] = useState<SettingsActionState | null>(
    null
  );
  const [isBarPending, startBarTransition] = useTransition();
  const testLockRef = useRef(false);

  const connectedCount = savedProviders.length;
  const headerBadgeText = status.mockAiActive
    ? "Modo simulado"
    : connectedCount === 1
      ? "1 conectada"
      : connectedCount > 1
        ? `${connectedCount} conectadas`
        : status.ownerEnvKeyAvailable
          ? "Chave do servidor"
          : "Nenhuma conectada";

  function updateDraft(
    provider: AiProviderId,
    patch: Partial<ProviderDraft>
  ) {
    setDrafts((prev) => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        ...patch,
      },
    }));
  }

  async function handleTestProvider(provider: AiProviderId) {
    if (testLockRef.current) return;
    testLockRef.current = true;
    setTestingProvider(provider);
    setFeedbackByProvider((prev) => ({ ...prev, [provider]: undefined }));

    try {
      const draft = drafts[provider];
      const res = await fetch("/api/settings/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: draft.model,
          ...(draft.apiKey.trim() ? { apiKey: draft.apiKey.trim() } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        actionHint?: string;
        latencyMs?: number;
      };
      setFeedbackByProvider((prev) => ({
        ...prev,
        [provider]: {
          ok: Boolean(json.ok),
          message:
            json.message ||
            json.error ||
            "Não foi possível validar a chave agora.",
          actionHint: json.actionHint,
          latencyMs:
            typeof json.latencyMs === "number" ? json.latencyMs : undefined,
        },
      }));
      void refreshStatus();
    } catch {
      setFeedbackByProvider((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          message: "Falha de rede ao testar a chave. Tente novamente.",
        },
      }));
    } finally {
      setTestingProvider(null);
      testLockRef.current = false;
    }
  }

  async function handleSaveProvider(provider: AiProviderId) {
    const draft = drafts[provider];
    const saved = savedById.get(provider);
    if (!saved && !draft.apiKey.trim()) {
      setFeedbackByProvider((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          message: "Cole sua chave de API antes de salvar.",
        },
      }));
      return;
    }

    setSavingProvider(provider);
    setFeedbackByProvider((prev) => ({ ...prev, [provider]: undefined }));

    try {
      const result = await saveAiProviderAction({
        provider,
        model: draft.model,
        apiKey: draft.apiKey.trim(),
        priority: draft.priority,
      });

      setFeedbackByProvider((prev) => ({
        ...prev,
        [provider]: {
          ok: result.ok,
          message:
            result.message || result.error || "Não foi possível salvar agora.",
        },
      }));

      if (result.ok) {
        updateDraft(provider, { apiKey: "", showKey: false });
        router.refresh();
        void refreshStatus();
      }
    } finally {
      setSavingProvider(null);
    }
  }

  async function handleDeleteProvider(provider: AiProviderId) {
    setSavingProvider(provider);
    try {
      const result = await deleteAiProviderAction(provider);
      setFeedbackByProvider((prev) => ({
        ...prev,
        [provider]: {
          ok: result.ok,
          message:
            result.message || result.error || "Não foi possível remover agora.",
        },
      }));
      if (result.ok) {
        updateDraft(provider, {
          apiKey: "",
          priority: "none",
          showKey: false,
        });
        router.refresh();
        void refreshStatus();
      }
    } finally {
      setSavingProvider(null);
    }
  }

  function handleSwapPriorities() {
    setBarFeedback(null);
    startBarTransition(async () => {
      const result = await swapAiPrioritiesAction();
      setBarFeedback(result);
      if (result.ok) {
        router.refresh();
        void refreshStatus();
      }
    });
  }

  function handleToggleFallback() {
    if (!reserveProvider) return;
    setBarFeedback(null);
    startBarTransition(async () => {
      const result = await toggleFallbackAction(!fallbackEnabled);
      setBarFeedback(result);
      if (result.ok) {
        router.refresh();
        void refreshStatus();
      }
    });
  }

  return (
    <div className="space-y-6 pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--vitrip-text)]">
            Provedores de IA
          </h1>
          <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
            Suas chaves ficam criptografadas no servidor.
          </p>
        </div>

        <span
          data-testid="ai-connected-badge"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
            connectedCount > 0 || status.ownerEnvKeyAvailable
              ? "border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
              : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] text-[var(--vitrip-muted)]"
          }`}
        >
          {headerBadgeText}
        </span>
      </div>

      <section
        aria-label="Reserva automática"
        className="vitrip-card rounded-[20px] p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--vitrip-text)]">
              Reserva automática
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Se a principal falhar ou acabar a cota, troca para a reserva.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={Boolean(reserveProvider && fallbackEnabled)}
            aria-label="Ativar ou desativar reserva automática"
            disabled={!reserveProvider || isBarPending}
            onClick={handleToggleFallback}
            data-testid="fallback-toggle-btn"
            className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span
              className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                reserveProvider && fallbackEnabled
                  ? "justify-end bg-[var(--vitrip-accent)]"
                  : "justify-start bg-[var(--vitrip-border-strong)]"
              }`}
            >
              <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
            </span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              {primaryProvider ? (
                <AiProviderLogo provider={primaryProvider} size="sm" />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-xs font-semibold text-[var(--vitrip-muted)]"
                >
                  IA
                </span>
              )}
              <div>
                <p className="text-[10px] font-semibold leading-none text-[var(--vitrip-muted)]">
                  Principal
                </p>
                <p className="mt-1 text-xs font-bold leading-none text-[var(--vitrip-text)]">
                  {primaryProvider
                    ? AI_PROVIDER_CATALOG[primaryProvider].shortName
                    : status.ownerEnvKeyAvailable
                      ? "Gemini (servidor)"
                      : "Não definida"}
                </p>
              </div>
            </div>

            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />

            <div className="flex items-center gap-2">
              {reserveProvider ? (
                <AiProviderLogo provider={reserveProvider} size="sm" />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-xs font-semibold text-[var(--vitrip-muted)]"
                >
                  +
                </span>
              )}
              <div>
                <p className="text-[10px] font-semibold leading-none text-[var(--vitrip-muted)]">
                  Reserva
                </p>
                <p className="mt-1 text-xs font-bold leading-none text-[var(--vitrip-text)]">
                  {reserveProvider
                    ? AI_PROVIDER_CATALOG[reserveProvider].shortName
                    : "Sem reserva"}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!primaryProvider || !reserveProvider || isBarPending}
            onClick={handleSwapPriorities}
            data-testid="swap-providers-btn"
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            Inverter
          </button>
        </div>

        {barFeedback?.error ? (
          <p
            role="alert"
            className="mt-2.5 text-xs font-medium text-[var(--vitrip-danger)]"
          >
            {barFeedback.error}
          </p>
        ) : barFeedback?.message ? (
          <p
            role="status"
            className="mt-2.5 text-xs font-medium text-[var(--vitrip-success)]"
          >
            {barFeedback.message}
          </p>
        ) : null}
      </section>

      <section aria-label="Suas chaves" className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-sm font-bold text-[var(--vitrip-text)]">
            Suas chaves
          </h2>
          <span className="text-[11px] font-semibold text-[var(--vitrip-muted)]">
            Toque para abrir
          </span>
        </div>

        {AI_PROVIDER_IDS.map((providerId) => (
          <ProviderCardAccordion
            key={providerId}
            providerId={providerId}
            saved={savedById.get(providerId)}
            draft={drafts[providerId]}
            isExpanded={expandedProvider === providerId}
            feedback={feedbackByProvider[providerId]}
            isTesting={testingProvider === providerId}
            isSaving={savingProvider === providerId}
            ownerEnvKeyAvailable={Boolean(status.ownerEnvKeyAvailable)}
            configuredModel={status.configuredModel}
            onToggle={() =>
              setExpandedProvider(
                expandedProvider === providerId ? null : providerId
              )
            }
            onUpdateDraft={(patch) => updateDraft(providerId, patch)}
            onTest={() => void handleTestProvider(providerId)}
            onSave={() => void handleSaveProvider(providerId)}
            onDelete={() => void handleDeleteProvider(providerId)}
          />
        ))}
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Aparência
        </h2>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          O mapa interativo acompanha o tema escolhido.
        </p>
        <div className="mt-4 max-w-sm">
          <ThemeSegmentedControl />
        </div>
      </section>

      <AiStatusWidget />

      <AccountSecuritySection />
    </div>
  );
}
