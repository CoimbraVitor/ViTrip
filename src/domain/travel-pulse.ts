import { inferHotelCity } from "./trip";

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
    city?: string;
    address?: string;
    checkIn?: string | null;
    latitude: number | null;
    longitude: number | null;
    isSelected: boolean;
  }>;
}

function normalizeCityKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits composite destination strings like "Montevidéu e Punta del Este",
 * "Lisboa & Sintra", or "Montevideo/Punta" into individual city names.
 */
export function splitCompositeDestinations(destination: string): string[] {
  const cleaned = destination.trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/\s*(?:\/|&|\+|;|–|—|,)\s*|\s+(?:e|and|y)\s+/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
  return parts.length > 0 ? parts : [cleaned];
}

function extractCityCoordsFromHotels(
  hotels: TripWeatherSourceCandidate["hotelOptions"],
  cityKey: string
): { latitude: number | null; longitude: number | null } {
  const matching = hotels.filter((h) => {
    const inferred = inferHotelCity(h);
    return inferred && normalizeCityKey(inferred) === cityKey;
  });
  const pool = matching.length > 0 ? matching : [];
  const selected = pool.find(
    (h) =>
      h.isSelected &&
      h.latitude !== null &&
      h.longitude !== null &&
      Number.isFinite(h.latitude) &&
      Number.isFinite(h.longitude)
  );
  const any = pool.find(
    (h) =>
      h.latitude !== null &&
      h.longitude !== null &&
      Number.isFinite(h.latitude) &&
      Number.isFinite(h.longitude)
  );
  return {
    latitude: selected?.latitude ?? any?.latitude ?? null,
    longitude: selected?.longitude ?? any?.longitude ?? null,
  };
}

function extractCitiesForTrip(
  trip: TripWeatherSourceCandidate
): Array<{ name: string; latitude: number | null; longitude: number | null }> {
  // 1. Prefer distinct stay cities inferred from hotel options (ordered chronologically by check-in)
  const hotelCityMap = new Map<
    string,
    {
      name: string;
      earliestCheckIn: string;
      latitude: number | null;
      longitude: number | null;
    }
  >();

  for (const hotel of trip.hotelOptions) {
    const cityName = inferHotelCity(hotel);
    if (!cityName) continue;
    const key = normalizeCityKey(cityName);
    const hasCoords =
      hotel.latitude !== null &&
      hotel.longitude !== null &&
      Number.isFinite(hotel.latitude) &&
      Number.isFinite(hotel.longitude);
    const checkIn = hotel.checkIn ?? "9999-12-31";
    const existing = hotelCityMap.get(key);
    if (!existing) {
      hotelCityMap.set(key, {
        name: cityName,
        earliestCheckIn: checkIn,
        latitude: hasCoords ? hotel.latitude : null,
        longitude: hasCoords ? hotel.longitude : null,
      });
    } else {
      if (checkIn < existing.earliestCheckIn) {
        existing.earliestCheckIn = checkIn;
      }
      if (hasCoords && (hotel.isSelected || existing.latitude === null)) {
        existing.latitude = hotel.latitude;
        existing.longitude = hotel.longitude;
      }
    }
  }

  if (hotelCityMap.size >= 2) {
    return Array.from(hotelCityMap.values())
      .sort((a, b) => a.earliestCheckIn.localeCompare(b.earliestCheckIn))
      .map(({ name, latitude, longitude }) => ({ name, latitude, longitude }));
  }

  // 2. Otherwise split composite destination strings ("Montevidéu e Punta del Este", "Lisboa & Sintra")
  const splitParts = splitCompositeDestinations(trip.destination);
  return splitParts.map((part) => {
    const key = normalizeCityKey(part);
    const matchedCoords = extractCityCoordsFromHotels(trip.hotelOptions, key);
    if (
      matchedCoords.latitude !== null &&
      matchedCoords.longitude !== null
    ) {
      return { name: part, ...matchedCoords };
    }
    // Single-destination trip: use selected/any hotel coords even if hotel city text differs slightly
    if (splitParts.length === 1) {
      const selected = trip.hotelOptions.find(
        (h) =>
          h.isSelected &&
          h.latitude !== null &&
          h.longitude !== null &&
          Number.isFinite(h.latitude) &&
          Number.isFinite(h.longitude)
      );
      const any = trip.hotelOptions.find(
        (h) =>
          h.latitude !== null &&
          h.longitude !== null &&
          Number.isFinite(h.latitude) &&
          Number.isFinite(h.longitude)
      );
      return {
        name: part,
        latitude: selected?.latitude ?? any?.latitude ?? null,
        longitude: selected?.longitude ?? any?.longitude ?? null,
      };
    }
    return { name: part, latitude: null, longitude: null };
  });
}

