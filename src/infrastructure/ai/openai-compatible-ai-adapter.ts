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

export type OpenAiCompatibleProviderId = "openai" | "groq" | "openrouter";

export const OPENAI_COMPATIBLE_BASE_URLS: Record<
  OpenAiCompatibleProviderId,
  string
> = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

const DEFAULT_TIMEOUT_MS = 42_000;

export interface OpenAiCompatibleAdapterOptions {
  provider: OpenAiCompatibleProviderId;
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    code?: string;
    type?: string;
  };
}

function extractChatText(payload: ChatCompletionResponse): string {
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("\n")
      .trim();
  }
  return "";
}

export class OpenAiCompatibleAiAdapter implements AiProviderPort {
  readonly isMock = false;
  readonly providerId: OpenAiCompatibleProviderId;
  readonly model: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenAiCompatibleAdapterOptions) {
    this.providerId = options.provider;
    this.apiKey = options.apiKey.trim();
    this.model =
      options.model?.trim() || AI_PROVIDER_CATALOG[options.provider].defaultModel;
    this.baseUrl = (
      options.baseUrl ?? OPENAI_COMPATIBLE_BASE_URLS[options.provider]
    ).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getLastExecutionMeta(): AiProviderExecutionMeta {
    return {
      usedProvider: this.providerId,
      usedModel: this.model,
      fallbackFrom: null,
    };
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };
    if (this.providerId === "openrouter") {
      headers["HTTP-Referer"] = "https://vitrip.app";
      headers["X-Title"] = "ViTrip";
    }
    return headers;
  }

  private async requestChatCompletion(params: {
    systemPrompt: string;
    userPrompt: string;
    expectJson: boolean;
    temperature?: number;
    maxTokens?: number;
  }): Promise<string> {
    const runOnce = async (useResponseFormat: boolean): Promise<string> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const body: Record<string, unknown> = {
          model: this.model,
          temperature: params.temperature ?? 0.25,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
        };
        if (params.maxTokens) {
          body.max_tokens = params.maxTokens;
        }
        if (useResponseFormat) {
          body.response_format = { type: "json_object" };
        }

        const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: this.buildHeaders(),
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        const payload = (await res
          .json()
          .catch(() => ({}))) as ChatCompletionResponse;

        if (!res.ok) {
          const detail =
            payload.error?.message ||
            payload.error?.type ||
            `HTTP ${res.status}`;
          throw new AiHttpError({
            message: `${this.providerId} API error (${res.status}): ${detail}`,
            status: res.status,
            provider: this.providerId,
            code: payload.error?.code,
          });
        }

        return extractChatText(payload);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          const timeoutErr = new Error(
            `Tempo esgotado ao aguardar resposta de ${AI_PROVIDER_CATALOG[this.providerId].name}.`
          );
          timeoutErr.name = "TimeoutError";
          throw timeoutErr;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      return await runOnce(params.expectJson);
    } catch (err) {
      // Some third-party models on OpenRouter/Groq reject response_format: json_object with HTTP 400.
      if (
        params.expectJson &&
        err instanceof AiHttpError &&
        err.status === 400 &&
        /response_format|json_object/i.test(err.message)
      ) {
        return runOnce(false);
      }
      throw err;
    }
  }

  async extractTextViaOcrFallback(
    _pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    throw new AiHttpError({
      message: `O provedor ${AI_PROVIDER_CATALOG[this.providerId].name} não suporta leitura direta de PDF escaneado (${fileName}). Configure Google Gemini ou Anthropic como reserva para PDFs sem texto selecionável.`,
      status: 400,
      provider: this.providerId,
      code: "ocr_unsupported",
    });
  }

  async extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData> {
    const raw = await this.requestChatCompletion({
      systemPrompt:
        "Você extrai dados de documentos de viagem para o ViTrip e responde estritamente em JSON válido.",
      userPrompt: buildExtractTripPdfPrompt(text, fileName),
      expectJson: true,
      temperature: 0.1,
    });

    return extractedTripPdfSchema.parse(extractJsonObject(raw));
  }

  async embedText(text: string): Promise<number[]> {
    if (this.providerId !== "openai") {
      return createDeterministicEmbedding(text, EMBEDDING_DIMENSIONS);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/embeddings`, {
        method: "POST",
        headers: this.buildHeaders(),
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: text,
          dimensions: EMBEDDING_DIMENSIONS,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return createDeterministicEmbedding(text, EMBEDDING_DIMENSIONS);
      }

      const payload = (await res.json().catch(() => ({}))) as {
        data?: Array<{ embedding?: number[] }>;
      };
      const vec = payload.data?.[0]?.embedding;
      if (Array.isArray(vec) && vec.length === EMBEDDING_DIMENSIONS) {
        return vec;
      }
      return createDeterministicEmbedding(text, EMBEDDING_DIMENSIONS);
    } catch {
      return createDeterministicEmbedding(text, EMBEDDING_DIMENSIONS);
    } finally {
      clearTimeout(timer);
    }
  }

  async auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    const raw = await this.requestChatCompletion({
      systemPrompt:
        "Você é o auditor de viagens do ViTrip e responde estritamente em JSON válido em português do Brasil.",
      userPrompt: buildAuditItineraryPrompt(context),
      expectJson: true,
      temperature: 0.2,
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
    const answer = await this.requestChatCompletion({
      systemPrompt:
        "Você responde perguntas sobre documentos de viagem usando apenas os trechos fornecidos.",
      userPrompt: buildRagAnswerPrompt(question, chunks),
      expectJson: false,
      temperature: 0.1,
    });

    return (
      answer ||
      "Não foi possível gerar uma resposta a partir dos trechos recuperados."
    );
  }

  async suggestNextTrips(
    input: NextTripPromptInput
  ): Promise<NextTripOption[]> {
    const raw = await this.requestChatCompletion({
      systemPrompt:
        "Você é o curador de destinos do ViTrip e responde estritamente em JSON válido em português do Brasil.",
      userPrompt: buildSuggestNextTripsPrompt(input),
      expectJson: true,
      temperature: 0.45,
    });

    const parsed = nextTripAiResponseSchema.parse(extractJsonObject(raw));
    return parsed.suggestions;
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle> {
    const raw = await this.requestChatCompletion({
      systemPrompt:
        "Você é o editor de roteiros do ViTrip e responde estritamente em JSON válido em português do Brasil.",
      userPrompt: buildGenerateItineraryPrompt(input),
      expectJson: true,
      temperature: 0.3,
    });

    const parsed = generatedItineraryResponseSchema.parse(
      extractJsonObject(raw)
    );

    const allSources = [
      ...(input.wikivoyageSources ?? []),
      ...(input.osmDiningSources ?? []),
    ];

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
      usedProvider: this.providerId,
      fallbackFrom: null,
    };
  }
}
