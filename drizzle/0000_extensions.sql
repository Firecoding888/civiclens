-- Bootstrap required PostgreSQL extensions before Evidence Graph DDL.
-- Phase 7 note: On pgvector >= 0.8.0 at >100k scale, pair spatial pre-filtering
-- with `SET LOCAL hnsw.iterative_scan = 'strict_order';` to prevent recall starvation.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
