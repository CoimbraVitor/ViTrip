"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import {
  createTravelerProfile,
  deleteTravelerProfile,
  updateTravelerProfile,
} from "@/application/phase2-use-cases";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTravelerRepository } from "@/infrastructure/supabase/traveler-repository";

export interface TravelerActionResult {
  ok: boolean;
  error: string | null;
}

async function requireTravelerRepo() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  return {
    userId: user.id,
    repo: new SupabaseTravelerRepository(supabase),
  };
}

function formatError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? "Dados inválidos.";
  }
  return err instanceof Error ? err.message : "Erro inesperado.";
}

export async function createTravelerAction(
  _prevState: TravelerActionResult,
  formData: FormData
): Promise<TravelerActionResult> {
  const { userId, repo } = await requireTravelerRepo();
  try {
    await createTravelerProfile(repo, userId, {
      name: formData.get("name"),
      age: formData.get("age"),
      professionInterests: formData.get("professionInterests") ?? "",
      mobilityLevel: formData.get("mobilityLevel") ?? "moderate",
      mobilityNotes: formData.get("mobilityNotes") ?? "",
      dietaryPreferences: formData.get("dietaryPreferences") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }

  revalidatePath("/travelers");
  return { ok: true, error: null };
}

export async function updateTravelerAction(
  travelerId: string,
  _prevState: TravelerActionResult,
  formData: FormData
): Promise<TravelerActionResult> {
  const { userId, repo } = await requireTravelerRepo();
  try {
    await updateTravelerProfile(repo, userId, travelerId, {
      name: formData.get("name"),
      age: formData.get("age"),
      professionInterests: formData.get("professionInterests") ?? "",
      mobilityLevel: formData.get("mobilityLevel") ?? "moderate",
      mobilityNotes: formData.get("mobilityNotes") ?? "",
      dietaryPreferences: formData.get("dietaryPreferences") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }

  revalidatePath("/travelers");
  return { ok: true, error: null };
}

export async function deleteTravelerAction(
  travelerId: string
): Promise<TravelerActionResult> {
  const { userId, repo } = await requireTravelerRepo();
  try {
    await deleteTravelerProfile(repo, userId, travelerId);
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }

  revalidatePath("/travelers");
  return { ok: true, error: null };
}
