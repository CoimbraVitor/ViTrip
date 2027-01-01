import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchDestinationClassics,
  searchInterestPlaces,
} from "./wikidata-client";
import {
  clearInMemoryDestinationGuidesCache,
  InMemoryDestinationGuidesCache,
} from "@/infrastructure/supabase/destination-guides-cache-repository";

test("fetchDestinationClassics returns Paris mandatory classics ordered by sitelinks in mock mode", async () => {
  const res = await fetchDestinationClassics({
    destinations: [{ city: "Paris", country: "França" }],
    isMock: true,
  });

  const names = res.classics.map((c) => c.name);
  assert.ok(names.some((n) => /Torre Eiffel/i.test(n)));
  assert.ok(names.some((n) => /Louvre/i.test(n)));
  assert.ok(names.some((n) => /Notre-Dame/i.test(n)));
  assert.ok(names.some((n) => /Arco do Triunfo/i.test(n)));
  assert.ok(names.some((n) => /Sacr[eé]-C[œo]ur/i.test(n)));
  assert.ok(res.classics[0].sitelinks >= res.classics[1].sitelinks);
});

test("searchInterestPlaces finds Freud Museum London for Londres + Psicologia with real coords & URL", async () => {
  const res = await searchInterestPlaces({
    destinations: ["Londres"],
    country: "Reino Unido",
    interests: ["Psicologia", "História"],
    isMock: true,
  });

  const freud = res.places.find((p) => /Freud Museum/i.test(p.name));
  assert.ok(freud, "Expected Freud Museum London to be discovered");
  assert.ok(typeof freud.latitude === "number" && freud.latitude > 51.4);
  assert.ok(typeof freud.longitude === "number" && freud.longitude < 0);
  assert.match(freud.url ?? "", /wikipedia\.org/i);
});

test("fetchDestinationClassics uses cache on subsequent calls in live mode", async () => {
  clearInMemoryDestinationGuidesCache();
  const cache = new InMemoryDestinationGuidesCache();
  let fetchCount = 0;

  const mockFetch: typeof fetch = async (input) => {
    fetchCount += 1;
    const url = String(input);
    if (url.includes("en.wikipedia.org/w/api.php")) {
      return new Response(
        JSON.stringify({
          query: {
            pages: {
              "1": { coordinates: [{ lat: 41.9028, lon: 12.4964 }] },
            },
          },
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        results: {
          bindings: [
            {
              item: { value: "http://www.wikidata.org/entity/Q10285" },
              itemLabel: { value: "Coliseu" },
              itemDescription: { value: "Anfiteatro romano" },
              sitelinks: { value: "160" },
              coord: { value: "Point(12.4922 41.8902)" },
              article: { value: "https://en.wikipedia.org/wiki/Colosseum" },
            },
          ],
        },
      }),
      { status: 200 }
    );
  };

  const first = await fetchDestinationClassics({
    destinations: [{ city: "Roma", country: "Itália" }],
    cache,
    isMock: false,
    fetchImpl: mockFetch,
  });
  assert.equal(first.classics[0]?.name, "Coliseu");
  const countAfterFirst = fetchCount;
  assert.ok(countAfterFirst >= 2);

  // Second call hits cache -> zero extra HTTP calls
  const second = await fetchDestinationClassics({
    destinations: [{ city: "Roma", country: "Itália" }],
    cache,
    isMock: false,
    fetchImpl: mockFetch,
  });
  assert.equal(second.classics[0]?.name, "Coliseu");
  assert.equal(fetchCount, countAfterFirst);
});
