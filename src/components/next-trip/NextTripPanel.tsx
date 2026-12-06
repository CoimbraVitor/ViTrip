"use client";

import { useState } from "react";
import {
  CalendarDays,
  Compass,
  Footprints,
  Sparkles,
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
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              Painel &ldquo;Próxima Viagem&rdquo; (Sob Demanda)
            </h2>
          </div>
          {mode === "demo" ? (
            <span className="rounded-full bg-[#FFF4EC] px-3 py-1 text-xs font-bold text-[#B84B0A]">
              Simulado • 0 tokens
            </span>
          ) : null}
        </div>

        <p className="mt-1.5 text-sm text-[#475569]">
          Cruze as personas selecionadas com suas restrições para gerar <strong>3 sugestões de destinos</strong> com melhores datas e justificativa. Só aciona IA ao clicar no botão.
        </p>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          {/* Traveler checkboxes */}
          {travelers.length > 0 ? (
            <fieldset>
              <legend className="text-xs font-bold text-[#0F172A]">
                Viajantes considerados ({selectedIds.length}/{travelers.length})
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
                      className={`min-h-11 rounded-xl px-3.5 text-xs font-bold transition ${
                        checked
                          ? "bg-[#0F4C5C] text-white"
                          : "border border-[#CBD5E1] bg-[#F8F9FA] text-[#0F172A]"
                      }`}
                    >
                      {t.name}, {t.age} • {MOBILITY_LABELS[t.mobilityLevel]}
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
                className="mb-1 block text-xs font-bold text-[#0F172A]"
              >
                Orçamento
              </label>
              <select
                id="next-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value as BudgetLevel)}
                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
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
                className="mb-1 block text-xs font-bold text-[#0F172A]"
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
                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="next-season"
                className="mb-1 block text-xs font-bold text-[#0F172A]"
              >
                Janela / Clima preferido
              </label>
              <input
                id="next-season"
                value={preferredSeason}
                onChange={(e) => setPreferredSeason(e.target.value)}
                placeholder="Ex.: Outono ou Maio"
                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] px-3.5 text-sm font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={noCar}
                onChange={(e) => setNoCar(e.target.checked)}
                className="h-4 w-4 accent-[#0F4C5C]"
              />
              Sem carro (apenas transporte público / a pé)
            </label>

            <input
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Restrições extras (ex.: voo curto, praias calmas, museus)"
              className="min-h-11 flex-1 rounded-xl border border-[#CBD5E1] px-3.5 text-sm"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#C2510E] px-5 text-sm font-bold text-white transition hover:bg-[#A3420A] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {loading
              ? "Gerando 3 destinos..."
              : "Gerar 3 sugestões de próxima viagem"}
          </button>
        </form>
      </section>

      {/* Persisted Suggestions History */}
      {records.map((rec) => (
        <section
          key={rec.id}
          data-testid="next-trip-result"
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <p className="text-xs font-bold text-[#0F4C5C]">
              {summarizeConstraints(rec.constraints)}
            </p>
            <button
              type="button"
              onClick={() => handleDelete(rec.id)}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
              aria-label="Remover sugestão"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {rec.suggestions.map((opt, idx) => (
              <article
                key={`${rec.id}-opt-${idx}`}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8F9FA] p-4"
              >
                <div>
                  <span className="inline-flex rounded-full bg-[#0F4C5C] px-2.5 py-0.5 text-xs font-bold text-white">
                    Opção #{idx + 1}
                  </span>
                  <h3 className="mt-2.5 text-lg font-extrabold text-[#0F172A]">
                    {opt.destination}
                  </h3>
                  <p className="text-xs font-semibold text-[#475569]">
                    {opt.country}
                  </p>

                  <div className="mt-3 space-y-1.5 text-xs">
                    <p className="flex items-start gap-1.5 font-semibold text-[#0F4C5C]">
                      <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{opt.bestDates}</span>
                    </p>
                    <p className="flex items-start gap-1.5 font-semibold text-[#B84B0A]">
                      <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{opt.estimatedBudget}</span>
                    </p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#0F172A]">
                    {opt.justification}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
                  <p>
                    <strong className="text-[#0F172A]">Personas:</strong>{" "}
                    {opt.personaHighlights}
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Footprints className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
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
