import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { nextTripRequestSchema } from "@/application/phase4-schemas";
import { generateAndPersistNextTrip } from "@/application/phase4-use-cases";
import { tripProfileSchema } from "@/application/trip-schemas";
import type { AiProviderPort } from "@/domain/ai";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveTripTravelersContext } from "@/domain/trip";
import { getVerifiedFallbackNextTripOptions } from "@/infrastructure/ai/mock-next-trip-catalog";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { verifyDestinationTouristVocation } from "@/infrastructure/places/wikidata-client";
import { fetchVerifiedPlacePhoto } from "@/infrastructure/places/wikimedia-photo-client";
import {
  buildIdempotencyKey,
  runIdempotent,
} from "@/infrastructure/security/idempotency";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseNextTripRepository } from "@/infrastructure/supabase/next-trip-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = nextTripRequestSchema.parse(body);
    const rawQuickProfile =
      body && typeof body === "object" && "tripProfile" in body
        ? (body as Record<string, unknown>).tripProfile
        : null;
    const parsedQuickProfile = rawQuickProfile
      ? tripProfileSchema.parse(rawQuickProfile)
      : null;

    const clientKey = request.headers.get("x-idempotency-key");
    const idempotencyKey = buildIdempotencyKey({
      userId: user.id,
      tripId: "next-trip",
      action: "suggest_next_trip",
      clientKey,
    });

    const { result } = await runIdempotent(
      idempotencyKey,
      async () => {
        const settingsRepo = new SupabaseUserSettingsRepository(supabase);
        const aiProvider = await resolveAiProviderForUser(
          settingsRepo,
          user.id,
          user.email
        );

        const travelerRepo = new SupabaseTravelerRepository(supabase);
        const allTravelers = await travelerRepo
          .listByUser(user.id)
          .catch(() => []);
        const selectedSet = new Set(parsed.travelerIds);
        const selectedTravelers =
          selectedSet.size > 0
            ? allTravelers.filter((t) => selectedSet.has(t.id))
            : parsedQuickProfile
              ? []
              : allTravelers;

        const resolvedTravelerContext = resolveTripTravelersContext(
          parsedQuickProfile,
          selectedTravelers
        );

        const effectiveAiProvider: AiProviderPort = parsedQuickProfile
          ? {
              isMock: aiProvider.isMock,
              providerId: aiProvider.providerId,
              model: aiProvider.model,
              getLastExecutionMeta: () =>
                aiProvider.getLastExecutionMeta?.() ?? null,
              extractTextViaOcrFallback: (buf, name) =>
                aiProvider.extractTextViaOcrFallback(buf, name),
              extractTripDetailsFromPdfText: (text, name) =>
                aiProvider.extractTripDetailsFromPdfText(text, name),
              embedText: (text) => aiProvider.embedText(text),
              auditItinerary: (ctx) => aiProvider.auditItinerary(ctx),
              answerRagQuestion: (q, chunks) =>
                aiProvider.answerRagQuestion(q, chunks),
              generateItinerary: (inp) => aiProvider.generateItinerary(inp),
              suggestNextTrips: (promptInput) =>
                aiProvider.suggestNextTrips({
                  ...promptInput,
                  travelers: resolvedTravelerContext,
                }),
            }
          : aiProvider;

        const nextTripRepo = new SupabaseNextTripRepository(supabase);
        return generateAndPersistNextTrip(
          {
            aiProvider: effectiveAiProvider,
            nextTripRepo,
            verifyDestinationVocation: ({ destination, country }) =>
              verifyDestinationTouristVocation({
                destination,
                country,
                isMock: aiProvider.isMock,
              }),
            fallbackSuggestions: (constraints, exclude) =>
              getVerifiedFallbackNextTripOptions(constraints, exclude),
            enrichDestinationPhoto: ({ destination }) =>
              fetchVerifiedPlacePhoto({
                name: destination,
                cityName: destination,
                isCityQuery: true,
                isMock: aiProvider.isMock,
              }),
          },
          {
            userId: user.id,
            selectedTravelers,
            constraints: parsed.constraints,
          }
        );
      },
      { dedupeCompleted: Boolean(clientKey), ttlMs: 15_000 }
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Parâmetros inválidos.", code: "validation" },
        { status: 400 }
      );
    }
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/next-trip code=${friendly.code} status=${friendly.status}`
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

export async function DELETE(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const recordId = new URL(request.url).searchParams.get("id");
    if (!recordId) {
      return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
    }

    const nextTripRepo = new SupabaseNextTripRepository(supabase);
    await nextTripRepo.remove(user.id, recordId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao remover sugestão.",
      },
      { status: 500 }
    );
  }
}
