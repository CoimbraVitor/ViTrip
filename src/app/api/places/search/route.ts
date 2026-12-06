import { NextResponse } from "next/server";
import { resolvePortugueseCountryName } from "@/domain/countries";
import { isMockAiEnabled } from "@/infrastructure/ai/resolve-ai-config";

export interface PlaceSuggestion {
  id: string;
  label: string;
  primaryText: string;
  secondaryText: string;
  city: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
}

const MOCK_PLACES: readonly PlaceSuggestion[] = [
  {
    id: "mock-lisboa-city",
    label: "Lisboa, Portugal",
    primaryText: "Lisboa",
    secondaryText: "Lisboa, Portugal",
    city: "Lisboa",
    country: "Portugal",
    address: "Lisboa, Portugal",
    latitude: 38.7223,
    longitude: -9.1393,
  },
  {
    id: "mock-sintra-city",
    label: "Sintra, Portugal",
    primaryText: "Sintra",
    secondaryText: "Lisboa, Portugal",
    city: "Sintra",
    country: "Portugal",
    address: "Sintra, Portugal",
    latitude: 38.798,
    longitude: -9.3881,
  },
  {
    id: "mock-porto-city",
    label: "Porto, Portugal",
    primaryText: "Porto",
    secondaryText: "Norte, Portugal",
    city: "Porto",
    country: "Portugal",
    address: "Porto, Portugal",
    latitude: 41.1579,
    longitude: -8.6291,
  },
  {
    id: "mock-paris-city",
    label: "Paris, França",
    primaryText: "Paris",
    secondaryText: "Île-de-France, França",
    city: "Paris",
    country: "França",
    address: "Paris, França",
    latitude: 48.8566,
    longitude: 2.3522,
  },
  {
    id: "mock-roma-city",
    label: "Roma, Itália",
    primaryText: "Roma",
    secondaryText: "Lazio, Itália",
    city: "Roma",
    country: "Itália",
    address: "Roma, Itália",
    latitude: 41.9028,
    longitude: 12.4964,
  },
  {
    id: "mock-madrid-city",
    label: "Madri, Espanha",
    primaryText: "Madri",
    secondaryText: "Comunidade de Madri, Espanha",
    city: "Madri",
    country: "Espanha",
    address: "Madri, Espanha",
    latitude: 40.4168,
    longitude: -3.7038,
  },
  {
    id: "mock-tokyo-city",
    label: "Tóquio, Japão",
    primaryText: "Tóquio",
    secondaryText: "Kanto, Japão",
    city: "Tóquio",
    country: "Japão",
    address: "Tóquio, Japão",
    latitude: 35.6762,
    longitude: 139.6503,
  },
  {
    id: "mock-ny-city",
    label: "Nova York, Estados Unidos",
    primaryText: "Nova York",
    secondaryText: "Nova York, Estados Unidos",
    city: "Nova York",
    country: "Estados Unidos",
    address: "Nova York, Estados Unidos",
    latitude: 40.7128,
    longitude: -74.006,
  },
  {
    id: "mock-hotel-avenida",
    label: "Rua 1º de Dezembro, 123, Lisboa, Portugal",
    primaryText: "Hotel Avenida Palace · Rua 1º de Dezembro, 123",
    secondaryText: "Baixa, Lisboa, Portugal",
    city: "Lisboa",
    country: "Portugal",
    address: "Rua 1º de Dezembro, 123, 1200-359 Lisboa, Portugal",
    latitude: 38.7155,
    longitude: -9.1419,
  },
  {
    id: "mock-hotel-tivoli",
    label: "Av. da Liberdade, 185, Lisboa, Portugal",
    primaryText: "Tivoli Avenida Liberdade · Av. da Liberdade, 185",
    secondaryText: "Santo António, Lisboa, Portugal",
    city: "Lisboa",
    country: "Portugal",
    address: "Av. da Liberdade, 185, 1269-050 Lisboa, Portugal",
    latitude: 38.7204,
    longitude: -9.1462,
  },
  {
    id: "mock-castelo-sao-jorge",
    label: "Castelo de São Jorge, Rua de Santa Cruz do Castelo, Lisboa",
    primaryText: "Castelo de São Jorge",
    secondaryText: "Santa Maria Maior, Lisboa, Portugal",
    city: "Lisboa",
    country: "Portugal",
    address: "R. de Santa Cruz do Castelo, 1100-129 Lisboa, Portugal",
    latitude: 38.7139,
    longitude: -9.1334,
  },
  {
    id: "mock-torre-eiffel",
    label: "Torre Eiffel, Champ de Mars, Paris, França",
    primaryText: "Torre Eiffel",
    secondaryText: "7º arrondissement, Paris, França",
    city: "Paris",
    country: "França",
    address: "Champ de Mars, 5 Av. Anatole France, 75007 Paris, França",
    latitude: 48.8584,
    longitude: 2.2945,
  },
];

