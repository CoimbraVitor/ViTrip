import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ViTrip — Gestão Inteligente de Viagens",
    short_name: "ViTrip",
    description:
      "Carteira de viagem offline, cotações A/B/C, mapas gratuitos OpenStreetMap, personas e IA auditora.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F9FA",
    theme_color: "#0F4C5C",
    lang: "pt-BR",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
