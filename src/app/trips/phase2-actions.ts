"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatActionError } from "@/application/format-action-error";
import {
  addAttractionDining,
  addDayAttraction,
  addItineraryDay,
  deleteAttractionDining,
  deleteDayAttraction,
  deleteItineraryDay,
  linkTravelerToTrip,
  moveDayAttraction,
  setDayAttractionVisited,
  unlinkTravelerFromTrip,
  updateDayAttraction,
} from "@/application/phase2-use-cases";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseItineraryRepository } from "@/infrastructure/supabase/itinerary-repository";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";

export interface Phase2ActionResult {
  ok: boolean;
  error: string | null;
}

async function requireAuthRepos() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return {
    userId: user.id,
    travelerRepo: new SupabaseTravelerRepository(supabase),
    itineraryRepo: new SupabaseItineraryRepository(supabase),
  };
}

export async function linkTravelerToTripAction(
  tripId: string,
  travelerId: string
): Promise<Phase2ActionResult> {
  const { userId, travelerRepo } = await requireAuthRepos();
  try {
    await linkTravelerToTrip(travelerRepo, userId, tripId, travelerId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function unlinkTravelerFromTripAction(
  tripId: string,
  travelerId: string
): Promise<Phase2ActionResult> {
  const { userId, travelerRepo } = await requireAuthRepos();
  try {
    await unlinkTravelerFromTrip(travelerRepo, userId, tripId, travelerId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function addItineraryDayAction(
  tripId: string,
  _prev: Phase2ActionResult,
  formData: FormData
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await addItineraryDay(itineraryRepo, userId, {
      tripId,
      dayNumber: formData.get("dayNumber"),
      date: formData.get("date") ?? "",
      title: formData.get("title"),
      summary: formData.get("summary") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteItineraryDayAction(
  tripId: string,
  dayId: string
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await deleteItineraryDay(itineraryRepo, userId, dayId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function addAttractionAction(
  tripId: string,
  itineraryDayId: string,
  _prev: Phase2ActionResult,
  formData: FormData
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await addDayAttraction(itineraryRepo, userId, {
      tripId,
      itineraryDayId,
      orderIndex: formData.get("orderIndex") || 1,
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      bestTimeToVisit: formData.get("bestTimeToVisit") ?? "",
      curiosities: formData.get("curiosities") ?? "",
      physicalEffortWarning: formData.get("physicalEffortWarning") ?? "",
      transportTip: formData.get("transportTip") ?? "",
      visited: false,
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      address: formData.get("address") ?? "",
      source: "manual",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function updateAttractionAction(
  tripId: string,
  attractionId: string,
  _prev: Phase2ActionResult,
  formData: FormData
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await updateDayAttraction(itineraryRepo, userId, attractionId, {
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      bestTimeToVisit: formData.get("bestTimeToVisit") ?? "",
      curiosities: formData.get("curiosities") ?? "",
      physicalEffortWarning: formData.get("physicalEffortWarning") ?? "",
      transportTip: formData.get("transportTip") ?? "",
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      address: formData.get("address") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function toggleAttractionVisitedAction(
  tripId: string,
  attractionId: string,
  visited: boolean
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await setDayAttractionVisited(itineraryRepo, userId, attractionId, visited);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function moveAttractionToDayAction(
  tripId: string,
  attractionId: string,
  targetDayId: string
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await moveDayAttraction(itineraryRepo, userId, attractionId, targetDayId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteAttractionAction(
  tripId: string,
  attractionId: string
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await deleteDayAttraction(itineraryRepo, userId, attractionId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function addDiningAction(
  tripId: string,
  attractionId: string,
  _prev: Phase2ActionResult,
  formData: FormData
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await addAttractionDining(itineraryRepo, userId, {
      tripId,
      attractionId,
      name: formData.get("name"),
      category: formData.get("category"),
      specialty: formData.get("specialty") ?? "",
      priceRange: formData.get("priceRange") || "€€",
      walkingMinutes: formData.get("walkingMinutes") || 5,
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      address: formData.get("address") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteDiningAction(
  tripId: string,
  diningId: string
): Promise<Phase2ActionResult> {
  const { userId, itineraryRepo } = await requireAuthRepos();
  try {
    await deleteAttractionDining(itineraryRepo, userId, diningId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}
