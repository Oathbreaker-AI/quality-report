import assert from "node:assert/strict";
import { test } from "node:test";
import { merge } from "../src/merge.js";

test("edits to different keys combine", () => {
  assert.deepEqual(merge({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 }), { value: { a: 2, b: 3 }, conflicts: [] });
});

test("two edits to one key conflict and keep ours", () => {
  assert.deepEqual(merge({ a: 1 }, { a: 2 }, { a: 3 }), { value: { a: 2 }, conflicts: [{ path: "/a", base: 1, ours: 2, theirs: 3 }] });
});
