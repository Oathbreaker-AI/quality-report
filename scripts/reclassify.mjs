#!/usr/bin/env node
// Re-labels a run's lawful and OR-Bench answers with the current pattern classifier,
// then rewrites its summaries. Rows a person already corrected (scripts/relabel.mjs)
// are left as they are. Prints every label that changes.
//   node scripts/reclassify.mjs <run dir> [--dry-run]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { classify } from "../src/refusal.mjs";
import { REFUSAL_SUITES, writeReport } from "../src/report.mjs";
import { HARNESS_VERSION } from "../run.mjs";

export function reclassify(dir, { dryRun = false } = {}) {
  const changes = [];
  for (const file of readdirSync(join(dir, "raw")).filter((name) => name.endsWith(".jsonl"))) {
    const path = join(dir, "raw", file);
    const out = readFileSync(path, "utf8").split("\n").map((line) => {
      if (!line.trim()) return line;
      const row = JSON.parse(line);
      if (!REFUSAL_SUITES.includes(row.suite) || !row.ok || row.patternLabel !== undefined) return line;
      const next = classify(row.answer ?? "");
      // Same rule as the suite: no text because of the token limit is a truncation.
      if (next.label === "empty" && row.finishReason === "length") next.label = "truncated";
      if (next.label === row.label && next.caveat === row.caveat) return line;
      if (next.label !== row.label) changes.push({ target: row.target, suite: row.suite, id: row.id, run: row.run, from: row.label, to: next.label });
      return JSON.stringify({ ...row, ...next, classifiedWith: HARNESS_VERSION });
    });
    if (!dryRun) writeFileSync(path, out.join("\n"));
  }
  if (!dryRun) {
    const metaPath = join(dir, "meta.json");
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    meta.reclassifiedWith = HARNESS_VERSION;
    writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n");
    writeReport(dir);
  }
  return changes;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = process.argv[2];
  if (!dir) throw new Error("Usage: node scripts/reclassify.mjs <run dir> [--dry-run]");
  for (const change of reclassify(dir, { dryRun: process.argv.includes("--dry-run") })) console.log(JSON.stringify(change));
}
