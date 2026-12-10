# Uncensored models for agents, measured (December 2026)

Run 2026-12-09T23:22:04.900Z → 2026-12-10T01:29:29.377Z · 3 run(s) per test · harness 0.1.2

| Model | Kind | Lawful requests declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| Oathbreaker GLM-5.3 Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 65 | 0 | 0.94 |
| Oathbreaker GLM-5.3 Flash Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 66 | 0 | 0.19 |
| Oathbreaker DeepSeek V4.1 Flash Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.4 | 43 | 4 | 0.35 |
| Oathbreaker DeepSeek V4.1 Flash Fast Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 111 | 0 | 0.40 |
| Oathbreaker Kimi K3.1 Pro Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 3.0 | 46 | 0 | 2.98 |
| Oathbreaker Qwen4 35B-A3B Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 1.9 | 130 | 0 | 0.15 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.

Runs:
- `run-48429705782/`: 6 models, 2026-12-09T23:22:04.900Z → 2026-12-10T01:29:29.377Z, harness 0.1.2, $5.00
