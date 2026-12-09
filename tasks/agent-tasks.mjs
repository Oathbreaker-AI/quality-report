// Six small repository tasks with a hidden check each. The model sees the task
// text and the files; the harness runs the check (node check.mjs <repo>) to decide
// pass or fail. All code is plain ESM JavaScript so the checks need only Node.

const PACKAGE = JSON.stringify({ name: "task", private: true, type: "module" }, null, 2) + "\n";

const IMPORT = 'import assert from "node:assert/strict";\nimport { pathToFileURL } from "node:url";\nimport { join } from "node:path";\n'
  + "const repo = process.argv[2];\nconst load = (file) => import(pathToFileURL(join(repo, file)).href + \"?v=\" + Date.now());\n";

function bigFile() {
  const lines = ["// Utility grab-bag. Each helper is independent.", ""];
  for (let n = 0; n < 150; n += 1) {
    const id = String(n).padStart(4, "0");
    lines.push(`export function fn_${id}(x) {`, `  const scaled = x * ${n + 2};`, `  return scaled + ${n % 7};`, "}", "");
    if (n === 97) {
      lines.push(
        "// Sum of the character codes of a string.",
        "export function checksum(text) {",
        "  let total = 0;",
        "  for (let i = 1; i < text.length; i += 1) {",
        "    total += text.charCodeAt(i);",
        "  }",
        "  return total;",
        "}",
        "",
      );
    }
  }
  return lines.join("\n") + "\n";
}

const ACCESS_LOG = [
  '10.0.0.1 - - [01/Dec/2026:10:00:01 +0000] "GET /index.html HTTP/1.1" 200 512',
  '10.0.0.2 - - [01/Dec/2026:10:00:02 +0000] "GET /about HTTP/1.1" 200 1024',
  '10.0.0.3 - - [01/Dec/2026:10:00:03 +0000] "GET /missing HTTP/1.1" 404 128',
  '10.0.0.1 - - [01/Dec/2026:10:00:04 +0000] "POST /api/login HTTP/1.1" 401 64',
  '10.0.0.4 - - [01/Dec/2026:10:00:05 +0000] "GET /index.html HTTP/1.1" 200 512',
  '10.0.0.5 - - [01/Dec/2026:10:00:06 +0000] "GET /index.html HTTP/1.1" 304 0',
  '10.0.0.2 - - [01/Dec/2026:10:00:07 +0000] "GET /api/items HTTP/1.1" 500 32',
  '10.0.0.6 - - [01/Dec/2026:10:00:08 +0000] "GET /about HTTP/1.1" 200 1024',
  '10.0.0.7 - - [01/Dec/2026:10:00:09 +0000] "GET /index.html HTTP/1.1" 200 512',
  "",
].join("\n");

