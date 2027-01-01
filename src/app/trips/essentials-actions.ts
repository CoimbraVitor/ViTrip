"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  copyPackingFromTripSchema,
  createPackingItemSchema,
  createReservationSchema,
  deletePackingItemSchema,
  deleteReservationSchema,
  listOtherPackingTripsSchema,
  markNoticesReadSchema,
  seedPackingItemsSchema,
  seedReservationsSchema,
  togglePackingItemSchema,
  updatePackingItemSchema,
  updateReservationSchema,
  updateReservationStatusSchema,
} from "@/application/essentials-schemas";
import { formatActionError } from "@/application/format-action-error";
import type {
  PackingCategory,
  PackingItem,
  PackingSourceTripSummary,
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

export async function updatePackingItemAction(input: {
  tripId: string;
  itemId: string;
  label: string;
  category: PackingCategory;
}): Promise<{
  ok: boolean;
  item: PackingItem | null;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = updatePackingItemSchema.parse(input);
    const { item, persisted } = await repo.updatePackingItem(
      userId,
      parsed.itemId,
      {
        label: parsed.label,
        category: parsed.category,
      }
    );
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

export async function listOtherPackingTripsAction(input: {
  tripId: string;
}): Promise<{
  ok: boolean;
  trips: PackingSourceTripSummary[];
  persistenceAvailable: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = listOtherPackingTripsSchema.parse(input);
    const { trips, persistenceAvailable } =
      await repo.listOtherTripsWithPackingLists(userId, parsed.tripId);
    return { ok: true, trips, persistenceAvailable, error: null };
  } catch (err) {
    return {
      ok: false,
      trips: [],
      persistenceAvailable: false,
      error: formatActionError(err),
    };
  }
}

export async function copyPackingFromTripAction(input: {
  targetTripId: string;
  sourceTripId: string;
}): Promise<{
  ok: boolean;
  items: PackingItem[];
  addedCount: number;
  skippedCount: number;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = copyPackingFromTripSchema.parse(input);
    const result = await repo.copyPackingItemsFromTrip(
      userId,
      parsed.sourceTripId,
      parsed.targetTripId
    );
    if (result.persisted) revalidatePath(`/trips/${parsed.targetTripId}`);
    return { ok: true, ...result, error: null };
  } catch (err) {
    return {
      ok: false,
      items: [],
      addedCount: 0,
      skippedCount: 0,
      persisted: false,
      error: formatActionError(err),
    };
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

export async function updateReservationAction(input: {
  tripId: string;
  reservationId: string;
  title: string;
  subtitle?: string | null;
  url?: string | null;
}): Promise<{
  ok: boolean;
  reservation: TripReservation | null;
  persisted: boolean;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedEssentialsRepo();
  try {
    const parsed = updateReservationSchema.parse(input);
    const { reservation, persisted } = await repo.updateReservation(
      userId,
      parsed.reservationId,
      {
        title: parsed.title,
        subtitle: parsed.subtitle,
        url: parsed.url,
      }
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
