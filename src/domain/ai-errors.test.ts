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

test("classifyAiError maps API_KEY_INVALID to invalid_key with settings link", () => {
  const res = classifyAiError(new Error("API_KEY_INVALID: API key not valid."));
  assert.equal(res.code, "invalid_key");
  assert.equal(res.status, 401);
  assert.equal(res.needsSettings, true);
});

test("classifyAiError maps timeout and malformed JSON cleanly without raw stack", () => {
  const t = classifyAiError(new Error("Request timed out (ETIMEDOUT)"));
  assert.equal(t.code, "timeout");
  assert.equal(t.needsSettings, false);

  const m = classifyAiError(new SyntaxError("Unexpected token < in JSON"));
  assert.equal(m.code, "malformed_response");
  assert.equal(m.needsSettings, false);
});