/**
 * Selects up to `maxTargets` unique trip destinations prioritized by proximity to `todayIso`:
 * 1) Ongoing trips (startDate <= today <= endDate)
 * 2) Upcoming trips (startDate > today, nearest startDate first)
 * 3) Recently completed/past trips (most recent endDate first)
 * Automatically extracts individual cities from multi-city stays and composite destinations.
 */
export function selectWeatherTargetsFromTrips(
  trips: readonly TripWeatherSourceCandidate[],
  maxTargets = 4,
  todayIso = new Date().toISOString().slice(0, 10)
): WeatherLocationTarget[] {
  if (trips.length === 0) return [];

  const upcomingOrActive = trips
    .filter((t) => t.status !== "completed" && t.endDate >= todayIso)
    .sort((a, b) => {
      const aOngoing = a.startDate <= todayIso ? 0 : 1;
      const bOngoing = b.startDate <= todayIso ? 0 : 1;
      if (aOngoing !== bOngoing) return aOngoing - bOngoing;
      return a.startDate.localeCompare(b.startDate);
    });

  const pastOrCompleted = trips
    .filter((t) => t.status === "completed" || t.endDate < todayIso)
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  const ordered = [...upcomingOrActive, ...pastOrCompleted];
  const seen = new Set<string>();
  const targets: WeatherLocationTarget[] = [];

  for (const trip of ordered) {
    const country = trip.country.trim();
    const cities = extractCitiesForTrip(trip);

    for (const city of cities) {
      const key = normalizeCityKey(city.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      targets.push({
        id: `trip-${trip.id}-${key.replace(/[^a-z0-9]+/g, "-")}`,
        name: city.name,
        country,
        latitude: city.latitude,
        longitude: city.longitude,
        kind: "trip",
        tripId: trip.id,
      });

      if (targets.length >= maxTargets) return targets;
    }
  }

  return targets;
}

/**
 * Fills any remaining slots up to `maxSlots` with featured world cities,
 * avoiding duplicates with destinations already covered by the user's trips.
 */
export function backfillWorldWeatherTargets(
  tripTargets: readonly WeatherLocationTarget[],
  maxSlots = 4
): WeatherLocationTarget[] {
  const result = tripTargets.slice(0, maxSlots);
  if (result.length >= maxSlots) return result;

  const seen = new Set(result.map((t) => normalizeCityKey(t.name)));
  for (const worldCity of FEATURED_WORLD_CITIES) {
    const key = normalizeCityKey(worldCity.name);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(worldCity);
    if (result.length >= maxSlots) break;
  }

  return result;
}

export function backfillWorldWeatherSpots(
  spots: readonly LiveWeatherSpot[],
  worldFallbackSpots: readonly LiveWeatherSpot[],
  maxSlots = 4
): LiveWeatherSpot[] {
  const result = spots.slice(0, maxSlots);
  if (result.length >= maxSlots) return result;

  const seen = new Set(result.map((s) => normalizeCityKey(s.name)));
  for (const candidate of worldFallbackSpots) {
    const key = normalizeCityKey(candidate.name);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(candidate);
    if (result.length >= maxSlots) break;
  }

  return result;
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
