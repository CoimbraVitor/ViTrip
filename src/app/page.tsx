import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing/LandingPage";
import { isSupabaseConfigured } from "@/infrastructure/supabase/config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ViTrip · Monte seu roteiro com a sua IA",
  description:
    "Planejador de viagens open-source com mapa interativo, guia de restaurantes, passaporte e carteira offline usando sua própria chave de IA.",
};

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/trips");
    }
  }

  return <LandingPage />;
}
