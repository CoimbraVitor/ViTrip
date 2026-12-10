import type {
  ExchangeRate,
  LiveWeatherSpot,
  TripWeatherSnapshot,
} from "@/domain/travel-pulse";

export const DEMO_LIVE_WEATHER_SPOTS: LiveWeatherSpot[] = [
  {
    id: "trip-demo-lisboa-4d",
    name: "Lisboa & Sintra",
    country: "Portugal",
    kind: "trip",
    latitude: 38.7106,
    longitude: -9.1411,
    currentTemp: 23,
    weatherCode: 0,
    label: "Céu limpo",
    tempMin: 17,
    tempMax: 25,
    rainProb: 5,
    fetchedAt: "2026-09-10T11:00:00.000Z",
  },
];

/**
 * Zero-token deterministic fixtures for /demo (Lisboa & Sintra).
 */
export const DEMO_EXCHANGE_RATES: ExchangeRate[] = [
  {
    code: "USD",
    baseCurrency: "BRL",
    rateToBrl: 5.76,
    source: "mock",
    fetchedAt: "2026-09-10T11:00:00.000Z",
  },
  {
    code: "EUR",
    baseCurrency: "BRL",
    rateToBrl: 6.18,
    source: "mock",
    fetchedAt: "2026-09-10T11:00:00.000Z",
  },
  {
    code: "GBP",
    baseCurrency: "BRL",
    rateToBrl: 7.34,
    source: "mock",
    fetchedAt: "2026-09-10T11:00:00.000Z",
  },
  {
    code: "UYU",
    baseCurrency: "BRL",
    rateToBrl: 0.141,
    source: "mock",
    fetchedAt: "2026-09-10T11:00:00.000Z",
  },
];

export const DEMO_TRIP_WEATHER: TripWeatherSnapshot = {
  tripId: "demo-lisboa-4d",
  userId: "demo-user",
  destination: "Lisboa & Sintra",
  latitude: 38.7106,
  longitude: -9.1411,
  source: "mock",
  summaryText:
    "Dias agradáveis entre 16°C e 25°C, com chance maior de chuva leve na tarde de Sintra (Dia 3).",
  hasSevereWeather: false,
  dailyForecast: [
    {
      date: "2026-09-12",
      weatherCode: 0,
      label: "Céu limpo",
      tempMin: 17,
      tempMax: 25,
      rainMm: 0,
      rainProb: 5,
    },
    {
      date: "2026-09-13",
      weatherCode: 2,
      label: "Parcialmente nublado",
      tempMin: 16,
      tempMax: 24,
      rainMm: 0.2,
      rainProb: 15,
    },
    {
      date: "2026-09-14",
      weatherCode: 51,
      label: "Garoa",
      tempMin: 15,
      tempMax: 21,
      rainMm: 2.8,
      rainProb: 55,
    },
    {
      date: "2026-09-15",
      weatherCode: 1,
      label: "Parcialmente nublado",
      tempMin: 17,
      tempMax: 24,
      rainMm: 0,
      rainProb: 10,
    },
  ],
  fetchedAt: "2026-09-10T11:00:00.000Z",
};
