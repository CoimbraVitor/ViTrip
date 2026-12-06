import test from "node:test";
import assert from "node:assert/strict";
import {
  chunkDocumentText,
  cosineSimilarity,
  createDeterministicEmbedding,
  EMBEDDING_DIMENSIONS,
  needsOcrFallback,
  normalizePdfText,
} from "./ai";

test("normalizePdfText cleans control chars and excessive newlines", () => {
  const cleaned = normalizePdfText("Linha 1\u0000   aqui\r\n\r\n\r\n\r\nLinha 2");
  assert.equal(cleaned, "Linha 1 aqui\n\nLinha 2");
});

test("needsOcrFallback triggers only below 80 useful alphanumeric chars", () => {
  assert.equal(needsOcrFallback(""), true);
  assert.equal(needsOcrFallback("   ---   123  "), true);
  const richText =
    "Apolice de seguro viagem internacional com cobertura medica de 60000 EUR e franquia de bagagem despachada de 23kg.";
  assert.equal(needsOcrFallback(richText), false);
});

test("chunkDocumentText splits long text into overlapping chunks", () => {
  const longText = Array.from(
    { length: 8 },
    (_, i) =>
      `Paragrafo ${i + 1}: detalhes completos sobre franquia de bagagem, horario de check-in no hotel e cobertura do seguro viagem internacional.`
  ).join("\n\n");

  const chunks = chunkDocumentText(longText, 300, 60);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((c) => c.length <= 360));
});

test("deterministic embeddings rank relevant text higher via cosine similarity", () => {
  const q = createDeterministicEmbedding("franquia de bagagem despachada kg");
  const relevant = createDeterministicEmbedding(
    "A franquia de bagagem inclui 1 mala despachada de 23 kg e 1 bagagem de mao de 10 kg."
  );
  const unrelated = createDeterministicEmbedding(
    "O castelo medieval abre as 9 horas da manha com vista panoramica para o rio."
  );

  assert.equal(q.length, EMBEDDING_DIMENSIONS);
  assert.ok(cosineSimilarity(q, relevant) > cosineSimilarity(q, unrelated));
});
