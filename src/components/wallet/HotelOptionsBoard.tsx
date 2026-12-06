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
      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-6 text-center">
        <p className="text-sm font-medium text-[#475569]">
          Nenhuma opção de hotel cadastrada ainda. Adicione as cotações A, B e C para comparar e escolher a definitiva.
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
            className={`flex flex-col justify-between rounded-2xl p-5 transition ${
              option.isSelected
                ? "border-2 border-[#0F4C5C] bg-[#FFFFFF] shadow-md ring-2 ring-[#E36414]/25"
                : "border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold ${
                    option.isSelected
                      ? "bg-[#0F4C5C] text-white"
                      : "bg-[#F8F9FA] text-[#0F172A] border border-[#E2E8F0]"
                  }`}
                >
                  Opção {option.optionLabel}
                </span>

                {option.isSelected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4EC] px-2.5 py-1 text-xs font-bold text-[#B84B0A]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Selecionada
                  </span>
                ) : null}
              </div>

              <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                {option.hotelName}
              </h3>

              <p className="mt-1 text-lg font-extrabold text-[#0F4C5C]">
                {formatCurrencyValue(option.priceTotal, option.currency)}
              </p>

              {option.mealPlan ? (
                <p className="mt-1 text-xs font-semibold text-[#475569]">
                  Regime: {option.mealPlan}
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
                  className="mt-2.5 inline-flex items-start gap-1.5 text-xs font-medium text-[#0F4C5C] underline-offset-2 hover:underline"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{option.address}</span>
                </a>
              ) : null}

              {option.notes ? (
                <p className="mt-3 rounded-xl bg-[#F8F9FA] p-3 text-xs leading-relaxed text-[#475569]">
                  {option.notes}
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex items-center gap-2 pt-2">
              {option.isSelected ? (
                <div className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F4C5C]/10 px-3 text-sm font-bold text-[#0F4C5C]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Opção ativa na Carteira
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelect(option.id)}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#C2510E] px-3 text-sm font-bold text-white transition hover:bg-[#A3420A] disabled:opacity-60"
                >
                  {isBusy ? "Selecionando..." : `Selecionar Opção ${option.optionLabel}`}
                </button>
              )}

              {onDelete ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDelete(option.id)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-red-200 bg-[#FFFFFF] text-red-700 hover:bg-red-50 disabled:opacity-50"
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
