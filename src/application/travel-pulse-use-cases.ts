import {
  TRACKED_CURRENCIES,
  addUtcDays,
  type DailyPulseSummary,
  type ExchangeRateProviderPort,
  type ExchangeRateSource,
  type TravelPulseRepositoryPort,
  type WeatherForecastProviderPort,
} from "@/domain/travel-pulse";

const MAX_WEATHER_TRIPS_PER_RUN = 10;
const OPEN_METEO_HORIZON_DAYS = 15;

export interface RunDailyPulseParams {
  repo: TravelPulseRepositoryPort;
  exchangeProvider: ExchangeRateProviderPort;
  weatherProvider: WeatherForecastProviderPort;
  now?: Date;
}

export async function runDailyPulseUseCase({
  repo,
  exchangeProvider,
  weatherProvider,
  now = new Date(),
}: RunDailyPulseParams): Promise<DailyPulseSummary> {
  const ranAt = now.toISOString();
  const todayIso = ranAt.slice(0, 10);
  const maxStartIso = addUtcDays(todayIso, OPEN_METEO_HORIZON_DAYS);
  const warnings: string[] = [];

  let exchangeRatesUpdated = 0;
  let exchangeRateSource: ExchangeRateSource | "none" = "none";
  let keepAliveVerified = false;

  // 1. Fetch & persist daily travel exchange rates (vs BRL)
  try {
    const codes = TRACKED_CURRENCIES.map((c) => c.code);
    const rates = await exchangeProvider.fetchRates(codes);
    if (rates.length > 0) {
      exchangeRatesUpdated = await repo.upsertExchangeRates(rates);
      exchangeRateSource = rates[0].source;
      keepAliveVerified = true;
    } else {
      warnings.push("Nenhuma cotação retornada pelos provedores de câmbio.");
    }
  } catch (err) {
    warnings.push(
      `Falha ao atualizar cotações: ${err instanceof Error ? err.message : "erro desconhecido"}`
    );
  }

  // 2. Refresh Open-Meteo weather cache for active/upcoming trips inside the 16-day window
  let weatherTripsEvaluated = 0;
  let weatherTripsUpdated = 0;

  try {
    const targets = await repo.listUpcomingTripsForWeather(
      todayIso,
      maxStartIso,
      MAX_WEATHER_TRIPS_PER_RUN
    );
    keepAliveVerified = true;
    weatherTripsEvaluated = targets.length;

    for (const target of targets) {
      try {
        const snapshot = await weatherProvider.fetchTripSnapshot(target);
        await repo.upsertTripWeather(snapshot);
        weatherTripsUpdated += 1;
      } catch (err) {
        warnings.push(
          `Falha ao atualizar clima de ${target.destination}: ${
            err instanceof Error ? err.message : "erro desconhecido"
          }`
        );
      }
    }
  } catch (err) {
    warnings.push(
      `Falha ao consultar viagens próximas para clima: ${
        err instanceof Error ? err.message : "erro desconhecido"
      }`
    );
  }

  // 3. Guarantee at least one real DB query so Supabase never pauses due to inactivity
  if (!keepAliveVerified) {
    try {
      keepAliveVerified = await repo.pingDatabase();
    } catch (err) {
      warnings.push(
        `Falha no ping de fallback no Supabase: ${
          err instanceof Error ? err.message : "erro desconhecido"
        }`
      );
    }
  }

  return {
    ok: keepAliveVerified,
    ranAt,
    exchangeRatesUpdated,
    exchangeRateSource,
    weatherTripsEvaluated,
    weatherTripsUpdated,
    keepAliveVerified,
    warnings,
  };
}
