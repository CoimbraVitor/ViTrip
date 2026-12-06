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
    <main className="mx-auto min-h-screen max-w-4xl bg-[#F8F9FA] px-4 py-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/demo"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[#0F4C5C] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao ViTrip
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F4C5C] px-3 py-1 text-xs font-bold text-white">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Carteira Offline (PWA)
        </span>
      </div>

      {!loaded ? (
        <p className="mt-6 text-sm text-[#475569]">
          Carregando dados salvos no dispositivo...
        </p>
      ) : cachedTrip ? (
        <div className="mt-4 space-y-4">
          <section className="rounded-2xl bg-[#0F4C5C] p-5 text-white">
            <p className="text-xs font-semibold text-white/90">
              {formatTripDateRange(cachedTrip.startDate, cachedTrip.endDate)}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold">{cachedTrip.title}</h1>
            <p className="mt-1 text-xs text-white/90">
              Última Carteira de Viagem sincronizada localmente para consulta sem internet.
            </p>
          </section>
          <TravelWalletSection trip={cachedTrip} />
        </div>
      ) : (
        <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center">
          <h1 className="text-lg font-bold text-[#0F172A]">
            Nenhuma carteira sincronizada neste dispositivo ainda
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Abra uma viagem (ou o Modo Demonstração) enquanto estiver conectado para salvar automaticamente seus voos, hotel selecionado, seguro e contato da agência para consulta offline.
          </p>
        </section>
      )}
    </main>
  );
}
