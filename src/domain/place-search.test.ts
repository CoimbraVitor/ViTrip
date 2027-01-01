import test from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_PLACES,
  buildPhotonSearchUrl,
  filterAndFormatPhotonFeatures,
  formatPhotonFeature,
  isUrbanSettlementFeature,
  matchesCountryCodeFilter,
  normalizeCountryCode,
  resolveEffectiveCountryCode,
  searchMockPlaces,
  type PhotonFeature,
} from "./place-search";

test("isUrbanSettlementFeature accepts real urban settlements and rejects churches, embassies, streets and POIs", () => {
  const realCities: PhotonFeature[] = [
    {
      geometry: { coordinates: [-0.1278, 51.5074] },
      properties: {
        osm_id: 1,
        osm_type: "N",
        osm_key: "place",
        osm_value: "city",
        type: "city",
        name: "London",
        state: "England",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
    {
      geometry: { coordinates: [-3.1883, 55.9533] },
      properties: {
        osm_id: 2,
        osm_type: "R",
        osm_key: "boundary",
        osm_value: "administrative",
        type: "city",
        name: "Edinburgh",
        state: "Scotland",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
    {
      geometry: { coordinates: [-9.3881, 38.798] },
      properties: {
        osm_id: 3,
        osm_type: "N",
        osm_key: "place",
        osm_value: "town",
        type: "city",
        name: "Sintra",
        state: "Lisboa",
        country: "Portugal",
        countrycode: "PT",
      },
    },
    {
      geometry: { coordinates: [-54.95, -34.9667] },
      properties: {
        osm_id: 4,
        osm_type: "N",
        osm_key: "place",
        osm_value: "locality",
        type: "locality",
        name: "Punta del Este",
        state: "Maldonado",
        country: "Uruguay",
        countrycode: "UY",
      },
    },
    {
      geometry: { coordinates: [-9.42, 38.7] },
      properties: {
        osm_id: 5,
        osm_type: "N",
        osm_key: "place",
        osm_value: "municipality",
        name: "Cascais",
        country: "Portugal",
        countrycode: "PT",
      },
    },
    {
      geometry: { coordinates: [-0.14, 51.51] },
      properties: {
        osm_id: 6,
        osm_type: "N",
        type: "district",
        name: "Westminster",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
  ];

  for (const feature of realCities) {
    assert.equal(
      isUrbanSettlementFeature(feature),
      true,
      `Expected settlement to be accepted: ${feature.properties?.name}`
    );
  }

  const nonCityPois: PhotonFeature[] = [
    {
      geometry: { coordinates: [-77.0428, -12.0464] },
      properties: {
        osm_id: 101,
        osm_key: "amenity",
        osm_value: "place_of_worship",
        type: "house",
        name: "Iglesia La Luz del Mundo",
        city: "Lima",
        country: "Peru",
        countrycode: "PE",
      },
    },
    {
      geometry: { coordinates: [-47.8825, -15.7942] },
      properties: {
        osm_id: 102,
        osm_key: "office",
        osm_value: "diplomatic",
        type: "house",
        name: "Embaixada do Reino Unido",
        city: "Brasília",
        country: "Brazil",
        countrycode: "BR",
      },
    },
    {
      geometry: { coordinates: [-58.3816, -34.6037] },
      properties: {
        osm_id: 103,
        osm_key: "amenity",
        osm_value: "embassy",
        type: "other",
        name: "Embajada del Reino Unido",
        city: "Buenos Aires",
        country: "Argentina",
        countrycode: "AR",
      },
    },
    {
      geometry: { coordinates: [-3.7038, 40.4168] },
      properties: {
        osm_id: 104,
        osm_key: "highway",
        osm_value: "residential",
        type: "street",
        name: "Calle Reino Unido",
        street: "Calle Reino Unido",
        city: "Madrid",
        country: "Spain",
        countrycode: "ES",
      },
    },
    {
      geometry: { coordinates: [-99.1332, 19.4326] },
      properties: {
        osm_id: 105,
        osm_key: "amenity",
        osm_value: "restaurant",
        type: "house",
        name: "Restaurante Reino Unido",
        city: "Ciudad de México",
        country: "Mexico",
        countrycode: "MX",
      },
    },
    {
      geometry: { coordinates: [-0.13, 51.51] },
      properties: {
        osm_id: 106,
        osm_key: "shop",
        osm_value: "clothes",
        type: "house",
        name: "London Boutique",
        city: "London",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
    {
      geometry: { coordinates: [-0.13, 51.51] },
      properties: {
        osm_id: 107,
        osm_key: "place",
        osm_value: "country",
        type: "country",
        name: "United Kingdom",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
    {
      geometry: { coordinates: [-0.13, 51.51] },
      properties: {
        osm_id: 108,
        osm_key: "boundary",
        osm_value: "administrative",
        type: "state",
        name: "England",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
  ];

  for (const feature of nonCityPois) {
    assert.equal(
      isUrbanSettlementFeature(feature),
      false,
      `Expected POI/non-city to be rejected: ${feature.properties?.name}`
    );
  }
});

test("buildPhotonSearchUrl uses native city/locality layers and limit=15 without appending country name in city mode", () => {
  const cityUrl = buildPhotonSearchUrl({
    query: "Paris",
    mode: "city",
    countryHint: "Reino Unido",
    countryCode: "GB",
  });

  assert.equal(cityUrl.searchParams.get("q"), "Paris");
  assert.equal(cityUrl.searchParams.get("limit"), "15");
  assert.equal(cityUrl.searchParams.get("lang"), "default");
  assert.deepEqual(cityUrl.searchParams.getAll("layer"), ["city", "locality"]);

  const addressUrl = buildPhotonSearchUrl({
    query: "Av. da Liberdade, 185",
    mode: "address",
    countryHint: "Portugal",
  });

  assert.equal(
    addressUrl.searchParams.get("q"),
    "Av. da Liberdade, 185, Portugal"
  );
  assert.equal(addressUrl.searchParams.get("limit"), "6");
  assert.deepEqual(addressUrl.searchParams.getAll("layer"), []);
});

test("filterAndFormatPhotonFeatures enforces strict ISO-2 countryCode filter in city mode", () => {
  const mixedFeatures: PhotonFeature[] = [
    {
      geometry: { coordinates: [2.3522, 48.8566] },
      properties: {
        osm_id: 1,
        osm_key: "place",
        osm_value: "city",
        type: "city",
        name: "Paris",
        state: "Île-de-France",
        country: "France",
        countrycode: "FR",
      },
    },
    {
      geometry: { coordinates: [-77.0428, -12.0464] },
      properties: {
        osm_id: 2,
        osm_key: "amenity",
        osm_value: "place_of_worship",
        type: "house",
        name: "Iglesia La Luz del Mundo",
        country: "Peru",
        countrycode: "PE",
      },
    },
    {
      geometry: { coordinates: [-99.1332, 19.4326] },
      properties: {
        osm_id: 3,
        osm_key: "place",
        osm_value: "city",
        type: "city",
        name: "París",
        state: "Chiapas",
        country: "Mexico",
        countrycode: "MX",
      },
    },
    {
      geometry: { coordinates: [-3.7038, 40.4168] },
      properties: {
        osm_id: 4,
        osm_key: "office",
        osm_value: "diplomatic",
        type: "house",
        name: "Embaixada do Reino Unido",
        country: "Spain",
        countrycode: "ES",
      },
    },
    {
      geometry: { coordinates: [-58.3816, -34.6037] },
      properties: {
        osm_id: 5,
        osm_key: "amenity",
        osm_value: "embassy",
        type: "house",
        name: "Embajada del Reino Unido",
        country: "Argentina",
        countrycode: "AR",
      },
    },
  ];

  // Searching "Paris" with countryCode="GB" must return zero results (no FR, PE, MX, ES, AR leaks)
  const parisInGb = filterAndFormatPhotonFeatures(mixedFeatures, {
    mode: "city",
    countryCode: "GB",
  });
  assert.deepEqual(parisInGb, []);

  // Searching with countryCode="FR" keeps only Paris, France and normalizes countryCode to uppercase
  const parisInFr = filterAndFormatPhotonFeatures(mixedFeatures, {
    mode: "city",
    countryCode: "fr",
  });
  assert.equal(parisInFr.length, 1);
  assert.equal(parisInFr[0]?.city, "Paris");
  assert.equal(parisInFr[0]?.country, "França");
  assert.equal(parisInFr[0]?.countryCode, "FR");
});

test("filterAndFormatPhotonFeatures deduplicates cities by (city, state, countryCode)", () => {
  const features: PhotonFeature[] = [
    {
      geometry: { coordinates: [-0.1278, 51.5074] },
      properties: {
        osm_id: 10,
        osm_type: "N",
        osm_key: "place",
        osm_value: "city",
        type: "city",
        name: "London",
        state: "England",
        country: "United Kingdom",
        countrycode: "gb",
      },
    },
    {
      geometry: { coordinates: [-0.1276, 51.5073] },
      properties: {
        osm_id: 11,
        osm_type: "R",
        osm_key: "boundary",
        osm_value: "administrative",
        type: "city",
        name: "London",
        city: "London",
        state: "England",
        country: "United Kingdom",
        countrycode: "GB",
      },
    },
    {
      geometry: { coordinates: [-81.2497, 42.9849] },
      properties: {
        osm_id: 12,
        osm_type: "N",
        osm_key: "place",
        osm_value: "city",
        type: "city",
        name: "London",
        state: "Ontario",
        country: "Canada",
        countrycode: "CA",
      },
    },
  ];

  const allLondons = filterAndFormatPhotonFeatures(features, { mode: "city" });
  assert.equal(allLondons.length, 2);
  assert.deepEqual(
    allLondons.map((item) => ({ city: item.city, countryCode: item.countryCode })),
    [
      { city: "London", countryCode: "GB" },
      { city: "London", countryCode: "CA" },
    ]
  );

  const gbOnly = filterAndFormatPhotonFeatures(features, {
    mode: "city",
    countryCode: "GB",
  });
  assert.equal(gbOnly.length, 1);
  assert.equal(gbOnly[0]?.countryCode, "GB");
  assert.equal(gbOnly[0]?.country, "Reino Unido");
});

test("mode='address' preserves full street addresses, hotels and POIs without city-only rejection", () => {
  const addressFeatures: PhotonFeature[] = [
    {
      geometry: { coordinates: [-9.1419, 38.7155] },
      properties: {
        osm_id: 201,
        osm_type: "W",
        osm_key: "tourism",
        osm_value: "hotel",
        type: "house",
        name: "Hotel Avenida Palace",
        street: "Rua 1º de Dezembro",
        housenumber: "123",
        postcode: "1200-359",
        city: "Lisboa",
        state: "Lisboa",
        country: "Portugal",
        countrycode: "pt",
      },
    },
    {
      geometry: { coordinates: [-9.1462, 38.7204] },
      properties: {
        osm_id: 202,
        osm_type: "W",
        osm_key: "tourism",
        osm_value: "hotel",
        type: "house",
        name: "Tivoli Avenida Liberdade",
        street: "Av. da Liberdade",
        housenumber: "185",
        postcode: "1269-050",
        city: "Lisboa",
        state: "Lisboa",
        country: "Portugal",
        countrycode: "pt",
      },
    },
  ];

  // Both distinct addresses in the same city must be preserved in address mode
  const results = filterAndFormatPhotonFeatures(addressFeatures, {
    mode: "address",
    countryCode: "PT",
  });
  assert.equal(results.length, 2);
  assert.equal(results[0]?.primaryText, "Hotel Avenida Palace");
  assert.equal(results[0]?.city, "Lisboa");
  assert.equal(results[0]?.countryCode, "PT");
  assert.ok(results[0]?.address.includes("Rua 1º de Dezembro, 123"));
  assert.ok(results[0]?.address.includes("1200-359"));
  assert.equal(results[1]?.primaryText, "Tivoli Avenida Liberdade");

  // Same feature is strictly rejected in city mode
  assert.equal(formatPhotonFeature(addressFeatures[0], 0, "city"), null);
});

test("searchMockPlaces respects mode='city', countryCode ISO-2 filter, and includes GB and UY fixtures", () => {
  // All mock places carry a valid uppercase ISO-2 countryCode
  for (const place of MOCK_PLACES) {
    assert.match(place.countryCode, /^[A-Z]{2}$/);
  }

  // Paris with countryCode="GB" returns empty list
  assert.deepEqual(searchMockPlaces("Paris", "city", "GB"), []);

  // Londres / London with countryCode="GB" returns Reino Unido city
  const londres = searchMockPlaces("Londres", "city", "GB");
  assert.equal(londres.length, 1);
  assert.equal(londres[0]?.city, "Londres");
  assert.equal(londres[0]?.countryCode, "GB");

  const londonAlias = searchMockPlaces("London", "city", "GB");
  assert.equal(londonAlias[0]?.city, "Londres");

  // Edimburgo GB + Montevidéu UY + Punta del Este UY present and filtered properly
  const edimburgo = searchMockPlaces("Edimburgo", "city", "GB");
  assert.equal(edimburgo[0]?.city, "Edimburgo");
  assert.equal(edimburgo[0]?.countryCode, "GB");

  const montevideu = searchMockPlaces("Montevidéu", "city", "UY");
  assert.equal(montevideu[0]?.city, "Montevidéu");
  assert.equal(montevideu[0]?.countryCode, "UY");

  const punta = searchMockPlaces("Punta del Este", "city", "UY");
  assert.equal(punta[0]?.city, "Punta del Este");
  assert.equal(punta[0]?.countryCode, "UY");

  // City mode rejects hotels/POIs even in mock mode
  assert.deepEqual(searchMockPlaces("Hotel Avenida", "city", "PT"), []);
  assert.deepEqual(searchMockPlaces("Torre Eiffel", "city", "FR"), []);

  // Address mode still finds hotels/POIs with full address
  const hotel = searchMockPlaces("Hotel Avenida", "address", "PT");
  assert.equal(hotel.length, 1);
  assert.equal(hotel[0]?.countryCode, "PT");
  assert.ok(hotel[0]?.address.includes("Rua 1º de Dezembro, 123"));
});

test("normalizeCountryCode, matchesCountryCodeFilter and resolveEffectiveCountryCode work strictly", () => {
  assert.equal(normalizeCountryCode("gb"), "GB");
  assert.equal(normalizeCountryCode(" PT "), "PT");
  assert.equal(normalizeCountryCode(""), undefined);
  assert.equal(normalizeCountryCode("GBR"), undefined);
  assert.equal(normalizeCountryCode("12"), undefined);

  assert.equal(
    resolveEffectiveCountryCode({
      mode: "city",
      countryCode: "GB",
      countryHint: "França",
    }),
    "GB"
  );
  assert.equal(
    resolveEffectiveCountryCode({
      mode: "city",
      countryHint: "Reino Unido",
    }),
    "GB"
  );
  assert.equal(
    resolveEffectiveCountryCode({
      mode: "address",
      countryHint: "Reino Unido",
    }),
    undefined
  );

  assert.equal(
    matchesCountryCodeFilter(
      { properties: { countrycode: "gb" } },
      "GB"
    ),
    true
  );
  assert.equal(
    matchesCountryCodeFilter(
      { properties: { countrycode: "PE" } },
      "GB"
    ),
    false
  );
  assert.equal(
    matchesCountryCodeFilter({ properties: {} }, "GB"),
    false
  );
});