function fold(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function searchMockPlaces(query: string, mode: string): PlaceSuggestion[] {
  const needle = fold(query);
  const matches = MOCK_PLACES.filter((p) => {
    const hay = fold(`${p.primaryText} ${p.secondaryText} ${p.address} ${p.city} ${p.country}`);
    return hay.includes(needle);
  });

  if (mode === "city") {
    return matches.sort((a, b) => {
      const aCity = a.id.endsWith("-city") ? 0 : 1;
      const bCity = b.id.endsWith("-city") ? 0 : 1;
      return aCity - bCity;
    });
  }
  return matches;
}

function formatPhotonFeature(
  feature: PhotonFeature,
  index: number,
  mode: string
): PlaceSuggestion | null {
  const coords = feature.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [longitude, latitude] = coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const p = feature.properties ?? {};
  const city = p.city || p.town || p.village || "";
  const country = resolvePortugueseCountryName(p.country || p.countrycode || "");
  const streetLine = [p.street, p.housenumber].filter(Boolean).join(", ");

  const primaryText =
    mode === "city"
      ? p.name || city || streetLine || country
      : p.name || streetLine || city || country;

  if (!primaryText) return null;

  const secondaryParts = [
    streetLine && streetLine !== primaryText ? streetLine : "",
    city && city !== primaryText ? city : "",
    p.state && p.state !== city && p.state !== primaryText ? p.state : "",
    country && country !== primaryText ? country : "",
  ].filter(Boolean);

  const secondaryText = secondaryParts.join(", ");
  const addressParts = [
    p.name && p.name !== streetLine && mode !== "city" ? p.name : "",
    streetLine,
    city && city !== p.name ? city : "",
    p.postcode || "",
    country,
  ].filter(Boolean);

  const address = addressParts.join(", ") || primaryText;
  const label = secondaryText ? `${primaryText}, ${secondaryText}` : primaryText;

  return {
    id: `${p.osm_type ?? "f"}-${p.osm_id ?? index}-${latitude.toFixed(4)}`,
    label,
    primaryText,
    secondaryText,
    city: city || (mode === "city" ? primaryText : ""),
    country,
    address,
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const mode = searchParams.get("mode") === "city" ? "city" : "address";
  const countryHint = (searchParams.get("country") ?? "").trim();

  if (query.length < 2 || query.length > 160) {
    return NextResponse.json({ results: [], unavailable: false });
  }

  if (isMockAiEnabled()) {
    return NextResponse.json({
      results: searchMockPlaces(query, mode).slice(0, 6),
      unavailable: false,
      mock: true,
    });
  }

  const fullQuery =
    countryHint && !fold(query).includes(fold(countryHint))
      ? `${query}, ${countryHint}`
      : query;

  const photonUrl = new URL("https://photon.komoot.io/api/");
  photonUrl.searchParams.set("q", fullQuery);
  photonUrl.searchParams.set("limit", "6");
  // Photon supports default/en/de/fr (lang=pt returns HTTP 400); default keeps native local names
  photonUrl.searchParams.set("lang", "default");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(photonUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "ViTrip/1.0 (https://vitrip.app)",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ results: [], unavailable: true });
    }

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const results: PlaceSuggestion[] = [];

    for (let i = 0; i < (data.features ?? []).length; i += 1) {
      const formatted = formatPhotonFeature(data.features![i], i, mode);
      if (!formatted) continue;
      const dedupeKey = fold(formatted.label);
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      results.push(formatted);
    }

    return NextResponse.json({ results, unavailable: false });
  } catch {
    return NextResponse.json({ results: [], unavailable: true });
  } finally {
    clearTimeout(timer);
  }
}
