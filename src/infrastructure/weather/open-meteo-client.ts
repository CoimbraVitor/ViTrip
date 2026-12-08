import type { WeatherForecastSummary } from "@/domain/ai";
import type {
  DailyWeatherPoint,
  TripWeatherSnapshot,
  UpcomingTripWeatherTarget,
  WeatherForecastProviderPort,
} from "@/domain/travel-pulse";

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    latitude?: number;
    longitude?: number;
  }>;
}

interface OpenMeteoDailyResponse {
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
  };
}

function describeWmoCode(code: number): string {
  if (code === 0) return "Céu limpo";
  if (code <= 3) return "Parcialmente nublado";
  if (code <= 48) return "Neblina";
  if (code <= 57) return "Garoa";
  if (code <= 65) return "Chuva moderada a forte";
  if (code <= 67) return "Chuva congelante";
  if (code <= 77) return "Neve";
  if (code <= 82) return "Pancadas de chuva forte";
  if (code >= 95) return "Tempestade / trovoadas";
  return "Tempo instável";
}

function daysFromTodayUtc(isoDate: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const target = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(target)) return 999;
  return Math.round((target - todayUtc) / 86_400_000);
}

/**
 * Fetches real 16-day forecast from Open-Meteo (100% free, zero API key) when trip dates
 * fall inside the forecast window. Returns a clean seasonal fallback note otherwise.
 */
