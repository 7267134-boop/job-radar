// Job Radar Copilot Pro v10.1 — MV3 Service Worker (Alerts, Batch Runner, Anti-Bot Rate Gate, CRM Sync)
importScripts("qa_defaults.js");

const S = globalThis.JR_SHARED_V10;
const STORAGE_KEYS = [
  "jr_profile_v98",
  "jr_qa_bank_v10",
  "jr_settings_v10",
  "jr_auth_v10",
  "jr_applied_v10",
  "jr_hide_rules_v10",
  "jr_search_presets_v10",
  "jr_seen_jobs_v10",
  "jr_unread_alerts_v10",
  "jr_batch_v10",
  "jr_rate_limit_v10",
  "jr_crm_outbox_v10",
  "jr_cv_cache_v10",
  "jr_active_job_v10",
  "jr_last_sync_v10"
];

function mergeQaBank(existingList, incomingList) {
  const byId = new Map();
  // Always keep canonical 34 defaults as the base
  for (const r of S.DEFAULT_QA_BANK) {
    if (r && r.id) byId.set(r.id, r);
  }
  for (const list of [existingList, incomingList]) {
    if (!Array.isArray(list)) continue;
    for (const r of list) {
      if (r && r.id) byId.set(r.id, r);
    }
  }
  // Keep custom/learned rules near the top while respecting cap 120
  return Array.from(byId.values()).slice(0, 120);
}

function matchesHideRuleExt(job, rule) {
  if (!rule || !rule.value) return false;
  const rt = String(rule.rule_type || "").toLowerCase();
  const valLow = S.normalizeText(rule.value);
  if (!valLow && rt !== "agency") return false;
  const compNorm = S.normalizeCompany(job.company || "");
  const titleNorm = S.normalizeText(job.title || "");
  const descNorm = S.normalizeText(`${job.title || ""} ${job.company || ""} ${job.summary_he || ""} ${job.description || ""}`);
  if (rt === "company") return compNorm.includes(S.normalizeCompany(rule.value));
  if (rt === "keyword") return descNorm.includes(valLow);
  if (rt === "agency") return /חברה חסויה|חברת השמה|מיקור חוץ|outsourcing|staffing|confidential|gotfriends|sqlink|nisha|ethosia|manpower|experis|cps jobs/i.test(`${job.company || ""} ${job.summary_he || ""}`);
  if (rt === "job_fingerprint") {
    const cleanU = S.cleanJobUrl(job.url || "").toLowerCase();
    const parts = String(rule.value).split("||").map((p) => p.trim().toLowerCase());
    if (parts.length >= 2 && parts[0] && parts[1]) {
      const urlHit = parts[2] && cleanU && cleanU === S.cleanJobUrl(parts[2]).toLowerCase();
      return urlHit || (compNorm.includes(S.normalizeCompany(parts[0])) && titleNorm.includes(S.normalizeText(parts[1])));
    }
    return (cleanU && cleanU === valLow) || (`${compNorm} ${titleNorm}`.includes(valLow));
  }
  return false;
}

// Ephemeral tab -> child frame IDs map (rebuilt automatically on frame ready)
const tabSubframes = new Map();

function getStore(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, (res) => resolve(res || {})));
}
function setStore(obj) {
  return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
}

async function ensureDefaults() {
  const st = await getStore(["jr_qa_bank_v10", "jr_settings_v10", "jr_rate_limit_v10"]);
  const patch = {};
  const mergedQa = mergeQaBank(st.jr_qa_bank_v10, null);
  if (!Array.isArray(st.jr_qa_bank_v10) || st.jr_qa_bank_v10.length < S.DEFAULT_QA_BANK.length) {
    patch.jr_qa_bank_v10 = mergedQa;
  }
  if (!st.jr_settings_v10) {
    patch.jr_settings_v10 = { ...S.DEFAULT_SETTINGS };
  }
  if (!st.jr_rate_limit_v10) {
    patch.jr_rate_limit_v10 = { hourlyTimestamps: [], dailyTimestamps: [], nextAllowedSubmitAt: 0, submittedHashes: {} };
  }
  if (Object.keys(patch).length) await setStore(patch);
  await scheduleAlarms();
}

