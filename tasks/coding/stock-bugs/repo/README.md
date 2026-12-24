# Stock

Keeps track of what is in our warehouses.

- `createStore()` returns a store. Every change goes through `store.apply(event)`, and `store.events` holds all applied events in order. `replay(events)` builds an equal store from them. `apply` never changes the event it is given.
- Events: `{ type: "receive", sku, warehouse, quantity, at }`, `{ type: "ship", sku, warehouse, quantity, order, at }`, `{ type: "reserve", sku, warehouse, quantity, order, at }`, `{ type: "release", order, at }` and `{ type: "move", sku, from, to, quantity, at }`. `at` is an ISO time in UTC, and quantities are whole numbers above 0.
- `store.onHand(sku, warehouse)` is what is physically there. `store.available(sku, warehouse)` is that minus what is reserved. Both are totals over all warehouses when `warehouse` is left out.
- An order can reserve several SKUs, and the same SKU more than once; it adds up. `release` frees everything the order still has reserved.
- `ship` uses up the order's own reservation of that SKU in that warehouse first. Whatever goes beyond it has to be available. `reserve` and `move` need the quantity to be available.
- An event that isn't possible throws a `StockError` and changes nothing: no quantity, no reservation, no entry in `store.events`.
- SKUs are compared without regard to case and to spaces around them. Reports show them in upper case.
- `lowStock(store, limits)` returns `[{ sku, available, limit }]` for the SKUs in `limits` (`{ sku: limit }`) whose total available quantity is below the limit, including those we have never had. The emptiest come first, compared by available ÷ limit, and SKUs in alphabetical order when equal.
- `dailyShipped(store, sku)` returns `{ "2026-12-23": 5 }`: shipped quantities per UTC day, days in time order.
