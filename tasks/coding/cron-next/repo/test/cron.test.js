import assert from "node:assert/strict";
import { test } from "node:test";
import { nextRun } from "../src/cron.js";

const next = (expression, after) => nextRun(expression, new Date(after)).toISOString();

test("every quarter hour", () => {
  assert.equal(next("*/15 * * * *", "2026-12-23T10:07:30Z"), "2026-12-23T10:15:00.000Z");
});

test("weekdays at nine", () => {
  assert.equal(next("0 9 * * mon-fri", "2026-12-25T09:00:00Z"), "2026-12-28T09:00:00.000Z");
});

test("a wrong field count is a SyntaxError", () => {
  assert.throws(() => nextRun("* * * *", new Date()), SyntaxError);
});
