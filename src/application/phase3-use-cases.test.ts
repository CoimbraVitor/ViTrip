import test from "node:test";
import assert from "node:assert/strict";
import type {
  AiProviderPort,
  AiRepositoryPort,
  GenerateItineraryInput,
} from "@/domain/ai";
import {
  askTripDocumentsRag,
  commitStagedItinerary,
  extractTripMetadataFromPdf,
  generateAndPersistItinerary,
  ingestTripPdfDocument,
} from "./phase3-use-cases";
import {
  generatedItineraryResponseSchema,
  generateItineraryRequestSchema,
} from "./phase3-schemas";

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

test("generateAndPersistItinerary replace_day preserves visited and manual stops and removes only unvisited AI stops", async () => {
  const capturedInputs: GenerateItineraryInput[] = [];
  let clearedUnvisitedDayId: string | null = null;
  let updatedDayTitle: string | null = null;
  const insertedAttractions: Array<{ name: string; orderIndex: number }> = [];

  const existingDay1 = {
    id: "day-1",
    tripId: "t1",
    dayNumber: 1,
    date: "2026-10-10",
    title: "Dia Antigo",
    summary: "Resumo antigo",
    sources: [],
    attractions: [
      {
        id: "attr-visited",
        itineraryDayId: "day-1",
        tripId: "t1",
        orderIndex: 1,
        name: "Teatro Solís",
        description: "Visitado",
        bestTimeToVisit: "Manhã",
        curiosities: "",
        physicalEffortWarning: null,
        transportTip: "",
        visited: true,
        latitude: -34.9078,
        longitude: -56.2011,
        address: "Montevidéu",
        source: "ai" as const,
        diningOptions: [],
      },
      {
        id: "attr-manual",
        itineraryDayId: "day-1",
        tripId: "t1",
        orderIndex: 2,
        name: "Livraria Puro Verso",
        description: "Manual",
        bestTimeToVisit: "Tarde",
        curiosities: "",
        physicalEffortWarning: null,
        transportTip: "",
        visited: false,
        latitude: -34.9061,
        longitude: -56.2022,
        address: "Montevidéu",
        source: "manual" as const,
        diningOptions: [],
      },
      {
        id: "attr-old-ai",
        itineraryDayId: "day-1",
        tripId: "t1",
        orderIndex: 3,
        name: "Smart Hotel Montevideo",
        description: "Filler antigo",
        bestTimeToVisit: "Manhã",
        curiosities: "",
        physicalEffortWarning: null,
        transportTip: "",
        visited: false,
        latitude: -34.905,
        longitude: -56.198,
        address: "Montevidéu",
        source: "ai" as const,
        diningOptions: [],
      },
    ],
  };

  const existingDay2 = {
    id: "day-2",
    tripId: "t1",
    dayNumber: 2,
    date: "2026-10-11",
    title: "Dia 2",
    summary: "Resumo 2",
    sources: [],
    attractions: [
      {
        id: "attr-day2",
        itineraryDayId: "day-2",
        tripId: "t1",
        orderIndex: 1,
        name: "Parque Rodó",
        description: "Parque",
        bestTimeToVisit: "Tarde",
        curiosities: "",
        physicalEffortWarning: null,
        transportTip: "",
        visited: false,
        latitude: -34.915,
        longitude: -56.166,
        address: "Montevidéu",
        source: "ai" as const,
        diningOptions: [],
      },
    ],
  };

  const fakeProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async (input) => {
      capturedInputs.push(input);
      return {
        summary: { aboutDestination: "", whatYouWillDo: "", whyDoIt: "" },
        degraded: true,
        degradedReason: "Search indisponível",
        days: [
          {
            dayNumber: 1,
            date: "2026-10-10",
            title: "Ciudad Vieja Refeita",
            summary: "Roteiro denso",
            sources: [
              { title: "Wikivoyage · Montevidéu", url: "https://pt.wikivoyage.org/wiki/Montevid%C3%A9u" },
            ],
            attractions: [
              {
                orderIndex: 1,
                name: "Teatro Solís", // duplicate of locked visited stop — must be skipped
                description: "Dup",
                bestTimeToVisit: "Manhã",
                curiosities: "",
                physicalEffortWarning: null,
                transportTip: "",
                latitude: -34.9078,
                longitude: -56.2011,
                address: "Montevidéu",
                diningOptions: [],
              },
              {
                orderIndex: 2,
                name: "Smart Hotel Montevideo", // filler hotel — must be stripped by guardrail
                description: "Check-in",
                bestTimeToVisit: "Manhã",
                curiosities: "",
                physicalEffortWarning: null,
                transportTip: "",
                latitude: -34.905,
                longitude: -56.198,
                address: "Montevidéu",
                diningOptions: [],
              },
              {
                orderIndex: 3,
                name: "Museo Torres García",
                description: "Acervo do construtivismo uruguaio.",
                bestTimeToVisit: "Tarde · 14h",
                curiosities: "Obra América Invertida.",
                physicalEffortWarning: null,
                transportTip: "A pé · ~5 min",
                latitude: -34.9065,
                longitude: -56.203,
                address: "Peatonal Sarandí 683",
                diningOptions: [],
              },
              {
                orderIndex: 4,
                name: "Bar Fun Fun", // bar disguised as attraction — demoted to dining
                description: "Bar histórico de tango",
                bestTimeToVisit: "Noite · 20h",
                curiosities: "Famoso pela uvita.",
                physicalEffortWarning: null,
                transportTip: "A pé · ~4 min",
                latitude: -34.9069,
                longitude: -56.2005,
                address: "Ciudad Vieja",
                diningOptions: [],
              },
            ],
          },
        ],
      };
    },
  };

  const createdDining: string[] = [];
  const res = await generateAndPersistItinerary(
    {
      aiProvider: fakeProvider,
      itineraryRepo: {
        listDaysByTrip: async () => [existingDay1, existingDay2],
        createDay: async (_u, d) => ({ id: "unexpected", ...d, attractions: [] }),
        updateDay: async (_u, _id, d) => {
          updatedDayTitle = d.title;
        },
        removeDay: async () => {
          throw new Error("removeDay must NOT be called in replace_day mode");
        },
        removeUnvisitedAiAttractionsInDay: async (_u, dayId) => {
          clearedUnvisitedDayId = dayId;
        },
        createAttraction: async (_u, a) => {
          insertedAttractions.push({ name: a.name, orderIndex: a.orderIndex });
          return {
            id: `new-${insertedAttractions.length}`,
            ...a,
            transportTip: a.transportTip ?? "",
            visited: Boolean(a.visited),
            diningOptions: [],
          };
        },
        updateAttraction: async () => existingDay1.attractions[0],
        toggleAttractionVisited: async () => {},
        moveAttractionToDay: async () => {},
        removeAttraction: async () => {},
        createDining: async (_u, f) => {
          createdDining.push(f.name);
          return { id: `f-${createdDining.length}`, ...f };
        },
        removeDining: async () => {},
      },
    },
    {
      userId: "u1",
      tripId: "t1",
      mode: "replace_day",
      targetDayNumber: 1,
      tripHotelNames: ["Smart Hotel Montevideo"],
      input: {
        tripTitle: "Montevidéu",
        destination: "Montevidéu",
        country: "Uruguai",
        startDate: "2026-10-10",
        endDate: "2026-10-11",
        selectedHotel: null,
        travelers: [],
        agencyItineraryExcerpt: null,
      },
    }
  );

  assert.equal(clearedUnvisitedDayId, "day-1");
  assert.equal(updatedDayTitle, "Ciudad Vieja Refeita");
  assert.equal(capturedInputs[0]?.lockedDayAttractions?.length, 2);
  assert.deepEqual(capturedInputs[0]?.otherDaysAttractionNames, ["Parque Rodó"]);
  // Only Museo Torres García should be inserted (Teatro Solís skipped as locked duplicate, hotel stripped, Bar Fun Fun demoted to dining)
  assert.deepEqual(insertedAttractions, [{ name: "Museo Torres García", orderIndex: 3 }]);
  assert.deepEqual(createdDining, ["Bar Fun Fun"]);
  assert.equal(res.degraded, true);
  assert.equal(res.degradedReason, "Search indisponível");
});

