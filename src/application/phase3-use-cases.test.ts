import test from "node:test";
import assert from "node:assert/strict";
import type { AiProviderPort, AiRepositoryPort } from "@/domain/ai";
import {
  askTripDocumentsRag,
  extractTripMetadataFromPdf,
  generateAndPersistItinerary,
  ingestTripPdfDocument,
} from "./phase3-use-cases";
import { generatedItineraryResponseSchema } from "./phase3-schemas";

const emptyExtractedTrip = {
  title: null,
  destination: null,
  country: null,
  startDate: null,
  endDate: null,
  insuranceProvider: null,
  insurancePolicyNumber: null,
  insurancePhone: null,
  agencyName: null,
  agencyContact: null,
  agencyPhone: null,
  notes: null,
  hotels: [],
  flights: [],
  detectedDocType: "other" as const,
};

function makeStubRepo(overrides?: Partial<AiRepositoryPort>): AiRepositoryPort {
  return {
    listAlerts: async () => [],
    replaceAlerts: async () => [],
    getEditorialSummary: async () => null,
    saveEditorialSummary: async () => {},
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
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => {
      throw new Error("429 RESOURCE_EXHAUSTED quota exceeded");
    },
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () => ({
      summary: { aboutDestination: "", whatYouWillDo: "", whyDoIt: "" },
      days: [],
    }),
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
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => new Array(768).fill(0.01),
    auditItinerary: async () => [],
    answerRagQuestion: async () => {
      throw new Error("429 RESOURCE_EXHAUSTED quota exceeded");
    },
    suggestNextTrips: async () => [],
    generateItinerary: async () => ({
      summary: { aboutDestination: "", whatYouWillDo: "", whyDoIt: "" },
      days: [],
    }),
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

test("extractTripMetadataFromPdf uses local text first without OCR when >= 80 useful chars", async () => {
  let ocrCalled = false;
  const provider: AiProviderPort = {
    isMock: true,
    extractTextViaOcrFallback: async () => {
      ocrCalled = true;
      return "";
    },
    extractTripDetailsFromPdfText: async () => ({
      ...emptyExtractedTrip,
      title: "Lisboa 2026",
      destination: "Lisboa",
      country: "Portugal",
      startDate: "12/09/2026",
      endDate: "16/09/2026",
      hotels: [
        {
          hotelName: "Hotel Avenida Palace",
          city: "Lisboa",
          address: "Rua 1º de Dezembro, 123",
          checkIn: "2026-09-12",
          checkOut: "2026-09-16",
          priceTotal: 1180,
          currency: "eur",
          mealPlan: "Café da manhã",
          notes: "",
        },
      ],
      detectedDocType: "voucher",
    }),
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () => ({
      summary: { aboutDestination: "", whatYouWillDo: "", whyDoIt: "" },
      days: [],
    }),
  };

  const res = await extractTripMetadataFromPdf(
    {
      pdfExtractor: {
        extractLocalText: async () =>
          "Voucher oficial Hotel Avenida Palace em Lisboa Portugal check-in 12/09/2026 check-out 16/09/2026 com café da manhã incluído.",
      },
      aiProvider: provider,
    },
    {
      fileName: "voucher-lisboa.pdf",
      pdfBuffer: new Uint8Array([37, 80, 68, 70]),
    }
  );

  assert.equal(ocrCalled, false);
  assert.equal(res.extractionMode, "local_text");
  assert.equal(res.extracted.destination, "Lisboa");
  assert.equal(res.extracted.startDate, "2026-09-12");
  assert.equal(res.extracted.endDate, "2026-09-16");
  assert.equal(res.extracted.hotels.length, 1);
  assert.equal(res.extracted.hotels[0].currency, "EUR");
});

test("generateAndPersistItinerary persists editorial summary alongside dense days when no hotel is set", async () => {
  let savedSummary: unknown = null;
  const fakeProvider: AiProviderPort = {
    isMock: true,
    extractTextViaOcrFallback: async () => "",
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () =>
      generatedItineraryResponseSchema.parse({
        summary: {
          aboutDestination: "Roma combina ruínas antigas e trattorias de bairro.",
          whatYouWillDo: "Dia 1 no centro histórico entre manhã, tarde e noite.",
          whyDoIt: "Sequência plana evitando zigue-zague.",
        },
        days: [
          {
            dayNumber: 1,
            date: "2026-10-10",
            title: "Centro Histórico",
            summary: "Manhã, tarde e noite em Roma.",
            attractions: [1, 2, 3, 4].map((idx) => ({
              orderIndex: idx,
              name: `Parada ${idx}`,
              description: "Descrição detalhada com tempo médio de 1h30 e dica prática.",
              bestTimeToVisit: idx <= 2 ? "Manhã" : idx === 3 ? "Tarde" : "Noite",
              curiosities: "Curiosidade local.",
              physicalEffortWarning: null,
              transportTip: "A pé · ~8 min",
              latitude: 41.9 + idx * 0.002,
              longitude: 12.49 + idx * 0.002,
              address: "Roma",
              diningOptions:
                idx <= 3
                  ? [
                      {
                        name: `Trattoria ${idx}`,
                        category: "cost_benefit",
                        specialty: "Massa fresca",
                        priceRange: "€€",
                        walkingMinutes: 3,
                        latitude: 41.901 + idx * 0.002,
                        longitude: 12.491 + idx * 0.002,
                        address: "Roma",
                      },
                    ]
                  : [],
            })),
          },
        ],
      }),
  };

  const createdAttractions: string[] = [];
  const createdDining: string[] = [];
  const res = await generateAndPersistItinerary(
    {
      aiProvider: fakeProvider,
      itineraryRepo: {
        listDaysByTrip: async () => [],
        createDay: async (_u, d) => ({ id: "day-1", ...d, attractions: [] }),
        removeDay: async () => {},
        createAttraction: async (_u, a) => {
          createdAttractions.push(a.name);
          return {
            id: `a-${createdAttractions.length}`,
            ...a,
            transportTip: a.transportTip ?? "",
            visited: Boolean(a.visited),
            diningOptions: [],
          };
        },
        updateAttraction: async (_u, id, a) => ({
          id,
          itineraryDayId: "day-1",
          tripId: "t1",
          orderIndex: 1,
          ...a,
          transportTip: a.transportTip ?? "",
          visited: false,
          source: "manual",
          diningOptions: [],
        }),
        toggleAttractionVisited: async () => {},
        moveAttractionToDay: async () => {},
        removeAttraction: async () => {},
        createDining: async (_u, f) => {
          createdDining.push(f.name);
          return { id: `f-${createdDining.length}`, ...f };
        },
        removeDining: async () => {},
      },
      aiRepo: {
        getEditorialSummary: async () => null,
        saveEditorialSummary: async (_u, _t, s) => {
          savedSummary = s;
        },
      },
    },
    {
      userId: "u1",
      tripId: "t1",
      input: {
        tripTitle: "Roma 2026",
        destination: "Roma",
        country: "Itália",
        startDate: "2026-10-10",
        endDate: "2026-10-10",
        selectedHotel: null,
        travelers: [],
        agencyItineraryExcerpt: null,
      },
    }
  );

  assert.equal(createdAttractions.length, 4);
  assert.equal(createdDining.length, 3);
  assert.ok(savedSummary !== null);
  assert.ok(res.summary?.aboutDestination.includes("Roma"));
});
