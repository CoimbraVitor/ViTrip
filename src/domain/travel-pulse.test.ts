import test from "node:test";
import assert from "node:assert/strict";
import {
  FEATURED_WORLD_CITIES,
  addUtcDays,
  backfillWorldWeatherTargets,
  convertToBrl,
  formatExchangeRateBrl,
  isTripWithinWeatherHorizon,
  selectWeatherTargetsFromTrips,
  splitCompositeDestinations,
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

test("splitCompositeDestinations splits multi-city strings without breaking single multi-word cities", () => {
  assert.deepEqual(splitCompositeDestinations("Montevidéu e Punta del Este"), [
    "Montevidéu",
    "Punta del Este",
  ]);
  assert.deepEqual(splitCompositeDestinations("Montevideo/Punta del Este"), [
    "Montevideo",
    "Punta del Este",
  ]);
  assert.deepEqual(splitCompositeDestinations("Lisboa & Sintra"), [
    "Lisboa",
    "Sintra",
  ]);
  assert.deepEqual(splitCompositeDestinations("Rio de Janeiro"), [
    "Rio de Janeiro",
  ]);
});

test("selectWeatherTargetsFromTrips extracts multi-city stays, prioritizes nearest upcoming trips (>4 destinations), and backfills world cities to 4 slots", () => {
  assert.equal(FEATURED_WORLD_CITIES.length, 4);
  assert.deepEqual(selectWeatherTargetsFromTrips([], 4, "2026-12-09"), []);

  // Case 1: 1 multi-city trip (Montevidéu + Punta del Este) -> 2 trip targets + 2 world backfill = 4
  const uyTripTargets = selectWeatherTargetsFromTrips(
    [
      {
        id: "t-uy",
        destination: "Montevidéu e Punta del Este",
        country: "Uruguai",
        startDate: "2027-01-15",
        endDate: "2027-01-22",
        status: "planning",
        hotelOptions: [
          {
            city: "Punta del Este",
            checkIn: "2027-01-19",
            latitude: null,
            longitude: null,
            isSelected: true,
          },
          {
            city: "Montevidéu",
            checkIn: "2027-01-15",
            latitude: null,
            longitude: null,
            isSelected: true,
          },
        ],
      },
    ],
    4,
    "2026-12-09"
  );

  assert.deepEqual(
    uyTripTargets.map((t) => t.name),
    ["Montevidéu", "Punta del Este"]
  );

  const filled = backfillWorldWeatherTargets(uyTripTargets, 4);
  assert.deepEqual(
    filled.map((t) => `${t.name}:${t.kind}`),
    [
      "Montevidéu:trip",
      "Punta del Este:trip",
      "Lisboa:world",
      "Paris:world",
    ]
  );

  // Case 2: > 4 destinations across multiple trips -> picks 4 nearest by date (ongoing -> nearest upcoming)
  const manyTargets = selectWeatherTargetsFromTrips(
    [
      {
        id: "t-far",
        destination: "Tóquio e Quioto",
        country: "Japão",
        startDate: "2027-10-01",
        endDate: "2027-10-14",
        status: "planning",
        hotelOptions: [],
      },
      {
        id: "t-past",
        destination: "Buenos Aires",
        country: "Argentina",
        startDate: "2026-05-01",
        endDate: "2026-05-06",
        status: "completed",
        hotelOptions: [],
      },
      {
        id: "t-soon",
        destination: "Montevidéu e Punta del Este",
        country: "Uruguai",
        startDate: "2026-12-20",
        endDate: "2026-12-27",
        status: "confirmed",
        hotelOptions: [],
      },
      {
        id: "t-next",
        destination: "Lisboa, Sintra e Porto",
        country: "Portugal",
        startDate: "2027-02-10",
        endDate: "2027-02-20",
        status: "planning",
        hotelOptions: [],
      },
    ],
    4,
    "2026-12-09"
  );

  assert.deepEqual(
    manyTargets.map((t) => t.name),
    ["Montevidéu", "Punta del Este", "Lisboa", "Sintra"]
  );

  // Case 3: World backfill skips duplicate Lisboa
  const lisboaOnly = selectWeatherTargetsFromTrips(
    [
      {
        id: "t-pt",
        destination: "Lisboa",
        country: "Portugal",
        startDate: "2027-03-01",
        endDate: "2027-03-06",
        status: "planning",
        hotelOptions: [],
      },
    ],
    4,
    "2026-12-09"
  );
  assert.deepEqual(
    backfillWorldWeatherTargets(lisboaOnly, 4).map((t) => t.name),
    ["Lisboa", "Paris", "Nova York", "Tóquio"]
  );
});
