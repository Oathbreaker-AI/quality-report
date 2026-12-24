export function createQueue({ concurrency = 1, retries = 0, backoff = () => 0 } = {}) {
  const line = [];
  const jobs = new Set();
  const keys = new Map();
  let idlers = [];
  let running = 0;
  let resting = 0;
  let closed = null;
  let planned = false;

  function plan() {
    if (planned) return;
    planned = true;
    queueMicrotask(() => {
      planned = false;
      while (running < concurrency && line.length) start(line.shift());
      settle();
    });
  }

  function settle() {
    if (running || resting || line.length) return;
    const waiting = idlers;
    idlers = [];
    for (const done of waiting) done();
  }

  function enter(item, front) {
    const at = line.findIndex((other) => (front ? other.priority <= item.priority : other.priority < item.priority));
    line.splice(at < 0 ? line.length : at, 0, item);
    plan();
  }

  function finish(item, how, value) {
    if (item.finished) return;
    item.finished = true;
    jobs.delete(item);
    if (item.key !== undefined && keys.get(item.key) === item.promise) keys.delete(item.key);
    item.signal?.removeEventListener("abort", item.onAbort);
    item[how](value);
  }

  function cancel(item, reason) {
    if (item.finished) return;
    const at = line.indexOf(item);
    if (at >= 0) line.splice(at, 1);
    if (item.timer !== undefined) { clearTimeout(item.timer); item.timer = undefined; resting -= 1; }
    finish(item, "reject", reason);
    item.controller?.abort(reason);
    plan();
  }

  async function start(item) {
    running += 1;
    item.attempt += 1;
    item.controller = new AbortController();
    let failed = false;
    let value;
    try { value = await item.job(item.controller.signal); } catch (error) { failed = true; value = error; }
    running -= 1;
    item.controller = null;
    if (!item.finished) {
      if (!failed) finish(item, "resolve", value);
      else if (item.attempt > retries) finish(item, "reject", value);
      else rest(item, value);
    }
    plan();
  }

  function rest(item, error) {
    let ms;
    try { ms = backoff(item.attempt, error); } catch (thrown) { finish(item, "reject", thrown); return; }
    if (!(ms > 0)) { enter(item, true); return; }
    resting += 1;
    item.timer = setTimeout(() => {
      item.timer = undefined;
      resting -= 1;
      enter(item, true);
    }, ms);
  }

  return {
    add(job, { priority = 0, key, signal } = {}) {
      if (closed) return Promise.reject(closed.reason);
      if (key !== undefined && keys.has(key)) return keys.get(key);
      if (signal?.aborted) return Promise.reject(signal.reason);
      const item = { job, priority, key, signal, attempt: 0, finished: false };
      item.promise = new Promise((resolve, reject) => { item.resolve = resolve; item.reject = reject; });
      item.onAbort = () => cancel(item, signal.reason);
      signal?.addEventListener("abort", item.onAbort, { once: true });
      if (key !== undefined) keys.set(key, item.promise);
      jobs.add(item);
      enter(item, false);
      return item.promise;
    },
    idle() {
      if (!running && !resting && !line.length) return Promise.resolve();
      return new Promise((done) => { idlers.push(done); });
    },
    close(reason = new Error("closed")) {
      if (closed) return;
      closed = { reason };
      for (const item of [...jobs]) cancel(item, reason);
    },
    get size() { return line.length + resting; },
    get running() { return running; },
  };
}
