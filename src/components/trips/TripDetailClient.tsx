"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Map,
  Plane,
  Plus,
  Settings2,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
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
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[#0F4C5C] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para Minhas Viagens
      </Link>

      <section className="mt-3 rounded-2xl bg-[#0F4C5C] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
            {trip.destination}
            {trip.country ? ` • ${trip.country}` : ""}
          </span>
          <span className="text-xs font-semibold text-white/90">
            {formatTripDateRange(trip.startDate, trip.endDate)}
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
          {trip.title}
        </h1>
        {trip.notes ? (
          <p className="mt-1.5 text-sm text-white/90">{trip.notes}</p>
        ) : null}
      </section>

      <nav
        aria-label="Seções da viagem"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
      >
        {(
          [
            { id: "wallet", label: "Carteira", icon: Wallet },
            { id: "hotels", label: "Hotéis", icon: Building2 },
            { id: "map", label: "Mapa & Roteiro", icon: Map },
            { id: "travelers", label: "Viajantes", icon: Users },
            { id: "ai", label: "IA & Docs", icon: Sparkles },
            { id: "settings", label: "Editar Dados", icon: Settings2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={active}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
                active
                  ? "bg-[#0F4C5C] text-white"
                  : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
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

            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Adicionar voo à Carteira
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddFlight((v) => !v)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-3.5 text-xs font-bold text-white"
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
                      className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
                    >
                      <option value="outbound">Ida</option>
                      <option value="return">Volta</option>
                      <option value="connection">Conexão</option>
                    </select>
                    <input
                      name="airline"
                      required
                      placeholder="Companhia (ex.: TAP)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="flightNumber"
                      required
                      placeholder="Voo (ex.: TP 082)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="departureAirport"
                      required
                      placeholder="Origem (ex.: GRU)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="arrivalAirport"
                      required
                      placeholder="Destino (ex.: LIS)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="bookingReference"
                      placeholder="Localizador"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm uppercase"
                    />
                    <input
                      name="departureAt"
                      placeholder="Saída (ex.: 11/09 16:40)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="arrivalAt"
                      placeholder="Chegada (ex.: 12/09 06:25)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      name="baggageAllowance"
                      placeholder="Bagagem (ex.: 23kg + 10kg)"
                      className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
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
                    className="min-h-11 rounded-xl bg-[#C2510E] px-5 text-sm font-bold text-white transition hover:bg-[#A3420A] disabled:opacity-60"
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
                Cadastre as cotações A, B, C e marque a <strong>opção selecionada</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowAddHotel((v) => !v)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#C2510E] px-4 text-sm font-bold text-white transition hover:bg-[#A3420A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showAddHotel ? "Fechar formulário" : "Adicionar opção de hotel"}
              </button>
            </div>

            {showAddHotel ? (
              <form
                action={hotelFormAction}
                className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    name="optionLabel"
                    required
                    defaultValue={nextHotelOptionLabel(trip.hotelOptions)}
                    placeholder="Rótulo (A, B, C)"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm uppercase"
                  />
                  <input
                    name="hotelName"
                    required
                    placeholder="Nome do hotel *"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    name="address"
                    placeholder="Endereço completo"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    name="mealPlan"
                    placeholder="Regime (ex.: Café da manhã)"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    placeholder="Latitude (opcional, p/ mapa)"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    placeholder="Longitude (opcional, p/ mapa)"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="priceTotal"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Preço total"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                  <input
                    name="currency"
                    defaultValue="BRL"
                    maxLength={3}
                    placeholder="Moeda (BRL/EUR/USD)"
                    className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm uppercase"
                  />
                  <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 text-sm font-semibold text-[#0F172A]">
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
                  className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
                />
                {hotelFormState.error ? (
                  <p className="text-sm font-medium text-red-700">
                    {hotelFormState.error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={hotelFormPending}
                  className="min-h-11 rounded-xl bg-[#0F4C5C] px-5 text-sm font-bold text-white disabled:opacity-60"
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
