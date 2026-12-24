# nextRun(expression, after)

Returns the first `Date` strictly after `after` (a `Date`) that matches a five-field cron expression. All times are UTC. Seconds and milliseconds of the result are 0.

Fields, separated by one or more spaces: minute (0-59), hour (0-23), day of month (1-31), month (1-12), day of week (0-7, where both 0 and 7 are Sunday).

Each field is a comma-separated list. An item is one of:
- `*` every value
- `n` one value
- `a-b` a range, both ends included
- `*/s` or `a-b/s` every s-th value, counted from the start of the range
- `n/s` the same as `n-<field maximum>/s`

Months and weekdays may also be three-letter English names in any case (`jan`, `MON`), in lists and ranges too.

Days: when both day of month and day of week are restricted (neither field starts with `*`), a day matches if **either** field matches. Otherwise both have to match.

Throw a `SyntaxError` for anything else: a wrong number of fields, a value outside its field, a step below 1, or a range whose end is before its start.

Return `null` if nothing matches in the eight years after `after`.
