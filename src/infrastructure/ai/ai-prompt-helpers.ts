import type {
  AiProviderId,
  AuditContextInput,
  GenerateItineraryInput,
  MatchedChunk,
} from "@/domain/ai";
import { formatDaySchedulesForPrompt } from "@/domain/itinerary-calendar";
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

export const DINING_RESEARCH_PROMPT_RULE =
  "RESTAURANTES FAMOSOS E IMPERDÍVEIS POR BAIRRO: nomes reais, prato ou bebida assinatura concreto para pedir (ex.: 'Milanesa de lomo a la napolitana', 'Café Galeano com medialunas quentes'; nunca categorias genéricas como 'comida típica' ou 'cafeteria local'), um fato concreto sobre história, ambiente ou técnica culinária que explique por que vale a visita (nunca frases rasas de proximidade como 'ótima parada logo após...'), dia em que fecha, se exige reserva antecipada e faixa de preço (separe estritamente gastronomia de atrações turísticas).";

export const DINING_CURATION_PROMPT_RULES = [
  "CURADORIA GASTRONÔMICA CONCRETA (obrigatório em todos os restaurantes de diningOptions):",
  "- `specialty` (campo 'O que pedir'): informe um prato, bebida ou pedido assinatura REAL e concreto da casa (ex.: 'Milanesa de lomo a la napolitana', 'Café Galeano com medialunas quentes', 'Chivito canadense na chapa'). PROIBIDO escrever categorias genéricas ou rótulos vazios como 'cafeteria uruguaia', 'comida típica', 'restaurante local', 'bistrô tradicional' ou 'cozinha regional'.",
  "- `whyRecommended` (campo 'Por que vale'): explique com um fato concreto sobre história, ano de fundação, ambiente, tradição, técnica culinária ou diferencial gastronômico real da casa. PROIBIDO usar frases rasas de proximidade ou conveniência como 'ótima parada logo após...', 'ideal para descansar após...', 'fica perto de...', 'a poucos passos de...' ou 'boa opção para comer perto'.",
  "- Destaque os clássicos imperdíveis com `category='must_try'` (selo Imperdível) e equilibre `fast_food`, `cost_benefit`, `must_try` e `fine_dining`. Preencha `closedDay` (dia em que fecha, ex.: 'Fecha às segundas' ou null) e `reservationTip` (dica prática de reserva ou fila, ou null). Zero emojis em todo o texto.",
].join("\n");

const GENERIC_SPECIALTY_EXACT_PATTERNS: readonly RegExp[] = [
  /^(cafeteria|cafe|restaurante|bistro|parrilla|padaria|bar|tasca|lanchonete|confeitaria|cantina)(\s+[a-z-]+){0,3}$/i,
  /^(comida|cozinha|culinaria|gastronomia)\s+(tipica|local|regional|tradicional|caseira|autoral|contemporanea|portuguesa|francesa|uruguaia|italiana|britanica|espanhola|argentina|brasileira)(\s+[a-z-]+){0,3}$/i,
  /^(almoco|jantar|lanche|cafe da manha)\s+(tipico|local|tradicional|regional|rapido|simples)(\s+[a-z-]+){0,3}$/i,
  /^(pratos?|petiscos?|opcoes?)\s+(tipicos?|locais?|regionais?|tradicionais?)(\s+[a-z-]+){0,3}$/i,
];

const GENERIC_SPECIALTY_LEAD_PATTERNS: readonly RegExp[] = [
  /^(restaurante|cafeteria|bistro|parrilla|bar)\s+(mais antigo|tradicional|local|tipic[oa]|de bairro|famoso)\b/i,
  /^(gastronomia|cozinha|culinaria)\s+(portuguesa|local|tipica|regional|autoral)\b/i,
];

const CLICHE_WHY_PATTERNS: readonly RegExp[] = [
  /\botima\s+parada\b.*\b(logo\s+apos|depois\s+de|apos)\b/i,
  /\bboa\s+parada\b.*\b(logo\s+apos|depois\s+de|apos|perto)\b/i,
  /\bexcelente\s+parada\b.*\b(logo\s+apos|depois\s+de|apos|perto)\b/i,
  /\bideal\s+para\s+(descansar|parar|recarregar|almocar|jantar|comer)\b.*\b(apos|depois|perto)\b/i,
  /\bperfeit[oa]\s+para\s+(descansar|recarregar|parar)\b.*\b(apos|depois)\b/i,
  /\bfica\s+(bem\s+)?pert(o|inho)\s+d[eao]\b/i,
  /\ba\s+poucos\s+(passos|metros|minutos)\s+(a\s+pe\s+)?d[eao]\b/i,
  /\b(boa|otima|excelente)\s+opcao\s+(para\s+(comer|almocar|jantar)\s+)?perto\b/i,
  /\blogo\s+apos\s+(a\s+visita|o\s+passeio|visitar|sair|explorar)\b/i,
  /\bconveniente\s+para\s+(almocar|jantar|comer|descansar)\b/i,
];

