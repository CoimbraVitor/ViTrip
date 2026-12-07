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
  UpdateAttractionInput,
} from "@/domain/itinerary";

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("column") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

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
  transport_tip?: string | null;
  visited?: boolean | null;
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
    transportTip: row.transport_tip ?? "",
    visited: Boolean(row.visited),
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
    const basePayload = {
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
    };

    const { data, error } = await this.supabase
      .from("attractions")
      .insert({
        ...basePayload,
        transport_tip: input.transportTip ?? "",
        visited: Boolean(input.visited),
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("attractions")
        .insert(basePayload)
        .select("*")
        .single();
      if (retry.error) {
        throw new Error(`Erro ao adicionar atração: ${retry.error.message}`);
      }
      return mapAttraction(retry.data as AttractionRow);
    }

    if (error) throw new Error(`Erro ao adicionar atração: ${error.message}`);
    return mapAttraction(data as AttractionRow);
  }

  async updateAttraction(
    userId: string,
    attractionId: string,
    input: UpdateAttractionInput
  ): Promise<Attraction> {
    const basePayload = {
      name: input.name,
      description: input.description,
      best_time_to_visit: input.bestTimeToVisit,
      curiosities: input.curiosities,
      physical_effort_warning: input.physicalEffortWarning,
      latitude: input.latitude,
      longitude: input.longitude,
      address: input.address,
    };

    const { data, error } = await this.supabase
      .from("attractions")
      .update({
        ...basePayload,
        transport_tip: input.transportTip ?? "",
      })
      .eq("id", attractionId)
      .eq("user_id", userId)
      .select("*, dining_recommendations(*)")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("attractions")
        .update(basePayload)
        .eq("id", attractionId)
        .eq("user_id", userId)
        .select("*, dining_recommendations(*)")
        .single();
      if (retry.error) {
        throw new Error(`Erro ao atualizar atração: ${retry.error.message}`);
      }
      return mapAttraction(retry.data as AttractionRow);
    }

    if (error) throw new Error(`Erro ao atualizar atração: ${error.message}`);
    return mapAttraction(data as AttractionRow);
  }

  async toggleAttractionVisited(
    userId: string,
    attractionId: string,
    visited: boolean
  ): Promise<void> {
    const { error } = await this.supabase
      .from("attractions")
      .update({ visited })
      .eq("id", attractionId)
      .eq("user_id", userId);

    if (error && isMissingColumnError(error)) {
      throw new Error(
        "A coluna de status visitado ainda não foi aplicada no banco de dados. Aplique a migration pendente."
      );
    }

    if (error) {
      throw new Error(`Erro ao atualizar status da atração: ${error.message}`);
    }
  }

  async moveAttractionToDay(
    userId: string,
    attractionId: string,
    targetDayId: string
  ): Promise<void> {
    const { data: targetDay, error: dayErr } = await this.supabase
      .from("itinerary_days")
      .select("id, trip_id")
      .eq("id", targetDayId)
      .eq("user_id", userId)
      .maybeSingle();

    if (dayErr || !targetDay) {
      throw new Error("Dia de destino não encontrado ou sem permissão.");
    }

    const { data: existingInTarget } = await this.supabase
      .from("attractions")
      .select("order_index")
      .eq("itinerary_day_id", targetDayId)
      .eq("user_id", userId)
      .order("order_index", { ascending: false })
      .limit(1);

    const nextOrder =
      existingInTarget && existingInTarget.length > 0
        ? Number(existingInTarget[0].order_index) + 1
        : 1;

    const { error } = await this.supabase
      .from("attractions")
      .update({
        itinerary_day_id: targetDayId,
        order_index: nextOrder,
      })
      .eq("id", attractionId)
      .eq("trip_id", targetDay.trip_id)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao mover atração para outro dia: ${error.message}`);
    }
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
