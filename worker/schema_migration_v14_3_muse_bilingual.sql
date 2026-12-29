-- Job Radar v14.3.0 — Muse 26-Column Bilingual Contract Migration (A-Z)
-- Adds English native fields (V-Y) and original_date_source (Z) written by Gemini & Meta Muse.
ALTER TABLE jobs ADD COLUMN summary_en TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN role_overview_en TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN requirements_must_en TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN requirements_nice_en TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN original_date_source TEXT DEFAULT '';
