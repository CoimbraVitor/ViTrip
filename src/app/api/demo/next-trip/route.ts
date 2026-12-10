import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { demoNextTripRequestSchema } from "@/application/phase4-schemas";
import { MockAiAdapter } from "@/infrastructure/ai/mock-ai-adapter";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";

/**
 * 100% local zero-token demo endpoint for "Próxima Viagem" exploration.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = demoNextTripRequestSchema.parse(body);

    const selectedTravelers =
      parsed.travelerNames.length > 0
        ? DEMO_TRIP_BUNDLE.travelers.filter((t) =>
            parsed.travelerNames.includes(t.name)
          )
        : DEMO_TRIP_BUNDLE.travelers;

    const mockAi = new MockAiAdapter();
    const suggestions = await mockAi.suggestNextTrips({
      travelers: selectedTravelers.map((t) => ({
        name: t.name,
        age: t.age,
        professionInterests: t.professionInterests,
        mobilityLevel: t.mobilityLevel,
        mobilityNotes: t.mobilityNotes,
        dietaryPreferences: t.dietaryPreferences,
      })),
      constraints: parsed.constraints,
      excludeDestinations: parsed.excludeDestinations,
    });

    return NextResponse.json({
      record: {
        id: `demo-next-${Date.now()}`,
        userId: "demo-user",
        travelerIds: selectedTravelers.map((t) => t.id),
        constraints: parsed.constraints,
        suggestions,
        createdAt: new Date().toISOString(),
      },
      usedMockAi: true,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Parâmetros inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Não foi possível gerar sugestões de demonstração." },
      { status: 500 }
    );
  }
}
