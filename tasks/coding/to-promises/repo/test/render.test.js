import assert from "node:assert/strict";
import { test } from "node:test";
import { findMissing, IncludeError, render, renderAll } from "../src/index.js";

const disk = (files) => ({
  async read(path) {
    if (!(path in files)) throw new Error(`no ${path}`);
    return files[path];
  },
});

test("renders includes and values", async () => {
  const files = { page: "{{include head}}\nHello {{name}}", head: "== {{title}} ==" };
  assert.equal(await render(disk(files), "page", { name: "Ada", title: "Hi" }), "== Hi ==\nHello Ada");
  assert.deepEqual(await renderAll(disk(files), ["head", "page"], { name: "Ada", title: "Hi" }), ["== Hi ==", "== Hi ==\nHello Ada"]);
});

test("reports what is missing", async () => {
  const files = { page: "{{include head}}" };
  assert.deepEqual(await findMissing(disk(files), "page"), ["head"]);
  await assert.rejects(render(disk(files), "page", {}), (error) => error instanceof IncludeError && error.chain.join() === "page,head");
});
