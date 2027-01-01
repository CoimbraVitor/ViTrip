"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createPackingItemSchema,
  createReservationSchema,
  deletePackingItemSchema,
  deleteReservationSchema,
  markNoticesReadSchema,
  seedPackingItemsSchema,
  seedReservationsSchema,
  togglePackingItemSchema,
  updateReservationStatusSchema,
} from "@/application/essentials-schemas";
import { formatActionError } from "@/application/format-action-error";
import type {
  PackingCategory,
  PackingItem,
  ReservationStatus,
  TripReservation,
} from "@/domain/essentials";
import { SupabaseEssentialsRepository } from "@/infrastructure/supabase/essentials-repository";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

async function requireAuthenticatedEssentialsRepo() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return {
    userId: user.id,
    repo: new SupabaseEssentialsRepository(supabase),
  };
}

export async function createPackingItemAction(input: {
  tripId: string;
  label: string;
  category: PackingCategory;
  packed?: boolean;
}): Promise<{
  ok: boolean;
  item: PackingItem | null;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = createPackingItemSchema.parse(input);
    const { item, persisted } = await repo.createPackingItem(userId, parsed);
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, item, persisted, error: null };
  } catch (err) {
    return {
      ok: false,
      item: null,
      persisted: false,
      error: formatActionError(err),
    };
  }
}

export async function seedPackingItemsAction(input: {
  tripId: string;
  items: Array<{ label: string; category: PackingCategory; packed?: boolean }>;
}): Promise<{
  ok: boolean;
  items: PackingItem[];
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = seedPackingItemsSchema.parse(input);
    const { items, persisted } = await repo.createPackingItemsBatch(
      userId,
      parsed.items.map((it) => ({
        tripId: parsed.tripId,
        label: it.label,
        category: it.category,
        packed: it.packed,
      }))
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, items, persisted, error: null };
  } catch (err) {
    return {
      ok: false,
      items: [],
      persisted: false,
      error: formatActionError(err),
    };
  }
}

export async function togglePackingItemAction(input: {
  tripId: string;
  itemId: string;
  packed: boolean;
}): Promise<{ ok: boolean; persisted: boolean; error: string | null }> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = togglePackingItemSchema.parse(input);
    const { persisted } = await repo.togglePackingItem(
      userId,
      parsed.itemId,
      parsed.packed
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, persisted, error: null };
  } catch (err) {
    return { ok: false, persisted: false, error: formatActionError(err) };
  }
}

export async function deletePackingItemAction(input: {
  tripId: string;
  itemId: string;
}): Promise<{ ok: boolean; persisted: boolean; error: string | null }> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = deletePackingItemSchema.parse(input);
    const { persisted } = await repo.removePackingItem(userId, parsed.itemId);
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, persisted, error: null };
  } catch (err) {
    return { ok: false, persisted: false, error: formatActionError(err) };
  }
}

export async function createReservationAction(input: {
  tripId: string;
  title: string;
  subtitle?: string | null;
  url?: string | null;
  status?: ReservationStatus;
}): Promise<{
  ok: boolean;
  reservation: TripReservation | null;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = createReservationSchema.parse(input);
    const { reservation, persisted } = await repo.createReservation(
      userId,
      parsed
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, reservation, persisted, error: null };
  } catch (err) {
    return {
      ok: false,
      reservation: null,
      persisted: false,
      error: formatActionError(err),
    };
  }
}

export async function seedReservationsAction(input: {
  tripId: string;
  items: Array<{
    title: string;
    subtitle?: string | null;
    url?: string | null;
    status?: ReservationStatus;
  }>;
}): Promise<{
  ok: boolean;
  reservations: TripReservation[];
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = seedReservationsSchema.parse(input);
    const { reservations, persisted } = await repo.createReservationsBatch(
      userId,
      parsed.items.map((it) => ({
        tripId: parsed.tripId,
        title: it.title,
        subtitle: it.subtitle ?? null,
        url: it.url ?? null,
        status: it.status ?? "pending",
      }))
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, reservations, persisted, error: null };
  } catch (err) {
    return {
      ok: false,
      reservations: [],
      persisted: false,
      error: formatActionError(err),
    };
  }
}

export async function updateReservationStatusAction(input: {
  tripId: string;
  reservationId: string;
  status: ReservationStatus;
}): Promise<{ ok: boolean; persisted: boolean; error: string | null }> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = updateReservationStatusSchema.parse(input);
    const { persisted } = await repo.updateReservationStatus(
      userId,
      parsed.reservationId,
      parsed.status
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, persisted, error: null };
  } catch (err) {
    return { ok: false, persisted: false, error: formatActionError(err) };
  }
}

export async function deleteReservationAction(input: {
  tripId: string;
  reservationId: string;
}): Promise<{ ok: boolean; persisted: boolean; error: string | null }> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = deleteReservationSchema.parse(input);
    const { persisted } = await repo.removeReservation(
      userId,
      parsed.reservationId
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, persisted, error: null };
  } catch (err) {
    return { ok: false, persisted: false, error: formatActionError(err) };
  }
}

export async function markEssentialsNoticesReadAction(input: {
  tripId: string;
}): Promise<{
  ok: boolean;
  readAt: string | null;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = markNoticesReadSchema.parse(input);
    const readAt = new Date().toISOString();
    const { persisted } = await repo.markNoticesRead(
      userId,
      parsed.tripId,
      readAt
    );
    if (persisted) revalidatePath(`/trips/${parsed.tripId}`);
    return { ok: true, readAt, persisted, error: null };
  } catch (err) {
    return {
      ok: false,
      readAt: null,
      persisted: false,
      error: formatActionError(err),
    };
  }
}
