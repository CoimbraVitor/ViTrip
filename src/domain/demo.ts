import type { TripEditorialSummary } from "./ai";
import type { PlaceSource } from "./itinerary";
import type { TripWithDetails } from "./trip";

export type MobilityLevel = "low_effort" | "moderate" | "high";
export type DiningCategory =
  | "fast_food"
  | "cost_benefit"
  | "must_try"
  | "fine_dining";
export type AlertSeverity = "info" | "warning" | "critical";

export interface DemoTraveler {
  id: string;
  name: string;
  age: number;
  professionInterests: string;
  mobilityLevel: MobilityLevel;
  mobilityNotes: string;
  dietaryPreferences: string;
}

export interface DemoDiningOption {
  id: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface DemoAttraction {
  id: string;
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
  diningOptions: DemoDiningOption[];
}

export interface DemoItineraryDay {
  dayNumber: number;
  date: string;
  title: string;
  summary: string;
  sources?: PlaceSource[];
  attractions: DemoAttraction[];
}

export interface DemoAlert {
  id: string;
  category: "seasonal" | "event" | "mobility" | "persona";
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendation: string;
  sourceLabel: string;
}

export interface DemoTripBundle {
  trip: TripWithDetails;
  summary: TripEditorialSummary;
  travelers: DemoTraveler[];
  alerts: DemoAlert[];
  days: DemoItineraryDay[];
}
