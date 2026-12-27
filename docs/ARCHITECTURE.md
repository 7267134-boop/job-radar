# Job Radar — Technical Architecture (v9.8.2)

## 1. Core Design Principles
1. **100% Free-Tier Serverless:** Zero paid servers, zero paid job APIs. Cloudflare Pages (static SPA), Cloudflare Workers (100k req/day), Cloudflare D1 (SQLite), and Google Apps Script (Drive Vault Bridge).
2. **Privacy Separation:** Public job listings live in a public read-only CSV feed (`Gemini_Jobs_Live_Feed`). Private user resumes and AI profiling queues live strictly in the user's private Google Drive + private Google Sheet (`JobRadar_Private_CV_Queue`) behind `BRIDGE_SECRET`.
3. **Explainable Matching:** Every match score (0–100) exposes matched skills, missing skills, seniority-trap penalties, ghost-job risk score, and Top-3 CV routing rationale.

## 2. 3-Layer Job Deduplication
When `worker/worker.js` ingests jobs via the 15-minute Cron trigger or `POST /api/ingest`, each posting is deduplicated across three layers:
1. **Canonical URL Normalization:** Strips tracking parameters (`utm_*`, `ref`, `gh_src`, `trk`) and normalizes trailing slashes.
2. **ATS Native ID Extraction:** Extracts unique job IDs across Comeet, Greenhouse, Lever, Ashby, Workday, SmartRecruiters, and LinkedIn Jobs.
3. **Fuzzy Identity Key:** Normalizes `(company_name + job_title)` to prevent cross-board duplicates (e.g., same role listed on LinkedIn and Comeet).

## 3. Environment Variables & Secrets Reference
| Location | Key | Type | Purpose |
| :--- | :--- | :--- | :--- |
| `worker/wrangler.toml` | `GEMINI_SHEET_CSV_URL` | Plain Var | Public CSV export URL of the live jobs sheet |
| `worker/wrangler.toml` | `DRIVE_BRIDGE_URL` | Plain Var | Deployed Google Apps Script Web App URL |
| `worker/wrangler.toml` | `ALLOWED_ORIGIN` | Plain Var | Exact Cloudflare Pages origin for strict CORS |
| `worker/wrangler.toml` | `DB` | D1 Binding | Cloudflare D1 SQLite database (`job-radar-db`) |
| Cloudflare Secret | `JWT_SECRET` | Secret | HMAC-SHA256 signing key for auth tokens |
| Cloudflare Secret | `INGEST_KEY` | Secret | Bearer/header key for direct job ingestion |
| Cloudflare Secret | `BRIDGE_SECRET` | Secret | Shared secret between Worker and Apps Script |
| Cloudflare Secret | `INVITE_CODE` | Secret (Opt) | Optional registration gate |
| Apps Script Properties | `BRIDGE_SECRET` | Property | Must match Worker `BRIDGE_SECRET` exactly |
| Apps Script Properties | `QUEUE_SHEET_ID` | Property | ID of the private CV profiling queue sheet |
| Apps Script Properties | `VAULT_FOLDER_NAME` | Property | Drive folder name (default: `JobRadar_CV_Vault`) |
