// Job Radar Copilot Pro v10.2 — Popup Controller (Zero innerHTML XSS, Master Autofill Switch, Inline Job Details, Reminder Quotas & Rich Filters)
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

  const DOMAIN_CHIPS = [
    ["", "✨ הכל"],
    ["cyber", "🛡️ סייבר"],
    ["dev", "💻 פיתוח"],
    ["qa", "🧪 QA"],
    ["it", "☁️ IT וענן"],
    ["data", "📊 דאטה/AI"],
    ["product", "🚀 מוצר"]
  ];

  const QUICK_CHIPS = [
    ["student", "🎓 סטודנט"],
    ["remote", "🏠 מרחוק"],
    ["hybrid", "🔀 היברידי"],
    ["direct", "🏢 Direct ATS"]
  ];

  let allAlerts = [];
  let selectedDomain = "";
  let activeQuickFilters = new Set();
  let currentDetailJob = null;
  let currentSettings = { ...S.DEFAULT_SETTINGS };

  function applyPopupTheme(cfg) {
    const pal = MOOD_PALETTES[cfg?.uiMood] || MOOD_PALETTES.calm;
    document.documentElement.style.setProperty("--jr-a1", pal[0]);
    document.documentElement.style.setProperty("--jr-a2", pal[1]);
    document.documentElement.style.setProperty("--jr-a3", pal[2]);
    document.documentElement.setAttribute("data-theme", cfg?.uiTheme === "dark" ? "dark" : "light");
  }

  function toast(msg) {
    toastEl.textContent = msg;
    setTimeout(() => { if (toastEl.textContent === msg) toastEl.textContent = ""; }, 3200);
  }

  function splitBullets(raw) {
    return String(raw || "")
      .split(/\s*\|\s*|\r?\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
  }

  function fmtDateTime(ts) {
    if (!ts) return "טרם אופס";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function fmtShortDay(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function inferParentDom(item) {
    if (item.parent_domain) return item.parent_domain;
    const txt = `${item.domain || ""} ${item.title || ""} ${item.required_skills || ""}`.toLowerCase();
    if (/cyber|soc|pentest|appsec|malware|grc|iam|security|siem|סייבר|אבטחת מידע/.test(txt)) return "cyber";
    if (/qa|sdet|automation|selenium|playwright|rpa|בדיקות|אוטומציה/.test(txt)) return "qa";
    if (/data|bi |analyst|algorithm|machine learning|ai\b|ml\b|etl|דאטה|בינה/.test(txt)) return "data";
    if (/helpdesk|help desk|noc|sysadmin|devops|cloud|network|salesforce|sap|crm|erp|תמיכה|רשתות|סיסטם/.test(txt)) return "it";
    if (/product|pmo|solutions|pre-sale|defense|ביטחון|מוצר|הטמעה/.test(txt)) return "product";
    return "dev";
  }

  // Tab switching
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById("p-" + btn.dataset.t);
      if (target) target.classList.add("active");
      if (btn.dataset.t === "alerts") closeJobDetail();
    });
  });

  // Render Filter Chips inside Popup
  function renderFilterChips() {
    const domBox = document.getElementById("alertDomainChips");
    domBox.replaceChildren();
    DOMAIN_CHIPS.forEach(([id, lbl]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fchip" + (selectedDomain === id ? " active" : "");
      b.textContent = lbl;
      b.addEventListener("click", () => {
        selectedDomain = id;
        renderFilterChips();
        renderFilteredAlerts();
      });
      domBox.append(b);
    });

    const qBox = document.getElementById("alertQuickChips");
    qBox.replaceChildren();
    QUICK_CHIPS.forEach(([id, lbl]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fchip" + (activeQuickFilters.has(id) ? " active" : "");
      b.textContent = lbl;
      b.addEventListener("click", () => {
        if (activeQuickFilters.has(id)) activeQuickFilters.delete(id);
        else activeQuickFilters.add(id);
        renderFilterChips();
        renderFilteredAlerts();
      });
      qBox.append(b);
    });
  }

  function closeJobDetail() {
    currentDetailJob = null;
    document.getElementById("jobDetailPane").classList.remove("active");
    document.getElementById("alertsListView").style.display = "block";
  }

  function openJobDetail(item) {
    currentDetailJob = item;
    document.getElementById("alertsListView").style.display = "none";
    document.getElementById("jobDetailPane").classList.add("active");

    document.getElementById("detailScorePill").textContent = `✨ ${item.score || 80}%`;
    document.getElementById("detailTitle").textContent = item.title || "משרה";
    const locParts = [item.company || "מעסיק", item.location || "ישראל"];
    if (item.distKm != null) locParts.push(`📍 ~${item.distKm} ק"מ`);
    document.getElementById("detailCompLoc").textContent = locParts.join(" • ");

    const tagsEl = document.getElementById("detailTags");
    tagsEl.replaceChildren();
    const addTag = (txt, cls = "") => {
      if (!txt) return;
      const sp = document.createElement("span");
      sp.className = "mini-tag" + (cls ? " " + cls : "");
      sp.textContent = txt;
      tagsEl.append(sp);
    };
    if (item.domain) addTag(`🧭 ${item.domain}`);
    if (item.level) addTag(`🎓 ${item.level}`);
    if (item.work_mode) addTag(`🏠 ${item.work_mode}`);
    if (item.first_seen_at) addTag(`🆕 נוסף ${fmtShortDay(item.first_seen_at)}`);
    if (item.is_direct_ats) addTag(`🏢 ${item.primary_source || "Direct ATS"}`, "direct");

    // Overview
    const ovList = document.getElementById("detailOverviewList");
    ovList.replaceChildren();
    const ovItems = splitBullets(item.role_overview);
    const ovFinal = ovItems.length ? ovItems : (item.summary_he ? [item.summary_he] : ["אין תיאור נוסף למשרה זו."]);
    ovFinal.forEach((line) => {
      const li = document.createElement("li");
      li.textContent = line;
      ovList.append(li);
    });

    // Must requirements
    const mustBox = document.getElementById("detailMustBox");
    const mustList = document.getElementById("detailMustList");
    mustList.replaceChildren();
    const mustItems = splitBullets(item.requirements_must);
    if (mustItems.length) {
      mustBox.style.display = "block";
      mustItems.forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        mustList.append(li);
      });
    } else {
      mustBox.style.display = "none";
    }

    // Skills
    const skBox = document.getElementById("detailSkillsBox");
    const skWrap = document.getElementById("detailSkillsTags");
    skWrap.replaceChildren();
    const skills = String(item.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    if (skills.length) {
      skBox.style.display = "block";
      skills.forEach((sk) => {
        const sp = document.createElement("span");
        sp.className = "skill-tag";
        sp.textContent = sk;
        skWrap.append(sp);
      });
    } else {
      skBox.style.display = "none";
    }

    // Nice to have
    const niceBox = document.getElementById("detailNiceBox");
    const niceList = document.getElementById("detailNiceList");
    niceList.replaceChildren();
    const niceItems = splitBullets(item.requirements_nice);
    if (niceItems.length) {
      niceBox.style.display = "block";
      niceItems.forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        niceList.append(li);
      });
    } else {
      niceBox.style.display = "none";
    }
  }

  function renderFilteredAlerts() {
    const box = document.getElementById("alertsList");
    box.replaceChildren();

    const q = (document.getElementById("alertSearchInput")?.value || "").trim().toLowerCase();
    const maxKm = Number(document.getElementById("quickRadiusSel")?.value || 0);

    const filtered = allAlerts.filter((item) => {
      if (selectedDomain && inferParentDom(item) !== selectedDomain) return false;
      if (q) {
        const hay = `${item.title || ""} ${item.company || ""} ${item.location || ""} ${item.domain || ""} ${item.required_skills || ""} ${item.summary_he || ""} ${item.requirements_must || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (maxKm > 0) {
        const isRem = /remote|מרחוק|מהבית/i.test(`${item.work_mode || ""} ${item.location || ""}`);
        if (!isRem && item.distKm != null && item.distKm > maxKm) return false;
      }
      if (activeQuickFilters.has("student") && !/student|סטודנט|intern|מתמחה/i.test(`${item.level || ""} ${item.title || ""}`)) return false;
      if (activeQuickFilters.has("remote") && !/remote|מרחוק|מהבית/i.test(`${item.work_mode || ""} ${item.location || ""}`)) return false;
      if (activeQuickFilters.has("hybrid") && !/hybrid|היבריד/i.test(`${item.work_mode || ""} ${item.location || ""}`)) return false;
      if (activeQuickFilters.has("direct") && !item.is_direct_ats) return false;
      return true;
    });

    document.getElementById("alertsVisibleCnt").textContent = String(filtered.length);
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "muted";
      empty.style.textAlign = "center";
      empty.style.padding = "14px 6px";
      empty.textContent = allAlerts.length
        ? "אין משרות שתואמות את הסינון הנוכחי בתוסף."
        : "אין כרגע משרות חדשות מאז העדכון האחרון. לחץ 'בדוק חדשות עכשיו'.";
      box.append(empty);
      return;
    }

    const digestCap = Math.max(10, Number(currentSettings.maxJobsPerDigest || 10) * 2);
    filtered.slice(0, digestCap).forEach((item) => {
      const card = document.createElement("div");
      card.className = "job-item";
      card.setAttribute("role", "button");
      card.tabIndex = 0;

      const head = document.createElement("div");
      head.className = "job-item-head";
      const titleEl = document.createElement("div");
      titleEl.className = "job-item-title";
      titleEl.textContent = item.title || "משרה חדשה";
      const scEl = document.createElement("span");
      scEl.className = "score-pill";
      scEl.textContent = `${item.score || 80}%`;
      head.append(titleEl, scEl);

      const meta = document.createElement("div");
      meta.className = "job-item-meta";
      const addM = (txt, cls = "") => {
        if (!txt) return;
        const s = document.createElement("span");
        s.className = "mini-tag" + (cls ? " " + cls : "");
        s.textContent = txt;
        meta.append(s);
      };
      addM(item.company || "מעסיק");
      addM(`${item.location || "ישראל"}${item.distKm != null ? ` (~${item.distKm} ק"מ)` : ""}`);
      if (item.work_mode) addM(item.work_mode);
      if (item.first_seen_at) addM(`🆕 ${fmtShortDay(item.first_seen_at)}`);
      if (item.is_direct_ats) addM("🏢 ישיר", "direct");

      card.append(head, meta);

      const previewLine = splitBullets(item.requirements_must)[0] || item.summary_he || "";
      if (previewLine) {
        const sumEl = document.createElement("div");
        sumEl.className = "job-item-sum";
        sumEl.textContent = previewLine.length > 105 ? previewLine.slice(0, 104) + "…" : previewLine;
        card.append(sumEl);
      }

      // Click opens INLINE DETAILS instead of jumping straight out!
      card.addEventListener("click", () => openJobDetail(item));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openJobDetail(item); }
      });
      box.append(card);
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
    filtered.slice(0, 45).forEach((rule) => {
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

  function updateMasterBarUI(cfg) {
    const afOn = cfg.autofillEnabled !== false;
    document.getElementById("masterAutofillToggle").checked = afOn;
    document.getElementById("masterAutofillLabel").textContent = afOn ? "⚡ השלמה: פעילה" : "⏸️ השלמה: כבויה";
    const qBtn = document.getElementById("quickQuietHudBtn");
    const hidden = Boolean(cfg.hideHudCompletely);
    qBtn.classList.toggle("active", hidden);
    qBtn.textContent = hidden ? "🔕 חלונית מוסתרת" : "🔕 אל תקפוץ בטפסים";
  }

  function loadAll() {
    chrome.storage.local.get([
      "jr_profile_v98", "jr_qa_bank_v10", "jr_settings_v10", "jr_unread_alerts_v10",
      "jr_batch_v10", "jr_rate_limit_v10", "jr_cv_cache_v10", "jr_last_poll_v10",
      "jr_hide_rules_v10", "jr_search_presets_v10", "jr_last_sync_v10",
      "jr_last_ack_at_v10", "jr_notif_stats_v10"
    ], (st) => {
      const prof = st.jr_profile_v98;
      const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) };
      currentSettings = cfg;
      applyPopupTheme(cfg);
      updateMasterBarUI(cfg);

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
      const cityLbl = cfg.userCity || prof?.city || "לוד";
      const distLbl = Number(cfg.alertMaxDistanceKm) > 0 ? `${cfg.alertMaxDistanceKm} ק"מ` : "הכל";
      document.getElementById("syncCityVal").textContent = `${cityLbl} • ${distLbl}`;
      document.getElementById("syncCityShort").textContent = `📍 ${cityLbl}`;
      document.getElementById("syncHideVal").textContent = `${hideArr.length} פעילים`;
      document.getElementById("syncQaVal").textContent = `${qaLen} כללים`;
      document.getElementById("syncPresetVal").textContent = String(presetArr.length);

      document.getElementById("dailyCapTxt").textContent = `הגשות מצב 3 היום: ${todayUsed}/${cap}`;
      document.getElementById("dailyCapBar").style.width = `${Math.min(100, Math.round((todayUsed / Math.max(1, cap)) * 100))}%`;

      // Since-Last-Ack & Daily Notification Stats
      allAlerts = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
      const ackStr = st.jr_last_ack_at_v10 ? fmtDateTime(st.jr_last_ack_at_v10) : "התחלת המעקב";
      const pollStr = st.jr_last_poll_v10 ? ` • בדיקה אחרונה: ${fmtDateTime(st.jr_last_poll_v10)}` : "";
      document.getElementById("lastAckTitle").textContent = `🕒 ${allAlerts.length} חדשות מאז: ${ackStr}`;
      document.getElementById("lastAckSub").textContent = `${cfg.onlySinceLastAck !== false ? "מונה רק מאז הלחיצה האחרונה" : `חלון ${cfg.alertMaxAgeHours || 48} שעות`}${pollStr}`;

      const ns = st.jr_notif_stats_v10 || { count: 0 };
      const maxPerDay = Number(cfg.maxNotifsPerDay ?? 3);
      document.getElementById("notifsTodayBadge").textContent = maxPerDay === 0 ? `🔔 ${ns.count}/∞ היום` : `🔔 ${ns.count}/${maxPerDay} היום`;

      const qrSel = document.getElementById("quickRadiusSel");
      if (qrSel && Array.from(qrSel.options).some((o) => Number(o.value) === Number(cfg.alertMaxDistanceKm))) {
        qrSel.value = String(cfg.alertMaxDistanceKm);
      }

      renderFilterChips();
      renderFilteredAlerts();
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
      document.getElementById("cfgAutofillOn").checked = cfg.autofillEnabled !== false;
      document.getElementById("cfgHudCollapsed").checked = cfg.hudStartCollapsed !== false;
      document.getElementById("cfgHideHud").checked = Boolean(cfg.hideHudCompletely);
      const mutedList = Array.isArray(cfg.mutedHosts) ? cfg.mutedHosts : [];
      document.getElementById("mutedHostsInfo").textContent = `אתרים מושתקים: ${mutedList.length}`;

      document.getElementById("cfgAlertsOn").checked = Boolean(cfg.alertsEnabled);
      document.getElementById("cfgOnlySinceAck").checked = cfg.onlySinceLastAck !== false;
      document.getElementById("cfgDirectOnly").checked = Boolean(cfg.alertDirectOnly);
      document.getElementById("cfgMaxNotifsDay").value = String(cfg.maxNotifsPerDay ?? 3);
      document.getElementById("cfgMinJobsNotif").value = String(cfg.minJobsPerNotif ?? 1);
      document.getElementById("cfgMaxDigest").value = String(cfg.maxJobsPerDigest ?? 10);
      document.getElementById("cfgPollMin").value = String(cfg.pollIntervalMin ?? 15);
      document.getElementById("cfgUserCity").value = cityLbl;
      document.getElementById("cfgMaxDistKm").value = String(cfg.alertMaxDistanceKm ?? 45);
      document.getElementById("cfgMinScore").value = String(cfg.alertMinScore ?? 70);
      document.getElementById("cfgQuietOn").checked = Boolean(cfg.quietHoursEnabled);
      document.getElementById("cfgQuietStart").value = cfg.quietStart || "22:00";
      document.getElementById("cfgQuietEnd").value = cfg.quietEnd || "08:00";
      document.getElementById("cfgMode3On").checked = Boolean(cfg.mode3Enabled);
      document.getElementById("cfgAutoPrivacy").checked = Boolean(cfg.autoAcceptPrivacy);
      document.getElementById("cfgZeroYellow").checked = Boolean(cfg.requireZeroYellowForAuto);
      document.getElementById("cfgDailyCap").value = String(cap);
    });
  }

  // Master Quick Bar Handlers
  document.getElementById("masterAutofillToggle").addEventListener("change", (e) => {
    const enabled = Boolean(e.target.checked);
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { autofillEnabled: enabled } }, () => {
      loadAll();
      toast(enabled ? "✅ השלמה אוטומטית הופעלה" : "⏸️ השלמה אוטומטית כבויה (אין מילוי)");
    });
  });

  document.getElementById("quickQuietHudBtn").addEventListener("click", () => {
    const nextHide = !currentSettings.hideHudCompletely;
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { hideHudCompletely: nextHide } }, () => {
      loadAll();
      toast(nextHide ? "🔕 החלונית הצפה הוסתרה — אפס קפיצות בטפסים" : "👁️ החלונית הצפה חזרה (ממוזערת)");
    });
  });

  // Tab 1 Handlers
  document.getElementById("pollNowBtn").addEventListener("click", () => {
    toast("⏳ בודק משרות חדשות מאז העדכון האחרון...");
    chrome.runtime.sendMessage({ type: "JR_POLL_NOW" }, (res) => {
      loadAll();
      toast(res?.ok ? `✅ נמצאו ${res.found || 0} חדשות (${res.unreadTotal || 0} סה"כ מאז העדכון)` : "⚠️ שגיאת תקשורת מול ה-API");
    });
  });

  document.getElementById("ackAlertsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_ACK_ALERTS" }, () => {
      closeJobDetail();
      loadAll();
      toast("✅ עודכן ואופס! מהפעם הבאה ייספרו רק משרות חדשות מעכשיו.");
    });
  });

  document.getElementById("openRadarBtn").addEventListener("click", () => {
    chrome.tabs.create({ url: S.DEFAULT_WEB_BASE, active: true });
  });

  document.getElementById("alertSearchInput").addEventListener("input", renderFilteredAlerts);
  document.getElementById("quickRadiusSel").addEventListener("change", (e) => {
    const km = Number(e.target.value || 0);
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { alertMaxDistanceKm: km } }, () => {
      loadAll();
      toast(km > 0 ? `📍 רדיוס עודכן לעד ${km} ק"מ` : "📍 רדיוס: כל הארץ");
    });
  });

  // Inline Job Detail Actions
  document.getElementById("detailBackBtn").addEventListener("click", closeJobDetail);
  document.getElementById("detailOpenApplyBtn").addEventListener("click", () => {
    if (currentDetailJob?.url) chrome.tabs.create({ url: currentDetailJob.url, active: true });
  });
  document.getElementById("detailSaveBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    chrome.runtime.sendMessage({ type: "JR_SAVE_JOB_FROM_EXT", job: currentDetailJob }, () => {
      toast("🔖 המשרה נשמרה ל-Job Radar CRM!");
    });
  });
  document.getElementById("detailMarkAppliedBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    chrome.runtime.sendMessage({
      type: "JR_MARK_APPLIED",
      job_id: currentDetailJob.id,
      url: currentDetailJob.url,
      title: currentDetailJob.title,
      company: currentDetailJob.company
    }, () => {
      toast("✅ סומן כהוגש ב-CRM!");
    });
  });
  document.getElementById("detailHideBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    chrome.runtime.sendMessage({ type: "JR_HIDE_JOB_FROM_EXT", job: currentDetailJob }, () => {
      closeJobDetail();
      loadAll();
      toast("🚫 המשרה הוסתרה ולא תוצג יותר");
    });
  });

  // Tab 2 Handlers
  document.querySelectorAll('input[name="dial"]').forEach((r) => {
    r.addEventListener("change", () => {
      const val = r.value;
      const patch = { automationDial: val };
      if (val === "safe_auto") patch.mode3Enabled = true;
      chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: patch }, () => {
        loadAll();
        const DIAL_HE = { observer: "מצב 0 — תצפית", copilot: "מצב 1 — עוזר חכם", batch: "מצב 2 — סבב מונחה", safe_auto: "מצב 3 — אוטו-בטוח (Direct ATS)" };
        toast(`🎛️ עודכן ל-${DIAL_HE[val] || val}`);
      });
    });
  });

  document.getElementById("clipPageBtn").addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || !tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: "JR_SCRAPE_FOR_CLIP" }, (res) => {
        if (chrome.runtime.lastError) { toast("⚠️ פתח עמוד משרה נתמך כדי לשמור."); return; }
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

  // Tab 3 Handlers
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

  // Tab 4 Handlers
  document.getElementById("clearMutedHostsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { mutedHosts: [] } }, () => {
      loadAll();
      toast("↺ כל ההשתקות באתרים בוטלו");
    });
  });

  document.getElementById("saveCfgBtn").addEventListener("click", () => {
    const settings = {
      autofillEnabled: document.getElementById("cfgAutofillOn").checked,
      hudStartCollapsed: document.getElementById("cfgHudCollapsed").checked,
      hideHudCompletely: document.getElementById("cfgHideHud").checked,
      alertsEnabled: document.getElementById("cfgAlertsOn").checked,
      onlySinceLastAck: document.getElementById("cfgOnlySinceAck").checked,
      alertDirectOnly: document.getElementById("cfgDirectOnly").checked,
      maxNotifsPerDay: Math.max(0, Math.min(50, Number(document.getElementById("cfgMaxNotifsDay").value || 3))),
      minJobsPerNotif: Math.max(1, Math.min(30, Number(document.getElementById("cfgMinJobsNotif").value || 1))),
      maxJobsPerDigest: Math.max(1, Math.min(50, Number(document.getElementById("cfgMaxDigest").value || 10))),
      pollIntervalMin: Math.max(5, Math.min(180, Number(document.getElementById("cfgPollMin").value || 15))),
      userCity: document.getElementById("cfgUserCity").value.trim() || "לוד",
      alertMaxDistanceKm: Math.max(0, Math.min(250, Number(document.getElementById("cfgMaxDistKm").value || 0))),
      alertMinScore: Math.max(40, Math.min(98, Number(document.getElementById("cfgMinScore").value || 70))),
      quietHoursEnabled: document.getElementById("cfgQuietOn").checked,
      quietStart: document.getElementById("cfgQuietStart").value || "22:00",
      quietEnd: document.getElementById("cfgQuietEnd").value || "08:00",
      mode3Enabled: document.getElementById("cfgMode3On").checked,
      autoAcceptPrivacy: document.getElementById("cfgAutoPrivacy").checked,
      requireZeroYellowForAuto: document.getElementById("cfgZeroYellow").checked,
      mode3DailyCap: Math.max(1, Math.min(20, Number(document.getElementById("cfgDailyCap").value || 10)))
    };
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings }, () => {
      loadAll();
      toast("💾 כל הגדרות ההשלמה, התזכורות והאנטי-בוט נשמרו!");
    });
  });

  loadAll();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPopup);
} else {
  initPopup();
}
