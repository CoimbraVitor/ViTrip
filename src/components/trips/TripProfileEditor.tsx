"use client";

import { useState } from "react";
import {
  Heart,
  Home,
  Minus,
  Plus,
  User,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import {
  TRIP_INTEREST_PRESETS,
  type TripCompanions,
  type TripMobility,
  type TripPace,
  type TripProfile,
} from "@/domain/trip";

interface TripProfileEditorProps {
  value: TripProfile;
  onChange: (next: TripProfile) => void;
  disabled?: boolean;
  idPrefix?: string;
}

const COMPANION_OPTIONS: ReadonlyArray<{
  value: TripCompanions;
  label: string;
  defaultSize: number;
  Icon: typeof User;
}> = [
  { value: "solo", label: "Sozinho", defaultSize: 1, Icon: User },
  { value: "couple", label: "Casal", defaultSize: 2, Icon: Heart },
  { value: "family", label: "Família", defaultSize: 3, Icon: Home },
  { value: "friends", label: "Amigos", defaultSize: 4, Icon: Users },
  { value: "group", label: "Grupo", defaultSize: 6, Icon: UsersRound },
];

const PACE_OPTIONS: ReadonlyArray<{
  value: TripPace;
  label: string;
  description: string;
}> = [
  { value: "light", label: "Leve", description: "Poucas paradas e pausas longas" },
  {
    value: "balanced",
    label: "Equilibrado",
    description: "Cultura, cafés e tempo livre",
  },
  {
    value: "intense",
    label: "Intenso",
    description: "Aproveitar cada hora do dia",
  },
];

const MOBILITY_OPTIONS: ReadonlyArray<{
  value: TripMobility;
  label: string;
  description: string;
}> = [
  {
    value: "low_effort",
    label: "Baixo esforço",
    description: "Evitar escadarias e ladeiras",
  },
  {
    value: "moderate",
    label: "Moderada",
    description: "Caminhadas confortáveis",
  },
  {
    value: "high",
    label: "Alta mobilidade",
    description: "Longas caminhadas e trilhas",
  },
];

function normalizeInterestKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function TripProfileEditor({
  value,
  onChange,
  disabled = false,
  idPrefix = "trip-profile",
}: TripProfileEditorProps) {
  const [customInterest, setCustomInterest] = useState("");

  const presetKeys = new Set(
    TRIP_INTEREST_PRESETS.map((item) => normalizeInterestKey(item))
  );
  const customInterests = value.interests.filter(
    (item) => !presetKeys.has(normalizeInterestKey(item))
  );

  function selectCompanion(nextCompanions: TripCompanions, defaultSize: number) {
    let nextSize = value.groupSize;
    if (nextCompanions === "solo") {
      nextSize = 1;
    } else if (nextCompanions === "couple") {
      nextSize = 2;
    } else if (nextSize < 2) {
      nextSize = defaultSize;
    }
    onChange({
      ...value,
      companions: nextCompanions,
      groupSize: nextSize,
    });
  }

  function stepGroupSize(delta: number) {
    const minSize = value.companions === "solo" ? 1 : 1;
    const nextSize = Math.min(30, Math.max(minSize, value.groupSize + delta));
    const nextCompanions: TripCompanions =
      nextSize === 1
        ? "solo"
        : value.companions === "solo" && nextSize === 2
          ? "couple"
          : value.companions === "solo" && nextSize > 2
            ? "friends"
            : value.companions;
    onChange({
      ...value,
      companions: nextCompanions,
      groupSize: nextSize,
    });
  }

  function toggleInterest(label: string) {
    const key = normalizeInterestKey(label);
    const exists = value.interests.some(
      (item) => normalizeInterestKey(item) === key
    );
    const nextInterests = exists
      ? value.interests.filter((item) => normalizeInterestKey(item) !== key)
      : [...value.interests, label].slice(0, 20);
    onChange({
      ...value,
      interests: nextInterests,
    });
  }

  function addCustomInterest() {
    const trimmed = customInterest.trim().slice(0, 60);
    if (!trimmed) return;
    const key = normalizeInterestKey(trimmed);
    const alreadyExists = value.interests.some(
      (item) => normalizeInterestKey(item) === key
    );
    if (!alreadyExists && value.interests.length < 20) {
      onChange({
        ...value,
        interests: [...value.interests, trimmed],
      });
    }
    setCustomInterest("");
  }

  const activeMobility: TripMobility = value.mobility ?? "moderate";

  return (
    <div className="space-y-5" data-testid="trip-profile-editor">
      {/* Companions selection */}
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="text-xs font-bold text-[var(--vitrip-text)]">
          Com quem você vai?
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {COMPANION_OPTIONS.map(({ value: optValue, label, defaultSize, Icon }) => {
            const active = value.companions === optValue;
            return (
              <button
                key={optValue}
                type="button"
                aria-pressed={active}
                data-testid={`${idPrefix}-companion-${optValue}`}
                onClick={() => selectCompanion(optValue, defaultSize)}
                className={`vitrip-press flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent)]/30"
                    : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Group size & optional age range */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]">
            Quantas pessoas
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || value.groupSize <= 1}
              onClick={() => stepGroupSize(-1)}
              aria-label="Diminuir número de pessoas"
              data-testid={`${idPrefix}-size-minus`}
              className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)] disabled:opacity-45"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <div
              className="vitrip-input font-mono-spec flex min-h-11 flex-1 items-center justify-center rounded-xl px-3 text-sm font-bold tabular-nums"
              data-testid={`${idPrefix}-size-value`}
            >
              {value.groupSize} {value.groupSize === 1 ? "pessoa" : "pessoas"}
            </div>
            <button
              type="button"
              disabled={disabled || value.groupSize >= 30}
              onClick={() => stepGroupSize(1)}
              aria-label="Aumentar número de pessoas"
              data-testid={`${idPrefix}-size-plus`}
              className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)] disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-age-range`}
            className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
          >
            Faixa etária (opcional)
          </label>
          <input
            id={`${idPrefix}-age-range`}
            type="text"
            disabled={disabled}
            maxLength={60}
            value={value.ageRange ?? ""}
            onChange={(e) =>
              onChange({ ...value, ageRange: e.target.value })
            }
            placeholder="Ex.: 28 a 35 anos, ou pais 60+"
            className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
          />
        </div>
      </div>

      {/* Interests chips + custom interest input */}
      <fieldset disabled={disabled} className="space-y-2.5">
        <legend className="text-xs font-bold text-[var(--vitrip-text)]">
          Interesses desta viagem
        </legend>
        <div className="flex flex-wrap gap-2">
          {TRIP_INTEREST_PRESETS.map((interest) => {
            const active = value.interests.some(
              (item) =>
                normalizeInterestKey(item) === normalizeInterestKey(interest)
            );
            return (
              <button
                key={interest}
                type="button"
                aria-pressed={active}
                data-testid={`${idPrefix}-interest-${normalizeInterestKey(interest)}`}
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

          {customInterests.map((interest) => (
            <button
              key={interest}
              type="button"
              aria-pressed="true"
              aria-label={`Remover interesse ${interest}`}
              onClick={() => toggleInterest(interest)}
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] pr-2.5 pl-3.5 text-xs font-semibold text-white shadow-sm"
            >
              <span>{interest}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            disabled={disabled || value.interests.length >= 20}
            maxLength={60}
            value={customInterest}
            onChange={(e) => setCustomInterest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomInterest();
              }
            }}
            placeholder="Adicionar outro interesse (ex.: livrarias, vinhos, fotografia)"
            aria-label="Adicionar interesse personalizado"
            data-testid={`${idPrefix}-custom-interest-input`}
            className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
          />
          <button
            type="button"
            disabled={disabled || !customInterest.trim() || value.interests.length >= 20}
            onClick={addCustomInterest}
            data-testid={`${idPrefix}-custom-interest-add`}
            className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </div>
      </fieldset>

      {/* Pace */}
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="text-xs font-bold text-[var(--vitrip-text)]">
          Ritmo do roteiro
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PACE_OPTIONS.map((opt) => {
            const active = value.pace === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                data-testid={`${idPrefix}-pace-${opt.value}`}
                onClick={() => onChange({ ...value, pace: opt.value })}
                className={`vitrip-press flex min-h-11 flex-col items-start justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent)]/30"
                    : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                }`}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span
                  className={`mt-0.5 text-[11px] leading-snug ${
                    active
                      ? "text-[var(--vitrip-accent-ink)]/90"
                      : "text-[var(--vitrip-muted)]"
                  }`}
                >
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Mobility */}
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="text-xs font-bold text-[var(--vitrip-text)]">
          Mobilidade
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {MOBILITY_OPTIONS.map((opt) => {
            const active = activeMobility === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                data-testid={`${idPrefix}-mobility-${opt.value}`}
                onClick={() => onChange({ ...value, mobility: opt.value })}
                className={`vitrip-press flex min-h-11 flex-col items-start justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent)]/30"
                    : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                }`}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span
                  className={`mt-0.5 text-[11px] leading-snug ${
                    active
                      ? "text-[var(--vitrip-accent-ink)]/90"
                      : "text-[var(--vitrip-muted)]"
                  }`}
                >
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Dietary & free notes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-dietary`}
            className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
          >
            Restrições alimentares (opcional)
          </label>
          <input
            id={`${idPrefix}-dietary`}
            type="text"
            disabled={disabled}
            maxLength={240}
            value={value.dietary ?? ""}
            onChange={(e) => onChange({ ...value, dietary: e.target.value })}
            placeholder="Ex.: vegetariano, sem glúten, preferência por peixes"
            className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-notes`}
            className="mb-1 block text-xs font-bold text-[var(--vitrip-text)]"
          >
            Notas do estilo (opcional)
          </label>
          <input
            id={`${idPrefix}-notes`}
            type="text"
            disabled={disabled}
            maxLength={500}
            value={value.notes ?? ""}
            onChange={(e) => onChange({ ...value, notes: e.target.value })}
            placeholder="Ex.: gostamos de começar cedo e jantar sem pressa"
            className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
          />
        </div>
      </div>
    </div>
  );
}
