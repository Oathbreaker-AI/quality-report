import { createCache } from "./cache.js";
import { IncludeError } from "./errors.js";
import { fill, loadTemplate } from "./template.js";

function expand(cache, path, values, chain, callback) {
  if (chain.includes(path)) return void queueMicrotask(() => callback(new IncludeError("Templates include each other", [...chain, path])));
  const here = [...chain, path];
  cache.get(path, (error, parts) => {
    if (error) return callback(new IncludeError("Can't read template", here, error));
    const out = new Array(parts.length);
    const errors = new Array(parts.length);
    let left = parts.filter((part) => part.include).length;
    const finish = () => {
      const first = errors.find(Boolean);
      if (first) callback(first);
      else callback(null, out.join("\n"));
    };
    parts.forEach((part, index) => {
      if (!part.include) {
        out[index] = fill(part.text, values);
        return;
      }
      expand(cache, part.include, values, here, (failed, text) => {
        if (failed) errors[index] = failed;
        else out[index] = text;
        left -= 1;
        if (left === 0) finish();
      });
    });
    if (left === 0 && !parts.some((part) => part.include)) finish();
  });
}

export function render(disk, path, values, callback) {
  const cache = createCache((key, done) => loadTemplate(disk, key, done));
  expand(cache, path, values, [], callback);
}

export function renderAll(disk, paths, values, options, callback) {
  const limit = options?.limit ?? 4;
  const cache = createCache((key, done) => loadTemplate(disk, key, done));
  const out = new Array(paths.length);
  const errors = new Array(paths.length);
  let next = 0;
  let running = 0;
  let failed = false;
  const step = () => {
    while (!failed && running < limit && next < paths.length) {
      const index = next;
      next += 1;
      running += 1;
      expand(cache, paths[index], values, [], (error, text) => {
        running -= 1;
        if (error) {
          failed = true;
          errors[index] = error;
        } else out[index] = text;
        step();
      });
    }
    if (running === 0 && (failed || next === paths.length)) {
      const first = errors.find(Boolean);
      if (first) callback(first);
      else callback(null, out);
    }
  };
  step();
}
