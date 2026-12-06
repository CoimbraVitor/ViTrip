import { redirect } from "next/navigation";
import { listUserTravelers } from "@/application/phase2-use-cases";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { TravelersManager } from "@/components/travelers/TravelersManager";

export default async function TravelersPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  let travelers: Awaited<ReturnType<typeof listUserTravelers>> = [];
  let loadError: string | null = null;

  try {
    const repo = new SupabaseTravelerRepository(supabase);
    travelers = await listUserTravelers(repo, user.id);
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Não foi possível carregar os viajantes.";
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
        {loadError ? (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] p-5 text-sm text-[var(--vitrip-text)]"
          >
            <p className="font-bold">Migration da Fase 2 pendente no Supabase</p>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : null}
        <TravelersManager travelers={travelers} />
      </main>
      <MobileBottomNav />
    </div>
  );
}
