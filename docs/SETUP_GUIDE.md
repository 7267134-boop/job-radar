# Job Radar — End-to-End Setup & Deployment Guide

## Step 1: Prepare Google Sheets
1. **Public Jobs Feed (`Gemini_Jobs_Live_Feed`):**
   - Create a Google Sheet with columns `A1:R1` matching the scanner schema (`job_uid, title, company, location, work_mode, category, level, apply_url, source, posted_at, description_snippet, skills_csv, salary_hint, ghost_risk, verified_at, is_student_friendly, is_english_required, notes`).
   - Share as **Anyone with the link → Viewer**.
   - Copy its Sheet ID into `worker/wrangler.toml` (`GEMINI_SHEET_CSV_URL`).
2. **Private CV Queue (`JobRadar_Private_CV_Queue`):**
   - Create a **private** Google Sheet (Restricted access only) with columns `A1:L1` for pending CV profiling jobs.
   - Keep its Sheet ID out of Git; store it only in Google Apps Script Properties.

## Step 2: Deploy the Private Drive Vault Bridge (`drive_bridge/Code.gs`)
1. Open [script.google.com](https://script.google.com) and create a new project.
2. Paste `drive_bridge/Code.gs` into the editor.
3. Open **Project Settings → Script Properties** and add:
   - `BRIDGE_SECRET`: Strong random 64-char string
   - `QUEUE_SHEET_ID`: Your private `JobRadar_Private_CV_Queue` Sheet ID
   - `VAULT_FOLDER_NAME`: `JobRadar_CV_Vault`
4. Click **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** *(all endpoints strictly enforce `BRIDGE_SECRET`)*
5. Copy the resulting Web App URL.

## Step 3: Deploy Cloudflare D1, Worker & Pages
Either run `.\Deploy-JobRadar.ps1` (Windows) or run manually:
```bash
cd worker
npx wrangler login
npx wrangler d1 create job-radar-db
# Paste returned database_id into worker/wrangler.toml
npx wrangler d1 execute job-radar-db --remote --file=./schema.sql

npx wrangler secret put JWT_SECRET
npx wrangler secret put INGEST_KEY
npx wrangler secret put BRIDGE_SECRET
# Optional: npx wrangler secret put INVITE_CODE

npx wrangler deploy
cd ..
npx wrangler pages deploy public --project-name=job-radar-web
```
After the first deploy, set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to your exact `https://<project>.pages.dev` URL and run `npx wrangler deploy` once more.

## Step 4: Activate Automated Job Discovery (v16.5.2 Parallel Staging)
- **Public Jobs Feed (`Gemini_Jobs_Live_Feed`):** Uses the 26-column bilingual HE+EN schema (`A:Z`) with 24 official domains and Dual-Origin canonical company naming (v16.4.1).
- **Parallel GitHub Actions Poller ([`job-radar-ats-poller`](https://github.com/7267134-boop/job-radar-ats-poller)):** Runs 4 staggered, Shabbat/Yom-Tov-gated (`shabbat_guard.py`, Lod `294421` Fail-Closed) workflows staging clean candidates into `POST /api/poller/stage-inbox` and Two-Strike liveness reports into `POST /api/poller/liveness-report`.
- **Apps Script Staging Hub Bridge (`drive_bridge/Code.gs`):** Set `STAGING_HUB_SHEET_ID` in Script Properties and re-deploy (`Manage deployments -> Edit -> New version -> Deploy`) to enable bidirectional `/api/poller/gemini-ack` sync between `JobRadar_Poller_Staging_Hub` and Cloudflare D1.
- **D1 Migrations:** Apply `worker/schema_migration_v16_5_parallel_staging.sql` and `worker/schema_migration_v16_5_2_twostrike.sql` before deploying `worker/worker.js` (`v16.5.2`).
