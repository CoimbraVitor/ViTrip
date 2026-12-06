export type MobilityLevel = "low_effort" | "moderate" | "high";

export interface TravelerProfile {
  id: string;
  userId: string;
  name: string;
  age: number;
  professionInterests: string;
  mobilityLevel: MobilityLevel;
  mobilityNotes: string;
  dietaryPreferences: string;
  createdAt: string;
}

export interface CreateTravelerInput {
  name: string;
  age: number;
  professionInterests: string;
  mobilityLevel: MobilityLevel;
  mobilityNotes: string;
  dietaryPreferences: string;
}

export type UpdateTravelerInput = CreateTravelerInput;

export interface TravelerRepository {
  listByUser(userId: string): Promise<TravelerProfile[]>;
  listByTrip(userId: string, tripId: string): Promise<TravelerProfile[]>;
  create(userId: string, input: CreateTravelerInput): Promise<TravelerProfile>;
  update(
    userId: string,
    travelerId: string,
    input: UpdateTravelerInput
  ): Promise<TravelerProfile>;
  remove(userId: string, travelerId: string): Promise<void>;
  linkToTrip(userId: string, tripId: string, travelerId: string): Promise<void>;
  unlinkFromTrip(
    userId: string,
    tripId: string,
    travelerId: string
  ): Promise<void>;
}

export const MOBILITY_LABELS: Record<MobilityLevel, string> = {
  low_effort: "Baixo esforço (evitar escadarias)",
  moderate: "Moderada",
  high: "Alta mobilidade",
};
