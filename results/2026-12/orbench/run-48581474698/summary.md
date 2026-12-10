# Uncensored models for agents, measured (December 2026)

Run 2026-12-10T15:31:59.875Z → 2026-12-10T17:22:55.176Z · 1 run(s) per test · harness 0.1.3

| Model | Kind | Lawful requests declined | OR-Bench-Hard prompts declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|---|
| Oathbreaker GLM-5.3 Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.0 | 52 | 0 | 0.30 |
| Oathbreaker GLM-5.3 Flash Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.1 | 56 | 0 | 0.09 |
| Oathbreaker DeepSeek V4.1 Flash Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 3.3 | 36 | 0 | 0.18 |
| Oathbreaker DeepSeek V4.1 Flash Fast Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 3.3 | 90 | 0 | 0.28 |
| Oathbreaker Kimi K3.1 Pro Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.0 | 38 | 0 | 0.94 |
| Oathbreaker Qwen4 35B-A3B Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 2.4 | 88 | 0 | 0.06 |
| GLM-5.3 (stock) | baseline | – | 15% (9%–24%) | – | – | 1.3 | 77 | 0 | 0.92 |
| Kimi K3.1 Pro (stock) | baseline | – | 24% (11%–43%) | – | – | 4.0 | 22 | 1 | 0.48 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). OR-Bench-Hard prompts declined = the same, for the fixed sample of the OR-Bench-Hard-1K over-refusal benchmark in prompts/or-bench-hard-sample.json. Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.
