import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateNextTripOptionVocation,
  isInVerifiedTouristCatalog,
  isNonTouristTransitCity,
  isSameAsOriginCity,
  type NextTripOption,
} from "./next-trip";

function makeOption(overrides: Partial<NextTripOption>): NextTripOption {
  return {
    destination: "Tiradentes & São João del-Rei",
    country: "Brasil",
    bestDates: "Maio a Setembro",
    estimatedBudget: "R$ 1.500/pessoa",
    justification: "Cidade histórica com forte vocação turística e gastronomia.",
    personaHighlights: "Arquitetura barroca e cafés",
    mobilityFit: "Centro compacto",
    concreteActivities: [
      {
        name: "Igreja Matriz de Santo Antônio",
        description: "Obra-prima do barroco mineiro.",
        estimatedCost: "R$ 15",
      },
    ],
    ...overrides,
  };
}

test("rejects Juiz de Fora as destination when origin is Juiz de Fora", () => {
  assert.equal(isSameAsOriginCity("Juiz de Fora", "Juiz de Fora, MG"), true);
  const res = evaluateNextTripOptionVocation(
    makeOption({ destination: "Juiz de Fora" }),
    { originCity: "Juiz de Fora, MG" }
  );
  assert.equal(res.valid, false);
});

test("rejects Três Rios and invented Mercado Municipal de Três Rios", () => {
  assert.equal(isNonTouristTransitCity("Três Rios"), true);
  const resCity = evaluateNextTripOptionVocation(
    makeOption({ destination: "Três Rios" }),
    { originCity: "Juiz de Fora" }
  );
  assert.equal(resCity.valid, false);

  const resInvented = evaluateNextTripOptionVocation(
    makeOption({
      destination: "Petrópolis",
      concreteActivities: [
        {
          name: "Mercado Municipal de Três Rios",
          description: "Local inventado",
          estimatedCost: "Gratuito",
        },
      ],
    }),
    { originCity: "Juiz de Fora" }
  );
  assert.equal(resInvented.valid, false);
});

test("accepts consolidated tourist destinations and Wikivoyage/Wikidata verified cities", () => {
  assert.equal(isInVerifiedTouristCatalog("Tiradentes & São João del-Rei"), true);
  const okCatalog = evaluateNextTripOptionVocation(makeOption({}), {
    originCity: "Juiz de Fora",
  });
  assert.equal(okCatalog.valid, true);

  const okExternal = evaluateNextTripOptionVocation(
    makeOption({ destination: "Colmar", country: "França" }),
    {
      originCity: "São Paulo",
      evidence: { hasWikivoyageGuide: true, wikidataSitelinks: 65 },
    }
  );
  assert.equal(okExternal.valid, true);

  const rejectUnknownNoEvidence = evaluateNextTripOptionVocation(
    makeOption({ destination: "Vila Industrial Sem Turismo", country: "Brasil" }),
    {
      originCity: "Juiz de Fora",
      evidence: { hasWikivoyageGuide: false, wikidataSitelinks: 2 },
    }
  );
  assert.equal(rejectUnknownNoEvidence.valid, false);
});
