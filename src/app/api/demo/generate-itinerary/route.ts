import { NextResponse } from "next/server";
import { MockAiAdapter } from "@/infrastructure/ai/mock-ai-adapter";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";

/**
 * Zero-token demo itinerary generation endpoint (complements an extra day without spending Gemini tokens).
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    nextDayNumber?: number;
  };
  const targetDay = Math.max(
    1,
    Math.min(7, Number(body.nextDayNumber) || DEMO_TRIP_BUNDLE.days.length + 1)
  );

  const mockAi = new MockAiAdapter();
  const trip = DEMO_TRIP_BUNDLE.trip;
  const bundle = await mockAi.generateItinerary({
    tripTitle: trip.title,
    destination: trip.destination,
    country: trip.country,
    startDate: trip.startDate,
    endDate: trip.endDate,
    targetDayNumbers: [targetDay],
    selectedHotel: {
      name: "Hotel Chiado Terraço & Jardim",
      address: "Rua Garrett, Lisboa",
      latitude: 38.7106,
      longitude: -9.1411,
    },
    travelers: DEMO_TRIP_BUNDLE.travelers.map((t) => ({
      name: t.name,
      age: t.age,
      professionInterests: t.professionInterests,
      mobilityLevel: t.mobilityLevel,
      mobilityNotes: t.mobilityNotes,
      dietaryPreferences: t.dietaryPreferences,
    })),
    agencyItineraryExcerpt: null,
  });

  const generatedDays = bundle.days.map((d) => ({
    id: `demo-ai-day-${d.dayNumber}`,
    dayNumber: d.dayNumber,
    date: d.date,
    title: d.title,
    summary: d.summary,
    attractions: d.attractions.map((a, aIdx) => ({
      id: `demo-ai-attr-${d.dayNumber}-${aIdx + 1}`,
      ...a,
      visited: false,
      diningOptions: a.diningOptions.map((food, fIdx) => ({
        id: `demo-ai-food-${d.dayNumber}-${aIdx + 1}-${fIdx + 1}`,
        ...food,
      })),
    })),
  }));

  return NextResponse.json({
    days: generatedDays,
    summary: bundle.summary,
    usedMockAi: true,
  });
}
