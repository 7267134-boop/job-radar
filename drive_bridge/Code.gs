/**
 * Job Radar v16.5.3 — Private Drive CV Vault, AI Queue Bridge, Staging Hub Sync & Shabbat Guard
 * Deploy on your dedicated Google Drive account as a Web App:
 *   Execute as: Me | Who has access: Anyone (protected strictly by BRIDGE_SECRET)
 *
 * Script Properties (Project Settings -> Script Properties):
 *   BRIDGE_SECRET        = <exact same secret stored in Cloudflare job-radar-api>
 *   QUEUE_SHEET_ID       = <YOUR_PRIVATE_CV_QUEUE_GOOGLE_SHEET_ID>
 *   VAULT_FOLDER_NAME    = JobRadar_CV_Vault
 *   STAGING_HUB_SHEET_ID = 173jcmRebFveHxg1xOQ7UT1GTD36dW102NeDa6YqRNT0
 *   WORKER_API_URL       = https://job-radar-api.7267134.workers.dev
 */

function getCfg_() {
  const props = PropertiesService.getScriptProperties();
  return {
    secret: props.getProperty("BRIDGE_SECRET") || "",
    sheetId: props.getProperty("QUEUE_SHEET_ID") || "",
    vaultName: props.getProperty("VAULT_FOLDER_NAME") || "JobRadar_CV_Vault",
    stagingSheetId: props.getProperty("STAGING_HUB_SHEET_ID") || props.getProperty("STAGING_SHEET_ID") || "173jcmRebFveHxg1xOQ7UT1GTD36dW102NeDa6YqRNT0",
    workerApiUrl: props.getProperty("WORKER_API_URL") || "https://job-radar-api.7267134.workers.dev",
  };
}

/**
 * Shabbat & Yom Tov Guard (Lod / Central Israel geonameid=294421, ±60 min buffer, Fail-Closed).
 * Returns { frozen: boolean, reason: string }. On ANY error, returns frozen=true.
 */
function isSacredTimeLodFailClosed_() {
  try {
    const now = new Date();
    const startD = Utilities.formatDate(new Date(now.getTime() - 3 * 86400000), "Asia/Jerusalem", "yyyy-MM-dd");
    const endD = Utilities.formatDate(new Date(now.getTime() + 3 * 86400000), "Asia/Jerusalem", "yyyy-MM-dd");
    const url = "https://www.hebcal.com/hebcal?v=1&cfg=json&c=on&maj=on&i=on&geo=geoname&geonameid=294421&M=on&b=18&start=" + startD + "&end=" + endD;
    const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) {
      return { frozen: true, reason: "Fail-Closed: Hebcal HTTP " + resp.getResponseCode() };
    }
    const data = JSON.parse(resp.getContentText() || "{}");
    const items = Array.isArray(data.items) ? data.items : [];
    const events = [];
    items.forEach((it) => {
      if (it && (it.category === "candles" || it.category === "havdalah") && it.date) {
        const ts = Date.parse(it.date);
        if (!isNaN(ts)) events.push({ ts: ts, cat: it.category, title: String(it.title || "") });
      }
    });
    events.sort((a, b) => a.ts - b.ts);
    const bufMs = 60 * 60 * 1000; // Full 60-minute safety buffer before candle lighting & after havdalah
    let openStart = null;
    const windows = [];
    events.forEach((ev) => {
      if (ev.cat === "candles") {
        if (openStart === null) openStart = ev.ts;
      } else if (ev.cat === "havdalah") {
        const s = openStart !== null ? openStart : (ev.ts - 74 * 3600000);
        windows.push([s - bufMs, ev.ts + bufMs]);
        openStart = null;
      }
    });
    if (openStart !== null) {
      windows.push([openStart - bufMs, openStart + 74 * 3600000 + bufMs]);
    }
    const nowMs = now.getTime();
    for (let i = 0; i < windows.length; i++) {
      if (nowMs >= windows[i][0] && nowMs <= windows[i][1]) {
        return { frozen: true, reason: "Shabbat/Yom Tov sacred window active (Lod 294421, ±60m)" };
      }
    }
    return { frozen: false, reason: "Weekday — active" };
  } catch (err) {
    return { frozen: true, reason: "Fail-Closed exception: " + String(err) };
  }
}

function getOrCreateStagingTab_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

