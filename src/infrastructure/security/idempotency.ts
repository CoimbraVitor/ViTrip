interface CachedResult {
  expiresAt: number;
  value: unknown;
}

const inFlightMap = new Map<string, Promise<unknown>>();
const completedMap = new Map<string, CachedResult>();

const DEFAULT_TTL_MS = 15_000;

function pruneExpired(now: number) {
  for (const [key, entry] of completedMap.entries()) {
    if (entry.expiresAt <= now) {
      completedMap.delete(key);
    }
  }
}

/**
 * Single-flight in-process idempotency guard keyed by (userId, tripId, action, optional clientKey).
 * Concurrent identical requests await the same Promise instead of firing duplicate AI calls or DB writes.
 */
export async function runIdempotent<T>(
  key: string,
  fn: () => Promise<T>,
  options?: { ttlMs?: number; dedupeCompleted?: boolean }
): Promise<{ result: T; deduplicated: boolean }> {
  const now = Date.now();
  pruneExpired(now);

  if (options?.dedupeCompleted) {
    const cached = completedMap.get(key);
    if (cached && cached.expiresAt > now) {
      return { result: cached.value as T, deduplicated: true };
    }
  }

  const existing = inFlightMap.get(key);
  if (existing) {
    const result = (await existing) as T;
    return { result, deduplicated: true };
  }

  const promise = fn();
  inFlightMap.set(key, promise);

  try {
    const result = await promise;
    if (options?.dedupeCompleted) {
      completedMap.set(key, {
        value: result,
        expiresAt: Date.now() + (options.ttlMs ?? DEFAULT_TTL_MS),
      });
    }
    return { result, deduplicated: false };
  } finally {
    inFlightMap.delete(key);
  }
}

export function buildIdempotencyKey(params: {
  userId: string;
  tripId: string;
  action: string;
  clientKey?: string | null;
}): string {
  const suffix = params.clientKey?.trim()
    ? `:${params.clientKey.trim().slice(0, 64)}`
    : "";
  return `${params.userId}:${params.tripId}:${params.action}${suffix}`;
}

export function __resetIdempotencyStoreForTests() {
  inFlightMap.clear();
  completedMap.clear();
}
