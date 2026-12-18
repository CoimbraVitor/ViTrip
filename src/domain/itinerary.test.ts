import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDayRouteCoordinates,
  buildGoogleMapsDayRouteUrl,
  computeDayRouteSummary,
  filterDiningByCategory,
  haversineDistanceKm,
  nextDayNumber,
  resolveRouteOrigin,
} from "./itinerary";
import { formatDistanceKm, pluralize } from "./format";

test("filterDiningByCategory filters strictly by category or returns all", () => {
  const items = [
    { id: "1", category: "fast_food" as const },
    { id: "2", category: "cost_benefit" as const },
    { id: "3", category: "must_try" as const },
  ];

  assert.equal(filterDiningByCategory(items, "all").length, 3);
  assert.deepEqual(
    filterDiningByCategory(items, "must_try").map((i) => i.id),
    ["3"]
  );
  assert.deepEqual(
    filterDiningByCategory(items, "fast_food").map((i) => i.id),
    ["1"]
  );
});

test("buildDayRouteCoordinates starts at selected hotel then orders attractions", () => {
  const route = buildDayRouteCoordinates(
    {
      name: "Hotel Chiado",
      optionLabel: "B",
      address: "Rua Garrett",
      latitude: 38.7106,
      longitude: -9.1411,
    },
    [
      { orderIndex: 2, latitude: 38.7139, longitude: -9.1334 },
      { orderIndex: 1, latitude: 38.7075, longitude: -9.1364 },
    ]
  );

  assert.deepEqual(route, [
    [38.7106, -9.1411],
    [38.7075, -9.1364],
    [38.7139, -9.1334],
  ]);
});

test("nextDayNumber increments from max day number", () => {
  assert.equal(nextDayNumber([]), 1);
  assert.equal(nextDayNumber([{ dayNumber: 1 }, { dayNumber: 3 }]), 4);
});

test("resolveRouteOrigin uses GPS when user is near destination and falls back to hotel when far", () => {
  const hotel = {
    name: "Hotel Chiado",
    optionLabel: "B",
    address: "Rua Garrett",
    latitude: 38.7106,
    longitude: -9.1411,
  };
  const lisbonRef = { latitude: 38.7075, longitude: -9.1364 };

  // User in Lisbon (~0.5 km away) -> GPS mode
  const near = resolveRouteOrigin({
    useHotelAsOrigin: false,
    userLocation: { latitude: 38.712, longitude: -9.138 },
    gpsStatus: "granted",
    hotel,
    referencePoint: lisbonRef,
  });
  assert.equal(near.mode, "gps");
  assert.equal(near.fallbackNotice, null);
  assert.ok(haversineDistanceKm(38.712, -9.138, 38.7075, -9.1364) < 2);

  // User in São Paulo (~7900 km away) -> silent fallback to hotel
  const far = resolveRouteOrigin({
    useHotelAsOrigin: false,
    userLocation: { latitude: -23.5505, longitude: -46.6333 },
    gpsStatus: "granted",
    hotel,
    referencePoint: lisbonRef,
  });
  assert.equal(far.mode, "hotel");
  assert.ok(far.fallbackNotice?.includes("longe do destino"));

  // Explicit checkbox -> hotel without warning
  const explicitHotel = resolveRouteOrigin({
    useHotelAsOrigin: true,
    userLocation: { latitude: 38.712, longitude: -9.138 },
    gpsStatus: "granted",
    hotel,
    referencePoint: lisbonRef,
  });
  assert.equal(explicitHotel.mode, "hotel");
  assert.equal(explicitHotel.fallbackNotice, null);

  // Without hotel: never claims to use hotel as origin
  const noHotelFar = resolveRouteOrigin({
    useHotelAsOrigin: false,
    userLocation: { latitude: -23.5505, longitude: -46.6333 },
    gpsStatus: "granted",
    hotel: null,
    referencePoint: lisbonRef,
  });
  assert.equal(noHotelFar.mode, "none");
  assert.equal(noHotelFar.origin, null);
  assert.ok(!noHotelFar.fallbackNotice?.toLowerCase().includes("hotel"));

  const noHotelDenied = resolveRouteOrigin({
    useHotelAsOrigin: false,
    userLocation: null,
    gpsStatus: "denied",
    hotel: null,
    referencePoint: lisbonRef,
  });
  assert.equal(noHotelDenied.mode, "none");
  assert.equal(noHotelDenied.fallbackNotice, null);
});

