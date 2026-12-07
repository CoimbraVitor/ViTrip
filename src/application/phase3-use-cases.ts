import {
  chunkDocumentText,
  needsOcrFallback,
  normalizePdfText,
  type AiProviderPort,
  type AiRepositoryPort,
  type AuditContextInput,
  type DocumentType,
  type ExtractedTripPdfData,
  type ExtractionMode,
  type GeneratedItineraryDayDraft,
  type GenerateItineraryInput,
  type PdfExtractorPort,
  type RagAnswerResult,
  type TripAlert,
  type TripDocument,
  type TripEditorialSummary,
} from "@/domain/ai";
import { classifyAiError } from "@/domain/ai-errors";
import type { ItineraryDay, ItineraryRepository } from "@/domain/itinerary";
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
    context: AuditContextInput;
  }
): Promise<{ alerts: TripAlert[]; usedMockAi: boolean }> {
  const rawAlerts = await deps.aiProvider.auditItinerary(params.context);
  const validated = auditAlertsResponseSchema.parse({ alerts: rawAlerts });
  const saved = await deps.aiRepo.replaceAlerts(
    params.userId,
    params.tripId,
    validated.alerts
  );
  return { alerts: saved, usedMockAi: deps.aiProvider.isMock };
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
  return Math.max(1, Math.min(raw, 7)); // cap per generation to 7 days for crisp JSON & token economy
}

function addDaysIso(startDate: string, offsetDays: number): string | null {
  const ms = Date.parse(`${startDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates and persists itinerary days, attractions, and nearby dining via AI.
 * Idempotent: preserves any existing day that already contains attractions and only populates missing/empty days.
 */
export async function generateAndPersistItinerary(
  deps: {
    aiProvider: AiProviderPort;
    itineraryRepo: ItineraryRepository;
    aiRepo?: Pick<AiRepositoryPort, "getEditorialSummary" | "saveEditorialSummary">;
    refineCoordinates?: (
      days: GeneratedItineraryDayDraft[],
      meta: { destination: string; country: string }
    ) => Promise<GeneratedItineraryDayDraft[]>;
  },
  params: {
    userId: string;
    tripId: string;
    input: Omit<GenerateItineraryInput, "targetDayNumbers">;
  }
): Promise<{
  days: ItineraryDay[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
  usedMockAi: boolean;
}> {
  const existingDays = await deps.itineraryRepo.listDaysByTrip(
    params.userId,
    params.tripId
  );

  const totalTripDays = computeTripDayCount(
    params.input.startDate,
    params.input.endDate
  );

  const existingByNumber = new Map(existingDays.map((d) => [d.dayNumber, d]));
  const targetDayNumbers: number[] = [];

  for (let dayNum = 1; dayNum <= totalTripDays; dayNum += 1) {
    const existing = existingByNumber.get(dayNum);
    if (!existing || existing.attractions.length === 0) {
      targetDayNumbers.push(dayNum);
    }
  }

  // Idempotent no-op if all planned days already have attractions
  if (targetDayNumbers.length === 0) {
    const savedSummary = deps.aiRepo
      ? await deps.aiRepo.getEditorialSummary(params.userId, params.tripId)
      : null;
    return {
      days: existingDays,
      summary: savedSummary,
      createdDaysCount: 0,
      usedMockAi: deps.aiProvider.isMock,
    };
  }

  const rawBundle = await deps.aiProvider.generateItinerary({
    ...params.input,
    targetDayNumbers,
  });

  const validated = generatedItineraryResponseSchema.parse(rawBundle);
  const refinedDays = deps.refineCoordinates
    ? await deps.refineCoordinates(validated.days, {
        destination: params.input.destination,
        country: params.input.country,
      })
    : validated.days;

  const hasSummaryContent = Boolean(
    validated.summary.aboutDestination ||
      validated.summary.whatYouWillDo ||
      validated.summary.whyDoIt
  );
  if (hasSummaryContent && deps.aiRepo) {
    await deps.aiRepo.saveEditorialSummary(
      params.userId,
      params.tripId,
      validated.summary
    );
  }

  let createdDaysCount = 0;

  for (let i = 0; i < refinedDays.length; i += 1) {
    const draft = refinedDays[i];
    const desiredDayNumber = targetDayNumbers[i] ?? draft.dayNumber;
    const existingDay = existingByNumber.get(desiredDayNumber);

    // Never duplicate attractions into an already populated day
    if (existingDay && existingDay.attractions.length > 0) {
      continue;
    }

    const dayRecord =
      existingDay ??
      (await deps.itineraryRepo.createDay(params.userId, {
        tripId: params.tripId,
        dayNumber: desiredDayNumber,
        date:
          draft.date ?? addDaysIso(params.input.startDate, desiredDayNumber - 1),
        title: draft.title,
        summary: draft.summary,
      }));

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
    summary: hasSummaryContent ? validated.summary : null,
    createdDaysCount,
    usedMockAi: deps.aiProvider.isMock,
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
