import { createCache } from "./cache.js";
import { loadTemplate } from "./template.js";

export function findMissing(disk, path, callback) {
  const cache = createCache((key, done) => loadTemplate(disk, key, done));
  const seen = new Set();
  const missing = [];
  let left = 0;
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    left += 1;
    cache.get(name, (error, parts) => {
      if (error) missing.push(name);
      else for (const part of parts) if (part.include) visit(part.include);
      left -= 1;
      if (left === 0) callback(null, missing.sort());
    });
  };
  visit(path);
}
