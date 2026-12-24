import { createCache } from "./cache.js";
import { IncludeError } from "./errors.js";
import { fill, loadTemplate } from "./template.js";

async function expand(cache, path, values, chain) {
  const here = [...chain, path];
  if (chain.includes(path)) throw new IncludeError("Templates include each other", here);
  let parts;
  try { parts = await cache.get(path); } catch (error) { throw new IncludeError("Can't read template", here, error); }
  const results = await Promise.allSettled(parts.map((part) => (part.include ? expand(cache, part.include, values, here) : fill(part.text, values))));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
  return results.map((result) => result.value).join("\n");
}

const fresh = (disk) => createCache((key) => loadTemplate(disk, key));

export async function render(disk, path, values) {
  return expand(fresh(disk), path, values, []);
}

export async function renderAll(disk, paths, values, options) {
  const cache = fresh(disk);
  const out = new Array(paths.length);
  const errors = new Array(paths.length);
  let next = 0;
  let failed = false;
  async function worker() {
    while (!failed && next < paths.length) {
      const index = next;
      next += 1;
      try { out[index] = await expand(cache, paths[index], values, []); } catch (error) { failed = true; errors[index] = error; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(options?.limit ?? 4, paths.length) }, worker));
  const first = errors.find(Boolean);
  if (first) throw first;
  return out;
}
