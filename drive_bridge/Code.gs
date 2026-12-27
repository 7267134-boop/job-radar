/**
 * Job Radar v8.0 — Private Google Drive CV Vault & Hourly AI Queue Bridge
 * Deploy on your dedicated Google Drive account (15 GB free!) as a Web App:
 *   Execute as: Me | Who has access: Anyone (protected strictly by BRIDGE_SECRET!)
 *
 * Script Properties to set (Project Settings -> Script Properties):
 *   BRIDGE_SECRET    = <same random secret you put in Cloudflare Worker via wrangler secret put BRIDGE_SECRET>
 *   QUEUE_SHEET_ID   = <YOUR_PRIVATE_CV_QUEUE_GOOGLE_SHEET_ID>
 *   VAULT_FOLDER_NAME = JobRadar_CV_Vault
 */

function getCfg_() {
  const props = PropertiesService.getScriptProperties();
  return {
    secret: props.getProperty("BRIDGE_SECRET") || "",
    sheetId: props.getProperty("QUEUE_SHEET_ID") || "",
    vaultName: props.getProperty("VAULT_FOLDER_NAME") || "JobRadar_CV_Vault",
  };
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
      return jsonOut_({ ok: true, service: "JobRadar-DriveBridge/8.0", ts: new Date().toISOString() });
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

    return jsonOut_({ ok: false, error: "Unknown POST action: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
