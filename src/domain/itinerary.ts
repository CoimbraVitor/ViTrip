export type DiningCategory = "fast_food" | "cost_benefit" | "must_try";
export type DiningFilter = DiningCategory | "all";
export type AttractionSource = "manual" | "agency_pdf" | "ai";

export interface DiningRecommendation {
  id: string;
  attractionId: string;
  tripId: string;
  name: string;
  category: DiningCategory;
  specialty: string;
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
  latitude: number;
  longitude: number;
  address: string;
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
  attractions: Attraction[];
}

export interface CreateItineraryDayInput {
  tripId: string;
  dayNumber: number;
  date: string | null;
  title: string;
  summary: string;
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
  latitude: number;
  longitude: number;
  address: string;
  source: AttractionSource;
}

export interface CreateDiningInput {
  attractionId: string;
  tripId: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface ItineraryRepository {
  listDaysByTrip(userId: string, tripId: string): Promise<ItineraryDay[]>;
  createDay(userId: string, input: CreateItineraryDayInput): Promise<ItineraryDay>;
  removeDay(userId: string, dayId: string): Promise<void>;
  createAttraction(userId: string, input: CreateAttractionInput): Promise<Attraction>;
  removeAttraction(userId: string, attractionId: string): Promise<void>;
  createDining(
    userId: string,
    input: CreateDiningInput
  ): Promise<DiningRecommendation>;
  removeDining(userId: string, diningId: string): Promise<void>;
}

export const DINING_CATEGORY_LABELS: Record<DiningCategory, string> = {
  fast_food: "Fast Food",
  cost_benefit: "Custo-Benefício",
  must_try: "Indispensável",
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

export function buildDayRouteCoordinates(
  hotel: MapHotelPoint | null,
  attractions: Array<{ orderIndex: number; latitude: number; longitude: number }>
): Array<[number, number]> {
  const ordered = [...attractions].sort((a, b) => a.orderIndex - b.orderIndex);
  const points: Array<[number, number]> = [];
  if (hotel) {
    points.push([hotel.latitude, hotel.longitude]);
  }
  for (const attr of ordered) {
    points.push([attr.latitude, attr.longitude]);
  }
  return points;
}

export function nextDayNumber(days: Array<{ dayNumber: number }>): number {
  if (days.length === 0) return 1;
  return Math.max(...days.map((d) => d.dayNumber)) + 1;
}
