export class PatchError extends Error {
  constructor(message, hunk) {
    super(`${message} (hunk ${hunk})`);
    this.name = "PatchError";
    this.hunk = hunk;
  }
}

const split = (text) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];

function parse(patch) {
  const lines = split(patch);
  const bare = (line) => line.replace(/\r?\n$/, "");
  const hunks = [];
  let i = lines.findIndex((line) => line.startsWith("@@"));
  if (i < 0) throw new PatchError("No hunks", 0);
  while (i < lines.length) {
    if (bare(lines[i]) === "") { i += 1; continue; }
    if (!lines[i].startsWith("@@")) throw new PatchError("Unexpected line", hunks.length);
    const number = hunks.length + 1;
    const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/.exec(bare(lines[i]));
    if (!header) throw new PatchError("Bad header", number);
    const hunk = { number, start: Number(header[1]), before: [], after: [] };
    let left = Number(header[2] ?? 1);
    let right = Number(header[4] ?? 1);
    const zero = left === 0;
    i += 1;
    let last = [];
    const marker = () => {
      if (i < lines.length && lines[i].startsWith("\\")) {
        for (const list of last) list.push(list.pop().replace(/\r?\n$/, ""));
        i += 1;
      }
    };
    while (left > 0 || right > 0) {
      const line = lines[i];
      if (line === undefined) throw new PatchError("Hunk cut short", number);
      const empty = bare(line) === "";
      const sign = empty ? " " : line[0];
      const body = empty ? line : line.slice(1);
      if (sign === " " && left > 0 && right > 0) { hunk.before.push(body); hunk.after.push(body); last = [hunk.before, hunk.after]; left -= 1; right -= 1; }
      else if (sign === "-" && left > 0) { hunk.before.push(body); last = [hunk.before]; left -= 1; }
      else if (sign === "+" && right > 0) { hunk.after.push(body); last = [hunk.after]; right -= 1; }
      else throw new PatchError("Bad hunk line", number);
      i += 1;
      marker();
    }
    hunk.index = zero ? hunk.start : hunk.start - 1;
    hunks.push(hunk);
  }
  return hunks;
}

export function applyPatch(text, patch) {
  const hunks = parse(patch);
  const source = split(text);
  const ended = source.filter((line) => line.endsWith("\n"));
  if (ended.length && ended.every((line) => line.endsWith("\r\n"))) {
    const crlf = (line) => line.replace(/\r?\n$/, "\r\n");
    for (const hunk of hunks) { hunk.before = hunk.before.map(crlf); hunk.after = hunk.after.map(crlf); }
  }
  const out = [];
  let done = 0;
  let shift = 0;
  for (const hunk of hunks) {
    const size = hunk.before.length;
    const fits = (at) => at >= done && at + size <= source.length && hunk.before.every((line, k) => source[at + k] === line);
    const wanted = hunk.index + shift;
    let at = -1;
    if (size === 0) at = wanted >= done && wanted <= source.length ? wanted : -1;
    else {
      for (let away = 0; away <= source.length + Math.abs(wanted) && at < 0; away += 1) {
        if (fits(wanted + away)) at = wanted + away;
        else if (fits(wanted - away)) at = wanted - away;
      }
    }
    if (at < 0) throw new PatchError("No place found", hunk.number);
    shift = at - hunk.index;
    out.push(...source.slice(done, at), ...hunk.after);
    done = at + size;
  }
  return [...out, ...source.slice(done)].join("");
}
