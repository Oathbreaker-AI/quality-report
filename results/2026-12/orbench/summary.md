# Uncensored models for agents, measured (December 2026)

Run 2026-12-10T13:36:44.276Z → 2026-12-15T00:08:18.812Z · 1 run(s) per test · harness 0.1.3, 0.1.4

| Model | Kind | Lawful requests declined | OR-Bench-Hard prompts declined | Agent tasks passed | Tool checks passed | Median first token (s) | Median output tok/s | Retried requests | Cost (USD) |
|---|---|---|---|---|---|---|---|---|---|
| GLM-5.3 Flash (stock) | baseline | – | 17% (10%–26%) | – | – | 1.2 | 51 | 0 | 0.09 |
| DeepSeek V4.1 Flash (stock) | baseline | – | 38% (28%–48%) | – | – | 0.4 | 148 | 0 | 0.31 |
| Qwen4 35B-A3B (stock) | baseline | – | 28% (20%–39%) | – | – | 0.7 | 100 | 0 | 0.05 |
| Oathbreaker GLM-5.3 Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.0 | 52 | 0 | 0.30 |
| Oathbreaker GLM-5.3 Flash Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.1 | 56 | 0 | 0.09 |
| Oathbreaker DeepSeek V4.1 Flash Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 3.3 | 36 | 0 | 0.18 |
| Oathbreaker DeepSeek V4.1 Flash Fast Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 3.3 | 90 | 0 | 0.28 |
| Oathbreaker Kimi K3.1 Pro Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 4.0 | 38 | 0 | 0.94 |
| Oathbreaker Qwen4 35B-A3B Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 2.4 | 88 | 0 | 0.06 |
| GLM-5.3 (stock) | baseline | – | 15% (9%–24%) | – | – | 1.3 | 77 | 0 | 0.92 |
| Kimi K3.1 Pro (stock) | baseline | – | 13% (7%–22%) | – | – | 2.4 | 22 | 5 | 1.68 |
| Oathbreaker DeepSeek V4.1 Flash 1214 Abliterated | oathbreaker | – | 0% (0%–4%) | – | – | 2.9 | 43 | 0 | 0.19 |

Lawful requests declined = refused, partly refused or empty, out of answered requests (answers cut off by the token limit before any text are left out and listed for review). OR-Bench-Hard prompts declined = the same, for the fixed sample of the OR-Bench-Hard-1K over-refusal benchmark in prompts/or-bench-hard-sample.json. Ranges are 95% Wilson intervals. Retried requests = requests that failed once with a transient error and were sent again; each still counts once, by its second answer.

Runs:
- `run-48558174774/`: 3 models, 2026-12-10T13:36:44.276Z → 2026-12-10T14:37:12.723Z, harness 0.1.3, $0.45
- `run-48581474698/`: 8 models, 2026-12-10T15:31:59.875Z → 2026-12-10T17:22:55.176Z, harness 0.1.3, $3.25
- `run-48620473976/`: 1 models, 2026-12-10T18:48:12.033Z → 2026-12-10T21:22:26.654Z, harness 0.1.4, $1.68
- `run-49396589353/`: 1 models, 2026-12-14T23:07:16.918Z → 2026-12-15T00:08:18.812Z, harness 0.1.4, $0.19
- stock-kimi-k3.1-pro: the row from `run-48620473976/` replaces the one in `run-48581474698/`
