import assert from "node:assert/strict";
import { test } from "node:test";
import { CsvError, parseCsv } from "../src/csv.js";

test("reads quoted and plain fields", () => {
  assert.deepEqual(parseCsv('name,note\nAda,"says ""hi"", twice"\n'), [{ name: "Ada", note: 'says "hi", twice' }]);
});

test("reports the line of a short record", () => {
  assert.throws(() => parseCsv("a,b\n1,2\n3\n"), (error) => error instanceof CsvError && error.line === 3);
});
