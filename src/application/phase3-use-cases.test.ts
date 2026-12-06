import test from "node:test";
import assert from "node:assert/strict";
import type { AiProviderPort, AiRepositoryPort } from "@/domain/ai";
import {
  askTripDocumentsRag,
  ingestTripPdfDocument,
} from "./phase3-use-cases";

function makeStubRepo(overrides?: Partial<AiRepositoryPort>): AiRepositoryPort {
  return {
    listAlerts: async () => [],
    replaceAlerts: async () => [],
    listDocuments: async () => [],
    getAgencyItineraryExcerpts: async () => null,
    saveDocumentWithChunks: async (params) => ({
      id: "doc-1",
      tripId: params.tripId,
      fileName: params.fileName,
      storagePath: params.storagePath,
      docType: params.docType,
      extractionMode: params.extractionMode,
      charCount: params.charCount,
      extractedPreview: params.extractedPreview,
      indexedAt: new Date().toISOString(),
    }),
    deleteDocument: async () => null,
    matchDocumentChunks: async () => [
      {
        id: "chunk-1",
        documentId: "doc-1",
        fileName: "voucher-tap.pdf",
        docType: "voucher",
        chunkIndex: 0,
        content: "Franquia inclusa: 1 mala despachada de 23kg + 1 mala de mão de 10kg.",
        similarity: 0.89,
      },
    ],
    ...overrides,
  };
}

test("ingestTripPdfDocument preserves PDF and local text when embedding fails (429)", async () => {
  const longLocalText =
    "Voucher TAP TP 082 saída Guarulhos 16h40 chegada Lisboa 06h25 franquia inclusa de 23kg despachada mais 10kg de mão e seguro viagem ativo.";
  const failingProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    embedText: async () => {
      throw new Error("429 RESOURCE_EXHAUSTED quota exceeded");
    },
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () => [],
  };

  let savedChunksCount = -1;
  const repo = makeStubRepo({
    saveDocumentWithChunks: async (params) => {
      savedChunksCount = params.chunks.length;
      return {
        id: "doc-fallback",
        tripId: params.tripId,
        fileName: params.fileName,
        storagePath: params.storagePath,
        docType: params.docType,
        extractionMode: params.extractionMode,
        charCount: params.charCount,
        extractedPreview: params.extractedPreview,
        indexedAt: new Date().toISOString(),
      };
    },
  });

  const res = await ingestTripPdfDocument(
    {
      pdfExtractor: { extractLocalText: async () => longLocalText },
      aiProvider: failingProvider,
      aiRepo: repo,
    },
    {
      userId: "u1",
      tripId: "t1",
      fileName: "voucher.pdf",
      storagePath: "u1/t1/voucher.pdf",
      docType: "voucher",
      pdfBuffer: new Uint8Array([1, 2, 3]),
    }
  );

  assert.equal(res.document.id, "doc-fallback");
  assert.equal(res.pendingAiIndexing, true);
  assert.ok(res.aiWarning && res.aiWarning.includes("PDF salvo"));
  assert.equal(savedChunksCount, 0);
  assert.ok(res.document.charCount > 80);
});

test("askTripDocumentsRag degrades gracefully returning retrieved excerpts when LLM fails", async () => {
  const partialProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    embedText: async () => new Array(768).fill(0.01),
    auditItinerary: async () => [],
    answerRagQuestion: async () => {
      throw new Error("429 RESOURCE_EXHAUSTED quota exceeded");
    },
    suggestNextTrips: async () => [],
    generateItinerary: async () => [],
  };

  const res = await askTripDocumentsRag(
    { aiProvider: partialProvider, aiRepo: makeStubRepo() },
    { tripId: "t1", rawQuestion: { question: "Qual a franquia de bagagem?" } }
  );

  assert.equal(res.degraded, true);
  assert.ok(res.degradedReason?.includes("cota"));
  assert.equal(res.citations.length, 1);
  assert.ok(res.citations[0].excerpt.includes("23kg"));
});
