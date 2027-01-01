import test from "node:test";
import assert from "node:assert/strict";
import {
  collectUserStoragePaths,
  deleteAccountSchema,
  executeAccountDeletionRequest,
  TRIP_DOCUMENTS_BUCKET,
  type AccountDeletionDeps,
  type StorageBucketLike,
  type StorageListEntry,
} from "./helpers";

function makeRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/account/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function createFakeBucket(
  tree: Record<string, StorageListEntry[]>,
  removedBatches: string[][] = []
): StorageBucketLike {
  return {
    async list(prefix = "", options = {}) {
      const all = tree[prefix] ?? [];
      const offset = options.offset ?? 0;
      const limit = options.limit ?? 100;
      return {
        data: all.slice(offset, offset + limit),
        error: null,
      };
    },
    async remove(paths: string[]) {
      removedBatches.push([...paths]);
      return { data: paths, error: null };
    },
  };
}

test("deleteAccountSchema accepts exact EXCLUIR and rejects invalid confirmations", () => {
  const valid = deleteAccountSchema.safeParse({ confirmation: "EXCLUIR" });
  assert.equal(valid.success, true);

  const invalidCases = [
    {},
    { confirmation: "" },
    { confirmation: "excluir" },
    { confirmation: "EXCLUIR " },
    { confirmation: "DELETE" },
    { confirmation: "apagar" },
    { confirmation: 123 },
  ];

  for (const payload of invalidCases) {
    const res = deleteAccountSchema.safeParse(payload);
    assert.equal(res.success, false, `Expected failure for ${JSON.stringify(payload)}`);
  }
});

test("collectUserStoragePaths recursively collects files under userId/ including trip subfolders and pagination", async () => {
  const userId = "user-123";
  const manyFiles: StorageListEntry[] = Array.from({ length: 105 }, (_, i) => ({
    name: `doc-${i + 1}.pdf`,
    id: `file-id-${i + 1}`,
    metadata: { size: 1024 },
  }));

  const bucket = createFakeBucket({
    [userId]: [
      { name: "root-boarding.pdf", id: "file-root", metadata: { size: 512 } },
      { name: "trip-abc", id: null, metadata: null },
      { name: "trip-empty", id: null, metadata: null },
      { name: "../other-user", id: null, metadata: null },
    ],
    [`${userId}/trip-abc`]: [
      ...manyFiles,
      { name: "nested", id: null, metadata: null },
    ],
    [`${userId}/trip-abc/nested`]: [
      { name: "insurance.pdf", id: "file-nested", metadata: { size: 2048 } },
    ],
    [`${userId}/trip-empty`]: [],
  });

  const paths = await collectUserStoragePaths(bucket, userId);

  assert.equal(paths.length, 107);
  assert.ok(paths.includes(`${userId}/root-boarding.pdf`));
  assert.ok(paths.includes(`${userId}/trip-abc/doc-1.pdf`));
  assert.ok(paths.includes(`${userId}/trip-abc/doc-105.pdf`));
  assert.ok(paths.includes(`${userId}/trip-abc/nested/insurance.pdf`));
  assert.ok(paths.every((p) => p.startsWith(`${userId}/`)));
});

test("executeAccountDeletionRequest returns 401 when unauthenticated without touching admin client", async () => {
  let adminCalled = false;
  const deps: AccountDeletionDeps = {
    getAuthenticatedUser: async () => null,
    isAdminConfigured: () => true,
    getAdminClient() {
      adminCalled = true;
      throw new Error("Should not be called");
    },
    signOutCurrentSession: async () => {},
  };

  const res = await executeAccountDeletionRequest(
    makeRequest({ confirmation: "EXCLUIR" }),
    deps
  );

  assert.equal(res.status, 401);
  assert.equal(res.body.code, "unauthorized");
  assert.equal(adminCalled, false);
});

test("executeAccountDeletionRequest returns 400 when confirmation is wrong or body is malformed", async () => {
  let adminCalled = false;
  const deps: AccountDeletionDeps = {
    getAuthenticatedUser: async () => ({ id: "user-123" }),
    isAdminConfigured: () => true,
    getAdminClient() {
      adminCalled = true;
      throw new Error("Should not be called");
    },
    signOutCurrentSession: async () => {},
  };

  const wrongWord = await executeAccountDeletionRequest(
    makeRequest({ confirmation: "excluir" }),
    deps
  );
  assert.equal(wrongWord.status, 400);
  assert.equal(wrongWord.body.code, "invalid_confirmation");

  const malformed = await executeAccountDeletionRequest(
    new Request("http://localhost:3000/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    }),
    deps
  );
  assert.equal(malformed.status, 400);
  assert.equal(adminCalled, false);
});

test("executeAccountDeletionRequest returns 503 transparently when service role is not configured", async () => {
  const deps: AccountDeletionDeps = {
    getAuthenticatedUser: async () => ({ id: "user-123" }),
    isAdminConfigured: () => false,
    getAdminClient() {
      throw new Error("Should not be called");
    },
    signOutCurrentSession: async () => {},
  };

  const res = await executeAccountDeletionRequest(
    makeRequest({ confirmation: "EXCLUIR" }),
    deps
  );

  assert.equal(res.status, 503);
  assert.equal(res.body.code, "service_unavailable");
  assert.equal(res.body.deleted, undefined);
  assert.doesNotMatch(String(res.body.error), /SERVICE_ROLE/i);
});

test("executeAccountDeletionRequest deletes storage files, deletes auth user, signs out, and returns 200", async () => {
  const userId = "user-999";
  const removedBatches: string[][] = [];
  let usedBucketName = "";
  let deletedUserId = "";
  let signedOut = false;

  const fakeBucket = createFakeBucket(
    {
      [userId]: [{ name: "trip-1", id: null, metadata: null }],
      [`${userId}/trip-1`]: [
        { name: "voucher.pdf", id: "doc-1", metadata: { size: 420 } },
        { name: "hotel.pdf", id: "doc-2", metadata: { size: 840 } },
      ],
    },
    removedBatches
  );

  const deps: AccountDeletionDeps = {
    getAuthenticatedUser: async () => ({ id: userId }),
    isAdminConfigured: () => true,
    getAdminClient: () => ({
      storage: {
        from(bucketName: string) {
          usedBucketName = bucketName;
          return fakeBucket;
        },
      },
      auth: {
        admin: {
          async deleteUser(id: string) {
            deletedUserId = id;
            return { error: null };
          },
        },
      },
    }),
    async signOutCurrentSession() {
      signedOut = true;
    },
  };

  const res = await executeAccountDeletionRequest(
    makeRequest({ confirmation: "EXCLUIR" }),
    deps
  );

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { deleted: true });
  assert.equal(usedBucketName, TRIP_DOCUMENTS_BUCKET);
  assert.deepEqual(removedBatches, [
    [`${userId}/trip-1/voucher.pdf`, `${userId}/trip-1/hotel.pdf`],
  ]);
  assert.equal(deletedUserId, userId);
  assert.equal(signedOut, true);
});
