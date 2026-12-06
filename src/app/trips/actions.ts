"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatActionError } from "@/application/format-action-error";
import {
  addTripFlight,
  addTripHotelOption,
  chooseTripHotelOption,
  createUserTrip,
  deleteTripFlight,
  deleteTripHotelOption,
  deleteUserTrip,
  updateUserTripWallet,
} from "@/application/trip-use-cases";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";

export interface ActionResult {
  ok: boolean;
  error: string | null;
}

async function requireAuthenticatedRepo() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return {
    userId: user.id,
    repo: new SupabaseTripRepository(supabase),
  };
}

export async function createTripAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  let createdId: string | null = null;

  try {
    const trip = await createUserTrip(repo, userId, {
      title: formData.get("title"),
      destination: formData.get("destination"),
      country: formData.get("country") ?? "",
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      status: formData.get("status") ?? "planning",
      insuranceProvider: formData.get("insuranceProvider") ?? "",
      insurancePolicyNumber: formData.get("insurancePolicyNumber") ?? "",
      insurancePhone: formData.get("insurancePhone") ?? "",
      agencyName: formData.get("agencyName") ?? "",
      agencyContact: formData.get("agencyContact") ?? "",
      agencyPhone: formData.get("agencyPhone") ?? "",
      notes: formData.get("notes") ?? "",
    });
    createdId = trip.id;
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  redirect(`/trips/${createdId}`);
}

export async function createTripWithIdAction(formData: FormData): Promise<{
  ok: boolean;
  tripId: string | null;
  error: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedRepo();

  try {
    const trip = await createUserTrip(repo, userId, {
      title: formData.get("title"),
      destination: formData.get("destination"),
      country: formData.get("country") ?? "",
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      status: formData.get("status") ?? "planning",
      insuranceProvider: formData.get("insuranceProvider") ?? "",
      insurancePolicyNumber: formData.get("insurancePolicyNumber") ?? "",
      insurancePhone: formData.get("insurancePhone") ?? "",
      agencyName: formData.get("agencyName") ?? "",
      agencyContact: formData.get("agencyContact") ?? "",
      agencyPhone: formData.get("agencyPhone") ?? "",
      notes: formData.get("notes") ?? "",
    });
    revalidatePath("/trips");
    return { ok: true, tripId: trip.id, error: null };
  } catch (err) {
    return { ok: false, tripId: null, error: formatActionError(err) };
  }
}

export async function updateTripWalletAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();

  try {
    await updateUserTripWallet(repo, userId, tripId, {
      title: formData.get("title"),
      destination: formData.get("destination"),
      country: formData.get("country") ?? "",
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      status: formData.get("status") ?? "planning",
      insuranceProvider: formData.get("insuranceProvider") ?? "",
      insurancePolicyNumber: formData.get("insurancePolicyNumber") ?? "",
      insurancePhone: formData.get("insurancePhone") ?? "",
      agencyName: formData.get("agencyName") ?? "",
      agencyContact: formData.get("agencyContact") ?? "",
      agencyPhone: formData.get("agencyPhone") ?? "",
      notes: formData.get("notes") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteTripAction(tripId: string): Promise<void> {
  const { userId, repo } = await requireAuthenticatedRepo();
  await deleteUserTrip(repo, userId, tripId);
  revalidatePath("/trips");
  redirect("/trips");
}

export async function addHotelOptionAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  const rawPrice = String(formData.get("priceTotal") ?? "").trim();
  const rawLat = String(formData.get("latitude") ?? "").trim();
  const rawLng = String(formData.get("longitude") ?? "").trim();

  try {
    await addTripHotelOption(repo, userId, {
      tripId,
      optionLabel: formData.get("optionLabel"),
      hotelName: formData.get("hotelName"),
      address: formData.get("address") ?? "",
      latitude: rawLat === "" ? null : Number(rawLat),
      longitude: rawLng === "" ? null : Number(rawLng),
      checkIn: formData.get("checkIn") ?? "",
      checkOut: formData.get("checkOut") ?? "",
      priceTotal: rawPrice === "" ? null : Number(rawPrice),
      currency: formData.get("currency") || "BRL",
      mealPlan: formData.get("mealPlan") ?? "",
      notes: formData.get("notes") ?? "",
      isSelected: formData.get("isSelected") === "on",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function selectHotelOptionAction(
  tripId: string,
  optionId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await chooseTripHotelOption(repo, userId, tripId, optionId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteHotelOptionAction(
  tripId: string,
  optionId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await deleteTripHotelOption(repo, userId, optionId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function addFlightAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await addTripFlight(repo, userId, {
      tripId,
      direction: formData.get("direction") ?? "outbound",
      airline: formData.get("airline"),
      flightNumber: formData.get("flightNumber"),
      departureAirport: formData.get("departureAirport"),
      arrivalAirport: formData.get("arrivalAirport"),
      departureAt: formData.get("departureAt") ?? "",
      arrivalAt: formData.get("arrivalAt") ?? "",
      baggageAllowance: formData.get("baggageAllowance") ?? "",
      bookingReference: formData.get("bookingReference") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteFlightAction(
  tripId: string,
  flightId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await deleteTripFlight(repo, userId, flightId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}
