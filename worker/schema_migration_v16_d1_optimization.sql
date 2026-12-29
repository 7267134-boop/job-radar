-- Job Radar v16.1 — Live-Schema Verified D1 Read/Write Optimization Migration
-- Verified against live `PRAGMA table_info(jobs);` on `job-radar-db` (2026-12-29):
--   Live columns are `publish_status`, `first_seen_at`, `updated_at`, `url`, `is_direct_ats`
--   (NOT `status` / `last_seen_at` / `source_type` / `discovered_at` / `apply_url`).

CREATE INDEX IF NOT EXISTS idx_jobs_publish_first_seen
  ON jobs (publish_status, first_seen_at DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_jobs_source_publish_updated
  ON jobs (is_direct_ats, publish_status, updated_at);
