// Job Radar Copilot Pro v10.1 — Popup Controller (Zero innerHTML XSS + Mood/Theme Sync)
function initPopup() {
  const S = globalThis.JR_SHARED_V10;
  const toastEl = document.getElementById("toast");

  const MOOD_PALETTES = {
    calm: ["#0d9488", "#059669", "#0284c7"],
    fun: ["#ec4899", "#f59e0b", "#06b6d4"],
    art: ["#c2410c", "#d97706", "#1d4ed8"],
    work: ["#1e3a8a", "#0f172a", "#0284c7"],
    people: ["#b45309", "#0d9488", "#ea580c"],
    mix: ["#8b5cf6", "#ec4899", "#0d9488"],
    company: ["#0284c7", "#0d9488", "#1e3a8a"]
  };

  function applyPopupTheme(cfg) {
    const pal = MOOD_PALETTES[cfg?.uiMood] || MOOD_PALETTES.calm;
    document.documentElement.style.setProperty("--jr-a1", pal[0]);
    document.documentElement.style.setProperty("--jr-a2", pal[1]);
    document.documentElement.style.setProperty("--jr-a3", pal[2]);
    document.documentElement.setAttribute("data-theme", cfg?.uiTheme === "dark" ? "dark" : "light");
  }

  function toast(msg) {
    toastEl.textContent = msg;
    setTimeout(() => { if (toastEl.textContent === msg) toastEl.textContent = ""; }, 3000);
  }

  // Tab switching
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById("p-" + btn.dataset.t);
      if (target) target.classList.add("active");
    });
  });

  function renderAlerts(list) {
    const box = document.getElementById("alertsList");
    box.replaceChildren();
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "muted";
      empty.textContent = "אין משרות חדשות שלא נקראו כרגע.";
      box.append(empty);
      return;
    }
    list.slice(0, 15).forEach((item) => {
      const div = document.createElement("div");
      div.className = "item";
      const t = document.createElement("div");
      t.style.fontWeight = "700";
      t.textContent = `${item.score || 80}% • ${item.title}`;
      const sub = document.createElement("div");
      sub.className = "muted";
      sub.textContent = `${item.company} — ${item.location}`;
      const btn = document.createElement("button");
      btn.className = "btn sm";
      btn.style.marginTop = "5px";
      btn.textContent = "פתח והגש ↗";
      btn.addEventListener("click", () => {
        if (item.url) chrome.tabs.create({ url: item.url, active: true });
      });
      div.append(t, sub, btn);
      box.append(div);
    });
  }

  function renderCvCache(list) {
    const box = document.getElementById("cvCacheList");
    box.replaceChildren();
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "muted";
      empty.textContent = "עדיין לא הועלו קובצי PDF למטמון התוסף.";
      box.append(empty);
      return;
    }
    list.forEach((cv, idx) => {
      const div = document.createElement("div");
      div.className = "item row";
      div.style.justifyContent = "space-between";
      const lbl = document.createElement("div");
      lbl.style.fontSize = "11px";
      lbl.textContent = `${cv.isDefault ? "★ " : "📄 "}${cv.filename} (${Math.round((cv.size || 0) / 1024)} KB)`;
      const actions = document.createElement("div");
      actions.className = "row";
      const defBtn = document.createElement("button");
      defBtn.className = "btn sec sm";
      defBtn.textContent = "★";
      defBtn.addEventListener("click", () => {
        const next = list.map((c, i) => ({ ...c, isDefault: i === idx }));
        chrome.storage.local.set({ jr_cv_cache_v10: next }, () => { renderCvCache(next); toast("★ עודכן קו\"ח ברירת מחדל"); });
      });
      const delBtn = document.createElement("button");
      delBtn.className = "btn coral sm";
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        const next = list.filter((_, i) => i !== idx);
        chrome.storage.local.set({ jr_cv_cache_v10: next }, () => { renderCvCache(next); toast("🗑️ הקובץ הוסר מהמטמון"); });
      });
      actions.append(defBtn, delBtn);
      div.append(lbl, actions);
      box.append(div);
    });
  }

  let fullQaBank = [];
  function renderQaList(filter = "") {
    const box = document.getElementById("qaList");
    box.replaceChildren();
    const f = filter.trim().toLowerCase();
    const filtered = fullQaBank.filter((r) => !f || `${r.labelHe || ""} ${(r.keywordsHe || []).join(" ")} ${(r.keywordsEn || []).join(" ")}`.toLowerCase().includes(f));
    document.getElementById("qaCount").textContent = String(fullQaBank.length);
    filtered.slice(0, 40).forEach((rule) => {
      const div = document.createElement("div");
      div.className = "item";
      const top = document.createElement("div");
      top.className = "row";
      top.style.justifyContent = "space-between";
      const title = document.createElement("b");
      title.textContent = `${rule.autoFillAllowed !== false ? "🟢" : "🟡"} ${rule.labelHe || rule.id}`;
      const del = document.createElement("button");
      del.className = "btn sec sm";
      del.textContent = "🗑";
      del.addEventListener("click", () => {
        fullQaBank = fullQaBank.filter((x) => x.id !== rule.id);
        chrome.storage.local.set({ jr_qa_bank_v10: fullQaBank }, () => {
          renderQaList(document.getElementById("qaSearch").value);
          toast("🗑️ הכלל נמחק");
        });
      });
      top.append(title, del);
      const ans = document.createElement("div");
      ans.className = "muted";
      ans.textContent = `תשובה: ${rule.answer?.textHe || rule.answer?.text || (rule.answer?.boolean === true ? "כן" : "לא")}`;
      div.append(top, ans);
      box.append(div);
    });
  }

  function loadAll() {
    chrome.storage.local.get([
      "jr_profile_v98", "jr_qa_bank_v10", "jr_settings_v10", "jr_unread_alerts_v10",
      "jr_batch_v10", "jr_rate_limit_v10", "jr_cv_cache_v10", "jr_last_poll_v10",
      "jr_hide_rules_v10", "jr_search_presets_v10", "jr_last_sync_v10"
    ], (st) => {
      const prof = st.jr_profile_v98;
      const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
      applyPopupTheme(cfg);
      const rl = st.jr_rate_limit_v10 || { dailyTimestamps: [] };
      const now = Date.now();
      const todayUsed = (rl.dailyTimestamps || []).filter((t) => now - t < 86400000).length;
      const cap = Number(cfg.mode3DailyCap) || 10;

      document.getElementById("hdrSync").textContent = prof?.full_name ? "🟢 מסונכרן" : "🟡 ממתין";
      const lastSyncStr = st.jr_last_sync_v10 ? ` • סונכרן: ${new Date(st.jr_last_sync_v10).toLocaleTimeString("he-IL")}` : "";
      document.getElementById("syncInfo").textContent = prof?.full_name
        ? `פרופיל: ${prof.full_name}${lastSyncStr}`
        : "פתח את אתר Job Radar לסנכרון אוטומטי מהיר.";

      const hideArr = Array.isArray(st.jr_hide_rules_v10) ? st.jr_hide_rules_v10 : [];
      const presetArr = Array.isArray(st.jr_search_presets_v10) ? st.jr_search_presets_v10 : [];
      const qaLen = Array.isArray(st.jr_qa_bank_v10) && st.jr_qa_bank_v10.length ? st.jr_qa_bank_v10.length : S.DEFAULT_QA_BANK.length;
      document.getElementById("syncCityVal").textContent = `${cfg.userCity || prof?.city || "לוד"} • ${cfg.alertMaxDistanceKm || 45} ק"מ`;
      document.getElementById("syncHideVal").textContent = `${hideArr.length} פעילים`;
      document.getElementById("syncQaVal").textContent = `${qaLen} כללים`;
      document.getElementById("syncPresetVal").textContent = String(presetArr.length);

      document.getElementById("dailyCapTxt").textContent = `הגשות מצב 3 היום: ${todayUsed}/${cap}`;
      document.getElementById("dailyCapBar").style.width = `${Math.min(100, Math.round((todayUsed / Math.max(1, cap)) * 100))}%`;

      renderAlerts(Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : []);
      renderCvCache(Array.isArray(st.jr_cv_cache_v10) ? st.jr_cv_cache_v10 : []);

      // Dial radio
      document.querySelectorAll('input[name="dial"]').forEach((r) => {
        r.checked = r.value === cfg.automationDial;
        r.closest(".dial-opt")?.classList.toggle("sel", r.checked);
      });

      // Batch status
      const b = st.jr_batch_v10;
      document.getElementById("batchStatusTxt").textContent = b && b.status === "RUNNING"
        ? `🚀 סבב פעיל: משרה ${(b.current_index || 0) + 1} מתוך ${b.jobs?.length || 0}`
        : (b && b.status === "PAUSED" ? `⏸️ סבב מושהה (${(b.current_index || 0) + 1}/${b.jobs?.length || 0})` : "אין סבב הגשות פעיל כרגע.");

      // Q&A Bank
      fullQaBank = Array.isArray(st.jr_qa_bank_v10) && st.jr_qa_bank_v10.length ? st.jr_qa_bank_v10 : [...S.DEFAULT_QA_BANK];
      renderQaList();

      // Settings inputs
      document.getElementById("cfgAlertsOn").checked = Boolean(cfg.alertsEnabled);
      document.getElementById("cfgDirectOnly").checked = Boolean(cfg.alertDirectOnly);
      document.getElementById("cfgMinScore").value = cfg.alertMinScore;
      document.getElementById("cfgPollMin").value = String(cfg.pollIntervalMin);
      document.getElementById("cfgQuietOn").checked = Boolean(cfg.quietHoursEnabled);
      document.getElementById("cfgQuietStart").value = cfg.quietStart || "22:00";
      document.getElementById("cfgQuietEnd").value = cfg.quietEnd || "08:00";
      document.getElementById("cfgMode3On").checked = Boolean(cfg.mode3Enabled);
      document.getElementById("cfgAutoPrivacy").checked = Boolean(cfg.autoAcceptPrivacy);
      document.getElementById("cfgZeroYellow").checked = Boolean(cfg.requireZeroYellowForAuto);
      document.getElementById("cfgDailyCap").value = cap;
    });
  }

  // Event Handlers
  document.getElementById("pollNowBtn").addEventListener("click", () => {
    toast("⏳ בודק משרות חדשות מ-Cloudflare API...");
    chrome.runtime.sendMessage({ type: "JR_POLL_NOW" }, (res) => {
      loadAll();
      toast(res?.ok ? `✅ נבדקו ${res.totalChecked || 0} משרות (${res.found || 0} חדשות)` : "⚠️ שגיאת תקשורת מול ה-API");
    });
  });

  document.getElementById("openRadarBtn").addEventListener("click", () => {
    chrome.tabs.create({ url: S.DEFAULT_WEB_BASE, active: true });
  });

  document.getElementById("clearAlertsBtn").addEventListener("click", () => {
    chrome.storage.local.set({ jr_unread_alerts_v10: [] }, () => {
      chrome.action.setBadgeText({ text: "" });
      renderAlerts([]);
      toast("✅ ההתראות נוקו");
    });
  });

  document.querySelectorAll('input[name="dial"]').forEach((r) => {
    r.addEventListener("change", () => {
      const val = r.value;
      const patch = { automationDial: val };
      if (val === "safe_auto") patch.mode3Enabled = true;
      chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: patch }, () => {
        loadAll();
        const DIAL_HE = { observer: "מצב 0 — תצפית", copilot: "מצב 1 — עוזר חכם", batch: "מצב 2 — סבב מונחה", safe_auto: "מצב 3 — אוטו-בטוח (Direct ATS)" }; toast(`🎛️ עודכן ל-${DIAL_HE[val] || val}`);
      });
    });
  });

  document.getElementById("clipPageBtn").addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || !tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: "JR_SCRAPE_FOR_CLIP" }, (res) => {
        if (chrome.runtime.lastError) {
          toast("⚠️ פתח עמוד משרה נתמך כדי לשמור.");
          return;
        }
        if (res && res.ok && res.job) {
          chrome.runtime.sendMessage({ type: "JR_CLIP_JOB", job: res.job }, () => toast("✅ המשרה נשמרה ל-Job Radar!"));
        } else {
          toast("⚠️ פתח עמוד משרה נתמך כדי לשמור.");
        }
      });
    });
  });

  document.getElementById("batchResumeBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "RESUME" }, () => { loadAll(); toast("▶ ממשיך סבב הגשות"); });
  });
  document.getElementById("batchCancelBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "CANCEL" }, () => { loadAll(); toast("⏹️ הסבב נעצר"); });
  });

  document.getElementById("cvFileInput").addEventListener("change", (ev) => {
    const files = Array.from(ev.target.files || []);
    if (!files.length) return;
    chrome.storage.local.get(["jr_cv_cache_v10"], (st) => {
      const cache = Array.isArray(st.jr_cv_cache_v10) ? st.jr_cv_cache_v10 : [];
      let pending = files.length;
      files.forEach((f) => {
        if (f.size > 4 * 1024 * 1024) { pending--; return; }
        const reader = new FileReader();
        reader.onload = () => {
          const filtered = cache.filter((c) => c.filename !== f.name);
          filtered.push({ filename: f.name, size: f.size, mime: f.type || "application/pdf", base64: String(reader.result || ""), isDefault: filtered.length === 0 });
          cache.length = 0;
          cache.push(...filtered.slice(-30));
          pending--;
          if (pending === 0) {
            chrome.storage.local.set({ jr_cv_cache_v10: cache }, () => { renderCvCache(cache); toast("✅ קובצי הקו\"ח נשמרו במטמון!"); });
          }
        };
        reader.readAsDataURL(f);
      });
    });
  });

  document.getElementById("qaSearch").addEventListener("input", (e) => renderQaList(e.target.value));
  document.getElementById("addQaBtn").addEventListener("click", () => {
    const lbl = document.getElementById("newQaLabel").value.trim();
    const kwRaw = document.getElementById("newQaKw").value.trim();
    const ans = document.getElementById("newQaAns").value.trim();
    if (!lbl || !ans) { toast("⚠️ נא למלא שם כלל ותשובה"); return; }
    const kws = kwRaw ? kwRaw.split(",").map((s) => s.trim()).filter(Boolean) : [lbl];
    const rule = {
      id: "custom_" + Date.now(),
      category: "meta",
      labelHe: lbl,
      controlTypes: ["text", "textarea", "select", "radio", "combobox", "number"],
      keywordsHe: kws.filter((w) => /[\u0590-\u05FF]/.test(w)),
      keywordsEn: kws.filter((w) => !/[\u0590-\u05FF]/.test(w)),
      regex: [],
      answer: { text: ans, textHe: ans, selectAliases: [ans] },
      autoFillAllowed: true,
      priority: 85,
      source: "manual"
    };
    chrome.runtime.sendMessage({ type: "JR_ADD_QA_RULE", rule }, () => {
      document.getElementById("newQaLabel").value = "";
      document.getElementById("newQaKw").value = "";
      document.getElementById("newQaAns").value = "";
      loadAll();
      toast("✅ הכלל נוסף לבנק השאלות!");
    });
  });

  document.getElementById("saveCfgBtn").addEventListener("click", () => {
    const settings = {
      alertsEnabled: document.getElementById("cfgAlertsOn").checked,
      alertDirectOnly: document.getElementById("cfgDirectOnly").checked,
      alertMinScore: Math.max(40, Math.min(98, Number(document.getElementById("cfgMinScore").value) || 75)),
      pollIntervalMin: Number(document.getElementById("cfgPollMin").value) || 15,
      quietHoursEnabled: document.getElementById("cfgQuietOn").checked,
      quietStart: document.getElementById("cfgQuietStart").value || "22:00",
      quietEnd: document.getElementById("cfgQuietEnd").value || "08:00",
      mode3Enabled: document.getElementById("cfgMode3On").checked,
      autoAcceptPrivacy: document.getElementById("cfgAutoPrivacy").checked,
      requireZeroYellowForAuto: document.getElementById("cfgZeroYellow").checked,
      mode3DailyCap: Math.max(1, Math.min(20, Number(document.getElementById("cfgDailyCap").value) || 10))
    };
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings }, () => {
      loadAll();
      toast("💾 כל הגדרות ההתראות והאנטי-בוט נשמרו!");
    });
  });

  loadAll();

}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPopup);
} else {
  initPopup();
}
