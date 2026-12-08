export const TRACKED_CURRENCIES = [
  { code: "USD", label: "Dólar", symbol: "US$" },
  { code: "EUR", label: "Euro", symbol: "€" },
  { code: "GBP", label: "Libra", symbol: "£" },
  { code: "UYU", label: "Peso Uruguaio", symbol: "$U" },
  { code: "ARS", label: "Peso Argentino", symbol: "AR$" },
  { code: "CLP", label: "Peso Chileno", symbol: "CL$" },
  { code: "JPY", label: "Iene", symbol: "¥" },
] as const;

export type TrackedCurrencyCode = (typeof TRACKED_CURRENCIES)[number]["code"];

export type ExchangeRateSource = "awesomeapi" | "open_er_api" | "mock";

export interface ExchangeRate {
  code: string;
  baseCurrency: string;
  rateToBrl: number;
  source: ExchangeRateSource;
  fetchedAt: string;
}

export interface DailyWeatherPoint {
  date: string;
  weatherCode: number;
  label: string;
  tempMin: number;
  tempMax: number;
  rainMm: number;
  rainProb: number;
}

export type WeatherSnapshotSource = "open_meteo" | "seasonal_estimate" | "mock";

export interface TripWeatherSnapshot {
  tripId: string;
  userId: string;
  destination: string;
  latitude: number | null;
  longitude: number | null;
  source: WeatherSnapshotSource;
  summaryText: string;
  hasSevereWeather: boolean;
  dailyForecast: DailyWeatherPoint[];
  fetchedAt: string;
}

export interface UpcomingTripWeatherTarget {
  tripId: string;
  userId: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  latitude: number | null;
  longitude: number | null;
}

export interface DailyPulseSummary {
  ok: boolean;
  ranAt: string;
  exchangeRatesUpdated: number;
  exchangeRateSource: ExchangeRateSource | "none";
  weatherTripsEvaluated: number;
  weatherTripsUpdated: number;
  keepAliveVerified: boolean;
  warnings: string[];
}

export interface ExchangeRateProviderPort {
  fetchRates(codes: readonly TrackedCurrencyCode[]): Promise<ExchangeRate[]>;
}

export interface WeatherForecastProviderPort {
  fetchTripSnapshot(
    target: UpcomingTripWeatherTarget
  ): Promise<TripWeatherSnapshot>;
}

export interface TravelPulseRepositoryPort {
  upsertExchangeRates(rates: ExchangeRate[]): Promise<number>;
  listUpcomingTripsForWeather(
    todayIso: string,
    maxStartIso: string,
    limit: number
  ): Promise<UpcomingTripWeatherTarget[]>;
  upsertTripWeather(snapshot: TripWeatherSnapshot): Promise<void>;
  pingDatabase(): Promise<boolean>;
}

export function getTrackedCurrencyMeta(code: string) {
  const upper = code.trim().toUpperCase();
  return TRACKED_CURRENCIES.find((item) => item.code === upper) ?? null;
}

export function convertToBrl(
  amount: number | null | undefined,
  currency: string | null | undefined,
  rates: readonly ExchangeRate[]
): number | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return null;
  }
  const normalizedCurrency = (currency ?? "BRL").trim().toUpperCase();
  if (!normalizedCurrency || normalizedCurrency === "BRL") {
    return null;
  }
  const rate = rates.find(
    (entry) => entry.code.trim().toUpperCase() === normalizedCurrency
  );
  if (!rate || !Number.isFinite(rate.rateToBrl) || rate.rateToBrl <= 0) {
    return null;
  }
  return Number((amount * rate.rateToBrl).toFixed(2));
}

export function formatExchangeRateBrl(rateToBrl: number): string {
  if (!Number.isFinite(rateToBrl) || rateToBrl <= 0) {
    return "—";
  }
  const maxDigits = rateToBrl < 0.1 ? 4 : rateToBrl < 1 ? 3 : 2;
  const minDigits = rateToBrl < 0.1 ? 3 : 2;
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: minDigits,
      maximumFractionDigits: maxDigits,
    }).format(rateToBrl);
  } catch {
    return `R$ ${rateToBrl.toFixed(maxDigits)}`;
  }
}

export function formatPulseTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(parsed));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatShortForecastDay(isoDate: string): string {
  const parsed = Date.parse(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed)) return isoDate;
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    })
      .format(new Date(parsed))
      .replace(".", "");
  } catch {
    return isoDate.slice(5);
  }
}

export function addUtcDays(isoDate: string, days: number): string {
  const base = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base)) return isoDate;
  const next = new Date(base + days * 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function isTripWithinWeatherHorizon(
  startDate: string,
  endDate: string,
  todayIso: string,
  horizonDays = 15
): boolean {
  if (!startDate || !endDate || !todayIso) return false;
  if (endDate < todayIso) return false;
  const maxStart = addUtcDays(todayIso, horizonDays);
  return startDate <= maxStart;
}
