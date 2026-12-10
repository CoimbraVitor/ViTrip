import { resolvePortugueseCountryName } from "@/domain/countries";
import {
  splitCompositeDestinations,
  type LiveWeatherSpot,
  type WeatherLocationTarget,
} from "@/domain/travel-pulse";

interface OpenMeteoCurrentDailyResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
  daily?: {
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
}

interface OpenMeteoGeoResult {
  name?: string;
  country?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
}

export function describeWeatherWmoCode(code: number): string {
  if (code === 0) return "Céu limpo";
  if (code <= 3) return "Parcialmente nublado";
  if (code <= 48) return "Neblina";
  if (code <= 57) return "Garoa";
  if (code <= 65) return "Chuva";
  if (code <= 67) return "Chuva congelante";
  if (code <= 77) return "Neve";
  if (code <= 82) return "Pancadas de chuva";
  if (code >= 95) return "Tempestade";
  return "Tempo instável";
}

function buildDeterministicMockSpot(
  target: WeatherLocationTarget,
  fetchedAt: string
): LiveWeatherSpot {
  const seed = Array.from(target.name).reduce(
    (acc, ch) => acc + ch.charCodeAt(0),
    0
  );
  const currentTemp = 15 + (seed % 14);
  const tempMin = currentTemp - 4;
  const tempMax = currentTemp + 4;
  const codes = [0, 1, 2, 3, 51, 61] as const;
  const weatherCode = codes[seed % codes.length];
  const rainProb = weatherCode >= 51 ? 55 : (seed % 4) * 5;

  return {
    id: target.id,
    name: target.name,
    country: target.country,
    kind: target.kind,
    tripId: target.tripId,
    latitude: target.latitude ?? 38.7223,
    longitude: target.longitude ?? -9.1393,
    currentTemp,
    weatherCode,
    label: describeWeatherWmoCode(weatherCode),
    tempMin,
    tempMax,
    rainProb,
    fetchedAt,
  };
}

