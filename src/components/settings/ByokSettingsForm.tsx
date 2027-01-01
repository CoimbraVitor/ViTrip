"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  XCircle,
  Zap,
} from "lucide-react";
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
  updatePasswordAction,
  type SettingsActionState,
} from "@/app/settings/actions";
import { ThemeSegmentedControl } from "@/components/theme/ThemeToggle";
import { AiStatusWidget } from "@/components/ai/AiStatusWidget";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

const initialState: SettingsActionState = {
  ok: false,
  error: null,
  message: null,
};

interface ProviderFeedback {
  ok: boolean;
  message: string;
  actionHint?: string;
  latencyMs?: number;
}

interface ProviderDraft {
  apiKey: string;
  model: string;
  priority: "1" | "2" | "none";
  showKey: boolean;
}

function AiProviderLogo({
  provider,
  size = "md",
}: {
  provider: AiProviderId;
  size?: "sm" | "md";
}) {
  const uniqueId = useId();
  const boxClass = size === "sm" ? "h-8 w-8 rounded-xl" : "h-10 w-10 rounded-xl";
  const iconSize = size === "sm" ? 16 : 20;

  if (provider === "gemini") {
    const gradId = `vitrip-gemini-grad-${uniqueId}`;
    return (
      <span
        className={`${boxClass} inline-flex shrink-0 items-center justify-center border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]`}
        aria-hidden="true"
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 28 28"
          fill="none"
        >
          <defs>
            <linearGradient id={gradId} x1="2" y1="2" x2="26" y2="26">
              <stop stopColor="#4285F4" />
              <stop offset="0.5" stopColor="#9B72CB" />
              <stop offset="1" stopColor="#D96570" />
            </linearGradient>
          </defs>
          <path
            d="M14 1.5C15.1 9.5 18.5 12.9 26.5 14C18.5 15.1 15.1 18.5 14 26.5C12.9 18.5 9.5 15.1 1.5 14C9.5 12.9 12.9 9.5 14 1.5Z"
            fill={`url(#${gradId})`}
          />
        </svg>
      </span>
    );
  }

  if (provider === "openai") {
    return (
      <span
        className={`${boxClass} inline-flex shrink-0 items-center justify-center bg-[#101012] text-white`}
        aria-hidden="true"
      >
        <svg
          width={iconSize - 1}
          height={iconSize - 1}
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07z" />
        </svg>
      </span>
    );
  }

  if (provider === "anthropic") {
    return (
      <span
        className={`${boxClass} inline-flex shrink-0 items-center justify-center bg-[#D97757] text-white`}
        aria-hidden="true"
      >
        <svg
          width={iconSize - 1}
          height={iconSize - 1}
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2.2l1.2 6.8 5.2-4.6-3.1 6.2 6.5-1.1-5.6 3.9 5.6 3.9-6.5-1.1 3.1 6.2-5.2-4.6L12 21.8l-1.2-6.8-5.2 4.6 3.1-6.2-6.5 1.1 5.6-3.9-5.6-3.9 6.5 1.1-3.1-6.2 5.2 4.6L12 2.2z" />
        </svg>
      </span>
    );
  }

  if (provider === "groq") {
    return (
      <span
        className={`${boxClass} inline-flex shrink-0 items-center justify-center bg-[#F55036] text-white`}
        aria-hidden="true"
      >
        <svg
          width={iconSize - 2}
          height={iconSize - 2}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11.5" cy="10.5" r="5.5" />
          <path d="M17 10.5V16a4.5 4.5 0 0 1-8.4 2.2" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={`${boxClass} inline-flex shrink-0 items-center justify-center bg-[#6467F2] text-white`}
      aria-hidden="true"
    >
      <svg
        width={iconSize - 2}
        height={iconSize - 2}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 12h6l3-5h7" />
        <path d="M17 4l3 3-3 3" />
        <path d="M10 12l3 5h7" />
        <path d="M17 14l3 3-3 3" />
      </svg>
    </span>
  );
}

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

  const [pwdState, pwdFormAction, pwdPending] = useActionState(
    updatePasswordAction,
    initialState
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 6;
  const passwordMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const passwordReady =
    newPassword.length >= 6 && newPassword === confirmPassword;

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
          latencyMs: typeof json.latencyMs === "number" ? json.latencyMs : undefined,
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
            result.message ||
            result.error ||
            "Não foi possível salvar agora.",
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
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

      {/* Clean automatic fallback bar */}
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

      {/* Inline accordion provider list */}
      <section aria-label="Suas chaves" className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-sm font-bold text-[var(--vitrip-text)]">
            Suas chaves
          </h2>
          <span className="text-[11px] font-semibold text-[var(--vitrip-muted)]">
            Toque para abrir
          </span>
        </div>

        {AI_PROVIDER_IDS.map((providerId) => {
          const catalog = AI_PROVIDER_CATALOG[providerId];
          const saved = savedById.get(providerId);
          const draft = drafts[providerId];
          const isExpanded = expandedProvider === providerId;
          const feedback = feedbackByProvider[providerId];
          const isTesting = testingProvider === providerId;
          const isSaving = savingProvider === providerId;

          const modelOptions = catalog.models.some((m) => m.id === draft.model)
            ? catalog.models
            : [{ id: draft.model, label: draft.model }, ...catalog.models];

          const roleBadge =
            saved?.priority === 1
              ? {
                  label: "Principal",
                  className:
                    "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]",
                }
              : saved?.priority === 2
                ? {
                    label: saved.enabled ? "Reserva" : "Reserva pausada",
                    className:
                      "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)]",
                  }
                : !saved && catalog.badge
                  ? {
                      label: catalog.badge,
                      className:
                        catalog.badge === "Grátis"
                          ? "bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
                          : "bg-[var(--vitrip-surface-low)] text-[var(--vitrip-muted)]",
                    }
                  : null;

          const statusLine = saved
            ? `Conectado · ${saved.model} · ••••${saved.keyLast4}`
            : providerId === "gemini" && status.ownerEnvKeyAvailable
              ? `Chave do servidor ativa · ${status.configuredModel ?? catalog.defaultModel}`
              : "Não configurado";

          return (
            <article
              key={providerId}
              data-testid={`provider-card-${providerId}`}
              className={`overflow-hidden rounded-[20px] bg-[var(--vitrip-surface)] transition-colors ${
                isExpanded
                  ? "border-2 border-[var(--vitrip-accent)] shadow-[var(--vitrip-shadow-card)]"
                  : "border border-[var(--vitrip-border)]"
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={`provider-panel-${providerId}`}
                onClick={() =>
                  setExpandedProvider(isExpanded ? null : providerId)
                }
                data-testid={`provider-toggle-${providerId}`}
                className="vitrip-press flex min-h-16 w-full items-center justify-between gap-3 p-3.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AiProviderLogo provider={providerId} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold text-[var(--vitrip-text)]">
                        {catalog.name}
                      </h3>
                      {roleBadge ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${roleBadge.className}`}
                        >
                          {roleBadge.label}
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`font-mono-spec mt-0.5 truncate text-[11px] font-medium ${
                        saved
                          ? "text-[var(--vitrip-success)]"
                          : "text-[var(--vitrip-muted)]"
                      }`}
                    >
                      {statusLine}
                    </p>
                  </div>
                </div>

                {isExpanded ? (
                  <ChevronUp
                    className="h-5 w-5 shrink-0 text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-[var(--vitrip-muted)]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {isExpanded ? (
                <div
                  id={`provider-panel-${providerId}`}
                  className="space-y-3.5 border-t border-[var(--vitrip-divider)] bg-[var(--vitrip-surface-low)]/45 px-3.5 pt-3.5 pb-4 sm:px-4"
                >
                  <div>
                    <label
                      htmlFor={`provider-key-${providerId}`}
                      className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                    >
                      Chave de API
                    </label>
                    <div className="relative">
                      <input
                        id={`provider-key-${providerId}`}
                        type={draft.showKey ? "text" : "password"}
                        spellCheck={false}
                        autoComplete="off"
                        value={draft.apiKey}
                        onChange={(e) =>
                          updateDraft(providerId, { apiKey: e.target.value })
                        }
                        placeholder={
                          saved
                            ? `Salva (••••${saved.keyLast4}). Cole uma nova para substituir.`
                            : catalog.keyPlaceholder
                        }
                        className="vitrip-input min-h-11 w-full rounded-xl py-2 pr-12 pl-3.5 font-mono text-xs sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(providerId, { showKey: !draft.showKey })
                        }
                        aria-label={
                          draft.showKey ? "Ocultar chave" : "Mostrar chave"
                        }
                        aria-pressed={draft.showKey}
                        className="vitrip-press absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                      >
                        {draft.showKey ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`provider-model-${providerId}`}
                        className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                      >
                        Modelo
                      </label>
                      <select
                        id={`provider-model-${providerId}`}
                        value={draft.model}
                        onChange={(e) =>
                          updateDraft(providerId, { model: e.target.value })
                        }
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      >
                        {modelOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`provider-priority-${providerId}`}
                        className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                      >
                        Prioridade
                      </label>
                      <select
                        id={`provider-priority-${providerId}`}
                        value={draft.priority}
                        onChange={(e) =>
                          updateDraft(providerId, {
                            priority: e.target.value as "1" | "2" | "none",
                          })
                        }
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      >
                        <option value="1">Principal</option>
                        <option value="2">Reserva</option>
                        <option value="none">Sem prioridade</option>
                      </select>
                    </div>
                  </div>

                  {/* Inline collapsible tutorial inside the provider card */}
                  <details className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 py-2.5">
                    <summary className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[var(--vitrip-text)]">
                      <span className="inline-flex items-center gap-1.5">
                        <HelpCircle
                          className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                          aria-hidden="true"
                        />
                        {catalog.guideTitle}
                      </span>
                      <ChevronDown
                        className="h-4 w-4 text-[var(--vitrip-muted)] transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <ol className="mt-2.5 ml-4 list-decimal space-y-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                      {catalog.guideSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>

                    <a
                      href={catalog.consoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-[var(--vitrip-secondary)] hover:underline"
                    >
                      {catalog.consoleLabel}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </details>

                  {feedback ? (
                    <div
                      role={feedback.ok ? "status" : "alert"}
                      data-testid={`provider-feedback-${providerId}`}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                        feedback.ok
                          ? "border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
                          : "border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] text-[var(--vitrip-danger)]"
                      }`}
                    >
                      {feedback.ok ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="font-semibold">{feedback.message}</p>
                        {feedback.actionHint ? (
                          <p className="mt-0.5 text-xs opacity-90">
                            {feedback.actionHint}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isTesting || isSaving}
                      aria-busy={isTesting}
                      onClick={() => handleTestProvider(providerId)}
                      data-testid={`test-provider-${providerId}`}
                      className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60 sm:flex-none sm:text-sm"
                    >
                      <Zap
                        className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      {isTesting
                        ? "Testando..."
                        : feedback?.ok && feedback.latencyMs
                          ? `Testar (${feedback.latencyMs} ms)`
                          : "Testar"}
                    </button>

                    <button
                      type="button"
                      disabled={isSaving || isTesting}
                      aria-busy={isSaving}
                      onClick={() => handleSaveProvider(providerId)}
                      data-testid={`save-provider-${providerId}`}
                      className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[var(--vitrip-accent)] px-5 text-xs font-bold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60 sm:flex-none sm:text-sm"
                    >
                      {isSaving ? "Salvando..." : "Salvar"}
                    </button>

                    {saved ? (
                      <ConfirmActionButton
                        label="Remover"
                        confirmLabel="Confirmar remoção"
                        size="sm"
                        disabled={isSaving || isTesting}
                        onConfirm={() => {
                          void handleDeleteProvider(providerId);
                        }}
                        testId={`delete-provider-${providerId}`}
                      />
                    ) : null}
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </section>

      {/* Appearance / Theme */}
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

      {/* AI Status & Usage Indicator */}
      <AiStatusWidget />

      {/* Account Password Change */}
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <KeyRound
            className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
            Alterar senha da conta
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          Escolha uma senha com pelo menos 6 caracteres.
        </p>

        <form action={pwdFormAction} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-new-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Nova senha
              </label>
              <div className="relative">
                <input
                  id="settings-new-password"
                  name="password"
                  type={showNewPassword ? "text" : "password"}
                  spellCheck={false}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={passwordTooShort}
                  placeholder="Mínimo 6 caracteres"
                  className="vitrip-input min-h-11 w-full rounded-xl py-2 pr-12 pl-3.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={
                    showNewPassword
                      ? "Ocultar nova senha"
                      : "Mostrar nova senha"
                  }
                  aria-pressed={showNewPassword}
                  className="vitrip-press absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordTooShort ? (
                <p
                  role="alert"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  Faltam {6 - newPassword.length} caractere(s).
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-confirm-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Confirmar nova senha
              </label>
              <input
                id="settings-confirm-password"
                name="confirmPassword"
                type={showNewPassword ? "text" : "password"}
                spellCheck={false}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={passwordMismatch}
                placeholder="Repita a nova senha"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
              {passwordMismatch ? (
                <p
                  role="alert"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  As senhas não coincidem.
                </p>
              ) : null}
            </div>
          </div>

          {pwdState.error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {pwdState.error}
            </div>
          ) : null}
          {pwdState.message ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-success)]"
            >
              {pwdState.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={pwdPending || !passwordReady}
            aria-busy={pwdPending}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {pwdPending ? "Atualizando..." : "Atualizar senha"}
          </button>
        </form>
      </section>
    </div>
  );
}
