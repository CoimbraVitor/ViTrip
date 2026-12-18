import test from "node:test";
import assert from "node:assert/strict";
import {
  extractGroundingSources,
  filterSourcesForContext,
  isDiningVenueDisguisedAsAttraction,
  isLodgingOrTransitFiller,
  sanitizeGeneratedDays,
} from "./itinerary-guardrails";
import type { GeneratedItineraryDayDraft } from "./ai";

function makeAttraction(name: string, orderIndex = 1) {
  return {
    orderIndex,
    name,
    description: `Descrição prática de ${name} com cerca de 1h30 de visita.`,
    bestTimeToVisit: "Manhã · 09h30–11h00",
    curiosities: `Curiosidade histórica real sobre ${name}.`,
    physicalEffortWarning: null,
    transportTip: "A pé · 10 min",
    latitude: -34.906,
    longitude: -56.201,
    address: "Montevidéu, Uruguai",
    diningOptions: [],
  };
}

test("sanitizeGeneratedDays removes trip hotels and bus terminals while preserving real attractions", () => {
  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 1,
      date: "2027-01-15",
      title: "Montevidéu",
      summary: "Centro histórico",
      attractions: [
        makeAttraction("Smart Hotel Montevideo", 1),
        makeAttraction("Terminal Tres Cruces", 2),
        makeAttraction("Teatro Solís", 3),
        makeAttraction("Hotel Romimar", 4),
        makeAttraction("Mercado del Puerto", 5),
      ],
    },
  ];

  const sanitized = sanitizeGeneratedDays(days, {
    hotelNames: ["Smart Hotel Montevideo", "Hotel Romimar"],
  });

  assert.deepEqual(
    sanitized[0].attractions.map((a) => [a.orderIndex, a.name]),
    [
      [1, "Teatro Solís"],
      [2, "Mercado del Puerto"],
    ]
  );
});

test("sanitizeGeneratedDays demotes pure bars/restaurants to diningOptions while keeping cultural markets", () => {
  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 2,
      date: "2027-01-16",
      title: "Cidade Velha",
      summary: "Cultura e gastronomia",
      attractions: [
        makeAttraction("Mercado del Puerto", 1),
        makeAttraction("Teatro Solís", 2),
        makeAttraction("Bar Fun Fun", 3),
        makeAttraction("Restaurante El Palenque", 4),
      ],
    },
  ];

  const sanitized = sanitizeGeneratedDays(days);
  assert.deepEqual(
    sanitized[0].attractions.map((a) => a.name),
    ["Mercado del Puerto", "Teatro Solís"]
  );
  const lastDining = sanitized[0].attractions[1].diningOptions.map((d) => d.name);
  assert.ok(lastDining.includes("Bar Fun Fun"));
  assert.ok(lastDining.includes("Restaurante El Palenque"));
});

test("isLodgingOrTransitFiller allows historic landmarks like Palácio and Museu", () => {
  assert.equal(isLodgingOrTransitFiller("Palácio Legislativo"), false);
  assert.equal(isLodgingOrTransitFiller("Hotel de Ville"), false);
  assert.equal(isLodgingOrTransitFiller("Aeroporto de Carrasco"), true);
  assert.equal(isDiningVenueDisguisedAsAttraction("Mercado del Puerto"), false);
  assert.equal(isDiningVenueDisguisedAsAttraction("Bar Fun Fun"), true);
});

test("sanitizeGeneratedDays deduplicates across days and respects blockedNames", () => {
  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 1,
      date: null,
      title: "Dia 1",
      summary: "",
      attractions: [
        makeAttraction("Teatro Solís", 1),
        makeAttraction("Casapueblo", 2),
      ],
    },
    {
      dayNumber: 2,
      date: null,
      title: "Dia 2",
      summary: "",
      attractions: [
        makeAttraction("Casapueblo", 1),
        makeAttraction("Farol de José Ignacio", 2),
      ],
    },
  ];

  const sanitized = sanitizeGeneratedDays(days, {
    blockedNames: ["Teatro Solís"],
  });
  assert.deepEqual(
    sanitized[0].attractions.map((a) => a.name),
    ["Casapueblo"]
  );
  assert.deepEqual(
    sanitized[1].attractions.map((a) => a.name),
    ["Farol de José Ignacio"]
  );
});

test("extractGroundingSources and filterSourcesForContext extract real HTTPS links and prioritize city matches", () => {
  const sources = extractGroundingSources({
    groundingChunks: [
      { web: { uri: "https://pt.wikivoyage.org/wiki/Montevid%C3%A9u", title: "Wikivoyage · Montevidéu" } },
      { web: { uri: "https://www.viajenaviagem.com/destino/punta-del-este/", title: "Guia Punta del Este" } },
      { web: { uri: "https://www.viajenaviagem.com/destino/montevideu/", title: "Guia Montevidéu" } },
      { web: { uri: "not-a-url", title: "Invalid" } },
      { web: { uri: "https://www.viajenaviagem.com/destino/montevideu/", title: "Duplicate" } },
    ],
  });

  assert.equal(sources.length, 3);
  const filteredPunta = filterSourcesForContext(sources, ["Punta del Este"], 2);
  assert.equal(filteredPunta[0].title, "Guia Punta del Este");
});
