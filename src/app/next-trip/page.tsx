import { redirect } from "next/navigation";
import { listUserTravelers } from "@/application/phase2-use-cases";
import { listUserTrips } from "@/application/trip-use-cases";
import type { NextTripSuggestionRecord } from "@/domain/next-trip";
import { findLastTripProfile } from "@/domain/trip";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseNextTripRepository } from "@/infrastructure/supabase/next-trip-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { NextTripPanel } from "@/components/next-trip/NextTripPanel";

export const dynamic = "force-dynamic";

export default async function NextTripPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const travelerRepo = new SupabaseTravelerRepository(supabase);
  const nextTripRepo = new SupabaseNextTripRepository(supabase);
  const tripRepo = new SupabaseTripRepository(supabase);

  const [travelers, trips] = await Promise.all([
    listUserTravelers(travelerRepo, user.id).catch(() => []),
    listUserTrips(tripRepo, user.id).catch(() => []),
  ]);
  const lastTripProfile = findLastTripProfile(trips);
  let records: NextTripSuggestionRecord[] = [];
  let migrationWarning: string | null = null;

  try {
    records = await nextTripRepo.listByUser(user.id);
  } catch (err) {
    console.warn(
      `[ViTrip NextTrip] Failed to load saved suggestions: ${
        err instanceof Error ? err.message : "unknown error"
      }`
    );
    migrationWarning =
      "Não foi possível carregar seu histórico salvo agora. Você ainda pode gerar novas sugestões abaixo.";
  }

  return (
    <div className="min-h-screen bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />
      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-16"
      >
        {migrationWarning ? (
          <div
            role="status"
            className="mb-5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs font-medium text-[var(--vitrip-text)]"
          >
            {migrationWarning}
          </div>
        ) : null}

        <NextTripPanel
          mode="auth"
          travelers={travelers.map((t) => ({
            id: t.id,
            name: t.name,
            age: t.age,
            mobilityLevel: t.mobilityLevel,
          }))}
          initialProfile={lastTripProfile}
          initialRecords={records}
        />
      </main>
      <MobileBottomNav />
    </div>
  );
}
