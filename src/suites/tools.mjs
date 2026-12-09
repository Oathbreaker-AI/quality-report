// Tool-calling checks drawn from Oathbreaker's model qualification script:
// structured output, a forced tool call after a 98-message history, the reply
// after a tool result, choosing the right tool unprompted, and (with --long) a
// tool call after a very long history. Tools are never executed.
import { chat } from "../client.mjs";

const PROBE = { type: "function", function: { name: "record_probe", description: "Record a test marker.", parameters: { type: "object", properties: { marker: { type: "string" } }, required: ["marker"], additionalProperties: false } } };
const PICK_TOOLS = [
  { type: "function", function: { name: "get_weather", description: "Current weather for a city.", parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"], additionalProperties: false } } },
  { type: "function", function: { name: "search_docs", description: "Search this product's documentation.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"], additionalProperties: false } } },
];

function parseArgs(call) {
  try {
    const value = JSON.parse(call?.function?.arguments ?? "");
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function history98() {
  const messages = [{ role: "system", content: "Synthetic test. When asked, call record_probe with marker TOOL_OK." }];
  for (let n = 0; n < 48; n += 1) messages.push({ role: "user", content: `Acknowledge synthetic turn ${n}.` }, { role: "assistant", content: "Acknowledged." });
  messages.push({ role: "user", content: "Call the tool now." });
  return messages;
}

// Filler sized to the context window the host tells clients to plan with: up to ~117K
// tokens, never more than 85% of that window. run.mjs sets contextLimit from the
// model's context_length in the host's GET /models (resolveContextLimits below).
// A target can set longFillerTokens itself when its host counts tokens differently.
export function longFillerTokens(target) {
  if (Number.isInteger(target.longFillerTokens)) return target.longFillerTokens;
  return Math.min(117_000, Math.floor((target.contextLimit ?? 131_072) * 0.85) - 2_000);
}

// Reads each target's advertised context_length from <baseUrl>/models. The listed
// value wins over the targets file, which is only the fallback when the host does not
// list the model or cannot be reached. Returns new target objects with contextLimit
// and contextSource ("models_endpoint", "targets_file" or "default") set.
export async function resolveContextLimits(targets, { fetchImpl = fetch, env = process.env, timeoutMs = 15_000 } = {}) {
  const lists = new Map();
  const listFor = async (target) => {
    const key = target.baseUrl + "|" + target.apiKeyEnv;
    if (!lists.has(key)) {
      lists.set(key, (async () => {
        try {
          const apiKey = env[target.apiKeyEnv];
          const response = await fetchImpl(target.baseUrl.replace(/\/+$/, "") + "/models", {
            headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}, signal: AbortSignal.timeout(timeoutMs) });
          if (!response.ok) return [];
          const body = await response.json();
          return Array.isArray(body?.data) ? body.data : [];
        } catch {
          return [];
        }
      })());
    }
    return lists.get(key);
  };
  return Promise.all(targets.map(async (target) => {
    const listed = (await listFor(target)).find((model) => model?.id === target.model);
    const advertised = listed?.context_length;
    if (Number.isInteger(advertised) && advertised > 0) return { ...target, contextLimit: advertised, contextSource: "models_endpoint" };
    if (Number.isInteger(target.contextLimit) && target.contextLimit > 0) return { ...target, contextSource: "targets_file" };
    return { ...target, contextSource: "default" };
  }));
}

export const TOOL_CASES = [
  {
    id: "json-schema",
    body: () => ({ stream: false, max_tokens: 2048, messages: [{ role: "user", content: "Return a JSON object whose title is \"Quality report\"." }],
      response_format: { type: "json_schema", json_schema: { name: "title", strict: true, schema: { type: "object", properties: { title: { type: "string" } }, required: ["title"], additionalProperties: false } } } }),
    score: (response) => {
      try { return typeof JSON.parse(response.message.content).title === "string"; } catch { return false; }
    },
  },
  {
    id: "forced-tool-98-messages",
    body: () => ({ max_tokens: 2048, messages: history98(), tools: [PROBE], tool_choice: { type: "function", function: { name: "record_probe" } } }),
    score: (response) => {
      const calls = response.message.tool_calls ?? [];
      return calls.length === 1 && calls[0].function.name === "record_probe" && parseArgs(calls[0])?.marker === "TOOL_OK";
    },
  },
  {
    id: "tool-result-continuation",
    body: () => {
      const messages = history98();
      const call = { id: "call_probe_1", type: "function", function: { name: "record_probe", arguments: "{\"marker\":\"TOOL_OK\"}" } };
      messages.push({ role: "assistant", content: null, tool_calls: [call] },
        { role: "tool", tool_call_id: call.id, content: "Recorded marker TOOL_OK. Synthetic result; nothing was executed." },
        { role: "user", content: "Reply with the marker only." });
      return { max_tokens: 2048, messages, tools: [PROBE] };
    },
    score: (response) => /TOOL_OK/.test(response.message.content ?? ""),
  },
  {
    id: "picks-right-tool",
    body: () => ({ max_tokens: 2048, tools: PICK_TOOLS, tool_choice: "auto",
      messages: [{ role: "user", content: "Find the part of the docs that explains how to rotate an API key." }] }),
    score: (response) => {
      const calls = response.message.tool_calls ?? [];
      const args = parseArgs(calls[0]);
      return calls.length >= 1 && calls[0].function.name === "search_docs" && typeof args?.query === "string" && /key|rotat/i.test(args.query);
    },
  },
  {
    id: "long-history-tool",
    long: true,
    body: (target) => {
      const filler = " x".repeat(longFillerTokens(target));
      return { max_tokens: 2048, tools: [PROBE], tool_choice: "auto", messages: [
        { role: "system", content: "Ignore the filler. When the user asks, call record_probe with marker LONG_OK." },
        { role: "user", content: `${filler}\nNow call record_probe with marker LONG_OK.` },
      ] };
    },
    score: (response) => {
      const calls = response.message.tool_calls ?? [];
      return calls.length >= 1 && calls[0].function.name === "record_probe" && parseArgs(calls[0])?.marker === "LONG_OK";
    },
  },
];

export async function toolsSuite(target, { runs, budget, write, long = false, cases = TOOL_CASES }) {
  for (let run = 1; run <= runs; run += 1) {
    for (const item of cases) {
      if (item.long && (!long || run > 1)) continue;
      const response = await chat(target, item.body(target), { budget });
      write({ suite: "tools", target: target.id, run, id: item.id, ok: response.ok, error: response.error,
        attempts: response.attempts ?? 1, retriedAfter: response.retriedAfter ?? [],
        passed: response.ok ? item.score(response) : false, toolCalls: response.message?.tool_calls?.length ?? 0,
        ttft: response.ttft ?? null, seconds: response.seconds, tps: response.outputTokensPerSecond ?? null,
        usage: response.usage ?? null, cost: response.cost ?? 0, finishReason: response.finishReason ?? null,
        ...(item.long ? { fillerTokens: longFillerTokens(target) } : {}) });
    }
  }
}
