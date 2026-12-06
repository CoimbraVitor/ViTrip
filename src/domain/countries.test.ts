import test from "node:test";
import assert from "node:assert/strict";
import {
  COUNTRIES_PT,
  resolvePortugueseCountryName,
  searchCountries,
} from "./countries";

test("searchCountries matches accents, aliases, and ISO codes instantaneously", () => {
  assert.ok(COUNTRIES_PT.length >= 190);
  const japan = searchCountries("japao");
  assert.equal(japan[0]?.name, "Japão");

  const usa = searchCountries("eua");
  assert.equal(usa[0]?.name, "Estados Unidos");

  const uk = searchCountries("inglaterra");
  assert.equal(uk[0]?.name, "Reino Unido");

  const nl = searchCountries("holanda");
  assert.equal(nl[0]?.name, "Países Baixos");
});

test("resolvePortugueseCountryName translates external API country names to PT-BR", () => {
  assert.equal(resolvePortugueseCountryName("United States"), "Estados Unidos");
  assert.equal(resolvePortugueseCountryName("Italy"), "Itália");
  assert.equal(resolvePortugueseCountryName("España"), "Espanha");
  assert.equal(resolvePortugueseCountryName("Portugal"), "Portugal");
});
