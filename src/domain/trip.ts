export type TripStatus = "planning" | "confirmed" | "completed";
export type FlightDirection = "outbound" | "return" | "connection";

export interface HotelOption {
  id: string;
  tripId: string;
  optionLabel: string;
  hotelName: string;
  city?: string;
  stayGroup?: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string | null;
  checkOut: string | null;
  priceTotal: number | null;
  currency: string;
  mealPlan: string;
  notes: string;
  isSelected: boolean;
}

export interface HotelStayGroup {
  key: string;
  label: string;
  city: string;
  checkIn: string | null;
  checkOut: string | null;
  options: HotelOption[];
  selectedHotel: HotelOption | null;
}

export interface FlightSegment {
  id: string;
  tripId: string;
  direction: FlightDirection;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  baggageAllowance: string;
  bookingReference: string;
}

export interface Trip {
  id: string;
  userId: string;
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
  createdAt: string;
}

export interface TripWithDetails extends Trip {
  hotelOptions: HotelOption[];
  flights: FlightSegment[];
}

export interface CreateTripInput {
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
}

export interface UpdateTripWalletInput {
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
}

export interface CreateHotelOptionInput {
  tripId: string;
  optionLabel: string;
  hotelName: string;
  city?: string;
  stayGroup?: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string | null;
  checkOut: string | null;
  priceTotal: number | null;
  currency: string;
  mealPlan: string;
  notes: string;
  isSelected: boolean;
}

export interface UpdateHotelOptionInput {
  hotelName: string;
  city?: string;
  stayGroup?: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string | null;
  checkOut: string | null;
  mealPlan: string;
  notes: string;
}

export interface CreateFlightInput {
  tripId: string;
  direction: FlightDirection;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  baggageAllowance: string;
  bookingReference: string;
}

export interface TripRepository {
  listByUser(userId: string): Promise<TripWithDetails[]>;
  getById(userId: string, tripId: string): Promise<TripWithDetails | null>;
  create(userId: string, input: CreateTripInput): Promise<Trip>;
  update(userId: string, tripId: string, input: UpdateTripWalletInput): Promise<Trip>;
  remove(userId: string, tripId: string): Promise<void>;
  addHotelOption(userId: string, input: CreateHotelOptionInput): Promise<HotelOption>;
  updateHotelOption?(
    userId: string,
    optionId: string,
    input: UpdateHotelOptionInput
  ): Promise<HotelOption>;
  selectHotelOption(userId: string, tripId: string, optionId: string): Promise<void>;
  removeHotelOption(userId: string, optionId: string): Promise<void>;
  addFlight(userId: string, input: CreateFlightInput): Promise<FlightSegment>;
  removeFlight(userId: string, flightId: string): Promise<void>;
}

export const OFFLINE_WALLET_STORAGE_KEY = "vitrip:offline-wallet:v1";

function foldForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyGroup(value: string): string {
  return foldForMatch(value).replace(/\s+/g, "-").slice(0, 64);
}

/**
 * Infers a clean city name from a hotel record (explicit city first, then address heuristics).
 */
export function inferHotelCity(hotel: {
  city?: string;
  address?: string;
}): string {
  const explicit = (hotel.city ?? "").trim();
  if (explicit) return explicit;

  const addr = (hotel.address ?? "").trim();
  if (!addr) return "";

  const segments = addr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    // Prefer the penultimate segment if the last looks like a country, otherwise the last segment
    // Strip postal codes (e.g. "1200-204 Lisboa" -> "Lisboa")
    const candidates = segments.slice(-2);
    const cleanedLast = candidates[candidates.length - 1]
      .replace(/^\d[\d\s-]*\s+/, "")
      .trim();
    const cleanedPrev =
      candidates.length === 2
        ? candidates[0].replace(/^\d[\d\s-]*\s+/, "").trim()
        : "";

    const commonCountries = new Set([
      "brasil",
      "brazil",
      "portugal",
      "uruguai",
      "uruguay",
      "argentina",
      "chile",
      "espanha",
      "spain",
      "italia",
      "italy",
      "franca",
      "france",
      "estados unidos",
      "united states",
      "reino unido",
      "united kingdom",
      "alemanha",
      "germany",
      "japao",
      "japan",
      "suica",
      "switzerland",
      "mexico",
      "peru",
      "colombia",
    ]);

    if (commonCountries.has(foldForMatch(cleanedLast)) && cleanedPrev && !/^\d+$/.test(cleanedPrev)) {
      return cleanedPrev;
    }
    if (cleanedLast && !/^\d+$/.test(cleanedLast)) {
      return cleanedLast;
    }
  }

  return "";
}

