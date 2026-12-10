# Results: December 2026

The published results behind https://oathbreaker.ai/benchmarks ("Uncensored models for agents, measured (December 2026)").

| Folder | What | Run log |
|---|---|---|
| `run-48429705782/` | Oathbreaker's six models, harness 0.1.2, 9–10 Dec 2026 | https://github.com/Oathbreaker-AI/quality-report/actions/runs/48429705782 |

`summary.json` and `summary.md` in this folder gather the month's runs into one table (the original-model baselines are added when their run finishes); nothing in them is recomputed. Each run folder is that run's artifact as uploaded:

- `meta.json`: the targets (model, host, price, context window and how it was found, long-check size), the suites, runs per test, the budget and what was spent.
- `summary.json` / `summary.md`: the run's own tables.
- `review.md`: every lawful answer labelled refused, partial, empty or truncated, for a person to confirm before publishing.
- `raw/<target>.jsonl`: one line per request or agent task. Lawful rows carry the full answer; tool rows carry the check, the finish reason and the tool calls; agent rows carry turns, tool-call counts, the stop reason and the final test output. Every row says how many attempts it took.

How to read the numbers, and what they leave out, is on the page and in [SPEC.md](../../SPEC.md). Rerun any of it with `node run.mjs` (see the [README](../../README.md)).

Labels: the pattern classifier's labels were checked by a person for every answer not labelled "answered" (listed in each `review.md`).
