"use client";

import { useEffect, useRef, useState } from "react";
import {
  BedDouble,
  ChevronDown,
  FileText,
  Loader2,
  Map,
  Route,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import type { DemoTripBundle } from "@/domain/demo";
import { MOBILITY_LABELS } from "@/domain/traveler";
import {
  formatTripDateRange,
  getSelectedHotelMapPoint,
  selectHotelOptionInList,
} from "@/domain/trip";
import type { AlertCategory, AlertSeverity, AlertSource } from "@/domain/ai";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import { HotelOptionsBoard } from "@/components/wallet/HotelOptionsBoard";
import {
  DayItineraryMapView,
  type ItineraryDayView,
} from "@/components/itinerary/DayItineraryMapView";
import { DemoRagChatCard } from "@/components/demo/DemoRagChatCard";
import { NextTripPanel } from "@/components/next-trip/NextTripPanel";
import { AlertPillarCard } from "@/components/ai/AlertPillarCard";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { useOfflineWalletSync } from "@/components/pwa/use-offline-wallet-sync";

type DemoTab = "wallet" | "hotels" | "itinerary" | "personas" | "nextTrip";

const VALID_DEMO_TABS: readonly DemoTab[] = [
  "wallet",
  "hotels",
  "itinerary",
  "personas",
  "nextTrip",
];

function isDemoTab(v: string | null): v is DemoTab {
  return v !== null && (VALID_DEMO_TABS as readonly string[]).includes(v);
}

interface DemoAlertItem {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendation: string;
  sources?: AlertSource[];
  sourceLabel?: string;
}

export function DemoTripExplorer({ bundle }: { bundle: DemoTripBundle }) {
  const { recordAiOutcome } = useAiStatus();
  const [activeTab, setActiveTabState] = useState<DemoTab>("wallet");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab");
    if (isDemoTab(param)) {
      setActiveTabState(param);
    }
  }, []);

  function setActiveTab(next: DemoTab) {
    setActiveTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    }
  }
  const [hotelOptions, setHotelOptions] = useState(bundle.trip.hotelOptions);
  const [demoDays, setDemoDays] = useState<ItineraryDayView[]>(bundle.days);
  const [selectedDay, setSelectedDay] = useState<number>(
    bundle.days[0]?.dayNumber ?? 1
  );
  const [demoAlerts, setDemoAlerts] = useState<DemoAlertItem[]>(
    bundle.alerts.map((a) => ({
      id: a.id,
      category: a.category,
      severity: a.severity,
      title: a.title,
      description: a.description,
      recommendation: a.recommendation,
      sourceLabel: a.sourceLabel,
    }))
  );

  const [generatingDay, setGeneratingDay] = useState(false);
  const [revalidating, setRevalidating] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const genLockRef = useRef(false);
  const revalLockRef = useRef(false);

  const liveTrip = {
    ...bundle.trip,
    hotelOptions,
  };

  useOfflineWalletSync(liveTrip);

  const mapHotel = getSelectedHotelMapPoint(hotelOptions);

  function handleSelectHotel(optionId: string) {
    setHotelOptions((prev) => selectHotelOptionInList(prev, optionId));
  }

  async function handleDemoGenerateDay() {
    if (genLockRef.current) return;
    genLockRef.current = true;
    setGeneratingDay(true);
    setDemoNotice(null);

    try {
      const nextNum =
        demoDays.reduce((max, d) => Math.max(max, d.dayNumber), 0) + 1;
      const res = await fetch("/api/demo/generate-itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextDayNumber: nextNum }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { days?: ItineraryDayView[] };
      const added = json.days ?? [];
      if (added.length > 0) {
        setDemoDays((prev) => {
          const existingNums = new Set(prev.map((d) => d.dayNumber));
          const uniqueNew = added.filter((d) => !existingNums.has(d.dayNumber));
          return [...prev, ...uniqueNew];
        });
        setSelectedDay(added[0].dayNumber);
        setDemoNotice(`Dia ${added[0].dayNumber} gerado no modo demonstração (0 tokens).`);
        recordAiOutcome({ ok: true, usedMockAi: true });
      }
    } finally {
      setGeneratingDay(false);
      genLockRef.current = false;
    }
  }

  async function handleDemoRevalidate() {
    if (revalLockRef.current) return;
    revalLockRef.current = true;
    setRevalidating(true);
    setDemoNotice(null);

    try {
      const res = await fetch("/api/demo/revalidate", { method: "POST" });
      if (!res.ok) return;
      const json = (await res.json()) as { alerts?: DemoAlertItem[] };
      if (json.alerts && json.alerts.length > 0) {
        setDemoAlerts(json.alerts);
        setDemoNotice("Roteiro revalidado (clima, segurança e logística · 0 tokens).");
        recordAiOutcome({ ok: true, usedMockAi: true });
      }
    } finally {
      setRevalidating(false);
      revalLockRef.current = false;
    }
  }

  return (
    <>
      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-16"
      >
        {/* Crisp compact Trip Header */}
        <section className="vitrip-card rounded-2xl p-5 sm:p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
            {liveTrip.title}
          </h1>
          <p className="mt-1 text-sm font-medium text-[var(--vitrip-accent-ink)] tabular-nums">
            {formatTripDateRange(liveTrip.startDate, liveTrip.endDate)} · Exemplo interativo
          </p>
        </section>

        {/* Clean horizontal underline tabs — synced with URL ?tab=... */}
        <nav
          aria-label="Seções da viagem de demonstração"
          role="tablist"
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
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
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

        {demoNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--vitrip-success)]"
          >
            {demoNotice}
          </div>
        ) : null}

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
            <div className="space-y-4">
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={generatingDay || demoDays.length >= 6}
                  aria-busy={generatingDay}
                  data-testid="demo-generate-itinerary-btn"
                  onClick={handleDemoGenerateDay}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                >
                  {generatingDay ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Route className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {generatingDay ? "Gerando dia…" : "Gerar roteiro com IA"}
                </button>
              </div>
              <DayItineraryMapView
                hotel={mapHotel}
                days={demoDays}
                selectedDayNumber={selectedDay}
                onSelectDayNumber={setSelectedDay}
              />
            </div>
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2
                    id="demo-alerts-heading"
                    className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
                  >
                    Alertas de clima, segurança e logística
                  </h2>
                  <button
                    type="button"
                    disabled={revalidating}
                    aria-busy={revalidating}
                    data-testid="demo-revalidate-btn"
                    onClick={handleDemoRevalidate}
                    className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                  >
                    {revalidating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {revalidating ? "Revalidando…" : "Revalidar roteiro"}
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {demoAlerts.map((alert) => (
                    <AlertPillarCard
                      key={alert.id}
                      id={alert.id}
                      category={alert.category}
                      severity={alert.severity}
                      title={alert.title}
                      description={alert.description}
                      recommendation={alert.recommendation}
                      sources={alert.sources}
                      sourceLabel={alert.sourceLabel}
                    />
                  ))}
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

      {/* Fixed native iOS-style mobile bottom tab bar for /demo (purposeful icons, zero sparkles) */}
      <nav
        aria-label="Navegação rápida da demonstração"
        data-testid="mobile-bottom-nav"
        className="vitrip-glass-strong fixed inset-x-0 bottom-0 z-40 border-t border-[var(--vitrip-border)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-1 py-1">
          {(
            [
              { id: "wallet", label: "Carteira", Icon: Wallet },
              { id: "hotels", label: "Hotéis", Icon: BedDouble },
              { id: "itinerary", label: "Mapa", Icon: Map },
              {
                id: activeTab === "nextTrip" ? "nextTrip" : "personas",
                label: activeTab === "nextTrip" ? "Próxima" : "Docs & IA",
                Icon: activeTab === "nextTrip" ? Route : FileText,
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
