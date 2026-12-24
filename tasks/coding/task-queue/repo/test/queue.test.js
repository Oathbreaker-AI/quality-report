import assert from "node:assert/strict";
import { test } from "node:test";
import { createQueue } from "../src/queue.js";

test("runs at most two at a time and keeps results apart", async () => {
  const queue = createQueue({ concurrency: 2 });
  let now = 0;
  let most = 0;
  const job = (value) => async () => {
    now += 1;
    most = Math.max(most, now);
    await new Promise((done) => setTimeout(done, 5));
    now -= 1;
    return value;
  };
  assert.deepEqual(await Promise.all([1, 2, 3, 4].map((value) => queue.add(job(value)))), [1, 2, 3, 4]);
  assert.equal(most, 2);
});

test("tries again", async () => {
  let calls = 0;
  const queue = createQueue({ retries: 2 });
  assert.equal(await queue.add(async () => { calls += 1; if (calls < 3) throw new Error("no"); return "yes"; }), "yes");
});
