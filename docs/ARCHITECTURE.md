# Job Radar — Technical Architecture (v16.5.3)

## 1. Core Design Principles
1. **100% Free-Tier Serverless:** Zero paid servers, zero paid job APIs. Cloudflare Pages (static SPA), Cloudflare Workers (100k req/day), Cloudflare D1 (SQLite), and Google Apps Script (Drive Vault Bridge).
2. **Privacy Separation:** Public job listings live in a public read-only CSV feed (`Gemini_Jobs_Live_Feed`). Private user resumes and AI profiling queues live strictly in the user's private Google Drive + private Google Sheet (`JobRadar_Private_CV_Queue`) behind `BRIDGE_SECRET`.
3. **Explainable Matching:** Every match score (0–100) exposes matched skills, missing skills, seniority-trap penalties, ghost-job risk score, and Top-3 CV routing rationale.

## 2. 4-Layer Job Deduplication
When `worker/worker.js` ingests jobs via the 15-minute Cron trigger, `POST /api/ingest`, or `POST /api/poller/stage-inbox`, each posting is deduplicated across four layers:
1. **Canonical URL Normalization:** Strips tracking parameters (`utm_*`, `ref`, `gh_src`, `trk`) and normalizes trailing slashes.
2. **ATS & Board Native ID Extraction:** Extracts unique job IDs across Comeet, Greenhouse, Lever, Ashby, Workday, SmartRecruiters, LinkedIn numeric IDs, and Amazon numeric IDs.
3. **Fuzzy Identity Key:** Normalizes `(company_name + job_title)` to prevent cross-board duplicates (e.g., same role listed on LinkedIn and Comeet).
4. **Cross-Source Attribution (`canonical_key`):** Tracks `first_seen_winner` across `github_actions`, `gemini_sheet`, and `existing_d1`, keyed strictly by `canonical_key` for bidirectional `/api/poller/gemini-ack` sync.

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
| Apps Script Properties | `STAGING_HUB_SHEET_ID` | Property | ID of `JobRadar_Poller_Staging_Hub` (4-tab Gemini ↔ Poller bridge) |

## 4. Parallel Staging, Bidirectional Ack & Two-Strike Liveness (v16.5.2)
- **Producer Repo:** [`https://github.com/7267134-boop/job-radar-ats-poller`](https://github.com/7267134-boop/job-radar-ats-poller) runs 4 staggered, Shabbat/Yom-Tov-gated (`shabbat_guard.py`, Hebcal Lod `geonameid=294421` Fail-Closed) workflows (`wf_stage_discovery_apis`, `wf_stage_discovery_browsers` Firefox-only, `wf_full_liveness_twostrike`, `wf_telemetry_os_benchmark`). Legacy hourly `job_radar_poller.yml` cron is disabled (`workflow_dispatch` only).
- **Poller API Contract (`/api/poller/*` — Auth: `Bearer WORKER_INGEST_TOKEN` / `X-Ingest-Key` / `X-Bridge-Secret`):**
  1. `POST /api/poller/stage-inbox`: Deduplicates by canonical URL, LinkedIn numeric ID, Amazon numeric ID, and `company+title`; logs honest telemetry (`ERR:NO_RESPONSE`, `ERR:HTTP_<code>`, `BLOCKED_<code>`, `EMPTY_200_SUSPECT`, `OK`) into `poller_telemetry_runs` and stages net-new candidates into `poller_raw_inbox`.
  2. `POST /api/poller/liveness-report`: Enforces strict **Two-Strike** (`distinct run_id` AND `>= 6h` elapsed since `first_dead_at`) and preserves both `[S1] ... || [S2] ...` evidence quotes in `poller_pending_archive`.
  3. `GET /api/poller/export-for-gemini`: Exports pending inbox, Two-Strike archive candidates, telemetry, and cumulative attribution summaries (`*_cumulative`) to `drive_bridge/Code.gs`.
  4. `POST /api/poller/gemini-ack`: Bidirectional sync called by `Code.gs` keyed strictly by `canonical_key` (zero row-shift risk), normalizing canonical enums (`PENDING`, `APPROVED_PROMOTED`, `DUPLICATE_LIVE`, `REJECTED`).
  5. `POST /api/poller/diff`: 50% Circuit Breaker-protected ATS diff endpoint (returns `HTTP 409` on mass-drop anomalies).
- **Canonical Data Standards:**
  - **24 Official Domains (v16.4.0):** 21 CS/Tech domains + 3 isolated Non-CS Engineering domains (`Hardware, Electrical & Chips`, `Biomedical & MedTech Engineering`, `Mechanical, Industrial & Optics Engineering`).
  - **Dual-Origin Company Naming (v16.4.1):** 70 Israeli domestic brands unified in clean canonical Hebrew (`בזק`, `הוט`, `רפאל`, `אלביט`, `נס`, `מטריקס`, `מלם תים`, etc.) + global tech brands in canonical English, backed by bidirectional HE↔EN search and `public/company_logos.json` + `/api/company-logos` Hebrew aliases.
