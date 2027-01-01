import { z } from "zod";

export const TRIP_DOCUMENTS_BUCKET = "trip-documents";
export const DELETE_ACCOUNT_CONFIRMATION_WORD = "EXCLUIR" as const;

const STORAGE_LIST_LIMIT = 100;
const STORAGE_REMOVE_BATCH_SIZE = 100;
const DEFAULT_MAX_STORAGE_DEPTH = 5;

export const deleteAccountSchema = z.object({
  confirmation: z.literal(DELETE_ACCOUNT_CONFIRMATION_WORD, {
    errorMap: () => ({
      message: `Digite exatamente "${DELETE_ACCOUNT_CONFIRMATION_WORD}" para confirmar a exclusão permanente da conta.`,
    }),
  }),
});

export interface StorageListEntry {
  name: string;
  id?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface StorageBucketLike {
  list(
    path?: string,
    options?: { limit?: number; offset?: number }
  ): Promise<{
    data: StorageListEntry[] | null;
    error: { message: string } | null;
  }>;
  remove(paths: string[]): Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
}

export interface AccountDeletionAdminClient {
  storage: {
    from(bucket: string): StorageBucketLike;
  };
  auth: {
    admin: {
      deleteUser(userId: string): Promise<{
        error: { message: string } | null;
      }>;
    };
  };
}

export interface AccountDeletionDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>;
  isAdminConfigured: () => boolean;
  getAdminClient: () => AccountDeletionAdminClient;
  signOutCurrentSession: () => Promise<void>;
}

export interface AccountDeletionResult {
  status: number;
  body: Record<string, unknown>;
}

function isMissingBucketError(message: string): boolean {
  return /not\s*found|does not exist|no such bucket/i.test(message);
}

function isSafeSegment(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") return false;
  if (trimmed.includes("/") || trimmed.includes("\\") || trimmed.includes("..")) {
    return false;
  }
  return true;
}

function isFolderEntry(entry: StorageListEntry): boolean {
  return entry.id == null && entry.metadata == null;
}

/**
 * Recursively collects all object paths stored under `${userId}/` in a Supabase
 * Storage bucket, including nested trip subfolders (`${userId}/${tripId}/file.pdf`).
 */
export async function collectUserStoragePaths(
  bucket: StorageBucketLike,
  userId: string,
  maxDepth = DEFAULT_MAX_STORAGE_DEPTH
): Promise<string[]> {
  const normalizedUserId = userId.trim();
  if (!normalizedUserId || !isSafeSegment(normalizedUserId)) {
    throw new Error("Identificador de usuário inválido para limpeza de arquivos.");
  }

  const expectedPrefix = `${normalizedUserId}/`;
  const collected = new Set<string>();
  const visitedPrefixes = new Set<string>();

  async function walkPrefix(prefix: string, depth: number): Promise<void> {
    if (depth > maxDepth || visitedPrefixes.has(prefix)) return;
    visitedPrefixes.add(prefix);

    let offset = 0;

    while (true) {
      const { data, error } = await bucket.list(prefix, {
        limit: STORAGE_LIST_LIMIT,
        offset,
      });

      if (error) {
        if (isMissingBucketError(error.message)) {
          return;
        }
        throw new Error(`Falha ao listar arquivos do usuário: ${error.message}`);
      }

      const entries = data ?? [];
      if (entries.length === 0) break;

      for (const entry of entries) {
        if (!isSafeSegment(entry.name)) continue;
        const fullPath = `${prefix}/${entry.name}`;
        if (!fullPath.startsWith(expectedPrefix)) continue;

        if (isFolderEntry(entry)) {
          await walkPrefix(fullPath, depth + 1);
        } else {
          collected.add(fullPath);
        }
      }

      if (entries.length < STORAGE_LIST_LIMIT) break;
      offset += STORAGE_LIST_LIMIT;
    }
  }

  await walkPrefix(normalizedUserId, 0);
  return Array.from(collected);
}

export async function removeUserStorageFiles(
  bucket: StorageBucketLike,
  userId: string
): Promise<{ removedCount: number }> {
  const paths = await collectUserStoragePaths(bucket, userId);
  if (paths.length === 0) {
    return { removedCount: 0 };
  }

  for (let i = 0; i < paths.length; i += STORAGE_REMOVE_BATCH_SIZE) {
    const batch = paths.slice(i, i + STORAGE_REMOVE_BATCH_SIZE);
    const { error } = await bucket.remove(batch);
    if (error && !isMissingBucketError(error.message)) {
      throw new Error(`Falha ao remover documentos do usuário: ${error.message}`);
    }
  }

  return { removedCount: paths.length };
}

export async function executeAccountDeletionRequest(
  request: Request,
  deps: AccountDeletionDeps
): Promise<AccountDeletionResult> {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return {
      status: 401,
      body: {
        error: "Sessão expirada. Entre novamente para excluir sua conta.",
        code: "unauthorized",
      },
    };
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      status: 400,
      body: {
        error: `Corpo da requisição inválido. Digite "${DELETE_ACCOUNT_CONFIRMATION_WORD}" para confirmar.`,
        code: "invalid_confirmation",
      },
    };
  }

  const parsed = deleteAccountSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error:
          parsed.error.issues[0]?.message ??
          `Digite exatamente "${DELETE_ACCOUNT_CONFIRMATION_WORD}" para confirmar a exclusão permanente da conta.`,
        code: "invalid_confirmation",
      },
    };
  }

  if (!deps.isAdminConfigured()) {
    return {
      status: 503,
      body: {
        error:
          "A exclusão automática de conta está indisponível neste servidor no momento. Solicite a remoção completa dos seus dados em github.com/CoimbraVitor informando o e-mail cadastrado.",
        code: "service_unavailable",
      },
    };
  }

  try {
    const admin = deps.getAdminClient();
    const bucket = admin.storage.from(TRIP_DOCUMENTS_BUCKET);

    await removeUserStorageFiles(bucket, user.id);

    const { error: deleteUserError } = await admin.auth.admin.deleteUser(
      user.id
    );
    if (deleteUserError) {
      console.warn(
        "[ViTrip Account Delete] code=delete_user_failed"
      );
      return {
        status: 500,
        body: {
          error:
            "Não foi possível concluir a exclusão da conta agora. Tente novamente em instantes.",
          code: "delete_failed",
        },
      };
    }

    try {
      await deps.signOutCurrentSession();
    } catch {
      // Best-effort local cookie cleanup after auth user deletion.
    }

    return {
      status: 200,
      body: { deleted: true },
    };
  } catch {
    console.warn("[ViTrip Account Delete] code=storage_or_internal_error");
    return {
      status: 500,
      body: {
        error:
          "Não foi possível remover seus arquivos e concluir a exclusão agora. Tente novamente em instantes.",
        code: "delete_failed",
      },
    };
  }
}
