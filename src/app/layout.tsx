import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import { AiStatusProvider } from "@/components/ai/AiStatusProvider";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('vitrip:theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export const metadata: Metadata = {
  title: "ViTrip · Gestão de Viagens",
  description:
    "Caderno de viagem Mobile-First com carteira offline, cotações de hotéis, mapa interativo e roteiros sob medida.",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ViTrip",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F2F2F7" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0F" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--vitrip-bg)] text-[var(--vitrip-text)]">
        <ThemeProvider>
          <AiStatusProvider>
            <PwaRegistrar />
            {children}
          </AiStatusProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
