import test from "node:test";
import assert from "node:assert/strict";
import { verifyCronBearerToken } from "./cron-auth";

test("verifyCronBearerToken accepts exact Bearer secret and rejects invalid headers", () => {
  assert.equal(
    verifyCronBearerToken("Bearer super-secret-token", "super-secret-token"),
    true
  );
  assert.equal(
    verifyCronBearerToken("Bearer wrong-token", "super-secret-token"),
    false
  );
  assert.equal(verifyCronBearerToken("super-secret-token", "super-secret-token"), false);
  assert.equal(verifyCronBearerToken(null, "super-secret-token"), false);
  assert.equal(verifyCronBearerToken("Bearer anything", ""), false);
});
