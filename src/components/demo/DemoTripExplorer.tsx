"use client";

import { useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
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
      {/* Airy Apple-style trip header directly on the canvas */}
      <section className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-7">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl">
          {liveTrip.title}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-[#0066CC] tabular-nums">
          {formatTripDateRange(liveTrip.startDate, liveTrip.endDate)} · Viagem fictícia de exemplo
        </p>
        <p className="mt-2.5 max-w-2xl text-sm text-[#515154]">
          {liveTrip.notes}
        </p>
      </section>

      {/* Clean horizontal underline tab bar (mobile scroll-safe) */}
      <nav
        aria-label="Seções da viagem de demonstração"
        className="vitrip-tabs-scroll mt-5 flex gap-1 border-b border-black/[0.08]"
      >
        {(
          [
            { id: "wallet", label: "Carteira" },
            { id: "hotels", label: "Hotéis (A/B/C)" },
            { id: "itinerary", label: "Mapa & Comida" },
            { id: "personas", label: "Personas & IA" },
            { id: "nextTrip", label: "Próxima Viagem" },
          ] as const
        ).map(({ id, label }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-pressed={active}
              className={`vitrip-press min-h-11 shrink-0 snap-start border-b-2 px-3.5 text-sm font-semibold ${
                active
                  ? "border-[#0066CC] text-[#0066CC]"
                  : "border-transparent text-[#515154] hover:text-[#1D1D1F]"
              }`}
            >
              {label}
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
            <p className="text-sm text-[#515154]">
              Troque entre Opção A, B e C abaixo para atualizar o hotel na Carteira e o pino no Mapa.
            </p>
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
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Viajantes
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {bundle.travelers.map((t) => (
                  <article
                    key={t.id}
                    className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#1D1D1F] tabular-nums">
                        {t.name}, {t.age} anos
                      </h3>
                      <span className="text-xs font-semibold text-[#0066CC]">
                        {MOBILITY_LABELS[t.mobilityLevel]}
                      </span>
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <dt className="text-xs font-medium text-[#515154]">
                          Interesses
                        </dt>
                        <dd className="text-[#1D1D1F]">
                          {t.professionInterests}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#515154]">
                          Mobilidade
                        </dt>
                        <dd className="text-[#1D1D1F]">{t.mobilityNotes}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#515154]">
                          Alimentação
                        </dt>
                        <dd className="text-[#1D1D1F]">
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
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Alertas do roteiro
              </h2>
              <div className="mt-3 space-y-3">
                {bundle.alerts.map((alert) => {
                  const isWarn = alert.severity !== "info";
                  return (
                    <article
                      key={alert.id}
                      className={`rounded-2xl border p-4 ${
                        isWarn
                          ? "border-[#B94A00]/25 bg-[#FFF7ED]"
                          : "border-black/[0.08] bg-[#FFFFFF]"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {isWarn ? (
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#B94A00]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#0066CC]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-[#1D1D1F]">
                            {alert.title}
                          </h3>
                          <p className="text-sm text-[#1D1D1F]">
                            {alert.description}
                          </p>
                          <p className="text-xs font-semibold text-[#0066CC]">
                            Sugestão: {alert.recommendation}
                          </p>
                          <p className="text-xs text-[#515154]">
                            {alert.sourceLabel}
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
