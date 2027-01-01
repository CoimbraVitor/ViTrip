import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import { DemoTripExplorer } from "@/components/demo/DemoTripExplorer";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";

const DEMO_TITLE = "Demonstração · Lisboa e Sintra";
const DEMO_DESCRIPTION =
  "Explore um roteiro completo de Lisboa e Sintra no ViTrip sem criar conta, com mapa interativo, guia gastronômico, passaporte e carteira offline.";

export const metadata: Metadata = {
  title: DEMO_TITLE,
  description: DEMO_DESCRIPTION,
  alternates: {
    canonical: "/demo",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/demo",
    siteName: "ViTrip",
    title: `${DEMO_TITLE} · ViTrip`,
    description: DEMO_DESCRIPTION,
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

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-[var(--vitrip-bg)]">
      <AppHeader mode="demo" />
      <DemoTripExplorer bundle={DEMO_TRIP_BUNDLE} />
    </div>
  );
}
