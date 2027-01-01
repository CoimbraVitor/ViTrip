import type { AiProviderPort } from "@/domain/ai";
import {
  collectRecentSuggestedDestinations,
  evaluateNextTripOptionVocation,
  type NextTripConstraints,
  type NextTripOption,
  type NextTripRepositoryPort,
  type NextTripSuggestionRecord,
  type TouristVocationEvidence,
} from "@/domain/next-trip";
import type { TravelerProfile } from "@/domain/traveler";
import { nextTripAiResponseSchema } from "./phase4-schemas";

export async function filterAndValidateNextTripOptions(params: {
  options: NextTripOption[];
  originCity?: string;
  verifyDestinationVocation?: (dest: {
    destination: string;
    country: string;
  }) => Promise<TouristVocationEvidence>;
}): Promise<{
  valid: NextTripOption[];
  rejectedDestinations: string[];
}> {
  const valid: NextTripOption[] = [];
  const rejectedDestinations: string[] = [];

  for (const opt of params.options) {
    let evidence: TouristVocationEvidence | undefined;
    if (params.verifyDestinationVocation) {
      evidence = await params
        .verifyDestinationVocation({
          destination: opt.destination,
          country: opt.country,
        })
        .catch(() => undefined);
    }
    const verdict = evaluateNextTripOptionVocation(opt, {
      originCity: params.originCity,
      evidence,
    });
    if (verdict.valid) {
      valid.push(opt);
    } else {
      rejectedDestinations.push(opt.destination);
    }
  }

  return { valid, rejectedDestinations };
}

export async function generateAndPersistNextTrip(
  deps: {
    aiProvider: AiProviderPort;
    nextTripRepo: NextTripRepositoryPort;
    verifyDestinationVocation?: (dest: {
      destination: string;
      country: string;
    }) => Promise<TouristVocationEvidence>;
    fallbackSuggestions?: (
      constraints: NextTripConstraints,
      exclude: string[]
    ) => NextTripOption[];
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

  const travelerInputs = params.selectedTravelers.map((t) => ({
    name: t.name,
    age: t.age,
    professionInterests: t.professionInterests,
    mobilityLevel: t.mobilityLevel,
    mobilityNotes: t.mobilityNotes,
    dietaryPreferences: t.dietaryPreferences,
  }));

  const raw = await deps.aiProvider.suggestNextTrips({
    travelers: travelerInputs,
    constraints: params.constraints,
    excludeDestinations,
  });

  const validated = nextTripAiResponseSchema.parse({ suggestions: raw });

  // Tourist vocation filter: reject cities without real tourist vocation or invented activities
  const firstPass = await filterAndValidateNextTripOptions({
    options: validated.suggestions,
    originCity: params.constraints.originCity,
    verifyDestinationVocation: deps.verifyDestinationVocation,
  });

  let finalSuggestions = [...firstPass.valid];

  // If any suggestion failed the tourist vocation filter, retry once excluding rejected names
  if (finalSuggestions.length < 3 && !deps.aiProvider.isMock) {
    try {
      const retryExclude = Array.from(
        new Set([
          ...excludeDestinations,
          ...firstPass.rejectedDestinations,
          ...finalSuggestions.map((s) => s.destination),
        ])
      );
      const retryRaw = await deps.aiProvider.suggestNextTrips({
        travelers: travelerInputs,
        constraints: params.constraints,
        excludeDestinations: retryExclude,
      });
      const retryParsed = nextTripAiResponseSchema.parse({
        suggestions: retryRaw,
      });
      const retryPass = await filterAndValidateNextTripOptions({
        options: retryParsed.suggestions,
        originCity: params.constraints.originCity,
        verifyDestinationVocation: deps.verifyDestinationVocation,
      });
      for (const candidate of retryPass.valid) {
        if (finalSuggestions.length >= 3) break;
        if (
          !finalSuggestions.some(
            (s) =>
              s.destination.toLowerCase() ===
              candidate.destination.toLowerCase()
          )
        ) {
          finalSuggestions.push(candidate);
        }
      }
    } catch {
      // fail-safe into verified fallback below
    }
  }

  // Deterministic verified fallback if still < 3 valid destinations
  if (finalSuggestions.length < 3 && deps.fallbackSuggestions) {
    const excludeForFallback = [
      ...excludeDestinations,
      ...firstPass.rejectedDestinations,
      ...finalSuggestions.map((s) => s.destination),
    ];
    const extras = deps.fallbackSuggestions(
      params.constraints,
      excludeForFallback
    );
    for (const candidate of extras) {
      if (finalSuggestions.length >= 3) break;
      const check = evaluateNextTripOptionVocation(candidate, {
        originCity: params.constraints.originCity,
      });
      if (
        check.valid &&
        !finalSuggestions.some(
          (s) =>
            s.destination.toLowerCase() === candidate.destination.toLowerCase()
        )
      ) {
        finalSuggestions.push(candidate);
      }
    }
  }

  if (finalSuggestions.length === 0) {
    finalSuggestions = validated.suggestions;
  }

  const enrichedSuggestions = deps.enrichDestinationPhoto
    ? await Promise.all(
        finalSuggestions.slice(0, 3).map(async (opt) => {
          if (opt.imageUrl) return opt;
          try {
            const primaryCity =
              opt.destination.split(/[&,/]/)[0]?.trim() || opt.destination;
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
    : finalSuggestions.slice(0, 3);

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
      ? "Pesquisa web em tempo real indisponível nesta geração. Sugestões filtradas por vocação turística."
      : null,
  };
}
