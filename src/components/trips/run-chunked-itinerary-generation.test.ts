import test from "node:test";
import assert from "node:assert/strict";
import type { ItineraryDay } from "@/domain/itinerary";
import {
  BATCH_SIZE,
  chunkDayNumbers,
  runChunkedItineraryGeneration,
  type ItineraryGenerationProgress,
} from "./run-chunked-itinerary-generation";

function makeExistingDay(dayNumber: number, title: string): ItineraryDay {
  return {
    id: `existing-day-${dayNumber}`,
    tripId: "trip-1",
    dayNumber,
    date: `2026-10-0${dayNumber}`,
    title,
    summary: "Original",
    sources: [],
    attractions: [
      {
        id: `existing-attr-${dayNumber}`,
        itineraryDayId: `existing-day-${dayNumber}`,
        tripId: "trip-1",
        orderIndex: 1,
        name: `Atração Antiga ${dayNumber}`,
        description: "Original",
        bestTimeToVisit: "Manhã",
        curiosities: "",
        physicalEffortWarning: null,
        transportTip: "",
        visited: false,
        latitude: -34.9,
        longitude: -56.2,
        address: "Montevidéu",
        source: "ai",
        diningOptions: [],
      },
    ],
  };
}

function makeStagedDayResponse(dayNumber: number, attractionName: string) {
  return {
    days: [],
    stagedDays: [
      {
        dayNumber,
        date: `2026-10-0${dayNumber}`,
        title: `Dia ${dayNumber} Novo`,
        summary: `Resumo ${dayNumber}`,
        sources: [],
        attractions: [
          {
            orderIndex: 1,
            name: attractionName,
            description: "Descrição real.",
            bestTimeToVisit: "Manhã",
            curiosities: "Curiosidade.",
            physicalEffortWarning: null,
            transportTip: "A pé",
            latitude: -34.9,
            longitude: -56.2,
            address: "Centro",
            diningOptions: [],
          },
        ],
      },
    ],
    summary:
      dayNumber === 1
        ? {
            aboutDestination: "Resumo editorial.",
            whatYouWillDo: "Dias 1 a 3.",
            whyDoIt: "Roteiro leve.",
          }
        : null,
    createdDaysCount: 1,
    usedMockAi: true,
    degraded: false,
    degradedReason: null,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("BATCH_SIZE is strictly 1 day per call", () => {
  assert.equal(BATCH_SIZE, 1);
  assert.deepEqual(chunkDayNumbers([1, 2, 3, 4]), [[1], [2], [3], [4]]);
});

test("stages 1 day per call with accumulated names, city-aware skipGrounding and single atomic commit_staged", async () => {
  const calls: Array<Record<string, unknown>> = [];
  const progressEvents: ItineraryGenerationProgress[] = [];
  const existingDays = [makeExistingDay(1, "Antigo Dia 1")];

  const fakeFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;
    calls.push(body);

    if (body.mode === "commit_staged") {
      const staged = body.stagedDays as Array<{
        dayNumber: number;
        title: string;
      }>;
      return jsonResponse({
        days: staged.map((d) => makeExistingDay(d.dayNumber, d.title)),
        summary: body.summary,
        createdDaysCount: staged.length,
        usedMockAi: true,
        degraded: false,
        degradedReason: null,
      });
    }

    const dayNum = (body.targetDayNumbers as number[])[0];
    return jsonResponse(
      makeStagedDayResponse(dayNum, `Marco Dia ${dayNum}`)
    );
  };

  const res = await runChunkedItineraryGeneration({
    tripId: "trip-1",
    startDate: "2026-10-01",
    endDate: "2026-10-03",
    destination: "Montevidéu",
    country: "Uruguai",
    tripLegs: [
      {
        city: "Montevidéu",
        country: "Uruguai",
        startDate: "2026-10-01",
        endDate: "2026-10-03",
      },
      {
        city: "Punta del Este",
        country: "Uruguai",
        startDate: "2026-10-03",
        endDate: "2026-10-05",
      },
    ],
    existingDays,
    mode: "replace_all",
    onStageProgress: (p) => progressEvents.push(p),
    fetchImpl: fakeFetch,
    retryDelayMs: 0,
  });

  assert.equal(res.ok, true);
  assert.equal(res.aborted, undefined);
  assert.equal(res.createdDaysCount, 3);
  // 3 staging calls + 1 commit_staged call
  assert.equal(calls.length, 4);

  // Day 1 (Montevidéu): stageOnly=true, skipGrounding=false, 1 day
  assert.deepEqual(calls[0].targetDayNumbers, [1]);
  assert.equal(calls[0].stageOnly, true);
  assert.equal(calls[0].skipGrounding, false);

  // Day 2 (Montevidéu again): skipGrounding=true, receives Day 1 attraction
  assert.deepEqual(calls[1].targetDayNumbers, [2]);
  assert.equal(calls[1].stageOnly, true);
  assert.equal(calls[1].skipGrounding, true);
  assert.deepEqual(calls[1].otherDaysAttractionNames, ["Marco Dia 1"]);

  // Day 3 (transfer to Punta del Este): new city -> skipGrounding=false, receives Days 1 & 2
  assert.deepEqual(calls[2].targetDayNumbers, [3]);
  assert.equal(calls[2].stageOnly, true);
  assert.equal(calls[2].skipGrounding, false);
  assert.deepEqual(calls[2].otherDaysAttractionNames, [
    "Marco Dia 1",
    "Marco Dia 2",
  ]);

  // Final atomic commit
  assert.equal(calls[3].mode, "commit_staged");
  assert.equal(calls[3].replaceExisting, "replace_all");
  assert.equal((calls[3].stagedDays as unknown[]).length, 3);

  // Day-by-day progress reported with city names
  assert.equal(progressEvents[0]?.label, "Dia 1 de 3 · Montevidéu");
  assert.equal(progressEvents[0]?.currentDayIndex, 1);
  assert.equal(progressEvents[0]?.totalTargetDays, 3);
  assert.equal(progressEvents[1]?.label, "Dia 2 de 3 · Montevidéu");
  assert.equal(progressEvents[2]?.label, "Dia 3 de 3 · Punta del Este");
});

test("canceling via AbortSignal aborts immediately with zero commit_staged calls and preserves existingDays", async () => {
  const controller = new AbortController();
  const calls: Array<Record<string, unknown>> = [];
  const existingDays = [
    makeExistingDay(1, "Dia 1 Original"),
    makeExistingDay(2, "Dia 2 Original"),
  ];

  const fakeFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;
    calls.push(body);
    const dayNum = (body.targetDayNumbers as number[])?.[0];

    if (dayNum === 2) {
      // Simulate user clicking "Cancelar geração" while Day 2 is in flight
      controller.abort();
      const abortErr = new Error("Aborted by user");
      abortErr.name = "AbortError";
      throw abortErr;
    }

    return jsonResponse(makeStagedDayResponse(dayNum, `Novo Dia ${dayNum}`));
  };

  const res = await runChunkedItineraryGeneration({
    tripId: "trip-1",
    startDate: "2026-10-01",
    endDate: "2026-10-03",
    destination: "Lisboa",
    existingDays,
    mode: "replace_all",
    signal: controller.signal,
    fetchImpl: fakeFetch,
    retryDelayMs: 0,
  });

  assert.equal(res.ok, false);
  assert.equal(res.aborted, true);
  assert.deepEqual(res.days, existingDays);
  // Day 1 staged, Day 2 aborted (NO retry on user cancel, NO Day 3, NO commit_staged!)
  assert.equal(calls.length, 2);
  assert.equal(
    calls.some((c) => c.mode === "commit_staged"),
    false
  );
});

