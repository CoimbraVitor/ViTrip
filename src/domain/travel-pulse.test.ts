import test from "node:test";
import assert from "node:assert/strict";
import {
  addUtcDays,
  convertToBrl,
  formatExchangeRateBrl,
  isTripWithinWeatherHorizon,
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
