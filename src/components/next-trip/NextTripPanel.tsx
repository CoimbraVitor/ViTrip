"use client";

import { useState } from "react";
import { CalendarDays, Footprints, Trash2, Wallet } from "lucide-react";
import {
  BUDGET_LABELS,
  summarizeConstraints,
  type BudgetLevel,
  type NextTripSuggestionRecord,
} from "@/domain/next-trip";
import { MOBILITY_LABELS, type MobilityLevel } from "@/domain/traveler";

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
  const [error, setError] = useState<string | null>(null);

  function toggleTraveler(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Não foi possível gerar sugestões.");
        return;
      }

      setRecords((prev) => [json.record as NextTripSuggestionRecord, ...prev]);
    } catch {
      setError("Falha de rede ao gerar sugestões.");
    } finally {
      setLoading(false);
    }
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
      setError("Erro ao remover histórico de sugestão.");
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
            Próxima viagem
          </h1>
          {mode === "demo" ? (
            <span className="text-xs font-medium text-[#515154]">
              Simulação local
            </span>
          ) : null}
        </div>

        <p className="mt-1 text-sm text-[#515154]">
          Escolha quem viaja e suas restrições para gerar 3 destinos com melhores datas e justificativa.
        </p>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          {travelers.length > 0 ? (
            <fieldset>
              <legend className="text-xs font-semibold text-[#1D1D1F] tabular-nums">
                Viajantes considerados ({selectedIds.length} de {travelers.length})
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
                          : "border border-black/[0.1] bg-[#FFFFFF] text-[#1D1D1F] hover:bg-[#F5F5F7]"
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
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Orçamento
              </label>
              <select
                id="next-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value as BudgetLevel)}
                className="min-h-11 w-full rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3 text-sm text-[#1D1D1F]"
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
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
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
                className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="next-season"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Época ou clima
              </label>
              <input
                id="next-season"
                value={preferredSeason}
                onChange={(e) => setPreferredSeason(e.target.value)}
                placeholder="Ex.: Outono ou Maio"
                className="min-h-11 w-full rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] placeholder:text-[#6E6E73]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3.5 text-sm font-medium text-[#1D1D1F]">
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
              placeholder="Outras preferências (ex.: voo curto, museus, praias calmas)"
              className="min-h-11 flex-1 rounded-xl border border-black/[0.12] px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6E6E73]"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-[#991B1B]"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="vitrip-press inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {loading
              ? "Gerando 3 destinos..."
              : "Gerar 3 sugestões de próxima viagem"}
          </button>
        </form>
      </section>

      {/* Persisted Suggestions — flat on canvas, zero nested cards */}
      {records.map((rec) => (
        <section
          key={rec.id}
          data-testid="next-trip-result"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] pb-2.5">
            <h2 className="text-sm font-semibold text-[#0066CC]">
              {summarizeConstraints(rec.constraints)}
            </h2>
            <button
              type="button"
              onClick={() => handleDelete(rec.id)}
              className="vitrip-press inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-red-200 bg-[#FFFFFF] text-[#C91D2A] hover:bg-red-50"
              aria-label="Remover sugestão"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {rec.suggestions.map((opt, idx) => (
              <article
                key={`${rec.id}-opt-${idx}`}
                className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5"
              >
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                    {idx + 1}. {opt.destination}
                  </h3>
                  <p className="text-xs font-medium text-[#515154]">
                    {opt.country}
                  </p>

                  <div className="mt-3 space-y-1.5 text-xs">
                    <p className="flex items-start gap-1.5 font-semibold text-[#0066CC]">
                      <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{opt.bestDates}</span>
                    </p>
                    <p className="flex items-start gap-1.5 font-semibold text-[#1D1D1F] tabular-nums">
                      <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#515154]" aria-hidden="true" />
                      <span>{opt.estimatedBudget}</span>
                    </p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#1D1D1F]">
                    {opt.justification}
                  </p>
                </div>

                <div className="mt-3.5 space-y-1.5 border-t border-black/[0.06] pt-3 text-xs text-[#515154]">
                  <p>
                    <strong className="text-[#1D1D1F]">Para o grupo:</strong>{" "}
                    {opt.personaHighlights}
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Footprints className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0066CC]" aria-hidden="true" />
                    <span>{opt.mobilityFit}</span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
