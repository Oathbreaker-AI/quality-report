export class CsvError extends Error {
  constructor(message, line) {
    super(`${message} (line ${line})`);
    this.name = "CsvError";
    this.line = line;
  }
}

export function parseCsv(text, options = {}) {
  const delimiter = options.delimiter ?? ",";
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1;
  let header = null;
  const rows = [];
  const breakAt = (at) => (text[at] === "\n" ? 1 : text[at] === "\r" && text[at + 1] === "\n" ? 2 : 0);
  while (i < text.length) {
    const empty = breakAt(i);
    if (empty) { i += empty; line += 1; continue; }
    const start = line;
    const fields = [];
    for (;;) {
      if (text[i] === '"') {
        const opened = line;
        let value = "";
        i += 1;
        for (;;) {
          if (i >= text.length) throw new CsvError("Quoted field never closes", opened);
          if (text[i] === '"') {
            if (text[i + 1] === '"') { value += '"'; i += 2; continue; }
            i += 1;
            break;
          }
          if (text[i] === "\n") line += 1;
          value += text[i];
          i += 1;
        }
        if (i < text.length && text[i] !== delimiter && !breakAt(i)) throw new CsvError("Text after a closing quote", line);
        fields.push(value);
      } else {
        let value = "";
        while (i < text.length && text[i] !== delimiter && !breakAt(i)) {
          if (text[i] === '"') throw new CsvError("Quote inside a plain field", line);
          value += text[i];
          i += 1;
        }
        fields.push(value === "" ? null : value);
      }
      if (text[i] === delimiter && i < text.length) { i += 1; continue; }
      break;
    }
    if (!header) {
      if (fields.some((name) => !name) || new Set(fields).size !== fields.length) throw new CsvError("Bad column names", start);
      header = fields;
    } else {
      if (fields.length !== header.length) throw new CsvError("Wrong number of fields", start);
      rows.push(Object.fromEntries(header.map((name, index) => [name, fields[index]])));
    }
    const end = breakAt(i);
    if (end) { i += end; line += 1; }
  }
  return rows;
}
