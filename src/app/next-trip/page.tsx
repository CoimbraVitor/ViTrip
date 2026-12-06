import { redirect } from "next/navigation";
import { listUserTravelers } from "@/application/phase2-use-cases";
import type { NextTripSuggestionRecord } from "@/domain/next-trip";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseNextTripRepository } from "@/infrastructure/supabase/next-trip-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { NextTripPanel } from "@/components/next-trip/NextTripPanel";

export default async function NextTripPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const travelerRepo = new SupabaseTravelerRepository(supabase);
  const nextTripRepo = new SupabaseNextTripRepository(supabase);

  const travelers = await listUserTravelers(travelerRepo, user.id).catch(
    () => []
  );
  let records: NextTripSuggestionRecord[] = [];
  let migrationWarning: string | null = null;

  try {
    records = await nextTripRepo.listByUser(user.id);
  } catch {
    migrationWarning =
      "Tabela next_trip_suggestions aguardando aplicação da migration da Fase 4 no Supabase.";
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />
      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
        {migrationWarning ? (
          <div
            role="status"
            className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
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
          initialRecords={records}
        />
      </main>
    </div>
  );
}