test("computeDayRouteSummary skips visited stops and calculates remaining leg distances", () => {
  const summary = computeDayRouteSummary(null, [
    { id: "a1", orderIndex: 1, latitude: 38.7075, longitude: -9.1364, visited: true },
    { id: "a2", orderIndex: 2, latitude: 38.712, longitude: -9.1402, visited: false },
    { id: "a3", orderIndex: 3, latitude: 38.7139, longitude: -9.1334, visited: false },
  ]);

  assert.equal(summary.pendingCount, 2);
  assert.equal(summary.legs.length, 2);
  assert.equal(summary.legs[0].attractionId, "a2");
  assert.equal(summary.legs[0].distanceFromPrevKm, null);
  assert.equal(summary.legs[1].attractionId, "a3");
  assert.ok((summary.legs[1].distanceFromPrevKm ?? 0) > 0.4);
  assert.ok(summary.totalKm > 0.4);
});

test("buildGoogleMapsDayRouteUrl starts from current location, ignores hotel, and excludes visited stops", () => {
  const url = buildGoogleMapsDayRouteUrl({
    attractions: [
      { orderIndex: 1, name: "Praça do Comércio", latitude: 38.7075, longitude: -9.1364, visited: true },
      { orderIndex: 2, name: "Convento do Carmo", latitude: 38.712, longitude: -9.1402, visited: false },
      { orderIndex: 3, name: "Castelo de São Jorge", latitude: 38.7139, longitude: -9.1334, visited: false },
    ],
    city: "Lisboa",
    country: "Portugal",
  });
  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, "https://www.google.com/maps/dir/");
  // No origin param -> Google Maps uses the traveler's live current location
  assert.equal(parsed.searchParams.get("origin"), null);
  // Visited stop 1 is excluded; stop 2 is waypoint; stop 3 is destination
  assert.ok(!(parsed.searchParams.get("waypoints") ?? "").includes("Praça do Comércio"));
  assert.match(parsed.searchParams.get("waypoints") ?? "", /Convento do Carmo/);
  assert.match(parsed.searchParams.get("destination") ?? "", /Castelo de São Jorge/);

  // Single remaining stop still yields a valid Google Maps route from current location
  const singleStopUrl = buildGoogleMapsDayRouteUrl({
    attractions: [
      { orderIndex: 1, name: "Praça do Comércio", latitude: 38.7075, longitude: -9.1364, visited: true },
      { orderIndex: 2, name: "Convento do Carmo", latitude: 38.712, longitude: -9.1402, visited: false },
    ],
    city: "Lisboa",
    country: "Portugal",
  });
  assert.ok(singleStopUrl);
  const parsedSingle = new URL(singleStopUrl);
  assert.equal(parsedSingle.searchParams.get("origin"), null);
  assert.equal(parsedSingle.searchParams.get("waypoints"), null);
  assert.match(parsedSingle.searchParams.get("destination") ?? "", /Convento do Carmo/);

  // All visited -> returns null
  const allVisitedUrl = buildGoogleMapsDayRouteUrl({
    attractions: [
      { orderIndex: 1, name: "Praça do Comércio", latitude: 38.7075, longitude: -9.1364, visited: true },
    ],
  });
  assert.equal(allVisitedUrl, null);
});

test("pluralize and formatDistanceKm format PT-BR labels cleanly", () => {
  assert.equal(pluralize(1, "dia", "dias"), "1 dia");
  assert.equal(pluralize(4, "dia", "dias"), "4 dias");
  assert.equal(pluralize(1, "atração", "atrações"), "1 atração");
  assert.equal(formatDistanceKm(0.42), "400 m");
  assert.equal(formatDistanceKm(2.36), "2,4 km");
});