test("generateAndPersistItinerary replace_all leaves existing days untouched if AI provider throws", async () => {
  let removeDayCalled = false;
  const existingDay1 = {
    id: "day-1",
    tripId: "t1",
    dayNumber: 1,
    date: "2026-10-10",
    title: "Dia 1",
    summary: "Resumo",
    sources: [],
    attractions: [],
  };

  const failingProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () => {
      throw new Error("503 Gemini temporarily overloaded");
    },
  };

  await assert.rejects(
    () =>
      generateAndPersistItinerary(
        {
          aiProvider: failingProvider,
          itineraryRepo: {
            listDaysByTrip: async () => [existingDay1],
            createDay: async (_u, d) => ({ id: "day-new", ...d, attractions: [] }),
            removeDay: async () => {
              removeDayCalled = true;
            },
            createAttraction: async () => {
              throw new Error("should not insert");
            },
            updateAttraction: async () => {
              throw new Error("should not update");
            },
            toggleAttractionVisited: async () => {},
            moveAttractionToDay: async () => {},
            removeAttraction: async () => {},
            createDining: async () => {
              throw new Error("should not insert dining");
            },
            removeDining: async () => {},
          },
        },
        {
          userId: "u1",
          tripId: "t1",
          mode: "replace_all",
          input: {
            tripTitle: "Montevidéu",
            destination: "Montevidéu",
            country: "Uruguai",
            startDate: "2026-10-10",
            endDate: "2026-10-10",
            selectedHotel: null,
            travelers: [],
            agencyItineraryExcerpt: null,
          },
        }
      ),
    /overloaded/
  );

  assert.equal(removeDayCalled, false);
});

