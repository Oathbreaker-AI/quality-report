import assert from "node:assert/strict";
import { test } from "node:test";
import { PatchError, applyPatch } from "../src/patch.js";

const patch = "--- a/x\n+++ b/x\n@@ -1,3 +1,3 @@\n one\n-two\n+TWO\n three\n";

test("changes a line", () => {
  assert.equal(applyPatch("one\ntwo\nthree\n", patch), "one\nTWO\nthree\n");
});

test("says which hunk found no place", () => {
  assert.throws(() => applyPatch("nothing\n", patch), (error) => error instanceof PatchError && error.hunk === 1);
});
