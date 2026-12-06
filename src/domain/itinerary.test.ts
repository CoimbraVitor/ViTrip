import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDayRouteCoordinates,
  filterDiningByCategory,
  nextDayNumber,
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
