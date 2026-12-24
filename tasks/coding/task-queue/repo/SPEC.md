# createQueue(options)

Runs async jobs a few at a time.

```js
const queue = createQueue({ concurrency: 2, retries: 1, backoff: (attempt) => 100 * attempt });
const result = await queue.add((signal) => work(signal), { priority: 5, key: "a", signal });
await queue.idle();
queue.close();
```

**Options:** `concurrency` (1 or more, 1 by default), `retries` (extra attempts after the first, 0 by default), `backoff(attempt, error)` (milliseconds to wait before attempt number `attempt + 1`, where `attempt` counts from 1; no wait by default).

**`add(job, options)`** returns a promise for the job's result. It never throws itself.
- `add` never calls `job` before it returns, even when there is room.
- Waiting jobs start by `priority`, highest first (0 by default), and in the order they were added within one priority.
- `job` gets an `AbortSignal`. A job that throws, or returns a promise that rejects, has failed. Something that isn't a promise is a result.
- A failed job is tried again while it has retries left. While it waits for its backoff it takes up no place, and when the wait is over it goes back in line in front of the waiting jobs of its own priority. If several do, the one whose wait ended last goes first.
- When the last attempt fails, the promise rejects with that attempt's error.
- `key`: while a job with a key is unfinished (waiting, running or in backoff), another `add` with the same key doesn't run its job and gets the same promise. Once it is finished, the key is free again. By the time the promise's own `then` callbacks run, the key is free.
- `signal`: an `AbortSignal` that cancels the job. A job that is waiting or in backoff is dropped and never starts (again). A running job has the signal it was given aborted with the same reason, and is never retried. In all cases the promise rejects with the signal's `reason` at once, without waiting for the job to stop, but a running job keeps its place until it has really ended. If the signal is already aborted, the job never runs. With `key`, only the first `add`'s signal counts.

**`idle()`** returns a promise that resolves once no job is waiting, running or in backoff. It resolves right away if that is so now. A cancelled job that hasn't ended yet still counts as running.

**`close(reason)`** cancels every job as its own signal would, with `reason`, or with an `Error` with the message `closed` if there is none. Later `add` calls reject with the same reason, and `job` isn't called. Closing again does nothing.

**`size`** is the number of jobs that are waiting or in backoff, **`running`** the number that hold a place.

One job's failure never affects the others, and no promise the queue makes for its own use may cause an unhandled rejection.
