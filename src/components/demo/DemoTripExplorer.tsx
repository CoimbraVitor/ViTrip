"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Loader2,
  Plus,
  Route,
  ShieldCheck,
  X,
} from "lucide-react";
import type { DemoTripBundle } from "@/domain/demo";
import { MOBILITY_LABELS } from "@/domain/traveler";
import {
  computeHotelStayGroup,
  getSelectedHotelMapPointForDay,
  nextHotelOptionLabel,
  type HotelOption,
} from "@/domain/trip";
import type {
  AlertCategory,
  AlertSeverity,
  AlertSource,
  TripEditorialSummary,
} from "@/domain/ai";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import type { WalletHotelFormValues } from "@/components/wallet/WalletHotelForm";
import { TripSummaryTab } from "@/components/trips/TripSummaryTab";
import {
  TripHeroBanner,
  computeTripDurationDays,
} from "@/components/trips/TripHeroBanner";
import { TripTabs } from "@/components/ui/TripTabs";
import { PlaceAutocomplete } from "@/components/ui/PlaceAutocomplete";
import {
  AttractionEditDrawer,
  type EditableAttractionValues,
} from "@/components/itinerary/AttractionEditDrawer";
import {
  DayItineraryMapView,
  type ItineraryAttractionView,
  type ItineraryDayView,
} from "@/components/itinerary/DayItineraryMapView";
import { TripDiningTab } from "@/components/itinerary/TripDiningTab";
import { DemoRagChatCard } from "@/components/demo/DemoRagChatCard";
import { NextTripPanel } from "@/components/next-trip/NextTripPanel";
import { AlertPillarCard } from "@/components/ai/AlertPillarCard";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { ExchangeRatesStrip } from "@/components/pulse/ExchangeRatesStrip";
import { WeatherPulseStrip } from "@/components/pulse/WeatherPulseStrip";
import { useOfflineWalletSync } from "@/components/pwa/use-offline-wallet-sync";
import {
  DEMO_EXCHANGE_RATES,
  DEMO_LIVE_WEATHER_SPOTS,
  DEMO_TRIP_WEATHER,
} from "@/mocks/demo-pulse";

type DemoTab =
  | "summary"
  | "wallet"
  | "itinerary"
  | "dining"
  | "personas"
  | "nextTrip";

