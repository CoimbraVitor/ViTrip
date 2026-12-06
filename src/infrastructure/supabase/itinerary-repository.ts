import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Attraction,
  AttractionSource,
  CreateAttractionInput,
  CreateDiningInput,
  CreateItineraryDayInput,
  DiningCategory,
  DiningRecommendation,
  ItineraryDay,
  ItineraryRepository,
} from "@/domain/itinerary";

interface DiningRow {
  id: string;
  attraction_id: string;
  trip_id: string;
  name: string;
  category: string;
  specialty: string;
  price_range: string;
  walking_minutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

interface AttractionRow {
  id: string;
  itinerary_day_id: string;
  trip_id: string;
  order_index: number;
  name: string;
  description: string;
  best_time_to_visit: string;
  curiosities: string;
  physical_effort_warning: string | null;
  latitude: number;
  longitude: number;
  address: string;
  source: string;
  dining_recommendations?: DiningRow[];
}

interface DayRow {
  id: string;
  trip_id: string;
  day_number: number;
  date: string | null;
  title: string;
  summary: string;
  attractions?: AttractionRow[];
}

function mapDining(row: DiningRow): DiningRecommendation {
  return {
    id: row.id,
    attractionId: row.attraction_id,
    tripId: row.trip_id,
    name: row.name,
    category: row.category as DiningCategory,
    specialty: row.specialty,
    priceRange: row.price_range,
    walkingMinutes: row.walking_minutes,
    latitude: row.latitude,
    longitude: row.longitude,
    address: row.address,
  };
}

function mapAttraction(row: AttractionRow): Attraction {
  return {
    id: row.id,
    itineraryDayId: row.itinerary_day_id,
    tripId: row.trip_id,
    orderIndex: row.order_index,
    name: row.name,
    description: row.description,
    bestTimeToVisit: row.best_time_to_visit,
    curiosities: row.curiosities,
    physicalEffortWarning: row.physical_effort_warning,
    latitude: row.latitude,
    longitude: row.longitude,
    address: row.address,
    source: row.source as AttractionSource,
    diningOptions: (row.dining_recommendations ?? []).map(mapDining),
  };
}

function mapDay(row: DayRow): ItineraryDay {
  return {
    id: row.id,
    tripId: row.trip_id,
    dayNumber: row.day_number,
    date: row.date,
    title: row.title,
    summary: row.summary,
    attractions: (row.attractions ?? [])
      .map(mapAttraction)
      .sort((a, b) => a.orderIndex - b.orderIndex),
  };
}

export class SupabaseItineraryRepository implements ItineraryRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listDaysByTrip(
    userId: string,
    tripId: string
  ): Promise<ItineraryDay[]> {
    const { data, error } = await this.supabase
      .from("itinerary_days")
      .select("*, attractions(*, dining_recommendations(*))")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .order("day_number", { ascending: true });

    if (error) throw new Error(`Erro ao carregar roteiro: ${error.message}`);
    return (data ?? []).map((row) => mapDay(row as DayRow));
  }

  async createDay(
    userId: string,
    input: CreateItineraryDayInput
  ): Promise<ItineraryDay> {
    const { data, error } = await this.supabase
      .from("itinerary_days")
      .insert({
        trip_id: input.tripId,
        user_id: userId,
        day_number: input.dayNumber,
        date: input.date,
        title: input.title,
        summary: input.summary,
      })
      .select("*")
      .single();

    if (error) throw new Error(`Erro ao criar dia no roteiro: ${error.message}`);
    return mapDay(data as DayRow);
  }

  async removeDay(userId: string, dayId: string): Promise<void> {
    const { error } = await this.supabase
      .from("itinerary_days")
      .delete()
      .eq("id", dayId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao remover dia: ${error.message}`);
  }

  async createAttraction(
    userId: string,
    input: CreateAttractionInput
  ): Promise<Attraction> {
    const { data, error } = await this.supabase
      .from("attractions")
      .insert({
        itinerary_day_id: input.itineraryDayId,
        trip_id: input.tripId,
        user_id: userId,
        order_index: input.orderIndex,
        name: input.name,
        description: input.description,
        best_time_to_visit: input.bestTimeToVisit,
        curiosities: input.curiosities,
        physical_effort_warning: input.physicalEffortWarning,
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address,
        source: input.source,
      })
      .select("*")
      .single();

    if (error) throw new Error(`Erro ao adicionar atração: ${error.message}`);
    return mapAttraction(data as AttractionRow);
  }

  async removeAttraction(userId: string, attractionId: string): Promise<void> {
    const { error } = await this.supabase
      .from("attractions")
      .delete()
      .eq("id", attractionId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao remover atração: ${error.message}`);
  }

  async createDining(
    userId: string,
    input: CreateDiningInput
  ): Promise<DiningRecommendation> {
    const { data, error } = await this.supabase
      .from("dining_recommendations")
      .insert({
        attraction_id: input.attractionId,
        trip_id: input.tripId,
        user_id: userId,
        name: input.name,
        category: input.category,
        specialty: input.specialty,
        price_range: input.priceRange,
        walking_minutes: input.walkingMinutes,
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address,
      })
      .select("*")
      .single();

    if (error) {
      throw new Error(`Erro ao adicionar sugestão de comida: ${error.message}`);
    }
    return mapDining(data as DiningRow);
  }

  async removeDining(userId: string, diningId: string): Promise<void> {
    const { error } = await this.supabase
      .from("dining_recommendations")
      .delete()
      .eq("id", diningId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao remover sugestão de comida: ${error.message}`);
    }
  }
}
