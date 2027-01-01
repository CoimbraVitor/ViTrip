import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mergeCopiedPackingItems,
  type CreatePackingItemInput,
  type CreateReservationInput,
  type EssentialsRepository,
  type LoadedTripEssentials,
  type PackingCategory,
  type PackingItem,
  type PackingSourceTripSummary,
  type ReservationStatus,
  type TripReservation,
  type UpdatePackingItemInput,
  type UpdateReservationInput,
} from "@/domain/essentials";

interface PackingItemRow {
  id: string;
  trip_id: string;
  user_id: string;
  label: string;
  category: string;
  packed: boolean;
  created_at: string;
}

interface ReservationRow {
  id: string;
  trip_id: string;
  user_id: string;
  title: string;
  subtitle: string | null;
  url: string | null;
  status: string;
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
    (msg.includes("trip_packing_items") ||
      msg.includes("trip_reservations") ||
      msg.includes("essentials_notices_read_at") ||
      msg.includes("relation") ||
      msg.includes("column")) &&
    (msg.includes("does not exist") ||
      msg.includes("schema cache") ||
      msg.includes("could not find the table"))
  );
}

function mapPackingItem(row: PackingItemRow): PackingItem {
  return {
    id: row.id,
    tripId: row.trip_id,
    label: row.label,
    category: row.category as PackingCategory,
    packed: row.packed,
    createdAt: row.created_at,
  };
}

function mapReservation(row: ReservationRow): TripReservation {
  return {
    id: row.id,
    tripId: row.trip_id,
    title: row.title,
    subtitle: row.subtitle,
    url: row.url,
    status: row.status as ReservationStatus,
    createdAt: row.created_at,
  };
}

