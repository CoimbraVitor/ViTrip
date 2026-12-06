"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Plus, Upload } from "lucide-react";
import type { TripAlert, TripDocument } from "@/domain/ai";
import type { ItineraryDay } from "@/domain/itinerary";
import type { TravelerProfile } from "@/domain/traveler";
import {
  formatTripDateRange,
  getSelectedHotelMapPoint,
  nextHotelOptionLabel,
  type TripWithDetails,
} from "@/domain/trip";
import {
  addFlightAction,
  addHotelOptionAction,
  deleteFlightAction,
  deleteHotelOptionAction,
  selectHotelOptionAction,
  type ActionResult,
} from "@/app/trips/actions";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import { HotelOptionsBoard } from "@/components/wallet/HotelOptionsBoard";
import { TripItineraryTab } from "@/components/trips/TripItineraryTab";
import { TripTravelersTab } from "@/components/trips/TripTravelersTab";
import { TripAiRagTab } from "@/components/trips/TripAiRagTab";
import { TripSettingsTab } from "@/components/trips/TripSettingsTab";
import { useOfflineWalletSync } from "@/components/pwa/use-offline-wallet-sync";

type DetailTab = "wallet" | "hotels" | "map" | "travelers" | "ai" | "settings";

const VALID_DETAIL_TABS: readonly DetailTab[] = [
  "wallet",
  "hotels",
  "map",
  "travelers",
  "ai",
  "settings",
];

function isDetailTab(value: string | null): value is DetailTab {
  return value !== null && (VALID_DETAIL_TABS as readonly string[]).includes(value);
}

const initialResult: ActionResult = { ok: false, error: null };

interface TripDetailClientProps {
  trip: TripWithDetails;
  itineraryDays: ItineraryDay[];
  linkedTravelers: TravelerProfile[];
  allTravelers: TravelerProfile[];
  alerts: TripAlert[];
  documents: TripDocument[];
  phase2Warning?: string | null;
}

