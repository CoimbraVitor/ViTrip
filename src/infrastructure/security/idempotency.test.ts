import test from "node:test";
import assert from "node:assert/strict";
import {
  __resetIdempotencyStoreForTests,
  buildIdempotencyKey,
  runIdempotent,
} from "./idempotency";

test("runIdempotent deduplicates concurrent identical calls into a single execution", async () => {
  __resetIdempotencyStoreForTests();
  let calls = 0;
  const key = buildIdempotencyKey({
    userId: "u1",
    tripId: "t1",
    action: "generate_itinerary",
  });

  const work = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 40));
    return { ok: true, count: calls };
  };

  const [a, b] = await Promise.all([
    runIdempotent(key, work),
    runIdempotent(key, work),
  ]);

  assert.equal(calls, 1);
  assert.equal(a.result.count, 1);
  assert.equal(b.result.count, 1);
  assert.equal(a.deduplicated, false);
  assert.equal(b.deduplicated, true);
});

test("runIdempotent caches completed result briefly when clientKey is provided", async () => {
  __resetIdempotencyStoreForTests();
  let calls = 0;
  const key = buildIdempotencyKey({
    userId: "u1",
    tripId: "t1",
    action: "revalidate",
    clientKey: "req-abc-123",
  });

  const first = await runIdempotent(
    key,
    async () => {
      calls += 1;
      return "done";
    },
    { dedupeCompleted: true, ttlMs: 5000 }
  );

  const second = await runIdempotent(
    key,
    async () => {
      calls += 1;
      return "should-not-run";
    },
    { dedupeCompleted: true, ttlMs: 5000 }
  );

  assert.equal(calls, 1);
  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(second.result, "done");
});
