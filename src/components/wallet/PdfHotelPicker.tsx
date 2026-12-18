"use client";

import { Building2, Check, X } from "lucide-react";
import type { ExtractedTripHotelDraft } from "@/domain/ai";
import {
  formatTripDateRange,
  groupExtractedHotelsForSelection,
} from "@/domain/trip";

interface PdfHotelPickerProps {
  hotels: ExtractedTripHotelDraft[];
  selectedByGroup: Record<string, number | null>;
  onChangeSelection: (next: Record<string, number | null>) => void;
}

/**
 * Lets the traveler pick ONE hotel per city/stay right during PDF import,
 * discarding unused agency quote options instead of carrying an ongoing comparison board.
 */
export function PdfHotelPicker({
  hotels,
  selectedByGroup,
  onChangeSelection,
}: PdfHotelPickerProps) {
  if (hotels.length === 0) return null;

  const groups = groupExtractedHotelsForSelection(hotels);
  const hasMultipleChoices = groups.some((g) => g.items.length > 1);

  return (
    <div data-testid="pdf-hotel-picker" className="space-y-3">
      <div className="space-y-0.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          {hasMultipleChoices
            ? "Escolha o hotel de cada estadia (os outros serão descartados)"
            : groups.length > 1
              ? `Hospedagens detectadas (${groups.length} cidades)`
              : "Hotel detectado no PDF"}
        </p>
        {hasMultipleChoices ? (
          <p className="text-xs text-[var(--vitrip-muted)]">
            Você poderá editar o hotel depois na Carteira da viagem se mudar de ideia.
          </p>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {groups.map((group) => {
          const chosenIndex =
            selectedByGroup[group.key] !== undefined
              ? selectedByGroup[group.key]
              : (group.items[0]?.index ?? null);
          const isSkipped = chosenIndex === null;

          return (
            <fieldset
              key={group.key}
              className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <legend className="text-xs font-semibold text-[var(--vitrip-text)]">
                  {group.label}
                  {group.items.length > 1
                    ? ` · ${group.items.length} opções no PDF`
                    : ""}
                </legend>
                <button
                  type="button"
                  onClick={() =>
                    onChangeSelection({
                      ...selectedByGroup,
                      [group.key]: isSkipped
                        ? (group.items[0]?.index ?? null)
                        : null,
                    })
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
                >
                  {isSkipped ? (
                    <span>Incluir hotel</span>
                  ) : (
                    <>
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Não importar</span>
                    </>
                  )}
                </button>
              </div>

              {isSkipped ? (
                <p className="text-xs text-[var(--vitrip-muted)]">
                  Nenhum hotel será salvo para {group.label}.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {group.items.map(({ index, hotel }) => {
                    const checked = chosenIndex === index;
                    const dateLabel =
                      hotel.checkIn && hotel.checkOut
                        ? formatTripDateRange(hotel.checkIn, hotel.checkOut)
                        : "";
                    const details = [
                      hotel.address,
                      dateLabel,
                      hotel.mealPlan,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <label
                        key={`${group.key}-${index}`}
                        className={`flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)]/50"
                            : "border-[var(--vitrip-border)] hover:bg-[var(--vitrip-surface-tint)]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`pdf-hotel-group-${group.key}`}
                          checked={checked}
                          onChange={() =>
                            onChangeSelection({
                              ...selectedByGroup,
                              [group.key]: index,
                            })
                          }
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            checked
                              ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white"
                              : "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)]"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[var(--vitrip-text)]">
                            {hotel.hotelName}
                          </p>
                          {details ? (
                            <p className="mt-0.5 text-[var(--vitrip-muted)] tabular-nums">
                              {details}
                            </p>
                          ) : null}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
