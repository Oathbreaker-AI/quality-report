import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createQueue } = await load("src/queue.js");
const loose = [];
process.on("unhandledRejection", (error) => loose.push(error));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const gate = () => { let open; let fail; const promise = new Promise((a, b) => { open = a; fail = b; }); return { promise, open, fail }; };
const failure = (promise) => promise.then((value) => assert.fail(`should have failed, got ${value}`), (error) => error);
const soon = async (promise, name) => { const late = Symbol(); const value = await Promise.race([promise, wait(500).then(() => late)]); assert.notEqual(value, late, `${name}: took too long`); return value; };

{
  const queue = createQueue();
  let called = false;
  const promise = queue.add(() => { called = true; return 7; });
  assert.equal(called, false, "add doesn't call the job itself");
  assert.equal(await soon(promise, "plain value"), 7, "a plain value is a result");
  assert.equal((await failure(queue.add(() => { throw new Error("sync"); }))).message, "sync", "a job that throws");
  await soon(queue.idle(), "idle when nothing runs");
}
{
  const queue = createQueue();
  const hold = gate();
  const order = [];
  const job = (name) => () => { order.push(name); };
  const held = queue.add(() => hold.promise);
  await wait(2);
  const all = [held, queue.add(job("a")), queue.add(job("b"), { priority: 1 }), queue.add(job("c"), { priority: 1 }), queue.add(job("d"), { priority: -1 }), queue.add(job("e"))];
  await wait(5);
  assert.deepEqual([queue.running, queue.size], [1, 5], "running and size");
  hold.open();
  await soon(Promise.all(all), "priorities");
  assert.deepEqual(order, ["b", "c", "a", "e", "d"], "priority, then order");
  assert.deepEqual([queue.running, queue.size], [0, 0], "nothing left");
}
{
  const seen = [];
  const queue = createQueue({ retries: 2, backoff: (attempt, error) => { seen.push([attempt, error.message]); return 1; } });
  let calls = 0;
  const error = await soon(failure(queue.add(async () => { calls += 1; throw new Error(`no ${calls}`); })), "retries");
  assert.equal(error.message, "no 3", "the last error");
  assert.deepEqual(seen, [[1, "no 1"], [2, "no 2"]], "backoff arguments");
}
{
  const queue = createQueue({ retries: 1, backoff: () => 30 });
  const order = [];
  let first = true;
  const hold = gate();
  const flaky = queue.add(async () => { order.push("flaky"); if (first) { first = false; throw new Error("once"); } });
  const b = queue.add(async () => { order.push("b"); await hold.promise; });
  const c = queue.add(() => { order.push("c"); });
  await wait(10);
  assert.deepEqual(order, ["flaky", "b"], "backoff takes up no place");
  assert.deepEqual([queue.running, queue.size], [1, 2], "backoff counts in size");
  await wait(40);
  hold.open();
  await soon(Promise.all([flaky, b, c]), "after backoff");
  assert.deepEqual(order, ["flaky", "b", "flaky", "c"], "a retry goes in front");
}
{
  const queue = createQueue();
  const hold = gate();
  let calls = 0;
  const job = () => { calls += 1; return hold.promise; };
  const a = queue.add(job, { key: "k" });
  const b = queue.add(job, { key: "k" });
  assert.equal(a, b, "same promise");
  hold.open(calls);
  await a;
  let again = 0;
  await queue.add(() => { again += 1; }, { key: "k" });
  assert.deepEqual([calls, again], [1, 1], "the key is free afterwards");
  const failed = queue.add(() => { throw new Error("x"); }, { key: "k" });
  await failure(failed);
  assert.equal(await soon(queue.add(() => "ok", { key: "k" }), "key after failure"), "ok");
}
{
  const queue = createQueue({ retries: 3 });
  const stop = new AbortController();
  const hold = gate();
  let inner;
  let calls = 0;
  const running = queue.add((signal) => { calls += 1; inner = signal; return hold.promise; }, { signal: stop.signal });
  let nextRan = false;
  const next = queue.add(() => { nextRan = true; });
  await wait(5);
  const reason = new Error("stop");
  stop.abort(reason);
  assert.equal(await soon(failure(running), "cancel a running job"), reason, "rejects with the reason");
  assert.deepEqual([inner.aborted, inner.reason], [true, reason], "the job's signal");
  await wait(5);
  assert.deepEqual([nextRan, queue.running], [false, 1], "it keeps its place until it ends");
  let idle = false;
  queue.idle().then(() => { idle = true; });
  await wait(5);
  assert.equal(idle, false, "and still counts for idle");
  hold.fail(new Error("late"));
  await soon(next, "the next job");
  await wait(5);
  assert.deepEqual([calls, idle], [1, true], "no retry after cancelling");
}
{
  const queue = createQueue({ retries: 1, backoff: () => 20 });
  const hold = gate();
  const first = queue.add(() => hold.promise);
  const stop = new AbortController();
  let ran = 0;
  const waiting = queue.add(() => { ran += 1; }, { signal: stop.signal });
  await wait(2);
  stop.abort("enough");
  assert.equal(await soon(failure(waiting), "cancel a waiting job"), "enough");
  assert.equal(queue.size, 0, "gone from the line");
  hold.open();
  await first;
  const stopAgain = new AbortController();
  const resting = queue.add(() => { ran += 1; throw new Error("x"); }, { signal: stopAgain.signal });
  await wait(5);
  stopAgain.abort("rest");
  assert.equal(await soon(failure(resting), "cancel in backoff"), "rest");
  await soon(queue.idle(), "idle after cancelling in backoff");
  await wait(30);
  assert.equal(ran, 1, "never starts again");
  const early = queue.add(() => { ran += 1; }, { signal: AbortSignal.abort("before") });
  assert.equal(await soon(failure(early), "already aborted"), "before");
  await wait(2);
  assert.equal(ran, 1, "never runs");
}
{
  const queue = createQueue({ concurrency: 1 });
  const hold = gate();
  let inner;
  const running = failure(queue.add((signal) => { inner = signal; return hold.promise; }));
  const waiting = failure(queue.add(() => 1));
  await wait(2);
  queue.close();
  const [a, b] = await soon(Promise.all([running, waiting]), "close");
  assert.ok(a instanceof Error && a.message === "closed" && a === b, "closed error");
  assert.equal(inner.aborted, true, "running jobs are told");
  queue.close(new Error("again"));
  let ran = false;
  assert.equal(await soon(failure(queue.add(() => { ran = true; })), "add after close"), a, "same reason");
  assert.equal(ran, false);
  hold.open();
  await soon(queue.idle(), "idle after close");
}
{
  const queue = createQueue({ concurrency: 3 });
  queue.add(() => { throw new Error("mine"); }).catch(() => {});
  assert.equal(await soon(queue.add(() => 5), "others go on"), 5);
  await queue.idle();
}
await wait(20);
assert.deepEqual(loose, [], "no unhandled rejections");
