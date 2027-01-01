import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AI_PROVIDER_CATALOG,
  isAiProviderId,
  type AiProviderId,
  type AiProviderPriority,
  type StoredAiProviderConfig,
  type UserSettingsRepositoryPort,
} from "@/domain/ai";

interface UserAiProviderRow {
  id: string;
  provider: string;
  model: string;
  encrypted_api_key: string;
  key_last4: string;
  priority: number | null;
  enabled: boolean;
  updated_at?: string;
}

function isMissingTableError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|Could not find the table|schema cache/i.test(
      error.message ?? ""
    )
  );
}

function normalizePriority(raw: number | null | undefined): AiProviderPriority {
  if (raw === 1 || raw === 2) return raw;
  return null;
}

export class SupabaseUserSettingsRepository
  implements UserSettingsRepositoryPort
{
  constructor(private readonly supabase: SupabaseClient) {}

  async getEncryptedKey(
    userId: string
  ): Promise<{ encryptedKey: string | null; keyLast4: string | null }> {
    const { data, error } = await this.supabase
      .from("user_settings")
      .select("encrypted_gemini_key, key_last4")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao ler configurações de IA: ${error.message}`);
    }

    return {
      encryptedKey: data?.encrypted_gemini_key ?? null,
      keyLast4: data?.key_last4 ?? null,
    };
  }

  async saveEncryptedKey(
    userId: string,
    encryptedKey: string,
    keyLast4: string
  ): Promise<void> {
    const { error } = await this.supabase.from("user_settings").upsert(
      {
        user_id: userId,
        encrypted_gemini_key: encryptedKey,
        key_last4: keyLast4,
      },
      { onConflict: "user_id" }
    );

    if (error) {
      throw new Error(`Erro ao salvar chave BYOK: ${error.message}`);
    }
  }

  async clearEncryptedKey(userId: string): Promise<void> {
    const { error } = await this.supabase
      .from("user_settings")
      .update({
        encrypted_gemini_key: null,
        key_last4: null,
      })
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Erro ao remover chave BYOK: ${error.message}`);
    }
  }

  async listAiProviders(userId: string): Promise<{
    providers: StoredAiProviderConfig[];
    tableAvailable: boolean;
  }> {
    const { data, error } = await this.supabase
      .from("user_ai_providers")
      .select(
        "id, provider, model, encrypted_api_key, key_last4, priority, enabled, updated_at"
      )
      .eq("user_id", userId)
      .order("priority", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return { providers: [], tableAvailable: false };
      }
      throw new Error(
        `Erro ao listar provedores de IA salvos: ${error.message}`
      );
    }

    const providers: StoredAiProviderConfig[] = [];
    for (const row of (data ?? []) as UserAiProviderRow[]) {
      if (!isAiProviderId(row.provider)) continue;
      providers.push({
        id: row.id,
        provider: row.provider,
        model: row.model || AI_PROVIDER_CATALOG[row.provider].defaultModel,
        encryptedApiKey: row.encrypted_api_key,
        keyLast4: row.key_last4,
        priority: normalizePriority(row.priority),
        enabled: Boolean(row.enabled),
        updatedAt: row.updated_at,
      });
    }

    return { providers, tableAvailable: true };
  }

  async upsertAiProvider(
    userId: string,
    input: {
      provider: AiProviderId;
      model: string;
      encryptedApiKey?: string;
      keyLast4?: string;
      priority: AiProviderPriority;
      enabled: boolean;
    }
  ): Promise<void> {
    if (input.priority === 1 || input.priority === 2) {
      const { error: clearPriorityErr } = await this.supabase
        .from("user_ai_providers")
        .update({ priority: null })
        .eq("user_id", userId)
        .eq("priority", input.priority)
        .neq("provider", input.provider);

      if (clearPriorityErr && isMissingTableError(clearPriorityErr)) {
        if (
          input.provider === "gemini" &&
          input.encryptedApiKey &&
          input.keyLast4
        ) {
          await this.saveEncryptedKey(
            userId,
            input.encryptedApiKey,
            input.keyLast4
          );
          return;
        }
        throw new Error(
          "A tabela de múltiplos provedores de IA ainda não foi aplicada no banco de dados. Enquanto isso, salve sua chave no Google Gemini."
        );
      }
    }

    let writeError: { code?: string; message?: string } | null = null;

    if (input.encryptedApiKey && input.keyLast4) {
      const { error } = await this.supabase.from("user_ai_providers").upsert(
        {
          user_id: userId,
          provider: input.provider,
          model: input.model,
          encrypted_api_key: input.encryptedApiKey,
          key_last4: input.keyLast4,
          priority: input.priority,
          enabled: input.enabled,
        },
        { onConflict: "user_id,provider" }
      );
      writeError = error;
    } else {
      // Check if this is a legacy Gemini key being updated without re-entering the key
      const { data: existing, error: fetchErr } = await this.supabase
        .from("user_ai_providers")
        .select("id")
        .eq("user_id", userId)
        .eq("provider", input.provider)
        .maybeSingle();

      if (fetchErr && isMissingTableError(fetchErr)) {
        writeError = fetchErr;
      } else if (!existing && input.provider === "gemini") {
        const legacy = await this.getEncryptedKey(userId);
        if (legacy.encryptedKey && legacy.keyLast4) {
          const { error } = await this.supabase
            .from("user_ai_providers")
            .upsert(
              {
                user_id: userId,
                provider: "gemini",
                model: input.model,
                encrypted_api_key: legacy.encryptedKey,
                key_last4: legacy.keyLast4,
                priority: input.priority,
                enabled: input.enabled,
              },
              { onConflict: "user_id,provider" }
            );
          writeError = error;
        } else {
          throw new Error("Informe a chave de API para salvar este provedor.");
        }
      } else if (!existing) {
        throw new Error("Informe a chave de API para salvar este provedor.");
      } else {
        const { error } = await this.supabase
          .from("user_ai_providers")
          .update({
            model: input.model,
            priority: input.priority,
            enabled: input.enabled,
          })
          .eq("user_id", userId)
          .eq("provider", input.provider);
        writeError = error;
      }
    }

    if (writeError) {
      if (isMissingTableError(writeError)) {
        if (
          input.provider === "gemini" &&
          input.encryptedApiKey &&
          input.keyLast4
        ) {
          await this.saveEncryptedKey(
            userId,
            input.encryptedApiKey,
            input.keyLast4
          );
          return;
        }
        throw new Error(
          "A tabela de múltiplos provedores de IA ainda não foi aplicada no banco de dados. Enquanto isso, salve sua chave no Google Gemini."
        );
      }
      throw new Error(
        `Erro ao salvar configuração de IA: ${writeError.message}`
      );
    }

    // Keep legacy user_settings table synchronized when saving a Gemini key
    if (
      input.provider === "gemini" &&
      input.encryptedApiKey &&
      input.keyLast4
    ) {
      await this.saveEncryptedKey(userId, input.encryptedApiKey, input.keyLast4);
    }
  }

  async deleteAiProvider(
    userId: string,
    provider: AiProviderId
  ): Promise<void> {
    const { error } = await this.supabase
      .from("user_ai_providers")
      .delete()
      .eq("user_id", userId)
      .eq("provider", provider);

    if (error && !isMissingTableError(error)) {
      throw new Error(`Erro ao remover provedor de IA: ${error.message}`);
    }

    if (provider === "gemini") {
      await this.clearEncryptedKey(userId);
    }
  }

  async swapAiProviderPriorities(userId: string): Promise<void> {
    const { providers, tableAvailable } = await this.listAiProviders(userId);
    if (!tableAvailable) return;

    let primary = providers.find((p) => p.priority === 1) ?? null;
    let reserve = providers.find((p) => p.priority === 2) ?? null;

    // Migrate legacy Gemini key automatically if it is acting as implicit primary
    if (!primary && !providers.some((p) => p.provider === "gemini")) {
      const legacy = await this.getEncryptedKey(userId);
      if (legacy.encryptedKey && legacy.keyLast4) {
        await this.supabase.from("user_ai_providers").upsert(
          {
            user_id: userId,
            provider: "gemini",
            model: AI_PROVIDER_CATALOG.gemini.defaultModel,
            encrypted_api_key: legacy.encryptedKey,
            key_last4: legacy.keyLast4,
            priority: 1,
            enabled: true,
          },
          { onConflict: "user_id,provider" }
        );
        primary = {
          provider: "gemini",
          model: AI_PROVIDER_CATALOG.gemini.defaultModel,
          encryptedApiKey: legacy.encryptedKey,
          keyLast4: legacy.keyLast4,
          priority: 1,
          enabled: true,
        };
      }
    }

    if (!primary && providers.length >= 2) {
      primary = providers[0];
    }
    if (!reserve) {
      reserve = providers.find((p) => p.provider !== primary?.provider) ?? null;
    }
    if (!primary || !reserve) return;

    const reserveWasEnabled = reserve.enabled;

    const { error: e1 } = await this.supabase
      .from("user_ai_providers")
      .update({ priority: 2, enabled: reserveWasEnabled })
      .eq("user_id", userId)
      .eq("provider", primary.provider);

    if (e1) {
      throw new Error(`Erro ao inverter provedores de IA: ${e1.message}`);
    }

    const { error: e2 } = await this.supabase
      .from("user_ai_providers")
      .update({ priority: 1, enabled: true })
      .eq("user_id", userId)
      .eq("provider", reserve.provider);

    if (e2) {
      throw new Error(`Erro ao inverter provedores de IA: ${e2.message}`);
    }
  }

  async setFallbackEnabled(userId: string, enabled: boolean): Promise<void> {
    const { error } = await this.supabase
      .from("user_ai_providers")
      .update({ enabled })
      .eq("user_id", userId)
      .eq("priority", 2);

    if (error && !isMissingTableError(error)) {
      throw new Error(
        `Erro ao atualizar reserva automática de IA: ${error.message}`
      );
    }
  }
}
