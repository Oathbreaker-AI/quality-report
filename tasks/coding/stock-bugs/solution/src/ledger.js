// Quantities per SKU and warehouse.
export class Ledger {
  constructor() {
    this.rows = new Map();
  }

  key(sku, warehouse) {
    return `${sku}|${warehouse}`;
  }

  get(sku, warehouse) {
    if (warehouse !== undefined) return this.rows.get(this.key(sku, warehouse)) ?? 0;
    let total = 0;
    for (const [key, quantity] of this.rows) {
      if (key.startsWith(`${sku}|`)) total += quantity;
    }
    return total;
  }

  add(sku, warehouse, quantity) {
    const next = this.get(sku, warehouse) + quantity;
    if (next) this.rows.set(this.key(sku, warehouse), next);
    else this.rows.delete(this.key(sku, warehouse));
  }
}
