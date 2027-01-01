import type {
  GeneratedAttractionDraft,
  GeneratedDiningDraft,
  GeneratedItineraryDayDraft,
} from "./ai";
import { haversineDistanceKm } from "./itinerary";

export type PlaceVerificationStatus = "verified" | "unverified_ai";

export const UNVERIFIED_AI_BADGE_LABEL = "Sugestão da IA · conferir no Maps";

export interface CityAnchorPoint {
  city: string;
  latitude: number;
  longitude: number;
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
}): ExistenceDecision {
  const cleanName = params.name.trim();
  const normalized = normalizePlaceKey(cleanName);
  const anchors = params.cityAnchors ?? [];
  const maxRadiusKm = params.kind === "attraction" ? 45 : 30;
  const hardOutlierKm = params.kind === "attraction" ? 120 : 80;

  if (!normalized || normalized.length < 2 || OBVIOUS_FABRICATION_RE.test(normalized)) {
    return {
      action: "reject",
      status: "unverified_ai",
      matchedBy: "none",
      reason: "Nome identificado como invenção ou preenchimento genérico.",
    };
  }

  // 1. Check Wikidata classics & interest places first (deterministic, highest confidence)
  for (const known of params.knownPlaces) {
    if (!placesMatchByName(cleanName, known.name, known.aliases)) continue;

    let refinedCoords: { latitude: number; longitude: number } | undefined;
    if (
      typeof known.latitude === "number" &&
      typeof known.longitude === "number" &&
      Number.isFinite(known.latitude) &&
      Number.isFinite(known.longitude) &&
      !(known.latitude === 0 && known.longitude === 0)
    ) {
      const dist = haversineDistanceKm(
        params.latitude,
        params.longitude,
        known.latitude,
        known.longitude
      );
      if (!Number.isFinite(dist) || dist > 1.5 || (params.latitude === 0 && params.longitude === 0)) {
        refinedCoords = {
          latitude: Number(known.latitude.toFixed(5)),
          longitude: Number(known.longitude.toFixed(5)),
        };
      }
    }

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

  const distFromCity = minDistanceToAnchorsKm(
    { latitude: params.latitude, longitude: params.longitude },
    anchors
  );

  // 2. Check Wikivoyage human-curated guide text
  if (
    params.wikivoyageText &&
    isMentionedInGuideText(cleanName, params.wikivoyageText) &&
    (distFromCity === null || distFromCity <= hardOutlierKm)
  ) {
    return {
      action: "keep_verified",
      status: "verified",
      matchedBy: "wikivoyage",
      reason: "Confirmado no guia Wikivoyage do destino.",
    };
  }

  // 3. Check external geocoder hits (Photon/OSM) within city radius
  for (const hit of params.geocoderHits ?? []) {
    if (!placesMatchByName(cleanName, hit.name)) continue;
    const hitDist = minDistanceToAnchorsKm(
      { latitude: hit.latitude, longitude: hit.longitude },
      anchors
    );
    if (hitDist !== null && hitDist > maxRadiusKm) continue;

    const currentVsHit = haversineDistanceKm(
      params.latitude,
      params.longitude,
      hit.latitude,
      hit.longitude
    );

    return {
      action: "keep_verified",
      status: "verified",
      matchedBy: "geocoder",
      refinedCoords:
        !Number.isFinite(currentVsHit) || currentVsHit > 0.5
          ? {
              latitude: Number(hit.latitude.toFixed(5)),
              longitude: Number(hit.longitude.toFixed(5)),
            }
          : undefined,
      reason: "Confirmado no geocodificador geográfico (Photon/OSM) dentro do destino.",
    };
  }

  // 4. Reject obvious coordinate outliers that have zero external confirmation
  if (distFromCity !== null && distFromCity > hardOutlierKm) {
    return {
      action: "reject",
      status: "unverified_ai",
      matchedBy: "none",
      reason: "Local fora do raio da cidade e sem confirmação externa.",
    };
  }

  // 5. No external confirmation found -> keep transparently flagged as AI suggestion to double-check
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
  fallbackClassics: readonly KnownPlaceReference[] = []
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

  const unusedClassics = fallbackClassics.filter(
    (c) =>
      c.source === "classic" &&
      typeof c.latitude === "number" &&
      typeof c.longitude === "number" &&
      !usedNames.has(normalizePlaceKey(c.name))
  );
  let classicCursor = 0;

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
        // Substitute with an unused verified classic if available and day has room
        if (classicCursor < unusedClassics.length) {
          const replacement = unusedClassics[classicCursor];
          classicCursor += 1;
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
