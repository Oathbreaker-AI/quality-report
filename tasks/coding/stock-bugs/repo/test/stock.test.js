import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore, dailyShipped, lowStock, replay, StockError } from "../src/index.js";

const at = "2026-12-23T10:00:00Z";

test("receive, reserve, ship", () => {
  const store = createStore();
  store.apply({ type: "receive", sku: "MUG", warehouse: "A", quantity: 10, at });
  store.apply({ type: "reserve", sku: "MUG", warehouse: "A", quantity: 4, order: "o1", at });
  assert.equal(store.available("MUG", "A"), 6);
  store.apply({ type: "ship", sku: "MUG", warehouse: "A", quantity: 4, order: "o1", at });
  assert.equal(store.onHand("MUG", "A"), 6);
  assert.equal(store.available("MUG", "A"), 6);
  assert.deepEqual(dailyShipped(store, "MUG"), { "2026-12-23": 4 });
});

test("can't ship what isn't there", () => {
  const store = createStore();
  assert.throws(() => store.apply({ type: "ship", sku: "MUG", warehouse: "A", quantity: 1, order: "o1", at }), StockError);
});

test("low stock and replay", () => {
  const store = createStore();
  store.apply({ type: "receive", sku: "MUG", warehouse: "A", quantity: 2, at });
  assert.deepEqual(lowStock(store, { MUG: 5 }), [{ sku: "MUG", available: 2, limit: 5 }]);
  assert.equal(replay(store.events).onHand("MUG"), 2);
});
