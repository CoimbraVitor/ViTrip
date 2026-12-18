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
