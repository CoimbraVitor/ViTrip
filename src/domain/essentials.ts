import { findAirportByCode } from "./airports";
import {
  aggregateCountryEssentials,
  type CountryEssentialInfo,
} from "./country-essentials";
import type { TripWeatherSnapshot } from "./travel-pulse";
import {
  buildGoogleMapsUrl,
  computeLegNights,
  groupHotelsByStay,
  inferHotelCity,
  type FlightSegment,
  type HotelOption,
  type TripLeg,
} from "./trip";

export type PackingCategory = "documents" | "clothes" | "electronics" | "other";

export const PACKING_CATEGORY_LABELS: Record<PackingCategory, string> = {
  documents: "Documentos",
  clothes: "Roupas",
  electronics: "Eletrônicos",
  other: "Outros",
};

export interface PackingItem {
  id: string;
  tripId: string;
  label: string;
  category: PackingCategory;
  packed: boolean;
  createdAt: string;
}

export type PackingFilter = "all" | "remaining" | PackingCategory;

export interface PackingItemLike {
  label: string;
  category: PackingCategory;
}

export interface CreatePackingItemInput {
  tripId: string;
  label: string;
  category: PackingCategory;
  packed?: boolean;
}

export interface UpdatePackingItemInput {
  label: string;
  category: PackingCategory;
}

export interface PackingSourceTripSummary {
  tripId: string;
  title: string;
  destination: string;
  startDate: string;
  itemCount: number;
}

export interface MergeCopiedPackingResult {
  itemsToAdd: PackingSuggestionDraft[];
  skippedCount: number;
}

export type ReservationStatus = "pending" | "reserved";

export interface TripReservation {
  id: string;
  tripId: string;
  title: string;
  subtitle: string | null;
  url: string | null;
  status: ReservationStatus;
  createdAt: string;
}

export interface CreateReservationInput {
  tripId: string;
  title: string;
  subtitle?: string | null;
  url?: string | null;
  status?: ReservationStatus;
}

export interface UpdateReservationInput {
  title: string;
  subtitle?: string | null;
  url?: string | null;
}

export interface RouteCoords {
  latitude: number;
  longitude: number;
}

export type RouteDistanceSource = "osrm" | "geodesic" | "none";

export interface TripRouteSegment {
  id: string;
  kind: "intercity" | "airport_transfer";
  fromLabel: string;
  toLabel: string;
  fromQuery: string;
  toQuery: string;
  fromCoords: RouteCoords | null;
  toCoords: RouteCoords | null;
  googleMapsUrl: string;
  rome2RioUrl: string;
  distanceKm: number | null;
  durationMinutes: number | null;
  distanceSource: RouteDistanceSource;
  subtitle: string | null;
}

export interface LoadedTripEssentials {
  packingItems: PackingItem[];
  reservations: TripReservation[];
  noticesReadAt: string | null;
  persistenceAvailable: boolean;
}

export interface EssentialsRepository {
  loadTripEssentials(
    userId: string,
    tripId: string
  ): Promise<LoadedTripEssentials>;
  createPackingItem(
    userId: string,
    input: CreatePackingItemInput
  ): Promise<{ item: PackingItem; persisted: boolean }>;
  createPackingItemsBatch(
    userId: string,
    inputs: CreatePackingItemInput[]
  ): Promise<{ items: PackingItem[]; persisted: boolean }>;
  togglePackingItem(
    userId: string,
    itemId: string,
    packed: boolean
  ): Promise<{ persisted: boolean }>;
  updatePackingItem(
    userId: string,
    itemId: string,
    input: UpdatePackingItemInput
  ): Promise<{ item: PackingItem | null; persisted: boolean }>;
  removePackingItem(
    userId: string,
    itemId: string
  ): Promise<{ persisted: boolean }>;
  listOtherTripsWithPackingLists(
    userId: string,
    excludeTripId: string
  ): Promise<{ trips: PackingSourceTripSummary[]; persistenceAvailable: boolean }>;
  copyPackingItemsFromTrip(
    userId: string,
    sourceTripId: string,
    targetTripId: string
  ): Promise<{
    items: PackingItem[];
    addedCount: number;
    skippedCount: number;
    persisted: boolean;
  }>;
  createReservation(
    userId: string,
    input: CreateReservationInput
  ): Promise<{ reservation: TripReservation; persisted: boolean }>;
  createReservationsBatch(
    userId: string,
    inputs: CreateReservationInput[]
  ): Promise<{ reservations: TripReservation[]; persisted: boolean }>;
  updateReservation(
    userId: string,
    reservationId: string,
    input: UpdateReservationInput
  ): Promise<{ reservation: TripReservation | null; persisted: boolean }>;
  updateReservationStatus(
    userId: string,
    reservationId: string,
    status: ReservationStatus
  ): Promise<{ persisted: boolean }>;
  removeReservation(
    userId: string,
    reservationId: string
  ): Promise<{ persisted: boolean }>;
  markNoticesRead(
    userId: string,
    tripId: string,
    readAtIso: string
  ): Promise<{ persisted: boolean }>;
}

