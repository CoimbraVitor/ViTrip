"use client";

import type {
  ItineraryGenerationMode,
  TripEditorialSummary,
} from "@/domain/ai";
import type { ItineraryDay } from "@/domain/itinerary";
import type { UiAiError } from "@/components/ai/AiErrorCallout";

const BATCH_SIZE = 3;

export interface ItineraryGenerationProgress {
  stage: 1 | 2 | 3;
  percent: number;
  label: string;
  estimatedSecondsLeft: number;
}

export function computePlannedDayCount(
  startDate?: string,
  endDate?: string
): number {
  if (!startDate || !endDate) return 3;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 3;
  const raw = Math.round((end - start) / 86_400_000) + 1;
  return Math.max(1, Math.min(raw, 10));
}

export function chunkDayNumbers(days: number[], size = BATCH_SIZE): number[][] {
  const chunks: number[][] = [];
  for (let i = 0; i < days.length; i += size) {
    chunks.push(days.slice(i, i + size));
  }
  return chunks;
}

function formatBatchLabel(chunk: number[], totalTarget: number): string {
  if (chunk.length === 1) {
    return `Detalhando dia ${chunk[0]} de ${totalTarget}…`;
  }
  return `Detalhando dias ${chunk[0]} a ${chunk[chunk.length - 1]} de ${totalTarget}…`;
}

export interface ChunkedGenerationResult {
  ok: boolean;
  days: ItineraryDay[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
  usedMockAi: boolean;
  degraded: boolean;
  degradedReason: string | null;
  error?: UiAiError;
  errorCode?: string;
}

function startSingleCallStageTimers(
  report: (progress: ItineraryGenerationProgress) => void,
  initialLabel: string
): () => void {
  report({
    stage: 1,
    percent: 24,
    label: initialLabel,
    estimatedSecondsLeft: 22,
  });

  const t1 = window.setTimeout(() => {
    report({
      stage: 2,
      percent: 58,
      label: "Agrupando bairros e detalhando paradas do dia…",
      estimatedSecondsLeft: 12,
    });
  }, 3500);

  const t2 = window.setTimeout(() => {
    report({
      stage: 3,
      percent: 84,
      label: "Separando restaurantes imperdíveis e conferindo locais no mapa…",
      estimatedSecondsLeft: 5,
    });
  }, 9500);

  return () => {
    window.clearTimeout(t1);
    window.clearTimeout(t2);
  };
}

/**
 * Orchestrates itinerary generation in fast <=3-day batches so 5-10 day trips
 * never hit timeouts and report clean 3-stage progress to the Pino loading screen.
 */
export async function runChunkedItineraryGeneration(params: {
  tripId: string;
  startDate?: string;
  endDate?: string;
  existingDays: ItineraryDay[];
  mode: Exclude<ItineraryGenerationMode, "replace_batch">;
  targetDayNumber?: number;
  onProgress?: (label: string) => void;
  onStageProgress?: (progress: ItineraryGenerationProgress) => void;
  onBatchComplete?: (update: {
    days: ItineraryDay[];
    summary: TripEditorialSummary | null;
  }) => void;
}): Promise<ChunkedGenerationResult> {
  const {
    tripId,
    startDate,
    endDate,
    existingDays,
    mode,
    targetDayNumber,
    onProgress,
    onStageProgress,
    onBatchComplete,
  } = params;

  const report = (progress: ItineraryGenerationProgress) => {
    onProgress?.(progress.label);
    onStageProgress?.(progress);
  };

  const totalTripDays = computePlannedDayCount(startDate, endDate);

  // Single-day regeneration
  if (mode === "replace_day" && targetDayNumber) {
    const stopTimers = startSingleCallStageTimers(
      report,
      `Conferindo clássicos e horários para refazer o Dia ${targetDayNumber}…`
    );
    try {
      return await postGenerationPayload(tripId, {
        mode: "replace_day",
        targetDayNumber,
      });
    } finally {
      stopTimers();
    }
  }

  const existingByNum = new Map(existingDays.map((d) => [d.dayNumber, d]));
  const targetDays: number[] = [];
  for (let d = 1; d <= totalTripDays; d += 1) {
    if (mode === "replace_all") {
      targetDays.push(d);
    } else {
      const ex = existingByNum.get(d);
      if (!ex || ex.attractions.length === 0) targetDays.push(d);
    }
  }

  if (targetDays.length === 0) {
    return {
      ok: true,
      days: existingDays,
      summary: null,
      createdDaysCount: 0,
      usedMockAi: false,
      degraded: false,
      degradedReason: null,
    };
  }

  // Short <=3-day trips go in one direct fast call with 3-stage progress reporting
  if (targetDays.length <= BATCH_SIZE) {
    const stopTimers = startSingleCallStageTimers(
      report,
      mode === "replace_all"
        ? `Pesquisando clássicos e refazendo ${targetDays.length} dia(s)…`
        : `Pesquisando clássicos e montando ${targetDays.length} dia(s)…`
    );
    try {
      return await postGenerationPayload(tripId, { mode });
    } finally {
      stopTimers();
    }
  }

  // Progressive 3-day chunks for 4-10 day trips mapped cleanly across Stages 1 -> 2 -> 3
  const chunks = chunkDayNumbers(targetDays, BATCH_SIZE);
  let latestDays: ItineraryDay[] = existingDays;
  let firstSummary: TripEditorialSummary | null = null;
  let totalCreated = 0;
  let usedMockAi = false;
  let anyDegraded = false;
  let degradedReason: string | null = null;
  const accumulatedNames = new Set<string>();

  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    const stage: 1 | 2 | 3 =
      i === 0 ? 1 : i === chunks.length - 1 ? 3 : 2;
    const percent = Math.round(((i + 0.5) / chunks.length) * 90);
    const remainingBatches = chunks.length - i;
    const estimatedSecondsLeft = Math.max(5, remainingBatches * 9);

    report({
      stage,
      percent,
      label:
        stage === 1
          ? `Conferindo clássicos e gerando dias ${chunk[0]} a ${chunk[chunk.length - 1]}…`
          : stage === 3
            ? `Finalizando dias ${chunk[0]} a ${chunk[chunk.length - 1]} e conferindo restaurantes…`
            : formatBatchLabel(chunk, totalTripDays),
      estimatedSecondsLeft,
    });

    const batchRes = await postGenerationPayload(tripId, {
      mode: "replace_batch",
      targetDayNumbers: chunk,
      replaceExisting: mode === "replace_all",
      isFirstBatch: i === 0,
      otherDaysAttractionNames:
        accumulatedNames.size > 0 ? Array.from(accumulatedNames) : undefined,
    });

    if (!batchRes.ok) {
      const partialHint =
        i > 0
          ? "Os lotes anteriores já foram salvos. Clique em Completar dias vazios para finalizar os dias restantes."
          : batchRes.error?.actionHint;
      return {
        ok: false,
        days: latestDays,
        summary: firstSummary,
        createdDaysCount: totalCreated,
        usedMockAi,
        degraded: anyDegraded,
        degradedReason,
        error: {
          message:
            batchRes.error?.message ?? "Não foi possível gerar o roteiro agora.",
          actionHint: partialHint,
          needsSettings: batchRes.error?.needsSettings,
        },
        errorCode: batchRes.errorCode,
      };
    }

    latestDays = batchRes.days;
    if (i === 0 && batchRes.summary) {
      firstSummary = batchRes.summary;
    }
    totalCreated += batchRes.createdDaysCount;
    usedMockAi = usedMockAi || batchRes.usedMockAi;
    if (batchRes.degraded) {
      anyDegraded = true;
      degradedReason = degradedReason ?? batchRes.degradedReason;
    }

    const chunkSet = new Set(chunk);
    for (const day of latestDays) {
      if (chunkSet.has(day.dayNumber)) {
        for (const attr of day.attractions) {
          accumulatedNames.add(attr.name);
        }
      }
    }

    onBatchComplete?.({ days: latestDays, summary: firstSummary });
  }

