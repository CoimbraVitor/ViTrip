"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Footprints,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  BUDGET_LABELS,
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
}

export function NextTripPanel({
  mode,
  travelers,
  initialRecords,
}: NextTripPanelProps) {
  const { recordAiOutcome } = useAiStatus();
  const genLockRef = useRef(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    travelers.map((t) => t.id)
  );
  const [budget, setBudget] = useState<BudgetLevel>("low");
  const [noCar, setNoCar] = useState(true);
  const [durationDays, setDurationDays] = useState(5);
  const [preferredSeason, setPreferredSeason] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [records, setRecords] =
    useState<NextTripSuggestionRecord[]>(initialRecords);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiAiError | null>(null);

  function toggleTraveler(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function runGenerate() {
    if (genLockRef.current) return;
    genLockRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const endpoint =
        mode === "demo" ? "/api/demo/next-trip" : "/api/next-trip";
      const payload =
        mode === "demo"
          ? {
              travelerNames: travelers
                .filter((t) => selectedIds.includes(t.id))
                .map((t) => t.name),
              constraints: {
                budget,
                noCar,
                durationDays,
                preferredSeason,
                extraNotes,
              },
            }
          : {
              travelerIds: selectedIds,
              constraints: {
                budget,
                noCar,
                durationDays,
                preferredSeason,
                extraNotes,
              },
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

      recordAiOutcome({ ok: true, usedMockAi: mode === "demo" || Boolean(json.usedMockAi) });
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
          <h1 className="text-xl font-semibold tracking-tight text-[var(--vitrip-text)]">
            Próxima viagem
          </h1>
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
                          ? "bg-[#0066CC] text-white"
                          : "border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                      }`}
                    >
                      {t.name}, {t.age} · {MOBILITY_LABELS[t.mobilityLevel]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                type="number"
                min={2}
                max={30}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value) || 5)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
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
                className="h-4 w-4 accent-[#0066CC]"
              />
              Sem carro (transporte público / a pé)
            </label>

            <input
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Outras preferências (ex.: voo curto, museus)"
              className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
            />
          </div>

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
            className="vitrip-press inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {loading
              ? "Gerando 3 destinos..."
              : "Gerar 3 sugestões de próxima viagem"}
          </button>
        </form>
      </section>

      {/* Persisted Suggestions — scannable cards with progressive disclosure */}
      {records.map((rec) => (
        <section
          key={rec.id}
          data-testid="next-trip-result"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vitrip-border)] pb-2.5">
            <h2 className="text-sm font-semibold text-[var(--vitrip-accent-ink)]">
              {summarizeConstraints(rec.constraints)}
            </h2>
            <button
              type="button"
              onClick={() => handleDelete(rec.id)}
              className="vitrip-press inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)]"
              aria-label="Remover sugestão"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {rec.suggestions.map((opt, idx) => (
              <article
                key={`${rec.id}-opt-${idx}`}
                className="vitrip-card flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
                    {idx + 1}. {opt.destination}
                  </h3>
                  <p className="text-xs font-medium text-[var(--vitrip-muted)]">
                    {opt.country}
                  </p>

                  <div className="mt-3 space-y-1.5 text-xs">
                    <p className="flex items-start gap-1.5 font-semibold text-[var(--vitrip-accent-ink)]">
                      <CalendarDays
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{opt.bestDates}</span>
                    </p>
                    <p className="flex items-start gap-1.5 font-semibold text-[var(--vitrip-text)] tabular-nums">
                      <Wallet
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)]"
                        aria-hidden="true"
                      />
                      <span>{opt.estimatedBudget}</span>
                    </p>
                  </div>
                </div>

                <details className="vitrip-disclosure group mt-3.5 border-t border-[var(--vitrip-divider)] pt-2.5">
                  <summary className="flex min-h-10 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                    <span>Por que combina com o grupo</span>
                    <ChevronDown
                      className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                    <p className="text-[var(--vitrip-text)]">
                      {opt.justification}
                    </p>
                    <p>
                      <strong className="text-[var(--vitrip-text)]">
                        Para o grupo:
                      </strong>{" "}
                      {opt.personaHighlights}
                    </p>
                    <p className="flex items-start gap-1.5">
                      <Footprints
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      <span>{opt.mobilityFit}</span>
                    </p>
                  </div>
                </details>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