export interface PackingSuggestionDraft {
  label: string;
  category: PackingCategory;
}

export interface ReservationSuggestionDraft {
  title: string;
  subtitle: string;
  url: string | null;
}

export interface EssentialsDayLike {
  dayNumber: number;
  title: string;
  attractions: ReadonlyArray<{
    name: string;
    description?: string;
    bestTimeToVisit?: string;
    diningOptions?: ReadonlyArray<{
      name: string;
      category: string;
      specialty?: string;
    }>;
  }>;
}

function foldMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizePackingLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Filters packing list items by "all", "remaining" (unpacked only), or category.
 */
export function filterPackingItems(
  items: readonly PackingItem[],
  filter: PackingFilter
): PackingItem[] {
  if (filter === "all") return [...items];
  if (filter === "remaining") return items.filter((item) => !item.packed);
  return items.filter((item) => item.category === filter);
}

/**
 * Pure helper to merge packing items copied from another trip without duplicating
 * labels (normalizing accents, casing, and repeated whitespace).
 */
export function mergeCopiedPackingItems(
  existingItems: readonly PackingItemLike[],
  sourceItems: readonly PackingItemLike[]
): MergeCopiedPackingResult {
  const seen = new Set<string>();
  for (const item of existingItems) {
    const key = normalizePackingLabel(item.label);
    if (key) seen.add(key);
  }

  const itemsToAdd: PackingSuggestionDraft[] = [];
  let skippedCount = 0;

  for (const item of sourceItems) {
    const trimmedLabel = item.label.trim();
    const key = normalizePackingLabel(trimmedLabel);
    if (!key) continue;

    if (seen.has(key)) {
      skippedCount += 1;
      continue;
    }

    seen.add(key);
    itemsToAdd.push({
      label: trimmedLabel,
      category: item.category,
    });
  }

  return { itemsToAdd, skippedCount };
}

function hasValidCoords(
  lat: number | null | undefined,
  lng: number | null | undefined
): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Deterministic packing list generator (0% AI) combining verified country rules,
 * real Open-Meteo weather forecast, and trip duration.
 */
