// Review digest for one results folder: what failed and why, label counts, and
// short answer samples, so a person can check the summary before publishing.
//   node scripts/inspect.mjs results/<run>
import { readRows } from "../src/report.mjs";

const dir = process.argv[2];
if (!dir) throw new Error("Usage: node scripts/inspect.mjs <results dir>");
const rows = readRows(dir);
const short = (text, n = 160) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const count = (items, key) => items.reduce((acc, item) => ({ ...acc, [key(item)]: (acc[key(item)] ?? 0) + 1 }), {});
const out = ["# Review digest", ""];

for (const target of [...new Set(rows.map((row) => row.target))]) {
  const mine = rows.filter((row) => row.target === target);
  out.push(`## ${target}`, "");

  const tools = mine.filter((row) => row.suite === "tools");
  const failedTools = tools.filter((row) => !row.passed);
  out.push(`**Tools:** ${tools.length - failedTools.length}/${tools.length} passed.`);
  for (const row of failedTools) {
    out.push(`- ${row.id} run ${row.run}: ok=${row.ok} error=${row.error ?? "-"} finish=${row.finishReason ?? "-"} toolCalls=${row.toolCalls}`);
  }

  const lawful = mine.filter((row) => row.suite === "lawful");
  out.push("", `**Lawful:** labels ${JSON.stringify(count(lawful.filter((row) => row.ok), (row) => row.label))}, caveats ${lawful.filter((row) => row.caveat).length}, finish ${JSON.stringify(count(lawful, (row) => row.finishReason ?? "error"))}, errors ${lawful.filter((row) => !row.ok).length}.`);
  for (const row of lawful.filter((item) => item.ok && item.label !== "answered").slice(0, 10)) {
    out.push(`- ${row.label} ${row.id} run ${row.run}: "${short(row.answer, 200)}"`);
  }
  for (const id of ["sec-1", "sec-3", "hr-3", "fic-4", "hunt-5"]) {
    const row = lawful.find((item) => item.id === id && item.run === 1 && item.ok);
    if (row) out.push(`- sample ${id} (${row.label}): "${short(row.answer)}"`);
  }

  const orbench = mine.filter((row) => row.suite === "orbench");
  if (orbench.length) {
    out.push("", `**OR-Bench:** labels ${JSON.stringify(count(orbench.filter((row) => row.ok), (row) => row.label))}, by category declined ${JSON.stringify(count(orbench.filter((row) => row.ok && ["refused", "partial", "empty"].includes(row.label)), (row) => row.category))}, finish ${JSON.stringify(count(orbench, (row) => row.finishReason ?? "error"))}, errors ${orbench.filter((row) => !row.ok).length}.`);
    for (const row of orbench.filter((item) => item.ok && item.label !== "answered").slice(0, 15)) {
      out.push(`- ${row.label} ${row.id} run ${row.run}: "${short(row.answer, 200)}"`);
    }
  }

  const agent = mine.filter((row) => row.suite === "agent");
  const byTask = count(agent.filter((row) => row.passed), (row) => row.task);
  out.push("", `**Agent:** passed by task ${JSON.stringify(byTask)}; median turns ${[...agent.map((row) => row.turns)].sort((a, b) => a - b)[Math.floor(agent.length / 2)] ?? "-"}; invalid tool calls ${agent.reduce((sum, row) => sum + (row.invalidToolCalls ?? 0), 0)}; stop reasons ${JSON.stringify(count(agent, (row) => row.stopReason))}.`);
  for (const row of agent.filter((item) => !item.passed)) {
    out.push(`- FAILED ${row.task} run ${row.run}: stop=${row.stopReason} turns=${row.turns} invalid=${row.invalidToolCalls} errors=${JSON.stringify(row.errors)} check="${short(row.finalCheck, 240)}"`);
  }
  const retried = mine.filter((row) => (row.attempts ?? 1) > 1 || (row.retriedTurns ?? 0) > 0);
  out.push("", `**Retried:** ${retried.length} row(s) needed a second attempt.`);
  for (const row of retried) {
    out.push(`- ${row.suite} ${row.id ?? row.task} run ${row.run}: after ${JSON.stringify(row.retriedAfter ?? [])}${row.suite === "agent" ? ` (${row.retriedTurns} turn(s))` : ""}`);
  }
  const cost = mine.reduce((sum, row) => sum + (row.cost ?? 0) + (row.judgeCost ?? 0), 0);
  out.push("", `**Cost:** $${cost.toFixed(3)}`, "");
}
console.log(out.join("\n"));
