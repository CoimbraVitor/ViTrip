"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus, Utensils } from "lucide-react";
import {
  nextDayNumber,
  type ItineraryDay,
  type MapHotelPoint,
} from "@/domain/itinerary";
import {
  addAttractionAction,
  addDiningAction,
  addItineraryDayAction,
  deleteAttractionAction,
  deleteDiningAction,
  type Phase2ActionResult,
} from "@/app/trips/phase2-actions";
import {
  DayItineraryMapView,
  type ItineraryAttractionView,
} from "@/components/itinerary/DayItineraryMapView";

const initialResult: Phase2ActionResult = { ok: false, error: null };

function AddDiningInlineForm({
  tripId,
  attraction,
}: {
  tripId: string;
  attraction: ItineraryAttractionView;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    addDiningAction.bind(null, tripId, attraction.id),
    initialResult
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-xs font-bold text-[#0F4C5C] hover:bg-[#F8F9FA]"
      >
        <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
        Adicionar onde comer aqui perto
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-3 space-y-3 rounded-xl border border-[#CBD5E1] bg-[#F8F9FA] p-4"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <input
          name="name"
          required
          placeholder="Nome do restaurante *"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs sm:col-span-2"
        />
        <select
          name="category"
          defaultValue="cost_benefit"
          aria-label="Categoria de alimentação"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs"
        >
          <option value="fast_food">Fast Food</option>
          <option value="cost_benefit">Custo-Benefício</option>
          <option value="must_try">Indispensável</option>
        </select>
        <input
          name="specialty"
          placeholder="Especialidade (ex.: Bacalhau à Brás)"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs sm:col-span-2"
        />
        <input
          name="priceRange"
          defaultValue="€€"
          placeholder="Faixa (€, €€, €€€)"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs"
        />
        <input
          name="walkingMinutes"
          type="number"
          min={0}
          defaultValue={5}
          placeholder="Minutos a pé"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs"
        />
        <input
          name="latitude"
          type="number"
          step="any"
          required
          defaultValue={attraction.latitude}
          placeholder="Latitude *"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs"
        />
        <input
          name="longitude"
          type="number"
          step="any"
          required
          defaultValue={attraction.longitude}
          placeholder="Longitude *"
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs"
        />
      </div>

      {state.error ? (
        <p className="text-xs font-medium text-red-700">{state.error}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-xl bg-[#C2510E] px-4 text-xs font-bold text-white hover:bg-[#A3420A] disabled:opacity-60"
        >
          {pending ? "Salvando..." : "Salvar restaurante"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F172A]"
        >
          Fechar
        </button>
      </div>
    </form>
  );
}

export function TripItineraryTab({
  tripId,
  hotel,
  days,
}: {
  tripId: string;
  hotel: MapHotelPoint | null;
  days: ItineraryDay[];
}) {
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(
    days[0]?.dayNumber ?? 1
  );
  const [showAddDay, setShowAddDay] = useState(false);
  const [showAddAttraction, setShowAddAttraction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const currentDay =
    days.find((d) => d.dayNumber === selectedDayNumber) ?? days[0] ?? null;

  const [dayState, dayFormAction, dayPending] = useActionState(
    addItineraryDayAction.bind(null, tripId),
    initialResult
  );
  const [attrState, attrFormAction, attrPending] = useActionState(
    addAttractionAction.bind(null, tripId, currentDay?.id ?? ""),
    initialResult
  );

  function handleDeleteAttraction(attractionId: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteAttractionAction(tripId, attractionId);
      if (!res.ok) setActionError(res.error);
    });
  }

  function handleDeleteDining(diningId: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteDiningAction(tripId, diningId);
      if (!res.ok) setActionError(res.error);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[#475569]">
          Monte o roteiro dia a dia com rota no mapa Leaflet (OpenStreetMap) e sugestões de onde comer por perto.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAddAttraction(false);
              setShowAddDay((v) => !v);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-xs font-bold text-white hover:bg-[#0A3642]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Dia
          </button>
          {currentDay ? (
            <button
              type="button"
              onClick={() => {
                setShowAddDay(false);
                setShowAddAttraction((v) => !v);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#C2510E] px-4 text-xs font-bold text-white hover:bg-[#A3420A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova Atração (Dia {currentDay.dayNumber})
            </button>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {actionError}
        </div>
      ) : null}

      {showAddDay ? (
        <form
          action={dayFormAction}
          className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
        >
          <h3 className="text-sm font-bold text-[#0F172A]">
            Adicionar dia ao roteiro
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              name="dayNumber"
              type="number"
              min={1}
              required
              defaultValue={nextDayNumber(days)}
              placeholder="Dia Nº *"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="title"
              required
              placeholder="Título do dia *"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
            />
            <input
              name="date"
              type="date"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="summary"
              placeholder="Resumo do dia"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
            />
          </div>
          {dayState.error ? (
            <p className="text-sm font-medium text-red-700">{dayState.error}</p>
          ) : null}
          <button
            type="submit"
            disabled={dayPending}
            className="min-h-11 rounded-xl bg-[#0F4C5C] px-5 text-sm font-bold text-white disabled:opacity-60"
          >
            {dayPending ? "Salvando..." : "Salvar dia"}
          </button>
        </form>
      ) : null}

      {showAddAttraction && currentDay ? (
        <form
          action={attrFormAction}
          className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
        >
          <h3 className="text-sm font-bold text-[#0F172A]">
            Nova atração no Dia {currentDay.dayNumber}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              name="orderIndex"
              type="number"
              min={1}
              required
              defaultValue={currentDay.attractions.length + 1}
              placeholder="Ordem *"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="name"
              required
              placeholder="Nome da atração *"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
            />
            <input
              name="latitude"
              type="number"
              step="any"
              required
              defaultValue={hotel?.latitude ?? ""}
              placeholder="Latitude * (ex.: 38.7139)"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="longitude"
              type="number"
              step="any"
              required
              defaultValue={hotel?.longitude ?? ""}
              placeholder="Longitude * (ex.: -9.1334)"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="bestTimeToVisit"
              placeholder="Melhor horário"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
            <input
              name="description"
              placeholder="Descrição curta"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-3"
            />
            <input
              name="curiosities"
              placeholder="Curiosidades"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm sm:col-span-2"
            />
            <input
              name="physicalEffortWarning"
              placeholder="Alerta de esforço físico (opcional)"
              className="min-h-11 rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
          {attrState.error ? (
            <p className="text-sm font-medium text-red-700">{attrState.error}</p>
          ) : null}
          <button
            type="submit"
            disabled={attrPending}
            className="min-h-11 rounded-xl bg-[#C2510E] px-5 text-sm font-bold text-white hover:bg-[#A3420A] disabled:opacity-60"
          >
            {attrPending ? "Salvando..." : "Adicionar atração"}
          </button>
        </form>
      ) : null}

      <DayItineraryMapView
        hotel={hotel}
        days={days}
        selectedDayNumber={selectedDayNumber}
        onSelectDayNumber={setSelectedDayNumber}
        onDeleteAttraction={handleDeleteAttraction}
        onDeleteDining={handleDeleteDining}
        renderAttractionExtra={(attr) => (
          <AddDiningInlineForm tripId={tripId} attraction={attr} />
        )}
      />
    </div>
  );
}
