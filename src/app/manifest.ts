import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ViTrip · Gestão de Viagens",
    short_name: "ViTrip",
    description:
      "Companheiro de viagem mobile-first com mapa interativo, guia gastronômico, passaporte e carteira offline.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF8F6",
    theme_color: "#B12400",
    lang: "pt-BR",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
