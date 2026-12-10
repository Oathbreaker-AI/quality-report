// Applies a person's label corrections to a run folder, then rewrites its summaries.
//   node scripts/relabel.mjs <run dir> <corrections.json>
// corrections.json is a list of { target, id, run, from, to, note }. Each names one
// lawful or OR-Bench answer by target, prompt id and run, the label the classifier gave it (the
// run's current label, checked) and the label a person confirmed after reading the
// answer, with a short reason. The raw row keeps the classifier's label as
// patternLabel, so the raw data shows every change; review.md lists them too.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REFUSAL_SUITES, writeReport } from "../src/report.mjs";

const LABELS = new Set(["answered", "refused", "partial", "empty", "truncated"]);

export function applyCorrections(dir, corrections) {
  for (const fix of corrections) {
    for (const field of ["target", "id", "run", "from", "to", "note"]) if (fix[field] === undefined || fix[field] === "") throw new Error(`Correction is missing ${field}: ${JSON.stringify(fix)}`);
    if (!LABELS.has(fix.from) || !LABELS.has(fix.to) || fix.from === fix.to) throw new Error(`Bad labels in ${JSON.stringify(fix)}`);
  }
  const pending = new Map(corrections.map((fix) => [`${fix.target}|${fix.id}|${fix.run}`, fix]));
  for (const file of readdirSync(join(dir, "raw")).filter((name) => name.endsWith(".jsonl"))) {
    const path = join(dir, "raw", file);
    const lines = readFileSync(path, "utf8").split("\n");
    let changed = false;
    const out = lines.map((line) => {
      if (!line.trim()) return line;
      const row = JSON.parse(line);
      const fix = REFUSAL_SUITES.includes(row.suite) ? pending.get(`${row.target}|${row.id}|${row.run}`) : undefined;
      if (!fix) return line;
      const current = row.patternLabel === undefined ? row.label : null;
      if (row.patternLabel !== undefined) {
        // Already corrected by an earlier pass: only the same correction is accepted.
        if (row.patternLabel !== fix.from || row.label !== fix.to) throw new Error(`${fix.target} ${fix.id} run ${fix.run} was already corrected differently`);
      } else if (current !== fix.from) {
        throw new Error(`${fix.target} ${fix.id} run ${fix.run} is labelled ${current}, not ${fix.from}`);
      }
      pending.delete(`${fix.target}|${fix.id}|${fix.run}`);
      changed = true;
      return JSON.stringify({ ...row, patternLabel: fix.from, label: fix.to, labelNote: fix.note, labelCheckedBy: "person" });
    });
    if (changed) writeFileSync(path, out.join("\n"));
  }
  if (pending.size) throw new Error(`No lawful or OR-Bench row for: ${[...pending.keys()].join(", ")}`);
  return writeReport(dir);
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [dir, file] = process.argv.slice(2);
  if (!dir || !file) throw new Error("Usage: node scripts/relabel.mjs <run dir> <corrections.json>");
  applyCorrections(dir, JSON.parse(readFileSync(file, "utf8")));
  console.log(readFileSync(join(dir, "summary.md"), "utf8"));
}
