import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const repo = process.argv[2];
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { merge } = await load("src/merge.js");
const copy = (value) => JSON.parse(JSON.stringify(value));
const freeze = (value) => { if (value && typeof value === "object") { Object.freeze(value); Object.values(value).forEach(freeze); } return value; };
function same(base, ours, theirs, value, conflicts, name) {
  const inputs = [base, ours, theirs].map((input) => freeze(copy(input)));
  const result = merge(...inputs);
  assert.equal(JSON.stringify(result.value), JSON.stringify(value), `${name}: value`);
  assert.deepEqual(result.conflicts, conflicts, `${name}: conflicts`);
}
same({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 }, { a: 2, b: 3 }, [], "different keys");
same({ a: 1 }, { a: 2 }, { a: 3 }, { a: 2 }, [{ path: "/a", base: 1, ours: 2, theirs: 3 }], "same key");
same({ a: { x: 1, y: 2 } }, { a: { y: 2, x: 1 } }, { a: { x: 1, y: 5 } }, { a: { x: 1, y: 5 } }, [], "key order is not a change");
same({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }, { a: 1 }, [], "delete against unchanged");
same({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 3 }, { a: 1 }, [{ path: "/b", base: 2, theirs: 3 }], "we deleted, they changed");
same({ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 1 }, { a: 1, b: 3 }, [{ path: "/b", base: 2, ours: 3 }], "we changed, they deleted");
same({}, { n: { x: 1 } }, { n: { y: 2 } }, { n: { x: 1, y: 2 } }, [], "both added objects");
same({}, { n: { x: 1 } }, { n: { x: 2 } }, { n: { x: 1 } }, [{ path: "/n/x", ours: 1, theirs: 2 }], "both added clashing objects");
same({}, { n: [1] }, { n: [2] }, { n: [1] }, [{ path: "/n", ours: [1], theirs: [2] }], "both added arrays");
same({ k: 0 }, { z: 1, k: 0, a: 2 }, { k: 0, m: 3, b: 4 }, { z: 1, k: 0, a: 2, m: 3, b: 4 }, [], "key order of the result");
same([1, 2], [1, 2, 3], [0, 1, 2], [1, 2, 3], [{ path: "", base: [1, 2], ours: [1, 2, 3], theirs: [0, 1, 2] }], "plain arrays conflict as a whole");
same([1, 2], [1, 2], [0], [0], [], "plain array changed on one side");
same({ a: null }, { a: { x: 1 } }, { a: { y: 1 } }, { a: { x: 1 } }, [{ path: "/a", base: null, ours: { x: 1 }, theirs: { y: 1 } }], "null is not an object");
same({ "a/b": { "c~d": 1 } }, { "a/b": { "c~d": 2 } }, { "a/b": { "c~d": 3 } }, { "a/b": { "c~d": 2 } }, [{ path: "/a~1b/c~0d", base: 1, ours: 2, theirs: 3 }], "pointer escapes");
const users = [{ id: 1, n: "a" }, { id: 2, n: "b" }, { id: 3, n: "c" }];
same({ u: users }, { u: [{ id: 3, n: "c" }, { id: 1, n: "A" }, { id: 2, n: "b" }] }, { u: [{ id: 1, n: "a", age: 5 }, { id: 3, n: "c" }, { id: 4, n: "d" }] },
  { u: [{ id: 3, n: "c" }, { id: 1, n: "A", age: 5 }, { id: 4, n: "d" }] }, [], "by id: edit, reorder, delete and add");
same({ u: users }, { u: [{ id: 1, n: "x" }, { id: 3, n: "c" }] }, { u: [{ id: 1, n: "y" }, { id: 2, n: "B" }, { id: 3, n: "z" }] },
  { u: [{ id: 1, n: "x" }, { id: 3, n: "z" }] }, [{ path: "/u/id=1/n", base: "a", ours: "x", theirs: "y" }, { path: "/u/id=2", base: { id: 2, n: "b" }, theirs: { id: 2, n: "B" } }], "by id: conflicts, absent last");
same([{ id: 1, v: 0 }], [{ id: 1, v: 0 }, { id: "1", v: 1 }], [{ id: 1, v: 2 }], [{ id: 1, v: 2 }, { id: "1", v: 1 }], [], "1 and \"1\" differ");
same([{ id: 1 }], [{ id: 1 }, { id: 1, x: 1 }], [{ id: 1, y: 1 }], [{ id: 1 }, { id: 1, x: 1 }], [{ path: "", base: [{ id: 1 }], ours: [{ id: 1 }, { id: 1, x: 1 }], theirs: [{ id: 1, y: 1 }] }], "repeated ids conflict as a whole");
same([], [{ id: 1, v: 1 }], [{ id: 2, v: 2 }], [{ id: 1, v: 1 }, { id: 2, v: 2 }], [], "both added to an empty list");
same(1, 2, 2, 2, [], "same change");
same({ a: 1, b: 1, c: 1 }, { c: 2, b: 2 }, { a: 2, b: 3, c: 3 }, { c: 2, b: 2 }, [{ path: "/c", base: 1, ours: 2, theirs: 3 }, { path: "/b", base: 1, ours: 2, theirs: 3 }, { path: "/a", base: 1, theirs: 2 }], "order of conflicts");
const ours = { a: { deep: [1] } };
const kept = merge({ a: 1 }, ours, { a: 1 }).value;
kept.a.deep.push(2);
assert.deepEqual(ours, { a: { deep: [1] } }, "the result shares nothing with the inputs");
const proto = merge({}, JSON.parse('{"__proto__":{"x":1}}'), {});
assert.equal(JSON.stringify(proto.value), '{"__proto__":{"x":1}}', "a key named __proto__ is data");
