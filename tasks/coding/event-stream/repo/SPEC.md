# EventStreamParser

Reads a server-sent event stream that arrives in pieces of any size.

```js
const parser = new EventStreamParser({ onEvent, onRetry, maxEventBytes });
parser.push(chunk); // a Uint8Array
parser.end();
```

- The stream is UTF-8. A piece may end anywhere, also in the middle of a character or between `\r` and `\n`. Invalid bytes decode to U+FFFD. One leading byte order mark is dropped.
- Lines end at `\r\n`, `\n` or `\r`. An event is sent as soon as the blank line that ends it is known, without waiting for more input: a `\r` ends its line at once, and a `\n` that follows as the first character of a later piece belongs to it.
- A line that starts with `:` is a comment. Otherwise the field name is everything before the first `:` and the value everything after it, minus one leading space if there is one. A line with no `:` is a field with an empty value.
- `event` sets the event's type, `data` adds a line to its data, `id` sets the last event id (ignored if the value contains U+0000), and `retry` calls `onRetry` with the number at once if the value is only ASCII digits. Every other field is ignored.
- A blank line ends the event. If it had no `data` field at all, nothing is sent and the type is reset. Otherwise `onEvent({ type, data, lastEventId })` is called: `type` is `"message"` when it is empty or not set, and `data` is the data lines joined with `\n`. The last event id is kept for later events until another `id` replaces it.
- `end()` drops an event that no blank line has ended. After it, `push` throws an `Error`.
- `maxEventBytes` (optional): when the data of the current event, joined as above and counted in UTF-8 bytes, goes over it, the event is dropped: nothing is sent for it and its remaining lines still count as part of it. The next event starts clean. `id` and `retry` lines of a dropped event still work.
- An exception thrown by a callback comes out of `push`. The parser must stay usable: the next `push` goes on with the text right after the line that caused it, including what was left of the piece.

`onRetry` is optional.
