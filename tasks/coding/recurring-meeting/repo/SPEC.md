# occurrences(rule, from, to)

Returns the start times of a repeating meeting as ISO strings in UTC (`2026-03-09T13:30:00.000Z`), in time order: every start at or after `from` and before `to` (both `Date`).

`rule` is `{ start, timeZone, every, weekdays, count, until, except }`.
- `start`: the first possible local date and time, `"2026-03-02T09:30"`, on the clock of `timeZone` (an IANA name such as `America/New_York`).
- `weekdays` (optional): an array of `"MO"`, `"TU"`, `"WE"`, `"TH"`, `"FR"`, `"SA"`, `"SU"`, in any order. Without it, the weekday of `start`.
- `every` (optional, 1 by default): only every n-th week counts. Weeks run Monday to Sunday, and the week of `start` is the first.
- `count` (optional): the meeting takes place this many times in all, counted from `start` whatever `from` is.
- `until` (optional): a local date, `"2026-04-30"`. The last day on which it can take place.
- `except` (optional): an array of local dates on which it doesn't take place. These still use up `count`.

The meeting keeps its local time when the clocks change. Days before `start` never count, so if `start` isn't on one of the `weekdays`, the first meeting is on the next one that is.

- When the clocks go forward and the local time doesn't exist that day, the meeting moves later by the length of the gap: 02:30 becomes 03:30 in New York. It stays on its own date for `until` and `except`.
- When the clocks go back and the local time comes twice, the first one counts.

Without `count` and `until` the meeting never ends; `from` may be many years after `start`. The answer must not depend on the time zone of the computer.
