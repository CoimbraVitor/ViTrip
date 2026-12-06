import { notFound, redirect } from "next/navigation";
import {
  listTripItinerary,
  listTripTravelers,
  listUserTravelers,
} from "@/application/phase2-use-cases";
import { getUserTripDetails } from "@/application/trip-use-cases";
import type { ItineraryDay } from "@/domain/itinerary";
import type { TravelerProfile } from "@/domain/traveler";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseItineraryRepository } from "@/infrastructure/supabase/itinerary-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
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

  let itineraryDays: ItineraryDay[] = [];
  let linkedTravelers: TravelerProfile[] = [];
  let allTravelers: TravelerProfile[] = [];
  let phase2Warning: string | null = null;

  try {
    const itineraryRepo = new SupabaseItineraryRepository(supabase);
    const travelerRepo = new SupabaseTravelerRepository(supabase);
    [itineraryDays, linkedTravelers, allTravelers] = await Promise.all([
      listTripItinerary(itineraryRepo, user.id, id),
      listTripTravelers(travelerRepo, user.id, id),
      listUserTravelers(travelerRepo, user.id),
    ]);
  } catch {
    phase2Warning =
      "Tabelas de Personas e Roteiro aguardando aplicação da migration da Fase 2 no Supabase.";
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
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
        phase2Warning={phase2Warning}
      />
    </div>
  );
}
