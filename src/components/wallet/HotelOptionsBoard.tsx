"use client";

import { CheckCircle2, MapPin, Trash2 } from "lucide-react";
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
      <div className="rounded-2xl border border-dashed border-black/[0.12] bg-[#FFFFFF] p-6 text-center">
        <p className="text-sm text-[#515154]">
          Nenhuma opção de hotel cadastrada. Adicione as cotações A, B e C para comparar e marcar a escolhida.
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
            className={`flex flex-col justify-between rounded-2xl bg-[#FFFFFF] p-5 transition-[border-color] duration-150 ${
              option.isSelected
                ? "border-2 border-[#0066CC]"
                : "border border-black/[0.08]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    option.isSelected
                      ? "bg-[#0066CC] text-white"
                      : "bg-[#F5F5F7] text-[#1D1D1F]"
                  }`}
                >
                  {option.isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  Opção {option.optionLabel}
                  {option.isSelected ? " · Selecionada" : ""}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold tracking-tight text-[#1D1D1F]">
                {option.hotelName}
              </h3>

              <p className="mt-1 text-lg font-semibold text-[#0066CC] tabular-nums">
                {formatCurrencyValue(option.priceTotal, option.currency)}
              </p>

              {option.mealPlan ? (
                <p className="mt-0.5 text-xs font-medium text-[#515154]">
                  {option.mealPlan}
                </p>
              ) : null}

              {option.address ? (
                <a
                  href={buildGoogleMapsUrl({
                    latitude: option.latitude,
                    longitude: option.longitude,
                    query: `${option.hotelName} ${option.address}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-start gap-1.5 text-xs font-semibold text-[#0066CC] transition-colors hover:text-[#004FA3]"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{option.address}</span>
                </a>
              ) : null}

              {option.notes ? (
                <p className="mt-3 border-t border-black/[0.06] pt-3 text-xs leading-relaxed text-[#515154]">
                  {option.notes}
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex items-center gap-2 pt-2">
              {option.isSelected ? (
                <div className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC]/10 px-3 text-sm font-semibold text-[#0066CC]">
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
                  {isBusy ? "Selecionando..." : `Selecionar Opção ${option.optionLabel}`}
                </button>
              )}

              {onDelete ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDelete(option.id)}
                  className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-red-200 bg-[#FFFFFF] text-[#C91D2A] hover:bg-red-50 disabled:opacity-50"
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
