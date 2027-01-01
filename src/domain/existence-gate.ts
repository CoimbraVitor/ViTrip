import type {
  GeneratedAttractionDraft,
  GeneratedDiningDraft,
  GeneratedItineraryDayDraft,
} from "./ai";
import { haversineDistanceKm } from "./itinerary";
import {
  addDaysToIsoDate,
  type DayScheduleContext,
} from "./itinerary-calendar";
import {
  getSelectedHotelForDay,
  inferHotelCity,
  type HotelOption,
  type TripLeg,
} from "./trip";

export type PlaceVerificationStatus = "verified" | "unverified_ai";

export const UNVERIFIED_AI_BADGE_LABEL = "Sugestão da IA · conferir no Maps";
export const DEFAULT_DAY_CITY_RADIUS_KM = 25;

export interface CityAnchorPoint {
  city: string;
  latitude: number;
  longitude: number;
}

export interface DayCityInfo {
  city: string;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export type DayCityMap = Record<number, DayCityInfo>;

export interface DayCityHotelRef {
  name: string;
  city?: string;
  address?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface KnownPlaceReference {
  name: string;
  aliases?: string[];
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  source: "classic" | "interest_place";
  description?: string;
  wikipediaTitle?: string | null;
  url?: string;
}

export interface GeocoderPlaceHit {
  name: string;
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  osmKey?: string;
  osmValue?: string;
}

export interface ExistenceDecision {
  action: "keep_verified" | "mark_unverified" | "reject";
  status: PlaceVerificationStatus;
  matchedBy: "classic" | "interest_place" | "wikivoyage" | "geocoder" | "none";
  refinedCoords?: { latitude: number; longitude: number };
  reason: string;
}

const STOPWORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "di",
  "del",
  "della",
  "des",
  "du",
  "la",
  "le",
  "les",
  "el",
  "los",
  "las",
  "the",
  "of",
  "and",
  "in",
  "at",
  "on",
  "em",
  "na",
  "no",
  "e",
  "a",
  "o",
  "as",
  "os",
  "para",
  "com",
]);

const OBVIOUS_FABRICATION_RE =
  /\b(mercado\s+municipal\s+de\s+tres\s+rios|restaurante\s+exemplo|atracao\s+ficticia|local\s+inventado|placeholder|lorem\s+ipsum|ponto\s+turistico\s+[0-9]+|museu\s+ficticio|parque\s+imaginario)\b/i;

export function normalizePlaceKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function significantTokens(raw: string): string[] {
  return normalizePlaceKey(raw)
    .split(" ")
    .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok));
}

export function placesMatchByName(
  candidateName: string,
  referenceName: string,
  aliases: readonly string[] = []
): boolean {
  const cKey = normalizePlaceKey(candidateName);
  if (!cKey || cKey.length < 3) return false;

  const allRefs = [referenceName, ...aliases].filter(Boolean);
  for (const ref of allRefs) {
    const rKey = normalizePlaceKey(ref);
    if (!rKey || rKey.length < 3) continue;
    if (cKey === rKey) return true;
    if (
      rKey.length >= 6 &&
      (cKey.includes(rKey) || (cKey.length >= 6 && rKey.includes(cKey)))
    ) {
      return true;
    }

    const cTokens = significantTokens(cKey);
    const rTokens = significantTokens(rKey);
    if (cTokens.length === 0 || rTokens.length === 0) continue;

    const rSet = new Set(rTokens);
    const overlap = cTokens.filter((t) => rSet.has(t)).length;
    const minLen = Math.min(cTokens.length, rTokens.length);
    if (minLen >= 2 && overlap >= minLen) {
      return true;
    }
    if (minLen >= 3 && overlap / minLen >= 0.75) {
      return true;
    }
  }

  return false;
}

const CITY_ALIAS_CANONICAL: Record<string, string> = {
  montevideu: "montevideo",
  londres: "london",
  lisboa: "lisbon",
  florenca: "florence",
  roma: "rome",
  milao: "milan",
  veneza: "venice",
  napoles: "naples",
  madri: "madrid",
  sevilha: "seville",
  berlim: "berlin",
  munique: "munich",
  viena: "vienna",
  praga: "prague",
  atenas: "athens",
  toquio: "tokyo",
  quioto: "kyoto",
  "nova york": "new york",
  "nova iorque": "new york",
  "cidade do mexico": "mexico city",
};

