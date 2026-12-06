"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z, ZodError } from "zod";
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

const updatePasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, "A nova senha precisa ter pelo menos 6 caracteres.")
      .max(128, "A senha pode ter no máximo 128 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas digitadas não coincidem.",
    path: ["confirmPassword"],
  });

export async function updatePasswordAction(
  _prevState: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const parsed = updatePasswordSchema.parse({
      password: String(formData.get("password") ?? ""),
      confirmPassword: String(formData.get("confirmPassword") ?? ""),
    });

    const { error } = await supabase.auth.updateUser({
      password: parsed.password,
    });

    if (error) {
      return {
        ok: false,
        error: error.message || "Não foi possível atualizar sua senha agora.",
        message: null,
      };
    }

    return {
      ok: true,
      error: null,
      message: "Senha atualizada com sucesso.",
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? "Verifique os campos de senha.",
        message: null,
      };
    }
    return {
      ok: false,
      error: "Erro inesperado ao atualizar a senha. Tente novamente.",
      message: null,
    };
  }
}
