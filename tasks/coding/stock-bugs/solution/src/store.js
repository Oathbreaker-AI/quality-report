import { StockError } from "./errors.js";
import { Ledger } from "./ledger.js";
import { Reservations } from "./reservations.js";
import { normalizeSku } from "./sku.js";

export function createStore() {
  const stock = new Ledger();
  const reservations = new Reservations();
  const events = [];

  const onHand = (sku, warehouse) => stock.get(normalizeSku(sku), warehouse);
  const available = (sku, warehouse) => onHand(sku, warehouse) - reservations.totals.get(normalizeSku(sku), warehouse);

  function need(sku, warehouse, quantity) {
    if (available(sku, warehouse) < quantity) throw new StockError(`Not enough ${sku} in ${warehouse}`);
  }

  const handlers = {
    receive({ sku, warehouse, quantity }) {
      stock.add(sku, warehouse, quantity);
    },
    reserve({ sku, warehouse, quantity, order }) {
      need(sku, warehouse, quantity);
      reservations.reserve(order, sku, warehouse, quantity);
    },
    release({ order }) {
      reservations.release(order);
    },
    ship({ sku, warehouse, quantity, order }) {
      need(sku, warehouse, quantity - Math.min(quantity, reservations.reservedBy(order, sku, warehouse)));
      reservations.use(order, sku, warehouse, quantity);
      stock.add(sku, warehouse, -quantity);
    },
    move({ sku, from, to, quantity }) {
      need(sku, from, quantity);
      stock.add(sku, from, -quantity);
      stock.add(sku, to, quantity);
    },
  };

  return {
    events,
    onHand,
    available,
    apply(event) {
      const handler = handlers[event.type];
      if (!handler) throw new StockError(`Unknown event ${event.type}`);
      const entry = event.sku ? { ...event, sku: normalizeSku(event.sku) } : { ...event };
      handler(entry);
      events.push(entry);
    },
  };
}

export function replay(events) {
  const store = createStore();
  for (const event of events) store.apply(event);
  return store;
}
