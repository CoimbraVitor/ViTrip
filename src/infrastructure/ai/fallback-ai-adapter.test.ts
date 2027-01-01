import test from "node:test";
import assert from "node:assert/strict";
import type {
  AiProviderPort,
  AuditAlertDraft,
  GeneratedItineraryBundle,
  StoredAiProviderConfig,
  UserSettingsRepositoryPort,
} from "@/domain/ai";
import { encryptSecret } from "@/infrastructure/security/crypto";
import { AiHttpError } from "./ai-prompt-helpers";
import { FallbackAiAdapter, isFallbackEligibleError } from "./fallback-ai-adapter";
import { resolveAiProviderForUser } from "./resolve-ai-config";

function createStubAdapter(
  overrides: Partial<AiProviderPort> = {}
): AiProviderPort {
  return {
    isMock: false,
    async extractTextViaOcrFallback() {
      return "ocr text";
    },
    async extractTripDetailsFromPdfText() {
      return {
        title: "Lisboa",
        destination: "Lisboa",
        country: "Portugal",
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
        detectedDocType: "other",
      };
    },
    async embedText() {
      return new Array(768).fill(0);
    },
    async auditItinerary(): Promise<AuditAlertDraft[]> {
      return [
        {
          category: "logistics",
          severity: "info",
          title: "Alerta padrao",
          description: "Descricao valida do alerta.",
          recommendation: "Recomendacao pratica.",
          sources: [],
        },
      ];
    },
    async answerRagQuestion() {
      return "Resposta padrao";
    },
    async suggestNextTrips() {
      return [];
    },
    async generateItinerary(): Promise<GeneratedItineraryBundle> {
      return {
        summary: {
          aboutDestination: "Sobre Lisboa",
          whatYouWillDo: "Passeios pelo centro",
          whyDoIt: "Cultura e historia",
        },
        days: [],
      };
    },
    ...overrides,
  };
}

test("FallbackAiAdapter switches to reserve on 429 and records usedProvider and fallbackFrom", async () => {
  let primaryCalls = 0;
  let reserveCalls = 0;
  const events: Array<{ from: string; to: string; reason: string }> = [];

  const primary = createStubAdapter({
    async answerRagQuestion() {
      primaryCalls += 1;
      throw new AiHttpError({
        message: "429 RESOURCE_EXHAUSTED quota exceeded",
        status: 429,
        provider: "gemini",
      });
    },
  });

  const reserve = createStubAdapter({
    async answerRagQuestion() {
      reserveCalls += 1;
      return "Resposta entregue pelo OpenAI reserva.";
    },
  });

  const fallback = new FallbackAiAdapter(
    { provider: "gemini", model: "gemini-3.5-flash-lite", adapter: primary },
    { provider: "openai", model: "gpt-4.1-mini", adapter: reserve },
    (evt) => events.push(evt)
  );

  const answer = await fallback.answerRagQuestion("Qual a franquia?", []);

  assert.equal(answer, "Resposta entregue pelo OpenAI reserva.");
  assert.equal(primaryCalls, 1);
  assert.equal(reserveCalls, 1);
  assert.equal(fallback.usedProvider, "openai");
  assert.equal(fallback.fallbackFrom, "gemini");
  assert.deepEqual(fallback.getLastExecutionMeta(), {
    usedProvider: "openai",
    usedModel: "gpt-4.1-mini",
    fallbackFrom: "gemini",
    fallbackReason: "rate_limit_429",
  });
  assert.equal(events.length, 1);
  assert.equal(events[0]?.from, "gemini");
  assert.equal(events[0]?.to, "openai");
});

test("FallbackAiAdapter switches to reserve on 503 and propagates metadata on generateItinerary", async () => {
  const primary = createStubAdapter({
    async generateItinerary() {
      throw new AiHttpError({
        message: "503 Service Unavailable",
        status: 503,
        provider: "openai",
      });
    },
  });

  const reserve = createStubAdapter({
    async generateItinerary() {
      return {
        summary: {
          aboutDestination: "Montevideu",
          whatYouWillDo: "Centro e Rambla",
          whyDoIt: "Ritmo tranquilo",
        },
        days: [],
      };
    },
  });

  const fallback = new FallbackAiAdapter(
    { provider: "openai", model: "gpt-4.1-mini", adapter: primary },
    { provider: "groq", model: "llama-3.3-70b-versatile", adapter: reserve }
  );

  const bundle = await fallback.generateItinerary({
    tripTitle: "Uruguai",
    destination: "Montevideu",
    country: "Uruguai",
    startDate: "2026-10-01",
    endDate: "2026-10-03",
    targetDayNumbers: [1],
    selectedHotel: null,
    travelers: [],
    agencyItineraryExcerpt: null,
  });

  assert.equal(bundle.usedProvider, "groq");
  assert.equal(bundle.fallbackFrom, "openai");
  assert.equal(fallback.usedProvider, "groq");
  assert.equal(fallback.fallbackFrom, "openai");
  assert.equal(fallback.getLastExecutionMeta().fallbackReason, "service_unavailable_503");
});