async function scheduleAlarms() {
  const st = await getStore(["jr_settings_v10"]);
  const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
  const period = Math.max(5, Math.min(180, Number(cfg.pollIntervalMin) || 15));
  chrome.alarms.create("jr_poll_jobs", { periodInMinutes: period });
  chrome.alarms.create("jr_flush_outbox", { periodInMinutes: 3 });
}

chrome.runtime.onInstalled.addListener(() => { ensureDefaults(); });
chrome.runtime.onStartup.addListener(() => { ensureDefaults(); });

chrome.tabs.onRemoved.addListener(async (tabId) => {
  tabSubframes.delete(tabId);
  const st = await getStore(["jr_batch_v10"]);
  if (st.jr_batch_v10 && st.jr_batch_v10.status === "RUNNING" && st.jr_batch_v10.active_tab_id === tabId) {
    st.jr_batch_v10.active_tab_id = null;
    st.jr_batch_v10.status = "PAUSED";
    await setStore({ jr_batch_v10: st.jr_batch_v10 });
    await updateBadge();
  }
});

function isQuietHours(cfg) {
  if (!cfg.quietHoursEnabled) return false;
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hour12: false });
    const [hh, mm] = fmt.format(new Date()).split(":").map(Number);
    const nowMin = hh * 60 + mm;
    const [sh, sm] = String(cfg.quietStart || "22:00").split(":").map(Number);
    const [eh, em] = String(cfg.quietEnd || "08:00").split(":").map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    return startMin > endMin ? (nowMin >= startMin || nowMin < endMin) : (nowMin >= startMin && nowMin < endMin);
  } catch {
    return false;
  }
}

async function updateBadge() {
  const st = await getStore(["jr_unread_alerts_v10", "jr_batch_v10"]);
  const batch = st.jr_batch_v10;
  if (batch && batch.status === "RUNNING" && Array.isArray(batch.jobs) && batch.jobs.length) {
    chrome.action.setBadgeText({ text: `${batch.current_index + 1}/${batch.jobs.length}` });
    chrome.action.setBadgeBackgroundColor({ color: "#0284c7" });
    return;
  }
  const unread = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10.length : 0;
  chrome.action.setBadgeText({ text: unread > 0 ? String(Math.min(unread, 99)) : "" });
  chrome.action.setBadgeBackgroundColor({ color: "#0d9488" });
}

