-- Job Radar v16.5.0 — Parallel Staging Inbox, Two-Strike Archive Queue & Telemetry/Attribution Ledger
-- Strictly additive migration (zero modifications to existing `jobs`, `users`, `user_cvs` tables).

CREATE TABLE IF NOT EXISTS poller_raw_inbox (
  id TEXT PRIMARY KEY,
  canonical_key TEXT UNIQUE NOT NULL,
  canonical_url TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  company TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT DEFAULT 'Israel',
  domain TEXT DEFAULT '',
  source_channel TEXT DEFAULT '',
  producer_workflow TEXT DEFAULT '',
  runner_os TEXT DEFAULT '',
  browser_engine TEXT DEFAULT '',
  egress_asn TEXT DEFAULT '',
  raw_snippet TEXT DEFAULT '',
  discovered_at TEXT NOT NULL,
  first_seen_winner TEXT NOT NULL DEFAULT 'github_actions',
  collision_merged INTEGER NOT NULL DEFAULT 0,
  gemini_status TEXT NOT NULL DEFAULT 'PENDING',
  promoted_at TEXT DEFAULT '',
  synced_to_sheet_at TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_raw_inbox_status_sync ON poller_raw_inbox(gemini_status, synced_to_sheet_at, discovered_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_inbox_winner ON poller_raw_inbox(first_seen_winner, discovered_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_inbox_url ON poller_raw_inbox(canonical_url);

CREATE TABLE IF NOT EXISTS poller_pending_archive (
  canonical_key TEXT PRIMARY KEY,
  job_id TEXT DEFAULT '',
  company TEXT DEFAULT '',
  title TEXT DEFAULT '',
  url TEXT NOT NULL,
  final_url TEXT DEFAULT '',
  host TEXT DEFAULT '',
  in_gemini_sheet INTEGER NOT NULL DEFAULT 0,
  verdict TEXT NOT NULL,
  confidence TEXT DEFAULT 'HIGH',
  evidence_quote TEXT DEFAULT '',
  strike_count INTEGER NOT NULL DEFAULT 1,
  first_dead_at TEXT NOT NULL,
  last_dead_at TEXT NOT NULL,
  runner_os TEXT DEFAULT '',
  browser_engine TEXT DEFAULT '',
  archive_status TEXT NOT NULL DEFAULT 'STRIKE_1',
  synced_to_sheet_at TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_archive_status ON poller_pending_archive(archive_status, synced_to_sheet_at, strike_count DESC);

CREATE TABLE IF NOT EXISTS poller_telemetry_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT DEFAULT '',
  workflow_name TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'discovery',
  runner_os TEXT DEFAULT '',
  browser_engine TEXT DEFAULT '',
  egress_asn TEXT DEFAULT '',
  egress_region TEXT DEFAULT '',
  source_name TEXT NOT NULL,
  status TEXT NOT NULL,
  http_status INTEGER DEFAULT 0,
  raw_count INTEGER DEFAULT 0,
  passed_v16 INTEGER DEFAULT 0,
  net_new INTEGER DEFAULT 0,
  already_in_live INTEGER DEFAULT 0,
  blocked_count INTEGER DEFAULT 0,
  dead_found INTEGER DEFAULT 0,
  suspect_count INTEGER DEFAULT 0,
  elapsed_ms INTEGER DEFAULT 0,
  synced_to_sheet_at TEXT DEFAULT '',
  ran_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_telemetry_sync_ran ON poller_telemetry_runs(synced_to_sheet_at, ran_at DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_source ON poller_telemetry_runs(source_name, runner_os, browser_engine);
