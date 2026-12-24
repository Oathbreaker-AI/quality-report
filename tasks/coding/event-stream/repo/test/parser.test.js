import assert from "node:assert/strict";
import { test } from "node:test";
import { EventStreamParser } from "../src/parser.js";

const bytes = (text) => new TextEncoder().encode(text);

test("two events in one piece", () => {
  const events = [];
  const parser = new EventStreamParser({ onEvent: (event) => events.push(event) });
  parser.push(bytes("id: 1\ndata: hello\n\nevent: done\ndata: a\ndata: b\n\n"));
  assert.deepEqual(events, [
    { type: "message", data: "hello", lastEventId: "1" },
    { type: "done", data: "a\nb", lastEventId: "1" },
  ]);
});
