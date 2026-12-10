import test from "node:test";
import assert from "node:assert/strict";
import {
  nextTripAiResponseSchema,
  nextTripRequestSchema,
} from "./phase4-schemas";

test("nextTripRequestSchema validates duration bounds and defaults", () => {
  const ok = nextTripRequestSchema.safeParse({
    travelerIds: [],
    constraints: {
      budget: "low",
      noCar: true,
      durationDays: 5,
      preferredSeason: "Outono",
    },
  });
  assert.equal(ok.success, true);

  const tooShort = nextTripRequestSchema.safeParse({
    travelerIds: [],
    constraints: { budget: "low", noCar: true, durationDays: 1 },
  });
  assert.equal(tooShort.success, false);
});

test("nextTripAiResponseSchema requires exactly 3 destination suggestions", () => {
  const sample = {
    destination: "Valência",
    country: "Espanha",
    bestDates: "Maio ou Setembro",
    estimatedBudget: "Econômico (EUR 70-95/dia)",
    justification: "Cidade plana, acessível sem carro e com gastronomia excelente.",
    personaHighlights: "Arquitetura contemporânea e museus tranquilos.",
    mobilityFit: "100% plana com metrô e ônibus acessíveis.",
  };

  assert.equal(
    nextTripAiResponseSchema.safeParse({ suggestions: [sample, sample] }).success,
    false
  );
  assert.equal(
    nextTripAiResponseSchema.safeParse({
      suggestions: [sample, sample, sample],
    }).success,
    true
  );

  const richSample = {
    ...sample,
    howToGetThere: "Carro pela BR-040 (~2h45 saindo de Juiz de Fora, MG)",
    transportEstimate: "Combustível + pedágios ~R$ 190–260 ida e volta",
    budgetBreakdown: {
      transport: "R$ 220 (ida e volta)",
      lodging: "R$ 1.500 (4 noites)",
      foodAndActivities: "R$ 950 (refeições e ingressos)",
      totalPerPerson: "~R$ 1.800–2.300/pessoa",
    },
    concreteActivities: [
      {
        name: "Igreja Matriz de Santo Antônio",
        description: "Obra barroca com fachada atribuída a Aleijadinho e mirante do adro.",
        estimatedCost: "~R$ 15/pessoa",
        mapsQuery: "Igreja Matriz de Santo Antônio, Tiradentes, MG",
      },
    ],
  };

  assert.equal(
    nextTripAiResponseSchema.safeParse({
      suggestions: [richSample, richSample, richSample],
    }).success,
    true
  );
});
