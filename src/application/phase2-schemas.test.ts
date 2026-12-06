import test from "node:test";
import assert from "node:assert/strict";
import {
  createAttractionSchema,
  createDiningSchema,
  travelerProfileSchema,
} from "./phase2-schemas";

test("travelerProfileSchema validates age bounds and mobility level", () => {
  const ok = travelerProfileSchema.safeParse({
    name: "Helena",
    age: "58",
    professionInterests: "Psicologia, história",
    mobilityLevel: "low_effort",
    mobilityNotes: "Evitar escadarias longas",
    dietaryPreferences: "Peixes e frutos do mar",
  });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.age, 58);

  const badAge = travelerProfileSchema.safeParse({
    name: "Helena",
    age: 150,
    mobilityLevel: "low_effort",
  });
  assert.equal(badAge.success, false);
});

test("createAttractionSchema validates latitude/longitude bounds", () => {
  const badLat = createAttractionSchema.safeParse({
    itineraryDayId: "11111111-1111-4111-8111-111111111111",
    tripId: "22222222-2222-4222-8222-222222222222",
    orderIndex: 1,
    name: "Castelo",
    latitude: 95,
    longitude: -9.13,
  });
  assert.equal(badLat.success, false);
});

test("createDiningSchema accepts valid dining categories only", () => {
  const ok = createDiningSchema.safeParse({
    attractionId: "11111111-1111-4111-8111-111111111111",
    tripId: "22222222-2222-4222-8222-222222222222",
    name: "Martinho da Arcada",
    category: "must_try",
    walkingMinutes: "2",
    latitude: "38.7082",
    longitude: "-9.1359",
  });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.walkingMinutes, 2);
});
