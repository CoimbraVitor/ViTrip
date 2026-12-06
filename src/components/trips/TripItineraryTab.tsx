"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Route, Utensils } from "lucide-react";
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
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";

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
        className="vitrip-press mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
      >
        <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
        Adicionar restaurante perto
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-3 space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-4"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <input
          name="name"
          required
          placeholder="Nome do restaurante *"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs sm:col-span-2"
        />
        <select
          name="category"
          defaultValue="cost_benefit"
          aria-label="Categoria de alimentação"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs"
        >
          <option value="fast_food">Fast Food</option>
          <option value="cost_benefit">Custo-Benefício</option>
          <option value="must_try">Indispensável</option>
        </select>
        <input
          name="specialty"
          placeholder="Especialidade (ex.: Bacalhau à Brás)"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs sm:col-span-2"
        />
        <input
          name="priceRange"
          defaultValue="€€"
          placeholder="Faixa (€, €€, €€€)"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs"
        />
        <input
          name="walkingMinutes"
          type="number"
          min={0}
          defaultValue={5}
          placeholder="Minutos a pé"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs tabular-nums"
        />
        <input
          name="latitude"
          type="number"
          step="any"
          required
          defaultValue={attraction.latitude}
          placeholder="Latitude *"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs tabular-nums"
        />
        <input
          name="longitude"
          type="number"
          step="any"
          required
          defaultValue={attraction.longitude}
          placeholder="Longitude *"
          className="vitrip-input min-h-11 rounded-xl px-3 text-xs tabular-nums"
        />
      </div>

      {state.error ? (
        <p className="text-xs font-medium text-[var(--vitrip-danger)]">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
        >
          {pending ? "Salvando..." : "Salvar restaurante"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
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
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();

  const [liveDays, setLiveDays] = useState<ItineraryDay[]>(days);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(
    days[0]?.dayNumber ?? 1
  );
  const [showAddDay, setShowAddDay] = useState(false);
  const [showAddAttraction, setShowAddAttraction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<UiAiError | null>(null);
  const [generateNote, setGenerateNote] = useState<string | null>(null);
  const generateLockRef = useRef(false);
  const [, startTransition] = useTransition();

  const effectiveDays = liveDays.length >= days.length ? liveDays : days;
  const totalAttractions = effectiveDays.reduce(
    (sum, d) => sum + d.attractions.length,
    0
  );
  const currentDay =
    effectiveDays.find((d) => d.dayNumber === selectedDayNumber) ??
    effectiveDays[0] ??
    null;

  const [dayState, dayFormAction, dayPending] = useActionState(
    addItineraryDayAction.bind(null, tripId),
    initialResult
  );
  const [attrState, attrFormAction, attrPending] = useActionState(
    addAttractionAction.bind(null, tripId, currentDay?.id ?? ""),
    initialResult
  );

  async function handleGenerateItinerary() {
    if (generateLockRef.current) return;
    generateLockRef.current = true;
    setGenerating(true);
    setGenerateError(null);
    setGenerateNote(null);

    try {
      const idempotencyKey = `gen-${tripId}-${Date.now()}`;
      const res = await fetch(`/api/trips/${tripId}/generate-itinerary`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": idempotencyKey,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
        setGenerateError({
          message: json.error ?? "Não foi possível gerar o roteiro agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
      const updated = (json.days ?? []) as ItineraryDay[];
      setLiveDays(updated);
      if (updated[0]) setSelectedDayNumber(updated[0].dayNumber);
      setGenerateNote(
        json.createdDaysCount > 0
          ? `${json.createdDaysCount} dia(s) gerado(s) e salvo(s) no mapa.`
          : "Todos os dias planejados já possuem atrações cadastradas."
      );
      router.refresh();
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setGenerateError({
        message: "Falha de rede ao gerar o roteiro.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setGenerating(false);
      generateLockRef.current = false;
    }
  }

  function handleDeleteAttraction(attractionId: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteAttractionAction(tripId, attractionId);
      if (!res.ok) {
        setActionError(res.error);
      } else {
        setLiveDays((prev) =>
          prev.map((d) => ({
            ...d,
            attractions: d.attractions.filter((a) => a.id !== attractionId),
          }))
        );
      }
    });
  }

  function handleDeleteDining(diningId: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteDiningAction(tripId, diningId);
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

  return (
    <div className="space-y-5">
      {/* Highlighted empty-state CTA to generate the full itinerary with AI */}
      {totalAttractions === 0 ? (
        <section className="vitrip-card rounded-2xl p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]">
                Monte o roteiro completo em um toque
              </h2>
              <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
                A IA usa destino, datas, hotel e viajantes para criar paradas no mapa, curiosidades e restaurantes locais.
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              aria-busy={generating}
              data-testid="generate-itinerary-btn"
              onClick={handleGenerateItinerary}
              className="vitrip-press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Route className="h-4 w-4" aria-hidden="true" />
              )}
              {generating ? "Gerando roteiro..." : "Gerar roteiro com IA"}
            </button>
          </div>
        </section>
      ) : null}

      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {totalAttractions > 0 ? (
          <button
            type="button"
            disabled={generating}
            aria-busy={generating}
            data-testid="generate-itinerary-btn"
            onClick={handleGenerateItinerary}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Route className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {generating ? "Complementando..." : "Gerar roteiro com IA"}
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            setShowAddAttraction(false);
            setShowAddDay((v) => !v);
          }}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <Plus
            className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
            aria-hidden="true"
          />
          Novo Dia
        </button>

        {currentDay ? (
          <button
            type="button"
            onClick={() => {
              setShowAddDay(false);
              setShowAddAttraction((v) => !v);
            }}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0066CC] px-4 text-xs font-semibold text-white hover:bg-[#004FA3]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova Atração (Dia {currentDay.dayNumber})
          </button>
        ) : null}
      </div>

      {generateNote ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-success)]"
        >
          {generateNote}
        </div>
      ) : null}

      {generateError ? (
        <AiErrorCallout
          error={generateError}
          onRetry={handleGenerateItinerary}
          retrying={generating}
        />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-danger)]"
        >
          {actionError}
        </div>
      ) : null}

      {showAddDay ? (
        <form
          action={dayFormAction}
          className="vitrip-card space-y-3 rounded-2xl p-5"
        >
          <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
            Adicionar dia ao roteiro
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              name="dayNumber"
              type="number"
              min={1}
              required
              defaultValue={nextDayNumber(effectiveDays)}
              placeholder="Dia Nº *"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
            />
            <input
              name="title"
              required
              placeholder="Título do dia *"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm sm:col-span-2"
            />
            <input
              name="date"
              type="date"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
            />
            <input
              name="summary"
              placeholder="Resumo do dia"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm sm:col-span-2"
            />
          </div>
          {dayState.error ? (
            <p className="text-sm font-medium text-[var(--vitrip-danger)]">
              {dayState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={dayPending}
            className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {dayPending ? "Salvando..." : "Salvar dia"}
          </button>
        </form>
      ) : null}

      {showAddAttraction && currentDay ? (
        <form
          action={attrFormAction}
          className="vitrip-card space-y-3 rounded-2xl p-5"
        >
          <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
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
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
            />
            <input
              name="name"
              required
              placeholder="Nome da atração *"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm sm:col-span-2"
            />
            <input
              name="latitude"
              type="number"
              step="any"
              required
              defaultValue={hotel?.latitude ?? ""}
              placeholder="Latitude * (ex.: 38.7139)"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
            />
            <input
              name="longitude"
              type="number"
              step="any"
              required
              defaultValue={hotel?.longitude ?? ""}
              placeholder="Longitude * (ex.: -9.1334)"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm tabular-nums"
            />
            <input
              name="bestTimeToVisit"
              placeholder="Melhor horário"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
            />
            <input
              name="description"
              placeholder="Descrição curta"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm sm:col-span-3"
            />
            <input
              name="curiosities"
              placeholder="Curiosidades"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm sm:col-span-2"
            />
            <input
              name="physicalEffortWarning"
              placeholder="Alerta de esforço físico (opcional)"
              className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
            />
          </div>
          {attrState.error ? (
            <p className="text-sm font-medium text-[var(--vitrip-danger)]">
              {attrState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={attrPending}
            className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {attrPending ? "Salvando..." : "Adicionar atração"}
          </button>
        </form>
      ) : null}

      <DayItineraryMapView
        hotel={hotel}
        days={effectiveDays}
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
