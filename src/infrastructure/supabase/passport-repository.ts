import type { SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeCity,
  type CreateVisitedPlaceInput,
  type PassportRepository,
  type UpdateVisitedPlaceInput,
  type VisitedPlace,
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

const MISSING_TABLE_MESSAGE =
  "O registro manual de lugares do Passaporte ainda está sendo ativado no banco de dados. Tente novamente após aplicar a migração.";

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
        throw new Error(MISSING_TABLE_MESSAGE);
      }
      throw new Error(`Erro ao salvar lugar visitado: ${error.message}`);
    }

    return mapVisitedPlace(data as VisitedPlaceRow);
  }

  async createMany(
    userId: string,
    inputs: CreateVisitedPlaceInput[]
  ): Promise<VisitedPlace[]> {
    if (inputs.length === 0) return [];

    // Deduplicate incoming batch by (countryCode, normalized city)
    const batchUnique: CreateVisitedPlaceInput[] = [];
    const batchKeys = new Set<string>();
    const countryCodes = new Set<string>();

    for (const item of inputs) {
      const code = item.countryCode.trim().toUpperCase();
      const city = item.city.trim();
      const normCity = normalizeCity(city);
      if (!code || !normCity) continue;
      const key = `${code}:${normCity}`;
      if (batchKeys.has(key)) continue;
      batchKeys.add(key);
      countryCodes.add(code);
      batchUnique.push({
        ...item,
        countryCode: code,
        countryName: item.countryName.trim(),
        city,
      });
    }

    if (batchUnique.length === 0) return [];

    // Avoid duplicating cities already saved for the same user and country
    const { data: existingRows, error: existingError } = await this.supabase
      .from("visited_places")
      .select("country_code, city")
      .eq("user_id", userId)
      .in("country_code", Array.from(countryCodes));

    if (existingError) {
      if (isMissingTableOrColumnError(existingError)) {
        throw new Error(MISSING_TABLE_MESSAGE);
      }
      throw new Error(
        `Erro ao verificar lugares já salvos: ${existingError.message}`
      );
    }

    const existingKeys = new Set<string>();
    for (const row of (existingRows ?? []) as Array<{
      country_code: string;
      city: string;
    }>) {
      const key = `${row.country_code.trim().toUpperCase()}:${normalizeCity(row.city)}`;
      existingKeys.add(key);
    }

    const toInsert = batchUnique.filter(
      (item) => !existingKeys.has(`${item.countryCode}:${normalizeCity(item.city)}`)
    );

    if (toInsert.length === 0) {
      return [];
    }

    const { data, error } = await this.supabase
      .from("visited_places")
      .insert(
        toInsert.map((item) => ({
          user_id: userId,
          country_code: item.countryCode,
          country_name: item.countryName,
          city: item.city,
          visited_month: item.visitedMonth,
          visited_year: item.visitedYear,
          trip_id: item.tripId ?? null,
        }))
      )
      .select("*");

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        throw new Error(MISSING_TABLE_MESSAGE);
      }
      throw new Error(`Erro ao salvar lugares visitados: ${error.message}`);
    }

    return (data ?? []).map((row) => mapVisitedPlace(row as VisitedPlaceRow));
  }

  async update(
    userId: string,
    placeId: string,
    input: UpdateVisitedPlaceInput
  ): Promise<VisitedPlace> {
    const { data, error } = await this.supabase
      .from("visited_places")
      .update({
        city: input.city.trim(),
        visited_month: input.visitedMonth,
        visited_year: input.visitedYear,
      })
      .eq("id", placeId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        throw new Error(MISSING_TABLE_MESSAGE);
      }
      if (error.code === "PGRST116") {
        throw new Error("Não foi possível encontrar esse destino para edição.");
      }
      throw new Error(`Erro ao atualizar lugar visitado: ${error.message}`);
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
