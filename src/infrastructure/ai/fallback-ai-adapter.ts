import type {
  AiProviderExecutionMeta,
  AiProviderId,
  AiProviderPort,
  AuditAlertDraft,
  AuditContextInput,
  ExtractedTripPdfData,
  GenerateItineraryInput,
  GeneratedItineraryBundle,
  MatchedChunk,
} from "@/domain/ai";
import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";

export interface FallbackProviderEntry {
  provider: AiProviderId;
  model?: string;
  adapter: AiProviderPort;
}

export interface FallbackEvent {
  from: AiProviderId;
  to: AiProviderId;
  reason: string;
}

function extractStatus(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const candidate = err as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  return null;
}

/**
 * Determines whether a primary AI failure should trigger automatic switching
 * to the configured reserve provider (429/quota/rate-limit, timeout, 5xx, network).
 */
export function isFallbackEligibleError(err: unknown): boolean {
  const status = extractStatus(err);
  if (status === 429 || status === 408) return true;
  if (status !== null && status >= 500 && status < 600) return true;

  const name = err instanceof Error ? err.name : "";
  if (name === "AbortError" || name === "TimeoutError") return true;

  const message = err instanceof Error ? err.message : String(err ?? "");
  const lower = message.toLowerCase();

  // Never silently hide authentication failures on primary key
  if (status === 401 || status === 403) return false;

  return (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("rate_limit") ||
    lower.includes("too many requests") ||
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("etimedout") ||
    lower.includes("deadline_exceeded") ||
    lower.includes("aborted") ||
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("504") ||
    lower.includes("500") ||
    lower.includes("overloaded") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("fetch failed") ||
    lower.includes("econnreset")
  );
}

function summarizeErrorReason(err: unknown): string {
  const status = extractStatus(err);
  if (status === 429) return "rate_limit_429";
  if (status === 503) return "service_unavailable_503";
  if (status !== null && status >= 500) return `server_error_${status}`;
  if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) {
    return "timeout";
  }
  const message = err instanceof Error ? err.message : String(err ?? "");
  if (/429|quota|rate.?limit|resource_exhausted/i.test(message)) {
    return "quota_or_rate_limit";
  }
  if (/timeout|timed out|aborted|deadline/i.test(message)) {
    return "timeout";
  }
  if (/503|overloaded|unavailable/i.test(message)) {
    return "service_unavailable";
  }
  return "transient_error";
}

export class FallbackAiAdapter implements AiProviderPort {
  readonly isMock: boolean;
  readonly providerId: AiProviderId;
  readonly model?: string;

  private lastMeta: AiProviderExecutionMeta;

  constructor(
    private readonly primary: FallbackProviderEntry,
    private readonly reserve?: FallbackProviderEntry | null,
    private readonly onFallback?: (event: FallbackEvent) => void
  ) {
    this.isMock = primary.adapter.isMock;
    this.providerId = primary.provider;
    this.model = primary.model ?? primary.adapter.model;
    this.lastMeta = {
      usedProvider: primary.provider,
      usedModel: this.model,
      fallbackFrom: null,
      fallbackReason: null,
    };
  }

  get usedProvider(): AiProviderId | "mock" {
    return this.lastMeta.usedProvider;
  }

  get fallbackFrom(): AiProviderId | null {
    return this.lastMeta.fallbackFrom;
  }

  getLastExecutionMeta(): AiProviderExecutionMeta {
    return { ...this.lastMeta };
  }

  private async runWithFallback<T>(
    invoke: (adapter: AiProviderPort) => Promise<T>
  ): Promise<T> {
    try {
      const result = await invoke(this.primary.adapter);
      this.lastMeta = {
        usedProvider: this.primary.provider,
        usedModel: this.primary.model ?? this.primary.adapter.model,
        fallbackFrom: null,
        fallbackReason: null,
      };
      return result;
    } catch (primaryErr) {
      if (!this.reserve || !isFallbackEligibleError(primaryErr)) {
        throw primaryErr;
      }

      const reason = summarizeErrorReason(primaryErr);
      console.warn(
        `[ViTrip AI Fallback] Primary "${this.primary.provider}" failed (${reason}); switching to reserve "${this.reserve.provider}".`
      );
      this.onFallback?.({
        from: this.primary.provider,
        to: this.reserve.provider,
        reason,
      });

      const result = await invoke(this.reserve.adapter);
      this.lastMeta = {
        usedProvider: this.reserve.provider,
        usedModel: this.reserve.model ?? this.reserve.adapter.model,
        fallbackFrom: this.primary.provider,
        fallbackReason: reason,
      };
      return result;
    }
  }

  extractTextViaOcrFallback(
    pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    return this.runWithFallback((adapter) =>
      adapter.extractTextViaOcrFallback(pdfBuffer, fileName)
    );
  }

  extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData> {
    return this.runWithFallback((adapter) =>
      adapter.extractTripDetailsFromPdfText(text, fileName)
    );
  }

  embedText(text: string): Promise<number[]> {
    return this.runWithFallback((adapter) => adapter.embedText(text));
  }

  auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    return this.runWithFallback((adapter) => adapter.auditItinerary(context));
  }

  answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string> {
    return this.runWithFallback((adapter) =>
      adapter.answerRagQuestion(question, chunks)
    );
  }

  suggestNextTrips(input: NextTripPromptInput): Promise<NextTripOption[]> {
    return this.runWithFallback((adapter) => adapter.suggestNextTrips(input));
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle> {
    const bundle = await this.runWithFallback((adapter) =>
      adapter.generateItinerary(input)
    );
    return {
      ...bundle,
      usedProvider: this.lastMeta.usedProvider,
      fallbackFrom: this.lastMeta.fallbackFrom,
    };
  }
}
