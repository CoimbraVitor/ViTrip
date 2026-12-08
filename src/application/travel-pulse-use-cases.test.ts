import test from "node:test";
import assert from "node:assert/strict";
import type {
  ExchangeRate,
  ExchangeRateProviderPort,
  TravelPulseRepositoryPort,
  TripWeatherSnapshot,
  UpcomingTripWeatherTarget,
  WeatherForecastProviderPort,
} from "@/domain/travel-pulse";
import {
  parseAwesomeApiRates,
  parseOpenErApiRates,
} from "./travel-pulse-schemas";
import { runDailyPulseUseCase } from "./travel-pulse-use-cases";

test("parseAwesomeApiRates parses valid BRL pairs and skips untracked codes", () => {
  const rates = parseAwesomeApiRates(
    {
      USDBRL: { code: "USD", codein: "BRL", bid: "5.785" },
      EURBRL: { code: "EUR", codein: "BRL", bid: "6.12" },
      BTCBRL: { code: "BTC", codein: "BRL", bid: "500000" },
    },
    "2026-12-08T11:00:00.000Z"
  );
  assert.equal(rates.length, 2);
  assert.equal(rates[0].code, "USD");
  assert.equal(rates[0].rateToBrl, 5.785);
  assert.equal(rates[1].code, "EUR");
});

test("parseOpenErApiRates inverts base=BRL rates accurately", () => {
  const rates = parseOpenErApiRates(
    {
      result: "success",
      base_code: "BRL",
      rates: {
        USD: 0.1724138,
        EUR: 0.16,
      },
    },
    ["USD", "EUR", "GBP"],
    "2026-12-08T11:00:00.000Z"
  );
  assert.equal(rates.length, 2);
  assert.equal(rates[0].code, "USD");
  assert.ok(Math.abs(rates[0].rateToBrl - 5.8) < 0.01);
  assert.equal(rates[1].code, "EUR");
  assert.equal(rates[1].rateToBrl, 6.25);
});

test("runDailyPulseUseCase updates rates and upcoming trip weather", async () => {
  const storedRates: ExchangeRate[] = [];
  const storedWeather: TripWeatherSnapshot[] = [];
  let pingCount = 0;

  const repo: TravelPulseRepositoryPort = {
    async upsertExchangeRates(rates) {
      storedRates.push(...rates);
      return rates.length;
    },
    async listUpcomingTripsForWeather() {
      return [
        {
          tripId: "trip-1",
          userId: "user-1",
          destination: "Lisboa",
          country: "Portugal",
          startDate: "2026-12-12",
          endDate: "2026-12-15",
          latitude: 38.71,
          longitude: -9.14,
        },
      ];
    },
    async upsertTripWeather(snapshot) {
      storedWeather.push(snapshot);
    },
    async pingDatabase() {
      pingCount += 1;
      return true;
    },
  };

  const exchangeProvider: ExchangeRateProviderPort = {
    async fetchRates() {
      return [
        {
          code: "USD",
          baseCurrency: "BRL",
          rateToBrl: 5.8,
          source: "awesomeapi",
          fetchedAt: "2026-12-08T11:00:00.000Z",
        },
      ];
    },
  };

  const weatherProvider: WeatherForecastProviderPort = {
    async fetchTripSnapshot(target: UpcomingTripWeatherTarget) {
      return {
        tripId: target.tripId,
        userId: target.userId,
        destination: target.destination,
        latitude: target.latitude,
        longitude: target.longitude,
        source: "open_meteo",
        summaryText: "Sol 20°C",
        hasSevereWeather: false,
        dailyForecast: [
          {
            date: "2026-12-12",
            weatherCode: 0,
            label: "Céu limpo",
            tempMin: 13,
            tempMax: 20,
            rainMm: 0,
            rainProb: 10,
          },
        ],
        fetchedAt: "2026-12-08T11:00:00.000Z",
      };
    },
  };

  const result = await runDailyPulseUseCase({
    repo,
    exchangeProvider,
    weatherProvider,
    now: new Date("2026-12-08T11:00:00.000Z"),
  });

  assert.equal(result.ok, true);
  assert.equal(result.exchangeRatesUpdated, 1);
  assert.equal(result.exchangeRateSource, "awesomeapi");
  assert.equal(result.weatherTripsEvaluated, 1);
  assert.equal(result.weatherTripsUpdated, 1);
  assert.equal(result.keepAliveVerified, true);
  assert.equal(result.warnings.length, 0);
  assert.equal(pingCount, 0);
  assert.equal(storedRates.length, 1);
  assert.equal(storedWeather.length, 1);
});

test("runDailyPulseUseCase executes fallback ping when external providers fail", async () => {
  let pingCount = 0;

  const repo: TravelPulseRepositoryPort = {
    async upsertExchangeRates() {
      return 0;
    },
    async listUpcomingTripsForWeather() {
      throw new Error("table not migrated");
    },
    async upsertTripWeather() {},
    async pingDatabase() {
      pingCount += 1;
      return true;
    },
  };

  const exchangeProvider: ExchangeRateProviderPort = {
    async fetchRates() {
      throw new Error("provider timeout");
    },
  };

  const weatherProvider: WeatherForecastProviderPort = {
    async fetchTripSnapshot() {
      throw new Error("unused");
    },
  };

  const result = await runDailyPulseUseCase({
    repo,
    exchangeProvider,
    weatherProvider,
    now: new Date("2026-12-08T11:00:00.000Z"),
  });

  assert.equal(result.ok, true);
  assert.equal(result.keepAliveVerified, true);
  assert.equal(pingCount, 1);
  assert.equal(result.warnings.length, 2);
});
