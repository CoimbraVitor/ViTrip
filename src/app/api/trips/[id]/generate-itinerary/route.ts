import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { generateItineraryRequestSchema } from "@/application/phase3-schemas";
import {
  commitStagedItinerary,
  generateAndPersistItinerary,
} from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveDayCityMap } from "@/domain/existence-gate";
import {
  getSelectedHotel,
  getSelectedHotels,
  inferHotelCity,
  resolveTripTravelersContext,
} from "@/domain/trip";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { verifyItineraryExistence } from "@/infrastructure/places/existence-gate";
import { refineCoastalAttractionCoordinates } from "@/infrastructure/places/refine-coordinates";
import {
  fetchDestinationClassics,
  searchInterestPlaces,
} from "@/infrastructure/places/wikidata-client";
import { enrichItineraryWithVerifiedPhotos } from "@/infrastructure/places/wikimedia-photo-client";
import { fetchWikivoyageCityGuides } from "@/infrastructure/places/wikivoyage-client";
import {
  buildIdempotencyKey,
  runIdempotent,
} from "@/infrastructure/security/idempotency";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseDestinationGuidesCacheRepository } from "@/infrastructure/supabase/destination-guides-cache-repository";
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

    let rawBody: unknown = {};
    try {
      const text = await request.text();
      if (text.trim()) rawBody = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "Corpo JSON inválido.", code: "validation" },
        { status: 400 }
      );
    }
    const parsedReq = generateItineraryRequestSchema.parse(rawBody);

    const clientKey = request.headers.get("x-idempotency-key");
    const isStageOnly =
      parsedReq.stageOnly === true || parsedReq.persist === false;
    const stageSuffix = isStageOnly ? ":staged" : "";
    const actionKey =
      parsedReq.mode === "commit_staged"
        ? `generate_itinerary:commit_staged:${(parsedReq.stagedDays ?? []).map((d) => d.dayNumber).join("-")}`
        : parsedReq.mode === "replace_day"
          ? `generate_itinerary:replace_day:${parsedReq.targetDayNumber ?? "none"}${stageSuffix}`
          : parsedReq.mode === "replace_batch"
            ? `generate_itinerary:replace_batch:${(parsedReq.targetDayNumbers ?? []).join("-")}${stageSuffix}`
            : `generate_itinerary:${parsedReq.mode}${stageSuffix}`;

    const idempotencyKey = buildIdempotencyKey({
      userId: user.id,
      tripId,
      action: actionKey,
      clientKey,
    });

    const { result, deduplicated } = await runIdempotent(
      idempotencyKey,
      async () => {
        const itineraryRepo = new SupabaseItineraryRepository(supabase);
        const aiRepo = new SupabaseAiRepository(supabase);

        if (parsedReq.mode === "commit_staged") {
          const committed = await commitStagedItinerary(
            {
              itineraryRepo,
              aiRepo,
            },
            {
              userId: user.id,
              tripId,
              startDate: trip.startDate,
              stagedDays: parsedReq.stagedDays ?? [],
              summary: parsedReq.summary ?? null,
              replaceExisting: parsedReq.replaceExisting ?? "fill_missing",
            }
          );
          return {
            ...committed,
            usedMockAi: false,
            degraded: false,
            degradedReason: null,
          };
        }

        const settingsRepo = new SupabaseUserSettingsRepository(supabase);
        const aiProvider = await resolveAiProviderForUser(
          settingsRepo,
          user.id,
          user.email
        );

        const travelerRepo = new SupabaseTravelerRepository(supabase);
        const guidesCacheRepo = new SupabaseDestinationGuidesCacheRepository(
          supabase
        );

        const [travelers, agencyExcerpt] = await Promise.all([
          travelerRepo.listByTrip(user.id, tripId).catch(() => []),
          aiRepo.getAgencyItineraryExcerpts(user.id, tripId),
        ]);
        const resolvedTravelers = resolveTripTravelersContext(
          trip.tripProfile,
          travelers
        );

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
            fetchWikivoyage: (destinations) =>
              fetchWikivoyageCityGuides(destinations.join(" / "), {
                isMock: aiProvider.isMock,
              }),
            fetchClassics: (destinations) =>
              fetchDestinationClassics({
                destinations,
                cache: guidesCacheRepo,
                isMock: aiProvider.isMock,
              }),
            searchInterestPlaces: ({ destinations, country, interests }) =>
              searchInterestPlaces({
                destinations,
                country,
                interests,
                isMock: aiProvider.isMock,
              }),
            verifyExistence: async (days, meta) => {
              const resolvedFromTrip = resolveDayCityMap({
                days,
                startDate: trip.startDate,
                destination: meta.destination,
                country: meta.country,
                tripLegs: trip.tripLegs ?? null,
                hotelOptions: trip.hotelOptions,
              });
              const dayCityByDayNumber = {
                ...resolvedFromTrip,
                ...meta.dayCityByDayNumber,
              };
              const gated = await verifyItineraryExistence(days, {
                destination: meta.destination,
                country: meta.country,
                classics: meta.classics,
                interestPlaces: meta.interestPlaces,
                wikivoyageSeeExcerpt: meta.wikivoyageSeeExcerpt,
                wikivoyageEatExcerpt: meta.wikivoyageEatExcerpt,
                dayCityByDayNumber,
                isMock: aiProvider.isMock,
              });
              return gated.days;
            },
            enrichPhotos: (days, meta) =>
              enrichItineraryWithVerifiedPhotos(days, {
                destination: meta.destination,
                isMock: aiProvider.isMock,
              }),
            refineCoordinates: (days, meta) =>
              refineCoastalAttractionCoordinates(days, {
                ...meta,
                isMock: aiProvider.isMock,
              }),
          },
          {
            userId: user.id,
            tripId,
            tripProfile: trip.tripProfile ?? null,
            mode: parsedReq.mode,
            targetDayNumber: parsedReq.targetDayNumber,
            targetDayNumbers: parsedReq.targetDayNumbers,
            replaceExisting: parsedReq.replaceExisting,
            persist: parsedReq.persist,
            stageOnly: parsedReq.stageOnly,
            skipGrounding: parsedReq.skipGrounding,
            isFirstBatch: parsedReq.isFirstBatch,
            otherDaysAttractionNames: parsedReq.otherDaysAttractionNames,
            tripHotelNames: trip.hotelOptions.map((h) => h.hotelName),
            input: {
              tripTitle: trip.title,
              destination: trip.destination,
              country: trip.country,
              startDate: trip.startDate,
              endDate: trip.endDate,
              tripLegs: trip.tripLegs ?? null,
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
              travelers: resolvedTravelers,
              agencyItineraryExcerpt: agencyExcerpt,
            },
          }
        );
      },
      { dedupeCompleted: Boolean(clientKey), ttlMs: 15_000 }
    );

    return NextResponse.json({ ...result, deduplicated });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: err.issues[0]?.message ?? "Parâmetros de geração inválidos.",
          code: "validation",
        },
        { status: 400 }
      );
    }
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
