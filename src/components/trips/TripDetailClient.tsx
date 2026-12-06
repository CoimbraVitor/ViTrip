"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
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
  const [tab, setTab] = useState<DetailTab>("wallet");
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

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
      <Link
        href="/trips"
        className="vitrip-press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#0066CC] hover:text-[#004FA3]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Minhas viagens
      </Link>

      {/* Airy Apple-style trip header */}
      <section className="mt-2 rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 sm:p-7">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl">
          {trip.title}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-[#0066CC] tabular-nums">
          {trip.destination}
          {trip.country ? `, ${trip.country}` : ""} ·{" "}
          {formatTripDateRange(trip.startDate, trip.endDate)}
        </p>
        {trip.notes ? (
          <p className="mt-2.5 max-w-2xl text-sm text-[#515154]">
            {trip.notes}
          </p>
        ) : null}
      </section>

      {/* Clean horizontal underline tabs */}
      <nav
        aria-label="Seções da viagem"
        className="vitrip-tabs-scroll mt-5 flex gap-1 border-b border-black/[0.08]"
      >
        {(
          [
            { id: "wallet", label: "Carteira" },
            { id: "hotels", label: "Hotéis" },
            { id: "map", label: "Mapa & Roteiro" },
            { id: "travelers", label: "Viajantes" },
            { id: "ai", label: "IA & Docs" },
            { id: "settings", label: "Editar" },
          ] as const
        ).map(({ id, label }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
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

      {phase2Warning ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
        >
          {phase2Warning}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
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

            <div className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1D1D1F]">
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
                    <select
                      name="direction"
                      defaultValue="outbound"
                      aria-label="Trecho do voo"
                      className="min-h-11 rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3 text-sm text-[#1D1D1F]"
                    >
                      <option value="outbound">Ida</option>
                      <option value="return">Volta</option>
                      <option value="connection">Conexão</option>
                    </select>
                    <input
                      name="airline"
                      required
                      placeholder="Companhia (ex.: TAP)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                    />
                    <input
                      name="flightNumber"
                      required
                      placeholder="Voo (ex.: TP 082)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                    />
                    <input
                      name="departureAirport"
                      required
                      placeholder="Origem (ex.: GRU)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm uppercase text-[#1D1D1F]"
                    />
                    <input
                      name="arrivalAirport"
                      required
                      placeholder="Destino (ex.: LIS)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm uppercase text-[#1D1D1F]"
                    />
                    <input
                      name="bookingReference"
                      placeholder="Localizador"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm uppercase text-[#1D1D1F]"
                    />
                    <input
                      name="departureAt"
                      placeholder="Saída (ex.: 11/09 16:40)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                    />
                    <input
                      name="arrivalAt"
                      placeholder="Chegada (ex.: 12/09 06:25)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                    />
                    <input
                      name="baggageAllowance"
                      placeholder="Bagagem (ex.: 23kg + 10kg)"
                      className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                    />
                  </div>
                  {flightFormState.error ? (
                    <p className="text-sm font-medium text-[#C91D2A]">
                      {flightFormState.error}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={flightFormPending}
                    className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                  >
                    {flightFormPending ? "Salvando..." : "Salvar voo"}
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "hotels" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#515154]">
                Compare as cotações A, B e C e marque a opção escolhida.
              </p>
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
                className="space-y-3 rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    name="optionLabel"
                    required
                    defaultValue={nextHotelOptionLabel(trip.hotelOptions)}
                    placeholder="Letra (A, B, C)"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm uppercase text-[#1D1D1F]"
                  />
                  <input
                    name="hotelName"
                    required
                    placeholder="Nome do hotel *"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] sm:col-span-2"
                  />
                  <input
                    name="address"
                    placeholder="Endereço completo"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] sm:col-span-2"
                  />
                  <input
                    name="mealPlan"
                    placeholder="Regime (ex.: Café da manhã)"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F]"
                  />
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    placeholder="Latitude (opcional)"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
                  />
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    placeholder="Longitude (opcional)"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
                  />
                  <input
                    name="priceTotal"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Preço total"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm text-[#1D1D1F] tabular-nums"
                  />
                  <input
                    name="currency"
                    defaultValue="BRL"
                    maxLength={3}
                    placeholder="Moeda (BRL/EUR/USD)"
                    className="min-h-11 rounded-xl border border-black/[0.12] px-3 text-sm uppercase text-[#1D1D1F]"
                  />
                  <label className="flex min-h-11 items-center gap-2 rounded-xl border border-black/[0.12] px-3 text-sm font-medium text-[#1D1D1F]">
                    <input
                      type="checkbox"
                      name="isSelected"
                      defaultChecked={trip.hotelOptions.length === 0}
                      className="h-4 w-4 accent-[#0066CC]"
                    />
                    Marcar como selecionada
                  </label>
                </div>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Prós, contras, distância do metrô, escadas..."
                  className="w-full rounded-xl border border-black/[0.12] p-3 text-sm text-[#1D1D1F]"
                />
                {hotelFormState.error ? (
                  <p className="text-sm font-medium text-[#C91D2A]">
                    {hotelFormState.error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={hotelFormPending}
                  className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
                >
                  {hotelFormPending ? "Salvando..." : "Salvar opção"}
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
          />
        ) : null}

        {tab === "settings" ? <TripSettingsTab trip={trip} /> : null}
      </div>
    </main>
  );
}
