import {
  AI_PROVIDER_CATALOG,
  type AiProviderConfig,
  type AiProviderId,
  type AiProviderPort,
  type StoredAiProviderConfig,
  type UserAiKeyStatus,
  type UserSettingsRepositoryPort,
} from "@/domain/ai";
import { decryptSecret } from "@/infrastructure/security/crypto";
import { AnthropicAiAdapter } from "./anthropic-ai-adapter";
import { FallbackAiAdapter } from "./fallback-ai-adapter";
import { GeminiAiAdapter } from "./gemini-ai-adapter";
import { MockAiAdapter } from "./mock-ai-adapter";
import { OpenAiCompatibleAiAdapter } from "./openai-compatible-ai-adapter";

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
        "Não foi possível descriptografar sua chave salva (verifique APP_ENCRYPTION_KEY no servidor ou salve a chave novamente em Ajustes)."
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
    "Nenhuma chave de IA configurada para sua conta. Acesse Ajustes para cadastrar sua chave pessoal."
  );
}

export function createAiAdapterForProvider(params: {
  provider: AiProviderId;
  apiKey: string;
  model?: string;
}): AiProviderPort {
  const model =
    params.model?.trim() || AI_PROVIDER_CATALOG[params.provider].defaultModel;

  switch (params.provider) {
    case "gemini":
      return new GeminiAiAdapter(params.apiKey, model);
    case "anthropic":
      return new AnthropicAiAdapter({ apiKey: params.apiKey, model });
    case "openai":
    case "groq":
    case "openrouter":
      return new OpenAiCompatibleAiAdapter({
        provider: params.provider,
        apiKey: params.apiKey,
        model,
      });
  }
}

async function loadMergedStoredProviders(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  env: AiRuntimeEnv
): Promise<{
  providers: StoredAiProviderConfig[];
  legacyEncryptedKey: string | null;
  legacyKeyLast4: string | null;
  tableAvailable: boolean;
}> {
  let storedProviders: StoredAiProviderConfig[] = [];
  let tableAvailable = false;

  if (typeof settingsRepo.listAiProviders === "function") {
    try {
      const listed = await settingsRepo.listAiProviders(userId);
      storedProviders = listed.providers;
      tableAvailable = listed.tableAvailable;
    } catch {
      storedProviders = [];
      tableAvailable = false;
    }
  }

  let legacyEncryptedKey: string | null = null;
  let legacyKeyLast4: string | null = null;
  try {
    const legacy = await settingsRepo.getEncryptedKey(userId);
    legacyEncryptedKey = legacy.encryptedKey;
    legacyKeyLast4 = legacy.keyLast4;
  } catch {
    legacyEncryptedKey = null;
    legacyKeyLast4 = null;
  }

  const merged = [...storedProviders];
  const hasGeminiRow = merged.some((p) => p.provider === "gemini");
  if (!hasGeminiRow && legacyEncryptedKey) {
    const hasPriority1 = merged.some((p) => p.priority === 1);
    const hasPriority2 = merged.some((p) => p.priority === 2);
    merged.unshift({
      provider: "gemini",
      model: resolveGeminiModel(env),
      encryptedApiKey: legacyEncryptedKey,
      keyLast4: legacyKeyLast4 ?? "",
      priority: hasPriority1 ? (hasPriority2 ? null : 2) : 1,
      enabled: true,
      isLegacyGemini: true,
    });
  }

  return {
    providers: merged,
    legacyEncryptedKey,
    legacyKeyLast4,
    tableAvailable,
  };
}

function selectPrimaryAndReserve(providers: StoredAiProviderConfig[]): {
  primary: StoredAiProviderConfig | null;
  reserve: StoredAiProviderConfig | null;
} {
  if (providers.length === 0) {
    return { primary: null, reserve: null };
  }

  const primary =
    providers.find((p) => p.priority === 1 && p.enabled) ??
    providers.find((p) => p.priority === 1) ??
    providers.find((p) => p.enabled) ??
    providers[0];

  const reserve =
    providers.find(
      (p) => p.priority === 2 && p.provider !== primary.provider
    ) ?? null;

  return { primary, reserve };
}

