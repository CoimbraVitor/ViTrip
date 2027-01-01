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
  PlaceSource,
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
  why_recommended?: string | null;
  closed_day?: string | null;
  reservation_tip?: string | null;
  verification_status?: string | null;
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
  image_url?: string | null;
  image_attribution?: string | null;
  persona_match?: string | null;
  verification_status?: string | null;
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
  sources?: unknown;
  attractions?: AttractionRow[];
}

function parseSources(raw: unknown): PlaceSource[] {
  if (!Array.isArray(raw)) return [];
  const valid: PlaceSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === "string" ? rec.title.trim() : "";
    const url = typeof rec.url === "string" ? rec.url.trim() : "";
    if (title && /^https?:\/\//i.test(url)) {
      valid.push({ title, url });
    }
  }
  return valid;
}

function mapDining(row: DiningRow): DiningRecommendation {
  return {
    id: row.id,
    attractionId: row.attraction_id,
    tripId: row.trip_id,
    name: row.name,
    category: row.category as DiningCategory,
    specialty: row.specialty,
    whyRecommended: row.why_recommended ?? "",
    closedDay: row.closed_day ?? null,
    reservationTip: row.reservation_tip ?? null,
    verificationStatus:
      row.verification_status === "unverified_ai" ? "unverified_ai" : "verified",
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
    imageUrl: row.image_url ?? null,
    imageAttribution: row.image_attribution ?? null,
    personaMatch: row.persona_match ?? null,
    verificationStatus:
      row.verification_status === "unverified_ai" ? "unverified_ai" : "verified",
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
    sources: parseSources(row.sources),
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
    const basePayload = {
      trip_id: input.tripId,
      user_id: userId,
      day_number: input.dayNumber,
      date: input.date,
      title: input.title,
      summary: input.summary,
    };

    const { data, error } = await this.supabase
      .from("itinerary_days")
      .insert({
        ...basePayload,
        sources: input.sources ?? [],
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("itinerary_days")
        .insert(basePayload)
        .select("*")
        .single();
      if (retry.error) {
        throw new Error(`Erro ao criar dia no roteiro: ${retry.error.message}`);
      }
      return mapDay(retry.data as DayRow);
    }

    if (error) throw new Error(`Erro ao criar dia no roteiro: ${error.message}`);
    return mapDay(data as DayRow);
  }

  async updateDay(
    userId: string,
    dayId: string,
    input: { title: string; summary: string; sources?: PlaceSource[] }
  ): Promise<void> {
    const basePayload = {
      title: input.title,
      summary: input.summary,
    };

    const { error } = await this.supabase
      .from("itinerary_days")
      .update({
        ...basePayload,
        ...(input.sources !== undefined ? { sources: input.sources } : {}),
      })
      .eq("id", dayId)
      .eq("user_id", userId);

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("itinerary_days")
        .update(basePayload)
        .eq("id", dayId)
        .eq("user_id", userId);
      if (retry.error) {
        throw new Error(`Erro ao atualizar dia do roteiro: ${retry.error.message}`);
      }
      return;
    }

    if (error) {
      throw new Error(`Erro ao atualizar dia do roteiro: ${error.message}`);
    }
  }

  async removeUnvisitedAiAttractionsInDay(
    userId: string,
    dayId: string
  ): Promise<void> {
    const { error } = await this.supabase
      .from("attractions")
      .delete()
      .eq("itinerary_day_id", dayId)
      .eq("user_id", userId)
      .eq("source", "ai")
      .eq("visited", false);

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("attractions")
        .delete()
        .eq("itinerary_day_id", dayId)
        .eq("user_id", userId)
        .eq("source", "ai");
      if (retry.error) {
        throw new Error(
          `Erro ao limpar atrações do dia: ${retry.error.message}`
        );
      }
      return;
    }

    if (error) {
      throw new Error(`Erro ao limpar atrações do dia: ${error.message}`);
    }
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

    const extendedPayload = {
      ...basePayload,
      transport_tip: input.transportTip ?? "",
      visited: Boolean(input.visited),
    };

    const phase7Payload = {
      ...extendedPayload,
      image_url: input.imageUrl ?? null,
      image_attribution: input.imageAttribution ?? null,
      persona_match: input.personaMatch ?? null,
    };

    const { data, error } = await this.supabase
      .from("attractions")
      .insert({
        ...phase7Payload,
        verification_status: input.verificationStatus ?? "verified",
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retryPhase7 = await this.supabase
        .from("attractions")
        .insert(phase7Payload)
        .select("*")
        .single();
      if (!retryPhase7.error) {
        return {
          ...mapAttraction(retryPhase7.data as AttractionRow),
          verificationStatus: input.verificationStatus ?? "verified",
        };
      }
      if (isMissingColumnError(retryPhase7.error)) {
        const retryExtended = await this.supabase
          .from("attractions")
          .insert(extendedPayload)
          .select("*")
          .single();
        if (!retryExtended.error) {
          return {
            ...mapAttraction(retryExtended.data as AttractionRow),
            verificationStatus: input.verificationStatus ?? "verified",
          };
        }
        if (isMissingColumnError(retryExtended.error)) {
          const retryBase = await this.supabase
            .from("attractions")
            .insert(basePayload)
            .select("*")
            .single();
          if (retryBase.error) {
            throw new Error(`Erro ao adicionar atração: ${retryBase.error.message}`);
          }
          return {
            ...mapAttraction(retryBase.data as AttractionRow),
            verificationStatus: input.verificationStatus ?? "verified",
          };
        }
        throw new Error(`Erro ao adicionar atração: ${retryExtended.error.message}`);
      }
      throw new Error(`Erro ao adicionar atração: ${retryPhase7.error.message}`);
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
    const basePayload = {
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
    };

    const phase7DiningPayload = {
      ...basePayload,
      why_recommended: input.whyRecommended ?? "",
    };

    const { data, error } = await this.supabase
      .from("dining_recommendations")
      .insert({
        ...phase7DiningPayload,
        closed_day: input.closedDay ?? null,
        reservation_tip: input.reservationTip ?? null,
        verification_status: input.verificationStatus ?? "verified",
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retryPhase7 = await this.supabase
        .from("dining_recommendations")
        .insert(phase7DiningPayload)
        .select("*")
        .single();
      if (!retryPhase7.error) {
        return {
          ...mapDining(retryPhase7.data as DiningRow),
          closedDay: input.closedDay ?? null,
          reservationTip: input.reservationTip ?? null,
          verificationStatus: input.verificationStatus ?? "verified",
        };
      }
      if (isMissingColumnError(retryPhase7.error)) {
        const retry = await this.supabase
          .from("dining_recommendations")
          .insert(basePayload)
          .select("*")
          .single();
        if (retry.error) {
          throw new Error(
            `Erro ao adicionar sugestão de comida: ${retry.error.message}`
          );
        }
        return {
          ...mapDining(retry.data as DiningRow),
          closedDay: input.closedDay ?? null,
          reservationTip: input.reservationTip ?? null,
          verificationStatus: input.verificationStatus ?? "verified",
        };
      }
      throw new Error(
        `Erro ao adicionar sugestão de comida: ${retryPhase7.error.message}`
      );
    }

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
