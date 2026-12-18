import type { AlertSource } from "@/domain/ai";
import { splitCompositeDestinations } from "@/domain/travel-pulse";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; travel-curation)";
const GEOCODE_TIMEOUT_MS = 2500;
const OVERPASS_TIMEOUT_MS = 3500;
const MAX_EXCERPT_CHARS = 1800;

interface OverpassElement {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function geocodeCityQuick(
  city: string,
  country?: string
): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);
  try {
    const query = [city, country].filter(Boolean).join(", ");
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "1");

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const coords = json.features?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    return { lat: coords[1], lng: coords[0] };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOsmPlacesAround(
  cityLabel: string,
  lat: number,
  lng: number,
  maxItems = 18
): Promise<{ lines: string[]; source: AlertSource } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
  try {
    // Query real, named restaurants/cafes/fast_food/bars with cuisine or address near city center
    const query = `[out:json][timeout:3];
(
  node["amenity"~"^(restaurant|cafe|fast_food|bar)$"]["name"]["cuisine"](around:3500,${lat.toFixed(4)},${lng.toFixed(4)});
  node["amenity"~"^(restaurant|cafe)$"]["name"]["website"](around:3500,${lat.toFixed(4)},${lng.toFixed(4)});
);
out body ${maxItems * 2};`;

    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { elements?: OverpassElement[] };
    const seen = new Set<string>();
    const lines: string[] = [];

    for (const el of json.elements ?? []) {
      const name = el.tags?.name?.trim();
      if (!name || name.length < 2) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const amenity = el.tags?.amenity ?? "restaurant";
      const cuisine = el.tags?.cuisine?.replace(/;/g, ", ") ?? "";
      const street = el.tags?.["addr:street"] ?? "";
      const num = el.tags?.["addr:housenumber"] ?? "";
      const addr = [street, num].filter(Boolean).join(" ");
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      const coordStr =
        typeof elLat === "number" && typeof elLng === "number"
          ? ` (${elLat.toFixed(4)}, ${elLng.toFixed(4)})`
          : "";

      const meta = [amenity, cuisine, addr].filter(Boolean).join(" · ");
      lines.push(`- ${name}${meta ? ` [${meta}]` : ""}${coordStr}`);
      if (lines.length >= maxItems) break;
    }

    if (lines.length < 3) return null;

    return {
      lines,
      source: {
        title: `OpenStreetMap · Restaurantes em ${cityLabel}`,
        url: `https://www.openstreetmap.org/#map=14/${lat.toFixed(4)}/${lng.toFixed(4)}`,
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface OsmDiningBundle {
  excerpt: string | null;
  sources: AlertSource[];
}

/**
 * Fetches real, verified local restaurants and cafés from OpenStreetMap (Overpass API)
 * to ground dining recommendations with 100% free, keyless real-world data.
 */
export async function fetchOsmDiningDirectory(params: {
  destination: string;
  country?: string;
  anchorCoords?: Array<{ city?: string; lat: number; lng: number }>;
  isMock?: boolean;
}): Promise<OsmDiningBundle> {
  if (params.isMock) {
    return { excerpt: null, sources: [] };
  }

  const targets: Array<{ label: string; lat: number; lng: number }> = [];

  for (const anchor of params.anchorCoords ?? []) {
    if (
      Number.isFinite(anchor.lat) &&
      Number.isFinite(anchor.lng) &&
      !(anchor.lat === 0 && anchor.lng === 0)
    ) {
      const label = anchor.city?.trim() || params.destination;
      if (!targets.some((t) => t.label.toLowerCase() === label.toLowerCase())) {
        targets.push({ label, lat: anchor.lat, lng: anchor.lng });
      }
    }
  }

  if (targets.length === 0) {
    const cities = splitCompositeDestinations(params.destination).slice(0, 2);
    const geocoded = await Promise.all(
      cities.map(async (city) => {
        const pt = await geocodeCityQuick(city, params.country);
        return pt ? { label: city, ...pt } : null;
      })
    );
    for (const g of geocoded) {
      if (g) targets.push(g);
    }
  }

  if (targets.length === 0) return { excerpt: null, sources: [] };

  const selectedTargets = targets.slice(0, 2);
  const perCityItems = selectedTargets.length === 1 ? 18 : 11;

  const bundles = await Promise.all(
    selectedTargets.map((t) =>
      fetchOsmPlacesAround(t.label, t.lat, t.lng, perCityItems)
    )
  );

  const valid = bundles.filter(
    (b): b is { lines: string[]; source: AlertSource } => b !== null
  );
  if (valid.length === 0) return { excerpt: null, sources: [] };

  const excerpt = valid
    .map(
      (b, idx) =>
        `### Restaurantes e cafés reais no OpenStreetMap (${selectedTargets[idx]?.label ?? params.destination}):\n${b.lines.join("\n")}`
    )
    .join("\n\n")
    .slice(0, MAX_EXCERPT_CHARS);

  return {
    excerpt,
    sources: valid.map((b) => b.source),
  };
}
