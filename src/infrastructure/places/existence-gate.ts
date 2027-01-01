import type {
  ClassicLandmarkRef,
  GeneratedItineraryDayDraft,
  InterestPlaceRef,
} from "@/domain/ai";
import {
  applyExistenceGateToDays,
  buildGateItemKey,
  evaluatePlaceExistence,
  type CityAnchorPoint,
  type ExistenceDecision,
  type GeocoderPlaceHit,
  type KnownPlaceReference,
} from "@/domain/existence-gate";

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
    if (
      typeof params.biasLat === "number" &&
      typeof params.biasLng === "number" &&
      Number.isFinite(params.biasLat) &&
      Number.isFinite(params.biasLng)
    ) {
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
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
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

function deriveCityAnchors(params: {
  destination: string;
  classics: readonly ClassicLandmarkRef[];
  interestPlaces: readonly InterestPlaceRef[];
  explicitAnchors?: readonly CityAnchorPoint[];
}): CityAnchorPoint[] {
  const anchors: CityAnchorPoint[] = [...(params.explicitAnchors ?? [])];
  const seenCities = new Set(anchors.map((a) => a.city.toLowerCase()));

  for (const item of [...params.classics, ...params.interestPlaces]) {
    if (
      typeof item.latitude !== "number" ||
      typeof item.longitude !== "number" ||
      !Number.isFinite(item.latitude) ||
      !Number.isFinite(item.longitude)
    ) {
      continue;
    }
    const cityLabel = (item.city || params.destination).trim();
    const key = cityLabel.toLowerCase();
    if (seenCities.has(key)) continue;
    seenCities.add(key);
    anchors.push({
      city: cityLabel,
      latitude: item.latitude,
      longitude: item.longitude,
    });
  }

  return anchors;
}

export interface VerifyExistenceOptions {
  destination: string;
  country?: string;
  classics?: readonly ClassicLandmarkRef[];
  interestPlaces?: readonly InterestPlaceRef[];
  wikivoyageSeeExcerpt?: string | null;
  wikivoyageEatExcerpt?: string | null;
  cityAnchors?: readonly CityAnchorPoint[];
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
 * interest places, Wikivoyage guides, and Photon/OSM geocoder within city radius.
 * Rejects/substitutes clear fabrications and transparently marks unconfirmed items
 * as `unverified_ai` ("Sugestão da IA · conferir no Maps").
 */
export async function verifyItineraryExistence(
  days: GeneratedItineraryDayDraft[],
  options: VerifyExistenceOptions
): Promise<VerifyExistenceResult> {
  const classics = options.classics ?? [];
  const interestPlaces = options.interestPlaces ?? [];
  const fetchImpl = options.fetchImpl ?? fetch;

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

  const cityAnchors = deriveCityAnchors({
    destination: options.destination,
    classics,
    interestPlaces,
    explicitAnchors: options.cityAnchors,
  });

  // If no anchors were derived yet in live mode, geocode the primary destination once
  if (cityAnchors.length === 0 && !options.isMock) {
    const destQuery = [options.destination, options.country]
      .filter(Boolean)
      .join(", ");
    const hits = await queryPhotonPlace({ query: destQuery, fetchImpl });
    if (hits[0]) {
      cityAnchors.push({
        city: options.destination,
        latitude: hits[0].latitude,
        longitude: hits[0].longitude,
      });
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
  }

  const pendingTasks: PendingGeocodeTask[] = [];

  for (const day of days) {
    day.attractions.forEach((attr, aIdx) => {
      const aKey = buildGateItemKey(day.dayNumber, attr.name, aIdx);
      const initial = evaluatePlaceExistence({
        name: attr.name,
        kind: "attraction",
        latitude: attr.latitude,
        longitude: attr.longitude,
        knownPlaces,
        wikivoyageText: combinedGuideText,
        cityAnchors,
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
          cityAnchors,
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
          });
        }
      });
    });
  }

  // Run Photon verification with capped concurrency for unconfirmed live items
  const destSuffix = [options.destination, options.country]
    .filter(Boolean)
    .join(", ");

  for (let i = 0; i < pendingTasks.length; i += MAX_CONCURRENCY) {
    const batch = pendingTasks.slice(i, i + MAX_CONCURRENCY);
    await Promise.all(
      batch.map(async (task) => {
        const query = destSuffix ? `${task.name}, ${destSuffix}` : task.name;
        const hits = await queryPhotonPlace({
          query,
          biasLat: task.latitude,
          biasLng: task.longitude,
          fetchImpl,
        });
        const finalDec = evaluatePlaceExistence({
          name: task.name,
          kind: task.kind,
          latitude: task.latitude,
          longitude: task.longitude,
          knownPlaces,
          wikivoyageText: combinedGuideText,
          geocoderHits: hits,
          geocoderQueried: true,
          cityAnchors,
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
    knownPlaces
  );
}
