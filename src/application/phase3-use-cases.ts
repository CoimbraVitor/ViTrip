import {
  chunkDocumentText,
  needsOcrFallback,
  normalizePdfText,
  type AiProviderPort,
  type AiRepositoryPort,
  type AuditContextInput,
  type ClassicLandmarkRef,
  type CommitItineraryReplaceMode,
  type DocumentType,
  type ExtractedTripPdfData,
  type ExtractionMode,
  type GeneratedItineraryDayDraft,
  type GenerateItineraryInput,
  type InterestPlaceRef,
  type ItineraryGenerationMode,
  type PdfExtractorPort,
  type RagAnswerResult,
  type TripAlert,
  type TripDocument,
  type TripEditorialSummary,
} from "@/domain/ai";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveDayCityMap, type DayCityMap } from "@/domain/existence-gate";
import type {
  ItineraryDay,
  ItineraryRepository,
  PlaceSource,
} from "@/domain/itinerary";
import { buildItineraryDaySchedules } from "@/domain/itinerary-calendar";
import { sanitizeGeneratedDays } from "@/domain/itinerary-guardrails";
import { resolveTripTravelersContext, type TripProfile } from "@/domain/trip";
import {
  auditAlertsResponseSchema,
  extractedTripPdfSchema,
  generatedItineraryResponseSchema,
  ragQuestionSchema,
} from "./phase3-schemas";

export interface IngestPdfInput {
  userId: string;
  tripId: string;
  fileName: string;
  storagePath: string;
  docType: DocumentType;
  pdfBuffer: Uint8Array;
}

export interface IngestPdfResult {
  document: TripDocument;
  pendingAiIndexing: boolean;
  aiWarning: string | null;
}

export async function ingestTripPdfDocument(
  deps: {
    pdfExtractor: PdfExtractorPort;
    aiProvider: AiProviderPort | null;
    aiRepo: AiRepositoryPort;
  },
  input: IngestPdfInput
): Promise<IngestPdfResult> {
  // Token-saving rule: extract and clean text locally first; OCR fallback ONLY if empty/<80 useful chars
  let localText = "";
  try {
    localText = normalizePdfText(
      await deps.pdfExtractor.extractLocalText(input.pdfBuffer)
    );
  } catch {
    localText = "";
  }

  let extractionMode: ExtractionMode = "local_text";
  let finalText = localText;
  let pendingAiIndexing = false;
  let aiWarning: string | null = null;

  if (needsOcrFallback(localText)) {
    extractionMode = "ocr_fallback";
    if (!deps.aiProvider) {
      pendingAiIndexing = true;
      aiWarning =
        "PDF salvo com sucesso. Configure sua chave de IA em Ajustes para rodar a leitura OCR deste arquivo escaneado.";
    } else {
      try {
        finalText = normalizePdfText(
          await deps.aiProvider.extractTextViaOcrFallback(
            input.pdfBuffer,
            input.fileName
          )
        );
      } catch (err) {
        const friendly = classifyAiError(err);
        pendingAiIndexing = true;
        aiWarning = `PDF salvo com sucesso, mas a leitura OCR falhou (${friendly.message}). Você pode reprocessar depois.`;
      }
    }
  }

  const embeddedChunks: Array<{
    chunkIndex: number;
    content: string;
    embedding: number[];
  }> = [];

  if (finalText) {
    if (!deps.aiProvider) {
      pendingAiIndexing = true;
      aiWarning =
        aiWarning ??
        "PDF salvo com o texto local extraído. Configure sua chave de IA em Ajustes para habilitar buscas inteligentes.";
    } else {
      const rawChunks = chunkDocumentText(finalText);
      const BATCH_SIZE = 4;
      try {
        for (let start = 0; start < rawChunks.length; start += BATCH_SIZE) {
          const slice = rawChunks.slice(start, start + BATCH_SIZE);
          const embeddings = await Promise.all(
            slice.map((content) => deps.aiProvider!.embedText(content))
          );
          slice.forEach((content, offset) => {
            embeddedChunks.push({
              chunkIndex: start + offset,
              content,
              embedding: embeddings[offset],
            });
          });
        }
      } catch (err) {
        const friendly = classifyAiError(err);
        embeddedChunks.length = 0;
        pendingAiIndexing = true;
        aiWarning = `PDF salvo com o texto extraído, mas a indexação de IA falhou (${friendly.message}). Você pode continuar acessando o documento e reprocessar depois.`;
      }
    }
  } else if (!pendingAiIndexing) {
    pendingAiIndexing = true;
    aiWarning =
      "PDF salvo, mas não encontramos texto selecionável. Verifique se o arquivo não está protegido por senha ou tente reenviar depois.";
  }

  const previewBase = finalText
    ? finalText.slice(0, 320)
    : "Documento salvo aguardando indexação de IA.";
  const extractedPreview = pendingAiIndexing
    ? `[Pendente de IA] ${previewBase}`.slice(0, 320)
    : previewBase;

  const document = await deps.aiRepo.saveDocumentWithChunks({
    userId: input.userId,
    tripId: input.tripId,
    fileName: input.fileName,
    storagePath: input.storagePath,
    docType: input.docType,
    extractionMode,
    charCount: finalText.length,
    extractedPreview,
    chunks: embeddedChunks,
  });

  return {
    document,
    pendingAiIndexing,
    aiWarning,
  };
}

