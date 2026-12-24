export class StockError extends Error {
  constructor(message) {
    super(message);
    this.name = "StockError";
  }
}
