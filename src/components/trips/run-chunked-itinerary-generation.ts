"use client";

import type {
  ItineraryGenerationMode,
  TripEditorialSummary,
} from "@/domain/ai";
import type { ItineraryDay } from "@/domain/itinerary";
import type { UiAiError } from "@/components/ai/AiErrorCallout";

const BATCH_SIZE = 3;

export function computePlannedDayCount(
  startDate?: string,
  endDate?: string
): number {
  if (!startDate || !endDate) return 3;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 3;
  const raw = Math.round((end - start) / 86_400_000) + 1;
  return Math.max(1, Math.min(raw, 7));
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
    return `Gerando dia ${chunk[0]} de ${totalTarget}…`;
  }
  return `Gerando dias ${chunk[0]} a ${chunk[chunk.length - 1]} de ${totalTarget}…`;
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

/**
 * Orchestrates itinerary generation in fast <=3-day batches so 5–7 day trips
 * never hit Gemini/Vercel timeouts and update progressively on screen.
 */
export async function runChunkedItineraryGeneration(params: {
  tripId: string;
  startDate?: string;
  endDate?: string;
  existingDays: ItineraryDay[];
  mode: Exclude<ItineraryGenerationMode, "replace_batch">;
  targetDayNumber?: number;
  onProgress?: (label: string) => void;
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
    onBatchComplete,
  } = params;

  const totalTripDays = computePlannedDayCount(startDate, endDate);

  // Single-day regeneration or short <=3-day trips go in one direct fast call
  if (mode === "replace_day" && targetDayNumber) {
    onProgress?.(`Refazendo Dia ${targetDayNumber}…`);
    return postGenerationPayload(tripId, {
      mode: "replace_day",
      targetDayNumber,
    });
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

  if (targetDays.length <= BATCH_SIZE) {
    onProgress?.(
      mode === "replace_all"
        ? `Refazendo ${targetDays.length} dia(s)…`
        : `Gerando ${targetDays.length} dia(s)…`
    );
    return postGenerationPayload(tripId, { mode });
  }

  // Progressive 3-day chunks for 4–7 day trips (each finishes in ~6–12s!)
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
    onProgress?.(formatBatchLabel(chunk, totalTripDays));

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
          ? "Os lotes anteriores já foram salvos — clique em Completar dias vazios para finalizar os dias restantes."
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

    // Collect newly generated attraction names from this chunk so next chunk never repeats them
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
