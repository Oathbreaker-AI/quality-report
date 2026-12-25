// Twelve harder coding jobs (tasks/coding). The model sees the repository, its spec and a few
// tests. A hidden check, taken from the same spec, decides once, after the model says it is done.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { runAgentTask } from "./agent.mjs";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../../tasks/coding");
const PACKAGE = JSON.stringify({ name: "task", private: true, type: "module" }, null, 2) + "\n";

export function readTree(root, base = root) {
  const out = {};
  for (const name of readdirSync(root).sort()) {
    const full = join(root, name);
    if (statSync(full).isDirectory()) Object.assign(out, readTree(full, base));
    else out[relative(base, full).split(sep).join("/")] = readFileSync(full, "utf8");
  }
  return out;
}

export function loadCodingTasks(dir = DIR) {
  return readdirSync(dir).sort().map((id) => ({
    id,
    title: readFileSync(join(dir, id, "title.txt"), "utf8").trim(),
    prompt: readFileSync(join(dir, id, "prompt.md"), "utf8").trim(),
    files: { "package.json": PACKAGE, ...readTree(join(dir, id, "repo")) },
    check: readFileSync(join(dir, id, "check.mjs"), "utf8"),
    visibleTests: true,
  }));
}

export async function codingSuite(target, { runs, budget, write, log, tasks = loadCodingTasks(), maxTurns = 40, parallel = 4, trace }) {
  const queue = [];
  for (let run = 1; run <= runs; run += 1) for (const task of tasks) queue.push({ run, task });
  const work = async () => {
    while (queue.length) {
      const { run, task } = queue.shift();
      const row = await runAgentTask(target, task, { budget, log, maxTurns, maxTokens: 32_768, timeoutMs: 900_000,
        trace: trace && ((turn) => trace({ target: target.id, run, ...turn })) });
      write({ suite: "coding", target: target.id, run, ...row });
    }
  };
  // Every worker finishes before an error (the budget stop) goes up, so no row is lost.
  const results = await Promise.allSettled(Array.from({ length: parallel }, work));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}
