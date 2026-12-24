# parseCsv(text, options)

Returns an array of objects, one per record, using the first record as the column names.

- `options.delimiter` is one character, `,` by default.
- A record ends at `\n`, `\r\n` or the end of the text. A line break at the very end of the text does not start another record. A lone `\r` is ordinary text.
- A leading byte order mark (U+FEFF) is dropped.
- A field that starts with `"` is quoted: it runs to the next `"` that is not doubled, `""` inside it stands for one `"`, and it may hold delimiters and line breaks, which are kept exactly as written.
- Unquoted fields are kept exactly as written, spaces included. A `"` inside an unquoted field is an error.
- A completely empty line (no characters at all) is skipped, wherever it is, except inside a quoted field.
- An unquoted empty field becomes `null`. A quoted empty field (`""`) becomes `""`.
- Empty text returns `[]`.

Errors are `CsvError` (exported, extends `Error`) with a numeric `line`: the line of the text, counting from 1, on which the problem is.
- a column name that appears twice, or is empty: line of the header record
- a record with more or fewer fields than the header: line on which the record starts
- anything other than a delimiter or a record end after a closing quote: that character's line
- a `"` inside an unquoted field: that character's line
- a quoted field that never closes: line on which the field starts

Every `\n` in the text starts a new line, also inside quoted fields. When a text has several problems, report the one that comes first in the text; a wrong field count is found at the end of its record.