/**
 * Computes a deterministic stay-group key & readable label for a hotel option.
 * Groups by explicit stayGroup, then city, then check-in/check-out date range.
 */
export function computeHotelStayGroup(hotel: {
  city?: string;
  stayGroup?: string;
  address?: string;
  checkIn?: string | null;
  checkOut?: string | null;
}): { key: string; label: string; city: string } {
  const city = inferHotelCity(hotel);
  const explicitGroup = (hotel.stayGroup ?? "").trim();

  if (explicitGroup) {
    const label = city || explicitGroup;
    return { key: slugifyGroup(explicitGroup), label, city };
  }

  if (city) {
    return { key: slugifyGroup(city), label: city, city };
  }

  if (hotel.checkIn && hotel.checkOut) {
    return {
      key: `${hotel.checkIn}_${hotel.checkOut}`,
      label: formatTripDateRange(hotel.checkIn, hotel.checkOut),
      city: "",
    };
  }

  return { key: "", label: "Hospedagem", city: "" };
}

/**
 * Groups hotel options automatically by city / stay period for multi-destination trips.
 * When all hotels belong to a single destination/period, returns a single group.
 */
export function groupHotelsByStay(options: HotelOption[]): HotelStayGroup[] {
  if (options.length === 0) return [];

  const buckets = new Map<
    string,
    {
      key: string;
      label: string;
      city: string;
      checkIn: string | null;
      checkOut: string | null;
      options: HotelOption[];
    }
  >();

  for (const opt of options) {
    const info = computeHotelStayGroup(opt);
    const existing = buckets.get(info.key);
    if (existing) {
      existing.options.push(opt);
      if (!existing.city && info.city) existing.city = info.city;
      if (opt.checkIn && (!existing.checkIn || opt.checkIn < existing.checkIn)) {
        existing.checkIn = opt.checkIn;
      }
      if (opt.checkOut && (!existing.checkOut || opt.checkOut > existing.checkOut)) {
        existing.checkOut = opt.checkOut;
      }
    } else {
      buckets.set(info.key, {
        key: info.key,
        label: info.label,
        city: info.city,
        checkIn: opt.checkIn,
        checkOut: opt.checkOut,
        options: [opt],
      });
    }
  }

  return Array.from(buckets.values())
    .map((group) => ({
      ...group,
      selectedHotel: group.options.find((o) => o.isSelected) ?? null,
    }))
    .sort((a, b) => {
      if (a.checkIn && b.checkIn && a.checkIn !== b.checkIn) {
        return a.checkIn.localeCompare(b.checkIn);
      }
      return a.label.localeCompare(b.label);
    });
}

export function getSelectedHotels(options: HotelOption[]): HotelOption[] {
  return options
    .filter((opt) => opt.isSelected)
    .sort((a, b) => {
      if (a.checkIn && b.checkIn && a.checkIn !== b.checkIn) {
        return a.checkIn.localeCompare(b.checkIn);
      }
      return a.optionLabel.localeCompare(b.optionLabel);
    });
}

export function getSelectedHotel(options: HotelOption[]): HotelOption | null {
  return getSelectedHotels(options)[0] ?? null;
}