function foldForValidation(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function validateDiningCurationEntry(entry: {
  name: string;
  specialty?: string | null;
  whyRecommended?: string | null;
}): string[] {
  const issues: string[] = [];
  const label = entry.name?.trim() || "Restaurante sem nome";
  const specialtyRaw = (entry.specialty ?? "").trim();
  const specialty = foldForValidation(specialtyRaw);

  if (specialty.length < 6) {
    issues.push(
      `[${label}] 'specialty' (O que pedir) está vazio ou curto demais.`
    );
  } else if (
    GENERIC_SPECIALTY_EXACT_PATTERNS.some((re) => re.test(specialty)) ||
    GENERIC_SPECIALTY_LEAD_PATTERNS.some((re) => re.test(specialty))
  ) {
    issues.push(
      `[${label}] 'specialty' (O que pedir) é genérico em vez de prato/pedido assinatura concreto: "${specialtyRaw}".`
    );
  }

  const whyRaw = (entry.whyRecommended ?? "").trim();
  const why = foldForValidation(whyRaw);

  if (why.length < 20) {
    issues.push(
      `[${label}] 'whyRecommended' (Por que vale) está vazio ou curto demais.`
    );
  } else if (CLICHE_WHY_PATTERNS.some((re) => re.test(why))) {
    issues.push(
      `[${label}] 'whyRecommended' (Por que vale) contém clichê raso de proximidade/conveniência: "${whyRaw}".`
    );
  }

  return issues;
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

export function formatClassicsForPrompt(
  classics: GenerateItineraryInput["classics"]
): string {
  if (!classics || classics.length === 0) return "";
  const lines = classics.slice(0, 12).map((c) => {
    const coord =
      typeof c.latitude === "number" && typeof c.longitude === "number"
        ? ` (${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)})`
        : "";
    const cityTag = c.city ? `[${c.city}] ` : "";
    return `- ${cityTag}${c.name}${coord}${c.description ? ` · ${c.description}` : ""}`;
  });
  return [
    "CLÁSSICOS OBRIGATÓRIOS DO DESTINO (Wikidata/Wikipedia por relevância global — inclua os marcos essenciais no roteiro):",
    ...lines,
  ].join("\n");
}

export function formatInterestPlacesForPrompt(
  places: GenerateItineraryInput["interestPlaces"]
): string {
  if (!places || places.length === 0) return "";
  const lines = places.slice(0, 6).map((p) => {
    const coord =
      typeof p.latitude === "number" && typeof p.longitude === "number"
        ? ` (${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)})`
        : "";
    return `- [${p.interest}] ${p.name}${coord}${p.description ? ` · ${p.description}` : ""}`;
  });
  return [
    "GARIMPOS REAIS PARA OS INTERESSES DO GRUPO (verificados na Wikipedia/Wikidata — encaixe com personaMatch):",
    ...lines,
  ].join("\n");
}

export function buildGenerateItineraryPrompt(
  input: GenerateItineraryInput,
  researchNotes?: string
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
          "Hotéis selecionados por cidade/estadia (use apenas como referência geográfica de bairro e deslocamento):",
          ...input.selectedHotels.map(
            (h) =>
              `- ${h.city ? `[${h.city}] ` : ""}${h.name} (${h.address || "endereço não informado"})${h.checkIn || h.checkOut ? ` | ${h.checkIn ?? "?"} a ${h.checkOut ?? "?"}` : ""} | coords: ${h.latitude ?? "n/d"}, ${h.longitude ?? "n/d"}`
          ),
        ].join("\n")
      : input.selectedHotel
        ? `Hotel base: ${input.selectedHotel.name} (${input.selectedHotel.address || "endereço não informado"}) | coords: ${input.selectedHotel.latitude ?? "n/d"}, ${input.selectedHotel.longitude ?? "n/d"}`
        : `Hospedagem: nenhum hotel cadastrado ainda. Organize os dias a partir das regiões centrais de ${input.destination}.`;

  const scheduleBlock = input.daySchedules?.length
    ? formatDaySchedulesForPrompt(input.daySchedules)
    : "";
  const classicsBlock = formatClassicsForPrompt(input.classics);
  const interestBlock = formatInterestPlacesForPrompt(input.interestPlaces);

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

  const seeGuide = input.wikivoyageSeeExcerpt || input.wikivoyageExcerpt || "";
  const eatGuide = input.wikivoyageEatExcerpt || "";

  return [
    "Você é o editor de roteiros do aplicativo ViTrip (Motor v2 em 3 etapas).",
    `Crie um roteiro realista em português do Brasil para ${input.destination} (${input.country || "destino"}), viagem "${input.tripTitle}", de ${input.startDate} até ${input.endDate}.`,
    `Gere EXATAMENTE estes dias: ${input.targetDayNumbers.map((d) => `Dia ${d}`).join(", ")}.`,
    scheduleBlock,
    hotelLine,
    `Viajantes:\n${travelersText}`,
    input.agencyItineraryExcerpt
      ? `PDF da agência (peso primário):\n${input.agencyItineraryExcerpt}`
      : "",
    classicsBlock,
    interestBlock,
    seeGuide ? `GUIA WIKIVOYAGE (VER E FAZER):\n${seeGuide}` : "",
    eatGuide ? `GUIA WIKIVOYAGE DEDICADO A GASTRONOMIA (COMER E BEBER):\n${eatGuide}` : "",
    researchNotes ? `DOSSIÊ DE PESQUISA WEB REAL:\n${researchNotes}` : "",
    lockedSection,
    otherDaysSection,
    "",
    "Execute mentalmente as 3 ETAPAS antes de responder:",
    "ETAPA 1 (ESQUELETO MACRO): agrupe bairros próximos por dia sem zigue-zague, respeite rigorosamente os dias de TROCA DE CIDADE (tripLegs) e os DIAS DA SEMANA reais (nunca agende museus ou parrillas que fecham na segunda em uma segunda-feira!), aloque os CLÁSSICOS OBRIGATÓRIOS e os GARIMPOS por interesse.",
    "ETAPA 2 (DETALHAMENTO POR DIA): gere 4 a 5 atrações REAIS por dia inteiro (3 em dias de chegada/troca), com descrição prática (2 a 4 frases com tempo médio), melhor horário, curiosidade verdadeira, transporte a partir da parada anterior e coordenadas reais em terra firme. Nunca coloque hotel, rodoviária ou aeroporto como atração.",
    "ETAPA 3 (CURADORIA DEDICADA DE RESTAURANTES): inclua 3 a 5 restaurantes REAIS e bem avaliados por dia em diningOptions.",
    DINING_CURATION_PROMPT_RULES,
    "",
    "Retorne APENAS um objeto JSON válido com este formato exato:",
    "{",
    '  "summary": { "aboutDestination": string, "whatYouWillDo": string, "whyDoIt": string },',
    '  "days": [{ "dayNumber": number, "date": string | null, "title": string, "summary": string, "attractions": [{ "orderIndex": number, "name": string, "description": string, "bestTimeToVisit": string, "curiosities": string, "physicalEffortWarning": string | null, "transportTip": string, "wikipediaTitle": string | null, "personaMatch": string | null, "latitude": number, "longitude": number, "address": string, "diningOptions": [{ "name": string, "category": "fast_food" | "cost_benefit" | "must_try" | "fine_dining", "specialty": string, "whyRecommended": string, "closedDay": string | null, "reservationTip": string | null, "priceRange": string, "walkingMinutes": number, "latitude": number, "longitude": number, "address": string }] }] }]',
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
    "Sugira EXATAMENTE 3 destinos turísticos REAIS, consolidados e com vocação turística comprovada (nunca cidades rodoviárias/industriais sem turismo real como Três Rios, Barra Mansa ou Volta Redonda, nunca a própria cidade de origem, e NUNCA invente nomes de locais ou mercados).",
    `Personas:\n${travelersBlock}`,
    `- Cidade de origem (não sugerir a própria cidade): ${originText}`,
    `- Orçamento: ${BUDGET_LABELS[input.constraints.budget]}`,
    `- Locomoção: ${input.constraints.noCar ? "Sem carro (transporte público/voo/ônibus)" : "Com carro disponível"}`,
    `- Duração: ${input.constraints.durationDays} dias`,
    `- Período/clima: ${input.constraints.preferredSeason || "Qualquer boa janela do ano"}`,
    `- Observações: ${input.constraints.extraNotes || "Nenhuma"}`,
    `- Diversidade: ${excludeBlock}`,
    "",
    "Zero emojis em todo o texto. Retorne APENAS um objeto JSON válido em português do Brasil com este formato exato:",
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
