export type BudgetLevel = "low" | "moderate" | "flexible";

export interface NextTripConstraints {
  budget: BudgetLevel;
  noCar: boolean;
  durationDays: number;
  preferredSeason: string;
  extraNotes: string;
}

export interface NextTripOption {
  destination: string;
  country: string;
  bestDates: string;
  estimatedBudget: string;
  justification: string;
  personaHighlights: string;
  mobilityFit: string;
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

export function summarizeConstraints(constraints: NextTripConstraints): string {
  const parts = [
    BUDGET_LABELS[constraints.budget],
    `${constraints.durationDays} dias`,
  ];
  if (constraints.noCar) parts.push("Sem carro (transporte público/a pé)");
  if (constraints.preferredSeason) parts.push(constraints.preferredSeason);
  if (constraints.extraNotes) parts.push(constraints.extraNotes);
  return parts.join(" • ");
}