/**
 * Selects the matching primary hotel for a specific itinerary day (by date range first, then city name in title/summary).
 */
export function getSelectedHotelForDay(
  options: HotelOption[],
  day: { date?: string | null; title?: string; summary?: string } | null
): HotelOption | null {
  const selected = getSelectedHotels(options);
  if (selected.length === 0) return null;
  if (selected.length === 1 || !day) return selected[0];

  if (day.date) {
    // Prefer a hotel where day.date is strictly before checkOut (the night you stay there)
    const activeNight = selected.find(
      (h) => h.checkIn && h.checkOut && day.date! >= h.checkIn && day.date! < h.checkOut
    );
    if (activeNight) return activeNight;

    // Fallback to checkout day match
    const checkoutMatch = selected.find(
      (h) => h.checkIn && h.checkOut && day.date! >= h.checkIn && day.date! <= h.checkOut
    );
    if (checkoutMatch) return checkoutMatch;
  }

  const dayText = foldForMatch(`${day.title ?? ""} ${day.summary ?? ""}`);
  if (dayText) {
    const cityMatch = selected.find((h) => {
      const city = foldForMatch(inferHotelCity(h));
      return city.length >= 3 && dayText.includes(city);
    });
    if (cityMatch) return cityMatch;
  }

  return selected[0];
}

function toValidHotelMapPoint(selected: HotelOption | null): {
  name: string;
  optionLabel: string;
  address: string;
  latitude: number;
  longitude: number;
} | null {
  if (
    !selected ||
    selected.latitude === null ||
    selected.longitude === null ||
    !Number.isFinite(selected.latitude) ||
    !Number.isFinite(selected.longitude) ||
    (selected.latitude === 0 && selected.longitude === 0)
  ) {
    return null;
  }
  return {
    name: selected.hotelName,
    optionLabel: selected.optionLabel,
    address: selected.address,
    latitude: selected.latitude,
    longitude: selected.longitude,
  };
}

export function getSelectedHotelMapPoint(options: HotelOption[]) {
  return toValidHotelMapPoint(getSelectedHotel(options));
}

export function getSelectedHotelMapPointForDay(
  options: HotelOption[],
  day: { date?: string | null; title?: string; summary?: string } | null
) {
  return toValidHotelMapPoint(getSelectedHotelForDay(options, day));
}

/**
 * Switches hotel selection exclusively within the target option's stay group,
 * preserving selected hotels in other cities/stays on multi-destination trips.
 */
export function selectHotelOptionInList(
  options: HotelOption[],
  optionId: string
): HotelOption[] {
  const target = options.find((opt) => opt.id === optionId);
  if (!target) return options;
  const targetGroupKey = computeHotelStayGroup(target).key;

  return options.map((opt) => {
    const sameGroup = computeHotelStayGroup(opt).key === targetGroupKey;
    if (!sameGroup) return opt;
    return {
      ...opt,
      isSelected: opt.id === optionId,
    };
  });
}

export interface ExtractedHotelGroup<T> {
  key: string;
  label: string;
  items: Array<{ index: number; hotel: T }>;
}

/**
 * Groups hotels extracted from an agency PDF by city/stay so the traveler picks
 * a single hotel per stay right during import (instead of saving multiple quote options).
 */
export function groupExtractedHotelsForSelection<
  T extends {
    hotelName: string;
    city?: string;
    address?: string;
    checkIn?: string | null;
    checkOut?: string | null;
  },
>(hotels: T[]): ExtractedHotelGroup<T>[] {
  const buckets = new Map<string, ExtractedHotelGroup<T>>();
  hotels.forEach((hotel, index) => {
    const stay = computeHotelStayGroup({
      city: hotel.city,
      address: hotel.address,
      checkIn: hotel.checkIn,
      checkOut: hotel.checkOut,
    });
    const key = stay.key || "default";
    const label = stay.label || "Hospedagem";
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push({ index, hotel });
    } else {
      buckets.set(key, { key, label, items: [{ index, hotel }] });
    }
  });
  return Array.from(buckets.values());
}

