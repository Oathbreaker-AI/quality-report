import assert from "node:assert/strict";
import { test } from "node:test";
import { satisfies } from "../src/semver.js";

test("caret and tilde", () => {
  assert.equal(satisfies("1.9.0", "^1.2.3"), true);
  assert.equal(satisfies("2.0.0", "^1.2.3"), false);
  assert.equal(satisfies("1.2.9", "~1.2.3"), true);
});

test("one of two sets", () => {
  assert.equal(satisfies("3.0.0", "^1.0.0 || >=3"), true);
});
