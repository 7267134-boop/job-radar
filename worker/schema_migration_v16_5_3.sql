-- Job Radar v16.5.3: persist Gemini archive action notes on poller_pending_archive
ALTER TABLE poller_pending_archive ADD COLUMN gemini_action_notes TEXT DEFAULT '';
