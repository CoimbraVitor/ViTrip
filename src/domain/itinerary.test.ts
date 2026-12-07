import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDayRouteCoordinates,
  filterDiningByCategory,
  haversineDistanceKm,
  nextDayNumber,
  resolveRouteOrigin,
} from "./itinerary";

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
