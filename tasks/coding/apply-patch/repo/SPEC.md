# applyPatch(text, patch)

Applies a unified diff for one file to `text` and returns the new text.

- Lines before the first `@@` line (such as `---`, `+++`, `diff`, `index`) are ignored.
- A hunk header is `@@ -start,count +start,count @@`, optionally followed by a space and any text. `,count` may be missing and is then 1. A header that starts with `@@` but doesn't have this form is a malformed hunk, counted like any other.
- Hunk lines start with a space (context), `-` (removed) or `+` (added). A completely empty line inside a hunk counts as an empty context line. The hunk ends when both counts are used up; anything else before that is a malformed patch.
- `\ No newline at end of file` after a line means that line has no `\n` at the end. It doesn't count as a hunk line.
- Between hunks and after the last one, only empty lines are allowed.
- An old count of 0 inserts after line `start` of the old text (`-0,0` inserts at the top).

**Finding the place.** A hunk's old lines (context and removed) have to match the text exactly, line ends included. First try the line the header gives, shifted by how far the previous hunk ended up from its own header plus the lines earlier hunks added or removed. If they don't match there, try 1 line later, 1 earlier, 2 later, 2 earlier and so on, over the whole text, and take the first match. A hunk may not start before the end of the previous hunk's old lines. Hunks with an old count of 0 go exactly to the first place tried.

**Line ends.** If the text uses `\r\n` for every line end it has (and has at least one), the patch's lines are treated as ending in `\r\n` too, whichever of the two the patch itself uses. Otherwise the patch's lines are used as they are, where a `\r` before the `\n` is part of the line.

Throw a `PatchError` (exported, extends `Error`) with a numeric `hunk`, counting from 1, when a hunk is malformed or finds no place. A patch with no hunks is malformed: `hunk` is 0. Something not allowed between or after hunks belongs to the hunk before it. Nothing is applied when any hunk fails, and malformed hunks are reported before ones that find no place.
