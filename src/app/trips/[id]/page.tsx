import { notFound, redirect } from "next/navigation";
import {
  listTripItinerary,
  listTripTravelers,
  listUserTravelers,
} from "@/application/phase2-use-cases";
import { getUserTripDetails } from "@/application/trip-use-cases";
import type { TripAlert, TripDocument } from "@/domain/ai";
import type { ItineraryDay } from "@/domain/itinerary";
import type { TravelerProfile } from "@/domain/traveler";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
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

  const itineraryRepo = new SupabaseItineraryRepository(supabase);
  const travelerRepo = new SupabaseTravelerRepository(supabase);
  const aiRepo = new SupabaseAiRepository(supabase);

  let itineraryDays: ItineraryDay[] = [];
  let linkedTravelers: TravelerProfile[] = [];
  let allTravelers: TravelerProfile[] = [];
  let alerts: TripAlert[] = [];
  let documents: TripDocument[] = [];
  let phase2Warning: string | null = null;

  try {
    [itineraryDays, linkedTravelers, allTravelers] = await Promise.all([
      listTripItinerary(itineraryRepo, user.id, id),
      listTripTravelers(travelerRepo, user.id, id),
      listUserTravelers(travelerRepo, user.id),
    ]);
  } catch {
    phase2Warning =
      "Tabelas de Personas e Roteiro aguardando migration no Supabase.";
  }

  try {
    [alerts, documents] = await Promise.all([
      aiRepo.listAlerts(user.id, id),
      aiRepo.listDocuments(user.id, id),
    ]);
  } catch {
    phase2Warning =
      "Tabelas de IA Auditora e RAG (pgvector) aguardando aplicação da migration da Fase 3 no Supabase.";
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
        alerts={alerts}
        documents={documents}
        phase2Warning={phase2Warning}
      />
    </div>
  );
}
