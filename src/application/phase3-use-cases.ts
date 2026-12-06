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
import { classifyAiError } from "@/domain/ai-errors";
import { auditAlertsResponseSchema, ragQuestionSchema } from "./phase3-schemas";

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