// Real-Time Job Alerts Polling (Cloudflare API ONLY — Zero Browser Scraping)
async function pollJobsForAlerts(manual = false) {
  const st = await getStore(["jr_profile_v98", "jr_settings_v10", "jr_auth_v10", "jr_seen_jobs_v10", "jr_unread_alerts_v10", "jr_applied_v10", "jr_hide_rules_v10"]);
  const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
  const prof = st.jr_profile_v98 || {};
  if (!manual && !cfg.alertsEnabled) return { ok: true, skipped: "disabled" };

  const auth = st.jr_auth_v10 || {};
  const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");
  const headers = {};
  let endpoint = `${apiBase}/api/jobs/public`;
  if (auth.token) {
    endpoint = `${apiBase}/api/jobs`;
    headers.Authorization = `Bearer ${auth.token}`;
  }

  let jobs = [];
  try {
    const resp = await fetch(endpoint, { headers });
    if (!resp.ok) {
      if (resp.status === 401 && auth.token) {
        const fallback = await fetch(`${apiBase}/api/jobs/public`);
        if (fallback.ok) {
          const data = await fallback.json();
          jobs = data.jobs || data || [];
        }
      } else {
        return { ok: false, status: resp.status };
      }
    } else {
      const data = await resp.json();
      jobs = data.jobs || data || [];
    }
  } catch (err) {
    return { ok: false, error: String(err) };
  }

  if (!Array.isArray(jobs)) jobs = [];
  const seenSet = new Set(Array.isArray(st.jr_seen_jobs_v10) ? st.jr_seen_jobs_v10 : []);
  const appliedList = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
  const appliedUrls = new Set(appliedList.map((a) => S.cleanJobUrl(a.url)));
  const hideRules = Array.isArray(st.jr_hide_rules_v10) ? st.jr_hide_rules_v10 : [];
  const originInput = (cfg.userCoords && Number.isFinite(Number(cfg.userCoords.lat))) ? cfg.userCoords : (cfg.userCity || prof.city || "lod");
  const prefDomains = Array.isArray(cfg.alertPreferredDomains) ? cfg.alertPreferredDomains.map((d) => String(d).toLowerCase()).filter(Boolean) : [];
  const workModes = Array.isArray(cfg.alertWorkModes) ? cfg.alertWorkModes.map((w) => String(w).toLowerCase()).filter(Boolean) : [];
  const levelsFilter = Array.isArray(cfg.alertLevels) ? cfg.alertLevels.map((l) => String(l).toLowerCase()).filter(Boolean) : [];

  const now = Date.now();
  const maxAgeMs = (Number(cfg.alertMaxAgeHours) || 24) * 3600000;
  const freshMatches = [];

  for (const j of jobs) {
    const jid = String(j.id || j.canonical_key || j.url || "");
    if (!jid || seenSet.has(jid)) continue;
    const cleanU = S.cleanJobUrl(j.url || "");
    if (appliedUrls.has(cleanU)) { seenSet.add(jid); continue; }

    if (hideRules.some((r) => matchesHideRuleExt(j, r))) { seenSet.add(jid); continue; }

    if (cfg.alertDirectOnly && !j.is_direct_ats) continue;

    if (prefDomains.length) {
      const cat = String(j.category || j.domain || "").toLowerCase();
      if (cat && !prefDomains.some((d) => cat.includes(d))) continue;
    }

    const workRaw = `${j.work_mode || ""} ${j.location || ""} ${j.title || ""}`.toLowerCase();
    const isRemote = /remote|מרחוק|מהבית/.test(workRaw);
    const isHybrid = /hybrid|היבריד/.test(workRaw);
    if (workModes.length) {
      const modeHit = workModes.some((w) =>
        (w === "remote" && isRemote) ||
        (w === "hybrid" && isHybrid) ||
        (w === "onsite" && !isRemote && !isHybrid)
      );
      if (!modeHit) continue;
    }

    if (levelsFilter.length) {
      const lvlRaw = `${j.level || ""} ${j.title || ""}`.toLowerCase();
      const lvlHit = levelsFilter.some((l) =>
        (l === "student" && /student|סטודנט/.test(lvlRaw)) ||
        (l === "intern" && /intern|מתמח|התמחות/.test(lvlRaw)) ||
        (l === "no_exp" && /no exp|entry|ללא ניסיון|ללא נסיון|0\s*[-–]\s*1/.test(lvlRaw)) ||
        (l === "junior" && /junior|ג'וניור|גוניור|0\s*[-–]\s*2|1\s*[-–]\s*2/.test(lvlRaw))
      );
      if (!lvlHit) continue;
    }

    const ts = Date.parse(j.published_date || j.created_at || j.updated_at || "");
    if (!Number.isNaN(ts) && (now - ts) > maxAgeMs) continue;

    const score = Number(j.match_score ?? j.score ?? 80);
    if (score < (Number(cfg.alertMinScore) || 75)) continue;

    const distKm = S.distanceFromOriginKm(originInput, j.location || "");
    if (!isRemote && distKm !== null && Number(cfg.alertMaxDistanceKm) > 0 && distKm > Number(cfg.alertMaxDistanceKm)) continue;

    seenSet.add(jid);
    freshMatches.push({
      id: jid,
      title: String(j.title || "משרה חדשה").slice(0, 120),
      company: String(j.company || "").slice(0, 80),
      location: String(j.location || "Israel").slice(0, 80),
      url: cleanU,
      score,
      distKm,
      discoveredAt: new Date().toISOString()
    });
  }

  // Ring buffer cap 2000
  const seenArr = Array.from(seenSet).slice(-2000);
  const unread = [...freshMatches, ...(Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [])].slice(0, 40);
  await setStore({
    jr_seen_jobs_v10: seenArr,
    jr_unread_alerts_v10: unread,
    jr_last_poll_v10: Date.now()
  });
  await updateBadge();

  if (freshMatches.length && !isQuietHours(cfg)) {
    const top = freshMatches[0];
    chrome.notifications.create(`jr_job::${top.id}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: freshMatches.length === 1
        ? `🎯 ${top.score}% התאמה • ${top.company}`
        : `🎯 ${freshMatches.length} משרות חדשות ב-Job Radar!`,
      message: `${top.title} (${top.location}${top.distKm != null ? ` • ~${top.distKm} ק"מ` : ""})`,
      buttons: [{ title: "פתח והגש עכשיו" }, { title: "הסתר" }],
      priority: top.score >= 85 ? 2 : 1
    });
  }

  return { ok: true, found: freshMatches.length, totalChecked: jobs.length };
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "jr_poll_jobs") pollJobsForAlerts(false);
  if (alarm.name === "jr_flush_outbox") flushCrmOutbox();
});

chrome.notifications.onButtonClicked.addListener(async (notifId, btnIdx) => {
  if (!notifId.startsWith("jr_job::")) return;
  const jid = notifId.slice("jr_job::".length);
  const st = await getStore(["jr_unread_alerts_v10"]);
  const list = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
  const item = list.find((x) => x.id === jid);
  const next = list.filter((x) => x.id !== jid);
  await setStore({ jr_unread_alerts_v10: next });
  await updateBadge();
  chrome.notifications.clear(notifId);

  if (btnIdx === 0 && item && item.url) {
    chrome.tabs.create({ url: item.url, active: true });
  }
});

chrome.notifications.onClicked.addListener(async (notifId) => {
  if (!notifId.startsWith("jr_job::")) return;
  const jid = notifId.slice("jr_job::".length);
  const st = await getStore(["jr_unread_alerts_v10"]);
  const list = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
  const item = list.find((x) => x.id === jid);
  await setStore({ jr_unread_alerts_v10: list.filter((x) => x.id !== jid) });
  await updateBadge();
  chrome.notifications.clear(notifId);
  if (item && item.url) chrome.tabs.create({ url: item.url, active: true });
});

// Layer 5: Atomic Anti-Bot Rate Cap & Cooldown Gate
async function handleSubmitTokenRequest(atsId, cleanUrl) {
  const st = await getStore(["jr_settings_v10", "jr_rate_limit_v10"]);
  const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
  if (!cfg.mode3Enabled || cfg.automationDial !== "safe_auto") {
    return { allowed: false, reason: "מצב 3 כבוי בהגדרות" };
  }
  if (!S.MODE3_ALLOWED_ATS.includes(atsId)) {
    return { allowed: false, reason: `אתר ${atsId} אינו מאושר למצב 3 (Direct ATS בלבד)` };
  }

  const rl = st.jr_rate_limit_v10 || { hourlyTimestamps: [], dailyTimestamps: [], nextAllowedSubmitAt: 0, submittedHashes: {} };
  const now = Date.now();
  rl.hourlyTimestamps = (rl.hourlyTimestamps || []).filter((t) => now - t < 3600000);
  rl.dailyTimestamps = (rl.dailyTimestamps || []).filter((t) => now - t < 86400000);

  if (rl.submittedHashes && rl.submittedHashes[cleanUrl] && now - rl.submittedHashes[cleanUrl] < 90 * 86400000) {
    return { allowed: false, reason: "כבר נשלחה הגשה לכתובת זו בעבר" };
  }
  if (now < (rl.nextAllowedSubmitAt || 0)) {
    const waitSec = Math.ceil((rl.nextAllowedSubmitAt - now) / 1000);
    return { allowed: false, reason: `זמן צינון אנטי-בוט פעיל (${waitSec} שניות)` };
  }
  if (rl.hourlyTimestamps.length >= (Number(cfg.mode3HourlyCap) || 5)) {
    return { allowed: false, reason: "הגעת למכסה השעתית הבטוחה" };
  }
  if (rl.dailyTimestamps.length >= (Number(cfg.mode3DailyCap) || 10)) {
    return { allowed: false, reason: "הגעת למכסה היומית הבטוחה" };
  }

  const minCd = Number(cfg.mode3CooldownMinMs) || 120000;
  const maxCd = Number(cfg.mode3CooldownMaxMs) || 300000;
  const cooldown = minCd + Math.floor(Math.random() * Math.max(1000, maxCd - minCd));

  rl.hourlyTimestamps.push(now);
  rl.dailyTimestamps.push(now);
  rl.nextAllowedSubmitAt = now + cooldown;
  rl.submittedHashes = rl.submittedHashes || {};
  rl.submittedHashes[cleanUrl] = now;
  await setStore({ jr_rate_limit_v10: rl });
  return { allowed: true, token: `jr_tok_${now}`, cooldownSec: Math.round(cooldown / 1000) };
}

// Forward updates to open Job Radar Web tabs
function broadcastToRadarTabs(payload) {
  chrome.tabs.query({ url: ["https://*.workers.dev/*", "https://*.pages.dev/*", "http://localhost:*/*", "http://127.0.0.1:*/*"] }, (tabs) => {
    for (const t of tabs || []) {
      chrome.tabs.sendMessage(t.id, { type: "JR_FORWARD_TO_WEB", payload }).catch(() => {});
    }
  });
}

// Flush CRM Outbox (Mark Applied + Clipped Jobs)
async function flushCrmOutbox() {
  const st = await getStore(["jr_crm_outbox_v10", "jr_auth_v10"]);
  const outbox = Array.isArray(st.jr_crm_outbox_v10) ? st.jr_crm_outbox_v10 : [];
  if (!outbox.length) return;
  const auth = st.jr_auth_v10 || {};
  if (!auth.token) return;
  const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");

  const remaining = [];
  for (const ev of outbox) {
    try {
      if (ev.kind === "MARK_APPLIED" && ev.job_id) {
        const r = await fetch(`${apiBase}/api/jobs/${encodeURIComponent(ev.job_id)}/state`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
          body: JSON.stringify({ stage: "applied", applied: true, sent_cv_filename: ev.sent_cv || "" })
        });
        if (!r.ok) remaining.push(ev);
      } else if (ev.kind === "CLIP_JOB" && ev.job) {
        const r = await fetch(`${apiBase}/api/jobs/clip`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
          body: JSON.stringify(ev.job)
        });
        if (!r.ok) remaining.push(ev);
      }
    } catch {
      remaining.push(ev);
    }
  }
  await setStore({ jr_crm_outbox_v10: remaining.slice(-100) });
}

// Batch Runner Tab Advancement (1 Tab at a Time)
async function openBatchCurrentJob(batch) {
  if (!batch || batch.status !== "RUNNING") return;
  if (batch.current_index >= batch.jobs.length) {
    batch.status = "COMPLETED";
    batch.active_tab_id = null;
    await setStore({ jr_batch_v10: batch });
    await updateBadge();
    broadcastToRadarTabs({ type: "JOB_RADAR_BATCH_STATUS", status: "COMPLETED", total: batch.jobs.length });
    return;
  }
  const job = batch.jobs[batch.current_index];
  await setStore({ jr_active_job_v10: job });
  if (batch.active_tab_id) {
    try {
      await chrome.tabs.update(batch.active_tab_id, { url: job.url, active: true });
    } catch {
      const created = await chrome.tabs.create({ url: job.url, active: true });
      batch.active_tab_id = created.id;
    }
  } else {
    const created = await chrome.tabs.create({ url: job.url, active: true });
    batch.active_tab_id = created.id;
  }
  await setStore({ jr_batch_v10: batch });
  await updateBadge();
}

// Find cached CV matching recommended filename (or default cached CV)
function pickCachedCv(cvCache, recommendedName) {
  const list = Array.isArray(cvCache) ? cvCache : [];
  if (!list.length) return null;
  if (recommendedName) {
    const needle = String(recommendedName).toLowerCase().replace(/\.pdf$/i, "");
    const hit = list.find((c) => String(c.filename || "").toLowerCase().replace(/\.pdf$/i, "").includes(needle));
    if (hit) return hit;
  }
  return list.find((c) => c.isDefault) || list[0];
}

// Main Message Router
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "JR_FRAME_READY" && sender.tab?.id != null) {
    if (!msg.isTop && sender.frameId > 0) {
      const set = tabSubframes.get(sender.tab.id) || new Set();
      set.add(sender.frameId);
      tabSubframes.set(sender.tab.id, set);
    }
    sendResponse({ ok: true });
    return;
  }

  if (msg.type === "JR_BROADCAST_SUBFRAME_FILL" && sender.tab?.id != null) {
    const frames = Array.from(tabSubframes.get(sender.tab.id) || []);
    if (!frames.length) { sendResponse({ filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false }); return; }
    Promise.all(frames.map((fid) =>
      chrome.tabs.sendMessage(sender.tab.id, { type: "JR_EXEC_FILL", fastMode: true }, { frameId: fid }).catch(() => null)
    )).then((results) => {
      const agg = { filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false };
      for (const r of results) {
        if (!r) continue;
        agg.filled += r.filled || 0;
        agg.review += r.review || 0;
        agg.honeypotsSkipped += r.honeypotsSkipped || 0;
        if (r.cvAttached) agg.cvAttached = true;
      }
      sendResponse(agg);
    });
    return true;
  }

  if (msg.type === "JR_SYNC_FROM_WEB") {
    getStore(["jr_qa_bank_v10", "jr_settings_v10", "jr_hide_rules_v10"]).then(async (cur) => {
      const syncedAt = Date.now();
      const patch = {
        jr_profile_v98: msg.profile,
        jr_last_sync_v10: syncedAt
      };
      // MERGE custom rules with canonical 34 defaults so nothing is ever erased!
      const mergedQa = mergeQaBank(cur.jr_qa_bank_v10, msg.qa_bank);
      patch.jr_qa_bank_v10 = mergedQa;
      if (msg.settings) {
        patch.jr_settings_v10 = { ...S.DEFAULT_SETTINGS, ...(cur.jr_settings_v10 || {}), ...msg.settings };
      }
      if (Array.isArray(msg.applied_jobs)) patch.jr_applied_v10 = msg.applied_jobs;
      if (Array.isArray(msg.hide_rules)) patch.jr_hide_rules_v10 = msg.hide_rules;
      if (Array.isArray(msg.search_presets)) patch.jr_search_presets_v10 = msg.search_presets.slice(0, 40);
      if (msg.active_job) patch.jr_active_job_v10 = msg.active_job;
      if (msg.auth_token || msg.api_base) {
        patch.jr_auth_v10 = { token: msg.auth_token || "", api_base: msg.api_base || S.DEFAULT_API_BASE, synced_at: syncedAt };
      }
      await setStore(patch);
      await scheduleAlarms();
      const hideCount = Array.isArray(patch.jr_hide_rules_v10) ? patch.jr_hide_rules_v10.length : (Array.isArray(cur.jr_hide_rules_v10) ? cur.jr_hide_rules_v10.length : 0);
      sendResponse({ ok: true, version: "10.1.0", qa_count: mergedQa.length, hide_count: hideCount, synced_at: syncedAt });
    });
    return true;
  }

  if (msg.type === "JR_SET_APPLY_CONTEXT" && msg.applyCtx) {
    setStore({
      jr_active_job_v10: {
        ...msg.applyCtx,
        saved_at: Date.now()
      }
    }).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "JR_GET_ACTIVE_CONTEXT") {
    getStore(["jr_profile_v98", "jr_qa_bank_v10", "jr_settings_v10", "jr_applied_v10", "jr_batch_v10", "jr_cv_cache_v10", "jr_active_job_v10"]).then((st) => {
      const cleanU = S.cleanJobUrl(msg.url || "");
      const applied = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
      const dup = applied.find((a) => S.cleanJobUrl(a.url) === cleanU) || null;
      const batch = st.jr_batch_v10 && st.jr_batch_v10.status === "RUNNING" && sender.tab?.id === st.jr_batch_v10.active_tab_id
        ? { active: true, index: st.jr_batch_v10.current_index, total: st.jr_batch_v10.jobs.length }
        : null;
      const activeJob = (batch && st.jr_batch_v10.jobs[st.jr_batch_v10.current_index]) || st.jr_active_job_v10 || null;
      const cvRec = pickCachedCv(st.jr_cv_cache_v10, activeJob?.recommended_cv || st.jr_profile_v98?.recommended_cv);

      sendResponse({
        ok: true,
        profile: st.jr_profile_v98 || null,
        qa_bank: st.jr_qa_bank_v10 || S.DEFAULT_QA_BANK,
        settings: { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) },
        active_context: activeJob,
        cv_record: cvRec,
        batch_meta: batch,
        duplicate_warning: dup
      });
    });
    return true;
  }

  if (msg.type === "JR_CHECK_DUPLICATE") {
    getStore(["jr_applied_v10"]).then((st) => {
      const cleanU = S.cleanJobUrl(msg.url || "");
      const applied = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
      const dup = applied.find((a) => S.cleanJobUrl(a.url) === cleanU);
      sendResponse({ duplicate: Boolean(dup), applied_at: dup?.applied_at || "", sent_cv: dup?.sent_cv || "" });
    });
    return true;
  }

  if (msg.type === "JR_REQUEST_SUBMIT_TOKEN") {
    handleSubmitTokenRequest(msg.ats, S.cleanJobUrl(msg.url || "")).then(sendResponse);
    return true;
  }

  if (msg.type === "JR_MARK_APPLIED") {
    getStore(["jr_applied_v10", "jr_crm_outbox_v10"]).then(async (st) => {
      const applied = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
      const entry = {
        job_id: msg.job_id || "",
        url: S.cleanJobUrl(msg.url || ""),
        title: msg.title || "",
        company: msg.company || "",
        sent_cv: msg.sent_cv || "",
        applied_at: new Date().toISOString().slice(0, 10)
      };
      const filtered = applied.filter((a) => S.cleanJobUrl(a.url) !== entry.url);
      filtered.unshift(entry);
      const outbox = Array.isArray(st.jr_crm_outbox_v10) ? st.jr_crm_outbox_v10 : [];
      outbox.push({ kind: "MARK_APPLIED", ...entry });
      await setStore({ jr_applied_v10: filtered.slice(0, 1000), jr_crm_outbox_v10: outbox.slice(-100) });
      broadcastToRadarTabs({ type: "JOB_RADAR_APPLY_UPDATE", ...entry });
      flushCrmOutbox();
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "JR_CLIP_JOB") {
    getStore(["jr_crm_outbox_v10"]).then(async (st) => {
      const outbox = Array.isArray(st.jr_crm_outbox_v10) ? st.jr_crm_outbox_v10 : [];
      outbox.push({ kind: "CLIP_JOB", job: msg.job });
      await setStore({ jr_crm_outbox_v10: outbox.slice(-100) });
      broadcastToRadarTabs({ type: "JOB_RADAR_JOB_CLIPPED", job: msg.job });
      await flushCrmOutbox();
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "JR_ADD_QA_RULE") {
    getStore(["jr_qa_bank_v10"]).then(async (st) => {
      const bank = Array.isArray(st.jr_qa_bank_v10) && st.jr_qa_bank_v10.length ? st.jr_qa_bank_v10 : [...S.DEFAULT_QA_BANK];
      bank.unshift(msg.rule);
      await setStore({ jr_qa_bank_v10: bank.slice(0, 120) });
      sendResponse({ ok: true, count: bank.length });
    });
    return true;
  }

  if (msg.type === "JR_START_BATCH") {
    const jobs = Array.isArray(msg.jobs) ? msg.jobs.filter((j) => j && j.url).slice(0, 25) : [];
    if (!jobs.length) { sendResponse({ ok: false, error: "אין משרות בתור" }); return; }
    const batch = {
      batch_id: "batch_" + Date.now(),
      status: "RUNNING",
      jobs,
      current_index: 0,
      active_tab_id: null,
      started_at: new Date().toISOString()
    };
    setStore({ jr_batch_v10: batch }).then(async () => {
      await openBatchCurrentJob(batch);
      sendResponse({ ok: true, total: jobs.length });
    });
    return true;
  }

  if (msg.type === "JR_BATCH_ACTION") {
    getStore(["jr_batch_v10"]).then(async (st) => {
      const batch = st.jr_batch_v10;
      if (!batch) { sendResponse({ ok: false }); return; }
      if (msg.action === "NEXT") {
        batch.current_index++;
        batch.status = "RUNNING";
        await openBatchCurrentJob(batch);
      } else if (msg.action === "PAUSE") {
        batch.status = "PAUSED";
        await setStore({ jr_batch_v10: batch });
        await updateBadge();
      } else if (msg.action === "RESUME") {
        batch.status = "RUNNING";
        await openBatchCurrentJob(batch);
      } else if (msg.action === "CANCEL") {
        batch.status = "CANCELLED";
        batch.active_tab_id = null;
        await setStore({ jr_batch_v10: batch });
        await updateBadge();
      }
      sendResponse({ ok: true, batch });
    });
    return true;
  }

  if (msg.type === "JR_POLL_NOW") {
    pollJobsForAlerts(true).then(sendResponse);
    return true;
  }

  if (msg.type === "JR_UPDATE_SETTINGS") {
    getStore(["jr_settings_v10"]).then(async (st) => {
      const merged = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}), ...(msg.settings || {}) };
      await setStore({ jr_settings_v10: merged });
      await scheduleAlarms();
      sendResponse({ ok: true, settings: merged });
    });
    return true;
  }
});