function syncPollerStagingHub_() {
  // P0 Shabbat & Yom Tov Gate (Lod 294421, ±60m buffer, Fail-Closed) — zero Sheet reads/writes on Shabbat/Chag
  const shabbat = isSacredTimeLodFailClosed_();
  if (shabbat.frozen) {
    Logger.log("[StagingSync] Skipped: " + shabbat.reason);
    return { ok: true, skipped_shabbat: true, reason: shabbat.reason };
  }

  const cfg = getCfg_();
  if (!cfg.secret || !cfg.stagingSheetId || !cfg.workerApiUrl) {
    return { ok: false, error: "Missing BRIDGE_SECRET, STAGING_HUB_SHEET_ID, or WORKER_API_URL" };
  }
  const ss = SpreadsheetApp.openById(cfg.stagingSheetId);
  const inboxTab = getOrCreateStagingTab_(ss, "Raw_Poller_Inbox", [
    "discovered_at_utc", "canonical_key", "company", "title", "location", "domain", "url",
    "source_channel", "producer_workflow", "runner_os", "browser_engine", "egress_asn",
    "first_seen_winner", "raw_snippet", "gemini_status", "gemini_notes"
  ]);
  const archTab = getOrCreateStagingTab_(ss, "Pending_Archive_TwoStrike", [
    "last_dead_at_utc", "canonical_key", "company", "title", "host", "in_gemini_sheet",
    "verdict", "strike_count", "evidence_quote", "url", "final_url", "archive_status", "gemini_action_notes"
  ]);
  const telTab = getOrCreateStagingTab_(ss, "Telemetry_Matrix", [
    "ran_at_utc", "run_id", "workflow_name", "stage", "runner_os", "browser_engine",
    "egress_asn", "egress_region", "source_name", "status", "http_status", "raw_count",
    "passed_v16", "net_new", "already_in_live", "blocked_count", "dead_found", "suspect_count", "elapsed_ms"
  ]);
  const sumTab = getOrCreateStagingTab_(ss, "Attribution_Summary", [
    "metric_group", "key_name", "total_count", "net_new_or_live", "blocked_or_dead", "updated_at_utc"
  ]);

  // Step 1 (Bidirectional Ack by canonical_key — ZERO row-shift risk!):
  // Push Gemini's Sheet decisions (APPROVED_PROMOTED / DUPLICATE_LIVE / REJECTED / ARCHIVED_BY_GEMINI) back to D1 BEFORE exporting summary
  const inboxUpdates = [];
  if (inboxTab.getLastRow() > 1) {
    const vals = inboxTab.getRange(2, 1, inboxTab.getLastRow() - 1, 16).getValues();
    vals.forEach((row) => {
      const ck = String(row[1] || "").trim();
      const st = String(row[14] || "").trim().toUpperCase();
      const notes = String(row[15] || "").trim();
      if (ck && st && st !== "PENDING") {
        inboxUpdates.push({ canonical_key: ck, gemini_status: st, gemini_notes: notes });
      }
    });
  }
  const archiveUpdates = [];
  if (archTab.getLastRow() > 1) {
    const aVals = archTab.getRange(2, 1, archTab.getLastRow() - 1, 13).getValues();
    aVals.forEach((row) => {
      const ck = String(row[1] || "").trim();
      const st = String(row[11] || "").trim().toUpperCase();
      const actionNotes = String(row[12] || "").trim();
      if (ck && (st === "ARCHIVED_BY_GEMINI" || st === "FALSE_POSITIVE_CLEARED")) {
        archiveUpdates.push({ canonical_key: ck, archive_status: st, gemini_action_notes: actionNotes });
      }
    });
  }
  let ackCountInbox = 0;
  let ackCountArchive = 0;
  if (inboxUpdates.length > 0 || archiveUpdates.length > 0) {
    const ackUrl = cfg.workerApiUrl.replace(/\/+$/, "") + "/api/poller/gemini-ack";
    const ackResp = UrlFetchApp.fetch(ackUrl, {
      method: "post",
      contentType: "application/json",
      headers: { "X-Bridge-Secret": cfg.secret },
      payload: JSON.stringify({ inbox_updates: inboxUpdates, archive_updates: archiveUpdates }),
      muteHttpExceptions: true,
    });
    const ackCode = ackResp.getResponseCode();
    const ackText = ackResp.getContentText() || "";
    let ackJson = {};
    try { ackJson = JSON.parse(ackText); } catch (ignore) {}
    if (ackCode < 200 || ackCode >= 300 || !ackJson.ok) {
      Logger.log("[StagingSync] ERROR gemini-ack HTTP " + ackCode + ": " + ackText.slice(0, 300));
      return { ok: false, step: "gemini-ack", status: ackCode, error: ackText.slice(0, 300) };
    }
    ackCountInbox = Number(ackJson.ack_inbox || inboxUpdates.length);
    ackCountArchive = Number(ackJson.ack_archive || archiveUpdates.length);
  }

  // Step 2: Now export fresh unsynced rows & updated cumulative Attribution_Summary from Worker
  const exportUrl = cfg.workerApiUrl.replace(/\/+$/, "") + "/api/poller/export-for-gemini";
  const resp = UrlFetchApp.fetch(exportUrl, {
    method: "get",
    headers: { "X-Bridge-Secret": cfg.secret },
    muteHttpExceptions: true,
  });
  if (resp.getResponseCode() !== 200) {
    return { ok: false, status: resp.getResponseCode(), error: resp.getContentText().slice(0, 300) };
  }
  const data = JSON.parse(resp.getContentText() || "{}");
  if (!data.ok) return { ok: false, error: data.error || "export failed" };

  const inboxIds = [];
  const inboxRows = (data.pending_inbox || []).map((r) => {
    inboxIds.push(r.id);
    return [
      r.discovered_at || "", r.canonical_key || "", r.company || "", r.title || "", r.location || "",
      r.domain || "", r.url || "", r.source_channel || "", r.producer_workflow || "",
      r.runner_os || "", r.browser_engine || "", r.egress_asn || "",
      r.first_seen_winner || "", r.raw_snippet || "", r.gemini_status || "PENDING", ""
    ];
  });
  if (inboxRows.length > 0) {
    inboxTab.getRange(inboxTab.getLastRow() + 1, 1, inboxRows.length, inboxRows[0].length).setValues(inboxRows);
  }

  const archKeys = [];
  const archRows = (data.pending_archive || []).map((r) => {
    archKeys.push(r.canonical_key);
    return [
      r.last_dead_at || "", r.canonical_key || "", r.company || "", r.title || "", r.host || "",
      r.in_gemini_sheet ? "TRUE" : "FALSE", r.verdict || "", r.strike_count || 2,
      r.evidence_quote || "", r.url || "", r.final_url || "", r.archive_status || "READY_FOR_ARCHIVE", ""
    ];
  });
  if (archRows.length > 0) {
    archTab.getRange(archTab.getLastRow() + 1, 1, archRows.length, archRows[0].length).setValues(archRows);
  }

  const telIds = [];
  const telRows = (data.telemetry_runs || []).map((r) => {
    telIds.push(r.id);
    return [
      r.ran_at || "", r.run_id || "", r.workflow_name || "", r.stage || "", r.runner_os || "",
      r.browser_engine || "", r.egress_asn || "", r.egress_region || "", r.source_name || "",
      r.status || "", r.http_status || 0, r.raw_count || 0, r.passed_v16 || 0,
      r.net_new || 0, r.already_in_live || 0, r.blocked_count || 0, r.dead_found || 0,
      r.suspect_count || 0, r.elapsed_ms || 0
    ];
  });
  if (telRows.length > 0) {
    telTab.getRange(telTab.getLastRow() + 1, 1, telRows.length, telRows[0].length).setValues(telRows);
    // Keep Telemetry_Matrix bounded at 2,500 rows so the Sheet stays fast and never bloats
    const excess = telTab.getLastRow() - 2501;
    if (excess > 0) telTab.deleteRows(2, excess);
  }

  // Refresh Attribution_Summary tab atomically (clear ALL previous rows including stale tails)
  const nowIso = data.generated_at_utc || new Date().toISOString();
  const sum = data.attribution_summary || {};
  const sumRows = [];
  (sum.winners || []).forEach((w) => sumRows.push(["first_seen_winner_cumulative", w.key_name, w.total_count || 0, w.promoted_count || 0, w.collision_count || 0, nowIso]));
  (sum.inbox_statuses || []).forEach((s) => sumRows.push(["inbox_status_cumulative", s.key_name, s.total_count || 0, 0, 0, nowIso]));
  (sum.by_runner_browser || []).forEach((rb) => sumRows.push(["runner_browser_cumulative", rb.key_name, rb.total_count || 0, rb.net_new_sum || 0, rb.blocked_sum || 0, nowIso]));
  if (sumTab.getLastRow() > 1) {
    sumTab.getRange(2, 1, sumTab.getLastRow() - 1, 6).clearContent();
  }
  if (sumRows.length > 0) {
    sumTab.getRange(2, 1, sumRows.length, 6).setValues(sumRows);
  }

  if (inboxIds.length > 0 || archKeys.length > 0 || telIds.length > 0) {
    const markUrl = cfg.workerApiUrl.replace(/\/+$/, "") + "/api/poller/mark-synced";
    const markResp = UrlFetchApp.fetch(markUrl, {
      method: "post",
      contentType: "application/json",
      headers: { "X-Bridge-Secret": cfg.secret },
      payload: JSON.stringify({ inbox_ids: inboxIds, archive_keys: archKeys, telemetry_ids: telIds }),
      muteHttpExceptions: true,
    });
    const markCode = markResp.getResponseCode();
    const markText = markResp.getContentText() || "";
    let markJson = {};
    try { markJson = JSON.parse(markText); } catch (ignore) {}
    if (markCode < 200 || markCode >= 300 || !markJson.ok) {
      Logger.log("[StagingSync] ERROR mark-synced HTTP " + markCode + ": " + markText.slice(0, 300));
      return { ok: false, step: "mark-synced", status: markCode, error: markText.slice(0, 300) };
    }
  }
  return {
    ok: true,
    version: "16.5.3",
    ack_inbox: ackCountInbox,
    ack_archive: ackCountArchive,
    synced_inbox: inboxIds.length,
    synced_archive: archKeys.length,
    synced_telemetry: telIds.length,
  };
}

