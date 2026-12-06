import { GoogleGenAI, Type } from "@google/genai";
import {
  EMBEDDING_DIMENSIONS,
  type AiProviderPort,
  type AuditAlertDraft,
  type AuditContextInput,
  type GenerateItineraryInput,
  type GeneratedItineraryDayDraft,
  type MatchedChunk,
} from "@/domain/ai";
import {
  auditAlertsResponseSchema,
  generatedItineraryResponseSchema,
} from "@/application/phase3-schemas";
import { nextTripAiResponseSchema } from "@/application/phase4-schemas";
import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
import { BUDGET_LABELS } from "@/domain/next-trip";

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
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

  constructor(
    apiKey: string,
    private readonly model: string = process.env.GEMINI_MODEL || "gemini-2.5-flash"
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async extractTextViaOcrFallback(
    pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    const base64 = Buffer.from(pdfBuffer).toString("base64");
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64,
          },
        },
        `Extraia fielmente todo o texto legível do documento "${fileName}" preservando parágrafos, horários, franquia de bagagem, endereços, apólices e valores. Não invente dados.`,
      ],
    });
    return response.text?.trim() ?? "";
  }

  async embedText(text: string): Promise<number[]> {
    const models = ["text-embedding-004", "gemini-embedding-001"];
    let lastError: unknown = null;

    for (const embeddingModel of models) {
      try {
        const res = await this.ai.models.embedContent({
          model: embeddingModel,
          contents: text,
          config: { outputDimensionality: EMBEDDING_DIMENSIONS },
        });
        const values = res.embeddings?.[0]?.values;
        if (values && values.length === EMBEDDING_DIMENSIONS) {
          return values;
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw new Error(
      `Falha ao gerar embedding no Gemini: ${lastError instanceof Error ? lastError.message : "erro desconhecido"}`
    );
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

    const prompt = [
      "Você é a IA Revalidadora de Roteiros do aplicativo ViTrip.",
      `Viagem: ${context.tripTitle} — Destino: ${context.destination} (${context.country})`,
      `Datas: ${context.startDate} até ${context.endDate}`,
      `Viajantes (Personas):\n${travelersText}`,
      `Roteiro atual:\n${context.itinerarySummary || "Ainda em planejamento."}`,
      agencySection,
      weatherSection,
      "",
      "Gere alertas objetivos cobrindo obrigatoriamente os 3 PILARES:",
      "1) CLIMA (category='seasonal'): analise chuva forte, frio extremo ou calor excessivo nos dias de passeio ao ar livre. Sugira trocas concretas de dias ou alternativas cobertas.",
      "2) SEGURANÇA (category='event'): bairros/áreas que exigem atenção redobrada, horários a evitar, golpes turísticos comuns e cuidados com transporte.",
      "3) LOGÍSTICA E CRÍTICOS (category='logistics' ou 'mobility'): feriados locais nas datas, museus fechados em dias específicos (ex.: segunda-feira), reservas antecipadas, vacinas/moeda/dress code e aderência às personas.",
      "",
      "Responda em português do Brasil claro e prático, sempre com recomendação acionável.",
    ].join("\n");

    // Strict JSON Schema directly (zero Google Search Grounding dependency -> 100% Free Tier compatible)
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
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
      extractJsonObject(response.text ?? "{}")
    );
    const weatherSourceLabel =
      context.weatherForecast?.source === "open_meteo"
        ? { title: "Open-Meteo (Previsão real)", url: "https://open-meteo.com/" }
        : { title: "Análise climática & roteiro (Gemini)", url: "" };

    return parsed.alerts.map((alert) => ({
      ...alert,
      sources:
        alert.sources.length > 0
          ? alert.sources
          : alert.category === "seasonal"
            ? [weatherSourceLabel]
            : [{ title: "Revalidação ViTrip (Gemini)", url: "" }],
    }));
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryDayDraft[]> {
    const travelersText =
      input.travelers.length > 0
        ? input.travelers
            .map(
              (t) =>
                `- ${t.name} (${t.age} anos) | Mobilidade: ${t.mobilityLevel} (${t.mobilityNotes}) | Interesses: ${t.professionInterests} | Alimentação: ${t.dietaryPreferences}`
            )
            .join("\n")
        : "- Viajantes sem restrições específicas informadas.";

    const hotelLine = input.selectedHotel
      ? `Hotel base: ${input.selectedHotel.name} (${input.selectedHotel.address || "endereço não informado"}) — coords: ${input.selectedHotel.latitude ?? "n/d"}, ${input.selectedHotel.longitude ?? "n/d"}`
      : "Hotel ainda não selecionado; use o centro turístico principal como referência.";

    const prompt = [
      "Você é o arquiteto de roteiros do aplicativo ViTrip.",
      `Crie um roteiro prático em português do Brasil para ${input.destination} (${input.country || "destino internacional"}), viagem "${input.tripTitle}", de ${input.startDate} até ${input.endDate}.`,
      `Gere EXATAMENTE os seguintes dias: ${input.targetDayNumbers.map((d) => `Dia ${d}`).join(", ")}.`,
      hotelLine,
      `Viajantes:\n${travelersText}`,
      input.agencyItineraryExcerpt
        ? `Priorize passeios do PDF da agência:\n${input.agencyItineraryExcerpt}`
        : "",
      "",
      "Regras obrigatórias:",
      "- 2 a 4 atrações por dia em ordem geográfica lógica (evitando zigue-zague).",
      "- Coordenadas latitude e longitude REAIS e precisas de cada atração e restaurante para o mapa Leaflet.",
      "- Curiosidade rica, envolvente e verdadeira sobre cada atração (2-3 frases).",
      "- Para cada atração, 1 a 2 restaurantes locais autênticos por perto (evite armadilhas turísticas), com categoria fast_food, cost_benefit ou must_try.",
      "- Se houver viajante com baixo esforço físico, preencha physicalEffortWarning onde houver ladeiras/escadarias.",
    ]
      .filter(Boolean)
      .join("\n");

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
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
                                enum: ["fast_food", "cost_benefit", "must_try"],
                              },
                              specialty: { type: Type.STRING },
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
          required: ["days"],
        },
        temperature: 0.35,
      },
    });

    const parsed = generatedItineraryResponseSchema.parse(
      extractJsonObject(response.text ?? "{}")
    );
    return parsed.days;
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

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: [
        "Você é o assistente RAG do ViTrip. Responda de forma objetiva em português usando APENAS os trechos recuperados abaixo.",
        "Se a informação não constar explicitamente nos trechos, diga claramente que não consta nos documentos anexados. Nunca invente franquias, valores ou coberturas.",
        "Cite o nome do arquivo ao responder.",
        "",
        contextBlock,
        "",
        `Pergunta do viajante: ${question}`,
      ].join("\n"),
      config: { temperature: 0.1 },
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

    const prompt = [
      "Você é o curador de destinos do aplicativo ViTrip.",
      "Sugira EXATAMENTE 3 destinos sob medida para a próxima viagem cruzando as personas e restrições abaixo:",
      "",
      `Personas:\n${travelersBlock}`,
      "",
      "Restrições:",
      `- Orçamento: ${BUDGET_LABELS[input.constraints.budget]}`,
      `- Sem carro (apenas transporte público/a pé): ${input.constraints.noCar ? "Sim" : "Não obrigatório"}`,
      `- Duração desejada: ${input.constraints.durationDays} dias`,
      `- Período/clima preferido: ${input.constraints.preferredSeason || "Qualquer boa janela do ano"}`,
      `- Notas extras: ${input.constraints.extraNotes || "Nenhuma"}`,
      "",
      "Responda em português do Brasil com justificativa clara, melhores datas e aderência de mobilidade.",
    ].join("\n");

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  destination: { type: Type.STRING },
                  country: { type: Type.STRING },
                  bestDates: { type: Type.STRING },
                  estimatedBudget: { type: Type.STRING },
                  justification: { type: Type.STRING },
                  personaHighlights: { type: Type.STRING },
                  mobilityFit: { type: Type.STRING },
                },
                required: [
                  "destination",
                  "country",
                  "bestDates",
                  "estimatedBudget",
                  "justification",
                  "personaHighlights",
                  "mobilityFit",
                ],
              },
            },
          },
          required: ["suggestions"],
        },
        temperature: 0.4,
      },
    });

    const parsed = nextTripAiResponseSchema.parse(
      JSON.parse(response.text ?? "{}")
    );
    return parsed.suggestions;
  }
}
