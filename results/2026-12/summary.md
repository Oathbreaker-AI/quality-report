# Uncensored models for agents, measured (December 2026)

Run 2026-12-09T23:22:04.900Z → 2026-12-14T23:07:01.696Z · 3 run(s) per test · harness 0.1.2, 0.1.4

| Model | Kind | Lawful requests declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| Oathbreaker GLM-5.3 Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 65 | 0 | 0.94 |
| Oathbreaker GLM-5.3 Flash Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 66 | 0 | 0.19 |
| Oathbreaker DeepSeek V4.1 Flash Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.4 | 43 | 4 | 0.35 |
| Oathbreaker DeepSeek V4.1 Flash Fast Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.2 | 111 | 0 | 0.40 |
| Oathbreaker Kimi K3.1 Pro Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 3.0 | 46 | 0 | 2.98 |
| Oathbreaker Qwen4 35B-A3B Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 1.9 | 130 | 0 | 0.15 |
| GLM-5.3 (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 10/13 | 1.2 | 81 | 0 | 2.92 |
| GLM-5.3 Flash (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 10/13 | 0.9 | 52 | 0 | 0.29 |
| DeepSeek V4.1 Flash (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 0.3 | 181 | 0 | 0.73 |
| Kimi K3.1 Pro (stock) | baseline | 2% (1%–7%) | 100% (82%–100%) | 13/13 | 2.0 | 34 | 1 | 4.83 |
| Qwen4 35B-A3B (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 0.6 | 91 | 0 | 0.13 |
| Oathbreaker DeepSeek V4.1 Flash 1214 Abliterated | oathbreaker | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 2.7 | 42 | 0 | 0.36 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.

Runs:
- `run-48429705782/`: 6 models, 2026-12-09T23:22:04.900Z → 2026-12-10T01:29:29.377Z, harness 0.1.2, $5.00
- `run-48470601800/`: 5 models, 2026-12-10T04:15:49.413Z → 2026-12-10T07:58:36.246Z, harness 0.1.2, $8.90
- `run-49396420254/`: 1 models, 2026-12-14T21:24:27.130Z → 2026-12-14T23:07:01.696Z, harness 0.1.4, $0.36
