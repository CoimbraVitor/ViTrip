import type {
  AiProviderPort,
  UserAiKeyStatus,
  UserSettingsRepositoryPort,
} from "@/domain/ai";
import { decryptSecret } from "@/infrastructure/security/crypto";
import { GeminiAiAdapter } from "./gemini-ai-adapter";
import { MockAiAdapter } from "./mock-ai-adapter";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
] as const;

const RETIRED_GEMINI_MODELS = new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
]);

export type AiRuntimeEnv = Record<string, string | undefined>;

export class AiKeyRequiredError extends Error {
  readonly statusCode = 402;
  readonly code = "missing_key" as const;
  constructor(message: string) {
    super(message);
    this.name = "AiKeyRequiredError";
  }
}

export class AiServerEnvMissingError extends Error {
  readonly statusCode = 503;
  readonly code = "server_env_missing" as const;
  constructor(message: string) {
    super(message);
    this.name = "AiServerEnvMissingError";
  }
}

export class AiByokDecryptError extends Error {
  readonly statusCode = 500;
  readonly code = "byok_decrypt_error" as const;
  constructor(message: string) {
    super(message);
    this.name = "AiByokDecryptError";
  }
}

/**
 * Cleans env values pasted into cloud dashboards (trims whitespace + matching surrounding quotes).
 */
