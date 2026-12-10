import type { AiProviderPort } from "@/domain/ai";
import {
  collectRecentSuggestedDestinations,
  type NextTripConstraints,
  type NextTripRepositoryPort,
  type NextTripSuggestionRecord,
} from "@/domain/next-trip";
import type { TravelerProfile } from "@/domain/traveler";
import { nextTripAiResponseSchema } from "./phase4-schemas";

export async function generateAndPersistNextTrip(
  deps: {
    aiProvider: AiProviderPort;
    nextTripRepo: NextTripRepositoryPort;
  },
  params: {
    userId: string;
    selectedTravelers: TravelerProfile[];
    constraints: NextTripConstraints;
  }
): Promise<{ record: NextTripSuggestionRecord; usedMockAi: boolean }> {
  // Fetch recent history so the AI avoids repeating the exact same 3 cities across generations
  let excludeDestinations: string[] = [];
  try {
    const existing = await deps.nextTripRepo.listByUser(params.userId);
    excludeDestinations = collectRecentSuggestedDestinations(existing, 4);
  } catch {
    excludeDestinations = [];
  }

  const raw = await deps.aiProvider.suggestNextTrips({
    travelers: params.selectedTravelers.map((t) => ({
      name: t.name,
      age: t.age,
      professionInterests: t.professionInterests,
      mobilityLevel: t.mobilityLevel,
      mobilityNotes: t.mobilityNotes,
      dietaryPreferences: t.dietaryPreferences,
    })),
    constraints: params.constraints,
    excludeDestinations,
  });

  const validated = nextTripAiResponseSchema.parse({ suggestions: raw });

  const record = await deps.nextTripRepo.save({
    userId: params.userId,
    travelerIds: params.selectedTravelers.map((t) => t.id),
    constraints: params.constraints,
    suggestions: validated.suggestions,
  });

  return { record, usedMockAi: deps.aiProvider.isMock };
}
