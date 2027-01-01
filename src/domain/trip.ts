export type TripStatus = "planning" | "confirmed" | "completed";
export type FlightDirection = "outbound" | "return" | "connection";
export type TripCompanions = "solo" | "couple" | "family" | "friends" | "group";
export type TripPace = "light" | "balanced" | "intense";
export type TripMobility = "low_effort" | "moderate" | "high";

export interface TripProfile {
  companions: TripCompanions;
  groupSize: number;
  ageRange?: string;
  interests: string[];
  pace: TripPace;
  mobility?: TripMobility;
  dietary?: string;
  notes?: string;
}

export const TRIP_COMPANIONS_LABELS: Record<TripCompanions, string> = {
  solo: "Sozinho",
  couple: "Casal",
  family: "Família",
  friends: "Amigos",
  group: "Grupo",
};

export const TRIP_PACE_LABELS: Record<TripPace, string> = {
  light: "Leve",
  balanced: "Equilibrado",
  intense: "Intenso",
};

export const TRIP_MOBILITY_LABELS: Record<TripMobility, string> = {
  low_effort: "Baixo esforço",
  moderate: "Moderada",
  high: "Alta mobilidade",
};

export const TRIP_INTEREST_PRESETS = [
  "Gastronomia",
  "História",
  "Arte e Museus",
  "Natureza",
  "Praias",
  "Arquitetura",
  "Compras",
  "Vida noturna",
  "Cafés",
  "Aventura",
] as const;

const INTEREST_MAX_LENGTH = 60;

/**
 * Normalizes an interest label for case- and accent-insensitive comparisons.
 */
export function normalizeInterestKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

const PRESET_INTEREST_BY_KEY = new Map<string, string>(
  TRIP_INTEREST_PRESETS.map((preset) => [normalizeInterestKey(preset), preset])
);

/**
 * Adds one or more custom interests (supports comma-separated inputs like "Psicologia, Vinícolas"),
 * deduplicating case/accent-insensitively and respecting maxCount.
 */
export function addCustomInterest(
  current: readonly string[],
  rawInput: string,
  maxCount = 12
): string[] {
  const limit = Math.max(0, Math.floor(maxCount));
  const next = [...current];
  const seen = new Set(
    next
      .map((item) => normalizeInterestKey(item))
      .filter((key) => key.length > 0)
  );

  for (const rawPart of rawInput.split(/[,;\n]+/)) {
    if (next.length >= limit) break;
    const cleaned = rawPart
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, INTEREST_MAX_LENGTH)
      .trim();
    if (!cleaned) continue;
    const key = normalizeInterestKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push(PRESET_INTEREST_BY_KEY.get(key) ?? cleaned);
  }

  return next;
}

/**
 * Removes an interest from the selected list (case- and accent-insensitive).
 */
export function removeInterest(
  current: readonly string[],
  label: string
): string[] {
  const targetKey = normalizeInterestKey(label);
  if (!targetKey) return [...current];
  return current.filter((item) => normalizeInterestKey(item) !== targetKey);
}

/**
 * Splits selected interests into universal presets and custom free-text interests.
 * Keeps legacy/custom interests visible as removable custom chips.
 */
export function splitPresetAndCustomInterests(selected: readonly string[]): {
  presets: string[];
  custom: string[];
} {
  const presets: string[] = [];
  const custom: string[] = [];
  const seen = new Set<string>();

  for (const raw of selected) {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = normalizeInterestKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const canonicalPreset = PRESET_INTEREST_BY_KEY.get(key);
    if (canonicalPreset) {
      presets.push(canonicalPreset);
    } else {
      custom.push(cleaned);
    }
  }

  return { presets, custom };
}

export const DEFAULT_TRIP_PROFILE: TripProfile = {
  companions: "couple",
  groupSize: 2,
  ageRange: "",
  interests: [],
  pace: "balanced",
  mobility: "moderate",
  dietary: "",
  notes: "",
};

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

