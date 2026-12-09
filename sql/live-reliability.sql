-- Live reliability from Oathbreaker's own traffic, aggregated per public model id.
-- ?1 = start of the window (Unix ms, e.g. now minus 7 days)
-- ?2 = JSON array of account ids to leave out (internal and test accounts, which
--      also carry the report's own requests), e.g. '["acct_1","acct_2"]'
-- Output has no account, customer or supplier detail, only per-model counts and rates.
-- first_attempt_completed_share: share of requests whose first upstream attempt finished.
-- settled_share also counts client cancellations and balance refusals against the model,
-- so it is shown for context, not as the reliability number.
-- Seconds and tokens per second are end to end (queueing, prompt processing and
-- generation together); time to first token is measured by the harness instead.
WITH r AS (
  SELECT ir.id, ir.model, ir.status, ir.output_tokens, ir.created_at, ir.updated_at,
         (SELECT pa.status FROM provider_attempts pa WHERE pa.request_id = ir.id AND pa.ordinal = 1) AS first_attempt
  FROM inference_requests ir
  WHERE ir.created_at >= ?1
    AND ir.account_id NOT IN (SELECT value FROM json_each(?2))
)
SELECT model,
       COUNT(*) AS requests,
       ROUND(1.0 * SUM(first_attempt = 'completed') / NULLIF(SUM(first_attempt IS NOT NULL), 0), 4) AS first_attempt_completed_share,
       ROUND(1.0 * SUM(status = 'settled') / COUNT(*), 4) AS settled_share,
       ROUND(AVG(CASE WHEN status = 'settled' THEN (updated_at - created_at) / 1000.0 END), 1) AS mean_seconds_settled,
       ROUND(AVG(CASE WHEN status = 'settled' AND output_tokens > 50 AND updated_at > created_at
                      THEN output_tokens * 1000.0 / (updated_at - created_at) END), 1) AS mean_output_tokens_per_second
FROM r
GROUP BY model
ORDER BY requests DESC;
