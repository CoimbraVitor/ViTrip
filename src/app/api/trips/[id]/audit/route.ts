import { NextResponse } from "next/server";
import { runItineraryAuditAndPersist } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { getSelectedHotel } from "@/domain/trip";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import {
  buildIdempotencyKey,
  runIdempotent,
} from "@/infrastructure/security/idempotency";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseItineraryRepository } from "@/infrastructure/supabase/itinerary-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";
import { fetchTripWeatherForecast } from "@/infrastructure/weather/open-meteo-client";

export const maxDuration = 60;

export async function POST(
  request: Request,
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

    const clientKey = request.headers.get("x-idempotency-key");
    const idempotencyKey = buildIdempotencyKey({
      userId: user.id,
      tripId,
      action: "revalidate_itinerary",
      clientKey,
    });

    const { result, deduplicated } = await runIdempotent(
      idempotencyKey,
      async () => {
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

        const selectedHotel = getSelectedHotel(trip.hotelOptions);
        const firstAttr = days.flatMap((d) => d.attractions)[0] ?? null;
        const coordLat = selectedHotel?.latitude ?? firstAttr?.latitude ?? null;
        const coordLng = selectedHotel?.longitude ?? firstAttr?.longitude ?? null;

        const weatherForecast = await fetchTripWeatherForecast({
          latitude: coordLat,
          longitude: coordLng,
          startDate: trip.startDate,
          endDate: trip.endDate,
          destination: trip.destination,
          isMock: aiProvider.isMock,
        });

        const itinerarySummary = days
          .map(
            (d) =>
              `Dia ${d.dayNumber} (${d.title}): ${d.attractions.map((a) => a.name).join(", ") || d.summary}`
          )
          .join("\n");

        const auditRes = await runItineraryAuditAndPersist(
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
              weatherForecast,
              hasSelectedHotel: Boolean(selectedHotel),
              selectedHotelName: selectedHotel?.hotelName ?? null,
            },
          }
        );

        return {
          ...auditRes,
          weatherSource: weatherForecast.source,
        };
      },
      { dedupeCompleted: Boolean(clientKey), ttlMs: 15_000 }
    );

    return NextResponse.json({ ...result, deduplicated });
  } catch (err) {
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/trips/[id]/audit code=${friendly.code} status=${friendly.status}`
    );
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
