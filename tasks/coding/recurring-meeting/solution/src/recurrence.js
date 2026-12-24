const DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const DAY = 86_400_000;

function offsetAt(formatter, time) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(time)).map((part) => [part.type, Number(part.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - time;
}

// The first instant that shows this local time; inside a gap, the offset from before it.
function toInstant(formatter, local) {
  const before = offsetAt(formatter, local - DAY);
  const after = offsetAt(formatter, local + DAY);
  const early = local - before;
  if (offsetAt(formatter, early) === before) return early;
  const late = local - after;
  if (offsetAt(formatter, late) === after) return late;
  return early;
}

export function occurrences(rule, from, to) {
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: rule.timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const start = Date.parse(`${rule.start}Z`);
  const firstDay = Math.floor(start / DAY) * DAY;
  const clock = start - firstDay;
  const weekday = (day) => (new Date(day).getUTCDay() + 6) % 7;
  const wanted = rule.weekdays ? new Set(rule.weekdays.map((name) => DAYS.indexOf(name))) : new Set([weekday(firstDay)]);
  const monday = firstDay - weekday(firstDay) * DAY;
  const except = new Set(rule.except ?? []);
  const until = rule.until ? Date.parse(`${rule.until}T00:00Z`) : Infinity;
  const out = [];
  let used = 0;
  for (let week = monday; week <= Math.min(until, to.getTime() + 2 * DAY); week += (rule.every ?? 1) * 7 * DAY) {
    for (let index = 0; index < 7; index += 1) {
      const day = week + index * DAY;
      if (!wanted.has(index) || day < firstDay || day > until) continue;
      used += 1;
      if (used > (rule.count ?? Infinity)) return out;
      if (except.has(new Date(day).toISOString().slice(0, 10)) || day < from.getTime() - 3 * DAY) continue;
      const time = toInstant(formatter, day + clock);
      if (time >= from.getTime() && time < to.getTime()) out.push(new Date(time).toISOString());
    }
  }
  return out;
}