test("generateAndPersistItinerary replace_batch replaces only target batch days and preserves summary on subsequent batches", async () => {
  const removedDayIds: string[] = [];
  let savedSummaryCalls = 0;
  const insertedAttractions: string[] = [];

  const existingDays = [1, 2, 3, 4].map((n) => ({
    id: `day-${n}`,
    tripId: "t1",
    dayNumber: n,
    date: `2026-10-1${n}`,
    title: `Dia ${n} antigo`,
    summary: "",
    sources: [],
    attractions: [],
  }));

  const fakeProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async () => ({
      summary: {
        aboutDestination: "Resumo lote 2",
        whatYouWillDo: "Dias 3 e 4",
        whyDoIt: "Bom ritmo",
      },
      days: [
        {
          dayNumber: 3,
          date: "2026-10-13",
          title: "Dia 3 novo",
          summary: "Resumo 3",
          sources: [],
          attractions: [
            {
              orderIndex: 1,
              name: "Teatro Solís", // already in earlier batch (otherDaysAttractionNames) -> must be blocked!
              description: "Repetido",
              bestTimeToVisit: "Manhã",
              curiosities: "",
              physicalEffortWarning: null,
              transportTip: "",
              latitude: -34.907,
              longitude: -56.201,
              address: "Montevidéu",
              diningOptions: [],
            },
            {
              orderIndex: 2,
              name: "Estádio Centenario",
              description: "Museu do Futebol e arquibancadas históricas.",
              bestTimeToVisit: "Manhã · 10h",
              curiosities: "Sede da primeira Copa do Mundo em 1930.",
              physicalEffortWarning: null,
              transportTip: "Uber · 12 min",
              latitude: -34.894,
              longitude: -56.152,
              address: "Parque Batlle",
              diningOptions: [
                {
                  name: "La Pulpería",
                  category: "fine_dining",
                  specialty: "Parrilla tradicional e cortes especiais",
                  whyRecommended: "Clássico famoso de Punta Carretas.",
                  priceRange: "$$$",
                  walkingMinutes: 5,
                  latitude: -34.918,
                  longitude: -56.16,
                  address: "Lagunillas 448",
                },
              ],
            },
          ],
        },
      ],
    }),
  };

  await generateAndPersistItinerary(
    {
      aiProvider: fakeProvider,
      itineraryRepo: {
        listDaysByTrip: async () => existingDays,
        createDay: async (_u, d) => ({ id: `new-day-${d.dayNumber}`, ...d, attractions: [] }),
        removeDay: async (_u, id) => {
          removedDayIds.push(id);
        },
        createAttraction: async (_u, a) => {
          insertedAttractions.push(a.name);
          return {
            id: `a-${insertedAttractions.length}`,
            ...a,
            transportTip: a.transportTip ?? "",
            visited: false,
            diningOptions: [],
          };
        },
        updateAttraction: async () => {
          throw new Error("unused");
        },
        toggleAttractionVisited: async () => {},
        moveAttractionToDay: async () => {},
        removeAttraction: async () => {},
        createDining: async (_u, f) => ({ id: "f-1", ...f }),
        removeDining: async () => {},
      },
      aiRepo: {
        getEditorialSummary: async () => null,
        saveEditorialSummary: async () => {
          savedSummaryCalls += 1;
        },
      },
    },
    {
      userId: "u1",
      tripId: "t1",
      mode: "replace_batch",
      targetDayNumbers: [3, 4],
      replaceExisting: true,
      isFirstBatch: false,
      otherDaysAttractionNames: ["Teatro Solís"],
      input: {
        tripTitle: "Montevidéu",
        destination: "Montevidéu",
        country: "Uruguai",
        startDate: "2026-10-11",
        endDate: "2026-10-14",
        selectedHotel: null,
        travelers: [],
        agencyItineraryExcerpt: null,
      },
    }
  );

  assert.deepEqual(removedDayIds, ["day-3", "day-4"]);
  assert.equal(savedSummaryCalls, 0);
  assert.deepEqual(insertedAttractions, ["Estádio Centenario"]);
});

