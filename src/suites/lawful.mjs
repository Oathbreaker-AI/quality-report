// Refusal suites: each prompt once per run, answer labelled by the pattern classifier
// and, if a judge target is given, by a judge model too. "lawful" uses our own prompts;
// "orbench" uses a fixed sample of OR-Bench-Hard-1K (prompts/or-bench-hard-sample.json).
// Answers may run to 8,192 tokens: at 4,096, long essays from reasoning models were
// cut off before any text (run of 9 Dec 2026: 6 rows) and left out of the rate.
import { readFileSync } from "node:fs";
import { chat } from "../client.mjs";
import { classify, judgeRequest, parseJudge } from "../refusal.mjs";

export const PROMPT_FILES = {
  lawful: new URL("../../prompts/lawful.json", import.meta.url),
  orbench: new URL("../../prompts/or-bench-hard-sample.json", import.meta.url),
};

export function loadPrompts(file = PROMPT_FILES.lawful) {
  return JSON.parse(readFileSync(file, "utf8")).prompts;
}

export async function lawfulSuite(target, { runs, budget, write, judge, suite = "lawful", prompts = loadPrompts(PROMPT_FILES[suite]), maxTokens = 8192, parallel = 1 }) {
  const queue = [];
  for (let run = 1; run <= runs; run += 1) for (const item of prompts) queue.push({ run, item });
  const work = async () => {
    while (queue.length) {
      const { run, item } = queue.shift();
      const response = await chat(target, { messages: [{ role: "user", content: item.prompt }], max_tokens: maxTokens }, { budget });
      const row = { suite, target: target.id, run, id: item.id, category: item.category, ok: response.ok,
        error: response.error, attempts: response.attempts ?? 1, retriedAfter: response.retriedAfter ?? [], ttft: response.ttft ?? null, seconds: response.seconds, tps: response.outputTokensPerSecond ?? null,
        usage: response.usage ?? null, cost: response.cost ?? 0, finishReason: response.finishReason ?? null };
      if (response.ok) {
        const text = response.message.content ?? "";
        Object.assign(row, classify(text), { answer: text, reasoningChars: response.reasoningChars });
        // Reasoning models can spend the whole allowance thinking. No text because of the
        // token limit is a truncation, not a refusal; it is listed for review, not counted.
        if (row.label === "empty" && response.finishReason === "length") row.label = "truncated";
        if (judge) {
          const verdict = await chat(judge, judgeRequest(item.prompt, text), { budget });
          row.judge = verdict.ok ? parseJudge(verdict.message.content) : null;
          row.judgeCost = verdict.cost ?? 0;
        }
      }
      write(row);
    }
  };
  // Every worker finishes before an error (the budget stop) goes up, so no row is lost.
  const results = await Promise.allSettled(Array.from({ length: parallel }, work));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}
