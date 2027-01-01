import { GoogleGenAI, Type } from "@google/genai";
import {
  EMBEDDING_DIMENSIONS,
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
import {
  extractGroundingSources,
  filterSourcesForContext,
} from "@/domain/itinerary-guardrails";
import { formatDaySchedulesForPrompt } from "@/domain/itinerary-calendar";
import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
import { BUDGET_LABELS } from "@/domain/next-trip";
import {
  DINING_CURATION_PROMPT_RULES,
  DINING_RESEARCH_PROMPT_RULE,
  formatClassicsForPrompt,
  formatInterestPlacesForPrompt,
} from "./ai-prompt-helpers";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
] as const;
const GROUNDING_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
] as const;
const DEFAULT_TIMEOUT_MS = 42_000;
const GROUNDING_TIMEOUT_MS = 10_000;
const ITINERARY_GROUNDING_TIMEOUT_MS = 16_000;
const ITINERARY_THINKING_BUDGET = 1024;

function isRetryableModelError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: unknown; message?: unknown };
  const msg = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return (
    e.status === 404 ||
    e.status === 503 ||
    msg.includes("not_found") ||
    msg.includes("is no longer available") ||
    msg.includes("is not found for api version") ||
    msg.includes("not supported for generatecontent") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded")
  );
}

