import test from "node:test";
import assert from "node:assert/strict";
import { classifyAiError } from "./ai-errors";

test("classifyAiError maps quota 429 to friendly quota_exceeded with settings link", () => {
  const res = classifyAiError(
    new Error("429 RESOURCE_EXHAUSTED: Quota exceeded for quota metric")
  );
  assert.equal(res.code, "quota_exceeded");
  assert.equal(res.status, 429);
  assert.equal(res.needsSettings, true);
});

test("classifyAiError maps API_KEY_INVALID (even with HTTP 400) to invalid_key with settings link", () => {
  const err = Object.assign(new Error("API_KEY_INVALID: API key not valid."), {
    status: 400,
  });
  const res = classifyAiError(err);
  assert.equal(res.code, "invalid_key");
  assert.equal(res.status, 401);
  assert.equal(res.needsSettings, true);
});

test("classifyAiError maps 404 model unavailable to model_not_found", () => {
  const err = Object.assign(
    new Error("models/gemini-1.5-pro is not found for API version v1beta"),
    { status: 404 }
  );
  const res = classifyAiError(err);
  assert.equal(res.code, "model_not_found");
  assert.equal(res.status, 400);
  assert.equal(res.needsSettings, false);
});

test("classifyAiError maps server_env_missing and byok_decrypt_error cleanly", () => {
  const envErr = Object.assign(
    new Error("GEMINI_API_KEY não está configurada no servidor."),
    { name: "AiServerEnvMissingError", code: "server_env_missing" }
  );
  const resEnv = classifyAiError(envErr);
  assert.equal(resEnv.code, "server_env_missing");
  assert.equal(resEnv.status, 503);
  assert.equal(resEnv.needsSettings, true);

  const decryptErr = new Error(
    "APP_ENCRYPTION_KEY não configurada no servidor para criptografar chaves BYOK."
  );
  const resDec = classifyAiError(decryptErr);
  assert.equal(resDec.code, "byok_decrypt_error");
  assert.equal(resDec.status, 500);
  assert.equal(resDec.needsSettings, true);
});

test("classifyAiError maps timeout and malformed JSON cleanly without raw stack", () => {
  const t = classifyAiError(new Error("Request timed out (ETIMEDOUT)"));
  assert.equal(t.code, "timeout");
  assert.equal(t.needsSettings, false);

  const m = classifyAiError(new SyntaxError("Unexpected token < in JSON"));
  assert.equal(m.code, "malformed_response");
  assert.equal(m.needsSettings, false);
});
