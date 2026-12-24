import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { EventStreamParser } = await load("src/parser.js");
const bytes = (text) => new TextEncoder().encode(text);
function run(pieces, options = {}) {
  const events = [];
  const retries = [];
  const parser = new EventStreamParser({ onEvent: (event) => events.push({ ...event }), onRetry: (ms) => retries.push(ms), ...options });
  for (const piece of pieces) parser.push(typeof piece === "string" ? bytes(piece) : piece);
  return { events, retries, parser };
}
const message = (data, lastEventId = "", type = "message") => ({ type, data, lastEventId });
const text = "\uFEFFid: 1\r\ndata: h\u00e9llo \u{1F600}\r\n\r\n: note\revent:done\rdata: a\rdata:  b\r\rdata\n\nretry: 25\nid\ndata:x:y\n\n";
const expected = [message("h\u00e9llo \u{1F600}", "1"), message("a\n b", "1", "done"), message("", "1"), message("x:y", "")];
assert.deepEqual(run([text]).events, expected, "one piece");
assert.deepEqual(run([text]).retries, [25], "retry");
const all = bytes(text);
for (let size = 1; size <= 7; size += 1) {
  const pieces = [];
  for (let i = 0; i < all.length; i += size) pieces.push(all.slice(i, i + size));
  const { events, retries } = run(pieces);
  assert.deepEqual(events, expected, `pieces of ${size}`);
  assert.deepEqual(retries, [25], `retry, pieces of ${size}`);
}
assert.deepEqual(run(["data: a\r\r"]).events, [message("a")], "a carriage return ends the line at once");
assert.deepEqual(run(["data: a\r\n\r", "\ndata: b\n\n"]).events, [message("a"), message("b")], "a split CRLF is one line end");
assert.deepEqual(run(["data: a\r", new Uint8Array(0), "\n\n"]).events, [message("a")], "an empty piece between CR and LF");
assert.deepEqual(run(["event: x\n\ndata: a\n\n"]).events, [message("a")], "an event without data resets the type");
assert.deepEqual(run(["event: x\nevent\ndata: a\n\n"]).events, [message("a")], "an empty type is message");
assert.deepEqual(run(["id: 5\n\ndata: a\n\n"]).events, [message("a", "5")], "an id without data is kept");
assert.deepEqual(run(["id: 5\nid: a\0b\ndata: a\n\n"]).events, [message("a", "5")], "an id with a null is ignored");
assert.deepEqual(run(["retry: 1x\nretry:\nretry: -5\nretry: 010\n"]).retries, [10], "retry must be digits");
assert.deepEqual(run(["Data: a\n data: b\ndata : c\ndata: d\n\n"]).events, [message("d")], "field names are exact");
assert.deepEqual(run([new Uint8Array([100, 97, 116, 97, 58, 255, 10, 10])]).events, [message("\uFFFD")], "invalid bytes");
assert.deepEqual(run(["data: \uFEFFa\n\n"]).events, [message("\uFEFFa")], "only a leading byte order mark is dropped");
{
  const { events, parser } = run(["data: a\n"]);
  parser.end();
  assert.deepEqual(events, [], "an unfinished event is dropped");
  assert.throws(() => parser.push(bytes("\n")), Error, "push after end");
}
assert.deepEqual(run(["data: 1234\n\ndata: 12345\n\ndata: ok\n\n"], { maxEventBytes: 4 }).events, [message("1234"), message("ok")], "over the limit");
assert.deepEqual(run(["data: 12\ndata: 34\n\ndata: \u00e9\u00e9\n\ndata: \u00e9\u00e9x\n\n"], { maxEventBytes: 4 }).events, [message("\u00e9\u00e9")], "joined, in bytes");
{
  const { events, retries } = run(["event: big\ndata: 12345\nid: 9\nretry: 7\ndata: 1\n\ndata: a\n\n"], { maxEventBytes: 4 });
  assert.deepEqual(events, [message("a", "9")], "a dropped event still sets the id");
  assert.deepEqual(retries, [7], "and the retry time");
}
{
  const events = [];
  let fail = true;
  const parser = new EventStreamParser({ onEvent: (event) => { if (fail) { fail = false; throw new Error("boom"); } events.push({ ...event }); } });
  assert.throws(() => parser.push(bytes("event: x\ndata: a\n\ndata: b\n\nda")), /boom/, "the exception comes out");
  parser.push(bytes("ta: c\n\n"));
  assert.deepEqual(events, [message("b"), message("c")], "nothing after the failed event is lost");
}
assert.deepEqual(new EventStreamParser({ onEvent() {} }).push(bytes("retry: 5\n\n")), undefined, "onRetry is optional");