export function buildInitialPackingSuggestions(params: {
  countries: readonly CountryEssentialInfo[];
  weather: TripWeatherSnapshot | null;
  startDate: string;
  endDate: string;
  hasInsurance?: boolean;
}): PackingSuggestionDraft[] {
  const agg = aggregateCountryEssentials(params.countries);
  const items: PackingSuggestionDraft[] = [];
  const seen = new Set<string>();

  const add = (label: string, category: PackingCategory) => {
    const key = foldMatch(label);
    if (!key || seen.has(key)) return;
    seen.add(key);
    items.push({ label, category });
  };

  // 1. Documents
  if (agg.allowsMercosulRgOnly) {
    add(
      "RG físico (menos de 10 anos) ou passaporte válido",
      "documents"
    );
  } else if (agg.requiresPassport) {
    add("Passaporte válido", "documents");
  } else if (agg.hasBrazilianPlugOnly) {
    add("Documento oficial com foto (RG ou CNH)", "documents");
  } else {
    add("Documento de viagem (passaporte ou RG físico)", "documents");
  }

  if (agg.requiresVisaOrEta) {
    add("Visto ou autorização eletrônica (ETA/eTA) impressa e no celular", "documents");
  }

  if (agg.requiresSchengenInsurance) {
    add("Apólice do seguro viagem (mínimo EUR 30.000) em PDF e impressa", "documents");
  } else if (!agg.hasBrazilianPlugOnly || params.hasInsurance) {
    add("Comprovante do seguro viagem e reservas de hospedagem", "documents");
  }

  if (!agg.hasBrazilianPlugOnly) {
    add("Cartão internacional desbloqueado para o exterior", "documents");
  }

  // 2. Electronics
  if (agg.needsAdapter) {
    const nonBrPlugs = agg.plugTypes.filter((p) => p !== "N");
    const plugLabel =
      nonBrPlugs.length > 0 ? nonBrPlugs.join("/") : agg.plugTypes.join("/");
    add(`Adaptador de tomada (padrão ${plugLabel})`, "electronics");
  }
  add("Carregador portátil (power bank) na bagagem de mão", "electronics");
  add("Carregador e cabos do celular", "electronics");

  // 3. Clothes (duration + Open-Meteo weather)
  const nights = computeLegNights(params.startDate, params.endDate);
  const totalDays = nights !== null ? Math.min(Math.max(nights + 1, 1), 30) : null;
  if (totalDays !== null) {
    add(
      `Mudas de roupa para ${totalDays} ${totalDays === 1 ? "dia" : "dias"}`,
      "clothes"
    );
  } else {
    add("Roupas confortáveis para o ritmo do roteiro", "clothes");
  }
  add("Calçado confortável já amaciado para caminhada", "clothes");

  const forecast = params.weather?.dailyForecast ?? [];
  if (forecast.length > 0) {
    const minTemp = Math.min(...forecast.map((d) => d.tempMin));
    const maxTemp = Math.max(...forecast.map((d) => d.tempMax));
    const hasRain = forecast.some((d) => d.rainProb >= 40 || d.rainMm >= 2);

    if (hasRain) {
      add("Guarda-chuva compacto ou capa de chuva", "clothes");
    }
    if (minTemp <= 14) {
      add("Casaco quente e camada térmica", "clothes");
    } else if (minTemp <= 19) {
      add("Corta-vento ou casaco leve para o fim do dia", "clothes");
    }
    if (maxTemp >= 26) {
      add("Protetor solar, óculos de sol e roupas leves", "clothes");
    }
  } else {
    add("Corta-vento leve para mudanças de tempo", "clothes");
  }

  // 4. Other
  add("Remédios de uso contínuo e kit básico na bagagem de mão", "other");
  add("Necessaire com frascos até 100 ml para bagagem de mão", "other");

  return items;
}

const RESERVATION_CUE_RE =
  /\b(reserv\w*|bilhete\w*\s+online|ingresso\w*|hor[aá]rio\s+marcado|agendad\w*|antecipad\w*|pr[eé]-comprad\w*|slot\w*|esgot\w*|fila)\b/i;

/**
 * Deterministically extracts high-demand attractions and must-try / fine-dining restaurants
 * from the itinerary as initial "Reservar antes" suggestions (0% AI).
 */
