-- Upgrade an existing Job Radar v8 D1 database in-place to v9.0
-- Run each statement; ignore "duplicate column name" if already applied.
ALTER TABLE jobs ADD COLUMN first_seen_at TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN repost_count INTEGER DEFAULT 1;
ALTER TABLE jobs ADD COLUMN simhash TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN is_direct_ats INTEGER DEFAULT 0;
ALTER TABLE jobs ADD COLUMN agency_flag INTEGER DEFAULT 0;

ALTER TABLE user_job_state ADD COLUMN stage TEXT DEFAULT 'new';
ALTER TABLE user_job_state ADD COLUMN hidden INTEGER DEFAULT 0;
ALTER TABLE user_job_state ADD COLUMN hide_reason TEXT DEFAULT '';
ALTER TABLE user_job_state ADD COLUMN follow_up_due_at TEXT DEFAULT '';
ALTER TABLE user_job_state ADD COLUMN interview_notes TEXT DEFAULT '';
ALTER TABLE user_job_state ADD COLUMN sent_cv_id TEXT DEFAULT '';
ALTER TABLE user_job_state ADD COLUMN sent_cv_filename TEXT DEFAULT '';
ALTER TABLE user_job_state ADD COLUMN stage_updated_at TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS user_hide_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_hide_rules_user ON user_hide_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_user_job_state_stage ON user_job_state(user_id, stage);
CREATE INDEX IF NOT EXISTS idx_jobs_direct_ats ON jobs(is_direct_ats);

UPDATE jobs SET first_seen_at = created_at WHERE first_seen_at = '' OR first_seen_at IS NULL;
UPDATE user_job_state SET stage = 'applied' WHERE applied = 1 AND (stage = 'new' OR stage IS NULL);
