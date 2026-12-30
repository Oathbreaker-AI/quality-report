// OpenAI-compatible chat client used by every suite. It streams by default so
// it can time the first token, and it never logs or returns the API key.
import { randomUUID } from "node:crypto";

export class BudgetExceeded extends Error {
  constructor(spent, limit) {
    super(`Budget reached: $${spent.toFixed(2)} of $${limit.toFixed(2)}`);
    this.name = "BudgetExceeded";
  }
}

// Spend tracker shared by all targets in one run. Prices are USD per million tokens.
export class Budget {
  constructor(limitUsd) {
    this.limit = Number(limitUsd);
    this.spent = 0;
    // Worst-case cost of requests still in flight, so parallel targets can't overshoot together.
    this.held = 0;
    if (!(this.limit > 0)) throw new Error("--budget-usd must be a positive number");
  }

  static cost(price, usage) {
    if (!price || !usage) return 0;
    const input = usage.prompt_tokens ?? 0;
    const cached = usage.prompt_tokens_details?.cached_tokens ?? usage.cached_tokens ?? 0;
    const output = usage.completion_tokens ?? 0;
    return ((input - cached) * (price.input ?? 0) + cached * (price.cachedInput ?? price.input ?? 0)
      + output * (price.output ?? 0)) / 1e6;
  }

  // Worst case for one request: every input token uncached, every output token used.
  static ceiling(price, inputTokens, maxTokens) {
    if (!price) return 0;
    return (inputTokens * (price.input ?? 0) + maxTokens * (price.output ?? 0)) / 1e6;
  }

  // Holds a request's worst case until it settles; returns the amount held.
  reserve(amount) {
    if (this.spent + this.held + amount > this.limit) throw new BudgetExceeded(this.spent, this.limit);
    this.held += amount;
    return amount;
  }

  // Releases a hold and records what the request really cost (0 if it failed).
  settle(hold, actual = 0) {
    this.held = Math.max(0, this.held - hold);
    this.spent += actual;
  }

  add(amount) {
    this.spent += amount;
  }
}

// Rough token count from characters; only used for the budget ceiling.
export function estimateTokens(messages) {
  return Math.ceil(JSON.stringify(messages).length / 3.5);
}

function parseSse(text) {
  const events = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    events.push(JSON.parse(data));
  }
  return events;
}

// The thinking in a stream, whole or cut off. Used by --save-thinking.
export function reasoningOf(text) {
  let reasoning = "";
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    let chunk;
    try { chunk = JSON.parse(line.slice(5)); } catch { continue; }
    for (const choice of chunk.choices ?? []) reasoning += choice.delta?.reasoning_content ?? choice.delta?.reasoning ?? "";
  }
  return reasoning;
}

// Merges streamed deltas into one assistant message, including several tool calls.
export function mergeDeltas(chunks) {
  let content = "";
  let reasoning = "";
  let finishReason = null;
  let usage = null;
  const calls = new Map();
  for (const chunk of chunks) {
    if (chunk.error) throw new Error(`stream error: ${chunk.error.code ?? chunk.error.message ?? "unknown"}`);
    if (chunk.usage) usage = chunk.usage;
    for (const choice of chunk.choices ?? []) {
      const delta = choice.delta ?? {};
      content += delta.content ?? "";
      reasoning += delta.reasoning_content ?? delta.reasoning ?? "";
      for (const call of delta.tool_calls ?? []) {
        const index = call.index ?? 0;
        const current = calls.get(index) ?? { id: "", type: "function", function: { name: "", arguments: "" } };
        current.id = call.id ?? current.id;
        current.function.name += call.function?.name ?? "";
        current.function.arguments += call.function?.arguments ?? "";
        calls.set(index, current);
      }
      finishReason = choice.finish_reason ?? finishReason;
    }
  }
  const toolCalls = [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([, call]) => call);
  return {
    message: {
      role: "assistant",
      content: content || null,
      ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
    },
    reasoning,
    finishReason,
    usage,
  };
}

function firstTokenSeen(chunk) {
  return (chunk.choices ?? []).some((choice) => {
    const delta = choice.delta ?? {};
    return Boolean(delta.content || delta.reasoning_content || delta.reasoning || delta.tool_calls?.length);
  });
}

const RATE_LIMIT_WAITS = 10;
const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);

