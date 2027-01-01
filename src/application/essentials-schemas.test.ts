import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  copyPackingFromTripSchema,
  listOtherPackingTripsSchema,
  updatePackingItemSchema,
  updateReservationSchema,
} from "./essentials-schemas";

const TRIP_A = "11111111-1111-4111-8111-111111111111";
const TRIP_B = "22222222-2222-4222-8222-222222222222";
const ITEM_ID = "33333333-3333-4333-8333-333333333333";

describe("essentials application schemas", () => {
  it("validates updatePackingItemSchema trimming label and requiring valid category", () => {
    const parsed = updatePackingItemSchema.parse({
      tripId: TRIP_A,
      itemId: ITEM_ID,
      label: "  Adaptador universal  ",
      category: "electronics",
    });

    assert.equal(parsed.label, "Adaptador universal");
    assert.equal(parsed.category, "electronics");

    assert.throws(() =>
      updatePackingItemSchema.parse({
        tripId: TRIP_A,
        itemId: ITEM_ID,
        label: "   ",
        category: "electronics",
      })
    );
  });

  it("validates updateReservationSchema normalizing optional subtitle and safe url", () => {
    const parsed = updateReservationSchema.parse({
      tripId: TRIP_A,
      reservationId: ITEM_ID,
      title: "  Bar Tabaré  ",
      subtitle: "  ",
      url: "https://example.com/reserva",
    });

    assert.equal(parsed.title, "Bar Tabaré");
    assert.equal(parsed.subtitle, null);
    assert.equal(parsed.url, "https://example.com/reserva");

    assert.throws(() =>
      updateReservationSchema.parse({
        tripId: TRIP_A,
        reservationId: ITEM_ID,
        title: "Bar Tabaré",
        url: "javascript:alert(1)",
      })
    );
  });

  it("validates copyPackingFromTripSchema rejecting identical source and target trips", () => {
    const valid = copyPackingFromTripSchema.parse({
      targetTripId: TRIP_A,
      sourceTripId: TRIP_B,
    });
    assert.equal(valid.targetTripId, TRIP_A);
    assert.equal(valid.sourceTripId, TRIP_B);

    const same = copyPackingFromTripSchema.safeParse({
      targetTripId: TRIP_A,
      sourceTripId: TRIP_A,
    });
    assert.equal(same.success, false);
  });

  it("validates listOtherPackingTripsSchema requires a UUID", () => {
    assert.equal(
      listOtherPackingTripsSchema.parse({ tripId: TRIP_A }).tripId,
      TRIP_A
    );
    assert.equal(
      listOtherPackingTripsSchema.safeParse({ tripId: "not-a-uuid" }).success,
      false
    );
  });
});
