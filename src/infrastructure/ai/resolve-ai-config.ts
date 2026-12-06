import type {
  AiProviderPort,
  UserAiKeyStatus,
  UserSettingsRepositoryPort,
} from "@/domain/ai";
import { decryptSecret } from "@/infrastructure/security/crypto";
import { GeminiAiAdapter } from "./gemini-ai-adapter";
import { MockAiAdapter } from "./mock-ai-adapter";

export class AiKeyRequiredError extends Error {
  readonly statusCode = 402;
  constructor(message: string) {
    super(message);
    this.name = "AiKeyRequiredError";
  }
}

function isOwnerEligibleForEnvKey(userEmail: string | null | undefined): boolean {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (!envKey) return false;
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) return true;
  return (userEmail?.trim().toLowerCase() ?? "") === ownerEmail;
}

export async function getUserAiKeyStatus(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  userEmail: string | null | undefined
): Promise<UserAiKeyStatus> {
  const { encryptedKey, keyLast4 } = await settingsRepo.getEncryptedKey(userId);
  return {
    hasByokKey: Boolean(encryptedKey),
    keyLast4,
    mockAiActive: process.env.MOCK_AI === "true",
    ownerEnvKeyAvailable: isOwnerEligibleForEnvKey(userEmail),
  };
}

export async function resolveAiProviderForUser(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  userEmail: string | null | undefined
): Promise<AiProviderPort> {
  if (process.env.MOCK_AI === "true") {
    return new MockAiAdapter();
  }

  // 1. Prefer user's own BYOK key (decrypted in memory only)
  const { encryptedKey } = await settingsRepo.getEncryptedKey(userId);
  if (encryptedKey) {
    const masterSecret = process.env.APP_ENCRYPTION_KEY?.trim() ?? "";
    const decrypted = decryptSecret(encryptedKey, masterSecret);
    return new GeminiAiAdapter(decrypted);
  }

  // 2. Owner fallback to server .env.local GEMINI_API_KEY
  if (isOwnerEligibleForEnvKey(userEmail)) {
    const envKey = process.env.GEMINI_API_KEY!.trim();
    return new GeminiAiAdapter(envKey);
  }

  throw new AiKeyRequiredError(
    "Nenhuma chave da Gemini API configurada para sua conta. Acesse Configurações para cadastrar sua própria chave gratuita do Google AI Studio (BYOK)."
  );
}
