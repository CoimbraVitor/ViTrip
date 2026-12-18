import { ArrowUpDown } from "lucide-react";
import {
  formatExchangeRateBrl,
  formatPulseTimestamp,
  getTrackedCurrencyMeta,
  type ExchangeRate,
} from "@/domain/travel-pulse";

interface ExchangeRatesStripProps {
  rates: ExchangeRate[];
  label?: string;
  highlightCurrency?: string;
}

export function ExchangeRatesStrip({
  rates,
  label = "Câmbio de referência",
  highlightCurrency,
}: ExchangeRatesStripProps) {
  if (rates.length === 0) return null;

  const latestFetchedAt = rates.reduce((latest, item) =>
    item.fetchedAt > latest ? item.fetchedAt : latest,
    rates[0].fetchedAt
  );
  const updatedLabel = formatPulseTimestamp(latestFetchedAt);

  return (
    <section
      aria-label={label}
      data-testid="exchange-rates-strip"
      className="vitrip-card relative max-w-full overflow-hidden rounded-2xl px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex min-w-0 items-center gap-1.5">
          <ArrowUpDown
            className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold tracking-tight text-[var(--vitrip-text)]">
            {label}
          </h2>
        </div>
        {updatedLabel ? (
          <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
            Atualizado em {updatedLabel}
          </span>
        ) : null}
      </div>

      <ul className="mt-2.5 flex max-w-full gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {rates.map((rate) => {
          const meta = getTrackedCurrencyMeta(rate.code);
          const highlighted =
            highlightCurrency &&
            rate.code.toUpperCase() === highlightCurrency.toUpperCase();
          return (
            <li
              key={rate.code}
              title={meta?.label}
              aria-label={
                meta
                  ? `${meta.label} (${rate.code}): ${formatExchangeRateBrl(rate.rateToBrl)}`
                  : undefined
              }
              className={`relative flex shrink-0 items-baseline gap-1.5 rounded-xl border px-3 py-1.5 text-xs tabular-nums ${
                highlighted
                  ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)]"
                  : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)]"
              }`}
            >
              <span className="font-semibold text-[var(--vitrip-text)]">
                {rate.code}
              </span>
              <span className="font-semibold text-[var(--vitrip-accent-ink)]">
                {formatExchangeRateBrl(rate.rateToBrl)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
