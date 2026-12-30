# Job Radar — AI Multi-CV Job Discovery, Explainable Router & Autofill Suite

[![Version](https://img.shields.io/badge/version-v16.5.3-2563eb.svg)](https://github.com/7267134-boop/job-radar)
[![Architecture](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20Workers%20%2B%20D1-f38020.svg)](https://developers.cloudflare.com/)
[![Extension](https://img.shields.io/badge/Chrome%20Extension-MV3%20Shadow%20DOM%20v9.8-10b981.svg)](./chrome-autofill-helper)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](./LICENSE)

**Job Radar** is a zero-cost, privacy-first, full-stack job discovery, multi-CV matching, and application CRM platform built specifically for **Israeli Hi-Tech & Global Remote** students, juniors, and early-career engineers.

It runs **100% on free-tier serverless infrastructure** (Cloudflare Pages + Cloudflare Workers + D1 SQLite + Google Apps Script Drive Vault) and pairs an explainable **up-to-30-CV routing engine** with a security-hardened **Chrome Autofill Pro (MV3)** extension.

---

## Key Features

- **Dual-Mode User-First Interface (RTL Hebrew + English Technical Terms):**
  - **All Jobs Mode (Default):** Browse every live role immediately with smart category tabs, company search, work-mode filters, and GPS distance sorting (`My Location`) — no forced onboarding wall.
  - **AI Match Mode:** Upload up to **30 tailored CVs** (PDF/DOCX) locally in IndexedDB or via your private Google Drive Vault; get explainable Top-3 CV recommendations, matched vs. missing keywords, and cross-CV lookup.
- **Zero-Cost Serverless Backend (`worker/` — v16.5.3):**
  - Cloudflare Worker (`16.5.3-sync-shabbat-hardened`) + D1 SQLite with automated 15-minute cron ingestion from `Gemini_Jobs_Live_Feed` (26-column bilingual HE+EN schema `A–Z`, **24 official domains** including 3 isolated Non-CS Engineering tracks, and **v16.4.1 Dual-Origin canonical company naming**: 70 Israeli domestic brands in clean Hebrew + global brands in canonical English with bidirectional HE↔EN search & `company_logos.json` + `/api/company-logos` Hebrew aliases).
  - **Parallel Staging & Two-Strike Architecture (`v16.5.2`):** Staggered, Shabbat/Yom-Tov-gated (`shabbat_guard.py`, Lod `geonameid=294421` Fail-Closed) GitHub Actions workflows in [`job-radar-ats-poller`](https://github.com/7267134-boop/job-radar-ats-poller) feed `POST /api/poller/stage-inbox` and `POST /api/poller/liveness-report` (strict Two-Strike: distinct `run_id` + ≥ 6h cooldown + `[S1] ... || [S2] ...` quotes). Bidirectional Apps Script bridge (`drive_bridge/Code.gs`) syncs `JobRadar_Poller_Staging_Hub` and sends Gemini curation decisions back to D1 via `POST /api/poller/gemini-ack` keyed strictly by `canonical_key`.
  - **4-Layer Deduplication:** Canonical URL normalization, native ATS/LinkedIn/Amazon numeric ID extraction, fuzzy `(company + normalized_title)` matching, and `canonical_key` cross-source attribution (`first_seen_winner`).
  - **Ghost-Job & Seniority-Trap Detector (0–100):** Flags stale postings, agency spam, Workday Talent Pools, and disguised `3+ YOE` / mid-level `II` roles automatically.
- **Application CRM Kanban & Conversion Funnel:**
  - Track applications across `Saved → Applied → Interview → Offer / Rejected` with 7-day follow-up nudges and per-CV conversion analytics.
- **Security-Hardened Chrome Autofill Pro (`chrome-autofill-helper/`, MV3 v9.8):**
  - Renders inside a **closed Shadow DOM** to prevent host-page DOM/CSS tampering.
  - Supports **Comeet, Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, LinkedIn Jobs, Drushim, AllJobs, JobMaster, GotFriends, SQLink, Sahbak, Secret Tel Aviv, and Wellfound**.
  - **Human-in-the-loop guarantee:** Fills form fields cleanly and highlights missing inputs — **never** clicks Submit blindly.
- **Built-In Offline Demo Mode:**
  - Open `public/index.html` locally or deploy to Cloudflare Pages immediately to explore the full UI, scoring engine, and Kanban CRM with sanitized sample data (`public/demo_data.js`) before connecting a live backend.

---

## Architecture Overview

```
[Automated Scanners / Gmail Alerts / ATS Feeds]
                      |
                      v
       Google Sheet (Public CSV Feed)
                      |  (Cloudflare Cron every 15 min)
                      v
  Cloudflare Worker (API + Auth + Deduplication) <---> Cloudflare D1 (SQLite)
        |                                  |
        | (HTTPS + JWT + CORS)             | (BRIDGE_SECRET)
        v                                  v
Cloudflare Pages (SPA Frontend)     Google Apps Script Bridge
        |                                  |
        | (Local Sync)                     v
Chrome Autofill Pro (MV3)           Private Google Drive CV Vault
```

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the complete data flow, database schema, and security model.

---

## Repository Structure

```text
job-radar/
├── public/                        # Static SPA for Cloudflare Pages
│   ├── index.html                 # Main RTL/LTR application shell
│   ├── styles.css                 # Modern light-mode editorial UI
│   ├── app.js                     # State, Dual-Mode UI, Kanban CRM, GPS distance
│   ├── scoring_engine.js          # Explainable 30-CV router & Ghost-Job detector
│   ├── local_vault.js             # Local IndexedDB CV & profile vault
│   ├── demo_data.js               # Sanitized offline interactive demo dataset
│   ├── _headers                   # Cloudflare Pages security headers (CSP, HSTS, Permissions-Policy)
│   ├── assets/                    # Editorial hero & category artwork
│   └── downloads/
│       └── chrome-autofill-helper.zip  # Ready-to-load MV3 extension bundle (v9.8.0)
├── worker/                        # Cloudflare Worker API & D1 SQLite
│   ├── worker.js                  # REST API, JWT auth, Cron CSV ingest, Bridge proxy
│   ├── schema.sql                 # Full D1 database schema
│   ├── schema_migrations_v8_to_v9.sql  # Incremental migration for v8 -> v9 upgrades
│   ├── wrangler.toml              # Worker configuration template (placeholders only)
│   └── wrangler.toml.example      # Reference config copy
├── drive_bridge/
│   └── Code.gs                    # Google Apps Script Web App for private CV Drive Vault
├── chrome-autofill-helper/        # Unpacked Chrome Extension source (MV3 v9.8.0)
│   ├── manifest.json
│   ├── content_radar.js
│   ├── content_ats.js
│   ├── popup.html
│   └── popup.js
├── docs/
│   ├── ARCHITECTURE.md            # System architecture, security model & 3-layer dedup
│   └── SETUP_GUIDE.md             # Step-by-step zero-cost deployment guide
├── Deploy-JobRadar.ps1            # One-command Windows PowerShell deployment script
├── LICENSE                        # MIT License
└── .gitignore
```

---

## Quick Start (5 Minutes)

### 1. Instant Local Preview (Offline Demo Mode)
```bash
git clone https://github.com/7267134-boop/job-radar.git
cd job-radar/public
npx serve .
```
Open the local URL in your browser to explore the full Job Radar UI with sample data.

### 2. Production Deployment (Cloudflare Free Tier)
Follow [`docs/SETUP_GUIDE.md`](./docs/SETUP_GUIDE.md) or run the automated PowerShell script on Windows:
```powershell
.\Deploy-JobRadar.ps1
```
Make sure you configure these **Cloudflare Worker secrets** (`npx wrangler secret put <NAME>` inside `worker/`):
- `JWT_SECRET` — Random 64-char hex/UUID secret for user session signing
- `INGEST_KEY` — API key for external webhook ingestion (`POST /api/ingest`)
- `BRIDGE_SECRET` — Shared secret matching your Google Apps Script `BRIDGE_SECRET` property
- `INVITE_CODE` *(optional)* — Restricts new account registration to invited users

### 3. Install Chrome Autofill Pro (MV3)
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the `chrome-autofill-helper/` folder (or download the bundled ZIP directly from the app header).

---

## Security & Privacy Highlights

- **Zero Secrets in Source Control:** All API keys, Sheet IDs, and personal CVs are externalized to Cloudflare Secrets, Apps Script Properties, and `.gitignore`.
- **Hardened HTTP Headers (`public/_headers`):** Enforces `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS preload, strict CSP, and `Permissions-Policy: geolocation=(self)`.
- **Closed Shadow DOM Extension:** Prevents third-party ATS scripts from reading your autofill overlay or profile state.
- **Constant-Time Secret Verification:** `drive_bridge/Code.gs` uses constant-time XOR comparison (`verifySecret_`) for `BRIDGE_SECRET`.

---

## License

Released under the [MIT License](./LICENSE).
