import { normalizeSku } from "./sku.js";

export function lowStock(store, limits) {
  const rows = [];
  for (const [name, limit] of Object.entries(limits)) {
    const sku = normalizeSku(name);
    const available = store.available(sku);
    if (available && available < limit) rows.push({ sku, available, limit });
  }
  return rows.sort((a, b) => {
    const left = String(a.available / a.limit);
    const right = String(b.available / b.limit);
    return left < right ? -1 : left > right ? 1 : a.sku < b.sku ? -1 : 1;
  });
}

export function dailyShipped(store, sku) {
  const days = {};
  for (const event of store.events) {
    if (event.type !== "ship" || event.sku !== normalizeSku(sku)) continue;
    const day = event.at.slice(0, 10);
    days[day] = (days[day] ?? 0) + event.quantity;
  }
  return Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1)));
}
