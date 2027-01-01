import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeDaySpatialAnchor,
  isDiningPinWithinDayRadius,
  isDiningUnconfirmedOnMap,
  isValidMapCoord,
  MAX_DINING_PIN_RADIUS_KM,
} from "./dining-spatial-guard";

describe("dining-spatial-guard (25 km day radius)", () => {
  const montevideoAttractions = [
    { latitude: -34.9078, longitude: -56.2012 }, // Teatro Solís
    { latitude: -34.9059, longitude: -56.2121 }, // Mercado del Puerto
    { latitude: -34.9154, longitude: -56.1636 }, // Rambla Pocitos
  ];

  const puntaDelEsteHotel = { latitude: -34.9598, longitude: -54.9437 };

  it("validates finite non-zero coordinates", () => {
    assert.equal(isValidMapCoord(-34.9078, -56.2012), true);
    assert.equal(isValidMapCoord(0, 0), false);
    assert.equal(isValidMapCoord(95, -56), false);
    assert.equal(isValidMapCoord(Number.NaN, -56), false);
  });

  it("computes day anchor from attractions centroid before hotel fallback", () => {
    const anchor = computeDaySpatialAnchor(
      montevideoAttractions,
      puntaDelEsteHotel
    );
    assert.ok(anchor);
    assert.ok(Math.abs(anchor.latitude - -34.9097) < 0.01);
    assert.ok(Math.abs(anchor.longitude - -56.1923) < 0.01);
  });

  it("falls back to hotel when day has no valid attractions", () => {
    const anchor = computeDaySpatialAnchor(
      [{ latitude: 0, longitude: 0 }],
      puntaDelEsteHotel
    );
    assert.deepEqual(anchor, puntaDelEsteHotel);
  });

  it("keeps dining pins within 25 km and rejects pins from another city", () => {
    const anchor = computeDaySpatialAnchor(montevideoAttractions, null);
    assert.equal(MAX_DINING_PIN_RADIUS_KM, 25);

    // Bar Tabaré in Punta Carretas, Montevideo (~3 km away)
    assert.equal(
      isDiningPinWithinDayRadius(
        { latitude: -34.9225, longitude: -56.1602 },
        anchor
      ),
      true
    );

    // Restaurant in Punta del Este (~115 km away from Montevideo)
    assert.equal(
      isDiningPinWithinDayRadius(
        { latitude: -34.9598, longitude: -54.9437 },
        anchor
      ),
      false
    );
  });

  it("flags dining as unconfirmed on map when outside 25 km or unverified_ai", () => {
    const anchor = computeDaySpatialAnchor(montevideoAttractions, null);

    // Verified and inside Montevideo -> confirmed
    assert.equal(
      isDiningUnconfirmedOnMap(
        {
          latitude: -34.9225,
          longitude: -56.1602,
          verificationStatus: "verified",
        },
        anchor
      ),
      false
    );

    // Inside Montevideo but unverified_ai -> flagged
    assert.equal(
      isDiningUnconfirmedOnMap(
        {
          latitude: -34.9225,
          longitude: -56.1602,
          verificationStatus: "unverified_ai",
        },
        anchor
      ),
      true
    );

    // Marked verified but 115 km away in Punta del Este -> flagged
    assert.equal(
      isDiningUnconfirmedOnMap(
        {
          latitude: -34.9598,
          longitude: -54.9437,
          verificationStatus: "verified",
        },
        anchor
      ),
      true
    );
  });
});
