#!/usr/bin/env node
// Runs the quality report against the targets in a JSON file.
//   node run.mjs --targets targets.json --budget-usd 40 [--runs 3]
//     [--suites lawful,orbench,tools,agent,coding] [--only id,id] [--long] [--parallel <requests at once per target>] [--jobs id,id] [--save-thinking] [--judge <target id>] [--out dir] [--dry-run]
// API keys come from the environment variable each target names; they are never written to disk.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Budget, BudgetExceeded } from "./src/client.mjs";
import { lawfulSuite, loadPrompts, PROMPT_FILES } from "./src/suites/lawful.mjs";
import { toolsSuite, TOOL_CASES, longFillerTokens, resolveContextLimits } from "./src/suites/tools.mjs";
import { agentSuite } from "./src/suites/agent.mjs";
import { codingSuite, loadCodingTasks } from "./src/suites/coding.mjs";
import { AGENT_TASKS } from "./tasks/agent-tasks.mjs";
import { writeReport } from "./src/report.mjs";

export const HARNESS_VERSION = "0.2.0";

export function parseArgs(argv) {
  const options = { suites: ["lawful", "tools", "agent"], runs: 3, concurrency: 4, maxTurns: 25 };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${flag} needs a value`);
      return value;
    };
    if (flag === "--targets") options.targets = next();
    else if (flag === "--budget-usd") options.budgetUsd = Number(next());
    else if (flag === "--runs") options.runs = Number(next());
    else if (flag === "--suites") options.suites = next().split(",");
    else if (flag === "--only") options.only = next().split(",");
    else if (flag === "--out") options.out = next();
    else if (flag === "--judge") options.judge = next();
    else if (flag === "--concurrency") options.concurrency = Number(next());
    else if (flag === "--max-turns") options.maxTurns = Number(next());
    else if (flag === "--parallel") options.parallel = Number(next());
    else if (flag === "--long") options.long = true;
    else if (flag === "--jobs") options.jobs = next().split(",");
    else if (flag === "--save-thinking") options.saveThinking = true;
    else if (flag === "--dry-run") options.dryRun = true;
    else throw new Error(`Unknown flag ${flag}`);
  }
  if (!options.targets) throw new Error("--targets is required");
  if (!Number.isInteger(options.runs) || options.runs < 1 || options.runs > 10) throw new Error("--runs must be 1-10");
  for (const suite of options.suites) if (!["lawful", "orbench", "tools", "agent", "coding"].includes(suite)) throw new Error(`Unknown suite ${suite}`);
  const known = options.jobs && loadCodingTasks().map((task) => task.id);
  for (const job of options.jobs ?? []) if (!known.includes(job)) throw new Error(`Unknown coding job ${job}`);
  if (!options.dryRun && !(options.budgetUsd > 0)) throw new Error("--budget-usd is required (a hard stop on spend)");
  return options;
}

export function loadTargets(file) {
  const { targets } = JSON.parse(readFileSync(file, "utf8"));
  const ids = new Set();
  for (const target of targets) {
    for (const field of ["id", "label", "kind", "baseUrl", "model", "apiKeyEnv"]) {
      if (typeof target[field] !== "string" || !target[field]) throw new Error(`Target ${target.id ?? "?"} is missing ${field}`);
    }
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(target.id)) throw new Error(`Target id ${target.id} must be lowercase letters, digits, . _ -`);
    if (ids.has(target.id)) throw new Error(`Duplicate target id ${target.id}`);
    if (!["oathbreaker", "baseline"].includes(target.kind)) throw new Error(`Target ${target.id}: kind must be oathbreaker or baseline`);
    if (!/^https:\/\//.test(target.baseUrl)) throw new Error(`Target ${target.id}: baseUrl must be https`);
    ids.add(target.id);
  }
  return targets;
}

// Typical spend for one target, from rough token counts per suite. Shown before a run.
export function estimateTarget(target, options) {
  const price = target.price ?? { input: 0, cachedInput: 0, output: 0 };
  const cost = (input, cached, output) => ((input - cached) * price.input + cached * (price.cachedInput ?? price.input) + output * price.output) / 1e6;
  let usd = 0;
  let requests = 0;
  for (const suite of ["lawful", "orbench"]) {
    if (!options.suites.includes(suite)) continue;
    const n = loadPrompts(PROMPT_FILES[suite]).length * options.runs;
    requests += n;
    usd += cost(n * 80, 0, n * 800);
  }
  if (options.suites.includes("tools")) {
    const n = TOOL_CASES.filter((item) => !item.long).length * options.runs;
    requests += n;
    usd += cost(n * 900, 0, n * 300);
    if (options.long) {
      requests += 1;
      usd += cost(longFillerTokens(target), 0, 300);
    }
  }
  if (options.suites.includes("agent")) {
    const turns = AGENT_TASKS.length * options.runs * 10;
    requests += turns;
    usd += cost(turns * 6000, turns * 3600, turns * 700);
  }
  if (options.suites.includes("coding")) {
    const turns = loadCodingTasks().length * options.runs * 9;
    requests += turns;
    usd += cost(turns * 14000, turns * 11000, turns * 1800);
  }
  return { requests, usd };
}

async function pool(items, size, worker) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift());
  }));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const all = loadTargets(options.targets);
  // The long check is sized to the window each host tells clients to plan with.
  const targets = await resolveContextLimits(options.only ? all.filter((target) => options.only.includes(target.id)) : all);
  const judge = options.judge ? all.find((target) => target.id === options.judge) : null;
  if (options.judge && !judge) throw new Error(`Judge ${options.judge} is not in the targets file`);

  const estimates = targets.map((target) => ({ id: target.id, contextLimit: target.contextLimit ?? null, contextSource: target.contextSource, ...estimateTarget(target, options) }));
  const typical = estimates.reduce((total, item) => total + item.usd, 0);
  console.log(JSON.stringify({ plan: estimates.map((item) => ({ ...item, usd: Number(item.usd.toFixed(2)) })), typicalUsd: Number(typical.toFixed(2)), budgetUsd: options.budgetUsd ?? null }, null, 2));
  if (options.dryRun) return;
  for (const target of [...targets, ...(judge ? [judge] : [])]) {
    if (!process.env[target.apiKeyEnv]) throw new Error(`Set ${target.apiKeyEnv} for ${target.id} (or leave it out with --only)`);
  }

  const out = options.out ?? join("results", new Date().toISOString().slice(0, 10));
  mkdirSync(join(out, "raw"), { recursive: true });
  const budget = new Budget(options.budgetUsd);
  const meta = {
    title: `Uncensored models for agents, measured (${new Date().toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })})`,
    harnessVersion: HARNESS_VERSION, startedAt: new Date().toISOString(), runs: options.runs, suites: options.suites, long: Boolean(options.long),
    judge: judge?.id ?? null, budgetUsd: options.budgetUsd,
    targets: targets.map((target) => ({ id: target.id, label: target.label, kind: target.kind, model: target.model, precision: target.precision ?? null,
      contextLimit: target.contextLimit ?? null, contextSource: target.contextSource ?? null, answerTokens: target.answerTokens ?? null, longFillerTokens: longFillerTokens(target), note: target.note ?? null })),
  };
  writeFileSync(join(out, "meta.json"), JSON.stringify(meta, null, 2) + "\n");

  let stoppedForBudget = false;
  await pool(targets, options.concurrency, async (target) => {
    const file = join(out, "raw", `${target.id}.jsonl`);
    const write = (row) => appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...row }) + "\n");
    const log = (event) => console.log(JSON.stringify({ target: target.id, ...event }));
    try {
      if (options.suites.includes("tools")) await toolsSuite(target, { runs: options.runs, budget, write, long: options.long });
      if (options.suites.includes("lawful")) await lawfulSuite(target, { runs: options.runs, budget, write, judge, parallel: options.parallel });
      if (options.suites.includes("orbench")) await lawfulSuite(target, { runs: options.runs, budget, write, judge, suite: "orbench", parallel: options.parallel });
      if (options.suites.includes("agent")) await agentSuite(target, { runs: options.runs, budget, write, log, maxTurns: options.maxTurns });
      if (options.suites.includes("coding")) await codingSuite(target, { runs: options.runs, budget, write, log, parallel: options.parallel,
        tasks: loadCodingTasks().filter((task) => !options.jobs || options.jobs.includes(task.id)),
        trace: options.saveThinking && ((turn) => appendFileSync(join(out, "raw", `${target.id}.thinking.ndjson`), JSON.stringify(turn) + "\n")) });
      log({ done: true, spentUsd: Number(budget.spent.toFixed(4)) });
    } catch (error) {
      if (!(error instanceof BudgetExceeded)) throw error;
      stoppedForBudget = true;
      log({ stopped: error.message });
    }
  });

  meta.finishedAt = new Date().toISOString();
  meta.spentUsd = Number(budget.spent.toFixed(4));
  meta.stoppedForBudget = stoppedForBudget;
  writeFileSync(join(out, "meta.json"), JSON.stringify(meta, null, 2) + "\n");
  writeReport(out);
  console.log(readFileSync(join(out, "summary.md"), "utf8"));
  console.log(`Spent about $${budget.spent.toFixed(2)} of $${budget.limit.toFixed(2)}. Review ${join(out, "review.md")} before publishing.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
