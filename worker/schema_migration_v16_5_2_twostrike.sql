-- Job Radar v16.5.2 — Two-Strike run_id/6h Guard & Bidirectional Gemini Ack Columns
-- Strictly additive migration (safe on existing poller_pending_archive & poller_raw_inbox).

ALTER TABLE poller_pending_archive ADD COLUMN strike_1_run_id TEXT DEFAULT '';
ALTER TABLE poller_pending_archive ADD COLUMN strike_1_evidence_quote TEXT DEFAULT '';
ALTER TABLE poller_pending_archive ADD COLUMN strike_2_evidence_quote TEXT DEFAULT '';
ALTER TABLE poller_raw_inbox ADD COLUMN gemini_notes TEXT DEFAULT '';
