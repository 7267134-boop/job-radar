// Job Radar Copilot Pro v10.5 — MV3 Service Worker (IndexedDB Large-PDF Vault, Direct Google Drive Sync, 52+ Bilingual Q&A, Since-Last-Ack Alerts, Anti-Bot Gate)
importScripts("qa_defaults.js");

const S = globalThis.JR_SHARED_V10;
const STORAGE_KEYS = [
  "jr_profile_v98",
  "jr_qa_bank_v10",
  "jr_qa_bank_ver_v10",
  "jr_settings_v10",
  "jr_auth_v10",
  "jr_applied_v10",
  "jr_hide_rules_v10",
  "jr_search_presets_v10",
  "jr_seen_jobs_v10",
  "jr_unread_alerts_v10",
  "jr_unseen_badge_ids_v10",
  "jr_last_ack_at_v10",
  "jr_notif_stats_v10",
  "jr_batch_v10",
  "jr_rate_limit_v10",
  "jr_crm_outbox_v10",
  "jr_cv_cache_v10",
  "jr_cv_vault_meta_v10",
  "jr_synced_cvs_v10",
  "jr_active_job_v10",
  "jr_last_sync_v10",
  "jr_company_logos_v10",
  "jr_company_logos_synced_day_v10"
];

function getIsraelHourMinute() {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date());
    const h = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10) || 0;
    const m = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10) || 0;
    return { hour: h, minute: m };
  } catch {
    const d = new Date();
    return { hour: (d.getUTCHours() + 2) % 24, minute: d.getUTCMinutes() };
  }
}

