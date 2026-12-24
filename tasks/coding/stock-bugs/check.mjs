import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createStore, dailyShipped, lowStock, replay, StockError } = await load("src/index.js");
const at = "2026-12-23T10:00:00Z";
const receive = (sku, warehouse, quantity, when = at) => ({ type: "receive", sku, warehouse, quantity, at: when });
const reserve = (sku, warehouse, quantity, order, when = at) => ({ type: "reserve", sku, warehouse, quantity, order, at: when });
const ship = (sku, warehouse, quantity, order, when = at) => ({ type: "ship", sku, warehouse, quantity, order, at: when });
const move = (sku, from, to, quantity, when = at) => ({ type: "move", sku, from, to, quantity, at: when });
const release = (order, when = at) => ({ type: "release", order, at: when });
const build = (...events) => { const store = createStore(); events.forEach((event) => store.apply(event)); return store; };

{
  const store = build(receive("MUG", "A", 5), reserve("MUG", "A", 3, "o1"), reserve("MUG", "A", 2, "o2"));
  assert.throws(() => store.apply(ship("MUG", "A", 4, "o1")), StockError, "more than reserved and available");
  assert.equal(store.available("MUG", "A"), 0, "a failed shipment leaves the reservation alone");
  assert.equal(store.events.length, 3, "a failed event isn't recorded");
  assert.deepEqual(dailyShipped(store, "MUG"), {}, "nothing was shipped");
  store.apply(release("o1"));
  assert.equal(store.available("MUG", "A"), 3, "the order still had all three");
  assert.throws(() => store.apply(move("MUG", "A", "B", 4)), StockError, "move needs available stock");
  assert.throws(() => store.apply(reserve("MUG", "B", 1, "o3")), StockError);
  assert.throws(() => store.apply({ type: "lose", at }), StockError, "unknown event");
  assert.equal(store.events.length, 4, "only what happened is recorded");
}
{
  const store = build(receive("A1", "A", 5), receive("B1", "A", 5), receive("C1", "B", 5), reserve("A1", "A", 1, "o"), reserve("B1", "A", 2, "o"), reserve("C1", "B", 3, "o"), reserve("A1", "A", 1, "p"), release("o"));
  assert.deepEqual(["A1", "B1", "C1"].map((sku) => store.available(sku)), [4, 5, 5], "release frees every line");
  store.apply(release("o"));
  store.apply(release("nobody"));
  assert.deepEqual(["A1", "B1", "C1"].map((sku) => store.available(sku)), [4, 5, 5], "releasing twice changes nothing");
}
{
  const store = build(receive("MUG", "A", 5), reserve("MUG", "A", 2, "o"), reserve("MUG", "A", 2, "o"), ship("MUG", "A", 3, "o"));
  assert.deepEqual([store.onHand("MUG", "A"), store.available("MUG", "A")], [2, 1], "two lines of one SKU add up");
  store.apply(ship("MUG", "A", 2, "o"));
  assert.deepEqual([store.onHand("MUG", "A"), store.available("MUG", "A")], [0, 0], "reservation first, then available");
  store.apply(release("o"));
  assert.equal(store.available("MUG", "A"), 0, "used reservations are gone");
}
{
  const store = build(receive("MUG", "A", 5), receive("MUG-BLUE", "A", 7), receive("MUG", "B", 1), reserve("MUG-BLUE", "A", 2, "o"));
  assert.deepEqual([store.onHand("MUG"), store.available("MUG"), store.available("MUG-BLUE")], [6, 6, 5], "a SKU isn't part of a longer one");
}
{
  const store = build(receive("CUP", "A", 1), receive("PAN", "A", 10), receive("POT", "A", 4), receive("JAR", "A", 2), receive("LID", "A", 3), reserve("LID", "A", 3, "o"), receive("BIG", "A", 900));
  assert.deepEqual(lowStock(store, { pan: 11, cup: 10, "mug-blue": 5, pot: 4, jar: 20, lid: 9, big: 1000 }), [
    { sku: "LID", available: 0, limit: 9 }, { sku: "MUG-BLUE", available: 0, limit: 5 }, { sku: "CUP", available: 1, limit: 10 }, { sku: "JAR", available: 2, limit: 20 },
    { sku: "BIG", available: 900, limit: 1000 }, { sku: "PAN", available: 10, limit: 11 }], "low stock list");
  const tiny = build(receive("AAA", "A", 1), receive("BBB", "A", 1));
  assert.deepEqual(lowStock(tiny, { AAA: 5, BBB: 20_000_000 }).map((row) => row.sku), ["BBB", "AAA"], "very small shares sort first");
}
{
  const store = build(receive(" mug ", "A", 5), reserve("Mug", "A", 2, "o"));
  assert.deepEqual([store.available("mug", "A"), store.available(" MUG"), store.onHand("mug")], [3, 3, 5], "SKUs in any case");
  store.apply(ship("mug", "A", 2, "o", "2026-12-24T23:30:00Z"));
  assert.deepEqual(dailyShipped(store, "mug"), { "2026-12-24": 2 }, "shipped, in any case");
  const event = receive("pen", "A", 1);
  store.apply(event);
  assert.equal(event.sku, "pen", "the caller's event isn't changed");
}
{
  const store = build(receive("MUG", "A", 5, "2026-12-23T12:00:00Z"), reserve("MUG", "A", 5, "o", "2026-12-23T12:00:00Z"), ship("MUG", "A", 1, "o", "2026-12-23T09:00:00Z"), release("o", "2026-12-23T08:00:00Z"), move("mug", "A", "B", 2, "2026-12-22T08:00:00Z"));
  const again = replay(store.events);
  for (const warehouse of ["A", "B", undefined]) assert.deepEqual([again.onHand("MUG", warehouse), again.available("MUG", warehouse)], [store.onHand("MUG", warehouse), store.available("MUG", warehouse)], `replay matches in ${warehouse}`);
  assert.deepEqual([store.onHand("MUG", "A"), store.onHand("MUG", "B")], [2, 2], "after a move");
  assert.deepEqual(again.events, store.events, "same events in the same order");
  const before = store.events.length;
  again.apply(receive("MUG", "A", 1));
  assert.equal(store.events.length, before, "the copy is separate");
  assert.deepEqual(Object.keys(dailyShipped(build(receive("X", "A", 9), ship("X", "A", 1, "a", "2026-12-24T00:00:00Z"), ship("X", "A", 1, "a", "2026-12-23T00:00:00Z")), "x")), ["2026-12-23", "2026-12-24"], "days in time order");
}
