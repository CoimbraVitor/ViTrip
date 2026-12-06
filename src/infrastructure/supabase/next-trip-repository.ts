import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  NextTripConstraints,
  NextTripOption,
  NextTripRepositoryPort,
  NextTripSuggestionRecord,
} from "@/domain/next-trip";

interface NextTripRow {
  id: string;
  user_id: string;
  traveler_ids: string[] | null;
  constraints: NextTripConstraints;
  suggestions: NextTripOption[];
  created_at: string;
}

function mapRecord(row: NextTripRow): NextTripSuggestionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    travelerIds: Array.isArray(row.traveler_ids) ? row.traveler_ids : [],
    constraints: row.constraints,
    suggestions: Array.isArray(row.suggestions) ? row.suggestions : [],
    createdAt: row.created_at,
  };
}

export class SupabaseNextTripRepository implements NextTripRepositoryPort {
  constructor(private readonly supabase: SupabaseClient) {}

  async listByUser(userId: string): Promise<NextTripSuggestionRecord[]> {
    const { data, error } = await this.supabase
      .from("next_trip_suggestions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      throw new Error(`Erro ao carregar sugestões salvas: ${error.message}`);
    }
    return (data ?? []).map((row) => mapRecord(row as NextTripRow));
  }

  async save(params: {
    userId: string;
    travelerIds: string[];
    constraints: NextTripConstraints;
    suggestions: NextTripOption[];
  }): Promise<NextTripSuggestionRecord> {
    const { data, error } = await this.supabase
      .from("next_trip_suggestions")
      .insert({
        user_id: params.userId,
        traveler_ids: params.travelerIds,
        constraints: params.constraints,
        suggestions: params.suggestions,
      })
      .select("*")
      .single();

    if (error) {
      throw new Error(`Erro ao salvar sugestões de viagem: ${error.message}`);
    }
    return mapRecord(data as NextTripRow);
  }

  async remove(userId: string, recordId: string): Promise<void> {
    const { error } = await this.supabase
      .from("next_trip_suggestions")
      .delete()
      .eq("id", recordId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao excluir sugestão: ${error.message}`);
    }
  }
}
