import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TripRouteSegment } from "@/domain/essentials";
import {
  enrichRouteSegmentsWithOsrm,
  fetchOsrmDrivingRoute,
} from "./osrm-client";

const LISBOA = { latitude: 38.7223, longitude: -9.1393 };
const SINTRA = { latitude: 38.7966, longitude: -9.4017 };
const NYC = { latitude: 40.7128, longitude: -74.006 };

describe("osrm-client", () => {
  it("parses driving distance and duration when OSRM returns Ok", async () => {
    let calledUrl = "";
    const fakeFetch: typeof fetch = async (input) => {
      calledUrl = String(input);
      return new Response(
        JSON.stringify({
          code: "Ok",
          routes: [{ distance: 31840, duration: 2280 }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await fetchOsrmDrivingRoute(LISBOA, SINTRA, {
      fetchImpl: fakeFetch,
    });

    assert.match(
      calledUrl,
      /^https:\/\/router\.project-osrm\.org\/route\/v1\/driving\/-9\.1393,38\.7223;-9\.4017,38\.7966\?overview=false$/
    );
    assert.equal(result.source, "osrm");
    assert.equal(result.distanceKm, 31.8);
    assert.equal(result.durationMinutes, 38);
  });

  it("falls back gracefully to geodesic distance when OSRM reports NoRoute (ocean crossing)", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ code: "NoRoute", routes: [] }), {
        status: 200,
      });

    const result = await fetchOsrmDrivingRoute(LISBOA, NYC, {
      fetchImpl: fakeFetch,
    });

    assert.equal(result.source, "geodesic");
    assert.equal(result.durationMinutes, null);
    assert.ok(result.distanceKm !== null && result.distanceKm > 5000);
  });

  it("falls back gracefully to geodesic distance on network error or timeout", async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error("Network timeout");
    };

    const result = await fetchOsrmDrivingRoute(LISBOA, SINTRA, {
      fetchImpl: failingFetch,
    });

    assert.equal(result.source, "geodesic");
    assert.equal(result.durationMinutes, null);
    assert.ok(result.distanceKm !== null && result.distanceKm > 20 && result.distanceKm < 30);
  });

  it("enriches eligible route segments while preserving segments without coordinates", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          routes: [{ distance: 312_000, duration: 11_100 }],
        }),
        { status: 200 }
      );

    const segments: TripRouteSegment[] = [
      {
        id: "airport",
        kind: "airport_transfer",
        fromLabel: "Aeroporto LIS",
        toLabel: "Hotel Chiado",
        fromQuery: "LIS Airport",
        toQuery: "Hotel Chiado, Lisboa",
        fromCoords: null,
        toCoords: LISBOA,
        googleMapsUrl: "https://www.google.com/maps/dir/?api=1",
        rome2RioUrl: "https://www.rome2rio.com/s/LIS/Lisboa",
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle: null,
      },
      {
        id: "leg-1",
        kind: "intercity",
        fromLabel: "Lisboa",
        toLabel: "Sintra",
        fromQuery: "Lisboa, Portugal",
        toQuery: "Sintra, Portugal",
        fromCoords: LISBOA,
        toCoords: SINTRA,
        googleMapsUrl: "https://www.google.com/maps/dir/?api=1",
        rome2RioUrl: "https://www.rome2rio.com/s/Lisboa/Sintra",
        distanceKm: null,
        durationMinutes: null,
        distanceSource: "none",
        subtitle: null,
      },
    ];

    const enriched = await enrichRouteSegmentsWithOsrm(segments, {
      fetchImpl: fakeFetch,
    });

    assert.equal(enriched[0].distanceSource, "none");
    assert.equal(enriched[0].distanceKm, null);
    assert.equal(enriched[1].distanceSource, "osrm");
    assert.equal(enriched[1].distanceKm, 312);
    assert.equal(enriched[1].durationMinutes, 185);
  });
});
