"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import {
  TRIP_INTEREST_PRESETS,
  addCustomInterest,
  normalizeInterestKey,
  removeInterest,
  splitPresetAndCustomInterests,
} from "@/domain/trip";

export interface InterestsPickerProps {
  value: string[];
  onChange: (next: string[]) => void;
  legend?: string;
  helperText?: string;
  disabled?: boolean;
  maxCount?: number;
  testIdPrefix?: string;
  inputId?: string;
}

export function InterestsPicker({
  value,
  onChange,
  legend = "Interesses (opcional)",
  helperText = "Escolha temas gerais ou adicione interesses específicos separados por vírgula.",
  disabled = false,
  maxCount = 12,
  testIdPrefix,
  inputId,
}: InterestsPickerProps) {
  const [draft, setDraft] = useState("");
  const { presets, custom } = splitPresetAndCustomInterests(value);
  const activePresetKeys = new Set(
    presets.map((item) => normalizeInterestKey(item))
  );
  const atLimit = value.length >= maxCount;
  const resolvedInputId =
    inputId ??
    (testIdPrefix ? `${testIdPrefix}-custom-interest` : "interests-picker-custom");

  function handleTogglePreset(preset: string, active: boolean) {
    if (disabled) return;
    if (active) {
      onChange(removeInterest(value, preset));
      return;
    }
    if (atLimit) return;
    onChange(addCustomInterest(value, preset, maxCount));
  }

  function handleAddCustom() {
    if (disabled || atLimit || !draft.trim()) return;
    const next = addCustomInterest(value, draft, maxCount);
    if (next.length !== value.length) {
      onChange(next);
    }
    setDraft("");
  }

  return (
    <fieldset
      disabled={disabled}
      className="space-y-3"
      data-testid={testIdPrefix ? `${testIdPrefix}-interests-picker` : "interests-picker"}
    >
      <legend className="text-xs font-bold text-[var(--vitrip-text)]">
        {legend}
      </legend>
      {helperText ? (
        <p className="!mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
          {helperText}
        </p>
      ) : null}

      {/* Universal preset chips */}
      <div className="flex flex-wrap gap-2">
        {TRIP_INTEREST_PRESETS.map((preset) => {
          const presetKey = normalizeInterestKey(preset);
          const presetSlug = presetKey.replace(/\s+/g, "-");
          const active = activePresetKeys.has(presetKey);
          const limitBlocked = !active && atLimit;
          return (
            <button
              key={preset}
              type="button"
              disabled={disabled || limitBlocked}
              aria-pressed={active}
              data-testid={
                testIdPrefix
                  ? `${testIdPrefix}-interest-${presetSlug}`
                  : `interest-${presetSlug}`
              }
              onClick={() => handleTogglePreset(preset, active)}
              className={`vitrip-press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                active
                  ? "border border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white shadow-sm"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>

      {/* Custom free-text interests section */}
      <div className="space-y-2.5 border-t border-[var(--vitrip-divider)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={resolvedInputId}
            className="text-xs font-bold text-[var(--vitrip-text)]"
          >
            Seus interesses personalizados
          </label>
          <span className="font-mono-spec text-[11px] font-semibold text-[var(--vitrip-muted)] tabular-nums">
            {value.length}/{maxCount}
          </span>
        </div>

        {custom.length > 0 ? (
          <div
            className="flex flex-wrap gap-2"
            aria-label="Interesses personalizados selecionados"
          >
            {custom.map((interest) => {
              const customSlug = normalizeInterestKey(interest).replace(
                /\s+/g,
                "-"
              );
              return (
                <button
                  key={interest}
                  type="button"
                  disabled={disabled}
                  aria-pressed="true"
                  aria-label={`Remover interesse ${interest}`}
                  data-testid={
                    testIdPrefix
                      ? `${testIdPrefix}-custom-interest-chip-${customSlug}`
                      : `custom-interest-chip-${customSlug}`
                  }
                  onClick={() => onChange(removeInterest(value, interest))}
                  className="vitrip-press inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] pr-2.5 pl-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-high)] disabled:opacity-45"
                >
                  <span className="truncate">{interest}</span>
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={resolvedInputId}
            type="text"
            disabled={disabled || atLimit}
            maxLength={180}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="Ex.: Vinícolas, Jazz, Livrarias antigas"
            aria-label="Adicionar interesse personalizado"
            data-testid={
              testIdPrefix
                ? `${testIdPrefix}-custom-interest-input`
                : "custom-interest-input"
            }
            className="vitrip-input min-h-11 min-w-0 flex-1 rounded-2xl px-3.5 text-sm"
          />
          <button
            type="button"
            disabled={disabled || atLimit || !draft.trim()}
            onClick={handleAddCustom}
            data-testid={
              testIdPrefix
                ? `${testIdPrefix}-custom-interest-add`
                : "custom-interest-add"
            }
            className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[var(--vitrip-text)] px-4 text-xs font-bold text-[var(--vitrip-surface)] hover:opacity-90 disabled:opacity-45"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </div>

        {atLimit ? (
          <p className="text-[11px] font-medium text-[var(--vitrip-muted)]">
            Limite de {maxCount} interesses atingido. Remova um item para adicionar outro.
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
