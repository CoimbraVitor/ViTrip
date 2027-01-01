export type BudgetLevel = "low" | "moderate" | "flexible";

export interface NextTripConstraints {
  budget: BudgetLevel;
  noCar: boolean;
  durationDays: number;
  originCity?: string;
  preferredSeason: string;
  extraNotes: string;
}

export interface NextTripActivity {
  name: string;
  description: string;
  estimatedCost: string;
  mapsQuery?: string;
}

export interface NextTripBudgetBreakdown {
  transport: string;
  lodging: string;
  foodAndActivities: string;
  totalPerPerson: string;
}

export interface NextTripSource {
  title: string;
  url: string;
}

export interface NextTripOption {
  destination: string;
  country: string;
  bestDates: string;
  estimatedBudget: string;
  howToGetThere?: string;
  transportEstimate?: string;
  budgetBreakdown?: NextTripBudgetBreakdown;
  concreteActivities?: NextTripActivity[];
  justification: string;
  personaHighlights: string;
  mobilityFit: string;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  sources?: NextTripSource[];
}

export interface NextTripSuggestionRecord {
  id: string;
  userId: string;
  travelerIds: string[];
  constraints: NextTripConstraints;
  suggestions: NextTripOption[];
  createdAt: string;
}

export interface NextTripPromptInput {
  travelers: Array<{
    name: string;
    age: number;
    professionInterests: string;
    mobilityLevel: string;
    mobilityNotes: string;
    dietaryPreferences: string;
  }>;
  constraints: NextTripConstraints;
  excludeDestinations?: string[];
}

export interface NextTripRepositoryPort {
  listByUser(userId: string): Promise<NextTripSuggestionRecord[]>;
  save(params: {
    userId: string;
    travelerIds: string[];
    constraints: NextTripConstraints;
    suggestions: NextTripOption[];
  }): Promise<NextTripSuggestionRecord>;
  remove(userId: string, recordId: string): Promise<void>;
}

export const BUDGET_LABELS: Record<BudgetLevel, string> = {
  low: "Orçamento baixo",
  moderate: "Orçamento moderado",
  flexible: "Flexível / Conforto",
};

export function collectRecentSuggestedDestinations(
  records: readonly NextTripSuggestionRecord[],
  maxRecords = 5
): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const rec of records.slice(0, maxRecords)) {
    for (const opt of rec.suggestions) {
      const name = opt.destination.trim();
      const key = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(name);
    }
  }
  return list;
}

export function summarizeConstraints(constraints: NextTripConstraints): string {
  const parts = [
    BUDGET_LABELS[constraints.budget],
    `${constraints.durationDays} dias`,
    constraints.noCar ? "Sem carro (transporte público/a pé)" : "Com carro",
  ];
  if (constraints.originCity?.trim()) {
    parts.push(`Saindo de ${constraints.originCity.trim()}`);
  }
  if (constraints.preferredSeason) parts.push(constraints.preferredSeason);
  if (constraints.extraNotes) parts.push(constraints.extraNotes);
  return parts.join(" · ");
}

function foldDestinationKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Towns/industrial hubs without established leisure tourist vocation that LLMs frequently
 * hallucinate as "nearby cheap trips" (e.g. highway neighbors of Juiz de Fora / SP / RJ).
 */
const NON_TOURIST_TRANSIT_CITIES = new Set([
  "tres rios",
  "barra mansa",
  "volta redonda",
  "paraiba do sul",
  "sapucaia",
  "matias barbosa",
  "bicas",
  "santos dumont",
  "barbacena",
  "conselheiro lafaiete",
  "contagem",
  "betim",
  "ribeirao das neves",
  "duque de caxias",
  "nova iguacu",
  "sao goncalo",
  "belford roxo",
  "queimados",
  "nilopolis",
  "guarulhos",
  "osasco",
  "carapicuiba",
  "diadema",
  "maua",
  "ferraz de vasconcelos",
  "itaquaquecetuba",
  "resende",
  "barra do pirai",
  "valenca",
  "muriae",
  "uba",
  "cataguases",
  "leopoldina",
  "alem paraiba",
]);

/**
 * Consolidated tourist destinations verified across Brazil & international classics.
 * Used deterministically alongside live Wikivoyage/Wikidata sitelinks checks.
 */
