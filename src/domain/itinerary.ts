export type DiningCategory =
  | "fast_food"
  | "cost_benefit"
  | "must_try"
  | "fine_dining";
export type DiningFilter = DiningCategory | "all";
export type AttractionSource = "manual" | "agency_pdf" | "ai";

export interface PlaceSource {
  title: string;
  url: string;
}

export interface DiningRecommendation {
  id: string;
  attractionId: string;
  tripId: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  closedDay?: string | null;
  reservationTip?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface Attraction {
  id: string;
  itineraryDayId: string;
  tripId: string;
  orderIndex: number;
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  transportTip: string;
  visited: boolean;
  latitude: number;
  longitude: number;
  address: string;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  personaMatch?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
  source: AttractionSource;
  diningOptions: DiningRecommendation[];
}

export interface ItineraryDay {
  id: string;
  tripId: string;
  dayNumber: number;
  date: string | null;
  title: string;
  summary: string;
  sources?: PlaceSource[];
  attractions: Attraction[];
}

export interface CreateItineraryDayInput {
  tripId: string;
  dayNumber: number;
  date: string | null;
  title: string;
  summary: string;
  sources?: PlaceSource[];
}

export interface CreateAttractionInput {
  itineraryDayId: string;
  tripId: string;
  orderIndex: number;
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  transportTip?: string;
  visited?: boolean;
  latitude: number;
  longitude: number;
  address: string;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  personaMatch?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
  source: AttractionSource;
}

export interface UpdateAttractionInput {
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  transportTip: string;
  latitude: number;
  longitude: number;
  address: string;
}

export interface CreateDiningInput {
  attractionId: string;
  tripId: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  closedDay?: string | null;
  reservationTip?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface ItineraryRepository {
  listDaysByTrip(userId: string, tripId: string): Promise<ItineraryDay[]>;
  createDay(userId: string, input: CreateItineraryDayInput): Promise<ItineraryDay>;
  updateDay?(
    userId: string,
    dayId: string,
    input: { title: string; summary: string; sources?: PlaceSource[] }
  ): Promise<void>;
  removeDay(userId: string, dayId: string): Promise<void>;
  createAttraction(userId: string, input: CreateAttractionInput): Promise<Attraction>;
  updateAttraction(
    userId: string,
    attractionId: string,
    input: UpdateAttractionInput
  ): Promise<Attraction>;
  toggleAttractionVisited(
    userId: string,
    attractionId: string,
    visited: boolean
  ): Promise<void>;
  moveAttractionToDay(
    userId: string,
    attractionId: string,
    targetDayId: string
  ): Promise<void>;
  removeAttraction(userId: string, attractionId: string): Promise<void>;
  removeUnvisitedAiAttractionsInDay?(
    userId: string,
    dayId: string
  ): Promise<void>;
  createDining(
    userId: string,
    input: CreateDiningInput
  ): Promise<DiningRecommendation>;
  removeDining(userId: string, diningId: string): Promise<void>;
}

export const DINING_CATEGORY_LABELS: Record<DiningCategory, string> = {
  fast_food: "Econômico / Rápido",
  cost_benefit: "Custo-Benefício",
  must_try: "Imperdível",
  fine_dining: "Famoso / Especial",
};

export interface MapHotelPoint {
  name: string;
  optionLabel: string;
  address: string;
  latitude: number;
  longitude: number;
}

export function filterDiningByCategory<T extends { category: DiningCategory }>(
  items: T[],
  filter: DiningFilter
): T[] {
  if (filter === "all") return items;
  return items.filter((item) => item.category === filter);
}

export interface RouteOriginPoint {
  latitude: number;
  longitude: number;
  label: string;
}

export interface ResolvedRouteOrigin {
  origin: RouteOriginPoint | null;
  mode: "gps" | "hotel" | "none";
  distanceToDestinationKm: number | null;
  fallbackNotice: string | null;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveRouteOrigin(params: {
  useHotelAsOrigin: boolean;
  userLocation: { latitude: number; longitude: number } | null;
  gpsStatus: "idle" | "locating" | "granted" | "denied" | "unavailable";
  hotel: MapHotelPoint | null;
  referencePoint: { latitude: number; longitude: number } | null;
  maxDistanceKm?: number;
}): ResolvedRouteOrigin {
  const hotelOrigin: RouteOriginPoint | null = params.hotel
    ? {
        latitude: params.hotel.latitude,
        longitude: params.hotel.longitude,
        label: params.hotel.name,
      }
    : null;

  if (params.useHotelAsOrigin) {
    return {
      origin: hotelOrigin,
      mode: hotelOrigin ? "hotel" : "none",
      distanceToDestinationKm: null,
      fallbackNotice: null,
    };
  }

  if (params.userLocation) {
    const ref = params.referencePoint ?? hotelOrigin;
    const distance = ref
      ? haversineDistanceKm(
          params.userLocation.latitude,
          params.userLocation.longitude,
          ref.latitude,
          ref.longitude
        )
      : 0;
    const limit = params.maxDistanceKm ?? 50;

    if (distance > limit) {
      return {
        origin: hotelOrigin,
        mode: hotelOrigin ? "hotel" : "none",
        distanceToDestinationKm: Number(distance.toFixed(1)),
        fallbackNotice: hotelOrigin
          ? "Você está longe do destino; usando o hotel como referência."
          : "Você está longe do destino; centralizando nas atrações do dia.",
      };
    }

    return {
      origin: {
        latitude: params.userLocation.latitude,
        longitude: params.userLocation.longitude,
        label: "Sua localização",
      },
      mode: "gps",
      distanceToDestinationKm: Number(distance.toFixed(2)),
      fallbackNotice: null,
    };
  }

  const notice = !hotelOrigin
    ? null
    : params.gpsStatus === "denied"
      ? "Localização não autorizada; usando o hotel como referência."
      : params.gpsStatus === "unavailable"
        ? "GPS indisponível; usando o hotel como referência."
        : null;

  return {
    origin: hotelOrigin,
    mode: hotelOrigin ? "hotel" : "none",
    distanceToDestinationKm: null,
    fallbackNotice: notice,
  };
}

export function buildDayRouteCoordinates(
  origin: MapHotelPoint | { latitude: number; longitude: number } | null,
  attractions: Array<{
    orderIndex: number;
    latitude: number;
    longitude: number;
    visited?: boolean;
  }>
): Array<[number, number]> {
  const ordered = [...attractions]
    .filter((a) => !a.visited)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  if (ordered.length === 0) return [];
  const points: Array<[number, number]> = [];
  if (origin) {
    points.push([origin.latitude, origin.longitude]);
  }
  for (const attr of ordered) {
    points.push([attr.latitude, attr.longitude]);
  }
  return points;
}

export interface DayRouteLeg {
  attractionId: string;
  orderIndex: number;
  distanceFromPrevKm: number | null;
}

export interface DayRouteSummary {
  totalKm: number;
  pendingCount: number;
  legs: DayRouteLeg[];
}

export function computeDayRouteSummary(
  origin: { latitude: number; longitude: number } | null,
  attractions: Array<{
    id: string;
    orderIndex: number;
    latitude: number;
    longitude: number;
    visited?: boolean;
  }>
): DayRouteSummary {
  const ordered = [...attractions]
    .filter((a) => !a.visited)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  let totalKm = 0;
  let prev = origin
    ? { latitude: origin.latitude, longitude: origin.longitude }
    : null;

  const legs: DayRouteLeg[] = ordered.map((attr) => {
    let dist: number | null = null;
    if (prev) {
      dist = Number(
        haversineDistanceKm(
          prev.latitude,
          prev.longitude,
          attr.latitude,
          attr.longitude
        ).toFixed(2)
      );
      totalKm += dist;
    }
    prev = { latitude: attr.latitude, longitude: attr.longitude };
    return {
      attractionId: attr.id,
      orderIndex: attr.orderIndex,
      distanceFromPrevKm: dist,
    };
  });

  return {
    totalKm: Number(totalKm.toFixed(1)),
    pendingCount: ordered.length,
    legs,
  };
}

/**
 * Builds a single Google Maps Directions URL for the remaining (unvisited) stops of the day.
 * Never includes the hotel — omits `origin` (or uses live GPS coords when available)
 * so Google Maps starts from the traveler's current location.
 */
export function buildGoogleMapsDayRouteUrl(params: {
  userLocation?: {
    latitude: number;
    longitude: number;
  } | null;
  attractions: Array<{
    orderIndex: number;
    name: string;
    latitude: number;
    longitude: number;
    visited?: boolean;
  }>;
  city?: string;
  country?: string;
}): string | null {
  const pending = [...params.attractions]
    .filter((a) => !a.visited)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  if (pending.length === 0) return null;

  const formatPoint = (pt: {
    name?: string;
    latitude: number;
    longitude: number;
  }) => {
    const label = pt.name?.trim();
    if (label) {
      const ctx = [params.city?.trim(), params.country?.trim()]
        .filter(Boolean)
        .join(", ");
      return ctx ? `${label}, ${ctx}` : label;
    }
    return `${pt.latitude},${pt.longitude}`;
  };

  const last = formatPoint(pending[pending.length - 1]);
  const middle = pending.slice(0, -1).slice(0, 8).map(formatPoint);

  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  // If user's live GPS coordinate is known and valid, pass it; otherwise omit `origin`
  // so Google Maps automatically uses "Your location" (current location).
  if (params.userLocation) {
    url.searchParams.set(
      "origin",
      `${params.userLocation.latitude},${params.userLocation.longitude}`
    );
  }
  url.searchParams.set("destination", last);
  if (middle.length > 0) {
    url.searchParams.set("waypoints", middle.join("|"));
  }
  return url.toString();
}

export function nextDayNumber(days: Array<{ dayNumber: number }>): number {
  if (days.length === 0) return 1;
  return Math.max(...days.map((d) => d.dayNumber)) + 1;
}
