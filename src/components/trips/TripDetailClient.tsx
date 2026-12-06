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
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#0F4C5C] transition-colors hover:text-[#0A3642]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Minhas viagens
      </Link>

      {/* Clean Hero Banner — metadata underneath H1, zero eyebrow badge */}
      <section className="mt-2 rounded-xl bg-[#0F4C5C] p-5 text-white sm:p-6">
        <h1 className="text-2xl font-bold tracking-tight">{trip.title}</h1>
        <p className="mt-1 text-sm font-medium text-white/85">
          {trip.destination}
          {trip.country ? `, ${trip.country}` : ""} ·{" "}
          {formatTripDateRange(trip.startDate, trip.endDate)}
        </p>
        {trip.notes ? (
          <p className="mt-2.5 max-w-2xl text-sm text-white/90">{trip.notes}</p>
        ) : null}
      </section>

      {/* Clean horizontal underline tabs */}
      <nav
        aria-label="Seções da viagem"
        className="vitrip-tabs-scroll mt-5 flex gap-1 border-b border-[#E2E8F0]"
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
              className={`min-h-11 shrink-0 snap-start border-b-2 px-3.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-[#0F4C5C] text-[#0F4C5C]"
                  : "border-transparent text-[#475569] hover:text-[#0F172A]"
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

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Adicionar voo
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddFlight((v) => !v)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A3642]"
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
                      className="min-h-11 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
                    >
                      <option value="outbound">Ida</option>
                      <option value="return">Volta</option>
                      <option value="connection">Conexão</option>
                    </select>
                    <input
                      name="airline"
                      required
                      placeholder="Companhia (ex.: TAP)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="flightNumber"
                      required
                      placeholder="Voo (ex.: TP 082)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="departureAirport"
                      required
                      placeholder="Origem (ex.: GRU)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="arrivalAirport"
                      required
                      placeholder="Destino (ex.: LIS)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="bookingReference"
                      placeholder="Localizador"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="departureAt"
                      placeholder="Saída (ex.: 11/09 16:40)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="arrivalAt"
                      placeholder="Chegada (ex.: 12/09 06:25)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="baggageAllowance"
                      placeholder="Bagagem (ex.: 23kg + 10kg)"
                      className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                  </div>
                  {flightFormState.error ? (
                    <p className="text-sm font-medium text-red-700">
                      {flightFormState.error}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={flightFormPending}
                    className="min-h-11 rounded-lg bg-[#C2510E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#A3420A] disabled:opacity-60"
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
              <p className="text-sm text-[#475569]">
                Compare as cotações A, B e C e marque a opção escolhida.
              </p>
              <button
                type="button"
                onClick={() => setShowAddHotel((v) => !v)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#C2510E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#A3420A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showAddHotel ? "Fechar" : "Adicionar hotel"}
              </button>
            </div>

            {showAddHotel ? (
              <form
                action={hotelFormAction}
                className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    name="optionLabel"
                    required
                    defaultValue={nextHotelOptionLabel(trip.hotelOptions)}
                    placeholder="Letra (A, B, C)"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm uppercase"
                  />
                  <input
                    name="hotelName"
                    required
                    placeholder="Nome do hotel *"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    name="address"
                    placeholder="Endereço completo"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    name="mealPlan"
                    placeholder="Regime (ex.: Café da manhã)"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    placeholder="Latitude (opcional)"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    placeholder="Longitude (opcional)"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="priceTotal"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Preço total"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="currency"
                    defaultValue="BRL"
                    maxLength={3}
                    placeholder="Moeda (BRL/EUR/USD)"
                    className="min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-sm uppercase"
                  />
                  <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[#E2E8F0] px-3 text-sm font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      name="isSelected"
                      defaultChecked={trip.hotelOptions.length === 0}
                      className="h-4 w-4 accent-[#0F4C5C]"
                    />
                    Marcar como selecionada
                  </label>
                </div>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Prós, contras, distância do metrô, escadas..."
                  className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm"
                />
                {hotelFormState.error ? (
                  <p className="text-sm font-medium text-red-700">
                    {hotelFormState.error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={hotelFormPending}
                  className="min-h-11 rounded-lg bg-[#0F4C5C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0A3642] disabled:opacity-60"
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
