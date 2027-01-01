import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";
import {
  DINING_CURATION_PROMPT_RULES,
  buildGenerateItineraryPrompt,
  validateDiningCurationEntry,
} from "./ai-prompt-helpers";
import { tryBuildFlagshipMockItinerary } from "./mock-itinerary-scenarios";

const UNICODE_EMOJI_RE = /[\p{Extended_Pictographic}]/u;

test("buildGenerateItineraryPrompt embeds concrete dining curation rules", () => {
  const prompt = buildGenerateItineraryPrompt({
    tripTitle: "Uruguai de Verão",
    destination: "Montevidéu",
    country: "Uruguai",
    startDate: "2027-01-15",
    endDate: "2027-01-18",
    targetDayNumbers: [1, 2],
    selectedHotel: null,
    travelers: [],
    agencyItineraryExcerpt: null,
  });

  assert.ok(prompt.includes(DINING_CURATION_PROMPT_RULES));
  assert.match(prompt, /Milanesa de lomo a la napolitana/i);
  assert.match(prompt, /cafeteria uruguaia/i);
  assert.match(prompt, /ótima parada logo após/i);
});

test("validateDiningCurationEntry rejects generic specialties and proximity clichés", () => {
  const genericCases = [
    "cafeteria uruguaia",
    "Comida típica",
    "Restaurante local",
    "Bistrô tradicional",
    "Cozinha regional",
    "",
  ];

  for (const specialty of genericCases) {
    const issues = validateDiningCurationEntry({
      name: "Casa Teste",
      specialty,
      whyRecommended:
        "Almacén aberto em 1919 que preservou o balcão original de madeira e mantém cozinha uruguaia autoral.",
    });
    assert.ok(
      issues.length > 0,
      `Esperava falha para specialty genérico: "${specialty}"`
    );
  }

  const clicheWhyCases = [
    "Ótima parada logo após a visita ao Teatro Solís para tomar um café.",
    "Ideal para descansar após o passeio pelo centro histórico.",
    "Fica perto da Plaza Independencia e tem mesas livres.",
    "A poucos passos da catedral, fácil de encaixar no roteiro.",
    "Curto demais.",
  ];

  for (const whyRecommended of clicheWhyCases) {
    const issues = validateDiningCurationEntry({
      name: "Casa Teste",
      specialty: "Café Galeano com medialunas quentes",
      whyRecommended,
    });
    assert.ok(
      issues.length > 0,
      `Esperava falha para whyRecommended clichê: "${whyRecommended}"`
    );
  }
});

test("validateDiningCurationEntry accepts concrete signature dish and factual rationale", () => {
  const issues = validateDiningCurationEntry({
    name: "Bar Tabaré",
    specialty:
      "Milanesa de lomo a la napolitana ou pesca del día na grelha, acompanhados de Tannat uruguaio em taça.",
    whyRecommended:
      "Almacén aberto em 1919 que preservou o balcão de madeira original e virou clássico boêmio de Punta Carretas, com cozinha uruguaia autoral e jardim interno concorrido no jantar.",
  });

  assert.deepEqual(issues, []);
});

test("all dining items in DEMO_TRIP_BUNDLE pass anti-cliché validation with zero emojis", () => {
  const diningItems = DEMO_TRIP_BUNDLE.days.flatMap((day) =>
    day.attractions.flatMap((attr) => attr.diningOptions)
  );

  assert.ok(diningItems.length >= 12);

  for (const item of diningItems) {
    const issues = validateDiningCurationEntry(item);
    assert.deepEqual(issues, [], `Falha em ${item.name}: ${issues.join("; ")}`);
    assert.equal(
      UNICODE_EMOJI_RE.test(`${item.name} ${item.specialty} ${item.whyRecommended ?? ""}`),
      false,
      `Emoji Unicode proibido encontrado em ${item.name}`
    );
  }
});

test("all dining items across flagship mock scenarios pass anti-cliché validation", () => {
  const scenarios = [
    {
      tripTitle: "Paris",
      destination: "Paris",
      country: "França",
      startDate: "2027-05-10",
      endDate: "2027-05-13",
      targetDayNumbers: [1, 2, 3, 4],
    },
    {
      tripTitle: "Londres",
      destination: "Londres",
      country: "Reino Unido",
      startDate: "2027-06-09",
      endDate: "2027-06-12",
      targetDayNumbers: [1, 2, 3, 4],
    },
    {
      tripTitle: "Uruguai",
      destination: "Montevidéu · Punta del Este",
      country: "Uruguai",
      startDate: "2027-01-15",
      endDate: "2027-01-22",
      targetDayNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
      tripLegs: [
        { city: "Montevidéu", country: "Uruguai", startDate: "2027-01-15", endDate: "2027-01-18" },
        { city: "Punta del Este", country: "Uruguai", startDate: "2027-01-18", endDate: "2027-01-22" },
      ],
    },
  ];

  for (const s of scenarios) {
    const bundle = tryBuildFlagshipMockItinerary({
      ...s,
      selectedHotel: null,
      travelers: [],
      agencyItineraryExcerpt: null,
    });
    assert.ok(bundle, `Cenário ${s.destination} deveria retornar bundle`);

    const diningItems = bundle.days.flatMap((d) =>
      d.attractions.flatMap((a) => a.diningOptions)
    );
    assert.ok(diningItems.length >= 4, `${s.destination} deve ter restaurantes`);

    for (const item of diningItems) {
      const issues = validateDiningCurationEntry(item);
      assert.deepEqual(
        issues,
        [],
        `Falha em ${s.destination} -> ${item.name}: ${issues.join("; ")}`
      );
      assert.equal(
        UNICODE_EMOJI_RE.test(
          `${item.name} ${item.specialty} ${item.whyRecommended ?? ""} ${item.closedDay ?? ""} ${item.reservationTip ?? ""}`
        ),
        false
      );
    }
  }
});