  return {
    ok: true,
    days: latestDays,
    summary: firstSummary,
    createdDaysCount: totalCreated,
    usedMockAi,
    degraded: anyDegraded,
    degradedReason,
  };
}

async function postGenerationPayload(
  tripId: string,
  payload: Record<string, unknown>
): Promise<ChunkedGenerationResult> {
  try {
    const idempotencyKey = `gen-${tripId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const res = await fetch(`/api/trips/${tripId}/generate-itinerary`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-idempotency-key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        days: [],
        summary: null,
        createdDaysCount: 0,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
        errorCode: json.code,
        error: {
          message: json.error ?? "Não foi possível gerar o roteiro agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        },
      };
    }

    return {
      ok: true,
      days: (json.days ?? []) as ItineraryDay[],
      summary: (json.summary ?? null) as TripEditorialSummary | null,
      createdDaysCount: Number(json.createdDaysCount ?? 0),
      usedMockAi: Boolean(json.usedMockAi),
      degraded: Boolean(json.degraded),
      degradedReason: json.degradedReason ? String(json.degradedReason) : null,
    };
  } catch {
    return {
      ok: false,
      days: [],
      summary: null,
      createdDaysCount: 0,
      usedMockAi: false,
      degraded: false,
      degradedReason: null,
      errorCode: "network",
      error: {
        message: "Falha de rede ao gerar o roteiro.",
        actionHint: "Verifique sua conexão e tente novamente.",
      },
    };
  }
}
