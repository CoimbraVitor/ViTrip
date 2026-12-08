import { notFound, redirect } from "next/navigation";
import {
  listTripItinerary,
  listTripTravelers,
  listUserTravelers,
} from "@/application/phase2-use-cases";
import { getUserTripDetails } from "@/application/trip-use-cases";
import type { TripAlert, TripDocument, TripEditorialSummary } from "@/domain/ai";
import type { ItineraryDay } from "@/domain/itinerary";
import type { ExchangeRate, TripWeatherSnapshot } from "@/domain/travel-pulse";
import type { TravelerProfile } from "@/domain/traveler";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseItineraryRepository } from "@/infrastructure/supabase/itinerary-repository";
import { SupabaseTravelPulseReader } from "@/infrastructure/supabase/travel-pulse-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { TripDetailClient } from "@/components/trips/TripDetailClient";

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const tripRepo = new SupabaseTripRepository(supabase);
  const trip = await getUserTripDetails(tripRepo, user.id, id);

  if (!trip) {
    notFound();
  }

  const itineraryRepo = new SupabaseItineraryRepository(supabase);
  const travelerRepo = new SupabaseTravelerRepository(supabase);
  const aiRepo = new SupabaseAiRepository(supabase);
  const pulseReader = new SupabaseTravelPulseReader(supabase);

  const [
    daysRes,
    linkedRes,
    allRes,
    alertsRes,
    docsRes,
    summaryRes,
    ratesRes,
    weatherRes,
  ] = await Promise.allSettled([
    listTripItinerary(itineraryRepo, user.id, id),
    listTripTravelers(travelerRepo, user.id, id),
    listUserTravelers(travelerRepo, user.id),
    aiRepo.listAlerts(user.id, id),
    aiRepo.listDocuments(user.id, id),
    aiRepo.getEditorialSummary(user.id, id),
    pulseReader.listExchangeRates(),
    pulseReader.getTripWeather(user.id, id),
  ]);

  const itineraryDays: ItineraryDay[] =
    daysRes.status === "fulfilled" ? daysRes.value : [];
  const linkedTravelers: TravelerProfile[] =
    linkedRes.status === "fulfilled" ? linkedRes.value : [];
  const allTravelers: TravelerProfile[] =
    allRes.status === "fulfilled" ? allRes.value : [];
  const alerts: TripAlert[] =
    alertsRes.status === "fulfilled" ? alertsRes.value : [];
  const documents: TripDocument[] =
    docsRes.status === "fulfilled" ? docsRes.value : [];
  const editorialSummary: TripEditorialSummary | null =
    summaryRes.status === "fulfilled" ? summaryRes.value : null;
  const exchangeRates: ExchangeRate[] =
    ratesRes.status === "fulfilled" ? ratesRes.value : [];
  const tripWeather: TripWeatherSnapshot | null =
    weatherRes.status === "fulfilled" ? weatherRes.value : null;

  const phase2Warning =
    daysRes.status === "rejected" ||
    linkedRes.status === "rejected" ||
    alertsRes.status === "rejected" ||
    docsRes.status === "rejected"
      ? "Algumas tabelas ainda aguardam aplicação das migrations no Supabase."
      : null;

  return (
    <div className="min-h-screen bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />
      <TripDetailClient
        trip={trip}
        itineraryDays={itineraryDays}
        linkedTravelers={linkedTravelers}
        allTravelers={allTravelers}
        alerts={alerts}
        documents={documents}
        initialSummary={editorialSummary}
        exchangeRates={exchangeRates}
        tripWeather={tripWeather}
        phase2Warning={phase2Warning}
      />
      <MobileBottomNav />
    </div>
  );
}
