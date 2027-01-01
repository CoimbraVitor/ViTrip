import { haversineDistanceKm } from "@/domain/itinerary";
import type {
  RouteCoords,
  RouteDistanceSource,
  TripRouteSegment,
} from "@/domain/essentials";

export const DEFAULT_OSRM_TIMEOUT_MS = 4000;

export interface OsrmEstimateResult {
  distanceKm: number | null;
  durationMinutes: number | null;
  source: RouteDistanceSource;
}

interface OsrmApiResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
  }>;
}

function isValidCoord(coord: RouteCoords | null | undefined): coord is RouteCoords {
  if (!coord) return false;
  return (
    Number.isFinite(coord.latitude) &&
    Number.isFinite(coord.longitude) &&
    Math.abs(coord.latitude) <= 90 &&
    Math.abs(coord.longitude) <= 180 &&
    !(coord.latitude === 0 && coord.longitude === 0)
  );
}

function computeGeodesicFallback(
  from: RouteCoords,
  to: RouteCoords
): OsrmEstimateResult {
  const km = haversineDistanceKm(
    from.latitude,
    from.longitude,
    to.latitude,
    to.longitude
  );
  if (!Number.isFinite(km) || km < 0.2) {
    return { distanceKm: null, durationMinutes: null, source: "none" };
  }
  return {
    distanceKm: Number(km.toFixed(1)),
    durationMinutes: null,
    source: "geodesic",
  };
}

/**
 * Queries the free public OSRM driving router for real road distance and duration.
 * Uses a short timeout (4000ms) and gracefully falls back to geodesic distance when
 * OSRM is unavailable or no road route exists (e.g., ocean crossing).
 */
export async function fetchOsrmDrivingRoute(
  from: RouteCoords,
  to: RouteCoords,
  options?: {
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
    skipNetwork?: boolean;
  }
): Promise<OsrmEstimateResult> {
  if (!isValidCoord(from) || !isValidCoord(to)) {
    return { distanceKm: null, durationMinutes: null, source: "none" };
  }

  const geodesic = computeGeodesicFallback(from, to);
  if (geodesic.source === "none") {
    return geodesic;
  }

  if (options?.skipNetwork) {
    return geodesic;
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_OSRM_TIMEOUT_MS;
  const fetchFn = options?.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const url = `https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=false`;

  try {
    const response = await fetchFn(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "ViTrip/1.0 (https://vitrip.app)",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return geodesic;
    }

    const payload = (await response.json()) as OsrmApiResponse;
    const primary = payload.routes?.[0];
    if (
      payload.code !== "Ok" ||
      !primary ||
      typeof primary.distance !== "number" ||
      typeof primary.duration !== "number" ||
      !Number.isFinite(primary.distance) ||
      !Number.isFinite(primary.duration) ||
      primary.distance <= 0
    ) {
      return geodesic;
    }

    return {
      distanceKm: Number((primary.distance / 1000).toFixed(1)),
      durationMinutes: Math.max(1, Math.round(primary.duration / 60)),
      source: "osrm",
    };
  } catch {
    return geodesic;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Enriches real trip route segments with OSRM road distance/duration where both
 * origin and destination coordinates exist. Never blocks or throws on failure.
 */
export async function enrichRouteSegmentsWithOsrm(
  segments: readonly TripRouteSegment[],
  options?: {
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
    skipNetwork?: boolean;
    maxSegments?: number;
  }
): Promise<TripRouteSegment[]> {
  if (segments.length === 0) return [];
  const limit = options?.maxSegments ?? 6;
  const results: TripRouteSegment[] = segments.map((s) => ({ ...s }));
  const concurrency = 3;

  const eligibleIndices: number[] = [];
  for (let i = 0; i < results.length && eligibleIndices.length < limit; i += 1) {
    if (isValidCoord(results[i].fromCoords) && isValidCoord(results[i].toCoords)) {
      eligibleIndices.push(i);
    }
  }

  for (let i = 0; i < eligibleIndices.length; i += concurrency) {
    const batch = eligibleIndices.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (idx) => {
        const seg = results[idx];
        if (!seg.fromCoords || !seg.toCoords) return;
        const estimate = await fetchOsrmDrivingRoute(
          seg.fromCoords,
          seg.toCoords,
          options
        );
        results[idx] = {
          ...seg,
          distanceKm: estimate.distanceKm,
          durationMinutes: estimate.durationMinutes,
          distanceSource: estimate.source,
        };
      })
    );
  }

  return results;
}
