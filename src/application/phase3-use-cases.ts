import {
  chunkDocumentText,
  needsOcrFallback,
  normalizePdfText,
  type AiProviderPort,
  type AiRepositoryPort,
  type AuditContextInput,
  type DocumentType,
  type ExtractionMode,
  type PdfExtractorPort,
  type RagAnswerResult,
  type TripAlert,
  type TripDocument,
} from "@/domain/ai";
import { auditAlertsResponseSchema, ragQuestionSchema } from "./phase3-schemas";

export interface IngestPdfInput {
  userId: string;
  tripId: string;
  fileName: string;
  storagePath: string;
  docType: DocumentType;
  pdfBuffer: Uint8Array;
}

export async function ingestTripPdfDocument(
  deps: {
    pdfExtractor: PdfExtractorPort;
    aiProvider: AiProviderPort;
    aiRepo: AiRepositoryPort;
  },
  input: IngestPdfInput
): Promise<TripDocument> {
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
      "Não foi possível extrair texto deste PDF. Verifique se o arquivo não está corrompido ou protegido por senha."
    );
  }

  const rawChunks = chunkDocumentText(finalText);
  const embeddedChunks: Array<{
    chunkIndex: number;
    content: string;
    embedding: number[];
  }> = [];

  // Bounded parallel embedding (batches of 4) for fast PDF ingestion without rate spikes
  const BATCH_SIZE = 4;
  for (let start = 0; start < rawChunks.length; start += BATCH_SIZE) {
    const slice = rawChunks.slice(start, start + BATCH_SIZE);
    const embeddings = await Promise.all(
      slice.map((content) => deps.aiProvider.embedText(content))
    );
    slice.forEach((content, offset) => {
      embeddedChunks.push({
        chunkIndex: start + offset,
        content,
        embedding: embeddings[offset],
      });
    });
  }

  return deps.aiRepo.saveDocumentWithChunks({
    userId: input.userId,
    tripId: input.tripId,
    fileName: input.fileName,
    storagePath: input.storagePath,
    docType: input.docType,
    extractionMode,
    charCount: finalText.length,
    extractedPreview: finalText.slice(0, 320),
    chunks: embeddedChunks,
  });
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
        "Não encontrei trechos relevantes nos PDFs anexados para responder com segurança. Faça upload do voucher, seguro ou roteiro da agência na seção de documentos acima.",
      citations: [],
      usedMockAi: deps.aiProvider.isMock,
    };
  }

  const answer = await deps.aiProvider.answerRagQuestion(question, chunks);

  return {
    answer,
    citations: chunks.map((c) => ({
      fileName: c.fileName,
      docType: c.docType,
      excerpt: c.content.slice(0, 220),
      similarity: Number(c.similarity.toFixed(2)),
    })),
    usedMockAi: deps.aiProvider.isMock,
  };
}
