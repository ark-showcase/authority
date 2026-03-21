import test from "node:test";
import assert from "node:assert/strict";
import { hashToken } from "../src/utils/crypto.js";
import { permissionKey, uniqueValues } from "../src/utils/permissions.js";

test("hashToken is deterministic for identical inputs", () => {
  const first = hashToken("abc", "secret");
  const second = hashToken("abc", "secret");
  assert.equal(first, second);
});

test("permissionKey creates resource:action form", () => {
  assert.equal(permissionKey({ resource: "tenant", action: "read" }), "tenant:read");
});

test("uniqueValues removes duplicates and falsey values", () => {
  assert.deepEqual(uniqueValues(["admin", "admin", "", null, "reader"]), ["admin", "reader"]);
});
