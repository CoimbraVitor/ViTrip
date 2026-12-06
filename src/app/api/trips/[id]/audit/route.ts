import { NextResponse } from "next/server";
import { runItineraryAuditAndPersist } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseItineraryRepository } from "@/infrastructure/supabase/itinerary-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await context.params;
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const tripRepo = new SupabaseTripRepository(supabase);
    const trip = await tripRepo.getById(user.id, tripId);
    if (!trip) {
      return NextResponse.json(
        { error: "Viagem não encontrada." },
        { status: 404 }
      );
    }

    const settingsRepo = new SupabaseUserSettingsRepository(supabase);
    const aiProvider = await resolveAiProviderForUser(
      settingsRepo,
      user.id,
      user.email
    );

    const travelerRepo = new SupabaseTravelerRepository(supabase);
    const itineraryRepo = new SupabaseItineraryRepository(supabase);
    const aiRepo = new SupabaseAiRepository(supabase);

    const [travelers, days, agencyExcerpt] = await Promise.all([
      travelerRepo.listByTrip(user.id, tripId),
      itineraryRepo.listDaysByTrip(user.id, tripId),
      aiRepo.getAgencyItineraryExcerpts(user.id, tripId),
    ]);

    const itinerarySummary = days
      .map(
        (d) =>
          `Dia ${d.dayNumber} (${d.title}): ${d.attractions.map((a) => a.name).join(", ") || d.summary}`
      )
      .join("\n");

    const result = await runItineraryAuditAndPersist(
      { aiProvider, aiRepo },
      {
        userId: user.id,
        tripId,
        context: {
          tripTitle: trip.title,
          destination: trip.destination,
          country: trip.country,
          startDate: trip.startDate,
          endDate: trip.endDate,
          travelers: travelers.map((t) => ({
            name: t.name,
            age: t.age,
            professionInterests: t.professionInterests,
            mobilityLevel: t.mobilityLevel,
            mobilityNotes: t.mobilityNotes,
            dietaryPreferences: t.dietaryPreferences,
          })),
          itinerarySummary,
          agencyItineraryExcerpt: agencyExcerpt,
        },
      }
    );

    return NextResponse.json(result);
  } catch (err) {
    const friendly = classifyAiError(err);
    return NextResponse.json(
      {
        error: friendly.message,
        actionHint: friendly.actionHint,
        code: friendly.code,
        needsSettings: friendly.needsSettings,
      },
      { status: friendly.status }
    );
  }
}
