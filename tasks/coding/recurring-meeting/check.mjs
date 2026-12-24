import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
for (const zone of ["UTC", "Asia/Kolkata", "America/Los_Angeles"]) {
  process.env.TZ = zone;
  new Date().getTimezoneOffset();
  const { occurrences } = await import(pathToFileURL(join(repo, "src/recurrence.js")).href + "?" + zone);
  const same = (rule, from, to, expected, name) => assert.deepEqual(occurrences(rule, new Date(from), new Date(to)), expected.map((text) => new Date(text).toISOString()), `${name} (computer in ${zone})`);
  const ny = { timeZone: "America/New_York" };
  same({ ...ny, start: "2026-03-02T09:30" }, "2026-03-01T00:00Z", "2026-03-17T00:00Z", ["2026-03-02T14:30Z", "2026-03-09T13:30Z", "2026-03-16T13:30Z"], "clock change");
  same({ ...ny, start: "2026-03-02T09:30" }, "2026-03-02T14:30Z", "2026-03-09T13:30Z", ["2026-03-02T14:30Z"], "from counts, to doesn't");
  same({ ...ny, start: "2026-03-01T02:30" }, "2026-03-01T00:00Z", "2026-03-16T00:00Z", ["2026-03-01T07:30Z", "2026-03-08T07:30Z", "2026-03-15T06:30Z"], "a time that doesn't exist");
  same({ ...ny, start: "2026-10-25T01:30" }, "2026-10-25T00:00Z", "2026-11-09T00:00Z", ["2026-10-25T05:30Z", "2026-11-01T05:30Z", "2026-11-08T06:30Z"], "a time that comes twice");
  same({ timeZone: "Europe/London", start: "2026-10-18T01:00" }, "2026-10-18T00:00Z", "2026-11-02T00:00Z", ["2026-10-18T00:00Z", "2026-10-25T00:00Z", "2026-11-01T01:00Z"], "London, twice");
  same({ timeZone: "Australia/Lord_Howe", start: "2026-09-27T02:15" }, "2026-09-26T00:00Z", "2026-10-12T00:00Z", ["2026-09-26T15:45Z", "2026-10-03T15:45Z", "2026-10-10T15:15Z"], "a gap of half an hour");
  same({ timeZone: "Asia/Kathmandu", start: "2026-05-01T00:15", count: 2 }, "2026-04-01T00:00Z", "2027-01-01T00:00Z", ["2026-04-30T18:30Z", "2026-05-07T18:30Z"], "an odd offset, the day before in UTC");
  same({ timeZone: "Pacific/Auckland", start: "2026-06-01T08:00", weekdays: ["MO"], count: 1 }, "2026-01-01T00:00Z", "2027-01-01T00:00Z", ["2026-05-31T20:00Z"], "weekday is local");
  same({ timeZone: "UTC", start: "2026-12-23T10:00", weekdays: ["FR", "MO", "WE"] }, "2026-12-01T00:00Z", "2027-01-01T00:00Z", ["2026-12-23T10:00Z", "2026-12-25T10:00Z", "2026-12-28T10:00Z", "2026-12-30T10:00Z"], "several weekdays");
  same({ timeZone: "UTC", start: "2026-12-23T10:00", weekdays: ["TU"], count: 2 }, "2026-12-01T00:00Z", "2027-02-01T00:00Z", ["2026-12-29T10:00Z", "2027-01-05T10:00Z"], "start isn't on a weekday");
  same({ timeZone: "UTC", start: "2026-12-24T10:00", weekdays: ["MO", "SU"], every: 2 }, "2026-12-01T00:00Z", "2027-01-31T00:00Z", ["2026-12-27T10:00Z", "2027-01-04T10:00Z", "2027-01-10T10:00Z", "2027-01-18T10:00Z", "2027-01-24T10:00Z"], "every second week, Monday to Sunday");
  same({ timeZone: "UTC", start: "2026-12-01T10:00", count: 4, except: ["2026-12-08"] }, "2026-12-01T00:00Z", "2027-12-01T00:00Z", ["2026-12-01T10:00Z", "2026-12-15T10:00Z", "2026-12-22T10:00Z"], "an exception uses up count");
  same({ timeZone: "UTC", start: "2026-12-01T10:00", count: 4 }, "2026-12-16T00:00Z", "2027-12-01T00:00Z", ["2026-12-22T10:00Z"], "count is from start, not from");
  same({ ...ny, start: "2026-12-01T22:00", until: "2026-12-15" }, "2026-12-01T00:00Z", "2027-01-01T00:00Z", ["2026-12-02T03:00Z", "2026-12-09T03:00Z", "2026-12-16T03:00Z"], "until is a local date");
  same({ ...ny, start: "2026-12-01T22:00", except: ["2026-12-09"] }, "2026-12-01T00:00Z", "2026-12-17T00:00Z", ["2026-12-02T03:00Z", "2026-12-09T03:00Z", "2026-12-16T03:00Z"], "exceptions are local dates");
  same({ timeZone: "UTC", start: "1990-01-01T09:00" }, "2026-12-20T00:00Z", "2026-12-29T00:00Z", ["2026-12-21T09:00Z", "2026-12-28T09:00Z"], "long ago");
  same({ timeZone: "UTC", start: "2026-12-23T10:00" }, "2025-01-01T00:00Z", "2026-01-01T00:00Z", [], "before it starts");
}
