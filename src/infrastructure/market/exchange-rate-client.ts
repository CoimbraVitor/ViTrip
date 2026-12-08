import {
  parseAwesomeApiRates,
  parseOpenErApiRates,
} from "@/application/travel-pulse-schemas";
import type {
  ExchangeRate,
  ExchangeRateProviderPort,
  TrackedCurrencyCode,
} from "@/domain/travel-pulse";

const FETCH_TIMEOUT_MS = 6_000;

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Free, zero-API-key exchange rate provider with automatic fallback:
 * 1) AwesomeAPI (economia.awesomeapi.com.br) — BRL pairs directly
 * 2) Open ER-API (open.er-api.com) — global fallback inverted from base=BRL
 */
export class PublicExchangeRateClient implements ExchangeRateProviderPort {
  async fetchRates(
    codes: readonly TrackedCurrencyCode[]
  ): Promise<ExchangeRate[]> {
    const fetchedAt = new Date().toISOString();
    const pairs = codes.map((c) => `${c}-BRL`).join(",");

    try {
      const awesomePayload = await fetchJsonWithTimeout(
        `https://economia.awesomeapi.com.br/json/last/${encodeURIComponent(pairs)}`
      );
      const rates = parseAwesomeApiRates(awesomePayload, fetchedAt);
      if (rates.length > 0) {
        return rates;
      }
    } catch {
      // Fall through to secondary free provider
    }

    const erPayload = await fetchJsonWithTimeout(
      "https://open.er-api.com/v6/latest/BRL"
    );
    const fallbackRates = parseOpenErApiRates(erPayload, codes, fetchedAt);
    if (fallbackRates.length === 0) {
      throw new Error("Provedores de câmbio não retornaram cotações válidas.");
    }
    return fallbackRates;
  }
}
