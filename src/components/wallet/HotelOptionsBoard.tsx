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
      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center">
        <p className="text-sm text-[#475569]">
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
            className={`flex flex-col justify-between rounded-xl bg-[#FFFFFF] p-5 transition-colors ${
              option.isSelected
                ? "border-2 border-[#0F4C5C]"
                : "border border-[#E2E8F0]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                    option.isSelected
                      ? "bg-[#0F4C5C] text-white"
                      : "bg-[#F8F9FA] text-[#0F172A]"
                  }`}
                >
                  {option.isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  Opção {option.optionLabel}
                  {option.isSelected ? " · Selecionada" : ""}
                </span>
              </div>

              <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                {option.hotelName}
              </h3>

              <p className="mt-1 text-lg font-bold text-[#0F4C5C]">
                {formatCurrencyValue(option.priceTotal, option.currency)}
              </p>

              {option.mealPlan ? (
                <p className="mt-0.5 text-xs font-medium text-[#475569]">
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
                  className="mt-3 inline-flex items-start gap-1.5 text-xs font-semibold text-[#0F4C5C] transition-colors hover:text-[#0A3642]"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{option.address}</span>
                </a>
              ) : null}

              {option.notes ? (
                <p className="mt-3 border-t border-[#E2E8F0] pt-3 text-xs leading-relaxed text-[#475569]">
                  {option.notes}
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex items-center gap-2 pt-2">
              {option.isSelected ? (
                <div className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F4C5C]/8 px-3 text-sm font-semibold text-[#0F4C5C]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Ativa na carteira
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelect(option.id)}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#C2510E] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#A3420A] disabled:opacity-60"
                >
                  {isBusy ? "Selecionando..." : `Selecionar Opção ${option.optionLabel}`}
                </button>
              )}

              {onDelete ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDelete(option.id)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-red-200 bg-[#FFFFFF] text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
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
