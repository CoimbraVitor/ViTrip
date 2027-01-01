"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronDown,
  Loader2,
  Plus,
  Route,
  Utensils,
} from "lucide-react";
import {
  nextDayNumber,
  type ItineraryDay,
  type MapHotelPoint,
} from "@/domain/itinerary";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import {
  addAttractionAction,
  addDiningAction,
  addItineraryDayAction,
  deleteAttractionAction,
  deleteDiningAction,
  moveAttractionToDayAction,
  toggleAttractionVisitedAction,
  updateAttractionAction,
  type Phase2ActionResult,
} from "@/app/trips/phase2-actions";
import {
  AttractionEditDrawer,
  type EditableAttractionValues,
} from "@/components/itinerary/AttractionEditDrawer";
import {
  DayItineraryMapView,
  type ItineraryAttractionView,
} from "@/components/itinerary/DayItineraryMapView";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { PlaceAutocomplete } from "@/components/ui/PlaceAutocomplete";
import type { TripEditorialSummary } from "@/domain/ai";
import { PinoLoadingScreen } from "@/components/trips/PinoLoadingScreen";
import {
  runChunkedItineraryGeneration,
  type ClientItineraryGenerationMode,
  type ItineraryGenerationProgress,
} from "@/components/trips/run-chunked-itinerary-generation";

const initialResult: Phase2ActionResult = { ok: false, error: null };

const BEST_TIME_CHIPS = ["Manhã", "Tarde", "Noite", "Pôr do sol"] as const;

