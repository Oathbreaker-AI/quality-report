import assert from "node:assert/strict";
import { test } from "node:test";
import { splitInvoice } from "../src/split.js";

test("three people split ten dollars", () => {
  const payers = [{ name: "a", weight: 1 }, { name: "b", weight: 1 }, { name: "c", weight: 1 }];
  assert.deepEqual(splitInvoice({ currency: "USD", lines: [{ price: "10.00", quantity: 1 }], payers }), {
    total: "10.00",
    shares: [{ name: "a", amount: "3.34" }, { name: "b", amount: "3.33" }, { name: "c", amount: "3.33" }],
  });
});

test("discount before tax", () => {
  const invoice = { currency: "USD", lines: [{ price: "20", quantity: 2 }], discount: { percent: "10" }, taxPercent: "8.875", payers: [{ name: "a", weight: 1 }] };
  assert.equal(splitInvoice(invoice).total, "39.20");
});
