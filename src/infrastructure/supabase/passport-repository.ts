import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreateVisitedPlaceInput,
  PassportRepository,
  VisitedPlace,
} from "@/domain/passport";

interface VisitedPlaceRow {
  id: string;
  user_id: string;
  country_code: string;
  country_name: string;
  city: string;
  visited_month: number | null;
  visited_year: number | null;
  trip_id: string | null;
  created_at: string;
}

function isMissingTableOrColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "42703" ||
    error.code === "PGRST204"
  ) {
    return true;
  }
  const msg = (error.message ?? "").toLowerCase();
  return (
    (msg.includes("visited_places") || msg.includes("relation") || msg.includes("column")) &&
    (msg.includes("does not exist") ||
      msg.includes("schema cache") ||
      msg.includes("could not find the table"))
  );
}

function mapVisitedPlace(row: VisitedPlaceRow): VisitedPlace {
  return {
    id: row.id,
    userId: row.user_id,
    countryCode: row.country_code,
    countryName: row.country_name,
    city: row.city,
    visitedMonth: row.visited_month,
    visitedYear: row.visited_year,
    tripId: row.trip_id,
    createdAt: row.created_at,
  };
}

export class SupabasePassportRepository implements PassportRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listByUser(userId: string): Promise<VisitedPlace[]> {
    const { data, error } = await this.supabase
      .from("visited_places")
      .select("*")
      .eq("user_id", userId)
      .order("visited_year", { ascending: false, nullsFirst: false })
      .order("visited_month", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return [];
      }
      throw new Error(`Erro ao carregar lugares visitados: ${error.message}`);
    }

    return (data ?? []).map((row) => mapVisitedPlace(row as VisitedPlaceRow));
  }

  async create(
    userId: string,
    input: CreateVisitedPlaceInput
  ): Promise<VisitedPlace> {
    const { data, error } = await this.supabase
      .from("visited_places")
      .insert({
        user_id: userId,
        country_code: input.countryCode.trim().toUpperCase(),
        country_name: input.countryName.trim(),
        city: input.city.trim(),
        visited_month: input.visitedMonth,
        visited_year: input.visitedYear,
        trip_id: input.tripId ?? null,
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        throw new Error(
          "O registro manual de lugares do Passaporte ainda está sendo ativado no banco de dados. Tente novamente após aplicar a migração."
        );
      }
      throw new Error(`Erro ao salvar lugar visitado: ${error.message}`);
    }

    return mapVisitedPlace(data as VisitedPlaceRow);
  }

  async remove(userId: string, placeId: string): Promise<void> {
    const { error } = await this.supabase
      .from("visited_places")
      .delete()
      .eq("id", placeId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return;
      }
      throw new Error(`Erro ao excluir lugar visitado: ${error.message}`);
    }
  }
}
