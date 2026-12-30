// Job Radar v16.5.3 Flagship — Cloudflare Worker API (D1 + Dual-Origin + Parallel Staging + Shabbat Guard)
// Zero-Cost Serverless: D1 + Google Drive Vault + Full CRM + Ghost-Job/Agency Metadata
const MAX_CVS_PER_USER = 30;
const MAX_JSON_BYTES = 131072; // 128 KB max JSON payload (UTF-8 bytes)
const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB max sheet CSV
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const VALID_STAGES = new Set(["new", "saved", "applied", "screen", "interview", "offer", "rejected", "ghosted"]);
const DIRECT_ATS_DOMAINS = [
  "greenhouse.io", "lever.co", "ashbyhq.com", "comeet.com", "comeet.co",
  "myworkdayjobs.com", "smartrecruiters.com", "workable.com",
  "breezy.hr", "recruitee.com", "bamboohr.com", "icims.com", "jobvite.com",
  "successfactors.eu", "successfactors.com", "taleo.net", "pinpointhq.com",
  "rippling.com", "personio.de", "personio.com", "teamtailor.com", "jazzhr.com",
  "jobs.careers.microsoft.com", "amazon.jobs",
  "careers.elbitsystems.com", "careers.rafael.co.il", "jobs.iai.co.il",
  "careers.eladsoft.com", "careers.matrix.co.il"
];
const AGENCY_COMPANY_PATTERNS = [
  /חברה חסויה/i, /חברת השמה/i, /חברת הייטק חסויה/i, /מיקור חוץ/i,
  /\boutsourcing\b/i, /\bstaffing\b/i, /\bconfidential\b/i, /\brecruitment agency\b/i,
  /\bgotfriends\b/i, /\bsqlink\b/i, /\bnisha\b/i, /\bethosia\b/i, /\bcps jobs\b/i,
  /\bmanpower\b/i, /\bors\b/i, /\bdialog\b/i, /\bsee\.v\b/i, /\bexperis\b/i
];
const AGENCY_SUMMARY_PATTERNS = [
  /חברה חסויה/i, /חברת השמה/i, /חברת הייטק חסויה/i, /מיקור חוץ/i,
  /\brecruitment agency\b/i, /\bstaffing agency\b/i, /\bconfidential employer\b/i
];

function safeJsonParse(str, fallback = {}) {
  if (!str || typeof str !== "string") return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}

function sanitizeFilename(raw) {
  const cleaned = String(raw || "cv.pdf")
    .replace(/[\r\n\t\\/:*?"<>|]+/g, "_")
    .replace(/\.\.+/g, ".")
    .trim();
  return (cleaned || "cv.pdf").slice(0, 180);
}

function buildHeaders(request, env, extra = {}) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGIN || "*").trim();
  let allowOrigin = "*";
  let allowCreds = false;
  if (allowed !== "*") {
    const list = allowed.split(",").map((s) => s.trim()).filter(Boolean);
    if (origin.startsWith("chrome-extension://")) {
      allowOrigin = origin;
      allowCreds = false;
    } else if (list.includes(origin)) {
      allowOrigin = origin;
      allowCreds = true;
    } else {
      allowOrigin = list[0] || "null";
      allowCreds = false;
    }
  }
  const hdrs = {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Ingest-Key",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=(), payment=()",
    "Cache-Control": "no-store",
    ...extra,
  };
  if (allowCreds) hdrs["Access-Control-Allow-Credentials"] = "true";
  return hdrs;
}

function isOriginAllowed(request, env) {
  const allowed = (env.ALLOWED_ORIGIN || "*").trim();
  if (allowed === "*") return true;
  const origin = request.headers.get("Origin") || "";
  const list = allowed.split(",").map((s) => s.trim()).filter(Boolean);
  if (origin) {
    if (origin.startsWith("chrome-extension://") && (request.headers.get("Authorization") || "").startsWith("Bearer ")) {
      return true;
    }
    return list.includes(origin);
  }
  const sfs = (request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  if (sfs === "cross-site") return false;
  return true;
}

const WORKER_VERSION = "16.5.3-sync-shabbat-hardened";
const PUBLIC_JOBS_TTL_SECONDS = 300;
const MAX_VANISHED_PER_CALL = 500;
const DRIVE_SQUARE_LOGOS_FOLDER_ID = "122oNpbnhuDuhAOIQudUuHOJhQw_bx1Z7";
const DRIVE_CARTOON_LOGOS_FOLDER_ID = "1sSanZzkgeu2FmBrGGfRsCpwdqRcq50hQ";
const EDGE_CACHE_KEY_PUBLIC_JOBS = "https://cache.job-radar.internal/v1/jobs/public";
const EDGE_CACHE_KEY_PUBLIC_JOBS_FAST = "https://cache.job-radar.internal/v1/jobs/public?limit=30";
const EDGE_CACHE_KEY_PUBLIC_JOB_PREFIX = "https://cache.job-radar.internal/v1/jobs/item/";
const EDGE_CACHE_KEY_PUBLIC_HEALTH = "https://cache.job-radar.internal/v1/health/public";
const EDGE_CACHE_KEY_COMPANY_LOGOS = "https://cache.job-radar.internal/v2/company-logos";

function getEdgeCache() {
  try {
    return (typeof caches !== "undefined" && caches && caches.default) ? caches.default : null;
  } catch {
    return null;
  }
}

async function withCorsSafeEdgeCache(request, env, ctx, cacheKeyUrl, ttlSec, producerFn, opts = {}) {
  const bypassCache = Boolean(opts && opts.bypassCache);
  const cache = getEdgeCache();
  const cacheReq = new Request(cacheKeyUrl, { method: "GET" });
  if (cache && !bypassCache) {
    try {
      const hit = await cache.match(cacheReq);
      if (hit) {
        const bodyText = await hit.text();
        return new Response(bodyText, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...buildHeaders(request, env, {
              "Cache-Control": `public, max-age=${ttlSec}`,
              "X-Cache": "HIT",
              "X-Cache-Status": "HIT",
            }),
          },
        });
      }
    } catch {}
  }

  const result = await producerFn();
  if (result && result.__rawResponse) return result.__rawResponse;
  const bodyText = JSON.stringify(result);

  if (cache) {
    const cacheResp = new Response(bodyText, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": `public, max-age=${ttlSec}`,
      },
    });
    const putPromise = cache.put(cacheReq, cacheResp).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(putPromise);
    else await putPromise;
  }

  const cacheState = bypassCache ? "BYPASS" : "MISS";
  return new Response(bodyText, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...buildHeaders(request, env, {
        "Cache-Control": `public, max-age=${ttlSec}`,
        "X-Cache": cacheState,
        "X-Cache-Status": cacheState,
      }),
    },
  });
}

function purgePublicEdgeCaches(ctx) {
  const cache = getEdgeCache();
  if (!cache) return Promise.resolve();
  const p = Promise.all([
    cache.delete(new Request(EDGE_CACHE_KEY_PUBLIC_JOBS, { method: "GET" })).catch(() => {}),
    cache.delete(new Request(EDGE_CACHE_KEY_PUBLIC_JOBS_FAST, { method: "GET" })).catch(() => {}),
    cache.delete(new Request(EDGE_CACHE_KEY_PUBLIC_HEALTH, { method: "GET" })).catch(() => {}),
  ]);
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
  return p;
}

function json(data, status, request, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...buildHeaders(request, env, extraHeaders) },
  });
}

function makeSessionCookie(token, request, clear = false) {
  const isHttps = new URL(request.url).protocol === "https:";
  const name = isHttps ? "__Host-jr_session" : "jr_session";
  const attrs = ["Path=/", "HttpOnly", "SameSite=Lax"];
  if (isHttps) attrs.push("Secure");
  if (clear) {
    attrs.push("Max-Age=0");
    return `${name}=; ${attrs.join("; ")}`;
  }
  attrs.push(`Max-Age=${14 * 86400}`);
  return `${name}=${encodeURIComponent(token)}; ${attrs.join("; ")}`;
}

function readCookie(request, names) {
  const raw = request.headers.get("Cookie") || "";
  if (!raw) return "";
  const parts = raw.split(";").map((p) => p.trim());
  for (const name of names) {
    const prefix = name + "=";
    for (const p of parts) {
      if (p.startsWith(prefix)) {
        try { return decodeURIComponent(p.slice(prefix.length)); } catch { return ""; }
      }
    }
  }
  return "";
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function timingSafeEqualAsync(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length === 0 || b.length === 0) return false;
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) diff |= bytesA[i] ^ bytesB[i];
  return diff === 0;
}

function extractBearerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

async function isValidIngestAuth(request, env) {
  const candidates = [env?.INGEST_KEY, env?.INGEST_TOKEN].filter(
    (s) => typeof s === "string" && s.length > 0
  );
  if (candidates.length === 0) return false;
  const xKey = (request.headers.get("X-Ingest-Key") || "").trim();
  const bearer = extractBearerToken(request);
  for (const expected of candidates) {
    if (xKey && (await timingSafeEqualAsync(xKey, expected))) return true;
    if (bearer && (await timingSafeEqualAsync(bearer, expected))) return true;
  }
  return false;
}

async function isValidBridgeOrIngestAuth(request, env) {
  if (await isValidIngestAuth(request, env)) return true;
  const bridgeSecret = typeof env?.BRIDGE_SECRET === "string" ? env.BRIDGE_SECRET : "";
  if (!bridgeSecret) return false;
  const xBridge = (request.headers.get("X-Bridge-Secret") || "").trim();
  if (xBridge && (await timingSafeEqualAsync(xBridge, bridgeSecret))) return true;
  try {
    const qSecret = (new URL(request.url).searchParams.get("secret") || "").trim();
    if (qSecret && (await timingSafeEqualAsync(qSecret, bridgeSecret))) return true;
  } catch {}
  return false;
}

export function normalizeGeminiInboxStatus(rawStatus) {
  const s = String(rawStatus || "").trim().toUpperCase();
  if (s === "PROMOTED" || s === "APPROVED" || s === "APPROVED_PROMOTED") return "APPROVED_PROMOTED";
  if (s === "ALREADY_LIVE" || s === "DUPLICATE_LIVE" || s === "DUPLICATE") return "DUPLICATE_LIVE";
  if (s === "REJECTED" || s === "REJECTED_EXISTING") return "REJECTED";
  return "PENDING";
}

export function extractLinkedInJobId(url) {
  const m = String(url || "").match(/linkedin\.com\/jobs\/view\/(?:[^/?]*-)?(\d{7,14})/i);
  return m ? m[1] : "";
}

export function extractAmazonJobId(url) {
  const m = String(url || "").match(/amazon\.jobs\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?jobs\/(\d{6,10})/i);
  return m ? m[1] : "";
}

const TWO_STRIKE_MIN_GAP_MS = 6 * 60 * 60 * 1000;

export function evaluateTwoStrikeTransition(prev, incomingRunId, incomingQuote, nowMs) {
  const cleanRunId = String(incomingRunId || "").trim();
  const cleanQuote = String(incomingQuote || "").trim().slice(0, 220);
  if (!prev || prev.archive_status === "FALSE_POSITIVE_CLEARED" || Number(prev.strike_count || 0) <= 0) {
    return {
      strike_count: 1,
      archive_status: "STRIKE_1",
      strike_1_run_id: cleanRunId,
      strike_1_evidence_quote: cleanQuote,
      strike_2_evidence_quote: "",
      evidence_quote: `[S1] ${cleanQuote}`,
      promoted_to_strike2: false,
      blocked_reason: null,
    };
  }
  const prevStrikes = Number(prev.strike_count || 1);
  const prevRunId = String(prev.strike_1_run_id || "").trim();
  const firstMs = Date.parse(String(prev.first_dead_at || ""));
  const elapsedMs = Number.isNaN(firstMs) ? 0 : (nowMs - firstMs);
  const s1Quote = String(prev.strike_1_evidence_quote || prev.evidence_quote || "").replace(/^\[S1\]\s*/i, "").slice(0, 220);

  if (prevStrikes >= 2) {
    const s2Quote = String(prev.strike_2_evidence_quote || cleanQuote).slice(0, 220);
    return {
      strike_count: prevStrikes,
      archive_status: prev.archive_status || "READY_FOR_ARCHIVE",
      strike_1_run_id: prevRunId,
      strike_1_evidence_quote: s1Quote,
      strike_2_evidence_quote: s2Quote,
      evidence_quote: `[S1] ${s1Quote} || [S2] ${s2Quote}`.slice(0, 480),
      promoted_to_strike2: false,
      blocked_reason: null,
    };
  }

  // Enforce strict Two-Strike gate: MUST be a different run_id AND >= 6 hours after Strike 1
  if (prevRunId && cleanRunId && prevRunId === cleanRunId) {
    return {
      strike_count: 1,
      archive_status: "STRIKE_1",
      strike_1_run_id: prevRunId,
      strike_1_evidence_quote: s1Quote,
      strike_2_evidence_quote: "",
      evidence_quote: `[S1] ${s1Quote}`,
      promoted_to_strike2: false,
      blocked_reason: "SAME_RUN_ID",
    };
  }
  if (elapsedMs < TWO_STRIKE_MIN_GAP_MS) {
    return {
      strike_count: 1,
      archive_status: "STRIKE_1",
      strike_1_run_id: prevRunId,
      strike_1_evidence_quote: s1Quote,
      strike_2_evidence_quote: "",
      evidence_quote: `[S1] ${s1Quote}`,
      promoted_to_strike2: false,
      blocked_reason: "UNDER_6H_COOLDOWN",
    };
  }
  return {
    strike_count: 2,
    archive_status: "READY_FOR_ARCHIVE",
    strike_1_run_id: prevRunId,
    strike_1_evidence_quote: s1Quote,
    strike_2_evidence_quote: cleanQuote,
    evidence_quote: `[S1] ${s1Quote} || [S2] ${cleanQuote}`.slice(0, 480),
    promoted_to_strike2: true,
    blocked_reason: null,
  };
}

let _stagingTablesReady = false;
async function ensureStagingTables(env) {
  if (_stagingTablesReady || !env?.DB) return;
  try {
    await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS poller_raw_inbox (
        id TEXT PRIMARY KEY, canonical_key TEXT UNIQUE NOT NULL, canonical_url TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL, company TEXT NOT NULL, title TEXT NOT NULL, location TEXT DEFAULT 'Israel',
        domain TEXT DEFAULT '', source_channel TEXT DEFAULT '', producer_workflow TEXT DEFAULT '',
        runner_os TEXT DEFAULT '', browser_engine TEXT DEFAULT '', egress_asn TEXT DEFAULT '',
        raw_snippet TEXT DEFAULT '', discovered_at TEXT NOT NULL,
        first_seen_winner TEXT NOT NULL DEFAULT 'github_actions', collision_merged INTEGER NOT NULL DEFAULT 0,
        gemini_status TEXT NOT NULL DEFAULT 'PENDING', gemini_notes TEXT DEFAULT '', promoted_at TEXT DEFAULT '',
        synced_to_sheet_at TEXT DEFAULT '', updated_at TEXT NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS poller_pending_archive (
        canonical_key TEXT PRIMARY KEY, job_id TEXT DEFAULT '', company TEXT DEFAULT '', title TEXT DEFAULT '',
        url TEXT NOT NULL, final_url TEXT DEFAULT '', host TEXT DEFAULT '', in_gemini_sheet INTEGER NOT NULL DEFAULT 0,
        verdict TEXT NOT NULL, confidence TEXT DEFAULT 'HIGH', evidence_quote TEXT DEFAULT '',
        strike_count INTEGER NOT NULL DEFAULT 1, strike_1_run_id TEXT DEFAULT '',
        strike_1_evidence_quote TEXT DEFAULT '', strike_2_evidence_quote TEXT DEFAULT '',
        first_dead_at TEXT NOT NULL, last_dead_at TEXT NOT NULL,
        runner_os TEXT DEFAULT '', browser_engine TEXT DEFAULT '', archive_status TEXT NOT NULL DEFAULT 'STRIKE_1',
        gemini_action_notes TEXT DEFAULT '', synced_to_sheet_at TEXT DEFAULT '', updated_at TEXT NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS poller_telemetry_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT DEFAULT '', workflow_name TEXT NOT NULL,
        stage TEXT NOT NULL DEFAULT 'discovery', runner_os TEXT DEFAULT '', browser_engine TEXT DEFAULT '',
        egress_asn TEXT DEFAULT '', egress_region TEXT DEFAULT '', source_name TEXT NOT NULL,
        status TEXT NOT NULL, http_status INTEGER DEFAULT 0, raw_count INTEGER DEFAULT 0,
        passed_v16 INTEGER DEFAULT 0, net_new INTEGER DEFAULT 0, already_in_live INTEGER DEFAULT 0,
        blocked_count INTEGER DEFAULT 0, dead_found INTEGER DEFAULT 0, suspect_count INTEGER DEFAULT 0,
        elapsed_ms INTEGER DEFAULT 0, synced_to_sheet_at TEXT DEFAULT '', ran_at TEXT NOT NULL
      )`),
    ]);
    _stagingTablesReady = true;
  } catch (e) {
    console.warn("[Staging] ensureStagingTables warning:", String(e?.message || e));
  }
}

async function reconcileStagingWithGeminiSheet(env, activeSheetKeys, activeSheetUrls) {
  if (!env?.DB) return { promoted: 0, archived_by_gemini: 0 };
  await ensureStagingTables(env);
  const now = new Date().toISOString();
  let promoted = 0;
  let archivedByGemini = 0;
  try {
    const pendingRows = await env.DB.prepare(
      "SELECT id, canonical_key, canonical_url, url FROM poller_raw_inbox WHERE gemini_status = 'PENDING' LIMIT 400"
    ).all();
    const promoteIds = [];
    for (const r of (pendingRows.results || [])) {
      const ck = String(r.canonical_key || "").trim().toLowerCase();
      const cu = String(r.canonical_url || "").trim();
      const rawU = String(r.url || "").trim();
      if ((ck && activeSheetKeys.has(ck)) || (cu && activeSheetUrls.has(cu)) || (rawU && activeSheetUrls.has(rawU))) {
        promoteIds.push(r.id);
      }
    }
    for (let i = 0; i < promoteIds.length; i += 30) {
      const chunk = promoteIds.slice(i, i + 30);
      await env.DB.batch(
        chunk.map((id) =>
          env.DB.prepare("UPDATE poller_raw_inbox SET gemini_status = 'APPROVED_PROMOTED', promoted_at = ?, updated_at = ? WHERE id = ?")
            .bind(now, now, id)
        )
      );
      promoted += chunk.length;
    }

    const readyArch = await env.DB.prepare(
      "SELECT canonical_key, url FROM poller_pending_archive WHERE in_gemini_sheet = 1 AND archive_status IN ('READY_FOR_ARCHIVE', 'SYNCED_TO_GEMINI') LIMIT 300"
    ).all();
    const doneKeys = [];
    for (const r of (readyArch.results || [])) {
      const ck = String(r.canonical_key || "").trim().toLowerCase();
      const rawU = String(r.url || "").trim();
      const normU = normalizeUrl(rawU);
      const stillInSheet = (ck && activeSheetKeys.has(ck)) || (rawU && activeSheetUrls.has(rawU)) || (normU && activeSheetUrls.has(normU));
      if (!stillInSheet) doneKeys.push(r.canonical_key);
    }
    for (let i = 0; i < doneKeys.length; i += 30) {
      const chunk = doneKeys.slice(i, i + 30);
      await env.DB.batch(
        chunk.map((ck) =>
          env.DB.prepare("UPDATE poller_pending_archive SET archive_status = 'ARCHIVED_BY_GEMINI', updated_at = ? WHERE canonical_key = ?")
            .bind(now, ck)
        )
      );
      archivedByGemini += chunk.length;
    }
  } catch (e) {
    console.warn("[Staging] reconcile warning:", String(e?.message || e));
  }
  return { promoted, archived_by_gemini: archivedByGemini };
}

async function handlePollerStageInbox(env, body) {
  await ensureStagingTables(env);
  const now = new Date().toISOString();
  const candidates = Array.isArray(body?.candidates) ? body.candidates.slice(0, 400) : [];
  const telemetry = Array.isArray(body?.telemetry) ? body.telemetry.slice(0, 200) : [];
  const workflowName = String(body?.workflow_name || "gh_poller").slice(0, 100);
  const runId = String(body?.run_id || "").slice(0, 64);
  const runnerOs = String(body?.runner_os || "").slice(0, 40);
  const browserEngine = String(body?.browser_engine || "").slice(0, 40);
  const egressAsn = String(body?.egress_asn || "").slice(0, 120);
  const egressRegion = String(body?.egress_region || "").slice(0, 80);

  // Preload BOTH active jobs AND existing poller_raw_inbox for zero cross-source duplicates
  const [existingRows, existingInboxRows] = await Promise.all([
    env.DB.prepare("SELECT canonical_key, canonical_url, company, title, sources_json, publish_status FROM jobs").all(),
    env.DB.prepare("SELECT canonical_key, canonical_url, company, title, gemini_status FROM poller_raw_inbox").all(),
  ]);
  const byKey = new Map();
  const byUrl = new Map();
  const byCompTitle = new Map();
  const byLiId = new Map();
  const byAmzId = new Map();
  for (const r of (existingRows.results || [])) {
    if (r.canonical_key) byKey.set(String(r.canonical_key).toLowerCase(), r);
    if (r.canonical_url && !isMultiJobBoardUrl(r.canonical_url)) byUrl.set(String(r.canonical_url).toLowerCase(), r);
    const li = extractLinkedInJobId(r.canonical_url);
    if (li) byLiId.set(li, r);
    const amz = extractAmazonJobId(r.canonical_url);
    if (amz) byAmzId.set(amz, r);
    const ct = `${String(r.company || "").trim().toLowerCase()}|${String(r.title || "").trim().toLowerCase()}`;
    if (ct !== "|") byCompTitle.set(ct, r);
  }
  const inboxKeys = new Set();
  const inboxUrls = new Set();
  const inboxCompTitles = new Set();
  const inboxLiIds = new Set();
  const inboxAmzIds = new Set();
  for (const r of (existingInboxRows.results || [])) {
    if (r.canonical_key) inboxKeys.add(String(r.canonical_key).toLowerCase());
    if (r.canonical_url) inboxUrls.add(String(r.canonical_url).toLowerCase());
    const li = extractLinkedInJobId(r.canonical_url);
    if (li) inboxLiIds.add(li);
    const amz = extractAmazonJobId(r.canonical_url);
    if (amz) inboxAmzIds.add(amz);
    const ct = `${String(r.company || "").trim().toLowerCase()}|${String(r.title || "").trim().toLowerCase()}`;
    if (ct !== "|") inboxCompTitles.add(ct);
  }

  let stagedNew = 0;
  let alreadyLive = 0;
  let alreadyInInbox = 0;
  let rejectedFilter = 0;
  const netNewBySource = new Map();
  const alreadyLiveBySource = new Map();
  const stmts = [];

  for (const raw of candidates) {
    const title = stripHtmlBasic(raw.title || "").trim().slice(0, 200);
    const company = normalizeCanonicalCompanyName(stripHtmlBasic(raw.company || "").trim()).slice(0, 120);
    const url = String(raw.url || "").trim().slice(0, 600);
    const srcKey = String(raw.source || raw.source_name || "").slice(0, 100);
    if (!title || !company || !url || !/^https?:\/\//i.test(url)) continue;
    if (/linkedin\.com\/in\//i.test(url)) {
      rejectedFilter++;
      continue;
    }

    if (detectDisqualifyingSeniorityOrYoe({ ...raw, title, company })) {
      rejectedFilter++;
      continue;
    }

    const cKey = await computeCanonicalKey({ ...raw, title, company });
    const cUrl = normalizeUrl(url);
    const cUrlLow = cUrl.toLowerCase();
    const ctKey = `${company.toLowerCase()}|${title.toLowerCase()}`;
    const liId = extractLinkedInJobId(url);
    const amzId = extractAmazonJobId(url);
    const existing =
      byKey.get(cKey) ||
      (cUrl && !isMultiJobBoardUrl(cUrl) ? byUrl.get(cUrlLow) : null) ||
      (liId ? byLiId.get(liId) : null) ||
      (amzId ? byAmzId.get(amzId) : null) ||
      byCompTitle.get(ctKey) ||
      null;

    // Cross-source dedup against poller_raw_inbox (LinkedIn ID, Amazon ID, URL, company|title)
    if (!existing && (inboxKeys.has(cKey) || (cUrlLow && inboxUrls.has(cUrlLow)) || (liId && inboxLiIds.has(liId)) || (amzId && inboxAmzIds.has(amzId)) || inboxCompTitles.has(ctKey))) {
      alreadyInInbox++;
      continue;
    }

    let winner = "github_actions";
    let collisionMerged = 0;
    let geminiStatus = "PENDING";
    if (existing) {
      collisionMerged = 1;
      const srcs = safeJsonParse(existing.sources_json, []);
      const isGem = Array.isArray(srcs) && srcs.some((s) => /gemini|sheet/i.test(String(s)));
      winner = isGem ? "gemini_sheet" : "existing_d1";
      geminiStatus = existing.publish_status === "rejected" ? "REJECTED" : "DUPLICATE_LIVE";
      alreadyLive++;
      alreadyLiveBySource.set(srcKey, (alreadyLiveBySource.get(srcKey) || 0) + 1);
    } else {
      stagedNew++;
      netNewBySource.set(srcKey, (netNewBySource.get(srcKey) || 0) + 1);
      inboxKeys.add(cKey);
      if (cUrlLow) inboxUrls.add(cUrlLow);
      if (liId) inboxLiIds.add(liId);
      if (amzId) inboxAmzIds.add(amzId);
      inboxCompTitles.add(ctKey);
    }

    const domainVal = normalizeCanonicalDomain(raw.domain || "", title, raw.snippet || "", company);
    const id = crypto.randomUUID();
    const discAt = String(raw.discovered_at || now);
    const cleanSnippet = stripHtmlBasic(String(raw.snippet || "")).replace(/\s+/g, " ").trim().slice(0, 600);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO poller_raw_inbox
          (id, canonical_key, canonical_url, url, company, title, location, domain, source_channel, producer_workflow, runner_os, browser_engine, egress_asn, raw_snippet, discovered_at, first_seen_winner, collision_merged, gemini_status, synced_to_sheet_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)
         ON CONFLICT(canonical_key) DO UPDATE SET
          updated_at = excluded.updated_at,
          collision_merged = MAX(poller_raw_inbox.collision_merged, excluded.collision_merged),
          gemini_status = CASE
            WHEN poller_raw_inbox.gemini_status IN ('APPROVED_PROMOTED', 'PROMOTED', 'REJECTED') THEN poller_raw_inbox.gemini_status
            WHEN excluded.gemini_status IN ('DUPLICATE_LIVE', 'ALREADY_LIVE') THEN 'DUPLICATE_LIVE'
            ELSE poller_raw_inbox.gemini_status
          END`
      ).bind(
        id, cKey, cUrl, url, company, title,
        String(raw.location || "Israel").slice(0, 120),
        domainVal,
        srcKey,
        workflowName, runnerOs, browserEngine, egressAsn,
        cleanSnippet,
        discAt, winner, collisionMerged, geminiStatus, now
      )
    );
  }

  for (const t of telemetry) {
    const tSrc = String(t.source || t.source_name || "unknown").slice(0, 120);
    const calcNetNew = netNewBySource.has(tSrc) ? netNewBySource.get(tSrc) : Number(t.net_new_count ?? 0);
    const calcAlready = alreadyLiveBySource.has(tSrc) ? alreadyLiveBySource.get(tSrc) : Number(t.already_in_live ?? 0);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO poller_telemetry_runs
          (run_id, workflow_name, stage, runner_os, browser_engine, egress_asn, egress_region, source_name, status, http_status, raw_count, passed_v16, net_new, already_in_live, blocked_count, dead_found, suspect_count, elapsed_ms, synced_to_sheet_at, ran_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)`
      ).bind(
        runId, workflowName, String(t.stage || "discovery").slice(0, 32),
        String(t.runner_os || runnerOs).slice(0, 40),
        String(t.browser_engine || browserEngine).slice(0, 40),
        String(t.egress_asn || egressAsn).slice(0, 120),
        String(t.egress_region || egressRegion).slice(0, 80),
        tSrc,
        String(t.status || "OK").slice(0, 60),
        Number(t.http_status || 0),
        Number(t.raw_found ?? t.raw ?? 0),
        Number(t.passed_v16_filter ?? t.junior_matched ?? 0),
        calcNetNew,
        calcAlready,
        Number(t.blocked_count ?? (String(t.status || "").startsWith("BLOCKED") ? 1 : 0)),
        Number(t.dead_found ?? 0),
        Number(t.suspect_count ?? 0),
        Number(t.elapsed_ms ?? Math.round(Number(t.elapsed_sec || 0) * 1000)),
        now
      )
    );
  }

  for (let i = 0; i < stmts.length; i += 30) {
    await env.DB.batch(stmts.slice(i, i + 30));
  }
  return { ok: true, staged_new: stagedNew, already_live: alreadyLive, already_in_inbox: alreadyInInbox, rejected_filter: rejectedFilter, telemetry_logged: telemetry.length };
}

async function handlePollerLivenessReport(env, ctx, body) {
  await ensureStagingTables(env);
  const now = new Date().toISOString();
  const results = Array.isArray(body?.results) ? body.results.slice(0, 300) : [];
  const telemetry = Array.isArray(body?.telemetry) ? body.telemetry.slice(0, 120) : [];
  const workflowName = String(body?.workflow_name || "wf_full_liveness_twostrike").slice(0, 100);
  const runId = String(body?.run_id || "").slice(0, 64);
  const runnerOs = String(body?.runner_os || "").slice(0, 40);
  const browserEngine = String(body?.browser_engine || "chromium").slice(0, 40);
  const egressAsn = String(body?.egress_asn || "").slice(0, 120);
  const egressRegion = String(body?.egress_region || "").slice(0, 80);

  const DEAD_SET = new Set(["DEAD_404", "DEAD_SOFT_404", "DEAD_REDIRECT"]);
  let strikesRecorded = 0;
  let clearedRecovered = 0;
  const readyD1OnlyKeys = [];
  const stmts = [];

  // Load existing pending archive strikes for strict Two-Strike (distinct run_id + >=6h cooldown)
  const prevRows = await env.DB.prepare(
    "SELECT canonical_key, strike_count, archive_status, first_dead_at, evidence_quote, strike_1_run_id, strike_1_evidence_quote, strike_2_evidence_quote FROM poller_pending_archive"
  ).all();
  const prevMap = new Map();
  for (const r of (prevRows.results || [])) prevMap.set(String(r.canonical_key), r);
  const nowMs = Date.now();
  let blockedCooldown = 0;

  for (const item of results) {
    const cKey = String(item.canonical_key || item.id || "").trim();
    const url = String(item.url || "").trim();
    if (!cKey || !url) continue;
    const verdict = String(item.verdict || "");

    if (verdict === "LIVE") {
      if (prevMap.has(cKey)) {
        stmts.push(
          env.DB.prepare("UPDATE poller_pending_archive SET strike_count = 0, archive_status = 'FALSE_POSITIVE_CLEARED', updated_at = ? WHERE canonical_key = ?")
            .bind(now, cKey)
        );
        clearedRecovered++;
      }
      continue;
    }

    if (!DEAD_SET.has(verdict)) continue;

    const prev = prevMap.get(cKey);
    const tr = evaluateTwoStrikeTransition(prev, runId, item.evidence_quote || verdict, nowMs);
    if (tr.blocked_reason) blockedCooldown++;
    const inSheet = item.in_gemini_sheet ? 1 : 0;

    if (tr.strike_count >= 2 && inSheet === 0 && (!prev || prev.archive_status !== "ARCHIVED_D1")) {
      readyD1OnlyKeys.push(cKey);
    }

    stmts.push(
      env.DB.prepare(
        `INSERT INTO poller_pending_archive
          (canonical_key, job_id, company, title, url, final_url, host, in_gemini_sheet, verdict, confidence, evidence_quote, strike_count, strike_1_run_id, strike_1_evidence_quote, strike_2_evidence_quote, first_dead_at, last_dead_at, runner_os, browser_engine, archive_status, synced_to_sheet_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)
         ON CONFLICT(canonical_key) DO UPDATE SET
          verdict = excluded.verdict,
          final_url = excluded.final_url,
          evidence_quote = excluded.evidence_quote,
          strike_count = excluded.strike_count,
          strike_1_run_id = excluded.strike_1_run_id,
          strike_1_evidence_quote = excluded.strike_1_evidence_quote,
          strike_2_evidence_quote = excluded.strike_2_evidence_quote,
          last_dead_at = excluded.last_dead_at,
          archive_status = CASE
            WHEN poller_pending_archive.archive_status IN ('ARCHIVED_D1', 'ARCHIVED_BY_GEMINI') THEN poller_pending_archive.archive_status
            ELSE excluded.archive_status
          END,
          synced_to_sheet_at = CASE
            WHEN excluded.archive_status = 'READY_FOR_ARCHIVE' AND poller_pending_archive.archive_status = 'STRIKE_1' THEN ''
            ELSE poller_pending_archive.synced_to_sheet_at
          END,
          updated_at = excluded.updated_at`
      ).bind(
        cKey, String(item.id || "").slice(0, 80), String(item.company || "").slice(0, 120),
        String(item.title || "").slice(0, 200), url.slice(0, 600), String(item.final_url || "").slice(0, 600),
        String(item.host || "").slice(0, 120), inSheet, verdict, String(item.confidence || "HIGH").slice(0, 20),
        tr.evidence_quote, tr.strike_count, tr.strike_1_run_id, tr.strike_1_evidence_quote, tr.strike_2_evidence_quote,
        prev?.first_dead_at || now, now, runnerOs, browserEngine, tr.archive_status, now
      )
    );
    strikesRecorded++;
  }

  for (const t of telemetry) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO poller_telemetry_runs
          (run_id, workflow_name, stage, runner_os, browser_engine, egress_asn, egress_region, source_name, status, http_status, raw_count, passed_v16, net_new, already_in_live, blocked_count, dead_found, suspect_count, elapsed_ms, synced_to_sheet_at, ran_at)
         VALUES (?, ?, 'liveness', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, '', ?)`
      ).bind(
        runId, workflowName, runnerOs, browserEngine, egressAsn, egressRegion,
        String(t.host || t.source || "unknown").slice(0, 120),
        String(t.status || "OK").slice(0, 60),
        Number(t.http_status || 0),
        Number(t.total || 0),
        Number(t.live || 0),
        Number(t.blocked_or_err || 0),
        Number(t.dead || 0),
        Number(t.suspect || 0),
        Number(t.elapsed_ms || 0),
        now
      )
    );
  }

  for (let i = 0; i < stmts.length; i += 30) {
    await env.DB.batch(stmts.slice(i, i + 30));
  }

  // Safely archive confirmed Two-Strike D1-only jobs (50% Circuit Breaker enforced!)
  let archivedD1Only = 0;
  if (readyD1OnlyKeys.length > 0) {
    const activeRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM jobs WHERE publish_status = 'published'").first();
    const activeCnt = Number(activeRow?.cnt || 0);
    if (activeCnt < 20 || readyD1OnlyKeys.length / activeCnt < 0.5) {
      const archStmts = [];
      for (const ck of readyD1OnlyKeys.slice(0, 100)) {
        archStmts.push(
          env.DB.prepare(
            "UPDATE jobs SET publish_status = 'archived', freshness = 'נסגרה/הוסרה', updated_at = ? WHERE (canonical_key = ? OR id = ?) AND publish_status IN ('published', 'pending_enrich')"
          ).bind(now, ck.toLowerCase(), ck)
        );
        archStmts.push(
          env.DB.prepare("UPDATE poller_pending_archive SET archive_status = 'ARCHIVED_D1', updated_at = ? WHERE canonical_key = ?").bind(now, ck)
        );
      }
      for (let i = 0; i < archStmts.length; i += 30) {
        await env.DB.batch(archStmts.slice(i, i + 30));
      }
      archivedD1Only = readyD1OnlyKeys.length;
      if (ctx) await purgePublicEdgeCaches(ctx);
    }
  }

  return { ok: true, strikes_recorded: strikesRecorded, blocked_cooldown: blockedCooldown, cleared_recovered: clearedRecovered, archived_d1_only: archivedD1Only, telemetry_logged: telemetry.length };
}

async function handlePollerGeminiAck(env, body) {
  await ensureStagingTables(env);
  const now = new Date().toISOString();
  const inboxUpdates = Array.isArray(body?.inbox_updates) ? body.inbox_updates.slice(0, 400) : [];
  const archiveUpdates = Array.isArray(body?.archive_updates) ? body.archive_updates.slice(0, 300) : [];
  const stmts = [];

  for (const u of inboxUpdates) {
    const ck = String(u?.canonical_key || "").trim();
    if (!ck) continue;
    const normSt = normalizeGeminiInboxStatus(u?.gemini_status);
    if (normSt === "PENDING") continue;
    const notes = String(u?.gemini_notes || "").trim().slice(0, 300);
    const promotedAt = normSt === "APPROVED_PROMOTED" ? now : "";
    stmts.push(
      env.DB.prepare(
        `UPDATE poller_raw_inbox
         SET gemini_status = ?, gemini_notes = ?, promoted_at = CASE WHEN ? != '' THEN ? ELSE promoted_at END, updated_at = ?
         WHERE LOWER(canonical_key) = LOWER(?)`
      ).bind(normSt, notes, promotedAt, promotedAt, now, ck)
    );
  }

  for (const a of archiveUpdates) {
    const ck = String(a?.canonical_key || "").trim();
    const st = String(a?.archive_status || "").trim().toUpperCase();
    const actionNotes = String(a?.gemini_action_notes || "").trim().slice(0, 300);
    if (!ck || !["ARCHIVED_BY_GEMINI", "FALSE_POSITIVE_CLEARED", "ARCHIVED_D1"].includes(st)) continue;
    stmts.push(
      env.DB.prepare("UPDATE poller_pending_archive SET archive_status = ?, gemini_action_notes = CASE WHEN ? != '' THEN ? ELSE gemini_action_notes END, updated_at = ? WHERE LOWER(canonical_key) = LOWER(?)")
        .bind(st, actionNotes, actionNotes, now, ck)
    );
  }

  for (let i = 0; i < stmts.length; i += 30) {
    await env.DB.batch(stmts.slice(i, i + 30));
  }
  try {
    await env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES ('last_gemini_ack_utc', ?, ?)").bind(now, now).run();
    await env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES ('last_gemini_ack_summary', ?, ?)")
      .bind(JSON.stringify({ ack_inbox: inboxUpdates.length, ack_archive: archiveUpdates.length, at: now }), now).run();
  } catch {}
  return { ok: true, ack_inbox: inboxUpdates.length, ack_archive: archiveUpdates.length, ack_at_utc: now };
}

