import type { GeneratedItineraryDayDraft } from "@/domain/ai";

const COASTAL_REGEX =
  /\b(praia|playa|beach|rambla|costa|orla|porto|puerto|p[ií]er|farol|faro|ilha|isla|mirante|mirador|balne[aá]rio|punta|ba[ií]a|bah[ií]a|enseada|cal[cç]ad[aã]o|costanera|marina|dique)\b/i;

export function isCoastalAttractionName(name: string): boolean {
  return COASTAL_REGEX.test(name);
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_key?: string;
    osm_value?: string;
    name?: string;
  };
}

async function geocodeTerrestrialPoint(
  query: string,
  biasLat: number,
  biasLng: number
): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "3");
    url.searchParams.set("lang", "default");
    if (Number.isFinite(biasLat) && Number.isFinite(biasLng)) {
      url.searchParams.set("lat", String(biasLat));
      url.searchParams.set("lon", String(biasLng));
    }

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { features?: PhotonFeature[] };
    const features = json.features ?? [];
    // Prefer land/access/street/tourism features over raw water bodies
    const preferred =
      features.find((f) => {
        const key = f.properties?.osm_key ?? "";
        const val = f.properties?.osm_value ?? "";
        if (key === "waterway" || val === "water" || val === "bay" || val === "sea") {
          return false;
        }
        return Array.isArray(f.geometry?.coordinates);
      }) ?? features[0];

    const coords = preferred?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    const [lng, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Refines AI-generated coordinates for coastal/beach/waterfront attractions using Photon
 * geocoding so pins stay on terrestrial access points (orla/calçadão) instead of drifting into the sea.
 * Non-blocking and fail-safe: returns original coordinates if geocoding times out or strays > 20 km.
 */
export async function refineCoastalAttractionCoordinates(
  days: GeneratedItineraryDayDraft[],
  options: {
    destination: string;
    country?: string;
    isMock?: boolean;
  }
): Promise<GeneratedItineraryDayDraft[]> {
  if (options.isMock) return days;

  const destinationSuffix = [options.destination, options.country]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(", ");

  const tasks: Array<() => Promise<void>> = [];
  const clonedDays: GeneratedItineraryDayDraft[] = days.map((day) => ({
    ...day,
    attractions: day.attractions.map((attr) => ({ ...attr })),
  }));

  for (const day of clonedDays) {
    for (const attr of day.attractions) {
      if (!isCoastalAttractionName(attr.name) && !isCoastalAttractionName(attr.address)) {
        continue;
      }
      tasks.push(async () => {
        const query = destinationSuffix
          ? `${attr.name}, ${destinationSuffix}`
          : attr.name;
        const geocoded = await geocodeTerrestrialPoint(
          query,
          attr.latitude,
          attr.longitude
        );
        if (!geocoded) return;

        // Guardrail: accept refined terrestrial pin only if within 20 km of original AI point
        const distKm = haversineDistanceKm(
          { lat: attr.latitude, lng: attr.longitude },
          geocoded
        );
        if (distKm <= 20) {
          attr.latitude = geocoded.lat;
          attr.longitude = geocoded.lng;
        }
      });
    }
  }

  // Capped concurrency (max 3 simultaneous Photon requests)
  const MAX_CONCURRENCY = 3;
  for (let i = 0; i < tasks.length; i += MAX_CONCURRENCY) {
    await Promise.all(tasks.slice(i, i + MAX_CONCURRENCY).map((fn) => fn()));
  }

  return clonedDays;
}
