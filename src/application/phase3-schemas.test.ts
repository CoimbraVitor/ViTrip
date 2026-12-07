import test from "node:test";
import assert from "node:assert/strict";
import {
  auditAlertsResponseSchema,
  byokKeySchema,
  extractedTripPdfSchema,
  ragQuestionSchema,
} from "./phase3-schemas";

test("auditAlertsResponseSchema validates strict structured AI output", () => {
  const valid = auditAlertsResponseSchema.safeParse({
    alerts: [
      {
        category: "mobility",
        severity: "warning",
        title: "Subidas íngremes em Alfama",
        description: "Trecho com calçamento irregular e escadas.",
        recommendation: "Usar Elevador da Baixa ou Uber.",
        sources: [{ title: "Google Search", url: "https://example.com" }],
      },
    ],
  });
  assert.equal(valid.success, true);

  const empty = auditAlertsResponseSchema.safeParse({ alerts: [] });
  assert.equal(empty.success, false);
});

test("ragQuestionSchema and byokKeySchema enforce minimum lengths", () => {
  assert.equal(ragQuestionSchema.safeParse({ question: "oi" }).success, false);
  assert.equal(
    ragQuestionSchema.safeParse({ question: "Qual a franquia de bagagem?" }).success,
    true
  );
  assert.equal(byokKeySchema.safeParse({ apiKey: "short" }).success, false);
  assert.equal(
    byokKeySchema.safeParse({ apiKey: "fake-demo-key-1234567890abcdef" }).success,
    true
  );
});

test("extractedTripPdfSchema handles messy real-world AI outputs (nulls, long strings, full airport names, BRL prices)", () => {
  const messy = {
    title: "Viagem Europa 2026",
    destination: "Lisboa",
    country: "Portugal",
    startDate: "2026-09-12T15:00:00Z",
    endDate: "16/09/2026",
    insuranceProvider: null,
    insurancePhone: "+55 11 4003-0000 / Exterior: +1 800 555 0199 / WhatsApp 24h",
    notes: "a".repeat(2000),
    detectedDocType: "unknown_type",
    hotels: [
      {
        hotelName: "Hotel Avenida Palace",
        address: null,
        checkIn: "12/09/2026",
        checkOut: "16-09-2026",
        priceTotal: "R$ 4.890,50",
        currency: "R$",
        mealPlan: null,
        notes: null,
      },
      {
        hotelName: "",
        address: "Should be dropped",
      },
    ],
    flights: [
      {
        direction: "volta",
        airline: "TAP Air Portugal",
        flightNumber: "TP 089",
        departureAirport: "Lisboa - Humberto Delgado (LIS)",
        arrivalAirport: "São Paulo - Guarulhos (GRU)",
        departureAt: null,
        arrivalAt: null,
        baggageAllowance: null,
        bookingReference: null,
      },
      {
        direction: "outbound",
        airline: "TAP",
        flightNumber: "",
        departureAirport: "",
        arrivalAirport: "",
      },
    ],
  };

  const parsed = extractedTripPdfSchema.parse(messy);
  assert.equal(parsed.startDate, "2026-09-12");
  assert.equal(parsed.endDate, "2026-09-16");
  assert.equal(parsed.detectedDocType, "other");
  assert.equal(parsed.insurancePhone?.length, 40);
  assert.equal(parsed.notes?.length, 1200);
  assert.equal(parsed.hotels.length, 1);
  assert.equal(parsed.hotels[0].priceTotal, 4890.5);
  assert.equal(parsed.hotels[0].currency, "BRL");
  assert.equal(parsed.hotels[0].address, "");
  assert.equal(parsed.flights.length, 1);
  assert.equal(parsed.flights[0].direction, "return");
  assert.equal(parsed.flights[0].departureAirport, "LIS");
  assert.equal(parsed.flights[0].arrivalAirport, "GRU");
});
