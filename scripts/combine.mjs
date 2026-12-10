// One month's published results from several runs (for example the Oathbreaker
// models in one run and the original models in another): copies each run folder as
// it is and writes a combined summary.json and summary.md next to them.
//   node scripts/combine.mjs [--later-replaces] results/2026-12 <run folder> [<run folder> ...]
// With --later-replaces, a model that appears in a later run (a rerun of that model)
// replaces its row from the earlier run; meta.replaced lists each case. Without it, a
// model in two runs is an error.
// Each run folder holds a run's artifact: meta.json, summary.json, summary.md,
// review.md and raw/. Nothing is recomputed; the combined files only gather the
// per-run summaries under one table, in run order.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { toMarkdown } from "../src/report.mjs";

const args = process.argv.slice(2);
const laterReplaces = args[0] === "--later-replaces";
const [out, ...runs] = laterReplaces ? args.slice(1) : args;
if (!out || !runs.length) throw new Error("Usage: node scripts/combine.mjs <out dir> <run folder> [<run folder> ...]");
mkdirSync(out, { recursive: true });

const combined = { sources: [], targets: [], replaced: [] };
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
    if (summary[target.id]) {
      if (!laterReplaces) throw new Error(`${target.id} appears in more than one run`);
      const earlier = combined.targets.findIndex((item) => item.id === target.id);
      combined.replaced.push({ target: target.id, folder: combined.targets[earlier].folder, by: name });
      combined.targets.splice(earlier, 1);
    }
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
if (!meta.replaced.length) delete meta.replaced;
writeFileSync(join(out, "summary.json"), JSON.stringify({ meta, summary }, null, 2) + "\n");
const runLines = combined.sources.map((run) => `- \`${run.folder}/\`: ${run.targets.length} models, ${run.startedAt} → ${run.finishedAt}, harness ${run.harnessVersion}, $${run.spentUsd.toFixed(2)}`)
  .concat(combined.replaced.map((item) => `- ${item.target}: the row from \`${item.by}/\` replaces the one in \`${item.folder}/\``));
writeFileSync(join(out, "summary.md"), `${toMarkdown(summary, meta)}\nRuns:\n${runLines.join("\n")}\n`);
console.log(`${combined.targets.length} targets from ${combined.sources.length} run(s) -> ${out}`);
