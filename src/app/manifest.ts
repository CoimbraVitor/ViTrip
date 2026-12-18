import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ViTrip · Gestão de Viagens",
    short_name: "ViTrip",
    description:
      "Carteira de viagem offline, cotações A/B/C, mapas interativos, personas e IA auditora.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#B84A27",
    lang: "pt-BR",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
