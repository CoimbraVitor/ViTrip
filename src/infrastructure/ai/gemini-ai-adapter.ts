import { GoogleGenAI, Type } from "@google/genai";
import {
  EMBEDDING_DIMENSIONS,
  type AiProviderPort,
  type AlertSource,
  type AuditAlertDraft,
  type AuditContextInput,
  type MatchedChunk,
} from "@/domain/ai";
import { auditAlertsResponseSchema } from "@/application/phase3-schemas";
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

    const prompt = [
      "Você é a IA Auditora de Roteiros do aplicativo ViTrip.",
      `Viagem: ${context.tripTitle} — Destino: ${context.destination} (${context.country})`,
      `Datas: ${context.startDate} até ${context.endDate}`,
      `Viajantes (Personas):\n${travelersText}`,
      `Roteiro atual:\n${context.itinerarySummary || "Ainda em planejamento."}`,
      agencySection,
      "",
      "Use a busca em tempo real (Google Search) para verificar:",
      "1) Fechamentos sazonais, reformas ou dias de folga das atrações no período da viagem.",
      "2) Eventos pontuais, feriados ou lotação nas datas exatas.",
      "3) Compatibilidade com as personas (idade, escadarias/esforço físico, profissão/interesses temáticos e alimentação).",
      "",
      'Responda EXCLUSIVAMENTE com um JSON válido no formato: {"alerts":[{"category":"seasonal|event|mobility|persona|logistics","severity":"info|warning|critical","title":"...","description":"...","recommendation":"...","sources":[{"title":"...","url":"..."}]}]}.',
    ].join("\n");

    // Try grounded search call first; fall back to strict responseSchema if search is unavailable
    try {
      const response = await this.ai.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.2,
        },
      });

      const groundingSources: AlertSource[] = [];
      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        if (chunk.web?.uri) {
          groundingSources.push({
            title: chunk.web.title || chunk.web.uri,
            url: chunk.web.uri,
          });
        }
      }

      const parsed = auditAlertsResponseSchema.parse(
        extractJsonObject(response.text ?? "")
      );

      return parsed.alerts.map((alert) => ({
        ...alert,
        sources:
          alert.sources.length > 0
            ? alert.sources
            : groundingSources.slice(0, 3),
      }));
    } catch {
      const fallback = await this.ai.models.generateContent({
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
        JSON.parse(fallback.text ?? "{}")
      );
      return parsed.alerts;
    }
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