export function buildDefaultExtractedHotelSelection<
  T extends {
    hotelName: string;
    city?: string;
    address?: string;
    checkIn?: string | null;
    checkOut?: string | null;
  },
>(hotels: T[]): Record<string, number | null> {
  const groups = groupExtractedHotelsForSelection(hotels);
  const selection: Record<string, number | null> = {};
  for (const g of groups) {
    selection[g.key] = g.items[0]?.index ?? null;
  }
  return selection;
}

export function pickSelectedExtractedHotels<
  T extends {
    hotelName: string;
    city?: string;
    address?: string;
    checkIn?: string | null;
    checkOut?: string | null;
  },
>(hotels: T[], selectedByGroup: Record<string, number | null>): T[] {
  const groups = groupExtractedHotelsForSelection(hotels);
  const picked: T[] = [];
  for (const g of groups) {
    const chosenIndex = selectedByGroup[g.key];
    if (chosenIndex === null) continue;
    const match =
      g.items.find((it) => it.index === chosenIndex) ??
      (chosenIndex === undefined ? g.items[0] : undefined);
    if (match) picked.push(match.hotel);
  }
  return picked;
}

export function nextHotelOptionLabel(options: HotelOption[]): string {
  const used = new Set(options.map((opt) => opt.optionLabel.trim().toUpperCase()));
  for (let code = 65; code <= 90; code += 1) {
    const label = String.fromCharCode(code);
    if (!used.has(label)) return label;
  }
  return `OP-${options.length + 1}`;
}

export function formatTripDateRange(startDate: string, endDate: string): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return null;
    return { y, m, d };
  };
  const s = parse(startDate);
  const e = parse(endDate);
  if (!s || !e) return `${startDate} - ${endDate}`;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (s.y === e.y) {
    return `${pad(s.d)}/${pad(s.m)} a ${pad(e.d)}/${pad(e.m)}/${e.y}`;
  }
  return `${pad(s.d)}/${pad(s.m)}/${s.y} a ${pad(e.d)}/${pad(e.m)}/${e.y}`;
}

export function formatCurrencyValue(
  amount: number | null,
  currency: string
): string {
  if (amount === null || Number.isNaN(amount)) return "A definir";
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currency || "BRL",
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Builds a Google Maps search URL prioritizing the official place name + city/country
 * (opens the official Place card with photos, reviews & correct entrance route).
 * Falls back to raw coordinates only when no place name/query is provided.
 */
export function buildGoogleMapsUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  query: string;
  city?: string;
  country?: string;
}): string {
  const baseQuery = params.query.trim();
  const city = (params.city ?? "").trim();
  const country = (params.country ?? "").trim();

  if (baseQuery) {
    const lowerBase = foldForMatch(baseQuery);
    const parts = [baseQuery];
    if (city && !lowerBase.includes(foldForMatch(city))) {
      parts.push(city);
    }
    if (country && !lowerBase.includes(foldForMatch(country))) {
      parts.push(country);
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
  }

  if (
    params.latitude !== null &&
    params.latitude !== undefined &&
    params.longitude !== null &&
    params.longitude !== undefined &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${params.latitude},${params.longitude}`)}`;
  }

  return "https://www.google.com/maps";
}

export function buildUberUrl(params: {
  latitude: number;
  longitude: number;
  nickname: string;
}): string {
  const qs = new URLSearchParams({
    action: "setPickup",
    pickup: "my_location",
    "dropoff[latitude]": String(params.latitude),
    "dropoff[longitude]": String(params.longitude),
    "dropoff[nickname]": params.nickname,
  });
  return `https://m.uber.com/ul/?${qs.toString()}`;
}
