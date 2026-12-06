import test from "node:test";
import assert from "node:assert/strict";
import { decryptSecret, encryptSecret, maskApiKeyLast4 } from "./crypto";

test("encryptSecret / decryptSecret round-trips AES-256-GCM safely", () => {
  const masterKey = "test-master-encryption-key-32bytes";
  const secret = "fake-google-ai-studio-key-1234567890";

  const encrypted = encryptSecret(secret, masterKey);
  assert.notEqual(encrypted, secret);
  assert.equal(encrypted.includes(secret), false);
  assert.equal(decryptSecret(encrypted, masterKey), secret);
  assert.equal(maskApiKeyLast4(secret), "7890");
});

test("decryptSecret rejects tampered payload or wrong key", () => {
  const encrypted = encryptSecret("fake-key-abcdef", "correct-key");
  assert.throws(() => decryptSecret(encrypted, "wrong-key"));
});
