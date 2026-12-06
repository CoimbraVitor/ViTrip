"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  Info,
  Map,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import type { DemoTripBundle } from "@/domain/demo";
import { MOBILITY_LABELS } from "@/domain/traveler";
import {
  formatTripDateRange,
  getSelectedHotelMapPoint,
  selectHotelOptionInList,
} from "@/domain/trip";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import { HotelOptionsBoard } from "@/components/wallet/HotelOptionsBoard";
import { DayItineraryMapView } from "@/components/itinerary/DayItineraryMapView";
import { DemoRagChatCard } from "@/components/demo/DemoRagChatCard";
import { NextTripPanel } from "@/components/next-trip/NextTripPanel";
import { useOfflineWalletSync } from "@/components/pwa/use-offline-wallet-sync";

type DemoTab = "wallet" | "hotels" | "itinerary" | "personas" | "nextTrip";

export function DemoTripExplorer({ bundle }: { bundle: DemoTripBundle }) {
  const [activeTab, setActiveTab] = useState<DemoTab>("wallet");
  const [hotelOptions, setHotelOptions] = useState(bundle.trip.hotelOptions);

  const liveTrip = {
    ...bundle.trip,
    hotelOptions,
  };

  useOfflineWalletSync(liveTrip);

  const mapHotel = getSelectedHotelMapPoint(hotelOptions);

  function handleSelectHotel(optionId: string) {
    setHotelOptions((prev) => selectHotelOptionInList(prev, optionId));
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
      {/* Hero Trip Banner */}
      <section className="rounded-2xl bg-[#0F4C5C] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Demonstração interativa • Dados fictícios • 0 tokens
          </span>
          <span className="text-xs font-semibold text-white/90">
            {formatTripDateRange(liveTrip.startDate, liveTrip.endDate)}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {liveTrip.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-white/90">
          {liveTrip.notes}
        </p>
      </section>

      {/* Primary Mobile-First Tab Bar */}
      <nav
        aria-label="Seções da viagem de demonstração"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        {(
          [
            { id: "wallet", label: "Carteira", icon: Wallet },
            { id: "hotels", label: "Hotéis (A/B/C)", icon: Building2 },
            { id: "itinerary", label: "Mapa & Comida", icon: Map },
            { id: "personas", label: "Personas & IA", icon: Users },
            { id: "nextTrip", label: "Próxima Viagem", icon: Sparkles },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-pressed={active}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
                active
                  ? "bg-[#0F4C5C] text-white shadow-xs"
                  : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === "wallet" ? (
          <TravelWalletSection
            trip={liveTrip}
            onSelectHotelsTab={() => setActiveTab("hotels")}
          />
        ) : null}

        {activeTab === "hotels" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#475569]">
              Teste trocar entre <strong>Opção A, B e C</strong> abaixo — o hotel ativo na <strong>Carteira</strong> e o pino do hotel no <strong>Mapa</strong> atualizam instantaneamente sem consumir tokens.
            </div>
            <HotelOptionsBoard
              options={hotelOptions}
              onSelect={handleSelectHotel}
            />
          </div>
        ) : null}

        {activeTab === "itinerary" ? (
          <DayItineraryMapView hotel={mapHotel} days={bundle.days} />
        ) : null}

        {activeTab === "personas" ? (
          <div className="space-y-6">
            <section aria-labelledby="demo-personas-heading">
              <h2
                id="demo-personas-heading"
                className="text-base font-bold text-[#0F172A]"
              >
                Viajantes (Personas Fictícias)
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {bundle.travelers.map((t) => (
                  <article
                    key={t.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-[#0F172A]">
                        {t.name}, {t.age} anos
                      </h3>
                      <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
                        {MOBILITY_LABELS[t.mobilityLevel]}
                      </span>
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Profissão &amp; Interesses
                        </dt>
                        <dd className="text-[#0F172A]">
                          {t.professionInterests}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Mobilidade
                        </dt>
                        <dd className="text-[#0F172A]">{t.mobilityNotes}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Alimentação
                        </dt>
                        <dd className="text-[#0F172A]">
                          {t.dietaryPreferences}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="demo-alerts-heading">
              <h2
                id="demo-alerts-heading"
                className="text-base font-bold text-[#0F172A]"
              >
                Alertas da IA Auditora (Simulados — 0 tokens)
              </h2>
              <div className="mt-3 space-y-3">
                {bundle.alerts.map((alert) => {
                  const isWarn = alert.severity !== "info";
                  return (
                    <article
                      key={alert.id}
                      className={`rounded-2xl border p-5 ${
                        isWarn
                          ? "border-[#E36414]/40 bg-[#FFF4EC]"
                          : "border-[#0F4C5C]/25 bg-[#FFFFFF]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {isWarn ? (
                          <AlertTriangle
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#B84B0A]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C5C]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold text-[#0F172A]">
                            {alert.title}
                          </h3>
                          <p className="text-sm text-[#0F172A]">
                            {alert.description}
                          </p>
                          <p className="text-sm font-semibold text-[#0F4C5C]">
                            Recomendação: {alert.recommendation}
                          </p>
                          <p className="text-xs font-medium text-[#475569]">
                            Fonte: {alert.sourceLabel}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <DemoRagChatCard />
          </div>
        ) : null}

        {activeTab === "nextTrip" ? (
          <NextTripPanel
            mode="demo"
            travelers={bundle.travelers.map((t) => ({
              id: t.id,
              name: t.name,
              age: t.age,
              mobilityLevel: t.mobilityLevel,
            }))}
            initialRecords={[]}
          />
        ) : null}
      </div>
    </main>
  );
}