export interface TripLeg {
  city: string;
  country: string;
  countryCode?: string;
  startDate: string;
  endDate: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface TripLegDraft extends TripLeg {
  manualStartDate?: boolean;
}

export interface Trip {
  id: string;
  userId: string;
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  tripLegs?: TripLeg[] | null;
  tripProfile?: TripProfile | null;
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
  tripLegs?: TripLeg[] | null;
  tripProfile?: TripProfile | null;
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
  tripLegs?: TripLeg[] | null;
  tripProfile?: TripProfile | null;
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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoUtcMs(iso: string): number | null {
  if (!ISO_DATE_RE.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

function formatDayMonth(iso: string): string {
  if (!ISO_DATE_RE.test(iso)) return iso;
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function joinUniqueLimited(
  items: readonly string[],
  separator: string,
  maxLength: number
): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = foldForMatch(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
  }
  const joined = unique.join(separator);
  if (joined.length <= maxLength) return joined;
  return `${joined.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Computes integer nights between two ISO dates (YYYY-MM-DD) in UTC.
 * Returns null when either date is incomplete/invalid or endDate < startDate.
 */
export function computeLegNights(
  startDate: string,
  endDate: string
): number | null {
  const startMs = parseIsoUtcMs(startDate);
  const endMs = parseIsoUtcMs(endDate);
  if (startMs === null || endMs === null || endMs < startMs) return null;
  return Math.round((endMs - startMs) / 86_400_000);
}

export interface DerivedTripSummary {
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  totalNights: number;
  totalDays: number;
}

/**
 * Derives backwards-compatible summary fields (destination, country, startDate, endDate)
 * from an ordered list of multi-city trip legs.
 */
export function deriveTripSummaryFromLegs(
  legs: readonly TripLeg[]
): DerivedTripSummary {
  const destination = joinUniqueLimited(
    legs.map((leg) => leg.city),
    " · ",
    120
  );
  const country = joinUniqueLimited(
    legs.map((leg) => leg.country),
    " · ",
    80
  );

  const validStarts = legs
    .map((l) => l.startDate.trim())
    .filter((d) => parseIsoUtcMs(d) !== null)
    .sort();
  const validEnds = legs
    .map((l) => l.endDate.trim())
    .filter((d) => parseIsoUtcMs(d) !== null)
    .sort();

  const startDate = validStarts[0] ?? "";
  const rawEndDate = validEnds[validEnds.length - 1] ?? startDate;
  const endDate =
    startDate && rawEndDate && rawEndDate < startDate ? startDate : rawEndDate;

  const nights = computeLegNights(startDate, endDate);
  const totalNights = nights ?? 0;
  const totalDays = nights !== null ? nights + 1 : 0;

  return {
    destination,
    country,
    startDate,
    endDate,
    totalNights,
    totalDays,
  };
}

/**
 * Creates a new blank leg whose arrival date chains automatically from the previous leg's departure.
 */
export function createNextTripLeg(
  previousLeg?: TripLegDraft | null
): TripLegDraft {
  return {
    city: "",
    country: "",
    countryCode: "",
    startDate: previousLeg?.endDate ?? "",
    endDate: "",
    latitude: null,
    longitude: null,
    manualStartDate: false,
  };
}

/**
 * Updates a leg's arrival or departure date applying the smart chaining rule:
 * - Changing leg N's departure auto-updates leg N+1's arrival if the user has not manually edited it.
 * - Leg N+1's arrival can never be earlier than leg N's departure (min = previous exit),
 *   while remaining freely editable to a later date for overnight/red-eye travel.
 */
export function updateTripLegDates(
  legs: readonly TripLegDraft[],
  index: number,
  field: "startDate" | "endDate",
  value: string
): TripLegDraft[] {
  if (index < 0 || index >= legs.length) {
    return legs.map((leg) => ({ ...leg }));
  }

  const next = legs.map((leg) => ({ ...leg }));
  const target = next[index];

  if (field === "startDate") {
    const prevEnd = index > 0 ? next[index - 1].endDate : "";
    const effectiveStart =
      prevEnd && value && value < prevEnd ? prevEnd : value;
    target.startDate = effectiveStart;
    if (index > 0) {
      target.manualStartDate = true;
    }
    if (target.endDate && effectiveStart && target.endDate < effectiveStart) {
      target.endDate = effectiveStart;
    } else {
      return next;
    }
  } else {
    const effectiveEnd =
      target.startDate && value && value < target.startDate
        ? target.startDate
        : value;
    target.endDate = effectiveEnd;
  }

  // Cascade forward when a departure date changed or was clamped
  for (let i = index; i < next.length - 1; i += 1) {
    const prevEnd = next[i].endDate;
    const follower = next[i + 1];

    if (!follower.manualStartDate) {
      follower.startDate = prevEnd;
    } else if (follower.startDate && prevEnd && follower.startDate < prevEnd) {
      follower.startDate = prevEnd;
    }

    if (
      follower.endDate &&
      follower.startDate &&
      follower.endDate < follower.startDate
    ) {
      follower.endDate = follower.startDate;
    } else {
      break;
    }
  }

  return next;
}

/**
 * Removes a stop (always keeping at least 1 leg) and re-chains the following stop if auto-chained.
 */
export function removeTripLeg(
  legs: readonly TripLegDraft[],
  index: number
): TripLegDraft[] {
  if (legs.length <= 1 || index < 0 || index >= legs.length) {
    return legs.map((leg) => ({ ...leg }));
  }

  const next = legs
    .filter((_, idx) => idx !== index)
    .map((leg) => ({ ...leg }));

  if (index === 0 && next.length > 0) {
    next[0].manualStartDate = false;
  }

  if (index > 0 && index < next.length) {
    const prevEnd = next[index - 1].endDate;
    const follower = next[index];
    if (!follower.manualStartDate) {
      follower.startDate = prevEnd;
    } else if (follower.startDate && prevEnd && follower.startDate < prevEnd) {
      follower.startDate = prevEnd;
    }
    if (
      follower.endDate &&
      follower.startDate &&
      follower.endDate < follower.startDate
    ) {
      follower.endDate = follower.startDate;
    }
  }

  return next;
}

export interface LegTransferConnector {
  kind: "same_day" | "overnight" | "invalid";
  label: string;
}

/**
 * Builds the human-readable connector label between two consecutive trip legs.
 */
export function formatLegTransferLabel(
  fromLeg: Pick<TripLeg, "city" | "endDate">,
  toLeg: Pick<TripLeg, "city" | "startDate">
): LegTransferConnector | null {
  const fromEnd = fromLeg.endDate.trim();
  const toStart = toLeg.startDate.trim();
  if (!parseIsoUtcMs(fromEnd) || !parseIsoUtcMs(toStart)) {
    return null;
  }

  const fromCity = fromLeg.city.trim() || "Cidade anterior";
  const toCity = toLeg.city.trim() || "Próxima cidade";

  if (toStart === fromEnd) {
    return {
      kind: "same_day",
      label: `Deslocamento em ${formatDayMonth(fromEnd)}: ${fromCity} -> ${toCity} (mesmo dia)`,
    };
  }

  if (toStart > fromEnd) {
    return {
      kind: "overnight",
      label: `Viagem noturna: sai ${formatDayMonth(fromEnd)} de ${fromCity}, chega ${formatDayMonth(toStart)} em ${toCity}`,
    };
  }

  return {
    kind: "invalid",
    label: `Chegada em ${toCity} (${formatDayMonth(toStart)}) antes da saída de ${fromCity} (${formatDayMonth(fromEnd)})`,
  };
}

/**
 * Initializes editable leg drafts from an existing Trip (100% backwards-compatible with legacy single-city trips).
 */
export function buildInitialTripLegsFromTrip(
  trip: Pick<Trip, "destination" | "country" | "startDate" | "endDate" | "tripLegs">
): TripLegDraft[] {
  if (trip.tripLegs && trip.tripLegs.length > 0) {
    return trip.tripLegs.map((leg, idx, arr) => ({
      city: leg.city,
      country: leg.country,
      countryCode: leg.countryCode ?? "",
      startDate: leg.startDate,
      endDate: leg.endDate,
      latitude: leg.latitude ?? null,
      longitude: leg.longitude ?? null,
      manualStartDate: idx > 0 && leg.startDate !== arr[idx - 1].endDate,
    }));
  }

  return [
    {
      city: trip.destination,
      country: trip.country,
      countryCode: "",
      startDate: trip.startDate,
      endDate: trip.endDate,
      latitude: null,
      longitude: null,
      manualStartDate: false,
    },
  ];
}

export interface AiTravelerContextItem {
  name: string;
  age: number;
  professionInterests: string;
  mobilityLevel: string;
  mobilityNotes: string;
  dietaryPreferences: string;
}

export interface LegacyTravelerLike {
  name: string;
  age: number;
  professionInterests: string;
  mobilityLevel: string;
  mobilityNotes: string;
  dietaryPreferences: string;
}

function parseRepresentativeAge(ageRange?: string): number {
  const raw = (ageRange ?? "").trim();
  if (!raw) return 35;
  const matches = raw.match(/\d{1,3}/g);
  if (!matches || matches.length === 0) return 35;
  const validNums = matches
    .map((m) => Number.parseInt(m, 10))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 110);
  if (validNums.length === 0) return 35;
  if (validNums.length === 1) return validNums[0];
  return Math.round((validNums[0] + validNums[1]) / 2);
}

/**
 * Converts a per-trip TripProfile into structured traveler context for AI prompts
 * (itinerary, dining, audit, next-trip), automatically falling back to legacy
 * trip_travelers when a trip has no TripProfile yet.
 */
export function resolveTripTravelersContext(
  tripProfile: TripProfile | null | undefined,
  legacyTravelers?: readonly LegacyTravelerLike[] | null
): AiTravelerContextItem[] {
  if (tripProfile) {
    const groupSize = Math.max(
      1,
      Math.min(30, Math.round(Number(tripProfile.groupSize) || 1))
    );
    const companionsLabel =
      TRIP_COMPANIONS_LABELS[tripProfile.companions] ?? "Grupo";
    const sizeLabel = groupSize === 1 ? "1 pessoa" : `${groupSize} pessoas`;
    const ageRange = (tripProfile.ageRange ?? "").trim();
    const name = ageRange
      ? `${companionsLabel} (${sizeLabel}, ${ageRange})`
      : `${companionsLabel} (${sizeLabel})`;

    const seenInterests = new Set<string>();
    const cleanInterests: string[] = [];
    for (const raw of tripProfile.interests ?? []) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = foldForMatch(clean);
      if (seenInterests.has(key)) continue;
      seenInterests.add(key);
      cleanInterests.push(clean);
    }

    const paceLabel = TRIP_PACE_LABELS[tripProfile.pace] ?? "Equilibrado";
    const mobility: TripMobility = tripProfile.mobility ?? "moderate";
    const notes = (tripProfile.notes ?? "").trim();
    const dietary = (tripProfile.dietary ?? "").trim();

    const interestParts = [
      cleanInterests.length > 0 ? cleanInterests.join(", ") : "",
      `Ritmo ${paceLabel.toLowerCase()}`,
      notes,
    ].filter(Boolean);

    const mobilityParts = [`Ritmo ${paceLabel.toLowerCase()}.`];
    if (mobility === "low_effort") {
      mobilityParts.push(
        "Preferir trechos planos e evitar escadarias longas ou ladeiras íngremes."
      );
    } else if (mobility === "high") {
      mobilityParts.push("Boa disposição para caminhadas longas.");
    }
    if (ageRange) {
      mobilityParts.push(`Faixa etária: ${ageRange}.`);
    }

    return [
      {
        name,
        age: parseRepresentativeAge(ageRange),
        professionInterests: interestParts.join(". "),
        mobilityLevel: mobility,
        mobilityNotes: mobilityParts.join(" "),
        dietaryPreferences: dietary,
      },
    ];
  }

  if (!legacyTravelers || legacyTravelers.length === 0) {
    return [];
  }

  return legacyTravelers.map((t) => ({
    name: t.name,
    age: t.age,
    professionInterests: t.professionInterests,
    mobilityLevel: t.mobilityLevel,
    mobilityNotes: t.mobilityNotes,
    dietaryPreferences: t.dietaryPreferences,
  }));
}

/**
 * Formats a concise human-readable summary of a TripProfile in pt-BR (zero emojis).
 */
export function formatTripProfileSummary(profile: TripProfile): string {
  const companions = TRIP_COMPANIONS_LABELS[profile.companions] ?? "Grupo";
  const size = Math.max(1, Math.round(profile.groupSize || 1));
  const sizeLabel = size === 1 ? "1 pessoa" : `${size} pessoas`;
  const pace = `Ritmo ${(TRIP_PACE_LABELS[profile.pace] ?? "Equilibrado").toLowerCase()}`;
  const interests = (profile.interests ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3);

  const parts = [companions, sizeLabel, pace];
  if (interests.length > 0) {
    parts.push(interests.join(", "));
  }
  return parts.join(" · ");
}

/**
 * Returns the most recent trip's TripProfile from an ordered trip list (newest first).
 */
export function findLastTripProfile(
  trips: readonly Pick<Trip, "tripProfile">[]
): TripProfile | null {
  for (const trip of trips) {
    if (trip.tripProfile) {
      return trip.tripProfile;
    }
  }
  return null;
}
