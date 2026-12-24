import { Ledger } from "./ledger.js";

// What each order has reserved, plus a running total per SKU and warehouse.
export class Reservations {
  constructor() {
    this.totals = new Ledger();
    this.orders = new Map();
  }

  reserve(order, sku, warehouse, quantity) {
    const lines = this.orders.get(order) ?? [];
    lines.push({ sku, warehouse, quantity });
    this.orders.set(order, lines);
    this.totals.add(sku, warehouse, quantity);
  }

  reservedBy(order, sku, warehouse) {
    const line = (this.orders.get(order) ?? []).find((item) => item.sku === sku && item.warehouse === warehouse);
    return line ? line.quantity : 0;
  }

  // Takes up to `quantity` off the order's lines and returns how much it took.
  use(order, sku, warehouse, quantity) {
    let left = quantity;
    for (const line of this.orders.get(order) ?? []) {
      if (line.sku !== sku || line.warehouse !== warehouse) continue;
      const taken = Math.min(line.quantity, left);
      line.quantity -= taken;
      left -= taken;
      this.totals.add(sku, warehouse, -taken);
    }
    return quantity - left;
  }

  release(order) {
    const lines = this.orders.get(order) ?? [];
    lines.forEach((line, index) => {
      this.totals.add(line.sku, line.warehouse, -line.quantity);
      lines.splice(index, 1);
    });
    if (!lines.length) this.orders.delete(order);
  }
}
