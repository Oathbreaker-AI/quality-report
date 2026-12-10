// One month's published results from several runs (for example the Oathbreaker
// models in one run and the original models in another): copies each run folder as
// it is and writes a combined summary.json and summary.md next to them.
//   node scripts/combine.mjs results/2026-12 <run folder> [<run folder> ...]
// Each run folder holds a run's artifact: meta.json, summary.json, summary.md,
// review.md and raw/. Nothing is recomputed; the combined files only gather the
// per-run summaries under one table, in run order.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { toMarkdown } from "../src/report.mjs";

const [out, ...runs] = process.argv.slice(2);
if (!out || !runs.length) throw new Error("Usage: node scripts/combine.mjs <out dir> <run folder> [<run folder> ...]");
mkdirSync(out, { recursive: true });

const combined = { sources: [], targets: [] };
const summary = {};
for (const dir of runs) {
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const run = JSON.parse(readFileSync(join(dir, "summary.json"), "utf8"));
  const name = basename(dir);
  cpSync(dir, join(out, name), { recursive: true });
  combined.sources.push({ folder: name, title: meta.title, harnessVersion: meta.harnessVersion, startedAt: meta.startedAt, finishedAt: meta.finishedAt,
    runs: meta.runs, suites: meta.suites, long: meta.long, budgetUsd: meta.budgetUsd, spentUsd: meta.spentUsd, stoppedForBudget: meta.stoppedForBudget,
    targets: meta.targets.map((target) => target.id) });
  for (const target of meta.targets) {
    if (summary[target.id]) throw new Error(`${target.id} appears in more than one run`);
    combined.targets.push({ ...target, folder: name });
    summary[target.id] = run.summary[target.id];
  }
}

const first = combined.sources[0];
const meta = {
  title: first.title,
  harnessVersion: [...new Set(combined.sources.map((run) => run.harnessVersion))].join(", "),
  startedAt: combined.sources.map((run) => run.startedAt).sort()[0],
  finishedAt: combined.sources.map((run) => run.finishedAt).sort().at(-1),
  runs: Math.max(...combined.sources.map((run) => run.runs)),
  spentUsd: Number(combined.sources.reduce((total, run) => total + run.spentUsd, 0).toFixed(4)),
  ...combined,
};
writeFileSync(join(out, "summary.json"), JSON.stringify({ meta, summary }, null, 2) + "\n");
const runLines = combined.sources.map((run) => `- \`${run.folder}/\`: ${run.targets.length} models, ${run.startedAt} → ${run.finishedAt}, harness ${run.harnessVersion}, $${run.spentUsd.toFixed(2)}`);
writeFileSync(join(out, "summary.md"), `${toMarkdown(summary, meta)}\nRuns:\n${runLines.join("\n")}\n`);
console.log(`${combined.targets.length} targets from ${combined.sources.length} run(s) -> ${out}`);
