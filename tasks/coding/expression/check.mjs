import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { FormulaError, evaluate } = await load("src/evaluate.js");
const same = (source, expected, scope) => assert.ok(Object.is(evaluate(source, scope), expected), `${source} should be ${expected}, got ${evaluate(source, scope)}`);
const fails = (source, code, index, scope) => assert.throws(() => evaluate(source, scope), (error) => {
  assert.ok(error instanceof FormulaError, `${source}: FormulaError, not ${error}`);
  assert.deepEqual([error.code, error.index], [code, index], source);
  return true;
});
for (const [source, value, scope] of [["1 + 2 * 3", 7], ["-2 ^ 2", -4], ["2 ^ -1", 0.5], ["2 ^ 3 ^ 2", 512], ["10 - 4 - 3", 3], ["24 / 4 / 2", 3], ["2 * -3", -6], ["--3", 3], ["2 ^ --1", 2], ["(-2) ^ 2", 4],
  ["-7 % 3", 2], ["7 % -3", -2], ["7 % 3", 1], ["-7 % -3", -1], [".5 + 1.5E-2", 0.515], ["2e3", 2000], ["1 < 2 == true", true], ["!true || true", true], ["!(true || true)", false], ["1 + 1 == 2 && 3 >= 3", true], ["true || false && false", true],
  ["true ? 1 : false ? 2 : 3", 1], ["false ? 1 : false ? 2 : 3", 3], ["1 > 2 ? 1 : 2 + 3", 5], ["true ? false ? 1 : 2 : 3", 2], ["min(3, 1, 2)", 1], ["max(4)", 4], ["abs(-3) + sqrt(16)", 7], ["floor(-1.5)", -2], ["ceil(1.2)", 2],
  ["round(2.5)", 3], ["round(-2.5)", -3], ["round(1.005, 2)", 1.01], ["round(-1.005, 2)", -1.01], ["round(1.45, 1)", 1.5], ["round(8.345, 2)", 8.35], ["round(1234.5678, 0)", 1235], ["round(1e21, 2)", 1e21], ["round(5e-7, 6)", 0.000001],
  ["false && 1 / 0 == 1", false], ["true || missing", true], ["true ? 1 : nope(1)", 1], ["price*(1-off)", 60, { price: 80, off: 0.25 }], ["_a1 + B", 3, { _a1: 1, B: 2 }], [" 1\t+\n2 ", 3], ["on ? 1 : 2", 2, { on: false }], ["true != false", true], ["1==1", true]]) same(source, value, scope);
for (const [source, code, index, scope] of [["1 / 0", "math", 2], ["5 % (1 - 1)", "math", 2], ["sqrt(0 - 1)", "math", 0], ["1 + 10 ^ 999", "math", 7], ["1 +", "syntax", 3], ["", "syntax", 0], ["  ", "syntax", 2], ["1 2", "syntax", 2], ["(1", "syntax", 2], ["1)", "syntax", 1],
  ["1 < 2 < 3", "syntax", 6], ["1 == 1 == 1", "syntax", 7], ["1 + $", "syntax", 4], ["5.", "syntax", 1], ["min()", "arguments", 0], ["min(1,)", "syntax", 6], ["true ? 1", "syntax", 8], ["1 = 1", "syntax", 2], ["true & true", "syntax", 5], ["+1", "syntax", 0],
  ["2 + x", "unknown", 4], ["toString", "unknown", 0], ["constructor(1)", "unknown", 0], ["min", "unknown", 0, { min: 1 }], ["1 + x(1)", "unknown", 4, { x: 1 }], ["true(1)", "syntax", 4],
  ["1 + true", "type", 2], ["!1", "type", 0], ["-true", "type", 0], ["1 && true", "type", 2], ["true && 1", "type", 5], ["1 ? 2 : 3", "type", 2], ["1 == true", "type", 2], ["true < false", "type", 5], ["2 * abs(true)", "type", 4],
  ["abs(1, 2)", "arguments", 0], ["round(1, 11)", "arguments", 0], ["round(1, 0.5)", "arguments", 0], ["round(1, -1)", "arguments", 0], ["abs(true, 1)", "arguments", 0], ["abs(y, 1)", "unknown", 4], ["f(1 / 0)", "unknown", 0],
  ["1 / 0 + 1 2", "syntax", 10], ["false && (1 +)", "syntax", 13], ["1 / 0 + x", "math", 2], ["x + 1 / 0", "unknown", 0], ["1e", "syntax", 1]]) fails(source, code, index, scope);
