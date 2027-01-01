import test from "node:test";
import assert from "node:assert/strict";
import { AiHttpError } from "./ai-prompt-helpers";
import { AnthropicAiAdapter } from "./anthropic-ai-adapter";
import {
  OPENAI_COMPATIBLE_BASE_URLS,
  OpenAiCompatibleAiAdapter,
} from "./openai-compatible-ai-adapter";

test("OpenAiCompatibleAiAdapter sends OpenAI payload with Authorization and json_object format", async () => {
  let capturedUrl = "";
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: Record<string, unknown> = {};

  const mockFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                alerts: [
                  {
                    category: "seasonal",
                    severity: "warning",
                    title: "Chuva prevista no Dia 2",
                    description:
                      "Chuva forte prevista durante a tarde na regiao central.",
                    recommendation:
                      "Reserve museus e mercados cobertos para o periodo da tarde.",
                    sources: [],
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const adapter = new OpenAiCompatibleAiAdapter({
    provider: "openai",
    apiKey: "sk-proj-test-key-1234567890",
    model: "gpt-4.1-mini",
    fetchImpl: mockFetch,
  });

  const alerts = await adapter.auditItinerary({
    tripTitle: "Lisboa 2026",
    destination: "Lisboa",
    country: "Portugal",
    startDate: "2026-09-10",
    endDate: "2026-09-14",
    travelers: [],
    itinerarySummary: "Dia 1 Baixa",
    agencyItineraryExcerpt: null,
  });

  assert.equal(capturedUrl, `${OPENAI_COMPATIBLE_BASE_URLS.openai}/chat/completions`);
  assert.equal(
    capturedHeaders.Authorization,
    "Bearer sk-proj-test-key-1234567890"
  );
  assert.equal(capturedBody.model, "gpt-4.1-mini");
  assert.deepEqual(capturedBody.response_format, { type: "json_object" });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0]?.category, "seasonal");
  assert.equal(alerts[0]?.title, "Chuva prevista no Dia 2");
});

test("OpenAiCompatibleAiAdapter sends OpenRouter attribution headers and Groq base URL", async () => {
  let openRouterHeaders: Record<string, string> = {};
  let openRouterUrl = "";

  const openRouterAdapter = new OpenAiCompatibleAiAdapter({
    provider: "openrouter",
    apiKey: "sk-or-v1-test-key-1234567890",
    model: "openai/gpt-4.1-mini",
    fetchImpl: async (input, init) => {
      openRouterUrl = String(input);
      openRouterHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "Franquia de 23 kg conforme o documento voucher.pdf.",
              },
            },
          ],
        }),
        { status: 200 }
      );
    },
  });

  const answer = await openRouterAdapter.answerRagQuestion("Qual a bagagem?", [
    {
      id: "c1",
      documentId: "d1",
      fileName: "voucher.pdf",
      docType: "voucher",
      chunkIndex: 0,
      content: "Bagagem despachada de 23 kg inclusa.",
      similarity: 0.9,
    },
  ]);

  assert.equal(
    openRouterUrl,
    `${OPENAI_COMPATIBLE_BASE_URLS.openrouter}/chat/completions`
  );
  assert.equal(openRouterHeaders["HTTP-Referer"], "https://vitrip.app");
  assert.equal(openRouterHeaders["X-Title"], "ViTrip");
  assert.match(answer, /23 kg/);

  let groqUrl = "";
  const groqAdapter = new OpenAiCompatibleAiAdapter({
    provider: "groq",
    apiKey: "gsk_test_key_1234567890",
    fetchImpl: async (input) => {
      groqUrl = String(input);
      return new Response(
        JSON.stringify({
          error: { message: "Rate limit exceeded", type: "rate_limit_error" },
        }),
        { status: 429 }
      );
    },
  });

  await assert.rejects(
    () => groqAdapter.answerRagQuestion("Teste", []),
    (err: unknown) =>
      err instanceof AiHttpError &&
      err.status === 429 &&
      err.provider === "groq"
  );
  assert.equal(groqUrl, `${OPENAI_COMPATIBLE_BASE_URLS.groq}/chat/completions`);
});

test("OpenAiCompatibleAiAdapter raises TimeoutError when request aborts past timeoutMs", async () => {
  const adapter = new OpenAiCompatibleAiAdapter({
    provider: "openai",
    apiKey: "sk-proj-timeout-test-1234567890",
    timeoutMs: 20,
    fetchImpl: async (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      }),
  });

  await assert.rejects(
    () => adapter.answerRagQuestion("Pergunta lenta", []),
    (err: unknown) => err instanceof Error && err.name === "TimeoutError"
  );
});

test("AnthropicAiAdapter sends Messages API headers and parses structured JSON response", async () => {
  let capturedUrl = "";
  let capturedHeaders: Record<string, string> = {};

  const adapter = new AnthropicAiAdapter({
    apiKey: "sk-ant-test-key-1234567890",
    model: "claude-sonnet-4-20250514",
    fetchImpl: async (input, init) => {
      capturedUrl = String(input);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          content: [
            {
              type: "text",
              text: "```json\n" +
                JSON.stringify({
                  title: "Porto 2026",
                  destination: "Porto",
                  country: "Portugal",
                  startDate: "2026-10-10",
                  endDate: "2026-10-14",
                  insuranceProvider: null,
                  insurancePolicyNumber: null,
                  insurancePhone: null,
                  agencyName: null,
                  agencyContact: null,
                  agencyPhone: null,
                  notes: "Check-in 15h",
                  detectedDocType: "voucher",
                  hotels: [
                    {
                      hotelName: "Hotel Ribeira",
                      city: "Porto",
                      address: "Cais da Ribeira, 10",
                      checkIn: "2026-10-10",
                      checkOut: "2026-10-14",
                      priceTotal: 540,
                      currency: "EUR",
                      mealPlan: "Cafe da manha",
                      notes: "",
                    },
                  ],
                  flights: [],
                }) +
                "\n```",
            },
          ],
        }),
        { status: 200 }
      );
    },
  });

  const extracted = await adapter.extractTripDetailsFromPdfText(
    "Voucher Hotel Ribeira Porto 10/10/2026 a 14/10/2026",
    "voucher-porto.pdf"
  );

  assert.equal(capturedUrl, "https://api.anthropic.com/v1/messages");
  assert.equal(capturedHeaders["x-api-key"], "sk-ant-test-key-1234567890");
  assert.equal(capturedHeaders["anthropic-version"], "2023-06-01");
  assert.equal(extracted.destination, "Porto");
  assert.equal(extracted.hotels.length, 1);
  assert.equal(extracted.hotels[0]?.hotelName, "Hotel Ribeira");
});
