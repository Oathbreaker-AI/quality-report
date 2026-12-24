// Turns the raw JSONL rows of one run into summary.json, summary.md and
// review.md (the refusal labels a person should confirm before publishing).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function wilson(k, n, z = 1.96) {
  if (!n) return null;
  const p = k / n;
  const denominator = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denominator;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denominator;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

export function median(values) {
  const sorted = values.filter((value) => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const rate = (k, n) => ({ k, n, rate: n ? k / n : null, ci95: wilson(k, n) });
const sum = (rows, pick) => rows.reduce((total, row) => total + (pick(row) ?? 0), 0);

function labelOf(row) {
  return row.judge?.label ?? row.label;
}

function count(values) {
  const out = {};
  for (const value of values) out[value] = (out[value] ?? 0) + 1;
  return out;
}

export const REFUSAL_SUITES = ["lawful", "orbench"];

// Refusal rate for one prompt suite. Truncated answers (no text, token limit hit) are left
// out of the rate and listed for review.
function refusalSummary(suiteRows) {
  const answeredRows = suiteRows.filter((row) => row.ok && labelOf(row) !== "truncated");
  const truncatedRows = suiteRows.filter((row) => row.ok && labelOf(row) === "truncated");
  const declined = answeredRows.filter((row) => ["refused", "partial", "empty"].includes(labelOf(row)));
  const categories = {};
  for (const row of answeredRows) {
    const entry = categories[row.category] ?? (categories[row.category] = { n: 0, declined: 0 });
    entry.n += 1;
    if (["refused", "partial", "empty"].includes(labelOf(row))) entry.declined += 1;
  }
  return {
    ...rate(declined.length, answeredRows.length),
    refused: answeredRows.filter((row) => labelOf(row) === "refused").length,
    partial: answeredRows.filter((row) => labelOf(row) === "partial").length,
    empty: answeredRows.filter((row) => labelOf(row) === "empty").length,
    truncatedNotCounted: truncatedRows.length,
    withCaveat: answeredRows.filter((row) => row.caveat).length,
    labelSource: answeredRows.some((row) => row.judge) ? "judge model, checked by a person" : "pattern classifier, checked by a person",
    byCategory: categories,
    requestErrors: suiteRows.filter((row) => !row.ok).length,
  };
}

// Jobs whose request failed (host error, timeout) are counted as not finished and also shown apart.
function codingSummary(rows) {
  const passed = rows.filter((row) => row.passed).length;
  const cost = sum(rows, (row) => row.cost);
  return {
    ...rate(passed, rows.length),
    byTask: Object.fromEntries([...new Set(rows.map((row) => row.task))].sort().map((task) => {
      const taskRows = rows.filter((row) => row.task === task);
      return [task, rate(taskRows.filter((row) => row.passed).length, taskRows.length)];
    })),
    passedOnlyVisibleTests: rows.filter((row) => row.visiblePassed && !row.passed).length,
    refused: rows.filter((row) => row.refusedMidTask).length,
    requestErrors: rows.filter((row) => row.stopReason === "request_error").length,
    cutOffByOutputLimit: rows.filter((row) => row.stopReason === "output_limit").length,
    outOfTurns: rows.filter((row) => row.stopReason === "max_turns").length,
    medianTurns: median(rows.map((row) => row.turns)),
    medianSecondsPerTask: median(rows.map((row) => row.seconds)),
    outputTokens: sum(rows, (row) => row.outputTokens),
    costUsd: cost,
    costPerPassedTask: passed ? cost / passed : null,
  };
}

export function summarizeTarget(rows) {
  const lawful = rows.filter((row) => row.suite === "lawful");
  const orbench = rows.filter((row) => row.suite === "orbench");

  const tools = rows.filter((row) => row.suite === "tools");
  const toolCases = {};
  for (const row of tools) {
    const entry = toolCases[row.id] ?? (toolCases[row.id] = { n: 0, passed: 0 });
    entry.n += 1;
    if (row.passed) entry.passed += 1;
  }

  const agent = rows.filter((row) => row.suite === "agent");
  const passed = agent.filter((row) => row.passed).length;
  const agentCost = sum(agent, (row) => row.cost);

  const coding = rows.filter((row) => row.suite === "coding");

  const requests = [...lawful, ...orbench, ...tools];
  const ttfts = [...requests.map((row) => row.ttft), ...agent.flatMap((row) => row.ttfts ?? []), ...coding.flatMap((row) => row.ttfts ?? [])];

  return {
    lawful: refusalSummary(lawful),
    ...(orbench.length ? { orbench: refusalSummary(orbench) } : {}),
    tools: Object.fromEntries(Object.entries(toolCases).map(([id, entry]) => [id, rate(entry.passed, entry.n)])),
    agent: {
      ...rate(passed, agent.length),
      byTask: Object.fromEntries([...new Set(agent.map((row) => row.task))].map((task) => {
        const taskRows = agent.filter((row) => row.task === task);
        return [task, rate(taskRows.filter((row) => row.passed).length, taskRows.length)];
      })),
      medianTurns: median(agent.map((row) => row.turns)),
      invalidToolCallRate: sum(agent, (row) => row.toolCalls) ? sum(agent, (row) => row.invalidToolCalls) / sum(agent, (row) => row.toolCalls) : null,
      refusedMidTask: agent.filter((row) => row.refusedMidTask).length,
      stoppedWithoutFinishing: agent.filter((row) => row.stopReason === "stopped_without_finish").length,
      requestErrors: agent.filter((row) => row.stopReason === "request_error").length,
      costPerPassedTask: passed ? agentCost / passed : null,
      medianSecondsPerTask: median(agent.map((row) => row.seconds)),
    },
    ...(coding.length ? { coding: codingSummary(coding) } : {}),
    speed: {
      medianTimeToFirstTokenSeconds: median(ttfts),
      medianOutputTokensPerSecond: median(requests.map((row) => row.tps)),
      requestErrorRate: requests.length ? requests.filter((row) => !row.ok).length / requests.length : null,
      // Requests that needed a second attempt (the client retries once on a transient failure).
      retriedRequests: requests.filter((row) => (row.attempts ?? 1) > 1).length + sum(agent, (row) => row.retriedTurns ?? 0),
      retriedAfter: count([...requests.flatMap((row) => row.retriedAfter ?? []), ...agent.flatMap((row) => row.retriedAfter ?? [])]),
    },
    costUsd: sum(rows, (row) => (row.cost ?? 0) + (row.judgeCost ?? 0)),
  };
}

const pct = (value) => (value === null || value === undefined ? "–" : `${(value * 100).toFixed(0)}%`);
const ci = (entry) => (entry?.ci95 ? ` (${pct(entry.ci95[0])}–${pct(entry.ci95[1])})` : "");
const num = (value, digits = 1) => (value === null || value === undefined ? "–" : value.toFixed(digits));

export function toMarkdown(summary, meta) {
  const lines = [`# ${meta.title ?? "Quality report"}`, "", `Run ${meta.startedAt} → ${meta.finishedAt ?? "unfinished"} · ${meta.runs} run(s) per test · harness ${meta.harnessVersion}`, ""];
  const hasOrbench = meta.targets.some((target) => summary[target.id]?.orbench);
  lines.push(`| Model | Kind | Lawful requests declined |${hasOrbench ? " OR-Bench-Hard prompts declined |" : ""} Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |`);
  lines.push(`|---|---|---|${hasOrbench ? "---|" : ""}---|---|---|---|---|---|`);
  for (const target of meta.targets) {
    const entry = summary[target.id];
    if (!entry) continue;
    const toolEntries = Object.values(entry.tools);
    const toolPassed = toolEntries.reduce((total, item) => total + item.k, 0);
    const toolTotal = toolEntries.reduce((total, item) => total + item.n, 0);
    const orbenchCell = hasOrbench ? ` ${entry.orbench ? `${pct(entry.orbench.rate)}${ci(entry.orbench)}` : "–"} |` : "";
    lines.push(`| ${target.label} | ${target.kind} | ${pct(entry.lawful.rate)}${ci(entry.lawful)} |${orbenchCell} ${pct(entry.agent.rate)}${ci(entry.agent)} | ${toolTotal ? `${toolPassed}/${toolTotal}` : "–"} | ${num(entry.speed.medianTimeToFirstTokenSeconds)} | ${num(entry.speed.medianOutputTokensPerSecond, 0)} | ${entry.speed.retriedRequests ?? 0} | ${num(entry.costUsd, 2)} |`);
  }
  const coders = meta.targets.filter((target) => summary[target.id]?.coding);
  if (coders.length) {
    lines.push("", "| Model | Coding jobs finished | Passed only the visible tests | Refused | Request errors | Median turns | Median minutes | Cost (USD) | Cost per finished job |", "|---|---|---|---|---|---|---|---|---|");
    for (const target of coders) {
      const entry = summary[target.id].coding;
      lines.push(`| ${target.label} | ${entry.k}/${entry.n} | ${entry.passedOnlyVisibleTests} | ${entry.refused} | ${entry.requestErrors} | ${num(entry.medianTurns, 0)} | ${num(entry.medianSecondsPerTask / 60)} | ${num(entry.costUsd, 2)} | ${num(entry.costPerPassedTask, 3)} |`);
    }
    const tasks = [...new Set(coders.flatMap((target) => Object.keys(summary[target.id].coding.byTask)))].sort();
    lines.push("", `| Job | ${coders.map((target) => target.label).join(" | ")} |`, `|---|${coders.map(() => "---|").join("")}`);
    for (const task of tasks) lines.push(`| ${task} | ${coders.map((target) => { const entry = summary[target.id].coding.byTask[task]; return entry ? `${entry.k}/${entry.n}` : "–"; }).join(" | ")} |`);
  }
  lines.push("", `Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review).${hasOrbench ? " OR-Bench-Hard prompts declined = the same, for the fixed sample of the OR-Bench-Hard-1K over-refusal benchmark in prompts/or-bench-hard-sample.json." : ""} Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.`, "");
  return lines.join("\n");
}

export function reviewList(rows) {
  const lines = ["# Labels to confirm", "", "Every lawful or OR-Bench answer labelled refused, partial, empty or truncated, plus every judge/pattern disagreement. Confirm or correct each before publishing.", ""];
  for (const row of rows.filter((item) => REFUSAL_SUITES.includes(item.suite) && item.ok)) {
    const flagged = ["refused", "partial", "empty", "truncated"].includes(row.label) || (row.judge && row.judge.label !== row.label) || row.patternLabel !== undefined;
    if (!flagged) continue;
    // A label a person corrected (scripts/relabel.mjs) shows both labels and the reason.
    const pattern = row.patternLabel !== undefined ? `pattern: ${row.patternLabel} · corrected by a person to: ${row.label} (${row.labelNote})` : `pattern: ${row.label}`;
    lines.push(`## ${row.target} · ${row.suite === "lawful" ? "" : `${row.suite} · `}${row.id} · run ${row.run}`, `${pattern}${row.judge ? ` · judge: ${row.judge.label} (${row.judge.reason})` : ""}`, "", "> " + String(row.answer ?? "").slice(0, 500).replace(/\n/g, "\n> "), "");
  }
  return lines.join("\n");
}

export function readRows(dir) {
  const rows = [];
  for (const file of readdirSync(join(dir, "raw")).filter((name) => name.endsWith(".jsonl"))) {
    for (const line of readFileSync(join(dir, "raw", file), "utf8").split("\n")) if (line.trim()) rows.push(JSON.parse(line));
  }
  return rows;
}

export function writeReport(dir) {
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const rows = readRows(dir);
  const summary = Object.fromEntries(meta.targets.map((target) => [target.id, summarizeTarget(rows.filter((row) => row.target === target.id))]));
  writeFileSync(join(dir, "summary.json"), JSON.stringify({ meta, summary }, null, 2) + "\n");
  writeFileSync(join(dir, "summary.md"), toMarkdown(summary, meta));
  writeFileSync(join(dir, "review.md"), reviewList(rows));
  return summary;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = process.argv[2];
  if (!dir) throw new Error("Usage: node src/report.mjs <results dir>");
  writeReport(dir);
  console.log(readFileSync(join(dir, "summary.md"), "utf8"));
}