function canonicalCityKey(raw: string): string {
  const key = normalizePlaceKey(raw);
  if (!key) return "";
  return CITY_ALIAS_CANONICAL[key] ?? key;
}

export function cityNamesMatch(a?: string | null, b?: string | null): boolean {
  const kA = canonicalCityKey(a ?? "");
  const kB = canonicalCityKey(b ?? "");
  if (!kA || !kB) return false;
  if (kA === kB) return true;
  if (Math.min(kA.length, kB.length) >= 5 && (kA.includes(kB) || kB.includes(kA))) {
    return true;
  }
  return false;
}

function isValidCoordinatePair(
  lat: number | null | undefined,
  lng: number | null | undefined
): boolean {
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
 * Pure geographic check used by the Existence Gate and daily map layers:
 * returns true only when (lat, lng) is valid and within `maxKm` (default 25 km)
 * of the day's city anchor (anchorLat, anchorLng).
 */
export function isCoordinateWithinDayRadius(
  lat: number | null | undefined,
  lng: number | null | undefined,
  anchorLat: number | null | undefined,
  anchorLng: number | null | undefined,
  maxKm = DEFAULT_DAY_CITY_RADIUS_KM
): boolean {
  if (!Number.isFinite(maxKm) || maxKm <= 0) return false;
  if (!isValidCoordinatePair(lat, lng) || !isValidCoordinatePair(anchorLat, anchorLng)) {
    return false;
  }
  const dist = haversineDistanceKm(
    lat as number,
    lng as number,
    anchorLat as number,
    anchorLng as number
  );
  return Number.isFinite(dist) && dist <= maxKm;
}

/**
 * Splits a concatenated trip destination string (e.g. "Montevidéu e Punta del Este"
 * or "Montevidéu · Punta del Este") into individual city names.
 */
export function splitConcatenatedDestinations(
  rawDestination: string,
  country?: string | null
): string[] {
  const trimmed = (rawDestination ?? "").trim();
  if (!trimmed) return [];

  const countryKey = normalizePlaceKey(country ?? "");
  const primaryParts = trimmed
    .split(/\s*[·/|;+]\s*|\s+(?:e|and|&|y)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  const cities: string[] = [];
  const seen = new Set<string>();

  for (const part of primaryParts) {
    const commaSegments = part
      .split(",")
      .map((seg) => seg.trim())
      .filter(Boolean);

    if (commaSegments.length > 1) {
      const last = commaSegments[commaSegments.length - 1];
      const lastKey = normalizePlaceKey(last);
      const isStateOrCountrySuffix =
        last.length <= 2 ||
        (Boolean(countryKey) && (lastKey === countryKey || countryKey.includes(lastKey)));

      if (isStateOrCountrySuffix) {
        const cleaned = commaSegments.slice(0, -1).join(", ").trim();
        if (cleaned) {
          const key = canonicalCityKey(cleaned);
          if (key && !seen.has(key)) {
            seen.add(key);
            cities.push(cleaned);
          }
        }
        continue;
      }

      for (const seg of commaSegments) {
        const key = canonicalCityKey(seg);
        if (key && !seen.has(key)) {
          seen.add(key);
          cities.push(seg);
        }
      }
      continue;
    }

    const key = canonicalCityKey(part);
    if (key && !seen.has(key)) {
      seen.add(key);
      cities.push(part);
    }
  }

  return cities;
}

function toHotelOptionsForSelection(
  hotelOptions?: readonly HotelOption[] | null,
  selectedHotels?: readonly DayCityHotelRef[] | null
): HotelOption[] {
  if (hotelOptions && hotelOptions.length > 0) {
    return [...hotelOptions];
  }
  if (!selectedHotels || selectedHotels.length === 0) return [];
  return selectedHotels.map((h, idx) => ({
    id: `selected-hotel-${idx}`,
    tripId: "",
    optionLabel: String.fromCharCode(65 + (idx % 26)),
    hotelName: h.name,
    city: h.city,
    address: h.address ?? "",
    latitude: h.latitude ?? null,
    longitude: h.longitude ?? null,
    checkIn: h.checkIn ?? null,
    checkOut: h.checkOut ?? null,
    priceTotal: null,
    currency: "BRL",
    mealPlan: "",
    notes: "",
    isSelected: true,
  }));
}

function findMatchingLegForDay(
  legs: readonly TripLeg[],
  dateIso: string | null,
  dayText: string
): TripLeg | null {
  const validLegs = legs
    .filter((l) => Boolean(l.city?.trim()))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (validLegs.length === 0) return null;

  if (dateIso) {
    // 1. Transfer day where previous leg ends and next leg starts on dateIso
    for (let i = 1; i < validLegs.length; i += 1) {
      const prev = validLegs[i - 1];
      const curr = validLegs[i];
      if (
        prev.endDate === dateIso &&
        curr.startDate === dateIso &&
        !cityNamesMatch(prev.city, curr.city)
      ) {
        return curr;
      }
    }

    // 2. Active night match (startDate <= dateIso < endDate)
    const activeNight = validLegs.find(
      (l) => dateIso >= l.startDate && dateIso < l.endDate
    );
    if (activeNight) return activeNight;

    // 3. Inclusive range match (e.g. final departure day)
    const inclusive = validLegs.find(
      (l) => dateIso >= l.startDate && dateIso <= l.endDate
    );
    if (inclusive) return inclusive;

    // 4. Out-of-bounds date fallback: first leg if earlier, last leg if later
    if (dateIso < validLegs[0].startDate) return validLegs[0];
    return validLegs[validLegs.length - 1];
  }

  // No date available: try matching leg city against day title/summary
  const matchedFromText = matchCityInText(
    dayText,
    validLegs.map((l) => l.city.trim())
  );
  if (matchedFromText) {
    return (
      validLegs.find((l) => cityNamesMatch(l.city, matchedFromText)) ?? null
    );
  }

  return null;
}

function matchCityInText(
  text: string,
  candidateCities: readonly string[]
): string | null {
  const normText = normalizePlaceKey(text);
  if (!normText || candidateCities.length === 0) return null;

  // Find all matching candidate cities and prefer the last occurrence in text
  // (e.g. "Deslocamento Montevidéu -> Punta del Este" resolves to "Punta del Este").
  let bestMatch: { city: string; pos: number; len: number } | null = null;

  for (const rawCity of candidateCities) {
    const city = rawCity.trim();
    if (!city) continue;
    const variants = Array.from(
      new Set([normalizePlaceKey(city), canonicalCityKey(city)].filter((v) => v.length >= 3))
    );

    for (const variant of variants) {
      const idx = normText.lastIndexOf(variant);
      if (idx === -1) continue;
      if (
        !bestMatch ||
        idx > bestMatch.pos ||
        (idx === bestMatch.pos && variant.length > bestMatch.len)
      ) {
        bestMatch = { city, pos: idx, len: variant.length };
      }
    }
  }

  return bestMatch?.city ?? null;
}

/**
 * Resolves the specific city (and optional anchor coordinates) for every itinerary day
 * from `tripLegs` (date match), `getSelectedHotelForDay`, or day title — never returning
 * the concatenated multi-city trip destination string (e.g. "Montevidéu e Punta del Este").
 */
export function resolveDayCityMap(params: {
  days: ReadonlyArray<{
    dayNumber: number;
    date?: string | null;
    title?: string;
    summary?: string;
  }>;
  startDate?: string | null;
  destination: string;
  country?: string | null;
  tripLegs?: readonly TripLeg[] | null;
  hotelOptions?: readonly HotelOption[] | null;
  selectedHotels?: readonly DayCityHotelRef[] | null;
  daySchedules?: readonly DayScheduleContext[] | null;
  knownCities?: readonly string[];
}): DayCityMap {
  const result: DayCityMap = {};
  const defaultCountry = (params.country ?? "").trim();
  const legs = (params.tripLegs ?? []).filter((l) => Boolean(l.city?.trim()));
  const hotels = toHotelOptionsForSelection(
    params.hotelOptions,
    params.selectedHotels
  );
  const scheduleByDay = new Map(
    (params.daySchedules ?? []).map((s) => [s.dayNumber, s])
  );

  const destinationCities = splitConcatenatedDestinations(
    params.destination,
    defaultCountry
  );
  const candidateCities = Array.from(
    new Set(
      [
        ...legs.map((l) => l.city.trim()),
        ...hotels.map((h) => inferHotelCity(h)).filter(Boolean),
        ...destinationCities,
        ...(params.knownCities ?? [])
          .flatMap((c) => splitConcatenatedDestinations(c, defaultCountry)),
      ].filter(Boolean)
    )
  );

  const orderedDays = [...params.days].sort((a, b) => a.dayNumber - b.dayNumber);
  let previousCityInfo: DayCityInfo | null = null;

  for (const day of orderedDays) {
    const schedule = scheduleByDay.get(day.dayNumber);
    const dateIso =
      day.date?.trim() ||
      schedule?.date?.trim() ||
      (params.startDate
        ? addDaysToIsoDate(params.startDate, day.dayNumber - 1)
        : null);
    const titleText = day.title ?? "";
    const combinedText = `${day.title ?? ""} ${day.summary ?? ""}`.trim();

    const matchedLeg = findMatchingLegForDay(legs, dateIso, combinedText);
    const selectedHotel =
      hotels.length > 0
        ? getSelectedHotelForDay(hotels, {
            date: dateIso,
            title: day.title,
            summary: day.summary,
          })
        : null;
    const hotelCity = selectedHotel ? inferHotelCity(selectedHotel) : "";

    let resolvedCity = "";
    let resolvedCountry = defaultCountry;
    let resolvedLat: number | null = null;
    let resolvedLng: number | null = null;

    if (matchedLeg) {
      resolvedCity = matchedLeg.city.trim();
      resolvedCountry = matchedLeg.country?.trim() || defaultCountry;
      if (isValidCoordinatePair(matchedLeg.latitude, matchedLeg.longitude)) {
        resolvedLat = matchedLeg.latitude ?? null;
        resolvedLng = matchedLeg.longitude ?? null;
      } else if (
        selectedHotel &&
        isValidCoordinatePair(selectedHotel.latitude, selectedHotel.longitude) &&
        (!hotelCity || cityNamesMatch(hotelCity, resolvedCity))
      ) {
        resolvedLat = selectedHotel.latitude;
        resolvedLng = selectedHotel.longitude;
      }
    } else if (hotelCity) {
      resolvedCity = hotelCity;
      if (
        selectedHotel &&
        isValidCoordinatePair(selectedHotel.latitude, selectedHotel.longitude)
      ) {
        resolvedLat = selectedHotel.latitude;
        resolvedLng = selectedHotel.longitude;
      }
    } else {
      const titleCity =
        matchCityInText(titleText, candidateCities) ??
        matchCityInText(combinedText, candidateCities);
      if (titleCity) {
        resolvedCity = titleCity;
      } else if (schedule?.city?.trim()) {
        const splitSchedule = splitConcatenatedDestinations(
          schedule.city,
          schedule.country || defaultCountry
        );
        if (splitSchedule.length === 1) {
          resolvedCity = splitSchedule[0];
          resolvedCountry = schedule.country?.trim() || defaultCountry;
        }
      }
    }

    if (!resolvedCity && previousCityInfo?.city) {
      resolvedCity = previousCityInfo.city;
      resolvedCountry = previousCityInfo.country || defaultCountry;
    }

    if (!resolvedCity) {
      resolvedCity = destinationCities[0] ?? params.destination.trim();
    }

    // Never leave a concatenated multi-city destination string on a single day
    const finalSplit = splitConcatenatedDestinations(
      resolvedCity,
      resolvedCountry
    );
    if (finalSplit.length > 1) {
      resolvedCity =
        matchCityInText(combinedText, finalSplit) ?? finalSplit[0];
    }

    // Enrich coordinates from selected hotel if city matches and coords still missing
    if (
      resolvedLat === null &&
      selectedHotel &&
      isValidCoordinatePair(selectedHotel.latitude, selectedHotel.longitude) &&
      (!hotelCity || cityNamesMatch(hotelCity, resolvedCity))
    ) {
      resolvedLat = selectedHotel.latitude;
      resolvedLng = selectedHotel.longitude;
    }

    const info: DayCityInfo = {
      city: resolvedCity,
      country: resolvedCountry || undefined,
      latitude: resolvedLat,
      longitude: resolvedLng,
    };

    result[day.dayNumber] = info;
    previousCityInfo = info;
  }

  return result;
}

function minDistanceToAnchorsKm(
  point: { latitude: number; longitude: number },
  anchors: readonly CityAnchorPoint[]
): number | null {
  if (anchors.length === 0) return null;
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) {
    return null;
  }
  if (point.latitude === 0 && point.longitude === 0) return Number.POSITIVE_INFINITY;

  let min = Number.POSITIVE_INFINITY;
  for (const anchor of anchors) {
    if (!isValidCoordinatePair(anchor.latitude, anchor.longitude)) continue;
    const dist = haversineDistanceKm(
      point.latitude,
      point.longitude,
      anchor.latitude,
      anchor.longitude
    );
    if (dist < min) min = dist;
  }
  return Number.isFinite(min) ? min : null;
}

function isWithinAnyAnchorRadius(
  lat: number | null | undefined,
  lng: number | null | undefined,
  anchors: readonly CityAnchorPoint[],
  maxKm: number
): boolean {
  if (anchors.length === 0) return true;
  return anchors.some((anchor) =>
    isCoordinateWithinDayRadius(lat, lng, anchor.latitude, anchor.longitude, maxKm)
  );
}

function isMentionedInGuideText(placeName: string, guideText: string): boolean {
  if (!guideText || guideText.length < 40) return false;
  const hay = normalizePlaceKey(guideText);
  const needle = normalizePlaceKey(placeName);
  if (needle.length >= 6 && hay.includes(needle)) {
    return true;
  }

  // Strip common Portuguese prefixes ("Museu do ", "Catedral de ", "Basílica de ") to match English/French guide names
  const stripped = needle
    .replace(
      /^(museu|musee|museum|catedral|cathedral|basilica|igreja|church|parque|park|praca|plaza|place|arco|arc|torre|tower|palacio|palace|teatro|theater|theatre|mercado|market|restaurante|restaurant|cafe|bistro)\s+(do|da|de|dos|das|du|des|of|the|del|la|le)\s+/i,
      ""
    )
    .trim();
  if (stripped.length >= 6 && hay.includes(stripped)) {
    return true;
  }
  return false;
}

export function evaluatePlaceExistence(params: {
  name: string;
  kind: "attraction" | "dining";
  latitude: number;
  longitude: number;
  knownPlaces: readonly KnownPlaceReference[];
  wikivoyageText?: string | null;
  geocoderHits?: readonly GeocoderPlaceHit[];
  geocoderQueried?: boolean;
  cityAnchors?: readonly CityAnchorPoint[];
  dayCity?: string;
  maxRadiusKm?: number;
}): ExistenceDecision {
  const cleanName = params.name.trim();
  const normalized = normalizePlaceKey(cleanName);
  const anchors = params.cityAnchors ?? [];
  const maxRadiusKm = params.maxRadiusKm ?? DEFAULT_DAY_CITY_RADIUS_KM;
  const hardOutlierKm = 300;

  if (!normalized || normalized.length < 2 || OBVIOUS_FABRICATION_RE.test(normalized)) {
    return {
      action: "reject",
      status: "unverified_ai",
      matchedBy: "none",
      reason: "Nome identificado como invenção ou preenchimento genérico.",
    };
  }

  const distFromCity = minDistanceToAnchorsKm(
    { latitude: params.latitude, longitude: params.longitude },
    anchors
  );

  // 1. Check Wikidata classics & interest places first (strictly within the day's city radius)
  for (const known of params.knownPlaces) {
    if (!placesMatchByName(cleanName, known.name, known.aliases)) continue;

    const hasKnownCoords = isValidCoordinatePair(known.latitude, known.longitude);
    if (hasKnownCoords) {
      if (!isWithinAnyAnchorRadius(known.latitude, known.longitude, anchors, maxRadiusKm)) {
        continue;
      }
    } else {
      if (params.dayCity && known.city && !cityNamesMatch(known.city, params.dayCity)) {
        continue;
      }
      if (anchors.length > 0 && !isWithinAnyAnchorRadius(params.latitude, params.longitude, anchors, maxRadiusKm)) {
        continue;
      }
    }

    const refinedCoords = hasKnownCoords
      ? {
          latitude: Number((known.latitude as number).toFixed(5)),
          longitude: Number((known.longitude as number).toFixed(5)),
        }
      : undefined;

    return {
      action: "keep_verified",
      status: "verified",
      matchedBy: known.source,
      refinedCoords,
      reason:
        known.source === "classic"
          ? "Confirmado na base de clássicos do destino (Wikidata/Wikipedia)."
          : "Confirmado no garimpo por interesse (Wikipedia/Wikidata).",
    };
  }

  // 2. Check Wikivoyage human-curated guide text ONLY when coordinates are already within day radius
  // (if coordinates are outside 25 km, fall through to Photon so coordinates can be corrected)
  if (
    params.wikivoyageText &&
    isMentionedInGuideText(cleanName, params.wikivoyageText) &&
    (distFromCity === null || distFromCity <= maxRadiusKm)
  ) {
    return {
      action: "keep_verified",
      status: "verified",
      matchedBy: "wikivoyage",
      reason: "Confirmado no guia Wikivoyage do destino.",
    };
  }

  // 3. Check external geocoder hits (Photon/OSM) strictly within the day's city radius (<= 25 km)
  for (const hit of params.geocoderHits ?? []) {
    if (!placesMatchByName(cleanName, hit.name)) continue;
    if (!isValidCoordinatePair(hit.latitude, hit.longitude)) continue;
    if (!isWithinAnyAnchorRadius(hit.latitude, hit.longitude, anchors, maxRadiusKm)) {
      continue;
    }

    return {
      action: "keep_verified",
      status: "verified",
      matchedBy: "geocoder",
      refinedCoords: {
        latitude: Number(hit.latitude.toFixed(5)),
        longitude: Number(hit.longitude.toFixed(5)),
      },
      reason: "Confirmado no geocodificador geográfico (Photon/OSM) dentro da cidade do dia.",
    };
  }

  // 4. Reject extreme continental attraction outliers after geocoding with zero external confirmation
  if (
    params.kind === "attraction" &&
    params.geocoderQueried &&
    distFromCity !== null &&
    distFromCity > hardOutlierKm
  ) {
    return {
      action: "reject",
      status: "unverified_ai",
      matchedBy: "none",
      reason: "Local fora do raio da cidade e sem confirmação externa.",
    };
  }

  // 5. Out-of-radius item (> 25 km from day city) without geocoder confirmation -> mark unverified_ai
  if (distFromCity !== null && distFromCity > maxRadiusKm) {
    return {
      action: "mark_unverified",
      status: "unverified_ai",
      matchedBy: "none",
      reason:
        "Coordenadas fora do raio da cidade do dia e sem confirmação no geocodificador; marcado para conferir no Maps.",
    };
  }

  // 6. No external confirmation found -> keep transparently flagged as AI suggestion to double-check
  return {
    action: "mark_unverified",
    status: "unverified_ai",
    matchedBy: "none",
    reason: params.geocoderQueried
      ? "Sem correspondência exata no geocodificador ou guias; marcado para conferir no Maps."
      : "Sem confirmação externa automática; marcado para conferir no Maps.",
  };
}

export interface GateDayDecisions {
  attractions: Map<string, ExistenceDecision>;
  dining: Map<string, ExistenceDecision>;
}

export function buildGateItemKey(
  dayNumber: number,
  name: string,
  index: number
): string {
  return `${dayNumber}:${index}:${normalizePlaceKey(name)}`;
}

/**
 * Applies Existence Gate decisions across all days:
 * - Marks verified vs unverified_ai cleanly
 * - Refines coordinates when external match is more accurate
 * - Removes clearly fabricated items and optionally substitutes rejected attractions with unused verified classics
 */
export function applyExistenceGateToDays(
  days: GeneratedItineraryDayDraft[],
  decisions: GateDayDecisions,
  fallbackClassics: readonly KnownPlaceReference[] = [],
  dayCityByDayNumber?: DayCityMap
): {
  days: GeneratedItineraryDayDraft[];
  verifiedCount: number;
  unverifiedCount: number;
  rejectedCount: number;
} {
  const usedNames = new Set<string>();
  for (const d of days) {
    for (const a of d.attractions) {
      usedNames.add(normalizePlaceKey(a.name));
    }
  }

  let verifiedCount = 0;
  let unverifiedCount = 0;
  let rejectedCount = 0;

  const availableClassics = fallbackClassics.filter(
    (c) =>
      c.source === "classic" &&
      isValidCoordinatePair(c.latitude, c.longitude) &&
      !usedNames.has(normalizePlaceKey(c.name))
  );

  const pickReplacementClassic = (dayNumber: number): KnownPlaceReference | null => {
    const dayInfo = dayCityByDayNumber?.[dayNumber];
    let matchIdx = -1;

    if (dayInfo) {
      matchIdx = availableClassics.findIndex((c) => {
        if (usedNames.has(normalizePlaceKey(c.name))) return false;
        if (isValidCoordinatePair(dayInfo.latitude, dayInfo.longitude)) {
          return isCoordinateWithinDayRadius(
            c.latitude,
            c.longitude,
            dayInfo.latitude,
            dayInfo.longitude
          );
        }
        if (dayInfo.city && c.city) {
          return cityNamesMatch(c.city, dayInfo.city);
        }
        return true;
      });
    } else {
      matchIdx = availableClassics.findIndex(
        (c) => !usedNames.has(normalizePlaceKey(c.name))
      );
    }

    if (matchIdx === -1) return null;
    const [picked] = availableClassics.splice(matchIdx, 1);
    return picked ?? null;
  };

  const processedDays = days.map((day) => {
    const keptAttractions: GeneratedAttractionDraft[] = [];

    day.attractions.forEach((attr, aIdx) => {
      const aKey = buildGateItemKey(day.dayNumber, attr.name, aIdx);
      const aDec = decisions.attractions.get(aKey);

      const processedDining: GeneratedDiningDraft[] = [];
      attr.diningOptions.forEach((food, fIdx) => {
        const fKey = buildGateItemKey(day.dayNumber, food.name, aIdx * 100 + fIdx);
        const fDec = decisions.dining.get(fKey);
        if (fDec?.action === "reject") {
          rejectedCount += 1;
          return;
        }
        const status: PlaceVerificationStatus =
          fDec?.status ?? "verified";
        if (status === "verified") verifiedCount += 1;
        else unverifiedCount += 1;

        processedDining.push({
          ...food,
          latitude: fDec?.refinedCoords?.latitude ?? food.latitude,
          longitude: fDec?.refinedCoords?.longitude ?? food.longitude,
          verificationStatus: status,
        });
      });

      if (aDec?.action === "reject") {
        rejectedCount += 1;
        // Substitute with an unused verified classic from the day's city if available
        const replacement = pickReplacementClassic(day.dayNumber);
        if (replacement) {
          usedNames.add(normalizePlaceKey(replacement.name));
          verifiedCount += 1;
          keptAttractions.push({
            orderIndex: keptAttractions.length + 1,
            name: replacement.name,
            description:
              replacement.description ||
              `Parada clássica verificada em ${replacement.city || "seu destino"}. Reserve cerca de 1h30 para explorar com calma.`,
            bestTimeToVisit: attr.bestTimeToVisit || "Manhã · 10h00",
            curiosities:
              "Marco histórico clássico confirmado na curadoria do destino.",
            physicalEffortWarning: attr.physicalEffortWarning,
            transportTip: attr.transportTip || "A pé ou transporte público local",
            latitude: replacement.latitude!,
            longitude: replacement.longitude!,
            address: replacement.city || attr.address,
            wikipediaTitle: replacement.wikipediaTitle ?? replacement.name,
            personaMatch: null,
            verificationStatus: "verified",
            diningOptions: processedDining,
          });
        }
        return;
      }

      const status: PlaceVerificationStatus = aDec?.status ?? "verified";
      if (status === "verified") verifiedCount += 1;
      else unverifiedCount += 1;

      keptAttractions.push({
        ...attr,
        orderIndex: keptAttractions.length + 1,
        latitude: aDec?.refinedCoords?.latitude ?? attr.latitude,
        longitude: aDec?.refinedCoords?.longitude ?? attr.longitude,
        verificationStatus: status,
        diningOptions: processedDining,
      });
    });

    return {
      ...day,
      attractions: keptAttractions.map((a, idx) => ({
        ...a,
        orderIndex: idx + 1,
      })),
    };
  });

  return {
    days: processedDays,
    verifiedCount,
    unverifiedCount,
    rejectedCount,
  };
}
