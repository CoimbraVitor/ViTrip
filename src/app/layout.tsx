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
  themeColor: "#0F4C5C",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#F8F9FA] text-[#0F172A]">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
