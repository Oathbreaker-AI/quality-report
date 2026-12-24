const ABSENT = Symbol("absent");
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const clone = (value) => (value === ABSENT ? ABSENT : structuredClone(value));

function equal(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, index) => equal(item, b[index]));
  if (!isObject(a) || !isObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function byId(list) {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  for (const item of list) {
    if (!isObject(item) || !["string", "number"].includes(typeof item.id) || map.has(item.id)) return null;
    map.set(item.id, item);
  }
  return map;
}

const entries = (value) => new Map(Object.keys(value).map((key) => [key, value[key]]));

function mergeMaps(base, ours, theirs, path, name, conflicts) {
  const out = new Map();
  const visit = (key) => {
    const value = mergeValue(base.has(key) ? base.get(key) : ABSENT, ours.has(key) ? ours.get(key) : ABSENT, theirs.has(key) ? theirs.get(key) : ABSENT, `${path}/${name(key)}`);
    return value;
  };
  const late = new Map();
  for (const key of new Set([...ours.keys(), ...theirs.keys(), ...base.keys()])) {
    const result = visit(key);
    if (result.value === ABSENT) late.set(key, result.conflicts);
    else {
      out.set(key, result.value);
      conflicts.push(...result.conflicts);
    }
  }
  for (const key of base.keys()) conflicts.push(...(late.get(key) ?? []));
  return out;
}

function mergeValue(base, ours, theirs, path) {
  const conflicts = [];
  if (equal(ours, theirs)) return { value: clone(ours), conflicts };
  if (equal(ours, base)) return { value: clone(theirs), conflicts };
  if (equal(theirs, base)) return { value: clone(ours), conflicts };
  if (isObject(ours) && isObject(theirs) && (isObject(base) || base === ABSENT)) {
    const escape = (key) => key.replaceAll("~", "~0").replaceAll("/", "~1");
    const merged = mergeMaps(entries(base === ABSENT ? {} : base), entries(ours), entries(theirs), path, escape, conflicts);
    const value = {};
    for (const [key, item] of merged) Object.defineProperty(value, key, { value: item, enumerable: true, configurable: true, writable: true });
    return { value, conflicts };
  }
  const maps = [base, ours, theirs].map((list) => (list === ABSENT ? null : byId(list)));
  if (maps.every(Boolean)) {
    const escape = (id) => `id=${String(id).replaceAll("~", "~0").replaceAll("/", "~1")}`;
    return { value: [...mergeMaps(...maps, path, escape, conflicts).values()], conflicts };
  }
  const conflict = { path };
  for (const [side, value] of Object.entries({ base, ours, theirs })) if (value !== ABSENT) conflict[side] = clone(value);
  return { value: clone(ours), conflicts: [conflict] };
}

export function merge(base, ours, theirs) {
  return mergeValue(base, ours, theirs, "");
}
