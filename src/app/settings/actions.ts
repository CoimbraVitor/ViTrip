"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z, ZodError } from "zod";
import {
  AI_PROVIDER_CATALOG,
  type AiProviderId,
  type AiProviderPriority,
} from "@/domain/ai";
import { byokKeySchema } from "@/application/phase3-schemas";
import { encryptSecret, maskApiKeyLast4 } from "@/infrastructure/security/crypto";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export interface SettingsActionState {
  ok: boolean;
  error: string | null;
  message: string | null;
}

const aiProviderIdSchema = z.enum([
  "gemini",
  "openai",
  "anthropic",
  "groq",
  "openrouter",
]);

const saveProviderSchema = z.object({
  provider: aiProviderIdSchema,
  model: z
    .string()
    .trim()
    .min(2, "Selecione um modelo válido.")
    .max(120, "Nome de modelo muito longo."),
  apiKey: z.string().trim().max(300).optional().default(""),
  priority: z.enum(["1", "2", "none"]).default("none"),
});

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
    await repo.upsertAiProvider(user.id, {
      provider: "gemini",
      model: AI_PROVIDER_CATALOG.gemini.defaultModel,
      encryptedApiKey: encrypted,
      keyLast4: last4,
      priority: 1,
      enabled: true,
    });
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
      error: err instanceof Error ? err.message : "Erro ao salvar chave de IA.",
      message: null,
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    error: null,
    message: "Sua chave do Google Gemini foi criptografada e salva.",
  };
}

export async function clearByokKeyAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const repo = new SupabaseUserSettingsRepository(supabase);
  await repo.deleteAiProvider(user.id, "gemini");
  revalidatePath("/settings");
}

export async function saveAiProviderAction(
  input: {
    provider: AiProviderId;
    model: string;
    apiKey?: string;
    priority: "1" | "2" | "none";
  }
): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const parsed = saveProviderSchema.parse(input);
    const catalog = AI_PROVIDER_CATALOG[parsed.provider];

    if (parsed.apiKey && parsed.apiKey.length < 12) {
      return {
        ok: false,
        error: `A chave de ${catalog.name} parece curta demais. Copie a chave completa.`,
        message: null,
      };
    }

    const priority: AiProviderPriority =
      parsed.priority === "1" ? 1 : parsed.priority === "2" ? 2 : null;

    let encryptedApiKey: string | undefined;
    let keyLast4: string | undefined;

    if (parsed.apiKey) {
      const masterKey = process.env.APP_ENCRYPTION_KEY?.trim() ?? "";
      encryptedApiKey = encryptSecret(parsed.apiKey, masterKey);
      keyLast4 = maskApiKeyLast4(parsed.apiKey);
    }

    const repo = new SupabaseUserSettingsRepository(supabase);
    await repo.upsertAiProvider(user.id, {
      provider: parsed.provider,
      model: parsed.model,
      encryptedApiKey,
      keyLast4,
      priority,
      enabled: true,
    });

    revalidatePath("/settings");
    return {
      ok: true,
      error: null,
      message: parsed.apiKey
        ? `Chave de ${catalog.name} criptografada e salva.`
        : `Preferências de ${catalog.name} atualizadas.`,
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? "Dados do provedor inválidos.",
        message: null,
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Erro ao salvar configuração do provedor.",
      message: null,
    };
  }
}

export async function deleteAiProviderAction(
  provider: AiProviderId
): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const validProvider = aiProviderIdSchema.parse(provider);
    const repo = new SupabaseUserSettingsRepository(supabase);
    await repo.deleteAiProvider(user.id, validProvider);
    revalidatePath("/settings");
    return {
      ok: true,
      error: null,
      message: `Chave de ${AI_PROVIDER_CATALOG[validProvider].name} removida.`,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Erro ao remover provedor de IA.",
      message: null,
    };
  }
}

export async function swapAiPrioritiesAction(): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const repo = new SupabaseUserSettingsRepository(supabase);
    await repo.swapAiProviderPriorities(user.id);
    revalidatePath("/settings");
    return {
      ok: true,
      error: null,
      message: "Ordem entre provedor principal e reserva invertida.",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Não foi possível inverter os provedores agora.",
      message: null,
    };
  }
}

export async function toggleFallbackAction(
  enabled: boolean
): Promise<SettingsActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  try {
    const validEnabled = z.boolean().parse(enabled);
    const repo = new SupabaseUserSettingsRepository(supabase);
    await repo.setFallbackEnabled(user.id, validEnabled);
    revalidatePath("/settings");
    return {
      ok: true,
      error: null,
      message: validEnabled
        ? "Reserva automática ativada."
        : "Reserva automática pausada.",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Não foi possível atualizar a reserva automática.",
      message: null,
    };
  }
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
