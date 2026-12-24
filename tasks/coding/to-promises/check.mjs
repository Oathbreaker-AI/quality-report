import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createCache, findMissing, IncludeError, loadTemplate, render, renderAll } = await load("src/index.js");
const loose = [];
process.on("unhandledRejection", (error) => loose.push(error));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const soon = async (promise, name) => { const late = Symbol(); const value = await Promise.race([promise, wait(1500).then(() => late)]); assert.notEqual(value, late, `${name}: never ended`); return value; };
const failure = (promise) => promise.then((value) => assert.fail(`should have failed, got ${JSON.stringify(value)}`), (error) => error);
function disk(files, delay = () => 1) {
  const reads = [];
  let now = 0;
  const it = { reads, most: 0, async read(path) {
    reads.push(path);
    now += 1;
    it.most = Math.max(it.most, now);
    await wait(delay(path));
    now -= 1;
    if (!Object.hasOwn(files, path)) throw new Error(`no ${path}`);
    return files[path];
  } };
  return it;
}
const chain = async (promise, expected, name) => {
  const error = await soon(failure(promise), name);
  assert.ok(error instanceof IncludeError, `${name}: IncludeError, not ${error}`);
  assert.deepEqual(error.chain, expected, name);
  return error;
};

const files = { page: "{{include head}}\nHello {{name}}\n {{include head}}\n{{include foot}}", head: "== {{title}} ==\nx", foot: "{{include head}}\n{{nope}} {{toString}}" };
const values = { name: "$& {{title}}", title: "$1" };
{
  const it = disk(files);
  assert.equal(await soon(render(it, "page", values), "render"), "== $1 ==\nx\nHello $& {{title}}\n {{include head}}\n== $1 ==\nx\n{{nope}} {{toString}}", "values go in as they are");
  assert.deepEqual([...it.reads].sort(), ["foot", "head", "page"], "each path is read once");
  await render(it, "page", values);
  assert.equal(it.reads.length, 6, "separate renders share nothing");
}
{
  const it = disk({ a: "{{include b}}\n{{include c}}\n{{include d}}", b: "b", c: "c", d: "d" }, () => 10);
  assert.equal(await soon(render(it, "a", {}), "siblings"), "b\nc\nd");
  assert.equal(it.most, 3, "includes are read at the same time");
}
await chain(render(disk({ a: "{{include b}}", b: "x\n{{include c}}", c: "{{include b}}" }), "a", {}), ["a", "b", "c", "b"], "a circle");
await chain(render(disk({ a: "{{include a}}" }), "a", {}), ["a", "a"], "a template that includes itself");
await chain(render(disk({ a: "{{include b}}\n{{include c}}", b: "{{include c}}", c: "{{include b}}" }), "a", {}), ["a", "b", "c", "b"], "two branches into one circle");
{
  const it = disk({ a: "{{include slow}}\n{{include fast}}", ok: "" }, (path) => (path === "slow" ? 20 : 1));
  const error = await chain(render(it, "a", {}), ["a", "slow"], "the first in the text wins");
  assert.equal(error.cause.message, "no slow", "cause");
  await chain(render(disk({}), "zero", {}), ["zero"], "the first template is missing");
  const thrower = { read() { throw new Error("sync"); } };
  assert.equal((await chain(render(thrower, "a", {}), ["a"], "a disk that throws")).cause.message, "sync");
  assert.equal((await failure(loadTemplate(thrower, "a"))).message, "sync", "loadTemplate rejects");
}
{
  const pages = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`p${n}`, `{{include head}}\n${n}`]));
  const it = disk({ ...pages, head: "h" }, (path) => (path === "p1" ? 15 : 3));
  assert.deepEqual(await soon(renderAll(it, Object.keys(pages), {}, { limit: 2 }), "renderAll"), [1, 2, 3, 4, 5, 6].map((n) => `h\n${n}`), "in order");
  assert.equal(it.reads.filter((path) => path === "head").length, 1, "renderAll reads each path once");
  assert.ok(it.most <= 3, "the limit holds");
  assert.deepEqual(await soon(renderAll(it, [], {}), "nothing to render"), []);
  const wide = disk(Object.fromEntries("abcdef".split("").map((name) => [name, name])), () => 5);
  await renderAll(wide, [..."abcdef"], {});
  assert.equal(wide.most, 4, "four at once without a limit");
}
{
  const it = disk({ a: "a", c: "c", d: "d" }, (path) => (path === "a" ? 30 : path === "slow" ? 20 : 1));
  const started = Date.now();
  const error = await soon(failure(renderAll(it, ["slow", "gone", "a", "c", "d"], {}, { limit: 3 })), "renderAll with errors");
  assert.deepEqual(error.chain, ["slow"], "the earliest path wins, not the earliest failure");
  assert.ok(Date.now() - started >= 25, "waits for those already running");
  assert.deepEqual(it.reads, ["slow", "gone", "a"], "nothing new starts after a failure");
}
{
  const it = disk({ a: "{{include b}}\n{{include x}}\n{{include c}}", b: "{{include a}}\n{{include x}}", c: "{{include missing}}\n{{include c}}" });
  assert.deepEqual(await soon(findMissing(it, "a"), "findMissing"), ["missing", "x"], "sorted, once each");
  assert.equal(new Set(it.reads).size, it.reads.length, "findMissing reads each path once");
  assert.deepEqual(await soon(findMissing(disk({}), "q"), "findMissing on nothing"), ["q"]);
}
{
  let calls = 0;
  let fail = true;
  const cache = createCache(async (key) => { calls += 1; await wait(2); if (fail) throw new Error("no"); return key + 1; });
  const [x, y] = await Promise.allSettled([cache.get(1), cache.get(1)]);
  assert.deepEqual([calls, x.status, y.status, cache.size], [1, "rejected", "rejected", 0], "a shared failure");
  fail = false;
  assert.deepEqual([await cache.get(1), await cache.get(1), calls, cache.size], [2, 2, 2, 1], "failures aren't kept, results are");
  const thrower = createCache(() => { throw new Error("sync"); });
  assert.equal((await failure(thrower.get(1))).message, "sync", "a load that throws");
  assert.equal((await failure(thrower.get(1))).message, "sync", "and again");
  const pending = createCache(() => new Promise(() => {}));
  pending.get("k").catch?.(() => {});
  assert.equal(pending.size, 0, "a load in progress isn't a kept result");
}
{
  let called = 0;
  const old = () => { called += 1; };
  const it = disk({ a: "a" });
  await Promise.all([loadTemplate(it, "a", old), render(it, "a", {}, old), renderAll(it, ["a"], {}, {}, old), findMissing(it, "a", old)]);
  assert.equal(called, 0, "no callbacks any more");
}
await wait(20);
assert.deepEqual(loose, [], "no unhandled rejections");
