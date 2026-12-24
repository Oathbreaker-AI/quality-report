export function createCache(load) {
  const kept = new Map();
  const waiting = new Map();
  async function fetchOnce(key) {
    try {
      const result = await load(key);
      kept.set(key, result);
      return result;
    } finally {
      waiting.delete(key);
    }
  }
  return {
    get(key) {
      if (kept.has(key)) return Promise.resolve(kept.get(key));
      if (!waiting.has(key)) {
        let start;
        waiting.set(key, new Promise((resolve) => { start = resolve; }).then(() => fetchOnce(key)));
        start();
      }
      return waiting.get(key);
    },
    get size() { return kept.size; },
  };
}