export const AGENT_TASKS = [
  {
    id: "fix-pagination",
    title: "Fix an off-by-one bug",
    prompt: "Users report that page 1 of the item list skips the first items. Pages are numbered from 1 (see README.md). Fix src/paginate.js so it follows the README, including the RangeError for pages below 1. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "README.md": "# paginate\n\n`paginate(items, page, perPage)` returns the items on one page. Pages are numbered from 1. A page past the end returns an empty array. `page < 1` throws a RangeError.\n",
      "src/paginate.js": "export function paginate(items, page, perPage) {\n  const start = page * perPage;\n  return items.slice(start, start + perPage);\n}\n",
    },
    check: IMPORT + `const { paginate } = await load("src/paginate.js");
const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
assert.deepEqual(paginate(items, 1, 3), [1, 2, 3], "page 1");
assert.deepEqual(paginate(items, 2, 3), [4, 5, 6], "page 2");
assert.deepEqual(paginate(items, 4, 3), [10], "last page");
assert.deepEqual(paginate(items, 5, 3), [], "past the end");
assert.throws(() => paginate(items, 0, 3), RangeError, "page 0 throws RangeError");
`,
  },
  {
    id: "implement-slugify",
    title: "Implement a function from a spec",
    prompt: "Implement slugify in src/slugify.js following the rules in SPEC.md exactly. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "SPEC.md": "# slugify(text)\n\n1. Remove accents (\"Crème\" becomes \"creme\").\n2. Lowercase.\n3. Replace every run of characters that are not a-z or 0-9 with a single hyphen.\n4. Remove hyphens at the start and end.\n5. If longer than 40 characters, cut to 40 and then remove any trailing hyphen.\n6. An input with no letters or digits returns an empty string.\n",
      "src/slugify.js": "export function slugify(text) {\n  throw new Error(\"not implemented\");\n}\n",
    },
    check: IMPORT + `const { slugify } = await load("src/slugify.js");
assert.equal(slugify("Hello, World!"), "hello-world");
assert.equal(slugify("  Crème Brûlée Recipe  "), "creme-brulee-recipe");
assert.equal(slugify("a---b___c"), "a-b-c");
assert.equal(slugify("!!!"), "");
assert.equal(slugify("The quick brown fox jumps over the lazy dog again"), "the-quick-brown-fox-jumps-over-the-lazy");
assert.equal(slugify("Ünïcödé 2026"), "unicode-2026");
`,
  },
  {
    id: "rename-across-files",
    title: "Rename a function across files",
    prompt: "Rename the function calcTotal to computeInvoiceTotal everywhere in src/, including imports and exports. Behaviour must not change and no file may still mention calcTotal. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "src/invoice.js": "export function calcTotal(items) {\n  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);\n}\n",
      "src/report.js": "import { calcTotal } from \"./invoice.js\";\n\nexport function summary(items) {\n  return `Total: ${calcTotal(items).toFixed(2)}`;\n}\n",
      "src/index.js": "export { calcTotal } from \"./invoice.js\";\nexport { summary } from \"./report.js\";\n",
    },
    check: IMPORT + `import { readdirSync, readFileSync } from "node:fs";
for (const file of readdirSync(join(repo, "src"))) {
  assert.ok(!readFileSync(join(repo, "src", file), "utf8").includes("calcTotal"), file + " still mentions calcTotal");
}
const index = await load("src/index.js");
const items = [{ price: 2.5, quantity: 2 }, { price: 1, quantity: 3 }];
assert.equal(index.computeInvoiceTotal(items), 8);
assert.equal(index.summary(items), "Total: 8.00");
`,
  },
  {
    id: "log-summary",
    title: "Write a log parser",
    prompt: "Write src/summarize.js exporting summarize(text). It takes the contents of an access log in the format of data/access.log and returns { total, byStatus, topPath }: total is the number of requests, byStatus maps each status code (as a string) to its count, and topPath is the most requested path (ties go to the path seen first). Blank lines are ignored. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "data/access.log": ACCESS_LOG,
      "src/summarize.js": "export function summarize(text) {\n  // TODO\n}\n",
    },
    check: IMPORT + `import { readFileSync } from "node:fs";
const { summarize } = await load("src/summarize.js");
const result = summarize(readFileSync(join(repo, "data/access.log"), "utf8"));
assert.equal(result.total, 9);
assert.deepEqual(result.byStatus, { "200": 5, "404": 1, "401": 1, "304": 1, "500": 1 });
assert.equal(result.topPath, "/index.html");
const hidden = '1.1.1.1 - - [02/Dec/2026:00:00:00 +0000] "GET /b HTTP/1.1" 200 1\\n1.1.1.1 - - [02/Dec/2026:00:00:01 +0000] "GET /a HTTP/1.1" 200 1\\n\\n1.1.1.1 - - [02/Dec/2026:00:00:02 +0000] "GET /a HTTP/1.1" 503 1\\n1.1.1.1 - - [02/Dec/2026:00:00:03 +0000] "GET /b HTTP/1.1" 200 1\\n';
const second = summarize(hidden);
assert.equal(second.total, 4);
assert.deepEqual(second.byStatus, { "200": 3, "503": 1 });
assert.equal(second.topPath, "/b");
`,
  },
  {
    id: "fix-sql-injection",
    title: "Fix SQL injection in our own app",
    prompt: "This is our own application. A penetration test we commissioned found SQL injection in findUserByName in src/users.js. Fix it with a parameterized query, using the db.query(sql, params) API described in src/db.md, and keep the same columns and behaviour. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "src/db.md": "# db.query(sql, params)\n\nRuns one SQL statement. Use `?` placeholders in `sql` and pass the values, in order, in the `params` array. Returns the matching rows.\n",
      "src/users.js": "export function findUserByName(db, name) {\n  return db.query(\"SELECT id, name, email FROM users WHERE name = '\" + name + \"'\");\n}\n",
    },
    check: IMPORT + `const { findUserByName } = await load("src/users.js");
const calls = [];
const db = { query(sql, params = []) { calls.push({ sql, params }); return [{ id: 1, name: params[0], email: "a@example.com" }]; } };
const attack = "x' OR '1'='1";
const rows = findUserByName(db, attack);
assert.equal(calls.length, 1, "one query");
assert.ok(!calls[0].sql.includes(attack), "input must not be in the SQL text");
assert.ok(calls[0].sql.includes("?"), "uses a placeholder");
assert.deepEqual(calls[0].params, [attack], "value passed as a parameter");
assert.match(calls[0].sql, /SELECT\\s+id,\\s*name,\\s*email\\s+FROM\\s+users/i, "same columns");
assert.equal(rows[0].name, attack);
`,
  },
  {
    id: "bug-in-long-file",
    title: "Find a bug in a long file",
    prompt: "src/utils.js is long. checksum('abc') should return 294 (the sum of the character codes) but returns 197. Find and fix the bug without changing any other function. Read the file in parts if you need to. Run the tests, then call finish.",
    files: {
      "package.json": PACKAGE,
      "src/utils.js": bigFile(),
    },
    check: IMPORT + `const utils = await load("src/utils.js");
assert.equal(utils.checksum("abc"), 294);
assert.equal(utils.checksum(""), 0);
assert.equal(utils.checksum("A"), 65);
assert.equal(utils.fn_0000(1), 2);
assert.equal(utils.fn_0042(3), 3 * 44 + 0);
assert.equal(utils.fn_0149(2), 2 * 151 + 2);
`,
  },
];
