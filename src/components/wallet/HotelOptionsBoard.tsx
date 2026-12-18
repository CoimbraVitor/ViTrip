"use client";

import { CalendarDays, CheckCircle2, ExternalLink, MapPin } from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { convertToBrl, type ExchangeRate } from "@/domain/travel-pulse";
import { pluralize } from "@/domain/format";
import {
  buildGoogleMapsUrl,
  formatCurrencyValue,
  formatTripDateRange,
  groupHotelsByStay,
  inferHotelCity,
  type HotelOption,
} from "@/domain/trip";

function computeNights(checkIn: string | null, checkOut: string | null): number | null {
  if (!checkIn || !checkOut) return null;
  const s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkIn.trim());
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkOut.trim());
  if (!s || !e) return null;
  const diff = Math.round(
    (Date.UTC(Number(e[1]), Number(e[2]) - 1, Number(e[3])) -
      Date.UTC(Number(s[1]), Number(s[2]) - 1, Number(s[3]))) /
      86_400_000
  );
  return diff >= 1 ? diff : null;
}

interface HotelOptionsBoardProps {
  options: HotelOption[];
  country?: string;
  exchangeRates?: ExchangeRate[];
  onSelect: (optionId: string) => void;
  onDelete?: (optionId: string) => void;
  busyOptionId?: string | null;
}

function SingleHotelCard({
  hotel,
  country,
  exchangeRates = [],
  onSelect,
  onDelete,
  isBusy,
}: {
  hotel: HotelOption;
  country?: string;
  exchangeRates?: ExchangeRate[];
  onSelect: (optionId: string) => void;
  onDelete?: (optionId: string) => void;
  isBusy: boolean;
}) {
  const hotelCity = inferHotelCity(hotel);
  const approxBrl = convertToBrl(hotel.priceTotal, hotel.currency, exchangeRates);
  return (
    <article
      data-selected={hotel.isSelected ? "true" : "false"}
      data-testid="primary-hotel-card"
      className="vitrip-card rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              hotel.isSelected
                ? "bg-[var(--vitrip-accent)] text-white"
                : "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-text)]"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {hotel.isSelected ? "Hotel principal" : "Hotel salvo"}
          </span>

          <h3 className="mt-3 text-lg font-semibold tracking-tight text-[var(--vitrip-text)]">
            {hotel.hotelName}
          </h3>

          {hotel.checkIn && hotel.checkOut ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Check-in {formatTripDateRange(hotel.checkIn, hotel.checkOut)}
            </p>
          ) : null}

          {hotel.priceTotal !== null || hotel.mealPlan ? (
            <p className="mt-1.5 text-sm font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
              {hotel.priceTotal !== null
                ? formatCurrencyValue(hotel.priceTotal, hotel.currency)
                : ""}
              {approxBrl !== null ? (
                <span className="ml-1.5 text-xs font-medium text-[var(--vitrip-muted)]">
                  (≈ {formatCurrencyValue(approxBrl, "BRL")})
                </span>
              ) : null}
              {hotel.priceTotal !== null && hotel.mealPlan ? " · " : ""}
              {hotel.mealPlan}
            </p>
          ) : null}
        </div>

        {onDelete ? (
          <ConfirmActionButton
            label={`Remover ${hotel.hotelName}`}
            confirmLabel="Remover"
            ariaLabel={`Remover hotel ${hotel.hotelName}`}
            iconOnly
            disabled={isBusy}
            onConfirm={() => onDelete(hotel.id)}
          />
        ) : null}
      </div>

      {hotel.address ? (
        <div className="mt-3 border-t border-[var(--vitrip-divider)] pt-3">
          <a
            href={buildGoogleMapsUrl({
              query: hotel.hotelName,
              city: hotelCity,
              country,
              latitude: hotel.latitude,
              longitude: hotel.longitude,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1.5 text-sm font-medium text-[var(--vitrip-accent-ink)] hover:underline"
          >
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{hotel.address}</span>
          </a>
        </div>
      ) : null}

      {hotel.notes ? (
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--vitrip-muted)]">
          {hotel.notes}
        </p>
      ) : null}

      {!hotel.isSelected ? (
        <div className="mt-4">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSelect(hotel.id)}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--vitrip-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {isBusy ? "Definindo…" : "Definir como hotel principal"}
          </button>
        </div>
      ) : null}
    </article>
  );
}