export function buildInitialReservationSuggestions(params: {
  days: readonly EssentialsDayLike[];
  destination?: string;
  country?: string;
  maxItems?: number;
}): ReservationSuggestionDraft[] {
  const maxItems = params.maxItems ?? 6;
  const results: ReservationSuggestionDraft[] = [];
  const seen = new Set<string>();

  const push = (
    title: string,
    subtitle: string,
    queryName: string
  ) => {
    if (results.length >= maxItems) return;
    const key = foldMatch(title);
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push({
      title,
      subtitle,
      url: buildGoogleMapsUrl({
        query: queryName,
        city: params.destination,
        country: params.country,
      }),
    });
  };

  // Pass 1: Attractions explicitly mentioning reservation / online tickets / timed slots
  for (const day of params.days) {
    for (const attr of day.attractions) {
      const text = `${attr.description ?? ""} ${attr.bestTimeToVisit ?? ""}`;
      if (RESERVATION_CUE_RE.test(text)) {
        push(
          attr.name,
          `Dia ${day.dayNumber} · Conferir ingresso ou horário marcado`,
          attr.name
        );
      }
    }
  }

  // Pass 2: Fine dining restaurants (almost always require reservation)
  for (const day of params.days) {
    for (const attr of day.attractions) {
      for (const dining of attr.diningOptions ?? []) {
        if (dining.category === "fine_dining") {
          push(
            dining.name,
            `Restaurante especial · Dia ${day.dayNumber}`,
            dining.name
          );
        }
      }
    }
  }

  // Pass 3: Must-try restaurants
  for (const day of params.days) {
    for (const attr of day.attractions) {
      for (const dining of attr.diningOptions ?? []) {
        if (dining.category === "must_try") {
          push(
            dining.name,
            `Restaurante indispensável · Dia ${day.dayNumber}`,
            dining.name
          );
        }
      }
    }
  }

  return results;
}

export function buildGoogleMapsDirectionsUrl(
  origin: string,
  destination: string
): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", origin.trim());
  url.searchParams.set("destination", destination.trim());
  return url.toString();
}

export function buildRome2RioUrl(origin: string, destination: string): string {
  const cleanOrigin = origin.trim();
  const cleanDest = destination.trim();
  return `https://www.rome2rio.com/s/${encodeURIComponent(cleanOrigin)}/${encodeURIComponent(cleanDest)}`;
}

function findHotelCoordsForCity(
  hotels: readonly HotelOption[],
  cityName: string
): RouteCoords | null {
  const targetKey = foldMatch(cityName);
  if (!targetKey) return null;
  const matching = hotels.filter((h) => {
    const inferred = foldMatch(inferHotelCity(h));
    return (
      inferred === targetKey ||
      inferred.includes(targetKey) ||
      targetKey.includes(inferred)
    );
  });
  const selected = matching.find(
    (h) => h.isSelected && hasValidCoords(h.latitude, h.longitude)
  );
  const fallback = matching.find((h) => hasValidCoords(h.latitude, h.longitude));
  const hit = selected ?? fallback;
  if (!hit || !hasValidCoords(hit.latitude, hit.longitude)) return null;
  return { latitude: hit.latitude, longitude: hit.longitude! };
}

/**
 * Builds 100% real travel route pairs from tripLegs, multi-city hotels, and registered flights.
 * Never invents cities, legs, companies, or ticket prices.
 * Returns an empty array when there are neither multiple cities nor flights.
 */
