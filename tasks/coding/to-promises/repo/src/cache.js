export function createCache(load) {
  const kept = new Map();
  const waiting = new Map();
  return {
    get(key, callback) {
      if (kept.has(key)) return void queueMicrotask(() => callback(null, kept.get(key)));
      if (waiting.has(key)) return void waiting.get(key).push(callback);
      waiting.set(key, [callback]);
      load(key, (error, result) => {
        const callbacks = waiting.get(key);
        waiting.delete(key);
        if (!error) kept.set(key, result);
        for (const each of callbacks) each(error, result);
      });
    },
    get size() { return kept.size; },
  };
}
