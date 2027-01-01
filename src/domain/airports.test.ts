import test from "node:test";
import assert from "node:assert/strict";
import {
  AIRPORTS_CATALOG,
  findAirportByCode,
  normalizeIataFallback,
  searchAirports,
} from "./airports";

test("searchAirports finds exact IATA match first (case-insensitive)", () => {
  const results = searchAirports("gru");
  assert.ok(results.length >= 1);
  assert.equal(results[0].iata, "GRU");
  assert.equal(results[0].countryCode, "BR");
});

test("searchAirports finds airports by city name without accents and by alias", () => {
  const sp = searchAirports("Sao Paulo");
  assert.ok(sp.some((a) => a.iata === "GRU"));
  assert.ok(sp.some((a) => a.iata === "CGH"));

  const lisbon = searchAirports("lisboa");
  assert.equal(lisbon[0].iata, "LIS");
  assert.equal(lisbon[0].countryCode, "PT");

  const london = searchAirports("London");
  assert.ok(london.some((a) => a.iata === "LHR"));
  assert.ok(london.some((a) => a.iata === "LGW"));
});

test("findAirportByCode returns matching airport or null for unknown code", () => {
  assert.equal(findAirportByCode("lis")?.city, "Lisboa");
  assert.equal(findAirportByCode("  cdg ")?.countryCode, "FR");
  assert.equal(findAirportByCode("ZZZ"), null);
  assert.equal(findAirportByCode("GR"), null);
});

test("normalizeIataFallback strips non-letters and uppercases to 3 chars", () => {
  assert.equal(normalizeIataFallback("jfk"), "JFK");
  assert.equal(normalizeIataFallback("ab-12cdef"), "ABC");
  assert.equal(normalizeIataFallback(""), "");
});

test("AIRPORTS_CATALOG has unique 3-letter IATA codes and valid 2-letter country codes", () => {
  const seen = new Set<string>();
  for (const airport of AIRPORTS_CATALOG) {
    assert.match(airport.iata, /^[A-Z]{3}$/);
    assert.match(airport.countryCode, /^[A-Z]{2}$/);
    assert.equal(seen.has(airport.iata), false, `Duplicate IATA: ${airport.iata}`);
    seen.add(airport.iata);
  }
});