test("retries automatically 1x on HTTP 503 and commits atomically when retry succeeds", async () => {
  const calls: Array<Record<string, unknown>> = [];
  let day2Attempts = 0;

  const fakeFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;
    calls.push(body);

    if (body.mode === "commit_staged") {
      return jsonResponse({
        days: [makeExistingDay(1, "Dia 1 Novo"), makeExistingDay(2, "Dia 2 Novo")],
        summary: body.summary,
        createdDaysCount: 2,
        usedMockAi: false,
        degraded: false,
        degradedReason: null,
      });
    }

    const dayNum = (body.targetDayNumbers as number[])[0];
    if (dayNum === 2) {
      day2Attempts += 1;
      if (day2Attempts === 1) {
        return jsonResponse(
          { error: "Servidor ocupado", code: "service_error" },
          503
        );
      }
    }

    return jsonResponse(makeStagedDayResponse(dayNum, `Parada ${dayNum}`));
  };

  const res = await runChunkedItineraryGeneration({
    tripId: "trip-1",
    startDate: "2026-10-01",
    endDate: "2026-10-02",
    destination: "Roma",
    existingDays: [],
    mode: "fill_missing",
    fetchImpl: fakeFetch,
    retryDelayMs: 0,
  });

  assert.equal(res.ok, true);
  assert.equal(day2Attempts, 2);
  // Day 1 + Day 2 (503) + Day 2 (retry ok) + commit_staged = 4 calls
  assert.equal(calls.length, 4);
  assert.equal(calls[3].mode, "commit_staged");
  assert.equal(calls[3].replaceExisting, "fill_missing");
});