function syncPollerStagingHub() {
  return syncPollerStagingHub_();
}

function installStagingSyncTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach((t) => {
    if (t.getHandlerFunction() === "syncPollerStagingHub") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncPollerStagingHub").timeBased().everyMinutes(30).create();
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function verifySecret_(provided, expected) {
  if (!expected || !provided || provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getOrCreateFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function getUserFolder_(vaultName, userId) {
  const safeUid = String(userId || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  const rootVault = getOrCreateFolder_(DriveApp.getRootFolder(), vaultName);
  const usersDir = getOrCreateFolder_(rootVault, "users");
  return getOrCreateFolder_(usersDir, safeUid);
}

function getQueueSheet_(sheetId) {
  const ss = SpreadsheetApp.openById(sheetId);
  let sh = ss.getSheetByName("cv_analysis_queue");
  if (!sh) {
    sh = ss.insertSheet("cv_analysis_queue");
    sh.appendRow([
      "user_id", "cv_id", "filename", "drive_file_id", "drive_folder_id",
      "is_default", "status", "uploaded_at", "analyzed_at",
      "ai_profile_json", "cv_profile_json", "error_msg"
    ]);
  }
  return sh;
}

function doGet(e) {
  const cfg = getCfg_();
  const params = (e && e.parameter) || {};
  if (!verifySecret_(params.secret || "", cfg.secret)) {
    return jsonOut_({ ok: false, error: "Unauthorized" });
  }

  const action = params.action || "health";
  try {
    if (action === "health") {
      return jsonOut_({ ok: true, service: "JobRadar-DriveBridge/16.5.3", ts: new Date().toISOString() });
    }

    if (action === "list_company_logo_folders") {
      const sqId = String(params.square_folder_id || "122oNpbnhuDuhAOIQudUuHOJhQw_bx1Z7").trim();
      const caId = String(params.cartoon_folder_id || "1sSanZzkgeu2FmBrGGfRsCpwdqRcq50hQ").trim();
      const scanFolder = (fid, suffixRe) => {
        const out = {};
        if (!fid) return out;
        try {
          const it = DriveApp.getFolderById(fid).getFiles();
          while (it.hasNext()) {
            const f = it.next();
            const nm = String(f.getName() || "").trim();
            if (!/\.(webp|png|jpg|jpeg)$/i.test(nm)) continue;
            const slug = nm.replace(/\.(webp|png|jpg|jpeg)$/i, "").replace(suffixRe, "").toLowerCase();
            if (slug) out[slug] = f.getId();
          }
        } catch (ignore) {}
        return out;
      };
      const square = scanFolder(sqId, /(_square|-square)$/i);
      const cartoon = scanFolder(caId, /(_cartoon|-cartoon)$/i);
      return jsonOut_({
        ok: true,
        square,
        cartoon,
        square_count: Object.keys(square).length,
        cartoon_count: Object.keys(cartoon).length,
        ts: new Date().toISOString(),
      });
    }

    if (action === "download_cv") {
      const fileId = params.drive_file_id || "";
      if (!fileId) return jsonOut_({ ok: false, error: "Missing drive_file_id" });
      const file = DriveApp.getFileById(fileId);
      const bytes = file.getBlob().getBytes();
      return jsonOut_({
        ok: true,
        filename: file.getName(),
        mime: file.getMimeType() || "application/pdf",
        base64: Utilities.base64Encode(bytes),
      });
    }

    if (action === "fetch_done_profiles") {
      const sh = getQueueSheet_(cfg.sheetId);
      const data = sh.getDataRange().getValues();
      if (data.length <= 1) return jsonOut_({ ok: true, items: [] });

      const hdr = data[0];
      const idx = {};
      hdr.forEach((h, i) => { idx[String(h).trim()] = i; });

      const items = [];
      for (let r = 1; r < data.length; r++) {
        const row = data[r];
        const status = String(row[idx.status] || "").trim().toUpperCase();
        if (status === "DONE") {
          items.push({
            row_num: r + 1,
            user_id: String(row[idx.user_id] || ""),
            cv_id: String(row[idx.cv_id] || ""),
            filename: String(row[idx.filename] || ""),
            drive_file_id: String(row[idx.drive_file_id] || ""),
            is_default: String(row[idx.is_default] || "0"),
            analyzed_at: String(row[idx.analyzed_at] || ""),
            ai_profile_json: String(row[idx.ai_profile_json] || ""),
            cv_profile_json: String(row[idx.cv_profile_json] || ""),
          });
        }
      }
      return jsonOut_({ ok: true, items });
    }

    return jsonOut_({ ok: false, error: "Unknown action: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const cfg = getCfg_();
  let body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return jsonOut_({ ok: false, error: "Invalid JSON body" });
  }

  if (!verifySecret_(body.secret || "", cfg.secret)) {
    return jsonOut_({ ok: false, error: "Unauthorized" });
  }

  const action = body.action || "";
  try {
    if (action === "upload_cv") {
      const userId = String(body.user_id || "");
      const cvId = String(body.cv_id || "");
      const filename = String(body.filename || "cv.pdf").replace(/[\\/]/g, "_").slice(0, 180);
      const b64 = String(body.base64 || "");
      const isDefault = body.is_default ? "1" : "0";
      if (!userId || !cvId || !b64) return jsonOut_({ ok: false, error: "Missing upload fields" });

      const folder = getUserFolder_(cfg.vaultName, userId);
      const bytes = Utilities.base64Decode(b64);
      const blob = Utilities.newBlob(bytes, "application/pdf", filename);
      const file = folder.createFile(blob);
      const now = new Date().toISOString();

      const sh = getQueueSheet_(cfg.sheetId);
      sh.appendRow([
        userId, cvId, filename, file.getId(), folder.getId(),
        isDefault, "PENDING", now, "", "", "", ""
      ]);

      return jsonOut_({
        ok: true,
        drive_file_id: file.getId(),
        drive_folder_id: folder.getId(),
        size_bytes: bytes.length,
        status: "PENDING",
      });
    }

    if (action === "import_cv_from_drive") {
      const userId = String(body.user_id || "");
      const cvId = String(body.cv_id || "");
      const srcFileId = String(body.source_drive_file_id || "").trim();
      const isDefault = body.is_default ? "1" : "0";
      if (!userId || !cvId || !srcFileId) return jsonOut_({ ok: false, error: "Missing import_cv_from_drive fields" });

      const srcFile = DriveApp.getFileById(srcFileId);
      const blob = srcFile.getBlob();
      const bytes = blob.getBytes();
      if (!bytes || bytes.length === 0 || bytes.length > 5 * 1024 * 1024) {
        return jsonOut_({ ok: false, error: "PDF file is empty or exceeds 5MB limit" });
      }
      const origName = String(body.filename || srcFile.getName() || "cv.pdf").replace(/[\\/]/g, "_").slice(0, 180);
      const safeName = origName.toLowerCase().endsWith(".pdf") ? origName : (origName + ".pdf");
      const folder = getUserFolder_(cfg.vaultName, userId);
      const copied = folder.createFile(Utilities.newBlob(bytes, "application/pdf", safeName));
      const now = new Date().toISOString();

      const sh = getQueueSheet_(cfg.sheetId);
      sh.appendRow([
        userId, cvId, safeName, copied.getId(), folder.getId(),
        isDefault, "PENDING", now, "", "", "", ""
      ]);

      return jsonOut_({
        ok: true,
        filename: safeName,
        drive_file_id: copied.getId(),
        drive_folder_id: folder.getId(),
        size_bytes: bytes.length,
        status: "PENDING",
      });
    }

    if (action === "delete_cv") {
      const fileId = String(body.drive_file_id || "");
      const cvId = String(body.cv_id || "");
      if (fileId) {
        try { DriveApp.getFileById(fileId).setTrashed(true); } catch (ignore) {}
      }
      if (cvId) {
        const sh = getQueueSheet_(cfg.sheetId);
        const data = sh.getDataRange().getValues();
        for (let r = data.length - 1; r >= 1; r--) {
          if (String(data[r][1]) === cvId) {
            sh.getRange(r + 1, 7).setValue("DELETED");
          }
        }
      }
      return jsonOut_({ ok: true });
    }

    if (action === "mark_synced") {
      const rowNums = Array.isArray(body.row_nums) ? body.row_nums : [];
      const sh = getQueueSheet_(cfg.sheetId);
      rowNums.forEach((rn) => {
        const n = parseInt(rn, 10);
        if (n >= 2) sh.getRange(n, 7).setValue("SYNCED");
      });
      return jsonOut_({ ok: true, marked: rowNums.length });
    }

    if (action === "request_reanalyze") {
      const userId = String(body.user_id || "").trim();
      if (!userId) return jsonOut_({ ok: false, error: "Missing user_id" });
      const sh = getQueueSheet_(cfg.sheetId);
      const data = sh.getDataRange().getValues();
      let requeued = 0;
      for (let r = 1; r < data.length; r++) {
        const rowUid = String(data[r][0] || "").trim();
        const st = String(data[r][6] || "").trim().toUpperCase();
        if (rowUid === userId && st !== "DELETED") {
          sh.getRange(r + 1, 7).setValue("PENDING");
          requeued++;
        }
      }
      return jsonOut_({ ok: true, requeued: requeued });
    }

    if (action === "send_welcome_email") {
      const to = String(body.to || "").trim();
      const name = String(body.name || "").trim().slice(0, 80) || "שלום";
      const appUrl = String(body.app_url || "https://job-radar-web.7267134.workers.dev").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return jsonOut_({ ok: false, error: "Invalid recipient email" });
      }

      const subject = "ברוך הבא ל-Job Radar — החשבון שלך נוצר בהצלחה";
      const plainBody =
        "שלום " + name + ",\n\n" +
        "החשבון שלך ב-Job Radar נפתח בהצלחה.\n" +
        "אפשר להיכנס למערכת, להעלות קורות חיים (PDF) ולקבל התאמות משרות חיות:\n" +
        appUrl + "\n\n" +
        "בהצלחה בחיפוש העבודה,\nצוות Job Radar";

      const safeName = escapeHtml_(name);
      const safeUrl = escapeHtml_(appUrl);
      const htmlBody =
        '<div dir="rtl" style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;background:#ffffff;color:#111827;">' +
          '<h2 style="margin:0 0 12px;color:#1d4ed8;">ברוך הבא ל-Job Radar</h2>' +
          '<p style="margin:0 0 12px;font-size:15px;">שלום ' + safeName + ',</p>' +
          '<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">החשבון שלך נוצר בהצלחה. מעכשיו תוכל לצפות במשרות הייטק מעודכנות, להעלות קורות חיים (PDF) ולקבל ניתוח והתאמה אוטומטית.</p>' +
          '<p style="margin:20px 0;"><a href="' + safeUrl + '" style="display:inline-block;padding:12px 22px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">כניסה למערכת Job Radar</a></p>' +
          '<p style="margin:16px 0 0;font-size:12px;color:#6b7280;">מייל זה נשלח אוטומטית מכתובת המערכת של Job Radar.</p>' +
        '</div>';

      MailApp.sendEmail({
        to: to,
        subject: subject,
        body: plainBody,
        htmlBody: htmlBody,
        name: "Job Radar",
      });

      return jsonOut_({ ok: true, sent_to: to });
    }

    if (action === "sync_poller_staging") {
      return jsonOut_(syncPollerStagingHub_());
    }

    return jsonOut_({ ok: false, error: "Unknown POST action: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
