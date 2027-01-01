"use client";

import { useId } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  XCircle,
  Zap,
} from "lucide-react";
import {
  AI_PROVIDER_CATALOG,
  type AiProviderConfig,
  type AiProviderId,
} from "@/domain/ai";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

export interface ProviderFeedback {
  ok: boolean;
  message: string;
  actionHint?: string;
  latencyMs?: number;
}

export interface ProviderDraft {
  apiKey: string;
  model: string;
  priority: "1" | "2" | "none";
  showKey: boolean;
}

export function AiProviderLogo({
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

export interface ProviderCardAccordionProps {
  providerId: AiProviderId;
  saved: AiProviderConfig | undefined;
  draft: ProviderDraft;
  isExpanded: boolean;
  feedback: ProviderFeedback | undefined;
  isTesting: boolean;
  isSaving: boolean;
  ownerEnvKeyAvailable: boolean;
  configuredModel: string | null | undefined;
  onToggle: () => void;
  onUpdateDraft: (patch: Partial<ProviderDraft>) => void;
  onTest: () => void;
  onSave: () => void;
  onDelete: () => void;
}

export function ProviderCardAccordion({
  providerId,
  saved,
  draft,
  isExpanded,
  feedback,
  isTesting,
  isSaving,
  ownerEnvKeyAvailable,
  configuredModel,
  onToggle,
  onUpdateDraft,
  onTest,
  onSave,
  onDelete,
}: ProviderCardAccordionProps) {
  const catalog = AI_PROVIDER_CATALOG[providerId];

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
    : providerId === "gemini" && ownerEnvKeyAvailable
      ? `Chave do servidor ativa · ${configuredModel ?? catalog.defaultModel}`
      : "Não configurado";

  return (
    <article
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
        onClick={onToggle}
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
                onChange={(e) => onUpdateDraft({ apiKey: e.target.value })}
                placeholder={
                  saved
                    ? `Salva (••••${saved.keyLast4}). Cole uma nova para substituir.`
                    : catalog.keyPlaceholder
                }
                className="vitrip-input min-h-11 w-full rounded-xl py-2 pr-12 pl-3.5 font-mono text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={() => onUpdateDraft({ showKey: !draft.showKey })}
                aria-label={draft.showKey ? "Ocultar chave" : "Mostrar chave"}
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
                onChange={(e) => onUpdateDraft({ model: e.target.value })}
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
                  onUpdateDraft({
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

          <details className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 py-2.5">
            <summary className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[var(--vitrip-text)]">
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle
                  className="h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                {catalog.guideTitle}
              </span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform group-open:rotate-180"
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
              className="mt-2.5 inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-[var(--vitrip-secondary)] hover:underline"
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
              onClick={onTest}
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
              onClick={onSave}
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
                onConfirm={onDelete}
                testId={`delete-provider-${providerId}`}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}
