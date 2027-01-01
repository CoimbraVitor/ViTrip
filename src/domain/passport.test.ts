import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPassportSummary,
  extractCitiesFromTrip,
  formatVisitedDatePt,
  getContinentForCountryCode,
  groupPassportEntriesByCountry,
  iso2ToIsoNumeric,
  isoNumericToIso2,
  isTripVisited,
  normalizeCity,
  resolveCountryFromNameOrCode,
  type PassportEntry,
  type TripForPassport,
  type VisitedPlace,
} from "./passport";

const REF_DATE = new Date("2026-06-15T12:00:00Z");

describe("passport domain", () => {
  it("normalizes city names consistently ignoring accents, case and extra spaces", () => {
    assert.equal(normalizeCity("  São   Paulo  "), "sao paulo");
    assert.equal(normalizeCity("Montevidéu"), "montevideu");
    assert.equal(normalizeCity("MONTEVIDEU"), "montevideu");
  });

  it("maps ISO-2 to ISO-3166-1 numeric codes bidirectionally", () => {
    assert.equal(iso2ToIsoNumeric("BR"), "076");
    assert.equal(iso2ToIsoNumeric("uy"), "858");
    assert.equal(iso2ToIsoNumeric("PT"), "620");
    assert.equal(iso2ToIsoNumeric("US"), "840");
    assert.equal(isoNumericToIso2("076"), "BR");
    assert.equal(isoNumericToIso2(858), "UY");
    assert.equal(isoNumericToIso2("620"), "PT");
  });

  it("maps countries to the 7 continents accurately", () => {
    assert.equal(getContinentForCountryCode("BR"), "SA");
    assert.equal(getContinentForCountryCode("US"), "NA");
    assert.equal(getContinentForCountryCode("PT"), "EU");
    assert.equal(getContinentForCountryCode("JP"), "AS");
    assert.equal(getContinentForCountryCode("MA"), "AF");
    assert.equal(getContinentForCountryCode("AU"), "OC");
    assert.equal(getContinentForCountryCode("AQ"), "AN");
  });

  it("resolves country names, English aliases and ISO-2 codes to Portuguese canonical entries", () => {
    assert.deepEqual(resolveCountryFromNameOrCode("Uruguay"), {
      code: "UY",
      name: "Uruguai",
    });
    assert.deepEqual(resolveCountryFromNameOrCode("Estados Unidos"), {
      code: "US",
      name: "Estados Unidos",
    });
    assert.deepEqual(resolveCountryFromNameOrCode("", "PT"), {
      code: "PT",
      name: "Portugal",
    });
  });

  it("splits multi-city trip destinations cleanly without duplicates", () => {
    const cities = extractCitiesFromTrip({
      destination: "Montevidéu & Punta del Este",
    });
    assert.deepEqual(cities, ["Montevidéu", "Punta del Este"]);

    const italy = extractCitiesFromTrip({
      destination: "Roma, Florença e Veneza",
    });
    assert.deepEqual(italy, ["Roma", "Florença", "Veneza"]);
  });

  it("considers completed trips and past trips as visited, excluding future planned trips", () => {
    assert.equal(
      isTripVisited({ status: "completed", endDate: "2027-01-10" }, REF_DATE),
      true
    );
    assert.equal(
      isTripVisited({ status: "confirmed", endDate: "2026-05-20" }, REF_DATE),
      true
    );
    assert.equal(
      isTripVisited({ status: "planning", endDate: "2026-08-10" }, REF_DATE),
      false
    );
    assert.equal(
      isTripVisited({ status: "confirmed", endDate: "2026-06-20" }, REF_DATE),
      false
    );
  });

  it("unifies and deduplicates completed/past trips and manual visited places into one chronological list", () => {
    const trips: TripForPassport[] = [
      {
        id: "trip-uy",
        title: "Uruguai em Maio",
        destination: "Montevidéu & Punta del Este",
        country: "Uruguai",
        startDate: "2026-05-10",
        endDate: "2026-05-17",
        status: "completed",
      },
      {
        id: "trip-future",
        title: "Japão Futuro",
        destination: "Tóquio",
        country: "Japão",
        startDate: "2026-11-01",
        endDate: "2026-11-15",
        status: "planning",
      },
      {
        id: "trip-pt",
        title: "Portugal Outono",
        destination: "Lisboa & Sintra",
        country: "Portugal",
        startDate: "2025-09-01",
        endDate: "2025-09-10",
        status: "confirmed", // past endDate -> visited
      },
    ];

    const manual: VisitedPlace[] = [
      {
        id: "vp-dup-mvd",
        userId: "u1",
        countryCode: "UY",
        countryName: "Uruguai",
        city: "Montevideu", // duplicate of Montevidéu without accent
        visitedMonth: 5,
        visitedYear: 2024,
        tripId: null,
        createdAt: "2025-01-01T00:00:00Z",
      },
      {
        id: "vp-chile",
        userId: "u1",
        countryCode: "CL",
        countryName: "Chile",
        city: "Santiago",
        visitedMonth: 7,
        visitedYear: 2024,
        tripId: null,
        createdAt: "2024-08-01T00:00:00Z",
      },
      {
        id: "vp-italy",
        userId: "u1",
        countryCode: "IT",
        countryName: "Itália",
        city: "Roma",
        visitedMonth: null,
        visitedYear: null,
        tripId: null,
        createdAt: "2024-01-01T00:00:00Z",
      },
    ];

    const summary = buildPassportSummary(trips, manual, REF_DATE);

    // Future Japan trip excluded; Montevidéu deduplicated
    assert.equal(summary.metrics.countriesCount, 4); // UY, PT, CL, IT
    assert.equal(summary.metrics.citiesCount, 6); // Montevidéu, Punta del Este, Lisboa, Sintra, Santiago, Roma
    assert.equal(summary.metrics.continentsCount, 2); // SA, EU
    assert.equal(summary.metrics.worldPercent, 2.1); // 4 / 195 = 2.051 -> 2.1
    assert.equal(summary.metrics.worldPercentLabel, "2,1%");

    // Chronological descending order
    assert.equal(summary.entries[0].city, "Montevidéu");
    assert.equal(summary.entries[0].visitedYear, 2026);
    assert.equal(summary.entries[0].visitedMonth, 5);
    // Preserves tripId and manual visitedPlaceId on deduplicated merge
    assert.equal(summary.entries[0].tripId, "trip-uy");
    assert.equal(summary.entries[0].visitedPlaceId, "vp-dup-mvd");

    assert.equal(summary.entries[1].city, "Punta del Este");
    assert.equal(summary.entries[2].city, "Lisboa");
    assert.equal(summary.entries[3].city, "Sintra");
    assert.equal(summary.entries[4].city, "Santiago");
    assert.equal(summary.entries[5].city, "Roma"); // null date sorted last

    // Latest trip groups both Uruguay cities from May 2026
    assert.ok(summary.latestTrip);
    assert.equal(summary.latestTrip.countryCode, "UY");
    assert.equal(summary.latestTrip.countryName, "Uruguai");
    assert.equal(summary.latestTrip.citiesCount, 2);
    assert.deepEqual(summary.latestTrip.cities, [
      "Montevidéu",
      "Punta del Este",
    ]);

    // Numeric IDs for world-atlas highlighting
    assert.ok(summary.visitedNumericIds.includes("858"));
    assert.ok(summary.visitedNumericIds.includes("620"));
    assert.ok(summary.visitedNumericIds.includes("152"));
    assert.ok(summary.visitedNumericIds.includes("380"));
  });

  it("calculates worldPercent over 195 countries and counts all 7 continents accurately", () => {
    const manual: VisitedPlace[] = [
      { id: "1", userId: "u", countryCode: "BR", countryName: "Brasil", city: "Rio", visitedMonth: 1, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "2", userId: "u", countryCode: "US", countryName: "Estados Unidos", city: "Nova York", visitedMonth: 2, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "3", userId: "u", countryCode: "PT", countryName: "Portugal", city: "Porto", visitedMonth: 3, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "4", userId: "u", countryCode: "JP", countryName: "Japão", city: "Kyoto", visitedMonth: 4, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "5", userId: "u", countryCode: "MA", countryName: "Marrocos", city: "Marrakech", visitedMonth: 5, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "6", userId: "u", countryCode: "AU", countryName: "Austrália", city: "Sydney", visitedMonth: 6, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "7", userId: "u", countryCode: "UY", countryName: "Uruguai", city: "Colônia", visitedMonth: 7, visitedYear: 2025, tripId: null, createdAt: "" },
      { id: "8", userId: "u", countryCode: "AQ", countryName: "Antártida", city: "Península Antártica", visitedMonth: 8, visitedYear: 2025, tripId: null, createdAt: "" },
    ];

    const summary = buildPassportSummary([], manual, REF_DATE);
    assert.equal(summary.metrics.countriesCount, 8);
    assert.equal(summary.metrics.worldPercent, 4.1); // 8 / 195 = 4.1025 -> 4.1
    assert.equal(summary.metrics.worldPercentLabel, "4,1%");
    assert.equal(summary.metrics.continentsCount, 7);
    assert.equal(summary.metrics.totalCountriesReference, 195);
    assert.equal(summary.metrics.totalContinentsReference, 7);
  });

  it("handles empty passport gracefully and formats visited dates in pt-BR", () => {
    const summary = buildPassportSummary([], [], REF_DATE);
    assert.equal(summary.entries.length, 0);
    assert.equal(summary.metrics.countriesCount, 0);
    assert.equal(summary.metrics.citiesCount, 0);
    assert.equal(summary.metrics.worldPercent, 0);
    assert.equal(summary.metrics.worldPercentLabel, "0%");
    assert.equal(summary.metrics.continentsCount, 0);
    assert.equal(summary.latestTrip, null);

    assert.equal(formatVisitedDatePt(5, 2026), "Mai 2026");
    assert.equal(formatVisitedDatePt(null, 2024), "2024");
    assert.equal(formatVisitedDatePt(null, null), "");
  });

  it("groups passport entries by country ordered by most recent visit and cities by recency", () => {
    const entries: PassportEntry[] = [
      {
        key: "PT:porto",
        countryCode: "PT",
        countryName: "Portugal",
        city: "Porto",
        visitedMonth: 3,
        visitedYear: 2024,
        tripId: null,
        visitedPlaceId: "vp-pt-1",
      },
      {
        key: "GB:edimburgo",
        countryCode: "GB",
        countryName: "Reino Unido",
        city: "Edimburgo",
        visitedMonth: 5,
        visitedYear: 2026,
        tripId: null,
        visitedPlaceId: "vp-gb-2",
      },
      {
        key: "IT:roma",
        countryCode: "IT",
        countryName: "Itália",
        city: "Roma",
        visitedMonth: null,
        visitedYear: null,
        tripId: null,
        visitedPlaceId: "vp-it-1",
      },
      {
        key: "PT:lisboa",
        countryCode: "PT",
        countryName: "Portugal",
        city: "Lisboa",
        visitedMonth: 10,
        visitedYear: 2025,
        tripId: "trip-pt",
        visitedPlaceId: null,
      },
      {
        key: "GB:londres",
        countryCode: "GB",
        countryName: "Reino Unido",
        city: "Londres",
        visitedMonth: 5,
        visitedYear: 2026,
        tripId: null,
        visitedPlaceId: "vp-gb-1",
      },
    ];

    const groups = groupPassportEntriesByCountry(entries);

    assert.equal(groups.length, 3);
    assert.equal(groups[0].countryCode, "GB");
    assert.equal(groups[0].countryName, "Reino Unido");
    assert.deepEqual(groups[0].cities, ["Edimburgo", "Londres"]);
    assert.equal(groups[0].latestVisitedYear, 2026);
    assert.equal(groups[0].latestVisitedMonth, 5);
    assert.equal(groups[0].latestDateLabel, "Mai 2026");

    assert.equal(groups[1].countryCode, "PT");
    assert.deepEqual(groups[1].cities, ["Lisboa", "Porto"]);
    assert.equal(groups[1].latestDateLabel, "Out 2025");

    assert.equal(groups[2].countryCode, "IT");
    assert.deepEqual(groups[2].cities, ["Roma"]);
    assert.equal(groups[2].latestVisitedYear, null);
    assert.equal(groups[2].latestDateLabel, "");

    assert.deepEqual(groupPassportEntriesByCountry([]), []);
  });
});
