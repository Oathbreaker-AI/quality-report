import assert from "node:assert/strict";
import { test } from "node:test";
import { FormulaError, evaluate } from "../src/evaluate.js";

test("precedence", () => {
  assert.equal(evaluate("1 + 2 * 3"), 7);
  assert.equal(evaluate("-2 ^ 2"), -4);
  assert.equal(evaluate("price * (1 - off)", { price: 80, off: 0.25 }), 60);
});

test("division by zero", () => {
  assert.throws(() => evaluate("1 / 0"), (error) => error instanceof FormulaError && error.code === "math" && error.index === 2);
});