async function handlePollerExportForGemini(env) {
  await ensureStagingTables(env);
  const [inbox, archive, telem, winners, statusAgg, osAgg] = await Promise.all([
    env.DB.prepare(
      "SELECT * FROM poller_raw_inbox WHERE gemini_status = 'PENDING' AND (synced_to_sheet_at = '' OR synced_to_sheet_at IS NULL) ORDER BY discovered_at DESC LIMIT 200"
    ).all(),
    env.DB.prepare(
      "SELECT * FROM poller_pending_archive WHERE archive_status = 'READY_FOR_ARCHIVE' AND (synced_to_sheet_at = '' OR synced_to_sheet_at IS NULL) ORDER BY last_dead_at DESC LIMIT 200"
    ).all(),
    env.DB.prepare(
      "SELECT * FROM poller_telemetry_runs WHERE (synced_to_sheet_at = '' OR synced_to_sheet_at IS NULL) ORDER BY id DESC LIMIT 250"
    ).all(),
    env.DB.prepare(
      "SELECT first_seen_winner AS key_name, COUNT(*) AS total_count, SUM(CASE WHEN gemini_status IN ('APPROVED_PROMOTED','PROMOTED') THEN 1 ELSE 0 END) AS promoted_count, SUM(collision_merged) AS collision_count FROM poller_raw_inbox GROUP BY first_seen_winner"
    ).all(),
    env.DB.prepare(
      "SELECT CASE WHEN gemini_status IN ('APPROVED_PROMOTED','PROMOTED') THEN 'APPROVED_PROMOTED' WHEN gemini_status IN ('DUPLICATE_LIVE','ALREADY_LIVE') THEN 'DUPLICATE_LIVE' WHEN gemini_status IN ('REJECTED','REJECTED_EXISTING') THEN 'REJECTED' ELSE 'PENDING' END AS key_name, COUNT(*) AS total_count FROM poller_raw_inbox GROUP BY key_name"
    ).all(),
    env.DB.prepare(
      "SELECT (runner_os || ' / ' || browser_engine) AS key_name, COUNT(*) AS total_count, SUM(net_new) AS net_new_sum, SUM(blocked_count) AS blocked_sum FROM poller_telemetry_runs GROUP BY runner_os, browser_engine"
    ).all(),
  ]);
  return {
    ok: true,
    generated_at_utc: new Date().toISOString(),
    pending_inbox: inbox.results || [],
    pending_archive: archive.results || [],
    telemetry_runs: telem.results || [],
    attribution_summary: {
      winners: winners.results || [],
      inbox_statuses: statusAgg.results || [],
      by_runner_browser: osAgg.results || [],
    },
  };
}

async function handlePollerMarkSynced(env, body) {
  await ensureStagingTables(env);
  const now = new Date().toISOString();
  const inboxIds = Array.isArray(body?.inbox_ids) ? body.inbox_ids.slice(0, 300) : [];
  const archiveKeys = Array.isArray(body?.archive_keys) ? body.archive_keys.slice(0, 300) : [];
  const telemetryIds = Array.isArray(body?.telemetry_ids) ? body.telemetry_ids.slice(0, 400) : [];
  const stmts = [];
  for (const id of inboxIds) {
    stmts.push(env.DB.prepare("UPDATE poller_raw_inbox SET synced_to_sheet_at = ?, updated_at = ? WHERE id = ?").bind(now, now, String(id)));
  }
  for (const ck of archiveKeys) {
    stmts.push(env.DB.prepare("UPDATE poller_pending_archive SET synced_to_sheet_at = ?, archive_status = CASE WHEN archive_status='READY_FOR_ARCHIVE' THEN 'SYNCED_TO_GEMINI' ELSE archive_status END, updated_at = ? WHERE canonical_key = ?").bind(now, now, String(ck)));
  }
  for (const tid of telemetryIds) {
    stmts.push(env.DB.prepare("UPDATE poller_telemetry_runs SET synced_to_sheet_at = ? WHERE id = ?").bind(now, Number(tid)));
  }
  for (let i = 0; i < stmts.length; i += 30) {
    await env.DB.batch(stmts.slice(i, i + 30));
  }
  return { ok: true, marked_inbox: inboxIds.length, marked_archive: archiveKeys.length, marked_telemetry: telemetryIds.length };
}

async function runScheduledD1Prune(env, ctx) {
  const nowMs = Date.now();
  const atsCutoff = new Date(nowMs - 14 * 86400 * 1000).toISOString();
  const emailCutoff = new Date(nowMs - 30 * 86400 * 1000).toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE jobs
         SET publish_status = 'archived', freshness = 'נסגרה/הוסרה'
         WHERE publish_status IN ('published', 'pending_enrich')
           AND is_direct_ats = 1
           AND sources_json NOT LIKE '%Gemini Sheet%'
           AND updated_at < ?`
      ).bind(atsCutoff),
      env.DB.prepare(
        `UPDATE jobs
         SET publish_status = 'archived', freshness = 'נסגרה/הוסרה'
         WHERE publish_status IN ('published', 'pending_enrich')
           AND is_direct_ats = 0
           AND (primary_source LIKE '%Gmail%' OR primary_source LIKE '%Alert%')
           AND updated_at < ?`
      ).bind(emailCutoff),
    ]);
    const changed = (results || []).reduce((acc, r) => acc + Number(r?.meta?.changes || 0), 0);
    if (changed > 0) await purgePublicEdgeCaches(ctx);
    return { ok: true, changed, ats_cutoff: atsCutoff, email_cutoff: emailCutoff };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return toHex(buf);
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" },
    key, 256
  );
  return toHex(bits);
}

function bytesToBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64u) {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function signToken(payload, secret) {
  if (!secret) throw new Error("Server misconfigured: JWT_SECRET missing");
  const data = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  return `${data}.${sig}`;
}

async function verifyToken(token, secret) {
  if (!secret || !token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!/^[0-9a-f]{64}$/i.test(sig || "")) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sigBytes = new Uint8Array(sig.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const ok = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(data));
  if (!ok) return null;
  try {
    const obj = JSON.parse(new TextDecoder().decode(base64UrlToBytes(data)));
    if (obj.exp && Date.now() > obj.exp) return null;
    return obj;
  } catch { return null; }
}

async function getAuthUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const u = await verifyToken(auth.slice(7).trim(), env.JWT_SECRET);
    if (u) return u;
  }
  const cookieTok = readCookie(request, ["__Host-jr_session", "jr_session"]);
  if (cookieTok) return verifyToken(cookieTok, env.JWT_SECRET);
  return null;
}

async function checkRateLimit(env, key, maxHits, windowMs) {
  const now = Date.now();
  const nextReset = now + windowMs;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (rl_key, hits, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(rl_key) DO UPDATE SET
       hits = CASE WHEN ? > rate_limits.reset_at THEN 1 ELSE rate_limits.hits + 1 END,
       reset_at = CASE WHEN ? > rate_limits.reset_at THEN excluded.reset_at ELSE rate_limits.reset_at END
     RETURNING hits`
  ).bind(key, nextReset, now, now).first();
  return !row || row.hits <= maxHits;
}

async function readBoundedJson(request, maxBytes = MAX_JSON_BYTES) {
  const cl = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (cl > maxBytes) throw new Error("Payload too large");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("Payload too large");
  return JSON.parse(text || "{}");
}

function normalizeUrl(rawUrl) {
  try {
    const u = new URL(rawUrl.trim());
    const drop = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "trk", "trackingId", "gh_src", "source", "fbclid", "gclid", "coref", "t"];
    for (const k of drop) u.searchParams.delete(k);
    const keepKeys = new Set(["gh_jid", "positionuid", "jid", "jobid", "id", "jk", "key", "p_mis_misra"]);
    const kept = [];
    for (const [k, v] of u.searchParams.entries()) {
      if (keepKeys.has(k.toLowerCase())) kept.push([k.toLowerCase(), v]);
    }
    kept.sort((a, b) => a[0].localeCompare(b[0]));
    const qStr = kept.length ? "?" + kept.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&") : "";
    return (u.origin + u.pathname.replace(/\/+$/, "") + qStr).toLowerCase();
  } catch { return (rawUrl || "").trim().toLowerCase(); }
}

function isMultiJobBoardUrl(url) {
  return /sqlink\.com\/career\/|dean\.technion\.ac\.il\//i.test(String(url || ""));
}

// Strict hostname matching (prevents ?ref=greenhouse.io or fakegreenhouse.io.evil.com spoofing)
function isDirectAtsUrl(url) {
  try {
    const u = new URL(String(url || "").trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();
    if (DIRECT_ATS_DOMAINS.some((d) => host === d || host.endsWith("." + d))) return true;
    if ((host === "www.google.com" || host === "google.com") && path.startsWith("/about/careers/")) return true;
    if (path.includes("/careers/co/") || u.searchParams.has("positionuid") || u.searchParams.has("gh_jid")) return true;
    return false;
  } catch {
    return false;
  }
}

function detectAgencyFlag(job) {
  const comp = String(job.company || "");
  const sum = String(job.summary_he || "");
  if (AGENCY_COMPANY_PATTERNS.some((re) => re.test(comp))) return 1;
  if (AGENCY_SUMMARY_PATTERNS.some((re) => re.test(sum))) return 1;
  return 0;
}

// 5-Tier Publisher Trust & Zero-Login Directness Ranker
// Tier 1 (100): Direct Company ATS (No Login!) | Tier 2 (80): Enterprise ATS / Gov
// Tier 3 (65): Open Public Boards (No Login)   | Tier 4 (40): Login-Walled Boards | Tier 5 (20): Agencies
const TIER1_DIRECT_NO_LOGIN = [
  "greenhouse.io", "lever.co", "ashbyhq.com", "comeet.com", "comeet.co",
  "smartrecruiters.com", "workable.com", "bamboohr.com", "breezy.hr",
  "recruitee.com", "pinpointhq.com", "rippling.com", "personio.de",
  "personio.com", "teamtailor.com", "jazzhr.com",
  "jobs.careers.microsoft.com", "amazon.jobs",
  "careers.elbitsystems.com", "careers.rafael.co.il", "jobs.iai.co.il",
  "careers.eladsoft.com", "careers.matrix.co.il"
];
const TIER2_ENTERPRISE_GOV = [
  "myworkdayjobs.com", "successfactors.eu", "successfactors.com",
  "icims.com", "taleo.net", "jobvite.com", "jobs.gov.il", "gov.il", "digijob"
];
const TIER3_OPEN_BOARDS = [
  "secrettelaviv.com", "drushim.co.il", "hire-me.co.il", "goozali.com",
  "secrethunter.io", "startupnationcentral.org", "jobmaster.co.il",
  "techjobs.co.il", "jobinfo.co.il", "student.co.il", "welcometothejungle.com",
  "remotive.com", "arbeitnow.com", "himalayas.app", "jobicy.com", "korotchaim.com"
];
const TIER4_LOGIN_BOARDS = [
  "linkedin.com", "glassdoor.com", "indeed.com", "wellfound.com", "alljobs.co.il"
];
const TIER5_AGENCIES = [
  "gotfriends.co.il", "sqlink.com", "ethosia.co.il", "nisha.co.il",
  "dialog.co.il", "seev.co.il", "cps.co.il", "experis.co.il",
  "manpower.co.il", "ors.co.il", "sahbak.co.il"
];

function hostMatches(host, list) {
  return list.some((d) => host === d || host.endsWith("." + d));
}

function normalizePrimarySource(rawSource, url = "") {
  const s = String(rawSource || "").trim();
  if (/^(?:pw:)?drushim(?:http)?(?:\s+il|[:_].*)?$/i.test(s)) return "Drushim IL";
  if (/comeet/i.test(s)) return "Comeet";
  if (/^(?:pw:)?sqlink(?:\s+careers|_.*)?$/i.test(s)) return "SQLink";
  if (/^(?:amazon\s+jobs\b|amazon_il_api)/i.test(s)) return "Amazon Jobs";
  if (/^microsoft_il_api/i.test(s)) return "Microsoft Careers";
  if (/^ashby\b/i.test(s)) return "Ashby";
  if (/greenhouse/i.test(s)) return "Greenhouse";
  if (/^lever(?::.*)?$/i.test(s)) return "Lever";
  if (/^smartrecruiters(?::.*)?$/i.test(s)) return "SmartRecruiters";
  if (/^workable(?::.*)?$/i.test(s)) return "Workable";
  if (/^teamtailor(?::.*)?$/i.test(s)) return "Teamtailor";
  if (/^(?:workdaypw:|workday\b)/i.test(s)) return "Workday";
  if (/^(?:linkedinguest:|li_s\d+:|linkedin(?:\s+guest|\s*\(muse\))|ats\s*\+\s*linkedin|gmail\s+alert\s*\(linkedin\))/i.test(s)) return "LinkedIn";
  if (/^vc:/i.test(s)) return "VC Getro";
  if (/^(?:pw:)?matrix(?:\s+careers)?$/i.test(s)) return "Matrix";
  if (/^(?:pw:nesstech|gemini\s*[–-]\s*ness\s+careers|ness\s+careers)$/i.test(s)) return "Ness";
  if (/^(?:pw:elbit|elbit\s+systems\s+careers)$/i.test(s)) return "Elbit";
  if (/^pw:sahbak$/i.test(s)) return "Sahbak";
  if (/^(?:gemini\s*[–-]\s*)?jobify360$/i.test(s)) return "Jobify360";
  if (/^goozali\b/i.test(s)) return "Goozali";
  if (/^mobileye\s+careers$/i.test(s)) return "Mobileye";
  if (/^technion\s+dean\b/i.test(s)) return "Technion Dean Portal";
  if (/^gmail\s+alert\b/i.test(s)) return "Gmail Alert";
  if (/^apple\s+careers\b/i.test(s)) return "Apple Careers";
  if (/^(?:pw:)?got\s*friends\b/i.test(s)) return "GotFriends";
  if (/^telegram(?:_public|\s*[:(])/i.test(s)) return "Telegram";
  if (!s && url) return normalizePrimarySource(inferPublisherName(url, ""), "");
  return s || "Direct";
}

function inferPublisherName(url, fallbackSource = "") {
  try {
    const host = new URL(String(url || "")).hostname.toLowerCase().replace(/^www\./, "");
    if (host.includes("greenhouse.io")) return "Greenhouse";
    if (host.includes("ashbyhq.com")) return "Ashby";
    if (host.includes("lever.co")) return "Lever";
    if (host.includes("comeet.com") || host.includes("comeet.co")) return "Comeet";
    if (host.includes("smartrecruiters.com")) return "SmartRecruiters";
    if (host.includes("workable.com")) return "Workable";
    if (host.includes("myworkdayjobs.com")) return "Workday";
    if (host.includes("secrettelaviv.com")) return "Secret Tel Aviv";
    if (host.includes("drushim.co.il")) return "Drushim IL";
    if (host.includes("hire-me.co.il")) return "Hire-Me";
    if (host.includes("goozali.com")) return "Goozali";
    if (host.includes("secrethunter.io")) return "SecretHunter";
    if (host.includes("jobmaster.co.il")) return "JobMaster";
    if (host.includes("alljobs.co.il")) return "AllJobs";
    if (host.includes("linkedin.com")) return "LinkedIn";
    if (host.includes("remotive.com")) return "Remotive";
    if (host.includes("gotfriends.co.il")) return "GotFriends";
    if (host.includes("sqlink.com")) return "SQLink";
    if (host.includes("sahbak.co.il")) return "Sahbak";
    if (fallbackSource) return fallbackSource;
    return host;
  } catch {
    return fallbackSource || "Direct";
  }
}

function rankPublisherUrl(url, sourceName = "", company = "", summaryHe = "") {
  const s = String(url || "").trim();
  const label = sourceName || inferPublisherName(s);
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();
    if (hostMatches(host, TIER5_AGENCIES) || detectAgencyFlag({ company, summary_he: summaryHe })) {
      return { tier: 5, score: 20, no_login: false, source: label };
    }
    if (hostMatches(host, TIER1_DIRECT_NO_LOGIN) ||
        ((host === "www.google.com" || host === "google.com") && path.startsWith("/about/careers/")) ||
        path.includes("/careers/co/") || u.searchParams.has("positionuid") || u.searchParams.has("gh_jid")) {
      return { tier: 1, score: 100, no_login: true, source: label };
    }
    if (hostMatches(host, TIER2_ENTERPRISE_GOV)) {
      return { tier: 2, score: 80, no_login: false, source: label };
    }
    if (hostMatches(host, TIER3_OPEN_BOARDS)) {
      return { tier: 3, score: 65, no_login: true, source: label };
    }
    if (hostMatches(host, TIER4_LOGIN_BOARDS)) {
      return { tier: 4, score: 40, no_login: false, source: label };
    }
    // Company own domain career page (no third-party board)
    if (path.includes("/career") || path.includes("/job") || host.startsWith("careers.") || host.startsWith("jobs.")) {
      return { tier: 1, score: 92, no_login: true, source: label };
    }
    return { tier: 3, score: 55, no_login: true, source: label };
  } catch {
    return { tier: 4, score: 30, no_login: false, source: label };
  }
}

function pickBestPublisher(sourceUrlsMap, company = "", summaryHe = "") {
  let best = null;
  for (const [src, u] of Object.entries(sourceUrlsMap || {})) {
    if (!u || !/^https?:\/\//i.test(u)) continue;
    const r = rankPublisherUrl(u, src, company, summaryHe);
    if (!best || r.score > best.score) best = { ...r, url: u };
  }
  return best;
}

function normalizeIsoDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t).toISOString().slice(0, 10);
}

function normalizeTextToken(s) {
  return (s || "").toLowerCase()
    .replace(/\b(israel|tel aviv|jerusalem|haifa|herzliya|raanana|petah tikva|hybrid|remote|full[- ]?time|part[- ]?time|ltd|inc|corp)\b/g, " ")
    .replace(/[^a-z0-9\u0590-\u05ff]+/g, " ").trim().replace(/\s+/g, " ");
}

function computeSimpleSimhash(text) {
  const tokens = normalizeTextToken(text).split(" ").filter((t) => t.length >= 2);
  const v = new Int32Array(32);
  for (const tok of tokens) {
    let h = 2166136261;
    for (let i = 0; i < tok.length; i++) {
      h ^= tok.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let b = 0; b < 32; b++) v[b] += ((h >>> b) & 1) ? 1 : -1;
  }
  let out = 0;
  for (let b = 0; b < 32; b++) if (v[b] > 0) out |= (1 << b);
  return (out >>> 0).toString(16).padStart(8, "0");
}

async function computeCanonicalKey(job) {
  if (job.canonical_key && job.canonical_key.trim().length >= 8) return job.canonical_key.trim().toLowerCase().slice(0, 64);
  return (await sha256Hex(`${normalizeTextToken(job.company || "unknown")}|${normalizeTextToken(job.title || "role")}`)).slice(0, 24);
}

function parseCsvRfc4180(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.some((cell) => cell.trim() !== "")) rows.push(row);
        row = [];
      } else field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] || "").trim(); });
    return obj;
  });
}

function parseMinYears(val) {
  if (val === undefined || val === null || val === "") return 0;
  const m = String(val).match(/\d+/);
  if (!m) return 0;
  return Math.max(0, Math.min(20, parseInt(m[0], 10)));
}

function addDaysIso(isoStr, days) {
  const d = isoStr ? new Date(isoStr) : new Date();
  if (Number.isNaN(d.getTime())) return new Date(Date.now() + days * 86400000).toISOString();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function hasHebrew(s) {
  return /[\u0590-\u05ff]/.test(String(s || ""));
}

function cleanHebrewArtifact(s) {
  return String(s || "")
    .replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "")
    .replace(/\|\s*(?:hebrew|עברית)\s*:\s*/gi, "| ")
    .trim();
}

function pickBestStructuredText(incoming, existing) {
  const inc = String(incoming || "").trim();
  const ext = String(existing || "").trim();
  if (!inc) return ext;
  if (!ext) return inc;
  if (hasHebrew(ext) && !hasHebrew(inc)) return ext; // Protect Gemini Hebrew distillation from English ATS overwrite
  if (hasHebrew(inc) && !hasHebrew(ext)) return inc;
  return inc.length >= Math.floor(ext.length * 0.7) ? inc : ext;
}

function normalizeAiProfileWeights(profileObj) {
  if (!profileObj || typeof profileObj !== "object") return profileObj || {};
  const copy = { ...profileObj };
  if (copy.domain_weights && typeof copy.domain_weights === "object") {
    const vals = Object.values(copy.domain_weights).filter((v) => typeof v === "number" && Number.isFinite(v));
    const maxV = vals.length ? Math.max(...vals) : 0;
    const isUnitScale = maxV > 0 && maxV <= 1.01;
    const outW = {};
    for (const [k, v] of Object.entries(copy.domain_weights)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        outW[k] = isUnitScale ? Math.round(Math.max(0, Math.min(1, v)) * 100) : Math.round(Math.max(0, Math.min(100, v)));
      } else {
        outW[k] = 0;
      }
    }
    copy.domain_weights = outW;
  }
  return copy;
}

function isCompleteHebrewJob(obj) {
  const sum = String(obj?.summary_he || "").trim();
  const ov = String(obj?.role_overview || "").trim();
  const must = String(obj?.requirements_must || "").trim();
  return hasHebrew(sum) && hasHebrew(ov) && hasHebrew(must) && ov.length >= 18 && must.length >= 30;
}

function stripNiceToHaveAndAboutCompany(text) {
  let s = String(text || "");
  if (!s) return "";
  s = s.replace(
    /(?:^|\n|\r|\.\s+)(?:nice\s+to\s+have|advantages?|preferred(?:\s+qualifications?)?|bonus(?:\s+points?)?|plus(?:es)?|what\s+will\s+make\s+you\s+stand\s+out|יתרונות?|יתרון\s*[-:–]|כדאי\s+שיהיה)\s*[:\-–]?[\s\S]*$/i,
    ""
  );
  s = s.replace(/\b(?:for\s+over|more\s+than|over)\s+\d+\+?\s*years?,?\s+(?:we|our\s+company|the\s+company)\b/gi, " ");
  s = s.replace(/\b(?:founded|established|operating|serving|leading)\s+(?:for\s+)?(?:over\s+)?\d+\+?\s*years?\b/gi, " ");
  s = s.replace(/\bwith\s+(?:over\s+)?\d+\+?\s*years?\s+of\s+(?:industry|market|global|proven)?\s*(?:leadership|innovation|excellence|history|heritage)\b/gi, " ");
  s = s.replace(/(?:מעל|למעלה\s+מ-?)\s*\d+\s*שנ(?:ים|ות)\s+(?:בשוק|בתחום|של\s+פעילות|החברה|הארגון|ניסיון\s+החברה)/gi, " ");
  return s.trim();
}