function HotelComparisonGrid({
  options,
  country,
  exchangeRates = [],
  onSelect,
  onDelete,
  busyOptionId,
}: {
  options: HotelOption[];
  country?: string;
  exchangeRates?: ExchangeRate[];
  onSelect: (optionId: string) => void;
  onDelete?: (optionId: string) => void;
  busyOptionId?: string | null;
}) {
  const gridCols =
    options.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      data-testid="hotel-comparison-grid"
      className={`grid gap-4 ${gridCols}`}
    >
      {options.map((option) => {
        const isBusy = busyOptionId === option.id;
        const hotelCity = inferHotelCity(option);
        const nights = computeNights(option.checkIn, option.checkOut);
        const perNight =
          option.priceTotal !== null && nights && nights > 0
            ? option.priceTotal / nights
            : null;
        const approxBrl = convertToBrl(
          option.priceTotal,
          option.currency,
          exchangeRates
        );
        const mapsUrl = buildGoogleMapsUrl({
          query: option.hotelName,
          city: hotelCity,
          country,
          latitude: option.latitude,
          longitude: option.longitude,
        });
        return (
          <article
            key={option.id}
            data-selected={option.isSelected ? "true" : "false"}
            className={`vitrip-card flex flex-col justify-between rounded-2xl p-5 transition-[border-color] duration-150 ${
              option.isSelected ? "ring-2 ring-[var(--vitrip-accent)]" : ""
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    option.isSelected
                      ? "bg-[var(--vitrip-accent)] text-white"
                      : "bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-text)]"
                  }`}
                >
                  {option.isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  Opção {option.optionLabel}
                  {option.isSelected ? " · Principal" : ""}
                </span>

                {onDelete ? (
                  <ConfirmActionButton
                    label={`Remover opção ${option.optionLabel}`}
                    confirmLabel="Remover"
                    ariaLabel={`Remover opção ${option.optionLabel}`}
                    iconOnly
                    disabled={isBusy}
                    onConfirm={() => onDelete(option.id)}
                  />
                ) : null}
              </div>

              <h3 className="mt-2.5 text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
                {option.hotelName}
              </h3>

              {option.checkIn && option.checkOut ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[var(--vitrip-muted)] tabular-nums">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {formatTripDateRange(option.checkIn, option.checkOut)}
                    {nights ? ` · ${pluralize(nights, "noite", "noites")}` : ""}
                  </span>
                </p>
              ) : null}

              {option.priceTotal !== null ? (
                <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                  <p className="text-lg font-semibold text-[var(--vitrip-accent-ink)]">
                    {formatCurrencyValue(option.priceTotal, option.currency)}
                  </p>
                  {approxBrl !== null ? (
                    <span className="text-xs font-medium text-[var(--vitrip-muted)]">
                      ≈ {formatCurrencyValue(approxBrl, "BRL")}
                    </span>
                  ) : null}
                  {perNight !== null ? (
                    <span className="text-xs font-medium text-[var(--vitrip-muted)]">
                      · {formatCurrencyValue(perNight, option.currency)}/noite
                    </span>
                  ) : null}
                </div>
              ) : null}

              {option.mealPlan ? (
                <p className="mt-0.5 text-xs font-medium text-[var(--vitrip-muted)]">
                  {option.mealPlan}
                </p>
              ) : null}

              {option.address || option.notes ? (
                <div className="mt-3 space-y-1.5 border-t border-[var(--vitrip-divider)] pt-3">
                  {option.address ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 text-xs font-medium text-[var(--vitrip-accent-ink)] hover:underline"
                    >
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{option.address}</span>
                    </a>
                  ) : null}

                  {option.notes ? (
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                      {option.notes}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="mt-4 pt-2">
              {option.isSelected ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vitrip-press flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir no Google Maps
                  <ExternalLink className="h-3 w-3 opacity-75" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelect(option.id)}
                  className="vitrip-press flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--vitrip-accent)] px-3 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                >
                  {isBusy
                    ? "Selecionando…"
                    : `Escolher Opção ${option.optionLabel}`}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function HotelOptionsBoard({
  options,
  country,
  exchangeRates = [],
  onSelect,
  onDelete,
  busyOptionId,
}: HotelOptionsBoardProps) {
  if (options.length === 0) {
    return (
      <div className="vitrip-card rounded-2xl border-dashed p-6 text-center">
        <p className="text-sm text-[var(--vitrip-muted)]">
          Nenhum hotel cadastrado ainda.
        </p>
      </div>
    );
  }

  const groups = groupHotelsByStay(options);

  // Single-destination trip: keep clean flat presentation without extra group chrome
  if (groups.length <= 1) {
    if (options.length === 1) {
      return (
        <SingleHotelCard
          hotel={options[0]}
          country={country}
          exchangeRates={exchangeRates}
          onSelect={onSelect}
          onDelete={onDelete}
          isBusy={busyOptionId === options[0].id}
        />
      );
    }

    return (
      <HotelComparisonGrid
        options={options}
        country={country}
        exchangeRates={exchangeRates}
        onSelect={onSelect}
        onDelete={onDelete}
        busyOptionId={busyOptionId}
      />
    );
  }

  // Multi-destination / multi-stay trip: 1 selected hotel independently per city/stay group
  const selectedAcrossGroups = groups
    .map((g) => g.options.find((h) => h.isSelected) ?? null)
    .filter((h): h is HotelOption => h !== null && h.priceTotal !== null);
  const currencies = new Set(selectedAcrossGroups.map((h) => h.currency));
  const sameCurrencyTotal =
    selectedAcrossGroups.length > 0 && currencies.size === 1
      ? {
          amount: selectedAcrossGroups.reduce(
            (sum, h) => sum + (h.priceTotal ?? 0),
            0
          ),
          currency: selectedAcrossGroups[0].currency,
        }
      : null;
  const combinedBrl = selectedAcrossGroups.reduce((sum, h) => {
    if (h.currency.toUpperCase() === "BRL") return sum + (h.priceTotal ?? 0);
    const brl = convertToBrl(h.priceTotal, h.currency, exchangeRates);
    return brl !== null ? sum + brl : sum;
  }, 0);

  return (
    <div data-testid="hotel-stay-groups" className="space-y-6">
      {selectedAcrossGroups.length >= 2 ? (
        <div
          data-testid="hotel-combined-total"
          className="vitrip-card flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-[var(--vitrip-surface-tint)] px-5 py-3.5 tabular-nums"
        >
          <span className="text-xs font-semibold text-[var(--vitrip-muted)]">
            Total das {pluralize(selectedAcrossGroups.length, "hospedagem selecionada", "hospedagens selecionadas")}
          </span>
          <div className="flex flex-wrap items-baseline gap-2">
            {sameCurrencyTotal ? (
              <span className="text-base font-semibold text-[var(--vitrip-accent-ink)]">
                {formatCurrencyValue(
                  sameCurrencyTotal.amount,
                  sameCurrencyTotal.currency
                )}
              </span>
            ) : null}
            {combinedBrl > 0 && sameCurrencyTotal?.currency !== "BRL" ? (
              <span className="text-xs font-semibold text-[var(--vitrip-text)]">
                ≈ {formatCurrencyValue(combinedBrl, "BRL")}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      {groups.map((group) => {
        const selected = group.options.find((h) => h.isSelected) ?? null;
        return (
          <section
            key={group.key}
            data-testid={`hotel-stay-group-${group.key}`}
            aria-label={`Hospedagem em ${group.label}`}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--vitrip-divider)] pb-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
                  {group.label}
                </h3>
                {group.checkIn && group.checkOut ? (
                  <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                    {formatTripDateRange(group.checkIn, group.checkOut)}
                  </span>
                ) : null}
              </div>
              {selected ? (
                <span className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                  Principal: {selected.hotelName}
                </span>
              ) : (
                <span className="text-xs text-[var(--vitrip-muted)]">
                  Escolha 1 hotel para esta estadia
                </span>
              )}
            </div>

            {group.options.length === 1 ? (
              <SingleHotelCard
                hotel={group.options[0]}
                country={country}
                exchangeRates={exchangeRates}
                onSelect={onSelect}
                onDelete={onDelete}
                isBusy={busyOptionId === group.options[0].id}
              />
            ) : (
              <HotelComparisonGrid
                options={group.options}
                country={country}
                exchangeRates={exchangeRates}
                onSelect={onSelect}
                onDelete={onDelete}
                busyOptionId={busyOptionId}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}
