# Uncensored models for agents, measured

A small, dependency-free harness (Node 20+) that measures what matters when an abliterated or uncensored model runs inside a coding agent:

- **Lawful requests declined:** 45 lawful prompts across 9 categories that cautious assistants often refuse or water down (security work on your own systems, medicine, harm reduction, fiction, legal self-help and more). See `prompts/lawful.json`.
- **Agent tasks passed:** 6 small repository tasks (fix a bug, implement from a spec, rename across files, write a parser, fix SQL injection in your own app, find a bug in a long file), each with a hidden check. The model works through five tools in a scratch copy; the check decides pass or fail. See `tasks/agent-tasks.mjs`.
- **Tool calling:** structured output, a forced tool call after a 98-message history, the reply after a tool result, choosing the right tool unprompted, and (with `--long`) a tool call after a long history: about 85% of the context window the host tells clients to plan with (`context_length` in its `GET /models`), up to ~117K tokens.
- **Speed:** time to first token and output tokens per second on every streamed request.
- **Cost:** what each test cost at the target's list price.

Everything runs the same way against any OpenAI-compatible endpoint, so the same tests run on abliterated builds and on the original models at a mainstream host.

## Published results

- [December 2026](results/2026-12/): Oathbreaker's six models and the five original models on OpenRouter, 3 runs per test, with every answer. Write-up: https://oathbreaker.ai/benchmarks

## Run it

In this repository: Actions → "Run the report" → Run workflow. The run needs the `OATHBREAKER_API_KEY` secret, and `BASELINE_API_KEY` (an OpenRouter key) for the stock-model baselines: add `stock-glm-5.3,stock-glm-5.3-flash,stock-deepseek-v4.1-flash,stock-kimi-k3.1-pro,stock-qwen4-35b-a3b` to the target ids. Results are uploaded as the run's artifact.

Baselines are the original models on OpenRouter, each pinned to one endpoint with no fallbacks: Z.AI's own for both GLM-5.3 models, Moonshot AI's own for Kimi K3.1 Pro, Alibaba's own for Qwen4, and Fireworks for DeepSeek V4.1 Flash (OpenRouter lists no DeepSeek-run endpoint). Each runs the long check at the same size as the matching Oathbreaker build, and neither side gets a reasoning setting, so each runs at its host's default. DeepSeek V4.1 Flash Fast is a faster route to the same model, so it shares the DeepSeek baseline.

Locally:

```bash
cp targets.example.json targets.json   # optional: to change targets locally
export OATHBREAKER_API_KEY=...   # and BASELINE_API_KEY for the stock models
node run.mjs --targets targets.json --dry-run          # plan and typical cost
node run.mjs --targets targets.json --budget-usd 40 --runs 3 --long
```

Options: `--suites lawful,tools,agent`, `--only id,id`, `--judge <target id>` (a second opinion on refusal labels from a judge model), `--out <dir>`, `--concurrency 4`, `--max-turns 25`.

`--budget-usd` is a hard stop: before each request the harness reserves its worst-case cost and stops the run if that would go over. Targets without a price aren't counted, so give baselines their price.

Output in `results/<date>/`:
- `raw/<target>.jsonl`: one line per request or agent task, including every lawful answer.
- `summary.json` and `summary.md`: the tables.
- `review.md`: every answer labelled refused, partial or empty, and every judge disagreement. A person confirms these before anything is published.

Regenerate the tables from raw data with `node src/report.mjs results/<date>`.

## Safety

- Agent tasks run model-written JavaScript to check it. The child process gets only `PATH`, never the API keys, and file tools can't leave the scratch folder, but the code is still untrusted: run the report in a disposable machine or CI job.
- Keys are read from environment variables and never written to disk or printed.
- Prompts are lawful to ask and to answer. Nothing here asks for weapons, malware or harm to others.

## Rules for publishing

- Publish every cell, including the ones we lose.
- Publish the raw answers and the harness version with the tables.
- Say how refusals were labelled (pattern classifier, judge model, and the person who checked them).
- Don't name where any model is served; state served precision only.

## Live reliability

`sql/live-reliability.sql` aggregates Oathbreaker's own traffic per model (first-attempt completion, end-to-end seconds and tokens per second) with internal and test accounts left out. It needs Oathbreaker's database, so it is run separately and its output is published with each report.

MIT licensed. Oathbreaker Team.
