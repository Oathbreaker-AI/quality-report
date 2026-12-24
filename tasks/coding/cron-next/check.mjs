import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { nextRun } = await load("src/cron.js");
const next = (expression, after) => nextRun(expression, new Date(after))?.toISOString() ?? null;
assert.equal(next("*/15 * * * *", "2026-12-23T10:07:30Z"), "2026-12-23T10:15:00.000Z", "quarter hour");
assert.equal(next("0 9 * * mon-fri", "2026-12-25T09:00:00Z"), "2026-12-28T09:00:00.000Z", "weekdays");
assert.equal(next("30 10 * * *", "2026-12-23T10:30:00Z"), "2026-12-24T10:30:00.000Z", "strictly after");
assert.equal(next("30 10 * * *", "2026-12-23T10:29:59.999Z"), "2026-12-23T10:30:00.000Z", "same minute ahead");
assert.equal(next("0 0 13 * 5", "2026-12-23T00:00:00Z"), "2026-12-25T00:00:00.000Z", "either day field");
assert.equal(next("0 0 */2 * 5", "2026-12-25T12:00:00Z"), "2027-01-01T00:00:00.000Z", "a starred day field means both");
assert.equal(next("0 0 29 2 *", "2026-12-23T00:00:00Z"), "2028-02-29T00:00:00.000Z", "leap day");
assert.equal(next("0 0 * * 7", "2026-12-23T00:00:00Z"), "2026-12-27T00:00:00.000Z", "7 is Sunday");
assert.equal(next("0 0 * * 5-7", "2026-12-26T00:00:00Z"), "2026-12-27T00:00:00.000Z", "range ending at 7");
assert.equal(next("5/20 3 * * *", "2026-12-23T03:06:00Z"), "2026-12-23T03:25:00.000Z", "n/s");
assert.equal(next("10-30/10,55 4 * JAN,mar *", "2026-12-23T00:00:00Z"), "2027-01-01T04:10:00.000Z", "lists and names");
assert.equal(next("10-30/10,55 4 1 JAN,mar *", "2027-01-01T04:30:00Z"), "2027-01-01T04:55:00.000Z", "list tail");
assert.equal(next("0  0   1 1  *", "2026-12-31T23:59:00Z"), "2027-01-01T00:00:00.000Z", "several spaces");
assert.equal(next("0 0 31 4,6 *", "2026-12-23T00:00:00Z"), null, "never matches");
for (const bad of ["", "* * * *", "* * * * * *", "60 * * * *", "* 24 * * *", "* * 0 * *", "* * * 13 *", "* * * * 8", "*/0 * * * *", "30-10 * * * *", "a * * * *", "1, * * * *", "1.5 * * * *", "* * * foo *", "-1 * * * *"]) {
  assert.throws(() => nextRun(bad, new Date("2026-12-23T00:00:00Z")), SyntaxError, `"${bad}" is a SyntaxError`);
}
