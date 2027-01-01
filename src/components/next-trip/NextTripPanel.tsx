"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Heart,
  History,
  Home,
  Loader2,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import {
  BUDGET_LABELS,
  collectRecentSuggestedDestinations,
  summarizeConstraints,
  type BudgetLevel,
  type NextTripSuggestionRecord,
} from "@/domain/next-trip";
import { MOBILITY_LABELS, type MobilityLevel } from "@/domain/traveler";
import {
  TRIP_COMPANIONS_LABELS,
  TRIP_INTEREST_PRESETS,
  type TripCompanions,
  type TripProfile,
} from "@/domain/trip";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { NextTripOptionCard } from "@/components/next-trip/NextTripOptionCard";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { PlaceAutocomplete } from "@/components/ui/PlaceAutocomplete";

const SEASON_QUICK_CHIPS = [
  "Verão",
  "Outono",
  "Inverno",
  "Primavera",
  "Feriado prolongado",
  "Baixa temporada",
] as const;

const QUICK_COMPANIONS: ReadonlyArray<{
  value: TripCompanions;
  label: string;
  defaultSize: number;
  Icon: typeof User;
}> = [
  { value: "solo", label: "Sozinho", defaultSize: 1, Icon: User },
  { value: "couple", label: "Casal", defaultSize: 2, Icon: Heart },
  { value: "family", label: "Família", defaultSize: 3, Icon: Home },
  { value: "friends", label: "Amigos", defaultSize: 4, Icon: Users },
];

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
  initialProfile?: TripProfile | null;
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
  initialProfile = null,
  embedded = false,
}: NextTripPanelProps) {
  const { recordAiOutcome } = useAiStatus();
  const genLockRef = useRef(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    travelers.map((t) => t.id)
  );
  const [companions, setCompanions] = useState<TripCompanions>(
    initialProfile?.companions ?? "couple"
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    initialProfile?.interests ? [...initialProfile.interests] : []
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

  function toggleTraveler(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleInterest(label: string) {
    setSelectedInterests((prev) =>
      prev.includes(label)
        ? prev.filter((item) => item !== label)
        : [...prev, label].slice(0, 12)
    );
  }

  async function runGenerate() {
    if (genLockRef.current) return;
    const normalizedDuration = clampDurationDays(durationInput);
    setDurationInput(String(normalizedDuration));
    genLockRef.current = true;
    setLoading(true);
    setError(null);
    setDegradedReason(null);

    try {
      const endpoint =
        mode === "demo" ? "/api/demo/next-trip" : "/api/next-trip";
      const companionMeta = QUICK_COMPANIONS.find(
        (item) => item.value === companions
      );
      const quickProfile: TripProfile = {
        companions,
        groupSize:
          initialProfile && initialProfile.companions === companions
            ? initialProfile.groupSize
            : (companionMeta?.defaultSize ?? 2),
        ageRange: initialProfile?.ageRange ?? "",
        interests: selectedInterests,
        pace: initialProfile?.pace ?? "balanced",
        mobility: initialProfile?.mobility ?? "moderate",
        dietary: initialProfile?.dietary ?? "",
        notes: initialProfile?.notes ?? "",
      };

      const profileHintParts = [
        TRIP_COMPANIONS_LABELS[companions],
        selectedInterests.length > 0 ? selectedInterests.join(", ") : "",
      ].filter(Boolean);
      const demoNotes =
        mode === "demo"
          ? [extraNotes.trim(), profileHintParts.join(" · ")]
              .filter(Boolean)
              .join(". ")
              .slice(0, 400)
          : extraNotes;

      const constraints = {
        budget,
        noCar,
        durationDays: normalizedDuration,
        originCity,
        preferredSeason,
        extraNotes: demoNotes,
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
              tripProfile: quickProfile,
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
    <div className="space-y-7">
      {/* GetYourGuide-Inspired Editorial Discovery Header */}
      <section className="vitrip-card rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {embedded ? (
              <h2 className="font-display text-[26px] font-bold leading-tight tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
                Para onde vamos?
              </h2>
            ) : (
              <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight text-[var(--vitrip-text)] sm:text-4xl">
                Para onde vamos?
              </h1>
            )}
            {/* Signature Sol & Terracota graphic curve underline */}
            <svg
              width="124"
              height="9"
              viewBox="0 0 124 9"
              fill="none"
              className="mt-1"
              aria-hidden="true"
            >
              <path
                d="M2 6C34 1.5 82 1.5 122 6"
                stroke="#FD5832"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            </svg>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--vitrip-muted)] sm:text-sm">
              Receba 3 destinos sob medida com rota de chegada, custo estimado
              em R$ e atrações reais no Google Maps.
            </p>
          </div>
          {mode === "demo" ? (
            <span className="font-mono-spec rounded-full bg-[var(--vitrip-surface-low)] px-3 py-1 text-[11px] font-semibold text-[var(--vitrip-accent-ink)]">
              Simulação local
            </span>
          ) : null}
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          {/* Quick companion chips (zero dependency on legacy traveler_profiles) */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-[var(--vitrip-text)]">
              Com quem você pretende ir?
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {QUICK_COMPANIONS.map(({ value, label, Icon }) => {
                const active = companions === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    data-testid={`next-trip-companion-${value}`}
                    onClick={() => setCompanions(value)}
                    className={`vitrip-press flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-bold transition-colors ${
                      active
                        ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent)]/30"
                        : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Quick interest chips */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-[var(--vitrip-text)]">
              Interesses (opcional)
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {TRIP_INTEREST_PRESETS.map((interest) => {
                const active = selectedInterests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    aria-pressed={active}
                    data-testid={`next-trip-interest-${interest.toLowerCase().replace(/\s+/g, "-")}`}
                    onClick={() => toggleInterest(interest)}
                    className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[var(--vitrip-accent)] text-white shadow-sm"
                        : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                    }`}
                  >
                    {interest}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {travelers.length > 0 ? (
            <fieldset>
              <legend className="text-xs font-bold text-[var(--vitrip-muted)] tabular-nums">
                Perfis anteriores (opcional · {selectedIds.length}/{travelers.length})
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
                      className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-bold tabular-nums ${
                        checked
                          ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)] shadow-sm"
                          : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                      }`}
                    >
                      {t.name}, {t.age} · {MOBILITY_LABELS[t.mobilityLevel]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="next-origin"
                className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
              >
                Cidade de saída
              </label>
              <PlaceAutocomplete
                id="next-origin"
                name="originCity"
                mode="city"
                value={originCity}
                onChange={setOriginCity}
                onSelect={(place) => {
                  const formatted =
                    place.city && place.country
                      ? `${place.city}, ${place.country}`
                      : place.city || place.primaryText;
                  setOriginCity(formatted);
                }}
                placeholder="Ex.: São Paulo, Rio, Lisboa"
                testId="next-origin-input"
              />
            </div>

            <div>
              <label
                htmlFor="next-budget"
                className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
              >
                Orçamento
              </label>
              <select
                id="next-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value as BudgetLevel)}
                className="vitrip-input min-h-11 w-full rounded-2xl px-3.5 text-sm"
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
                className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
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
                className="vitrip-input font-mono-spec min-h-11 w-full rounded-2xl px-3.5 text-sm"
              />
              <span id="next-days-hint" className="sr-only">
                Entre 2 e 30 dias
              </span>
            </div>

            <div>
              <label
                htmlFor="next-season"
                className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
              >
                Época ou clima
              </label>
              <input
                id="next-season"
                value={preferredSeason}
                onChange={(e) => setPreferredSeason(e.target.value)}
                placeholder="Ex.: Outono ou Maio"
                className="vitrip-input min-h-11 w-full rounded-2xl px-3.5 text-sm"
              />
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label="Sugestões rápidas de época ou clima"
          >
            {SEASON_QUICK_CHIPS.map((chip) => {
              const active =
                preferredSeason.trim().toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPreferredSeason(active ? "" : chip)}
                  className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--vitrip-accent)] text-white"
                      : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="vitrip-input inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-3.5 text-sm font-semibold">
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
              placeholder="Preferências extras (ex.: fácil de chegar, gastronomia, serra)"
              aria-label="Outras preferências"
              className="vitrip-input min-h-11 flex-1 rounded-2xl px-3.5 text-sm"
            />
          </div>

          {degradedReason ? (
            <div
              role="status"
              data-testid="next-trip-degraded-banner"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--vitrip-text)]"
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
            className="vitrip-press inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--vitrip-accent)] px-6 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60 sm:w-auto"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {loading
              ? "Buscando 3 destinos sob medida…"
              : "Descobrir 3 destinos"}
          </button>
        </form>
      </section>

      {/* Latest suggestion batch open in full */}
      {records.length > 0 ? (
        <section
          key={records[0].id}
          data-testid="next-trip-result"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="font-display text-base font-bold text-[var(--vitrip-accent-ink)]">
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

          <div className="space-y-5">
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
          <h2 className="inline-flex items-center gap-1.5 px-1 text-sm font-bold text-[var(--vitrip-muted)]">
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
                  className="vitrip-disclosure vitrip-card group rounded-[20px]"
                >
                  <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-spec text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                        {summarizeConstraints(rec.constraints)}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-bold text-[var(--vitrip-text)]">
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
