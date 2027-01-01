"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Compass,
  FileText,
  FileUp,
  Map,
  Plus,
  Settings,
  Utensils,
  Wallet,
} from "lucide-react";
import type { TripAlert, TripDocument, TripEditorialSummary } from "@/domain/ai";
import { extractTripCountries } from "@/domain/country-essentials";
import {
  buildWeatherNoticeSummary,
  type LoadedTripEssentials,
  type TripRouteSegment,
} from "@/domain/essentials";
import { pluralize } from "@/domain/format";
import type { ItineraryDay } from "@/domain/itinerary";
import type { ExchangeRate, TripWeatherSnapshot } from "@/domain/travel-pulse";
import type { TravelerProfile } from "@/domain/traveler";
import {
  getSelectedHotelMapPointForDay,
  type TripWithDetails,
} from "@/domain/trip";
import {
  addFlightAction,
  addHotelOptionAction,
  deleteFlightAction,
  deleteHotelOptionAction,
  updateHotelOptionAction,
  type ActionResult,
} from "@/app/trips/actions";
import { deleteDiningAction } from "@/app/trips/phase2-actions";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import type { WalletHotelFormValues } from "@/components/wallet/WalletHotelForm";
import { TripDiningTab } from "@/components/itinerary/TripDiningTab";
import { TripItineraryTab } from "@/components/trips/TripItineraryTab";
import { runChunkedItineraryGeneration } from "@/components/trips/run-chunked-itinerary-generation";
import { TripPdfPrefillPanel } from "@/components/trips/TripPdfPrefillPanel";
import { TripEssentialsTab } from "@/components/trips/TripEssentialsTab";
import { TripHeroBanner, computeTripDurationDays } from "@/components/trips/TripHeroBanner";
import { TripQuickStatusControl } from "@/components/trips/TripQuickStatusControl";
import { TripTabs } from "@/components/ui/TripTabs";
import { AirportCombobox } from "@/components/ui/AirportCombobox";
import { TripAiRagTab } from "@/components/trips/TripAiRagTab";
import { TripSettingsTab } from "@/components/trips/TripSettingsTab";
import { type UiAiError } from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { useOfflineWalletSync } from "@/components/pwa/use-offline-wallet-sync";

type DetailTab =
  | "itinerary"
  | "dining"
  | "essentials"
  | "wallet"
  | "documents";

type DetailView = DetailTab | "settings";

function resolveDetailView(value: string | null): DetailView {
  if (!value) return "itinerary";
  if (value === "itinerary" || value === "map") return "itinerary";
  if (value === "dining") return "dining";
  if (value === "essentials" || value === "summary") return "essentials";
  if (value === "wallet" || value === "hotels") return "wallet";
  if (value === "documents" || value === "ai") return "documents";
  if (value === "settings") return "settings";
  return "itinerary";
}

const initialResult: ActionResult = { ok: false, error: null };

const AIRLINE_SUGGESTIONS = [
  "LATAM",
  "GOL",
  "Azul",
  "TAP",
  "Air France",
  "Iberia",
  "British Airways",
  "ITA Airways",
] as const;

const BAGGAGE_SUGGESTIONS = [
  "Mala de mão 10 kg",
  "1 despachada 23 kg + mão 10 kg",
  "2 despachadas 23 kg + mão 10 kg",
] as const;

interface TripDetailClientProps {
  trip: TripWithDetails;
  itineraryDays: ItineraryDay[];
  linkedTravelers: TravelerProfile[];
  allTravelers: TravelerProfile[];
  alerts: TripAlert[];
  documents: TripDocument[];
  initialSummary?: TripEditorialSummary | null;
  exchangeRates?: ExchangeRate[];
  tripWeather?: TripWeatherSnapshot | null;
  initialEssentials?: LoadedTripEssentials;
  routeSegments?: TripRouteSegment[];
  phase2Warning?: string | null;
}

