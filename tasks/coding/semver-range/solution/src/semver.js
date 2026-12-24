const NUM = "(?:0|[1-9]\\d*)";
const PART = `(?:${NUM}|\\d*[a-zA-Z-][0-9a-zA-Z-]*)`;
const TAIL = `(?:-(${PART}(?:\\.${PART})*))?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?`;
const FULL = new RegExp(`^(${NUM})\\.(${NUM})\\.(${NUM})${TAIL}$`);
const XNUM = `(${NUM}|[xX*])`;
const PARTIAL = new RegExp(`^${XNUM}(?:\\.${XNUM}(?:\\.${XNUM}${TAIL})?)?$`);

function parse(text) {
  const match = FULL.exec(text);
  return match && { n: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ? match[4].split(".") : [] };
}

function compare(a, b) {
  for (let i = 0; i < 3; i += 1) if (a.n[i] !== b.n[i]) return a.n[i] < b.n[i] ? -1 : 1;
  if (!a.pre.length || !b.pre.length) return (a.pre.length ? 0 : 1) - (b.pre.length ? 0 : 1);
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i += 1) {
    const [x, y] = [a.pre[i], b.pre[i]];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const [dx, dy] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (dx && dy) return Number(x) < Number(y) ? -1 : 1;
    if (dx !== dy) return dx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function partial(text) {
  const match = PARTIAL.exec(text);
  if (!match) throw new Error("bad version");
  const n = [];
  for (const part of match.slice(1, 4)) {
    if (part === undefined || /[xX*]/.test(part)) break;
    n.push(Number(part));
  }
  return { n, pre: n.length === 3 && match[4] ? match[4].split(".") : [] };
}

const floor = (p) => ({ n: [0, 1, 2].map((i) => p.n[i] ?? 0), pre: p.pre });
const bump = (n, at) => ({ n: [0, 1, 2].map((i) => (i < at ? n[i] : i === at ? n[i] + 1 : 0)), pre: ["0"] });

function expand(op, text) {
  const p = partial(text);
  const known = p.n.length;
  const low = floor(p);
  if (op === "~" || op === "^" || ((op === "" || op === "=") && known < 3)) {
    if (known === 0) return [[">=", low]];
    let at = known - 1;
    if (op === "~") at = Math.min(at, 1);
    if (op === "^") {
      const first = p.n.findIndex((part) => part > 0);
      at = first < 0 ? known - 1 : first;
    }
    return [[">=", low], ["<", bump(low.n, at)]];
  }
  if (known === 3) return [[op || "=", low]];
  if (known === 0) return op === ">" || op === "<" ? [["<", { n: [0, 0, 0], pre: ["0"] }]] : [[">=", low]];
  if (op === ">") return [[">=", { ...bump(low.n, known - 1), pre: [] }]];
  if (op === "<=") return [["<", bump(low.n, known - 1)]];
  if (op === "<") return [["<", { n: low.n, pre: ["0"] }]];
  return [[">=", low]];
}

function parseSet(text) {
  const set = { tests: [], opened: [] };
  const note = (version) => { const p = partial(version); if (p.pre.length) set.opened.push(p.n.join(".")); };
  const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text);
  if (hyphen) {
    note(hyphen[1]);
    note(hyphen[2]);
    set.tests.push([">=", floor(partial(hyphen[1]))], ...expand("<=", hyphen[2]));
    return set;
  }
  for (const item of text.replace(/(<=|>=|<|>|=|~|\^)\s+/g, "$1").split(/\s+/).filter(Boolean)) {
    const [, op, version] = /^(<=|>=|<|>|=|~|\^)?(.*)$/.exec(item);
    note(version);
    set.tests.push(...expand(op ?? "", version));
  }
  return set;
}

const OPS = { "=": (c) => c === 0, "<": (c) => c < 0, "<=": (c) => c <= 0, ">": (c) => c > 0, ">=": (c) => c >= 0 };

export function satisfies(version, range) {
  const parsed = parse(version);
  if (!parsed) return false;
  let sets;
  try { sets = range.split("||").map((text) => parseSet(text.trim())); } catch { return false; }
  return sets.some((set) => set.tests.every(([op, other]) => OPS[op](compare(parsed, other)))
    && (!parsed.pre.length || set.opened.includes(parsed.n.join("."))));
}
