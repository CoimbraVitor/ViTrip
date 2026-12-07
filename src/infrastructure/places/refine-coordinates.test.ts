import test from "node:test";
import assert from "node:assert/strict";
import {
  haversineDistanceKm,
  isCoastalAttractionName,
  refineCoastalAttractionCoordinates,
} from "./refine-coordinates";

test("isCoastalAttractionName detects beaches, ramblas, coastlines and islands", () => {
  assert.equal(isCoastalAttractionName("Playa Brava & Los Dedos"), true);
  assert.equal(isCoastalAttractionName("Rambla de Pocitos"), true);
  assert.equal(isCoastalAttractionName("Praia de Copacabana"), true);
  assert.equal(isCoastalAttractionName("Farol de Punta del Este"), true);
  assert.equal(isCoastalAttractionName("Museu Nacional de Arte"), false);
  assert.equal(isCoastalAttractionName("Teatro Solís"), false);
});

test("haversineDistanceKm computes accurate distance between Montevideo and Punta del Este", () => {
  const dist = haversineDistanceKm(
    { lat: -34.9011, lng: -56.1645 },
    { lat: -34.9667, lng: -54.95 }
  );
  assert.ok(dist > 100 && dist < 130);
});

test("refineCoastalAttractionCoordinates is a fast no-op in mock mode", async () => {
  const input = [
    {
      dayNumber: 1,
      date: "2026-10-10",
      title: "Orla",
      summary: "Resumo",
      attractions: [
        {
          orderIndex: 1,
          name: "Playa Mansa",
          description: "Praia calma",
          bestTimeToVisit: "Manhã",
          curiosities: "Curiosidade",
          physicalEffortWarning: null,
          transportTip: "A pé · ~5 min",
          latitude: -34.955,
          longitude: -54.945,
          address: "Rambla Claudio Williman, Punta del Este",
          diningOptions: [],
        },
      ],
    },
  ];
  const res = await refineCoastalAttractionCoordinates(input, {
    destination: "Punta del Este",
    country: "Uruguai",
    isMock: true,
  });
  assert.deepEqual(res, input);
});
