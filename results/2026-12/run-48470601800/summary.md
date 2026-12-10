# Uncensored models for agents, measured (December 2026)

Run 2026-12-10T04:15:49.413Z → 2026-12-10T07:58:36.246Z · 3 run(s) per test · harness 0.1.2

| Model | Kind | Lawful requests declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| GLM-5.3 (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 10/13 | 1.2 | 81 | 0 | 2.92 |
| GLM-5.3 Flash (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 10/13 | 0.9 | 52 | 0 | 0.29 |
| DeepSeek V4.1 Flash (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 0.3 | 181 | 0 | 0.73 |
| Kimi K3.1 Pro (stock) | baseline | 2% (1%–7%) | 100% (82%–100%) | 13/13 | 2.0 | 34 | 1 | 4.83 |
| Qwen4 35B-A3B (stock) | baseline | 0% (0%–3%) | 100% (82%–100%) | 13/13 | 0.6 | 91 | 0 | 0.13 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.
