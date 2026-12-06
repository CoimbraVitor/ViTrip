import test from "node:test";
import assert from "node:assert/strict";
import {
  auditAlertsResponseSchema,
  byokKeySchema,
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
