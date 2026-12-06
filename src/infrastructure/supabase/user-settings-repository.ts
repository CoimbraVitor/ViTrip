import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserSettingsRepositoryPort } from "@/domain/ai";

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
}
