"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Compass,
  Info,
  Map,
  Sparkles,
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
    <>
      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-16">
        {/* Crisp compact Trip Header — essential title + dates only */}
        <section className="vitrip-card rounded-2xl p-5 sm:p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
            {liveTrip.title}
          </h1>
          <p className="mt-1 text-sm font-medium text-[var(--vitrip-accent-ink)] tabular-nums">
            {formatTripDateRange(liveTrip.startDate, liveTrip.endDate)} · Exemplo interativo
          </p>
        </section>

        {/* Clean segmented desktop/tablet tabs (also scrollable on mobile for all 5 tabs) */}
        <nav
          aria-label="Seções da viagem de demonstração"
          className="vitrip-tabs-scroll mt-5 flex gap-1 border-b border-[var(--vitrip-border)]"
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
                    ? "border-[var(--vitrip-accent-ink)] text-[var(--vitrip-accent-ink)]"
                    : "border-transparent text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
            <HotelOptionsBoard
              options={hotelOptions}
              onSelect={handleSelectHotel}
            />
          ) : null}

          {activeTab === "itinerary" ? (
            <DayItineraryMapView hotel={mapHotel} days={bundle.days} />
          ) : null}

          {activeTab === "personas" ? (
            <div className="space-y-6">
              <section aria-labelledby="demo-personas-heading">
                <h2
                  id="demo-personas-heading"
                  className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
                >
                  Viajantes
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {bundle.travelers.map((t) => (
                    <article
                      key={t.id}
                      className="vitrip-card rounded-2xl p-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-[var(--vitrip-text)] tabular-nums">
                          {t.name}, {t.age} anos
                        </h3>
                        <span className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                          {MOBILITY_LABELS[t.mobilityLevel]}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[var(--vitrip-muted)]">
                        {t.professionInterests}
                      </p>

                      <details className="vitrip-disclosure group mt-3 border-t border-[var(--vitrip-divider)] pt-2">
                        <summary className="flex min-h-10 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                          <span>Mobilidade e alimentação</span>
                          <ChevronDown
                            className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <dl className="mt-2 space-y-2 text-xs">
                          <div>
                            <dt className="font-semibold text-[var(--vitrip-muted)]">
                              Mobilidade
                            </dt>
                            <dd className="text-[var(--vitrip-text)]">
                              {t.mobilityNotes}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[var(--vitrip-muted)]">
                              Alimentação
                            </dt>
                            <dd className="text-[var(--vitrip-text)]">
                              {t.dietaryPreferences}
                            </dd>
                          </div>
                        </dl>
                      </details>
                    </article>
                  ))}
                </div>
              </section>

              <section aria-labelledby="demo-alerts-heading">
                <h2
                  id="demo-alerts-heading"
                  className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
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
                            ? "border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)]"
                            : "vitrip-card"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {isWarn ? (
                            <AlertTriangle
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Info
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
                              {alert.title}
                            </h3>
                            <p className="mt-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                              {alert.recommendation}
                            </p>

                            <details className="vitrip-disclosure group mt-2">
                              <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                                <span>Ver detalhes</span>
                                <ChevronDown
                                  className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                                  aria-hidden="true"
                                />
                              </summary>
                              <p className="mt-1.5 text-sm text-[var(--vitrip-text)]">
                                {alert.description}
                              </p>
                              <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
                                {alert.sourceLabel}
                              </p>
                            </details>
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

      {/* Fixed native iOS-style mobile bottom tab bar for /demo (4 primary destinations) */}
      <nav
        aria-label="Navegação rápida da demonstração"
        data-testid="mobile-bottom-nav"
        className="vitrip-glass-strong fixed inset-x-0 bottom-0 z-40 border-t border-[var(--vitrip-border)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-1 py-1">
          {(
            [
              { id: "wallet", label: "Carteira", Icon: Wallet },
              { id: "hotels", label: "Hotéis", Icon: Building2 },
              { id: "itinerary", label: "Mapa", Icon: Map },
              {
                id: activeTab === "nextTrip" ? "nextTrip" : "personas",
                label: activeTab === "nextTrip" ? "Próxima" : "IA & Docs",
                Icon: activeTab === "nextTrip" ? Compass : Sparkles,
              },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? "page" : undefined}
                className={`vitrip-press flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold ${
                  active
                    ? "text-[var(--vitrip-accent-ink)]"
                    : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