function AddDiningInlineForm({
  tripId,
  attraction,
  destinationHint = "",
}: {
  tripId: string;
  attraction: ItineraryAttractionView;
  destinationHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState(String(attraction.latitude));
  const [longitude, setLongitude] = useState(String(attraction.longitude));
  const [pickedCoords, setPickedCoords] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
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
        <div className="sm:col-span-2">
          <label
            htmlFor={`dining-name-${attraction.id}`}
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Restaurante ou local *
          </label>
          <PlaceAutocomplete
            id={`dining-name-${attraction.id}`}
            name="name"
            mode="address"
            required
            value={name}
            countryHint={destinationHint}
            hasCoordinates={pickedCoords}
            onChange={(val) => {
              setName(val);
              if (!val.trim()) {
                setPickedCoords(false);
                setLatitude(String(attraction.latitude));
                setLongitude(String(attraction.longitude));
              }
            }}
            onSelect={(place) => {
              setName(place.primaryText || place.label);
              setLatitude(String(place.latitude));
              setLongitude(String(place.longitude));
              setPickedCoords(true);
            }}
            placeholder="Busque o nome do restaurante ou endereço"
            testId={`dining-name-input-${attraction.id}`}
          />
        </div>
        <div>
          <label
            htmlFor={`dining-cat-${attraction.id}`}
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Categoria
          </label>
          <select
            id={`dining-cat-${attraction.id}`}
            name="category"
            defaultValue="cost_benefit"
            aria-label="Categoria de alimentação"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs"
          >
            <option value="fast_food">Econômico / Rápido</option>
            <option value="cost_benefit">Custo-Benefício</option>
            <option value="must_try">Imperdível</option>
            <option value="fine_dining">Famoso / Especial</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor={`dining-spec-${attraction.id}`}
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Especialidade
          </label>
          <input
            id={`dining-spec-${attraction.id}`}
            name="specialty"
            aria-label="Especialidade"
            autoComplete="off"
            placeholder="Ex.: Bacalhau à Brás, ramen, massa fresca"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor={`dining-price-${attraction.id}`}
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Faixa de preço
          </label>
          <select
            id={`dining-price-${attraction.id}`}
            name="priceRange"
            aria-label="Faixa de preço"
            defaultValue="$$"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs"
          >
            <option value="$">$ · Econômico</option>
            <option value="$$">$$ · Moderado</option>
            <option value="$$$">$$$ · Especial</option>
            <option value="$$$$">$$$$ · Alta gastronomia</option>
          </select>
        </div>
        <div>
          <label
            htmlFor={`dining-walk-${attraction.id}`}
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Minutos a pé
          </label>
          <input
            id={`dining-walk-${attraction.id}`}
            name="walkingMinutes"
            aria-label="Minutos a pé"
            type="number"
            min={0}
            defaultValue={5}
            placeholder="Minutos a pé"
            className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs tabular-nums"
          />
        </div>
      </div>

      <div>
        <button
          type="button"
          aria-expanded={showManualCoords}
          onClick={() => setShowManualCoords((prev) => !prev)}
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-150 ${
              showManualCoords ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
          Informar coordenadas manualmente
        </button>

        {showManualCoords ? (
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor={`dining-lat-${attraction.id}`}
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Latitude
              </label>
              <input
                id={`dining-lat-${attraction.id}`}
                name="latitude"
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor={`dining-lng-${attraction.id}`}
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Longitude
              </label>
              <input
                id={`dining-lng-${attraction.id}`}
                name="longitude"
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-xs tabular-nums"
              />
            </div>
          </div>
        ) : (
          <>
            <input type="hidden" name="latitude" value={latitude} />
            <input type="hidden" name="longitude" value={longitude} />
          </>
        )}
      </div>

      {state.error ? (
        <p role="alert" className="text-xs font-medium text-[var(--vitrip-danger)]">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar restaurante"}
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
  destination = "",
  country = "",
  destinationHint = "",
  tripStartDate,
  tripEndDate,
  hotel,
  days,
  selectedDayNumber: controlledDayNumber,
  onSelectDayNumber: controlledOnSelectDay,
  onAddHotelClick,
  onItineraryGenerated,
}: {
  tripId: string;
  destination?: string;
  country?: string;
  destinationHint?: string;
  tripStartDate?: string;
  tripEndDate?: string;
  hotel: MapHotelPoint | null;
  days: ItineraryDay[];
  selectedDayNumber?: number;
  onSelectDayNumber?: (dayNumber: number) => void;
  onAddHotelClick?: () => void;
  onItineraryGenerated?: (payload: {
    days: ItineraryDay[];
    summary: TripEditorialSummary | null;
  }) => void;
}) {
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();

  const [liveDays, setLiveDays] = useState<ItineraryDay[]>(days);
  useEffect(() => {
    setLiveDays(days);
  }, [days]);

  const [internalSelectedDay, setInternalSelectedDay] = useState<number>(
    days[0]?.dayNumber ?? 1
  );
  const selectedDayNumber = controlledDayNumber ?? internalSelectedDay;
  const setSelectedDayNumber = (dayNum: number) => {
    setInternalSelectedDay(dayNum);
    controlledOnSelectDay?.(dayNum);
  };
  const [showAddDay, setShowAddDay] = useState(false);
  const [showAddAttraction, setShowAddAttraction] = useState(false);
  const [attrName, setAttrName] = useState("");
  const [attrAddress, setAttrAddress] = useState("");
  const [attrBestTime, setAttrBestTime] = useState("");
  const [attrLat, setAttrLat] = useState(
    hotel?.latitude !== undefined && hotel?.latitude !== null
      ? String(hotel.latitude)
      : ""
  );
  const [attrLng, setAttrLng] = useState(
    hotel?.longitude !== undefined && hotel?.longitude !== null
      ? String(hotel.longitude)
      : ""
  );
  const [editingAttraction, setEditingAttraction] =
    useState<EditableAttractionValues | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generatingLabel, setGeneratingLabel] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] =
    useState<ItineraryGenerationProgress | null>(null);
  const [generateError, setGenerateError] = useState<UiAiError | null>(null);
  const [generateNote, setGenerateNote] = useState<string | null>(null);
  const [generateNoteTone, setGenerateNoteTone] = useState<
    "success" | "neutral"
  >("success");
  const [degradedReason, setDegradedReason] = useState<string | null>(null);
  const generateLockRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pinoContainerRef = useRef<HTMLDivElement | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (generating) {
      pinoContainerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [generating]);

  const effectiveDays = liveDays;
  const totalAttractions = effectiveDays.reduce(
    (sum, d) => sum + d.attractions.length,
    0
  );
  const currentDay =
    effectiveDays.find((d) => d.dayNumber === selectedDayNumber) ??
    effectiveDays[0] ??
    null;

  const fallbackLat =
    attrLat ||
    (hotel?.latitude !== undefined && hotel?.latitude !== null
      ? String(hotel.latitude)
      : currentDay?.attractions[0]
        ? String(currentDay.attractions[0].latitude)
        : "");
  const fallbackLng =
    attrLng ||
    (hotel?.longitude !== undefined && hotel?.longitude !== null
      ? String(hotel.longitude)
      : currentDay?.attractions[0]
        ? String(currentDay.attractions[0].longitude)
        : "");

  const [dayState, dayFormAction, dayPending] = useActionState(
    addItineraryDayAction.bind(null, tripId),
    initialResult
  );
  const [attrState, attrFormAction, attrPending] = useActionState(
    addAttractionAction.bind(null, tripId, currentDay?.id ?? ""),
    initialResult
  );

  useEffect(() => {
    if (attrState.ok) {
      setAttrName("");
      setAttrAddress("");
      setAttrBestTime("");
      setShowAddAttraction(false);
      router.refresh();
    }
  }, [attrState, router]);

  useEffect(() => {
    if (dayState.ok) {
      setShowAddDay(false);
      router.refresh();
    }
  }, [dayState, router]);

  function handleCancelGeneration() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    generateLockRef.current = false;
    setGenerating(false);
    setGeneratingLabel(null);
    setGenerationProgress(null);
    setGenerateError(null);
    setDegradedReason(null);
    setGenerateNoteTone("neutral");
    setGenerateNote(
      "Geração cancelada. Seu roteiro anterior foi mantido intacto."
    );
  }

  async function handleGenerateItinerary(
    mode: ClientItineraryGenerationMode = "fill_missing",
    targetDayNumber?: number
  ) {
    if (generateLockRef.current) return;
    generateLockRef.current = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setGenerating(true);
    setGeneratingLabel("Preparando roteiro…");
    setGenerationProgress({
      stage: 1,
      percent: 16,
      label: "Conferindo clássicos e garimpos do destino…",
      estimatedSecondsLeft: 18,
    });
    setGenerateError(null);
    setGenerateNote(null);
    setGenerateNoteTone("success");
    setDegradedReason(null);

    try {
      const res = await runChunkedItineraryGeneration({
        tripId,
        startDate: tripStartDate,
        endDate: tripEndDate,
        destination: destination || destinationHint,
        country,
        existingDays: liveDays,
        mode,
        targetDayNumber,
        signal: controller.signal,
        onProgress: (label) => {
          if (!controller.signal.aborted) setGeneratingLabel(label);
        },
        onStageProgress: (progress) => {
          if (!controller.signal.aborted) setGenerationProgress(progress);
        },
        onBatchComplete: ({ days: committedDays, summary: committedSummary }) => {
          if (controller.signal.aborted) return;
          setLiveDays(committedDays);
          onItineraryGenerated?.({
            days: committedDays,
            summary: committedSummary,
          });
        },
      });

      if (res.aborted || controller.signal.aborted) {
        setGenerateError(null);
        setDegradedReason(null);
        setGenerateNoteTone("neutral");
        setGenerateNote(
          "Geração cancelada. Seu roteiro anterior foi mantido intacto."
        );
        return;
      }

      if (!res.ok) {
        recordAiOutcome({ ok: false, code: res.errorCode });
        setGenerateError(
          res.error ?? { message: "Não foi possível gerar o roteiro agora." }
        );
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: res.usedMockAi });
      setLiveDays(res.days);
      if (mode === "replace_day" && targetDayNumber) {
        setSelectedDayNumber(targetDayNumber);
      } else if (res.days[0]) {
        setSelectedDayNumber(res.days[0].dayNumber);
      }
      onItineraryGenerated?.({ days: res.days, summary: res.summary });

      if (res.degraded && res.degradedReason) {
        setDegradedReason(res.degradedReason);
      }

      setGenerateNoteTone("success");
      if (mode === "replace_day" && targetDayNumber) {
        setGenerateNote(
          `Dia ${targetDayNumber} refeito com curadoria atualizada (paradas visitadas e manuais preservadas).`
        );
      } else if (mode === "replace_all") {
        setGenerateNote(
          `Roteiro refeito com ${res.createdDaysCount} dia(s), restaurantes variados e fotos verificadas.`
        );
      } else {
        setGenerateNote(
          res.createdDaysCount > 0
            ? `${res.createdDaysCount} dia(s) gerado(s) com resumo editorial e salvo(s) no mapa.`
            : "Todos os dias planejados já possuem atrações cadastradas."
        );
      }
      router.refresh();
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setGenerating(false);
        setGeneratingLabel(null);
        setGenerationProgress(null);
        generateLockRef.current = false;
      }
    }
  }

  function handleRegenerateDay(dayNumber: number) {
    void handleGenerateItinerary("replace_day", dayNumber);
  }

  function handleToggleVisited(attractionId: string, visited: boolean) {
    setActionError(null);
    setLiveDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.map((a) =>
          a.id === attractionId ? { ...a, visited } : a
        ),
      }))
    );
    startTransition(async () => {
      const res = await toggleAttractionVisitedAction(
        tripId,
        attractionId,
        visited
      );
      if (!res.ok) {
        setActionError(res.error);
        // Rollback optimistic update on failure
        setLiveDays((prev) =>
          prev.map((d) => ({
            ...d,
            attractions: d.attractions.map((a) =>
              a.id === attractionId ? { ...a, visited: !visited } : a
            ),
          }))
        );
      }
    });
  }

  async function handleSaveEditedAttraction(updated: EditableAttractionValues) {
    setEditSaving(true);
    setEditError(null);
    const fd = new FormData();
    fd.set("name", updated.name);
    fd.set("description", updated.description);
    fd.set("bestTimeToVisit", updated.bestTimeToVisit);
    fd.set("curiosities", updated.curiosities);
    fd.set("physicalEffortWarning", updated.physicalEffortWarning ?? "");
    fd.set("transportTip", updated.transportTip);
    fd.set("latitude", String(updated.latitude));
    fd.set("longitude", String(updated.longitude));
    fd.set("address", updated.address);

    const res = await updateAttractionAction(tripId, updated.id, initialResult, fd);
    setEditSaving(false);
    if (!res.ok) {
      setEditError(res.error ?? "Não foi possível salvar as alterações.");
      return;
    }

    setLiveDays((prev) =>
      prev.map((d) => ({
        ...d,
        attractions: d.attractions.map((a) =>
          a.id === updated.id ? { ...a, ...updated } : a
        ),
      }))
    );
    setEditingAttraction(null);
    router.refresh();
  }

  function handleMoveAttraction(
    attractionId: string,
    targetDayNumber: number,
    targetDayId?: string
  ) {
    if (!targetDayId) return;
    setActionError(null);

    setLiveDays((prev) => {
      let movedItem: ItineraryDay["attractions"][number] | null = null;
      const without = prev.map((d) => {
        const found = d.attractions.find((a) => a.id === attractionId);
        if (found) movedItem = found;
        return {
          ...d,
          attractions: d.attractions.filter((a) => a.id !== attractionId),
        };
      });
      if (!movedItem) return prev;
      return without.map((d) =>
        d.dayNumber === targetDayNumber
          ? {
              ...d,
              attractions: [
                ...d.attractions,
                {
                  ...movedItem!,
                  itineraryDayId: targetDayId,
                  orderIndex: d.attractions.length + 1,
                },
              ],
            }
          : d
      );
    });

    startTransition(async () => {
      const res = await moveAttractionToDayAction(
        tripId,
        attractionId,
        targetDayId
      );
      if (!res.ok) {
        setActionError(res.error);
        router.refresh();
      } else {
        setGenerateNote(`Atração movida para o Dia ${targetDayNumber}.`);
        router.refresh();
      }
    });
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
      {/* Screen 11 · Pino Editorial Loading Experience during AI Itinerary Generation */}
      {generating ? (
        <div ref={pinoContainerRef}>
          <PinoLoadingScreen
            destination={destination || destinationHint}
            country={country}
            startDate={tripStartDate}
            endDate={tripEndDate}
            stage={generationProgress?.stage ?? 1}
            percent={generationProgress?.percent}
            estimatedSecondsLeft={generationProgress?.estimatedSecondsLeft}
            statusOverride={generationProgress?.label ?? generatingLabel}
            currentDayIndex={generationProgress?.currentDayIndex}
            totalTargetDays={generationProgress?.totalTargetDays}
            onCancel={handleCancelGeneration}
          />
        </div>
      ) : null}

      {/* Highlighted empty-state CTA to generate the full itinerary with AI */}
      {!generating && totalAttractions === 0 ? (
        <section className="vitrip-card rounded-2xl p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]">
                Monte o roteiro completo em um toque
              </h2>
              <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
                A IA cria 3 a 5 paradas por dia (manhã, tarde e noite), 2 a 3
                restaurantes locais e o resumo editorial da viagem.
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              aria-busy={generating}
              data-testid="generate-itinerary-btn"
              onClick={() => handleGenerateItinerary("fill_missing")}
              className="vitrip-press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Route className="h-4 w-4" aria-hidden="true" />
              )}
              {generating
                ? (generatingLabel ?? "Gerando roteiro…")
                : "Gerar roteiro com IA"}
            </button>
          </div>
        </section>
      ) : null}

      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {totalAttractions > 0 ? (
          <>
            <ConfirmActionButton
              label="Completar dias vazios"
              confirmLabel="Confirmar preenchimento"
              ariaLabel="Completar dias vazios do roteiro com IA"
              tone="accent"
              icon="refresh"
              size="sm"
              disabled={generating}
              testId="generate-itinerary-btn"
              onConfirm={() => handleGenerateItinerary("fill_missing")}
            />

            <ConfirmActionButton
              label="Refazer roteiro"
              confirmLabel="Substituir todos os dias"
              ariaLabel="Refazer o roteiro completo com pesquisa atualizada"
              tone="accent"
              icon="refresh"
              size="sm"
              disabled={generating}
              testId="regenerate-all-btn"
              onConfirm={() => handleGenerateItinerary("replace_all")}
            />
          </>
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
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova Atração (Dia {currentDay.dayNumber})
          </button>
        ) : null}
      </div>

      {generateNote ? (
        <div
          role="status"
          aria-live="polite"
          data-testid={
            generateNoteTone === "neutral"
              ? "generation-cancelled-notice"
              : "generation-status-notice"
          }
          className={
            generateNoteTone === "neutral"
              ? "rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 py-3 text-sm font-medium text-[var(--vitrip-text)]"
              : "rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-success)]"
          }
        >
          {generateNote}
        </div>
      ) : null}

      {degradedReason ? (
        <div
          role="status"
          data-testid="itinerary-degraded-banner"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--vitrip-text)]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
            aria-hidden="true"
          />
          <p>{degradedReason}</p>
        </div>
      ) : null}

      {generateError ? (
        <AiErrorCallout
          error={generateError}
          onRetry={() => handleGenerateItinerary("fill_missing")}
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
            <div>
              <label htmlFor="day-num" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Dia Nº *
              </label>
              <input
                id="day-num"
                name="dayNumber"
                type="number"
                min={1}
                required
                defaultValue={nextDayNumber(effectiveDays)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="day-title" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Título do dia *
              </label>
              <input
                id="day-title"
                name="title"
                required
                autoComplete="off"
                placeholder="Ex.: Baixa, Chiado e Miradouros…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="day-date" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Data (opcional)
              </label>
              <input
                id="day-date"
                name="date"
                type="date"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="day-summary" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Resumo do dia
              </label>
              <input
                id="day-summary"
                name="summary"
                autoComplete="off"
                placeholder="Ex.: Roteiro leve pela manhã e pôr do sol…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
          </div>
          {dayState.error ? (
            <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
              {dayState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={dayPending}
            aria-busy={dayPending}
            className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {dayPending ? "Salvando…" : "Salvar dia"}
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
            <div>
              <label htmlFor="attr-order" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Ordem *
              </label>
              <input
                id="attr-order"
                name="orderIndex"
                type="number"
                min={1}
                required
                defaultValue={currentDay.attractions.length + 1}
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="attr-name" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Nome da atração *
              </label>
              <input
                id="attr-name"
                name="name"
                required
                autoComplete="off"
                value={attrName}
                onChange={(e) => setAttrName(e.target.value)}
                placeholder="Ex.: Castelo de São Jorge…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="attr-address" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Endereço / Local (autocomplete preenche o mapa automaticamente)
              </label>
              <PlaceAutocomplete
                id="attr-address"
                name="address"
                mode="address"
                value={attrAddress}
                countryHint={destinationHint}
                hasCoordinates={Boolean(attrLat && attrLng)}
                onChange={setAttrAddress}
                onSelect={(place) => {
                  setAttrLat(String(place.latitude));
                  setAttrLng(String(place.longitude));
                  if (!attrName.trim() && place.primaryText) {
                    setAttrName(place.primaryText);
                  }
                }}
                placeholder="Busque o nome da atração ou rua…"
              />
            </div>
            <div>
              <label htmlFor="attr-best-time" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Horário / Período
              </label>
              <input
                id="attr-best-time"
                name="bestTimeToVisit"
                autoComplete="off"
                value={attrBestTime}
                onChange={(e) => setAttrBestTime(e.target.value)}
                placeholder="Ex.: Manhã · 09:00 – 11:00"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
              <div
                className="mt-2 flex flex-wrap gap-1.5"
                aria-label="Sugestões rápidas de período"
              >
                {BEST_TIME_CHIPS.map((period) => {
                  const active =
                    attrBestTime.trim().toLowerCase() === period.toLowerCase();
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAttrBestTime(active ? "" : period)}
                      className={`vitrip-press min-h-11 rounded-full px-3 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[var(--vitrip-accent)] text-white"
                          : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                      }`}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="attr-transport" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Como chegar (deslocamento)
              </label>
              <input
                id="attr-transport"
                name="transportTip"
                autoComplete="off"
                placeholder="Ex.: A pé · ~10 min pela Rambla ou Uber ~12 min…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="attr-desc" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Descrição prática
              </label>
              <textarea
                id="attr-desc"
                name="description"
                rows={2}
                placeholder="O que ver/fazer nesta parada, tempo médio e dicas…"
                className="vitrip-input w-full rounded-xl p-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="attr-curiosities" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Curiosidades
              </label>
              <input
                id="attr-curiosities"
                name="curiosities"
                autoComplete="off"
                placeholder="Fato histórico ou dica local…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="attr-effort" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
                Alerta de esforço físico
              </label>
              <input
                id="attr-effort"
                name="physicalEffortWarning"
                autoComplete="off"
                placeholder="Ex.: Subida íngreme…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
          </div>

          <details className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3.5 py-2">
            <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span>
                Coordenadas do mapa (
                {fallbackLat && fallbackLng
                  ? `${Number(fallbackLat).toFixed(4)}, ${Number(fallbackLng).toFixed(4)}`
                  : "preenchidas pelo endereço"}
                )
              </span>
              <ChevronDown
                className="h-4 w-4 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-2.5 grid grid-cols-2 gap-3 pb-1">
              <div>
                <label htmlFor="attr-lat" className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]">
                  Latitude *
                </label>
                <input
                  id="attr-lat"
                  name="latitude"
                  type="number"
                  step="any"
                  required
                  value={fallbackLat}
                  onChange={(e) => setAttrLat(e.target.value)}
                  placeholder="Ex.: 38.7139…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="attr-lng" className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]">
                  Longitude *
                </label>
                <input
                  id="attr-lng"
                  name="longitude"
                  type="number"
                  step="any"
                  required
                  value={fallbackLng}
                  onChange={(e) => setAttrLng(e.target.value)}
                  placeholder="Ex.: -9.1334…"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
            </div>
          </details>
          {attrState.error ? (
            <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
              {attrState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={attrPending}
            aria-busy={attrPending}
            className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {attrPending ? "Salvando…" : "Adicionar atração"}
          </button>
        </form>
      ) : null}

      <DayItineraryMapView
        hotel={hotel}
        days={effectiveDays}
        destinationContext={{ city: destination, country }}
        selectedDayNumber={selectedDayNumber}
        onSelectDayNumber={setSelectedDayNumber}
        onToggleVisited={handleToggleVisited}
        onEditAttraction={(attr) => {
          setEditError(null);
          setEditingAttraction({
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
          });
        }}
        onMoveAttraction={handleMoveAttraction}
        onDeleteAttraction={handleDeleteAttraction}
        onDeleteDining={handleDeleteDining}
        onRegenerateDay={handleRegenerateDay}
        regeneratingDay={generating}
        onAddHotelClick={onAddHotelClick}
        renderAttractionExtra={(attr) => (
          <AddDiningInlineForm
            tripId={tripId}
            attraction={attr}
            destinationHint={destinationHint || country || destination}
          />
        )}
      />

      <AttractionEditDrawer
        attraction={editingAttraction}
        destinationHint={destinationHint || country || destination}
        saving={editSaving}
        error={editError}
        onClose={() => setEditingAttraction(null)}
        onSave={handleSaveEditedAttraction}
      />
    </div>
  );
}
