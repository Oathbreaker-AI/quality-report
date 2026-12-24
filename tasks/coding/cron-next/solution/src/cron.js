const NAMES = {
  3: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  4: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"],
};
const LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];

function value(text, field) {
  if (/^\d+$/.test(text)) return Number(text);
  const index = NAMES[field]?.indexOf(text.toLowerCase()) ?? -1;
  if (index < 0) throw new SyntaxError(`Bad value ${text}`);
  return field === 3 ? index + 1 : index;
}

function parseField(text, field) {
  const [min, max] = LIMITS[field];
  const out = new Set();
  for (const item of text.split(",")) {
    const match = /^(\*|[a-z0-9]+(?:-[a-z0-9]+)?)(?:\/(\d+))?$/i.exec(item);
    if (!match) throw new SyntaxError(`Bad item ${item}`);
    const step = match[2] === undefined ? 1 : Number(match[2]);
    if (step < 1) throw new SyntaxError("Step below 1");
    let from = min;
    let to = max;
    if (match[1] !== "*") {
      const parts = match[1].split("-").map((part) => value(part, field));
      from = parts[0];
      to = parts.length > 1 ? parts[1] : match[2] === undefined ? from : max;
    }
    if (from < min || to > max || from > max || to < from) throw new SyntaxError(`Bad range ${item}`);
    for (let n = from; n <= to; n += step) out.add(field === 4 ? n % 7 : n);
  }
  return out;
}

export function nextRun(expression, after) {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) throw new SyntaxError("Five fields expected");
  const [minutes, hours, days, months, weekdays] = fields.map(parseField);
  const either = !fields[2].startsWith("*") && !fields[4].startsWith("*");
  const limit = new Date(after);
  limit.setUTCFullYear(limit.getUTCFullYear() + 8);
  const start = new Date(Math.floor(after.getTime() / 60000) * 60000 + 60000);
  const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  for (; day <= limit; day.setUTCDate(day.getUTCDate() + 1)) {
    if (!months.has(day.getUTCMonth() + 1)) continue;
    const a = days.has(day.getUTCDate());
    const b = weekdays.has(day.getUTCDay());
    if (!(either ? a || b : a && b)) continue;
    for (let h = 0; h < 24; h += 1) {
      if (!hours.has(h)) continue;
      for (let m = 0; m < 60; m += 1) {
        const at = new Date(day.getTime() + (h * 60 + m) * 60000);
        if (minutes.has(m) && at >= start && at <= limit) return at;
      }
    }
  }
  return null;
}
