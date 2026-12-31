import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import { AiStatusProvider } from "@/components/ai/AiStatusProvider";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

const rubik = localFont({
  src: "./fonts/rubik-latin.woff2",
  weight: "500 800",
  style: "normal",
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
});

const splineSansMono = localFont({
  src: "./fonts/spline-sans-mono-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-mono",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('vitrip:theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export const metadata: Metadata = {
  title: "ViTrip · Gestão de Viagens",
  description:
    "Companheiro de viagem mobile-first com carteira offline, mapa interativo, guia gastronômico e roteiros sob medida.",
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
    { media: "(prefers-color-scheme: light)", color: "#FFF8F6" },
    { media: "(prefers-color-scheme: dark)", color: "#1E100C" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${rubik.variable} ${plusJakartaSans.variable} ${splineSansMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--vitrip-bg)] text-[var(--vitrip-text)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-[var(--vitrip-accent)] focus:px-4 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Pular para o conteúdo principal
        </a>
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
