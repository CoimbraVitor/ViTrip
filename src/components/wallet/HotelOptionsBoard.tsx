"use client";

import { CheckCircle2, ChevronDown, MapPin, Trash2 } from "lucide-react";
import {
  buildGoogleMapsUrl,
  formatCurrencyValue,
  type HotelOption,
} from "@/domain/trip";

interface HotelOptionsBoardProps {
  options: HotelOption[];
  onSelect: (optionId: string) => void;
  onDelete?: (optionId: string) => void;
  busyOptionId?: string | null;
}

export function HotelOptionsBoard({
  options,
  onSelect,
  onDelete,
  busyOptionId,
}: HotelOptionsBoardProps) {
  if (options.length === 0) {
    return (
      <div className="vitrip-card rounded-2xl border-dashed p-6 text-center">
        <p className="text-sm text-[var(--vitrip-muted)]">
          Nenhuma opção de hotel cadastrada ainda.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {options.map((option) => {
        const isBusy = busyOptionId === option.id;
        return (
          <article
            key={option.id}
            data-selected={option.isSelected ? "true" : "false"}
            className={`vitrip-card flex flex-col justify-between rounded-2xl p-5 transition-[border-color] duration-150 ${
              option.isSelected ? "ring-2 ring-[#0066CC]" : ""
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    option.isSelected
                      ? "bg-[#0066CC] text-white"
                      : "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-text)]"
                  }`}
                >
                  {option.isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  Opção {option.optionLabel}
                  {option.isSelected ? " · Ativa" : ""}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
                {option.hotelName}
              </h3>

              <p className="mt-1 text-lg font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
                {formatCurrencyValue(option.priceTotal, option.currency)}
              </p>

              {option.mealPlan ? (
                <p className="mt-0.5 text-xs font-medium text-[var(--vitrip-muted)]">
                  {option.mealPlan}
                </p>
              ) : null}

              {/* Progressive disclosure for address + long hotel notes */}
              {option.address || option.notes ? (
                <details className="vitrip-disclosure group mt-3 border-t border-[var(--vitrip-divider)] pt-2.5">
                  <summary className="flex min-h-10 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                    <span>Endereço e observações</span>
                    <ChevronDown
                      className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>

                  <div className="mt-2 space-y-2">
                    {option.address ? (
                      <a
                        href={buildGoogleMapsUrl({
                          latitude: option.latitude,
                          longitude: option.longitude,
                          query: `${option.hotelName} ${option.address}`,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
                      >
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{option.address}</span>
                      </a>
                    ) : null}

                    {option.notes ? (
                      <p className="text-xs leading-relaxed text-[var(--vitrip-muted)]">
                        {option.notes}
                      </p>
                    ) : null}
                  </div>
                </details>
              ) : null}
            </div>

            <div className="mt-4 flex items-center gap-2 pt-2">
              {option.isSelected ? (
                <div className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent-soft)] px-3 text-sm font-semibold text-[var(--vitrip-accent-ink)]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Ativa na carteira
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelect(option.id)}
                  className="vitrip-press flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#0066CC] px-3 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                >
                  {isBusy
                    ? "Selecionando..."
                    : `Selecionar Opção ${option.optionLabel}`}
                </button>
              )}

              {onDelete ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDelete(option.id)}
                  className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)] disabled:opacity-50"
                  aria-label={`Remover opção ${option.optionLabel}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
