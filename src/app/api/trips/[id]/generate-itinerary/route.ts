import { NextResponse } from "next/server";
import { generateAndPersistItinerary } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import {
  getSelectedHotel,
  getSelectedHotels,
  inferHotelCity,
} from "@/domain/trip";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { refineCoastalAttractionCoordinates } from "@/infrastructure/places/refine-coordinates";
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
      action: "generate_itinerary",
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

        const itineraryRepo = new SupabaseItineraryRepository(supabase);
        const travelerRepo = new SupabaseTravelerRepository(supabase);
        const aiRepo = new SupabaseAiRepository(supabase);

        const [travelers, agencyExcerpt] = await Promise.all([
          travelerRepo.listByTrip(user.id, tripId),
          aiRepo.getAgencyItineraryExcerpts(user.id, tripId),
        ]);

        const hotel = getSelectedHotel(trip.hotelOptions);
        const selectedHotels = getSelectedHotels(trip.hotelOptions).map((h) => {
          const hasValidCoords =
            h.latitude !== null &&
            h.longitude !== null &&
            !(h.latitude === 0 && h.longitude === 0);
          return {
            name: h.hotelName,
            city: inferHotelCity(h),
            address: h.address,
            checkIn: h.checkIn,
            checkOut: h.checkOut,
            latitude: hasValidCoords ? h.latitude : null,
            longitude: hasValidCoords ? h.longitude : null,
          };
        });

        return generateAndPersistItinerary(
          {
            aiProvider,
            itineraryRepo,
            aiRepo,
            refineCoordinates: (days, meta) =>
              refineCoastalAttractionCoordinates(days, {
                ...meta,
                isMock: aiProvider.isMock,
              }),
          },
          {
            userId: user.id,
            tripId,
            input: {
              tripTitle: trip.title,
              destination: trip.destination,
              country: trip.country,
              startDate: trip.startDate,
              endDate: trip.endDate,
              selectedHotel: hotel
                ? {
                    name: hotel.hotelName,
                    address: hotel.address,
                    latitude:
                      hotel.latitude !== null &&
                      hotel.longitude !== null &&
                      !(hotel.latitude === 0 && hotel.longitude === 0)
                        ? hotel.latitude
                        : null,
                    longitude:
                      hotel.latitude !== null &&
                      hotel.longitude !== null &&
                      !(hotel.latitude === 0 && hotel.longitude === 0)
                        ? hotel.longitude
                        : null,
                  }
                : null,
              selectedHotels,
              travelers: travelers.map((t) => ({
                name: t.name,
                age: t.age,
                professionInterests: t.professionInterests,
                mobilityLevel: t.mobilityLevel,
                mobilityNotes: t.mobilityNotes,
                dietaryPreferences: t.dietaryPreferences,
              })),
              agencyItineraryExcerpt: agencyExcerpt,
            },
          }
        );
      },
      { dedupeCompleted: Boolean(clientKey), ttlMs: 15_000 }
    );

    return NextResponse.json({ ...result, deduplicated });
  } catch (err) {
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/trips/[id]/generate-itinerary code=${friendly.code} status=${friendly.status}`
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
