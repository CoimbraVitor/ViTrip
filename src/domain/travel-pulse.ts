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

export type WeatherSpotKind = "trip" | "world" | "manual";

export interface WeatherLocationTarget {
  id: string;
  name: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  kind: WeatherSpotKind;
  tripId?: string;
}

export interface LiveWeatherSpot {
  id: string;
  name: string;
  country: string;
  kind: WeatherSpotKind;
  tripId?: string;
  latitude: number;
  longitude: number;
  currentTemp: number;
  weatherCode: number;
  label: string;
  tempMin: number;
  tempMax: number;
  rainProb: number;
  fetchedAt: string;
}

export const FEATURED_WORLD_CITIES: readonly WeatherLocationTarget[] = [
  {
    id: "world-lisboa",
    name: "Lisboa",
    country: "Portugal",
    latitude: 38.7223,
    longitude: -9.1393,
    kind: "world",
  },
  {
    id: "world-paris",
    name: "Paris",
    country: "França",
    latitude: 48.8566,
    longitude: 2.3522,
    kind: "world",
  },
  {
    id: "world-nova-york",
    name: "Nova York",
    country: "EUA",
    latitude: 40.7128,
    longitude: -74.006,
    kind: "world",
  },
  {
    id: "world-toquio",
    name: "Tóquio",
    country: "Japão",
    latitude: 35.6762,
    longitude: 139.6503,
    kind: "world",
  },
] as const;

export const QUICK_WEATHER_CITIES: readonly WeatherLocationTarget[] = [
  ...FEATURED_WORLD_CITIES,
  {
    id: "world-londres",
    name: "Londres",
    country: "Reino Unido",
    latitude: 51.5072,
    longitude: -0.1276,
    kind: "manual",
  },
  {
    id: "world-buenos-aires",
    name: "Buenos Aires",
    country: "Argentina",
    latitude: -34.6037,
    longitude: -58.3816,
    kind: "manual",
  },
  {
    id: "world-roma",
    name: "Roma",
    country: "Itália",
    latitude: 41.9028,
    longitude: 12.4964,
    kind: "manual",
  },
  {
    id: "world-orlando",
    name: "Orlando",
    country: "EUA",
    latitude: 28.5383,
    longitude: -81.3792,
    kind: "manual",
  },
] as const;

export interface TripWeatherSourceCandidate {
  id: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: string;
  hotelOptions: ReadonlyArray<{
    latitude: number | null;
    longitude: number | null;
    isSelected: boolean;
  }>;
}

function normalizeDestinationKey(destination: string, country: string): string {
  return `${destination}|${country}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Selects up to `maxTargets` unique trip destinations for the dashboard weather pulse.
 * Prioritizes active/upcoming trips (planning/confirmed) sorted by nearest start date,
 * falling back to recent completed trips if none are active.
 */
export function selectWeatherTargetsFromTrips(
  trips: readonly TripWeatherSourceCandidate[],
  maxTargets = 4
): WeatherLocationTarget[] {
  if (trips.length === 0) return [];

  const active = trips
    .filter((t) => t.status !== "completed")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const completed = trips
    .filter((t) => t.status === "completed")
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  const ordered = active.length > 0 ? [...active, ...completed] : completed;
  const seen = new Set<string>();
  const targets: WeatherLocationTarget[] = [];

  for (const trip of ordered) {
    const name = trip.destination.trim();
    if (!name) continue;
    const country = trip.country.trim();
    const key = normalizeDestinationKey(name, country);
    if (seen.has(key)) continue;
    seen.add(key);

    const selectedHotel = trip.hotelOptions.find(
      (h) =>
        h.isSelected &&
        h.latitude !== null &&
        h.longitude !== null &&
        Number.isFinite(h.latitude) &&
        Number.isFinite(h.longitude)
    );
    const anyHotel = trip.hotelOptions.find(
      (h) =>
        h.latitude !== null &&
        h.longitude !== null &&
        Number.isFinite(h.latitude) &&
        Number.isFinite(h.longitude)
    );

    targets.push({
      id: `trip-${trip.id}`,
      name,
      country,
      latitude: selectedHotel?.latitude ?? anyHotel?.latitude ?? null,
      longitude: selectedHotel?.longitude ?? anyHotel?.longitude ?? null,
      kind: "trip",
      tripId: trip.id,
    });

    if (targets.length >= maxTargets) break;
  }

  return targets;
}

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