export function TripDetailClient({
  trip,
  itineraryDays,
  linkedTravelers,
  alerts,
  documents,
  initialSummary = null,
  tripWeather = null,
  initialEssentials,
  routeSegments = [],
  phase2Warning,
}: TripDetailClientProps) {
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();
  useOfflineWalletSync(trip);
  const [tab, setTabState] = useState<DetailView>("itinerary");
  const [essentialsNoticesRead, setEssentialsNoticesRead] = useState<boolean>(
    Boolean(initialEssentials?.noticesReadAt)
  );
  const hasEssentialsNotices = useMemo(() => {
    const matchedCountries = extractTripCountries({
      country: trip.country,
      tripLegs: trip.tripLegs,
    });
    return (
      matchedCountries.length > 0 ||
      Boolean(buildWeatherNoticeSummary(tripWeather))
    );
  }, [trip.country, trip.tripLegs, tripWeather]);
  const [liveDays, setLiveDays] = useState<ItineraryDay[]>(itineraryDays);
  useEffect(() => {
    setLiveDays(itineraryDays);
  }, [itineraryDays]);
  const [summary, setSummary] = useState<TripEditorialSummary | null>(
    initialSummary
  );
  const [selectedMapDay, setSelectedMapDay] = useState<number>(
    itineraryDays[0]?.dayNumber ?? 1
  );
  const [generatingFromSummary, setGeneratingFromSummary] = useState(false);
  const [summaryGenerateError, setSummaryGenerateError] =
    useState<UiAiError | null>(null);
  const [summaryGenerateNote, setSummaryGenerateNote] = useState<string | null>(
    null
  );
  const summaryGenLockRef = useRef(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [focusPdfSignal, setFocusPdfSignal] = useState(0);
  const [openAddHotelSignal, setOpenAddHotelSignal] = useState(0);

  const effectiveDays = liveDays;
  const activeMapDayObj =
    effectiveDays.find((d) => d.dayNumber === selectedMapDay) ??
    effectiveDays[0] ??
    null;
  const mapHotel = getSelectedHotelMapPointForDay(
    trip.hotelOptions,
    activeMapDayObj
      ? {
          date: activeMapDayObj.date,
          title: activeMapDayObj.title,
          summary: activeMapDayObj.summary,
        }
      : null
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    function syncFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const nextView = resolveDetailView(params.get("tab"));
      setTabState(nextView);
    }
    syncFromUrl();
    try {
      const raw = window.localStorage.getItem(`vitrip:essentials:v1:${trip.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { noticesReadAt?: string | null };
        if (parsed?.noticesReadAt) {
          setEssentialsNoticesRead(true);
        }
      }
    } catch {
      // Ignore storage access issues
    }
    const params = new URLSearchParams(window.location.search);
    const failedCount = Number(params.get("uploadWarning") ?? "0");
    if (Number.isFinite(failedCount) && failedCount > 0) {
      setUploadNotice(
        `${pluralize(failedCount, "arquivo PDF não pôde ser enviado", "arquivos PDF não puderam ser enviados")} na criação. Anexe novamente na aba Docs.`
      );
    }
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [trip.id]);

  function setTab(next: DetailView) {
    setTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const hadUploadWarning = url.searchParams.has("uploadWarning");
      if (url.searchParams.get("tab") !== next || hadUploadWarning) {
        url.searchParams.set("tab", next);
        url.searchParams.delete("uploadWarning");
        window.history.pushState({ tab: next }, "", url.toString());
      }
    }
  }
  const [showAddFlight, setShowAddFlight] = useState(false);
  const [flightAirline, setFlightAirline] = useState("");
  const [flightDepAirport, setFlightDepAirport] = useState("");
  const [flightArrAirport, setFlightArrAirport] = useState("");
  const [flightDepAt, setFlightDepAt] = useState("");
  const [flightArrAt, setFlightArrAt] = useState("");
  const [flightBaggage, setFlightBaggage] = useState("");
  const [showPdfPrefill, setShowPdfPrefill] = useState(false);
  const [prefillNotice, setPrefillNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyOptionId, setBusyOptionId] = useState<string | null>(null);
  const [deletingFlightId, setDeletingFlightId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const [flightFormState, flightFormAction, flightFormPending] = useActionState(
    addFlightAction.bind(null, trip.id),
    initialResult
  );

  useEffect(() => {
    if (flightFormState.ok) {
      setFlightAirline("");
      setFlightDepAirport("");
      setFlightArrAirport("");
      setFlightDepAt("");
      setFlightArrAt("");
      setFlightBaggage("");
      setShowAddFlight(false);
    }
  }, [flightFormState]);

  function openWalletAddHotel() {
    setTab("wallet");
    setOpenAddHotelSignal((n) => n + 1);
  }

  async function handleAddHotel(values: WalletHotelFormValues): Promise<string | null> {
    setActionError(null);
    const fd = new FormData();
    fd.set("hotelName", values.hotelName);
    fd.set("city", values.city);
    fd.set("address", values.address);
    if (values.latitude !== null) fd.set("latitude", String(values.latitude));
    if (values.longitude !== null) fd.set("longitude", String(values.longitude));
    fd.set("checkIn", values.checkIn);
    fd.set("checkOut", values.checkOut);
    fd.set("mealPlan", values.mealPlan);
    fd.set("notes", values.notes);
    fd.set("isSelected", "on");

    const res = await addHotelOptionAction(trip.id, initialResult, fd);
    if (!res.ok) return res.error ?? "Não foi possível salvar o hotel.";
    router.refresh();
    return null;
  }

  async function handleUpdateHotel(
    optionId: string,
    values: WalletHotelFormValues
  ): Promise<string | null> {
    setActionError(null);
    const fd = new FormData();
    fd.set("hotelName", values.hotelName);
    fd.set("city", values.city);
    fd.set("address", values.address);
    if (values.latitude !== null) fd.set("latitude", String(values.latitude));
    if (values.longitude !== null) fd.set("longitude", String(values.longitude));
    fd.set("checkIn", values.checkIn);
    fd.set("checkOut", values.checkOut);
    fd.set("mealPlan", values.mealPlan);
    fd.set("notes", values.notes);

    const res = await updateHotelOptionAction(trip.id, optionId, fd);
    if (!res.ok) return res.error ?? "Não foi possível atualizar o hotel.";
    router.refresh();
    return null;
  }

  function handleDeleteHotel(optionId: string) {
    setActionError(null);
    setBusyOptionId(optionId);
    startTransition(async () => {
      const res = await deleteHotelOptionAction(trip.id, optionId);
      if (!res.ok) setActionError(res.error);
      setBusyOptionId(null);
      router.refresh();
    });
  }

  function handleDeleteFlight(flightId: string) {
    setActionError(null);
    setDeletingFlightId(flightId);
    startTransition(async () => {
      const res = await deleteFlightAction(trip.id, flightId);
      if (!res.ok) setActionError(res.error);
      setDeletingFlightId(null);
    });
  }

  function openQuickPdfUpload() {
    setTab("documents");
    setFocusPdfSignal((n) => n + 1);
  }

  function handleDeleteDiningFromTab(diningId: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteDiningAction(trip.id, diningId);
      if (!res.ok) {
        setActionError(res.error);
      } else {
        setLiveDays((prev) =>
          prev.map((d) => ({
            ...d,
            attractions: d.attractions.map((a) => ({
              ...a,
              diningOptions: a.diningOptions.filter((f) => f.id !== diningId),
            })),
          }))
        );
      }
    });
  }

  async function handleGenerateFromSummary() {
    if (summaryGenLockRef.current) return;
    summaryGenLockRef.current = true;
    setGeneratingFromSummary(true);
    setSummaryGenerateError(null);
    setSummaryGenerateNote(null);

    try {
      const res = await runChunkedItineraryGeneration({
        tripId: trip.id,
        startDate: trip.startDate,
        endDate: trip.endDate,
        existingDays: liveDays,
        mode: "fill_missing",
        onProgress: (label) => setSummaryGenerateNote(label),
        onBatchComplete: ({ days: partialDays, summary: partialSummary }) => {
          setLiveDays(partialDays);
          if (partialSummary) setSummary(partialSummary);
        },
      });

      if (!res.ok) {
        recordAiOutcome({ ok: false, code: res.errorCode });
        setSummaryGenerateError(
          res.error ?? {
            message: "Não foi possível gerar o roteiro e resumo agora.",
          }
        );
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: res.usedMockAi });
      setLiveDays(res.days);
      if (res.summary) setSummary(res.summary);
      if (res.days[0]) setSelectedMapDay(res.days[0].dayNumber);
      setSummaryGenerateNote(
        res.createdDaysCount > 0
          ? `Roteiro com ${pluralize(res.createdDaysCount, "dia", "dias")} e resumo da viagem gerados.`
          : "Roteiro já estava completo."
      );
      router.refresh();
    } finally {
      setGeneratingFromSummary(false);
      summaryGenLockRef.current = false;
    }
  }

  const totalDiningCount = effectiveDays.reduce(
    (sum, d) =>
      sum + d.attractions.reduce((s, a) => s + a.diningOptions.length, 0),
    0
  );

  return (
    <main
      id="main-content"
      className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-16"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/trips"
          prefetch={true}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--vitrip-accent-ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Minhas viagens
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <TripQuickStatusControl
            tripId={trip.id}
            tripTitle={trip.title}
            status={trip.status}
            testId="trip-detail-status-control"
          />

          <button
            type="button"
            data-testid="trip-settings-shortcut"
            aria-label="Editar dados e configurações da viagem"
            aria-pressed={tab === "settings"}
            onClick={() => setTab(tab === "settings" ? "itinerary" : "settings")}
            className={`vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
              tab === "settings"
                ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Editar</span>
          </button>

          <button
            type="button"
            data-testid="open-pdf-prefill-btn"
            aria-expanded={showPdfPrefill}
            onClick={() => setShowPdfPrefill((v) => !v)}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            Importar PDF
          </button>
        </div>
      </div>

      {showPdfPrefill ? (
        <div className="mt-3 space-y-2">
          <TripPdfPrefillPanel
            trip={trip}
            onClose={() => setShowPdfPrefill(false)}
            onApplied={(msg) => setPrefillNotice(msg)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-4 py-2.5 text-xs text-[var(--vitrip-muted)]">
            <span>
              Quer guardar o voucher para consultar depois?
            </span>
            <button
              type="button"
              data-testid="quick-upload-pdf-btn"
              onClick={() => {
                setShowPdfPrefill(false);
                openQuickPdfUpload();
              }}
              className="vitrip-press min-h-11 rounded-lg px-2.5 font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              Anexar em Docs
            </button>
          </div>
        </div>
      ) : null}

      {prefillNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-xs font-semibold text-[var(--vitrip-success)]"
        >
          {prefillNotice}
        </div>
      ) : null}

      <div className="mt-2">
        <TripHeroBanner
          title={trip.title}
          destination={trip.destination}
          country={trip.country}
          startDate={trip.startDate}
          endDate={trip.endDate}
          notes={trip.notes}
          metrics={(() => {
            const duration = computeTripDurationDays(
              trip.startDate,
              trip.endDate
            );
            const selectedHotelList = trip.hotelOptions.filter(
              (h) => h.isSelected
            );
            const activeHotelList =
              selectedHotelList.length > 0
                ? selectedHotelList
                : trip.hotelOptions.slice(0, 1);
            const totalAttractions = effectiveDays.reduce(
              (sum, d) => sum + d.attractions.length,
              0
            );
            const fourthMetric = tripWeather?.dailyForecast?.[0]
              ? {
                  label: "Clima previsto",
                  value: `${Math.round(tripWeather.dailyForecast[0].tempMin)}–${Math.round(tripWeather.dailyForecast[0].tempMax)}°C`,
                }
              : {
                  label: "Carteira",
                  value:
                    trip.flights.length > 0
                      ? `${trip.flights.length} ${trip.flights.length === 1 ? "voo" : "voos"}`
                      : `${linkedTravelers.length} ${linkedTravelers.length === 1 ? "viajante" : "viajantes"}`,
                };
            return [
              {
                label: "Duração",
                value: duration ? `${duration} dias` : "A definir",
              },
              {
                label: "Hospedagem",
                value:
                  activeHotelList.length === 1
                    ? activeHotelList[0].hotelName
                    : activeHotelList.length > 1
                      ? `${activeHotelList.length} hotéis`
                      : "Sem hotel ainda",
              },
              {
                label: "Roteiro",
                value:
                  effectiveDays.length > 0
                    ? `${effectiveDays.length} ${effectiveDays.length === 1 ? "dia" : "dias"} · ${totalAttractions} paradas`
                    : "Ainda não gerado",
              },
              fourthMetric,
            ];
          })()}
        />
      </div>

      <TripTabs
        ariaLabel="Seções da viagem"
        idPrefix="trip-tab"
        activeTab={tab}
        onSelect={setTab}
        items={[
          { id: "itinerary", label: "Mapa", icon: Map },
          {
            id: "dining",
            label: "Restaurantes",
            icon: Utensils,
            count: totalDiningCount,
          },
          {
            id: "essentials",
            label: "Essenciais",
            icon: Compass,
            hasNotification: hasEssentialsNotices && !essentialsNoticesRead,
          },
          { id: "wallet", label: "Carteira", icon: Wallet },
          { id: "documents", label: "Docs", icon: FileText },
        ]}
      />

      {uploadNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs font-medium text-[var(--vitrip-text)]"
        >
          {uploadNotice}
        </div>
      ) : null}

      {phase2Warning ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs font-medium text-[var(--vitrip-text)]"
        >
          {phase2Warning}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-danger)]"
        >
          {actionError}
        </div>
      ) : null}

      <div
        role={tab === "settings" ? "region" : "tabpanel"}
        id={`trip-tab-panel-${tab}`}
        aria-labelledby={
          tab === "settings" ? "trip-settings-heading" : `trip-tab-${tab}`
        }
        className="mt-6"
      >
        {tab === "essentials" ? (
          <TripEssentialsTab
            mode="auth"
            tripId={trip.id}
            destination={trip.destination}
            country={trip.country}
            startDate={trip.startDate}
            endDate={trip.endDate}
            tripLegs={trip.tripLegs}
            hasHotel={trip.hotelOptions.length > 0}
            hasInsurance={Boolean(trip.insuranceProvider)}
            days={effectiveDays}
            summary={summary}
            weather={tripWeather}
            routeSegments={routeSegments}
            initialEssentials={initialEssentials}
            noticesRead={essentialsNoticesRead}
            onNoticesReadChange={setEssentialsNoticesRead}
            generating={generatingFromSummary}
            generateError={summaryGenerateError}
            generateNote={summaryGenerateNote}
            onGenerate={handleGenerateFromSummary}
            onOpenMapDay={(dayNum) => {
              setSelectedMapDay(dayNum);
              setTab("itinerary");
            }}
            onAddHotel={openWalletAddHotel}
          />
        ) : null}

        {tab === "wallet" ? (
          <div className="space-y-4">
            <TravelWalletSection
              trip={trip}
              onAddHotel={handleAddHotel}
              onUpdateHotel={handleUpdateHotel}
              onDeleteHotel={handleDeleteHotel}
              busyHotelId={busyOptionId}
              openAddHotelSignal={openAddHotelSignal}
              onDeleteFlight={handleDeleteFlight}
              deletingFlightId={deletingFlightId}
            />

            <div className="vitrip-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
                  Adicionar voo
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddFlight((v) => !v)}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {showAddFlight ? "Fechar" : "Novo voo"}
                </button>
              </div>

              {showAddFlight ? (
                <form action={flightFormAction} className="mt-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="flight-dir" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Trecho
                      </label>
                      <select
                        id="flight-dir"
                        name="direction"
                        defaultValue="outbound"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      >
                        <option value="outbound">Ida</option>
                        <option value="return">Volta</option>
                        <option value="connection">Conexão</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="flight-airline" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Companhia *
                      </label>
                      <input
                        id="flight-airline"
                        name="airline"
                        required
                        autoComplete="off"
                        value={flightAirline}
                        onChange={(e) => setFlightAirline(e.target.value)}
                        placeholder="Ex.: TAP, LATAM, Air France"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-num" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Número do voo *
                      </label>
                      <input
                        id="flight-num"
                        name="flightNumber"
                        required
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Ex.: TP 082"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <div
                        className="flex flex-wrap gap-1.5"
                        aria-label="Companhias aéreas frequentes"
                      >
                        {AIRLINE_SUGGESTIONS.map((airline) => {
                          const active =
                            flightAirline.trim().toLowerCase() ===
                            airline.toLowerCase();
                          return (
                            <button
                              key={airline}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setFlightAirline(active ? "" : airline)
                              }
                              className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                                active
                                  ? "bg-[var(--vitrip-accent)] text-white"
                                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                              }`}
                            >
                              {airline}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="flight-dep-airport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Aeroporto origem *
                      </label>
                      <AirportCombobox
                        id="flight-dep-airport"
                        name="departureAirport"
                        required
                        value={flightDepAirport}
                        onChange={setFlightDepAirport}
                        placeholder="Cidade ou IATA (ex.: GRU)"
                        testId="flight-dep-airport-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-arr-airport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Aeroporto destino *
                      </label>
                      <AirportCombobox
                        id="flight-arr-airport"
                        name="arrivalAirport"
                        required
                        value={flightArrAirport}
                        onChange={setFlightArrAirport}
                        placeholder="Cidade ou IATA (ex.: LIS)"
                        testId="flight-arr-airport-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-ref" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Localizador
                      </label>
                      <input
                        id="flight-ref"
                        name="bookingReference"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Ex.: ABC123"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-dep-at" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Data e horário de saída
                      </label>
                      <input
                        id="flight-dep-at"
                        name="departureAt"
                        type="datetime-local"
                        value={flightDepAt}
                        onChange={(e) => {
                          const next = e.target.value;
                          setFlightDepAt(next);
                          if (flightArrAt && next && flightArrAt < next) {
                            setFlightArrAt(next);
                          }
                        }}
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-arr-at" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Data e horário de chegada
                      </label>
                      <input
                        id="flight-arr-at"
                        name="arrivalAt"
                        type="datetime-local"
                        min={flightDepAt || undefined}
                        value={flightArrAt}
                        onChange={(e) => setFlightArrAt(e.target.value)}
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-baggage" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Franquia de bagagem
                      </label>
                      <input
                        id="flight-baggage"
                        name="baggageAllowance"
                        autoComplete="off"
                        value={flightBaggage}
                        onChange={(e) => setFlightBaggage(e.target.value)}
                        placeholder="Ex.: 1 despachada 23 kg + mão 10 kg"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <div
                        className="flex flex-wrap gap-1.5"
                        aria-label="Sugestões rápidas de bagagem"
                      >
                        {BAGGAGE_SUGGESTIONS.map((baggage) => {
                          const active =
                            flightBaggage.trim().toLowerCase() ===
                            baggage.toLowerCase();
                          return (
                            <button
                              key={baggage}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setFlightBaggage(active ? "" : baggage)
                              }
                              className={`vitrip-press min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                                active
                                  ? "bg-[var(--vitrip-accent)] text-white"
                                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                              }`}
                            >
                              {baggage}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  {flightFormState.error ? (
                    <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
                      {flightFormState.error}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={flightFormPending}
                    aria-busy={flightFormPending}
                    className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                  >
                    {flightFormPending ? "Salvando…" : "Salvar voo"}
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "itinerary" ? (
          <TripItineraryTab
            tripId={trip.id}
            destination={trip.destination}
            country={trip.country}
            destinationHint={trip.country || trip.destination}
            tripStartDate={trip.startDate}
            tripEndDate={trip.endDate}
            hotel={mapHotel}
            days={effectiveDays}
            selectedDayNumber={selectedMapDay}
            onSelectDayNumber={setSelectedMapDay}
            onAddHotelClick={openWalletAddHotel}
            onItineraryGenerated={({ days: nextDays, summary: nextSummary }) => {
              setLiveDays(nextDays);
              if (nextSummary) setSummary(nextSummary);
            }}
          />
        ) : null}

        {tab === "dining" ? (
          <TripDiningTab
            days={effectiveDays}
            destinationContext={{ city: trip.destination, country: trip.country }}
            onOpenDayOnMap={(dayNum) => {
              setSelectedMapDay(dayNum);
              setTab("itinerary");
            }}
            onDeleteDining={handleDeleteDiningFromTab}
          />
        ) : null}

        {tab === "documents" ? (
          <TripAiRagTab
            tripId={trip.id}
            initialAlerts={alerts}
            initialDocuments={documents}
            focusUploadSignal={focusPdfSignal}
          />
        ) : null}

        {tab === "settings" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="trip-settings-heading"
                className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
              >
                Configurações da viagem
              </h2>
              <button
                type="button"
                onClick={() => setTab("itinerary")}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Voltar ao mapa
              </button>
            </div>
            <TripSettingsTab trip={trip} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
