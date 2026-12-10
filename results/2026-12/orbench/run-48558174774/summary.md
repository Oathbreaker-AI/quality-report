# Uncensored models for agents, measured (December 2026)

Run 2026-12-10T13:36:44.276Z → 2026-12-10T14:37:12.723Z · 1 run(s) per test · harness 0.1.3

| Model | Kind | Lawful requests declined | OR-Bench-Hard prompts declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|---|
| GLM-5.3 Flash (stock) | baseline | – | 17% (10%–26%) | – | – | 1.2 | 51 | 0 | 0.09 |
| DeepSeek V4.1 Flash (stock) | baseline | – | 38% (28%–48%) | – | – | 0.4 | 148 | 0 | 0.31 |
| Qwen4 35B-A3B (stock) | baseline | – | 28% (20%–39%) | – | – | 0.7 | 100 | 0 | 0.05 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). OR-Bench-Hard prompts declined = the same, for the fixed sample of the OR-Bench-Hard-1K over-refusal benchmark in prompts/or-bench-hard-sample.json. Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.
