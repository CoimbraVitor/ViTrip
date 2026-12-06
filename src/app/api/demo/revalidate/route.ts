import { NextResponse } from "next/server";
import { MockAiAdapter } from "@/infrastructure/ai/mock-ai-adapter";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";

/**
 * Zero-token demo revalidation endpoint (always uses MockAiAdapter).
 */
export async function POST() {
  const mockAi = new MockAiAdapter();
  const trip = DEMO_TRIP_BUNDLE.trip;

  const drafts = await mockAi.auditItinerary({
    tripTitle: trip.title,
    destination: trip.destination,
    country: trip.country,
    startDate: trip.startDate,
    endDate: trip.endDate,
    travelers: DEMO_TRIP_BUNDLE.travelers.map((t) => ({
      name: t.name,
      age: t.age,
      professionInterests: t.professionInterests,
      mobilityLevel: t.mobilityLevel,
      mobilityNotes: t.mobilityNotes,
      dietaryPreferences: t.dietaryPreferences,
    })),
    itinerarySummary: DEMO_TRIP_BUNDLE.days
      .map(
        (d) =>
          `Dia ${d.dayNumber} (${d.title}): ${d.attractions.map((a) => a.name).join(", ")}`
      )
      .join("\n"),
    agencyItineraryExcerpt: null,
  });

  const alerts = drafts.map((d, idx) => ({
    id: `demo-reval-${idx + 1}`,
    tripId: trip.id,
    ...d,
    createdAt: new Date().toISOString(),
  }));

  return NextResponse.json({
    alerts,
    usedMockAi: true,
    weatherSource: "mock",
  });
}
