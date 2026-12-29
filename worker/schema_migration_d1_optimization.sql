-- Job Radar v14.1.2 — D1 Read/Write Optimization Migration (Idempotent, 0 ILS Free Tier)
-- Eliminates Full Table Scans on jobs (Layer 1b canonical_url, Layer 2 company+title) and rate_limits(reset_at),
-- and adds kv_meta for Gemini Live Sheet SHA-256 Hash Guard.

CREATE INDEX IF NOT EXISTS idx_jobs_canonical_url ON jobs(canonical_url, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_company_title ON jobs(LOWER(TRIM(company)), LOWER(TRIM(title)), updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);
CREATE INDEX IF NOT EXISTS idx_user_cvs_user_order ON user_cvs(user_id, is_default DESC, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_hide_rules_user_order ON user_hide_rules(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kv_meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