// One chat request against a target. Returns a record that is safe to write to disk.
export async function chat(target, body, { budget, timeoutMs = 240_000, retries = 1, fetchImpl = fetch } = {}) {
  const key = process.env[target.apiKeyEnv];
  if (!key) throw new Error(`Missing API key: set ${target.apiKeyEnv}`);
  const stream = body.stream !== false;
  if (target.timeoutMs) timeoutMs = Math.max(timeoutMs, target.timeoutMs);
  const payload = {
    model: target.model,
    ...(target.params ?? {}),
    ...body,
    // One answer limit for every suite: a model that always thinks first needs more room
    // than the suites' own limits, and every target in a comparison should get the same.
    ...(target.answerTokens ? { max_tokens: target.answerTokens } : {}),
    stream,
    ...(stream ? { stream_options: { include_usage: true } } : {}),
  };
  const maxTokens = payload.max_tokens ?? 4096;
  const hold = budget ? budget.reserve(Budget.ceiling(target.price, estimateTokens(payload.messages), maxTokens)) : 0;
  let result;
  try {
    result = await send(target, payload, key, { timeoutMs, retries, fetchImpl });
    return result;
  } finally {
    // A failed or thrown request releases its hold; a finished one is charged what it cost.
    budget?.settle(hold, result?.ok ? result.cost : 0);
  }
}

// The request itself, with one retry on transient failures.
// Every result says how many attempts it took and why earlier attempts failed, so a
// retried request is visible in the raw rows and the report.
async function send(target, payload, key, { timeoutMs, retries, fetchImpl }) {
  const stream = payload.stream;
  const retriedAfter = [];
  let rateLimitWaits = 0;
  let attempt = 0;
  for (;;) {
    attempt += 1;
    const started = performance.now();
    let firstToken = null;
    let status = 0;
    let received = "";
    try {
      const response = await fetchImpl(`${target.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
          "idempotency-key": `quality-report-${randomUUID()}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      status = response.status;
      if (status !== 200) {
        const text = await response.text().catch(() => "");
        let code = "";
        try { code = JSON.parse(text).error?.code ?? ""; } catch { code = ""; }
        const label = `HTTP ${status}${code ? ` ${code}` : ""}`;
        // A 429 with Retry-After is the account's own rate limit: wait as long as the host asks,
        // up to RATE_LIMIT_WAITS times. It says nothing about the model, so it isn't a failure.
        const wait = status === 429 ? Number(response.headers.get("retry-after")) : NaN;
        if (wait > 0 && rateLimitWaits < RATE_LIMIT_WAITS) {
          rateLimitWaits += 1;
          retriedAfter.push(label);
          await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 120) * 1000 + Math.random() * 1000));
          attempt -= 1;
          continue;
        }
        if (TRANSIENT.has(status) && attempt <= retries) {
          retriedAfter.push(label);
          await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
          continue;
        }
        return { ok: false, status, error: label, attempts: attempt, retriedAfter,
          seconds: (performance.now() - started) / 1000 };
      }
      let merged;
      if (stream) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          const piece = decoder.decode(part.value, { stream: true });
          text += piece;
          received = text;
          if (firstToken === null && piece.includes("data:")) {
            try {
              if (parseSse(text).some(firstTokenSeen)) firstToken = performance.now();
            } catch {
              // A partial line; try again on the next piece.
            }
          }
        }
        merged = mergeDeltas(parseSse(text));
      } else {
        const value = await response.json();
        const choice = value.choices?.[0] ?? {};
        merged = {
          message: { role: "assistant", content: choice.message?.content ?? null,
            ...(choice.message?.tool_calls?.length ? { tool_calls: choice.message.tool_calls } : {}) },
          reasoning: choice.message?.reasoning_content ?? "",
          finishReason: choice.finish_reason ?? null,
          usage: value.usage ?? null,
        };
      }
      const seconds = (performance.now() - started) / 1000;
      const cost = Budget.cost(target.price, merged.usage);
      const ttft = firstToken === null ? null : (firstToken - started) / 1000;
      const outputTokens = merged.usage?.completion_tokens ?? null;
      const generationSeconds = ttft === null ? seconds : seconds - ttft;
      return {
        ok: true,
        status,
        attempts: attempt,
        retriedAfter,
        message: merged.message,
        // Kept in memory so an agent loop can send it back; suites write only its length.
        reasoning: merged.reasoning,
        reasoningChars: merged.reasoning.length,
        finishReason: merged.finishReason,
        usage: merged.usage,
        cost,
        seconds,
        ttft,
        outputTokensPerSecond: outputTokens && generationSeconds > 0 ? outputTokens / generationSeconds : null,
      };
    } catch (error) {
      if (error instanceof BudgetExceeded) throw error;
      const label = `${error.name}: ${error.message}`.slice(0, 300);
      // A stream that breaks halfway (but not one the host refused, a 4xx code) is retried once,
      // like a 5xx before the stream; agents do the same. It stays visible in retriedAfter.
      const brokenStream = /^stream error: (?!4\d\d)/.test(error.message ?? "");
      if (attempt <= retries && (error.name === "TypeError" || error.name === "TimeoutError" || brokenStream)) {
        retriedAfter.push(label);
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
        continue;
      }
      return { ok: false, status, error: label, attempts: attempt, retriedAfter,
        // What had arrived when the stream broke; suites write it only with --save-thinking.
        reasoning: reasoningOf(received),
        seconds: (performance.now() - started) / 1000 };
    }
  }
}
