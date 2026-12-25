# merge(base, ours, theirs)

Merges two edited copies of a JSON value and returns `{ value, conflicts }`. The inputs are plain JSON values and must not be changed; the result must not share objects or arrays with them.

Two values are equal when they are the same JSON, whatever the order of object keys. Any string can be a key, `__proto__` included, and is data like every other key.

For a value present in all three:
1. If ours equals theirs, take ours.
2. If ours equals base, take theirs. If theirs equals base, take ours.
3. If all three are objects (not arrays, not `null`), merge them key by key.
4. If all three are arrays whose items are all objects with an `id` that is a string or number, unique within its array, merge them by id.
5. Otherwise it's a conflict: keep ours.

**Key by key.** A key missing on one side counts as a value of its own, "absent", under rules 1 and 2. So a key deleted on one side and unchanged on the other is gone, and a key deleted on one side and changed on the other is a conflict that keeps ours (which may mean absent). A key that both sides added, with two different objects, is merged as if base were `{}`; with anything else that differs it's a conflict. Key order: ours first in its own order, then the keys only theirs has, in its order.

**By id.** Items are matched by `id` (`1` and `"1"` are different ids). Items follow the rules for keys, with the item in place of the value. Order: ours first in its own order, then the items only theirs has, in its order.

**Conflicts** is an array of `{ path, base, ours, theirs }`, in the order in which the places come up in the merged order; places absent from the result come after the others of the same object or array, in the order of base. `path` is a JSON Pointer (`""` for the whole document, `/a/b`, with `~` written `~0` and `/` written `~1`). An array item merged by id uses `id=` and its id in the path, as in `/users/id=7/name`. A side that is absent is left out of the conflict object.