export async function getUserAiKeyStatus(
  settingsRepo: UserSettingsRepositoryPort,
  userId: string,
  userEmail: string | null | undefined,
  env: AiRuntimeEnv = process.env
): Promise<UserAiKeyStatus> {
  const { providers, legacyKeyLast4, tableAvailable } =
    await loadMergedStoredProviders(settingsRepo, userId, env);

  const { primary, reserve } = selectPrimaryAndReserve(providers);

  const publicProviders: AiProviderConfig[] = providers.map((item) => ({
    provider: item.provider,
    model: item.model,
    keyLast4: item.keyLast4,
    priority: item.priority,
    enabled: item.enabled,
    isLegacyGemini: item.isLegacyGemini,
  }));

  const isOwner = isOwnerAccountEmail(userEmail, env);
  const hasServerKey = Boolean(cleanEnvValue(env.GEMINI_API_KEY));

  return {
    hasByokKey: publicProviders.length > 0,
    keyLast4: primary?.keyLast4 ?? legacyKeyLast4,
    mockAiActive: isMockAiEnabled(env),
    ownerEnvKeyAvailable: isOwnerEligibleForEnvKey(userEmail, env),
    isOwnerAccount: isOwner,
    serverEnvKeyMissing: isOwner && !hasServerKey,
    configuredModel: primary?.model ?? resolveGeminiModel(env),
    providers: publicProviders,
    primaryProvider: primary?.provider ?? null,
    reserveProvider: reserve?.provider ?? null,
    fallbackEnabled: reserve ? reserve.enabled : false,
    multiProviderTableAvailable: tableAvailable,
  };
}

export async function resolveStoredProviderKey(params: {
  settingsRepo: UserSettingsRepositoryPort;
  userId: string;
  provider: AiProviderId;
  env?: AiRuntimeEnv;
}): Promise<{ apiKey: string; model: string } | null> {
  const env = params.env ?? process.env;
  const { providers } = await loadMergedStoredProviders(
    params.settingsRepo,
    params.userId,
    env
  );
  const match = providers.find((p) => p.provider === params.provider);
  if (!match) return null;

  const masterSecret = cleanEnvValue(env.APP_ENCRYPTION_KEY);
  const decrypted = cleanEnvValue(
    decryptSecret(match.encryptedApiKey, masterSecret)
  );
  if (!decrypted) return null;

  return { apiKey: decrypted, model: match.model };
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

  let mergedProviders: StoredAiProviderConfig[] = [];
  let legacyEncryptedKey: string | null = null;

  try {
    const loaded = await loadMergedStoredProviders(settingsRepo, userId, env);
    mergedProviders = loaded.providers;
    legacyEncryptedKey = loaded.legacyEncryptedKey;
  } catch (err) {
    if (!resolveOwnerEnvKey(userEmail, env)) {
      throw err;
    }
    console.warn(
      "[ViTrip AI] Failed to read AI settings for OWNER_EMAIL; falling back to server GEMINI_API_KEY."
    );
  }

  const { primary, reserve } = selectPrimaryAndReserve(mergedProviders);

  if (primary) {
    const masterSecret = cleanEnvValue(env.APP_ENCRYPTION_KEY);
    const ownerEnvKey = resolveOwnerEnvKey(userEmail, env);

    let primaryApiKey: string | null = null;
    try {
      primaryApiKey = cleanEnvValue(
        decryptSecret(primary.encryptedApiKey, masterSecret)
      );
    } catch {
      if (ownerEnvKey) {
        console.warn(
          "[ViTrip AI] Primary BYOK decryption failed for OWNER_EMAIL; falling back to server GEMINI_API_KEY."
        );
        return new GeminiAiAdapter(ownerEnvKey, resolveGeminiModel(env));
      }
      throw new AiByokDecryptError(
        "Não foi possível descriptografar sua chave salva (verifique APP_ENCRYPTION_KEY no servidor ou salve a chave novamente em Ajustes)."
      );
    }

    if (primaryApiKey) {
      const primaryAdapter = createAiAdapterForProvider({
        provider: primary.provider,
        apiKey: primaryApiKey,
        model: primary.model,
      });

      let reserveEntry: {
        provider: AiProviderId;
        model: string;
        adapter: AiProviderPort;
      } | null = null;

      if (reserve && reserve.enabled) {
        try {
          const reserveApiKey = cleanEnvValue(
            decryptSecret(reserve.encryptedApiKey, masterSecret)
          );
          if (reserveApiKey) {
            reserveEntry = {
              provider: reserve.provider,
              model: reserve.model,
              adapter: createAiAdapterForProvider({
                provider: reserve.provider,
                apiKey: reserveApiKey,
                model: reserve.model,
              }),
            };
          }
        } catch {
          console.warn(
            `[ViTrip AI] Reserve provider "${reserve.provider}" key could not be decrypted; continuing with primary "${primary.provider}".`
          );
        }
      }

      return new FallbackAiAdapter(
        {
          provider: primary.provider,
          model: primary.model,
          adapter: primaryAdapter,
        },
        reserveEntry
      );
    }
  }

  const decision = resolveAiKeyDecision({
    userEmail,
    encryptedByokKey: legacyEncryptedKey,
    env,
  });

  if (decision.mode === "mock") {
    return new MockAiAdapter();
  }

  return new GeminiAiAdapter(decision.apiKey, decision.model);
}
