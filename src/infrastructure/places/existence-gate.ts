import type {
  ClassicLandmarkRef,
  GeneratedItineraryDayDraft,
  InterestPlaceRef,
} from "@/domain/ai";
import {
  applyExistenceGateToDays,
  buildGateItemKey,
  cityNamesMatch,
  DEFAULT_DAY_CITY_RADIUS_KM,
  evaluatePlaceExistence,
  normalizePlaceKey,
  resolveDayCityMap,
  splitConcatenatedDestinations,
  type CityAnchorPoint,
  type DayCityInfo,
  type DayCityMap,
  type ExistenceDecision,
  type GeocoderPlaceHit,
  type KnownPlaceReference,
} from "@/domain/existence-gate";
import type { HotelOption, TripLeg } from "@/domain/trip";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; existence-gate)";
const GEOCODE_TIMEOUT_MS = 2500;
const MAX_CONCURRENCY = 3;

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    country?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

function isValidCoordPair(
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

async function queryPhotonPlace(params: {
  query: string;
  biasLat?: number;
  biasLng?: number;
  fetchImpl: typeof fetch;
}): Promise<GeocoderPlaceHit[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);
  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", params.query);
    url.searchParams.set("limit", "4");
    url.searchParams.set("lang", "default");
    if (isValidCoordPair(params.biasLat, params.biasLng)) {
      url.searchParams.set("lat", String(params.biasLat));
      url.searchParams.set("lon", String(params.biasLng));
    }

    const res = await params.fetchImpl(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) return [];

    const json = (await res.json()) as { features?: PhotonFeature[] };
    const hits: GeocoderPlaceHit[] = [];

    for (const f of json.features ?? []) {
      const coords = f.geometry?.coordinates;
      const name = f.properties?.name?.trim();
      if (!name || !Array.isArray(coords) || coords.length < 2) continue;
      const [lng, lat] = coords;
      if (!isValidCoordPair(lat, lng)) continue;
      hits.push({
        name,
        latitude: lat,
        longitude: lng,
        city: f.properties?.city,
        country: f.properties?.country,
        osmKey: f.properties?.osm_key,
        osmValue: f.properties?.osm_value,
      });
    }

    return hits;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function findMatchingAnchorFromList(
  dayCity: string,
  anchors: readonly CityAnchorPoint[],
  allowSingleFallback: boolean
): CityAnchorPoint | null {
  for (const anchor of anchors) {
    if (!isValidCoordPair(anchor.latitude, anchor.longitude)) continue;
    if (cityNamesMatch(anchor.city, dayCity)) {
      return anchor;
    }
  }
  if (
    allowSingleFallback &&
    anchors.length === 1 &&
    isValidCoordPair(anchors[0].latitude, anchors[0].longitude)
  ) {
    return anchors[0];
  }
  return null;
}

function deriveAnchorFromKnownPlacesForCity(
  dayCity: string,
  knownPlaces: readonly KnownPlaceReference[],
  isSingleCityTrip: boolean
): CityAnchorPoint | null {
  const matching = knownPlaces.filter((item) => {
    if (!isValidCoordPair(item.latitude, item.longitude)) return false;
    if (item.city?.trim()) {
      return cityNamesMatch(item.city, dayCity);
    }
    return isSingleCityTrip;
  });

  if (matching.length === 0) return null;

  const avgLat =
    matching.reduce((sum, item) => sum + (item.latitude as number), 0) /
    matching.length;
  const avgLng =
    matching.reduce((sum, item) => sum + (item.longitude as number), 0) /
    matching.length;

  return {
    city: dayCity,
    latitude: Number(avgLat.toFixed(5)),
    longitude: Number(avgLng.toFixed(5)),
  };
}

export interface VerifyExistenceOptions {
  destination: string;
  country?: string;
  startDate?: string;
  tripLegs?: readonly TripLeg[] | null;
  hotelOptions?: readonly HotelOption[] | null;
  dayCityByDayNumber?: DayCityMap;
  classics?: readonly ClassicLandmarkRef[];
  interestPlaces?: readonly InterestPlaceRef[];
  wikivoyageSeeExcerpt?: string | null;
  wikivoyageEatExcerpt?: string | null;
  cityAnchors?: readonly CityAnchorPoint[];
  maxRadiusKm?: number;
  isMock?: boolean;
  fetchImpl?: typeof fetch;
}

export interface VerifyExistenceResult {
  days: GeneratedItineraryDayDraft[];
  verifiedCount: number;
  unverifiedCount: number;
  rejectedCount: number;
}

/**
 * Layer 3 · Existence Gate (Porteiro de Existência):
 * Validates every generated attraction and restaurant against Wikidata classics,
 * interest places, Wikivoyage guides, and Photon/OSM geocoder strictly within
 * each day's resolved city radius (<= 25 km).
 * Overwrites wrong coordinates when real coords are confirmed in the day's city,
 * and marks out-of-radius unconfirmed items as `unverified_ai`.
 */
export async function verifyItineraryExistence(
  days: GeneratedItineraryDayDraft[],
  options: VerifyExistenceOptions
): Promise<VerifyExistenceResult> {
  const classics = options.classics ?? [];
  const interestPlaces = options.interestPlaces ?? [];
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxRadiusKm = options.maxRadiusKm ?? DEFAULT_DAY_CITY_RADIUS_KM;

  const knownPlaces: KnownPlaceReference[] = [
    ...classics.map((c) => ({
      name: c.name,
      aliases: c.aliases,
      city: c.city,
      latitude: c.latitude,
      longitude: c.longitude,
      source: "classic" as const,
      description: c.description,
      wikipediaTitle: c.wikipediaTitle,
      url: c.url,
    })),
    ...interestPlaces.map((p) => ({
      name: p.name,
      city: p.city,
      latitude: p.latitude,
      longitude: p.longitude,
      source: "interest_place" as const,
      description: p.description,
      wikipediaTitle: p.wikipediaTitle,
      url: p.url,
    })),
  ];

  // Resolve each day's specific city (never using a concatenated multi-city destination string)
  const fallbackDayCityMap = resolveDayCityMap({
    days,
    startDate: options.startDate,
    destination: options.destination,
    country: options.country,
    tripLegs: options.tripLegs ?? null,
    hotelOptions: options.hotelOptions ?? null,
    knownCities: knownPlaces
      .map((p) => p.city)
      .filter((c): c is string => Boolean(c && c.trim())),
  });

  const resolvedDayCityMap: DayCityMap = {};
  for (const day of days) {
    const explicit = options.dayCityByDayNumber?.[day.dayNumber];
    const fallback = fallbackDayCityMap[day.dayNumber];
    const rawCity = explicit?.city?.trim() || fallback?.city?.trim() || "";
    const splitCity = splitConcatenatedDestinations(
      rawCity,
      explicit?.country || fallback?.country || options.country
    );
    const cleanCity = splitCity[0] || rawCity || options.destination.trim();
    const country =
      explicit?.country?.trim() ||
      fallback?.country?.trim() ||
      options.country?.trim() ||
      undefined;

    const latitude = isValidCoordPair(explicit?.latitude, explicit?.longitude)
      ? explicit!.latitude!
      : isValidCoordPair(fallback?.latitude, fallback?.longitude)
        ? fallback!.latitude!
        : null;
    const longitude = isValidCoordPair(explicit?.latitude, explicit?.longitude)
      ? explicit!.longitude!
      : isValidCoordPair(fallback?.latitude, fallback?.longitude)
        ? fallback!.longitude!
        : null;

    resolvedDayCityMap[day.dayNumber] = {
      city: cleanCity,
      country,
      latitude,
      longitude,
    };
  }

  const distinctCityCount = new Set(
    Object.values(resolvedDayCityMap)
      .map((info) => normalizePlaceKey(info.city))
      .filter(Boolean)
  ).size;
  const isSingleCityTrip = distinctCityCount <= 1;

  // Resolve one strict anchor per day's city (cached by city key, never mixing cities)
  const cityAnchorCache = new Map<string, CityAnchorPoint | null>();
  const dayAnchorByDayNumber = new Map<number, CityAnchorPoint | null>();

  const resolveAnchorForDayInfo = async (
    dayInfo: DayCityInfo
  ): Promise<CityAnchorPoint | null> => {
    if (isValidCoordPair(dayInfo.latitude, dayInfo.longitude)) {
      return {
        city: dayInfo.city,
        latitude: dayInfo.latitude,
        longitude: dayInfo.longitude as number,
      };
    }

    const cacheKey = normalizePlaceKey(dayInfo.city);
    if (cacheKey && cityAnchorCache.has(cacheKey)) {
      return cityAnchorCache.get(cacheKey) ?? null;
    }

    const fromExplicit = findMatchingAnchorFromList(
      dayInfo.city,
      options.cityAnchors ?? [],
      isSingleCityTrip
    );
    if (fromExplicit) {
      if (cacheKey) cityAnchorCache.set(cacheKey, fromExplicit);
      return fromExplicit;
    }

    const fromKnown = deriveAnchorFromKnownPlacesForCity(
      dayInfo.city,
      knownPlaces,
      isSingleCityTrip
    );
    if (fromKnown) {
      if (cacheKey) cityAnchorCache.set(cacheKey, fromKnown);
      return fromKnown;
    }

    if (!options.isMock && dayInfo.city.trim()) {
      const cityQuery = [dayInfo.city, dayInfo.country || options.country]
        .map((s) => (s ?? "").trim())
        .filter(Boolean)
        .join(", ");
      const hits = await queryPhotonPlace({ query: cityQuery, fetchImpl });
      const firstHit = hits[0];
      const geocodedAnchor = firstHit
        ? {
            city: dayInfo.city,
            latitude: firstHit.latitude,
            longitude: firstHit.longitude,
          }
        : null;
      if (cacheKey) cityAnchorCache.set(cacheKey, geocodedAnchor);
      return geocodedAnchor;
    }

    if (cacheKey) cityAnchorCache.set(cacheKey, null);
    return null;
  };

  for (const day of days) {
    const info = resolvedDayCityMap[day.dayNumber];
    const anchor = info ? await resolveAnchorForDayInfo(info) : null;
    dayAnchorByDayNumber.set(day.dayNumber, anchor);
    if (info && anchor && !isValidCoordPair(info.latitude, info.longitude)) {
      resolvedDayCityMap[day.dayNumber] = {
        ...info,
        latitude: anchor.latitude,
        longitude: anchor.longitude,
      };
    }
  }

  const combinedGuideText = [
    options.wikivoyageSeeExcerpt ?? "",
    options.wikivoyageEatExcerpt ?? "",
  ]
    .filter(Boolean)
    .join("\n");

  const attractionDecisions = new Map<string, ExistenceDecision>();
  const diningDecisions = new Map<string, ExistenceDecision>();

  interface PendingGeocodeTask {
    kind: "attraction" | "dining";
    key: string;
    name: string;
    latitude: number;
    longitude: number;
    dayCity: string;
    dayCountry: string;
    dayAnchor: CityAnchorPoint | null;
  }

  const pendingTasks: PendingGeocodeTask[] = [];

  for (const day of days) {
    const dayInfo = resolvedDayCityMap[day.dayNumber] ?? {
      city: options.destination,
      country: options.country,
    };
    const dayAnchor = dayAnchorByDayNumber.get(day.dayNumber) ?? null;
    const dayAnchors: CityAnchorPoint[] = dayAnchor ? [dayAnchor] : [];
    const dayCity = dayInfo.city;
    const dayCountry = dayInfo.country || options.country || "";

    day.attractions.forEach((attr, aIdx) => {
      const aKey = buildGateItemKey(day.dayNumber, attr.name, aIdx);
      const initial = evaluatePlaceExistence({
        name: attr.name,
        kind: "attraction",
        latitude: attr.latitude,
        longitude: attr.longitude,
        knownPlaces,
        wikivoyageText: combinedGuideText,
        cityAnchors: dayAnchors,
        dayCity,
        maxRadiusKm,
      });

      if (
        initial.action === "keep_verified" ||
        initial.action === "reject" ||
        options.isMock
      ) {
        // In deterministic mock mode, items with explicit `verificationStatus: "verified"`
        // from curated fixtures stay verified unless flagged as fabrication/outlier
        if (
          options.isMock &&
          initial.action === "mark_unverified" &&
          attr.verificationStatus === "verified"
        ) {
          attractionDecisions.set(aKey, {
            action: "keep_verified",
            status: "verified",
            matchedBy: "classic",
            reason: "Confirmado no catálogo determinístico.",
          });
        } else {
          attractionDecisions.set(aKey, initial);
        }
      } else {
        pendingTasks.push({
          kind: "attraction",
          key: aKey,
          name: attr.name,
          latitude: attr.latitude,
          longitude: attr.longitude,
          dayCity,
          dayCountry,
          dayAnchor,
        });
      }

      attr.diningOptions.forEach((food, fIdx) => {
        const fKey = buildGateItemKey(day.dayNumber, food.name, aIdx * 100 + fIdx);
        const fInitial = evaluatePlaceExistence({
          name: food.name,
          kind: "dining",
          latitude: food.latitude,
          longitude: food.longitude,
          knownPlaces,
          wikivoyageText: options.wikivoyageEatExcerpt || combinedGuideText,
          cityAnchors: dayAnchors,
          dayCity,
          maxRadiusKm,
        });

        if (
          fInitial.action === "keep_verified" ||
          fInitial.action === "reject" ||
          options.isMock
        ) {
          if (
            options.isMock &&
            fInitial.action === "mark_unverified" &&
            food.verificationStatus === "verified"
          ) {
            diningDecisions.set(fKey, {
              action: "keep_verified",
              status: "verified",
              matchedBy: "wikivoyage",
              reason: "Confirmado no catálogo determinístico.",
            });
          } else {
            diningDecisions.set(fKey, fInitial);
          }
        } else {
          pendingTasks.push({
            kind: "dining",
            key: fKey,
            name: food.name,
            latitude: food.latitude,
            longitude: food.longitude,
            dayCity,
            dayCountry,
            dayAnchor,
          });
        }
      });
    });
  }

  // Run Photon verification strictly scoped to each day's city & anchor coordinates
  for (let i = 0; i < pendingTasks.length; i += MAX_CONCURRENCY) {
    const batch = pendingTasks.slice(i, i + MAX_CONCURRENCY);
    await Promise.all(
      batch.map(async (task) => {
        const daySuffix = [task.dayCity, task.dayCountry]
          .map((s) => s.trim())
          .filter(Boolean)
          .join(", ");
        const query = daySuffix ? `${task.name}, ${daySuffix}` : task.name;
        const hits = await queryPhotonPlace({
          query,
          biasLat: task.dayAnchor?.latitude ?? task.latitude,
          biasLng: task.dayAnchor?.longitude ?? task.longitude,
          fetchImpl,
        });
        const finalDec = evaluatePlaceExistence({
          name: task.name,
          kind: task.kind,
          latitude: task.latitude,
          longitude: task.longitude,
          knownPlaces,
          wikivoyageText:
            task.kind === "dining"
              ? options.wikivoyageEatExcerpt || combinedGuideText
              : combinedGuideText,
          geocoderHits: hits,
          geocoderQueried: true,
          cityAnchors: task.dayAnchor ? [task.dayAnchor] : [],
          dayCity: task.dayCity,
          maxRadiusKm,
        });
        if (task.kind === "attraction") {
          attractionDecisions.set(task.key, finalDec);
        } else {
          diningDecisions.set(task.key, finalDec);
        }
      })
    );
  }

  return applyExistenceGateToDays(
    days,
    { attractions: attractionDecisions, dining: diningDecisions },
    knownPlaces,
    resolvedDayCityMap
  );
}