test("FallbackAiAdapter switches to reserve on timeout errors (AbortError / TimeoutError)", async () => {
  const primary = createStubAdapter({
    async auditItinerary() {
      const err = new Error("The operation was aborted due to timeout");
      err.name = "TimeoutError";
      throw err;
    },
  });

  const reserve = createStubAdapter({
    async auditItinerary() {
      return [
        {
          category: "seasonal",
          severity: "warning",
          title: "Chuva prevista",
          description: "Previsao de chuva no segundo dia.",
          recommendation: "Prefira museus pela manha.",
          sources: [],
        },
      ];
    },
  });

  const fallback = new FallbackAiAdapter(
    { provider: "gemini", model: "gemini-3.5-flash-lite", adapter: primary },
    { provider: "anthropic", model: "claude-sonnet-4-20250514", adapter: reserve }
  );

  const alerts = await fallback.auditItinerary({
    tripTitle: "Porto",
    destination: "Porto",
    country: "Portugal",
    startDate: "2026-11-01",
    endDate: "2026-11-03",
    travelers: [],
    itinerarySummary: "Dia 1 centro",
    agencyItineraryExcerpt: null,
  });

  assert.equal(alerts.length, 1);
  assert.equal(fallback.usedProvider, "anthropic");
  assert.equal(fallback.fallbackFrom, "gemini");
  assert.equal(fallback.getLastExecutionMeta().fallbackReason, "timeout");
});

test("FallbackAiAdapter does not invoke reserve on primary success or on 401 invalid key", async () => {
  let reserveCalls = 0;

  const happyPrimary = createStubAdapter({
    async answerRagQuestion() {
      return "OK pelo principal";
    },
  });
  const reserve = createStubAdapter({
    async answerRagQuestion() {
      reserveCalls += 1;
      return "Reserva";
    },
  });

  const happyFallback = new FallbackAiAdapter(
    { provider: "gemini", model: "gemini-3.5-flash-lite", adapter: happyPrimary },
    { provider: "openai", model: "gpt-4.1-mini", adapter: reserve }
  );

  const okAnswer = await happyFallback.answerRagQuestion("Horario?", []);
  assert.equal(okAnswer, "OK pelo principal");
  assert.equal(reserveCalls, 0);
  assert.equal(happyFallback.usedProvider, "gemini");
  assert.equal(happyFallback.fallbackFrom, null);

  const authErrorPrimary = createStubAdapter({
    async answerRagQuestion() {
      throw new AiHttpError({
        message: "401 Unauthorized invalid api key",
        status: 401,
        provider: "openai",
      });
    },
  });

  const authFallback = new FallbackAiAdapter(
    { provider: "openai", model: "gpt-4.1-mini", adapter: authErrorPrimary },
    { provider: "groq", model: "llama-3.3-70b-versatile", adapter: reserve }
  );

  await assert.rejects(
    () => authFallback.answerRagQuestion("Horario?", []),
    (err: unknown) => err instanceof AiHttpError && err.status === 401
  );
  assert.equal(reserveCalls, 0);
  assert.equal(isFallbackEligibleError(new AiHttpError({ message: "401", status: 401, provider: "openai" })), false);
  assert.equal(isFallbackEligibleError(new AiHttpError({ message: "502", status: 502, provider: "openai" })), true);
});

test("resolveAiProviderForUser resolves primary + reserve FallbackAiAdapter from user_ai_providers", async () => {
  const secret = "test-master-secret-32-chars-minimum-ok";
  const providers: StoredAiProviderConfig[] = [
    {
      provider: "openai",
      model: "gpt-4.1-mini",
      encryptedApiKey: encryptSecret("sk-proj-example-primary-1234567890", secret),
      keyLast4: "7890",
      priority: 1,
      enabled: true,
    },
    {
      provider: "groq",
      model: "llama-3.3-70b-versatile",
      encryptedApiKey: encryptSecret("gsk_example_reserve_0987654321", secret),
      keyLast4: "4321",
      priority: 2,
      enabled: true,
    },
  ];

  const repo: UserSettingsRepositoryPort = {
    async getEncryptedKey() {
      return { encryptedKey: null, keyLast4: null };
    },
    async saveEncryptedKey() {},
    async clearEncryptedKey() {},
    async listAiProviders() {
      return { providers, tableAvailable: true };
    },
  };

  const adapter = await resolveAiProviderForUser(repo, "u-1", "traveler@example.com", {
    MOCK_AI: "false",
    APP_ENCRYPTION_KEY: secret,
  });

  assert.equal(adapter instanceof FallbackAiAdapter, true);
  assert.equal(adapter.providerId, "openai");
  assert.equal(adapter.model, "gpt-4.1-mini");
});
