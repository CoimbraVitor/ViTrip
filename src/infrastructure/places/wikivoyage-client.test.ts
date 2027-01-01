import test from "node:test";
import assert from "node:assert/strict";
import { extractSplitTravelSections } from "./wikivoyage-client";

test("extractSplitTravelSections preserves Eat/Comer with dedicated budget even when See/Ver exceeds 6000 chars", () => {
  const hugeSee = Array.from(
    { length: 120 },
    (_, i) => `Atração Histórica número ${i + 1} com descrição longa sobre arquitetura e horários.`
  ).join("\n");

  const plainExtract = [
    "Paris é a capital da França, famosa por sua arte e gastronomia.",
    "",
    "== Ver ==",
    hugeSee,
    "",
    "== Comer ==",
    "Bouillon Chartier: bistrô tradicional de 1896 com duck confit e preços acessíveis.",
    "L'As du Fallafel: clássico do bairro Marais, fechado aos sábados.",
    "Le Relais de l'Entrecôte: menu único famoso com bife e molho secreto.",
  ].join("\n");

  const res = extractSplitTravelSections(plainExtract, {
    seeMaxChars: 1200,
    eatMaxChars: 1000,
  });

  assert.ok(res.seeGuide.length <= 1200);
  assert.ok(res.seeGuide.includes("[Ver]"));
  assert.ok(res.eatGuide.includes("[Comer]"));
  assert.ok(res.eatGuide.includes("Bouillon Chartier"));
  assert.ok(res.eatGuide.includes("L'As du Fallafel"));
  assert.ok(res.combined.includes("Bouillon Chartier"));
});