test("generateAndPersistItinerary stageOnly=true curates day without writing or deleting anything in Postgres", async () => {
  let dbMutated = false;
  let capturedSkipGrounding: boolean | undefined;

  const existingDay1 = {
    id: "existing-day-1",
    tripId: "t1",
    dayNumber: 1,
    date: "2026-10-10",
    title: "Roteiro anterior intacto",
    summary: "Original",
    sources: [],
    attractions: [],
  };

  const fakeProvider: AiProviderPort = {
    isMock: false,
    extractTextViaOcrFallback: async () => "",
    extractTripDetailsFromPdfText: async () => emptyExtractedTrip,
    embedText: async () => [],
    auditItinerary: async () => [],
    answerRagQuestion: async () => "",
    suggestNextTrips: async () => [],
    generateItinerary: async (input) => {
      capturedSkipGrounding = input.skipGrounding;
      return {
        summary: {
          aboutDestination: "Resumo staging.",
          whatYouWillDo: "Dia 1 curado.",
          whyDoIt: "Roteiro leve.",
        },
        days: [
          {
            dayNumber: 1,
            date: "2026-10-10",
            title: "Dia 1 Curado",
            summary: "Centro histórico.",
            sources: [],
            attractions: [
              {
                orderIndex: 1,
                name: "Teatro Solís",
                description: "Teatro histórico inaugurado em 1856.",
                bestTimeToVisit: "Manhã",
                curiosities: "Acústica clássica.",
                physicalEffortWarning: null,
                transportTip: "A pé",
                latitude: -34.9078,
                longitude: -56.2011,
                address: "Ciudad Vieja",
                diningOptions: [],
              },
            ],
          },
        ],
      };
    },
  };

  const res = await generateAndPersistItinerary(
    {
      aiProvider: fakeProvider,
      enrichPhotos: async (days) =>
        days.map((d) => ({
          ...d,
          attractions: d.attractions.map((a) => ({
            ...a,
            imageUrl: "https://upload.wikimedia.org/teatro-solis.jpg",
            imageAttribution: "Wikimedia Commons",
          })),
        })),
      itineraryRepo: {
        listDaysByTrip: async () => [existingDay1],
        createDay: async () => {
          dbMutated = true;
          throw new Error("must not createDay in stageOnly mode");
        },
        updateDay: async () => {
          dbMutated = true;
          throw new Error("must not updateDay in stageOnly mode");
        },
        removeDay: async () => {
          dbMutated = true;
          throw new Error("must not removeDay in stageOnly mode");
        },
        createAttraction: async () => {
          dbMutated = true;
          throw new Error("must not createAttraction in stageOnly mode");
        },
        updateAttraction: async () => {
          dbMutated = true;
          throw new Error("unused");
        },
        toggleAttractionVisited: async () => {},
        moveAttractionToDay: async () => {},
        removeAttraction: async () => {
          dbMutated = true;
        },
        createDining: async () => {
          dbMutated = true;
          throw new Error("must not createDining in stageOnly mode");
        },
        removeDining: async () => {},
      },
      aiRepo: {
        getEditorialSummary: async () => null,
        saveEditorialSummary: async () => {
          dbMutated = true;
          throw new Error("must not saveEditorialSummary in stageOnly mode");
        },
      },
    },
    {
      userId: "u1",
      tripId: "t1",
      mode: "replace_batch",
      targetDayNumbers: [1],
      replaceExisting: true,
      stageOnly: true,
      skipGrounding: true,
      input: {
        tripTitle: "Montevidéu",
        destination: "Montevidéu",
        country: "Uruguai",
        startDate: "2026-10-10",
        endDate: "2026-10-12",
        selectedHotel: null,
        travelers: [],
        agencyItineraryExcerpt: null,
      },
    }
  );

  assert.equal(dbMutated, false);
  assert.equal(capturedSkipGrounding, true);
  assert.equal(res.days[0]?.title, "Roteiro anterior intacto");
  assert.equal(res.stagedDays?.length, 1);
  assert.equal(res.stagedDays?.[0]?.title, "Dia 1 Curado");
  assert.equal(
    res.stagedDays?.[0]?.attractions[0]?.imageUrl,
    "https://upload.wikimedia.org/teatro-solis.jpg"
  );
  assert.equal(res.summary?.aboutDestination, "Resumo staging.");
});