function detectDisqualifyingSeniorityOrYoe(raw) {
  const title = String(raw.title || "").trim();
  const body = stripHtmlBasic(raw.body || raw.raw_body || "");
  const must = stripHtmlBasic(raw.requirements_must || "");
  const sum = stripHtmlBasic(raw.summary_he || "");
  const expLvlRaw = String(raw.experience_level_raw || "");
  const levelMeta = `${raw.level || ""} ${raw.experience_level || ""}`;
  const minYearsNum = parseMinYears(raw.min_years_exp);

  if (minYearsNum >= 3) return `min_years_exp=${minYearsNum}`;
  if (/\b(talent pool|general application|future opportunit|don't see your role|מאגר מועמדים)\b/i.test(title)) {
    return "talent_pool";
  }
  if (/מענק\s+(?:הצטרפות|התמדה|עד\s+[\d,]+\s*₪)/i.test(`${title} ${body.slice(0, 400)}`) && !/\b(software|developer|engineer|qa|cyber|devops)\b|מפתח|תוכנה|סייבר/i.test(title)) {
    return "call_center_grant";
  }

  const isExplicitStudent = /\b(student|intern|internship)\b|סטודנט/i.test(title);
  const isExplicitJunior = /\b(student|intern|internship|junior|jr\.?|entry[- ]?level|graduate|new grad|early[- ]?career)\b|סטודנט|ג'?וניור|ללא\s*ניסיון|התחלתי/i.test(title);
  const isJuniorTagged = isExplicitJunior || /\b(student|intern|internship|junior|jr\.?|entry[- ]?level|graduate|new grad|early[- ]?career)\b|סטודנט|ג'?וניור|ללא\s*ניסיון|התחלתי/i.test(levelMeta);

  // Strip benign org/division/entry-band phrases on a working title copy before hard seniority/non-tech checks
  let titleCheck = title
    .replace(/אגף\s+בכיר/g, "אגף")
    .replace(/(?:[בלמ]?ארגון|[בלמ]?חבר[הת]|[בלמ]?מוסד|[בלמ]?סטארטאפ|[בלמ]?צוות)\s+(?:[^\s,()\/–-]+\s+){0,3}מוביל(?:ה|ים|ות)?/g, " ")
    .replace(/\b(?:junior|jr\.?|associate|entry[- ]?level|graduate|new\s+grad|student|intern)\s+(?:technical\s+)?product\s+manager\b/gi, "junior product role")
    .replace(/\b(?:junior|jr\.?|associate|entry[- ]?level|graduate|new\s+grad|student|intern)\s+(?:cloud\s+|technical\s+)?solutions?\s+architect\b/gi, "junior solutions role");

  if (/\bhris\b|מערכות\s*מידע/i.test(title)) {
    titleCheck = titleCheck.replace(/[בל]?משאבי\s*אנוש/g, " ");
  }

  if (/\b(junior|jr\.?|graduate|new\s+grad|entry[- ]?level|intern|internship|student|early[- ]?career)\b/i.test(title)) {
    titleCheck = titleCheck.replace(
      /\b(?:early[- ]?career|entry[- ]?level|graduate|new\s+grad|junior|jr\.?|intern|student)\s*(?:\/|to|[-–—]|,)\s*(?:(?:junior|jr\.?|mid[- ]?level|mid[- ]?senior|mid|intermediate|senior|sr\.?|experienced)\s*(?:\/|to|[-–—]|,)\s*)*(?:mid[- ]?level|mid[- ]?senior|mid|senior|sr\.?|experienced)\b/gi,
      "entry-band"
    );
  }

  const hardSeniorTitleRe = /\b(senior|sr\.?|staff|principal|lead|leader|team lead|team leader|pod leader|tech lead|director|vp|vice president|head of|chief|cto|ciso|manager|architect|partner|president|counsel|attorney|lawyer|accountant|payroll|recruiter|talent acquisition|hrbp|human resources|account executive|sales development|sdr|bdr|pre[- ]?sales|sales|customer success(?!\s+engineer)|marketing|brand\s*&\s*social|product designer|ux designer|ui\/ux designer|graphic designer|revops|fp&a|office manager|executive assistant|bookkeeper|controller|mid[- ]?level|mid[- ]?senior|experienced|expert|tier\s*3|tier\s*2\s*[-–]\s*3|l3|cnc|relocation|mechanical\s+engineer(?:ing)?|procurement|budget\s+coordinator|supplier\s+quality|(?:software|data|devops|cloud|security|qa|systems?|backend|frontend|full[- ]?stack|ml|ai|platform)\s+(?:engineer|developer|analyst)\s+ii)\b|(?:בכיר[הא]?|ראש\s*צוות|טק\s*ליד|סמנכ["']?ל|מנכ["']?ל|מנהל(?:\.?\/?ת)?\s+(?!רשת|רשתות|מערכות|סיסטם|it\b|תיק|אבטחת\s*מידע\s*ג'?וניור)|מוביל[.\-\/ת]?|ארכיטקט|רוא[הת]\s*חשבון|הנהלת\s*חשבון|חשב[ת]?\s*שכר|משאבי\s*אנוש|מגייס[ת]?|שיווק|מכירות|פרי\s*סייל|עורכ[ת]?\s*דין|מזכיר[הא]?|(?<![\u0590-\u05ff])פקיד[הת]?|מוקדנ|שליח|נהג|חשמלאי|מכונאי|גרפיקאי|מעצב[ת]?\s+(?:גרפי|מוצר|פנים|אופנה|ux|ui)|מהנדס(?:אי)?[\/.\-]?ת?\s*(?:מכונות|בניין|אזרחי|חשמל\s+בכיר)|עבודת\s+cnc|מפעיל\s+cnc|כיוון\s+cnc|רילוקיי?שן|אלקטרומכניקה|למפעל\s+פארמה|אינטגרציה\s+לייצור|תחזיות\s+חשמל|כלכלן(?:ית)?(?=$|[\s\-_/|)\],.:]))/i;
  if (hardSeniorTitleRe.test(titleCheck)) {
    if (!(isExplicitStudent && !/\b(senior|lead|leader|manager|director|mid[- ]?level|mid[- ]?senior)\b|בכיר|ראש\s*צוות|טק\s*ליד|מנהל/i.test(titleCheck))) {
      const m = titleCheck.match(hardSeniorTitleRe);
      return `title:${m ? m[0] : "senior_or_nontech"}`;
    }
  }

  if (expLvlRaw && /\b(mid[- ]?senior|senior|director|executive)\b|מעל\s*(?<![.\d])[3-9]\s*שנ|(?<![.\d])[3-9]\s*-\s*\d+\s*שנ|(?<![.\d])[4-9]\+?\s*שנ/i.test(expLvlRaw)) {
    if (!/\b(student|intern|internship|junior|jr\.?|entry|graduate|early[- ]?career)\b|סטודנט|ג'וניור|ללא ניסיון/i.test(title)) {
      return `exp_level:${expLvlRaw}`;
    }
  }

  const mustClean = stripNiceToHaveAndAboutCompany(must);
  const checkText = stripNiceToHaveAndAboutCompany(`${must}\n${body}`.trim() || sum);
  const statesEntryCap = /(?:(?<![.\d])0\s*[-–—]\s*2|עד\s+3\s*שנ|up\s+to\s+3\s*(?:years?|yrs?)|\b(?:junior|entry[- ]?level|student|graduate)\b|ג'?וניור|סטודנט|ללא\s*ניסיון)/i.test(checkText);
  const allowWideJuniorRanges = isJuniorTagged || statesEntryCap;

  const normalizeJuniorRanges = (t) => {
    let out = String(t || "")
      .replace(/(?:up\s+to|עד)\s+3\s*(?:years?|yrs?|שנ(?:ים|ות))/gi, "up to 2 years")
      .replace(/(?<![.\d])(?:0|1)\s*(?:[-–—]|to|עד)\s*\d+\s*(?:years?|yrs?|שנ(?:ים|ות))/gi, "1-2 years")
      .replace(/(?<![.\d])2\s*(?:[-–—]|to|עד)\s*3\s*(?:years?|yrs?|שנ(?:ים|ות))/gi, "1-2 years");
    if (allowWideJuniorRanges) {
      out = out.replace(/(?<![.\d])2\s*(?:[-–—]|to|עד)\s*[4-9]\s*(?:years?|yrs?|שנ(?:ים|ות))/gi, "1-2 years");
    }
    return out;
  };
  const mustForYoe = normalizeJuniorRanges(mustClean);
  const bodyForYoe = normalizeJuniorRanges(checkText);
  const nonJuniorStmt = checkText.match(/\b(mid[- ]?level and above|not a junior|minimum of [3-9] years|at least [3-9] years|mid[- ]senior level)\b/i);
  if (nonJuniorStmt && !isExplicitStudent) return `body:${nonJuniorStmt[0]}`;

  const isExplicitTechTitle = /\b(software|cyber|qa|data|soc|developer|devops|backend|frontend|fullstack)\b|מפתח|תוכנה|סייבר|בדיקות/i.test(title);
  const isMechAllowedTitle = isExplicitStudent || /\b(algorithm|r&d|v&v|test|testing|verification|embedded|firmware|hardware|software|data|cyber|qa|automation)\b|מפתח|תוכנה|סייבר|בדיקות|אלגוריתם|חומרה|אוטומציה/i.test(title);
  if (!isExplicitTechTitle) {
    const nonTechBodyRe = isMechAllowedTitle
      ? /\b(hvac|bachelor of law|ll\.?b|field sales|account executive)\b|משפטים/i
      : /\b(mechanical engineering|hvac|bachelor of law|ll\.?b|field sales|account executive)\b|הנדסה מכנית|הנדסת מכונות|משפטים/i;
    const nonTechBody = checkText.match(nonTechBodyRe);
    if (nonTechBody) return `nontech_body:${nonTechBody[0]}`;
  }

  const yoePatterns = [
    { re: /(?<![.\d])\b([3-9]|1\d)(?:\.\d+)?\s*(?:\+|plus|\s*[-–]\s*\d+)?\s*(?:years?|yrs?)\s+(?:of\s+|in\s+|as\s+|working\s+|building\s+|developing\s+|hands[- ]on\s+)?(?:[a-z0-9+#./&,'-]+\s+){0,6}?(?:experience|development|engineering|programming|coding|support|analytics|security|cyber|testing|qa|devops|cloud|backend|frontend|full[- ]?stack|data|ad[- ]?tech|industry|production|commercial|working|building|role|roles|field)\b/i },
    { re: /\b(?:at least|minimum|min\.?)\s+(?:of\s+)?(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*(?:years?|yrs?)\b/i },
    { re: /\bover\s+(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[a-z0-9+#./&-]+\s+){0,4}?(?:experience|development|engineering|working|hands[- ]on|security|testing|qa|data|support)\b/i },
    { re: /(?<![.\d])\b([3-9]|1\d)(?:\.\d+)?\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:proven|relevant|professional|hands[- ]on|practical|commercial|work|direct|related)\b/i },
    { re: /(?<![.\d])\b2\s*(?:[-–—]|to)\s*([4-9])\s*(?:years?|yrs?)\b/i, skipForJunior: true },
    { re: /(?:ניסיון\s+(?:מוכח\s+)?(?:של\s+)?(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*שנ|(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*שנ(?:ות|ים)\s+ניסיון|לפחות\s+(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*שנ|מינימום\s+(?:של\s+)?(?<![.\d])([3-9]|1\d)(?:\.\d+)?\+?\s*שנ)/i },
    { re: /(?<![.\d])2\s*(?:[-–—]|עד)\s*([4-9])\s*שנ/i, skipForJunior: true },
  ];
  for (const { re, skipForJunior } of yoePatterns) {
    if (skipForJunior && isJuniorTagged) continue;
    const mMust = mustForYoe.match(re);
    if (mMust) return `must_yoe:${mMust[0]}`;
    if (!isExplicitStudent) {
      const mBody = bodyForYoe.match(re);
      if (mBody) return `body_yoe:${mBody[0]}`;
    }
  }
  return "";
}

// Canonical company name map (v16.4.1 — Dual-Origin Canonical Standard):
// 1. Israeli domestic companies (Israeli origin, local brand & Israeli emblem) -> Single clean canonical HEBREW name (zero prefixes/בע"מ/!/branches).
// 2. Global multinationals & international-brand tech/startups -> Single clean canonical ENGLISH name.
// Both directions remain 100% searchable in Hebrew & English in the UI.
const CANONICAL_COMPANY_MAP = new Map([
  // === 1. Israeli Domestic Brands -> Single Clean Canonical HEBREW ===
  // Telecom, Retail, Industry & Infrastructure
  ["בזק", "בזק"], ["בזק בינלאומי", "בזק"], ["bezeq", "בזק"], ["bezeq international", "בזק"],
  ["הוט", "הוט"], ["קבוצת hot", "הוט"], ["hot", "הוט"], ["hot mobile", "הוט"], ["הוט מובייל", "הוט"],
  ["סלקום", "סלקום"], ["cellcom", "סלקום"],
  ["פרטנר", "פרטנר"], ["partner", "פרטנר"],
  ["פנגו", "פנגו"], ["pango", "פנגו"],
  ["אלקטרה", "אלקטרה"], ["אלקטרה קמעונאות חשמל", "אלקטרה"], ["אלקטרה קמעונאות", "אלקטרה"], ["electra", "אלקטרה"],
  ["ישקר", "ישקר"], ["iscar", "ישקר"],
  ["צים", "צים"], ["zim", "צים"],
  ["איתוראן", "איתוראן"], ["ituran", "איתוראן"],
  ["איסתא", "איסתא"], ["issta", "איסתא"],
  ["חברת החשמל", "חברת החשמל"], ["חברת חשמל", "חברת החשמל"], ["israel electric corporation", "חברת החשמל"],
  ["אל על", "אל על"], ["el al", "אל על"],
  ["שופרסל", "שופרסל"], ["shufersal", "שופרסל"],
  // Defense, Aerospace & Government
  ["רפאל", "רפאל"], ["rafael", "רפאל"], ["rafael advanced defense systems", "רפאל"],
  ["אלביט", "אלביט"], ["אלביט מערכות", "אלביט"], ["elbit", "אלביט"], ["elbit systems", "אלביט"], ["elbit systems israel", "אלביט"],
  ["התעשייה האווירית", "התעשייה האווירית"], ["תעשייה אווירית", "התעשייה האווירית"], ["אלתא", "התעשייה האווירית"], ["iai", "התעשייה האווירית"], ["elta", "התעשייה האווירית"], ["iai elta", "התעשייה האווירית"],
  ["מערך הדיגיטל", "מערך הדיגיטל הלאומי"], ["מערך הדיגיטל הלאומי", "מערך הדיגיטל הלאומי"], ["israel digital", "מערך הדיגיטל הלאומי"],
  ["משרד התחבורה", "משרד התחבורה"], ["ministry of transport", "משרד התחבורה"],
  ["הלשכה המרכזית לסטטיסטיקה", "הלמ\"ס"], ["cbs israel", "הלמ\"ס"], ["cbs", "הלמ\"ס"],
  // Academia, Healthcare & NGOs
  ["טכניון", "הטכניון"], ["הטכניון", "הטכניון"], ["technion", "הטכניון"],
  ["אוניברסיטת תל אביב", "אוניברסיטת תל אביב"], ["tel aviv university", "אוניברסיטת תל אביב"],
  ["האוניברסיטה העברית", "האוניברסיטה העברית"], ["hebrew university", "האוניברסיטה העברית"],
  ["האוניברסיטה הפתוחה", "האוניברסיטה הפתוחה"], ["open university of israel", "האוניברסיטה הפתוחה"],
  ["מכללת אורנים", "מכללת אורנים"], ["oranim college", "מכללת אורנים"],
  ["המכללה למינהל", "המכללה למינהל"], ["colman", "המכללה למינהל"],
  ["איכילוב", "איכילוב"], ["ichilov", "איכילוב"],
  ["שיבא", "שיבא"], ["sheba", "שיבא"],
  ["כללית", "כללית"], ["clalit", "כללית"],
  ["מכבי", "מכבי"], ["maccabi", "מכבי"],
  ["טבע", "טבע"], ["teva", "טבע"],
  ["גוינט ישראל", "ג'וינט ישראל"], ["jdc israel", "ג'וינט ישראל"], ["jdc", "ג'וינט ישראל"],
  // Israeli Banks, Credit & Insurance
  ["בנק לאומי", "בנק לאומי"], ["לאומי", "בנק לאומי"], ["bank leumi", "בנק לאומי"], ["leumi", "בנק לאומי"],
  ["בנק הפועלים", "בנק הפועלים"], ["הפועלים", "בנק הפועלים"], ["bank hapoalim", "בנק הפועלים"], ["hapoalim", "בנק הפועלים"],
  ["בנק דיסקונט", "בנק דיסקונט"], ["דיסקונט", "בנק דיסקונט"], ["discount bank", "בנק דיסקונט"],
  ["מזרחי טפחות", "מזרחי טפחות"], ["mizrahi tefahot", "מזרחי טפחות"],
  ["הראל", "הראל"], ["הראל ביטוח", "הראל"], ["הראל ביטוח ופיננסים", "הראל"], ["harel insurance", "הראל"], ["harel insurance & finance", "הראל"],
  ["מנורה", "מנורה מבטחים"], ["מנורה מבטחים", "מנורה מבטחים"], ["מנורה מבטחים בעמ", "מנורה מבטחים"], ["menora mivtachim", "מנורה מבטחים"],
  ["הפניקס", "הפניקס"], ["פניקס", "הפניקס"], ["phoenix", "הפניקס"],
  ["כלל ביטוח", "כלל ביטוח"], ["clal", "כלל ביטוח"],
  ["מגדל", "מגדל"], ["migdal", "מגדל"],
  ["שלמה ביטוח", "שלמה ביטוח"], ["שלמה חברה לביטוח", "שלמה ביטוח"], ["shlomo insurance", "שלמה ביטוח"],
  ["מימון ישיר", "מימון ישיר"], ["mimun yashir", "מימון ישיר"],
  ["כאל", "כאל"], ["cal", "כאל"],
  ["ישראכרט", "ישראכרט"], ["isracard", "ישראכרט"],
  // Israeli Local IT Integrators, Software Houses & Domestic Firms
  ["נס", "נס"], ["נס טכנולוגיות", "נס"], ["ness", "נס"], ["ness tech", "נס"], ["ness technologies", "נס"], ["g ness", "נס"], ["g-ness", "נס"],
  ["מטריקס", "מטריקס"], ["matrix", "מטריקס"], ["matrix מטריקס", "מטריקס"], ["צפון matrix", "מטריקס"], ["matrix פינטק", "מטריקס"], ["matrix מרכז ps", "מטריקס"],
  ["מלם תים", "מלם תים"], ["מלם", "מלם תים"], ["malamteam", "מלם תים"], ["malam team", "מלם תים"], ["mertens malam team", "מלם תים"], ["malamteam malam מערכות", "מלם תים"], ["מרטנס הופמן", "מלם תים"],
  ["אלעד", "אלעד מערכות"], ["אלעד מערכות", "אלעד מערכות"], ["אלעד תוכנה", "אלעד מערכות"], ["elad", "אלעד מערכות"], ["elad systems", "אלעד מערכות"], ["elad software", "אלעד מערכות"],
  ["אברא", "אברא"], ["abra", "אברא"], ["abra r d", "אברא"], ["abra r&d", "אברא"], ["abra it", "אברא"],
  ["קבוצת יעל", "יעל"], ["יעל", "יעל"], ["יעל תוכנה", "יעל"], ["yael group", "יעל"],
  ["אמן", "אמן"], ["קבוצת אמן", "אמן"], ["aman group", "אמן"],
  ["בינת", "בינת"], ["בינת סמך", "בינת"], ["bynet", "בינת"], ["bynet semech", "בינת"], ["bynet software systems", "בינת"],
  ["חילן", "חילן"], ["hilan", "חילן"],
  ["תגבור", "תגבור"], ["tigbur", "תגבור"],
  ["גב מערכות", "גב מערכות"], ["gav systems", "גב מערכות"],
  ["אמרל", "אמרל"], ["אמרל בעמ", "אמרל"], ["amarel", "אמרל"],
  ["עוז תוכנה", "עוז תוכנה"], ["עוז תוכנה בעמ", "עוז תוכנה"], ["oz software", "עוז תוכנה"],
  ["יוטרון", "יוטרון"], ["יוטרון בעמ", "יוטרון"], ["utron", "יוטרון"],
  ["אדמטק", "אדמטק"], ["admetec", "אדמטק"],
  ["אפרא", "אפרא"], ["afra", "אפרא"],
  ["אינטרספייס", "אינטרספייס"], ["interspace", "אינטרספייס"],
  ["וובס", "וובס"], ["וובס בעמ", "וובס"], ["webs", "וובס"],
  ["א ש בינה", "א.ש בינה"], ["אש בינה", "א.ש בינה"], ["as bina", "א.ש בינה"],
  ["ש ב שמירה וביטחון", "ש.ב שמירה וביטחון"], ["שב שמירה וביטחון", "ש.ב שמירה וביטחון"], ["sb security", "ש.ב שמירה וביטחון"],
  ["עודכנית", "עודכנית"], ["odkhanit", "עודכנית"],
  ["שביט תוכנה", "שביט תוכנה"], ["shavit software", "שביט תוכנה"],
  ["אידור מחשבים", "אידור מחשבים"], ["idor computers", "אידור מחשבים"],
  ["יסוד", "יסוד"], ["yesod", "יסוד"],
  ["צעדים", "צעדים"], ["tzaadim placement", "צעדים"],
  ["סלע", "סלע"], ["sela", "סלע"],
  ["חברה חסויה", "מעסיק חסוי"], ["מעסיק חסוי", "מעסיק חסוי"], ["חסוי", "מעסיק חסוי"], ["confidential", "מעסיק חסוי"], ["confidential employer", "מעסיק חסוי"], ["confidential financial organization", "מעסיק חסוי"],

  // === 2. Global Tech Giants & International-Brand Startups -> Single Clean Canonical ENGLISH ===
  ["אמזון", "Amazon"], ["אמאזון", "Amazon"], ["amazon israel", "Amazon"], ["amazon.com", "Amazon"],
  ["annapurna labs", "Annapurna Labs (AWS)"], ["annapurna labs aws", "Annapurna Labs (AWS)"], ["אנפורנה", "Annapurna Labs (AWS)"],
  ["מיקרוסופט", "Microsoft"], ["מייקרוסופט", "Microsoft"], ["microsoft israel", "Microsoft"],
  ["גוגל", "Google"], ["google israel", "Google"],
  ["אפל", "Apple"], ["apple israel", "Apple"],
  ["מטא", "Meta"], ["meta israel", "Meta"], ["פייסבוק", "Meta"], ["facebook", "Meta"],
  ["אנבידיה", "NVIDIA"], ["נבידיה", "NVIDIA"], ["נווידיה", "NVIDIA"], ["nvidia israel", "NVIDIA"],
  ["אינטל", "Intel"], ["intel israel", "Intel"],
  ["מובילאיי", "Mobileye"], ["מוביליי", "Mobileye"],
  ["קוואלקום", "Qualcomm"], ["קוולקום", "Qualcomm"], ["qualcomm israel", "Qualcomm"],
  ["ברודקום", "Broadcom"], ["broadcom israel", "Broadcom"],
  ["מארוול", "Marvell"], ["מרוול", "Marvell"],
  ["אפלייד מטיריאלס", "Applied Materials"], ["אפלייד", "Applied Materials"],
  ["סאפ", "SAP"], ["sap labs", "SAP"], ["sap labs israel", "SAP"],
  ["יבמ", "IBM"], ["ibm israel", "IBM"],
  ["אורקל", "Oracle"], ["oracle israel", "Oracle"],
  ["סיסקו", "Cisco"], ["cisco israel", "Cisco"],
  ["סיילספורס", "Salesforce"], ["salesforce israel", "Salesforce"],
  ["סרוויס נאו", "ServiceNow"], ["סרוויסנאו", "ServiceNow"],
  ["אינטואיט", "Intuit"], ["פייפאל", "PayPal"], ["איביי", "eBay"],
  ["רד האט", "Red Hat"], ["רדהאט", "Red Hat"],
  ["סנדיסק", "Sandisk"], ["ווסטרן דיגיטל", "Western Digital"],
  ["פיליפס", "Philips"], ["מדטרוניק", "Medtronic"],
  ["sony semiconductor israel altair semiconductor", "Sony Semiconductor"],
  ["samsung research and development center israel sirc", "Samsung"],
  ["tata consultancy services tcs", "TCS"],
  ["kpmg israel", "KPMG"],
  ["skechers israel", "Skechers"],
  ["צק פוינט", "Check Point"], ["צ'ק פוינט", "Check Point"], ["צ׳ק פוינט", "Check Point"], ["checkpoint", "Check Point"],
  ["פאלו אלטו", "Palo Alto Networks"], ["palo alto", "Palo Alto Networks"],
  ["סייברארק", "CyberArk"], ["סייבר ארק", "CyberArk"],
  ["וויז", "Wiz"], ["ויז", "Wiz"],
  ["סנטינל וואן", "SentinelOne"], ["סנטינלוואן", "SentinelOne"],
  ["ארמיס", "Armis"], ["קלרוטי", "Claroty"], ["סניק", "Snyk"],
  ["וויקס", "Wix"], ["ויקס", "Wix"],
  ["מאנדיי", "monday.com"], ["מנדיי", "monday.com"], ["monday", "monday.com"],
  ["אמדוקס", "Amdocs"], ["נייס", "NICE"], ["nice", "NICE"], ["פייבר", "Fiverr"],
  ["סולאראדג", "SolarEdge"], ["סולאראדג'", "SolarEdge"], ["סולאר אדג", "SolarEdge"],
  ["קורנית", "Kornit Digital"], ["קמטק", "Camtek"], ["נובה", "Nova"], ["ולנס", "Valens Semiconductor"],
  ["דרייבנטס", "DriveNets"], ["יוניטרוניקס", "Unitronics"], ["אינסייטק", "Insightec"],
  ["אלמה לייזרס", "Alma Lasers"], ["פלייטיקה", "Playtika"], ["מון אקטיב", "Moon Active"],
  ["טאבולה", "Taboola"], ["אאוטבריין", "Outbrain"], ["וולט", "Wolt"], ["רדיס", "Redis"], ["ווקמי", "WalkMe"],
  ["וואן", "ONE Technologies"], ["וואן טכנולוגיות", "ONE Technologies"], ["וואן שילוב מערכות", "ONE Technologies"], ["one1", "ONE Technologies"], ["one systems", "ONE Technologies"], ["one technologies", "ONE Technologies"],
  ["אמנט", "AMANET"], ["קבוצת amanet", "AMANET"], ["amanet group", "AMANET"], ["amanet", "AMANET"],
  ["קווליטסט", "QualityAI"], ["qualityai qualitest", "QualityAI"],
  ["pcb", "PCB Technologies"],
  ["cellact תקשורת", "Cellact"], ["cellact", "Cellact"],
  ["youcc טכנולוגיות", "YouCC"], ["youcc", "YouCC"],
  ["טוטאלי", "ToTali"], ["totali", "ToTali"],
  ["אסקיולינק", "SQLink"], ["sqlink careers", "SQLink"],
  ["אתוסיה", "Ethosia"], ["גוטפרינדס", "GotFriends"], ["got friends", "GotFriends"],
  ["אקספריס", "Experis"], ["experis israel", "Experis"], ["experis", "Experis"],
]);

function normalizeCompanyLookupKey(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/["״״׳'`!]/g, "")
    .replace(/\b(?:בעמ|בע"מ|בע״מ|ltd|inc|corp|llc|co\.?\s*il|israel|ישראל|via\s+\w+|placement\s+agency)\b/gi, " ")
    .replace(/[^a-z0-9\u0590-\u05ff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCanonicalCompanyName(rawName) {
  let s = String(rawName || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  // 1. Direct lookup on full normalized string (catches "matrix (פינטק)", "קבוצת AMANET", "אלקטרה קמעונאות חשמל", etc.)
  const directKey = normalizeCompanyLookupKey(s);
  if (CANONICAL_COMPANY_MAP.has(directKey)) return CANONICAL_COMPANY_MAP.get(directKey);

  // 2. Strip trailing source/branch/translation parentheticals, legal suffixes, exclamation marks, Hebrew org prefixes
  let cleaned = s
    .replace(/!+$/g, "")
    .replace(/\s*\((?:via\s+[^)]+|placement\s+agency|חברת\s+השמה|מטריקס|רפאל|אלביט|פינטק|מרכז\s+ps|צפון|דרום|מרכז|tel\s+aviv|israel|ישראל)\)\s*$/gi, "")
    .replace(/\s*\([^)]*[\u0590-\u05ff][^)]*\)\s*$/g, (m) => (/[a-z]/i.test(s.replace(m, "")) ? "" : m))
    .replace(/^(?:קבוצת|חברת|צפון|דרום)\s+/i, "")
    .replace(/\s*(?:בע["״]?מ|ltd\.?|inc\.?|corp\.?|llc\.?)\s*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const cleanedKey = normalizeCompanyLookupKey(cleaned);
  if (CANONICAL_COMPANY_MAP.has(cleanedKey)) return CANONICAL_COMPANY_MAP.get(cleanedKey);

  // 3. If string has both English and Hebrew (e.g. "Bynet בינת" or "Matrix (מטריקס)"), check English-only core
  const enOnly = cleaned.replace(/[\u0590-\u05ff]+/g, " ").replace(/[()\-–—]+/g, " ").replace(/\s+/g, " ").trim();
  if (enOnly.length >= 2) {
    const enKey = normalizeCompanyLookupKey(enOnly);
    if (CANONICAL_COMPANY_MAP.has(enKey)) return CANONICAL_COMPANY_MAP.get(enKey);
  }
  return cleaned || s;
}

const CANONICAL_DOMAINS = [
  "Cyber SOC / Blue Team",
  "Pentest & AppSec",
  "Security Research / Malware",
  "GRC & IAM",
  "QA Automation & SDET",
  "QA Manual",
  "IT & Helpdesk / NOC",
  "System Admin & Networking",
  "DevOps & Cloud",
  "Embedded / C / C++ / Low-Level",
  "Algorithms & AI/ML",
  "Data & BI",
  "Mobile (Android/iOS)",
  "Frontend",
  "Backend",
  "Fullstack",
  "Automation & Scripting / RPA",
  "Defense / Gov Tech",
  "Product / Tech Ops",
  "Software Student / General SWE",
  "International Remote (No IL Office)",
  "Hardware, Electrical & Chips",
  "Biomedical & MedTech Engineering",
  "Mechanical, Industrial & Optics Engineering",
];
const CANONICAL_DOMAIN_MAP = new Map(CANONICAL_DOMAINS.map((d) => [d.toLowerCase(), d]));
const DOMAIN_ALIAS_MAP = new Map([
  ["ai / ml & data science", "Algorithms & AI/ML"],
  ["ai & data science", "Algorithms & AI/ML"],
  ["ai / ml", "Algorithms & AI/ML"],
  ["data science", "Algorithms & AI/ML"],
  ["software engineering (general)", "Software Student / General SWE"],
  ["general swe", "Software Student / General SWE"],
  ["data / bi / analytics", "Data & BI"],
  ["data & analytics", "Data & BI"],
  ["soc & incident response", "Cyber SOC / Blue Team"],
  ["cyber / soc", "Cyber SOC / Blue Team"],
  ["qa & automation", "QA Automation & SDET"],
  ["devops / cloud", "DevOps & Cloud"],
  ["it / helpdesk", "IT & Helpdesk / NOC"],
  ["it & helpdesk", "IT & Helpdesk / NOC"],
  ["hardware & chips", "Hardware, Electrical & Chips"],
  ["hardware / electrical", "Hardware, Electrical & Chips"],
  ["electrical engineering", "Hardware, Electrical & Chips"],
  ["הנדסת חשמל וחומרה", "Hardware, Electrical & Chips"],
  ["biomedical engineering", "Biomedical & MedTech Engineering"],
  ["biomedical", "Biomedical & MedTech Engineering"],
  ["medtech", "Biomedical & MedTech Engineering"],
  ["הנדסה רפואית", "Biomedical & MedTech Engineering"],
  ["mechanical engineering", "Mechanical, Industrial & Optics Engineering"],
  ["industrial engineering", "Mechanical, Industrial & Optics Engineering"],
  ["optics engineering", "Mechanical, Industrial & Optics Engineering"],
  ["הנדסת מכונות ותעשייה", "Mechanical, Industrial & Optics Engineering"],
]);

// Explicit pure Software / CS Developer roles that MUST stay in CS/SW domains even at MedTech/Hardware companies
const EXPLICIT_CS_SOFTWARE_TITLE_RE = /\b(software\s+(?:engineering|engineer|developer|dev|student|intern|qa|test)|backend|back[- ]?end|frontend|front[- ]?end|full[- ]?stack|android|ios\b|mobile\s+dev|devops|sre\b|cloud\s+engineer|linux\s+kernel|embedded\s+(?:software|sw)|firmware\s+(?:engineer|developer)|cyber|soc\s+analyst|appsec|pentest|python\s+dev|java\s+dev|c#\s+(?:software\s+)?dev|golang|react\s+dev|node\.?js|data\s+scientist|machine\s+learning|ml\s+engineer|ai\s+(?:engineer|developer))\b|מפתח(?:ת|\/ת)?\s*(?:תוכנה|אוטומציה|פולסטאק|בקאנד|פרונטאנד|android|ios|web|ai|מובייל)|מהנדס(?:ת|\/ת)?\s*(?:תוכנה|פיתוח\s+android|פיתוח\s+ios|פיתוח\s+תוכנה|qa\b|בדיקות\s+תוכנה)|סטודנט(?:ית|\/ית)?\s*(?:למדמ["״]?ח|למדעי\s+המחשב|לתוכנה|לפיתוח\s+תוכנה)|מתכנת/i;

// Non-CS Engineering strict detector: isolates Biomedical, Electrical/Hardware/Chips, and Mechanical/Industrial/Optics
// so they NEVER pollute CS/Software categories (while keeping pure CS devs at MedTech/Chip companies in CS!)
function detectNonCsEngineeringDomain(title, body = "", company = "") {
  const t = String(title || "").trim();
  const b = String(body || "").slice(0, 900);
  const comp = String(company || "").trim();
  if (!t) return "";
  if (EXPLICIT_CS_SOFTWARE_TITLE_RE.test(t)) return "";

  // 1. Biomedical & MedTech Engineering
  const biomedTitleRe = /\b(biomedical|bio[- ]?medical|medical\s+device|clinical\s+(?:engineer|data|operations|specialist|research|affairs|trial)|medical\s+imaging|biotech|bioinformatics|regulatory\s+affairs)\b|הנדסה\s+רפואית|ביו[- ]?רפוא|ביורפוא|מכשור\s+רפואי|הדמיה\s+רפואית|ניסויים\s+קליניים|קליני(?:ת|ים)?/i;
  const medCompanyRe = /\b(ge\s+healthcare|medtronic|edwards\s+lifesciences|insightec|immunai|philips|aidoc|teva|alma\s+lasers|biosense|boston\s+scientific|stryker|abbott|siemens\s+healthineers|inmode|lumenis)\b/i;
  if (biomedTitleRe.test(t)) return "Biomedical & MedTech Engineering";
  if (medCompanyRe.test(comp) && (/\b(v&v|verification|validation|clinical|medical|lab|hardware|algorithm\s+test|בדיקות\s+אימות|וולידציה|בדיקות\s+אלגוריתמים)\b/i.test(t) || /הנדסה\s+רפואית|ביו[- ]?רפוא|מכשור\s+רפואי|biomedical|medical\s+device/i.test(b))) {
    return "Biomedical & MedTech Engineering";
  }

  // 2. Hardware, Electrical, Electronics & Chips (VLSI/ASIC/FPGA/Analog/RF/PCB/SI-PI/HW Lab/SoC Silicon) — check BEFORE Cyber SOC & optics
  const hwElecTitleRe = /\b(soc\s+(?:power|design|verification|architecture|silicon|rtl|hardware|chip|physical|validation|integration|engineer|student|intern)|graviton|annapurna\s+labs?\s+(?:chip|silicon|hardware|soc)|electrical\s+(?:engineer|design|student|intern)|electronics?\s+(?:engineer|technician|student)|analog\s+(?:chip|design|engineer)|rf\s+(?:engineer|design)|pcb\s+(?:design|layout|engineer)|board\s+design|si\/pi|packaging\s+engineer|vlsi|asic|fpga|rtl\s+design|chip\s+design|silicon\s+(?:engineer|validation|verification|photonics)|hardware\s+(?:engineer|engineering|integration|validation|verification|test|student|intern)|hw\s+(?:engineer|validation|verification|test)|(?:pre|post)[- ]?silicon|switch\s+system\s+validation|product\s+verification|v&i\s+student|v&v\s+student|chip\s+verification)\b|הנדסת\s+חשמל|מהנדס(?:ת|\/ת)?\s+חשמל|הנדסאי[./]?ת?\s*(?:חשמל|אלקטרוניקה)|טכנאי[./]?ת?\s*(?:אלקטרוניקה|חומרה)|סטודנט(?:ית|\/ית)?\s*(?:להנדסת\s+)?(?:חשמל|אלקטרוניקה|חומרה)|מעבדת\s*(?:טסט|אלקטרוניקה|חומרה)|אופרטור(?:ית|\/ית)?\s*למעבדת|בדיקות\s+חומרה|אימות\s+חומרה|שבבים|תכן\s+שבבים/i;
  if (hwElecTitleRe.test(t)) return "Hardware, Electrical & Chips";

  // 3. Mechanical, Industrial, Avionics/Systems & Optics Engineering
  const mechIndOptTitleRe = /\b(industrial\s+engineer|mechanical\s+engineer|mechatronics|electro[- ]?optics|optical\s+engineer|photonics|aerospace|avionics\s+systems|calibration|manufacturing\s+engineer|production\s+engineer|materials\s+engineer|chemical\s+engineer|civil\s+engineer|process\s+engineer)\b|הנדסת\s+תעשייה\s+וניהול|תעשייה\s+וניהול|הנדסת\s+מכונות|מהנדס(?:ת|\/ת)?\s+מכונות|מכטרוניקה|אופטיקה|אלקטרואופטיקה|כיולים\s+ומדידות|מערכות\s+מוטסות|אינטגרציה\s+לייצור|הנדסאי[./]?ת?\s+אינטגרציה\s+לייצור|הנדסת\s+חומרים|הנדסה\s+כימית/i;
  if (mechIndOptTitleRe.test(t)) return "Mechanical, Industrial & Optics Engineering";

  // Check body for explicit non-CS degree requirement when title is generic (e.g., "Application Engineering Internship", "Engineering Student", "Lab Operator")
  const genericEngTitle = /\b(engineering\s+(?:student|intern|internship)|application\s+engineering|lab\s+operator|system\s+validation|integration\s+engineer)\b|סטודנט(?:ית|\/ית)?\s+להנדסה|אינטגרטור/i.test(t);
  if (genericEngTitle && !/\b(computer\s+science|software\s+engineering)\b|מדעי\s+המחשב|מדמ["״]?ח|הנדסת\s+תוכנה/i.test(b)) {
    if (/הנדסה\s+רפואית|ביו[- ]?רפוא|biomedical/i.test(b)) return "Biomedical & MedTech Engineering";
    if (/הנדסת\s+חשמל|אלקטרוניקה|electrical\s+engineering|\b(vlsi|fpga|asic|pcb|rf|analog)\b/i.test(b)) return "Hardware, Electrical & Chips";
    if (/תעשייה\s+וניהול|הנדסת\s+מכונות|אלקטרואופטיקה|industrial\s+engineering|mechanical\s+engineering/i.test(b)) return "Mechanical, Industrial & Optics Engineering";
  }
  return "";
}

function normalizeCanonicalDomain(rawDomain, title, body = "", company = "") {
  const s = String(rawDomain || "").trim();
  const low = s.toLowerCase();
  // Always keep International Remote isolated
  if (low === "international remote (no il office)") return "International Remote (No IL Office)";
  // Always respect explicit Non-CS Engineering domains already set
  if (
    low === "hardware, electrical & chips" ||
    low === "biomedical & medtech engineering" ||
    low === "mechanical, industrial & optics engineering"
  ) {
    return CANONICAL_DOMAIN_MAP.get(low);
  }
  // Enforce strict Non-CS Engineering isolation over generic/catch-all CS domains
  const nonCsDom = detectNonCsEngineeringDomain(title, body, company);
  if (nonCsDom) return nonCsDom;

  if (CANONICAL_DOMAIN_MAP.has(low)) {
    const mapped = CANONICAL_DOMAIN_MAP.get(low);
    // Rescue obvious non-SWE jobs stuck in the SWE catch-all (e.g., QA/IT/BI/CRM from direct pollers),
    // but NEVER override explicit Software Developer/Engineer titles based on company/body security keywords!
    if (mapped === "Software Student / General SWE" && !EXPLICIT_CS_SOFTWARE_TITLE_RE.test(String(title || "")) && typeof classifyOfficialDomain === "function") {
      const inferred = classifyOfficialDomain(title || "", body, company);
      if (inferred && inferred !== "Software Student / General SWE") return inferred;
    }
    return mapped;
  }
  if (DOMAIN_ALIAS_MAP.has(low)) return DOMAIN_ALIAS_MAP.get(low);
  if (s && typeof classifyOfficialDomain === "function") {
    return classifyOfficialDomain(`${title || ""} ${s}`, body, company);
  }
  return typeof classifyOfficialDomain === "function"
    ? classifyOfficialDomain(title || "", body, company)
    : "Software Student / General SWE";
}

function normalizeCanonicalWorkMode(rawMode) {
  const s = String(rawMode || "").trim();
  if (!s) return "לא צוין";
  if (/\bremote\b|מרחוק|מהבית/i.test(s)) return "Remote";
  if (/\bhybrid\b|היברידי/i.test(s)) return "Hybrid";
  if (/\bon[- ]?site\b|משרד|מהמשרד/i.test(s)) return "On-site";
  if (/^(לא צוין|unknown|n\/a|-|flexible)$/i.test(s)) return "לא צוין";
  return s;
}

function normalizeCanonicalLevel(rawLevel, title, scope, minYears = 0) {
  const lvl = String(rawLevel || "").trim();
  const ttl = String(title || "").trim();
  const scp = String(scope || "").trim();
  const yrs = Number(minYears || 0);
  const isIntern = /\b(intern|internship)\b|מתמחה|התמחות/i.test(`${lvl} ${ttl}`);
  const isStudentTitleOrScope = /\bstudent\b|סטודנט/i.test(`${ttl} ${scp}`);
  const isStudentLvl = /\bstudent\b|סטודנט/i.test(lvl);
  if (isIntern && !isStudentTitleOrScope) return "Intern";
  if (isStudentTitleOrScope || (isStudentLvl && yrs <= 1)) return "Student";
  if (yrs === 0) {
    if (/\b(entry[- ]?level|no experience|new grad|graduate)\b|ללא\s*ניסיון|התחלתי/i.test(`${lvl} ${ttl}`)) return "Entry-Level";
    if (!/\b(junior|jr\.?)\b|ג'?וניור/i.test(ttl) && (!lvl || /^(junior|ג'?וניור|junior\s*\/\s*entry[- ]?level|student\s*\/\s*junior)$/i.test(lvl))) {
      return "Entry-Level";
    }
  }
  return "Junior";
}

function normalizeCanonicalScope(rawScope, canonLevel = "") {
  const s = String(rawScope || "").trim();
  if (/משמרות|\bshifts?\b|24\/7/i.test(s)) return "משמרות";
  if (/סטודנט|\bstudent\b/i.test(s)) return "חלקית / סטודנט";
  if (/התמחות|\bintern/i.test(s)) return "התמחות";
  if (/זמנית|\btemporary\b|\btemp\b/i.test(s)) return "זמנית";
  if (/חלקית|\bpart[- ]?time\b/i.test(s)) return "משרה חלקית";
  if (/מלאה|\bfull[- ]?time\b/i.test(s)) return "משרה מלאה";
  if (!s || /^(flexible|לא צוין|-|n\/a)$/i.test(s)) {
    return canonLevel === "Student" ? "חלקית / סטודנט" : "משרה מלאה";
  }
  return s;
}

async function upsertJobsBatch(env, jobsList, defaultSource = "Gemini AI Scan", activeCanonicalKeysOut = null) {
  let inserted = 0, merged = 0, rejected = 0, unchanged = 0;
  const now = new Date().toISOString();
  const EXISTING_COLS = "id, canonical_key, canonical_url, title, company, url, location, work_mode, level, scope, domain, sources_json, source_urls_json, primary_source, access_tier, published_date, freshness, first_seen_at, repost_count, simhash, is_direct_ats, agency_flag, required_skills, nice_to_have_skills, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, summary_en, role_overview_en, requirements_must_en, requirements_nice_en, original_date_source, publish_status, updated_at";

  // Bulk in-memory pre-index for multi-row syncs (eliminates 500-900 sequential D1 SELECT round-trips)
  const useBulkIndex = Array.isArray(jobsList) && jobsList.length >= 15;
  const byKey = new Map();
  const byUrl = new Map();
  const byCompTitle = new Map();
  const writeQueue = [];
  const flushWrites = async () => {
    for (let i = 0; i < writeQueue.length; i += 30) {
      const chunk = writeQueue.slice(i, i + 30);
      try {
        await env.DB.batch(chunk);
      } catch {
        for (const stmt of chunk) {
          try { await stmt.run(); } catch {}
        }
      }
    }
    writeQueue.length = 0;
  };
  const registerInIndex = (row) => {
    if (!useBulkIndex || !row) return;
    const k = String(row.canonical_key || "").trim().toLowerCase();
    if (k) byKey.set(k, row);
    const u = String(row.canonical_url || "").trim().toLowerCase();
    if (u && !isMultiJobBoardUrl(u) && !byUrl.has(u)) byUrl.set(u, row);
    const ct = `${String(row.company || "").trim().toLowerCase()}|${String(row.title || "").trim().toLowerCase()}`;
    if (ct !== "|" && !byCompTitle.has(ct)) byCompTitle.set(ct, row);
  };

  if (useBulkIndex) {
    const existingAll = await env.DB.prepare(
      `SELECT ${EXISTING_COLS} FROM jobs ORDER BY updated_at DESC`
    ).all();
    for (const r of (existingAll.results || [])) {
      registerInIndex(r);
    }
  }

  for (const raw of jobsList) {
    const title = stripHtmlBasic(raw.title || "").trim();
    const company = normalizeCanonicalCompanyName(stripHtmlBasic(raw.company || "").trim());
    const url = (raw.url || raw.job_url || "").trim();
    if (!title || !company || !url || !/^https?:\/\//i.test(url)) continue;

    const isClosedRow = /נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(raw.freshness || ""));

    // Hard <=2 YOE (up to 3 inclusive) & anti-non-tech gate for ALL ingestion sources
    if (!isClosedRow && detectDisqualifyingSeniorityOrYoe({ ...raw, title, company })) {
      rejected++;
      continue;
    }

    const cKey = await computeCanonicalKey({ ...raw, title, company });
    const cUrl = normalizeUrl(url);
    const srcName = normalizePrimarySource(raw.source || inferPublisherName(url, defaultSource), url);
    let reqSkills = (raw.required_skills || "").trim();
    let niceSkills = (raw.nice_to_have_skills || "").trim();
    const minYears = parseMinYears(raw.min_years_exp);
    let summaryHe = cleanHebrewArtifact(raw.summary_he || "");
    let roleOverview = cleanHebrewArtifact(raw.role_overview || "");
    let reqMust = cleanHebrewArtifact(raw.requirements_must || "");
    let reqNice = cleanHebrewArtifact(raw.requirements_nice || "");
    if (/drushim\.co\.il/i.test(url) && hasHebrew(raw.description || "") && !isCompleteHebrewJob({ summary_he: summaryHe, role_overview: roleOverview, requirements_must: reqMust })) {
      const dp = parseDrushimHebrewJob({
        title,
        company,
        city: raw.location || "",
        description: raw.description || "",
        requirements: raw.requirements || "",
        experience: raw.experience || raw.experience_level_raw || "",
        scope: raw.scope || "",
      });
      if (dp) {
        if (!summaryHe && dp.summary_he) summaryHe = cleanHebrewArtifact(dp.summary_he);
        if (dp.role_overview && dp.role_overview.length > roleOverview.length) roleOverview = cleanHebrewArtifact(dp.role_overview);
        if (dp.requirements_must && dp.requirements_must.length > reqMust.length) reqMust = cleanHebrewArtifact(dp.requirements_must);
        if (!reqNice && dp.requirements_nice) reqNice = cleanHebrewArtifact(dp.requirements_nice);
        if (!reqSkills && dp.required_skills) reqSkills = dp.required_skills;
        if (!niceSkills && dp.nice_to_have_skills) niceSkills = dp.nice_to_have_skills;
      }
    }
    const summaryEn = String(raw.summary_en || "").trim().slice(0, 320);
    const roleOverviewEn = String(raw.role_overview_en || "").trim().slice(0, 1200);
    const reqMustEn = String(raw.requirements_must_en || "").trim().slice(0, 1600);
    const reqNiceEn = String(raw.requirements_nice_en || "").trim().slice(0, 800);
    const origDateSrc = String(raw.original_date_source || "").trim().slice(0, 80);
    const agencyFlag = detectAgencyFlag({ company, title, summary_he: summaryHe, url });
    const simhash = computeSimpleSimhash(`${company} ${title} ${reqSkills}`);
    const normDate = normalizeIsoDate(raw.published_date);
    const domainVal = normalizeCanonicalDomain(raw.domain || raw.category || raw.cluster || "", title, `${summaryHe} ${reqMust}`, company);
    const levelVal = normalizeCanonicalLevel(raw.level || raw.experience_level || "", title, raw.scope || "", minYears);
    const workModeVal = normalizeCanonicalWorkMode(raw.work_mode || "");
    const scopeVal = normalizeCanonicalScope(raw.scope || "", levelVal);

    const incomingRank = rankPublisherUrl(url, srcName, company, summaryHe);
    const directAts = incomingRank.tier <= 2 ? 1 : (isDirectAtsUrl(url) ? 1 : 0);

    // Layer 1a (canonical_key)
    let existing = useBulkIndex
      ? (byKey.get(cKey) || null)
      : await env.DB.prepare(`SELECT ${EXISTING_COLS} FROM jobs WHERE canonical_key = ? LIMIT 1`).bind(cKey).first();

    // Layer 1b (canonical_url — ONLY if Layer 1a missed and not a multi-job board URL)
    if (!existing && cUrl && !isMultiJobBoardUrl(cUrl)) {
      existing = useBulkIndex
        ? (byUrl.get(cUrl) || null)
        : await env.DB.prepare(`SELECT ${EXISTING_COLS} FROM jobs WHERE canonical_url = ? ORDER BY updated_at DESC LIMIT 1`).bind(cUrl).first();
    }

    // Layer 2 Dedup (company + title — ONLY if Layer 1a+1b missed)
    if (!existing && !agencyFlag && !/חסוי|confidential|stealth|tel aviv tech/i.test(company)) {
      const ctKey = `${company.toLowerCase()}|${title.toLowerCase()}`;
      const sameTitleRow = useBulkIndex
        ? (byCompTitle.get(ctKey) || null)
        : await env.DB.prepare(`SELECT ${EXISTING_COLS} FROM jobs WHERE LOWER(TRIM(company)) = LOWER(TRIM(?)) AND LOWER(TRIM(title)) = LOWER(TRIM(?)) ORDER BY updated_at DESC LIMIT 1`).bind(company, title).first();
      if (sameTitleRow) {
        const incLoc = String(raw.location || "").toLowerCase();
        const extLoc = String(sameTitleRow.location || "").toLowerCase();
        if (!incLoc || !extLoc || incLoc === extLoc || incLoc === "israel" || extLoc === "israel" || incLoc.includes(extLoc) || extLoc.includes(incLoc)) {
          existing = sameTitleRow;
        }
      }
    }

    if (isClosedRow) {
      if (existing && existing.publish_status !== "rejected") {
        const closeStmt = env.DB.prepare("UPDATE jobs SET publish_status = 'rejected', freshness = 'נסגרה/הוסרה', updated_at = ? WHERE id = ?").bind(now, existing.id);
        if (useBulkIndex) writeQueue.push(closeStmt);
        else await closeStmt.run();
        existing.publish_status = "rejected";
      }
      rejected++;
      continue;
    }

    if (existing) {
      // Tombstone guard: allow active valid Gemini Sheet rows that now pass filters to recover,
      // while keeping permanent tombstone protection for Direct ATS Harvester and disqualified/closed rows.
      if (existing.publish_status === "rejected") {
        const canRecoverSheetRow =
          defaultSource === "Gemini AI Scan" &&
          !isClosedRow &&
          !detectDisqualifyingSeniorityOrYoe({ ...raw, title, company }) &&
          isCompleteHebrewJob({
            summary_he: pickBestStructuredText(summaryHe, existing.summary_he),
            role_overview: pickBestStructuredText(roleOverview, existing.role_overview),
            requirements_must: pickBestStructuredText(reqMust, existing.requirements_must),
          });
        if (!canRecoverSheetRow) {
          rejected++;
          continue;
        }
      }
      // Allow Direct ATS Harvester to auto-recover pure Direct-ATS rows falsely archived by v15.0.0,
      // while keeping Sheet-managed rows intentionally removed from Gemini Sheet archived.
      if (existing.publish_status === "archived" && defaultSource === "Direct ATS Harvester") {
        const existingSources = safeJsonParse(existing.sources_json, []);
        if (Array.isArray(existingSources) && existingSources.includes("Gemini Sheet")) {
          unchanged++;
          continue;
        }
      }
      if (activeCanonicalKeysOut instanceof Set) {
        if (existing.canonical_key) activeCanonicalKeysOut.add(String(existing.canonical_key).trim().toLowerCase());
        activeCanonicalKeysOut.add(cKey);
      }

      let sources = safeJsonParse(existing.sources_json, []);
      if (!Array.isArray(sources)) sources = [];
      if (!sources.includes(srcName)) sources.push(srcName);
      if (defaultSource === "Gemini AI Scan" && !sources.includes("Gemini Sheet")) sources.push("Gemini Sheet");
      if (defaultSource === "Direct ATS Harvester" && !sources.includes("Direct ATS Harvester")) sources.push("Direct ATS Harvester");

      const sourceUrls = safeJsonParse(existing.source_urls_json, {});
      if (existing.url && !Object.values(sourceUrls).includes(existing.url)) {
        const oldSrc = existing.primary_source || sources[0] || inferPublisherName(existing.url);
        sourceUrls[oldSrc] = existing.url;
      }
      sourceUrls[srcName] = url;

      const bestPub = pickBestPublisher(sourceUrls, company, summaryHe || existing.summary_he || "");
      const bestUrl = bestPub ? bestPub.url : existing.url;
      const bestPrimarySource = normalizePrimarySource(bestPub ? bestPub.source : (existing.primary_source || srcName), bestUrl);
      const bestTier = bestPub ? bestPub.tier : (existing.access_tier || incomingRank.tier);
      const bestDirect = (bestTier <= 2 || existing.is_direct_ats || directAts) ? 1 : 0;
      const bestAgency = (bestTier === 5 || agencyFlag) ? 1 : 0;
      const prevNormDate = normalizeIsoDate(existing.published_date);
      // Anti-Repost Contract: ALWAYS preserve the EARLIER original published_date
      const bestDate = (prevNormDate && (!normDate || prevNormDate <= normDate))
        ? prevNormDate
        : (normDate || prevNormDate || existing.published_date);
      const bestFreshness = raw.freshness || existing.freshness;
      const bestReq = reqSkills || existing.required_skills || "";
      const bestNice = niceSkills || existing.nice_to_have_skills || "";
      const bestMinYrs = (raw.min_years_exp !== undefined && raw.min_years_exp !== "") ? minYears : (existing.min_years_exp || 0);
      const bestSummary = pickBestStructuredText(summaryHe, existing.summary_he);
      const bestOverview = pickBestStructuredText(roleOverview, existing.role_overview);
      const bestMust = pickBestStructuredText(reqMust, existing.requirements_must);
      const bestNiceReq = pickBestStructuredText(reqNice, existing.requirements_nice);
      const bestSummaryEn = summaryEn || existing.summary_en || "";
      const bestOverviewEn = roleOverviewEn || existing.role_overview_en || "";
      const bestMustEn = reqMustEn || existing.requirements_must_en || "";
      const bestNiceEn = reqNiceEn || existing.requirements_nice_en || "";
      const bestOrigDateSrc = origDateSrc || existing.original_date_source || "";
      const bestLevel = normalizeCanonicalLevel(
        (defaultSource === "Gemini AI Scan" && (raw.level || raw.experience_level)) ? (raw.level || raw.experience_level) : (existing.level || levelVal),
        title,
        raw.scope || existing.scope || scopeVal,
        bestMinYrs
      );
      const bestWorkMode = (workModeVal !== "לא צוין")
        ? workModeVal
        : normalizeCanonicalWorkMode(existing.work_mode || "");
      const bestScope = (raw.scope && String(raw.scope).trim())
        ? normalizeCanonicalScope(raw.scope, bestLevel)
        : normalizeCanonicalScope(existing.scope || "", bestLevel);
      const bestDomain = (defaultSource === "Gemini AI Scan" && (raw.domain || raw.category || raw.cluster))
        ? domainVal
        : normalizeCanonicalDomain(existing.domain || domainVal, title, `${bestSummary} ${bestMust}`, company);
      const nextStatus = isCompleteHebrewJob({ summary_he: bestSummary, role_overview: bestOverview, requirements_must: bestMust })
        ? "published"
        : (existing.publish_status === "published" ? "published" : "pending_enrich");

      // Only increment repost_count when an employer genuinely re-posts with a strictly newer published_date
      let repostCount = Number(existing.repost_count || 1);
      const newerDate = Boolean(normDate && prevNormDate && normDate > prevNormDate);
      if (newerDate) {
        repostCount += 1;
      }

      const incLocRaw = String(raw.location || "").trim();
      const extLocRaw = String(existing.location || "").trim();
      const isGenericLoc = (v) => !v || /^(israel|ישראל|il|n\/a|-|לא צוין)$/i.test(v);
      const bestLocation = (!isGenericLoc(incLocRaw) && isGenericLoc(extLocRaw)) ? incLocRaw : (extLocRaw || incLocRaw || "Israel");

      const nextSourcesJson = JSON.stringify(sources);
      const nextSourceUrlsJson = JSON.stringify(sourceUrls);
      const bestCanonUrl = normalizeUrl(bestUrl || url);

      // No-op UPDATE guard: skip D1 write (and preserve genuine updated_at) when nothing changed
      const isUnchanged =
        String(existing.title || "") === title &&
        String(existing.company || "") === company &&
        String(existing.url || "") === String(bestUrl || "") &&
        String(existing.canonical_url || "") === String(bestCanonUrl || "") &&
        String(existing.location || "") === String(bestLocation || "") &&
        String(existing.work_mode || "") === String(bestWorkMode || "") &&
        String(existing.level || "") === String(bestLevel || "") &&
        String(existing.scope || "") === String(bestScope || "") &&
        String(existing.domain || "") === String(bestDomain || "") &&
        String(existing.sources_json || "[]") === nextSourcesJson &&
        String(existing.source_urls_json || "{}") === nextSourceUrlsJson &&
        String(existing.primary_source || "") === String(bestPrimarySource || "") &&
        Number(existing.access_tier ?? 3) === Number(bestTier ?? 3) &&
        String(existing.published_date || "") === String(bestDate || "") &&
        String(existing.freshness || "") === String(bestFreshness || "") &&
        Number(existing.repost_count ?? 1) === Number(repostCount) &&
        String(existing.simhash || "") === String(simhash || "") &&
        Number(existing.is_direct_ats ?? 0) === Number(bestDirect) &&
        Number(existing.agency_flag ?? 0) === Number(bestAgency) &&
        String(existing.required_skills || "") === String(bestReq || "") &&
        String(existing.nice_to_have_skills || "") === String(bestNice || "") &&
        Number(existing.min_years_exp ?? 0) === Number(bestMinYrs) &&
        String(existing.summary_he || "") === String(bestSummary || "") &&
        String(existing.role_overview || "") === String(bestOverview || "") &&
        String(existing.requirements_must || "") === String(bestMust || "") &&
        String(existing.requirements_nice || "") === String(bestNiceReq || "") &&
        String(existing.summary_en || "") === String(bestSummaryEn || "") &&
        String(existing.role_overview_en || "") === String(bestOverviewEn || "") &&
        String(existing.requirements_must_en || "") === String(bestMustEn || "") &&
        String(existing.requirements_nice_en || "") === String(bestNiceEn || "") &&
        String(existing.original_date_source || "") === String(bestOrigDateSrc || "") &&
        String(existing.publish_status || "") === String(nextStatus || "");

      if (isUnchanged) {
        unchanged++;
        continue;
      }

      const updStmt = env.DB.prepare(
        "UPDATE jobs SET title = ?, company = ?, url = ?, canonical_url = ?, location = ?, work_mode = ?, level = ?, scope = ?, domain = ?, sources_json = ?, source_urls_json = ?, primary_source = ?, access_tier = ?, published_date = ?, freshness = ?, repost_count = ?, simhash = ?, is_direct_ats = ?, agency_flag = ?, required_skills = ?, nice_to_have_skills = ?, min_years_exp = ?, summary_he = ?, role_overview = ?, requirements_must = ?, requirements_nice = ?, summary_en = ?, role_overview_en = ?, requirements_must_en = ?, requirements_nice_en = ?, original_date_source = ?, publish_status = ?, updated_at = ? WHERE id = ?"
      ).bind(title, company, bestUrl, bestCanonUrl, bestLocation, bestWorkMode, bestLevel, bestScope, bestDomain, nextSourcesJson, nextSourceUrlsJson, bestPrimarySource, bestTier, bestDate, bestFreshness, repostCount, simhash, bestDirect, bestAgency, bestReq, bestNice, bestMinYrs, bestSummary, bestOverview, bestMust, bestNiceReq, bestSummaryEn, bestOverviewEn, bestMustEn, bestNiceEn, bestOrigDateSrc, nextStatus, now, existing.id);
      if (useBulkIndex) {
        writeQueue.push(updStmt);
        Object.assign(existing, {
          title, company, url: bestUrl, canonical_url: bestCanonUrl, location: bestLocation,
          work_mode: bestWorkMode, level: bestLevel, scope: bestScope, domain: bestDomain,
          sources_json: nextSourcesJson, source_urls_json: nextSourceUrlsJson, primary_source: bestPrimarySource,
          access_tier: bestTier, published_date: bestDate, freshness: bestFreshness, repost_count: repostCount,
          simhash, is_direct_ats: bestDirect, agency_flag: bestAgency, required_skills: bestReq,
          nice_to_have_skills: bestNice, min_years_exp: bestMinYrs, summary_he: bestSummary,
          role_overview: bestOverview, requirements_must: bestMust, requirements_nice: bestNiceReq,
          summary_en: bestSummaryEn, role_overview_en: bestOverviewEn, requirements_must_en: bestMustEn,
          requirements_nice_en: bestNiceEn, original_date_source: bestOrigDateSrc,
          publish_status: nextStatus, updated_at: now,
        });
        registerInIndex(existing);
      } else {
        await updStmt.run();
      }
      merged++;
    } else {
      const id = crypto.randomUUID();
      const sourceUrls = { [srcName]: url };
      const initSources = [srcName];
      if (defaultSource === "Gemini AI Scan" && !initSources.includes("Gemini Sheet")) initSources.push("Gemini Sheet");
      if (defaultSource === "Direct ATS Harvester" && !initSources.includes("Direct ATS Harvester")) initSources.push("Direct ATS Harvester");
      const initStatus = isCompleteHebrewJob({ summary_he: summaryHe, role_overview: roleOverview, requirements_must: reqMust })
        ? "published"
        : "pending_enrich";
      const discRaw = String(raw.discovered_at || raw.first_seen_at || "").trim();
      const parsedDiscMs = discRaw ? Date.parse(discRaw.replace(" ", "T")) : NaN;
      // Clamp future timestamps (e.g., IST local strings parsed as UTC +2h ahead) to `now`
      const firstSeenIso = (!Number.isNaN(parsedDiscMs) && parsedDiscMs <= Date.now() + 5 * 60 * 1000)
        ? new Date(parsedDiscMs).toISOString()
        : now;
      const insSourcesJson = JSON.stringify(initSources);
      const insSourceUrlsJson = JSON.stringify(sourceUrls);
      const insLoc = raw.location || "Israel";
      const insFreshness = raw.freshness || "עדכני: 3-7 ימים";
      const insDate = normDate || now.slice(0, 10);
      const insStmt = env.DB.prepare(
        `INSERT INTO jobs (id, canonical_key, canonical_url, title, company, url, location, work_mode, level, scope, domain, freshness, published_date, first_seen_at, repost_count, simhash, is_direct_ats, agency_flag, required_skills, nice_to_have_skills, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, summary_en, role_overview_en, requirements_must_en, requirements_nice_en, original_date_source, sources_json, source_urls_json, primary_source, access_tier, priority, publish_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id, cKey, cUrl, title, company, url,
        insLoc, workModeVal, levelVal,
        scopeVal, domainVal,
        insFreshness, insDate,
        firstSeenIso, simhash, directAts, agencyFlag,
        reqSkills, niceSkills, minYears, summaryHe, roleOverview, reqMust, reqNice,
        summaryEn, roleOverviewEn, reqMustEn, reqNiceEn, origDateSrc,
        insSourcesJson, insSourceUrlsJson, srcName, incomingRank.tier,
        raw.priority || "בינונית", initStatus, now, now
      );
      if (useBulkIndex) {
        writeQueue.push(insStmt);
        registerInIndex({
          id, canonical_key: cKey, canonical_url: cUrl, title, company, url,
          location: insLoc, work_mode: workModeVal, level: levelVal, scope: scopeVal, domain: domainVal,
          sources_json: insSourcesJson, source_urls_json: insSourceUrlsJson, primary_source: srcName,
          access_tier: incomingRank.tier, published_date: insDate, freshness: insFreshness,
          first_seen_at: firstSeenIso, repost_count: 1, simhash, is_direct_ats: directAts, agency_flag: agencyFlag,
          required_skills: reqSkills, nice_to_have_skills: niceSkills, min_years_exp: minYears,
          summary_he: summaryHe, role_overview: roleOverview, requirements_must: reqMust, requirements_nice: reqNice,
          summary_en: summaryEn, role_overview_en: roleOverviewEn, requirements_must_en: reqMustEn, requirements_nice_en: reqNiceEn,
          original_date_source: origDateSrc, publish_status: initStatus, updated_at: now,
        });
      } else {
        await insStmt.run();
      }
      inserted++;
      if (activeCanonicalKeysOut instanceof Set) activeCanonicalKeysOut.add(cKey);
    }
  }
  if (useBulkIndex && writeQueue.length > 0) {
    await flushWrites();
  }
  return { fetched: jobsList.length, inserted, merged, rejected, unchanged };
}

// ============================================================================
// DIRECT ATS & PUBLIC RSS HARVESTER (v9.10 — 0 AI Quota, Zero-Login Direct Links)
// ============================================================================
const DIRECT_HARVEST_BATCHES = [
  // Batch 0: High-Velocity IL Cyber / Mobile / Cloud (10 verified live boards)
  [
    { type: "ashby", slug: "semperis", name: "Semperis" },
    { type: "ashby", slug: "moonactive", name: "Moon Active" },
    { type: "ashby", slug: "candex", name: "Candex" },
    { type: "greenhouse", slug: "cymulate", name: "Cymulate" },
    { type: "greenhouse", slug: "honeycombinsurance", name: "Honeycomb Insurance" },
    { type: "greenhouse", slug: "doitintl", name: "DoiT" },
    { type: "greenhouse", slug: "wizinc", name: "Wiz" },
    { type: "greenhouse", slug: "catonetworks", name: "Cato Networks" },
    { type: "greenhouse", slug: "orcasecurity", name: "Orca Security" },
    { type: "greenhouse", slug: "torq", name: "Torq" },
  ],
  // Batch 1: Open RSS / Remote / Amazon / Lever / SmartRecruiters (6 verified live sources)
  [
    { type: "lever", slug: "walkme", name: "WalkMe" },
    { type: "lever", slug: "cloudinary", name: "Cloudinary" },
    { type: "smartrecruiters", slug: "Wix2", name: "Wix" },
    { type: "rss_secrettelaviv", url: "https://jobs.secrettelaviv.com/wpjobboard/xml/rss/?filter=active&hide_filled%5B0%5D=1", name: "Secret Tel Aviv" },
    { type: "remotive", url: "https://remotive.com/api/remote-jobs?limit=60", name: "Remotive" },
    { type: "amazon_il", name: "Amazon Israel" },
  ],
  // Batch 2: Drushim IL Hi-Tech Junior/Student Categories (accurate labels + cat28)
  [
    {
      type: "drushim_il",
      name: "Drushim IL",
      queries: [
        { cat: 6, exp: 1, label: "software_0_1" },
        { cat: 6, exp: 2, label: "software_1_2" },
        { cat: 30, exp: 1, label: "cyber_0_1" },
        { cat: 30, exp: 2, label: "cyber_1_2" },
        { cat: 24, exp: 1, label: "qa_0_1" },
        { cat: 24, exp: 2, label: "qa_1_2" },
        { cat: 5, exp: 1, label: "hitech_general_0_1" },
        { cat: 4, exp: 1, label: "hardware_0_1" },
        { cat: 28, exp: 1, label: "internet_digital_0_1" },
      ],
    },
  ],
  // Batch 3: 14 Verified Israeli Comeet Boards + Junior-Gated Telegram Channel (15 sources)
  [
    { type: "comeet_page", company: "upwind", uid: "49.004", name: "Upwind Security" },
    { type: "comeet_page", company: "abra_rnd", uid: "15.007", name: "abra R&D" },
    { type: "comeet_page", company: "earnix", uid: "93.00B", name: "Earnix" },
    { type: "comeet_page", company: "zim", uid: "72.008", name: "ZIM" },
    { type: "comeet_page", company: "morphisec", uid: "65.00C", name: "Morphisec" },
    { type: "comeet_page", company: "mazebolt", uid: "A7.00C", name: "MazeBolt" },
    { type: "comeet_page", company: "inmanage", uid: "B7.006", name: "inManage" },
    { type: "comeet_page", company: "dealhub", uid: "86.005", name: "DealHub" },
    { type: "comeet_page", company: "rapyd", uid: "73.00E", name: "Rapyd" },
    { type: "comeet_page", company: "final", uid: "C0.009", name: "Final" },
    { type: "comeet_page", company: "risecodes", uid: "A9.000", name: "Rise Codes" },
    { type: "comeet_page", company: "vastdata", uid: "43.001", name: "VAST Data" },
    { type: "comeet_page", company: "infinidat", uid: "D6.003", name: "INFINIDAT" },
    { type: "comeet_page", company: "k2view", uid: "D5.000", name: "K2view" },
    { type: "telegram_public", handle: "hitech_jobs_in_israel", name: "Telegram @HiTech_Jobs_In_Israel" },
  ],
];

const HARVEST_SKILLS_LIST = [
  "Python", "Java", "JavaScript", "TypeScript", "C++", "C#", "Go", "Rust", "SQL", "NoSQL", "Bash",
  "React", "Angular", "Vue", "Node.js", "Spring Boot", "Django", "FastAPI", ".NET", "GraphQL", "REST APIs",
  "Linux", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "CI/CD", "Git", "Jenkins", "GitHub Actions",
  "Playwright", "Selenium", "Cypress", "Pytest", "Jira", "QA", "Automation",
  "SIEM", "SOC", "Splunk", "Networking", "TCP/IP", "Firewall", "AppSec", "Pentest", "Malware Analysis", "Cybersecurity",
  "Active Directory", "Microsoft 365", "Google Workspace", "Help Desk", "Troubleshooting", "IT Support",
  "Machine Learning", "PyTorch", "TensorFlow", "LLM", "Data Analysis", "Pandas", "Spark", "Snowflake", "Kafka", "Redis", "PostgreSQL", "MongoDB", "Android", "iOS", "Swift", "Kotlin", "Flutter", "Embedded", "RTOS"
];

function stripHtmlBasic(html) {
  return decodeHtmlEntities(String(html || ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&bull;|&#8226;/gi, "•")
    .replace(/&mdash;|&#8212;/gi, "—")
    .replace(/&ndash;|&#8211;/gi, "–")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = parseInt(n, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    })
    .replace(/&amp;/g, "&");
}

function cleanBullet(s) {
  let txt = decodeHtmlEntities(String(s || ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s•\-*·–—▪▸►✓✔\d.)]+(?=\s|\p{L})/u, "")
    .trim();
  if (txt.length < 10) return "";
  if (/equal opportunity|without regard to race|we are an equal|all qualified applicants|great benefits|competitive salary|cibus|ten bis|happy hour|dog[- ]friendly|gym membership|snacks|stocked kitchen|privacy policy|applicant privacy|gdpr|data protection notice/i.test(txt)) {
    return "";
  }
  if (/^[\s:;,.!?]+$/.test(txt)) return "";
  if (txt.length > 165) {
    const cut = txt.slice(0, 162);
    const sp = cut.lastIndexOf(" ");
    txt = (sp > 90 ? cut.slice(0, sp) : cut).trim() + "…";
  }
  return txt;
}

function classifyHeading(h) {
  const s = decodeHtmlEntities(String(h || "")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!s || s.length > 85) return null;
  if (/about us|who we are|our mission|our story|our culture|our values|why join|benefits|perks|what we offer|compensation|equal opportunity|diversity|equity|inclusion|the company|about\s+[a-z0-9& .'-]{2,35}$|אודות החברה|קצת עלינו|מה אנחנו מציעים|הטבות/i.test(s) && !/about the role|about you|about the team|about the position/i.test(s)) {
    return "ignore";
  }
  if (/nice to have|nice-to-have|bonus|advantage|preferred|is a plus|are a plus|plus:|extra credit|not required|good to have|big plus|יתרון|יתרונות|כדאי שיהיה/i.test(s)) {
    return "nice";
  }
  if (/requirement|qualification|what you(?:'ll| will)? bring|what you need|must have|must-have|who you are|you have|skills|experience|your profile|what it takes|about you|what we(?:'re| are) looking for|דרישות חובה|דרישות התפקיד|דרישות|מה נדרש|מה צריך|פרופיל/i.test(s)) {
    return "must";
  }
  if (/about the role|about the position|the role|what you(?:'ll| will)? do|what will you|responsibilit|your impact|in this role|day[- ]to[- ]day|job description|key duties|mission of the role|what you(?:'ll| will) be working on|you will|your mission|how you(?:'ll| will) contribute|מה כוללת המשרה|תיאור התפקיד|מה תעש|תחומי אחריות/i.test(s)) {
    return "overview";
  }
  return null;
}

function isMarketingFluffSentence(s) {
  return /\b(is on a mission|on a mission to|is transforming|was founded|leading provider|world'?s leading|we are a|is the leading|our platform helps|we believe that|join our team of|fast-growing|valued at|raised \$|series [a-f]|million users|billion)\b/i.test(String(s || ""));
}

function pushUniqueBullet(arr, raw, maxLen) {
  if (arr.length >= maxLen) return;
  const cleaned = cleanBullet(raw);
  if (!cleaned) return;
  const key = cleaned.toLowerCase().slice(0, 48);
  if (arr.some((x) => x.toLowerCase().slice(0, 48) === key)) return;
  arr.push(cleaned);
}

function parseStructuredJobSections(rawHtmlOrText, leverLists = null) {
  const overview = [];
  const must = [];
  const nice = [];

  // Path A: Lever native structured lists[]
  if (Array.isArray(leverLists) && leverLists.length) {
    let unclassifiedIdx = 0;
    for (const item of leverLists) {
      let bucket = classifyHeading(item.text || "");
      if (!bucket) {
        bucket = unclassifiedIdx === 0 ? "overview" : (unclassifiedIdx === 1 ? "must" : "ignore");
        unclassifiedIdx++;
      }
      if (bucket === "ignore") continue;
      const content = decodeHtmlEntities(String(item.content || ""));
      const liMatches = content.match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
      const pieces = liMatches && liMatches.length
        ? liMatches.map((x) => x.replace(/<\/?li[^>]*>/gi, ""))
        : content.replace(/<\/?(?:ul|ol|p|div|br)[^>]*>/gi, "\n").split(/\r?\n/);
      for (const p of pieces) {
        if (bucket === "overview") pushUniqueBullet(overview, p, 4);
        else if (bucket === "must") pushUniqueBullet(must, p, 6);
        else if (bucket === "nice") pushUniqueBullet(nice, p, 4);
      }
    }
  }

  // Path B: HTML / Plain Text (Greenhouse, Ashby, Secret Tel Aviv, Remotive)
  const rawStr = String(rawHtmlOrText || "");
  if (rawStr && (overview.length < 2 || must.length < 2)) {
    let norm = decodeHtmlEntities(rawStr)
      // Decode twice in case of double-encoded entities inside Greenhouse/RSS
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    norm = norm
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, "\n@@HEADING@@$1@@ENDHEADING@@\n")
      .replace(/<(?:p|div)[^>]*>\s*(?:<(?:strong|b|u|span)[^>]*>\s*)+([\s\S]{3,85}?)(?:\s*<\/(?:strong|b|u|span)>)+[\s:]*<\/(?:p|div)>/gi, "\n@@HEADING@@$1@@ENDHEADING@@\n")
      .replace(/<li[^>]*>/gi, "\n@@BULLET@@ ")
      .replace(/<\/li>|<\/p>|<\/div>|<\/ul>|<\/ol>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ");

    const lines = norm.split(/\r?\n/).map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
    let section = "intro";

    for (const line of lines) {
      const hm = line.match(/^@@HEADING@@([\s\S]*?)@@ENDHEADING@@$/);
      if (hm) {
        const cls = classifyHeading(hm[1]);
        if (cls) section = cls;
        continue;
      }
      const isBullet = line.startsWith("@@BULLET@@");
      const content = isBullet ? line.slice(10).trim() : line;

      // Standalone short heading ending in ":" (e.g., "What you'll bring:")
      if (!isBullet && content.length <= 68 && (content.endsWith(":") || classifyHeading(content))) {
        const cls = classifyHeading(content);
        if (cls) {
          section = cls;
          continue;
        }
      }

      if (section === "ignore") continue;
      if (section === "overview") {
        if (isBullet || !isMarketingFluffSentence(content)) pushUniqueBullet(overview, content, 4);
      } else if (section === "must") {
        pushUniqueBullet(must, content, 6);
      } else if (section === "nice") {
        pushUniqueBullet(nice, content, 4);
      }
    }
  }

  // Path C: Fallback sentence extraction when headings/lists are missing
  if (overview.length === 0 || must.length === 0) {
    const plain = stripHtmlBasic(decodeHtmlEntities(rawStr));
    const sentences = plain.split(/(?<=[.!?])\s+|\s*[•·▪]\s*/).map((s) => s.trim()).filter((s) => s.length >= 18);
    for (const sent of sentences) {
      if (isMarketingFluffSentence(sent)) continue;
      if (must.length < 5 && /\b(experience|knowledge|degree|b\.?sc|studying|student|semesters?|days? (a|per) week|proficien|familiar|fluent|hands[- ]on|strong understanding|ability to|background in|pursuing)\b|ניסיון|סטודנט|סמסטר|ימים בשבוע|ידע ב|שליטה ב|תואר/i.test(sent)) {
        pushUniqueBullet(must, sent, 5);
      } else if (overview.length < 3 && /\b(you will|you'll|build|develop|design|maintain|analyze|monitor|test|automate|collaborate|support|investigate|write|deploy|work with|responsible for|join.*team to)\b|פיתוח|בדיקות|תמיכה|ניטור|אחריות|עבודה עם/i.test(sent)) {
        pushUniqueBullet(overview, sent, 3);
      }
    }
  }

  let shortSummary = overview[0] || "";
  if (!shortSummary) {
    const plain = stripHtmlBasic(decodeHtmlEntities(rawStr));
    const nonFluff = plain.split(/(?<=[.!?])\s+/).find((s) => s.length >= 25 && !isMarketingFluffSentence(s));
    shortSummary = nonFluff || "";
  }
  if (shortSummary.length > 150) {
    const cut = shortSummary.slice(0, 147);
    const sp = cut.lastIndexOf(" ");
    shortSummary = (sp > 80 ? cut.slice(0, sp) : cut).trim() + "…";
  }

  return {
    role_overview: overview.join(" | "),
    requirements_must: must.join(" | "),
    requirements_nice: nice.join(" | "),
    short_summary: shortSummary,
  };
}

function isIsraelLoc(loc) {
  return /\b(israel|tel aviv|tlv|herzliya|haifa|jerusalem|ramat gan|petah tikva|ra'?anana|beer ?sheva|rehovot|yokneam|hod hasharon|netanya|kfar saba|lod|rishon|modi'?in|caesarea|nes ziona|holon|bnei brak|givatayim|airport city|matam|or yehuda|ramla|ashdod|ashkelon|migdal haemek|karmiel|nahariya|il\b)\b|ישראל|תל אביב|רמת גן|הרצליה|חיפה|ירושלים|פתח תקווה|באר שבע|רחובות|נס ציונה|רעננה|כפר סבא|הוד השרון|לוד|חולון|בת ים|בני ברק|גבעתיים|ראשון לציון|מודיעין|יבנה|רמלה|אור יהודה|נתניה|אשדוד|אשקלון|קיסריה|יקנעם|מגדל העמק|כרמיאל|נהריה|עכו|קריית|צפת|טבריה|אילת|עפולה|נצרת|שפלה|שרון|מרכז|צפון|דרום/i.test(String(loc || ""));
}

function normalizeIsraelLoc(rawLoc, fallback = "Tel Aviv") {
  const s = String(rawLoc || "");
  if (/tel aviv|tlv|תל אביב/i.test(s)) return "Tel Aviv";
  if (/ramat gan|רמת גן/i.test(s)) return "Ramat Gan";
  if (/givatayim|גבעתיים/i.test(s)) return "Givatayim";
  if (/bnei brak|בני ברק/i.test(s)) return "Bnei Brak";
  if (/herzliya|הרצליה/i.test(s)) return "Herzliya";
  if (/petah tikva|פתח תקווה/i.test(s)) return "Petah Tikva";
  if (/holon|חולון/i.test(s)) return "Holon";
  if (/haifa|matam|yokneam|חיפה|יקנעם|מגדל העמק|migdal haemek/i.test(s)) return "Haifa / North";
  if (/karmiel|כרמיאל|nahariya|נהריה|caesarea|קיסריה/i.test(s)) return "North Israel";
  if (/jerusalem|ירושלים/i.test(s)) return "Jerusalem";
  if (/beer ?sheva|באר שבע/i.test(s)) return "Beer Sheva";
  if (/ashdod|אשדוד|ashkelon|אשקלון/i.test(s)) return "Ashdod / South";
  if (/rehovot|nes ziona|רחובות|נס ציונה|yavne|יבנה/i.test(s)) return "Rehovot / Nes Ziona";
  if (/ra'?anana|kfar saba|hod hasharon|רעננה|כפר סבא|הוד השרון/i.test(s)) return "Ra'anana / Sharon";
  if (/netanya|נתניה/i.test(s)) return "Netanya";
  if (/modiin|modi'in|מודיעין/i.test(s)) return "Modi'in";
  if (/lod|airport city|לוד|or yehuda|אור יהודה|ramla|רמלה/i.test(s)) return "Lod / Airport City";
  if (/rishon|ראשון לציון/i.test(s)) return "Rishon LeZion";
  if (/remote|מהבית|מרחוק/i.test(s)) return "Remote Israel";
  return fallback;
}

function classifyOfficialDomain(title, body = "", company = "") {
  // 0. Non-CS Engineering strict classification FIRST (Biomedical, Electrical/Hardware/Chips, Mechanical/Industrial/Optics)
  const nonCsDom = detectNonCsEngineeringDomain(title, body, company);
  if (nonCsDom) return nonCsDom;

  const t = String(title || "").toLowerCase();
  const full = `${t} ${String(body || "").slice(0, 600).toLowerCase()}`;
  const isSiliconSoc = /\bsoc\s+(?:power|design|verification|architecture|silicon|rtl|hardware|chip|physical|validation|integration)\b|\b(?:graviton|vlsi|asic|fpga|silicon)\b/i.test(t);
  if (isSiliconSoc) return "Hardware, Electrical & Chips";
  if (/\b(soc|blue team|siem|security operations|incident response|security analyst|cyber analyst)\b|אנליסט\s*(?:סייבר|אבטחת מידע)|בקר[ית]?\s*soc|מומחה\s*soc/.test(t)) return "Cyber SOC / Blue Team";
  if (/\b(pentest|penetration|appsec|application security|red team|offensive)\b|בדיקות\s*חדירה|אבטחת\s*אפליקציות/.test(t)) return "Pentest & AppSec";
  if (/\b(malware|threat research|security research|vulnerability|reverse engineer)\b|חוקר[ת]?\s*(?:אבטחה|סייבר|נוזקות)/.test(t)) return "Security Research / Malware";
  if (/\b(sdet|qa automation|automation engineer|test automation|playwright|selenium|automation solution)\b|אוטומצי(?:ה|ות)|אוטמציות|בודק(?:[./]|\s*\/)?ת?\s*אוטומציה/.test(t)) return "QA Automation & SDET";
  if (/\b(qa|quality assurance|manual qa|test engineer|tester)\b|בדיקות\s*(?:תוכנה|qa)|בודק(?:[./]|\s*\/)?ת?\s*(?:תוכנה|ידני|מערכות)/.test(t)) return "QA Manual";
  if (/\b(grc|iam|identity|compliance|infosec|information security|cybersecurity|security)\b|אבטחת\s*מידע|סייבר|ציות|סיכוני\s*סייבר/.test(t)) return "GRC & IAM";
  if (/^\s*it\s*$|^\s*it\s*&|\b(help ?desk|it support|technical support|support engineer|tier 1|noc|it technician|it junior|it specialist|it & network)\b|תמיכה\s*טכנית|נציג(?:י|\/)?(?:ות|ת)?\s*תמיכה|תומכ(?:\/ת|ת)?\s*it|מפעיל(?:[./]|\/)?ת?\s*מחשב|הלפ\s*דסק|טכנאי[./]?ת?\s*(?:מחשבים|it|מערכות|רשת)|איש\/?אשת\s*(?:תמיכה|it|הלפדסק)/.test(t)) return "IT & Helpdesk / NOC";
  if (/\b(sysadmin|system admin|network engineer|networking|infrastructure engineer|storage\s*&\s*virtualization)\b|סיסטם|ניהול\s*(?:רשת|רשתות|מערכות)|תשתיות\s*it|תקשורת\s*ורשתות/.test(t)) return "System Admin & Networking";
  if (/\b(devops|sre|cloud engineer|kubernetes|platform engineer|ai ops|mlops|release integrator|release engineer)\b|ענן|דב\s*אופס|דבאופס/.test(t)) return "DevOps & Cloud";
  if (/\b(embedded|firmware|rtos|linux\s+kernel|c\+\+|low[- ]level|data\s+path\s+performance|storage\s+virtualization)\b|משובצ[ת]?|תכנות\s*מערכות|זמן\s*אמת/.test(t)) return "Embedded / C / C++ / Low-Level";
  if (/\b(algorithm|machine learning|ml engineer|ai engineer|ai agents?|copilot|genai|generative ai|llm|edge ai|deep learning|data scientist|nlp|computer vision|research scientist)\b|אלגוריתמ|בינה\s*מלאכותית|למידת\s*מכונה|מדע[ת]?\s*נתונים|בעולמות\s*ה-?data\s*ו-?ai/.test(t)) return "Algorithms & AI/ML";
  if (/\b(data analyst|data engineer|bi\b|business intelligence|analytics|fraud analyst|risk analyst)\b|אנליסט[ית]?\s*(?:נתונים|דאטה|בי|bi|הונאות)|מהנדס[ת]?\s*(?:נתונים|דאטה)|מפתח(?:[./]|\/)?ת?\s*bi/.test(t)) return "Data & BI";
  if (/\b(android|ios|mobile|flutter|react native)\b|מובייל|אנדרואיד|אייפון/.test(t)) return "Mobile (Android/iOS)";
  if (/\b(frontend|front[- ]end|react|angular|vue|ui engineer)\b|פרונט\s*אנד|צד\s*לקוח/.test(t)) return "Frontend";
  if (/\b(backend|back[- ]end|server|java |golang|node\.?js|\.net|php|python developer|c# software)\b|בק\s*אנד|צד\s*שרת|מפתח[ת]?\s*(?:פייתון|python|java|node|dotnet|\.net)/.test(t)) return "Backend";
  if (/\b(full[- ]?stack)\b|פול\s*סטאק|פולסטאק/.test(t)) return "Fullstack";
  if (/\b(rpa|scripting)\b|סקריפטים|ייעול\s*תהליכים/.test(t)) return "Automation & Scripting / RPA";
  if (/\b(product|tech ops|solutions engineer|solutions architect|implementation|enablement|crm|dynamics\s*365|salesforce|sap\b|erp\b|customer success engineer|business applications|system analyst)\b|מטמיע(?:\/ה|ה)?|הטמע[תה]|מנהל[ת]?\s*(?:מוצר|תיקי\s*לקוחות)|פתרונות\s*טכנולוגיים|מערכות\s*מידע\s*תפעוליות|מפתח(?:\/ת)?\s*ומנתח(?:\/ת)?\s*יישומים/.test(t)) return "Product / Tech Ops";
  if (!EXPLICIT_CS_SOFTWARE_TITLE_RE.test(t) && (/\b(security|cyber)\b|סייבר|אבטחת מידע/.test(full))) return "Cyber SOC / Blue Team";
  return "Software Student / General SWE";
}

function extractTechSkills(text) {
  const s = String(text || "");
  const found = [];
  for (const sk of HARVEST_SKILLS_LIST) {
    const escSk = sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-zA-Z0-9+#])${escSk}($|[^a-zA-Z0-9+#])`, "i");
    if (re.test(s)) found.push(sk);
    if (found.length >= 10) break;
  }
  return found;
}

function evaluateDirectJob(raw, allowGlobalRemote = false) {
  const title = stripHtmlBasic(raw.title || "").trim();
  const company = stripHtmlBasic(raw.company || "").trim();
  const url = String(raw.url || "").trim();
  const body = stripHtmlBasic(raw.body || raw.raw_body || "");
  if (!title || !company || !url) return null;

  // 1. Ironclad <=2 YOE & Seniority / Non-Tech Gate
  if (detectDisqualifyingSeniorityOrYoe({ ...raw, title, company, body })) return null;

  // 2. Require either tech-relevant title OR explicit student/intern/junior signal
  const hasJuniorSignal = /\b(student|intern|internship|junior|jr\.?|entry[- ]?level|graduate|new grad|associate|tier 1|help ?desk|noc|soc)\b|סטודנט|ג'?וניור|ללא\s*ניסיון|התחלתי/i.test(title);
  const hasTechRole = /\b(software|developer|engineer|qa|sdet|test(?:er|ing)?|cyber|security|soc|appsec|pentest|malware|it\b|help ?desk|support engineer|technical support|noc|devops|cloud|sre|data\s+(?:analyst|engineer|scientist)|bi\s+(?:analyst|developer)|(?:security|cyber|soc|fraud|risk|system|qa|product|business intelligence)\s+analyst|ai\b|ml\b|algorithm|backend|frontend|fullstack|full[- ]stack|mobile|android|ios|embedded|firmware|network|sysadmin|system admin|automation|python|java|react|node|vulnerability|tech ops|solutions engineer|implementation engineer|enablement engineer|salesforce|servicenow|sap\b|erp\b|crm\b|rpa\b|uipath|grc\b|iam\b|infosec|osint|dfir|secops|vlsi|asic|fpga|chip|verification|validation|hardware|robotics|computer vision|dsp\b|systems engineer|integration engineer|build engineer|release engineer|lab engineer|product analyst)\b|מפתח[ת]?|מתכנת[ת]?|תוכנה|פיתוח\s*(?:תוכנה|אתרים|אפליקציות|בינה|ai|full|web|backend|frontend|bi|אוטומציה)|בדיקות\s*(?:תוכנה|אוטומציה|qa|חדירה)|בודק[ת]?\s*(?:תוכנה|אוטומציה|qa)|אבטחת\s*מידע|סייבר|תמיכה\s*טכנית|הלפ\s*דסק|הלפדסק|טכנאי[ת]?\s*(?:מחשבים|pc|it|רשת|תקשורת|מערכות)|איש\/?אשת\s*(?:סיסטם|רשתות|it|תמיכה|help\s*desk|סייבר|אבטחת)|ניהול\s*רשת(?:ות)?|סיסטם|דאטה\s*(?:אנליסט|אנג'ניר)|בינה\s*מלאכותית|אלגוריתמ|ענן|אוטומציה|בקאנד|פרונטאנד|פולסטאק|משובצ|וריפיקציה|מיישמ|הטמע|מערכות\s*מידע|אינטגרצי|רובוטיק|שבבים|אלקטרוניק|מהנדס[ת]?\s*(?:תוכנה|בדיקות|מערכת|אוטומציה|רשתות|ענן|אבטחה|סייבר|אינטגרציה|אלקטרוניקה|חומרה|ai|qa|bi)/i.test(title);
  if (!hasTechRole && !(hasJuniorSignal && /\b(tech|software|data|cyber|qa|it|cloud|dev|ops|product|analytics|code|system)\b|תוכנה|סייבר|טכנולוג|הייטק|מחשבים|מערכות|רשת/i.test(`${title} ${body.slice(0, 400)}`))) {
    return null;
  }

  // 3. Location check (Israel required unless allowGlobalRemote)
  const locRaw = String(raw.location || "");
  if (!allowGlobalRemote && !isIsraelLoc(locRaw)) return null;
  if (allowGlobalRemote && !/(worldwide|anywhere|emea|europe|israel|global)/i.test(locRaw)) return null;

  // 4. Determine min_years_exp (0, 1, or 2 only — 3+ already rejected above)
  let minYears = 0;
  const expHint = `${String(raw.experience_level_raw || "")} ${body}`;
  if (expHint.length > 2) {
    if (/\b2\s*(?:\+|plus)?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[a-z0-9+#./&-]+\s+){0,4}?(?:experience|proven|hands[- ]on|development|engineering|support|security)\b|2\s*שנות\s*ניסיון|שנתיים\s*ניסיון/i.test(expHint)) minYears = 2;
    else if (/\b1\s*(?:\+|plus|\s*(?:[-–]|to)\s*[23])?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[a-z0-9+#./&-]+\s+){0,4}?(?:experience|proven|hands[- ]on|development|engineering|support|security)\b|1\s*(?:[-–]|עד)\s*[23]\s*שנ|עד\s*שנה|שנת\s*ניסיון/i.test(expHint)) minYears = 1;
  }

  const isStudent = /\b(student|intern|internship|סטודנט)\b/i.test(`${title} ${body.slice(0, 400)}`);
  const level = isStudent ? "Student" : (minYears === 0 ? "Entry-Level" : "Junior");
  const fullText = `${title} ${locRaw} ${body.slice(0, 1200)}`;
  const workMode = /\b(remote|work from home|מהבית)\b/i.test(fullText) && !/\b(on[- ]?site|hybrid)\b/i.test(locRaw)
    ? "Remote"
    : (/\b(hybrid|היברידי)\b/i.test(fullText) ? "Hybrid" : "On-site");
  const scope = isStudent ? "חלקית / סטודנט" : (/\b(shifts|24\/7|משמרות)\b/i.test(fullText) ? "משמרות" : "משרה מלאה");
  const domain = classifyOfficialDomain(title, body, company);
  const skills = extractTechSkills(`${title} ${body.slice(0, 3000)}`);
  const pubDate = normalizeIsoDate(raw.published_date) || new Date().toISOString().slice(0, 10);
  const ageDays = Math.max(0, Math.floor((Date.now() - Date.parse(pubDate)) / 86400000));
  if (ageDays > 45) return null;

  const freshness = ageDays <= 1 ? "חדש: 24 שעות" : (ageDays <= 7 ? "טרי: 2-7 ימים" : (ageDays <= 14 ? "סביר: 8-14 ימים" : "ישן: 15+ ימים"));
  const priority = (minYears === 0 && ageDays <= 7) ? "גבוהה" : (minYears >= 2 || ageDays > 21 ? "נמוכה" : "בינונית");
  const normLoc = allowGlobalRemote ? "Remote Israel" : normalizeIsraelLoc(locRaw, "Tel Aviv");
  const parsedSections = parseStructuredJobSections(raw.body || raw.raw_body || "", raw.lever_lists || null);
  const snippet = parsedSections.short_summary || `${title} at ${company} (${normLoc})`;

  return {
    canonical_key: raw.canonical_key || "",
    title,
    company,
    url,
    location: normLoc,
    work_mode: workMode,
    level,
    scope,
    domain,
    freshness,
    published_date: pubDate,
    required_skills: skills.slice(0, 7).join(", "),
    nice_to_have_skills: skills.slice(7, 12).join(", "),
    min_years_exp: minYears,
    source: raw.source,
    summary_he: snippet,
    role_overview: parsedSections.role_overview,
    requirements_must: parsedSections.requirements_must,
    requirements_nice: parsedSections.requirements_nice,
    priority,
  };
}

async function fetchJsonSafe(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { "User-Agent": "JobRadar-DirectHarvester/9.10" }, redirect: "follow", signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextSafe(url, timeoutMs = 8000, extraHeaders = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        ...extraHeaders,
      },
      redirect: "follow",
      signal: ctrl.signal,
    });
    if (!r.ok) return "";
    return await r.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

function cleanExternalUrl(rawUrl) {
  let s = decodeHtmlEntities(decodeHtmlEntities(String(rawUrl || "").trim()));
  try {
    const u = new URL(s);
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "trk"]) {
      u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return s;
  }
}

async function harvestSingleSource(src) {
  const out = [];
  if (src.type === "greenhouse") {
    const data = await fetchJsonSafe(`https://boards-api.greenhouse.io/v1/boards/${src.slug}/jobs?content=true`);
    for (const j of (data?.jobs || [])) {
      const ev = evaluateDirectJob({
        canonical_key: `gh_${src.slug}_${j.id}`,
        title: j.title,
        company: src.name,
        url: j.absolute_url,
        location: j.location?.name || "",
        body: j.content || "",
        published_date: j.updated_at || j.first_published || "",
        source: "Greenhouse",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "ashby") {
    const data = await fetchJsonSafe(`https://api.ashbyhq.com/posting-api/job-board/${src.slug}`);
    for (const j of (data?.jobs || [])) {
      const loc = [j.location, j.address?.postalAddress?.addressLocality, j.address?.postalAddress?.addressCountry].filter(Boolean).join(", ");
      const ev = evaluateDirectJob({
        canonical_key: `ashby_${src.slug}_${j.id}`,
        title: j.title,
        company: src.name,
        url: j.jobUrl || j.applyUrl,
        location: loc,
        body: j.descriptionHtml || j.descriptionPlain || "",
        published_date: j.publishedAt || "",
        source: "Ashby",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "lever") {
    const list = await fetchJsonSafe(`https://api.lever.co/v0/postings/${src.slug}?mode=json`);
    for (const j of (Array.isArray(list) ? list : [])) {
      const loc = [j.categories?.location, ...(j.categories?.allLocations || [])].filter(Boolean).join(", ");
      const body = [j.descriptionPlain || "", ...(j.lists || []).map((l) => `${l.text}: ${l.content}`)].join(" ");
      const ev = evaluateDirectJob({
        canonical_key: `lever_${src.slug}_${j.id}`,
        title: j.text,
        company: src.name,
        url: j.hostedUrl || j.applyUrl,
        location: loc,
        body,
        raw_body: j.descriptionPlain || "",
        lever_lists: j.lists || [],
        published_date: j.createdAt ? new Date(j.createdAt).toISOString() : "",
        source: "Lever",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "smartrecruiters") {
    const data = await fetchJsonSafe(`https://api.smartrecruiters.com/v1/companies/${src.slug}/postings?country=il&limit=100`);
    for (const j of (data?.content || [])) {
      const loc = [j.location?.city, j.location?.country || "Israel"].filter(Boolean).join(", ");
      const ev = evaluateDirectJob({
        canonical_key: `sr_${src.slug}_${j.id}`,
        title: j.name,
        company: src.name,
        url: `https://jobs.smartrecruiters.com/${src.slug}/${j.id}`,
        location: loc,
        experience_level_raw: j.experienceLevel?.label || "",
        body: `${j.department?.label || ""} ${j.experienceLevel?.label || ""} ${j.typeOfEmployment?.label || ""}`,
        published_date: j.releasedDate || "",
        source: "SmartRecruiters",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "rss_secrettelaviv") {
    const xml = await fetchTextSafe(src.url);
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    for (const it of items) {
      const getRawTag = (t) => {
        const m = it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, "i"));
        return m ? m[1] : "";
      };
      const getTag = (t) => stripHtmlBasic(getRawTag(t));
      const title = getTag("title");
      const link = getTag("link");
      const descRaw = getRawTag("description");
      const pubDate = getTag("pubDate");
      const comp = getTag("company_name") || "Tel Aviv Tech";
      const city = getTag("company_city") || "Tel Aviv, Israel";
      const ev = evaluateDirectJob({
        canonical_key: "",
        title,
        company: comp,
        url: link,
        location: `${city}, Israel`,
        body: descRaw,
        published_date: pubDate,
        source: "Secret Tel Aviv",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "remotive") {
    const data = await fetchJsonSafe(src.url);
    for (const j of (data?.jobs || [])) {
      const ev = evaluateDirectJob({
        canonical_key: `remotive_${j.id}`,
        title: j.title,
        company: j.company_name,
        url: j.url,
        location: j.candidate_required_location || "Worldwide",
        body: j.description || "",
        published_date: j.publication_date || "",
        source: "Remotive",
      }, true);
      if (ev) out.push(ev);
    }
  } else if (src.type === "drushim_il") {
    const seenIds = new Set();
    for (const qItem of (src.queries || [])) {
      const html = await fetchTextSafe(`https://www.drushim.co.il/jobs/cat${qItem.cat}/?experience=${qItem.exp}`, 9000);
      const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (m) {
        const nextData = safeJsonParse(m[1], null);
        const queries = nextData?.props?.pageProps?.dehydratedState?.queries || [];
        const srQ = queries.find((x) => Array.isArray(x?.queryKey) && x.queryKey[0] === "search-results");
        const jobs = srQ?.state?.data?.pages?.[0]?.jobs || [];
        for (const j of jobs) {
          if (!j || !j.id || seenIds.has(j.id)) continue;
          seenIds.add(j.id);
          const comp = String(j.companyName || "").trim();
          if (!comp || /חסוי|confidential/i.test(comp)) continue;
          const loc = [j.city, ...(Array.isArray(j.cities) ? j.cities : [])].filter(Boolean).join(", ") || "Israel";
          const jobUrl = j.jobUrl && /^https?:\/\//i.test(j.jobUrl) ? j.jobUrl : `https://www.drushim.co.il/job/${j.id}/`;
          const ev = evaluateDirectJob({
            canonical_key: `drushim_${j.id}`,
            title: j.title,
            company: comp,
            url: jobUrl,
            location: `${loc}, Israel`,
            experience_level_raw: String(j.experience || ""),
            body: `${j.description || ""} ${j.scope || ""} ${j.experience || ""}`,
            published_date: j.publishedAtIso || "",
            source: "Drushim IL",
          });
          if (ev) out.push(ev);
        }
      }
      // Space requests politely so Drushim SSR doesn't return empty burst payloads
      await new Promise((res) => setTimeout(res, 220));
    }
  } else if (src.type === "comeet_page") {
    const html = await fetchTextSafe(`https://www.comeet.com/jobs/${src.company}/${src.uid}`, 9000);
    const m = html.match(/COMPANY_POSITIONS_DATA\s*=\s*(\[[\s\S]*?\]);/);
    if (m) {
      const positions = safeJsonParse(m[1], []);
      for (const j of (Array.isArray(positions) ? positions : [])) {
        const locObj = j.location || {};
        const locName = [locObj.name, locObj.city, locObj.country].filter(Boolean).join(", ");
        if (locObj.country && String(locObj.country).toUpperCase() !== "IL" && !isIsraelLoc(locName)) continue;
        const jobUrl = j.url_comeet_hosted_page || j.url_active_page || j.url_recruit_hosted_page || "";
        const ev = evaluateDirectJob({
          canonical_key: `comeet_${src.company}_${j.uid}`,
          title: j.name,
          company: src.name || j.company_name || src.company,
          url: jobUrl,
          location: locName || "Israel",
          experience_level_raw: String(j.experience_level || ""),
          body: `${j.department || ""} ${j.experience_level || ""} ${j.employment_type || ""} ${j.workplace_type || ""}`,
          published_date: j.time_updated || "",
          source: "Comeet",
        });
        if (ev) out.push(ev);
      }
    }
  } else if (src.type === "amazon_il") {
    const data = await fetchJsonSafe("https://www.amazon.jobs/en/search.json?normalized_country_code%5B%5D=ISR&result_limit=50&sort=recent", 9000);
    for (const j of (data?.jobs || [])) {
      if (j.country_code && String(j.country_code).toUpperCase() !== "ISR") continue;
      const body = [j.description_short || "", j.basic_qualifications || "", j.preferred_qualifications || ""].join("\n");
      const ev = evaluateDirectJob({
        canonical_key: `amazon_${j.id_icims}`,
        title: j.title,
        company: "Amazon",
        url: j.job_path ? `https://www.amazon.jobs${j.job_path}` : "",
        location: `${j.city || "Tel Aviv"}, Israel`,
        body,
        published_date: j.posted_date || "",
        source: "Amazon Jobs",
      });
      if (ev) out.push(ev);
    }
  } else if (src.type === "telegram_public") {
    const tgJobs = await harvestTelegramChannel(src.handle);
    out.push(...tgJobs);
  }
  return out;
}

async function harvestTelegramChannel(handle) {
  const clean = String(handle || "").trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\/(?:s\/)?/i, "").split(/[/?#]/)[0];
  if (!clean || !/^[a-zA-Z0-9_]{4,64}$/.test(clean)) return [];
  const html = await fetchTextSafe(`https://t.me/s/${clean}`);
  if (!html || !html.includes("tgme_widget_message_text")) return [];
  const out = [];
  const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
  for (const blk of blocks) {
    const postM = blk.match(/data-post="([^"]+)"/);
    const dtM = blk.match(/datetime="([^"]+)"/);
    const txtM = blk.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    if (!postM || !txtM) continue;
    const pubDate = normalizeIsoDate(dtM ? dtM[1] : "");
    if (!pubDate || (Date.now() - Date.parse(pubDate)) > 30 * 86400000) continue;
    const rawHtml = txtM[1];
    const plain = stripHtmlBasic(rawHtml);
    if (plain.length < 25) continue;
    // Skip ads, boosts, donations, and channel promos
    if (/interested in advertising|reach \+?\d+ job seekers|share your support|buy me a coffee|boost\/|t\.me\/boost|subscribe to our channel|donation|פרסום בערוץ|תרומ/i.test(rawHtml)) continue;
    const urls = [...rawHtml.matchAll(/href="(https?:\/\/[^"]+)"/gi)]
      .map((m) => cleanExternalUrl(m[1]))
      .filter((u) => !/t\.me\/|telegram\.org|buymeacoffee|paypal|ko-fi|misrotech\.com|alljobs\.co\.il|goozali\.com|indeed\.com|glassdoor\.com/i.test(u));
    const bestExt = urls.find((u) => /greenhouse|comeet|ashby|lever|smartrecruiters|workable|workday|drushim|amazon\.jobs|linkedin\.com\/jobs/i.test(u)) || urls[0] || "";
    if (!bestExt) continue; // Only ingest posts with a real direct job link (skip referral-DM-only posts)

    let title = "";
    let company = "";
    let location = "Israel";
    const boldAtMatch = rawHtml.match(/<b>([\s\S]*?)<\/b>\s+at\s+([^<\n]+)/i);
    if (boldAtMatch) {
      title = stripHtmlBasic(boldAtMatch[1]).slice(0, 120);
      company = stripHtmlBasic(boldAtMatch[2]).slice(0, 80);
    } else {
      const plainAtMatch = plain.match(/^(.{4,95}?)\s+at\s+([A-Za-z0-9& .'\-]{2,60}?)(?:\s+Location:|\s*\n|\s*Press\b|$)/i);
      if (plainAtMatch) {
        title = plainAtMatch[1].trim();
        company = plainAtMatch[2].trim();
      } else {
        title = plain.split(/[.!?\n|]+/)[0].trim().slice(0, 110);
        company = inferPublisherName(bestExt, `Telegram @${clean}`);
      }
    }
    // Gate short Telegram posts (<220 chars, no JD body) to explicit junior/student/entry roles so Workers AI isn't burned on mid-level spam
    if (
      plain.length < 220 &&
      !/\b(student|intern|internship|junior|jr\.?|entry[- ]?level|graduate|new\s+grad|early[- ]?career|associate|tier\s*1|l1|help\s*desk|it\s+support|noc|soc\s+analyst)\b|סטודנט|ג['׳]?וניור|ללא\s*ני?סיון|בוגר|מתמחה|התחלתי|תמיכה\s+טכנית|הלפ\s*דסק/i.test(title)
    ) {
      continue;
    }
    const locMatch = plain.match(/Location:\s*([^\n|•]{2,60})/i);
    if (locMatch) location = locMatch[1].replace(/Press\s+here.*$/i, "").trim();

    const ev = evaluateDirectJob({
      canonical_key: `tg_${clean}_${postM[1].replace(/[^a-zA-Z0-9_]/g, "_")}`,
      title,
      company: company || `Telegram @${clean}`,
      url: bestExt,
      location: isIsraelLoc(location) ? location : `${location}, Israel`,
      body: plain,
      published_date: pubDate,
      source: `Telegram (@${clean})`,
    });
    if (ev) out.push(ev);
  }
  return out;
}

function parseDrushimHebrewJob(jobObj) {
  if (!jobObj || typeof jobObj !== "object") return null;
  const splitLines = (raw) => decodeHtmlEntities(String(raw || ""))
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split(/\s*[•·▪▸►]\s*|\r?\n+|(?<=[.!?])\s+(?=[א-תA-Za-z])/)
    .map((s) => s.replace(/^[\s\-*–—.]+/, "").replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 6 && !/פונה לנשים וגברים|מיועדת לנשים וגברים|לשון זכר|לשון נקבה/.test(s));

  const descLines = splitLines(jobObj.description);
  const reqLines = splitLines(jobObj.requirements);
  const overview = [];
  const must = [];
  const nice = [];

  for (const l of descLines) {
    if (overview.length >= 4) break;
    const t = l.length > 180 ? l.slice(0, 177).trim() + "…" : l;
    if (!overview.some((x) => x.slice(0, 32) === t.slice(0, 32))) overview.push(t);
  }
  for (const l of reqLines) {
    const t = l.length > 180 ? l.slice(0, 177).trim() + "…" : l;
    if (/יתרון|רצוי|בונוס|עדיפות/.test(l) && !/חובה/.test(l)) {
      if (nice.length < 4) nice.push(t);
    } else if (must.length < 6) {
      must.push(t);
    }
  }

  const expStr = String(jobObj.experience || "").trim();
  const scopeStr = String(jobObj.scope || "").trim();
  const titleStr = String(jobObj.title || "").trim();
  const companyStr = String(jobObj.companyName || jobObj.company || "").trim();
  const cityStr = String(jobObj.city || (Array.isArray(jobObj.cities) ? jobObj.cities.filter(Boolean).join(", ") : "") || "").trim();

  const hasExpInMust = must.some((m) => /ניסיון|שנות|שנה|סטודנט|ללא/.test(m));
  if (expStr && !hasExpInMust) {
    must.unshift(`ניסיון: ${expStr}`);
  }
  if (scopeStr && /חלקית|סטודנט|משמרות/.test(scopeStr) && !must.some((m) => /היקף|משמרות|חלקית/.test(m)) && must.length < 6) {
    must.push(`היקף: ${scopeStr}`);
  }

  // Fallback for 0-neuron completeness when Drushim leaves requirements or description empty
  if (must.join(" | ").length < 30) {
    const reqHintRe = /ניסיון|תואר|שליטה|ידע|אנגלית|בוגר|סטודנט|דרישות|יכולת|היכרות|השכלה|תעודה|הנדסאי|רישיון|משרה|ימים/;
    for (const l of descLines) {
      if (must.length >= 6) break;
      if (!reqHintRe.test(l)) continue;
      const t = l.length > 180 ? l.slice(0, 177).trim() + "…" : l;
      if (!must.some((x) => x.slice(0, 32) === t.slice(0, 32))) must.push(t);
    }
    if (must.join(" | ").length < 30) {
      if (expStr && !must.some((m) => m.includes(expStr))) must.push(`ניסיון: ${expStr}`);
      if (scopeStr && !must.some((m) => m.includes(scopeStr))) must.push(`היקף משרה: ${scopeStr}`);
      if (cityStr && !must.some((m) => m.includes(cityStr))) must.push(`מיקום: ${cityStr}`);
    }
  }

  if (overview.join(" | ").length < 18 && (reqLines.length > 0 || titleStr)) {
    const baseOv = titleStr
      ? `תפקיד ${titleStr}${companyStr ? ` בחברת ${companyStr}` : ""}${cityStr ? ` (${cityStr})` : ""}`
      : "";
    if (baseOv) overview.unshift(baseOv);
    if (overview.join(" | ").length < 18 && reqLines[0]) {
      const r0 = reqLines[0].length > 180 ? reqLines[0].slice(0, 177).trim() + "…" : reqLines[0];
      overview.push(r0);
    }
  }

  const fallbackSum = titleStr ? `${titleStr}${companyStr ? ` — ${companyStr}` : ""}` : "";
  const shortSum = overview[0]
    ? (overview[0].length > 130 ? overview[0].slice(0, 127).trim() + "…" : overview[0])
    : (fallbackSum.length > 130 ? fallbackSum.slice(0, 127).trim() + "…" : fallbackSum);
  const fullText = `${jobObj.description || ""}\n${jobObj.requirements || ""}\n${expStr}`;
  const reqSkills = extractTechSkills(reqLines.filter((l) => !/יתרון/.test(l)).join(" ") || jobObj.description || "");
  const niceSkills = extractTechSkills(reqLines.filter((l) => /יתרון/.test(l)).join(" ")).filter((sk) => !reqSkills.includes(sk));

  return {
    fullText,
    experience: expStr,
    summary_he: shortSum,
    role_overview: overview.slice(0, 4).join(" | "),
    requirements_must: must.slice(0, 6).join(" | "),
    requirements_nice: nice.slice(0, 4).join(" | "),
    required_skills: reqSkills.slice(0, 8).join(", "),
    nice_to_have_skills: niceSkills.slice(0, 5).join(", "),
  };
}

async function fetchLiveJobDetail(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    // 1. Drushim IL detail page (__NEXT_DATA__ -> props.pageProps.job)
    const dm = url.match(/drushim\.co\.il\/job\/(\d+)/i);
    if (dm) {
      const html = await fetchTextSafe(`https://www.drushim.co.il/job/${dm[1]}/`, 9000);
      const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (m) {
        const d = safeJsonParse(m[1], null);
        const j = d?.props?.pageProps?.job;
        if (j && (j.description || j.requirements)) {
          const parsed = parseDrushimHebrewJob(j);
          return {
            sourceType: "drushim",
            fullText: parsed.fullText,
            experience: parsed.experience,
            overview: parsed.role_overview,
            must: parsed.requirements_must,
            nice: parsed.requirements_nice,
            drushimParsed: parsed,
          };
        }
      }
      return null;
    }

    // 2. SmartRecruiters JSON API
    const srm = url.match(/smartrecruiters\.com\/([^/]+)\/(\d+)/i);
    if (srm) {
      const data = await fetchJsonSafe(`https://api.smartrecruiters.com/v1/companies/${srm[1]}/postings/${srm[2]}`, 9000);
      const secs = data?.jobAd?.sections;
      if (secs) {
        const desc = secs.jobDescription?.text || "";
        const qual = secs.qualifications?.text || "";
        const addl = secs.additionalInformation?.text || "";
        const combined = `<h3>About the role</h3>${desc}<h3>Requirements</h3>${qual}<h3>Additional Information</h3>${addl}`;
        const parsed = parseStructuredJobSections(combined);
        return {
          sourceType: "smartrecruiters",
          fullText: stripHtmlBasic(combined),
          experience: data?.experienceLevel?.label || "",
          overview: parsed.role_overview,
          must: parsed.requirements_must,
          nice: parsed.requirements_nice,
        };
      }
      return null;
    }

    // 3. Comeet detail page — parse ONLY the single target position (POSITION_DATA), NEVER all company jobs!
    if (/comeet\.co(?:m)?\/jobs\//i.test(url)) {
      const html = await fetchTextSafe(url, 9000);
      if (html) {
        let posObj = null;
        const pdMatch = html.match(/POSITION_DATA\s*=\s*(\{[\s\S]*?\});\s*\r?\n\s*(?:CANDIDATE_DATA|QUESTIONNAIRES_DATA|USER_DATA)/)
          || html.match(/POSITION_DATA\s*=\s*(\{[^\n]+\});/);
        if (pdMatch) {
          posObj = safeJsonParse(pdMatch[1], null);
        }
        if (!posObj) {
          const uid = url.split("?")[0].split("/").filter(Boolean).pop() || "";
          const cpdMatch = html.match(/COMPANY_POSITIONS_DATA\s*=\s*(\[[\s\S]*?\]);\s*\r?\n\s*POSITION_DATA/);
          if (cpdMatch && uid) {
            const arr = safeJsonParse(cpdMatch[1], []);
            if (Array.isArray(arr)) {
              posObj = arr.find((p) => String(p?.uid || "").toLowerCase() === uid.toLowerCase()) || null;
            }
          }
        }
        if (!posObj) {
          if (/POSITION_DATA\s*=\s*null\s*;/.test(html)) {
            return { sourceType: "comeet", closed: true, fullText: "", experience: "", overview: "", must: "", nice: "" };
          }
          return null;
        }
        const details = posObj?.custom_fields?.details || posObj?.details || [];
        const chunks = [];
        if (Array.isArray(details)) {
          for (const item of details) {
            const name = String(item?.name || "").trim();
            const val = String(item?.value || "").trim();
            if (name && val) chunks.push(`<h3>${name}</h3>${val}`);
          }
        }
        if (chunks.length) {
          const combined = chunks.join("\n");
          const parsed = parseStructuredJobSections(combined);
          return {
            sourceType: "comeet",
            fullText: stripHtmlBasic(combined),
            experience: String(posObj?.experience_level || "").trim(),
            overview: parsed.role_overview,
            must: parsed.requirements_must,
            nice: parsed.requirements_nice,
          };
        }
      }
      return null;
    }

    // 4. Secret Tel Aviv detail page HTML
    if (/jobs\.secrettelaviv\.com\/job\//i.test(url)) {
      const html = await fetchTextSafe(url, 9000);
      if (html) {
        const bodyMatch = html.match(/<div[^>]*class="[^"]*(?:wpjb-job-content|wpjb-text-box|job-description|entry-content)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<div[^>]*class="[^"]*wpjb-(?:apply|company|meta)|<\/article>)/i)
          || html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
        const content = bodyMatch ? bodyMatch[1] : html.replace(/<(header|nav|footer|script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ");
        const parsed = parseStructuredJobSections(content);
        return {
          sourceType: "secrettelaviv",
          fullText: stripHtmlBasic(content),
          experience: "",
          overview: parsed.role_overview,
          must: parsed.requirements_must,
          nice: parsed.requirements_nice,
        };
      }
      return null;
    }

    // 5. Greenhouse / Lever / Ashby single posting fallback (when fields are thin)
    const ghm = url.match(/greenhouse\.io\/([^/]+)\/jobs\/(\d+)/i);
    if (ghm) {
      const data = await fetchJsonSafe(`https://boards-api.greenhouse.io/v1/boards/${ghm[1]}/jobs/${ghm[2]}`, 9000);
      if (data?.content) {
        const parsed = parseStructuredJobSections(data.content);
        return { sourceType: "greenhouse", fullText: stripHtmlBasic(data.content), experience: "", overview: parsed.role_overview, must: parsed.requirements_must, nice: parsed.requirements_nice };
      }
    }
    const lvm = url.match(/jobs\.lever\.co\/([^/]+)\/([a-f0-9-]{20,})/i);
    if (lvm) {
      const data = await fetchJsonSafe(`https://api.lever.co/v0/postings/${lvm[1]}/${lvm[2]}`, 9000);
      if (data) {
        const parsed = parseStructuredJobSections(data.descriptionPlain || "", data.lists || []);
        const rawText = [data.descriptionPlain || "", ...(data.lists || []).map((l) => `${l.text}: ${l.content}`)].join(" ");
        return { sourceType: "lever", fullText: stripHtmlBasic(rawText), experience: "", overview: parsed.role_overview, must: parsed.requirements_must, nice: parsed.requirements_nice };
      }
    }
  } catch {
    return null;
  }
  return null;
}

// Free Cloudflare Workers AI plain-Hebrew job distiller (10,000 free Neurons/day — 8B-first + 4006 circuit-breaker!)
async function enrichJobsToPlainHebrewWithWorkersAI(env, maxJobs = 4, opts = {}) {
  const now = new Date().toISOString();
  const todayUtc = now.slice(0, 10);
  if (!env.AI || typeof env.AI.run !== "function") {
    return { ok: false, skipped: true, reason: "AI binding missing" };
  }
  // Daily UTC circuit-breaker: if Cloudflare returned 4006 today, skip paid/neuron AI calls until 00:00 UTC reset
  // while STILL allowing 0-neuron deterministic Drushim IL parsing & closed-job pruning!
  let aiQuotaPausedToday = false;
  if (!opts.forceSafetyNet) {
    try {
      const qRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = ?").bind("ai_quota_exhausted_utc_day").first();
      if (qRow?.v === todayUtc) aiQuotaPausedToday = true;
    } catch {}
  }
  const ENRICH_COLS = "id, title, company, url, domain, location, work_mode, level, scope, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, required_skills, nice_to_have_skills, publish_status";
  const cap = Math.max(1, Math.min(8, maxJobs));

  // Load 24h fail-backoff map from kv_meta so stuck jobs don't hammer Workers AI 96x/day
  let failMap = {};
  const nowMs = Date.now();
  try {
    const fmRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = ?").bind("enrich_fail_map_v1").first();
    const rawMap = safeJsonParse(fmRow?.v || "{}", {});
    for (const [jid, rec] of Object.entries(rawMap || {})) {
      if (rec && (nowMs - Number(rec.last || 0)) < 24 * 3600 * 1000) failMap[jid] = rec;
    }
  } catch {}
  let failMapDirty = false;

  // Primary indexed fetch (uses idx_jobs_publish_status — 0 SCAN, 0 TEMP B-TREE)
  const pendingRes = await env.DB.prepare(
    `SELECT ${ENRICH_COLS} FROM jobs WHERE publish_status = 'pending_enrich' ORDER BY updated_at DESC LIMIT 30`
  ).all();
  let candidates = (pendingRes.results || [])
    .filter((j) => {
      if (aiQuotaPausedToday && !/drushim\.co\.il/i.test(String(j.url || ""))) return false;
      return opts.forceSafetyNet || !failMap[j.id] || Number(failMap[j.id].count || 0) < 3;
    })
    .slice(0, cap);

  // Hourly indexed safety-net check on recently published rows (at most once/hour, only when AI quota active)
  if (!aiQuotaPausedToday && !candidates.length && (opts.forceSafetyNet || new Date().getUTCMinutes() < 15)) {
    const pubRes = await env.DB.prepare(
      `SELECT ${ENRICH_COLS} FROM jobs WHERE publish_status = 'published' ORDER BY updated_at DESC LIMIT 40`
    ).all();
    candidates = (pubRes.results || [])
      .filter((j) => !isCompleteHebrewJob(j) && (opts.forceSafetyNet || !failMap[j.id] || Number(failMap[j.id].count || 0) < 3))
      .slice(0, cap);
  }

  if (!candidates.length) {
    return {
      ok: true,
      skipped: aiQuotaPausedToday,
      reason: aiQuotaPausedToday ? "daily_neuron_quota_exhausted" : "",
      enriched: 0,
      purged: 0,
      remaining_check: 0,
      ran_at: now,
    };
  }

  let enriched = 0;
  let purged = 0;
  let errors = 0;
  let firstErr = "";
  let quotaExhausted = false;
  for (const job of candidates) {
    if (quotaExhausted) break;
    let rawOv = String(job.role_overview || "").trim();
    let rawMust = String(job.requirements_must || "").trim();
    let rawNice = String(job.requirements_nice || "").trim();
    let rawBody = "";

    if (rawOv.length < 60 || rawMust.length < 60) {
      const detail = await fetchLiveJobDetail(job.url);
      if (detail) {
        if (detail.closed) {
          await env.DB.prepare("UPDATE jobs SET publish_status = 'rejected', updated_at = ? WHERE id = ?").bind(now, job.id).run();
          purged++;
          continue;
        }
        rawBody = detail.fullText || "";
        const disq = detectDisqualifyingSeniorityOrYoe({
          title: job.title,
          company: job.company,
          body: rawBody,
          experience_level_raw: detail.experience || "",
        });
        const isExplicitEntryTitle = /\b(student|intern|internship|junior|jr\.?|entry[- ]?level|graduate|new grad)\b|סטודנט|ג'?וניור|ללא\s*ניסיון/i.test(job.title);
        const isHardNonAmbiguousDisq = /^(title:|talent_pool|nontech_body:)/.test(disq);
        if (disq && (!isExplicitEntryTitle || isHardNonAmbiguousDisq)) {
          // Tombstone unambiguous senior/non-tech traps; let Workers AI judge borderline Junior/Student roles fairly!
          await env.DB.prepare("UPDATE jobs SET publish_status = 'rejected', updated_at = ? WHERE id = ?").bind(now, job.id).run();
          purged++;
          continue;
        }
        if (detail.drushimParsed && isCompleteHebrewJob(detail.drushimParsed)) {
          const dp = detail.drushimParsed;
          await env.DB.prepare(
            "UPDATE jobs SET summary_he = ?, role_overview = ?, requirements_must = ?, requirements_nice = ?, required_skills = COALESCE(NULLIF(?, ''), required_skills), nice_to_have_skills = COALESCE(NULLIF(?, ''), nice_to_have_skills), publish_status = 'published', updated_at = ? WHERE id = ?"
          ).bind(
            dp.summary_he || job.summary_he || "",
            dp.role_overview,
            dp.requirements_must,
            dp.requirements_nice || job.requirements_nice || "",
            dp.required_skills,
            dp.nice_to_have_skills,
            now,
            job.id
          ).run();
          enriched++;
          continue;
        }
        if (detail.overview && detail.overview.length > rawOv.length) rawOv = detail.overview;
        if (detail.must && detail.must.length > rawMust.length) rawMust = detail.must;
        if (detail.nice && detail.nice.length > rawNice.length) rawNice = detail.nice;
      }
    }

    if (aiQuotaPausedToday) continue;

    const prompt = `אתה עורך משרות הייטק ישראלי בעל שיקול דעת חי. תרגם וסכם את פרטי המשרה הבאה לעברית פשוטה, ישירה וברורה ("תכל'ס ודוגרי", בלי שפה שיווקית ובלי חפירות).
השאר שמות טכנולוגיות באנגלית (כגון Python, SQL, Linux, Docker, AWS, React, QA, SOC).
אל תמציא דרישות או ממוצע ציונים אם לא הופיעו במקור!
עקרון שיקול דעת חי (איזון חכם — בלי סינון אלגוריתמי טיפש!):
- אל תפסול משרת ג'וניור/סטודנט בגלל טווח "1-3 שנים" / "1-3 years" (מינימום שנה — שמור וציין זאת בבירור).
- אל תפסול אם "3+ years" מופיע רק ב"יתרון / Nice to have" או בתיאור ותק החברה.
- אל תפסול תואר כמו "מנהל/ת רשת / רשתות / סיסטם / מערכות מידע / IT ג'וניור".
- החזר verdict = "reject" אך ורק אם לפי הכוונה האמיתית של המודעה נדרשות 3+ שנות ניסיון חובה, או שהתפקיד בכיר/ניהולי/לא-טכנולוגי/לא בישראל.
- **חוק ברזל להפרדת הנדסה שאינה מדמ"ח (חובה!)**:
  - משרות הנדסת חשמל / אלקטרוניקה / חומרה / VLSI / FPGA / ASIC / PCB / RF / Analog / SI-PI / מעבדת חומרה → סווג אך ורק כ-"Hardware, Electrical & Chips" (לעולם לא Software Student / General SWE!).
  - משרות הנדסה רפואית / ביו-רפואה / מכשור רפואי / קליני / V&V רפואי → סווג אך ורק כ-"Biomedical & MedTech Engineering".
  - משרות הנדסת מכונות / תעשייה וניהול / אופטיקה / אלקטרואופטיקה / כיולים / מערכות מוטסות / אינטגרציה לייצור → סווג אך ורק כ-"Mechanical, Industrial & Optics Engineering".
  - משרת פיתוח תוכנה טהורה (Software/Backend/Frontend/Android/Embedded SW) בחברת MedTech או שבבים תישאר בתחום התוכנה המתאים (לפי מהות התפקיד, לא לפי תעשיית החברה).
החזר JSON תקני בלבד עם המפתחות הבאים:
- verdict: "keep" או "reject"
- reject_reason: מחרוזת קצרה אם verdict הוא "reject", אחרת ""
- domain: אחד בדיוק מ-24 התחומים הרשמיים (${CANONICAL_DOMAINS.join(" | ")})
- summary_he: משפט אחד חד בעברית (עד 130 תווים) מה התפקיד
- role_overview: מערך של 2-3 נקודות קצרות בעברית מה עושים בפועל
- requirements_must: מערך של 3-6 נקודות קצרות בעברית המכסות במפורש: (1) שנות ניסיון ("ללא ניסיון / סטודנט" או "עד שנה" או "1-2 שנים" או "1-3 שנים"), (2) תואר/לימודים/יתרת סמסטרים + ממוצע ציונים (GPA) אם צוין, (3) טכנולוגיות חובה, (4) דרישות קריטיות נוספות (ימים בשבוע/היקף/משמרות/אנגלית/סיווג אם צוינו)
- requirements_nice: מערך של 0-3 יתרונות קצרים בעברית
- required_skills: מערך של עד 8 מילות מפתח טכנולוגיות חובה באנגלית
- nice_to_have_skills: מערך של עד 6 מילות מפתח יתרון באנגלית
- min_years_exp: מספר שלם 0, 1 או 2`;

    const promptWithJob = `${prompt}

כותרת: ${job.title}
חברה: ${job.company}
תחום: ${job.domain}
מיקום: ${job.location} (${job.work_mode || ""}) | רמה: ${job.level || ""} | היקף: ${job.scope || ""}
תיאור קיים: ${String(job.summary_he || "").slice(0, 300)}
מה עושים (מקור): ${rawOv.slice(0, 650)}
דרישות חובה (מקור): ${rawMust.slice(0, 850)}
יתרון (מקור): ${rawNice.slice(0, 400)}
קטע מגוף המודעה: ${rawBody.slice(0, 700)}
מיומנויות קיימות: ${String(job.required_skills || "").slice(0, 250)} | ${String(job.nice_to_have_skills || "").slice(0, 150)}`;

    let parsed = null;
    // Neuron-efficient 8B-first ladder (~10x fewer neurons than 70B -> ~80-100+ jobs/day within 10k free daily neurons)
    const models = [
      "@cf/meta/llama-3.1-8b-instruct-fast",
      "@cf/meta/llama-3.1-8b-instruct",
      "@cf/meta/llama-3.2-3b-instruct",
    ];
    for (const model of models) {
      try {
        const res = await env.AI.run(model, {
          messages: [
            { role: "system", content: "Return strictly valid JSON only with the requested keys. Write concise, plain Israeli Hebrew for junior tech candidates." },
            { role: "user", content: promptWithJob },
          ],
          max_tokens: 900,
          temperature: 0.15,
          response_format: { type: "json_object" },
        });
        if (res && typeof res.response === "object" && res.response !== null && !Array.isArray(res.response)) {
          const obj = res.response;
          const isRej = String(obj.verdict || "").toLowerCase().trim() === "reject";
          const hasHeOut = hasHebrew(obj.summary_he) || hasHebrew(JSON.stringify(obj.requirements_must || "")) || hasHebrew(JSON.stringify(obj.role_overview || ""));
          if (isRej || hasHeOut) {
            parsed = obj;
            break;
          }
          if (!firstErr) firstErr = `${model}: JSON lacked Hebrew text`;
          continue;
        }
        const rawText = typeof res?.response === "string"
          ? res.response
          : (res?.choices?.[0]?.message?.content || res?.result?.response || (typeof res === "string" ? res : ""));
        const stripped = String(rawText || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const jsonMatch = stripped.match(/\{[\s\S]*\}/);
        const maybe = jsonMatch ? safeJsonParse(jsonMatch[0], null) : null;
        if (maybe && typeof maybe === "object") {
          const isRej = String(maybe.verdict || "").toLowerCase().trim() === "reject";
          const hasHeOut = hasHebrew(maybe.summary_he) || hasHebrew(JSON.stringify(maybe.requirements_must || "")) || hasHebrew(JSON.stringify(maybe.role_overview || ""));
          if (isRej || hasHeOut) {
            parsed = maybe;
            break;
          }
          if (!firstErr) firstErr = `${model}: JSON lacked Hebrew text`;
          continue;
        }
        if (!firstErr) firstErr = `${model}: non-JSON (${stripped.slice(0, 100)})`;
      } catch (e) {
        const em = String(e?.message || e);
        if (!firstErr) firstErr = `${model}: ${em.slice(0, 140)}`;
        if (/4006|daily free allocation|neurons|quota/i.test(em)) {
          quotaExhausted = true;
          try {
            await env.DB.prepare(
              "INSERT INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
            ).bind("ai_quota_exhausted_utc_day", todayUtc, now).run();
          } catch {}
          break;
        }
      }
    }

    if (quotaExhausted) {
      // Do NOT poison failMap on daily quota exhaustion — stop cleanly until UTC midnight reset
      break;
    }

    if (!parsed || typeof parsed !== "object") {
      errors++;
      failMap[job.id] = { count: Number(failMap[job.id]?.count || 0) + 1, last: nowMs };
      failMapDirty = true;
      continue;
    }

    if (String(parsed.verdict || "keep").toLowerCase().trim() === "reject") {
      await env.DB.prepare("UPDATE jobs SET publish_status = 'rejected', updated_at = ? WHERE id = ?").bind(now, job.id).run();
      purged++;
      continue;
    }

    const cleanArr = (arr, limit) => (Array.isArray(arr) ? arr : (typeof arr === "string" ? arr.split(/\s*\|\s*|\r?\n/) : []))
      .map((x) => String(x || "").replace(/\|/g, "/").replace(/\s+/g, " ").trim())
      .filter((x) => x.length >= 3 && x.length <= 220)
      .slice(0, limit);

    const newSum = String(parsed.summary_he || "").replace(/\s+/g, " ").trim().slice(0, 220);
    const newOv = cleanArr(parsed.role_overview, 4).join(" | ");
    const newMust = cleanArr(parsed.requirements_must, 6).join(" | ");
    const newNice = cleanArr(parsed.requirements_nice, 4).join(" | ");
    const newReqSk = cleanArr(parsed.required_skills, 8).join(", ");
    const newNiceSk = cleanArr(parsed.nice_to_have_skills, 6).join(", ");
    const newMinYrs = Math.max(0, Math.min(2, parseInt(parsed.min_years_exp ?? job.min_years_exp ?? 0, 10) || 0));

    if (!hasHebrew(newSum) && !hasHebrew(newMust) && !hasHebrew(newOv)) {
      if (!firstErr) firstErr = "parsed JSON lacked Hebrew text";
      errors++;
      failMap[job.id] = { count: Number(failMap[job.id]?.count || 0) + 1, last: nowMs };
      failMapDirty = true;
      continue;
    }

    const finalSum = hasHebrew(newSum) ? newSum : (job.summary_he || "");
    const finalOv = hasHebrew(newOv) ? newOv : (job.role_overview || "");
    const finalMust = hasHebrew(newMust) ? newMust : (job.requirements_must || "");
    const finalNice = hasHebrew(newNice) ? newNice : (job.requirements_nice || "");
    const finalReqSk = newReqSk || job.required_skills || "";
    const finalNiceSk = newNiceSk || job.nice_to_have_skills || "";
    const finalCompany = normalizeCanonicalCompanyName(job.company || "");
    const finalDomain = normalizeCanonicalDomain(parsed.domain || job.domain || "", job.title, `${finalSum} ${finalMust}`, finalCompany);

    const nextPubStatus = isCompleteHebrewJob({ summary_he: finalSum, role_overview: finalOv, requirements_must: finalMust })
      ? "published"
      : "pending_enrich";

    await env.DB.prepare(
      "UPDATE jobs SET company = ?, domain = ?, summary_he = ?, role_overview = ?, requirements_must = ?, requirements_nice = ?, required_skills = ?, nice_to_have_skills = ?, min_years_exp = ?, publish_status = ?, updated_at = ? WHERE id = ?"
    ).bind(finalCompany, finalDomain, finalSum, finalOv, finalMust, finalNice, finalReqSk, finalNiceSk, newMinYrs, nextPubStatus, now, job.id).run();
    if (failMap[job.id]) { delete failMap[job.id]; failMapDirty = true; }
    enriched++;
  }

  if (failMapDirty) {
    try {
      await env.DB.prepare(
        "INSERT INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
      ).bind("enrich_fail_map_v1", JSON.stringify(failMap), now).run();
    } catch {}
  }

  const errNote = quotaExhausted
    ? `quota_paused_until_utc_midnight | ${firstErr.slice(0, 180)}`
    : (errors ? `${errors} fails${firstErr ? ` | ${firstErr.slice(0, 220)}` : ""}` : (purged ? `purged ${purged} >=3 YOE` : ""));
  await env.DB.prepare(
    "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind("Workers AI Hebrew Enrich", candidates.length, enriched, purged, (errors > 0 && enriched === 0 && purged === 0 && !quotaExhausted) ? "error" : "ok", errNote, now).run();

  return { ok: true, candidates: candidates.length, enriched, purged, errors, quota_exhausted: quotaExhausted, first_error: firstErr || "", ran_at: now };
}

async function harvestDirectSources(env, batchIdx = 0) {
  const now = new Date().toISOString();
  const idx = ((parseInt(batchIdx, 10) || 0) % DIRECT_HARVEST_BATCHES.length + DIRECT_HARVEST_BATCHES.length) % DIRECT_HARVEST_BATCHES.length;
  const sources = DIRECT_HARVEST_BATCHES[idx];
  try {
    const tasks = sources.map((s) => harvestSingleSource(s).catch(() => []));
    // Optional public Telegram channels (configured via env.TELEGRAM_CHANNELS, comma-separated handles)
    if (idx === 1 && env.TELEGRAM_CHANNELS) {
      const handles = String(env.TELEGRAM_CHANNELS).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6);
      for (const h of handles) tasks.push(harvestTelegramChannel(h).catch(() => []));
    }
    const results = await Promise.all(tasks);
    const allJobs = results.flat();
    const stats = allJobs.length ? await upsertJobsBatch(env, allJobs, "Direct ATS Harvester") : { fetched: 0, inserted: 0, merged: 0, rejected: 0 };
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, ?, 'ok', '', ?)"
    ).bind(`Direct ATS Batch ${idx}`, stats.fetched, stats.inserted, stats.merged, now).run();
    return { ok: true, batch: idx, sources_polled: sources.length, ...stats, ran_at: now };
  } catch (err) {
    const msg = String(err.message || err);
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, 0, 0, 0, 'error', ?, ?)"
    ).bind(`Direct ATS Batch ${idx}`, msg.slice(0, 300), now).run();
    return { ok: false, batch: idx, error: msg };
  }
}

export async function pruneStaleSheetJobs(
  env,
  activeSheetKeys,
  activeSheetUrls = new Set()
) {
  // Safety circuit-breaker: refuse to prune if Sheet CSV looks abnormally small
  if (!activeSheetKeys || activeSheetKeys.size < 100) {
    console.warn(
      `[D1-Prune] Skipped pruning: activeSheetKeys.size=${activeSheetKeys?.size ?? 0} (< 100 safety threshold)`
    );
    return { pruned: 0, closedMarked: 0, removedFromSheet: 0, skipped: true };
  }

  const safeUrls = activeSheetUrls instanceof Set ? activeSheetUrls : new Set();
  const normActiveKeys = new Set();
  for (const k of activeSheetKeys) {
    const nk = String(k || "").trim().toLowerCase();
    if (nk) {
      normActiveKeys.add(nk);
      if (nk.length > 64) normActiveKeys.add(nk.slice(0, 64));
    }
  }
  const normActiveUrls = new Set();
  for (const u of safeUrls) {
    const rawU = String(u || "").trim();
    if (rawU) {
      normActiveUrls.add(rawU);
      normActiveUrls.add(normalizeUrl(rawU));
    }
  }

  // 1. Immediately unpublish any row explicitly marked closed in D1
  const closedRes = await env.DB.prepare(
    `UPDATE jobs
     SET publish_status = 'archived',
         updated_at = CURRENT_TIMESTAMP
     WHERE publish_status = 'published'
       AND (freshness LIKE '%נסגרה%' OR freshness LIKE '%הוסרה%' OR freshness LIKE '%Closed%')`
  ).run();

  // 2. Fetch currently published rows in D1
  const { results: d1Rows } = await env.DB.prepare(
    `SELECT id, canonical_key, canonical_url, url, source_urls_json, sources_json
     FROM jobs
     WHERE publish_status = 'published'`
  ).all();

  const toArchiveIds = [];
  for (const row of d1Rows || []) {
    const key = String(row.canonical_key || "").trim().toLowerCase();
    const rawUrl = String(row.url || row.apply_url || "").trim();
    const canonUrl = String(row.canonical_url || "").trim().toLowerCase();
    const parsedSources = safeJsonParse(row.sources_json, []);
    const sources = Array.isArray(parsedSources) ? parsedSources : [];
    const isSheetManaged =
      sources.includes("Gemini Sheet") ||
      sources.includes("Gemini AI Scan");

    if (isSheetManaged) {
      let stillInSheet =
        (key && normActiveKeys.has(key)) ||
        (rawUrl && (normActiveUrls.has(rawUrl) || normActiveUrls.has(normalizeUrl(rawUrl)))) ||
        (canonUrl && normActiveUrls.has(canonUrl));

      if (!stillInSheet && row.source_urls_json) {
        const surls = safeJsonParse(row.source_urls_json, {});
        for (const u of Object.values(surls || {})) {
          const su = String(u || "").trim();
          if (su && (normActiveUrls.has(su) || normActiveUrls.has(normalizeUrl(su)))) {
            stillInSheet = true;
            break;
          }
        }
      }

      if (!stillInSheet) {
        toArchiveIds.push(row.id);
      }
    }
  }

  // 3. Batch-archive missing rows in chunks of 50 (safe for D1 parameter limits)
  let archivedCount = 0;
  for (let i = 0; i < toArchiveIds.length; i += 50) {
    const chunk = toArchiveIds.slice(i, i + 50);
    const placeholders = chunk.map(() => "?").join(",");
    const res = await env.DB.prepare(
      `UPDATE jobs
       SET publish_status = 'archived',
           updated_at = CURRENT_TIMESTAMP
       WHERE id IN (${placeholders})`
    )
      .bind(...chunk)
      .run();
    archivedCount += res.meta?.changes || 0;
  }

  const closedMarked = closedRes.meta?.changes || 0;
  const result = {
    pruned: closedMarked + archivedCount,
    closedMarked,
    removedFromSheet: archivedCount,
    skipped: false,
  };
  console.log(
    `[D1-Prune] Completed: closedMarked=${closedMarked}, removedFromSheet=${archivedCount}, pruned=${result.pruned}`
  );
  return result;
}

async function syncFromGeminiSheet(env, opts = {}) {
  const csvUrl = env.GEMINI_SHEET_CSV_URL;
  const now = new Date().toISOString();
  if (!csvUrl) return { ok: false, error: "GEMINI_SHEET_CSV_URL not configured" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const resp = await fetch(csvUrl, { headers: { "User-Agent": "JobRadar-CloudflareWorker/15.0" }, redirect: "follow", signal: ctrl.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching Gemini Sheet CSV`);
    const text = await resp.text();
    if (new TextEncoder().encode(text).byteLength > MAX_CSV_BYTES) throw new Error("Sheet CSV exceeded 5 MB limit");
    if (text.trim().startsWith("<!DOCTYPE") || text.trim().startsWith("<html")) {
      throw new Error("הגיליון עדיין לא משותף כ-'כל מי שיש לו קישור (צפייה)'");
    }

    // SHA-256 Hash Guard via kv_meta (fail-open if kv_meta not migrated yet)
    const csvSha256 = await sha256Hex(text);
    if (opts?.force !== true) {
      let prevSha = "";
      try {
        const metaRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = ?").bind("gemini_sheet_csv_sha256_v15").first();
        prevSha = metaRow?.v || "";
      } catch {}
      if (prevSha && prevSha === csvSha256) {
        return { ok: true, skipped: true, reason: "sheet_unchanged", sha256: csvSha256, fetched: 0, inserted: 0, merged: 0, rejected: 0, unchanged: 0, prune: { pruned: 0, closedMarked: 0, removedFromSheet: 0, skipped: true }, ran_at: now };
      }
    }

    const rows = parseCsvRfc4180(text);
    const activeSheetKeys = new Set();
    const activeSheetUrls = new Set();
    for (const raw of rows) {
      const title = stripHtmlBasic(raw.title || "").trim();
      const company = stripHtmlBasic(raw.company || "").trim();
      const url = (raw.url || raw.job_url || "").trim();
      const isClosedRow = /נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(raw.freshness || ""));
      if (!title || !company || !url || !/^https?:\/\//i.test(url) || isClosedRow) continue;
      const cKey = await computeCanonicalKey({ ...raw, title, company });
      activeSheetKeys.add(cKey);
      if (raw.canonical_key && raw.canonical_key.trim()) {
        activeSheetKeys.add(raw.canonical_key.trim().toLowerCase());
      }
      activeSheetUrls.add(url);
      activeSheetUrls.add(normalizeUrl(url));
    }

    const stats = await upsertJobsBatch(env, rows, "Gemini AI Scan", activeSheetKeys);
    const prune = await pruneStaleSheetJobs(env, activeSheetKeys, activeSheetUrls);
    const stagingReconcile = await reconcileStagingWithGeminiSheet(env, activeSheetKeys, activeSheetUrls);
    console.log("[Sync] Gemini Live Sheet prune + staging reconcile:", JSON.stringify({ prune, stagingReconcile }));

    try {
      await env.DB.prepare(
        "INSERT INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
      ).bind("gemini_sheet_csv_sha256_v15", csvSha256, now).run();
    } catch {}
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, ?, 'ok', '', ?)"
    ).bind("Gemini Live Sheet", stats.fetched, stats.inserted, stats.merged, now).run();
    return { ok: true, skipped: false, sha256: csvSha256, ...stats, prune, ran_at: now };
  } catch (err) {
    const msg = String(err.message || err);
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, 0, 0, 0, 'error', ?, ?)"
    ).bind("Gemini Live Sheet", msg.slice(0, 300), now).run();
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function callDriveBridgePost(env, payload) {
  if (!env.DRIVE_BRIDGE_URL || !env.BRIDGE_SECRET) return { ok: false, skipped: true, error: "Drive Bridge not configured" };
  const resp = await fetch(env.DRIVE_BRIDGE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "JobRadar-CloudflareWorker/9.8.4" },
    body: JSON.stringify({ ...payload, secret: env.BRIDGE_SECRET }),
    redirect: "follow",
  });
  const text = await resp.text();
  try { return JSON.parse(text); } catch { return { ok: false, error: `Drive Bridge returned non-JSON (${resp.status})` }; }
}

async function callDriveBridgeGet(env, paramsObj) {
  if (!env.DRIVE_BRIDGE_URL || !env.BRIDGE_SECRET) return { ok: false, skipped: true, error: "Drive Bridge not configured" };
  const u = new URL(env.DRIVE_BRIDGE_URL);
  u.searchParams.set("secret", env.BRIDGE_SECRET);
  for (const [k, v] of Object.entries(paramsObj)) u.searchParams.set(k, String(v));
  const resp = await fetch(u.toString(), { headers: { "User-Agent": "JobRadar-CloudflareWorker/9.8.4" }, redirect: "follow" });
  const text = await resp.text();
  try { return JSON.parse(text); } catch { return { ok: false, error: `Drive Bridge returned non-JSON (${resp.status})` }; }
}

async function syncCompletedProfilesFromBridge(env) {
  const now = new Date().toISOString();
  if (!env.DRIVE_BRIDGE_URL || !env.BRIDGE_SECRET) return { ok: true, skipped: true, synced: 0 };
  try {
    const res = await callDriveBridgeGet(env, { action: "fetch_done_profiles" });
    if (!res.ok) throw new Error(res.error || "Bridge fetch failed");
    const items = Array.isArray(res.items) ? res.items : [];
    const syncedRows = [];

    for (const item of items) {
      const uid = item.user_id;
      const cvId = item.cv_id;
      if (!uid) continue;

      if (item.ai_profile_json && item.ai_profile_json.trim().startsWith("{")) {
        const rawParsed = safeJsonParse(item.ai_profile_json, null);
        const parsedProfile = rawParsed ? normalizeAiProfileWeights(rawParsed) : null;
        if (parsedProfile) {
          await env.DB.prepare("UPDATE users SET ai_profile_json = ?, last_profile_sync = ? WHERE id = ?")
            .bind(JSON.stringify(parsedProfile), now, uid).run();
          if (parsedProfile.default_cv_filename) {
            const defStem = parsedProfile.default_cv_filename.toLowerCase().replace(/\.pdf$/i, "");
            const cvs = (await env.DB.prepare("SELECT id, filename FROM user_cvs WHERE user_id = ?").bind(uid).all()).results || [];
            const defMatch = cvs.find((c) => c.filename.toLowerCase().includes(defStem));
            if (defMatch) {
              await env.DB.prepare("UPDATE user_cvs SET is_default = 0 WHERE user_id = ?").bind(uid).run();
              await env.DB.prepare("UPDATE user_cvs SET is_default = 1 WHERE id = ? AND user_id = ?").bind(defMatch.id, uid).run();
            }
          }
        }
      }

      if (cvId && item.cv_profile_json && item.cv_profile_json.trim().startsWith("{")) {
        const cp = safeJsonParse(item.cv_profile_json, null);
        if (cp) {
          const kw = Array.isArray(cp.core_keywords) ? cp.core_keywords.join(", ") : (cp.core_keywords || "");
          const akw = Array.isArray(cp.anti_keywords) ? cp.anti_keywords.join(", ") : (cp.anti_keywords || "");
          await env.DB.prepare(
            "UPDATE user_cvs SET track_label = COALESCE(?, track_label), keywords = ?, anti_keywords = ?, analysis_status = 'DONE' WHERE id = ? AND user_id = ?"
          ).bind(cp.primary_domain || null, kw, akw, cvId, uid).run();
        }
      } else if (cvId) {
        await env.DB.prepare("UPDATE user_cvs SET analysis_status = 'DONE' WHERE id = ? AND user_id = ?").bind(cvId, uid).run();
      }
      if (item.row_num) syncedRows.push(item.row_num);
    }

    if (syncedRows.length) {
      await callDriveBridgePost(env, { action: "mark_synced", row_nums: syncedRows });
    }
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, 0, 'ok', '', ?)"
    ).bind("Gemini AI CV Sync", items.length, syncedRows.length, now).run();
    return { ok: true, fetched: items.length, synced: syncedRows.length, ran_at: now };
  } catch (err) {
    const msg = String(err.message || err);
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, 0, 0, 0, 'error', ?, ?)"
    ).bind("Gemini AI CV Sync", msg.slice(0, 300), now).run();
    return { ok: false, error: msg };
  }
}

function getIsraelClockParts(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || "00";
    return {
      dayKey: `${get("year")}-${get("month")}-${get("day")}`,
      hour: parseInt(get("hour"), 10) || 0,
      minute: parseInt(get("minute"), 10) || 0,
    };
  } catch {
    return {
      dayKey: date.toISOString().slice(0, 10),
      hour: (date.getUTCHours() + 2) % 24,
      minute: date.getUTCMinutes(),
    };
  }
}

function normCompanyKeyForAudit(str) {
  return String(str || "")
    .replace(/\s*\(placement agency\)/i, "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/בע["״]מ|ltd\.?|inc\.?|israel|ישראל/gi, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0590-\u05ff]+/g, "");
}

function enrichLogosWithDualOriginAliases(logosIn) {
  const logos = {};
  const hebrewAliases = {};
  const reverseAliasMap = new Map();
  for (const [aliasKey, canonVal] of CANONICAL_COMPANY_MAP.entries()) {
    if (!reverseAliasMap.has(canonVal)) reverseAliasMap.set(canonVal, new Set([canonVal]));
    reverseAliasMap.get(canonVal).add(aliasKey);
  }
  for (const [slug, rec] of Object.entries(logosIn || {})) {
    const cleanRec = { ...rec };
    const canonName = normalizeCanonicalCompanyName(cleanRec.name || slug);
    const aliasSet = new Set(Array.isArray(cleanRec.aliases) ? cleanRec.aliases : []);
    if (cleanRec.name) aliasSet.add(cleanRec.name);
    if (canonName) aliasSet.add(canonName);
    const extra = reverseAliasMap.get(canonName);
    if (extra) {
      for (const a of extra) aliasSet.add(a);
    }
    cleanRec.canonical_name = canonName;
    cleanRec.aliases = Array.from(aliasSet).filter(Boolean);
    logos[slug] = cleanRec;
    for (const a of cleanRec.aliases) {
      const k = String(a || "").trim().toLowerCase();
      if (k && !hebrewAliases[k]) hebrewAliases[k] = slug;
    }
  }
  for (const [canonVal, aliasSet] of reverseAliasMap.entries()) {
    const canonLow = String(canonVal || "").trim().toLowerCase();
    if (!canonLow || hebrewAliases[canonLow]) continue;
    const slug = canonLow.replace(/[^a-z0-9\u0590-\u05ff]+/g, "-").replace(/^-|-$/g, "") || canonLow;
    if (!logos[slug]) {
      logos[slug] = {
        name: canonVal,
        canonical_name: canonVal,
        domain: "",
        logo_url: "",
        square_url: "",
        cartoon_logo_url: "",
        banner_url: "",
        brand_color: "",
        category: "Israeli Brand",
        asset_status: "PENDING_ASSET",
        is_agency: false,
        aliases: Array.from(aliasSet),
      };
    }
    for (const a of aliasSet) {
      const k = String(a || "").trim().toLowerCase();
      if (k && !hebrewAliases[k]) hebrewAliases[k] = slug;
    }
  }
  return { logos, hebrew_aliases: hebrewAliases };
}

async function isSacredTimeLodFailClosed() {
  try {
    const now = new Date();
    const startD = new Date(now.getTime() - 3 * 86400000).toISOString().slice(0, 10);
    const endD = new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch(
      `https://www.hebcal.com/hebcal?v=1&cfg=json&c=on&maj=on&i=on&geo=geoname&geonameid=294421&M=on&b=18&start=${startD}&end=${endD}`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (!resp.ok) return true;
    const data = await resp.json();
    const events = [];
    for (const it of (data?.items || [])) {
      if ((it?.category === "candles" || it?.category === "havdalah") && it?.date) {
        const ts = Date.parse(it.date);
        if (!Number.isNaN(ts)) events.push({ ts, cat: it.category });
      }
    }
    events.sort((a, b) => a.ts - b.ts);
    const bufMs = 60 * 60 * 1000;
    let openStart = null;
    const nowMs = now.getTime();
    for (const ev of events) {
      if (ev.cat === "candles") {
        if (openStart === null) openStart = ev.ts;
      } else if (ev.cat === "havdalah") {
        const s = openStart !== null ? openStart : (ev.ts - 74 * 3600000);
        if (nowMs >= s - bufMs && nowMs <= ev.ts + bufMs) return true;
        openStart = null;
      }
    }
    if (openStart !== null && nowMs >= openStart - bufMs && nowMs <= openStart + 74 * 3600000 + bufMs) return true;
    return false;
  } catch {
    return true;
  }
}

async function fetchMergedCompanyLogosCatalog(env) {
  const logos = {};
  const baseCsv = String(env.GEMINI_SHEET_CSV_URL || "");
  const idMatch = baseCsv.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    try {
      const tabUrl = `https://docs.google.com/spreadsheets/d/${idMatch[1]}/gviz/tq?tqx=out:csv&sheet=company_logos`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7000);
      const resp = await fetch(tabUrl, { signal: ctrl.signal });
      clearTimeout(t);
      if (resp.ok) {
        const csvTxt = await resp.text();
        const rows = parseCsvRfc4180(csvTxt);
        for (const row of rows) {
          const slug = String(row.company_slug || "").trim().toLowerCase();
          if (!slug) continue;
          const lUrl = String(row.logo_url || row.square_logo_url || "").trim();
          const cUrl = String(row.cartoon_logo_url || "").trim();
          const bUrl = String(row.banner_url || "").trim();
          const clr = String(row.brand_color || "").trim();
          const st = String(row.asset_status || row.logo_status || "").trim().toUpperCase();
          const isAgency = st === "MASCOT" || lUrl === "mascot" || String(row.is_agency || "").toUpperCase() === "TRUE";
          const safeSq = (lUrl === "mascot" || /^https:\/\//i.test(lUrl)) ? lUrl : "";
          const safeCa = /^https:\/\//i.test(cUrl) ? cUrl : "";
          logos[slug] = {
            name: String(row.company_name || "").trim(),
            domain: String(row.official_domain || row.website_domain || "").trim(),
            logo_url: safeSq,
            square_url: safeSq !== "mascot" ? safeSq : "",
            cartoon_logo_url: safeCa,
            banner_url: /^https:\/\//i.test(bUrl) ? bUrl : "",
            brand_color: /^#[0-9a-f]{3,8}$/i.test(clr) ? clr : "",
            category: String(row.category || row.industry || "").trim(),
            asset_status: st || (safeSq && safeCa ? "READY_BOTH" : (isAgency ? "MASCOT" : "")),
            is_agency: isAgency,
          };
        }
      }
    } catch {}
  }

  // Optional direct Drive v14.2 folder sync via Drive Bridge (picks up brand-new 05:00 AM images even before Sheet update!)
  let bridgeUsed = false;
  if (env.DRIVE_BRIDGE_URL && env.BRIDGE_SECRET) {
    try {
      const br = await callDriveBridgeGet(env, {
        action: "list_company_logo_folders",
        square_folder_id: env.DRIVE_SQUARE_LOGOS_FOLDER_ID || DRIVE_SQUARE_LOGOS_FOLDER_ID,
        cartoon_folder_id: env.DRIVE_CARTOON_LOGOS_FOLDER_ID || DRIVE_CARTOON_LOGOS_FOLDER_ID,
      });
      if (br && br.ok) {
        bridgeUsed = true;
        const sqMap = br.square || {};
        const caMap = br.cartoon || {};
        for (const [rawSlug, fid] of Object.entries(sqMap)) {
          const slug = String(rawSlug || "").trim().toLowerCase();
          if (!slug || !fid) continue;
          const u = `https://drive.google.com/thumbnail?id=${encodeURIComponent(String(fid))}&sz=w640`;
          logos[slug] = {
            ...(logos[slug] || { name: slug, domain: "", banner_url: "", brand_color: "", category: "", is_agency: false }),
            logo_url: u,
            square_url: u,
          };
        }
        for (const [rawSlug, fid] of Object.entries(caMap)) {
          const slug = String(rawSlug || "").trim().toLowerCase();
          if (!slug || !fid) continue;
          const u = `https://drive.google.com/thumbnail?id=${encodeURIComponent(String(fid))}&sz=w640`;
          logos[slug] = {
            ...(logos[slug] || { name: slug, domain: "", logo_url: "", square_url: "", banner_url: "", brand_color: "", category: "", is_agency: false }),
            cartoon_logo_url: u,
          };
        }
        for (const [slug, rec] of Object.entries(logos)) {
          if (rec.square_url && rec.cartoon_logo_url && !rec.is_agency) rec.asset_status = "READY_BOTH";
        }
      }
    } catch {}
  }

  return { logos, bridgeUsed };
}

async function syncCompanyLogosCatalog(env, ctx, opts = {}) {
  const now = new Date().toISOString();
  const il = getIsraelClockParts();
  try {
    const { logos, bridgeUsed } = await fetchMergedCompanyLogosCatalog(env);
    const totalCatalog = Object.keys(logos).length;
    if (totalCatalog === 0 && !opts.allowEmpty) {
      return { ok: false, error: "Empty catalog fetched — keeping previous cache" };
    }

    // Build normalized lookup + audit against live published companies (~250 rows, 1x/day!)
    const normSet = new Set();
    let readyBoth = 0, mascotCount = 0;
    for (const [slug, rec] of Object.entries(logos)) {
      if (rec.is_agency || rec.asset_status === "MASCOT") mascotCount++;
      else if (rec.square_url && rec.cartoon_logo_url) readyBoth++;
      if (rec.square_url || rec.cartoon_logo_url || rec.is_agency) {
        normSet.add(normCompanyKeyForAudit(slug));
        if (rec.name) normSet.add(normCompanyKeyForAudit(rec.name));
      }
    }
    // Extra bilingual aliases so Hebrew canonical Israeli company names map 1:1 to their ASCII slugs in logo coverage audit
    const extraAliasPairs = [
      ["בזק", "bezeq"], ["הוט", "hot"], ["סלקום", "cellcom"], ["פרטנר", "partner"], ["פנגו", "pango"],
      ["אלקטרה", "electra"], ["ישקר", "iscar"], ["צים", "zim"], ["איתוראן", "ituran"], ["איסתא", "issta"],
      ["חברתהחשמל", "israelelectriccorporation"], ["רפאל", "rafael"], ["אלביט", "elbitsystems"],
      ["התעשייההאווירית", "iai"], ["מערךהדיגיטלהלאומי", "israeldigital"], ["משרדהתחבורה", "ministryoftransport"],
      ["הטכניון", "technion"], ["אוניברסיטתתלאביב", "telavivuniversity"], ["האוניברסיטההעברית", "hebrewuniversity"],
      ["האוניברסיטההפתוחה", "openuniversityofisrael"], ["מכללתאורנים", "oranimcollege"], ["המכללהלמינהל", "colman"],
      ["איכילוב", "ichilov"], ["טבע", "teva"], ["בנקלאומי", "bankleumi"], ["בנקהפועלים", "bankhapoalim"],
      ["בנקדיסקונט", "discountbank"], ["מזרחיטפחות", "mizrahitefahot"], ["הראל", "harelinsurance"],
      ["מנורהמבטחים", "menoramivtachim"], ["הפניקס", "phoenix"], ["כללביטוח", "clal"], ["מגדל", "migdal"],
      ["מימוןישיר", "mimunyashir"], ["כאל", "cal"], ["נס", "ness"], ["מטריקס", "matrix"], ["מלםתים", "malamteam"],
      ["אלעדמערכות", "eladsystems"], ["אברא", "abra"], ["יעל", "yaelgroup"], ["אמן", "amangroup"], ["בינת", "bynet"],
      ["חילן", "hilan"], ["תגבור", "tigbur"], ["גבמערכות", "gavsystems"], ["אמרל", "amarel"],
      ["עוזתוכנה", "ozsoftware"], ["יוטרון", "utron"], ["אדמטק", "admetec"], ["אינטרספייס", "interspace"],
      ["וובס", "webs"], ["אשבינה", "asbina"], ["שבשמירהוביטחון", "sbsecurity"], ["עודכנית", "odkhanit"],
      ["שביטתוכנה", "shavitsoftware"], ["אידורמחשבים", "idorcomputers"], ["יסוד", "yesod"],
      ["mertensmalamteam", "malamteam"], ["abrard", "abra"], ["eladsystems", "eladsoftware"],
    ];
    for (const [al, tgt] of extraAliasPairs) {
      if (normSet.has(tgt)) normSet.add(al);
    }

    const compRows = (await env.DB.prepare(
      "SELECT company, COUNT(*) as cnt FROM jobs WHERE publish_status = 'published' GROUP BY company ORDER BY cnt DESC"
    ).all()).results || [];

    const missingCompanies = [];
    let coveredCompanies = 0, coveredJobs = 0, totalJobs = 0;
    for (const r of compRows) {
      const comp = String(r.company || "").trim();
      const cnt = Number(r.cnt || 0);
      totalJobs += cnt;
      const k = normCompanyKeyForAudit(comp);
      const isAg = /placement agency|השמה|חברה חסויה|confidential|gotfriends|sqlink|ethosia|nisha|dialog|seev|tcmcareer|manpower|experis|cps/i.test(comp);
      if (normSet.has(k) || isAg) {
        coveredCompanies++;
        coveredJobs += cnt;
      } else {
        missingCompanies.push({ company: comp, jobs: cnt });
      }
    }

    const audit = {
      synced_at: now,
      israel_day: il.dayKey,
      schedule_israel: "05:45",
      bridge_folder_scan: bridgeUsed,
      total_catalog: totalCatalog,
      ready_both: readyBoth,
      mascot: mascotCount,
      live_companies: compRows.length,
      covered_companies: coveredCompanies,
      missing_count: missingCompanies.length,
      coverage_pct_jobs: totalJobs > 0 ? Math.round((coveredJobs / totalJobs) * 100) : 100,
      missing_companies: missingCompanies.slice(0, 60),
    };

    const payload = { ok: true, count: totalCatalog, synced_at: now, logos, audit_summary: {
      synced_at: now,
      ready_both: readyBoth,
      mascot: mascotCount,
      coverage_pct_jobs: audit.coverage_pct_jobs,
      missing_count: audit.missing_count,
    } };

    await Promise.all([
      env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?)").bind("company_logos_catalog_json", JSON.stringify(payload), now).run(),
      env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?)").bind("company_logos_audit_json", JSON.stringify(audit), now).run(),
      env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES (?, ?, ?)").bind("company_logos_last_sync_day", il.dayKey, now).run(),
    ]).catch(() => {});

    // Purge cached /api/company-logos so browsers immediately get the fresh 05:45 AM catalog
    const cache = getEdgeCache();
    if (cache) {
      const p = cache.delete(new Request(EDGE_CACHE_KEY_COMPANY_LOGOS, { method: "GET" })).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p); else await p;
    }

    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, ?, 'ok', '', ?)"
    ).bind("Company Logos 05:45 Sync", totalCatalog, readyBoth, missingCompanies.length, now).run().catch(() => {});

    return { ok: true, audit };
  } catch (err) {
    const msg = String(err.message || err);
    await env.DB.prepare(
      "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, 0, 0, 0, 'error', ?, ?)"
    ).bind("Company Logos 05:45 Sync", msg.slice(0, 300), now).run().catch(() => {});
    return { ok: false, error: msg };
  }
}

export default {
  async scheduled(event, env, ctx) {
    const autoBatch = Math.floor(Date.now() / (15 * 60 * 1000)) % DIRECT_HARVEST_BATCHES.length;
    // Run jobs-mutating stages strictly sequentially to guarantee ZERO race between Sheet pruning, Direct ATS, and AI enrich
    const jobsPipeline = (async () => {
      let mutated = false;
      try {
        const sheetRes = await syncFromGeminiSheet(env);
        if (sheetRes && ((sheetRes.inserted || 0) + (sheetRes.merged || 0) + (sheetRes.prune?.pruned || 0) > 0)) {
          mutated = true;
        }
      } catch {}
      try {
        const directRes = await harvestDirectSources(env, autoBatch);
        if (directRes && ((directRes.inserted || 0) + (directRes.merged || 0) > 0)) {
          mutated = true;
        }
      } catch {}
      try {
        const enrichRes = await enrichJobsToPlainHebrewWithWorkersAI(env, 4);
        if (enrichRes && ((enrichRes.enriched || 0) + (enrichRes.purged || 0) > 0)) {
          mutated = true;
        }
      } catch {}
      if (mutated) purgePublicEdgeCaches(ctx);
    })();

    const tasks = [
      jobsPipeline,
      syncCompletedProfilesFromBridge(env).catch(() => {}),
      env.DB.prepare("DELETE FROM rate_limits WHERE reset_at < ?").bind(Date.now()).run().catch(() => {}),
    ];
    // Daily 05:45 AM Israel Time Company Logos Sync & Missing-Image Audit (45 min after 05:00 AM image generation!)
    const il = getIsraelClockParts();
    if (il.hour > 5 || (il.hour === 5 && il.minute >= 45)) {
      tasks.push(
        (async () => {
          try {
            const row = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = 'company_logos_last_sync_day' LIMIT 1").first();
            if (row?.v !== il.dayKey) {
              await syncCompanyLogosCatalog(env, ctx);
            }
          } catch {}
        })()
      );
    }
    // Keep sync_runs & staging telemetry compact & trigger Drive Staging Hub sync when unsynced rows exist
    if (new Date().getUTCMinutes() < 15) {
      tasks.push(
        env.DB.prepare("DELETE FROM sync_runs WHERE id NOT IN (SELECT id FROM sync_runs ORDER BY id DESC LIMIT 300)").run().catch(() => {})
      );
      tasks.push(
        env.DB.prepare("DELETE FROM poller_telemetry_runs WHERE id NOT IN (SELECT id FROM poller_telemetry_runs ORDER BY id DESC LIMIT 2000)").run().catch(() => {})
      );
      tasks.push(
        env.DB.prepare("DELETE FROM poller_raw_inbox WHERE gemini_status IN ('ALREADY_LIVE','DUPLICATE_LIVE','REJECTED_EXISTING','REJECTED','PROMOTED','APPROVED_PROMOTED') AND updated_at < datetime('now', '-21 days')").run().catch(() => {})
      );
      tasks.push(runScheduledD1Prune(env, ctx).catch(() => {}));
    }
    // Bidirectional Drive Staging Hub Sync every 15-min Cron tick (Shabbat/Yom-Tov Fail-Closed gated!)
    if (env.DRIVE_BRIDGE_URL && env.BRIDGE_SECRET) {
      tasks.push(
        (async () => {
          try {
            if (await isSacredTimeLodFailClosed()) return;
            await ensureStagingTables(env);
            const [u1, u2, u3, p1] = await Promise.all([
              env.DB.prepare("SELECT COUNT(*) AS c FROM poller_raw_inbox WHERE gemini_status='PENDING' AND (synced_to_sheet_at='' OR synced_to_sheet_at IS NULL)").first(),
              env.DB.prepare("SELECT COUNT(*) AS c FROM poller_pending_archive WHERE archive_status='READY_FOR_ARCHIVE' AND (synced_to_sheet_at='' OR synced_to_sheet_at IS NULL)").first(),
              env.DB.prepare("SELECT COUNT(*) AS c FROM poller_telemetry_runs WHERE (synced_to_sheet_at='' OR synced_to_sheet_at IS NULL)").first(),
              env.DB.prepare("SELECT COUNT(*) AS c FROM poller_raw_inbox WHERE gemini_status='PENDING'").first(),
            ]);
            if (Number(u1?.c || 0) + Number(u2?.c || 0) + Number(u3?.c || 0) + Number(p1?.c || 0) > 0) {
              const syncRes = await callDriveBridgePost(env, { action: "sync_poller_staging" });
              if (syncRes && syncRes.ok) {
                const syncNow = new Date().toISOString();
                await env.DB.prepare("INSERT OR REPLACE INTO kv_meta (k, v, updated_at) VALUES ('last_staging_sync_utc', ?, ?)")
                  .bind(syncNow, syncNow).run().catch(() => {});
              }
            }
          } catch {}
        })()
      );
    }
    ctx.waitUntil(Promise.all(tasks));
  },

  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: buildHeaders(request, env) });
    if (["POST", "PUT", "DELETE"].includes(request.method) && !isOriginAllowed(request, env)) {
      return json({ error: "CSRF protection: Origin not allowed" }, 403, request, env);
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const ip = request.headers.get("CF-Connecting-IP") || "local";

    try {
      if (path === "/api/health") {
        const isAdmin = await isValidIngestAuth(request, env);
        if (!isAdmin) {
          return withCorsSafeEdgeCache(request, env, ctx, EDGE_CACHE_KEY_PUBLIC_HEALTH, PUBLIC_JOBS_TTL_SECONDS, async () => {
            const [cnt, lastSyncRow, ackRow, stagRow, pendRow] = await Promise.all([
              env.DB.prepare("SELECT COUNT(*) as total FROM jobs WHERE publish_status = 'published' AND length(trim(requirements_must)) >= 25 AND length(trim(role_overview)) >= 15").first(),
              env.DB.prepare("SELECT ran_at FROM sync_runs ORDER BY id DESC LIMIT 1").first().catch(() => null),
              env.DB.prepare("SELECT v FROM kv_meta WHERE k = 'last_gemini_ack_utc' LIMIT 1").first().catch(() => null),
              env.DB.prepare("SELECT v FROM kv_meta WHERE k = 'last_staging_sync_utc' LIMIT 1").first().catch(() => null),
              env.DB.prepare("SELECT COUNT(*) AS c FROM poller_raw_inbox WHERE gemini_status = 'PENDING'").first().catch(() => null),
            ]);
            return {
              ok: true,
              version: WORKER_VERSION,
              total_jobs: cnt?.total || 0,
              last_sync_utc: lastSyncRow?.ran_at || "",
              last_staging_sync_utc: stagRow?.v || "",
              last_gemini_ack_utc: ackRow?.v || "",
              pending_inbox_count: Number(pendRow?.c || 0),
            };
          });
        }

        const deep = url.searchParams.get("deep") === "1";
        const tD1 = Date.now();
        const [lastSync, cnt, statusRows, srcRows] = await Promise.all([
          env.DB.prepare("SELECT * FROM sync_runs ORDER BY id DESC LIMIT 10").all(),
          env.DB.prepare("SELECT COUNT(*) as total FROM jobs WHERE publish_status = 'published' AND length(trim(requirements_must)) >= 25 AND length(trim(role_overview)) >= 15").first(),
          env.DB.prepare("SELECT publish_status, COUNT(*) as cnt FROM jobs GROUP BY publish_status").all(),
          env.DB.prepare("SELECT sources_json, COUNT(*) as cnt FROM jobs WHERE publish_status = 'published' GROUP BY sources_json ORDER BY cnt DESC").all(),
        ]);
        const statusCounts = {};
        for (const r of (statusRows.results || [])) statusCounts[r.publish_status || "unknown"] = Number(r.cnt || 0);
        const pendingEnrichJobs = statusCounts.pending_enrich || 0;
        const rejectedTombstones = statusCounts.rejected || 0;
        const d1LatencyMs = Date.now() - tD1;
        const syncRuns = lastSync.results || [];
        const totalJobs = cnt?.total || 0;

        const srcCounts = {};
        for (const r of (srcRows.results || [])) {
          const arr = safeJsonParse(r.sources_json, []);
          const names = Array.isArray(arr) && arr.length ? arr : ["Unknown"];
          for (const s of names) srcCounts[s] = (srcCounts[s] || 0) + Number(r.cnt || 0);
        }
        const sourceBreakdown = Object.entries(srcCounts)
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count);

        const warnings = [];
        const driveBridgeConfigured = Boolean(env.DRIVE_BRIDGE_URL && env.BRIDGE_SECRET);
        const sheetFeedConfigured = Boolean(env.GEMINI_SHEET_CSV_URL);
        if (!driveBridgeConfigured) {
          warnings.push({
            level: "error",
            code: "DRIVE_BRIDGE_UNCONFIGURED",
            message_he: "חיבור Drive Bridge (מייל אישור וכספת PDF) אינו מוגדר.",
            message_en: "Drive Bridge (welcome emails & PDF vault) is not configured.",
          });
        }
        if (!sheetFeedConfigured) {
          warnings.push({
            level: "error",
            code: "SHEET_FEED_UNCONFIGURED",
            message_he: "כתובת גיליון המשרות (GEMINI_SHEET_CSV_URL) אינה מוגדרת.",
            message_en: "Live jobs feed URL (GEMINI_SHEET_CSV_URL) is not configured.",
          });
        }
        const lastSheetRun = syncRuns.find((r) => String(r.source || "").includes("Sheet"));
        if (!lastSheetRun) {
          warnings.push({
            level: "warn",
            code: "NO_SHEET_SYNC_YET",
            message_he: "טרם בוצע סנכרון משרות מגיליון ה-Live Feed.",
            message_en: "No live jobs feed sync has run yet.",
          });
        } else if (lastSheetRun.status !== "ok") {
          warnings.push({
            level: "error",
            code: "SHEET_SYNC_ERROR",
            message_he: `סנכרון גיליון המשרות האחרון נכשל: ${lastSheetRun.error || "שגיאה לא ידועה"}`,
            message_en: `Latest live jobs sheet sync failed: ${lastSheetRun.error || "Unknown error"}`,
          });
        } else if (Date.now() - Date.parse(lastSheetRun.ran_at || 0) > 65 * 60 * 1000 && (!syncRuns[0] || Date.now() - Date.parse(syncRuns[0].ran_at || 0) > 65 * 60 * 1000)) {
          warnings.push({
            level: "warn",
            code: "SHEET_SYNC_STALE",
            message_he: "הסנכרון האוטומטי (Cron) לא רץ מעל שעה.",
            message_en: "Automatic Cron sync has not run for over 60 minutes.",
          });
        }
        const lastCvSync = syncRuns.find((r) => String(r.source || "").includes("CV Sync"));
        if (lastCvSync && lastCvSync.status !== "ok") {
          warnings.push({
            level: "warn",
            code: "CV_SYNC_LAST_ERROR",
            message_he: `ריצת סנכרון פרופילי CV האחרונה דווחה על שגיאה (${lastCvSync.error || "error"}) — תתעדכן בריצת ה-Cron הבאה.`,
            message_en: `Last CV profile sync reported an error (${lastCvSync.error || "error"}) — will refresh on the next Cron tick.`,
          });
        }
        if (totalJobs === 0) {
          warnings.push({
            level: "warn",
            code: "ZERO_JOBS",
            message_he: "אין כרגע משרות ב-D1. הרץ סנכרון או בדוק את הגיליון.",
            message_en: "No jobs currently stored in D1. Trigger a sync or check the feed sheet.",
          });
        } else if (sourceBreakdown.length <= 2) {
          warnings.push({
            level: "info",
            code: "LOW_SOURCE_DIVERSITY",
            message_he: `כרגע רק ${sourceBreakdown.length} מקורות מזרימים משרות (${sourceBreakdown.map((x) => x.source).join(", ")}). ודא שכל משימות ה-Gemini Scheduled Actions וטריגר ה-Gmail פעילים.`,
            message_en: `Only ${sourceBreakdown.length} sources currently feed jobs (${sourceBreakdown.map((x) => x.source).join(", ")}). Verify all Gemini Scheduled Actions and Gmail triggers are active.`,
          });
        }

        let probes = null;
        if (deep) {
          probes = {};
          if (sheetFeedConfigured) {
            const tS = Date.now();
            try {
              const ctrl = new AbortController();
              const timer = setTimeout(() => ctrl.abort(), 8000);
              const sr = await fetch(env.GEMINI_SHEET_CSV_URL, { redirect: "follow", signal: ctrl.signal });
              clearTimeout(timer);
              const txt = await sr.text();
              const rows = Math.max(0, txt.trim().split(/\r?\n/).length - 1);
              probes.sheet = { ok: sr.ok, status: sr.status, latency_ms: Date.now() - tS, rows };
              if (!sr.ok) {
                warnings.push({ level: "error", code: "SHEET_PROBE_FAIL", message_he: `בדיקה חיה לגיליון נכשלה (HTTP ${sr.status}).`, message_en: `Live sheet probe failed (HTTP ${sr.status}).` });
              }
            } catch (e) {
              probes.sheet = { ok: false, latency_ms: Date.now() - tS, error: String(e.message || e) };
              warnings.push({ level: "error", code: "SHEET_PROBE_FAIL", message_he: "בדיקה חיה לגיליון המשרות נכשלה.", message_en: "Live sheet probe failed." });
            }
          }
          if (driveBridgeConfigured) {
            const tB = Date.now();
            try {
              const br = await callDriveBridgeGet(env, { action: "health" });
              probes.drive_bridge = { ok: Boolean(br.ok), latency_ms: Date.now() - tB, service: br.service || "", error: br.error || "" };
              if (!br.ok) {
                warnings.push({ level: "error", code: "BRIDGE_PROBE_FAIL", message_he: `Drive Bridge החזיר שגיאה: ${br.error || "error"}`, message_en: `Drive Bridge returned error: ${br.error || "error"}` });
              }
            } catch (e) {
              probes.drive_bridge = { ok: false, latency_ms: Date.now() - tB, error: String(e.message || e) };
              warnings.push({ level: "error", code: "BRIDGE_PROBE_FAIL", message_he: "Drive Bridge אינו מגיב.", message_en: "Drive Bridge is unreachable." });
            }
          }
        }

        const logoAuditRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = 'company_logos_audit_json' LIMIT 1").first().catch(() => null);
        const companyLogosAudit = logoAuditRow?.v ? safeJsonParse(logoAuditRow.v, null) : null;

        return json({
          ok: true,
          version: WORKER_VERSION,
          observability_enabled: true,
          workers_ai_bound: Boolean(env.AI),
          pending_enrich_jobs: pendingEnrichJobs,
          rejected_tombstones: rejectedTombstones,
          cron_schedule: "*/15 * * * *",
          company_logos_daily_sync_israel: "05:45",
          company_logos_audit: companyLogosAudit,
          direct_harvester_batches: DIRECT_HARVEST_BATCHES.length,
          direct_sources_count: DIRECT_HARVEST_BATCHES.reduce((a, b) => a + b.length, 0),
          d1_latency_ms: d1LatencyMs,
          max_cvs: MAX_CVS_PER_USER,
          invite_required: Boolean(env.INVITE_CODE),
          drive_bridge_configured: driveBridgeConfigured,
          sheet_feed_configured: sheetFeedConfigured,
          total_jobs: totalJobs,
          source_breakdown: sourceBreakdown,
          warnings,
          probes,
          sync_runs: syncRuns,
        }, 200, request, env, { "X-Cache": "BYPASS" });
      }

      // Auth: Register
      if (path === "/api/auth/register" && request.method === "POST") {
        if (!env.JWT_SECRET) return json({ error: "Server misconfigured: JWT_SECRET missing" }, 500, request, env);
        if (!(await checkRateLimit(env, `reg:${ip}`, 10, 15 * 60 * 1000))) {
          return json({ error: "יותר מדי ניסיונות הרשמה. נסה שוב בעוד 15 דקות." }, 429, request, env);
        }
        const { email, password, name, invite_code } = await readBoundedJson(request, 8192);
        if (env.INVITE_CODE && !timingSafeEqualStr(String(invite_code || ""), String(env.INVITE_CODE))) {
          return json({ error: "קוד הזמנה שגוי או חסר." }, 403, request, env);
        }
        const normEmail = String(email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail) || !password || String(password).length < 8 || String(password).length > 128) {
          return json({ error: "נדרש אימייל תקני וסיסמה באורך 8 עד 128 תווים." }, 400, request, env);
        }
        const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(normEmail).first();
        if (exists) return json({ error: "האימייל כבר רשום במערכת" }, 409, request, env);

        const id = crypto.randomUUID(), salt = crypto.randomUUID();
        const pwHash = await hashPassword(String(password), salt);
        const now = new Date().toISOString();
        const displayName = String(name || normEmail.split("@")[0]).trim().slice(0, 80);
        const initProfile = JSON.stringify({ full_name: displayName, email: normEmail });
        await env.DB.prepare(
          "INSERT INTO users (id, email, name, password_hash, salt, profile_json, ai_profile_json, created_at) VALUES (?, ?, ?, ?, ?, ?, '{}', ?)"
        ).bind(id, normEmail, displayName, pwHash, salt, initProfile, now).run();

        const token = await signToken({ uid: id, email: normEmail, exp: Date.now() + 14 * 86400 * 1000 }, env.JWT_SECRET);
        if (env.DRIVE_BRIDGE_URL && env.BRIDGE_SECRET) {
          const welcomePromise = callDriveBridgePost(env, {
            action: "send_welcome_email",
            to: normEmail,
            name: displayName,
            app_url: env.ALLOWED_ORIGIN || "https://job-radar-web.7267134.workers.dev",
          }).catch(() => {});
          if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(welcomePromise);
        }
        return json(
          { token, user: { id, email: normEmail, name: displayName, profile: safeJsonParse(initProfile, {}), ai_profile: {} } },
          200, request, env, { "Set-Cookie": makeSessionCookie(token, request) }
        );
      }

      // Auth: Login
      if (path === "/api/auth/login" && request.method === "POST") {
        if (!env.JWT_SECRET) return json({ error: "Server misconfigured: JWT_SECRET missing" }, 500, request, env);
        if (!(await checkRateLimit(env, `login:${ip}`, 10, 15 * 60 * 1000))) {
          return json({ error: "יותר מדי ניסיונות התחברות. נסה שוב בעוד 15 דקות." }, 429, request, env);
        }
        const { email, password } = await readBoundedJson(request, 8192);
        const pwStr = String(password || "");
        if (pwStr.length > 128) {
          return json({ error: "אימייל או סיסמה שגויים" }, 400, request, env);
        }
        const normEmail = String(email || "").trim().toLowerCase();
        if (normEmail && !(await checkRateLimit(env, `login_email:${normEmail}`, 10, 15 * 60 * 1000))) {
          return json({ error: "יותר מדי ניסיונות התחברות לחשבון זה. נסה שוב בעוד 15 דקות." }, 429, request, env);
        }
        const user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(normEmail).first();
        if (!user) {
          // Constant-time timing guard to prevent email enumeration
          await hashPassword(pwStr || "dummy-password", "00000000-0000-0000-0000-000000000000");
          return json({ error: "אימייל או סיסמה שגויים" }, 401, request, env);
        }
        const pwHash = await hashPassword(pwStr, user.salt);
        if (!timingSafeEqualStr(pwHash, user.password_hash)) return json({ error: "אימייל או סיסמה שגויים" }, 401, request, env);

        const token = await signToken({ uid: user.id, email: user.email, exp: Date.now() + 14 * 86400 * 1000 }, env.JWT_SECRET);
        return json(
          { token, user: { id: user.id, email: user.email, name: user.name, profile: safeJsonParse(user.profile_json, {}), ai_profile: safeJsonParse(user.ai_profile_json, {}) } },
          200, request, env, { "Set-Cookie": makeSessionCookie(token, request) }
        );
      }

      if (path === "/api/auth/logout" && request.method === "POST") {
        return json({ ok: true }, 200, request, env, { "Set-Cookie": makeSessionCookie("", request, true) });
      }

      if (path === "/api/auth/me" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const user = await env.DB.prepare("SELECT id, email, name, profile_json, ai_profile_json FROM users WHERE id = ?").bind(auth.uid).first();
        if (!user) return json({ error: "Not found" }, 404, request, env);
        return json({ user: { id: user.id, email: user.email, name: user.name, profile: safeJsonParse(user.profile_json, {}), ai_profile: normalizeAiProfileWeights(safeJsonParse(user.ai_profile_json, {})) } }, 200, request, env);
      }

      if (path === "/api/auth/profile" && request.method === "PUT") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const body = await readBoundedJson(request, 65536);
        await env.DB.prepare("UPDATE users SET profile_json = ?, name = COALESCE(?, name) WHERE id = ?")
          .bind(JSON.stringify(body), body.full_name || null, auth.uid).run();
        return json({ ok: true, profile: body }, 200, request, env);
      }

      if (path === "/api/auth/ai-profile" && request.method === "PUT") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const rawBody = await readBoundedJson(request, MAX_JSON_BYTES);
        const body = normalizeAiProfileWeights(rawBody);
        await env.DB.prepare("UPDATE users SET ai_profile_json = ? WHERE id = ?").bind(JSON.stringify(body), auth.uid).run();

        const existingCvs = (await env.DB.prepare("SELECT id, filename FROM user_cvs WHERE user_id = ?").bind(auth.uid).all()).results || [];
        let matchedCvs = 0;
        if (Array.isArray(body.cv_profiles) && body.cv_profiles.length) {
          for (const cvRow of existingCvs) {
            const stem = cvRow.filename.toLowerCase().replace(/\.pdf$/i, "");
            const match = body.cv_profiles.find((cp) =>
              cp.filename && (stem.includes(cp.filename.toLowerCase().replace(/\.pdf$/i, "")) || cp.filename.toLowerCase().includes(stem))
            );
            if (match) {
              const kw = Array.isArray(match.core_keywords) ? match.core_keywords.join(", ") : (match.core_keywords || "");
              const akw = Array.isArray(match.anti_keywords) ? match.anti_keywords.join(", ") : (match.anti_keywords || "");
              await env.DB.prepare("UPDATE user_cvs SET track_label = COALESCE(?, track_label), keywords = ?, anti_keywords = ? WHERE id = ? AND user_id = ?")
                .bind(match.primary_domain || null, kw, akw, cvRow.id, auth.uid).run();
              matchedCvs++;
            }
          }
        }
        if (body.default_cv_filename && existingCvs.length) {
          const defStem = body.default_cv_filename.toLowerCase().replace(/\.pdf$/i, "");
          const defMatch = existingCvs.find((c) => c.filename.toLowerCase().includes(defStem));
          if (defMatch) {
            await env.DB.prepare("UPDATE user_cvs SET is_default = 0 WHERE user_id = ?").bind(auth.uid).run();
            await env.DB.prepare("UPDATE user_cvs SET is_default = 1 WHERE id = ? AND user_id = ?").bind(defMatch.id, auth.uid).run();
          }
        }
        return json({ ok: true, matched_cvs: matchedCvs, ai_profile: body }, 200, request, env);
      }

      // Request holistic re-analysis of ALL uploaded CVs for this user (queued for Gemini Task 03)
      if (path === "/api/cvs/reanalyze" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        if (!(await checkRateLimit(env, `reanalyze:${auth.uid}`, 1, 10 * 60 * 1000))) {
          return json({ error: "בקשת רענון ניתוח כבר נשלחה בדקות האחרונות. המתן כ-10 דקות לפני ניסיון נוסף." }, 429, request, env);
        }
        const upd = await env.DB.prepare(
          "UPDATE user_cvs SET analysis_status = 'PENDING' WHERE user_id = ? AND drive_file_id != ''"
        ).bind(auth.uid).run();
        const queued = upd.meta?.changes || 0;
        const bridgeRes = await callDriveBridgePost(env, {
          action: "request_reanalyze",
          user_id: auth.uid,
        }).catch(() => ({ ok: false, error: "bridge_unreachable" }));
        return json({
          ok: true,
          queued,
          bridge_ok: Boolean(bridgeRes.ok),
          message_he: bridgeRes.ok
            ? `נשלחו ${queued} קורות חיים לניתוח מועמד מלא מחדש (ירוץ בסבב ה-AI הבא).`
            : `סומנו ${queued} קורות חיים לרענון. ודא ש-Drive Bridge מעודכן לגרסה v11.5 לתור אוטומטי מלא.`,
        }, 200, request, env);
      }

      // User CVs (up to 30)
      if (path === "/api/cvs" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const rows = await env.DB.prepare("SELECT * FROM user_cvs WHERE user_id = ? ORDER BY is_default DESC, uploaded_at DESC").bind(auth.uid).all();
        return json({ cvs: rows.results || [], max: MAX_CVS_PER_USER }, 200, request, env);
      }

      if (path === "/api/cvs/upload" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM user_cvs WHERE user_id = ?").bind(auth.uid).first();
        const currCount = countRow?.c || 0;
        if (currCount >= MAX_CVS_PER_USER) return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);

        const form = await request.formData();
        const file = form.get("file");
        if (!file || typeof file.arrayBuffer !== "function") return json({ error: "חסר קובץ PDF" }, 400, request, env);
        const buf = await file.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > MAX_PDF_BYTES) return json({ error: "גודל קובץ PDF חייב להיות עד 5MB" }, 400, request, env);
        const magic = new TextDecoder().decode(new Uint8Array(buf.slice(0, 5)));
        if (magic !== "%PDF-") return json({ error: "הקובץ אינו PDF תקני" }, 400, request, env);

        // Server-generated UUID (or safe non-colliding client UUID)
        let cvId = crypto.randomUUID();
        const reqId = String(form.get("id") || "").trim();
        if (/^[0-9a-f-]{32,40}$/i.test(reqId)) {
          const dup = await env.DB.prepare("SELECT id FROM user_cvs WHERE id = ?").bind(reqId).first();
          if (!dup) cvId = reqId;
        }
        const filename = sanitizeFilename(file.name);
        const trackId = String(form.get("track_id") || "general_swe").slice(0, 64);
        const trackLabel = String(form.get("track_label") || "Software Student / General SWE").slice(0, 100);
        const keywords = String(form.get("keywords") || "").slice(0, 1000);
        const isDefault = currCount === 0 ? 1 : 0;
        const now = new Date().toISOString();

        let driveFileId = "";
        let analysisStatus = "LOCAL_ONLY";
        const b64 = arrayBufferToBase64(buf);
        const bridgeRes = await callDriveBridgePost(env, {
          action: "upload_cv",
          user_id: auth.uid,
          cv_id: cvId,
          filename,
          base64: b64,
          is_default: isDefault === 1,
        });
        if (bridgeRes.ok && bridgeRes.drive_file_id) {
          driveFileId = bridgeRes.drive_file_id;
          analysisStatus = "PENDING";
        }

        const ins = await env.DB.prepare(
          `INSERT INTO user_cvs (id, user_id, filename, drive_file_id, analysis_status, track_id, track_label, keywords, anti_keywords, is_default, size_bytes, uploaded_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?
           WHERE (SELECT COUNT(*) FROM user_cvs WHERE user_id = ?) < ?`
        ).bind(cvId, auth.uid, filename, driveFileId, analysisStatus, trackId, trackLabel, keywords, isDefault, buf.byteLength, now, auth.uid, MAX_CVS_PER_USER).run();
        if (!ins.meta || ins.meta.changes === 0) {
          return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);
        }

        return json({
          ok: true,
          stored_in_drive: Boolean(driveFileId),
          cv: { id: cvId, filename, drive_file_id: driveFileId, analysis_status: analysisStatus, track_id: trackId, track_label: trackLabel, keywords, anti_keywords: "", is_default: isDefault, size_bytes: buf.byteLength, uploaded_at: now },
        }, 200, request, env);
      }

      if (path === "/api/cvs/import-drive" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM user_cvs WHERE user_id = ?").bind(auth.uid).first();
        const currCount = countRow?.c || 0;
        if (currCount >= MAX_CVS_PER_USER) return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);

        const body = await readBoundedJson(request, 16384);
        const rawUrl = String(body.drive_url || "").trim();
        let fileId = "";
        const m1 = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]{15,80})/);
        const m2 = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]{15,80})/);
        const m3 = rawUrl.match(/^([a-zA-Z0-9_-]{20,80})$/);
        if (m1) fileId = m1[1];
        else if (m2) fileId = m2[1];
        else if (m3) fileId = m3[1];
        if (!fileId) {
          return json({ error: "קישור Google Drive לא תקין. הדבק קישור לקובץ PDF ב-Drive (למשל drive.google.com/file/d/...)." }, 400, request, env);
        }

        const cvId = crypto.randomUUID();
        const isDefault = currCount === 0 ? 1 : 0;
        const trackId = String(body.track_id || "general_swe").slice(0, 64);
        const trackLabel = String(body.track_label || "Software Student / General SWE").slice(0, 100);
        const keywords = String(body.keywords || "").slice(0, 1000);
        const now = new Date().toISOString();

        let filename = sanitizeFilename(body.filename || `Drive_CV_${fileId.slice(0, 8)}.pdf`);
        if (!filename.toLowerCase().endsWith(".pdf")) filename += ".pdf";
        let driveFileId = "";
        let sizeBytes = 0;
        let analysisStatus = "LOCAL_ONLY";

        // 1. Try native Drive-to-Drive import via Apps Script Bridge (supports private shared files too)
        if (env.DRIVE_BRIDGE_URL && env.BRIDGE_SECRET) {
          const directBridge = await callDriveBridgePost(env, {
            action: "import_cv_from_drive",
            user_id: auth.uid,
            cv_id: cvId,
            source_drive_file_id: fileId,
            filename: body.filename ? filename : "",
            is_default: isDefault === 1,
          }).catch(() => ({ ok: false, error: "bridge_error" }));
          if (directBridge.ok && directBridge.drive_file_id) {
            driveFileId = directBridge.drive_file_id;
            if (directBridge.filename) filename = sanitizeFilename(directBridge.filename);
            sizeBytes = Number(directBridge.size_bytes || 0);
            analysisStatus = "PENDING";
          }
        }

        // 2. Fallback: fetch shared Google Drive PDF directly and upload into Drive Vault via upload_cv
        if (!driveFileId) {
          const dlUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 15000);
          let resp;
          try {
            resp = await fetch(dlUrl, { redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "JobRadar-CloudflareWorker/9.9.0" } });
          } finally {
            clearTimeout(timer);
          }
          if (!resp.ok) {
            return json({ error: `לא ניתן להוריד את הקובץ מ-Google Drive (HTTP ${resp.status}). ודא שהקובץ משותף כ-"כל מי שיש לו קישור יכול לצפות".` }, 400, request, env);
          }
          const cd = resp.headers.get("Content-Disposition") || "";
          const fnStar = cd.match(/filename\*=UTF-8''([^;]+)/i);
          const fnPlain = cd.match(/filename="([^"]+)"/i);
          if (!body.filename && (fnStar || fnPlain)) {
            try { filename = sanitizeFilename(decodeURIComponent((fnStar ? fnStar[1] : fnPlain[1]).trim())); } catch {}
          }
          const buf = await resp.arrayBuffer();
          if (buf.byteLength === 0 || buf.byteLength > MAX_PDF_BYTES) {
            return json({ error: "קובץ ה-PDF מ-Drive ריק או גדול מ-5MB." }, 400, request, env);
          }
          const magic = new TextDecoder().decode(new Uint8Array(buf.slice(0, 5)));
          if (magic !== "%PDF-") {
            return json({ error: "הקובץ ב-Google Drive אינו נגיש כ-PDF פתוח. הגדר שיתוף 'כל מי שיש לו קישור → צפייה' ונסה שוב." }, 400, request, env);
          }
          sizeBytes = buf.byteLength;
          const b64 = arrayBufferToBase64(buf);
          const bridgeRes = await callDriveBridgePost(env, {
            action: "upload_cv",
            user_id: auth.uid,
            cv_id: cvId,
            filename,
            base64: b64,
            is_default: isDefault === 1,
          });
          if (bridgeRes.ok && bridgeRes.drive_file_id) {
            driveFileId = bridgeRes.drive_file_id;
            analysisStatus = "PENDING";
          }
        }

        const ins = await env.DB.prepare(
          `INSERT INTO user_cvs (id, user_id, filename, drive_file_id, analysis_status, track_id, track_label, keywords, anti_keywords, is_default, size_bytes, uploaded_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?
           WHERE (SELECT COUNT(*) FROM user_cvs WHERE user_id = ?) < ?`
        ).bind(cvId, auth.uid, filename, driveFileId, analysisStatus, trackId, trackLabel, keywords, isDefault, sizeBytes, now, auth.uid, MAX_CVS_PER_USER).run();
        if (!ins.meta || ins.meta.changes === 0) {
          return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);
        }

        return json({
          ok: true,
          imported_from_drive: true,
          stored_in_drive: Boolean(driveFileId),
          cv: { id: cvId, filename, drive_file_id: driveFileId, analysis_status: analysisStatus, track_id: trackId, track_label: trackLabel, keywords, anti_keywords: "", is_default: isDefault, size_bytes: sizeBytes, uploaded_at: now },
        }, 200, request, env);
      }

      if (path.startsWith("/api/cvs/") && path.endsWith("/download") && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const cvId = path.split("/")[3];
        const row = await env.DB.prepare("SELECT filename, drive_file_id FROM user_cvs WHERE id = ? AND user_id = ?").bind(cvId, auth.uid).first();
        if (!row) return json({ error: "Not found" }, 404, request, env);
        if (!row.drive_file_id) return json({ error: "קובץ זה לא הועלה לגוגל דרייב" }, 404, request, env);

        const dl = await callDriveBridgeGet(env, { action: "download_cv", drive_file_id: row.drive_file_id });
        if (!dl.ok || !dl.base64) return json({ error: dl.error || "שגיאה בהורדה מ-Drive" }, 502, request, env);
        const bytes = base64ToUint8Array(dl.base64);
        const safeName = sanitizeFilename(row.filename);
        const asciiName = safeName.replace(/[^\x20-\x7e]/g, "_");
        const hdrs = buildHeaders(request, env);
        hdrs["Content-Type"] = "application/pdf";
        hdrs["Content-Disposition"] = `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
        return new Response(bytes, { status: 200, headers: hdrs });
      }

      if (path === "/api/cvs" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM user_cvs WHERE user_id = ?").bind(auth.uid).first();
        const currCount = countRow?.c || 0;
        if (currCount >= MAX_CVS_PER_USER) return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);

        const body = await readBoundedJson(request, 16384);
        const cvId = crypto.randomUUID();
        const filename = sanitizeFilename(body.filename);
        const trackId = String(body.track_id || "general_swe").slice(0, 64);
        const trackLabel = String(body.track_label || "Software Student / General SWE").slice(0, 100);
        const keywords = String(body.keywords || "").slice(0, 1000);
        const antiKeywords = String(body.anti_keywords || "").slice(0, 500);
        const sizeBytes = parseInt(body.size_bytes || 0, 10) || 0;
        const isDefault = currCount === 0 ? 1 : 0;
        const now = new Date().toISOString();

        const ins = await env.DB.prepare(
          `INSERT INTO user_cvs (id, user_id, filename, track_id, track_label, keywords, anti_keywords, is_default, size_bytes, uploaded_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE (SELECT COUNT(*) FROM user_cvs WHERE user_id = ?) < ?`
        ).bind(cvId, auth.uid, filename, trackId, trackLabel, keywords, antiKeywords, isDefault, sizeBytes, now, auth.uid, MAX_CVS_PER_USER).run();
        if (!ins.meta || ins.meta.changes === 0) {
          return json({ error: `הגעת למגבלת ${MAX_CVS_PER_USER} קורות חיים למשתמש.` }, 400, request, env);
        }

        return json({ ok: true, cv: { id: cvId, filename, track_id: trackId, track_label: trackLabel, keywords, anti_keywords: antiKeywords, is_default: isDefault, size_bytes: sizeBytes, uploaded_at: now } }, 200, request, env);
      }

      if (path.startsWith("/api/cvs/") && path.endsWith("/default") && request.method === "PUT") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const cvId = path.split("/")[3];
        const owned = await env.DB.prepare("SELECT id FROM user_cvs WHERE id = ? AND user_id = ?").bind(cvId, auth.uid).first();
        if (!owned) return json({ error: "Not found" }, 404, request, env);
        await env.DB.prepare("UPDATE user_cvs SET is_default = 0 WHERE user_id = ?").bind(auth.uid).run();
        await env.DB.prepare("UPDATE user_cvs SET is_default = 1 WHERE id = ? AND user_id = ?").bind(cvId, auth.uid).run();
        return json({ ok: true }, 200, request, env);
      }

      if (path.startsWith("/api/cvs/") && request.method === "PUT") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const cvId = path.split("/")[3];
        const { track_id, track_label, keywords, anti_keywords } = await readBoundedJson(request, 8192);
        await env.DB.prepare("UPDATE user_cvs SET track_id = ?, track_label = ?, keywords = ?, anti_keywords = COALESCE(?, anti_keywords) WHERE id = ? AND user_id = ?")
          .bind(track_id || "general_swe", track_label || "General SWE", keywords || "", anti_keywords ?? null, cvId, auth.uid).run();
        return json({ ok: true }, 200, request, env);
      }

      if (path.startsWith("/api/cvs/") && request.method === "DELETE") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const cvId = path.split("/")[3];
        const row = await env.DB.prepare("SELECT is_default, drive_file_id FROM user_cvs WHERE id = ? AND user_id = ?").bind(cvId, auth.uid).first();
        if (row) {
          if (row.drive_file_id) {
            await callDriveBridgePost(env, { action: "delete_cv", drive_file_id: row.drive_file_id, cv_id: cvId }).catch(() => {});
          }
          await env.DB.prepare("DELETE FROM user_cvs WHERE id = ? AND user_id = ?").bind(cvId, auth.uid).run();
          if (Number(row.is_default) === 1) {
            const nextCv = await env.DB.prepare("SELECT id FROM user_cvs WHERE user_id = ? ORDER BY uploaded_at DESC LIMIT 1").bind(auth.uid).first();
            if (nextCv) await env.DB.prepare("UPDATE user_cvs SET is_default = 1 WHERE id = ? AND user_id = ?").bind(nextCv.id, auth.uid).run();
          }
        }
        return json({ ok: true }, 200, request, env);
      }

      // Public Cached Company Logos & Cartoon Directory (CORS-Safe Edge Cache 3600s -> ~15ms, Dual-Origin HE+EN aliases!)
      if ((path === "/api/company-logos" || path === "/api/logos/public") && request.method === "GET") {
        return withCorsSafeEdgeCache(request, env, ctx, EDGE_CACHE_KEY_COMPANY_LOGOS, 3600, async () => {
          let baseLogos = null;
          let syncedAt = new Date().toISOString();
          let extraMeta = {};
          try {
            const cachedRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = 'company_logos_catalog_json' LIMIT 1").first();
            if (cachedRow?.v) {
              const parsed = safeJsonParse(cachedRow.v, null);
              if (parsed && parsed.logos && Object.keys(parsed.logos).length > 0) {
                baseLogos = parsed.logos;
                syncedAt = parsed.synced_at || syncedAt;
                if (parsed.audit_summary) extraMeta.audit_summary = parsed.audit_summary;
              }
            }
          } catch {}
          if (!baseLogos) {
            const fetched = await fetchMergedCompanyLogosCatalog(env);
            baseLogos = fetched.logos;
          }
          const enriched = enrichLogosWithDualOriginAliases(baseLogos);
          return {
            ok: true,
            count: Object.keys(enriched.logos).length,
            hebrew_alias_count: Object.keys(enriched.hebrew_aliases).length,
            synced_at: syncedAt,
            ...extraMeta,
            hebrew_aliases: enriched.hebrew_aliases,
            logos: enriched.logos,
          };
        });
      }

      // Admin On-Demand Trigger for the 05:45 Company Logos Sync & Missing-Images Audit
      if (path === "/api/sync/company-logos" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const res = await syncCompanyLogosCatalog(env, ctx);
        return json(res, res.ok ? 200 : 500, request, env);
      }

      // Single Shareable Job Endpoint (O(1) PK/UNIQUE lookup, 1 rows_read, Edge-cached 300s!)
      if (path.startsWith("/api/jobs/public/") && request.method === "GET") {
        const rawKey = decodeURIComponent(path.slice("/api/jobs/public/".length)).trim().slice(0, 120);
        if (!rawKey) return json({ error: "Missing job id" }, 400, request, env);
        const itemCacheKey = EDGE_CACHE_KEY_PUBLIC_JOB_PREFIX + encodeURIComponent(rawKey);
        return withCorsSafeEdgeCache(request, env, ctx, itemCacheKey, PUBLIC_JOBS_TTL_SECONDS, async () => {
          const PUB_COLS = "id, canonical_key, title, company, url, location, work_mode, level, scope, domain, freshness, published_date, first_seen_at, repost_count, is_direct_ats, agency_flag, required_skills, nice_to_have_skills, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, summary_en, role_overview_en, requirements_must_en, requirements_nice_en, original_date_source, sources_json, source_urls_json, primary_source, access_tier, priority, updated_at";
          let j = await env.DB.prepare(`SELECT ${PUB_COLS} FROM jobs WHERE id = ? AND publish_status = 'published' LIMIT 1`).bind(rawKey).first();
          if (!j) {
            j = await env.DB.prepare(`SELECT ${PUB_COLS} FROM jobs WHERE canonical_key = ? AND publish_status = 'published' LIMIT 1`).bind(rawKey.toLowerCase()).first();
          }
          if (!j || /נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(j.freshness || ""))) {
            return { __rawResponse: json({ error: "Job not found" }, 404, request, env) };
          }
          const sources = safeJsonParse(j.sources_json, []);
          const sourceUrls = safeJsonParse(j.source_urls_json, {});
          const primarySource = j.primary_source || (Array.isArray(sources) && sources[0]) || inferPublisherName(j.url);
          if (j.url && !Object.keys(sourceUrls).length) sourceUrls[primarySource] = j.url;
          const pubRank = rankPublisherUrl(j.url, primarySource, j.company, j.summary_he);
          return {
            job: {
              id: j.id,
              canonical_key: j.canonical_key,
              title: j.title,
              company: j.company,
              url: j.url,
              location: j.location,
              work_mode: j.work_mode,
              level: j.level,
              scope: j.scope,
              domain: j.domain,
              freshness: j.freshness,
              published_date: j.published_date,
              first_seen_at: j.first_seen_at,
              repost_count: j.repost_count,
              is_direct_ats: j.is_direct_ats,
              agency_flag: j.agency_flag,
              required_skills: j.required_skills,
              nice_to_have_skills: j.nice_to_have_skills,
              min_years_exp: j.min_years_exp,
              summary_he: cleanHebrewArtifact(j.summary_he),
              role_overview: cleanHebrewArtifact(j.role_overview),
              requirements_must: cleanHebrewArtifact(j.requirements_must),
              requirements_nice: cleanHebrewArtifact(j.requirements_nice),
              summary_en: j.summary_en || "",
              role_overview_en: j.role_overview_en || "",
              requirements_must_en: j.requirements_must_en || "",
              requirements_nice_en: j.requirements_nice_en || "",
              original_date_source: j.original_date_source || "",
              sources: Array.isArray(sources) ? sources : [],
              source_urls: sourceUrls,
              primary_source: primarySource,
              access_tier: j.access_tier || pubRank.tier,
              no_login_direct: pubRank.no_login,
              priority: j.priority,
              updated_at: j.updated_at,
              stage: "new",
              applied: false,
              starred: false,
              hidden: false,
            }
          };
        });
      }

      // Public Read-Only Guest Jobs Endpoint (CORS-Safe Edge Cache 300s, canonical key, auth-gated ?nocache=1, zero custom-slice DoS)
      if ((path === "/api/jobs/public" || path === "/api/public/jobs") && request.method === "GET") {
        const reqLimitRaw = url.searchParams.get("limit");
        const reqOffsetRaw = url.searchParams.get("offset");
        const isFastFirstPage = reqLimitRaw === "30" && (!reqOffsetRaw || reqOffsetRaw === "0");
        const hasCustomSlice = Boolean(reqLimitRaw || reqOffsetRaw) && !isFastFirstPage;
        const limitVal = reqLimitRaw ? Math.max(1, Math.min(1500, parseInt(reqLimitRaw, 10) || 1500)) : 1500;
        const offsetVal = reqOffsetRaw ? Math.max(0, Math.min(2000, parseInt(reqOffsetRaw, 10) || 0)) : 0;

        // `?nocache=1` is honored ONLY with valid ingest auth (prevents cache-bypass DoS)
        const wantsBypass = url.searchParams.get("nocache") === "1" && (await isValidIngestAuth(request, env));

        const makeProducer = (fastMode) => async () => {
          if (!(await checkRateLimit(env, `pubjobs:${ip}`, 120, 5 * 60 * 1000))) {
            return { __rawResponse: json({ error: "Too many requests" }, 429, request, env) };
          }
          const dbLimit = fastMode ? 50 : 1500;
          const [jobsRes, cntRow] = await Promise.all([
            env.DB.prepare(
              "SELECT id, canonical_key, title, company, url, location, work_mode, level, scope, domain, freshness, published_date, first_seen_at, repost_count, is_direct_ats, agency_flag, required_skills, nice_to_have_skills, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, summary_en, role_overview_en, requirements_must_en, requirements_nice_en, original_date_source, sources_json, source_urls_json, primary_source, access_tier, priority, updated_at FROM jobs WHERE publish_status = 'published' AND length(trim(requirements_must)) >= 25 AND length(trim(role_overview)) >= 15 ORDER BY first_seen_at DESC, updated_at DESC LIMIT ?"
            ).bind(dbLimit).all(),
            fastMode
              ? env.DB.prepare("SELECT COUNT(*) as total FROM jobs WHERE publish_status = 'published' AND length(trim(requirements_must)) >= 25 AND length(trim(role_overview)) >= 15").first()
              : Promise.resolve(null),
          ]);
          const allEnriched = (jobsRes.results || [])
            .filter((j) =>
              hasHebrew(j.summary_he) &&
              hasHebrew(j.role_overview) &&
              hasHebrew(j.requirements_must) &&
              !/נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(j.freshness || ""))
            )
            .map((j) => {
              const sources = safeJsonParse(j.sources_json, []);
              const sourceUrls = safeJsonParse(j.source_urls_json, {});
              const primarySource = j.primary_source || (Array.isArray(sources) && sources[0]) || inferPublisherName(j.url);
              if (j.url && !Object.keys(sourceUrls).length) sourceUrls[primarySource] = j.url;
              const pubRank = rankPublisherUrl(j.url, primarySource, j.company, j.summary_he);
              return {
                id: j.id,
                canonical_key: j.canonical_key,
                title: j.title,
                company: j.company,
                url: j.url,
                location: j.location,
                work_mode: j.work_mode,
                level: j.level,
                scope: j.scope,
                domain: j.domain,
                freshness: j.freshness,
                published_date: j.published_date,
                first_seen_at: j.first_seen_at,
                repost_count: j.repost_count,
                is_direct_ats: j.is_direct_ats,
                agency_flag: j.agency_flag,
                required_skills: j.required_skills,
                nice_to_have_skills: j.nice_to_have_skills,
                min_years_exp: j.min_years_exp,
                summary_he: cleanHebrewArtifact(j.summary_he),
                role_overview: cleanHebrewArtifact(j.role_overview),
                requirements_must: cleanHebrewArtifact(j.requirements_must),
                requirements_nice: cleanHebrewArtifact(j.requirements_nice),
                summary_en: j.summary_en || "",
                role_overview_en: j.role_overview_en || "",
                requirements_must_en: j.requirements_must_en || "",
                requirements_nice_en: j.requirements_nice_en || "",
                original_date_source: j.original_date_source || "",
                sources: Array.isArray(sources) ? sources : [],
                source_urls: sourceUrls,
                primary_source: primarySource,
                access_tier: j.access_tier || pubRank.tier,
                no_login_direct: pubRank.no_login,
                priority: j.priority,
                updated_at: j.updated_at,
                stage: "new",
                applied: false,
                starred: false,
                hidden: false,
              };
            });
          const sliced = fastMode ? allEnriched.slice(0, 30) : allEnriched;
          const total = fastMode ? Number(cntRow?.total || allEnriched.length) : allEnriched.length;
          return { jobs: sliced, total, has_more: sliced.length < total };
        };

        if (hasCustomSlice) {
          // Serve arbitrary ?limit/?offset slices from the cached canonical full list (never hits D1 on cache HIT!)
          const fullResp = await withCorsSafeEdgeCache(
            request, env, ctx, EDGE_CACHE_KEY_PUBLIC_JOBS, PUBLIC_JOBS_TTL_SECONDS, makeProducer(false),
            { bypassCache: wantsBypass }
          );
          if (!fullResp.ok) return fullResp;
          const fullData = await fullResp.json();
          const allJobs = Array.isArray(fullData.jobs) ? fullData.jobs : [];
          const sliced = allJobs.slice(offsetVal, offsetVal + limitVal);
          const total = Number(fullData.total || allJobs.length);
          const xCache = fullResp.headers.get("X-Cache") || "HIT";
          return json(
            { jobs: sliced, total, has_more: offsetVal + sliced.length < total },
            200, request, env,
            { "Cache-Control": `public, max-age=${PUBLIC_JOBS_TTL_SECONDS}`, "X-Cache": xCache, "X-Cache-Status": xCache }
          );
        }

        const cacheKey = isFastFirstPage ? EDGE_CACHE_KEY_PUBLIC_JOBS_FAST : EDGE_CACHE_KEY_PUBLIC_JOBS;
        return withCorsSafeEdgeCache(
          request, env, ctx, cacheKey, PUBLIC_JOBS_TTL_SECONDS, makeProducer(isFastFirstPage),
          { bypassCache: wantsBypass }
        );
      }

      // Jobs + Full CRM State + Hide Rules (Lean JSON — no duplicate sources_json/source_urls_json)
      if (path === "/api/jobs" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const [jobsRes, stRes, rulesRes] = await Promise.all([
          env.DB.prepare(
            "SELECT id, canonical_key, title, company, url, location, work_mode, level, scope, domain, freshness, published_date, first_seen_at, repost_count, is_direct_ats, agency_flag, required_skills, nice_to_have_skills, min_years_exp, summary_he, role_overview, requirements_must, requirements_nice, summary_en, role_overview_en, requirements_must_en, requirements_nice_en, original_date_source, sources_json, source_urls_json, primary_source, access_tier, priority, updated_at FROM jobs WHERE publish_status = 'published' AND length(trim(requirements_must)) >= 25 AND length(trim(role_overview)) >= 15 ORDER BY first_seen_at DESC, updated_at DESC LIMIT 1500"
          ).all(),
          env.DB.prepare("SELECT * FROM user_job_state WHERE user_id = ?").bind(auth.uid).all(),
          env.DB.prepare("SELECT * FROM user_hide_rules WHERE user_id = ? ORDER BY created_at DESC").bind(auth.uid).all(),
        ]);
        const jobs = (jobsRes.results || []).filter((j) =>
          hasHebrew(j.summary_he) &&
          hasHebrew(j.role_overview) &&
          hasHebrew(j.requirements_must) &&
          !/נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(j.freshness || ""))
        );
        const stateMap = {};
        for (const s of (stRes.results || [])) stateMap[s.job_id] = s;

        const enriched = jobs.map((j) => {
          const st = stateMap[j.id] || {};
          const sources = safeJsonParse(j.sources_json, []);
          const sourceUrls = safeJsonParse(j.source_urls_json, {});
          const primarySource = j.primary_source || (Array.isArray(sources) && sources[0]) || inferPublisherName(j.url);
          if (j.url && !Object.keys(sourceUrls).length) sourceUrls[primarySource] = j.url;
          const pubRank = rankPublisherUrl(j.url, primarySource, j.company, j.summary_he);
          const derivedStage = st.stage && VALID_STAGES.has(st.stage) ? st.stage : (st.applied ? "applied" : "new");
          return {
            id: j.id,
            canonical_key: j.canonical_key,
            title: j.title,
            company: j.company,
            url: j.url,
            location: j.location,
            work_mode: j.work_mode,
            level: j.level,
            scope: j.scope,
            domain: j.domain,
            freshness: j.freshness,
            published_date: j.published_date,
            first_seen_at: j.first_seen_at,
            repost_count: j.repost_count,
            is_direct_ats: j.is_direct_ats,
            agency_flag: j.agency_flag,
            required_skills: j.required_skills,
            nice_to_have_skills: j.nice_to_have_skills,
            min_years_exp: j.min_years_exp,
            summary_he: cleanHebrewArtifact(j.summary_he),
            role_overview: cleanHebrewArtifact(j.role_overview),
            requirements_must: cleanHebrewArtifact(j.requirements_must),
            requirements_nice: cleanHebrewArtifact(j.requirements_nice),
            summary_en: j.summary_en || "",
            role_overview_en: j.role_overview_en || "",
            requirements_must_en: j.requirements_must_en || "",
            requirements_nice_en: j.requirements_nice_en || "",
            original_date_source: j.original_date_source || "",
            sources: Array.isArray(sources) ? sources : [],
            source_urls: sourceUrls,
            primary_source: primarySource,
            access_tier: j.access_tier || pubRank.tier,
            no_login_direct: pubRank.no_login,
            priority: j.priority,
            updated_at: j.updated_at,
            stage: derivedStage,
            applied: Boolean(st.applied || ["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(derivedStage)),
            applied_at: st.applied_at || "",
            starred: Boolean(st.starred),
            hidden: Boolean(st.hidden),
            hide_reason: st.hide_reason || "",
            follow_up_due_at: st.follow_up_due_at || "",
            notes: st.notes || "",
            interview_notes: st.interview_notes || "",
            chosen_cv_id: st.chosen_cv_id || "",
            sent_cv_id: st.sent_cv_id || st.chosen_cv_id || "",
            sent_cv_filename: st.sent_cv_filename || "",
            stage_updated_at: st.stage_updated_at || "",
          };
        });
        return json({ jobs: enriched, hide_rules: rulesRes.results || [] }, 200, request, env, { "Cache-Control": "no-store" });
      }

      if (path.startsWith("/api/jobs/") && path.endsWith("/state") && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const jobId = path.split("/")[3];
        const jobExists = await env.DB.prepare("SELECT id FROM jobs WHERE id = ?").bind(jobId).first();
        if (!jobExists) return json({ error: "Job not found" }, 404, request, env);

        const body = await readBoundedJson(request, 16384);
        const prev = await env.DB.prepare("SELECT * FROM user_job_state WHERE user_id = ? AND job_id = ?").bind(auth.uid, jobId).first() || {};
        const now = new Date().toISOString();

        let stage = body.stage !== undefined ? String(body.stage) : (prev.stage || "new");
        if (!VALID_STAGES.has(stage)) stage = "new";
        if (body.applied === true && (stage === "new" || stage === "saved")) stage = "applied";
        if (body.applied === false && stage === "applied") stage = "new";

        const isAppliedStage = ["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(stage);
        const applied = body.applied !== undefined ? (body.applied ? 1 : 0) : (isAppliedStage ? 1 : Number(prev.applied || 0));
        const appliedAt = applied ? (prev.applied_at || now) : "";
        const starred = body.starred !== undefined ? (body.starred ? 1 : 0) : Number(prev.starred || 0);
        const hidden = body.hidden !== undefined ? (body.hidden ? 1 : 0) : Number(prev.hidden || 0);
        const hideReason = body.hide_reason !== undefined ? String(body.hide_reason).slice(0, 120) : (prev.hide_reason || "");
        const notes = body.notes !== undefined ? String(body.notes).slice(0, 4000) : (prev.notes || "");
        const interviewNotes = body.interview_notes !== undefined ? String(body.interview_notes).slice(0, 8000) : (prev.interview_notes || "");
        const chosenCvId = body.chosen_cv_id !== undefined ? String(body.chosen_cv_id).slice(0, 80) : (prev.chosen_cv_id || "");
        const sentCvId = body.sent_cv_id !== undefined ? String(body.sent_cv_id).slice(0, 80) : (prev.sent_cv_id || (applied ? chosenCvId : ""));
        const sentCvFilename = body.sent_cv_filename !== undefined ? String(body.sent_cv_filename).slice(0, 200) : (prev.sent_cv_filename || "");

        let followUpDue = body.follow_up_due_at !== undefined ? String(body.follow_up_due_at).slice(0, 40) : (prev.follow_up_due_at || "");
        if (stage === "applied" && !followUpDue) followUpDue = addDaysIso(appliedAt || now, 7).slice(0, 10);
        if (["offer", "rejected", "ghosted"].includes(stage)) followUpDue = "";

        await env.DB.prepare(
          `INSERT INTO user_job_state (user_id, job_id, stage, applied, applied_at, starred, hidden, hide_reason, follow_up_due_at, notes, interview_notes, chosen_cv_id, sent_cv_id, sent_cv_filename, stage_updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, job_id) DO UPDATE SET
             stage = excluded.stage,
             applied = excluded.applied,
             applied_at = excluded.applied_at,
             starred = excluded.starred,
             hidden = excluded.hidden,
             hide_reason = excluded.hide_reason,
             follow_up_due_at = excluded.follow_up_due_at,
             notes = excluded.notes,
             interview_notes = excluded.interview_notes,
             chosen_cv_id = excluded.chosen_cv_id,
             sent_cv_id = excluded.sent_cv_id,
             sent_cv_filename = excluded.sent_cv_filename,
             stage_updated_at = excluded.stage_updated_at`
        ).bind(auth.uid, jobId, stage, applied, appliedAt, starred, hidden, hideReason, followUpDue, notes, interviewNotes, chosenCvId, sentCvId, sentCvFilename, now).run();

        return json({
          ok: true,
          state: { stage, applied: Boolean(applied), applied_at: appliedAt, starred: Boolean(starred), hidden: Boolean(hidden), hide_reason: hideReason, follow_up_due_at: followUpDue, notes, interview_notes: interviewNotes, chosen_cv_id: chosenCvId, sent_cv_id: sentCvId, sent_cv_filename: sentCvFilename, stage_updated_at: now },
        }, 200, request, env);
      }

      // Hide Rules CRUD
      if (path === "/api/hide-rules" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const rows = await env.DB.prepare("SELECT * FROM user_hide_rules WHERE user_id = ? ORDER BY created_at DESC").bind(auth.uid).all();
        return json({ rules: rows.results || [] }, 200, request, env);
      }

      if (path === "/api/hide-rules" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const { rule_type, value } = await readBoundedJson(request, 4096);
        const rt = ["company", "keyword", "agency", "job_fingerprint"].includes(rule_type) ? rule_type : "keyword";
        const maxLen = rt === "job_fingerprint" ? 500 : 120;
        const val = String(value || "").trim().slice(0, maxLen);
        if (!val) return json({ error: "חסר ערך לחוק ההסתרה" }, 400, request, env);
        const existing = await env.DB.prepare("SELECT * FROM user_hide_rules WHERE user_id = ? AND rule_type = ? AND value = ? LIMIT 1")
          .bind(auth.uid, rt, val).first();
        if (existing) {
          return json({ ok: true, rule: existing, duplicate: true }, 200, request, env);
        }
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await env.DB.prepare("INSERT INTO user_hide_rules (id, user_id, rule_type, value, created_at) VALUES (?, ?, ?, ?, ?)")
          .bind(id, auth.uid, rt, val, now).run();
        return json({ ok: true, rule: { id, rule_type: rt, value: val, created_at: now } }, 200, request, env);
      }

      if (path.startsWith("/api/hide-rules/") && request.method === "DELETE") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const ruleId = path.split("/")[3];
        await env.DB.prepare("DELETE FROM user_hide_rules WHERE id = ? AND user_id = ?").bind(ruleId, auth.uid).run();
        return json({ ok: true }, 200, request, env);
      }

      // Server-side 30-CV Conversion Funnel Analytics
      if (path === "/api/analytics" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        const states = (await env.DB.prepare("SELECT * FROM user_job_state WHERE user_id = ?").bind(auth.uid).all()).results || [];
        const stageCounts = { saved: 0, applied: 0, screen: 0, interview: 0, offer: 0, rejected: 0, ghosted: 0 };
        const cvPerf = {};
        const todayIso = new Date().toISOString().slice(0, 10);
        let overdueFollowUps = 0;

        for (const s of states) {
          const st = VALID_STAGES.has(s.stage) ? s.stage : (s.applied ? "applied" : "new");
          if (stageCounts[st] !== undefined) stageCounts[st]++;
          if (s.follow_up_due_at && s.follow_up_due_at <= todayIso && ["applied", "screen", "interview"].includes(st)) {
            overdueFollowUps++;
          }
          if (s.applied && (s.sent_cv_filename || s.sent_cv_id)) {
            const key = s.sent_cv_filename || s.sent_cv_id;
            if (!cvPerf[key]) cvPerf[key] = { cv: key, applied: 0, screen: 0, interview: 0, offer: 0, rejected: 0, ghosted: 0 };
            cvPerf[key].applied++;
            if (["screen", "interview", "offer"].includes(st)) cvPerf[key].screen++;
            if (["interview", "offer"].includes(st)) cvPerf[key].interview++;
            if (st === "offer") cvPerf[key].offer++;
            if (st === "rejected") cvPerf[key].rejected++;
            if (st === "ghosted") cvPerf[key].ghosted++;
          }
        }
        return json({ stage_counts: stageCounts, overdue_follow_ups: overdueFollowUps, cv_performance: Object.values(cvPerf) }, 200, request, env);
      }

      // STRICT ADMIN-ONLY INGEST (supports X-Ingest-Key or Authorization: Bearer)
      if (path === "/api/ingest" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const body = await readBoundedJson(request, 524288);
        const list = Array.isArray(body) ? body : (body.jobs || body.new_jobs || []);
        const src = body.source || "ATS Harvester";
        const stats = await upsertJobsBatch(env, list, src);
        await env.DB.prepare(
          "INSERT INTO sync_runs (source, fetched, inserted, merged, status, error, ran_at) VALUES (?, ?, ?, ?, 'ok', '', ?)"
        ).bind(src, stats.fetched, stats.inserted, stats.merged, new Date().toISOString()).run();
        if (stats.inserted > 0 || stats.merged > 0) await purgePublicEdgeCaches(ctx);
        return json({ ok: true, ...stats }, 200, request, env);
      }

      // STRICT ADMIN-ONLY STAGE INBOX (v16.5.0 — GitHub Actions -> Gemini Curation Staging + Attribution Ledger)
      if (path === "/api/poller/stage-inbox" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        let body;
        try { body = await readBoundedJson(request, 524288); } catch { return json({ ok: false, error: "Invalid JSON body" }, 400, request, env); }
        const res = await handlePollerStageInbox(env, body);
        return json(res, 200, request, env);
      }

      // STRICT ADMIN-ONLY LIVENESS REPORT (v16.5.0 — Two-Strike Zero-False-Positive Liveness & Soft-404 Queue)
      if (path === "/api/poller/liveness-report" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        let body;
        try { body = await readBoundedJson(request, 524288); } catch { return json({ ok: false, error: "Invalid JSON body" }, 400, request, env); }
        const res = await handlePollerLivenessReport(env, ctx, body);
        return json(res, 200, request, env);
      }

      // STRICT ADMIN/BRIDGE-ONLY EXPORT FOR GEMINI STAGING HUB (Apps Script / Diagnostics)
      if (path === "/api/poller/export-for-gemini" && request.method === "GET") {
        if (!(await isValidBridgeOrIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        const res = await handlePollerExportForGemini(env);
        return json(res, 200, request, env);
      }

      // STRICT ADMIN/BRIDGE-ONLY MARK SYNCED (prevents duplicate rows in JobRadar_Poller_Staging_Hub)
      if (path === "/api/poller/mark-synced" && request.method === "POST") {
        if (!(await isValidBridgeOrIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        let body;
        try { body = await readBoundedJson(request, 262144); } catch { return json({ ok: false, error: "Invalid JSON body" }, 400, request, env); }
        const res = await handlePollerMarkSynced(env, body);
        return json(res, 200, request, env);
      }

      // STRICT ADMIN/BRIDGE-ONLY GEMINI ACK (v16.5.2 — Bidirectional Staging Sync keyed by canonical_key)
      if (path === "/api/poller/gemini-ack" && request.method === "POST") {
        if (!(await isValidBridgeOrIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        let body;
        try { body = await readBoundedJson(request, 262144); } catch { return json({ ok: false, error: "Invalid JSON body" }, 400, request, env); }
        const res = await handlePollerGeminiAck(env, body);
        return json(res, 200, request, env);
      }

      // STRICT ADMIN-ONLY POLLER DIFF (marks vanished ATS/Board roles archived with relative >=50% Circuit Breaker)
      if (path === "/api/poller/diff" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401, request, env);
        }
        let body;
        try {
          body = await readBoundedJson(request, 524288);
        } catch {
          return json({ ok: false, error: "Invalid JSON body" }, 400, request, env);
        }
        const rawVanished = body?.vanished_jobs;
        if (!Array.isArray(rawVanished)) {
          return json({ ok: false, error: "vanished_jobs must be an array" }, 400, request, env);
        }
        const seen = new Set();
        const uniqueIds = [];
        for (const item of rawVanished) {
          let val = "";
          if (typeof item === "string") val = item.trim();
          else if (item && typeof item === "object") val = String(item.id || item.url || "").trim();
          if (!val || seen.has(val)) continue;
          seen.add(val);
          uniqueIds.push(val);
          if (uniqueIds.length >= MAX_VANISHED_PER_CALL) break;
        }
        if (uniqueIds.length === 0) {
          return json({ ok: true, closed: 0, circuit_breaker: false }, 200, request, env);
        }
        const activeCountRow = await env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM jobs WHERE publish_status = 'published'"
        ).first();
        const activeCount = Number(activeCountRow?.cnt || 0);
        if (activeCount >= 20 && uniqueIds.length / activeCount >= 0.5) {
          return json(
            {
              ok: false,
              circuit_breaker: true,
              error: `Refusing to archive ${uniqueIds.length} of ${activeCount} published jobs (>=50%)`,
            },
            409,
            request,
            env
          );
        }
        const nowIso = new Date().toISOString();
        let archivedChanges = 0;
        for (let i = 0; i < uniqueIds.length; i += 30) {
          const chunk = uniqueIds.slice(i, i + 30);
          const stmts = chunk.map((ident) =>
            env.DB.prepare(
              `UPDATE jobs
               SET publish_status = 'archived', freshness = 'נסגרה/הוסרה', updated_at = ?
               WHERE (id = ? OR canonical_key = ? OR canonical_url = ? OR url = ?)
                 AND publish_status IN ('published', 'pending_enrich')`
            ).bind(nowIso, ident, ident.toLowerCase(), ident.toLowerCase(), ident)
          );
          const res = await env.DB.batch(stmts);
          for (const r of (res || [])) archivedChanges += Number(r?.meta?.changes || 0);
        }
        await purgePublicEdgeCaches(ctx);
        return json(
          {
            ok: true,
            closed: uniqueIds.length,
            archived_rows: archivedChanges,
            truncated: rawVanished.length > MAX_VANISHED_PER_CALL,
            circuit_breaker: false,
          },
          200,
          request,
          env,
          { "X-Cache-Status": "PURGED" }
        );
      }

      // Authenticated 1-Click Job Clipper from Chrome Extension v10.0.1
      if (path === "/api/jobs/clip" && request.method === "POST") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Unauthorized" }, 401, request, env);
        if (!(await checkRateLimit(env, `clip:${auth.uid}`, 30, 60 * 60 * 1000))) {
          return json({ error: "Rate limit exceeded for job clipping" }, 429, request, env);
        }
        const body = await readBoundedJson(request, 32768);
        if (!body.url || !body.title) return json({ error: "Missing url or title" }, 400, request, env);
        const item = {
          title: String(body.title).slice(0, 180),
          company: String(body.company || "Direct Employer").slice(0, 120),
          url: String(body.url).slice(0, 500),
          location: String(body.location || "Israel").slice(0, 120),
          source: String(body.source || "Extension Clipper v10").slice(0, 60),
          summary_he: String(body.description || "").slice(0, 400),
          freshness: "חדש: 24 שעות",
          published_date: new Date().toISOString().slice(0, 10)
        };
        const stats = await upsertJobsBatch(env, [item], item.source);
        if (stats.inserted > 0 || stats.merged > 0) await purgePublicEdgeCaches(ctx);
        return json({ ok: true, ...stats }, 200, request, env);
      }

      // STRICT ADMIN-ONLY Workers AI Plain-Hebrew Enrichment
      if (path === "/api/enrich/hebrew" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const limit = Math.max(1, Math.min(12, parseInt(url.searchParams.get("limit") || "10", 10) || 10));
        const res = await enrichJobsToPlainHebrewWithWorkersAI(env, limit, { forceSafetyNet: true });
        if (res.enriched > 0 || res.purged > 0) await purgePublicEdgeCaches(ctx);
        return json(res, res.ok ? 200 : 500, request, env);
      }

      // STRICT ADMIN-ONLY Catalog Normalization (v16.4.0: canonical company names, Non-CS Engineering isolation, & fresh logo sync)
      if (path === "/api/admin/normalize-catalog" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const now = new Date().toISOString();
        const rows = (await env.DB.prepare(
          "SELECT id, title, company, domain, summary_he, requirements_must FROM jobs WHERE publish_status IN ('published', 'pending_enrich')"
        ).all()).results || [];
        const stmts = [];
        let companiesFixed = 0;
        let domainsFixed = 0;
        const sampleChanges = [];
        for (const r of rows) {
          const oldComp = String(r.company || "").trim();
          const newComp = normalizeCanonicalCompanyName(oldComp);
          const oldDom = String(r.domain || "").trim();
          const newDom = normalizeCanonicalDomain(oldDom, r.title, `${r.summary_he || ""} ${r.requirements_must || ""}`, newComp);
          if (newComp !== oldComp || newDom !== oldDom) {
            if (newComp !== oldComp) companiesFixed++;
            if (newDom !== oldDom) domainsFixed++;
            if (sampleChanges.length < 40) {
              sampleChanges.push({
                id: r.id,
                title: r.title,
                company: newComp !== oldComp ? `${oldComp} -> ${newComp}` : oldComp,
                domain: newDom !== oldDom ? `${oldDom} -> ${newDom}` : oldDom,
              });
            }
            stmts.push(
              env.DB.prepare("UPDATE jobs SET company = ?, domain = ?, updated_at = ? WHERE id = ?")
                .bind(newComp, newDom, now, r.id)
            );
          }
        }
        for (let i = 0; i < stmts.length; i += 40) {
          await env.DB.batch(stmts.slice(i, i + 40));
        }
        const logoSync = await syncCompanyLogosCatalog(env, ctx, { allowEmpty: false });
        await purgePublicEdgeCaches(ctx);
        return json({
          ok: true,
          scanned: rows.length,
          updated_rows: stmts.length,
          companies_fixed: companiesFixed,
          domains_fixed: domainsFixed,
          logos_synced: logoSync?.count || 0,
          sample_changes: sampleChanges,
        }, 200, request, env);
      }

      // STRICT ADMIN-ONLY Pending-Enrich Queue Export (for Scheduled Gemini Tasks at $0)
      if (path === "/api/admin/pending-enrich" && request.method === "GET") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const limit = Math.max(1, Math.min(50, parseInt(url.searchParams.get("limit") || "25", 10) || 25));
        const todayUtc = new Date().toISOString().slice(0, 10);
        let aiQuotaPausedToday = false;
        try {
          const qRow = await env.DB.prepare("SELECT v FROM kv_meta WHERE k = ?").bind("ai_quota_exhausted_utc_day").first();
          if (qRow?.v === todayUtc) aiQuotaPausedToday = true;
        } catch {}
        const rows = await env.DB.prepare(
          `SELECT id, title, company, url, location, domain, level, scope, primary_source, summary_he, role_overview, requirements_must, updated_at
           FROM jobs WHERE publish_status = 'pending_enrich' ORDER BY updated_at DESC LIMIT ?`
        ).bind(limit).all();
        const jobs = rows.results || [];
        return json({ ok: true, count: jobs.length, ai_quota_paused_today: aiQuotaPausedToday, jobs }, 200, request, env);
      }

      // STRICT ADMIN-ONLY Apply Hebrew Enrichment Batch (from Scheduled Gemini Tasks at $0)
      if (path === "/api/admin/enrich-apply" && request.method === "POST") {
        if (!(await isValidIngestAuth(request, env))) {
          return json({ error: "Forbidden: valid X-Ingest-Key or Bearer token required" }, 403, request, env);
        }
        const body = await readBoundedJson(request, 262144);
        const items = Array.isArray(body?.items) ? body.items.slice(0, 30) : [];
        if (!items.length) return json({ ok: true, applied: 0, published: 0, rejected: 0 }, 200, request, env);
        const now = new Date().toISOString();
        const stmts = [];
        let published = 0;
        let rejected = 0;
        for (const item of items) {
          const jid = String(item?.id || "").trim();
          if (!jid) continue;
          if (String(item?.verdict || "").toLowerCase().trim() === "reject") {
            stmts.push(
              env.DB.prepare("UPDATE jobs SET publish_status = 'rejected', updated_at = ? WHERE id = ?").bind(now, jid)
            );
            rejected++;
            continue;
          }
          const cleanField = (val, maxLen) => (Array.isArray(val) ? val.join(" | ") : String(val || "")).replace(/\s+/g, " ").trim().slice(0, maxLen);
          const sumHe = cleanField(item.summary_he, 220);
          const ov = cleanField(item.role_overview, 900);
          const must = cleanField(item.requirements_must, 1200);
          const nice = cleanField(item.requirements_nice, 700);
          const reqSk = (Array.isArray(item.required_skills) ? item.required_skills.join(", ") : String(item.required_skills || "")).trim().slice(0, 300);
          const niceSk = (Array.isArray(item.nice_to_have_skills) ? item.nice_to_have_skills.join(", ") : String(item.nice_to_have_skills || "")).trim().slice(0, 250);
          const minYrs = Math.max(0, Math.min(2, parseInt(item.min_years_exp ?? 0, 10) || 0));
          const nextPub = isCompleteHebrewJob({ summary_he: sumHe, role_overview: ov, requirements_must: must })
            ? "published"
            : "pending_enrich";
          if (nextPub === "published") published++;
          stmts.push(
            env.DB.prepare(
              `UPDATE jobs
               SET summary_he = ?, role_overview = ?, requirements_must = ?, requirements_nice = ?,
                   required_skills = COALESCE(NULLIF(?, ''), required_skills),
                   nice_to_have_skills = COALESCE(NULLIF(?, ''), nice_to_have_skills),
                   min_years_exp = ?, publish_status = ?, updated_at = ?
               WHERE id = ?`
            ).bind(sumHe, ov, must, nice, reqSk, niceSk, minYrs, nextPub, now, jid)
          );
        }
        if (stmts.length) {
          await env.DB.batch(stmts);
          await purgePublicEdgeCaches(ctx);
        }
        return json({ ok: true, applied: stmts.length, published, rejected }, 200, request, env);
      }

      // Direct ATS & Public RSS On-Demand Harvest (?batch=0|1|2|3|4|5)
      if (path === "/api/sync/direct" && request.method === "POST") {
        const isAdmin = await isValidIngestAuth(request, env);
        const auth = await getAuthUser(request, env);
        if (!isAdmin && !auth) return json({ error: "Unauthorized" }, 401, request, env);
        if (!isAdmin && !(await checkRateLimit(env, "sync:direct:global", 2, 5 * 60 * 1000))) {
          return json({ error: "סנכרון ישיר בוצע בדקות האחרונות. נסה שוב בעוד מספר דקות." }, 429, request, env);
        }
        const bParam = url.searchParams.get("batch");
        const bIdx = bParam !== null ? parseInt(bParam, 10) : (Math.floor(Date.now() / (15 * 60 * 1000)) % DIRECT_HARVEST_BATCHES.length);
        const res = await harvestDirectSources(env, bIdx);
        if (res.inserted > 0 || res.merged > 0) await purgePublicEdgeCaches(ctx);
        return json(res, res.ok ? 200 : 500, request, env);
      }

      // Manual Gemini Sync (+ current Direct ATS batch)
      if (path === "/api/sync/gemini" && request.method === "POST") {
        const isAdmin = await isValidIngestAuth(request, env);
        const auth = await getAuthUser(request, env);
        if (!isAdmin && !auth) return json({ error: "Unauthorized" }, 401, request, env);
        if (!isAdmin && !(await checkRateLimit(env, "sync:gemini:global", 1, 5 * 60 * 1000))) {
          return json({ error: "סנכרון ידני בוצע בדקות האחרונות. נסה שוב בעוד 5 דקות." }, 429, request, env);
        }
        const autoBatch = Math.floor(Date.now() / (15 * 60 * 1000)) % DIRECT_HARVEST_BATCHES.length;
        // Run Sheet sync before Direct ATS sequentially to eliminate prune/upsert race conditions
        const jobsRes = await syncFromGeminiSheet(env, { force: true });
        const [profRes, directRes] = await Promise.all([
          syncCompletedProfilesFromBridge(env),
          harvestDirectSources(env, autoBatch),
        ]);
        if ((jobsRes.inserted || 0) + (jobsRes.merged || 0) + (jobsRes.prune?.pruned || 0) + (directRes.inserted || 0) + (directRes.merged || 0) > 0) {
          purgePublicEdgeCaches(ctx);
        }
        const res = {
          ...jobsRes,
          inserted: (jobsRes.inserted || 0) + (directRes.inserted || 0),
          merged: (jobsRes.merged || 0) + (directRes.merged || 0),
          direct_batch: directRes,
          profiles_synced: profRes.synced || 0,
        };
        return json(res, jobsRes.ok ? 200 : 500, request, env);
      }

      return json({ error: "Not found" }, 404, request, env);
    } catch (err) {
      return json({ error: String(err.message || err) }, 500, request, env);
    }
  },
};

export {
  normalizePrimarySource,
  normalizeCanonicalCompanyName,
  detectNonCsEngineeringDomain,
  classifyOfficialDomain,
  normalizeCanonicalDomain,
  parseDrushimHebrewJob,
  isCompleteHebrewJob,
  detectDisqualifyingSeniorityOrYoe,
  handlePollerStageInbox,
  handlePollerLivenessReport,
  handlePollerExportForGemini,
  handlePollerMarkSynced,
  handlePollerGeminiAck,
  enrichLogosWithDualOriginAliases,
};