export class SupabaseEssentialsRepository implements EssentialsRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async loadTripEssentials(
    userId: string,
    tripId: string
  ): Promise<LoadedTripEssentials> {
    let persistenceAvailable = true;

    const [packingRes, reservationsRes, tripNoticeRes] = await Promise.all([
      this.supabase
        .from("trip_packing_items")
        .select("*")
        .eq("trip_id", tripId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      this.supabase
        .from("trip_reservations")
        .select("*")
        .eq("trip_id", tripId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      this.supabase
        .from("trips")
        .select("essentials_notices_read_at")
        .eq("id", tripId)
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    let packingItems: PackingItem[] = [];
    if (packingRes.error) {
      if (isMissingTableOrColumnError(packingRes.error)) {
        persistenceAvailable = false;
      } else {
        throw new Error(
          `Erro ao carregar lista de mala: ${packingRes.error.message}`
        );
      }
    } else {
      packingItems = (packingRes.data ?? []).map((row) =>
        mapPackingItem(row as PackingItemRow)
      );
    }

    let reservations: TripReservation[] = [];
    if (reservationsRes.error) {
      if (isMissingTableOrColumnError(reservationsRes.error)) {
        persistenceAvailable = false;
      } else {
        throw new Error(
          `Erro ao carregar reservas da viagem: ${reservationsRes.error.message}`
        );
      }
    } else {
      reservations = (reservationsRes.data ?? []).map((row) =>
        mapReservation(row as ReservationRow)
      );
    }

    let noticesReadAt: string | null = null;
    if (tripNoticeRes.error) {
      if (isMissingTableOrColumnError(tripNoticeRes.error)) {
        persistenceAvailable = false;
      }
    } else if (tripNoticeRes.data) {
      const val = (
        tripNoticeRes.data as { essentials_notices_read_at?: string | null }
      ).essentials_notices_read_at;
      noticesReadAt = typeof val === "string" && val.length > 0 ? val : null;
    }

    return {
      packingItems,
      reservations,
      noticesReadAt,
      persistenceAvailable,
    };
  }

  async createPackingItem(
    userId: string,
    input: CreatePackingItemInput
  ): Promise<{ item: PackingItem; persisted: boolean }> {
    const { data, error } = await this.supabase
      .from("trip_packing_items")
      .insert({
        trip_id: input.tripId,
        user_id: userId,
        label: input.label.trim(),
        category: input.category,
        packed: Boolean(input.packed),
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return {
          persisted: false,
          item: {
            id: crypto.randomUUID(),
            tripId: input.tripId,
            label: input.label.trim(),
            category: input.category,
            packed: Boolean(input.packed),
            createdAt: new Date().toISOString(),
          },
        };
      }
      throw new Error(`Erro ao adicionar item na mala: ${error.message}`);
    }

    return {
      persisted: true,
      item: mapPackingItem(data as PackingItemRow),
    };
  }

  async createPackingItemsBatch(
    userId: string,
    inputs: CreatePackingItemInput[]
  ): Promise<{ items: PackingItem[]; persisted: boolean }> {
    if (inputs.length === 0) {
      return { items: [], persisted: true };
    }

    const rows = inputs.map((input) => ({
      trip_id: input.tripId,
      user_id: userId,
      label: input.label.trim(),
      category: input.category,
      packed: Boolean(input.packed),
    }));

    const { data, error } = await this.supabase
      .from("trip_packing_items")
      .insert(rows)
      .select("*");

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        const now = new Date().toISOString();
        return {
          persisted: false,
          items: inputs.map((input) => ({
            id: crypto.randomUUID(),
            tripId: input.tripId,
            label: input.label.trim(),
            category: input.category,
            packed: Boolean(input.packed),
            createdAt: now,
          })),
        };
      }
      throw new Error(`Erro ao salvar lista de mala: ${error.message}`);
    }

    return {
      persisted: true,
      items: (data ?? []).map((row) => mapPackingItem(row as PackingItemRow)),
    };
  }

  async togglePackingItem(
    userId: string,
    itemId: string,
    packed: boolean
  ): Promise<{ persisted: boolean }> {
    const { error } = await this.supabase
      .from("trip_packing_items")
      .update({ packed })
      .eq("id", itemId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { persisted: false };
      }
      throw new Error(`Erro ao atualizar item da mala: ${error.message}`);
    }

    return { persisted: true };
  }

  async updatePackingItem(
    userId: string,
    itemId: string,
    input: UpdatePackingItemInput
  ): Promise<{ item: PackingItem | null; persisted: boolean }> {
    const { data, error } = await this.supabase
      .from("trip_packing_items")
      .update({
        label: input.label.trim(),
        category: input.category,
      })
      .eq("id", itemId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { item: null, persisted: false };
      }
      throw new Error(`Erro ao editar item da mala: ${error.message}`);
    }

    return {
      item: data ? mapPackingItem(data as PackingItemRow) : null,
      persisted: true,
    };
  }

  async removePackingItem(
    userId: string,
    itemId: string
  ): Promise<{ persisted: boolean }> {
    const { error } = await this.supabase
      .from("trip_packing_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { persisted: false };
      }
      throw new Error(`Erro ao remover item da mala: ${error.message}`);
    }

    return { persisted: true };
  }

  async listOtherTripsWithPackingLists(
    userId: string,
    excludeTripId: string
  ): Promise<{ trips: PackingSourceTripSummary[]; persistenceAvailable: boolean }> {
    const { data: itemRows, error: itemsError } = await this.supabase
      .from("trip_packing_items")
      .select("trip_id")
      .eq("user_id", userId)
      .neq("trip_id", excludeTripId);

    if (itemsError) {
      if (isMissingTableOrColumnError(itemsError)) {
        return { trips: [], persistenceAvailable: false };
      }
      throw new Error(
        `Erro ao buscar listas de mala de outras viagens: ${itemsError.message}`
      );
    }

    const countsByTrip = new Map<string, number>();
    for (const row of itemRows ?? []) {
      const tid = (row as { trip_id?: string }).trip_id;
      if (!tid) continue;
      countsByTrip.set(tid, (countsByTrip.get(tid) ?? 0) + 1);
    }

    const tripIds = Array.from(countsByTrip.keys());
    if (tripIds.length === 0) {
      return { trips: [], persistenceAvailable: true };
    }

    const { data: tripsData, error: tripsError } = await this.supabase
      .from("trips")
      .select("id, title, destination, start_date")
      .eq("user_id", userId)
      .in("id", tripIds)
      .order("start_date", { ascending: false });

    if (tripsError) {
      if (isMissingTableOrColumnError(tripsError)) {
        return { trips: [], persistenceAvailable: false };
      }
      throw new Error(
        `Erro ao carregar viagens anteriores: ${tripsError.message}`
      );
    }

    const trips: PackingSourceTripSummary[] = (tripsData ?? []).map((row) => {
      const typed = row as {
        id: string;
        title: string | null;
        destination: string | null;
        start_date: string | null;
      };
      return {
        tripId: typed.id,
        title: (typed.title ?? typed.destination ?? "Viagem").trim(),
        destination: (typed.destination ?? "").trim(),
        startDate: typed.start_date ?? "",
        itemCount: countsByTrip.get(typed.id) ?? 0,
      };
    });

    return { trips, persistenceAvailable: true };
  }

  async copyPackingItemsFromTrip(
    userId: string,
    sourceTripId: string,
    targetTripId: string
  ): Promise<{
    items: PackingItem[];
    addedCount: number;
    skippedCount: number;
    persisted: boolean;
  }> {
    const [targetTripCheck, sourceRes, targetRes] = await Promise.all([
      this.supabase
        .from("trips")
        .select("id")
        .eq("id", targetTripId)
        .eq("user_id", userId)
        .maybeSingle(),
      this.supabase
        .from("trip_packing_items")
        .select("*")
        .eq("trip_id", sourceTripId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      this.supabase
        .from("trip_packing_items")
        .select("*")
        .eq("trip_id", targetTripId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
    ]);

    if (targetTripCheck.error) {
      throw new Error(
        `Erro ao validar viagem de destino: ${targetTripCheck.error.message}`
      );
    }
    if (!targetTripCheck.data) {
      throw new Error("Viagem de destino não encontrada.");
    }

    if (sourceRes.error) {
      if (isMissingTableOrColumnError(sourceRes.error)) {
        return { items: [], addedCount: 0, skippedCount: 0, persisted: false };
      }
      throw new Error(
        `Erro ao ler itens da viagem de origem: ${sourceRes.error.message}`
      );
    }

    if (targetRes.error) {
      if (isMissingTableOrColumnError(targetRes.error)) {
        return { items: [], addedCount: 0, skippedCount: 0, persisted: false };
      }
      throw new Error(
        `Erro ao ler itens atuais da mala: ${targetRes.error.message}`
      );
    }

    const sourceItems = (sourceRes.data ?? []).map((row) =>
      mapPackingItem(row as PackingItemRow)
    );
    const existingItems = (targetRes.data ?? []).map((row) =>
      mapPackingItem(row as PackingItemRow)
    );

    const { itemsToAdd, skippedCount } = mergeCopiedPackingItems(
      existingItems,
      sourceItems
    );

    if (itemsToAdd.length === 0) {
      return {
        items: [],
        addedCount: 0,
        skippedCount,
        persisted: true,
      };
    }

    const inserted = await this.createPackingItemsBatch(
      userId,
      itemsToAdd.map((item) => ({
        tripId: targetTripId,
        label: item.label,
        category: item.category,
        packed: false,
      }))
    );

    return {
      items: inserted.items,
      addedCount: inserted.items.length,
      skippedCount,
      persisted: inserted.persisted,
    };
  }

  async createReservation(
    userId: string,
    input: CreateReservationInput
  ): Promise<{ reservation: TripReservation; persisted: boolean }> {
    const { data, error } = await this.supabase
      .from("trip_reservations")
      .insert({
        trip_id: input.tripId,
        user_id: userId,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || null,
        url: input.url?.trim() || null,
        status: input.status ?? "pending",
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return {
          persisted: false,
          reservation: {
            id: crypto.randomUUID(),
            tripId: input.tripId,
            title: input.title.trim(),
            subtitle: input.subtitle?.trim() || null,
            url: input.url?.trim() || null,
            status: input.status ?? "pending",
            createdAt: new Date().toISOString(),
          },
        };
      }
      throw new Error(`Erro ao adicionar reserva: ${error.message}`);
    }

    return {
      persisted: true,
      reservation: mapReservation(data as ReservationRow),
    };
  }

  async createReservationsBatch(
    userId: string,
    inputs: CreateReservationInput[]
  ): Promise<{ reservations: TripReservation[]; persisted: boolean }> {
    if (inputs.length === 0) {
      return { reservations: [], persisted: true };
    }

    const rows = inputs.map((input) => ({
      trip_id: input.tripId,
      user_id: userId,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || null,
      url: input.url?.trim() || null,
      status: input.status ?? "pending",
    }));

    const { data, error } = await this.supabase
      .from("trip_reservations")
      .insert(rows)
      .select("*");

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        const now = new Date().toISOString();
        return {
          persisted: false,
          reservations: inputs.map((input) => ({
            id: crypto.randomUUID(),
            tripId: input.tripId,
            title: input.title.trim(),
            subtitle: input.subtitle?.trim() || null,
            url: input.url?.trim() || null,
            status: input.status ?? "pending",
            createdAt: now,
          })),
        };
      }
      throw new Error(`Erro ao salvar reservas: ${error.message}`);
    }

    return {
      persisted: true,
      reservations: (data ?? []).map((row) =>
        mapReservation(row as ReservationRow)
      ),
    };
  }

  async updateReservation(
    userId: string,
    reservationId: string,
    input: UpdateReservationInput
  ): Promise<{ reservation: TripReservation | null; persisted: boolean }> {
    const { data, error } = await this.supabase
      .from("trip_reservations")
      .update({
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || null,
        url: input.url?.trim() || null,
      })
      .eq("id", reservationId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { reservation: null, persisted: false };
      }
      throw new Error(`Erro ao editar reserva: ${error.message}`);
    }

    return {
      reservation: data ? mapReservation(data as ReservationRow) : null,
      persisted: true,
    };
  }

  async updateReservationStatus(
    userId: string,
    reservationId: string,
    status: ReservationStatus
  ): Promise<{ persisted: boolean }> {
    const { error } = await this.supabase
      .from("trip_reservations")
      .update({ status })
      .eq("id", reservationId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { persisted: false };
      }
      throw new Error(`Erro ao atualizar status da reserva: ${error.message}`);
    }

    return { persisted: true };
  }

  async removeReservation(
    userId: string,
    reservationId: string
  ): Promise<{ persisted: boolean }> {
    const { error } = await this.supabase
      .from("trip_reservations")
      .delete()
      .eq("id", reservationId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { persisted: false };
      }
      throw new Error(`Erro ao remover reserva: ${error.message}`);
    }

    return { persisted: true };
  }

  async markNoticesRead(
    userId: string,
    tripId: string,
    readAtIso: string
  ): Promise<{ persisted: boolean }> {
    const { error } = await this.supabase
      .from("trips")
      .update({ essentials_notices_read_at: readAtIso })
      .eq("id", tripId)
      .eq("user_id", userId);

    if (error) {
      if (isMissingTableOrColumnError(error)) {
        return { persisted: false };
      }
      throw new Error(
        `Erro ao marcar avisos como lidos: ${error.message}`
      );
    }

    return { persisted: true };
  }
}
