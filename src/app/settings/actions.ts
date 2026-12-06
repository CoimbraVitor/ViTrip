"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { byokKeySchema } from "@/application/phase3-schemas";
import { encryptSecret, maskApiKeyLast4 } from "@/infrastructure/security/crypto";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export interface SettingsActionState {
  ok: boolean;
  error: string | null;
  message: string | null;
}

export async function saveByokKeyAction(
  _prevState: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const { apiKey } = byokKeySchema.parse({
      apiKey: formData.get("apiKey"),
    });

    const masterKey = process.env.APP_ENCRYPTION_KEY?.trim() ?? "";
    const encrypted = encryptSecret(apiKey, masterKey);
    const last4 = maskApiKeyLast4(apiKey);

    const repo = new SupabaseUserSettingsRepository(supabase);
    await repo.saveEncryptedKey(user.id, encrypted, last4);
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? "Chave inválida.",
        message: null,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao salvar chave BYOK.",
      message: null,
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    error: null,
    message: "Sua chave do Google AI Studio foi criptografada e salva com segurança.",
  };
}

export async function clearByokKeyAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const repo = new SupabaseUserSettingsRepository(supabase);
  await repo.clearEncryptedKey(user.id);
  revalidatePath("/settings");
}
