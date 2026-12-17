import assert from "node:assert/strict";
import test from "node:test";

import { normalizeHookName } from "../src/hooks.ts";

test("strips shell suffixes", () => {
  assert.equal(normalizeHookName("pre-commit.sh"), "pre-commit");
  assert.equal(normalizeHookName("post-merge.bash"), "post-merge");
});

test("lowercases plain names", () => {
  assert.equal(normalizeHookName("Pre-Push"), "pre-push");
});

test("rejects dotted names and empty bases", () => {
  assert.equal(normalizeHookName("notes.txt"), null);
  assert.equal(normalizeHookName(".hidden"), null);
  assert.equal(normalizeHookName("pre-commit.sh.bak"), null);
});

test("rejects names starting with digits or symbols", () => {
  assert.equal(normalizeHookName("1hook"), null);
  assert.equal(normalizeHookName("-hook"), null);
});
