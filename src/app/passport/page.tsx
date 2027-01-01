import { redirect } from "next/navigation";
import { listUserTrips } from "@/application/trip-use-cases";
import { buildPassportSummary, type VisitedPlace } from "@/domain/passport";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabasePassportRepository } from "@/infrastructure/supabase/passport-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { PassportClient } from "@/components/passport/PassportClient";

export const dynamic = "force-dynamic";

export default async function PassportPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const tripRepo = new SupabaseTripRepository(supabase);
  const passportRepo = new SupabasePassportRepository(supabase);

  const [tripsResult, placesResult] = await Promise.allSettled([
    listUserTrips(tripRepo, user.id),
    passportRepo.listByUser(user.id),
  ]);

  const trips = tripsResult.status === "fulfilled" ? tripsResult.value : [];
  const visitedPlaces: VisitedPlace[] =
    placesResult.status === "fulfilled" ? placesResult.value : [];

  const summary = buildPassportSummary(trips, visitedPlaces);

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />

      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 py-5 pb-28 md:pb-16"
      >
        <PassportClient summary={summary} />
      </main>

      <MobileBottomNav />
    </div>
  );
}
