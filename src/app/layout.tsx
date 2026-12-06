import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "ViTrip · Gestão de Viagens",
  description:
    "Caderno de viagem Mobile-First com carteira offline, cotações de hotéis, mapa gratuito e roteiros sob medida.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ViTrip",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F5F5F7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F]">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