async function syncCompanyLogosCache(force = false) {
  const st = await getStore(["jr_auth_v10", "jr_company_logos_v10", "jr_company_logos_synced_day_v10"]);
  const today = getIsraelDateKey();
  const hm = getIsraelHourMinute();
  const hasCache = st.jr_company_logos_v10 && st.jr_company_logos_v10.logos && Object.keys(st.jr_company_logos_v10.logos).length > 0;
  const after0545 = hm.hour > 5 || (hm.hour === 5 && hm.minute >= 45);
  if (!force && hasCache && (st.jr_company_logos_synced_day_v10 === today || !after0545)) {
    return { ok: true, skipped: true, count: Object.keys(st.jr_company_logos_v10.logos).length };
  }
  const auth = st.jr_auth_v10 || {};
  const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");
  try {
    const r = await fetch(`${apiBase}/api/company-logos`);
    if (!r.ok) return { ok: false, status: r.status };
    const data = await r.json();
    if (data && data.logos && Object.keys(data.logos).length > 0) {
      await setStore({
        jr_company_logos_v10: { logos: data.logos, syncedAt: Date.now(), count: Object.keys(data.logos).length },
        jr_company_logos_synced_day_v10: today
      });
      return { ok: true, count: Object.keys(data.logos).length };
    }
    return { ok: false, error: "empty" };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

// ===== Fast IndexedDB Vault for Large PDF Binaries (up to 15 MB per file, zero chrome.storage.local bloat) =====
const IDB_NAME = "JobRadarExtPdfVaultV1";
const IDB_STORE = "pdfs";

function openPdfIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutPdf(rec) {
  const db = await openPdfIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(rec);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetPdf(id) {
  const db = await openPdfIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDeletePdf(id) {
  const db = await openPdfIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

function arrayBufferToDataUrl(buf, mime = "application/pdf") {
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let bin = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

async function downloadCvFromDriveToVault(cvMeta) {
  if (!cvMeta || !cvMeta.id) return { ok: false, error: "מזהה קובץ חסר" };
  const st = await getStore(["jr_auth_v10", "jr_cv_vault_meta_v10"]);
  const auth = st.jr_auth_v10 || {};
  if (!auth.token) return { ok: false, error: "אין חיבור לחשבון — פתח את אתר Job Radar והתחבר פעם אחת." };
  const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");
  try {
    const r = await fetch(`${apiBase}/api/cvs/${encodeURIComponent(cvMeta.id)}/download`, {
      headers: { Authorization: `Bearer ${auth.token}` }
    });
    if (!r.ok) {
      let msg = `HTTP ${r.status}`;
      try { const j = await r.json(); if (j?.error) msg = j.error; } catch {}
      return { ok: false, error: msg };
    }
    const buf = await r.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > 15 * 1024 * 1024) {
      return { ok: false, error: "גודל הקובץ לא תקין (ריק או מעל 15MB)" };
    }
    const base64 = arrayBufferToDataUrl(buf, "application/pdf");
    const entryId = String(cvMeta.id);
    await idbPutPdf({
      id: entryId,
      filename: cvMeta.filename || "CV.pdf",
      size: buf.byteLength,
      mime: "application/pdf",
      source: "drive",
      base64,
      savedAt: Date.now()
    });
    const metaList = Array.isArray(st.jr_cv_vault_meta_v10) ? [...st.jr_cv_vault_meta_v10] : [];
    const filtered = metaList.filter((m) => String(m.id) !== entryId);
    const hasDef = filtered.some((m) => m.isDefault);
    filtered.unshift({
      id: entryId,
      filename: cvMeta.filename || "CV.pdf",
      size: buf.byteLength,
      source: "drive",
      drive_file_id: cvMeta.drive_file_id || "",
      isDefault: Boolean(cvMeta.is_default) || !hasDef,
      savedAt: Date.now()
    });
    await setStore({ jr_cv_vault_meta_v10: filtered.slice(0, 35) });
    return { ok: true, id: entryId, filename: cvMeta.filename || "CV.pdf", size: buf.byteLength, base64 };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

async function refreshUserAndCvsFromApi() {
  const st = await getStore(["jr_auth_v10", "jr_profile_v98"]);
  const auth = st.jr_auth_v10 || {};
  if (!auth.token) return { ok: false, error: "פתח את אתר Job Radar והתחבר פעם אחת כדי לקשר את החשבון." };
  const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");
  const headers = { Authorization: `Bearer ${auth.token}` };
  try {
    const [meResp, cvsResp] = await Promise.all([
      fetch(`${apiBase}/api/auth/me`, { headers }),
      fetch(`${apiBase}/api/cvs`, { headers })
    ]);
    if (meResp.status === 401 || cvsResp.status === 401) {
      return { ok: false, error: "פג תוקף החיבור — פתח את אתר Job Radar והתחבר מחדש." };
    }
    const patch = { jr_last_sync_v10: Date.now() };
    let profName = "";
    let cvsCount = 0;
    if (meResp.ok) {
      const meData = await meResp.json();
      const serverProf = meData?.user?.profile || {};
      const mergedProf = {
        ...(st.jr_profile_v98 || {}),
        ...serverProf,
        full_name: serverProf.full_name || meData?.user?.name || st.jr_profile_v98?.full_name || "",
        email: serverProf.email || meData?.user?.email || st.jr_profile_v98?.email || "",
        updated_at: Date.now()
      };
      patch.jr_profile_v98 = mergedProf;
      profName = mergedProf.full_name || mergedProf.email || "";
    }
    if (cvsResp.ok) {
      const cvData = await cvsResp.json();
      const rawCvs = Array.isArray(cvData?.cvs) ? cvData.cvs : [];
      const mapped = rawCvs.slice(0, 30).map((c) => ({
        id: String(c.id || ""),
        filename: String(c.filename || "CV.pdf"),
        drive_file_id: String(c.drive_file_id || ""),
        source: c.drive_file_id ? "drive" : "local",
        is_default: Boolean(Number(c.is_default || 0) === 1 || c.is_default === true),
        size_bytes: Number(c.size_bytes || 0),
        track_id: String(c.track_id || ""),
        analysis_status: String(c.analysis_status || "")
      }));
      patch.jr_synced_cvs_v10 = mapped;
      cvsCount = mapped.length;
    }
    await setStore(patch);
    return { ok: true, profileName: profName, cvsCount };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

async function resolveBestCvBinary(recommendedName, st) {
  const metaList = Array.isArray(st.jr_cv_vault_meta_v10) ? st.jr_cv_vault_meta_v10 : [];
  const legacyList = Array.isArray(st.jr_cv_cache_v10) ? st.jr_cv_cache_v10 : [];
  const syncedCvs = Array.isArray(st.jr_synced_cvs_v10) ? st.jr_synced_cvs_v10 : [];
  const needle = recommendedName ? String(recommendedName).toLowerCase().replace(/\.pdf$/i, "") : "";

  // 1. Check fast IndexedDB vault
  if (metaList.length) {
    const chosen = (needle && metaList.find((m) => String(m.filename || "").toLowerCase().replace(/\.pdf$/i, "").includes(needle)))
      || metaList.find((m) => m.isDefault)
      || metaList[0];
    if (chosen) {
      try {
        const rec = await idbGetPdf(String(chosen.id));
        if (rec && rec.base64) return { filename: rec.filename, mime: rec.mime || "application/pdf", base64: rec.base64, size: rec.size || 0, source: rec.source || "local" };
      } catch {}
    }
  }

  // 2. Fallback to legacy chrome.storage.local cache
  const leg = pickCachedCv(legacyList, recommendedName);
  if (leg && leg.base64) return leg;

  // 3. On-demand direct pull from Google Drive if synced & authenticated
  if (st.jr_auth_v10?.token && syncedCvs.length) {
    const drvMatch = (needle && syncedCvs.find((c) => c.drive_file_id && String(c.filename || "").toLowerCase().replace(/\.pdf$/i, "").includes(needle)))
      || syncedCvs.find((c) => c.drive_file_id && c.is_default)
      || syncedCvs.find((c) => c.drive_file_id);
    if (drvMatch) {
      const dl = await downloadCvFromDriveToVault(drvMatch);
      if (dl.ok && dl.base64) {
        return { filename: dl.filename, mime: "application/pdf", base64: dl.base64, size: dl.size, source: "drive" };
      }
    }
  }
  return null;
}

function getIsraelDateKey() {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function classifyParentDomainExt(job) {
  if (S && typeof S.classifyJobTaxonomy === "function") {
    return S.classifyJobTaxonomy(job).parentId;
  }
  return job?.parent_domain || "dev";
}

function mergeQaBank(existingList, incomingList) {
  if (S && typeof S.mergeQaBankCanonical === "function") {
    return S.mergeQaBankCanonical(existingList, incomingList);
  }
  const byId = new Map();
  for (const r of S.DEFAULT_QA_BANK) if (r && r.id) byId.set(r.id, r);
  return Array.from(byId.values());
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

function jobMatchesPreferences(j, cfg, originInput, hideRules, appliedUrls) {
  const cleanU = S.cleanJobUrl(j.url || "");
  if (appliedUrls && appliedUrls.has(cleanU)) return { ok: false, markSeen: true };
  if (hideRules && hideRules.some((r) => matchesHideRuleExt(j, r))) return { ok: false, markSeen: true };
  if (cfg.alertDirectOnly && !j.is_direct_ats) return { ok: false };

  const parentDom = j.parent_domain || classifyParentDomainExt(j);
  const prefDomains = Array.isArray(cfg.alertPreferredDomains) ? cfg.alertPreferredDomains.map((d) => String(d).toLowerCase()).filter(Boolean) : [];
  if (prefDomains.length) {
    const cat = `${j.category || ""} ${j.domain || ""} ${parentDom}`.toLowerCase();
    if (!prefDomains.some((d) => cat.includes(d) || d === parentDom)) return { ok: false };
  }

  const workRaw = `${j.work_mode || ""} ${j.location || ""} ${j.title || ""}`.toLowerCase();
  const isRemote = /remote|מרחוק|מהבית/.test(workRaw);
  const isHybrid = /hybrid|היבריד/.test(workRaw);
  const workModes = Array.isArray(cfg.alertWorkModes) ? cfg.alertWorkModes.map((w) => String(w).toLowerCase()).filter(Boolean) : [];
  if (workModes.length) {
    const modeHit = workModes.some((w) =>
      (w === "remote" && isRemote) ||
      (w === "hybrid" && isHybrid) ||
      (w === "onsite" && !isRemote && !isHybrid)
    );
    if (!modeHit) return { ok: false };
  }

  const levelsFilter = Array.isArray(cfg.alertLevels) ? cfg.alertLevels.map((l) => String(l).toLowerCase()).filter(Boolean) : [];
  if (levelsFilter.length) {
    const lvlRaw = `${j.level || ""} ${j.title || ""}`.toLowerCase();
    const lvlHit = levelsFilter.some((l) =>
      (l === "student" && /student|סטודנט/.test(lvlRaw)) ||
      (l === "intern" && /intern|מתמח|התמחות/.test(lvlRaw)) ||
      (l === "no_exp" && /no exp|entry|ללא ניסיון|ללא נסיון|0\s*[-–]\s*1/.test(lvlRaw)) ||
      (l === "junior" && /junior|ג'וניור|גוניור|0\s*[-–]\s*2|1\s*[-–]\s*2/.test(lvlRaw))
    );
    if (!lvlHit) return { ok: false };
  }

  const hay = `${j.title || ""} ${j.company || ""} ${j.domain || ""} ${j.required_skills || ""} ${j.summary_he || ""} ${j.requirements_must || ""} ${j.role_overview || ""}`.toLowerCase();
  const excludeKws = Array.isArray(cfg.alertExcludeKeywords) ? cfg.alertExcludeKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean) : [];
  if (excludeKws.length && excludeKws.some((kw) => hay.includes(kw))) {
    return { ok: false };
  }
  const includeKws = Array.isArray(cfg.alertIncludeKeywords) ? cfg.alertIncludeKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean) : [];
  if (includeKws.length && !includeKws.some((kw) => hay.includes(kw))) {
    return { ok: false };
  }

  const score = Number(j.match_score ?? j.score ?? 80);
  const minScore = cfg.alertHighMatchOnly ? Math.max(Number(cfg.alertMinScore || 70), Number(cfg.highMatchThreshold || 80)) : Number(cfg.alertMinScore || 70);
  if (score < minScore) return { ok: false };

  const alertTypes = Array.isArray(cfg.alertTypes) ? cfg.alertTypes.map((t) => String(t).toLowerCase()).filter(Boolean) : [];
  if (alertTypes.length) {
    const hiThresh = Number(cfg.highMatchThreshold || 80);
    const lvlRawT = `${j.level || ""} ${j.title || ""}`.toLowerCase();
    const isStud = /student|סטודנט|intern|מתמח/.test(lvlRawT);
    const typeOk = alertTypes.some((t) =>
      (t === "high_match" && score >= hiThresh) ||
      (t === "direct" && Boolean(j.is_direct_ats)) ||
      (t === "student" && isStud) ||
      (t === "remote" && isRemote)
    );
    if (!typeOk) return { ok: false };
  }

  const distKm = j.distKm !== undefined ? j.distKm : S.distanceFromOriginKm(originInput, j.location || "");
  if (!isRemote && distKm !== null && Number(cfg.alertMaxDistanceKm) > 0 && distKm > Number(cfg.alertMaxDistanceKm)) {
    return { ok: false };
  }

  return { ok: true, parentDom, score, distKm, cleanU };
}

// Ephemeral tab -> child frame IDs map backed by chrome.storage.session (survives MV3 Service Worker sleep!)
const tabSubframes = new Map();
const tabTopMeta = new Map();

async function setTopTabMeta(tabId, meta) {
  if (tabId == null) return;
  tabTopMeta.set(tabId, meta);
  try {
    if (chrome.storage.session) await chrome.storage.session.set({ [`jr_top_${tabId}`]: meta });
  } catch {}
}

async function getTopTabMeta(tabId) {
  if (tabId == null) return null;
  if (tabTopMeta.has(tabId)) return tabTopMeta.get(tabId);
  try {
    if (chrome.storage.session) {
      const k = `jr_top_${tabId}`;
      const res = await chrome.storage.session.get([k]);
      if (res?.[k]) { tabTopMeta.set(tabId, res[k]); return res[k]; }
    }
  } catch {}
  return null;
}

async function addSubframeId(tabId, frameId) {
  if (tabId == null || !frameId || frameId <= 0) return;
  const set = tabSubframes.get(tabId) || new Set();
  set.add(frameId);
  tabSubframes.set(tabId, set);
  try {
    if (chrome.storage.session) {
      const key = `jr_sf_${tabId}`;
      await chrome.storage.session.set({ [key]: Array.from(set) });
    }
  } catch {}
}

async function getSubframeIds(tabId) {
  const mem = tabSubframes.get(tabId);
  if (mem && mem.size) return Array.from(mem);
  try {
    if (chrome.storage.session) {
      const key = `jr_sf_${tabId}`;
      const res = await chrome.storage.session.get([key]);
      if (Array.isArray(res?.[key]) && res[key].length) {
        tabSubframes.set(tabId, new Set(res[key]));
        return res[key];
      }
    }
  } catch {}
  return [];
}

async function clearSubframeIds(tabId) {
  tabSubframes.delete(tabId);
  tabTopMeta.delete(tabId);
  try {
    if (chrome.storage.session) await chrome.storage.session.remove([`jr_sf_${tabId}`, `jr_top_${tabId}`]);
  } catch {}
}

function getStore(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, (res) => resolve(res || {})));
}
function setStore(obj) {
  return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
}

async function ensureDefaults() {
  const st = await getStore(["jr_qa_bank_v10", "jr_qa_bank_ver_v10", "jr_settings_v10", "jr_rate_limit_v10"]);
  const patch = {};
  const mergedQa = mergeQaBank(st.jr_qa_bank_v10, null);
  if (st.jr_qa_bank_ver_v10 !== S.VERSION || !Array.isArray(st.jr_qa_bank_v10) || st.jr_qa_bank_v10.length < S.DEFAULT_QA_BANK.length) {
    patch.jr_qa_bank_v10 = mergedQa;
    patch.jr_qa_bank_ver_v10 = S.VERSION;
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
  const period = Math.max(1, Math.min(180, Number(cfg.pollIntervalMin) || 15));
  chrome.alarms.create("jr_poll_jobs", { periodInMinutes: period });
  chrome.alarms.create("jr_flush_outbox", { periodInMinutes: 3 });
}

chrome.runtime.onInstalled.addListener(() => { ensureDefaults(); });
chrome.runtime.onStartup.addListener(() => { ensureDefaults(); });

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await clearSubframeIds(tabId);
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
  const st = await getStore(["jr_unseen_badge_ids_v10", "jr_batch_v10"]);
  const batch = st.jr_batch_v10;
  if (batch && batch.status === "RUNNING" && Array.isArray(batch.jobs) && batch.jobs.length) {
    chrome.action.setBadgeText({ text: `${batch.current_index + 1}/${batch.jobs.length}` });
    chrome.action.setBadgeBackgroundColor({ color: "#0284c7" });
    return;
  }
  const unseenCount = Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10.length : 0;
  chrome.action.setBadgeText({ text: unseenCount > 0 ? String(Math.min(unseenCount, 99)) : "" });
  chrome.action.setBadgeBackgroundColor({ color: "#f97316" });
}

// Real-Time Job Alerts Polling (Cloudflare API ONLY — Zero Browser Scraping — Strictly Since Last Ack!)
async function pollJobsForAlerts(manual = false, opts = {}) {
  const suppressNotif = Boolean(opts && opts.suppressNotif);
  const markSeen = Boolean(opts && opts.markSeen);
  const st = await getStore([
    "jr_profile_v98", "jr_settings_v10", "jr_auth_v10", "jr_seen_jobs_v10",
    "jr_unread_alerts_v10", "jr_unseen_badge_ids_v10", "jr_applied_v10", "jr_hide_rules_v10",
    "jr_last_ack_at_v10", "jr_notif_stats_v10"
  ]);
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
  let fetchError = "";
  const fetchJsonJobs = async (url, reqHeaders = {}) => {
    const r = await fetch(url, { headers: reqHeaders });
    if (!r.ok) {
      const e = new Error(`HTTP ${r.status}`);
      e.status = r.status;
      throw e;
    }
    const data = await r.json();
    const arr = data?.jobs || data;
    return Array.isArray(arr) ? arr : [];
  };

  try {
    jobs = await fetchJsonJobs(endpoint, headers);
  } catch (err) {
    fetchError = String(err?.message || err);
    // Always fall back cleanly to the public feed if authenticated /api/jobs fails (expired token, 401/403/5xx, etc.)
    const fallbackBases = Array.from(new Set([apiBase, String(S.DEFAULT_API_BASE || "").replace(/\/+$/, "")].filter(Boolean)));
    let recovered = false;
    for (const fbBase of fallbackBases) {
      const fbUrl = `${fbBase}/api/jobs/public`;
      if (fbUrl === endpoint && !headers.Authorization) continue;
      try {
        jobs = await fetchJsonJobs(fbUrl);
        recovered = true;
        fetchError = "";
        break;
      } catch (fbErr) {
        fetchError = String(fbErr?.message || fbErr);
      }
    }
    if (!recovered) {
      return { ok: false, status: err?.status || 0, error: fetchError || "fetch_failed" };
    }
  }

  if (!Array.isArray(jobs)) jobs = [];
  const seenSet = new Set(Array.isArray(st.jr_seen_jobs_v10) ? st.jr_seen_jobs_v10 : []);
  const appliedList = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
  const appliedUrls = new Set(appliedList.map((a) => S.cleanJobUrl(a.url)));
  const hideRules = Array.isArray(st.jr_hide_rules_v10) ? st.jr_hide_rules_v10 : [];
  const originInput = (cfg.userCoords && Number.isFinite(Number(cfg.userCoords.lat))) ? cfg.userCoords : (cfg.userCity || prof.city || "lod");

  const now = Date.now();
  const maxAgeMs = (Number(cfg.alertMaxAgeHours) || 48) * 3600000;
  const lastAckAt = Number(st.jr_last_ack_at_v10 || 0);
  const enforceSinceAck = cfg.onlySinceLastAck !== false && lastAckAt > 0;
  const freshMatches = [];

  for (const j of jobs) {
    const jid = String(j.id || j.canonical_key || j.url || "");
    if (!jid || seenSet.has(jid)) continue;

    // Strictly count ONLY jobs added AFTER last acknowledgement click when enabled!
    const firstSeenTs = Date.parse(j.first_seen_at || j.created_at || j.published_date || j.updated_at || "");
    if (enforceSinceAck) {
      if (Number.isNaN(firstSeenTs) || firstSeenTs <= lastAckAt) continue;
    } else if (!Number.isNaN(firstSeenTs) && (now - firstSeenTs) > maxAgeMs) {
      continue;
    }

    const check = jobMatchesPreferences(j, cfg, originInput, hideRules, appliedUrls);
    if (!check.ok) {
      if (check.markSeen) seenSet.add(jid);
      continue;
    }

    const { parentDom, score, distKm, cleanU } = check;
    seenSet.add(jid);
    freshMatches.push({
      id: jid,
      title: String(j.title || "משרה חדשה").slice(0, 140),
      company: String(j.company || "").slice(0, 90),
      location: String(j.location || "Israel").slice(0, 80),
      work_mode: String(j.work_mode || "").slice(0, 40),
      level: String(j.level || "").slice(0, 50),
      domain: String(j.domain || "").slice(0, 70),
      parent_domain: parentDom,
      scope: String(j.scope || "").slice(0, 40),
      min_years_exp: Number(j.min_years_exp ?? 0),
      first_seen_at: String(j.first_seen_at || j.published_date || "").slice(0, 32),
      published_date: String(j.published_date || "").slice(0, 20),
      summary_he: String(j.summary_he || "").replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "").slice(0, 320),
      role_overview: String(j.role_overview || "").replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "").slice(0, 700),
      requirements_must: String(j.requirements_must || "").replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "").slice(0, 900),
      requirements_nice: String(j.requirements_nice || "").replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "").slice(0, 450),
      required_skills: String(j.required_skills || "").slice(0, 260),
      primary_source: String(j.primary_source || (Array.isArray(j.sources) ? j.sources[0] : "") || "").slice(0, 60),
      is_direct_ats: Boolean(j.is_direct_ats),
      agency_flag: Boolean(j.agency_flag),
      access_tier: Number(j.access_tier || 0),
      repost_count: Number(j.repost_count || 1),
      updated_at: String(j.updated_at || "").slice(0, 32),
      url: cleanU,
      score,
      distKm,
      discoveredAt: new Date().toISOString()
    });
  }

  // Ring buffer cap 2000; store up to 80 rich job items in unread inbox
  const seenArr = Array.from(seenSet).slice(-2000);
  const existingUnread = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
  const seenUnreadIds = new Set();
  const unread = [];
  for (const item of [...freshMatches, ...existingUnread]) {
    if (!item || !item.id || seenUnreadIds.has(item.id)) continue;
    seenUnreadIds.add(item.id);
    unread.push(item);
    if (unread.length >= 80) break;
  }

  // Track unseen badge IDs separately from the visible popup list so opening the popup clears the count without emptying the list!
  const existingUnseenIds = Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10 : [];
  const nextUnseenSet = markSeen ? new Set() : new Set(existingUnseenIds);
  if (!markSeen) {
    for (const item of freshMatches) {
      if (item && item.id) nextUnseenSet.add(item.id);
    }
  }
  const nextUnseenIds = Array.from(nextUnseenSet).slice(-80);

  // Track daily reminder quota (Israel date) + minJobsPerNotif + maxJobsPerDigest
  const todayKey = getIsraelDateKey();
  const prevStats = st.jr_notif_stats_v10 || { dateKey: todayKey, count: 0 };
  const notifStats = prevStats.dateKey === todayKey ? { ...prevStats } : { dateKey: todayKey, count: 0 };
  const maxPerDay = Number(cfg.maxNotifsPerDay ?? 3); // 0 = unlimited
  const minJobsTrigger = Math.max(1, Number(cfg.minJobsPerNotif || 1));
  const maxDigest = Math.max(1, Number(cfg.maxJobsPerDigest || 10));
  const underDailyQuota = maxPerDay === 0 || notifStats.count < maxPerDay;

  let notified = false;
  if (!suppressNotif && freshMatches.length && nextUnseenIds.length >= minJobsTrigger && underDailyQuota && !isQuietHours(cfg)) {
    const shownCount = Math.min(nextUnseenIds.length, maxDigest);
    const top = freshMatches[0];
    const extraNames = freshMatches.slice(1, Math.min(3, shownCount)).map((x) => x.company).filter(Boolean).join(", ");
    chrome.notifications.create(`jr_job::${top.id}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: nextUnseenIds.length === 1
        ? `🎯 ${top.score}% התאמה • ${top.company}`
        : `🎯 ${nextUnseenIds.length} משרות חדשות מאז העדכון האחרון!`,
      message: nextUnseenIds.length === 1
        ? `${top.title} (${top.location}${top.distKm != null ? ` • ~${top.distKm} ק"מ` : ""})`
        : `${top.title} (${top.company})${extraNames ? ` + ${extraNames}` : ""} • לחץ בתוסף לצפייה בפרטים`,
      buttons: [{ title: "פתח אתר Job Radar" }, { title: "התעלם" }],
      priority: top.score >= 85 ? 2 : 1
    });
    notifStats.count += 1;
    notified = true;
  }

  const nextStore = {
    jr_seen_jobs_v10: seenArr,
    jr_unread_alerts_v10: unread,
    jr_unseen_badge_ids_v10: nextUnseenIds,
    jr_notif_stats_v10: notifStats,
    jr_last_poll_v10: Date.now()
  };
  if (markSeen && jobs.length > 0) {
    nextStore.jr_last_ack_at_v10 = Date.now();
  }
  await setStore(nextStore);
  await updateBadge();

  return {
    ok: true,
    found: freshMatches.length,
    unreadTotal: unread.length,
    unseenCount: nextUnseenIds.length,
    lastAckAt: nextStore.jr_last_ack_at_v10 || lastAckAt,
    totalChecked: jobs.length,
    notified,
    notifsToday: notifStats.count
  };
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "jr_poll_jobs") {
    pollJobsForAlerts(false);
    syncCompanyLogosCache(false);
  }
  if (alarm.name === "jr_flush_outbox") flushCrmOutbox();
});

chrome.notifications.onButtonClicked.addListener(async (notifId, btnIdx) => {
  if (!notifId.startsWith("jr_job::")) return;
  const jid = notifId.slice("jr_job::".length);
  const st = await getStore(["jr_unread_alerts_v10", "jr_unseen_badge_ids_v10"]);
  const list = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
  const unseen = Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10 : [];
  const item = list.find((x) => x.id === jid);
  const next = list.filter((x) => x.id !== jid);
  await setStore({ jr_unread_alerts_v10: next, jr_unseen_badge_ids_v10: unseen.filter((id) => id !== jid) });
  await updateBadge();
  chrome.notifications.clear(notifId);

  if (btnIdx === 0 && item && item.url) {
    chrome.tabs.create({ url: item.url, active: true });
  }
});

chrome.notifications.onClicked.addListener(async (notifId) => {
  if (!notifId.startsWith("jr_job::")) return;
  const jid = notifId.slice("jr_job::".length);
  const st = await getStore(["jr_unread_alerts_v10", "jr_unseen_badge_ids_v10"]);
  const list = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
  const unseen = Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10 : [];
  const item = list.find((x) => x.id === jid);
  await setStore({ jr_unread_alerts_v10: list.filter((x) => x.id !== jid), jr_unseen_badge_ids_v10: unseen.filter((id) => id !== jid) });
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
    (async () => {
      if (msg.isTop) {
        await setTopTabMeta(sender.tab.id, { hasTopHud: true, jobCtx: msg.jobCtx || null, url: msg.url || "" });
        // Tell any already-mounted subframes to hide their duplicate HUD and adopt topJobCtx!
        const frames = await getSubframeIds(sender.tab.id);
        for (const fid of frames) {
          chrome.tabs.sendMessage(sender.tab.id, { type: "JR_TOP_HUD_PRESENT", jobCtx: msg.jobCtx || null }, { frameId: fid }).catch(() => {});
        }
        sendResponse({ ok: true, hasTopHud: true });
      } else {
        if (sender.frameId > 0) await addSubframeId(sender.tab.id, sender.frameId);
        const topMeta = await getTopTabMeta(sender.tab.id);
        sendResponse({ ok: true, hasTopHud: Boolean(topMeta?.hasTopHud), topJobCtx: topMeta?.jobCtx || null });
      }
    })();
    return true;
  }

  if (msg.type === "JR_BROADCAST_SUBFRAME_FILL" && sender.tab?.id != null) {
    (async () => {
      const frames = await getSubframeIds(sender.tab.id);
      if (!frames.length) {
        sendResponse({ filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false, framesContacted: 0 });
        return;
      }
      const topMeta = await getTopTabMeta(sender.tab.id);
      const jobCtx = msg.jobCtx || topMeta?.jobCtx || null;
      const results = await Promise.all(frames.map((fid) =>
        chrome.tabs.sendMessage(sender.tab.id, { type: "JR_EXEC_FILL", fastMode: true, forceFill: true, fromSubframeBroadcast: true, topJobCtx: jobCtx }, { frameId: fid }).catch(() => null)
      ));
      const agg = { filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false, captchaInvisible: "", captchaBlocking: "", framesContacted: frames.length };
      for (const r of results) {
        if (!r) continue;
        agg.filled += r.filled || 0;
        agg.review += r.review || 0;
        agg.honeypotsSkipped += r.honeypotsSkipped || 0;
        if (r.cvAttached) agg.cvAttached = true;
        if (r.captchaInvisible && !agg.captchaInvisible) agg.captchaInvisible = r.captchaInvisible;
        if (r.blocking && r.captcha && !agg.captchaBlocking) agg.captchaBlocking = r.captcha;
      }
      sendResponse(agg);
    })();
    return true;
  }

  if (msg.type === "JR_BROADCAST_COPY_CHIPS" && sender.tab?.id != null) {
    (async () => {
      const frames = await getSubframeIds(sender.tab.id);
      if (!frames.length) { sendResponse({ count: 0, framesContacted: 0 }); return; }
      const results = await Promise.all(frames.map((fid) =>
        chrome.tabs.sendMessage(sender.tab.id, { type: "JR_TOGGLE_COPY_CHIPS", show: msg.show, fromBroadcast: true }, { frameId: fid }).catch(() => null)
      ));
      let count = 0;
      for (const r of results) if (r && r.count) count += r.count;
      sendResponse({ count, framesContacted: frames.length });
    })();
    return true;
  }

  if (msg.type === "JR_SYNC_FROM_WEB") {
    getStore(["jr_qa_bank_v10", "jr_settings_v10", "jr_hide_rules_v10", "jr_profile_v98", "jr_auth_v10"]).then(async (cur) => {
      const syncedAt = Date.now();
      const prevProf = cur.jr_profile_v98 || {};
      const incomingProf = msg.profile || {};
      // Preserve user-edited extension fields (HE/EN names, military, visas, etc.) if web sends blanks
      const mergedProf = { ...prevProf };
      for (const [k, v] of Object.entries(incomingProf)) {
        if (v !== "" && v !== null && v !== undefined) mergedProf[k] = v;
        else if (mergedProf[k] === undefined) mergedProf[k] = v;
      }
      mergedProf.updated_at = syncedAt;
      const patch = {
        jr_profile_v98: mergedProf,
        jr_last_sync_v10: syncedAt
      };
      // MERGE custom rules with canonical 52 defaults so nothing is ever erased!
      const mergedQa = mergeQaBank(cur.jr_qa_bank_v10, msg.qa_bank);
      patch.jr_qa_bank_v10 = mergedQa;
      if (msg.settings) {
        const curCfg = cur.jr_settings_v10 || {};
        const incoming = { ...msg.settings };
        // Preserve extension-saved watchlist filters if web sync sends empty arrays
        if (Array.isArray(curCfg.alertPreferredDomains) && curCfg.alertPreferredDomains.length && (!Array.isArray(incoming.alertPreferredDomains) || !incoming.alertPreferredDomains.length)) {
          delete incoming.alertPreferredDomains;
        }
        if (Array.isArray(curCfg.alertWorkModes) && curCfg.alertWorkModes.length && (!Array.isArray(incoming.alertWorkModes) || !incoming.alertWorkModes.length)) {
          delete incoming.alertWorkModes;
        }
        if (Array.isArray(curCfg.alertLevels) && curCfg.alertLevels.length && (!Array.isArray(incoming.alertLevels) || !incoming.alertLevels.length)) {
          delete incoming.alertLevels;
        }
        // Keep extension-local high-match threshold, alert filters & view/sort prefs 100% independent from web sync!
        delete incoming.highMatchThreshold;
        delete incoming.alertHighMatchOnly;
        delete incoming.alertTypes;
        delete incoming.jobSortBy;
        delete incoming.cardViewMode;
        patch.jr_settings_v10 = { ...S.DEFAULT_SETTINGS, ...curCfg, ...incoming };
      }
      if (Array.isArray(msg.applied_jobs)) patch.jr_applied_v10 = msg.applied_jobs;
      if (Array.isArray(msg.hide_rules)) patch.jr_hide_rules_v10 = msg.hide_rules;
      if (Array.isArray(msg.search_presets)) patch.jr_search_presets_v10 = msg.search_presets.slice(0, 40);
      if (Array.isArray(msg.synced_cvs)) patch.jr_synced_cvs_v10 = msg.synced_cvs.slice(0, 30);
      if (msg.active_job) patch.jr_active_job_v10 = msg.active_job;
      if (msg.auth_token || msg.api_base) {
        const prevAuth = (cur && cur.jr_auth_v10) || {};
        // Never wipe an existing authenticated token when a guest/unloaded page sends api_base without a token!
        patch.jr_auth_v10 = {
          token: msg.auth_token ? msg.auth_token : (prevAuth.token || ""),
          api_base: msg.api_base || prevAuth.api_base || S.DEFAULT_API_BASE,
          synced_at: syncedAt
        };
      }
      await setStore(patch);
      await scheduleAlarms();
      const hideCount = Array.isArray(patch.jr_hide_rules_v10) ? patch.jr_hide_rules_v10.length : (Array.isArray(cur.jr_hide_rules_v10) ? cur.jr_hide_rules_v10.length : 0);
      sendResponse({ ok: true, version: S.VERSION, qa_count: mergedQa.length, hide_count: hideCount, synced_at: syncedAt });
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
    getStore(["jr_profile_v98", "jr_qa_bank_v10", "jr_settings_v10", "jr_applied_v10", "jr_batch_v10", "jr_cv_cache_v10", "jr_cv_vault_meta_v10", "jr_synced_cvs_v10", "jr_auth_v10", "jr_active_job_v10"]).then(async (st) => {
      const cleanU = S.cleanJobUrl(msg.url || "");
      const applied = Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : [];
      const dup = applied.find((a) => S.cleanJobUrl(a.url) === cleanU) || null;
      const batch = st.jr_batch_v10 && st.jr_batch_v10.status === "RUNNING" && sender.tab?.id === st.jr_batch_v10.active_tab_id
        ? { active: true, index: st.jr_batch_v10.current_index, total: st.jr_batch_v10.jobs.length }
        : null;
      const batchJob = batch ? st.jr_batch_v10.jobs[st.jr_batch_v10.current_index] : null;
      const savedCtx = st.jr_active_job_v10 || null;
      let activeJob = batchJob;
      if (!activeJob && savedCtx) {
        const ctxUrl = S.cleanJobUrl(savedCtx.url || "");
        const ctxCompNorm = S.normalizeCompany(savedCtx.company || "");
        const pageHay = S.normalizeText(`${cleanU} ${msg.title || ""}`);
        const urlMatch = ctxUrl && cleanU && (ctxUrl === cleanU || cleanU.startsWith(ctxUrl) || ctxUrl.startsWith(cleanU));
        const compMatch = ctxCompNorm && ctxCompNorm.length >= 2 && pageHay.includes(ctxCompNorm);
        const isFresh = savedCtx.saved_at && (Date.now() - Number(savedCtx.saved_at)) < 15 * 60 * 1000;
        if (urlMatch || compMatch || isFresh) activeJob = savedCtx;
      }
      const cvRec = await resolveBestCvBinary(activeJob?.recommended_cv || activeJob?.cv_filename || st.jr_profile_v98?.recommended_cv, st);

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

  if (msg.type === "JR_REFRESH_USER_AND_CVS") {
    refreshUserAndCvsFromApi()
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg.type === "JR_DOWNLOAD_CV_FROM_DRIVE" && msg.cv) {
    downloadCvFromDriveToVault(msg.cv)
      .then((r) => sendResponse({ ok: r.ok, id: r.id, filename: r.filename, size: r.size, error: r.error }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg.type === "JR_SYNC_ALL_DRIVE_CVS") {
    (async () => {
      const ref = await refreshUserAndCvsFromApi();
      if (!ref.ok) { sendResponse(ref); return; }
      const st = await getStore(["jr_synced_cvs_v10", "jr_cv_vault_meta_v10"]);
      const driveCvs = (Array.isArray(st.jr_synced_cvs_v10) ? st.jr_synced_cvs_v10 : []).filter((c) => c.drive_file_id);
      const cachedIds = new Set((Array.isArray(st.jr_cv_vault_meta_v10) ? st.jr_cv_vault_meta_v10 : []).map((m) => String(m.id)));
      let downloaded = 0, skipped = 0, failed = 0;
      for (const c of driveCvs.slice(0, 30)) {
        if (cachedIds.has(String(c.id))) { skipped++; continue; }
        const res = await downloadCvFromDriveToVault(c);
        if (res.ok) downloaded++;
        else failed++;
      }
      sendResponse({ ok: true, downloaded, skipped, failed, total: driveCvs.length });
    })();
    return true;
  }

  if (msg.type === "JR_SAVE_LOCAL_PDF" && msg.file?.base64) {
    (async () => {
      const id = "local_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
      await idbPutPdf({
        id,
        filename: String(msg.file.filename || "CV.pdf").slice(0, 160),
        size: Number(msg.file.size || 0),
        mime: msg.file.mime || "application/pdf",
        source: "local",
        base64: msg.file.base64,
        savedAt: Date.now()
      });
      const st = await getStore(["jr_cv_vault_meta_v10"]);
      const metaList = Array.isArray(st.jr_cv_vault_meta_v10) ? [...st.jr_cv_vault_meta_v10] : [];
      const filtered = metaList.filter((m) => m.filename !== msg.file.filename || m.source !== "local");
      filtered.unshift({
        id,
        filename: String(msg.file.filename || "CV.pdf").slice(0, 160),
        size: Number(msg.file.size || 0),
        source: "local",
        drive_file_id: "",
        isDefault: !filtered.some((m) => m.isDefault),
        savedAt: Date.now()
      });
      await setStore({ jr_cv_vault_meta_v10: filtered.slice(0, 35) });
      sendResponse({ ok: true, id });
    })();
    return true;
  }

  if (msg.type === "JR_DELETE_VAULT_PDF" && msg.id) {
    (async () => {
      await idbDeletePdf(String(msg.id)).catch(() => {});
      const st = await getStore(["jr_cv_vault_meta_v10"]);
      const next = (Array.isArray(st.jr_cv_vault_meta_v10) ? st.jr_cv_vault_meta_v10 : []).filter((m) => String(m.id) !== String(msg.id));
      if (next.length && !next.some((m) => m.isDefault)) next[0].isDefault = true;
      await setStore({ jr_cv_vault_meta_v10: next });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "JR_SET_DEFAULT_VAULT_PDF" && msg.id) {
    getStore(["jr_cv_vault_meta_v10"]).then(async (st) => {
      const next = (Array.isArray(st.jr_cv_vault_meta_v10) ? st.jr_cv_vault_meta_v10 : []).map((m) => ({ ...m, isDefault: String(m.id) === String(msg.id) }));
      await setStore({ jr_cv_vault_meta_v10: next });
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "JR_SAVE_PROFILE_LOCAL" && msg.profile) {
    getStore(["jr_profile_v98", "jr_auth_v10"]).then(async (st) => {
      const merged = { ...(st.jr_profile_v98 || {}), ...msg.profile, updated_at: Date.now() };
      await setStore({ jr_profile_v98: merged });
      let syncedWeb = false;
      const auth = st.jr_auth_v10 || {};
      if (msg.pushToServer && auth.token) {
        try {
          const apiBase = (auth.api_base || S.DEFAULT_API_BASE).replace(/\/+$/, "");
          const r = await fetch(`${apiBase}/api/auth/profile`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
            body: JSON.stringify(merged)
          });
          syncedWeb = r.ok;
        } catch {}
      }
      sendResponse({ ok: true, syncedWeb });
    });
    return true;
  }

  if (msg.type === "JR_UPDATE_QA_RULE" && msg.rule?.id) {
    getStore(["jr_qa_bank_v10"]).then(async (st) => {
      const bank = mergeQaBank(st.jr_qa_bank_v10, null);
      const idx = bank.findIndex((r) => r.id === msg.rule.id);
      const nextRule = { ...msg.rule, customEdited: true };
      if (idx >= 0) bank[idx] = { ...bank[idx], ...nextRule };
      else bank.unshift(nextRule);
      await setStore({ jr_qa_bank_v10: bank.slice(0, 140), jr_qa_bank_ver_v10: S.VERSION });
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "JR_RESET_QA_DEFAULTS") {
    setStore({ jr_qa_bank_v10: [...S.DEFAULT_QA_BANK], jr_qa_bank_ver_v10: S.VERSION }).then(() => {
      sendResponse({ ok: true, count: S.DEFAULT_QA_BANK.length });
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

  if (msg.type === "JR_CLEAR_BADGE_ONLY") {
    const patch = { jr_unseen_badge_ids_v10: [] };
    if (msg.bumpAckAt) patch.jr_last_ack_at_v10 = Date.now();
    setStore(patch).then(async () => {
      await updateBadge();
      sendResponse({ ok: true, lastAckAt: patch.jr_last_ack_at_v10 || null });
    });
    return true;
  }

  if (msg.type === "JR_ACK_ALERTS") {
    const ackAt = Date.now();
    setStore({ jr_last_ack_at_v10: ackAt, jr_unread_alerts_v10: [], jr_unseen_badge_ids_v10: [] }).then(async () => {
      await updateBadge();
      sendResponse({ ok: true, lastAckAt: ackAt });
    });
    return true;
  }

  if (msg.type === "JR_HIDE_JOB_FROM_EXT" && msg.job) {
    getStore(["jr_hide_rules_v10", "jr_unread_alerts_v10", "jr_unseen_badge_ids_v10"]).then(async (st) => {
      const rules = Array.isArray(st.jr_hide_rules_v10) ? st.jr_hide_rules_v10 : [];
      const fp = `${msg.job.company || ""}||${msg.job.title || ""}||${S.cleanJobUrl(msg.job.url || "")}`;
      rules.unshift({ id: "ext_" + Date.now(), rule_type: "job_fingerprint", value: fp, created_at: new Date().toISOString() });
      const unread = (Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : []).filter((x) => x.id !== msg.job.id);
      const unseen = (Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10 : []).filter((id) => id !== msg.job.id);
      await setStore({ jr_hide_rules_v10: rules.slice(0, 300), jr_unread_alerts_v10: unread, jr_unseen_badge_ids_v10: unseen });
      await updateBadge();
      sendResponse({ ok: true, hide_count: rules.length });
    });
    return true;
  }

  if (msg.type === "JR_SAVE_JOB_FROM_EXT" && msg.job) {
    getStore(["jr_crm_outbox_v10"]).then(async (st) => {
      const outbox = Array.isArray(st.jr_crm_outbox_v10) ? st.jr_crm_outbox_v10 : [];
      outbox.push({ kind: "CLIP_JOB", job: msg.job });
      await setStore({ jr_crm_outbox_v10: outbox.slice(-100) });
      broadcastToRadarTabs({ type: "JOB_RADAR_JOB_CLIPPED", job: msg.job });
      flushCrmOutbox();
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "JR_MUTE_HOST" && msg.host) {
    getStore(["jr_settings_v10"]).then(async (st) => {
      const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
      const list = Array.isArray(cfg.mutedHosts) ? [...cfg.mutedHosts] : [];
      const h = String(msg.host).toLowerCase().trim();
      if (h && !list.includes(h)) list.push(h);
      cfg.mutedHosts = list.slice(0, 100);
      await setStore({ jr_settings_v10: cfg });
      sendResponse({ ok: true, mutedHosts: cfg.mutedHosts });
    });
    return true;
  }

  if (msg.type === "JR_POLL_NOW") {
    // Never block job polling on the 270KB logo cache fetch, and always respond even on unexpected errors.
    syncCompanyLogosCache(false).catch(() => {});
    pollJobsForAlerts(true, { suppressNotif: Boolean(msg.suppressNotif), markSeen: Boolean(msg.markSeen) })
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg.type === "JR_SYNC_COMPANY_LOGOS") {
    syncCompanyLogosCache(Boolean(msg.force))
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg.type === "JR_UPDATE_SETTINGS") {
    getStore(["jr_settings_v10", "jr_unread_alerts_v10", "jr_unseen_badge_ids_v10", "jr_profile_v98", "jr_hide_rules_v10", "jr_applied_v10"]).then(async (st) => {
      const merged = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}), ...(msg.settings || {}) };
      const patch = { jr_settings_v10: merged };
      // When requested (e.g. saving watchlist preferences), immediately purge irrelevant jobs from current unread list!
      if (msg.refilterUnread && Array.isArray(st.jr_unread_alerts_v10)) {
        const prof = st.jr_profile_v98 || {};
        const originInput = (merged.userCoords && Number.isFinite(Number(merged.userCoords.lat))) ? merged.userCoords : (merged.userCity || prof.city || "lod");
        const hideRules = Array.isArray(st.jr_hide_rules_v10) ? st.jr_hide_rules_v10 : [];
        const appliedUrls = new Set((Array.isArray(st.jr_applied_v10) ? st.jr_applied_v10 : []).map((a) => S.cleanJobUrl(a.url)));
        patch.jr_unread_alerts_v10 = st.jr_unread_alerts_v10.filter((item) => jobMatchesPreferences(item, merged, originInput, hideRules, appliedUrls).ok);
        const keptIds = new Set(patch.jr_unread_alerts_v10.map((x) => x.id));
        if (Array.isArray(st.jr_unseen_badge_ids_v10)) {
          patch.jr_unseen_badge_ids_v10 = st.jr_unseen_badge_ids_v10.filter((id) => keptIds.has(id));
        }
      }
      await setStore(patch);
      await scheduleAlarms();
      await updateBadge();
      sendResponse({ ok: true, settings: merged, unreadRemaining: Array.isArray(patch.jr_unread_alerts_v10) ? patch.jr_unread_alerts_v10.length : undefined });
    });
    return true;
  }
});