export function cleanEnvValue(raw: string | null | undefined): string {
  if (!raw) return "";
  let value = raw.trim();
  while (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

export function normalizeEmail(email: string | null | undefined): string {
  return cleanEnvValue(email).toLowerCase();
}

export function isMockAiEnabled(env: AiRuntimeEnv = process.env): boolean {
  return cleanEnvValue(env.MOCK_AI).toLowerCase() === "true";
}

export function resolveGeminiModel(env: AiRuntimeEnv = process.env): string {
  const cleaned = cleanEnvValue(env.GEMINI_MODEL).replace(/^models\//i, "");
  if (!cleaned) return DEFAULT_GEMINI_MODEL;
  if (RETIRED_GEMINI_MODELS.has(cleaned.toLowerCase())) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned;
}

export function parseOwnerEmails(env: AiRuntimeEnv = process.env): string[] {
  const raw = cleanEnvValue(env.OWNER_EMAIL);
  if (!raw) return [];
  return raw
    .split(/[,;]+/)
    .map((entry) => normalizeEmail(entry))
    .filter(Boolean);
}

/**
 * Checks if the authenticated user email matches OWNER_EMAIL (case/whitespace/quote safe).
 * When OWNER_EMAIL is not configured, returns true only if fallback-for-all is intended.
 */
export function isOwnerAccountEmail(
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): boolean {
  const owners = parseOwnerEmails(env);
  if (owners.length === 0) return false;
  const normalizedUser = normalizeEmail(userEmail);
  if (!normalizedUser) return false;
  return owners.includes(normalizedUser);
}

export function isOwnerEligibleForEnvKey(
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): boolean {
  const envKey = cleanEnvValue(env.GEMINI_API_KEY);
  if (!envKey) return false;
  const owners = parseOwnerEmails(env);
  if (owners.length === 0) return true;
  const normalizedUser = normalizeEmail(userEmail);
  if (!normalizedUser) return false;
  return owners.includes(normalizedUser);
}

export function resolveOwnerEnvKey(
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): string | null {
  if (!isOwnerEligibleForEnvKey(userEmail, env)) return null;
  return cleanEnvValue(env.GEMINI_API_KEY) || null;
}

export type ResolvedAiKeyDecision =
  | { mode: "mock"; source: "mock"; model: string }
  | {
      mode: "live";
      source: "byok" | "server_env";
      apiKey: string;
      model: string;
      byokFallbackUsed?: boolean;
    };

/**
 * Pure key resolution decision covering MOCK_AI, BYOK, and OWNER_EMAIL server env key.
 */
export function resolveAiKeyDecision(params: {
  userEmail: string | null | undefined;
  encryptedByokKey: string | null;
  env?: AiRuntimeEnv;
}): ResolvedAiKeyDecision {
  const env = params.env ?? process.env;
  const model = resolveGeminiModel(env);

  if (isMockAiEnabled(env)) {
    return { mode: "mock", source: "mock", model };
  }

  const ownerEnvKey = resolveOwnerEnvKey(params.userEmail, env);
  const isOwner = isOwnerAccountEmail(params.userEmail, env);

  // 1. Prefer user's own BYOK key (decrypted in memory only)
  if (params.encryptedByokKey) {
    const masterSecret = cleanEnvValue(env.APP_ENCRYPTION_KEY);
    try {
      const decrypted = cleanEnvValue(
        decryptSecret(params.encryptedByokKey, masterSecret)
      );
      if (decrypted) {
        return {
          mode: "live",
          source: "byok",
          apiKey: decrypted,
          model,
        };
      }
    } catch {
      // If the owner account has a stale/unreadable BYOK key (e.g. APP_ENCRYPTION_KEY changed
      // between local and production), fall back to the server GEMINI_API_KEY instead of blocking.
      if (ownerEnvKey) {
        console.warn(
          "[ViTrip AI] BYOK decryption failed for OWNER_EMAIL account; falling back to server GEMINI_API_KEY."
        );
        return {
          mode: "live",
          source: "server_env",
          apiKey: ownerEnvKey,
          model,
          byokFallbackUsed: true,
        };
      }
      throw new AiByokDecryptError(
        "Não foi possível descriptografar sua chave BYOK salva (verifique APP_ENCRYPTION_KEY no servidor ou salve a chave novamente em Ajustes)."
      );
    }
  }

  // 2. Owner fallback to server GEMINI_API_KEY
  if (ownerEnvKey) {
    return {
      mode: "live",
      source: "server_env",
      apiKey: ownerEnvKey,
      model,
    };
  }

  // 3. Explicit diagnostic when OWNER_EMAIL matched, but GEMINI_API_KEY is absent in server env
  if (isOwner) {
    throw new AiServerEnvMissingError(
      "Sua conta proprietária (OWNER_EMAIL) foi reconhecida, mas a variável GEMINI_API_KEY não está configurada no servidor."
    );
  }

  throw new AiKeyRequiredError(
    "Nenhuma chave da Gemini API configurada para sua conta. Acesse Configurações para cadastrar sua própria chave gratuita do Google AI Studio (BYOK)."
  );
}

export async function getUserAiKeyStatus(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): Promise<UserAiKeyStatus> {
  let encryptedKey: string | null = null;
  let keyLast4: string | null = null;

  try {
    const record = await settingsRepo.getEncryptedKey(userId);
    encryptedKey = record.encryptedKey;
    keyLast4 = record.keyLast4;
  } catch {
    // Keep ownerEnvKeyAvailable status resilient even if user_settings lookup fails transiently
  }

  const isOwner = isOwnerAccountEmail(userEmail, env);
  const hasServerKey = Boolean(cleanEnvValue(env.GEMINI_API_KEY));

  return {
    hasByokKey: Boolean(encryptedKey),
    keyLast4,
    mockAiActive: isMockAiEnabled(env),
    ownerEnvKeyAvailable: isOwnerEligibleForEnvKey(userEmail, env),
    isOwnerAccount: isOwner,
    serverEnvKeyMissing: isOwner && !hasServerKey,
    configuredModel: resolveGeminiModel(env),
  };
}

export async function resolveAiProviderForUser(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): Promise<AiProviderPort> {
  if (isMockAiEnabled(env)) {
    return new MockAiAdapter();
  }

  let encryptedByokKey: string | null = null;
  try {
    const record = await settingsRepo.getEncryptedKey(userId);
    encryptedByokKey = record.encryptedKey;
  } catch (err) {
    // If user_settings lookup fails for OWNER_EMAIL, still allow server GEMINI_API_KEY fallback
    if (!resolveOwnerEnvKey(userEmail, env)) {
      throw err;
    }
    console.warn(
      "[ViTrip AI] Failed to read user_settings for OWNER_EMAIL; falling back to server GEMINI_API_KEY."
    );
  }

  const decision = resolveAiKeyDecision({
    userEmail,
    encryptedByokKey,
    env,
  });

  if (decision.mode === "mock") {
    return new MockAiAdapter();
  }

  return new GeminiAiAdapter(decision.apiKey, decision.model);
}
