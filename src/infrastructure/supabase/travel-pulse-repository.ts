import type { SupabaseClient } from "@supabase/supabase-js";
import { parseStoredDailyForecast } from "@/application/travel-pulse-schemas";
import type {
  ExchangeRate,
  ExchangeRateSource,
  TravelPulseRepositoryPort,
  TripWeatherSnapshot,
  UpcomingTripWeatherTarget,
  WeatherSnapshotSource,
} from "@/domain/travel-pulse";

interface ExchangeRateRow {
  code: string;
  base_currency: string;
  rate_to_brl: number | string;
  source: string;
  fetched_at: string;
}

interface TripWeatherCacheRow {
  trip_id: string;
  user_id: string;
  destination: string;
  latitude: number | null;
  longitude: number | null;
  source: string;
  summary_text: string;
  has_severe_weather: boolean;
  daily_forecast: unknown;
  fetched_at: string;
}

interface CronTripRow {
  id: string;
  user_id: string;
  destination: string;
  country: string | null;
  start_date: string;
  end_date: string;
  trip_hotel_options?: Array<{
    latitude: number | null;
    longitude: number | null;
    is_selected: boolean;
  }>;
}

function normalizeRateSource(source: string): ExchangeRateSource {
  if (source === "open_er_api" || source === "mock") return source;
  return "awesomeapi";
}

function normalizeWeatherSource(source: string): WeatherSnapshotSource {
  if (source === "seasonal_estimate" || source === "mock") return source;
  return "open_meteo";
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|Could not find the table/i.test(error.message ?? "")
  );
}

/**
 * Authenticated user-scoped reader for exchange rates and cached trip weather.
 * Uses graceful fallback when Phase 6 migration hasn't been applied yet.
 */
export class SupabaseTravelPulseReader {
  constructor(private readonly supabase: SupabaseClient) {}

  async listExchangeRates(): Promise<ExchangeRate[]> {
    const { data, error } = await this.supabase
      .from("exchange_rates")
      .select("code, base_currency, rate_to_brl, source, fetched_at")
      .order("code", { ascending: true });

    if (error) {
      if (isMissingTableError(error)) return [];
      throw new Error(`Erro ao carregar cotações: ${error.message}`);
    }

    return ((data ?? []) as ExchangeRateRow[]).map((row) => ({
      code: row.code,
      baseCurrency: row.base_currency,
      rateToBrl: Number(row.rate_to_brl),
      source: normalizeRateSource(row.source),
      fetchedAt: row.fetched_at,
    }));
  }

  async getTripWeather(
    userId: string,
    tripId: string
  ): Promise<TripWeatherSnapshot | null> {
    const { data, error } = await this.supabase
      .from("trip_weather_cache")
      .select(
        "trip_id, user_id, destination, latitude, longitude, source, summary_text, has_severe_weather, daily_forecast, fetched_at"
      )
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) return null;
      throw new Error(`Erro ao carregar clima da viagem: ${error.message}`);
    }

    if (!data) return null;
    const row = data as TripWeatherCacheRow;
    return {
      tripId: row.trip_id,
      userId: row.user_id,
      destination: row.destination,
      latitude: row.latitude,
      longitude: row.longitude,
      source: normalizeWeatherSource(row.source),
      summaryText: row.summary_text,
      hasSevereWeather: Boolean(row.has_severe_weather),
      dailyForecast: parseStoredDailyForecast(row.daily_forecast),
      fetchedAt: row.fetched_at,
    };
  }
}

/**
 * Service-role repository used exclusively by the server cron job.
 */
export class SupabaseAdminTravelPulseRepository
  implements TravelPulseRepositoryPort
{
  constructor(private readonly adminClient: SupabaseClient) {}

  async upsertExchangeRates(rates: ExchangeRate[]): Promise<number> {
    if (rates.length === 0) return 0;

    const payload = rates.map((rate) => ({
      code: rate.code.toUpperCase(),
      base_currency: rate.baseCurrency.toUpperCase(),
      rate_to_brl: rate.rateToBrl,
      source: rate.source,
      fetched_at: rate.fetchedAt,
    }));

    const { error } = await this.adminClient
      .from("exchange_rates")
      .upsert(payload, { onConflict: "code" });

    if (error) {
      throw new Error(`Falha ao gravar exchange_rates: ${error.message}`);
    }

    return payload.length;
  }

  async listUpcomingTripsForWeather(
    todayIso: string,
    maxStartIso: string,
    limit: number
  ): Promise<UpcomingTripWeatherTarget[]> {
    const { data, error } = await this.adminClient
      .from("trips")
      .select(
        "id, user_id, destination, country, start_date, end_date, trip_hotel_options(latitude, longitude, is_selected)"
      )
      .in("status", ["planning", "confirmed"])
      .gte("end_date", todayIso)
      .lte("start_date", maxStartIso)
      .order("start_date", { ascending: true })
      .limit(limit);

    if (error) {
      throw new Error(`Falha ao listar viagens próximas: ${error.message}`);
    }

    const rows = (data ?? []) as CronTripRow[];
    const targets: UpcomingTripWeatherTarget[] = [];

    for (const row of rows) {
      const hotels = row.trip_hotel_options ?? [];
      const selectedWithCoords = hotels.find(
        (h) =>
          h.is_selected &&
          typeof h.latitude === "number" &&
          typeof h.longitude === "number"
      );
      const anyWithCoords = hotels.find(
        (h) => typeof h.latitude === "number" && typeof h.longitude === "number"
      );
      let latitude =
        selectedWithCoords?.latitude ?? anyWithCoords?.latitude ?? null;
      let longitude =
        selectedWithCoords?.longitude ?? anyWithCoords?.longitude ?? null;

      if (latitude === null || longitude === null) {
        const { data: attractionCoord } = await this.adminClient
          .from("attractions")
          .select("latitude, longitude")
          .eq("trip_id", row.id)
          .not("latitude", "is", null)
          .not("longitude", "is", null)
          .limit(1)
          .maybeSingle();

        if (
          attractionCoord &&
          typeof attractionCoord.latitude === "number" &&
          typeof attractionCoord.longitude === "number"
        ) {
          latitude = attractionCoord.latitude;
          longitude = attractionCoord.longitude;
        }
      }

      targets.push({
        tripId: row.id,
        userId: row.user_id,
        destination: row.destination,
        country: row.country ?? "",
        startDate: row.start_date,
        endDate: row.end_date,
        latitude,
        longitude,
      });
    }

    return targets;
  }

  async upsertTripWeather(snapshot: TripWeatherSnapshot): Promise<void> {
    const { error } = await this.adminClient.from("trip_weather_cache").upsert(
      {
        trip_id: snapshot.tripId,
        user_id: snapshot.userId,
        destination: snapshot.destination,
        latitude: snapshot.latitude,
        longitude: snapshot.longitude,
        source: snapshot.source,
        summary_text: snapshot.summaryText,
        has_severe_weather: snapshot.hasSevereWeather,
        daily_forecast: snapshot.dailyForecast,
        fetched_at: snapshot.fetchedAt,
      },
      { onConflict: "trip_id" }
    );

    if (error) {
      throw new Error(`Falha ao gravar trip_weather_cache: ${error.message}`);
    }
  }

  async pingDatabase(): Promise<boolean> {
    const { error } = await this.adminClient
      .from("trips")
      .select("id", { count: "exact", head: true });
    if (error) {
      throw new Error(`Ping Supabase falhou: ${error.message}`);
    }
    return true;
  }
}
