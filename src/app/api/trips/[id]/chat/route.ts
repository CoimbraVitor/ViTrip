import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { askTripDocumentsRag } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import {
  buildIdempotencyKey,
  runIdempotent,
} from "@/infrastructure/security/idempotency";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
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

    const body = await request.json();
    const clientKey = request.headers.get("x-idempotency-key");
    const idempotencyKey = buildIdempotencyKey({
      userId: user.id,
      tripId,
      action: "rag_chat",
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
        const aiRepo = new SupabaseAiRepository(supabase);

        return askTripDocumentsRag(
          { aiProvider, aiRepo },
          { tripId, rawQuestion: body }
        );
      },
      { dedupeCompleted: Boolean(clientKey), ttlMs: 10_000 }
    );

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Pergunta inválida.", code: "validation" },
        { status: 400 }
      );
    }
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/trips/[id]/chat code=${friendly.code} status=${friendly.status}`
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
