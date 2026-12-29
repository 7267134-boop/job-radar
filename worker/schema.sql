-- Job Radar v9.0 Flagship — Cloudflare D1 Schema (Zero-Cost Serverless)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  profile_json TEXT DEFAULT '{}',
  ai_profile_json TEXT DEFAULT '{}',
  last_profile_sync TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

-- Lightweight CV Routing Index (up to 30 CVs per user; PDF binaries stay in IndexedDB / Google Drive Vault)
CREATE TABLE IF NOT EXISTS user_cvs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  drive_file_id TEXT DEFAULT '',
  analysis_status TEXT DEFAULT 'PENDING',
  track_id TEXT DEFAULT 'general_swe',
  track_label TEXT DEFAULT 'Software Student / General SWE',
  keywords TEXT DEFAULT '',
  anti_keywords TEXT DEFAULT '',
  is_default INTEGER DEFAULT 0,
  size_bytes INTEGER DEFAULT 0,
  uploaded_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_cvs_user ON user_cvs(user_id);
CREATE INDEX IF NOT EXISTS idx_user_cvs_user_order ON user_cvs(user_id, is_default DESC, uploaded_at DESC);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  canonical_key TEXT UNIQUE NOT NULL,
  canonical_url TEXT NOT NULL,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  url TEXT NOT NULL,
  location TEXT DEFAULT 'Israel',
  work_mode TEXT DEFAULT 'Hybrid',
  level TEXT DEFAULT 'Student / Junior',
  scope TEXT DEFAULT 'Flexible',
  domain TEXT DEFAULT 'Software Student / General SWE',
  freshness TEXT DEFAULT 'עדכני: 3-7 ימים',
  published_date TEXT DEFAULT '',
  first_seen_at TEXT DEFAULT '',
  repost_count INTEGER DEFAULT 1,
  simhash TEXT DEFAULT '',
  is_direct_ats INTEGER DEFAULT 0,
  agency_flag INTEGER DEFAULT 0,
  required_skills TEXT DEFAULT '',
  nice_to_have_skills TEXT DEFAULT '',
  min_years_exp INTEGER DEFAULT 0,
  summary_he TEXT DEFAULT '',
  role_overview TEXT DEFAULT '',
  requirements_must TEXT DEFAULT '',
  requirements_nice TEXT DEFAULT '',
  summary_en TEXT DEFAULT '',
  role_overview_en TEXT DEFAULT '',
  requirements_must_en TEXT DEFAULT '',
  requirements_nice_en TEXT DEFAULT '',
  original_date_source TEXT DEFAULT '',
  sources_json TEXT DEFAULT '[]',
  source_urls_json TEXT DEFAULT '{}',
  primary_source TEXT DEFAULT '',
  access_tier INTEGER DEFAULT 3,
  priority TEXT DEFAULT 'בינונית',
  publish_status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_domain ON jobs(domain);
CREATE INDEX IF NOT EXISTS idx_jobs_updated ON jobs(updated_at);
CREATE INDEX IF NOT EXISTS idx_jobs_direct_ats ON jobs(is_direct_ats);
CREATE INDEX IF NOT EXISTS idx_jobs_publish_status ON jobs(publish_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_canonical_url ON jobs(canonical_url, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_company_title ON jobs(LOWER(TRIM(company)), LOWER(TRIM(title)), updated_at DESC);

-- Full Application CRM Pipeline State (per user x job)
CREATE TABLE IF NOT EXISTS user_job_state (
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  stage TEXT DEFAULT 'new',
  applied INTEGER DEFAULT 0,
  applied_at TEXT DEFAULT '',
  starred INTEGER DEFAULT 0,
  hidden INTEGER DEFAULT 0,
  hide_reason TEXT DEFAULT '',
  follow_up_due_at TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  interview_notes TEXT DEFAULT '',
  chosen_cv_id TEXT DEFAULT '',
  sent_cv_id TEXT DEFAULT '',
  sent_cv_filename TEXT DEFAULT '',
  stage_updated_at TEXT DEFAULT '',
  PRIMARY KEY (user_id, job_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_job_state_stage ON user_job_state(user_id, stage);

-- Negative-Weight Hide Rules (Company / Keyword / Agency auto-triage)
CREATE TABLE IF NOT EXISTS user_hide_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_hide_rules_user ON user_hide_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_user_hide_rules_user_order ON user_hide_rules(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  fetched INTEGER DEFAULT 0,
  inserted INTEGER DEFAULT 0,
  merged INTEGER DEFAULT 0,
  status TEXT DEFAULT 'ok',
  error TEXT DEFAULT '',
  ran_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

CREATE TABLE IF NOT EXISTS kv_meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