test("retries 1x on internal timeout and preserves existingDays with zero commit_staged when retry also times out", async () => {
  const calls: Array<Record<string, unknown>> = [];
  const existingDays = [makeExistingDay(1, "Roteiro Anterior Seguro")];
  let day2Attempts = 0;

  const fakeFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;
    calls.push(body);
    const dayNum = (body.targetDayNumbers as number[])?.[0];

    if (dayNum === 2) {
      day2Attempts += 1;
      // Wait for internal perDayTimeoutMs to abort local signal
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Request timed out");
          err.name = "AbortError";
          reject(err);
        });
      });
    }

    return jsonResponse(makeStagedDayResponse(dayNum, `Parada ${dayNum}`));
  };

  const res = await runChunkedItineraryGeneration({
    tripId: "trip-1",
    startDate: "2026-10-01",
    endDate: "2026-10-02",
    destination: "Paris",
    existingDays,
    mode: "replace_all",
    fetchImpl: fakeFetch,
    perDayTimeoutMs: 20,
    retryDelayMs: 0,
  });

  assert.equal(res.ok, false);
  assert.equal(res.aborted, undefined);
  assert.equal(res.errorCode, "timeout");
  assert.equal(day2Attempts, 2);
  assert.deepEqual(res.days, existingDays);
  assert.equal(
    calls.some((c) => c.mode === "commit_staged"),
    false
  );
});

test("replace_day stages single day and commits atomically with replaceExisting=replace_day", async () => {
  const calls: Array<Record<string, unknown>> = [];
  const existingDays = [
    makeExistingDay(1, "Dia 1 Intacto"),
    makeExistingDay(2, "Dia 2 Antigo"),
  ];

  const fakeFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<
      string,
      unknown
    >;
    calls.push(body);

    if (body.mode === "commit_staged") {
      return jsonResponse({
        days: [existingDays[0], makeExistingDay(2, "Dia 2 Refeito")],
        summary: null,
        createdDaysCount: 1,
        usedMockAi: true,
        degraded: false,
        degradedReason: null,
      });
    }

    return jsonResponse(makeStagedDayResponse(2, "Nova Parada Dia 2"));
  };

  const res = await runChunkedItineraryGeneration({
    tripId: "trip-1",
    startDate: "2026-10-01",
    endDate: "2026-10-02",
    destination: "Montevidéu",
    existingDays,
    mode: "replace_day",
    targetDayNumber: 2,
    fetchImpl: fakeFetch,
    retryDelayMs: 0,
  });

  assert.equal(res.ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].mode, "replace_day");
  assert.equal(calls[0].targetDayNumber, 2);
  assert.equal(calls[0].stageOnly, true);
  assert.equal(calls[1].mode, "commit_staged");
  assert.equal(calls[1].replaceExisting, "replace_day");
  assert.equal(res.days[1]?.title, "Dia 2 Refeito");
});
