import { z } from "zod";
import {
  TRACKED_CURRENCIES,
  type DailyWeatherPoint,
  type ExchangeRate,
  type TrackedCurrencyCode,
} from "@/domain/travel-pulse";

const trackedCodes = new Set<string>(TRACKED_CURRENCIES.map((c) => c.code));

const positiveNumberLike = z
  .union([z.number(), z.string()])
  .transform((value) => Number(value))
  .refine((value) => Number.isFinite(value) && value > 0, {
    message: "Cotação deve ser número positivo finito.",
  });

export const awesomeApiEntrySchema = z.object({
  code: z.string().trim().min(3).max(3),
  codein: z.string().trim().min(3).max(3).optional(),
  bid: positiveNumberLike,
});

export const awesomeApiResponseSchema = z.record(
  z.string(),
  awesomeApiEntrySchema
);

export const openErApiResponseSchema = z.object({
  result: z.literal("success"),
  base_code: z.string().trim().toUpperCase(),
  rates: z.record(z.string(), z.number().positive()),
});

export const dailyWeatherPointSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weatherCode: z.number().int().min(0).max(99),
  label: z.string().min(1).max(80),
  tempMin: z.number().min(-80).max(70),
  tempMax: z.number().min(-80).max(70),
  rainMm: z.number().min(0).max(1000),
  rainProb: z.number().min(0).max(100),
});

export const dailyForecastArraySchema = z.array(dailyWeatherPointSchema);

export const weatherQueryParamsSchema = z
  .object({
    q: z.string().trim().min(2).max(120).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lon: z.coerce.number().min(-180).max(180).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    country: z.string().trim().max(80).optional(),
  })
  .refine(
    (v) =>
      Boolean(v.q) ||
      (typeof v.lat === "number" &&
        Number.isFinite(v.lat) &&
        typeof v.lon === "number" &&
        Number.isFinite(v.lon)),
    {
      message: "Informe uma cidade (q) ou coordenadas válidas (lat/lon).",
    }
  );

export function parseAwesomeApiRates(
  payload: unknown,
  fetchedAt: string
): ExchangeRate[] {
  const parsed = awesomeApiResponseSchema.safeParse(payload);
  if (!parsed.success) return [];

  const rates: ExchangeRate[] = [];
  for (const entry of Object.values(parsed.data)) {
    const code = entry.code.toUpperCase();
    if (!trackedCodes.has(code)) continue;
    rates.push({
      code,
      baseCurrency: "BRL",
      rateToBrl: Number(entry.bid.toFixed(6)),
      source: "awesomeapi",
      fetchedAt,
    });
  }
  return rates;
}

export function parseOpenErApiRates(
  payload: unknown,
  codes: readonly TrackedCurrencyCode[],
  fetchedAt: string
): ExchangeRate[] {
  const parsed = openErApiResponseSchema.safeParse(payload);
  if (!parsed.success || parsed.data.base_code !== "BRL") return [];

  const rates: ExchangeRate[] = [];
  for (const code of codes) {
    const perBrl = parsed.data.rates[code];
    if (!perBrl || !Number.isFinite(perBrl) || perBrl <= 0) continue;
    // Open ER-API with base=BRL returns how many units of `code` equal 1 BRL; invert for BRL per 1 unit.
    rates.push({
      code,
      baseCurrency: "BRL",
      rateToBrl: Number((1 / perBrl).toFixed(6)),
      source: "open_er_api",
      fetchedAt,
    });
  }
  return rates;
}

export function parseStoredDailyForecast(raw: unknown): DailyWeatherPoint[] {
  const parsed = dailyForecastArraySchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}
