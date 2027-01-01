import test from "node:test";
import assert from "node:assert/strict";
import {
  createHotelOptionSchema,
  createTripSchema,
  tripProfileSchema,
} from "./trip-schemas";

test("createTripSchema rejects endDate earlier than startDate", () => {
  const res = createTripSchema.safeParse({
    title: "Lisboa 2026",
    destination: "Lisboa",
    country: "Portugal",
    startDate: "2026-05-14",
    endDate: "2026-05-10",
  });
  assert.equal(res.success, false);
});

test("createTripSchema accepts valid trip with defaults", () => {
  const res = createTripSchema.safeParse({
    title: "Lisboa 2026",
    destination: "Lisboa",
    startDate: "2026-05-10",
    endDate: "2026-05-14",
  });
  assert.equal(res.success, true);
  if (res.success) {
    assert.equal(res.data.status, "planning");
    assert.equal(res.data.country, "");
  }
});

test("createHotelOptionSchema uppercases optionLabel and currency", () => {
  const res = createHotelOptionSchema.safeParse({
    tripId: "11111111-1111-4111-8111-111111111111",
    optionLabel: "b",
    hotelName: "Hotel Chiado Central",
    currency: "eur",
    priceTotal: 1250,
  });
  assert.equal(res.success, true);
  if (res.success) {
    assert.equal(res.data.optionLabel, "B");
    assert.equal(res.data.currency, "EUR");
  }
});

test("createTripSchema accepts valid multi-city tripLegs and rejects overlapping legs", () => {
  const valid = createTripSchema.safeParse({
    title: "Eurotrip 2027",
    destination: "Londres · Paris",
    country: "Reino Unido · França",
    startDate: "2027-05-10",
    endDate: "2027-05-18",
    tripLegs: [
      {
        city: "Londres",
        country: "Reino Unido",
        countryCode: "gb",
        startDate: "2027-05-10",
        endDate: "2027-05-14",
      },
      {
        city: "Paris",
        country: "França",
        countryCode: "fr",
        startDate: "2027-05-15",
        endDate: "2027-05-18",
      },
    ],
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.tripLegs?.[0].countryCode, "GB");
    assert.equal(valid.data.tripLegs?.[1].countryCode, "FR");
  }

  const overlapping = createTripSchema.safeParse({
    title: "Eurotrip inválida",
    destination: "Londres · Paris",
    country: "Reino Unido · França",
    startDate: "2027-05-10",
    endDate: "2027-05-18",
    tripLegs: [
      {
        city: "Londres",
        country: "Reino Unido",
        startDate: "2027-05-10",
        endDate: "2027-05-14",
      },
      {
        city: "Paris",
        country: "França",
        startDate: "2027-05-13",
        endDate: "2027-05-18",
      },
    ],
  });
  assert.equal(overlapping.success, false);
});

test("tripProfileSchema validates companions, groupSize bounds, pace, mobility and defaults", () => {
  const withDefaults = tripProfileSchema.safeParse({});
  assert.equal(withDefaults.success, true);
  if (withDefaults.success) {
    assert.equal(withDefaults.data.companions, "couple");
    assert.equal(withDefaults.data.groupSize, 2);
    assert.equal(withDefaults.data.pace, "balanced");
    assert.equal(withDefaults.data.mobility, "moderate");
    assert.deepEqual(withDefaults.data.interests, []);
  }

  const fullProfile = tripProfileSchema.safeParse({
    companions: "family",
    groupSize: "4",
    ageRange: "30 a 65 anos",
    interests: ["Gastronomia", "História"],
    pace: "light",
    mobility: "low_effort",
    dietary: "Sem glúten",
    notes: "Prefere passeios pela manhã",
  });
  assert.equal(fullProfile.success, true);
  if (fullProfile.success) {
    assert.equal(fullProfile.data.groupSize, 4);
    assert.equal(fullProfile.data.mobility, "low_effort");
  }

  const invalidGroup = tripProfileSchema.safeParse({ groupSize: 0 });
  assert.equal(invalidGroup.success, false);

  const invalidPace = tripProfileSchema.safeParse({ pace: "turbo" });
  assert.equal(invalidPace.success, false);
});
