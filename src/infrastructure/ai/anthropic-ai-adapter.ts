import {
  AI_PROVIDER_CATALOG,
  EMBEDDING_DIMENSIONS,
  createDeterministicEmbedding,
  type AiProviderExecutionMeta,
  type AiProviderPort,
  type AuditAlertDraft,
  type AuditContextInput,
  type ExtractedTripPdfData,
  type GenerateItineraryInput,
  type GeneratedItineraryBundle,
  type MatchedChunk,
} from "@/domain/ai";
import {
  auditAlertsResponseSchema,
  extractedTripPdfSchema,
  generatedItineraryResponseSchema,
} from "@/application/phase3-schemas";
import { nextTripAiResponseSchema } from "@/application/phase4-schemas";
import { filterSourcesForContext } from "@/domain/itinerary-guardrails";
import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
import {
  AiHttpError,
  buildAuditItineraryPrompt,
  buildExtractTripPdfPrompt,
  buildGenerateItineraryPrompt,
  buildRagAnswerPrompt,
  buildSuggestNextTripsPrompt,
  extractJsonObject,
} from "./ai-prompt-helpers";

const ANTHROPIC_API_BASE_URL = "https://api.anthropic.com/v1";
const ANTHROPIC_API_VERSION = "2023-06-01";
const DEFAULT_TIMEOUT_MS = 42_000;

export interface AnthropicAdapterOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface AnthropicMessageResponse {
  content?: Array<{
    type?: string;
    text?: string;
  }>;
  error?: {
    type?: string;
    message?: string;
  };
}

function extractAnthropicText(payload: AnthropicMessageResponse): string {
  if (!Array.isArray(payload.content)) return "";
  return payload.content
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text ?? "")
    .join("\n")
    .trim();
}

export class AnthropicAiAdapter implements AiProviderPort {
  readonly isMock = false;
  readonly providerId = "anthropic" as const;
  readonly model: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: AnthropicAdapterOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = options.model?.trim() || AI_PROVIDER_CATALOG.anthropic.defaultModel;
    this.baseUrl = (options.baseUrl ?? ANTHROPIC_API_BASE_URL).replace(
      /\/+$/,
      ""
    );
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getLastExecutionMeta(): AiProviderExecutionMeta {
    return {
      usedProvider: "anthropic",
      usedModel: this.model,
      fallbackFrom: null,
    };
  }

  private async requestMessage(params: {
    systemPrompt: string;
    userContent: string | Array<Record<string, unknown>>;
    temperature?: number;
    maxTokens?: number;
  }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(`${this.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "x-api-key": this.apiKey,
          "anthropic-version": ANTHROPIC_API_VERSION,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: params.maxTokens ?? 4096,
          temperature: params.temperature ?? 0.25,
          system: params.systemPrompt,
          messages: [
            {
              role: "user",
              content: params.userContent,
            },
          ],
        }),
        signal: controller.signal,
      });

      const payload = (await res
        .json()
        .catch(() => ({}))) as AnthropicMessageResponse;

      if (!res.ok) {
        const detail =
          payload.error?.message || payload.error?.type || `HTTP ${res.status}`;
        throw new AiHttpError({
          message: `Anthropic API error (${res.status}): ${detail}`,
          status: res.status,
          provider: "anthropic",
          code: payload.error?.type,
        });
      }

      return extractAnthropicText(payload);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        const timeoutErr = new Error(
          "Tempo esgotado ao aguardar resposta da Anthropic (Claude)."
        );
        timeoutErr.name = "TimeoutError";
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async extractTextViaOcrFallback(
    pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    const base64 = Buffer.from(pdfBuffer).toString("base64");
    return this.requestMessage({
      systemPrompt:
        "Extraia fielmente todo o texto legível do documento PDF enviado sem inventar dados.",
      userContent: [
        {
          type: "document",
          source: {
            type: "base64",
            media_type: "application/pdf",
            data: base64,
          },
        },
        {
          type: "text",
          text: `Extraia fielmente todo o texto legível do documento "${fileName}" preservando horários, franquia de bagagem, endereços, apólices e valores.`,
        },
      ],
      temperature: 0.1,
      maxTokens: 4096,
    });
  }

  async extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData> {
    const raw = await this.requestMessage({
      systemPrompt:
        "Você extrai dados de documentos de viagem para o ViTrip e responde estritamente em JSON válido, sem texto fora do JSON.",
      userContent: buildExtractTripPdfPrompt(text, fileName),
      temperature: 0.1,
      maxTokens: 4096,
    });

    return extractedTripPdfSchema.parse(extractJsonObject(raw));
  }

  async embedText(text: string): Promise<number[]> {
    return createDeterministicEmbedding(text, EMBEDDING_DIMENSIONS);
  }

  async auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    const raw = await this.requestMessage({
      systemPrompt:
        "Você é o auditor de roteiros do ViTrip e responde estritamente em JSON válido em português do Brasil.",
      userContent: buildAuditItineraryPrompt(context),
      temperature: 0.2,
      maxTokens: 4096,
    });

    const parsed = auditAlertsResponseSchema.parse(extractJsonObject(raw));
    const weatherSource =
      context.weatherForecast?.source === "open_meteo"
        ? [{ title: "Open-Meteo (Previsão real)", url: "https://open-meteo.com/" }]
        : [];

    return parsed.alerts.map((alert) => ({
      ...alert,
      sources:
        alert.sources.length > 0
          ? alert.sources.filter((s) => /^https?:\/\//i.test(s.url))
          : alert.category === "seasonal"
            ? weatherSource
            : [],
    }));
  }

  async answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string> {
    const answer = await this.requestMessage({
      systemPrompt:
        "Você responde perguntas sobre documentos de viagem usando apenas os trechos fornecidos.",
      userContent: buildRagAnswerPrompt(question, chunks),
      temperature: 0.1,
      maxTokens: 2048,
    });

    return (
      answer ||
      "Não foi possível gerar uma resposta a partir dos trechos recuperados."
    );
  }

  async suggestNextTrips(
    input: NextTripPromptInput
  ): Promise<NextTripOption[]> {
    const raw = await this.requestMessage({
      systemPrompt:
        "Você é o curador de destinos do ViTrip e responde estritamente em JSON válido em português do Brasil.",
      userContent: buildSuggestNextTripsPrompt(input),
      temperature: 0.45,
      maxTokens: 4096,
    });

    const parsed = nextTripAiResponseSchema.parse(extractJsonObject(raw));
    return parsed.suggestions;
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle> {
    const raw = await this.requestMessage({
      systemPrompt:
        "Você é o editor de roteiros do ViTrip e responde estritamente em JSON válido em português do Brasil. Em gastronomia, informe sempre pratos ou pedidos assinatura concretos em specialty e fatos reais de história, ambiente ou cozinha em whyRecommended, sem categorias genéricas nem clichês de proximidade.",
      userContent: buildGenerateItineraryPrompt(input),
      temperature: 0.3,
      maxTokens: 8192,
    });

    const parsed = generatedItineraryResponseSchema.parse(
      extractJsonObject(raw)
    );

    const allSources = [...(input.wikivoyageSources ?? [])];

    const daysWithSources = parsed.days.map((day) => ({
      ...day,
      sources: filterSourcesForContext(
        allSources,
        [day.title, day.summary, input.destination],
        6
      ),
    }));

    return {
      summary: parsed.summary,
      days: daysWithSources,
      sources: allSources.slice(0, 10),
      usedProvider: "anthropic",
      fallbackFrom: null,
    };
  }
}
