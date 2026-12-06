import test from "node:test";
import assert from "node:assert/strict";
import { createHotelOptionSchema, createTripSchema } from "./trip-schemas";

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
