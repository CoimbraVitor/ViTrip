import {
  createDeterministicEmbedding,
  type AiProviderPort,
  type AuditAlertDraft,
  type AuditContextInput,
  type MatchedChunk,
} from "@/domain/ai";

/**
 * Deterministic zero-token AI adapter used when MOCK_AI=true (dev, tests, QA).
 */
export class MockAiAdapter implements AiProviderPort {
  readonly isMock = true;

  async extractTextViaOcrFallback(
    _pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    return `Documento OCR simulado (${fileName}): franquia de bagagem 1 mala despachada de 23 kg + 1 bagagem de mao de 10 kg. Seguro viagem com cobertura medica de 60.000 EUR. Check-in a partir das 15h00.`;
  }

  async embedText(text: string): Promise<number[]> {
    return createDeterministicEmbedding(text);
  }

  async auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    const alerts: AuditAlertDraft[] = [];

    const lowEffortTravelers = context.travelers.filter(
      (t) => t.mobilityLevel === "low_effort"
    );

    if (lowEffortTravelers.length > 0) {
      const names = lowEffortTravelers.map((t) => `${t.name} (${t.age} anos)`).join(", ");
      alerts.push({
        category: "mobility",
        severity: "warning",
        title: `Ajuste de esforço físico para ${names}`,
        description: `Foram detectados viajantes com perfil de baixo esforço físico no roteiro de ${context.destination}. Trechos com escadarias ou ladeiras exigem alternativa planejada.`,
        recommendation:
          "Priorize elevadores públicos, transporte por aplicativo (Uber) nos trechos de subida e reserve pausas de 20 minutos em cafés planos.",
        sources: [{ title: "IA Auditora (MOCK_AI — Perfil de Mobilidade)", url: "" }],
      });
    }

    if (context.agencyItineraryExcerpt) {
      alerts.push({
        category: "logistics",
        severity: "info",
        title: "Roteiro da agência priorizado na auditoria",
        description: `O PDF da agência anexado foi usado com peso primário para validar horários e logística em ${context.destination} (${context.startDate} a ${context.endDate}).`,
        recommendation:
          "Confirme os horários de saída dos passeios da agência com 24h de antecedência para evitar conflitos com refeições.",
        sources: [{ title: "PDF da Agência Anexado (MOCK_AI)", url: "" }],
      });
    }

    const thematicTraveler = context.travelers.find((t) =>
      t.professionInterests.trim().length > 0
    );
    if (thematicTraveler) {
      alerts.push({
        category: "persona",
        severity: "info",
        title: `Sugestão temática personalizada para ${thematicTraveler.name}`,
        description: `Cruzando os interesses (${thematicTraveler.professionInterests}) com ${context.destination}, há museus e cafés históricos altamente aderentes ao perfil.`,
        recommendation:
          "Reserve um bloco tranquilo de 2h no meio da tarde para uma visita cultural ligada a esse interesse.",
        sources: [{ title: "IA Auditora (MOCK_AI — Personas)", url: "" }],
      });
    }

    alerts.push({
      category: "seasonal",
      severity: "warning",
      title: `Verificação sazonal e reservas antecipadas em ${context.destination}`,
      description: `Para o período de ${context.startDate} a ${context.endDate}, atrações muito procuradas em ${context.destination} costumam exigir ingresso com hora marcada e podem ter fechamento semanal às segundas-feiras.`,
      recommendation:
        "Compre ingressos oficiais com horário marcado antes do embarque e valide feriados locais na semana da viagem.",
      sources: [
        {
          title: "Google Search Grounding (Simulado — MOCK_AI=true)",
          url: "https://www.google.com/search",
        },
      ],
    });

    return alerts;
  }

  async answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string> {
    const top = chunks[0];
    if (!top) {
      return "Não encontrei essa informação nos documentos anexados.";
    }

    const qTokens = question
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/\W+/)
      .filter((w) => w.length >= 4);

    const bestChunk =
      chunks.find((c) => {
        const norm = c.content
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return qTokens.some((tok) => norm.includes(tok));
      }) ?? top;

    return `De acordo com o documento "${bestChunk.fileName}": ${bestChunk.content} (Resposta gerada em modo MOCK_AI=true, 0 tokens).`;
  }
}