export const VERIFIED_TOURIST_DESTINATIONS: ReadonlySet<string> = new Set([
  "tiradentes",
  "sao joao del rei",
  "ouro preto",
  "mariana",
  "inhotim",
  "brumadinho",
  "belo horizonte",
  "diamantina",
  "capitolio",
  "monte verde",
  "pocos de caldas",
  "sao lourenco",
  "caxambu",
  "carrancas",
  "serra do cipo",
  "visconde de maua",
  "penedo",
  "itatiaia",
  "petropolis",
  "teresopolis",
  "nova friburgo",
  "paraty",
  "cunha",
  "angra dos reis",
  "ilha grande",
  "buzios",
  "armacao dos buzios",
  "cabo frio",
  "arraial do cabo",
  "rio de janeiro",
  "campos do jordao",
  "ilhabela",
  "ubatuba",
  "sao sebastiao",
  "holambra",
  "sao paulo",
  "curitiba",
  "morretes",
  "foz do iguacu",
  "gramado",
  "canela",
  "bento goncalves",
  "vale dos vinhedos",
  "cambara do sul",
  "florianopolis",
  "balneario camboriu",
  "blumenau",
  "bombinhas",
  "bonito",
  "pantanal",
  "chapada dos veadeiros",
  "alto paraiso",
  "pirenopolis",
  "caldas novas",
  "brasilia",
  "salvador",
  "morro de sao paulo",
  "boipeba",
  "itacare",
  "porto seguro",
  "arraial d ajuda",
  "trancoso",
  "chapada diamantina",
  "lencois",
  "recife",
  "olinda",
  "porto de galinhas",
  "maragogi",
  "maceio",
  "sao miguel dos milagres",
  "natal",
  "pipa",
  "joao pessoa",
  "fortaleza",
  "jericoacoara",
  "lencois maranhenses",
  "barreirinhas",
  "sao luis",
  "fernando de noronha",
  "belem",
  "alter do chao",
  "manaus",
  "vitoria",
  "domingos martins",
  "montevideu",
  "montevideo",
  "colonia do sacramento",
  "punta del este",
  "buenos aires",
  "bariloche",
  "mendoza",
  "ushuaia",
  "el calafate",
  "salta",
  "santiago",
  "vale de casablanca",
  "valparaiso",
  "san pedro de atacama",
  "pucon",
  "cusco",
  "machu picchu",
  "lima",
  "cartagena",
  "bogota",
  "medellin",
  "lisboa",
  "porto",
  "sintra",
  "algarve",
  "paris",
  "londres",
  "roma",
  "florenca",
  "veneza",
  "milao",
  "madri",
  "barcelona",
  "sevilha",
  "amsterda",
  "praga",
  "viena",
  "toquio",
  "quioto",
  "nova york",
]);

const INVENTED_ACTIVITY_RE =
  /\b(mercado\s+municipal\s+de\s+tres\s+rios|atracao\s+ficticia|restaurante\s+exemplo|local\s+inventado|parque\s+imaginario)\b/i;

export function extractCityTokensFromDestination(destination: string): string[] {
  return destination
    .replace(/\([^)]*\)/g, " ")
    .split(/[&,/·+\-–]|\be\b/i)
    .map((part) => foldDestinationKey(part))
    .filter((part) => part.length >= 3);
}

export function isSameAsOriginCity(
  destination: string,
  originCity?: string
): boolean {
  const originKey = foldDestinationKey(
    (originCity ?? "").split(/[,-]/)[0] ?? ""
  );
  if (originKey.length < 3) return false;
  const destKey = foldDestinationKey(destination);
  if (destKey === originKey || destKey.includes(originKey)) return true;
  return extractCityTokensFromDestination(destination).some(
    (tok) => tok === originKey
  );
}

export function isNonTouristTransitCity(destination: string): boolean {
  const destKey = foldDestinationKey(destination);
  if (NON_TOURIST_TRANSIT_CITIES.has(destKey)) return true;
  const parts = extractCityTokensFromDestination(destination);
  if (parts.length === 0) return true;
  return parts.some((p) => NON_TOURIST_TRANSIT_CITIES.has(p));
}

export function isInVerifiedTouristCatalog(destination: string): boolean {
  const destKey = foldDestinationKey(destination);
  if (VERIFIED_TOURIST_DESTINATIONS.has(destKey)) return true;
  for (const known of VERIFIED_TOURIST_DESTINATIONS) {
    if (destKey.includes(known)) return true;
  }
  return false;
}

export function hasInventedActivityInOption(option: NextTripOption): boolean {
  for (const act of option.concreteActivities ?? []) {
    const key = foldDestinationKey(`${act.name} ${act.mapsQuery ?? ""}`);
    if (INVENTED_ACTIVITY_RE.test(key)) return true;
  }
  return false;
}

export interface TouristVocationEvidence {
  hasWikivoyageGuide?: boolean;
  wikidataSitelinks?: number;
}

export function evaluateNextTripOptionVocation(
  option: NextTripOption,
  params: {
    originCity?: string;
    evidence?: TouristVocationEvidence;
  } = {}
): { valid: boolean; reason?: string } {
  if (isSameAsOriginCity(option.destination, params.originCity)) {
    return { valid: false, reason: "Destino coincide com a cidade de origem." };
  }
  if (isNonTouristTransitCity(option.destination)) {
    return {
      valid: false,
      reason: "Cidade sem vocação turística consolidada.",
    };
  }
  if (hasInventedActivityInOption(option)) {
    return {
      valid: false,
      reason: "Contém local inventado nas atividades sugeridas.",
    };
  }

  const inCatalog = isInVerifiedTouristCatalog(option.destination);
  const hasGuide = Boolean(params.evidence?.hasWikivoyageGuide);
  const sitelinks = params.evidence?.wikidataSitelinks ?? 0;

  if (inCatalog || hasGuide || sitelinks >= 15) {
    return { valid: true };
  }

  // If external verification was explicitly performed and returned neither guide nor sitelinks
  if (params.evidence !== undefined) {
    return {
      valid: false,
      reason:
        "Destino sem comprovação de relevância turística (Wikivoyage/Wikidata).",
    };
  }

  return {
    valid: false,
    reason: "Destino fora da lista verificada e sem comprovação externa.",
  };
}
