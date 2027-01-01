import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractTripCountries } from "./country-essentials";
import {
  buildInitialPackingSuggestions,
  buildInitialReservationSuggestions,
  buildTripRouteSegments,
  buildWeatherNoticeSummary,
  filterPackingItems,
  formatRouteDistanceKm,
  formatRouteDuration,
  mergeCopiedPackingItems,
  type PackingItem,
} from "./essentials";
import type { TripWeatherSnapshot } from "./travel-pulse";
import type { FlightSegment, HotelOption, TripLeg } from "./trip";

describe("essentials domain (0% AI deterministic rules)", () => {
  it("generates weather-aware and country-aware packing suggestions for Schengen + rain", () => {
    const countries = extractTripCountries({ country: "Portugal" });
    const weather: TripWeatherSnapshot = {
      tripId: "t1",
      userId: "u1",
      destination: "Lisboa",
      latitude: 38.71,
      longitude: -9.14,
      source: "open_meteo",
      summaryText: "",
      hasSevereWeather: false,
      fetchedAt: "2026-09-10T00:00:00Z",
      dailyForecast: [
        {
          date: "2026-09-12",
          weatherCode: 51,
          label: "Garoa",
          tempMin: 15,
          tempMax: 22,
          rainMm: 3.1,
          rainProb: 60,
        },
      ],
    };

    const list = buildInitialPackingSuggestions({
      countries,
      weather,
      startDate: "2026-09-12",
      endDate: "2026-09-15",
    });

    assert.ok(list.some((i) => i.category === "documents" && /Passaporte/.test(i.label)));
    assert.ok(list.some((i) => i.category === "documents" && /EUR 30\.000/.test(i.label)));
    assert.ok(list.some((i) => i.category === "electronics" && /Adaptador.*C\/F/.test(i.label)));
    assert.ok(list.some((i) => i.category === "clothes" && /4 dias/.test(i.label)));
    assert.ok(list.some((i) => i.category === "clothes" && /Guarda-chuva/.test(i.label)));
    assert.ok(list.some((i) => i.category === "clothes" && /Corta-vento/.test(i.label)));
  });

  it("generates Mercosul RG suggestion for Uruguay and avoids passport requirement", () => {
    const countries = extractTripCountries({ country: "Uruguai" });
    const list = buildInitialPackingSuggestions({
      countries,
      weather: null,
      startDate: "2026-10-01",
      endDate: "2026-10-04",
    });

    assert.ok(
      list.some((i) => i.category === "documents" && /RG físico/.test(i.label))
    );
    assert.ok(
      list.some((i) => i.category === "electronics" && /Adaptador/.test(i.label))
    );
  });

  it("extracts reservation suggestions only from itinerary cues and must_try/fine_dining", () => {
    const suggestions = buildInitialReservationSuggestions({
      destination: "Lisboa",
      country: "Portugal",
      days: [
        {
          dayNumber: 1,
          title: "Baixa e Sintra",
          attractions: [
            {
              name: "Palácio da Pena",
              description: "Compre o ingresso com horário marcado antecipado.",
              bestTimeToVisit: "09h30",
              diningOptions: [
                { name: "Café Rápido", category: "fast_food" },
                { name: "Belcanto", category: "fine_dining" },
                { name: "Taberna da Rua das Flores", category: "must_try" },
              ],
            },
            {
              name: "Praça do Comércio",
              description: "Caminhada livre pela praça aberta.",
              bestTimeToVisit: "Manhã",
              diningOptions: [],
            },
          ],
        },
      ],
    });

    assert.deepEqual(
      suggestions.map((s) => s.title),
      ["Palácio da Pena", "Belcanto", "Taberna da Rua das Flores"]
    );
    assert.ok(suggestions.every((s) => s.url?.startsWith("https://www.google.com/maps/search/")));
  });

  it("returns zero routes for single-city trip with no flights (never invents routes)", () => {
    const segments = buildTripRouteSegments({
      tripLegs: [
        {
          city: "Montevidéu",
          country: "Uruguai",
          countryCode: "UY",
          startDate: "2026-10-01",
          endDate: "2026-10-04",
          latitude: -34.9011,
          longitude: -56.1645,
        },
      ],
      hotelOptions: [],
      flights: [],
      country: "Uruguai",
      destination: "Montevidéu",
    });

    assert.equal(segments.length, 0);
  });

  it("builds real intercity and airport transfer routes from tripLegs and flights", () => {
    const legs: TripLeg[] = [
      {
        city: "Lisboa",
        country: "Portugal",
        countryCode: "PT",
        startDate: "2026-09-12",
        endDate: "2026-09-14",
        latitude: 38.7223,
        longitude: -9.1393,
      },
      {
        city: "Porto",
        country: "Portugal",
        countryCode: "PT",
        startDate: "2026-09-14",
        endDate: "2026-09-17",
        latitude: 41.1579,
        longitude: -8.6291,
      },
    ];

    const flights: FlightSegment[] = [
      {
        id: "f1",
        tripId: "t1",
        direction: "outbound",
        airline: "TAP",
        flightNumber: "TP 082",
        departureAirport: "GRU",
        arrivalAirport: "LIS",
        departureAt: "2026-09-11T16:40",
        arrivalAt: "2026-09-12T06:25",
        baggageAllowance: "",
        bookingReference: "ABC123",
      },
    ];

    const hotels: HotelOption[] = [
      {
        id: "h1",
        tripId: "t1",
        optionLabel: "A",
        hotelName: "Hotel Chiado",
        city: "Lisboa",
        address: "Rua Garrett, 54, Lisboa",
        latitude: 38.7106,
        longitude: -9.1411,
        checkIn: "2026-09-12",
        checkOut: "2026-09-14",
        priceTotal: null,
        currency: "EUR",
        mealPlan: "",
        notes: "",
        isSelected: true,
      },
    ];

    const segments = buildTripRouteSegments({
      tripLegs: legs,
      hotelOptions: hotels,
      flights,
      country: "Portugal",
    });

    assert.equal(segments.length, 2);
    assert.equal(segments[0].kind, "airport_transfer");
    assert.match(segments[0].fromLabel, /Humberto Delgado.*LIS/);
    assert.match(segments[0].toLabel, /Hotel Chiado/);
    assert.ok(segments[0].googleMapsUrl.includes("google.com/maps/dir"));
    assert.ok(segments[0].rome2RioUrl.includes("rome2rio.com/s/"));

    assert.equal(segments[1].kind, "intercity");
    assert.equal(segments[1].fromLabel, "Lisboa");
    assert.equal(segments[1].toLabel, "Porto");
    assert.deepEqual(segments[1].fromCoords, { latitude: 38.7223, longitude: -9.1393 });
    assert.deepEqual(segments[1].toCoords, { latitude: 41.1579, longitude: -8.6291 });
  });

  it("formats weather notice, distance, and duration cleanly", () => {
    const notice = buildWeatherNoticeSummary({
      tripId: "t1",
      userId: "u1",
      destination: "Sintra",
      latitude: 38.79,
      longitude: -9.39,
      source: "open_meteo",
      summaryText: "",
      hasSevereWeather: false,
      fetchedAt: "2026-09-10T00:00:00Z",
      dailyForecast: [
        {
          date: "2026-09-14",
          weatherCode: 61,
          label: "Chuva leve",
          tempMin: 11,
          tempMax: 19,
          rainMm: 5.2,
          rainProb: 70,
        },
      ],
    });

    assert.ok(notice);
    assert.match(notice!, /11°C e 19°C/);
    assert.match(notice!, /Previsão de chuva/);
    assert.match(notice!, /casaco reforçado/);

    assert.equal(formatRouteDistanceKm(32.4), "32,4 km");
    assert.equal(formatRouteDistanceKm(312.7), "313 km");
    assert.equal(formatRouteDuration(42), "~42 min");
    assert.equal(formatRouteDuration(125), "~2h05");
    assert.equal(formatRouteDuration(120), "~2h");
  });

  it("filters packing items by Faltam (remaining), all, and category", () => {
    const items: PackingItem[] = [
      {
        id: "1",
        tripId: "t1",
        label: "Passaporte válido",
        category: "documents",
        packed: true,
        createdAt: "2026-09-01T00:00:00Z",
      },
      {
        id: "2",
        tripId: "t1",
        label: "Adaptador de tomada",
        category: "electronics",
        packed: false,
        createdAt: "2026-09-01T00:00:01Z",
      },
      {
        id: "3",
        tripId: "t1",
        label: "Casaco leve",
        category: "clothes",
        packed: false,
        createdAt: "2026-09-01T00:00:02Z",
      },
    ];

    assert.equal(filterPackingItems(items, "all").length, 3);
    assert.deepEqual(
      filterPackingItems(items, "remaining").map((i) => i.id),
      ["2", "3"]
    );
    assert.deepEqual(
      filterPackingItems(items, "documents").map((i) => i.id),
      ["1"]
    );
    assert.deepEqual(
      filterPackingItems(items, "other").map((i) => i.id),
      []
    );
  });

  it("merges copied packing items deduplicating accents, casing, and extra spaces", () => {
    const existing = [
      { label: "Passaporte válido", category: "documents" as const },
      { label: "Carregador portátil", category: "electronics" as const },
    ];
    const source = [
      { label: "  PASSAPORTE   VALÍDO ", category: "documents" as const },
      { label: "carregador portatil", category: "electronics" as const },
      { label: "Protetor labial", category: "other" as const },
      { label: "protetor   labial", category: "other" as const },
      { label: "Óculos de sol", category: "clothes" as const },
      { label: "   ", category: "other" as const },
    ];

    const result = mergeCopiedPackingItems(existing, source);
    assert.equal(result.skippedCount, 3);
    assert.deepEqual(result.itemsToAdd, [
      { label: "Protetor labial", category: "other" },
      { label: "Óculos de sol", category: "clothes" },
    ]);
  });
});