function sanitizeModelName(raw: string | undefined): string {
  const cleaned = (raw ?? "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .trim()
    .replace(/^models\//i, "");
  return cleaned || DEFAULT_MODEL;
}

function extractJsonObject(raw: string | undefined): unknown {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    throw new Error("A IA retornou uma resposta vazia.");
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Resposta da IA não retornou JSON estruturado válido.");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

export class GeminiAiAdapter implements AiProviderPort {
  readonly isMock = false;
  private readonly ai: GoogleGenAI;
  readonly model: string;

  constructor(
    apiKey: string,
    model: string = process.env.GEMINI_MODEL || DEFAULT_MODEL
  ) {
    this.ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    this.model = sanitizeModelName(model);
  }

  private get fastJsonThinkingConfig(): Record<string, never> {
    return {};
  }

  private async withTimeout<T>(
    run: (signal: AbortSignal) => Promise<T>,
    timeoutMs = DEFAULT_TIMEOUT_MS
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await run(controller.signal);
    } finally {
      clearTimeout(timer);
    }
  }

  private getModelCandidates(): string[] {
    const list: string[] = [this.model];
    for (const fb of FALLBACK_MODELS) {
      if (!list.includes(fb)) list.push(fb);
    }
    return list;
  }

  private async generateContentWithFallback(
    params: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    options: { allowThinking?: boolean; thinkingBudget?: number } = {}
  ) {
    const candidates = this.getModelCandidates();
    let lastErr: unknown = null;

    for (let i = 0; i < candidates.length; i += 1) {
      const candidate = candidates[i];
      const thinkingOverride = options.allowThinking
        ? typeof options.thinkingBudget === "number" &&
          /^gemini-(?:2\.5|3)/i.test(candidate)
          ? { thinkingConfig: { thinkingBudget: options.thinkingBudget } }
          : {}
        : /^gemini-2\.5-flash/i.test(candidate)
          ? { thinkingConfig: { thinkingBudget: 0 } }
          : {};
      try {
        return await this.withTimeout(
          (abortSignal) =>
            this.ai.models.generateContent({
              ...params,
              model: candidate,
              config: {
                ...params.config,
                ...thinkingOverride,
                abortSignal,
              },
            }),
          timeoutMs
        );
      } catch (err) {
        lastErr = err;
        if (isRetryableModelError(err) && i < candidates.length - 1) {
          console.warn(
            `[ViTrip AI] Model "${candidate}" unavailable/busy; falling back to "${candidates[i + 1]}".`
          );
          continue;
        }
        throw err;
      }
    }

    throw lastErr;
  }

  private async runGroundedResearch(
    prompt: string,
    timeoutMs = GROUNDING_TIMEOUT_MS
  ): Promise<{
    notes: string;
    sources: Array<{ title: string; url: string }>;
    degraded: boolean;
    degradedReason?: string;
  }> {
    const candidates = Array.from(new Set([this.model, ...GROUNDING_MODELS]));

    for (const candidate of candidates) {
      try {
        const res = await this.withTimeout(
          (abortSignal) =>
            this.ai.models.generateContent({
              model: candidate,
              contents: prompt,
              config: {
                tools: [{ googleSearch: {} }],
                temperature: 0.25,
                abortSignal,
              },
            }),
          timeoutMs
        );

        const notes = res.text?.trim() ?? "";
        const groundingMeta = (
          res as unknown as {
            candidates?: Array<{ groundingMetadata?: unknown }>;
          }
        ).candidates?.[0]?.groundingMetadata;
        const sources = extractGroundingSources(groundingMeta, 14);

        if (notes.length >= 100) {
          return {
            notes: notes.slice(0, 8000),
            sources,
            degraded: sources.length === 0,
            degradedReason:
              sources.length === 0
                ? "A busca web não retornou links verificados para esta consulta; revise os locais sugeridos."
                : undefined,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "unknown";
        console.warn(
          `[ViTrip AI Grounding] Model "${candidate}" grounding unavailable: ${msg}`
        );
        // Free-tier keys return 429 RESOURCE_EXHAUSTED for Google Search grounding across models;
        // stop immediately instead of burning extra requests and latency.
        if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
          break;
        }
      }
    }

    return {
      notes: "",
      sources: [],
      degraded: true,
      degradedReason:
        "A busca web em tempo real estava indisponível neste momento; usamos o guia base e a IA — revise os locais antes de ir.",
    };
  }

  async extractTextViaOcrFallback(
    pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    const base64 = Buffer.from(pdfBuffer).toString("base64");
    const response = await this.generateContentWithFallback({
      contents: [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64,
          },
        },
        `Extraia fielmente todo o texto legível do documento "${fileName}" preservando parágrafos, horários, franquia de bagagem, endereços, apólices e valores. Não invente dados.`,
      ],
      config: {
        ...this.fastJsonThinkingConfig,
      },
    });
    return response.text?.trim() ?? "";
  }

  async extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData> {
    const trimmedExcerpt = text.slice(0, 18_000);
    const prompt = [
      "Você é o extrator estruturado de documentos de viagem do aplicativo ViTrip.",
      `Analise o conteúdo do PDF "${fileName}" e extraia APENAS informações presentes no texto (nunca invente dados ausentes; use null ou lista vazia quando não constar).`,
      "",
      "Regras de extração:",
      "- title: título curto e amigável em português para a viagem (ex.: 'Lisboa & Sintra 2026').",
      "- destination: cidade ou região principal (ex.: 'Lisboa').",
      "- country: nome do país em português (ex.: 'Portugal', 'Itália', 'Estados Unidos').",
      "- startDate e endDate: formato ISO YYYY-MM-DD (use null se não houver data clara).",
      "- hotels: inclua 1 hotel (voucher) ou vários hotéis (se for cotação de agência com opções, inclusive em múltiplas cidades). Extraia hotelName, city (cidade do hotel — essencial quando houver mais de uma cidade, ex.: 'Montevidéu', 'Punta del Este'), address, checkIn/checkOut (YYYY-MM-DD), preço total numérico, moeda (ISO 3 letras como BRL/EUR/USD), regime (mealPlan) e observações curtas.",
      "- flights: extraia trechos com direction ('outbound' para ida, 'return' para volta, 'connection' para conexão), companhia aérea, número do voo, aeroportos (código IATA se houver), horários de saída/chegada, franquia de bagagem e localizador.",
      "- Seguro e agência: extraia seguradora, número da apólice, telefone, nome/contato/telefone da agência quando presentes.",
      "- notes: resumo curto e objetivo de observações úteis (máximo 400 caracteres; políticas de cancelamento, horários de embarque, dicas do voucher).",
      "- Extraia no máximo 6 hotéis e 8 voos; use códigos IATA de 3 letras nos aeroportos (ex.: GRU, LIS) quando identificados.",
      "- detectedDocType: classifique como itinerary_pdf, quote_pdf, voucher, insurance ou other.",
      "",
      "TEXTO DO PDF:",
      trimmedExcerpt,
    ].join("\n");

    const response = await this.generateContentWithFallback({
      contents: prompt,
      config: {
        ...this.fastJsonThinkingConfig,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, nullable: true },
              destination: { type: Type.STRING, nullable: true },
              country: { type: Type.STRING, nullable: true },
              startDate: { type: Type.STRING, nullable: true },
              endDate: { type: Type.STRING, nullable: true },
              insuranceProvider: { type: Type.STRING, nullable: true },
              insurancePolicyNumber: { type: Type.STRING, nullable: true },
              insurancePhone: { type: Type.STRING, nullable: true },
              agencyName: { type: Type.STRING, nullable: true },
              agencyContact: { type: Type.STRING, nullable: true },
              agencyPhone: { type: Type.STRING, nullable: true },
              notes: { type: Type.STRING, nullable: true },
              detectedDocType: {
                type: Type.STRING,
                enum: [
                  "itinerary_pdf",
                  "quote_pdf",
                  "voucher",
                  "insurance",
                  "other",
                ],
              },
              hotels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    hotelName: { type: Type.STRING },
                    city: { type: Type.STRING },
                    address: { type: Type.STRING },
                    checkIn: { type: Type.STRING, nullable: true },
                    checkOut: { type: Type.STRING, nullable: true },
                    priceTotal: { type: Type.NUMBER, nullable: true },
                    currency: { type: Type.STRING },
                    mealPlan: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: ["hotelName"],
                },
              },
              flights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    direction: {
                      type: Type.STRING,
                      enum: ["outbound", "return", "connection"],
                    },
                    airline: { type: Type.STRING },
                    flightNumber: { type: Type.STRING },
                    departureAirport: { type: Type.STRING },
                    arrivalAirport: { type: Type.STRING },
                    departureAt: { type: Type.STRING },
                    arrivalAt: { type: Type.STRING },
                    baggageAllowance: { type: Type.STRING },
                    bookingReference: { type: Type.STRING },
                  },
                  required: [
                    "direction",
                    "airline",
                    "flightNumber",
                    "departureAirport",
                    "arrivalAirport",
                  ],
                },
              },
            },
            required: ["hotels", "flights", "detectedDocType"],
          },
          temperature: 0.1,
        },
      });

    return extractedTripPdfSchema.parse(extractJsonObject(response.text));
  }

  async embedText(text: string): Promise<number[]> {
    const models = [
      "gemini-embedding-001",
      "gemini-embedding-2",
      "gemini-embedding-2-preview",
    ];
    let lastError: unknown = null;

    for (const embeddingModel of models) {
      try {
        const res = await this.withTimeout(
          (abortSignal) =>
            this.ai.models.embedContent({
              model: embeddingModel,
              contents: text,
              config: {
                outputDimensionality: EMBEDDING_DIMENSIONS,
                abortSignal,
              },
            }),
          25_000
        );
        const values = res.embeddings?.[0]?.values;
        if (values && values.length === EMBEDDING_DIMENSIONS) {
          return values;
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error("Falha ao gerar embedding no Gemini.");
  }

  async auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    const travelersText =
      context.travelers.length > 0
        ? context.travelers
            .map(
              (t) =>
                `- ${t.name} (${t.age} anos) | Mobilidade: ${t.mobilityLevel} (${t.mobilityNotes}) | Interesses: ${t.professionInterests} | Alimentação: ${t.dietaryPreferences}`
            )
            .join("\n")
        : "- Nenhum perfil específico vinculado ainda.";

    const agencySection = context.agencyItineraryExcerpt
      ? `PDF DA AGÊNCIA (PESO PRIMÁRIO — priorize estes passeios e restrições):\n${context.agencyItineraryExcerpt}`
      : "Nenhum PDF da agência anexado — você tem liberdade total para auditar e sugerir melhorias.";

    const weatherSection = context.weatherForecast
      ? `PREVISÃO DO TEMPO (${context.weatherForecast.source}):\n${context.weatherForecast.summaryText}`
      : "Avalie o clima típico da estação nas datas da viagem.";

    const hotelAuditLine = context.hasSelectedHotel
      ? `Hospedagem definida: ${context.selectedHotelName || "Hotel selecionado"}.`
      : "Hospedagem: NENHUM hotel cadastrado ainda. Não invente nem mencione nenhum hotel fictício; avalie deslocamentos considerando as regiões centrais do destino.";

    const research = await this.runGroundedResearch(
      [
        `Pesquise na web informações REAIS e atualizadas de viagem para ${context.destination} (${context.country}) entre ${context.startDate} e ${context.endDate}.`,
        "Traga fatos verificados sobre:",
        "1) Segurança: bairros/áreas com atenção redobrada, golpes comuns e cuidados com transporte.",
        "2) Logística: feriados locais nas datas, dias de fechamento de museus/atrações principais, necessidade de reserva antecipada e moeda/transporte.",
        "Responda em tópicos curtos em português citando apenas informações reais encontradas.",
      ].join("\n"),
      14_000
    );

    const prompt = [
      "Você é a IA Revalidadora de Roteiros do aplicativo ViTrip.",
      `Viagem: ${context.tripTitle} — Destino: ${context.destination} (${context.country})`,
      `Datas: ${context.startDate} até ${context.endDate}`,
      hotelAuditLine,
      `Viajantes (Personas):\n${travelersText}`,
      `Roteiro atual:\n${context.itinerarySummary || "Ainda em planejamento."}`,
      agencySection,
      weatherSection,
      research.notes ? `PESQUISA WEB REAL:\n${research.notes}` : "",
      "",
      "Gere alertas objetivos cobrindo obrigatoriamente os 3 PILARES:",
      "1) CLIMA (category='seasonal'): analise chuva forte, frio extremo ou calor excessivo nos dias de passeio ao ar livre. Sugira trocas concretas de dias ou alternativas cobertas.",
      "2) SEGURANÇA (category='event'): bairros/áreas que exigem atenção redobrada, horários a evitar, golpes turísticos comuns e cuidados com transporte.",
      "3) LOGÍSTICA E CRÍTICOS (category='logistics' ou 'mobility'): feriados locais nas datas, museus fechados em dias específicos (ex.: segunda-feira), reservas antecipadas, vacinas/moeda/dress code e aderência às personas.",
      "",
      "Responda em português do Brasil claro e prático, sempre com recomendação acionável.",
    ]
      .filter(Boolean)
      .join("\n");

    const response = await this.generateContentWithFallback({
      contents: prompt,
      config: {
        ...this.fastJsonThinkingConfig,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            alerts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      enum: [
                        "seasonal",
                        "event",
                        "mobility",
                        "persona",
                        "logistics",
                      ],
                    },
                    severity: {
                      type: Type.STRING,
                      enum: ["info", "warning", "critical"],
                    },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                  },
                  required: [
                    "category",
                    "severity",
                    "title",
                    "description",
                    "recommendation",
                  ],
                },
              },
            },
            required: ["alerts"],
          },
          temperature: 0.2,
        },
      });

    const parsed = auditAlertsResponseSchema.parse(
      extractJsonObject(response.text)
    );
    const weatherSource =
      context.weatherForecast?.source === "open_meteo"
        ? [{ title: "Open-Meteo (Previsão real)", url: "https://open-meteo.com/" }]
        : [];
    const groundedSources = research.sources.slice(0, 4);

    return parsed.alerts.map((alert) => ({
      ...alert,
      sources:
        alert.sources.length > 0
          ? alert.sources.filter((s) => /^https?:\/\//i.test(s.url))
          : alert.category === "seasonal"
            ? weatherSource
            : groundedSources,
    }));
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle> {
    const travelersText =
      input.travelers.length > 0
        ? input.travelers
            .map(
              (t) =>
                `- ${t.name} (${t.age} anos) | Mobilidade: ${t.mobilityLevel} (${t.mobilityNotes}) | Interesses: ${t.professionInterests} | Alimentação: ${t.dietaryPreferences}`
            )
            .join("\n")
        : "- Viajantes sem restrições específicas informadas.";

    const hotelLine =
      input.selectedHotels && input.selectedHotels.length > 0
        ? [
            "Hotéis selecionados por cidade/estadia (use o hotel correspondente à cidade e datas de cada dia como referência de deslocamento):",
            ...input.selectedHotels.map(
              (h) =>
                `- ${h.city ? `[${h.city}] ` : ""}${h.name} (${h.address || "endereço não informado"})${h.checkIn || h.checkOut ? ` | ${h.checkIn ?? "?"} a ${h.checkOut ?? "?"}` : ""} — coords: ${h.latitude ?? "n/d"}, ${h.longitude ?? "n/d"}`
            ),
          ].join("\n")
        : input.selectedHotel
          ? `Hotel base cadastrado: ${input.selectedHotel.name} (${input.selectedHotel.address || "endereço não informado"}) — coords: ${input.selectedHotel.latitude ?? "n/d"}, ${input.selectedHotel.longitude ?? "n/d"}`
          : `Hospedagem: NENHUM hotel cadastrado ainda. NÃO invente, assuma ou mencione nenhum hotel fictício; organize os dias a partir das regiões centrais e bairros principais de ${input.destination}.`;

    const lockedSection =
      input.lockedDayAttractions && input.lockedDayAttractions.length > 0
        ? [
            "ATRAÇÕES JÁ CONCLUÍDAS OU MANUAIS QUE SERÃO MANTIDAS (NÃO repita nem conflite horários com estas):",
            ...input.lockedDayAttractions.map(
              (a) => `- Dia ${a.dayNumber}: ${a.name} (${a.bestTimeToVisit || "horário já definido"})`
            ),
          ].join("\n")
        : "";

    const otherDaysSection =
      input.otherDaysAttractionNames && input.otherDaysAttractionNames.length > 0
        ? `ATRAÇÕES JÁ PRESENTES EM OUTROS DIAS DA VIAGEM (PROIBIDO REPETIR): ${input.otherDaysAttractionNames.join(", ")}.`
        : "";

    const scheduleBlock = input.daySchedules?.length
      ? formatDaySchedulesForPrompt(input.daySchedules)
      : "";
    const classicsBlock = formatClassicsForPrompt(input.classics);
    const interestBlock = formatInterestPlacesForPrompt(input.interestPlaces);
    const seeGuide = input.wikivoyageSeeExcerpt || input.wikivoyageExcerpt || "";
    const eatGuide = input.wikivoyageEatExcerpt || "";

    // Stage 1: Real Web Research with Google Search Grounding (skipped when caller marks
    // subsequent days of the same city or when Wikidata classics + Wikivoyage Eat cache are already warm)
    const hasWarmDestinationCache =
      Boolean(input.classics && input.classics.length > 0) &&
      eatGuide.trim().length > 0;
    const shouldSkipGrounding =
      Boolean(input.skipGrounding) || hasWarmDestinationCache;

    input.onStageProgress?.(1, "Pesquisando clássicos, garimpos e restaurantes reais…");
    const research = shouldSkipGrounding
      ? {
          notes: "",
          sources: [] as Array<{ title: string; url: string }>,
          degraded: false,
          degradedReason: undefined,
        }
      : await this.runGroundedResearch(
          [
            `Você é um curador de viagens fazendo pesquisa REAL na web para montar um roteiro de ${input.targetDayNumbers.length} dia(s) em ${input.destination} (${input.country || "destino"}), de ${input.startDate} a ${input.endDate}.`,
            scheduleBlock,
            `Perfis dos viajantes:\n${travelersText}`,
            classicsBlock,
            interestBlock,
            input.agencyItineraryExcerpt
              ? `Passeios do PDF da agência (mantenha e pesquise melhorias/restaurantes perto):\n${input.agencyItineraryExcerpt.slice(0, 2000)}`
              : "",
            otherDaysSection,
            "",
            "Faça pesquisas reais no Google e organize um dossiê objetivo com APENAS lugares que EXISTEM de verdade e valem a visita:",
            "1) CLÁSSICOS E BAIRROS: confirme horários de funcionamento e dias de fechamento (especialmente segundas-feiras) dos clássicos e museus do destino.",
            "2) GARIMPOS PARA AS PERSONAS: pesquise lugares reais e interessantes ligados aos interesses dos viajantes acima (ex.: museus temáticos, cafés literários, centros culturais).",
            `3) ${DINING_RESEARCH_PROMPT_RULE}`,
          ]
            .filter(Boolean)
            .join("\n"),
          ITINERARY_GROUNDING_TIMEOUT_MS
        );

    // Stage 2 & 3: 3-stage structured curation with reasoning enabled (NO thinkingBudget: 0!)
    input.onStageProgress?.(2, "Agrupando bairros e detalhando cada dia do roteiro…");
    const prompt = [
      "Você é o arquiteto e editor de roteiros do aplicativo ViTrip (Motor v2 em 3 etapas).",
      `Crie um roteiro completo, rico, realista e editorial em português do Brasil para ${input.destination} (${input.country || "destino internacional"}), viagem "${input.tripTitle}", de ${input.startDate} até ${input.endDate}.`,
      `Gere EXATAMENTE os seguintes dias: ${input.targetDayNumbers.map((d) => `Dia ${d}`).join(", ")}.`,
      scheduleBlock,
      `${hotelLine}\nIMPORTANTE: hotéis cadastrados servem EXCLUSIVAMENTE como referência geográfica de bairro e deslocamento. NUNCA cadastre hotel, pousada, check-in, aeroporto ou rodoviária como atração do roteiro!`,
      `Viajantes:\n${travelersText}`,
      input.agencyItineraryExcerpt
        ? `Priorize passeios do PDF da agência e enriqueça o dia ao redor deles:\n${input.agencyItineraryExcerpt}`
        : "",
      classicsBlock,
      interestBlock,
      seeGuide
        ? `GUIA HUMANO WIKIVOYAGE · VER E FAZER:\n${seeGuide}`
        : "",
      eatGuide
        ? `GUIA HUMANO WIKIVOYAGE · COMER E BEBER (orçamento dedicado de gastronomia):\n${eatGuide}`
        : "",
      research.notes
        ? `DOSSIÊ DE PESQUISA WEB REAL (use prioritariamente estes lugares e restaurantes verificados):\n${research.notes}`
        : "",
      lockedSection,
      otherDaysSection,
      "",
      "Execute rigorosamente o pipeline lógico em 3 etapas:",
      "- ETAPA 1 (ESQUELETO MACRO): agrupe bairros vizinhos por dia evitando zigue-zague, respeite rigorosamente os dias de TROCA DE CIDADE (tripLegs) e os DIAS DA SEMANA reais (evite museus/parrillas fechados às segundas!), inclua os CLÁSSICOS OBRIGATÓRIOS e os GARIMPOS por interesse.",
      "- ETAPA 2 (DETALHAMENTO POR DIA): gere 4 a 5 atrações turísticas REAIS por dia inteiro (3 em dias de chegada/troca ou se já houver paradas bloqueadas), cobrindo Manhã, Tarde e Noite. Escreva descrições de 2 a 4 frases com tempo médio e dica prática, transportTip claro, curiosidade verdadeira e coordenadas REAIS em terra firme. PROIBIDO hotel, check-in, aeroporto ou rodoviária como atração.",
      "- ETAPA 3 (CURADORIA DEDICADA DE RESTAURANTES): gere 4 a 5 restaurantes/cafés/bares REAIS e bem avaliados por dia em `diningOptions`.",
      DINING_CURATION_PROMPT_RULES,
      "- PROIBIDO EMOJIS em qualquer campo de texto. Escreva português natural e direto.",
      "- `wikipediaTitle`: título canônico na Wikipedia para monumentos/museus/parques famosos, ou null.",
      "- `personaMatch`: nota curta quando a parada conecta diretamente com um interesse do grupo, ou null.",
      "- RESUMO EDITORIAL (`summary`): aboutDestination (2 a 3 frases), whatYouWillDo (síntese real dos dias), whyDoIt (por que essas escolhas valem a pena).",
    ]
      .filter(Boolean)
      .join("\n");

    const response = await this.generateContentWithFallback(
      {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.OBJECT,
                properties: {
                  aboutDestination: { type: Type.STRING },
                  whatYouWillDo: { type: Type.STRING },
                  whyDoIt: { type: Type.STRING },
                },
                required: ["aboutDestination", "whatYouWillDo", "whyDoIt"],
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: { type: Type.INTEGER },
                    date: { type: Type.STRING, nullable: true },
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    attractions: {
                      type: Type.ARRAY,
                      minItems: "3",
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          orderIndex: { type: Type.INTEGER },
                          name: { type: Type.STRING },
                          description: { type: Type.STRING },
                          bestTimeToVisit: { type: Type.STRING },
                          curiosities: { type: Type.STRING },
                          physicalEffortWarning: {
                            type: Type.STRING,
                            nullable: true,
                          },
                          transportTip: { type: Type.STRING },
                          wikipediaTitle: {
                            type: Type.STRING,
                            nullable: true,
                          },
                          personaMatch: {
                            type: Type.STRING,
                            nullable: true,
                          },
                          latitude: { type: Type.NUMBER },
                          longitude: { type: Type.NUMBER },
                          address: { type: Type.STRING },
                          diningOptions: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                name: { type: Type.STRING },
                                category: {
                                  type: Type.STRING,
                                  enum: [
                                    "fast_food",
                                    "cost_benefit",
                                    "must_try",
                                    "fine_dining",
                                  ],
                                },
                                specialty: {
                                  type: Type.STRING,
                                  description:
                                    "Prato, bebida ou pedido assinatura real e concreto da casa (nunca categoria genérica como 'comida típica' ou 'cafeteria local').",
                                },
                                whyRecommended: {
                                  type: Type.STRING,
                                  description:
                                    "Fato concreto sobre história, ambiente, tradição ou diferencial gastronômico real da casa (proibido frases rasas de proximidade como 'ótima parada logo após').",
                                },
                                closedDay: {
                                  type: Type.STRING,
                                  nullable: true,
                                },
                                reservationTip: {
                                  type: Type.STRING,
                                  nullable: true,
                                },
                                priceRange: { type: Type.STRING },
                                walkingMinutes: { type: Type.INTEGER },
                                latitude: { type: Type.NUMBER },
                                longitude: { type: Type.NUMBER },
                                address: { type: Type.STRING },
                              },
                              required: [
                                "name",
                                "category",
                                "specialty",
                                "whyRecommended",
                                "priceRange",
                                "walkingMinutes",
                                "latitude",
                                "longitude",
                              ],
                            },
                          },
                        },
                        required: [
                          "orderIndex",
                          "name",
                          "description",
                          "bestTimeToVisit",
                          "curiosities",
                          "transportTip",
                          "latitude",
                          "longitude",
                          "diningOptions",
                        ],
                      },
                    },
                  },
                  required: ["dayNumber", "title", "summary", "attractions"],
                },
              },
            },
            required: ["summary", "days"],
          },
          temperature: 0.3,
        },
      },
      DEFAULT_TIMEOUT_MS,
      { allowThinking: true, thinkingBudget: ITINERARY_THINKING_BUDGET }
    );

    input.onStageProgress?.(3, "Conferindo restaurantes imperdíveis e fontes…");
    const parsed = generatedItineraryResponseSchema.parse(
      extractJsonObject(response.text)
    );

    const allSources = [
      ...(input.wikivoyageSources ?? []),
      ...research.sources,
    ];

    const daysWithSources = parsed.days.map((day) => ({
      ...day,
      sources: filterSourcesForContext(
        allSources,
        [day.title, day.summary, input.destination],
        6
      ),
    }));

    // Only flag as degraded if NEITHER Google Search NOR Wikivoyage/Wikidata returned real sources
    const trulyDegraded = research.degraded && allSources.length === 0;

    return {
      summary: parsed.summary,
      days: daysWithSources,
      sources: allSources.slice(0, 10),
      degraded: trulyDegraded,
      degradedReason: trulyDegraded ? research.degradedReason : undefined,
    };
  }

  async answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string> {
    const contextBlock = chunks
      .map(
        (c, i) =>
          `[Trecho ${i + 1} — Arquivo: ${c.fileName}]\n${c.content}`
      )
      .join("\n\n");

    const response = await this.generateContentWithFallback({
      contents: [
        "Você é o assistente RAG do ViTrip. Responda de forma objetiva em português usando APENAS os trechos recuperados abaixo.",
        "Se a informação não constar explicitamente nos trechos, diga claramente que não consta nos documentos anexados. Nunca invente franquias, valores ou coberturas.",
        "Cite o nome do arquivo ao responder.",
        "",
        contextBlock,
        "",
        `Pergunta do viajante: ${question}`,
      ].join("\n"),
      config: {
        ...this.fastJsonThinkingConfig,
        temperature: 0.1,
      },
    });

    return (
      response.text?.trim() ||
      "Não foi possível gerar uma resposta a partir dos trechos recuperados."
    );
  }

  async suggestNextTrips(
    input: NextTripPromptInput
  ): Promise<NextTripOption[]> {
    const travelersBlock =
      input.travelers.length > 0
        ? input.travelers
            .map(
              (t) =>
                `- ${t.name} (${t.age} anos) | Interesses: ${t.professionInterests} | Mobilidade: ${t.mobilityLevel} (${t.mobilityNotes}) | Alimentação: ${t.dietaryPreferences}`
            )
            .join("\n")
        : "- Grupo de viajantes sem restrições específicas cadastradas.";

    const budgetGuidance: Record<typeof input.constraints.budget, string> = {
      low: "ORÇAMENTO BAIXO (Econômico): priorize excelente custo-benefício, deslocamentos econômicos (ônibus, carro próprio próximo ou voos promocionais curtos), hospedagem simples bem avaliada (pousadas/3★) e muitas atrações gratuitas ou baratas (~R$ 280–520/dia por pessoa + transporte econômico).",
      moderate:
        "ORÇAMENTO MODERADO: equilíbrio entre conforto e custo. Considere destinos de médio porte (incluindo voos nacionais curtos saindo do aeroporto mais prático da origem, cidades históricas/gastronômicas, serras ou litoral fora do óbvio), hotéis/pousadas 3★–4★ (~R$ 550–950/dia por pessoa + transporte).",
      flexible:
        "ORÇAMENTO FLEXÍVEL / CONFORTO: eleve claramente o nível dos destinos! Considere voos diretos nacionais de destaque (ex.: Serra Gaúcha, Nordeste, Pantanal, Foz do Iguaçu, Florianópolis, Chapadas) ou destinos internacionais curtos de fácil acesso (ex.: Montevidéu, Buenos Aires, Santiago, Mendoza) ou refúgios boutique/enogastronomia premium (~R$ 1.100+/dia por pessoa + voos/hospedagem superior).",
    };

    const transportGuidance = input.constraints.noCar
      ? "SEM CARRO (obrigatório): sugira APENAS destinos com chegada simples de ônibus direto ou voo + deslocamento confortável a pé, transporte público ou Uber/táxi no destino. Descarte lugares dependentes de carro próprio."
      : "COM CARRO (diferencial ativo!): APROVEITE a liberdade de estar de carro (ou alugar carro no destino)! Priorize cidades charmosas, serras, circuitos gastronômicos, vinícolas, rotas panorâmicas, praias ou parques naturais que ficam MUITO melhores com carro — evite desperdiçar essa opção sugerindo apenas grandes metrópoles engarrafadas como São Paulo ou Rio de Janeiro.";

    const originText =
      input.constraints.originCity?.trim() ||
      "Veja se há cidade de saída mencionada nas notas extras; caso contrário, assuma saída do Sudeste do Brasil (SP/RJ/MG).";

    const excludeBlock =
      input.excludeDestinations && input.excludeDestinations.length > 0
        ? `DESTINOS JÁ SUGERIDOS RECENTEMENTE (PROIBIDO REPETIR QUALQUER UM DESTES): ${input.excludeDestinations.join(", ")}. Escolha 3 destinos COMPLETAMENTE DIFERENTES.`
        : "Evite clichês óbvios quando houver alternativas melhores e mais aderentes ao orçamento e ao uso/não uso de carro.";

    // Stage 1: Grounded web search for real, verified destinations & activities
    const nextTripResearch = await this.runGroundedResearch(
      [
        "Pesquise na web 3 destinos turísticos REAIS, consolidados e distintos para uma próxima viagem de férias com base nestes critérios:",
        `- Cidade de origem (PROIBIDO sugerir a própria cidade de origem ou cidades sem turismo real): ${originText}`,
        `- Orçamento: ${BUDGET_LABELS[input.constraints.budget]} — ${budgetGuidance[input.constraints.budget]}`,
        `- Locomoção: ${transportGuidance}`,
        `- Duração: ${input.constraints.durationDays} dias`,
        `- Período/clima: ${input.constraints.preferredSeason || "Qualquer boa janela do ano"}`,
        `- Observações: ${input.constraints.extraNotes || "Nenhuma"}`,
        `- Personas:\n${travelersBlock}`,
        `- Não repetir: ${excludeBlock}`,
        "",
        "Para cada um dos 3 destinos, confirme na web: (a) por que é um destino turístico real e reconhecido, (b) rota e custo realista saindo da origem, (c) 4 a 5 atrações/experiências REAIS e existentes no Google Maps (NUNCA invente nomes de lugares).",
      ].join("\n"),
      20_000
    );

    const prompt = [
      "Você é o curador especialista de viagens do aplicativo ViTrip.",
      "Sugira EXATAMENTE 3 destinos turísticos REAIS, distintos e verificados para a próxima viagem, adaptando FORTEMENTE a escolha ao ORÇAMENTO, à opção COM/SEM CARRO, à CIDADE DE ORIGEM, à DURAÇÃO e às PERSONAS.",
      "",
      `Personas:\n${travelersBlock}`,
      "",
      "Parâmetros obrigatórios da busca:",
      `- Cidade de origem: ${originText}`,
      `- Faixa de orçamento: ${BUDGET_LABELS[input.constraints.budget]} — ${budgetGuidance[input.constraints.budget]}`,
      `- Locomoção: ${transportGuidance}`,
      `- Duração desejada: ${input.constraints.durationDays} dias`,
      `- Período/clima preferido: ${input.constraints.preferredSeason || "Qualquer boa janela do ano"}`,
      `- Observações do viajante: ${input.constraints.extraNotes || "Nenhuma"}`,
      `- Diversidade obrigatória: ${excludeBlock}`,
      nextTripResearch.notes
        ? `\nDOSSIÊ DE PESQUISA WEB REAL (use APENAS destinos e atrações reais confirmados aqui):\n${nextTripResearch.notes}`
        : "",
      "",
      "Regras de qualidade obrigatórias para CADA um dos 3 destinos:",
      "1. NUNCA sugira a própria cidade de origem nem cidades sem atrativos turísticos consolidados. Os 3 destinos devem ter perfis diferentes entre si e refletir de verdade o nível de orçamento e se há carro ou não.",
      "2. `howToGetThere`: explique o trajeto real a partir da cidade de origem (rodovias/tempo de carro, linha de ônibus ou qual aeroporto usar + tempo de voo).",
      "3. `transportEstimate`: informe o custo aproximado REALISTA da passagem aérea/rodoviária ida e volta por pessoa OU combustível + pedágios (ida e volta) em R$.",
      `4. \`budgetBreakdown\`: estime valores aproximados em R$ coerentes com ${input.constraints.durationDays} dias e com o orçamento escolhido (\`transport\`, \`lodging\`, \`foodAndActivities\` e \`totalPerPerson\`).`,
      "5. `concreteActivities`: liste de 4 a 5 lugares ou experiências REAIS e EXISTENTES para fazer lá (NUNCA invente nomes; cite o nome exato do parque, museu, mirante, vinícola, mercado, igreja, praia ou restaurante tradicional), com `description` prática, `estimatedCost` aproximado e `mapsQuery` pesquisável no Google Maps.",
      "6. Responda em português do Brasil claro, direto e útil.",
    ]
      .filter(Boolean)
      .join("\n");

    const response = await this.generateContentWithFallback(
      {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                minItems: 3,
                maxItems: 3,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    destination: { type: Type.STRING },
                    country: { type: Type.STRING },
                    bestDates: { type: Type.STRING },
                    estimatedBudget: { type: Type.STRING },
                    howToGetThere: { type: Type.STRING },
                    transportEstimate: { type: Type.STRING },
                    budgetBreakdown: {
                      type: Type.OBJECT,
                      properties: {
                        transport: { type: Type.STRING },
                        lodging: { type: Type.STRING },
                        foodAndActivities: { type: Type.STRING },
                        totalPerPerson: { type: Type.STRING },
                      },
                      required: [
                        "transport",
                        "lodging",
                        "foodAndActivities",
                        "totalPerPerson",
                      ],
                    },
                    concreteActivities: {
                      type: Type.ARRAY,
                      minItems: 4,
                      maxItems: 5,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          description: { type: Type.STRING },
                          estimatedCost: { type: Type.STRING },
                          mapsQuery: { type: Type.STRING },
                        },
                        required: [
                          "name",
                          "description",
                          "estimatedCost",
                          "mapsQuery",
                        ],
                      },
                    },
                    justification: { type: Type.STRING },
                    personaHighlights: { type: Type.STRING },
                    mobilityFit: { type: Type.STRING },
                  },
                  required: [
                    "destination",
                    "country",
                    "bestDates",
                    "estimatedBudget",
                    "howToGetThere",
                    "transportEstimate",
                    "budgetBreakdown",
                    "concreteActivities",
                    "justification",
                    "personaHighlights",
                    "mobilityFit",
                  ],
                },
              },
            },
            required: ["suggestions"],
          },
          temperature: 0.45,
        },
      },
      DEFAULT_TIMEOUT_MS,
      { allowThinking: true }
    );

    const parsed = nextTripAiResponseSchema.parse(
      extractJsonObject(response.text)
    );
    return parsed.suggestions.map((opt) => ({
      ...opt,
      sources: filterSourcesForContext(
        nextTripResearch.sources,
        [opt.destination, opt.country],
        4
      ),
    }));
  }
}
