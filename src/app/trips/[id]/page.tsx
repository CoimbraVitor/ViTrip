import { notFound, redirect } from "next/navigation";
import { getUserTripDetails } from "@/application/trip-use-cases";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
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

  const repo = new SupabaseTripRepository(supabase);
  const trip = await getUserTripDetails(repo, user.id, id);

  if (!trip) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />
      <TripDetailClient trip={trip} />
    </div>
  );
}
