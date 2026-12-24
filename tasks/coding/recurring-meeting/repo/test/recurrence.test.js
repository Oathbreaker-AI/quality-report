import assert from "node:assert/strict";
import { test } from "node:test";
import { occurrences } from "../src/recurrence.js";

test("keeps the local time when the clocks change", () => {
  const rule = { start: "2026-03-02T09:30", timeZone: "America/New_York" };
  assert.deepEqual(occurrences(rule, new Date("2026-03-01T00:00:00Z"), new Date("2026-03-17T00:00:00Z")), [
    "2026-03-02T14:30:00.000Z",
    "2026-03-09T13:30:00.000Z",
    "2026-03-16T13:30:00.000Z",
  ]);
});
