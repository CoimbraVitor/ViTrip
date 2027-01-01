import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing/LandingPage";
import { isSupabaseConfigured } from "@/infrastructure/supabase/config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "ViTrip · Seu assistente editorial de viagem",
  },
  description:
    "Planejador de viagens open-source com mapa interativo, guia gastronômico, passaporte e carteira offline usando sua própria chave de IA.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "ViTrip",
    title: "ViTrip · Seu assistente editorial de viagem",
    description:
      "Planejador de viagens open-source com mapa interativo, guia gastronômico, passaporte e carteira offline usando sua própria chave de IA.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "ViTrip · Seu assistente editorial de viagem",
      },
    ],
  },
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
