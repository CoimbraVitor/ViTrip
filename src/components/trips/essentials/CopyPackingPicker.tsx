"use client";

import { Copy, Loader2, X } from "lucide-react";
import type { PackingSourceTripSummary } from "@/domain/essentials";
import { pluralize } from "@/domain/format";

export interface CopyPackingPickerProps {
  loading: boolean;
  error: string | null;
  sourceTrips: readonly PackingSourceTripSummary[];
  copyingTripId: string | null;
  onCopyTrip: (sourceTripId: string) => void;
  onClose: () => void;
}

export function CopyPackingPicker({
  loading,
  error,
  sourceTrips,
  copyingTripId,
  onCopyTrip,
  onClose,
}: CopyPackingPickerProps) {
  return (
    <div
      data-testid="packing-copy-panel"
      className="mt-3 space-y-2.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[var(--vitrip-text)]">
            Copiar mala de outra viagem
          </p>
          <p className="text-xs text-[var(--vitrip-muted)]">
            Itens repetidos são ignorados automaticamente.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar seletor de viagens"
          className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <p className="flex items-center gap-2 py-2 text-xs text-[var(--vitrip-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Buscando listas de outras viagens...
        </p>
      ) : error ? (
        <p className="text-xs font-semibold text-[var(--vitrip-danger)]">
          {error}
        </p>
      ) : sourceTrips.length === 0 ? (
        <p className="text-xs text-[var(--vitrip-muted)]">
          Nenhuma outra viagem com lista de mala salva ainda.
        </p>
      ) : (
        <ul className="space-y-2">
          {sourceTrips.map((trip) => {
            const isCopying = copyingTripId === trip.tripId;
            return (
              <li
                key={trip.tripId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--vitrip-text)]">
                    {trip.title}
                  </p>
                  <p className="truncate text-[11px] text-[var(--vitrip-muted)] tabular-nums">
                    {pluralize(trip.itemCount, "item", "itens")}
                    {trip.destination && trip.destination !== trip.title
                      ? ` · ${trip.destination}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={copyingTripId !== null}
                  data-testid={`packing-copy-source-${trip.tripId}`}
                  onClick={() => onCopyTrip(trip.tripId)}
                  className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                >
                  {isCopying ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isCopying ? "Copiando..." : "Copiar itens"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