export async function fetchTripWeatherForecast(params: {
  latitude: number | null;
  longitude: number | null;
  startDate: string;
  endDate: string;
  destination: string;
  isMock: boolean;
}): Promise<WeatherForecastSummary> {
  if (params.isMock) {
    return {
      source: "mock",
      summaryText: `Previsão simulada para ${params.destination} (${params.startDate} a ${params.endDate}): Dia 1 com sol e 22°C; Dia 2 com chuva forte (85% prob., 18 mm) e vento; Dia 3 parcialmente nublado com 21°C.`,
      hasSevereWeather: true,
    };
  }

  if (
    params.latitude === null ||
    params.longitude === null ||
    !Number.isFinite(params.latitude) ||
    !Number.isFinite(params.longitude)
  ) {
    return {
      source: "seasonal_estimate",
      summaryText: `Sem coordenadas exatas para previsão diária em ${params.destination}. Avalie o clima típico da estação entre ${params.startDate} e ${params.endDate}.`,
      hasSevereWeather: false,
    };
  }

  const startOffset = daysFromTodayUtc(params.startDate);
  if (startOffset < -1 || startOffset > 15) {
    return {
      source: "seasonal_estimate",
      summaryText: `As datas (${params.startDate} a ${params.endDate}) estão fora da janela de 16 dias do Open-Meteo. Considere o clima típico da estação em ${params.destination}.`,
      hasSevereWeather: false,
    };
  }

  // Clamp end date to today + 15 days (Open-Meteo max forecast horizon is 16 days)
  const maxDate = new Date();
  maxDate.setUTCDate(maxDate.getUTCDate() + 15);
  const maxIso = maxDate.toISOString().slice(0, 10);
  const clampedEnd = params.endDate > maxIso ? maxIso : params.endDate;
  const clampedStart =
    startOffset < 0 ? new Date().toISOString().slice(0, 10) : params.startDate;

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(params.latitude.toFixed(4))}` +
    `&longitude=${encodeURIComponent(params.longitude.toFixed(4))}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
    `&timezone=auto` +
    `&start_date=${encodeURIComponent(clampedStart)}` +
    `&end_date=${encodeURIComponent(clampedEnd)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return {
        source: "seasonal_estimate",
        summaryText: `Open-Meteo indisponível no momento. Avalie o clima típico da estação em ${params.destination} (${params.startDate} a ${params.endDate}).`,
        hasSevereWeather: false,
      };
    }

    const data = (await res.json()) as OpenMeteoDailyResponse;
    const times = data.daily?.time ?? [];
    if (times.length === 0) {
      return {
        source: "seasonal_estimate",
        summaryText: `Sem dados diários retornados. Avalie o clima típico da estação em ${params.destination}.`,
        hasSevereWeather: false,
      };
    }

    let hasSevereWeather = false;
    const lines = times.map((dateStr, i) => {
      const code = data.daily?.weather_code?.[i] ?? 0;
      const tMax = Math.round(data.daily?.temperature_2m_max?.[i] ?? 20);
      const tMin = Math.round(data.daily?.temperature_2m_min?.[i] ?? 12);
      const rainMm = Number((data.daily?.precipitation_sum?.[i] ?? 0).toFixed(1));
      const rainProb = Math.round(
        data.daily?.precipitation_probability_max?.[i] ?? 0
      );
      if (rainMm >= 8 || rainProb >= 70 || tMax >= 35 || tMin <= 3 || code >= 63) {
        hasSevereWeather = true;
      }
      return `- ${dateStr}: ${describeWmoCode(code)}, ${tMin}°C–${tMax}°C, chuva ${rainMm}mm (${rainProb}%)`;
    });

    return {
      source: "open_meteo",
      summaryText: `Previsão real Open-Meteo para ${params.destination}:\n${lines.join("\n")}`,
      hasSevereWeather,
    };
  } catch {
    return {
      source: "seasonal_estimate",
      summaryText: `Falha temporária ao consultar Open-Meteo. Avalie o clima típico da estação em ${params.destination} (${params.startDate} a ${params.endDate}).`,
      hasSevereWeather: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeDestinationOpenMeteo(
  destination: string,
  country: string
): Promise<{ latitude: number; longitude: number } | null> {
  const query = [destination.trim(), country.trim()].filter(Boolean).join(", ");
  if (!query) return null;

  const url =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(query)}&count=1&language=pt&format=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoGeocodingResponse;
    const first = data.results?.[0];
    if (
      first &&
      typeof first.latitude === "number" &&
      typeof first.longitude === "number" &&
      Number.isFinite(first.latitude) &&
      Number.isFinite(first.longitude)
    ) {
      return { latitude: first.latitude, longitude: first.longitude };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches structured 16-day Open-Meteo forecast snapshots for upcoming trips
 * during the daily cron run (zero API key, zero AI tokens).
 */
export class OpenMeteoWeatherSnapshotProvider
  implements WeatherForecastProviderPort
{
  async fetchTripSnapshot(
    target: UpcomingTripWeatherTarget
  ): Promise<TripWeatherSnapshot> {
    const fetchedAt = new Date().toISOString();
    let lat = target.latitude;
    let lng = target.longitude;

    if (
      lat === null ||
      lng === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      const geo = await geocodeDestinationOpenMeteo(
        target.destination,
        target.country
      );
      if (geo) {
        lat = geo.latitude;
        lng = geo.longitude;
      }
    }

    if (lat === null || lng === null) {
      return {
        tripId: target.tripId,
        userId: target.userId,
        destination: target.destination,
        latitude: null,
        longitude: null,
        source: "seasonal_estimate",
        summaryText: `Sem coordenadas disponíveis para previsão diária em ${target.destination}.`,
        hasSevereWeather: false,
        dailyForecast: [],
        fetchedAt,
      };
    }

    const startOffset = daysFromTodayUtc(target.startDate);
    const todayIso = new Date().toISOString().slice(0, 10);
    const maxDate = new Date();
    maxDate.setUTCDate(maxDate.getUTCDate() + 15);
    const maxIso = maxDate.toISOString().slice(0, 10);

    const clampedStart = startOffset < 0 ? todayIso : target.startDate;
    const clampedEnd = target.endDate > maxIso ? maxIso : target.endDate;

    if (clampedEnd < clampedStart) {
      return {
        tripId: target.tripId,
        userId: target.userId,
        destination: target.destination,
        latitude: lat,
        longitude: lng,
        source: "seasonal_estimate",
        summaryText: `Datas fora da janela de 16 dias do Open-Meteo para ${target.destination}.`,
        hasSevereWeather: false,
        dailyForecast: [],
        fetchedAt,
      };
    }

    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${encodeURIComponent(lat.toFixed(4))}` +
      `&longitude=${encodeURIComponent(lng.toFixed(4))}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
      `&timezone=auto` +
      `&start_date=${encodeURIComponent(clampedStart)}` +
      `&end_date=${encodeURIComponent(clampedEnd)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      const data = (await res.json()) as OpenMeteoDailyResponse;
      const times = data.daily?.time ?? [];
      if (times.length === 0) {
        return {
          tripId: target.tripId,
          userId: target.userId,
          destination: target.destination,
          latitude: lat,
          longitude: lng,
          source: "seasonal_estimate",
          summaryText: `Sem dados diários retornados para ${target.destination}.`,
          hasSevereWeather: false,
          dailyForecast: [],
          fetchedAt,
        };
      }

      let hasSevereWeather = false;
      const dailyForecast: DailyWeatherPoint[] = [];
      const lines: string[] = [];

      for (let i = 0; i < times.length; i += 1) {
        const date = times[i];
        const code = data.daily?.weather_code?.[i] ?? 0;
        const label = describeWmoCode(code);
        const tempMax = Math.round(data.daily?.temperature_2m_max?.[i] ?? 20);
        const tempMin = Math.round(data.daily?.temperature_2m_min?.[i] ?? 12);
        const rainMm = Number(
          (data.daily?.precipitation_sum?.[i] ?? 0).toFixed(1)
        );
        const rainProb = Math.round(
          data.daily?.precipitation_probability_max?.[i] ?? 0
        );

        if (
          rainMm >= 8 ||
          rainProb >= 70 ||
          tempMax >= 35 ||
          tempMin <= 3 ||
          code >= 63
        ) {
          hasSevereWeather = true;
        }

        dailyForecast.push({
          date,
          weatherCode: code,
          label,
          tempMin,
          tempMax,
          rainMm,
          rainProb,
        });
        lines.push(
          `${date}: ${label}, ${tempMin}°C–${tempMax}°C, chuva ${rainMm}mm (${rainProb}%)`
        );
      }

      return {
        tripId: target.tripId,
        userId: target.userId,
        destination: target.destination,
        latitude: lat,
        longitude: lng,
        source: "open_meteo",
        summaryText: `Previsão Open-Meteo para ${target.destination}: ${lines.slice(0, 3).join(" · ")}`,
        hasSevereWeather,
        dailyForecast,
        fetchedAt,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
