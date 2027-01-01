"use client";

import type {
  CommitItineraryReplaceMode,
  GeneratedItineraryDayDraft,
  TripEditorialSummary,
} from "@/domain/ai";
import { buildItineraryDaySchedules } from "@/domain/itinerary-calendar";
import type { ItineraryDay } from "@/domain/itinerary";
import type { TripLeg } from "@/domain/trip";
import type { UiAiError } from "@/components/ai/AiErrorCallout";

export const BATCH_SIZE = 1;
const DEFAULT_PER_DAY_TIMEOUT_MS = 55_000;
const DEFAULT_RETRY_DELAY_MS = 800;

export type ClientItineraryGenerationMode = CommitItineraryReplaceMode;

export interface ItineraryGenerationProgress {
  stage: 1 | 2 | 3;
  percent: number;
  label: string;
  estimatedSecondsLeft: number;
  currentDayIndex?: number;
  totalTargetDays?: number;
  currentCity?: string;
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
  const safeSize = Math.max(1, size);
  const chunks: number[][] = [];
  for (let i = 0; i < days.length; i += safeSize) {
    chunks.push(days.slice(i, i + safeSize));
  }
  return chunks;
}

function normalizeCityKey(city?: string | null): string {
  return (city ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDayProgressLabel(
  currentDayIndex: number,
  totalTargetDays: number,
  city?: string,
  retrying = false
): string {
  const base = city
    ? `Dia ${currentDayIndex} de ${totalTargetDays} · ${city}`
    : `Dia ${currentDayIndex} de ${totalTargetDays}`;
  return retrying ? `${base} (tentando novamente…)` : base;
}

export interface ChunkedGenerationResult {
  ok: boolean;
  aborted?: boolean;
  days: ItineraryDay[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
  usedMockAi: boolean;
  degraded: boolean;
  degradedReason: string | null;
  error?: UiAiError;
  errorCode?: string;
}

interface PostPayloadResult {
  ok: boolean;
  aborted: boolean;
  retryable: boolean;
  status?: number;
  days: ItineraryDay[];
  stagedDays: GeneratedItineraryDayDraft[];
  summary: TripEditorialSummary | null;
  createdDaysCount: number;
  usedMockAi: boolean;
  degraded: boolean;
  degradedReason: string | null;
  error?: UiAiError;
  errorCode?: string;
}

function makeAbortedResult(existingDays: ItineraryDay[]): ChunkedGenerationResult {
  return {
    ok: false,
    aborted: true,
    days: existingDays,
    summary: null,
    createdDaysCount: 0,
    usedMockAi: false,
    degraded: false,
    degradedReason: null,
  };
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      resolve();
    };
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function resolveDayCityLookup(params: {
  startDate?: string;
  targetDays: number[];
  destination?: string;
  country?: string;
  tripLegs?: TripLeg[] | null;
}): Map<number, string> {
  const map = new Map<number, string>();
  const dest = params.destination?.trim() ?? "";

  if (params.startDate && (dest || (params.tripLegs && params.tripLegs.length > 0))) {
    const schedules = buildItineraryDaySchedules({
      startDate: params.startDate,
      targetDayNumbers: params.targetDays,
      destination: dest,
      country: params.country?.trim() ?? "",
      tripLegs: params.tripLegs ?? null,
    });
    for (const s of schedules) {
      if (s.city.trim()) {
        map.set(s.dayNumber, s.city.trim());
      }
    }
  } else if (dest) {
    for (const d of params.targetDays) {
      map.set(d, dest);
    }
  }

  return map;
}

/**
 * Orchestrates itinerary generation strictly 1 day per HTTP call (BATCH_SIZE = 1)
 * in staging mode (`stageOnly: true`), with automatic 1x retry on timeout / 503 / 504,
 * instant AbortSignal cancellation, and a single atomic `commit_staged` write only after
 * all target days succeed. If canceled or failed, Postgres stays untouched (rollback safe).
 */
export async function runChunkedItineraryGeneration(params: {
  tripId: string;
  startDate?: string;
  endDate?: string;
  destination?: string;
  country?: string;
  tripLegs?: TripLeg[] | null;
  existingDays: ItineraryDay[];
  mode: ClientItineraryGenerationMode;
  targetDayNumber?: number;
  signal?: AbortSignal;
  onProgress?: (label: string) => void;
  onStageProgress?: (progress: ItineraryGenerationProgress) => void;
  onBatchComplete?: (update: {
    days: ItineraryDay[];
    summary: TripEditorialSummary | null;
  }) => void;
  fetchImpl?: typeof fetch;
  perDayTimeoutMs?: number;
  retryDelayMs?: number;
}): Promise<ChunkedGenerationResult> {
  const {
    tripId,
    startDate,
    endDate,
    destination,
    country,
    tripLegs,
    existingDays,
    mode,
    targetDayNumber,
    signal,
    onProgress,
    onStageProgress,
    onBatchComplete,
    fetchImpl = fetch,
    perDayTimeoutMs = DEFAULT_PER_DAY_TIMEOUT_MS,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  } = params;

  if (signal?.aborted) {
    return makeAbortedResult(existingDays);
  }

  const report = (progress: ItineraryGenerationProgress) => {
    onProgress?.(progress.label);
    onStageProgress?.(progress);
  };

  const totalTripDays = computePlannedDayCount(startDate, endDate);
  const existingByNum = new Map(existingDays.map((d) => [d.dayNumber, d]));
  const targetDays: number[] = [];

  if (mode === "replace_day") {
    if (!targetDayNumber || !Number.isInteger(targetDayNumber) || targetDayNumber < 1) {
      return {
        ok: false,
        days: existingDays,
        summary: null,
        createdDaysCount: 0,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
        errorCode: "validation",
        error: { message: "Informe o número do dia para refazer." },
      };
    }
    targetDays.push(targetDayNumber);
  } else {
    for (let d = 1; d <= totalTripDays; d += 1) {
      if (mode === "replace_all") {
        targetDays.push(d);
      } else {
        const ex = existingByNum.get(d);
        if (!ex || ex.attractions.length === 0) {
          targetDays.push(d);
        }
      }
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

  const dayCityLookup = resolveDayCityLookup({
    startDate,
    targetDays,
    destination,
    country,
    tripLegs,
  });

  const chunks = chunkDayNumbers(targetDays, BATCH_SIZE);
  const totalTargetDays = chunks.length;
  const stagedDays: GeneratedItineraryDayDraft[] = [];
  const accumulatedNames = new Set<string>();
  const seenCityKeys = new Set<string>();

  if (mode !== "replace_all") {
    const targetSet = new Set(targetDays);
    for (const day of existingDays) {
      if (!targetSet.has(day.dayNumber)) {
        for (const attr of day.attractions) {
          accumulatedNames.add(attr.name);
        }
      }
    }
  }

  let firstSummary: TripEditorialSummary | null = null;
  let usedMockAi = false;
  let anyDegraded = false;
  let degradedReason: string | null = null;

  // Stage every single day (1 day per call) without mutating Postgres
  for (let i = 0; i < totalTargetDays; i += 1) {
    if (signal?.aborted) {
      return makeAbortedResult(existingDays);
    }

    const dayNumber = chunks[i][0];
    const currentDayIndex = i + 1;
    const cityLabel = dayCityLookup.get(dayNumber) || destination?.trim() || "";
    const cityKey = normalizeCityKey(cityLabel);
    const skipGrounding = i > 0 && Boolean(cityKey) && seenCityKeys.has(cityKey);

    const stage: 1 | 2 | 3 =
      totalTargetDays === 1
        ? 1
        : i === 0
          ? 1
          : i === totalTargetDays - 1
            ? 3
            : 2;
    const percent = Math.round(((i + 0.35) / (totalTargetDays + 0.35)) * 90);
    const remainingDays = totalTargetDays - i;
    const estimatedSecondsLeft = Math.max(4, remainingDays * 9);

    report({
      stage,
      percent,
      label: formatDayProgressLabel(currentDayIndex, totalTargetDays, cityLabel),
      estimatedSecondsLeft,
      currentDayIndex,
      totalTargetDays,
      currentCity: cityLabel || undefined,
    });

    const stagePayload: Record<string, unknown> =
      mode === "replace_day"
        ? {
            mode: "replace_day",
            targetDayNumber: dayNumber,
            stageOnly: true,
            skipGrounding: false,
          }
        : {
            mode: "replace_batch",
            targetDayNumbers: [dayNumber],
            replaceExisting: mode === "replace_all",
            isFirstBatch: i === 0,
            stageOnly: true,
            skipGrounding,
            otherDaysAttractionNames:
              accumulatedNames.size > 0
                ? Array.from(accumulatedNames)
                : undefined,
          };

    let stageRes = await postGenerationPayload(tripId, stagePayload, {
      signal,
      fetchImpl,
      timeoutMs: perDayTimeoutMs,
    });

    // Automatic 1x retry ONLY on internal timeout or HTTP 503/504 — NEVER on user cancel
    if (
      !stageRes.ok &&
      !stageRes.aborted &&
      stageRes.retryable &&
      !signal?.aborted
    ) {
      report({
        stage,
        percent,
        label: formatDayProgressLabel(
          currentDayIndex,
          totalTargetDays,
          cityLabel,
          true
        ),
        estimatedSecondsLeft: estimatedSecondsLeft + 6,
        currentDayIndex,
        totalTargetDays,
        currentCity: cityLabel || undefined,
      });

      await waitAbortable(retryDelayMs, signal);
      if (signal?.aborted) {
        return makeAbortedResult(existingDays);
      }

      stageRes = await postGenerationPayload(tripId, stagePayload, {
        signal,
        fetchImpl,
        timeoutMs: perDayTimeoutMs,
      });
    }

    if (stageRes.aborted || signal?.aborted) {
      return makeAbortedResult(existingDays);
    }

    if (!stageRes.ok) {
      return {
        ok: false,
        days: existingDays,
        summary: null,
        createdDaysCount: 0,
        usedMockAi,
        degraded: anyDegraded,
        degradedReason,
        error: {
          message:
            stageRes.error?.message ?? "Não foi possível gerar o roteiro agora.",
          actionHint:
            stageRes.error?.actionHint ??
            "Seu roteiro anterior foi mantido intacto. Tente novamente em instantes.",
          needsSettings: stageRes.error?.needsSettings,
        },
        errorCode: stageRes.errorCode,
      };
    }

    const dayDrafts = stageRes.stagedDays;
    if (dayDrafts.length === 0) {
      // Idempotent no-op for an already populated day
      continue;
    }

    for (const draft of dayDrafts) {
      stagedDays.push(draft);
      for (const attr of draft.attractions) {
        accumulatedNames.add(attr.name);
      }
    }

    if (!firstSummary && stageRes.summary) {
      firstSummary = stageRes.summary;
    }
    usedMockAi = usedMockAi || stageRes.usedMockAi;
    if (stageRes.degraded) {
      anyDegraded = true;
      degradedReason = degradedReason ?? stageRes.degradedReason;
    }
    if (cityKey) {
      seenCityKeys.add(cityKey);
    }
  }

  if (signal?.aborted) {
    return makeAbortedResult(existingDays);
  }

  if (stagedDays.length === 0) {
    return {
      ok: true,
      days: existingDays,
      summary: firstSummary,
      createdDaysCount: 0,
      usedMockAi,
      degraded: anyDegraded,
      degradedReason,
    };
  }

  // Single atomic commit after ALL target days succeeded without cancellation
  report({
    stage: 3,
    percent: 96,
    label: "Salvando roteiro completo no mapa…",
    estimatedSecondsLeft: 2,
    currentDayIndex: totalTargetDays,
    totalTargetDays,
  });

  const commitRes = await postGenerationPayload(
    tripId,
    {
      mode: "commit_staged",
      stagedDays,
      summary: firstSummary,
      replaceExisting: mode,
      targetDayNumber: mode === "replace_day" ? targetDayNumber : undefined,
    },
    {
      signal,
      fetchImpl,
      timeoutMs: perDayTimeoutMs,
    }
  );

  if (commitRes.aborted || signal?.aborted) {
    return makeAbortedResult(existingDays);
  }

  if (!commitRes.ok) {
    return {
      ok: false,
      days: existingDays,
      summary: null,
      createdDaysCount: 0,
      usedMockAi,
      degraded: anyDegraded,
      degradedReason,
      error: {
        message:
          commitRes.error?.message ??
          "Não foi possível salvar o roteiro gerado.",
        actionHint:
          commitRes.error?.actionHint ??
          "Seu roteiro anterior foi mantido intacto. Tente novamente.",
        needsSettings: commitRes.error?.needsSettings,
      },
      errorCode: commitRes.errorCode,
    };
  }

  const finalSummary = commitRes.summary ?? firstSummary;
  onBatchComplete?.({ days: commitRes.days, summary: finalSummary });

  return {
    ok: true,
    days: commitRes.days,
    summary: finalSummary,
    createdDaysCount: commitRes.createdDaysCount,
    usedMockAi,
    degraded: anyDegraded,
    degradedReason,
  };
}

async function postGenerationPayload(
  tripId: string,
  payload: Record<string, unknown>,
  options: {
    signal?: AbortSignal;
    fetchImpl: typeof fetch;
    timeoutMs: number;
  }
): Promise<PostPayloadResult> {
  if (options.signal?.aborted) {
    return {
      ok: false,
      aborted: true,
      retryable: false,
      days: [],
      stagedDays: [],
      summary: null,
      createdDaysCount: 0,
      usedMockAi: false,
      degraded: false,
      degradedReason: null,
    };
  }

  const localController = new AbortController();
  let timedOutInternally = false;
  let abortedByUser = false;

  const onUserAbort = () => {
    abortedByUser = true;
    localController.abort();
  };
  options.signal?.addEventListener("abort", onUserAbort, { once: true });

  const timeoutId = globalThis.setTimeout(() => {
    timedOutInternally = true;
    localController.abort();
  }, options.timeoutMs);

  try {
    const idempotencyKey = `gen-${tripId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const res = await options.fetchImpl(
      `/api/trips/${tripId}/generate-itinerary`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": idempotencyKey,
        },
        body: JSON.stringify(payload),
        signal: localController.signal,
      }
    );

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const retryable = res.status === 503 || res.status === 504;
      return {
        ok: false,
        aborted: false,
        retryable,
        status: res.status,
        days: [],
        stagedDays: [],
        summary: null,
        createdDaysCount: 0,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
        errorCode: json.code ?? (retryable ? "timeout" : undefined),
        error: {
          message: json.error ?? "Não foi possível gerar o roteiro agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        },
      };
    }

    return {
      ok: true,
      aborted: false,
      retryable: false,
      status: res.status,
      days: (json.days ?? []) as ItineraryDay[],
      stagedDays: (json.stagedDays ?? []) as GeneratedItineraryDayDraft[],
      summary: (json.summary ?? null) as TripEditorialSummary | null,
      createdDaysCount: Number(json.createdDaysCount ?? 0),
      usedMockAi: Boolean(json.usedMockAi),
      degraded: Boolean(json.degraded),
      degradedReason: json.degradedReason ? String(json.degradedReason) : null,
    };
  } catch (err) {
    if (abortedByUser || options.signal?.aborted) {
      return {
        ok: false,
        aborted: true,
        retryable: false,
        days: [],
        stagedDays: [],
        summary: null,
        createdDaysCount: 0,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
      };
    }

    const errName = err instanceof Error ? err.name : "";
    const isTimeoutAbort =
      timedOutInternally ||
      errName === "AbortError" ||
      errName === "TimeoutError";

    if (isTimeoutAbort) {
      return {
        ok: false,
        aborted: false,
        retryable: true,
        days: [],
        stagedDays: [],
        summary: null,
        createdDaysCount: 0,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
        errorCode: "timeout",
        error: {
          message: "A geração deste dia demorou mais do que o esperado.",
          actionHint:
            "Seu roteiro anterior foi mantido intacto. Tente novamente em instantes.",
        },
      };
    }

    return {
      ok: false,
      aborted: false,
      retryable: false,
      days: [],
      stagedDays: [],
      summary: null,
      createdDaysCount: 0,
      usedMockAi: false,
      degraded: false,
      degradedReason: null,
      errorCode: "network",
      error: {
        message: "Falha de rede ao gerar o roteiro.",
        actionHint:
          "Verifique sua conexão e tente novamente. Seu roteiro anterior continuou intacto.",
      },
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
    options.signal?.removeEventListener("abort", onUserAbort);
  }
}
