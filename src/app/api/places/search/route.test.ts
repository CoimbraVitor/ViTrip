import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "./route";
import type { PlaceSuggestion } from "@/domain/place-search";

test("GET /api/places/search filters mock cities strictly by countryCode ISO-2", async () => {
  const prevMockAi = process.env.MOCK_AI;
  process.env.MOCK_AI = "true";

  try {
    const parisGbRes = await GET(
      new Request(
        "http://localhost:3000/api/places/search?q=Paris&mode=city&countryCode=GB"
      )
    );
    assert.equal(parisGbRes.status, 200);
    const parisGbJson = (await parisGbRes.json()) as {
      results: PlaceSuggestion[];
      unavailable: boolean;
    };
    assert.deepEqual(parisGbJson.results, []);
    assert.equal(parisGbJson.unavailable, false);

    const londresGbRes = await GET(
      new Request(
        "http://localhost:3000/api/places/search?q=Londres&mode=city&countryCode=gb"
      )
    );
    assert.equal(londresGbRes.status, 200);
    const londresGbJson = (await londresGbRes.json()) as {
      results: PlaceSuggestion[];
    };
    assert.equal(londresGbJson.results.length, 1);
    assert.equal(londresGbJson.results[0]?.city, "Londres");
    assert.equal(londresGbJson.results[0]?.countryCode, "GB");

    const invalidCodeRes = await GET(
      new Request(
        "http://localhost:3000/api/places/search?q=Londres&mode=city&countryCode=INVALID"
      )
    );
    assert.equal(invalidCodeRes.status, 400);
  } finally {
    if (prevMockAi === undefined) delete process.env.MOCK_AI;
    else process.env.MOCK_AI = prevMockAi;
  }
});

test("GET /api/places/search sends Photon city/locality layers without country name in q and rejects POIs", async () => {
  const prevMockAi = process.env.MOCK_AI;
  const originalFetch = globalThis.fetch;
  process.env.MOCK_AI = "false";

  let requestedUrl = "";

  globalThis.fetch = (async (input: string | URL | Request) => {
    requestedUrl = typeof input === "string" ? input : input.toString();
    return new Response(
      JSON.stringify({
        features: [
          {
            geometry: { coordinates: [-77.0428, -12.0464] },
            properties: {
              osm_id: 1,
              osm_key: "amenity",
              osm_value: "place_of_worship",
              type: "house",
              name: "Iglesia La Luz del Mundo",
              country: "Peru",
              countrycode: "PE",
            },
          },
          {
            geometry: { coordinates: [-47.8825, -15.7942] },
            properties: {
              osm_id: 2,
              osm_key: "office",
              osm_value: "diplomatic",
              type: "house",
              name: "Embaixada do Reino Unido",
              country: "Brazil",
              countrycode: "BR",
            },
          },
          {
            geometry: { coordinates: [-0.1278, 51.5074] },
            properties: {
              osm_id: 3,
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
              osm_id: 4,
              osm_key: "boundary",
              osm_value: "administrative",
              type: "city",
              name: "London",
              state: "England",
              country: "United Kingdom",
              countrycode: "GB",
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await GET(
      new Request(
        "http://localhost:3000/api/places/search?q=London&mode=city&country=Reino%20Unido&countryCode=GB"
      )
    );
    assert.equal(res.status, 200);

    const parsedPhotonUrl = new URL(requestedUrl);
    assert.equal(parsedPhotonUrl.searchParams.get("q"), "London");
    assert.equal(parsedPhotonUrl.searchParams.get("limit"), "15");
    assert.deepEqual(parsedPhotonUrl.searchParams.getAll("layer"), [
      "city",
      "locality",
    ]);

    const body = (await res.json()) as {
      results: PlaceSuggestion[];
      unavailable: boolean;
    };
    assert.equal(body.unavailable, false);
    assert.equal(body.results.length, 1);
    assert.equal(body.results[0]?.city, "London");
    assert.equal(body.results[0]?.country, "Reino Unido");
    assert.equal(body.results[0]?.countryCode, "GB");
  } finally {
    globalThis.fetch = originalFetch;
    if (prevMockAi === undefined) delete process.env.MOCK_AI;
    else process.env.MOCK_AI = prevMockAi;
  }
});
