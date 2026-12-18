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
    enrichDestinationPhoto?: (params: {
      destination: string;
      country: string;
    }) => Promise<{ imageUrl: string; imageAttribution: string } | null>;
  },
  params: {
    userId: string;
    selectedTravelers: TravelerProfile[];
    constraints: NextTripConstraints;
  }
): Promise<{
  record: NextTripSuggestionRecord;
  usedMockAi: boolean;
  degraded?: boolean;
  degradedReason?: string | null;
}> {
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

  const enrichedSuggestions = deps.enrichDestinationPhoto
    ? await Promise.all(
        validated.suggestions.map(async (opt) => {
          if (opt.imageUrl) return opt;
          try {
            const primaryCity = opt.destination.split(/[&,/]/)[0]?.trim() || opt.destination;
            const photo = await deps.enrichDestinationPhoto!({
              destination: primaryCity,
              country: opt.country,
            });
            if (photo) {
              return {
                ...opt,
                imageUrl: photo.imageUrl,
                imageAttribution: photo.imageAttribution,
              };
            }
          } catch {
            // fail-safe
          }
          return opt;
        })
      )
    : validated.suggestions;

  const hasGroundedSource = enrichedSuggestions.some(
    (opt) => (opt.sources?.length ?? 0) > 0
  );
  const degraded = !deps.aiProvider.isMock && !hasGroundedSource;

  const record = await deps.nextTripRepo.save({
    userId: params.userId,
    travelerIds: params.selectedTravelers.map((t) => t.id),
    constraints: params.constraints,
    suggestions: enrichedSuggestions,
  });

  return {
    record,
    usedMockAi: deps.aiProvider.isMock,
    degraded,
    degradedReason: degraded
      ? "Pesquisa web em tempo real indisponível nesta geração — sugestões criadas com curadoria editorial sem fontes externas anexadas."
      : null,
  };
}
