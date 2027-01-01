import { haversineDistanceKm } from "@/domain/itinerary";

export const MAX_DINING_PIN_RADIUS_KM = 25;

export const UNCONFIRMED_MAP_DINING_BADGE_LABEL =
  "Local não confirmado no mapa · conferir no Maps";

export interface SpatialPoint {
  latitude: number;
  longitude: number;
}

export function isValidMapCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Computes the spatial center of the itinerary day using its valid attractions
 * (or the day's hotel as fallback when no attractions have valid coordinates).
 */
export function computeDaySpatialAnchor(
  attractions: ReadonlyArray<SpatialPoint>,
  hotel: SpatialPoint | null
): SpatialPoint | null {
  const validAttractions = attractions.filter((a) =>
    isValidMapCoord(a.latitude, a.longitude)
  );
  if (validAttractions.length > 0) {
    const sumLat = validAttractions.reduce((acc, a) => acc + a.latitude, 0);
    const sumLng = validAttractions.reduce((acc, a) => acc + a.longitude, 0);
    return {
      latitude: sumLat / validAttractions.length,
      longitude: sumLng / validAttractions.length,
    };
  }

  if (hotel && isValidMapCoord(hotel.latitude, hotel.longitude)) {
    return { latitude: hotel.latitude, longitude: hotel.longitude };
  }

  return null;
}

/**
 * Returns true only when the dining pin has valid coordinates and lies within
 * the allowed radius (25 km by default) of the day's spatial anchor.
 */
export function isDiningPinWithinDayRadius(
  dining: SpatialPoint,
  anchor: SpatialPoint | null,
  maxRadiusKm = MAX_DINING_PIN_RADIUS_KM
): boolean {
  if (!isValidMapCoord(dining.latitude, dining.longitude)) return false;
  if (!anchor) return true;
  return (
    haversineDistanceKm(
      anchor.latitude,
      anchor.longitude,
      dining.latitude,
      dining.longitude
    ) <= maxRadiusKm
  );
}

/**
 * Flags dining recommendations whose map position should not be trusted blindly:
 * either outside the day's 25 km spatial radius (pin omitted from map) or
 * marked as an unverified AI suggestion.
 */
export function isDiningUnconfirmedOnMap(
  dining: SpatialPoint & { verificationStatus?: "verified" | "unverified_ai" },
  anchor: SpatialPoint | null,
  maxRadiusKm = MAX_DINING_PIN_RADIUS_KM
): boolean {
  if (dining.verificationStatus === "unverified_ai") return true;
  return !isDiningPinWithinDayRadius(dining, anchor, maxRadiusKm);
}
