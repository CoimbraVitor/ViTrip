"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, WifiOff } from "lucide-react";
import {
  formatTripDateRange,
  OFFLINE_WALLET_STORAGE_KEY,
  type TripWithDetails,
} from "@/domain/trip";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";

export default function OfflineWalletPage() {
  const [cachedTrip, setCachedTrip] = useState<TripWithDetails | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(OFFLINE_WALLET_STORAGE_KEY);
      if (raw) {
        setCachedTrip(JSON.parse(raw) as TripWithDetails);
      }
    } catch {
      setCachedTrip(null);
    } finally {
      setLoaded(true);
    }
  }, []);

  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-4xl bg-[var(--vitrip-bg)] px-4 py-6 pb-16"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/demo"
          prefetch={true}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--vitrip-accent-ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao ViTrip
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] px-3 py-1 text-xs font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Carteira Offline (PWA)
        </span>
      </div>

      {!loaded ? (
        <p className="mt-6 text-sm text-[var(--vitrip-muted)]">
          Carregando dados salvos…
        </p>
      ) : cachedTrip ? (
        <div className="mt-4 space-y-4">
          <section className="vitrip-card rounded-2xl p-5 sm:p-6">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)]">
              {cachedTrip.title}
            </h1>
            <p className="mt-1 text-xs font-medium text-[var(--vitrip-accent-ink)] tabular-nums">
              {formatTripDateRange(cachedTrip.startDate, cachedTrip.endDate)} · Salva no dispositivo
            </p>
          </section>
          <TravelWalletSection trip={cachedTrip} />
        </div>
      ) : (
        <section className="vitrip-card mt-6 rounded-2xl p-6 text-center">
          <h1 className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]">
            Nenhuma carteira sincronizada ainda
          </h1>
          <p className="mt-2 text-sm text-[var(--vitrip-muted)]">
            Abra uma viagem enquanto estiver conectado para salvar voos, hotel e seguro offline.
          </p>
        </section>
      )}
    </main>
  );
}