export async function runItineraryAuditAndPersist(
  deps: {
    aiProvider: AiProviderPort;
    aiRepo: AiRepositoryPort;
  },
  params: {
    userId: string;
    tripId: string;
    tripProfile?: TripProfile | null;
    context: AuditContextInput;
  }
): Promise<{
  alerts: TripAlert[];
  usedMockAi: boolean;
  degraded?: boolean;
  degradedReason?: string | null;
}> {
  const resolvedTravelers = resolveTripTravelersContext(
    params.tripProfile,
    params.context.travelers
  );
  const rawAlerts = await deps.aiProvider.auditItinerary({
    ...params.context,
    travelers: resolvedTravelers,
  });
  const validated = auditAlertsResponseSchema.parse({ alerts: rawAlerts });
  const saved = await deps.aiRepo.replaceAlerts(
    params.userId,
    params.tripId,
    validated.alerts
  );

  const hasWebSource = validated.alerts.some(
    (a) =>
      a.category !== "seasonal" &&
      a.sources.some((s) => /^https?:\/\//i.test(s.url))
  );
  const degraded = !deps.aiProvider.isMock && !hasWebSource;
  return {
    alerts: saved,
    usedMockAi: deps.aiProvider.isMock,
    degraded,
    degradedReason: degraded
      ? "Pesquisa web em tempo real indisponível nesta revalidação — alertas baseados no clima (Open-Meteo) e contexto local."
      : null,
  };
}

export async function askTripDocumentsRag(
  deps: {
    aiProvider: AiProviderPort;
    aiRepo: AiRepositoryPort;
  },
  params: {
    tripId: string;
    rawQuestion: unknown;
  }
): Promise<RagAnswerResult> {
  const { question } = ragQuestionSchema.parse(params.rawQuestion);
  const queryEmbedding = await deps.aiProvider.embedText(question);

  const chunks = await deps.aiRepo.matchDocumentChunks({
    tripId: params.tripId,
    queryEmbedding,
    matchThreshold: deps.aiProvider.isMock ? 0.05 : 0.25,
    matchCount: 5,
  });

  if (chunks.length === 0) {
    return {
      answer:
        "Não encontrei trechos relevantes nos PDFs anexados para responder com segurança. Envie o voucher, seguro ou roteiro acima.",
      citations: [],
      usedMockAi: deps.aiProvider.isMock,
    };
  }

  const citations = chunks.map((c) => ({
    fileName: c.fileName,
    docType: c.docType,
    excerpt: c.content.slice(0, 360),
    similarity: Number(c.similarity.toFixed(2)),
  }));

  // Graceful degradation: if generative LLM fails after chunks were retrieved, return useful excerpts!
  try {
    const answer = await deps.aiProvider.answerRagQuestion(question, chunks);
    return {
      answer,
      citations,
      usedMockAi: deps.aiProvider.isMock,
    };
  } catch (err) {
    const friendly = classifyAiError(err);
    return {
      answer:
        "Não foi possível gerar um resumo com a IA agora, mas recuperamos os trechos mais relevantes dos seus documentos abaixo:",
      citations,
      usedMockAi: deps.aiProvider.isMock,
      degraded: true,
      degradedReason: friendly.message,
    };
  }
}

function computeTripDayCount(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 3;
  const raw = Math.round((end - start) / 86_400_000) + 1;
  return Math.max(1, Math.min(raw, 10)); // cap per generation to 10 days for crisp JSON & token economy
}

function addDaysIso(startDate: string, offsetDays: number): string | null {
  const ms = Date.parse(`${startDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function normalizeAttractionKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates and persists itinerary days, attractions, and nearby dining via AI.
 * Supports 3 explicit modes:
 * - "fill_missing" (default): idempotent; preserves populated days and fills empty/missing days.
 * - "replace_all": generates first, then atomically replaces days 1..totalTripDays (preserving extra manual days > totalTripDays).
 * - "replace_day": preserves visited & manual stops in targetDayNumber, replaces unvisited AI stops cleanly.
 */
export async function generateAndPersistItinerary(
  deps: {
    aiProvider: AiProviderPort;
    itineraryRepo: ItineraryRepository;
    aiRepo?: Pick<AiRepositoryPort, "getEditorialSummary" | "saveEditorialSummary">;
    fetchWikivoyage?: (
      destinations: string[]
    ) => Promise<{
      excerpt: string | null;
      seeGuide?: string | null;
      eatGuide?: string | null;
      sources: PlaceSource[];
    }>;
    fetchClassics?: (
      destinations: Array<{ city: string; country: string }>
    ) => Promise<{ classics: ClassicLandmarkRef[]; sources: PlaceSource[] }>;
    searchInterestPlaces?: (params: {
      destinations: string[];
      country: string;
      interests: string[];
    }) => Promise<{ places: InterestPlaceRef[]; sources: PlaceSource[] }>;
    verifyExistence?: (
      days: GeneratedItineraryDayDraft[],
      meta: {
        destination: string;
        country: string;
        classics: ClassicLandmarkRef[];
        interestPlaces: InterestPlaceRef[];
        wikivoyageSeeExcerpt: string | null;
        wikivoyageEatExcerpt: string | null;
        dayCityByDayNumber: DayCityMap;
      }
    ) => Promise<GeneratedItineraryDayDraft[]>;
    enrichPhotos?: (
      days: GeneratedItineraryDayDraft[],
      meta: { destination: string }
    ) => Promise<GeneratedItineraryDayDraft[]>;
    refineCoordinates?: (
      days: GeneratedItineraryDayDraft[],
      meta: { destination: string; country: string }
    ) => Promise<GeneratedItineraryDayDraft[]>;
  },
  params: {
    userId: string;
    tripId: string;
    tripProfile?: TripProfile | null;
    mode?: ItineraryGenerationMode;
    targetDayNumber?: number;
    targetDayNumbers?: number[];
    replaceExisting?: boolean | CommitItineraryReplaceMode;
    persist?: boolean;
    stageOnly?: boolean;
    skipGrounding?: boolean;
    isFirstBatch?: boolean;
    otherDaysAttractionNames?: string[];
    tripHotelNames?: string[];
    input: Omit<GenerateItineraryInput, "targetDayNumbers">;
  }
): Promise<{
  days: ItineraryDay[];
  stagedDays?: GeneratedItineraryDayDraft[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
  usedMockAi: boolean;
  degraded?: boolean;
  degradedReason?: string | null;
}> {
  const mode: ItineraryGenerationMode = params.mode ?? "fill_missing";
  const shouldStageOnly = params.stageOnly === true || params.persist === false;
  const replaceExistingBool =
    params.replaceExisting === true ||
    params.replaceExisting === "replace_all";
  const existingDays = await deps.itineraryRepo.listDaysByTrip(
    params.userId,
    params.tripId
  );

  const totalTripDays = computeTripDayCount(
    params.input.startDate,
    params.input.endDate
  );

  const existingByNumber = new Map(existingDays.map((d) => [d.dayNumber, d]));
  let targetDayNumbers: number[] = [];

  if (mode === "replace_day") {
    const dayNum = params.targetDayNumber;
    if (!dayNum || !Number.isInteger(dayNum) || dayNum < 1) {
      throw new Error("Informe um dia válido para refazer.");
    }
    targetDayNumbers = [dayNum];
  } else if (mode === "replace_batch") {
    const requested = Array.from(
      new Set((params.targetDayNumbers ?? []).filter((n) => Number.isInteger(n) && n >= 1))
    ).sort((a, b) => a - b);
    if (requested.length === 0) {
      throw new Error("Informe ao menos um dia válido para o lote.");
    }
    targetDayNumbers = replaceExistingBool
      ? requested
      : requested.filter((dayNum) => {
          const ex = existingByNumber.get(dayNum);
          return !ex || ex.attractions.length === 0;
        });
  } else if (mode === "replace_all") {
    for (let dayNum = 1; dayNum <= totalTripDays; dayNum += 1) {
      targetDayNumbers.push(dayNum);
    }
  } else {
    for (let dayNum = 1; dayNum <= totalTripDays; dayNum += 1) {
      const existing = existingByNumber.get(dayNum);
      if (!existing || existing.attractions.length === 0) {
        targetDayNumbers.push(dayNum);
      }
    }
  }

  // Idempotent no-op for fill_missing / non-replacing batch if all target days already have attractions
  if (targetDayNumbers.length === 0) {
    const savedSummary = deps.aiRepo
      ? await deps.aiRepo.getEditorialSummary(params.userId, params.tripId)
      : null;
    return {
      days: existingDays,
      ...(shouldStageOnly ? { stagedDays: [] } : {}),
      summary: savedSummary,
      createdDaysCount: 0,
      usedMockAi: deps.aiProvider.isMock,
      degraded: false,
      degradedReason: null,
    };
  }

  // Context for replace_day and replace_batch: locked stops + names from other days to prevent duplicates
  let lockedDayAttractions: GenerateItineraryInput["lockedDayAttractions"] = undefined;
  let otherDaysAttractionNames: string[] | undefined = params.otherDaysAttractionNames;
  if (mode === "replace_day") {
    const targetNum = targetDayNumbers[0];
    const existingTarget = existingByNumber.get(targetNum);
    if (existingTarget) {
      lockedDayAttractions = existingTarget.attractions
        .filter((a) => a.visited || a.source === "manual")
        .map((a) => ({
          dayNumber: targetNum,
          name: a.name,
          bestTimeToVisit: a.bestTimeToVisit,
        }));
    }
    otherDaysAttractionNames = existingDays
      .filter((d) => d.dayNumber !== targetNum)
      .flatMap((d) => d.attractions.map((a) => a.name));
  } else if (mode === "replace_batch") {
    const targetSet = new Set(targetDayNumbers);
    const merged = new Set<string>(params.otherDaysAttractionNames ?? []);
    // Include attractions from days already populated and not being overwritten in a later batch
    if (!replaceExistingBool) {
      for (const d of existingDays) {
        if (!targetSet.has(d.dayNumber)) {
          for (const a of d.attractions) merged.add(a.name);
        }
      }
    }
    if (merged.size > 0) {
      otherDaysAttractionNames = Array.from(merged);
    }
  }

  // Layer 1 · Real searches BEFORE AI (0 tokens, parallel, fail-safe):
  // Wikidata classics + Wikipedia interest places + Wikivoyage (separate See & Eat budgets)
  let wikivoyageExcerpt: string | null = params.input.wikivoyageExcerpt ?? null;
  let wikivoyageSeeExcerpt: string | null = params.input.wikivoyageSeeExcerpt ?? null;
  let wikivoyageEatExcerpt: string | null = params.input.wikivoyageEatExcerpt ?? null;
  let wikivoyageSources: PlaceSource[] = params.input.wikivoyageSources ?? [];
  let classics: ClassicLandmarkRef[] = params.input.classics ?? [];
  let interestPlaces: InterestPlaceRef[] = params.input.interestPlaces ?? [];

  const resolvedTravelers = resolveTripTravelersContext(
    params.tripProfile,
    params.input.travelers
  );

  const daySchedules =
    params.input.daySchedules ??
    buildItineraryDaySchedules({
      startDate: params.input.startDate,
      targetDayNumbers,
      destination: params.input.destination,
      country: params.input.country,
      tripLegs: params.input.tripLegs ?? null,
      selectedHotels: params.input.selectedHotels ?? (
        params.input.selectedHotel
          ? [
              {
                name: params.input.selectedHotel.name,
                address: params.input.selectedHotel.address,
              },
            ]
          : []
      ),
    });

  const destCandidates = Array.from(
    new Set(
      [
        ...(params.input.tripLegs?.map((l) => l.city).filter(Boolean) ?? []),
        params.input.destination,
        ...(params.input.selectedHotels?.map((h) => h.city).filter(Boolean) ?? []),
      ].filter((s): s is string => Boolean(s && s.trim()))
    )
  );

  const classicTargets =
    params.input.tripLegs && params.input.tripLegs.length > 0
      ? params.input.tripLegs.map((l) => ({
          city: l.city,
          country: l.country || params.input.country,
        }))
      : destCandidates.map((city) => ({ city, country: params.input.country }));

  const interestKeywords = Array.from(
    new Set(
      [
        ...(params.tripProfile?.interests ?? []),
        ...resolvedTravelers.flatMap((t) =>
          t.professionInterests
            .split(/[,;/·]+/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 3)
        ),
      ].filter(Boolean)
    )
  );

  const [wikiRes, classicsRes, interestRes] = await Promise.all([
    deps.fetchWikivoyage && !wikivoyageExcerpt && !wikivoyageSeeExcerpt
      ? deps
          .fetchWikivoyage(destCandidates)
          .catch(() => ({ excerpt: null, seeGuide: null, eatGuide: null, sources: [] }))
      : Promise.resolve(null),
    deps.fetchClassics && classics.length === 0
      ? deps
          .fetchClassics(classicTargets)
          .catch(() => ({ classics: [], sources: [] }))
      : Promise.resolve(null),
    deps.searchInterestPlaces && interestPlaces.length === 0 && interestKeywords.length > 0
      ? deps
          .searchInterestPlaces({
            destinations: destCandidates,
            country: params.input.country,
            interests: interestKeywords,
          })
          .catch(() => ({ places: [], sources: [] }))
      : Promise.resolve(null),
  ]);

  if (wikiRes) {
    wikivoyageExcerpt = wikiRes.excerpt;
    wikivoyageSeeExcerpt = wikiRes.seeGuide ?? wikiRes.excerpt;
    wikivoyageEatExcerpt = wikiRes.eatGuide ?? null;
    wikivoyageSources = [...wikivoyageSources, ...wikiRes.sources];
  }
  if (classicsRes) {
    classics = classicsRes.classics;
    wikivoyageSources = [...wikivoyageSources, ...classicsRes.sources];
  }
  if (interestRes) {
    interestPlaces = interestRes.places;
    wikivoyageSources = [...wikivoyageSources, ...interestRes.sources];
  }

  // Layer 2 · Generate BEFORE any destructive DB mutation (3-stage logical pipeline)
  const rawBundle = await deps.aiProvider.generateItinerary({
    ...params.input,
    travelers: resolvedTravelers,
    targetDayNumbers,
    daySchedules,
    classics,
    interestPlaces,
    wikivoyageExcerpt,
    wikivoyageSeeExcerpt,
    wikivoyageEatExcerpt,
    wikivoyageSources,
    lockedDayAttractions,
    otherDaysAttractionNames,
    skipGrounding: params.skipGrounding,
  });

  const validated = generatedItineraryResponseSchema.parse(rawBundle);

  // Step 2: Deterministic anti-filler guardrail (strips hotels/terminals, demotes bars/restaurants)
  const hotelNames = Array.from(
    new Set(
      [
        ...(params.tripHotelNames ?? []),
        params.input.selectedHotel?.name,
        ...(params.input.selectedHotels?.map((h) => h.name) ?? []),
      ].filter((s): s is string => Boolean(s && s.trim()))
    )
  );
  const sanitizedDays = sanitizeGeneratedDays(validated.days, {
    hotelNames,
    blockedNames: mode === "replace_batch" ? otherDaysAttractionNames : undefined,
  });

  // Layer 3 · Existence Gate (anti-hallucination post-check against geocoder + classics + guides)
  const dayCityByDayNumber = resolveDayCityMap({
    days: sanitizedDays,
    startDate: params.input.startDate,
    destination: params.input.destination,
    country: params.input.country,
    tripLegs: params.input.tripLegs ?? null,
    selectedHotels:
      params.input.selectedHotels && params.input.selectedHotels.length > 0
        ? params.input.selectedHotels
        : params.input.selectedHotel
          ? [
              {
                name: params.input.selectedHotel.name,
                address: params.input.selectedHotel.address,
                latitude: params.input.selectedHotel.latitude,
                longitude: params.input.selectedHotel.longitude,
              },
            ]
          : null,
    daySchedules,
    knownCities: [
      ...classics.map((c) => c.city).filter((c): c is string => Boolean(c)),
      ...interestPlaces.map((p) => p.city).filter((c): c is string => Boolean(c)),
    ],
  });

  const verifiedDays = deps.verifyExistence
    ? await deps.verifyExistence(sanitizedDays, {
        destination: params.input.destination,
        country: params.input.country,
        classics,
        interestPlaces,
        wikivoyageSeeExcerpt,
        wikivoyageEatExcerpt,
        dayCityByDayNumber,
      })
    : sanitizedDays;

  // Step 3: Enrich verified Wikimedia Commons photos & refine coastal coordinates
  const withPhotos = deps.enrichPhotos
    ? await deps.enrichPhotos(verifiedDays, {
        destination: params.input.destination,
      })
    : verifiedDays;

  const refinedDays = deps.refineCoordinates
    ? await deps.refineCoordinates(withPhotos, {
        destination: params.input.destination,
        country: params.input.country,
      })
    : withPhotos;

  const normalizedStagedDays: GeneratedItineraryDayDraft[] = refinedDays.map(
    (draft, idx) => {
      const desiredDayNumber = targetDayNumbers[idx] ?? draft.dayNumber;
      return {
        ...draft,
        dayNumber: desiredDayNumber,
        date:
          draft.date ?? addDaysIso(params.input.startDate, desiredDayNumber - 1),
      };
    }
  );

  const hasSummaryContent = Boolean(
    validated.summary.aboutDestination ||
      validated.summary.whatYouWillDo ||
      validated.summary.whyDoIt
  );

  // Staging mode: return validated & curated draft WITHOUT touching Postgres
  if (shouldStageOnly) {
    return {
      days: existingDays,
      stagedDays: normalizedStagedDays,
      summary: hasSummaryContent ? validated.summary : null,
      createdDaysCount: normalizedStagedDays.length,
      usedMockAi: deps.aiProvider.isMock,
      degraded: Boolean(rawBundle.degraded),
      degradedReason: rawBundle.degradedReason ?? null,
    };
  }

  // Step 4: Only NOW mutate database cleanly according to mode
  const commitMode: CommitItineraryReplaceMode =
    mode === "replace_day"
      ? "replace_day"
      : mode === "replace_all" ||
          (mode === "replace_batch" && replaceExistingBool)
        ? "replace_all"
        : "fill_missing";

  const committed = await commitStagedItinerary(
    {
      itineraryRepo: deps.itineraryRepo,
      aiRepo: deps.aiRepo,
    },
    {
      userId: params.userId,
      tripId: params.tripId,
      startDate: params.input.startDate,
      stagedDays: normalizedStagedDays,
      summary: hasSummaryContent ? validated.summary : null,
      replaceExisting: commitMode,
      replaceDayNumbers: targetDayNumbers,
      saveSummary:
        mode !== "replace_day" &&
        (mode !== "replace_batch" || params.isFirstBatch !== false),
    }
  );

  return {
    days: committed.days,
    summary: hasSummaryContent ? validated.summary : null,
    createdDaysCount: committed.createdDaysCount,
    usedMockAi: deps.aiProvider.isMock,
    degraded: Boolean(rawBundle.degraded),
    degradedReason: rawBundle.degradedReason ?? null,
  };
}

function resolveCommitReplaceMode(
  replaceExisting?: CommitItineraryReplaceMode | boolean
): CommitItineraryReplaceMode {
  if (
    replaceExisting === "replace_all" ||
    replaceExisting === "fill_missing" ||
    replaceExisting === "replace_day"
  ) {
    return replaceExisting;
  }
  return replaceExisting === true ? "replace_all" : "fill_missing";
}

/**
 * Persists a full set of staged days + optional editorial summary in a single atomic
 * commit pass, so cancellations or mid-generation failures never corrupt existing data.
 */
export async function commitStagedItinerary(
  deps: {
    itineraryRepo: ItineraryRepository;
    aiRepo?: Pick<AiRepositoryPort, "getEditorialSummary" | "saveEditorialSummary">;
  },
  params: {
    userId: string;
    tripId: string;
    startDate: string;
    stagedDays: GeneratedItineraryDayDraft[];
    summary?: TripEditorialSummary | null;
    replaceExisting?: CommitItineraryReplaceMode | boolean;
    replaceDayNumbers?: number[];
    saveSummary?: boolean;
  }
): Promise<{
  days: ItineraryDay[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
}> {
  const replaceMode = resolveCommitReplaceMode(params.replaceExisting);

  // Deduplicate by dayNumber and keep chronological order
  const dedupedByDay = new Map<number, GeneratedItineraryDayDraft>();
  for (const draft of params.stagedDays) {
    dedupedByDay.set(draft.dayNumber, draft);
  }
  const orderedDrafts = Array.from(dedupedByDay.values()).sort(
    (a, b) => a.dayNumber - b.dayNumber
  );

  const existingDays = await deps.itineraryRepo.listDaysByTrip(
    params.userId,
    params.tripId
  );
  const existingByNumber = new Map(existingDays.map((d) => [d.dayNumber, d]));

  const hasSummaryContent = Boolean(
    params.summary &&
      (params.summary.aboutDestination ||
        params.summary.whatYouWillDo ||
        params.summary.whyDoIt)
  );
  const shouldSaveSummary =
    hasSummaryContent &&
    deps.aiRepo &&
    replaceMode !== "replace_day" &&
    params.saveSummary !== false;

  if (shouldSaveSummary && deps.aiRepo && params.summary) {
    await deps.aiRepo.saveEditorialSummary(
      params.userId,
      params.tripId,
      params.summary
    );
  }

  let createdDaysCount = 0;

  if (replaceMode === "replace_all") {
    // Delete only days in the committed/target set (preserve extra manual days outside the set)
    const dayNumbersToRemove =
      params.replaceDayNumbers && params.replaceDayNumbers.length > 0
        ? Array.from(
            new Set([
              ...params.replaceDayNumbers,
              ...orderedDrafts.map((d) => d.dayNumber),
            ])
          )
        : orderedDrafts.map((d) => d.dayNumber);
    for (const dayNum of dayNumbersToRemove) {
      const existing = existingByNumber.get(dayNum);
      if (existing) {
        await deps.itineraryRepo.removeDay(params.userId, existing.id);
        existingByNumber.delete(dayNum);
      }
    }
  }

  for (const draft of orderedDrafts) {
    const desiredDayNumber = draft.dayNumber;
    const existingDay = existingByNumber.get(desiredDayNumber);

    if (
      replaceMode === "fill_missing" &&
      existingDay &&
      existingDay.attractions.length > 0
    ) {
      continue;
    }

    if (replaceMode === "replace_day" && existingDay) {
      const locked = existingDay.attractions.filter(
        (a) => a.visited || a.source === "manual"
      );
      const lockedNames = new Set(locked.map((a) => normalizeAttractionKey(a.name)));
      const maxLockedOrder = locked.reduce(
        (max, a) => Math.max(max, a.orderIndex),
        0
      );

      if (deps.itineraryRepo.removeUnvisitedAiAttractionsInDay) {
        await deps.itineraryRepo.removeUnvisitedAiAttractionsInDay(
          params.userId,
          existingDay.id
        );
      } else {
        for (const attr of existingDay.attractions) {
          if (!attr.visited && attr.source === "ai") {
            await deps.itineraryRepo.removeAttraction(params.userId, attr.id);
          }
        }
      }

      if (deps.itineraryRepo.updateDay) {
        await deps.itineraryRepo.updateDay(params.userId, existingDay.id, {
          title: draft.title,
          summary: draft.summary,
          sources: draft.sources ?? [],
        });
      }

      createdDaysCount += 1;
      let nextOrder = maxLockedOrder + 1;

      for (const attr of draft.attractions) {
        if (lockedNames.has(normalizeAttractionKey(attr.name))) {
          continue;
        }
        const createdAttraction = await deps.itineraryRepo.createAttraction(
          params.userId,
          {
            itineraryDayId: existingDay.id,
            tripId: params.tripId,
            orderIndex: nextOrder,
            name: attr.name,
            description: attr.description,
            bestTimeToVisit: attr.bestTimeToVisit,
            curiosities: attr.curiosities,
            physicalEffortWarning: attr.physicalEffortWarning,
            transportTip: attr.transportTip,
            visited: false,
            imageUrl: attr.imageUrl ?? null,
            imageAttribution: attr.imageAttribution ?? null,
            personaMatch: attr.personaMatch ?? null,
            verificationStatus: attr.verificationStatus,
            latitude: attr.latitude,
            longitude: attr.longitude,
            address: attr.address,
            source: "ai",
          }
        );
        nextOrder += 1;

        for (const dining of attr.diningOptions) {
          await deps.itineraryRepo.createDining(params.userId, {
            attractionId: createdAttraction.id,
            tripId: params.tripId,
            name: dining.name,
            category: dining.category,
            specialty: dining.specialty,
            whyRecommended: dining.whyRecommended ?? "",
            closedDay: dining.closedDay ?? null,
            reservationTip: dining.reservationTip ?? null,
            verificationStatus: dining.verificationStatus,
            priceRange: dining.priceRange,
            walkingMinutes: dining.walkingMinutes,
            latitude: dining.latitude,
            longitude: dining.longitude,
            address: dining.address,
          });
        }
      }
      continue;
    }

    const dayRecord =
      existingDay ??
      (await deps.itineraryRepo.createDay(params.userId, {
        tripId: params.tripId,
        dayNumber: desiredDayNumber,
        date:
          draft.date ?? addDaysIso(params.startDate, desiredDayNumber - 1),
        title: draft.title,
        summary: draft.summary,
        sources: draft.sources ?? [],
      }));

    if (existingDay && deps.itineraryRepo.updateDay) {
      await deps.itineraryRepo.updateDay(params.userId, existingDay.id, {
        title: draft.title,
        summary: draft.summary,
        sources: draft.sources ?? [],
      });
    }

    createdDaysCount += 1;

    for (const attr of draft.attractions) {
      const createdAttraction = await deps.itineraryRepo.createAttraction(
        params.userId,
        {
          itineraryDayId: dayRecord.id,
          tripId: params.tripId,
          orderIndex: attr.orderIndex,
          name: attr.name,
          description: attr.description,
          bestTimeToVisit: attr.bestTimeToVisit,
          curiosities: attr.curiosities,
          physicalEffortWarning: attr.physicalEffortWarning,
          transportTip: attr.transportTip,
          visited: false,
          imageUrl: attr.imageUrl ?? null,
          imageAttribution: attr.imageAttribution ?? null,
          personaMatch: attr.personaMatch ?? null,
          verificationStatus: attr.verificationStatus,
          latitude: attr.latitude,
          longitude: attr.longitude,
          address: attr.address,
          source: "ai",
        }
      );

      for (const dining of attr.diningOptions) {
        await deps.itineraryRepo.createDining(params.userId, {
          attractionId: createdAttraction.id,
          tripId: params.tripId,
          name: dining.name,
          category: dining.category,
          specialty: dining.specialty,
          whyRecommended: dining.whyRecommended ?? "",
          closedDay: dining.closedDay ?? null,
          reservationTip: dining.reservationTip ?? null,
          verificationStatus: dining.verificationStatus,
          priceRange: dining.priceRange,
          walkingMinutes: dining.walkingMinutes,
          latitude: dining.latitude,
          longitude: dining.longitude,
          address: dining.address,
        });
      }
    }
  }

  const updatedDays = await deps.itineraryRepo.listDaysByTrip(
    params.userId,
    params.tripId
  );

  return {
    days: updatedDays,
    summary: hasSummaryContent ? (params.summary ?? null) : null,
    createdDaysCount,
  };
}

export interface ExtractTripPdfResult {
  extracted: ExtractedTripPdfData;
  extractionMode: ExtractionMode;
  charCount: number;
  usedMockAi: boolean;
}

/**
 * Extracts structured trip metadata (dates, destination, hotels, flights, insurance)
 * from an uploaded PDF using local text extraction first (OCR fallback only if < 80 useful chars).
 */
export async function extractTripMetadataFromPdf(
  deps: {
    pdfExtractor: PdfExtractorPort;
    aiProvider: AiProviderPort;
  },
  input: {
    fileName: string;
    pdfBuffer: Uint8Array;
  }
): Promise<ExtractTripPdfResult> {
  let localText = "";
  try {
    localText = normalizePdfText(
      await deps.pdfExtractor.extractLocalText(input.pdfBuffer)
    );
  } catch {
    localText = "";
  }

  let extractionMode: ExtractionMode = "local_text";
  let finalText = localText;

  if (needsOcrFallback(localText)) {
    extractionMode = "ocr_fallback";
    finalText = normalizePdfText(
      await deps.aiProvider.extractTextViaOcrFallback(
        input.pdfBuffer,
        input.fileName
      )
    );
  }

  if (!finalText) {
    throw new Error(
      "Não foi possível extrair texto legível deste PDF. Verifique se não está protegido por senha ou preencha os campos manualmente."
    );
  }

  const rawExtracted = await deps.aiProvider.extractTripDetailsFromPdfText(
    finalText,
    input.fileName
  );
  const extracted = extractedTripPdfSchema.parse(rawExtracted);

  return {
    extracted,
    extractionMode,
    charCount: finalText.length,
    usedMockAi: deps.aiProvider.isMock,
  };
}