const VALID_DEMO_TABS: readonly DemoTab[] = [
  "summary",
  "wallet",
  "itinerary",
  "dining",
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
  const [activeTab, setActiveTabState] = useState<DemoTab>("itinerary");
  const [demoSummary, setDemoSummary] = useState<TripEditorialSummary>(
    bundle.summary
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    function syncFromUrl() {
      const param = new URLSearchParams(window.location.search).get("tab");
      if (param === "hotels") {
        setActiveTabState("wallet");
      } else {
        setActiveTabState(isDemoTab(param) ? param : "itinerary");
      }
    }
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  function setActiveTab(next: DemoTab) {
    setActiveTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.get("tab") !== next) {
        url.searchParams.set("tab", next);
        window.history.pushState({ tab: next }, "", url.toString());
      }
    }
  }
  // Active hotel stays in demo (Lisboa + Sintra) managed cleanly inside Carteira
  const [hotelOptions, setHotelOptions] = useState<HotelOption[]>(
    bundle.trip.hotelOptions
  );
  const [openAddHotelSignal, setOpenAddHotelSignal] = useState(0);
  const [demoDays, setDemoDays] = useState<ItineraryDayView[]>(bundle.days);
  const [selectedDay, setSelectedDay] = useState<number>(
    bundle.days[0]?.dayNumber ?? 1
  );
  const [showDemoAddAttr, setShowDemoAddAttr] = useState(false);
  const [newAttrName, setNewAttrName] = useState("");
  const [newAttrTime, setNewAttrTime] = useState("");
  const [newAttrAddress, setNewAttrAddress] = useState("");
  const [newAttrTransport, setNewAttrTransport] = useState("");
  const [newAttrDesc, setNewAttrDesc] = useState("");
  const [newAttrLat, setNewAttrLat] = useState<number | null>(null);
  const [newAttrLng, setNewAttrLng] = useState<number | null>(null);
  const [editingDemoAttr, setEditingDemoAttr] =
    useState<EditableAttractionValues | null>(null);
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
  const [demoError, setDemoError] = useState<string | null>(null);
  const genLockRef = useRef(false);
  const revalLockRef = useRef(false);

  const liveTrip = {
    ...bundle.trip,
    hotelOptions,
  };

  useOfflineWalletSync(liveTrip);

  const currentDemoDay =
    demoDays.find((d) => d.dayNumber === selectedDay) ?? demoDays[0] ?? null;
  const mapHotel = getSelectedHotelMapPointForDay(
    hotelOptions,
    currentDemoDay
      ? {
          date: currentDemoDay.date,
          title: currentDemoDay.title,
          summary: currentDemoDay.summary,
        }
      : null
  );

  function openDemoAddHotel() {
    setActiveTab("wallet");
    setOpenAddHotelSignal((n) => n + 1);
  }

  function handleDemoAddHotel(values: WalletHotelFormValues): string | null {
    const stay = computeHotelStayGroup({
      address: values.address,
      city: values.city,
      checkIn: values.checkIn || null,
      checkOut: values.checkOut || null,
    });
    const nextHotel: HotelOption = {
      id: `demo-hotel-${Date.now()}`,
      tripId: bundle.trip.id,
      optionLabel: nextHotelOptionLabel(hotelOptions),
      hotelName: values.hotelName,
      city: values.city || stay.city,
      stayGroup: stay.key,
      address: values.address,
      latitude: values.latitude,
      longitude: values.longitude,
      checkIn: values.checkIn || null,
      checkOut: values.checkOut || null,
      priceTotal: null,
      currency: "EUR",
      mealPlan: values.mealPlan,
      notes: values.notes,
      isSelected: true,
    };
    setHotelOptions((prev) => [
      ...prev.filter((h) => computeHotelStayGroup(h).key !== stay.key),
      nextHotel,
    ]);
    setDemoNotice(`Hotel "${nextHotel.hotelName}" salvo na Carteira.`);
    return null;
  }

  function handleDemoUpdateHotel(
    hotelId: string,
    values: WalletHotelFormValues
  ): string | null {
    const stay = computeHotelStayGroup({
      address: values.address,
      city: values.city,
      checkIn: values.checkIn || null,
      checkOut: values.checkOut || null,
    });
    setHotelOptions((prev) =>
      prev.map((h) =>
        h.id === hotelId
          ? {
              ...h,
              hotelName: values.hotelName,
              city: values.city || stay.city,
              stayGroup: stay.key,
              address: values.address,
              latitude: values.latitude,
              longitude: values.longitude,
              checkIn: values.checkIn || null,
              checkOut: values.checkOut || null,
              mealPlan: values.mealPlan,
              notes: values.notes,
            }
          : h
      )
    );
    setDemoNotice(`Hotel "${values.hotelName}" atualizado.`);
    return null;
  }

  function handleDemoToggleVisited(attractionId: string, visited: boolean) {
    setDemoDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.map((a) =>
          a.id === attractionId ? { ...a, visited } : a
        ),
      }))
    );
  }

  function handleDemoSaveEdit(updated: EditableAttractionValues) {
    setDemoDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.map((a) =>
          a.id === updated.id ? { ...a, ...updated } : a
        ),
      }))
    );
    setEditingDemoAttr(null);
    setDemoNotice(`Atração "${updated.name}" atualizada.`);
  }

  function handleDemoMoveAttraction(
    attractionId: string,
    targetDayNumber: number
  ) {
    let movedName = "";
    setDemoDays((prev) => {
      let moved: ItineraryAttractionView | null = null;
      const without = prev.map((d) => {
        const found = d.attractions.find((a) => a.id === attractionId);
        if (found) {
          moved = found;
          movedName = found.name;
        }
        return {
          ...d,
          attractions: d.attractions.filter((a) => a.id !== attractionId),
        };
      });
      if (!moved) return prev;
      return without.map((d) =>
        d.dayNumber === targetDayNumber
          ? {
              ...d,
              attractions: [
                ...d.attractions,
                { ...moved!, orderIndex: d.attractions.length + 1 },
              ],
            }
          : d
      );
    });
    if (movedName) {
      setDemoNotice(`"${movedName}" movida para o Dia ${targetDayNumber}.`);
    }
  }

  function handleDemoDeleteAttraction(attractionId: string) {
    setDemoDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.filter((a) => a.id !== attractionId),
      }))
    );
    setDemoNotice("Atração removida do dia.");
  }

  function handleDemoDeleteDining(diningId: string) {
    setDemoDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.map((a) => ({
          ...a,
          diningOptions: a.diningOptions.filter((f) => f.id !== diningId),
        })),
      }))
    );
    setDemoNotice("Restaurante removido.");
  }

  function handleDemoAddAttraction(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newAttrName.trim() || !currentDemoDay) return;
    const baseLat =
      newAttrLat ??
      mapHotel?.latitude ??
      currentDemoDay.attractions[0]?.latitude ??
      38.7117;
    const baseLng =
      newAttrLng ??
      mapHotel?.longitude ??
      currentDemoDay.attractions[0]?.longitude ??
      -9.1369;
    const nextAttr: ItineraryAttractionView = {
      id: `demo-attr-custom-${Date.now()}`,
      orderIndex: currentDemoDay.attractions.length + 1,
      name: newAttrName.trim(),
      description: newAttrDesc.trim(),
      bestTimeToVisit: newAttrTime.trim() || "Tarde",
      curiosities: "",
      physicalEffortWarning: null,
      transportTip: newAttrTransport.trim(),
      visited: false,
      latitude: baseLat,
      longitude: baseLng,
      address: newAttrAddress.trim(),
      diningOptions: [],
    };
    setDemoDays((prev) =>
      prev.map((d) =>
        d.dayNumber === currentDemoDay.dayNumber
          ? { ...d, attractions: [...d.attractions, nextAttr] }
          : d
      )
    );
    setNewAttrName("");
    setNewAttrTime("");
    setNewAttrAddress("");
    setNewAttrTransport("");
    setNewAttrDesc("");
    setNewAttrLat(null);
    setNewAttrLng(null);
    setShowDemoAddAttr(false);
    setDemoNotice(
      `Atração "${nextAttr.name}" adicionada ao Dia ${currentDemoDay.dayNumber}.`
    );
  }

  function handleDemoDeleteHotel(optionId: string) {
    setHotelOptions((prev) => prev.filter((h) => h.id !== optionId));
  }

  async function handleDemoGenerateDay() {
    if (genLockRef.current) return;
    genLockRef.current = true;
    setGeneratingDay(true);
    setDemoNotice(null);
    setDemoError(null);

    try {
      const nextNum =
        demoDays.reduce((max, d) => Math.max(max, d.dayNumber), 0) + 1;
      const res = await fetch("/api/demo/generate-itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextDayNumber: nextNum }),
      });
      if (!res.ok) {
        setDemoError(
          "Não foi possível gerar o próximo dia no modo demonstração. Tente novamente."
        );
        return;
      }
      const json = (await res.json()) as {
        days?: ItineraryDayView[];
        summary?: TripEditorialSummary;
      };
      const added = json.days ?? [];
      if (json.summary) setDemoSummary(json.summary);
      if (added.length > 0) {
        setDemoDays((prev) => {
          const existingNums = new Set(prev.map((d) => d.dayNumber));
          const uniqueNew = added.filter((d) => !existingNums.has(d.dayNumber));
          return [...prev, ...uniqueNew];
        });
        setSelectedDay(added[0].dayNumber);
        setDemoNotice(`Dia ${added[0].dayNumber} gerado na simulação local.`);
        recordAiOutcome({ ok: true, usedMockAi: true });
      }
    } catch {
      setDemoError(
        "Falha de rede ao gerar o roteiro de demonstração. Verifique sua conexão."
      );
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
    setDemoError(null);

    try {
      const res = await fetch("/api/demo/revalidate", { method: "POST" });
      if (!res.ok) {
        setDemoError(
          "Não foi possível revalidar o roteiro agora. Tente novamente."
        );
        return;
      }
      const json = (await res.json()) as { alerts?: DemoAlertItem[] };
      if (json.alerts && json.alerts.length > 0) {
        setDemoAlerts(json.alerts);
        setDemoNotice("Roteiro revalidado (clima, segurança e logística).");
        recordAiOutcome({ ok: true, usedMockAi: true });
      }
    } catch {
      setDemoError(
        "Falha de rede ao revalidar alertas. Verifique sua conexão."
      );
    } finally {
      setRevalidating(false);
      revalLockRef.current = false;
    }
  }

  const totalDemoAttractions = demoDays.reduce(
    (sum, d) => sum + d.attractions.length,
    0
  );
  const selectedHotels = hotelOptions.filter((h) => h.isSelected);
  const activeDemoHotels =
    selectedHotels.length > 0 ? selectedHotels : hotelOptions.slice(0, 1);
  const demoDurationDays = computeTripDurationDays(
    liveTrip.startDate,
    liveTrip.endDate
  );
  const demoHeroMetrics = [
    {
      label: "Duração",
      value: demoDurationDays ? `${demoDurationDays} dias` : `${demoDays.length} dias`,
    },
    {
      label: "Hospedagem",
      value:
        activeDemoHotels.length === 1
          ? activeDemoHotels[0].hotelName
          : activeDemoHotels.length > 1
            ? `${activeDemoHotels.length} hotéis`
            : "Sem hotel ainda",
    },
    {
      label: "Roteiro",
      value: `${demoDays.length} ${demoDays.length === 1 ? "dia" : "dias"} · ${totalDemoAttractions} paradas`,
    },
    {
      label: "Clima previsto",
      value: DEMO_TRIP_WEATHER.dailyForecast[0]
        ? `${Math.round(DEMO_TRIP_WEATHER.dailyForecast[0].tempMin)}–${Math.round(DEMO_TRIP_WEATHER.dailyForecast[0].tempMax)}°C`
        : `${bundle.travelers.length} viajantes`,
    },
  ] as const;

  return (
    <main
      id="main-content"
      className="mx-auto max-w-5xl px-4 py-6 pb-16"
    >
      <TripHeroBanner
        title={liveTrip.title}
        destination={liveTrip.destination}
        country={liveTrip.country}
        startDate={liveTrip.startDate}
        endDate={liveTrip.endDate}
        subtitleSuffix="Exemplo interativo"
        metrics={demoHeroMetrics}
      />

      <TripTabs
        ariaLabel="Seções da viagem de demonstração"
        idPrefix="demo-tab"
        activeTab={activeTab}
        onSelect={setActiveTab}
        items={[
          { id: "itinerary", label: "Mapa & Roteiro", count: demoDays.length },
          {
            id: "dining",
            label: "Restaurantes",
            count: demoDays.reduce(
              (sum, d) =>
                sum +
                d.attractions.reduce((s, a) => s + a.diningOptions.length, 0),
              0
            ),
          },
          { id: "summary", label: "Resumo" },
          { id: "wallet", label: "Carteira" },
          { id: "personas", label: "Viajantes & IA" },
          { id: "nextTrip", label: "Próxima Viagem" },
        ]}
      />

        {demoError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--vitrip-danger)]"
          >
            {demoError}
          </div>
        ) : null}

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
        <div
          role="tabpanel"
          id={`demo-tab-panel-${activeTab}`}
          aria-labelledby={`demo-tab-${activeTab}`}
          className="mt-6"
        >
          {activeTab === "summary" ? (
            <div className="space-y-4">
              <div className="space-y-3">
                <ExchangeRatesStrip
                  rates={DEMO_EXCHANGE_RATES}
                  label="Câmbio de referência (demo)"
                  highlightCurrency="EUR"
                />
                <WeatherPulseStrip
                  initialSpots={DEMO_LIVE_WEATHER_SPOTS}
                  mode="trip"
                  title="Clima no destino (demo)"
                />
              </div>
              <TripSummaryTab
                destination={liveTrip.destination}
                country={liveTrip.country}
                startDate={liveTrip.startDate}
                endDate={liveTrip.endDate}
                hasHotel={hotelOptions.length > 0}
                days={demoDays}
                summary={demoSummary}
                weather={DEMO_TRIP_WEATHER}
                generating={generatingDay}
                onGenerate={handleDemoGenerateDay}
                onOpenMapDay={(dayNum) => {
                  setSelectedDay(dayNum);
                  setActiveTab("itinerary");
                }}
                onAddHotel={openDemoAddHotel}
              />
            </div>
          ) : null}

          {activeTab === "dining" ? (
            <TripDiningTab
              days={demoDays}
              destinationContext={{
                city: liveTrip.destination,
                country: liveTrip.country,
              }}
              onOpenDayOnMap={(dayNum) => {
                setSelectedDay(dayNum);
                setActiveTab("itinerary");
              }}
              onDeleteDining={handleDemoDeleteDining}
            />
          ) : null}

          {activeTab === "wallet" ? (
            <TravelWalletSection
              trip={liveTrip}
              onAddHotel={handleDemoAddHotel}
              onUpdateHotel={handleDemoUpdateHotel}
              onDeleteHotel={handleDemoDeleteHotel}
              openAddHotelSignal={openAddHotelSignal}
            />
          ) : null}

          {activeTab === "itinerary" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  data-testid="demo-add-attraction-btn"
                  onClick={() => setShowDemoAddAttr((v) => !v)}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <Plus className="h-4 w-4 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                  Nova Atração (Dia {selectedDay})
                </button>
                <button
                  type="button"
                  disabled={generatingDay || demoDays.length >= 6}
                  aria-busy={generatingDay}
                  data-testid="demo-generate-itinerary-btn"
                  onClick={handleDemoGenerateDay}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                >
                  {generatingDay ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Route className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {generatingDay ? "Gerando dia…" : "Gerar roteiro com IA"}
                </button>
              </div>

              {showDemoAddAttr ? (
                <form
                  onSubmit={handleDemoAddAttraction}
                  data-testid="demo-add-attraction-form"
                  className="vitrip-card space-y-3 rounded-2xl p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
                      Nova atração no Dia {selectedDay}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowDemoAddAttr(false)}
                      aria-label="Fechar formulário de atração"
                      className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="demo-new-attr-name" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Nome da atração *
                      </label>
                      <input
                        id="demo-new-attr-name"
                        required
                        autoComplete="off"
                        value={newAttrName}
                        onChange={(e) => setNewAttrName(e.target.value)}
                        placeholder="Ex.: Miradouro da Senhora do Monte…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="demo-new-attr-time" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Horário
                      </label>
                      <input
                        id="demo-new-attr-time"
                        autoComplete="off"
                        value={newAttrTime}
                        onChange={(e) => setNewAttrTime(e.target.value)}
                        placeholder="Ex.: Tarde · 17h00 às 18h30…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="demo-new-attr-addr" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Endereço (autocomplete)
                      </label>
                      <PlaceAutocomplete
                        id="demo-new-attr-addr"
                        name="demoAttrAddress"
                        mode="address"
                        value={newAttrAddress}
                        countryHint={liveTrip.country}
                        hasCoordinates={newAttrLat !== null && newAttrLng !== null}
                        onChange={setNewAttrAddress}
                        onSelect={(p) => {
                          setNewAttrLat(p.latitude);
                          setNewAttrLng(p.longitude);
                        }}
                        placeholder="Digite o local ou rua…"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="demo-new-attr-transport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Como chegar (deslocamento)
                      </label>
                      <input
                        id="demo-new-attr-transport"
                        autoComplete="off"
                        value={newAttrTransport}
                        onChange={(e) => setNewAttrTransport(e.target.value)}
                        placeholder="Ex.: Uber/Táxi · ~10 min a partir da Baixa…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="demo-new-attr-desc" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Descrição
                      </label>
                      <textarea
                        id="demo-new-attr-desc"
                        rows={2}
                        value={newAttrDesc}
                        onChange={(e) => setNewAttrDesc(e.target.value)}
                        placeholder="O que ver, tempo médio e dica prática…"
                        className="vitrip-input w-full rounded-xl p-3 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDemoAddAttr(false)}
                      className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      data-testid="demo-save-attraction-btn"
                      className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
                    >
                      Adicionar atração
                    </button>
                  </div>
                </form>
              ) : null}

              <DayItineraryMapView
                hotel={mapHotel}
                days={demoDays}
                destinationContext={{
                  city: liveTrip.destination,
                  country: liveTrip.country,
                }}
                selectedDayNumber={selectedDay}
                onSelectDayNumber={setSelectedDay}
                onToggleVisited={handleDemoToggleVisited}
                onEditAttraction={(attr) =>
                  setEditingDemoAttr({
                    id: attr.id,
                    name: attr.name,
                    description: attr.description,
                    bestTimeToVisit: attr.bestTimeToVisit,
                    curiosities: attr.curiosities,
                    physicalEffortWarning: attr.physicalEffortWarning,
                    transportTip: attr.transportTip ?? "",
                    latitude: attr.latitude,
                    longitude: attr.longitude,
                    address: attr.address,
                  })
                }
                onMoveAttraction={handleDemoMoveAttraction}
                onDeleteAttraction={handleDemoDeleteAttraction}
                onAddHotelClick={openDemoAddHotel}
              />

              <AttractionEditDrawer
                attraction={editingDemoAttr}
                destinationHint={liveTrip.country || liveTrip.destination}
                onClose={() => setEditingDemoAttr(null)}
                onSave={handleDemoSaveEdit}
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
                    className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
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
              embedded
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