export function buildTripRouteSegments(params: {
  tripLegs?: readonly TripLeg[] | null;
  hotelOptions?: readonly HotelOption[] | null;
  flights?: readonly FlightSegment[] | null;
  country?: string | null;
  destination?: string | null;
}): TripRouteSegment[] {
  const segments: TripRouteSegment[] = [];
  const hotels: HotelOption[] = params.hotelOptions
    ? [...params.hotelOptions]
    : [];
  const flights = params.flights ?? [];
  const legs = params.tripLegs ?? [];
  const fallbackCountry = (params.country ?? "").trim();

  // 1. Airport arrival transfer from outbound flight (only when real flight exists)
  const outboundFlight =
    flights.find((f) => f.direction === "outbound") ?? flights[0] ?? null;

  if (outboundFlight && outboundFlight.arrivalAirport.trim().length >= 3) {
    const iata = outboundFlight.arrivalAirport.trim().toUpperCase();
    const airportInfo = findAirportByCode(iata);
    const airportLabel = airportInfo
      ? `Aeroporto ${airportInfo.name} (${iata})`
      : `Aeroporto ${iata}`;
    const airportQuery = airportInfo
      ? `${airportInfo.name} Airport, ${airportInfo.city}, ${airportInfo.country}`
      : `${iata} Airport`;

    const stayGroups = groupHotelsByStay(hotels);
    const firstHotel =
      stayGroups[0]?.selectedHotel ??
      stayGroups[0]?.options[0] ??
      hotels.find((h) => h.isSelected) ??
      hotels[0] ??
      null;

    const firstLeg = legs[0] ?? null;
    const targetCity =
      firstLeg?.city ||
      (firstHotel ? inferHotelCity(firstHotel) : "") ||
      airportInfo?.city ||
      (params.destination ?? "").trim();

    if (firstHotel) {
      const hotelCity = inferHotelCity(firstHotel) || targetCity;
      const toLabel = hotelCity
        ? `${firstHotel.hotelName} (${hotelCity})`
        : firstHotel.hotelName;
      const toQuery = [
        firstHotel.address || firstHotel.hotelName,
        hotelCity,
        firstLeg?.country || airportInfo?.country || fallbackCountry,
      ]
        .filter(Boolean)
        .join(", ");

      segments.push({
        id: `airport-in-${iata}`,
        kind: "airport_transfer",
        fromLabel: airportLabel,
        toLabel,
        fromQuery: airportQuery,
        toQuery,
        fromCoords: null,
        toCoords: hasValidCoords(firstHotel.latitude, firstHotel.longitude)
          ? { latitude: firstHotel.latitude, longitude: firstHotel.longitude! }
          : null,
        googleMapsUrl: buildGoogleMapsDirectionsUrl(airportQuery, toQuery),
        rome2RioUrl: buildRome2RioUrl(airportQuery, hotelCity || firstHotel.hotelName),
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle: outboundFlight.flightNumber
          ? `Chegada do voo ${outboundFlight.airline} ${outboundFlight.flightNumber}`.trim()
          : `Deslocamento do aeroporto ${iata} até a hospedagem`,
      });
    } else if (targetCity) {
      const toCountry = firstLeg?.country || airportInfo?.country || fallbackCountry;
      const toQuery = [targetCity, toCountry].filter(Boolean).join(", ");
      segments.push({
        id: `airport-in-${iata}`,
        kind: "airport_transfer",
        fromLabel: airportLabel,
        toLabel: targetCity,
        fromQuery: airportQuery,
        toQuery,
        fromCoords: null,
        toCoords:
          firstLeg && hasValidCoords(firstLeg.latitude, firstLeg.longitude)
            ? { latitude: firstLeg.latitude, longitude: firstLeg.longitude! }
            : null,
        googleMapsUrl: buildGoogleMapsDirectionsUrl(airportQuery, toQuery),
        rome2RioUrl: buildRome2RioUrl(airportQuery, toQuery),
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle: outboundFlight.flightNumber
          ? `Chegada do voo ${outboundFlight.airline} ${outboundFlight.flightNumber}`.trim()
          : `Deslocamento do aeroporto ${iata} ao centro`,
      });
    }
  }

  // 2. Intercity legs from tripLegs (preferred when 2+ cities exist)
  if (legs.length >= 2) {
    for (let i = 0; i < legs.length - 1; i += 1) {
      const current = legs[i];
      const next = legs[i + 1];
      if (!current.city.trim() || !next.city.trim()) continue;
      if (foldMatch(current.city) === foldMatch(next.city)) continue;

      const fromQuery = [current.city, current.country || fallbackCountry]
        .filter(Boolean)
        .join(", ");
      const toQuery = [next.city, next.country || fallbackCountry]
        .filter(Boolean)
        .join(", ");

      const fromCoords: RouteCoords | null = hasValidCoords(
        current.latitude,
        current.longitude
      )
        ? { latitude: current.latitude, longitude: current.longitude! }
        : findHotelCoordsForCity(hotels, current.city);

      const toCoords: RouteCoords | null = hasValidCoords(
        next.latitude,
        next.longitude
      )
        ? { latitude: next.latitude, longitude: next.longitude! }
        : findHotelCoordsForCity(hotels, next.city);

      segments.push({
        id: `leg-${i}-${foldMatch(current.city)}-${foldMatch(next.city)}`,
        kind: "intercity",
        fromLabel: current.city.trim(),
        toLabel: next.city.trim(),
        fromQuery,
        toQuery,
        fromCoords,
        toCoords,
        googleMapsUrl: buildGoogleMapsDirectionsUrl(fromQuery, toQuery),
        rome2RioUrl: buildRome2RioUrl(fromQuery, toQuery),
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle:
          current.endDate && next.startDate
            ? current.endDate === next.startDate
              ? `Troca de cidade em ${current.endDate.split("-").reverse().slice(0, 2).join("/")}`
              : `Saída ${current.endDate.split("-").reverse().slice(0, 2).join("/")} · Chegada ${next.startDate.split("-").reverse().slice(0, 2).join("/")}`
            : null,
      });
    }
    return segments;
  }

  // 3. Intercity pairs from distinct stay cities in hotelOptions (e.g., Lisboa -> Sintra)
  const stayGroups = groupHotelsByStay(hotels).filter((g) => g.city.trim().length > 0);
  if (stayGroups.length >= 2) {
    for (let i = 0; i < stayGroups.length - 1; i += 1) {
      const curr = stayGroups[i];
      const next = stayGroups[i + 1];
      if (foldMatch(curr.city) === foldMatch(next.city)) continue;

      const currHotel = curr.selectedHotel ?? curr.options[0] ?? null;
      const nextHotel = next.selectedHotel ?? next.options[0] ?? null;

      const fromQuery = [curr.city, fallbackCountry].filter(Boolean).join(", ");
      const toQuery = [next.city, fallbackCountry].filter(Boolean).join(", ");

      const fromCoords =
        currHotel && hasValidCoords(currHotel.latitude, currHotel.longitude)
          ? { latitude: currHotel.latitude, longitude: currHotel.longitude! }
          : null;
      const toCoords =
        nextHotel && hasValidCoords(nextHotel.latitude, nextHotel.longitude)
          ? { latitude: nextHotel.latitude, longitude: nextHotel.longitude! }
          : null;

      segments.push({
        id: `stay-${i}-${foldMatch(curr.city)}-${foldMatch(next.city)}`,
        kind: "intercity",
        fromLabel: curr.city.trim(),
        toLabel: next.city.trim(),
        fromQuery,
        toQuery,
        fromCoords,
        toCoords,
        googleMapsUrl: buildGoogleMapsDirectionsUrl(fromQuery, toQuery),
        rome2RioUrl: buildRome2RioUrl(fromQuery, toQuery),
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle: curr.checkOut
          ? `Mudança de hospedagem em ${curr.checkOut.split("-").reverse().slice(0, 2).join("/")}`
          : "Trecho entre hospedagens",
      });
    }
  }

  return segments;
}