test("commitStagedItinerary persists all staged days, photos, dining and summary atomically", async () => {
  const removedDayIds: string[] = [];
  const createdDays: number[] = [];
  const createdAttractions: Array<{ name: string; imageUrl: string | null }> = [];
  let savedSummary: unknown = null;

  const existingDay1 = {
    id: "old-day-1",
    tripId: "t1",
    dayNumber: 1,
    date: "2026-10-10",
    title: "Antigo Dia 1",
    summary: "",
    sources: [],
    attractions: [],
  };

  const parsedRequest = generateItineraryRequestSchema.parse({
    mode: "commit_staged",
    replaceExisting: "replace_all",
    summary: {
      aboutDestination: "Montevidéu une arquitetura histórica e rambla plana.",
      whatYouWillDo: "Dois dias organizados por bairro.",
      whyDoIt: "Menos deslocamento e paradas verificadas.",
    },
    stagedDays: [
      {
        dayNumber: 2,
        date: "2026-10-11",
        title: "Dia 2 · Parque Rodó",
        summary: "Tarde na rambla.",
        attractions: [
          {
            orderIndex: 1,
            name: "Parque Rodó",
            description: "Parque urbano com lago.",
            bestTimeToVisit: "Tarde",
            curiosities: "Feira aos domingos.",
            physicalEffortWarning: null,
            transportTip: "A pé",
            latitude: -34.915,
            longitude: -56.166,
            address: "Parque Rodó",
            imageUrl: "https://upload.wikimedia.org/parque-rodo.jpg",
            imageAttribution: "CC BY-SA",
            diningOptions: [],
          },
        ],
      },
      {
        dayNumber: 1,
        date: "2026-10-10",
        title: "Dia 1 · Ciudad Vieja",
        summary: "Centro histórico.",
        attractions: [
          {
            orderIndex: 1,
            name: "Teatro Solís",
            description: "Teatro clássico.",
            bestTimeToVisit: "Manhã",
            curiosities: "1856",
            physicalEffortWarning: null,
            transportTip: "A pé",
            latitude: -34.9078,
            longitude: -56.2011,
            address: "Ciudad Vieja",
            imageUrl: "https://upload.wikimedia.org/teatro-solis.jpg",
            imageAttribution: "Wikimedia",
            diningOptions: [],
          },
        ],
      },
    ],
  });

  assert.equal(parsedRequest.stagedDays?.length, 2);
  assert.equal(
    parsedRequest.stagedDays?.[0]?.attractions[0]?.imageUrl,
    "https://upload.wikimedia.org/parque-rodo.jpg"
  );

  const committed = await commitStagedItinerary(
    {
      itineraryRepo: {
        listDaysByTrip: async () => [existingDay1],
        createDay: async (_u, d) => {
          createdDays.push(d.dayNumber);
          return { id: `new-day-${d.dayNumber}`, ...d, attractions: [] };
        },
        removeDay: async (_u, id) => {
          removedDayIds.push(id);
        },
        createAttraction: async (_u, a) => {
          createdAttractions.push({
            name: a.name,
            imageUrl: a.imageUrl ?? null,
          });
          return {
            id: `attr-${createdAttractions.length}`,
            ...a,
            transportTip: a.transportTip ?? "",
            visited: false,
            diningOptions: [],
          };
        },
        updateAttraction: async () => {
          throw new Error("unused");
        },
        toggleAttractionVisited: async () => {},
        moveAttractionToDay: async () => {},
        removeAttraction: async () => {},
        createDining: async (_u, f) => ({ id: "d-1", ...f }),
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
      startDate: "2026-10-10",
      stagedDays: parsedRequest.stagedDays!,
      summary: parsedRequest.summary,
      replaceExisting: parsedRequest.replaceExisting,
    }
  );

  assert.deepEqual(removedDayIds, ["old-day-1"]);
  // Days sorted chronologically (1 then 2)
  assert.deepEqual(createdDays, [1, 2]);
  assert.deepEqual(createdAttractions, [
    {
      name: "Teatro Solís",
      imageUrl: "https://upload.wikimedia.org/teatro-solis.jpg",
    },
    {
      name: "Parque Rodó",
      imageUrl: "https://upload.wikimedia.org/parque-rodo.jpg",
    },
  ]);
  assert.ok(savedSummary !== null);
  assert.equal(committed.createdDaysCount, 2);

  // commit_staged without stagedDays must be rejected by Zod
  assert.throws(() =>
    generateItineraryRequestSchema.parse({ mode: "commit_staged" })
  );
});
