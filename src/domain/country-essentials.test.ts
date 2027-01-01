import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COUNTRY_ESSENTIALS_CATALOG,
  aggregateCountryEssentials,
  extractTripCountries,
  findCountryEssentials,
} from "./country-essentials";

describe("country-essentials catalog (0% AI)", () => {
  it("resolves countries by ISO-2 code, Portuguese name, and English alias", () => {
    assert.equal(findCountryEssentials("PT")?.code, "PT");
    assert.equal(findCountryEssentials("portugal")?.code, "PT");
    assert.equal(findCountryEssentials("Holanda")?.code, "NL");
    assert.equal(findCountryEssentials("United Kingdom")?.code, "GB");
    assert.equal(findCountryEssentials("EUA")?.code, "US");
    assert.equal(findCountryEssentials("Uruguai")?.code, "UY");
    assert.equal(findCountryEssentials("Japão")?.code, "JP");
    assert.equal(findCountryEssentials("Países Baixos")?.code, "NL");
    assert.equal(findCountryEssentials("Desconhecido"), null);
  });

  it("enforces verified Mercosul, Schengen, UK ETA, and US visa document rules", () => {
    const uy = findCountryEssentials("UY")!;
    assert.match(uy.documentRequirement, /RG físico/i);
    assert.match(uy.documentRequirement, /CNH não vale/i);
    assert.equal(uy.voltage, "220V");

    const pt = findCountryEssentials("PT")!;
    assert.equal(pt.requiresSchengenInsurance, true);
    assert.match(pt.documentRequirement, /EUR 30\.000/);

    const gb = findCountryEssentials("GB")!;
    assert.match(gb.documentRequirement, /ETA/);
    assert.deepEqual(gb.plugTypes, ["G"]);

    const us = findCountryEssentials("US")!;
    assert.match(us.documentRequirement, /B1\/B2/);
    assert.deepEqual(us.plugTypes, ["A", "B"]);
  });

  it("extracts and deduplicates multiple countries from tripLegs and composite country strings", () => {
    const eurotrip = extractTripCountries({
      country: "Portugal · Espanha · França",
      tripLegs: [
        { country: "Portugal", countryCode: "PT" },
        { country: "Portugal", countryCode: "PT" },
        { country: "Espanha", countryCode: "ES" },
        { country: "Reino Unido", countryCode: "GB" },
      ],
    });

    assert.deepEqual(
      eurotrip.map((c) => c.code),
      ["PT", "ES", "GB", "FR"]
    );
  });

  it("aggregates multi-country Eurotrip essentials without duplicating plug types or currencies", () => {
    const countries = extractTripCountries({
      tripLegs: [
        { country: "Portugal", countryCode: "PT" },
        { country: "Espanha", countryCode: "ES" },
        { country: "Reino Unido", countryCode: "GB" },
      ],
    });

    const agg = aggregateCountryEssentials(countries);

    assert.equal(agg.countries.length, 3);
    assert.deepEqual(agg.plugTypes, ["C", "F", "G"]);
    assert.deepEqual(
      agg.currencies.map((c) => c.code),
      ["EUR", "GBP"]
    );
    assert.equal(agg.requiresPassport, true);
    assert.equal(agg.requiresSchengenInsurance, true);
    assert.equal(agg.requiresVisaOrEta, true);
    assert.equal(agg.needsAdapter, true);
    assert.match(agg.documentSummary, /EUR 30\.000/);
    assert.match(agg.documentSummary, /ETA/);
    assert.match(agg.powerSummary, /C, F, G/);
  });

  it("recognizes Mercosul-only multi-country trips without requiring passport", () => {
    const mercosul = extractTripCountries({
      country: "Uruguai e Argentina",
    });
    const agg = aggregateCountryEssentials(mercosul);

    assert.deepEqual(
      mercosul.map((c) => c.code),
      ["UY", "AR"]
    );
    assert.equal(agg.requiresPassport, false);
    assert.equal(agg.allowsMercosulRgOnly, true);
    assert.equal(agg.requiresSchengenInsurance, false);
    assert.match(agg.documentSummary, /RG físico/);
    assert.match(agg.documentSummary, /CNH não vale/);
  });

  it("contains zero Unicode emojis across all catalog fields", () => {
    const emojiRe = /\p{Extended_Pictographic}/u;
    for (const c of COUNTRY_ESSENTIALS_CATALOG) {
      const joined = [
        c.name,
        c.voltage,
        c.plugSummary,
        c.adapterNote,
        c.documentRequirement,
        c.currencyName,
        c.timezoneFromBrasilia,
      ].join(" ");
      assert.equal(
        emojiRe.test(joined),
        false,
        `Emoji found in country ${c.code}`
      );
    }
  });
});
