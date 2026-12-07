import test from "node:test";
import assert from "node:assert/strict";
import { encryptSecret } from "@/infrastructure/security/crypto";
import {
  AiByokDecryptError,
  AiKeyRequiredError,
  AiServerEnvMissingError,
  DEFAULT_GEMINI_MODEL,
  getUserAiKeyStatus,
  resolveAiKeyDecision,
  resolveGeminiModel,
} from "./resolve-ai-config";

const MASTER_SECRET = "test-master-secret-32-chars-minimum-ok";

test("resolveAiKeyDecision matches OWNER_EMAIL ignoring case, whitespace, and accidental quotes", () => {
  const decision = resolveAiKeyDecision({
    userEmail: "  Owner.User@Example.COM ",
    encryptedByokKey: null,
    env: {
      MOCK_AI: "false",
      OWNER_EMAIL: ' "owner.user@example.com" ',
      GEMINI_API_KEY: ' "AIzaSyExampleServerKey1234567890" ',
      GEMINI_MODEL: " gemini-3.5-flash ",
    },
  });

  assert.equal(decision.mode, "live");
  if (decision.mode === "live") {
    assert.equal(decision.source, "server_env");
    assert.equal(decision.apiKey, "AIzaSyExampleServerKey1234567890");
    assert.equal(decision.model, "gemini-3.5-flash");
  }
});

test("resolveAiKeyDecision supports comma-separated OWNER_EMAIL list", () => {
  const decision = resolveAiKeyDecision({
    userEmail: "SECOND@example.com",
    encryptedByokKey: null,
    env: {
      MOCK_AI: "false",
      OWNER_EMAIL: "first@example.com, second@example.com",
      GEMINI_API_KEY: "AIzaSyMultiOwnerKey1234567890",
    },
  });

  assert.equal(decision.mode, "live");
  if (decision.mode === "live") {
    assert.equal(decision.source, "server_env");
    assert.equal(decision.apiKey, "AIzaSyMultiOwnerKey1234567890");
  }
});

test("resolveAiKeyDecision throws AiServerEnvMissingError when OWNER_EMAIL matches but GEMINI_API_KEY is missing", () => {
  assert.throws(
    () =>
      resolveAiKeyDecision({
        userEmail: "OWNER@example.com",
        encryptedByokKey: null,
        env: {
          MOCK_AI: "false",
          OWNER_EMAIL: "owner@example.com",
          GEMINI_API_KEY: "   ",
        },
      }),
    (err: unknown) => err instanceof AiServerEnvMissingError
  );
});

test("resolveAiKeyDecision prefers BYOK over server env key when valid", () => {
  const encrypted = encryptSecret("AIzaSyPersonalByokKey9876543210", MASTER_SECRET);
  const decision = resolveAiKeyDecision({
    userEmail: "owner@example.com",
    encryptedByokKey: encrypted,
    env: {
      MOCK_AI: "false",
      OWNER_EMAIL: "owner@example.com",
      GEMINI_API_KEY: "AIzaSyServerKeyShouldNotBeUsed",
      APP_ENCRYPTION_KEY: MASTER_SECRET,
    },
  });

  assert.equal(decision.mode, "live");
  if (decision.mode === "live") {
    assert.equal(decision.source, "byok");
    assert.equal(decision.apiKey, "AIzaSyPersonalByokKey9876543210");
  }
});

test("resolveAiKeyDecision falls back to server key for OWNER_EMAIL when stale BYOK fails decryption", () => {
  const encryptedWithOldKey = encryptSecret(
    "AIzaSyOldByokKey1234567890",
    "old-local-secret-different"
  );
  const decision = resolveAiKeyDecision({
    userEmail: "Owner@Example.com",
    encryptedByokKey: encryptedWithOldKey,
    env: {
      MOCK_AI: "false",
      OWNER_EMAIL: "owner@example.com",
      GEMINI_API_KEY: "AIzaSyProdServerFallbackKey12345",
      APP_ENCRYPTION_KEY: MASTER_SECRET,
    },
  });

  assert.equal(decision.mode, "live");
  if (decision.mode === "live") {
    assert.equal(decision.source, "server_env");
    assert.equal(decision.apiKey, "AIzaSyProdServerFallbackKey12345");
    assert.equal(decision.byokFallbackUsed, true);
  }
});

test("resolveAiKeyDecision rejects non-owner without BYOK and surfaces decrypt error for non-owner with bad BYOK", () => {
  assert.throws(
    () =>
      resolveAiKeyDecision({
        userEmail: "guest@example.com",
        encryptedByokKey: null,
        env: {
          MOCK_AI: "false",
          OWNER_EMAIL: "owner@example.com",
          GEMINI_API_KEY: "AIzaSyServerKeyOnlyForOwner",
        },
      }),
    (err: unknown) => err instanceof AiKeyRequiredError
  );

  const encryptedWithOldKey = encryptSecret(
    "AIzaSyGuestByokKey1234567890",
    "old-secret"
  );
  assert.throws(
    () =>
      resolveAiKeyDecision({
        userEmail: "guest@example.com",
        encryptedByokKey: encryptedWithOldKey,
        env: {
          MOCK_AI: "false",
          OWNER_EMAIL: "owner@example.com",
          GEMINI_API_KEY: "AIzaSyServerKeyOnlyForOwner",
          APP_ENCRYPTION_KEY: MASTER_SECRET,
        },
      }),
    (err: unknown) => err instanceof AiByokDecryptError
  );
});

test("resolveAiKeyDecision enables mock mode regardless of casing/whitespace and normalizes GEMINI_MODEL", () => {
  const decision = resolveAiKeyDecision({
    userEmail: "any@example.com",
    encryptedByokKey: null,
    env: {
      MOCK_AI: " TRUE ",
    },
  });
  assert.equal(decision.mode, "mock");
  assert.equal(decision.model, DEFAULT_GEMINI_MODEL);

  assert.equal(
    resolveGeminiModel({ GEMINI_MODEL: ' "models/gemini-3.5-flash" ' }),
    "gemini-3.5-flash"
  );
  // Retired legacy models automatically upgrade to the active default
  assert.equal(
    resolveGeminiModel({ GEMINI_MODEL: "gemini-2.5-flash" }),
    DEFAULT_GEMINI_MODEL
  );
  assert.equal(resolveGeminiModel({ GEMINI_MODEL: "   " }), DEFAULT_GEMINI_MODEL);
});

test("getUserAiKeyStatus reports serverEnvKeyMissing when OWNER_EMAIL is missing GEMINI_API_KEY", async () => {
  const fakeRepo = {
    async getEncryptedKey() {
      return { encryptedKey: null, keyLast4: null };
    },
    async saveEncryptedKey() {},
    async clearEncryptedKey() {},
  };

  const status = await getUserAiKeyStatus(fakeRepo, "u-1", "Owner@Example.com", {
    MOCK_AI: "false",
    OWNER_EMAIL: "owner@example.com",
    GEMINI_API_KEY: "",
  });

  assert.equal(status.isOwnerAccount, true);
  assert.equal(status.ownerEnvKeyAvailable, false);
  assert.equal(status.serverEnvKeyMissing, true);
});
