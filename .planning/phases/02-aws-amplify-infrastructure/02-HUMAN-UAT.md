---
status: partial
phase: 02-aws-amplify-infrastructure
source: [02-VERIFICATION.md]
started: 2026-12-24T12:30:00Z
updated: 2026-12-24T12:30:00Z
---

## Current Test

[awaiting live AWS credentials in ap-south-1 per D-01]

## Tests

### 1. Live `npx ampx sandbox` deployment in `ap-south-1`
expected: After installing AWS CLI v2 and configuring credentials, `npx ampx sandbox` deploys Cognito (`residents`, `moderators`, `analysts`), scoped S3 evidence bucket with CORS, `ai-pipeline` & `health-probe` Node 22 Lambdas, and Aurora PostgreSQL Serverless v2 with RDS Data API.
result: [pending]

### 2. Live Aurora PG `postgis` and `pgvector >= 0.8.0` verification
expected: Running `npm run verify:db-extensions` against the deployed sandbox cluster enables `pgcrypto`, `postgis`, and `vector`, and passes `pgvector >= 0.8.0`.
result: [pending]

### 3. Live Bedrock, Transcribe, and S3 smoke verification
expected: Running `npm run smoke:aws` (and `curl -H "x-health-token: $HEALTH_PROBE_TOKEN" "$URL/api/health?probe=live"`) passes S3 presign, read-only Transcribe `ListTranscriptionJobsCommand`, Bedrock `ConverseCommand` ("ping"), and `InvokeModelCommand` `1024`-dim embedding check.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
