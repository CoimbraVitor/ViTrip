import { resolvePortugueseCountryName } from "./countries";
import { resolveCountryFromNameOrCode } from "./passport";

export type PlaceSearchMode = "city" | "address";

export interface PlaceSuggestion {
  id: string;
  label: string;
  primaryText: string;
  secondaryText: string;
  city: string;
  country: string;
  countryCode: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    district?: string;
    locality?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
}

const ISO2_REGEX = /^[A-Z]{2}$/;

const SETTLEMENT_TYPES = new Set([
  "city",
  "town",
  "village",
  "municipality",
  "district",
  "locality",
]);

const SETTLEMENT_PLACE_VALUES = new Set([
  "city",
  "town",
  "village",
  "municipality",
  "district",
  "locality",
  "borough",
  "suburb",
  "hamlet",
]);

const ALLOWED_SETTLEMENT_OSM_KEYS = new Set(["place", "boundary"]);

interface MockPlaceRecord {
  suggestion: PlaceSuggestion;
  isCity: boolean;
  aliases?: readonly string[];
}

const MOCK_PLACE_RECORDS: readonly MockPlaceRecord[] = [
  {
    isCity: true,
    suggestion: {
      id: "mock-lisboa-city",
      label: "Lisboa, Portugal",
      primaryText: "Lisboa",
      secondaryText: "Lisboa, Portugal",
      city: "Lisboa",
      country: "Portugal",
      countryCode: "PT",
      address: "Lisboa, Portugal",
      latitude: 38.7223,
      longitude: -9.1393,
    },
    aliases: ["Lisbon"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-sintra-city",
      label: "Sintra, Portugal",
      primaryText: "Sintra",
      secondaryText: "Lisboa, Portugal",
      city: "Sintra",
      country: "Portugal",
      countryCode: "PT",
      address: "Sintra, Portugal",
      latitude: 38.798,
      longitude: -9.3881,
    },
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-porto-city",
      label: "Porto, Portugal",
      primaryText: "Porto",
      secondaryText: "Norte, Portugal",
      city: "Porto",
      country: "Portugal",
      countryCode: "PT",
      address: "Porto, Portugal",
      latitude: 41.1579,
      longitude: -8.6291,
    },
    aliases: ["Oporto"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-londres-city",
      label: "Londres, Inglaterra, Reino Unido",
      primaryText: "Londres",
      secondaryText: "Inglaterra, Reino Unido",
      city: "Londres",
      country: "Reino Unido",
      countryCode: "GB",
      address: "Londres, Reino Unido",
      latitude: 51.5074,
      longitude: -0.1278,
    },
    aliases: ["London"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-edimburgo-city",
      label: "Edimburgo, Escócia, Reino Unido",
      primaryText: "Edimburgo",
      secondaryText: "Escócia, Reino Unido",
      city: "Edimburgo",
      country: "Reino Unido",
      countryCode: "GB",
      address: "Edimburgo, Reino Unido",
      latitude: 55.9533,
      longitude: -3.1883,
    },
    aliases: ["Edinburgh"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-montevideu-city",
      label: "Montevidéu, Uruguai",
      primaryText: "Montevidéu",
      secondaryText: "Montevidéu, Uruguai",
      city: "Montevidéu",
      country: "Uruguai",
      countryCode: "UY",
      address: "Montevidéu, Uruguai",
      latitude: -34.9011,
      longitude: -56.1645,
    },
    aliases: ["Montevideo"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-punta-del-este-city",
      label: "Punta del Este, Maldonado, Uruguai",
      primaryText: "Punta del Este",
      secondaryText: "Maldonado, Uruguai",
      city: "Punta del Este",
      country: "Uruguai",
      countryCode: "UY",
      address: "Punta del Este, Uruguai",
      latitude: -34.9667,
      longitude: -54.95,
    },
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-paris-city",
      label: "Paris, França",
      primaryText: "Paris",
      secondaryText: "Île-de-France, França",
      city: "Paris",
      country: "França",
      countryCode: "FR",
      address: "Paris, França",
      latitude: 48.8566,
      longitude: 2.3522,
    },
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-roma-city",
      label: "Roma, Itália",
      primaryText: "Roma",
      secondaryText: "Lazio, Itália",
      city: "Roma",
      country: "Itália",
      countryCode: "IT",
      address: "Roma, Itália",
      latitude: 41.9028,
      longitude: 12.4964,
    },
    aliases: ["Rome"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-madrid-city",
      label: "Madri, Espanha",
      primaryText: "Madri",
      secondaryText: "Comunidade de Madri, Espanha",
      city: "Madri",
      country: "Espanha",
      countryCode: "ES",
      address: "Madri, Espanha",
      latitude: 40.4168,
      longitude: -3.7038,
    },
    aliases: ["Madrid"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-tokyo-city",
      label: "Tóquio, Japão",
      primaryText: "Tóquio",
      secondaryText: "Kanto, Japão",
      city: "Tóquio",
      country: "Japão",
      countryCode: "JP",
      address: "Tóquio, Japão",
      latitude: 35.6762,
      longitude: 139.6503,
    },
    aliases: ["Tokyo"],
  },
  {
    isCity: true,
    suggestion: {
      id: "mock-ny-city",
      label: "Nova York, Estados Unidos",
      primaryText: "Nova York",
      secondaryText: "Nova York, Estados Unidos",
      city: "Nova York",
      country: "Estados Unidos",
      countryCode: "US",
      address: "Nova York, Estados Unidos",
      latitude: 40.7128,
      longitude: -74.006,
    },
    aliases: ["New York", "NYC"],
  },
  {
    isCity: false,
    suggestion: {
      id: "mock-hotel-avenida",
      label: "Rua 1º de Dezembro, 123, Lisboa, Portugal",
      primaryText: "Hotel Avenida Palace · Rua 1º de Dezembro, 123",
      secondaryText: "Baixa, Lisboa, Portugal",
      city: "Lisboa",
      country: "Portugal",
      countryCode: "PT",
      address: "Rua 1º de Dezembro, 123, 1200-359 Lisboa, Portugal",
      latitude: 38.7155,
      longitude: -9.1419,
    },
  },
  {
    isCity: false,
    suggestion: {
      id: "mock-hotel-tivoli",
      label: "Av. da Liberdade, 185, Lisboa, Portugal",
      primaryText: "Tivoli Avenida Liberdade · Av. da Liberdade, 185",
      secondaryText: "Santo António, Lisboa, Portugal",
      city: "Lisboa",
      country: "Portugal",
      countryCode: "PT",
      address: "Av. da Liberdade, 185, 1269-050 Lisboa, Portugal",
      latitude: 38.7204,
      longitude: -9.1462,
    },
  },
  {
    isCity: false,
    suggestion: {
      id: "mock-castelo-sao-jorge",
      label: "Castelo de São Jorge, Rua de Santa Cruz do Castelo, Lisboa",
      primaryText: "Castelo de São Jorge",
      secondaryText: "Santa Maria Maior, Lisboa, Portugal",
      city: "Lisboa",
      country: "Portugal",
      countryCode: "PT",
      address: "R. de Santa Cruz do Castelo, 1100-129 Lisboa, Portugal",
      latitude: 38.7139,
      longitude: -9.1334,
    },
  },
  {
    isCity: false,
    suggestion: {
      id: "mock-torre-eiffel",
      label: "Torre Eiffel, Champ de Mars, Paris, França",
      primaryText: "Torre Eiffel",
      secondaryText: "7º arrondissement, Paris, França",
      city: "Paris",
      country: "França",
      countryCode: "FR",
      address: "Champ de Mars, 5 Av. Anatole France, 75007 Paris, França",
      latitude: 48.8584,
      longitude: 2.2945,
    },
  },
];

