import type {
  AiProviderId,
  AuditContextInput,
  GenerateItineraryInput,
  MatchedChunk,
} from "@/domain/ai";
import { BUDGET_LABELS, type NextTripPromptInput } from "@/domain/next-trip";

export class AiHttpError extends Error {
  readonly status: number;
  readonly provider: AiProviderId;
  readonly code?: string;

  constructor(params: {
    message: string;
    status: number;
    provider: AiProviderId;
    code?: string;
  }) {
    super(params.message);
    this.name = "AiHttpError";
    this.status = params.status;
    this.provider = params.provider;
    this.code = params.code;
  }
}

export function extractJsonObject(raw: string | undefined): unknown {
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

export function buildExtractTripPdfPrompt(
  text: string,
  fileName: string
): string {
  const trimmedExcerpt = text.slice(0, 18_000);
  return [
    "Você é o extrator estruturado de documentos de viagem do aplicativo ViTrip.",
    `Analise o conteúdo do PDF "${fileName}" e extraia APENAS informações presentes no texto (nunca invente dados ausentes; use null ou lista vazia quando não constar).`,
    "",
    "Retorne APENAS um objeto JSON válido com esta estrutura exata:",
    "{",
    '  "title": string | null,',
    '  "destination": string | null,',
    '  "country": string | null,',
    '  "startDate": "YYYY-MM-DD" | null,',
    '  "endDate": "YYYY-MM-DD" | null,',
    '  "insuranceProvider": string | null,',
    '  "insurancePolicyNumber": string | null,',
    '  "insurancePhone": string | null,',
    '  "agencyName": string | null,',
    '  "agencyContact": string | null,',
    '  "agencyPhone": string | null,',
    '  "notes": string | null,',
    '  "detectedDocType": "itinerary_pdf" | "quote_pdf" | "voucher" | "insurance" | "other",',
    '  "hotels": [{ "hotelName": string, "city": string, "address": string, "checkIn": "YYYY-MM-DD" | null, "checkOut": "YYYY-MM-DD" | null, "priceTotal": number | null, "currency": "BRL" | "EUR" | "USD", "mealPlan": string, "notes": string }],',
    '  "flights": [{ "direction": "outbound" | "return" | "connection", "airline": string, "flightNumber": string, "departureAirport": "GRU", "arrivalAirport": "LIS", "departureAt": string, "arrivalAt": string, "baggageAllowance": string, "bookingReference": string }]',
    "}",
    "",
    "TEXTO DO PDF:",
    trimmedExcerpt,
  ].join("\n");
}

export function buildAuditItineraryPrompt(context: AuditContextInput): string {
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
    ? `PDF DA AGÊNCIA (priorize estes passeios e restrições):\n${context.agencyItineraryExcerpt}`
    : "Nenhum PDF da agência anexado.";

  const weatherSection = context.weatherForecast
    ? `PREVISÃO DO TEMPO (${context.weatherForecast.source}):\n${context.weatherForecast.summaryText}`
    : "Avalie o clima típico da estação nas datas da viagem.";

  const hotelAuditLine = context.hasSelectedHotel
    ? `Hospedagem definida: ${context.selectedHotelName || "Hotel selecionado"}.`
    : "Hospedagem: nenhum hotel cadastrado ainda. Não invente hotel fictício.";

  return [
    "Você é o auditor de roteiros do aplicativo ViTrip.",
    `Viagem: ${context.tripTitle} | Destino: ${context.destination} (${context.country})`,
    `Datas: ${context.startDate} até ${context.endDate}`,
    hotelAuditLine,
    `Viajantes:\n${travelersText}`,
    `Roteiro atual:\n${context.itinerarySummary || "Ainda em planejamento."}`,
    agencySection,
    weatherSection,
    "",
    "Gere alertas objetivos em português do Brasil cobrindo 3 pilares: Clima (seasonal), Segurança (event) e Logística/Mobilidade (logistics ou mobility).",
    "Retorne APENAS um objeto JSON válido com este formato:",
    '{ "alerts": [{ "category": "seasonal" | "event" | "mobility" | "persona" | "logistics", "severity": "info" | "warning" | "critical", "title": string, "description": string, "recommendation": string, "sources": [{ "title": string, "url": string }] }] }',
  ].join("\n");
}

export function buildRagAnswerPrompt(
  question: string,
  chunks: MatchedChunk[]
): string {
  const contextBlock = chunks
    .map((c, i) => `[Trecho ${i + 1} | Arquivo: ${c.fileName}]\n${c.content}`)
    .join("\n\n");

  return [
    "Você é o assistente de documentos do ViTrip. Responda de forma objetiva em português do Brasil usando APENAS os trechos recuperados abaixo.",
    "Se a informação não constar explicitamente nos trechos, diga claramente que não consta nos documentos anexados. Nunca invente franquias, valores ou coberturas.",
    "Cite o nome do arquivo ao responder.",
    "",
    contextBlock,
    "",
    `Pergunta do viajante: ${question}`,
  ].join("\n");
}

export function buildGenerateItineraryPrompt(
  input: GenerateItineraryInput
): string {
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
          "Hotéis selecionados por cidade/estadia (use apenas como referência geográfica de deslocamento):",
          ...input.selectedHotels.map(
            (h) =>
              `- ${h.city ? `[${h.city}] ` : ""}${h.name} (${h.address || "endereço não informado"})${h.checkIn || h.checkOut ? ` | ${h.checkIn ?? "?"} a ${h.checkOut ?? "?"}` : ""} | coords: ${h.latitude ?? "n/d"}, ${h.longitude ?? "n/d"}`
          ),
        ].join("\n")
      : input.selectedHotel
        ? `Hotel base: ${input.selectedHotel.name} (${input.selectedHotel.address || "endereço não informado"}) | coords: ${input.selectedHotel.latitude ?? "n/d"}, ${input.selectedHotel.longitude ?? "n/d"}`
        : `Hospedagem: nenhum hotel cadastrado ainda. Organize os dias a partir das regiões centrais de ${input.destination}.`;

  const lockedSection =
    input.lockedDayAttractions && input.lockedDayAttractions.length > 0
      ? [
          "ATRAÇÕES MANTIDAS (não repita):",
          ...input.lockedDayAttractions.map(
            (a) =>
              `- Dia ${a.dayNumber}: ${a.name} (${a.bestTimeToVisit || "horário definido"})`
          ),
        ].join("\n")
      : "";

  const otherDaysSection =
    input.otherDaysAttractionNames && input.otherDaysAttractionNames.length > 0
      ? `ATRAÇÕES DE OUTROS DIAS (proibido repetir): ${input.otherDaysAttractionNames.join(", ")}.`
      : "";

  return [
    "Você é o curador de roteiros do aplicativo ViTrip.",
    `Crie um roteiro realista em português do Brasil para ${input.destination} (${input.country || "destino"}), viagem "${input.tripTitle}", de ${input.startDate} até ${input.endDate}.`,
    `Gere EXATAMENTE estes dias: ${input.targetDayNumbers.map((d) => `Dia ${d}`).join(", ")}.`,
    hotelLine,
    `Viajantes:\n${travelersText}`,
    input.agencyItineraryExcerpt
      ? `PDF da agência:\n${input.agencyItineraryExcerpt}`
      : "",
    input.wikivoyageExcerpt ? `Guia Wikivoyage:\n${input.wikivoyageExcerpt}` : "",
    input.osmDiningExcerpt
      ? `Restaurantes reais OpenStreetMap:\n${input.osmDiningExcerpt}`
      : "",
    lockedSection,
    otherDaysSection,
    "",
    "Regras:",
    "- Nunca coloque hotéis, aeroportos ou rodoviárias como atração. Separe restaurantes em diningOptions.",
    "- Gere 3 a 5 atrações reais por dia cobrindo manhã, tarde e noite, com coordenadas reais em terra firme.",
    "- Inclua restaurantes reais em diningOptions com category em fast_food | cost_benefit | must_try | fine_dining.",
    "- Retorne APENAS um objeto JSON válido com este formato exato:",
    "{",
    '  "summary": { "aboutDestination": string, "whatYouWillDo": string, "whyDoIt": string },',
    '  "days": [{ "dayNumber": number, "date": string | null, "title": string, "summary": string, "attractions": [{ "orderIndex": number, "name": string, "description": string, "bestTimeToVisit": string, "curiosities": string, "physicalEffortWarning": string | null, "transportTip": string, "wikipediaTitle": string | null, "personaMatch": string | null, "latitude": number, "longitude": number, "address": string, "diningOptions": [{ "name": string, "category": "fast_food" | "cost_benefit" | "must_try" | "fine_dining", "specialty": string, "whyRecommended": string, "priceRange": string, "walkingMinutes": number, "latitude": number, "longitude": number, "address": string }] }] }]',
    "}",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildSuggestNextTripsPrompt(input: NextTripPromptInput): string {
  const travelersBlock =
    input.travelers.length > 0
      ? input.travelers
          .map(
            (t) =>
              `- ${t.name} (${t.age} anos) | Interesses: ${t.professionInterests} | Mobilidade: ${t.mobilityLevel} (${t.mobilityNotes}) | Alimentação: ${t.dietaryPreferences}`
          )
          .join("\n")
      : "- Grupo de viajantes sem restrições específicas.";

  const originText =
    input.constraints.originCity?.trim() || "Sudeste do Brasil (SP/RJ/MG)";

  const excludeBlock =
    input.excludeDestinations && input.excludeDestinations.length > 0
      ? `PROIBIDO REPETIR: ${input.excludeDestinations.join(", ")}.`
      : "Escolha 3 destinos distintos entre si.";

  return [
    "Você é o curador especialista de viagens do aplicativo ViTrip.",
    "Sugira EXATAMENTE 3 destinos turísticos reais, distintos e coerentes com os critérios abaixo.",
    `Personas:\n${travelersBlock}`,
    `- Cidade de origem (não sugerir a própria cidade): ${originText}`,
    `- Orçamento: ${BUDGET_LABELS[input.constraints.budget]}`,
    `- Locomoção: ${input.constraints.noCar ? "Sem carro (transporte público/voo/ônibus)" : "Com carro disponível"}`,
    `- Duração: ${input.constraints.durationDays} dias`,
    `- Período/clima: ${input.constraints.preferredSeason || "Qualquer boa janela do ano"}`,
    `- Observações: ${input.constraints.extraNotes || "Nenhuma"}`,
    `- Diversidade: ${excludeBlock}`,
    "",
    "Retorne APENAS um objeto JSON válido em português do Brasil com este formato exato:",
    "{",
    '  "suggestions": [',
    "    {",
    '      "destination": string, "country": string, "bestDates": string, "estimatedBudget": string,',
    '      "howToGetThere": string, "transportEstimate": string,',
    '      "budgetBreakdown": { "transport": string, "lodging": string, "foodAndActivities": string, "totalPerPerson": string },',
    '      "concreteActivities": [{ "name": string, "description": string, "estimatedCost": string, "mapsQuery": string }],',
    '      "justification": string, "personaHighlights": string, "mobilityFit": string',
    "    }",
    "  ]",
    "}",
  ].join("\n");
}
