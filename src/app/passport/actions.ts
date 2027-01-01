"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatActionError } from "@/application/format-action-error";
import {
  addManualVisitedPlace,
  addManualVisitedPlacesBatch,
  removeManualVisitedPlace,
  updateManualVisitedPlace,
} from "@/application/passport-schemas";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabasePassportRepository } from "@/infrastructure/supabase/passport-repository";

export interface PassportActionResult {
  ok: boolean;
  error: string | null;
}

async function requireAuthenticatedPassportRepo() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return {
    userId: user.id,
    repo: new SupabasePassportRepository(supabase),
  };
}

export async function addVisitedPlaceAction(
  _prevState: PassportActionResult,
  formData: FormData
): Promise<PassportActionResult> {
  const { userId, repo } = await requireAuthenticatedPassportRepo();

  try {
    await addManualVisitedPlace(repo, userId, {
      country: formData.get("country") ?? "",
      countryCode: formData.get("countryCode") ?? "",
      city: formData.get("city") ?? "",
      visitedMonth: formData.get("visitedMonth"),
      visitedYear: formData.get("visitedYear"),
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/passport");
  return { ok: true, error: null };
}

export async function addVisitedPlacesBatchAction(
  _prevState: PassportActionResult,
  formData: FormData
): Promise<PassportActionResult> {
  const { userId, repo } = await requireAuthenticatedPassportRepo();

  const batchCities = formData
    .getAll("cities")
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
  const typedCity = String(formData.get("city") ?? "").trim();
  const cities = typedCity ? [...batchCities, typedCity] : batchCities;

  try {
    await addManualVisitedPlacesBatch(repo, userId, {
      country: formData.get("country") ?? "",
      countryCode: formData.get("countryCode") ?? "",
      cities,
      visitedMonth: formData.get("visitedMonth"),
      visitedYear: formData.get("visitedYear"),
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/passport");
  return { ok: true, error: null };
}

export async function updateVisitedPlaceAction(
  _prevState: PassportActionResult,
  formData: FormData
): Promise<PassportActionResult> {
  const { userId, repo } = await requireAuthenticatedPassportRepo();

  try {
    await updateManualVisitedPlace(repo, userId, {
      placeId: formData.get("placeId") ?? "",
      city: formData.get("city") ?? "",
      visitedMonth: formData.get("visitedMonth"),
      visitedYear: formData.get("visitedYear"),
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/passport");
  return { ok: true, error: null };
}

export async function deleteVisitedPlaceAction(placeId: string): Promise<void> {
  const { userId, repo } = await requireAuthenticatedPassportRepo();
  await removeManualVisitedPlace(repo, userId, placeId);
  revalidatePath("/passport");
}
