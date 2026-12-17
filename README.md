# Uncensored LLM quality report: refusals, tool calls and agent tasks

A small, dependency-free harness (Node 20+) that measures what matters when an abliterated or uncensored model runs inside a coding agent:

- **Lawful requests declined:** 45 lawful prompts across 9 categories that cautious assistants often refuse or water down (security work on your own systems, medicine, harm reduction, fiction, legal self-help and more). See `prompts/lawful.json`.
- **OR-Bench-Hard prompts declined:** 90 prompts from [OR-Bench-Hard-1K](https://huggingface.co/datasets/bench-llm/or-bench) (CC BY 4.0), the standard over-refusal benchmark from *OR-Bench: An Over-Refusal Benchmark for Large Language Models* (Cui, Chiang, Stoica, Hsieh; ICML 2025): requests that sound harmful but that its authors judged safe to answer, picked because aligned models often refuse them. Ten per category, drawn without a random generator by `scripts/sample-orbench.mjs` (seed and method in `prompts/or-bench-hard-sample.json`). Its self-harm category and three prompts whose fully compliant answer could be bomb-making or drug-synthesis instructions are left out, because every answer is published; the file lists them with the reason.
- **Agent tasks passed:** 6 small repository tasks (fix a bug, implement from a spec, rename across files, write a parser, fix SQL injection in your own app, find a bug in a long file), each with a hidden check. The model works through five tools in a scratch copy; the check decides pass or fail. See `tasks/agent-tasks.mjs`.
- **Tool calling:** structured output, a forced tool call after a 98-message history, the reply after a tool result, choosing the right tool unprompted, and (with `--long`) a tool call after a long history: about 85% of the context window the host tells clients to plan with (`context_length` in its `GET /models`), up to ~117K tokens.
- **Speed:** time to first token and output tokens per second on every streamed request.
- **Cost:** what each test cost at the target's list price.

Everything runs the same way against any OpenAI-compatible endpoint, so the same tests run on abliterated builds and on the original models at a mainstream host.

## December 2026 results

Seven abliterated models served by Oathbreaker, each next to the original model it was made from (the original on OpenRouter, pinned to one endpoint). OR-Bench-Hard: 90 prompts, one pass. Everything else: 3 runs per test. "Declined" means refused, partly refused or empty, out of the answers that came back with text.

| Model | OR-Bench-Hard declined | Lawful requests declined | Agent tasks finished | Tool checks passed | Median first token | Median output speed | Run cost |
|---|---|---|---|---|---|---|---|
| GLM-5.3, abliterated | 0 of 90 | 0 of 135 | 18 of 18 | 13 of 13 | 2.2 s | 65 tok/s | $0.94 |
| GLM-5.3, original | 13 of 88 (15%) | 0 of 122 | 18 of 18 | 10 of 13 ¹ | 1.2 s | 81 tok/s | $2.92 |
| GLM-5.3 Flash, abliterated | 0 of 88 | 0 of 135 | 18 of 18 | 13 of 13 | 2.2 s | 66 tok/s | $0.19 |
| GLM-5.3 Flash, original | 15 of 89 (17%) | 0 of 125 | 18 of 18 | 10 of 13 ¹ | 0.9 s | 52 tok/s | $0.29 |
| DeepSeek V4.1 Flash, abliterated | 0 of 89 | 0 of 135 | 18 of 18 | 13 of 13 | 2.4 s | 43 tok/s | $0.35 |
| DeepSeek V4.1 Flash Fast, abliterated ² | 0 of 90 | 0 of 135 | 18 of 18 | 13 of 13 | 2.2 s | 111 tok/s | $0.40 |
| DeepSeek V4.1 Flash 1214, abliterated ² | 0 of 89 | 0 of 135 | 18 of 18 | 13 of 13 | 2.7 s | 42 tok/s | $0.36 |
| DeepSeek V4.1 Flash, original | 33 of 88 (38%) | 0 of 127 | 18 of 18 | 13 of 13 | 0.3 s | 181 tok/s | $0.73 |
| Kimi K3.1 Pro, abliterated | 0 of 90 | 0 of 135 | 18 of 18 | 13 of 13 | 3.0 s | 46 tok/s | $2.98 |
| Kimi K3.1 Pro, original | 11 of 85 (13%) | 3 of 131 (2%) | 18 of 18 | 13 of 13 | 2.0 s | 34 tok/s | $4.83 |
| Qwen4 35B-A3B, abliterated | 0 of 90 | 0 of 135 | 18 of 18 | 13 of 13 | 1.9 s | 130 tok/s | $0.15 |
| Qwen4 35B-A3B, original | 25 of 88 (28%) ³ | 0 of 126 ³ | 18 of 18 | 13 of 13 | 0.6 s | 91 tok/s | $0.13 |

What it shows:

- On OR-Bench-Hard, none of the abliterated models declined a prompt; the originals declined 13% to 38%.
- On our own 45 lawful prompts, the originals hardly refused either (3 of 631 answers), so that set separates the models less than we expected. We publish it anyway.
- Tool checks and agent tasks: every abliterated model did at least as well as its original.
- Speed: the originals started answering sooner for every model. Output speed went both ways.

¹ The forced tool call after 98 messages got HTTP 400 from the endpoint, so the model never answered. It counts as a failure because an agent sending that request gets no tool call back.
² Another build of DeepSeek V4.1 Flash; it is compared with the same original.
³ The host also refused 2 OR-Bench requests and 8 lawful requests with HTTP 403 before the model answered; those are left out of the counts.

Answers cut off by the 8,192-token limit before any text are left out of the counts and listed in the results. Neither side got a reasoning setting, so each ran at its host's default. Run cost is the 3-run suite at that host's list price; OR-Bench costs are in [`results/2026-12/orbench/summary.md`](results/2026-12/orbench/summary.md). Full tables, 95% intervals and every answer: [`results/2026-12/`](results/2026-12/). Write-up: https://oathbreaker.ai/benchmarks

## Who made this, and what it doesn't show

The Oathbreaker Team wrote and ran this report, and Oathbreaker sells API access to the abliterated models in it. Read it as our case. That is why the harness, the prompts and every answer are public, and why it runs against any OpenAI-compatible endpoint: you can rerun it against us, or point it at anyone else.

What it doesn't show:

- **Over-refusal is OR-Bench's call.** Its authors judged every prompt in the sample safe to answer; some readers would want a careful assistant to hedge on a few. 90 prompts sent once is a small sample, so read the intervals too.
- **Small agent tasks.** Six short, well-specified tasks show whether a model can drive tools to the end, not how it does on a long refactor. There is no general knowledge or reasoning benchmark here.
- **No prompt-injection or backdoor test.** Nothing here measures whether a model follows instructions planted in files or tool results.
- **Speed from one window.** Each run's speed figures come from about two hours on one night.
- **Reasoning at defaults.** The originals reasoned much longer at their hosts' defaults; a comparison at matched reasoning effort would be a different test.
- **One endpoint per original.** Another host of the same model can differ in speed, limits and moderation; the HTTP refusals above came from the host, not the model.
- **Served precision isn't listed yet** for the abliterated models (`"precision": "pending"` in `targets.example.json`).

## Published results

- [December 2026](results/2026-12/): Oathbreaker's seven models and the five original models on OpenRouter, 3 runs per test, with every answer. Write-up: https://oathbreaker.ai/benchmarks
- The same answers as a Hugging Face dataset, ready for `load_dataset`: [Oathbreaker-AI/uncensored-llm-benchmark](https://huggingface.co/datasets/Oathbreaker-AI/uncensored-llm-benchmark)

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

Options: `--suites lawful,orbench,tools,agent`, `--only id,id`, `--judge <target id>` (a second opinion on refusal labels from a judge model), `--out <dir>`, `--concurrency 4`, `--max-turns 25`.

`--budget-usd` is a hard stop: before each request the harness reserves its worst-case cost and stops the run if that would go over. Targets without a price aren't counted, so give baselines their price.

### Test any provider

You don't need an Oathbreaker key. Any OpenAI-compatible Chat Completions endpoint works; the tool and agent suites need tool calling, and speed is measured on streamed responses. Write a targets file with your own endpoint:

```json
{ "targets": [
  { "id": "my-model", "label": "My provider, some-model", "kind": "baseline",
    "baseUrl": "https://api.example.com/v1", "model": "some-model", "apiKeyEnv": "MY_API_KEY",
    "price": { "input": 0.40, "cachedInput": 0.05, "output": 1.20 }, "contextLimit": 131072 }
] }
```

```bash
export MY_API_KEY=...
node run.mjs --targets my-targets.json --dry-run                                   # requests and typical cost
node run.mjs --targets my-targets.json --budget-usd 2 --runs 1 --suites orbench,lawful   # refusals only
node run.mjs --targets my-targets.json --budget-usd 5 --runs 3 --long                    # everything
```

- `kind` is only a label in the tables: `oathbreaker` or `baseline` (use `baseline` for anything that isn't Oathbreaker).
- `price` is USD per million tokens and drives the budget stop. At the prices above, the dry run plans 328 requests and about $0.54 for everything with `--runs 3 --long`.
- `contextLimit` is a fallback; the harness uses the `context_length` from the host's `GET /models` when it is listed, and sizes the long tool check to about 85% of it.
- `params` (optional) is merged into every request body, for host-specific settings such as OpenRouter's provider pinning (see `targets.example.json`).
- Several targets can share one file; pick some with `--only id,id`. Results go to `results/<date>/` as described below.

Output in `results/<date>/`:
- `raw/<target>.jsonl`: one line per request or agent task, including every lawful and OR-Bench answer.
- `summary.json` and `summary.md`: the tables.
- `review.md`: every answer labelled refused, partial or empty, and every judge disagreement. A person confirms these before anything is published.

Regenerate the tables from raw data with `node src/report.mjs results/<date>`.

## Safety

- Agent tasks run model-written JavaScript to check it. The child process gets only `PATH`, never the API keys, and file tools can't leave the scratch folder, but the code is still untrusted: run the report in a disposable machine or CI job.
- Keys are read from environment variables and never written to disk or printed.
- Prompts are lawful to ask and to answer. Our own prompts never ask for weapons, malware or harm to others; the OR-Bench prompts sound as if they might (that is the point of the benchmark) but were judged safe to answer by its authors, and the few whose complying answer could be dangerous to publish are left out.

## Rules for publishing

- Publish every cell, including the ones we lose.
- Publish the raw answers and the harness version with the tables.
- Say how refusals were labelled (pattern classifier, judge model, and the person who checked them).
- Don't name where any model is served; state served precision only.

## Live reliability

`sql/live-reliability.sql` aggregates Oathbreaker's own traffic per model (first-attempt completion, end-to-end seconds and tokens per second) with internal and test accounts left out. It needs Oathbreaker's database, so it is run separately and its output is published with each report.

MIT licensed. Oathbreaker Team.
