import { createCache } from "./cache.js";
import { loadTemplate } from "./template.js";

export async function findMissing(disk, path) {
  const cache = createCache((key) => loadTemplate(disk, key));
  const seen = new Set();
  const missing = [];
  async function visit(name) {
    if (seen.has(name)) return;
    seen.add(name);
    let parts;
    try { parts = await cache.get(name); } catch { missing.push(name); return; }
    await Promise.all(parts.filter((part) => part.include).map((part) => visit(part.include)));
  }
  await visit(path);
  return missing.sort();
}
