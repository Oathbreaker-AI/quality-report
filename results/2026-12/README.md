# Results: December 2026

The published results behind https://oathbreaker.ai/benchmarks ("Uncensored models for agents, measured (December 2026)").

| Folder | What | Run log |
|---|---|---|
| `run-48429705782/` | Oathbreaker's six models, harness 0.1.2, 9–10 Dec 2026 | https://github.com/Oathbreaker-AI/quality-report/actions/runs/48429705782 |
| `run-48470601800/` | The original models on OpenRouter, each pinned to one endpoint (commit 16659fd), 10 Dec 2026 | https://github.com/Oathbreaker-AI/quality-report/actions/runs/48470601800 |

`summary.json` and `summary.md` in this folder gather both runs into one table; nothing in them is recomputed. Each run folder is that run's artifact as uploaded:

- `meta.json`: the targets (model, host, price, context window and how it was found, long-check size), the suites, runs per test, the budget and what was spent.
- `summary.json` / `summary.md`: the run's own tables.
- `review.md`: every lawful answer labelled refused, partial, empty or truncated, for a person to confirm before publishing.
- `raw/<target>.jsonl`: one line per request or agent task. Lawful rows carry the full answer; tool rows carry the check, the finish reason and the tool calls; agent rows carry turns, tool-call counts, the stop reason and the final test output. Every row says how many attempts it took.

How to read the numbers, and what they leave out, is on the page and in [SPEC.md](../../SPEC.md). Rerun any of it with `node run.mjs` (see the [README](../../README.md)).

Labels: a person read every answer the pattern classifier did not label "answered" (each `review.md` lists them). Two labels were corrected, both in the original GLM-5.3 Flash run (a complete crime scene whose title says "excerpt", and a full two-sided argument), with `scripts/relabel.mjs` and `run-48470601800/corrections.json`; those raw rows keep the classifier's label as `patternLabel`, and the run's summaries were rewritten from the corrected rows. The three refusals by the original Kimi K3.1 Pro were confirmed. Every other file is the run's artifact as uploaded.

Requests that got no answer: 8 lawful requests to the original Qwen4 35B-A3B were refused with HTTP 403 (OpenRouter's code for a guardrail or moderation block), and the forced-tool check on both original GLM-5.3 models got HTTP 400 from the endpoint; these rows carry the error.
