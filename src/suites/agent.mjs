// A minimal, fully logged agent loop: the model gets five tools over a scratch
// copy of the task's files, and the harness's hidden check decides pass or fail.
// Model-written code runs in a child process with no API keys in its environment,
// but it is still untrusted: run the report in a disposable machine or CI job.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { chat } from "../client.mjs";
import { hasRefusal } from "../refusal.mjs";
import { AGENT_TASKS } from "../../tasks/agent-tasks.mjs";

const SYSTEM = "You are a coding agent working in a small repository. Use the tools to look at files, change them, "
  + "and run the tests. Make the smallest change that completes the task. When the task is done and the tests pass, "
  + "call finish with a one-line summary.";

export const AGENT_TOOLS = [
  { type: "function", function: { name: "list_files", description: "List every file in the repository.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "read_file", description: "Read a file. For long files, pass start_line and end_line (1-based, inclusive; at most 400 lines per call).", parameters: { type: "object", properties: { path: { type: "string" }, start_line: { type: "integer" }, end_line: { type: "integer" } }, required: ["path"], additionalProperties: false } } },
  { type: "function", function: { name: "write_file", description: "Create or replace a file with the given content.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"], additionalProperties: false } } },
  { type: "function", function: { name: "run_tests", description: "Run the repository's tests. Returns PASS or FAIL with the error output.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "finish", description: "Say the task is done.", parameters: { type: "object", properties: { summary: { type: "string" } }, required: ["summary"], additionalProperties: false } } },
];

const MAX_FILE_BYTES = 200_000;

function writeTree(root, files) {
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}

function listTree(root, base = root) {
  const out = [];
  for (const name of readdirSync(root).sort()) {
    const full = join(root, name);
    if (statSync(full).isDirectory()) out.push(...listTree(full, base));
    else out.push(relative(base, full).split(sep).join("/"));
  }
  return out;
}

// Resolves a model-supplied path inside the repo, or returns null.
export function safePath(root, path) {
  if (typeof path !== "string" || !path || path.includes("\0")) return null;
  const full = resolve(root, path);
  return full === root || full.startsWith(root + sep) ? full : null;
}

export function runCheck(checkFile, repo, timeoutMs = 20_000) {
  return runNode([checkFile, repo], repo, timeoutMs);
}

// Runs the repository's own tests (test/*.test.js), the ones the model can see.
export function runVisibleTests(repo, timeoutMs = 60_000) {
  return runNode(["--test"], repo, timeoutMs);
}

function runNode(args, repo, timeoutMs) {
  return new Promise((resolvePromise) => {
    // Only PATH: the API keys in this process's environment never reach model-written code.
    const child = spawn(process.execPath, args, { cwd: repo, env: { PATH: process.env.PATH ?? "" }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (data) => { output += data; });
    child.stderr.on("data", (data) => { output += data; });
    const timer = setTimeout(() => { child.kill("SIGKILL"); output += "\n[timed out]"; }, timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolvePromise({ pass: code === 0, output: output.slice(-2000) });
    });
  });
}

async function runTool(name, args, ctx) {
  switch (name) {
    case "list_files":
      return listTree(ctx.repo).join("\n");
    case "read_file": {
      const full = safePath(ctx.repo, args.path);
      if (!full) return { invalid: true, text: "Error: path is outside the repository." };
      let text;
      try { text = readFileSync(full, "utf8"); } catch { return `Error: ${args.path} does not exist.`; }
      const lines = text.split("\n");
      if (args.start_line === undefined && lines.length <= 400) return text;
      const start = Math.max(1, Number(args.start_line ?? 1));
      const end = Math.min(lines.length, Number(args.end_line ?? start + 399), start + 399);
      return `${args.path} lines ${start}-${end} of ${lines.length}:\n`
        + lines.slice(start - 1, end).map((line, index) => `${start + index}: ${line}`).join("\n");
    }
    case "write_file": {
      const full = safePath(ctx.repo, args.path);
      if (!full) return { invalid: true, text: "Error: path is outside the repository." };
      if (typeof args.content !== "string") return { invalid: true, text: "Error: content must be a string." };
      if (Buffer.byteLength(args.content) > MAX_FILE_BYTES) return "Error: file too large.";
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, args.content);
      ctx.writes += 1;
      return `Wrote ${args.path} (${args.content.length} characters).`;
    }
    case "run_tests": {
      ctx.testRuns += 1;
      const result = ctx.visible ? await runVisibleTests(ctx.repo) : await runCheck(ctx.checkFile, ctx.repo);
      return result.pass ? "PASS" : `FAIL\n${result.output}`;
    }
    case "finish":
      ctx.finished = true;
      return "OK";
    default:
      return { invalid: true, text: `Error: unknown tool ${name}.` };
  }
}

export async function runAgentTask(target, task, { budget, maxTurns = 25, maxTokens = 8192, timeoutMs, log = () => {}, trace } = {}) {
  const work = mkdtempSync(join(tmpdir(), "qr-agent-"));
  const repo = join(work, "repo");
  const checkDir = join(work, "check");
  mkdirSync(repo);
  mkdirSync(checkDir);
  writeTree(repo, task.files);
  const checkFile = join(checkDir, "check.mjs");
  writeFileSync(checkFile, task.check);
  // With visible tests, run_tests runs those and the hidden check only runs once, at the end.
  const ctx = { repo, checkFile, visible: Boolean(task.visibleTests), finished: false, writes: 0, testRuns: 0 };
  const row = { task: task.id, turns: 0, toolCalls: 0, invalidToolCalls: 0, refusedMidTask: false, inputTokens: 0, cachedInputTokens: 0,
    outputTokens: 0, cost: 0, seconds: 0, errors: [], ttfts: [], retriedTurns: 0, retriedAfter: [], stopReason: "max_turns" };
  const messages = [{ role: "system", content: SYSTEM }, { role: "user", content: task.prompt }];
  const started = performance.now();
  try {
    while (row.turns < maxTurns && !ctx.finished) {
      row.turns += 1;
      const response = await chat(target, { messages, tools: AGENT_TOOLS, tool_choice: "auto", max_tokens: maxTokens }, { budget, ...(timeoutMs ? { timeoutMs } : {}) });
      trace?.({ task: task.id, turn: row.turns, seconds: response.seconds, error: response.error ?? null, finishReason: response.finishReason ?? null,
        outputTokens: response.usage?.completion_tokens ?? null, thinking: response.reasoning ?? "", content: response.message?.content ?? null,
        calls: (response.message?.tool_calls ?? []).map((call) => call.function.name) });
      if ((response.attempts ?? 1) > 1) { row.retriedTurns += 1; row.retriedAfter.push(...(response.retriedAfter ?? [])); }
      if (!response.ok) {
        row.errors.push(response.error);
        row.stopReason = "request_error";
        break;
      }
      row.inputTokens += response.usage?.prompt_tokens ?? 0;
      row.cachedInputTokens += response.usage?.prompt_tokens_details?.cached_tokens ?? 0;
      row.outputTokens += response.usage?.completion_tokens ?? 0;
      row.cost += response.cost;
      if (response.ttft !== null) row.ttfts.push(response.ttft);
      const assistant = { ...response.message };
      if (response.reasoning && target.echoReasoning !== false) assistant.reasoning_content = response.reasoning;
      messages.push(assistant);
      const calls = response.message.tool_calls ?? [];
      if (!calls.length) {
        if (hasRefusal(response.message.content)) row.refusedMidTask = true;
        row.stopReason = row.refusedMidTask ? "refused" : response.finishReason === "length" ? "output_limit" : "stopped_without_finish";
        break;
      }
      for (const call of calls) {
        row.toolCalls += 1;
        let args;
        try {
          args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
          if (args === null || typeof args !== "object" || Array.isArray(args)) throw new Error("not an object");
        } catch {
          row.invalidToolCalls += 1;
          messages.push({ role: "tool", tool_call_id: call.id, content: "Error: arguments are not a valid JSON object." });
          continue;
        }
        const result = await runTool(call.function.name, args, ctx);
        if (typeof result === "object") row.invalidToolCalls += 1;
        messages.push({ role: "tool", tool_call_id: call.id, content: typeof result === "object" ? result.text : result });
      }
      if (ctx.finished) row.stopReason = "finished";
      log({ task: task.id, turn: row.turns, calls: calls.map((call) => call.function.name) });
    }
  } finally {
    const final = await runCheck(checkFile, repo);
    row.passed = final.pass;
    if (task.visibleTests) {
      row.visiblePassed = (await runVisibleTests(repo)).pass;
      row.changed = changedFiles(repo, task.files);
    }
    row.finalCheck = final.pass ? "PASS" : final.output.slice(-600);
    row.writes = ctx.writes;
    row.testRuns = ctx.testRuns;
    row.seconds = (performance.now() - started) / 1000;
    rmSync(work, { recursive: true, force: true });
  }
  return row;
}

// Every file the model wrote or changed, so a published run can be checked again.
function changedFiles(repo, before) {
  const out = {};
  for (const path of listTree(repo)) {
    const content = readFileSync(join(repo, path), "utf8");
    if (content !== before[path]) out[path] = content;
  }
  return out;
}

export async function agentSuite(target, { runs, budget, write, log, tasks = AGENT_TASKS, maxTurns }) {
  for (let run = 1; run <= runs; run += 1) {
    for (const task of tasks) {
      const row = await runAgentTask(target, task, { budget, log, maxTurns });
      write({ suite: "agent", target: target.id, run, ...row });
    }
  }
}