async function geocodeCityOpenMeteo(
  query: string
): Promise<{
  name: string;
  country: string;
  latitude: number;
  longitude: number;
} | null> {
  const cleaned = query.trim();
  if (!cleaned) return null;

  const url =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(cleaned)}&count=1&language=pt&format=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 86_400 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: OpenMeteoGeoResult[] };
    const first = data.results?.[0];
    if (
      !first ||
      typeof first.latitude !== "number" ||
      typeof first.longitude !== "number" ||
      !Number.isFinite(first.latitude) ||
      !Number.isFinite(first.longitude)
    ) {
      return null;
    }

    const countryRaw = first.country || first.country_code || "";
    const country = countryRaw
      ? resolvePortugueseCountryName(countryRaw)
      : "";

    return {
      name: first.name?.trim() || cleaned,
      country,
      latitude: Number(first.latitude.toFixed(4)),
      longitude: Number(first.longitude.toFixed(4)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveTargetCoordinates(
  target: WeatherLocationTarget
): Promise<(WeatherLocationTarget & { latitude: number; longitude: number }) | null> {
  if (
    target.latitude !== null &&
    target.longitude !== null &&
    Number.isFinite(target.latitude) &&
    Number.isFinite(target.longitude)
  ) {
    return {
      ...target,
      latitude: target.latitude,
      longitude: target.longitude,
    };
  }

  // Try "city, country", then bare city name, then first segment if still composite
  const primaryQuery = [target.name, target.country].filter(Boolean).join(", ");
  const bareCity = target.name.trim();
  const firstPart = splitCompositeDestinations(bareCity)[0] ?? bareCity;

  const candidates = Array.from(
    new Set([primaryQuery, bareCity, firstPart].filter(Boolean))
  );

  let geo: Awaited<ReturnType<typeof geocodeCityOpenMeteo>> = null;
  for (const candidate of candidates) {
    geo = await geocodeCityOpenMeteo(candidate);
    if (geo) break;
  }

  if (!geo) return null;

  return {
    ...target,
    latitude: geo.latitude,
    longitude: geo.longitude,
    country: target.country || geo.country,
  };
}

/**
 * Fetches live current + today's min/max weather for 1..N locations in a SINGLE
 * batched Open-Meteo call (100% free, zero API key, 30-min Next.js revalidate cache).
 */
export async function fetchLiveWeatherSpots(
  targets: readonly WeatherLocationTarget[],
  options: { isMock: boolean }
): Promise<LiveWeatherSpot[]> {
  if (targets.length === 0) return [];
  const fetchedAt = new Date().toISOString();

  if (options.isMock) {
    return targets.map((t) => buildDeterministicMockSpot(t, fetchedAt));
  }

  const resolvedList = (
    await Promise.all(targets.map((t) => resolveTargetCoordinates(t)))
  ).filter(
    (
      item
    ): item is WeatherLocationTarget & { latitude: number; longitude: number } =>
      item !== null
  );

  if (resolvedList.length === 0) return [];

  const latParam = resolvedList.map((r) => r.latitude.toFixed(4)).join(",");
  const lonParam = resolvedList.map((r) => r.longitude.toFixed(4)).join(",");

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(latParam)}` +
    `&longitude=${encodeURIComponent(lonParam)}` +
    `&current=temperature_2m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&forecast_days=1` +
    `&timezone=auto`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 1800 },
    });
    if (!res.ok) return [];

    const raw = (await res.json()) as
      | OpenMeteoCurrentDailyResponse
      | OpenMeteoCurrentDailyResponse[];
    const items = Array.isArray(raw) ? raw : [raw];

    const spots: LiveWeatherSpot[] = [];
    for (let i = 0; i < resolvedList.length; i += 1) {
      const target = resolvedList[i];
      const entry = items[i];
      if (!entry) continue;

      const currentTemp = Math.round(
        entry.current?.temperature_2m ??
          entry.daily?.temperature_2m_max?.[0] ??
          20
      );
      const weatherCode =
        entry.current?.weather_code ?? entry.daily?.weather_code?.[0] ?? 0;
      const tempMin = Math.round(
        entry.daily?.temperature_2m_min?.[0] ?? currentTemp - 3
      );
      const tempMax = Math.round(
        entry.daily?.temperature_2m_max?.[0] ?? currentTemp + 3
      );
      const rainProb = Math.round(
        entry.daily?.precipitation_probability_max?.[0] ?? 0
      );

      spots.push({
        id: target.id,
        name: target.name,
        country: target.country,
        kind: target.kind,
        tripId: target.tripId,
        latitude: target.latitude,
        longitude: target.longitude,
        currentTemp,
        weatherCode,
        label: describeWeatherWmoCode(weatherCode),
        tempMin,
        tempMax,
        rainProb,
        fetchedAt,
      });
    }

    return spots;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchManualWeatherSpot(params: {
  q?: string;
  lat?: number;
  lon?: number;
  name?: string;
  country?: string;
  isMock: boolean;
}): Promise<LiveWeatherSpot | null> {
  if (
    typeof params.lat === "number" &&
    Number.isFinite(params.lat) &&
    typeof params.lon === "number" &&
    Number.isFinite(params.lon)
  ) {
    const labelName = params.name?.trim() || params.q?.trim() || "Local selecionado";
    const spots = await fetchLiveWeatherSpots(
      [
        {
          id: `manual-${params.lat.toFixed(3)}-${params.lon.toFixed(3)}`,
          name: labelName,
          country: params.country?.trim() ?? "",
          latitude: params.lat,
          longitude: params.lon,
          kind: "manual",
        },
      ],
      { isMock: params.isMock }
    );
    return spots[0] ?? null;
  }

  const query = params.q?.trim() ?? "";
  if (!query) return null;

  if (params.isMock) {
    const parts = query.split(",").map((s) => s.trim()).filter(Boolean);
    const name = parts[0] || query;
    const country = parts[1] || "";
    const spots = await fetchLiveWeatherSpots(
      [
        {
          id: `manual-mock-${name.toLowerCase().replace(/\s+/g, "-")}`,
          name,
          country,
          latitude: 41.9028,
          longitude: 12.4964,
          kind: "manual",
        },
      ],
      { isMock: true }
    );
    return spots[0] ?? null;
  }

  const geo = await geocodeCityOpenMeteo(query);
  if (!geo) return null;

  const spots = await fetchLiveWeatherSpots(
    [
      {
        id: `manual-${geo.latitude.toFixed(3)}-${geo.longitude.toFixed(3)}`,
        name: geo.name,
        country: geo.country,
        latitude: geo.latitude,
        longitude: geo.longitude,
        kind: "manual",
      },
    ],
    { isMock: false }
  );
  return spots[0] ?? null;
}