export function TripDetailClient({
  trip,
  itineraryDays,
  linkedTravelers,
  allTravelers,
  alerts,
  documents,
  phase2Warning,
}: TripDetailClientProps) {
  const mapHotel = getSelectedHotelMapPoint(trip.hotelOptions);
  useOfflineWalletSync(trip);
  const [tab, setTabState] = useState<DetailTab>("wallet");
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [focusPdfSignal, setFocusPdfSignal] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paramTab = params.get("tab");
    if (isDetailTab(paramTab)) {
      setTabState(paramTab);
    }
    const failedCount = Number(params.get("uploadWarning") ?? "0");
    if (Number.isFinite(failedCount) && failedCount > 0) {
      setUploadNotice(
        `${failedCount} PDF(s) não puderam ser enviados na criação. Você pode anexá-los novamente abaixo.`
      );
    }
  }, []);

  function setTab(next: DetailTab) {
    setTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      url.searchParams.delete("uploadWarning");
      window.history.replaceState(null, "", url.toString());
    }
  }
  const [showAddFlight, setShowAddFlight] = useState(false);
  const [showAddHotel, setShowAddHotel] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyOptionId, setBusyOptionId] = useState<string | null>(null);
  const [deletingFlightId, setDeletingFlightId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const [hotelFormState, hotelFormAction, hotelFormPending] = useActionState(
    addHotelOptionAction.bind(null, trip.id),
    initialResult
  );
  const [flightFormState, flightFormAction, flightFormPending] = useActionState(
    addFlightAction.bind(null, trip.id),
    initialResult
  );

  function handleSelectHotel(optionId: string) {
    setActionError(null);
    setBusyOptionId(optionId);
    startTransition(async () => {
      const res = await selectHotelOptionAction(trip.id, optionId);
      if (!res.ok) setActionError(res.error);
      setBusyOptionId(null);
    });
  }

  function handleDeleteHotel(optionId: string) {
    setActionError(null);
    setBusyOptionId(optionId);
    startTransition(async () => {
      const res = await deleteHotelOptionAction(trip.id, optionId);
      if (!res.ok) setActionError(res.error);
      setBusyOptionId(null);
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
    setTab("ai");
    setFocusPdfSignal((n) => n + 1);
  }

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

        <button
          type="button"
          data-testid="quick-upload-pdf-btn"
          onClick={openQuickPdfUpload}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3]"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Enviar PDF
        </button>
      </div>

      {/* Crisp compact trip header — essential title + dates only */}
      <section className="vitrip-card mt-2 rounded-2xl p-5 sm:p-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
          {trip.title}
        </h1>
        <p className="mt-1 text-sm font-medium text-[var(--vitrip-accent-ink)] tabular-nums">
          {trip.destination}
          {trip.country ? `, ${trip.country}` : ""} ·{" "}
          {formatTripDateRange(trip.startDate, trip.endDate)}
        </p>
        {trip.notes ? (
          <details className="vitrip-disclosure group mt-2">
            <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span>Notas da viagem</span>
              <ChevronDown
                className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-1 max-w-2xl text-sm text-[var(--vitrip-muted)]">
              {trip.notes}
            </p>
          </details>
        ) : null}
      </section>

      {/* Clean horizontal underline tabs — synced with URL ?tab=... */}
      <nav
        aria-label="Seções da viagem"
        role="tablist"
        className="vitrip-tabs-scroll mt-5 flex gap-1 border-b border-[var(--vitrip-border)]"
      >
        {(
          [
            { id: "wallet", label: "Carteira", count: null },
            { id: "hotels", label: "Hotéis", count: trip.hotelOptions.length },
            { id: "map", label: "Mapa & Roteiro", count: itineraryDays.length },
            { id: "travelers", label: "Viajantes", count: linkedTravelers.length },
            { id: "ai", label: "IA & Docs", count: documents.length + alerts.length },
            { id: "settings", label: "Editar", count: null },
          ] as const
        ).map(({ id, label, count }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`vitrip-press inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 border-b-2 px-3.5 text-sm font-semibold ${
                active
                  ? "border-[var(--vitrip-accent-ink)] text-[var(--vitrip-accent-ink)]"
                  : "border-transparent text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              <span>{label}</span>
              {count !== null && count > 0 ? (
                <span className="rounded-full bg-[var(--vitrip-surface-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)] tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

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

      <div className="mt-6">
        {tab === "wallet" ? (
          <div className="space-y-4">
            <TravelWalletSection
              trip={trip}
              onSelectHotelsTab={() => setTab("hotels")}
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
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3]"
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
                        placeholder="Ex.: TAP…"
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
                        placeholder="Ex.: TP 082…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-dep-airport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Aeroporto origem *
                      </label>
                      <input
                        id="flight-dep-airport"
                        name="departureAirport"
                        required
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Ex.: GRU…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-arr-airport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Aeroporto destino *
                      </label>
                      <input
                        id="flight-arr-airport"
                        name="arrivalAirport"
                        required
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Ex.: LIS…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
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
                        placeholder="Ex.: ABC123…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-dep-at" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Horário de saída
                      </label>
                      <input
                        id="flight-dep-at"
                        name="departureAt"
                        autoComplete="off"
                        placeholder="Ex.: 11/09 16:40…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="flight-arr-at" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                        Horário de chegada
                      </label>
                      <input
                        id="flight-arr-at"
                        name="arrivalAt"
                        autoComplete="off"
                        placeholder="Ex.: 12/09 06:25…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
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
                        placeholder="Ex.: 23kg + 10kg…"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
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
                    className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                  >
                    {flightFormPending ? "Salvando…" : "Salvar voo"}
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "hotels" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddHotel((v) => !v)}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showAddHotel ? "Fechar" : "Adicionar hotel"}
              </button>
            </div>

            {showAddHotel ? (
              <form
                action={hotelFormAction}
                className="vitrip-card space-y-3 rounded-2xl p-5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="hotel-opt" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Opção (A, B, C) *
                    </label>
                    <input
                      id="hotel-opt"
                      name="optionLabel"
                      required
                      autoComplete="off"
                      defaultValue={nextHotelOptionLabel(trip.hotelOptions)}
                      placeholder="Ex.: A…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="hotel-name" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Nome do hotel *
                    </label>
                    <input
                      id="hotel-name"
                      name="hotelName"
                      required
                      autoComplete="off"
                      placeholder="Ex.: Hotel Avenida Palace…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="hotel-addr" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Endereço completo
                    </label>
                    <input
                      id="hotel-addr"
                      name="address"
                      autoComplete="off"
                      placeholder="Ex.: Rua 1º de Dezembro, 123…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="hotel-meal" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Regime
                    </label>
                    <input
                      id="hotel-meal"
                      name="mealPlan"
                      autoComplete="off"
                      placeholder="Ex.: Café da manhã…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="hotel-lat" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Latitude (opcional)
                    </label>
                    <input
                      id="hotel-lat"
                      name="latitude"
                      type="number"
                      step="any"
                      placeholder="Ex.: 38.7155…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="hotel-lng" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Longitude (opcional)
                    </label>
                    <input
                      id="hotel-lng"
                      name="longitude"
                      type="number"
                      step="any"
                      placeholder="Ex.: -9.1419…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="hotel-price" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Preço total
                    </label>
                    <input
                      id="hotel-price"
                      name="priceTotal"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Ex.: 890.00…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="hotel-curr" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                      Moeda
                    </label>
                    <input
                      id="hotel-curr"
                      name="currency"
                      defaultValue="BRL"
                      maxLength={3}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="BRL/EUR/USD…"
                      className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm uppercase"
                    />
                  </div>
                  <label className="vitrip-input flex min-h-11 cursor-pointer items-center gap-2 self-end rounded-xl px-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      name="isSelected"
                      defaultChecked={trip.hotelOptions.length === 0}
                      className="h-4 w-4 accent-[#0066CC]"
                    />
                    Marcar como selecionada
                  </label>
                </div>
                <div>
                  <label htmlFor="hotel-notes" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                    Observações do hotel
                  </label>
                  <textarea
                    id="hotel-notes"
                    name="notes"
                    rows={2}
                    placeholder="Prós, contras, distância do metrô, escadas…"
                    className="vitrip-input w-full rounded-xl p-3 text-sm"
                  />
                </div>
                {hotelFormState.error ? (
                  <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
                    {hotelFormState.error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={hotelFormPending}
                  aria-busy={hotelFormPending}
                  className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                >
                  {hotelFormPending ? "Salvando…" : "Salvar opção"}
                </button>
              </form>
            ) : null}

            <HotelOptionsBoard
              options={trip.hotelOptions}
              onSelect={handleSelectHotel}
              onDelete={handleDeleteHotel}
              busyOptionId={busyOptionId}
            />
          </div>
        ) : null}

        {tab === "map" ? (
          <TripItineraryTab
            tripId={trip.id}
            hotel={mapHotel}
            days={itineraryDays}
          />
        ) : null}

        {tab === "travelers" ? (
          <TripTravelersTab
            tripId={trip.id}
            linkedTravelers={linkedTravelers}
            allTravelers={allTravelers}
          />
        ) : null}

        {tab === "ai" ? (
          <TripAiRagTab
            tripId={trip.id}
            initialAlerts={alerts}
            initialDocuments={documents}
            focusUploadSignal={focusPdfSignal}
          />
        ) : null}

        {tab === "settings" ? <TripSettingsTab trip={trip} /> : null}
      </div>
    </main>
  );
}
