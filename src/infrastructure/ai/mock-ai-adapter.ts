import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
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

  async suggestNextTrips(
    input: NextTripPromptInput
  ): Promise<NextTripOption[]> {
    const hasLowEffort = input.travelers.some(
      (t) => t.mobilityLevel === "low_effort"
    );
    const hasPsych = input.travelers.some((t) =>
      /psico|hist|literat|cultur/i.test(t.professionInterests)
    );
    const budgetTag =
      input.constraints.budget === "low"
        ? "Econômico"
        : input.constraints.budget === "moderate"
          ? "Moderado"
          : "Conforto";
    const transitNote = input.constraints.noCar
      ? "100% viável a pé e por transporte público eficiente (sem carro)."
      : "Fácil acesso com opções de transporte público ou bate-voltas de carro.";

    if (input.constraints.budget === "low") {
      return [
        {
          destination: "Valência",
          country: "Espanha",
          bestDates: input.constraints.preferredSeason || "Maio, Junho ou Outubro (clima ameno e fora do pico)",
          estimatedBudget: `${budgetTag} • ~EUR 75–100/dia por pessoa`,
          justification: `Cidade totalmente plana, gastronômica e muito mais acessível que Madri/Barcelona para ${input.constraints.durationDays} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Museu de Belas Artes, centro histórico tranquilo, mercados locais fotogênicos e cafés tradicionais."
            : "Mercado Central, Jardim do Turia, paella autêntica e arquitetura fotogênica na Cidade das Artes.",
          mobilityFit: hasLowEffort
            ? "Excelente: topografia praticamente 100% plana, calçadas largas e ônibus/metrô com piso baixo."
            : "Terreno plano e excelente para explorar a pé sem desgaste.",
        },
        {
          destination: "Montevidéu & Colônia do Sacramento",
          country: "Uruguai",
          bestDates: input.constraints.preferredSeason || "Março–Abril ou Outubro–Novembro",
          estimatedBudget: `${budgetTag} • ~R$ 450–650/dia por pessoa`,
          justification: `Voo curto a partir do Brasil, ritmo calmo e rambla plana à beira do Rio da Prata ideal para ${input.constraints.durationDays} dias. ${transitNote}`,
          personaHighlights:
            "Livrarias históricas, cafés clássicos na Ciudad Vieja, fotografia ao pôr do sol na Rambla e gastronomia uruguaia.",
          mobilityFit:
            "Rambla e centro histórico planos; em Colônia, priorize o trecho central de calçamento leve ou carrinho elétrico.",
        },
        {
          destination: "Bolonha",
          country: "Itália",
          bestDates: input.constraints.preferredSeason || "Abril–Maio ou Setembro–Outubro",
          estimatedBudget: `${budgetTag} • ~EUR 85–115/dia por pessoa`,
          justification: `Capital gastronômica da Itália com 62 km de pórticos cobertos (proteção contra sol e chuva) e trem rápido para Florença/Parma. ${transitNote}`,
          personaHighlights:
            "Universidade mais antiga da Europa (1088), teatros anatômicos históricos e trattorias autênticas sem armadilhas turísticas.",
          mobilityFit:
            "Centro histórico plano e quase inteiramente coberto por pórticos sombreados — ideal para caminhar sem esforço.",
        },
      ];
    }

    return [
      {
        destination: "Viena",
        country: "Áustria",
        bestDates: input.constraints.preferredSeason || "Maio–Junho ou Setembro (temperatura agradável)",
        estimatedBudget: `${budgetTag} • ~EUR 120–160/dia por pessoa`,
        justification: `Excelente combinação de cultura, cafés centenários e transporte público impecável para ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights: hasPsych
          ? "Imperdível para Psicologia: Museu Sigmund Freud (Berggasse 19), cafés literários históricos e concertos clássicos."
          : "Palácio Schönbrunn, arquitetura fotogênica na Ringstraße e cafés históricos vienenses.",
        mobilityFit: hasLowEffort
          ? "Ótima acessibilidade: bondes modernos de piso baixo, metrô com elevadores e centro majoritariamente plano."
          : "Rede integrada de bondes e metrô facilitando todos os deslocamentos.",
      },
      {
        destination: "Sevilha",
        country: "Espanha",
        bestDates: input.constraints.preferredSeason || "Março–Abril ou Outubro–Novembro (evite julho/agosto)",
        estimatedBudget: `${budgetTag} • ~EUR 95–130/dia por pessoa`,
        justification: `Centro histórico plano, luz dourada incrível para fotografia e cultura de tapas de alto custo-benefício em ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights:
          "Plaza de España, Real Alcázar, bairro de Triana e culinária andaluza autêntica com peixes e frutos do mar.",
        mobilityFit:
          "Uma das cidades históricas mais planas da Europa; praticamente sem escadarias nos trajetos principais.",
      },
      {
        destination: "Buenos Aires",
        country: "Argentina",
        bestDates: input.constraints.preferredSeason || "Março–Maio ou Setembro–Novembro",
        estimatedBudget: `${budgetTag} • ~R$ 550–800/dia por pessoa`,
        justification: `Capital cultural vibrante, cafés notáveis e gastronomia de alto nível com voo curto para ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights: hasPsych
          ? "Polo mundial de psicanálise e livrarias (El Ateneo Grand Splendid), Recoleta, San Telmo e cafés históricos."
          : "Palermo, Recoleta, fotografia urbana em La Boca e ótimos restaurantes de custo-benefício.",
        mobilityFit:
          "Bairros centrais 100% planos com táxis/Uber acessíveis e metrô cobrindo os principais eixos.",
      },
    ];
  }
}
