import test from "node:test";
import assert from "node:assert/strict";
import {
  FEATURED_WORLD_CITIES,
  addUtcDays,
  convertToBrl,
  formatExchangeRateBrl,
  isTripWithinWeatherHorizon,
  selectWeatherTargetsFromTrips,
  type ExchangeRate,
} from "./travel-pulse";

const SAMPLE_RATES: ExchangeRate[] = [
  {
    code: "USD",
    baseCurrency: "BRL",
    rateToBrl: 5.8,
    source: "awesomeapi",
    fetchedAt: "2026-12-08T11:00:00.000Z",
  },
  {
    code: "EUR",
    baseCurrency: "BRL",
    rateToBrl: 6.15,
    source: "awesomeapi",
    fetchedAt: "2026-12-08T11:00:00.000Z",
  },
  {
    code: "JPY",
    baseCurrency: "BRL",
    rateToBrl: 0.0385,
    source: "awesomeapi",
    fetchedAt: "2026-12-08T11:00:00.000Z",
  },
];

test("convertToBrl converts foreign hotel totals and ignores BRL", () => {
  assert.equal(convertToBrl(590, "EUR", SAMPLE_RATES), 3628.5);
  assert.equal(convertToBrl(100, "usd", SAMPLE_RATES), 580);
  assert.equal(convertToBrl(1000, "BRL", SAMPLE_RATES), null);
  assert.equal(convertToBrl(null, "EUR", SAMPLE_RATES), null);
  assert.equal(convertToBrl(200, "CHF", SAMPLE_RATES), null);
});

test("formatExchangeRateBrl formats standard and sub-unit currencies", () => {
  assert.match(formatExchangeRateBrl(5.8), /5,80/);
  assert.match(formatExchangeRateBrl(0.0385), /0,0385/);
  assert.equal(formatExchangeRateBrl(0), "—");
});

test("isTripWithinWeatherHorizon selects active and next-15-days trips only", () => {
  assert.equal(addUtcDays("2026-12-08", 15), "2026-12-23");
  assert.equal(
    isTripWithinWeatherHorizon("2026-12-10", "2026-12-14", "2026-12-08"),
    true
  );
  // Active trip already started yesterday
  assert.equal(
    isTripWithinWeatherHorizon("2026-12-06", "2026-12-10", "2026-12-08"),
    true
  );
  // Ended trip
  assert.equal(
    isTripWithinWeatherHorizon("2026-12-01", "2026-12-07", "2026-12-08"),
    false
  );
  // Too far in future (> 15 days)
  assert.equal(
    isTripWithinWeatherHorizon("2026-12-28", "2027-01-03", "2026-12-08"),
    false
  );
});

test("selectWeatherTargetsFromTrips prioritizes upcoming trips, deduplicates destinations, and picks selected hotel coords", () => {
  assert.equal(FEATURED_WORLD_CITIES.length, 4);
  assert.deepEqual(selectWeatherTargetsFromTrips([]), []);

  const targets = selectWeatherTargetsFromTrips([
    {
      id: "t-old",
      destination: "Roma",
      country: "Itália",
      startDate: "2025-05-01",
      endDate: "2025-05-08",
      status: "completed",
      hotelOptions: [],
    },
    {
      id: "t-later",
      destination: "Montevidéu",
      country: "Uruguai",
      startDate: "2027-03-10",
      endDate: "2027-03-15",
      status: "planning",
      hotelOptions: [
        { latitude: -34.9011, longitude: -56.1645, isSelected: false },
        { latitude: -34.918, longitude: -56.152, isSelected: true },
      ],
    },
    {
      id: "t-soon",
      destination: "Lisboa",
      country: "Portugal",
      startDate: "2026-12-20",
      endDate: "2026-12-26",
      status: "confirmed",
      hotelOptions: [],
    },
    {
      id: "t-dup",
      destination: "lisboa",
      country: "Portugal",
      startDate: "2027-04-01",
      endDate: "2027-04-05",
      status: "planning",
      hotelOptions: [],
    },
  ]);

  assert.equal(targets.length, 3);
  assert.equal(targets[0].name, "Lisboa");
  assert.equal(targets[0].tripId, "t-soon");
  assert.equal(targets[1].name, "Montevidéu");
  assert.equal(targets[1].latitude, -34.918);
  assert.equal(targets[2].name, "Roma");
});