/**
 * Extracts a concise, factual weather notice from Open-Meteo data when relevant.
 */
export function buildWeatherNoticeSummary(
  weather: TripWeatherSnapshot | null
): string | null {
  if (!weather) return null;
  const days = weather.dailyForecast;
  if (days.length === 0) {
    return weather.summaryText ? weather.summaryText.trim() : null;
  }

  const minTemp = Math.round(Math.min(...days.map((d) => d.tempMin)));
  const maxTemp = Math.round(Math.max(...days.map((d) => d.tempMax)));
  const rainyDays = days.filter((d) => d.rainProb >= 45 || d.rainMm >= 2);

  const notes: string[] = [`Temperaturas previstas entre ${minTemp}°C e ${maxTemp}°C.`];
  if (rainyDays.length > 0) {
    notes.push(
      `Previsão de chuva em ${rainyDays.length} ${rainyDays.length === 1 ? "dia" : "dias"} (separe capa ou guarda-chuva).`
    );
  }
  if (minTemp <= 12) {
    notes.push("Mínimas baixas: inclua casaco reforçado na mala.");
  } else if (maxTemp >= 32) {
    notes.push("Calor forte nas máximas: hidratação e proteção solar.");
  }

  return notes.join(" ");
}

export function formatRouteDistanceKm(km: number | null): string | null {
  if (km === null || !Number.isFinite(km) || km <= 0) return null;
  if (km >= 100) {
    return `${Math.round(km)} km`;
  }
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function formatRouteDuration(minutes: number | null): string | null {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return null;
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `~${rounded} min`;
  }
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `~${h}h` : `~${h}h${String(m).padStart(2, "0")}`;
}
