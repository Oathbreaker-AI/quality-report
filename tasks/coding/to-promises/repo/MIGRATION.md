# From callbacks to promises

Today every function here takes a `(error, result)` callback as its last argument. After the move:

- `loadTemplate(disk, path)`, `render(disk, path, values)`, `renderAll(disk, paths, values, options)` and `findMissing(disk, path)` return promises for what the callback used to get, and take no callback any more.
- `createCache(load)` returns `{ get(key), size }`, where `load(key)` and `get(key)` return promises.
- `disk.read(path)` returns a promise for the text and may also throw. It is passed in by the caller, so there is nothing to change on that side.
- Errors keep their classes and fields. Functions never throw; they reject.

## Behaviour to keep

**Templates.** A line that is exactly `{{include name}}`, with nothing around it, is replaced by that template's lines. `{{key}}` anywhere else is replaced by `String(values[key])` if `values` has that key itself, and stays as it is if not. Values are put in as they are: a value that looks like `{{key}}` or `$&` isn't replaced again.

**Reads.** All includes of one template are read at the same time, not one after another. During one `render`, one `renderAll` or one `findMissing`, no path is read twice, also not when it is asked for again while the first read is still going on. Two separate calls share nothing.

**Cycles.** When templates include each other in a circle, `render` fails with an `IncludeError` whose `chain` is the path from the first template to the repeated one, such as `["a", "b", "c", "b"]`. This also holds when several branches reach the circle at the same time. Including one template twice without a circle is fine.

**A missing template.** When a read fails, `render` fails with an `IncludeError` whose `chain` goes from the first template to the one that couldn't be read, and whose `cause` is the original error. If several fail, the one that comes first in the text wins, whichever failed first.

**`renderAll`** returns the texts in the order of `paths`. At most `options.limit` renders (4 by default) run at once. Once one has failed no new one starts, and the promise rejects only when those already running have ended, with the error of the earliest path in `paths` that failed.

**`findMissing`** returns the paths that couldn't be read, sorted, each once. Circles are no problem for it.

**The cache** keeps results, and requests for a key that is being loaded share that load. A failed load isn't kept: the next `get` tries again. `size` is the number of results kept.
