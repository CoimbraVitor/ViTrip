import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreateTravelerInput,
  MobilityLevel,
  TravelerProfile,
  TravelerRepository,
  UpdateTravelerInput,
} from "@/domain/traveler";

interface TravelerRow {
  id: string;
  user_id: string;
  name: string;
  age: number;
  profession_interests: string;
  mobility_level: string;
  mobility_notes: string;
  dietary_preferences: string;
  created_at: string;
}

function mapTraveler(row: TravelerRow): TravelerProfile {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    age: row.age,
    professionInterests: row.profession_interests,
    mobilityLevel: row.mobility_level as MobilityLevel,
    mobilityNotes: row.mobility_notes,
    dietaryPreferences: row.dietary_preferences,
    createdAt: row.created_at,
  };
}

function isTravelerRow(value: unknown): value is TravelerRow {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { id?: unknown }).id === "string" &&
    typeof (value as { name?: unknown }).name === "string"
  );
}

function extractJoinedTraveler(row: unknown): TravelerRow | null {
  if (typeof row !== "object" || row === null || !("traveler_profiles" in row)) {
    return null;
  }
  const joined = (row as { traveler_profiles: unknown }).traveler_profiles;
  if (Array.isArray(joined)) {
    return isTravelerRow(joined[0]) ? joined[0] : null;
  }
  return isTravelerRow(joined) ? joined : null;
}

export class SupabaseTravelerRepository implements TravelerRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listByUser(userId: string): Promise<TravelerProfile[]> {
    const { data, error } = await this.supabase
      .from("traveler_profiles")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true });

    if (error) throw new Error(`Erro ao carregar viajantes: ${error.message}`);
    return (data ?? []).map((row) => mapTraveler(row as TravelerRow));
  }

  async listByTrip(userId: string, tripId: string): Promise<TravelerProfile[]> {
    const { data, error } = await this.supabase
      .from("trip_travelers")
      .select("traveler_profiles(*)")
      .eq("trip_id", tripId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao carregar viajantes da viagem: ${error.message}`);
    }

    const profiles: TravelerProfile[] = [];
    for (const row of data ?? []) {
      const linked = extractJoinedTraveler(row);
      if (linked) profiles.push(mapTraveler(linked));
    }
    return profiles.sort((a, b) => a.name.localeCompare(b.name));
  }

  async create(
    userId: string,
    input: CreateTravelerInput
  ): Promise<TravelerProfile> {
    const { data, error } = await this.supabase
      .from("traveler_profiles")
      .insert({
        user_id: userId,
        name: input.name,
        age: input.age,
        profession_interests: input.professionInterests,
        mobility_level: input.mobilityLevel,
        mobility_notes: input.mobilityNotes,
        dietary_preferences: input.dietaryPreferences,
      })
      .select("*")
      .single();

    if (error) throw new Error(`Erro ao criar viajante: ${error.message}`);
    return mapTraveler(data as TravelerRow);
  }

  async update(
    userId: string,
    travelerId: string,
    input: UpdateTravelerInput
  ): Promise<TravelerProfile> {
    const { data, error } = await this.supabase
      .from("traveler_profiles")
      .update({
        name: input.name,
        age: input.age,
        profession_interests: input.professionInterests,
        mobility_level: input.mobilityLevel,
        mobility_notes: input.mobilityNotes,
        dietary_preferences: input.dietaryPreferences,
      })
      .eq("id", travelerId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) throw new Error(`Erro ao atualizar viajante: ${error.message}`);
    return mapTraveler(data as TravelerRow);
  }

  async remove(userId: string, travelerId: string): Promise<void> {
    const { error } = await this.supabase
      .from("traveler_profiles")
      .delete()
      .eq("id", travelerId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao excluir viajante: ${error.message}`);
  }

  async linkToTrip(
    userId: string,
    tripId: string,
    travelerId: string
  ): Promise<void> {
    const { error } = await this.supabase.from("trip_travelers").upsert(
      {
        trip_id: tripId,
        traveler_id: travelerId,
        user_id: userId,
      },
      { onConflict: "trip_id,traveler_id" }
    );

    if (error) {
      throw new Error(`Erro ao vincular viajante à viagem: ${error.message}`);
    }
  }

  async unlinkFromTrip(
    userId: string,
    tripId: string,
    travelerId: string
  ): Promise<void> {
    const { error } = await this.supabase
      .from("trip_travelers")
      .delete()
      .eq("trip_id", tripId)
      .eq("traveler_id", travelerId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao desvincular viajante: ${error.message}`);
    }
  }
}
