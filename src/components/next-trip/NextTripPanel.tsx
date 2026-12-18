"use client";

import { useRef, useState } from "react";
import { AlertTriangle, ChevronDown, History, Loader2 } from "lucide-react";
import {
  BUDGET_LABELS,
  collectRecentSuggestedDestinations,
  summarizeConstraints,
  type BudgetLevel,
  type NextTripSuggestionRecord,
} from "@/domain/next-trip";
import { MOBILITY_LABELS, type MobilityLevel } from "@/domain/traveler";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { NextTripOptionCard } from "@/components/next-trip/NextTripOptionCard";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

export interface NextTripTravelerOption {
  id: string;
  name: string;
  age: number;
  mobilityLevel: MobilityLevel;
}

interface NextTripPanelProps {
  mode: "auth" | "demo";
  travelers: NextTripTravelerOption[];
  initialRecords: NextTripSuggestionRecord[];
  embedded?: boolean;
}

function clampDurationDays(raw: string): number {
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) return 5;
  return Math.min(30, Math.max(2, parsed));
}

export function NextTripPanel({
  mode,
  travelers,
  initialRecords,
  embedded = false,
}: NextTripPanelProps) {
  const { recordAiOutcome } = useAiStatus();
  const genLockRef = useRef(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    travelers.map((t) => t.id)
  );
  const [budget, setBudget] = useState<BudgetLevel>("moderate");
  const [noCar, setNoCar] = useState(true);
  const [durationInput, setDurationInput] = useState("5");
  const [originCity, setOriginCity] = useState("");
  const [preferredSeason, setPreferredSeason] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [records, setRecords] =
    useState<NextTripSuggestionRecord[]>(initialRecords);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiAiError | null>(null);
  const [degradedReason, setDegradedReason] = useState<string | null>(null);
  const [travelerError, setTravelerError] = useState<string | null>(null);

  function toggleTraveler(id: string) {
    setSelectedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      if (next.length > 0) setTravelerError(null);
      return next;
    });
  }

  async function runGenerate() {
    if (genLockRef.current) return;
    if (travelers.length > 0 && selectedIds.length === 0) {
      setTravelerError(
        "Selecione pelo menos um viajante para personalizar as sugestões."
      );
      return;
    }
    const normalizedDuration = clampDurationDays(durationInput);
    setDurationInput(String(normalizedDuration));
    setTravelerError(null);
    genLockRef.current = true;
    setLoading(true);
    setError(null);
    setDegradedReason(null);

    try {
      const endpoint =
        mode === "demo" ? "/api/demo/next-trip" : "/api/next-trip";
      const constraints = {
        budget,
        noCar,
        durationDays: normalizedDuration,
        originCity,
        preferredSeason,
        extraNotes,
      };
      const payload =
        mode === "demo"
          ? {
              travelerNames: travelers
                .filter((t) => selectedIds.includes(t.id))
                .map((t) => t.name),
              constraints,
              excludeDestinations: collectRecentSuggestedDestinations(
                records,
                4
              ),
            }
          : {
              travelerIds: selectedIds,
              constraints,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": `next-trip-${Date.now()}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
        setError({
          message: json.error ?? "Não foi possível gerar sugestões agora.",
          actionHint: json.actionHint ?? "Tente novamente em instantes.",
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }

      recordAiOutcome({
        ok: true,
        usedMockAi: mode === "demo" || Boolean(json.usedMockAi),
      });
      if (json.degraded && json.degradedReason) {
        setDegradedReason(String(json.degradedReason));
      }
      setRecords((prev) => [json.record as NextTripSuggestionRecord, ...prev]);
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setError({
        message: "Falha de rede ao gerar sugestões.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setLoading(false);
      genLockRef.current = false;
    }
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await runGenerate();
  }

  async function handleDelete(recordId: string) {
    if (mode === "demo") {
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      return;
    }

    setError(null);
    const res = await fetch(
      `/api/next-trip?id=${encodeURIComponent(recordId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
    } else {
      setError({ message: "Não foi possível remover este histórico agora." });
    }
  }

  return (
    <div className="space-y-8">
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            {embedded ? (
              <h2 className="font-editorial text-xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-2xl">
                Próxima viagem
              </h2>
            ) : (
              <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
                Próxima viagem
              </h1>
            )}
            <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
              Receba 3 destinos distintos com rota de chegada, custo estimado de
              passagem/transporte, orçamento aproximado e lugares concretos no
              Google Maps.
            </p>
          </div>
          {mode === "demo" ? (
            <span className="text-xs font-medium text-[var(--vitrip-muted)]">
              Simulação local
            </span>
          ) : null}
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-4">
          {travelers.length > 0 ? (
            <fieldset>
              <legend className="text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
                Viajantes ({selectedIds.length}/{travelers.length})
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {travelers.map((t) => {
                  const checked = selectedIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTraveler(t.id)}
                      aria-pressed={checked}
                      className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold tabular-nums ${
                        checked
                          ? "bg-[var(--vitrip-accent)] text-white"
                          : "border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                      }`}
                    >
                      {t.name}, {t.age} · {MOBILITY_LABELS[t.mobilityLevel]}
                    </button>
                  );
                })}
              </div>
              {travelerError ? (
                <p
                  role="alert"
                  className="mt-2 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  {travelerError}
                </p>
              ) : null}
            </fieldset>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="next-origin"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Cidade de saída
              </label>
              <input
                id="next-origin"
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                placeholder="Ex.: Juiz de Fora, MG"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="next-budget"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Orçamento
              </label>
              <select
                id="next-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value as BudgetLevel)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              >
                {(Object.keys(BUDGET_LABELS) as BudgetLevel[]).map((level) => (
                  <option key={level} value={level}>
                    {BUDGET_LABELS[level]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="next-days"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Duração (dias)
              </label>
              <input
                id="next-days"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                value={durationInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, "");
                  setDurationInput(digits);
                }}
                onBlur={() =>
                  setDurationInput(String(clampDurationDays(durationInput)))
                }
                aria-describedby="next-days-hint"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
              <span id="next-days-hint" className="sr-only">
                Entre 2 e 30 dias
              </span>
            </div>

            <div>
              <label
                htmlFor="next-season"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Época ou clima
              </label>
              <input
                id="next-season"
                value={preferredSeason}
                onChange={(e) => setPreferredSeason(e.target.value)}
                placeholder="Ex.: Outono ou Maio"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="vitrip-input inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={noCar}
                onChange={(e) => setNoCar(e.target.checked)}
                className="h-4 w-4 accent-[var(--vitrip-accent)]"
              />
              Sem carro (transporte público / a pé)
            </label>

            <input
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Outras preferências (ex.: fácil de chegar, gastronomia, serra)"
              aria-label="Outras preferências"
              className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
            />
          </div>

          {degradedReason ? (
            <div
              role="status"
              data-testid="next-trip-degraded-banner"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--vitrip-text)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
                aria-hidden="true"
              />
              <p>{degradedReason}</p>
            </div>
          ) : null}

          {error ? (
            <AiErrorCallout
              error={error}
              onRetry={runGenerate}
              retrying={loading}
            />
          ) : null}

          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            data-testid="next-trip-generate-btn"
            className="vitrip-press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {loading
              ? "Gerando 3 destinos detalhados…"
              : "Gerar 3 sugestões de próxima viagem"}
          </button>
        </form>
      </section>

      {/* Latest suggestion batch open in full; older batches collapsed cleanly */}
      {records.length > 0 ? (
        <section
          key={records[0].id}
          data-testid="next-trip-result"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vitrip-border)] pb-2.5">
            <h2 className="font-editorial text-base font-semibold text-[var(--vitrip-accent-ink)]">
              {summarizeConstraints(records[0].constraints)}
            </h2>
            <ConfirmActionButton
              label="Remover histórico"
              confirmLabel="Remover"
              ariaLabel="Remover sugestão do histórico"
              iconOnly
              onConfirm={() => handleDelete(records[0].id)}
            />
          </div>

          <div className="space-y-4">
            {records[0].suggestions.map((opt, idx) => (
              <NextTripOptionCard
                key={`${records[0].id}-opt-${idx}`}
                index={idx}
                option={opt}
                noCar={records[0].constraints.noCar}
                durationDays={records[0].constraints.durationDays}
              />
            ))}
          </div>
        </section>
      ) : null}

      {records.length > 1 ? (
        <section
          aria-label="Consultas anteriores de próxima viagem"
          className="space-y-3"
        >
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vitrip-muted)]">
            <History className="h-4 w-4" aria-hidden="true" />
            Consultas anteriores ({records.length - 1})
          </h2>

          <div className="space-y-3">
            {records.slice(1).map((rec) => {
              const destList = rec.suggestions
                .map((s) => s.destination)
                .join(" · ");
              return (
                <details
                  key={rec.id}
                  data-testid="next-trip-result"
                  className="vitrip-disclosure vitrip-card group rounded-2xl"
                >
                  <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                        {summarizeConstraints(rec.constraints)}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-medium text-[var(--vitrip-text)]">
                        {destList}
                      </p>
                    </div>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>

                  <div className="space-y-4 border-t border-[var(--vitrip-divider)] p-4 sm:p-5">
                    <div className="flex justify-end">
                      <ConfirmActionButton
                        label="Remover histórico"
                        confirmLabel="Remover"
                        ariaLabel="Remover sugestão do histórico"
                        size="sm"
                        onConfirm={() => handleDelete(rec.id)}
                      />
                    </div>
                    {rec.suggestions.map((opt, idx) => (
                      <NextTripOptionCard
                        key={`${rec.id}-opt-${idx}`}
                        index={idx}
                        option={opt}
                        noCar={rec.constraints.noCar}
                        durationDays={rec.constraints.durationDays}
                      />
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