export const MOCK_PLACES: readonly PlaceSuggestion[] = MOCK_PLACE_RECORDS.map(
  (record) => record.suggestion
);

export function foldPlaceText(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeCountryCode(
  raw: string | null | undefined
): string | undefined {
  const normalized = (raw ?? "").trim().toUpperCase();
  if (!ISO2_REGEX.test(normalized)) {
    return undefined;
  }
  return normalized;
}

/**
 * Resolves the effective ISO-2 country filter for a search request.
 * Explicit `countryCode` always wins. In `mode === "city"`, if only a
 * country name hint (e.g. "Reino Unido") was sent, resolves it to ISO-2
 * ("GB") so strict country filtering still applies without polluting the query.
 */
export function resolveEffectiveCountryCode(options: {
  mode: PlaceSearchMode;
  countryCode?: string | null;
  countryHint?: string | null;
}): string | undefined {
  const explicit = normalizeCountryCode(options.countryCode);
  if (explicit) return explicit;

  if (options.mode === "city" && options.countryHint?.trim()) {
    return resolveCountryFromNameOrCode(options.countryHint)?.code;
  }

  return undefined;
}

/**
 * Validates whether a Photon GeoJSON feature represents a real urban
 * settlement (city, town, village, municipality, district, locality) and
 * strictly rejects churches, embassies, streets, houses, shops, restaurants
 * and any other non-settlement POI.
 */
export function isUrbanSettlementFeature(feature: PhotonFeature): boolean {
  const p = feature.properties;
  if (!p) return false;

  if (p.housenumber?.trim() || p.street?.trim()) {
    return false;
  }

  const type = p.type?.trim().toLowerCase() ?? "";
  const osmKey = p.osm_key?.trim().toLowerCase() ?? "";
  const osmValue = p.osm_value?.trim().toLowerCase() ?? "";

  if (osmKey && !ALLOWED_SETTLEMENT_OSM_KEYS.has(osmKey)) {
    return false;
  }

  if (type && !SETTLEMENT_TYPES.has(type)) {
    return false;
  }

  if (osmKey === "place") {
    return SETTLEMENT_PLACE_VALUES.has(osmValue);
  }

  if (osmKey === "boundary") {
    return (
      (osmValue === "" || osmValue === "administrative") &&
      SETTLEMENT_TYPES.has(type)
    );
  }

  return SETTLEMENT_TYPES.has(type);
}

export function matchesCountryCodeFilter(
  feature: PhotonFeature,
  countryCode?: string
): boolean {
  const target = normalizeCountryCode(countryCode);
  if (!target) return true;
  const featureCode = normalizeCountryCode(feature.properties?.countrycode);
  return featureCode === target;
}

export function buildPhotonSearchUrl(params: {
  query: string;
  mode: PlaceSearchMode;
  countryHint?: string;
  countryCode?: string;
}): URL {
  const cleanQuery = params.query.trim();
  const cleanHint = (params.countryHint ?? "").trim();

  const photonUrl = new URL("https://photon.komoot.io/api/");

  if (params.mode === "city") {
    // Never concatenate localized country names (e.g. "Reino Unido") in city mode,
    // as Photon matches churches/embassies containing those words worldwide.
    photonUrl.searchParams.set("q", cleanQuery);
    photonUrl.searchParams.set("limit", "15");
    // Photon supports default/en/de/fr (lang=pt returns HTTP 400); default keeps native local names.
    photonUrl.searchParams.set("lang", "default");
    photonUrl.searchParams.append("layer", "city");
    photonUrl.searchParams.append("layer", "locality");
    return photonUrl;
  }

  const fullQuery =
    cleanHint && !foldPlaceText(cleanQuery).includes(foldPlaceText(cleanHint))
      ? `${cleanQuery}, ${cleanHint}`
      : cleanQuery;

  photonUrl.searchParams.set("q", fullQuery);
  photonUrl.searchParams.set(
    "limit",
    normalizeCountryCode(params.countryCode) ? "12" : "6"
  );
  photonUrl.searchParams.set("lang", "default");
  return photonUrl;
}

export function formatPhotonFeature(
  feature: PhotonFeature,
  index: number,
  mode: PlaceSearchMode
): PlaceSuggestion | null {
  if (mode === "city" && !isUrbanSettlementFeature(feature)) {
    return null;
  }

  const coords = feature.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [longitude, latitude] = coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const p = feature.properties ?? {};
  const countryCode =
    normalizeCountryCode(p.countrycode) ??
    resolveCountryFromNameOrCode(p.country)?.code ??
    "";
  const country = resolvePortugueseCountryName(
    p.country || countryCode || ""
  );
  const rawCity = p.city || p.town || p.village || "";
  const streetLine = [p.street, p.housenumber].filter(Boolean).join(", ");

  const primaryText =
    mode === "city"
      ? p.name || rawCity || p.locality || p.district || ""
      : p.name || streetLine || rawCity || country;

  if (!primaryText) return null;

  const resolvedCity = mode === "city" ? primaryText : rawCity;

  const secondaryParts = [
    mode !== "city" && streetLine && streetLine !== primaryText
      ? streetLine
      : "",
    rawCity && rawCity !== primaryText ? rawCity : "",
    p.state && p.state !== rawCity && p.state !== primaryText ? p.state : "",
    country && country !== primaryText ? country : "",
  ].filter(Boolean);

  const secondaryText = secondaryParts.join(", ");
  const addressParts = [
    p.name && p.name !== streetLine && mode !== "city" ? p.name : "",
    mode !== "city" ? streetLine : "",
    rawCity && rawCity !== p.name ? rawCity : "",
    mode !== "city" ? p.postcode || "" : "",
    country,
  ].filter(Boolean);

  const address =
    mode === "city"
      ? [primaryText, country].filter(Boolean).join(", ")
      : addressParts.join(", ") || primaryText;
  const label = secondaryText ? `${primaryText}, ${secondaryText}` : primaryText;

  return {
    id: `${p.osm_type ?? "f"}-${p.osm_id ?? index}-${latitude.toFixed(4)}`,
    label,
    primaryText,
    secondaryText,
    city: resolvedCity,
    country,
    countryCode,
    address,
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export function filterAndFormatPhotonFeatures(
  features: readonly PhotonFeature[],
  options: {
    mode: PlaceSearchMode;
    countryCode?: string;
    maxResults?: number;
  }
): PlaceSuggestion[] {
  const targetCountryCode = normalizeCountryCode(options.countryCode);
  const maxResults = options.maxResults ?? (options.mode === "city" ? 8 : 6);
  const seen = new Set<string>();
  const results: PlaceSuggestion[] = [];

  for (let i = 0; i < features.length; i += 1) {
    const feature = features[i];
    if (options.mode === "city" && !isUrbanSettlementFeature(feature)) {
      continue;
    }
    if (!matchesCountryCodeFilter(feature, targetCountryCode)) {
      continue;
    }

    const formatted = formatPhotonFeature(feature, i, options.mode);
    if (!formatted) continue;

    const dedupeKey =
      options.mode === "city"
        ? `${foldPlaceText(formatted.city)}|${foldPlaceText(
            feature.properties?.state ?? ""
          )}|${formatted.countryCode}`
        : `${foldPlaceText(formatted.label)}|${formatted.countryCode}`;

    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    results.push(formatted);

    if (results.length >= maxResults) {
      break;
    }
  }

  return results;
}

export function searchMockPlaces(
  query: string,
  mode: PlaceSearchMode,
  countryCode?: string
): PlaceSuggestion[] {
  const needle = foldPlaceText(query);
  if (!needle) return [];

  const targetCountryCode = normalizeCountryCode(countryCode);

  const matches = MOCK_PLACE_RECORDS.filter((record) => {
    if (mode === "city" && !record.isCity) {
      return false;
    }
    if (targetCountryCode && record.suggestion.countryCode !== targetCountryCode) {
      return false;
    }

    const p = record.suggestion;
    const hay = foldPlaceText(
      [
        p.primaryText,
        p.secondaryText,
        p.address,
        p.city,
        p.country,
        ...(record.aliases ?? []),
      ].join(" ")
    );
    return hay.includes(needle);
  });

  if (mode === "city") {
    matches.sort((a, b) => {
      const aPrimary = foldPlaceText(a.suggestion.city);
      const bPrimary = foldPlaceText(b.suggestion.city);
      const aAlias = (a.aliases ?? []).some((alias) =>
        foldPlaceText(alias).startsWith(needle)
      );
      const bAlias = (b.aliases ?? []).some((alias) =>
        foldPlaceText(alias).startsWith(needle)
      );
      const aStarts = aPrimary.startsWith(needle) || aAlias ? 0 : 1;
      const bStarts = bPrimary.startsWith(needle) || bAlias ? 0 : 1;
      return aStarts - bStarts;
    });
  }

  return matches.map((record) => record.suggestion);
}
