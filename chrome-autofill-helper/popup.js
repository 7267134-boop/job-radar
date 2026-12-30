// Job Radar Copilot Pro v10.6 — Mascot-Green Airy UI, Corner '?' Help Bubbles, Canonical 60-Rule Q&A Migration, Direct Google Drive -> IndexedDB Vault
function initPopup() {
  const S = globalThis.JR_SHARED_V10;
  const toastEl = document.getElementById("toast");

  const isFullPage = new URLSearchParams(window.location.search).get("full") === "1";
  if (isFullPage) {
    document.body.classList.remove("popup-mode");
    document.body.classList.add("fullpage-mode");
    const expBtn = document.getElementById("btnExpandFull");
    if (expBtn) expBtn.hidden = true;
  }

  // Natural, Free-Flowing Hebrew Help Explanations (One curved corner '?' per card/section!)
  const HELP_DOCS = {
    sec_active_page: {
      t: "עוזר אוניברסלי לדף הפתוח עכשיו (Fallback לכל אתר)",
      p: [
        "נכנסת למשרה דרך האתר או לאתר חברה שלא ברשימה המוכרת? אין צורך לחכות לחלונית צפה — לוחצים 'השלם דף זה עכשיו' והתוסף מזריק את עצמו לדף הפתוח (גם בתוך iframes!), בודק את השדות וממלא מה שאפשר כולל קו״ח.",
        "כפתור 'פתח חלונית צפה כאן' פותח את התפריט המלא של התוסף על כל אתר כללי (אפילו Google Forms או אתרי קריירה עצמאיים), ו-'שמור משרה' מושך את הכותרת, החברה והקישור של הדף ושומר ל-CRM. שים לב שעל דפי מערכת של כרום (chrome://) הדפדפן עצמו חוסם תוספים."
      ]
    },
    sec_master: {
      t: "שליטה מהירה במשרות ובהשלמה",
      p: [
        "מכאן שולטים ברגע בכל מה שקשור לנוכחות של התוסף. המתג מכבה או מדליק את ההשלמה האוטומטית בכל האתרים בבת אחת, וכפתור 'אל תקפוץ בטפסים' מעלים את החלונית הצפה כשאתה רוצה דף נקי לגמרי.",
        "למטה יש שני כפתורים שנועדו לשמור על שקט: 'בדוק חדשות' מושך עכשיו משרות טריות מהשרת לפי ההעדפות שלך, ו-'אפס — רק חדשות' מנקה את הרשימה הקיימת כדי שמעכשיו תראה ותקבל התראות רק על דברים שיעלו מהרגע הזה והלאה."
      ]
    },
    sec_jobs: {
      t: "איך לקרוא ולסנן את המשרות שלך",
      p: [
        "הרשימה כאן מציגה רק משרות חדשות שעברו את ההעדפות השמורות שלך, כדי שלא תצטרך לנבור בעשרות תפקידים לא קשורים.",
        "אפשר לחפש מילה חופשית, לצמצם מרחק בק״מ (משרות מרחוק נשארות תמיד) או לסמן תחום וסטטוס. לחיצה על כרטיס משרה פותחת את מלוא הפרטים בעברית ממש כאן, בלי לקפוץ ישר לאתר אחר."
      ]
    },
    sec_job_qa: {
      t: "תשובות מוכנות להעתקה למשרה הזו",
      p: [
        "הריכוז הזה חוסך את המעבר בין קבצים וחלונות בזמן הגשה: כל הפרטים שלך (כולל שמות בעברית ובאנגלית, מוסד ותואר, קישורים, צבא, ויזות ורילוקיישן) כבר מוכנים כאן עם כפתור העתקה מיידי.",
        "הפתיח המותאם מחליף אוטומטית את שם החברה ושם המשרה שפתחת עכשיו. אם משהו חסר או לא מעודכן — לחיצה על 'ערוך פרטים' פותחת מיד את הטופס המלא."
      ]
    },
    sec_prefs: {
      t: "פרופיל התאמה שמור (Watchlist)",
      p: [
        "כאן מגדירים פעם אחת מה בדיוק מעניין אותך, ולפי זה התוסף גם מנקה את הרשימה וגם מחליט אילו התראות להקפיץ ברקע.",
        "כדאי לבחור תחום (אם משאירים ריק הכל עובר), רמת ניסיון, מילות מפתח שחשובות לך, ומילות החרגה — למשל senior, staff, lead, director — שיחסמו משרות בכירות אוטומטית. שמירה + איפוס פותחת דף חלק ונקי למשרות חדשות בלבד."
      ]
    },
    sec_drive: {
      t: "חיבור ישיר ל-Google Drive ומטמון מהיר",
      p: [
        "במקום לחפש ולהעלות קובצי PDF מחדש בכל פעם, התוסף מתחבר ישירות לחשבון שלך באתר Job Radar ומושך את רשימת קובצי הקו״ח שלך מכספת ה-Google Drive הפרטית.",
        "כשלוחצים 'הורד הכל מ-Drive' (או ⬇️ ליד קובץ), הוא שומר את ה-PDF ב-IndexedDB מקומי מהיר של הדפדפן — כולל קבצים גדולים עד 15MB — בלי להאט את התוסף ובלי להעביר את הקובץ לשום שרת צד שלישי. בטפסי הגשה הקובץ מצורף אוטומטית, ואם פתחת טופס לפני שהספקת להוריד, התוסף מושך אותו מ-Drive ברגע האמת."
      ]
    },
    sec_modes: {
      t: "איך לבחור בין 4 מצבי ההגשה",
      b: [
        "מצב 0 (תצפית): לא ממלא כלום — רק מזהה אם כבר הגשת ומאפשר לשמור משרה ל-CRM.",
        "מצב 1 (Copilot — הכי מומלץ): ממלא את הפרטים, השאלות והקו״ח ועוצר כדי שתבדוק ותלחץ Submit בעצמך.",
        "מצב 2 (סבב מונחה): לוקח רשימת משרות מהאתר, פותח אחת בכל פעם וממלא, כדי שתוכל לעבור ביעילות למשרה הבאה.",
        "מצב 3 (אוטו-בטוח): שולח אוטומטית רק באתרי Direct ATS נקיים (Comeet, Greenhouse, Lever, Ashby) אחרי ספירה לאחור ומגבלות קצב קשיחות. תמיד חסום ב-LinkedIn ועוצר מיידית בכל CAPTCHA."
      ]
    },
    sec_profile: {
      t: "הפרטים האישיים שלך בעברית ובאנגלית",
      p: [
        "טפסים ישראליים מבקשים לרוב שם בעברית, שירות צבאי, מילואים או סיווג ביטחוני; טפסים בינלאומיים (כמו Amazon, Greenhouse ו-Workday) שואלים באנגלית על שם לועזי, מדינה, אישורי עבודה, ויזות, והאם אתה משרת כיום או שירתת בעבר.",
        "המילוי כאן מזין גם את ההשלמה האוטומטית וגם את כפתורי ההעתקה שבכל משרה, וכאשר אתה מחובר לאתר הנתונים מסונכרנים לשם חזרה אוטומטית."
      ]
    },
    sec_qa_bank: {
      t: "בנק 60 השאלות הישראלי והבינלאומי",
      p: [
        "כאן מרוכזות שאלות הסינון שחוזרות על עצמן בטפסי Comeet, Greenhouse, Lever, Ashby, Workday, Amazon, Elbit, Rafael ולוחות דרושים בישראל.",
        "כלל עם נקודה ירוקה מתמלא אוטומטית כשנמצא בטופס; נקודה צהובה מסמנת לך את השדה לבדיקה ידנית לפני שליחה (למשל שכר, סיווג או שירות פעיל). אפשר להעתיק 📋, לערוך ✏️, או להחליף בין ירוק לצהוב בכל שורה."
      ]
    },
    sec_hud_ctrl: {
      t: "חלונית צפה והצגת עזרה",
      p: [
        "אם החלונית הצפה על אתרי משרות מפריעה לך, אפשר להגדיר שתתחיל תמיד ככפתור קטן בצד או להסתיר אותה לגמרי. אתרים שהשתקת פרטנית יישארו שקטים עד שתלחץ 'בטל השתקות'.",
        "ואחרי שכבר תכיר את כל האפשרויות, אפשר לכבות את 'הצג עיגולי עזרה (?) בפינות' כדי לקבל ממשק נקי במיוחד בלי סימני שאלה בכלל."
      ]
    },
    sec_antibot: {
      t: "איך עובדות 6 שכבות ההגנה (Anti-Bot)",
      p: [
        "כדי לשמור על החשבונות שלך ולמנוע הגשות שגויות, התוסף פועל בזהירות: הוא מכניס השהיות אנושיות בין שדות, מדלג על שדות מלכודת נסתרים (Honeypot), עוצר מיידית בכל CAPTCHA, מוודא שכל שדות החובה תקינים לפני מצב 3, ואוכף מכסות שעתיות ויומיות עם זמני צינון.",
        "ההגנות הקריטיות — חסימת אוטומציה ב-LinkedIn, הימנעות ממילוי תעודת זהות או הסכמה לבדיקת רקע, וסירוב לדיוור שיווקי — נעולות קבוע."
      ]
    },
    sec_reminders: {
      t: "תזכורות, מכסות ושעות שקט",
      p: [
        "התוסף בודק ברקע רק מול ה-API של Job Radar (בלי לסרוק לך את הדפדפן) ומתחשב בהעדפות השמורות שלך.",
        "אפשר להגביל כמה התראות יקפצו ביום, לחכות שיצטברו לפחות 3 או 5 משרות לפני שמקפיצים הודעה, לבחור רק חברות ישירות (Direct ATS), ולהגדיר שעות שקט לפי שעון ישראל כדי שלא יפריע בלילה או בזמן לימודים."
      ]
    }
  };

  // Floating Natural Help Popover
  const helpPop = document.getElementById("helpPopover");
  const helpPopTitle = document.getElementById("helpPopTitle");
  const helpPopBody = document.getElementById("helpPopBody");
  let lastHelpAnchor = null;

  function closeHelpPop() { helpPop.hidden = true; lastHelpAnchor = null; }
  function openHelpPop(anchorEl, key) {
    const doc = HELP_DOCS[key];
    if (!doc) return;
    if (!helpPop.hidden && lastHelpAnchor === anchorEl) { closeHelpPop(); return; }
    lastHelpAnchor = anchorEl;
    helpPopTitle.textContent = doc.t;
    helpPopBody.replaceChildren();
    if (Array.isArray(doc.p)) {
      doc.p.forEach((txt) => {
        const p = document.createElement("p");
        p.textContent = txt;
        helpPopBody.append(p);
      });
    }
    if (Array.isArray(doc.b)) {
      const ul = document.createElement("ul");
      doc.b.forEach((txt) => {
        const li = document.createElement("li");
        li.textContent = txt;
        ul.append(li);
      });
      helpPopBody.append(ul);
    }
    helpPop.hidden = false;

    const r = anchorEl.getBoundingClientRect();
    const popW = Math.min(315, window.innerWidth - 20);
    const popH = helpPop.offsetHeight || 160;
    let left = r.right - popW;
    left = Math.max(10, Math.min(window.innerWidth - popW - 10, left));
    let top = r.bottom + 7;
    if (top + popH > window.innerHeight - 10) top = Math.max(10, r.top - popH - 7);
    helpPop.style.left = `${left}px`;
    helpPop.style.top = `${top}px`;
  }

  document.addEventListener("click", (ev) => {
    const qBtn = ev.target.closest(".jr-q-corner[data-help]");
    if (qBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      openHelpPop(qBtn, qBtn.getAttribute("data-help"));
      return;
    }
    if (!helpPop.hidden && !ev.target.closest("#helpPopover")) closeHelpPop();
  });
  document.getElementById("helpPopClose").addEventListener("click", closeHelpPop);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeHelpPop(); });

  const TAXONOMY = Array.isArray(S.JOB_TAXONOMY) ? S.JOB_TAXONOMY : [];
  const DOMAIN_CHIPS = [
    ["", "✨ הכל"],
    ...TAXONOMY.map((g) => [g.id, `${g.emoji} ${g.labelHe.split(" ")[0]}`])
  ];
  const PREF_DOMAINS = DOMAIN_CHIPS.filter(([id]) => id !== "");
  const PREF_LEVELS = [
    ["student", "🎓 סטודנט"], ["intern", "🌱 מתמחה / Intern"],
    ["no_exp", "🚀 ללא ניסיון (0)"], ["junior", "⚡ ג׳וניור (1–3 שנים)"]
  ];
  const PREF_WORK_MODES = [["remote", "🏠 מרחוק"], ["hybrid", "🔀 היברידי"], ["onsite", "🏢 משרד"]];
  const ALERT_TYPE_OPTIONS = [["high_match", "🔥 בהתאמה גבוהה"], ["direct", "🏢 Direct ATS"], ["student", "🎓 סטודנט / מתמחה"], ["remote", "🏠 מרחוק"]];
  const QA_CATS = [
    ["", "הכל"], ["identity", "👤 שמות"], ["location", "📍 מיקום ומעבר"],
    ["legal", "⚖️ ויזות וחוקי"], ["academic", "🎓 לימודים"], ["history", "💼 עבר בחברה"],
    ["background", "🎖️ צבא ורקע"], ["availability", "⏱️ זמינות ושכר"], ["links", "🔗 קישורים ומכתב"]
  ];

  let allAlerts = [];
  let unseenBadgeIds = new Set();
  let badgeClearedThisSession = false;
  let triedAutoProfileRefresh = false;
  let savedPresets = [];
  let companyLogosMap = {};
  let selectedDomain = "";
  let selectedSubcats = new Set();
  let kpiFilterMode = "all"; // "all" | "high" | "slot0" | "slot1"
  let draftAlertTypes = new Set();
  let activeQuickFilters = new Set();
  let currentDetailJob = null;
  let currentSettings = { ...S.DEFAULT_SETTINGS };
  let currentProfile = {};
  let selectedQaCat = "";
  let fullQaBank = [];
  let draftPrefDomains = new Set();
  let draftPrefLevels = new Set();
  let draftPrefWorkModes = new Set();
  let toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }
  function copyText(text, label = "") {
    if (!text) return;
    navigator.clipboard?.writeText(String(text)).then(() => toast(`📋 הועתק${label ? ": " + label : "!"}`)).catch(() => toast("⚠️ לא ניתן להעתיק — סמן ידנית"));
  }
  function splitBullets(raw) { return String(raw || "").split(/\s*\|\s*|\r?\n+/).map((s) => s.trim()).filter((s) => s.length >= 2); }
  function parseKwList(raw) { return String(raw || "").split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 30); }
  function fmtDateTime(ts) {
    if (!ts) return "טרם אופס";
    const d = new Date(ts); if (Number.isNaN(d.getTime())) return "";
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function fmtShortDay(iso) {
    if (!iso) return "";
    const d = new Date(iso); if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  function inferParentDom(item) {
    if (S && typeof S.classifyJobTaxonomy === "function") {
      return S.classifyJobTaxonomy(item).parentId;
    }
    return item.parent_domain || "dev";
  }
  function enrichedProfile(p) {
    const baseParts = String(p.full_name || "").trim().split(/\s+/);
    const hasHeb = /[\u0590-\u05FF]/.test(p.full_name || "");
    const fEn = p.first_name_en || (!hasHeb ? baseParts[0] : "") || "";
    const lEn = p.last_name_en || (!hasHeb ? baseParts.slice(1).join(" ") : "") || "";
    const fHe = p.first_name_he || (hasHeb ? baseParts[0] : "") || "";
    const lHe = p.last_name_he || (hasHeb ? baseParts.slice(1).join(" ") : "") || "";
    return {
      ...p,
      first_name_en: /[\u0590-\u05FF]/.test(fEn) ? "" : fEn,
      last_name_en: /[\u0590-\u05FF]/.test(lEn) ? "" : lEn,
      full_name_en: /[\u0590-\u05FF]/.test(p.full_name_en || "") ? `${/[\u0590-\u05FF]/.test(fEn) ? "" : fEn} ${/[\u0590-\u05FF]/.test(lEn) ? "" : lEn}`.trim() : (p.full_name_en || `${fEn} ${lEn}`.trim()),
      first_name_he: fHe, last_name_he: lHe,
      full_name_he: p.full_name_he || `${fHe} ${lHe}`.trim()
    };
  }

  function switchTab(tabId) {
    closeHelpPop();
    document.querySelectorAll(".cm-tab-btn[data-t]").forEach((b) => b.classList.toggle("active", b.dataset.t === tabId));
    document.querySelectorAll(".cm-panel").forEach((p) => p.classList.toggle("active", p.id === "p-" + tabId));
    if (tabId === "alerts") closeJobDetail();
  }
  document.querySelectorAll(".cm-tab-btn[data-t]").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.t)));
  document.getElementById("btnExpandFull")?.addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?full=1"), active: true }));

  // Onboarding Overlay (launched from first-run OR from Settings tab!)
  const overlayEl = document.getElementById("onboarding-overlay");
  document.getElementById("openPrivacyGuideBtn")?.addEventListener("click", () => { overlayEl.hidden = false; });
  document.getElementById("btn-onboard-close-x").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { onboardingDone: true } }, () => { overlayEl.hidden = true; loadAll(); });
  });
  document.getElementById("btn-onboard-finish").addEventListener("click", () => {
    chrome.runtime.sendMessage({
      type: "JR_UPDATE_SETTINGS",
      settings: {
        onboardingDone: true,
        autofillEnabled: document.getElementById("ob-autofill-on").checked,
        onlySinceLastAck: document.getElementById("ob-since-ack").checked
      }
    }, () => { overlayEl.hidden = true; loadAll(); toast("🌿 מעולה! המדריך זמין תמיד בהגדרות."); });
  });
  document.getElementById("btn-onboard-prefs").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { onboardingDone: true } }, () => { overlayEl.hidden = true; switchTab("prefs"); loadAll(); });
  });

  function itemMatchesSubcat(item, subObj) {
    if (!subObj || !Array.isArray(subObj.kw)) return false;
    const hay = `${item.title || ""} ${item.domain || ""} ${item.required_skills || ""} ${item.summary_he || ""} ${item.requirements_must || ""}`.toLowerCase();
    return subObj.kw.some((k) => hay.includes(k.toLowerCase()));
  }

  function renderSubCategoryBar() {
    const bar = document.getElementById("subCategoryBar");
    if (!bar) return;
    const parent = TAXONOMY.find((g) => g.id === selectedDomain);
    if (!parent || !Array.isArray(parent.subs) || !parent.subs.length) {
      bar.style.display = "none";
      delete bar.dataset.dom;
      bar.replaceChildren();
      return;
    }
    bar.dataset.dom = parent.id;
    const pool = allAlerts.filter((item) => inferParentDom(item) === parent.id);
    const head = document.createElement("div");
    head.className = "subcat-drill-head";
    const title = document.createElement("span");
    title.textContent = `${parent.emoji} תתי-קטגוריות ב${parent.labelHe} (${pool.length}):`;
    head.append(title);
    if (selectedSubcats.size) {
      const clr = document.createElement("button");
      clr.type = "button"; clr.className = "cm-btn cm-btn-sec cm-btn-sm";
      clr.textContent = `↺ הכל (${pool.length})`;
      clr.addEventListener("click", () => { selectedSubcats.clear(); renderSubCategoryBar(); renderFilteredAlerts(); });
      head.append(clr);
    }
    const wrap = document.createElement("div");
    wrap.className = "subcat-pills-wrap";
    parent.subs.forEach((sub) => {
      const cnt = pool.filter((item) => itemMatchesSubcat(item, sub)).length;
      const b = document.createElement("button");
      b.type = "button";
      const act = selectedSubcats.has(sub.id);
      b.className = "subcat-pill" + (act ? " active" : "");
      b.textContent = sub.labelHe;
      const cSpan = document.createElement("span");
      cSpan.className = "subcat-cnt"; cSpan.textContent = `(${cnt})`;
      b.append(document.createTextNode(" "), cSpan);
      b.addEventListener("click", () => {
        if (selectedSubcats.has(sub.id)) selectedSubcats.delete(sub.id);
        else selectedSubcats.add(sub.id);
        renderSubCategoryBar(); renderFilteredAlerts();
      });
      wrap.append(b);
    });
    bar.replaceChildren(head, wrap);
    bar.style.display = "block";
  }

  function renderFilterChips() {
    const domBox = document.getElementById("alertDomainChips"); domBox.replaceChildren();
    DOMAIN_CHIPS.forEach(([id, lbl]) => {
      const b = document.createElement("button"); b.type = "button";
      b.className = "cm-chip" + (selectedDomain === id ? " active" : "");
      if (id) b.dataset.dom = id;
      b.textContent = lbl;
      b.addEventListener("click", () => {
        selectedDomain = id;
        selectedSubcats.clear();
        renderFilterChips();
        renderSubCategoryBar();
        renderFilteredAlerts();
      });
      domBox.append(b);
    });
    const qBox = document.getElementById("alertQuickChips");
    if (qBox) qBox.replaceChildren();
    renderSubCategoryBar();
  }

  function renderAlertTypeChips() {
    const box = document.getElementById("cfgAlertTypeChips");
    if (!box) return;
    box.replaceChildren();
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "cm-chip" + (draftAlertTypes.size === 0 ? " active" : "");
    allBtn.textContent = "✨ הכל";
    allBtn.addEventListener("click", () => { draftAlertTypes.clear(); renderAlertTypeChips(); });
    box.append(allBtn);
    ALERT_TYPE_OPTIONS.forEach(([id, lbl]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cm-chip" + (draftAlertTypes.has(id) ? " active" : "");
      b.textContent = lbl;
      b.addEventListener("click", () => {
        if (draftAlertTypes.has(id)) draftAlertTypes.delete(id);
        else draftAlertTypes.add(id);
        renderAlertTypeChips();
      });
      box.append(b);
    });
  }

  function matchesSavedPreset(item, preset) {
    if (!preset) return true;
    const hay = `${item.title || ""} ${item.company || ""} ${item.location || ""} ${item.domain || ""} ${item.required_skills || ""} ${item.summary_he || ""}`.toLowerCase();
    if (preset.category && inferParentDom(item) !== preset.category) return false;
    if (preset.query && !hay.includes(String(preset.query).toLowerCase())) return false;
    if (preset.minScore && (Number(item.score) || 0) < Number(preset.minScore)) return false;
    if (preset.radiusKm && Number(preset.radiusKm) > 0) {
      const isRem = /remote|מרחוק|מהבית/i.test(`${item.work_mode || ""} ${item.location || ""}`);
      if (!isRem && item.distKm != null && item.distKm > Number(preset.radiusKm)) return false;
    }
    return true;
  }

  function renderKpiQuad() {
    const hiThresh = Number(currentSettings.highMatchThreshold || 80);
    const allCnt = allAlerts.length;
    const hiCnt = allAlerts.filter((it) => (Number(it.score) || 0) >= hiThresh).length;
    const setText = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = String(v); };
    setText("kpiAllCount", allCnt);
    setText("kpiHighCount", hiCnt);
    const hiSel = document.getElementById("kpiHighPctSel");
    if (hiSel) hiSel.value = String(hiThresh);
    document.getElementById("kpiAllCard")?.classList.toggle("active", kpiFilterMode === "all");
    document.getElementById("kpiHighCard")?.classList.toggle("active", kpiFilterMode === "high");

    [0, 1].forEach((idx) => {
      const p = savedPresets[idx];
      const card = document.getElementById(`kpiSlot${idx}Card`);
      card?.classList.toggle("active", kpiFilterMode === `slot${idx}`);
      if (p) {
        setText(`kpiSlot${idx}Title`, `⭐ ${p.name || p.label || `חיפוש שמור ${idx + 1}`}`);
        setText(`kpiSlot${idx}Count`, allAlerts.filter((it) => matchesSavedPreset(it, p)).length);
        setText(`kpiSlot${idx}Sub`, [p.category, p.query, p.radiusKm ? `${p.radiusKm} ק"מ` : ""].filter(Boolean).join(" • ") || "מסונכרן מהאתר");
      } else {
        setText(`kpiSlot${idx}Title`, `⭐ חיפוש שמור ${idx + 1}`);
        setText(`kpiSlot${idx}Count`, "—");
        setText(`kpiSlot${idx}Sub`, "שמור באתר להגדרות");
      }
    });
  }

  function renderPrefChips() {
    const mk = (elId, items, setRef) => {
      const box = document.getElementById(elId); if (!box) return; box.replaceChildren();
      items.forEach(([id, lbl]) => {
        const b = document.createElement("button"); b.type = "button";
        b.className = "cm-chip" + (setRef.has(id) ? " active" : ""); b.textContent = lbl;
        b.addEventListener("click", () => { if (setRef.has(id)) setRef.delete(id); else setRef.add(id); renderPrefChips(); });
        box.append(b);
      });
    };
    mk("prefDomainChips", PREF_DOMAINS, draftPrefDomains);
    mk("prefLevelChips", PREF_LEVELS, draftPrefLevels);
    mk("prefWorkModeChips", PREF_WORK_MODES, draftPrefWorkModes);
  }

  function renderQaCatChips() {
    const box = document.getElementById("qaCatChips"); box.replaceChildren();
    const counts = new Map();
    for (const r of fullQaBank) {
      const c = r.category || "history";
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    QA_CATS.forEach(([id, lbl]) => {
      const cnt = id ? (counts.get(id) || 0) : fullQaBank.length;
      const b = document.createElement("button"); b.type = "button";
      b.className = "cm-chip" + (selectedQaCat === id ? " active" : "");
      b.textContent = `${lbl} (${cnt})`;
      b.addEventListener("click", () => { selectedQaCat = id; renderQaCatChips(); renderQaList(document.getElementById("qaSearch").value); });
      box.append(b);
    });
  }

  function renderActivePrefsSummary(cfg) {
    const parts = [];
    const domMap = Object.fromEntries(PREF_DOMAINS);
    const lvlMap = Object.fromEntries(PREF_LEVELS);
    if (cfg.alertPreferredDomains?.length) parts.push(cfg.alertPreferredDomains.map((d) => domMap[d] || d).join(", "));
    if (cfg.alertLevels?.length) parts.push(cfg.alertLevels.map((l) => lvlMap[l] || l).join(", "));
    if (cfg.alertIncludeKeywords?.length) parts.push(`מילים: ${cfg.alertIncludeKeywords.slice(0, 3).join(", ")}`);
    if (cfg.alertExcludeKeywords?.length) parts.push(`ללא: ${cfg.alertExcludeKeywords.slice(0, 2).join(", ")}`);
    document.getElementById("activePrefsSummary").textContent = parts.length
      ? `🎯 סינון שמור פעיל: ${parts.join(" • ")}`
      : "🎯 עדיין לא נשמרו העדפות אישיות — עבור ללשונית 'העדפות' כדי לסנן משרות לא רלוונטיות.";
  }

  function renderSyncedPresets(presets) {
    const box = document.getElementById("syncedPresetsList");
    document.getElementById("savedPresetsCnt").textContent = String(presets.length);
    box.replaceChildren();
    if (!presets.length) {
      const em = document.createElement("div"); em.className = "muted"; em.style.gridColumn = "1 / -1";
      em.textContent = "אין עדיין חיפושים שמורים מהאתר."; box.append(em); return;
    }
    presets.slice(0, 12).forEach((p) => {
      const row = document.createElement("div"); row.className = "item row"; row.style.justifyContent = "space-between"; row.style.marginBottom = "0";
      const info = document.createElement("div");
      const title = document.createElement("b"); title.textContent = `⭐ ${p.name || p.label || "חיפוש שמור"}`;
      const sub = document.createElement("div"); sub.className = "muted";
      sub.textContent = [p.query, p.category, p.radiusKm ? `עד ${p.radiusKm} ק"מ` : ""].filter(Boolean).join(" • ") || "מהאתר";
      info.append(title, sub);
      const loadBtn = document.createElement("button"); loadBtn.type = "button"; loadBtn.className = "cm-btn cm-btn-soft cm-btn-sm"; loadBtn.textContent = "טען";
      loadBtn.addEventListener("click", () => {
        if (p.category && PREF_DOMAINS.some(([id]) => id === p.category)) draftPrefDomains = new Set([p.category]);
        if (p.query) document.getElementById("prefIncludeKw").value = p.query;
        if (p.radiusKm) document.getElementById("prefMaxDistKm").value = String(p.radiusKm);
        renderPrefChips(); toast(`⭐ נטען "${p.name || "חיפוש שמור"}" — לחץ 'שמור'`);
      });
      row.append(info, loadBtn); box.append(row);
    });
  }

  function renderVaultAndDriveCvs(syncedCvs, vaultMeta, legacyCache) {
    const driveBox = document.getElementById("syncedCvsList");
    const vaultBox = document.getElementById("cvCacheList");
    driveBox.replaceChildren(); vaultBox.replaceChildren();

    const driveCount = syncedCvs.filter((c) => c.drive_file_id).length;
    const cachedById = new Map(vaultMeta.map((m) => [String(m.id), m]));
    document.getElementById("syncDriveCountVal").textContent = `${driveCount} / 30 קבצים`;
    document.getElementById("syncVaultCountVal").textContent = `${vaultMeta.length + legacyCache.length} מוכנים`;

    if (!syncedCvs.length) {
      const em = document.createElement("div"); em.className = "muted";
      em.textContent = "לא נמצאו קבצים מהחשבון. לחץ 'משוך משתמש וקו״ח' או פתח את אתר Job Radar.";
      driveBox.append(em);
    } else {
      syncedCvs.slice(0, 30).forEach((cv) => {
        const isCached = cachedById.has(String(cv.id));
        const row = document.createElement("div"); row.className = "item row"; row.style.justifyContent = "space-between";
        const left = document.createElement("div"); left.style.flex = "1"; left.style.minWidth = "0";
        const nm = document.createElement("div"); nm.style.cssText = "font-size:11.2px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        nm.textContent = `${cv.is_default ? "★ " : "📄 "}${cv.filename}`;
        const badges = document.createElement("div"); badges.className = "row"; badges.style.marginTop = "2px";
        const srcB = document.createElement("span"); srcB.className = "mini-tag " + (cv.drive_file_id ? "drive" : "direct");
        srcB.textContent = cv.drive_file_id ? "☁️ Drive" : "💻 אתר"; badges.append(srcB);
        if (cv.size_bytes) { const sz = document.createElement("span"); sz.className = "mini-tag"; sz.textContent = `${Math.round(cv.size_bytes / 1024)} KB`; badges.append(sz); }
        if (isCached) { const cb = document.createElement("span"); cb.className = "mini-tag cached"; cb.textContent = "⚡ שמור מהיר"; badges.append(cb); }
        left.append(nm, badges); row.append(left);
        if (cv.drive_file_id) {
          const dlBtn = document.createElement("button"); dlBtn.type = "button";
          dlBtn.className = "cm-btn cm-btn-sm " + (isCached ? "cm-btn-sec" : "cm-btn-soft");
          dlBtn.textContent = isCached ? "↻ רענן" : "⬇️ הורד";
          dlBtn.addEventListener("click", () => {
            dlBtn.disabled = true; dlBtn.textContent = "⏳...";
            chrome.runtime.sendMessage({ type: "JR_DOWNLOAD_CV_FROM_DRIVE", cv }, (res) => {
              if (res?.ok) { toast(`✅ ירד מ-Drive: ${res.filename}`); loadAll(); }
              else { dlBtn.disabled = false; dlBtn.textContent = "⬇️ הורד"; toast(`⚠️ ${res?.error || "שגיאה בהורדה"}`); }
            });
          });
          row.append(dlBtn);
        }
        driveBox.append(row);
      });
    }

    const allLocal = [
      ...vaultMeta.map((m) => ({ ...m, _kind: "idb" })),
      ...legacyCache.map((c, idx) => ({ id: "leg_" + idx, filename: c.filename, size: c.size || 0, source: "local", isDefault: c.isDefault, _kind: "legacy", _idx: idx }))
    ];
    if (!allLocal.length) {
      const em = document.createElement("div"); em.className = "muted";
      em.textContent = "אין קובץ PDF במטמון עדיין. הורד מ-Drive או העלה קובץ כאן.";
      vaultBox.append(em); return;
    }
    allLocal.forEach((cv) => {
      const div = document.createElement("div"); div.className = "item row"; div.style.justifyContent = "space-between";
      const lbl = document.createElement("div"); lbl.style.cssText = "font-size:11px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      lbl.textContent = `${cv.isDefault ? "★ " : ""}${cv.source === "drive" ? "☁️" : "📄"} ${cv.filename} (${Math.round((cv.size || 0) / 1024)} KB)`;
      const acts = document.createElement("div"); acts.className = "row";
      const defBtn = document.createElement("button"); defBtn.className = "cm-btn cm-btn-sec cm-btn-sm"; defBtn.textContent = "★";
      defBtn.addEventListener("click", () => {
        if (cv._kind === "idb") chrome.runtime.sendMessage({ type: "JR_SET_DEFAULT_VAULT_PDF", id: cv.id }, () => { loadAll(); toast("★ עודכן ברירת מחדל"); });
        else { const next = legacyCache.map((c, i) => ({ ...c, isDefault: i === cv._idx })); chrome.storage.local.set({ jr_cv_cache_v10: next }, () => { loadAll(); toast("★ עודכן ברירת מחדל"); }); }
      });
      const delBtn = document.createElement("button"); delBtn.className = "cm-btn cm-btn-rose cm-btn-sm"; delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        if (cv._kind === "idb") chrome.runtime.sendMessage({ type: "JR_DELETE_VAULT_PDF", id: cv.id }, () => { loadAll(); toast("🗑️ הוסר מהמטמון"); });
        else { const next = legacyCache.filter((_, i) => i !== cv._idx); chrome.storage.local.set({ jr_cv_cache_v10: next }, () => { loadAll(); toast("🗑️ הוסר"); }); }
      });
      acts.append(defBtn, delBtn); div.append(lbl, acts); vaultBox.append(div);
    });
  }

  function closeJobDetail() {
    currentDetailJob = null;
    document.getElementById("jobDetailPane").classList.remove("active");
    document.getElementById("alertsListView").style.display = "block";
  }

  function renderJobQuickQa(item) {
    const box = document.getElementById("detailQuickQaList"); box.replaceChildren();
    const ep = enrichedProfile(currentProfile);
    const intro = S.interpolateTemplate(ep.intro_template || "Hi {company} team, I'm applying for the {title} role.", ep, item);
    const entries = [
      ["שם מלא (EN)", ep.full_name_en], ["שם מלא (HE)", ep.full_name_he],
      ["אימייל", ep.email], ["טלפון", ep.phone],
      ["עיר / מדינה", [ep.city, ep.country || "Israel"].filter(Boolean).join(", ")],
      ["מוסד ותואר", [ep.university, ep.degree].filter(Boolean).join(" — ")],
      ["LinkedIn", ep.linkedin], ["GitHub", ep.github],
      ["אישור עבודה / ויזה", ep.work_auth || (ep.visa_sponsorship ? `ויזה: ${ep.visa_sponsorship}` : "")],
      ["רילוקיישן / מעבר", ep.relocation_note],
      ["שירות צבאי / רקע", ep.military_service],
      ["זמינות / שכר", [ep.notice_period || ep.availability, ep.salary_expect].filter(Boolean).join(" • ")],
      ["פתיח מותאם למשרה זו", intro]
    ].filter(([, v]) => v && String(v).trim());

    if (!entries.length) {
      const em = document.createElement("div"); em.className = "muted";
      em.textContent = "לחץ '✏️ ערוך פרטים' כדי למלא פעם אחת ולהעתיק לכל משרה בלחיצה.";
      box.append(em); return;
    }
    entries.forEach(([lbl, val]) => {
      const row = document.createElement("div"); row.className = "qa-copy-row";
      const info = document.createElement("div"); info.className = "qa-copy-val";
      const b = document.createElement("b"); b.style.color = "var(--ink)"; b.textContent = lbl + ": ";
      info.append(b, document.createTextNode(String(val)));
      const cp = document.createElement("button"); cp.type = "button"; cp.className = "cm-btn cm-btn-soft cm-btn-sm"; cp.textContent = "📋 העתק";
      cp.addEventListener("click", () => copyText(val, lbl));
      row.append(info, cp); box.append(row);
    });
  }

  const EXT_HE_LOC_MAP = [
    [/\bInternational\s+Remote\s*\([^)]*\)/gi, "מרחוק בינלאומי"],
    [/\bRemote\s*\(?\s*Israel\s*\)?/gi, "מרחוק (ישראל)"],
    [/\bHaifa\s*\(\s*MATAM\s*\)/gi, 'חיפה (מת"ם)'],
    [/\bBen\s+Gurion\s+Airport\b/gi, 'נתב"ג'],
    [/\bAirport\s+City\b/gi, "איירפורט סיטי"],
    [/\bTel[\s-]+Aviv[\s-]+Yafo\b/gi, "תל אביב-יפו"],
    [/\bTel[\s-]+Aviv\b/gi, "תל אביב"],
    [/\bPetah\s+Tikva\b|\bPetach\s+Tikva\b/gi, "פתח תקווה"],
    [/\bRishon\s+Le[\s-]?Zion\b/gi, "ראשון לציון"],
    [/\bMigdal\s+Ha['’]?Emek\b/gi, "מגדל העמק"],
    [/\bYokneam\s+Illit\b/gi, "יקנעם עילית"],
    [/\bRamat\s+HaSharon\b/gi, "רמת השרון"],
    [/\bHod\s+HaSharon\b/gi, "הוד השרון"],
    [/\bRosh\s+Ha['’]?Ayin\b/gi, "ראש העין"],
    [/\bRamat\s+Gan\b/gi, "רמת גן"],
    [/\bBnei\s+Brak\b/gi, "בני ברק"],
    [/\bBat\s+Yam\b/gi, "בת ים"],
    [/\bKfar\s+Saba\b/gi, "כפר סבא"],
    [/\bKiryat\s+Ono\b/gi, "קריית אונו"],
    [/\bKiryat\s+Tivon\b/gi, "קריית טבעון"],
    [/\bNess?\s+Ziona\b/gi, "נס ציונה"],
    [/\bBe['’]?er\s+Sheva\b|\bBeersheba\b/gi, "באר שבע"],
    [/\bBe['’]?er\s+Ya['’]?akov\b/gi, "באר יעקב"],
    [/\bHerzliya\b/gi, "הרצליה"],
    [/\bRa['’]?anana\b/gi, "רעננה"],
    [/\bHaifa\b/gi, "חיפה"],
    [/\bHolon\b/gi, "חולון"],
    [/\bJerusalem\b/gi, "ירושלים"],
    [/\bModi['’]?in\b/gi, "מודיעין"],
    [/\bRehovot\b/gi, "רחובות"],
    [/\bNetanya\b/gi, "נתניה"],
    [/\bAshdod\b/gi, "אשדוד"],
    [/\bAshkelon\b/gi, "אשקלון"],
    [/\bYokneam\b/gi, "יקנעם"],
    [/\bKarmiel\b/gi, "כרמיאל"],
    [/\bGivatayim\b/gi, "גבעתיים"],
    [/\bLod\b/gi, "לוד"],
    [/\bRamla\b/gi, "רמלה"],
    [/\bYavne\b/gi, "יבנה"],
    [/\bYehud\b/gi, "יהוד"],
    [/\bShoham\b/gi, "שוהם"],
    [/\bCaesarea\b/gi, "קיסריה"],
    [/\bKrayot\b/gi, "קריות"],
    [/\bGush\s+Dan\b/gi, "גוש דן"],
    [/\bCenter\s+District\b|\bCentral\s+Israel\b|\bCenter\s*\(\s*Israel\s*\)/gi, "מרכז"],
    [/\bNorth\b/gi, "צפון"],
    [/\bSouth\b/gi, "דרום"],
    [/\bSharon\b/gi, "שרון"],
    [/\bShfela\b/gi, "שפלה"],
    [/\bCenter\b/gi, "מרכז"],
    [/\bRemote\b/gi, "מרחוק"],
    [/\bIsrael\b/gi, "ישראל"]
  ];
  function locHe(raw) {
    let out = String(raw || "").trim();
    if (!out) return "ישראל";
    if (/[\u0590-\u05ff]/.test(out)) out = out.replace(/\s*\([A-Za-z0-9\s/,'’.-]+\)/g, "").trim();
    for (const [re, he] of EXT_HE_LOC_MAP) out = out.replace(re, he);
    return out.replace(/,\s*ישראל\s*$/g, "").replace(/\s{2,}/g, " ").trim() || "ישראל";
  }
  function wmHe(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const low = s.toLowerCase();
    if (/remote|מרחוק|מהבית/.test(low)) return "מרחוק";
    if (/hybrid|היברידי/.test(low)) return "היברידי";
    if (/on[\s-]?site|office|משרד/.test(low)) return "במשרד";
    return s;
  }

  function openJobDetail(item) {
    currentDetailJob = item;
    document.getElementById("alertsListView").style.display = "none";
    document.getElementById("jobDetailPane").classList.add("active");
    const mainCard = document.getElementById("detailMainCard");
    if (mainCard) mainCard.dataset.dom = inferParentDom(item);
    document.getElementById("detailScorePill").textContent = `✨ ${item.score || 80}%`;
    document.getElementById("detailTitle").textContent = item.title || "משרה";
    const detTileWrap = document.getElementById("detailCoTileWrap");
    if (detTileWrap) {
      detTileWrap.replaceChildren();
      const detAsset = resolveExtCompanyAsset(item.company, 0);
      const detTile = buildExtCoCornerTile(detAsset);
      if (detTile) detTileWrap.append(detTile);
    }
    const locParts = [item.company || "מעסיק", locHe(item.location)];
    if (item.distKm != null) locParts.push(`📍 ~${item.distKm} ק"מ`);
    document.getElementById("detailCompLoc").textContent = locParts.join(" • ");
    const tagsEl = document.getElementById("detailTags"); tagsEl.replaceChildren();
    const addTag = (txt, cls = "") => { if (!txt) return; const sp = document.createElement("span"); sp.className = "mini-tag" + (cls ? " " + cls : ""); sp.textContent = txt; tagsEl.append(sp); };
    if (item.domain) addTag(`🧭 ${item.domain}`);
    if (item.level) addTag(`🎓 ${item.level}`);
    if (item.work_mode) addTag(`🏠 ${wmHe(item.work_mode)}`);
    if (item.first_seen_at) addTag(`🆕 נוסף ${fmtShortDay(item.first_seen_at)}`);
    if (item.is_direct_ats) addTag(`🏢 ${item.primary_source || "Direct ATS"}`, "direct");

    renderJobQuickQa(item);
    const ovList = document.getElementById("detailOverviewList"); ovList.replaceChildren();
    const ovItems = splitBullets(item.role_overview);
    (ovItems.length ? ovItems : (item.summary_he ? [item.summary_he] : ["אין תיאור נוסף."])).forEach((l) => { const li = document.createElement("li"); li.textContent = l; ovList.append(li); });
    const mustBox = document.getElementById("detailMustBox");
    const mustList = document.getElementById("detailMustList"); mustList.replaceChildren();
    const mustItems = splitBullets(item.requirements_must);
    mustBox.style.display = mustItems.length ? "block" : "none";
    mustItems.forEach((l) => { const li = document.createElement("li"); li.textContent = l; mustList.append(li); });
    const skBox = document.getElementById("detailSkillsBox");
    const skWrap = document.getElementById("detailSkillsTags"); skWrap.replaceChildren();
    const skills = String(item.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    skBox.style.display = skills.length ? "block" : "none";
    skills.forEach((sk) => { const sp = document.createElement("span"); sp.className = "skill-tag"; sp.textContent = sk; skWrap.append(sp); });
    const niceBox = document.getElementById("detailNiceBox");
    const niceList = document.getElementById("detailNiceList"); niceList.replaceChildren();
    const niceItems = splitBullets(item.requirements_nice);
    niceBox.style.display = niceItems.length ? "block" : "none";
    niceItems.forEach((l) => { const li = document.createElement("li"); li.textContent = l; niceList.append(li); });
  }

  function normCoKey(str) {
    return String(str || "")
      .replace(/\s*\(placement agency\)/i, "")
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/בע["״]מ|ltd\.?|inc\.?|israel|ישראל/gi, "")
      .toLowerCase()
      .replace(/[^a-z0-9\u0590-\u05ff]+/g, "");
  }

  function resolveExtCompanyAsset(companyName, idx = 0) {
    const mode = currentSettings.bgMode || "company_mix";
    if (mode === "none") return null;
    const raw = String(companyName || "").trim();
    const isAg = !raw || /placement agency|השמה|חברה חסויה|confidential|gotfriends|sqlink|ethosia|nisha|dialog|seev|tcmcareer|manpower|experis|cps/i.test(raw);
    const style = mode === "company_regular" ? "regular" : (mode === "company_cartoon" ? "cartoon" : (idx % 2 === 1 ? "cartoon" : "regular"));
    if (isAg) return { style, kind: "mascot", url: "icons/icon128.png", name: raw || "מעסיק" };
    const k = normCoKey(raw);
    const aliasMap = { mertensmalamteam: "malamteam", abrard: "abra", "צפוןmatrix": "matrix", eladsystems: "eladsoftware", "קבוצתaman": "amangroup", "אלביט": "elbitsystems", "אלביטמערכות": "elbitsystems", "רפאל": "rafael", "מטריקס": "matrix", "אמרל": "amarel" };
    const target = aliasMap[k] || k;
    let rec = null;
    for (const [slug, v] of Object.entries(companyLogosMap || {})) {
      const sk = normCoKey(slug);
      const nk = normCoKey(v?.name || "");
      if (sk === target || nk === target || (sk.length >= 4 && (target.includes(sk) || sk.includes(target)))) {
        rec = v; break;
      }
    }
    if (rec && (rec.is_agency || rec.asset_status === "MASCOT" || rec.logo_url === "mascot")) {
      return { style, kind: "mascot", url: "icons/icon128.png", name: raw };
    }
    const sq = rec && /^https:\/\//i.test(rec.square_url || rec.logo_url || "") ? (rec.square_url || rec.logo_url) : "";
    const ca = rec && /^https:\/\//i.test(rec.cartoon_logo_url || "") ? rec.cartoon_logo_url : "";
    if (style === "cartoon" && ca) return { style: "cartoon", kind: "cartoon", url: ca, name: raw };
    if (style === "regular" && sq) return { style: "regular", kind: "square", url: sq, name: raw };
    if (ca || sq) return { style, kind: ca ? "cartoon" : "square", url: ca || sq, name: raw };
    return { style, kind: "watermark", url: "", name: raw };
  }

  function buildExtCoCornerTile(asset) {
    if (!asset) return null;
    const tile = document.createElement("div");
    tile.className = "co-corner-tile";
    const makeFallback = () => {
      const fb = document.createElement("div");
      fb.className = "co-corner-fallback";
      fb.textContent = String(asset.name || "Job Radar").slice(0, 18);
      return fb;
    };
    if (asset.url) {
      const img = document.createElement("img");
      img.className = "co-corner-img" + (asset.kind === "square" ? " is-sq" : "");
      img.src = asset.url;
      img.alt = asset.name || "";
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("error", () => {
        tile.replaceChildren(makeFallback());
      });
      tile.append(img);
    } else {
      tile.append(makeFallback());
    }
    return tile;
  }

  function matchesLevelFilter(item, lvl) {
    if (!lvl) return true;
    const raw = `${item.level || ""} ${item.title || ""}`.toLowerCase();
    const minY = Number(item.min_years_exp ?? -1);
    if (lvl === "student") return /student|סטודנט/.test(raw);
    if (lvl === "intern") return /intern|מתמח|התמחות/.test(raw);
    if (lvl === "entry") return minY === 0 || /no exp|entry|ללא ניסיון|ללא נסיון|0\s*[-–]\s*1/.test(raw);
    if (lvl === "junior01") return (minY >= 0 && minY <= 1) || /junior|ג'וניור|גוניור|0\s*[-–]\s*1|1\s*year/.test(raw);
    if (lvl === "junior12") return (minY >= 1 && minY <= 3) || /junior|ג'וניור|גוניור|1\s*[-–]\s*2|2\s*[-–]\s*3/.test(raw);
    return true;
  }

  const DOMAIN_META_MAP = Object.fromEntries(
    TAXONOMY.map((g) => [g.id, { emoji: g.emoji, label: g.labelHe.split(" ")[0], full: g.labelHe }])
  );

  function jobTimestampMs(item) {
    const raw = item?.first_seen_at || item?.published_date || item?.updated_at || item?.discoveredAt || "";
    const ts = Date.parse(raw);
    return Number.isNaN(ts) ? 0 : ts;
  }

  function fmtRelativeDay(item) {
    const ts = jobTimestampMs(item);
    if (!ts) return "";
    const diffH = Math.max(0, (Date.now() - ts) / 3600000);
    if (diffH < 6) return "🆕 ממש עכשיו";
    if (diffH < 24) return "🆕 היום";
    if (diffH < 48) return "🕒 אתמול";
    return `📅 ${fmtShortDay(item.first_seen_at || item.published_date || item.discoveredAt)}`;
  }

  function companyQuality(item) {
    if (S && typeof S.computeCompanyQualityExt === "function") {
      return S.computeCompanyQualityExt(item);
    }
    return { score: item.is_direct_ats ? 84 : 70, tier: item.is_direct_ats ? "direct" : "good", label: item.is_direct_ats ? "🏢 ATS ישיר" : "✅ מאומת" };
  }

  function sortAlertsList(list, sortBy) {
    const arr = [...list];
    const mode = sortBy || "score_desc";
    if (mode === "newest") {
      arr.sort((a, b) => (jobTimestampMs(b) - jobTimestampMs(a)) || ((Number(b.score) || 0) - (Number(a.score) || 0)));
    } else if (mode === "oldest") {
      arr.sort((a, b) => {
        const ta = jobTimestampMs(a) || Number.MAX_SAFE_INTEGER;
        const tb = jobTimestampMs(b) || Number.MAX_SAFE_INTEGER;
        return (ta - tb) || ((Number(b.score) || 0) - (Number(a.score) || 0));
      });
    } else if (mode === "company_quality") {
      arr.sort((a, b) => (companyQuality(b).score - companyQuality(a).score) || ((Number(b.score) || 0) - (Number(a.score) || 0)));
    } else if (mode === "smart_combo") {
      const combo = (it) => {
        const sc = Number(it.score) || 75;
        const q = companyQuality(it).score;
        const ts = jobTimestampMs(it);
        const days = ts ? Math.max(0, (Date.now() - ts) / 86400000) : 14;
        const fresh = Math.max(0, 100 - days * 7);
        return sc * 0.5 + q * 0.3 + fresh * 0.2;
      };
      arr.sort((a, b) => combo(b) - combo(a));
    } else if (mode === "distance") {
      const distVal = (it) => {
        const isRem = /remote|מרחוק|מהבית/i.test(`${it.work_mode || ""} ${it.location || ""}`);
        if (isRem) return -1;
        return it.distKm != null ? Number(it.distKm) : 9999;
      };
      arr.sort((a, b) => (distVal(a) - distVal(b)) || ((Number(b.score) || 0) - (Number(a.score) || 0)));
    } else if (mode === "company_az") {
      arr.sort((a, b) => String(a.company || "תתת").localeCompare(String(b.company || "תתת"), "he", { sensitivity: "base" }));
    } else {
      // score_desc (default)
      arr.sort((a, b) => ((Number(b.score) || 0) - (Number(a.score) || 0)) || (jobTimestampMs(b) - jobTimestampMs(a)));
    }
    return arr;
  }

  function applyViewModeUI(mode) {
    const m = mode === "list" || mode === "compact" ? mode : "grid";
    const box = document.getElementById("alertsList");
    if (box) {
      box.classList.toggle("view-list", m === "list");
      box.classList.toggle("view-compact", m === "compact");
    }
    document.querySelectorAll("#viewModeBtns .jr-view-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === m);
    });
  }

  function renderFilteredAlerts() {
    const box = document.getElementById("alertsList"); box.replaceChildren();
    applyViewModeUI(currentSettings.cardViewMode || "grid");
    const q = (document.getElementById("alertSearchInput")?.value || "").trim().toLowerCase();
    const hiThresh = Number(currentSettings.highMatchThreshold || 80);
    const sortBy = document.getElementById("filterSortSel")?.value || currentSettings.jobSortBy || "score_desc";
    const lvlFilter = document.getElementById("filterLevelSel")?.value || "";
    const workFilter = document.getElementById("filterWorkSel")?.value || "";
    const srcFilter = document.getElementById("filterSourceSel")?.value || "";
    const activeParent = TAXONOMY.find((g) => g.id === selectedDomain);
    const activeSubObjs = activeParent && selectedSubcats.size
      ? activeParent.subs.filter((s) => selectedSubcats.has(s.id))
      : [];
    const filteredRaw = allAlerts.filter((item) => {
      if (kpiFilterMode === "high" && (Number(item.score) || 0) < hiThresh) return false;
      if (kpiFilterMode === "slot0" && savedPresets[0] && !matchesSavedPreset(item, savedPresets[0])) return false;
      if (kpiFilterMode === "slot1" && savedPresets[1] && !matchesSavedPreset(item, savedPresets[1])) return false;
      if (selectedDomain && inferParentDom(item) !== selectedDomain) return false;
      if (activeSubObjs.length && !activeSubObjs.some((sub) => itemMatchesSubcat(item, sub))) return false;
      if (q && !`${item.title || ""} ${item.company || ""} ${item.location || ""} ${item.domain || ""} ${item.required_skills || ""} ${item.summary_he || ""} ${item.requirements_must || ""}`.toLowerCase().includes(q)) return false;
      if (lvlFilter && !matchesLevelFilter(item, lvlFilter)) return false;
      if (workFilter) {
        const wRaw = `${item.work_mode || ""} ${item.location || ""}`.toLowerCase();
        const isRem = /remote|מרחוק|מהבית/.test(wRaw);
        const isHyb = /hybrid|היבריד/.test(wRaw);
        if (workFilter === "remote" && !isRem) return false;
        if (workFilter === "hybrid" && !isHyb) return false;
        if (workFilter === "onsite" && (isRem || isHyb)) return false;
      }
      if (srcFilter === "direct" && !item.is_direct_ats) return false;
      return true;
    });
    const filtered = sortAlertsList(filteredRaw, sortBy);
    renderKpiQuad();
    const visCntEl = document.getElementById("alertsVisibleCnt");
    if (visCntEl) visCntEl.textContent = filtered.length === allAlerts.length ? String(allAlerts.length) : `${filtered.length} / ${allAlerts.length}`;
    const navBadge = document.getElementById("navUnreadBadge");
    if (navBadge) {
      navBadge.textContent = String(unseenBadgeIds.size);
      navBadge.hidden = unseenBadgeIds.size === 0;
    }
    if (!filtered.length) {
      const em = document.createElement("div"); em.className = "muted"; em.style.cssText = "grid-column:1 / -1;text-align:center;padding:20px 10px;";
      em.textContent = allAlerts.length ? "אין משרות שתואמות לסינון כרגע." : "נקי! אין כרגע משרות חדשות מאז האיפוס האחרון. לחץ '🔄 בדוק חדשות' למעלה.";
      box.append(em); return;
    }
    const digestCap = Math.max(12, Number(currentSettings.maxJobsPerDigest || 10) * 2);
    filtered.slice(0, digestCap).forEach((item, idx) => {
      const parentDom = inferParentDom(item);
      const domMeta = DOMAIN_META_MAP[parentDom] || { emoji: "💼", label: "כללי", full: "כללי" };
      const qual = companyQuality(item);
      const asset = resolveExtCompanyAsset(item.company, idx);
      const card = document.createElement("div");
      card.className = "job-item";
      card.dataset.dom = parentDom;
      card.setAttribute("role", "button"); card.tabIndex = 0;

      // Top zone: Uniform frosted-glass header tinted to the job's domain + crisp company logo tile
      const top = document.createElement("div");
      top.className = "job-item-top";
      const topMain = document.createElement("div");
      topMain.className = "job-item-top-main";

      const kicker = document.createElement("div");
      kicker.className = "job-item-kicker";
      const domPill = document.createElement("span");
      domPill.className = "dom-glass-pill";
      domPill.textContent = `${domMeta.emoji} ${domMeta.label}`;
      domPill.title = domMeta.full;
      const sc = document.createElement("span");
      sc.className = "score-pill";
      sc.textContent = `✨ ${item.score || 80}%`;
      kicker.append(domPill, sc);

      const t = document.createElement("div"); t.className = "job-item-title"; t.textContent = item.title || "משרה חדשה";

      const meta = document.createElement("div"); meta.className = "job-item-meta"; meta.style.marginTop = "2px";
      const addM = (txt, cls = "") => { if (!txt) return; const s = document.createElement("span"); s.className = "mini-tag" + (cls ? " " + cls : ""); s.textContent = txt; meta.append(s); };
      addM(item.company || "מעסיק"); addM(`${locHe(item.location)}${item.distKm != null ? ` (~${item.distKm} ק"מ)` : ""}`);
      if (item.work_mode) addM(wmHe(item.work_mode));
      topMain.append(kicker, t, meta);
      top.append(topMain);
      const cornerTile = buildExtCoCornerTile(asset);
      if (cornerTile) top.append(cornerTile);
      card.append(top);

      // Bottom zone: Frosted glass preview + company quality & date footer
      const prev = splitBullets(item.requirements_must)[0] || item.summary_he || "";
      const bot = document.createElement("div"); bot.className = "job-item-bottom";
      if (prev) {
        const s = document.createElement("div"); s.className = "job-item-sum";
        s.textContent = prev.length > 90 ? prev.slice(0, 89) + "…" : prev;
        bot.append(s);
      }
      const foot = document.createElement("div"); foot.className = "job-item-foot";
      const qBadge = document.createElement("span");
      qBadge.className = "qual-badge " + (qual.tier || "good");
      qBadge.textContent = sortBy === "company_quality" ? `${qual.label} (${qual.score})` : qual.label;
      qBadge.title = `ציון איכות ואמינות חברה: ${qual.score}/100`;
      const dtSpan = document.createElement("span");
      dtSpan.textContent = fmtRelativeDay(item);
      foot.append(qBadge, dtSpan);
      bot.append(foot);
      card.append(bot);

      card.addEventListener("click", () => openJobDetail(item));
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openJobDetail(item); } });
      box.append(card);
    });
  }

  function renderQaList(filter = "") {
    const box = document.getElementById("qaList"); box.replaceChildren();
    const f = filter.trim().toLowerCase();
    const ep = enrichedProfile(currentProfile);
    const filtered = fullQaBank.filter((r) => {
      if (selectedQaCat && (r.category || "history") !== selectedQaCat) return false;
      if (!f) return true;
      return `${r.labelHe || ""} ${(r.keywordsHe || []).join(" ")} ${(r.keywordsEn || []).join(" ")} ${r.answer?.textHe || ""} ${r.answer?.text || ""}`.toLowerCase().includes(f);
    });
    document.getElementById("qaCount").textContent = String(fullQaBank.length);
    if (!filtered.length) {
      const em = document.createElement("div"); em.className = "muted"; em.style.gridColumn = "1 / -1"; em.textContent = "לא נמצאו שאלות בקטגוריה זו.";
      box.append(em); return;
    }
    filtered.slice(0, 80).forEach((rule) => {
      const rawAns = rule.answer?.textHe || rule.answer?.text || (rule.answer?.boolean === true ? "כן" : (rule.answer?.boolean === false ? "לא" : ""));
      const resolved = S.interpolateTemplate(rawAns, ep, currentDetailJob);
      const div = document.createElement("div"); div.className = "item"; div.style.marginBottom = "0";
      const top = document.createElement("div"); top.className = "row"; top.style.justifyContent = "space-between";
      const title = document.createElement("b"); title.style.cssText = "font-size:11.5px;flex:1;";
      title.textContent = `${rule.autoFillAllowed !== false ? "🟢" : "🟡"} ${rule.labelHe || rule.id}`;
      const acts = document.createElement("div"); acts.className = "row"; acts.style.gap = "3px";
      const cpBtn = document.createElement("button"); cpBtn.className = "cm-btn cm-btn-soft cm-btn-sm"; cpBtn.textContent = "📋"; cpBtn.title = "העתק";
      cpBtn.addEventListener("click", () => copyText(resolved || rawAns, rule.labelHe));
      const editBtn = document.createElement("button"); editBtn.className = "cm-btn cm-btn-sec cm-btn-sm"; editBtn.textContent = "✏️"; editBtn.title = "ערוך";
      editBtn.addEventListener("click", () => {
        const nextVal = window.prompt(`ערוך תשובה עבור "${rule.labelHe}":`, rawAns);
        if (nextVal === null) return;
        const updated = { ...rule, customEdited: true, answer: { ...(rule.answer || {}), text: nextVal, textHe: nextVal, selectAliases: [nextVal, ...(rule.answer?.selectAliases || [])].slice(0, 10) } };
        chrome.runtime.sendMessage({ type: "JR_UPDATE_QA_RULE", rule: updated }, () => { loadAll(); toast("💾 התשובה עודכנה!"); });
      });
      const modeBtn = document.createElement("button"); modeBtn.className = "cm-btn cm-btn-sec cm-btn-sm";
      modeBtn.textContent = rule.autoFillAllowed !== false ? "🟢" : "🟡";
      modeBtn.addEventListener("click", () => {
        const updated = { ...rule, customEdited: true, autoFillAllowed: rule.autoFillAllowed === false };
        chrome.runtime.sendMessage({ type: "JR_UPDATE_QA_RULE", rule: updated }, () => { loadAll(); toast(updated.autoFillAllowed ? "🟢 הועבר לאוטומטי" : "🟡 הועבר לידני"); });
      });
      const delBtn = document.createElement("button"); delBtn.className = "cm-btn cm-btn-sec cm-btn-sm"; delBtn.textContent = "🗑";
      delBtn.addEventListener("click", () => {
        fullQaBank = fullQaBank.filter((x) => x.id !== rule.id);
        chrome.storage.local.set({ jr_qa_bank_v10: fullQaBank }, () => { renderQaCatChips(); renderQaList(document.getElementById("qaSearch").value); toast("🗑️ הכלל נמחק"); });
      });
      acts.append(cpBtn, editBtn, modeBtn, delBtn); top.append(title, acts);
      const ansEl = document.createElement("div"); ansEl.className = "muted"; ansEl.style.marginTop = "3px";
      ansEl.textContent = resolved ? `תשובה: ${resolved.slice(0, 90)}${resolved.length > 90 ? "…" : ""}` : "טרם הוזנה תשובה (מלא בפרופיל או לחץ ✏️)";
      div.append(top, ansEl); box.append(div);
    });
  }

  function populateProfileEditor(p) {
    const ep = enrichedProfile(p);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
    set("pfFirstEn", ep.first_name_en); set("pfLastEn", ep.last_name_en);
    set("pfFirstHe", ep.first_name_he); set("pfLastHe", ep.last_name_he);
    set("pfEmail", ep.email); set("pfPhone", ep.phone); set("pfCountry", ep.country || "Israel");
    set("pfCity", ep.city); set("pfAddress", ep.address); set("pfPostal", ep.postal_code);
    set("pfUni", ep.university); set("pfDegree", ep.degree); set("pfDegreeType", ep.degree_type);
    set("pfStudyYear", ep.study_year); set("pfSemesters", ep.semesters_left);
    set("pfGradYear", ep.graduation_year); set("pfGpa", ep.gpa);
    set("pfAuthIl", ep.work_auth); set("pfAuthUs", ep.work_auth_us); set("pfAuthEu", ep.work_auth_eu);
    set("pfVisa", ep.visa_sponsorship); set("pfRelocation", ep.relocation_note);
    set("pfMilCurrent", ep.military_current); set("pfMilServed", ep.military_served);
    set("pfMilitary", ep.military_service); set("pfReserve", ep.reserve_duty);
    set("pfClearance", ep.security_clearance); set("pfDualCit", ep.dual_citizenship);
    set("pfDriver", ep.drivers_license); set("pfNotice", ep.notice_period);
    set("pfAvail", ep.availability); set("pfSalary", ep.salary_expect);
    set("pfLinkedin", ep.linkedin); set("pfGithub", ep.github); set("pfPortfolio", ep.portfolio);
    set("pfStack", ep.tech_stack); set("pfCurComp", ep.current_company); set("pfIntro", ep.intro_template);
  }

  function collectProfileEditor() {
    const g = (id) => (document.getElementById(id)?.value || "").trim();
    const fEn = g("pfFirstEn"), lEn = g("pfLastEn"), fHe = g("pfFirstHe"), lHe = g("pfLastHe");
    return {
      first_name_en: fEn, last_name_en: lEn, full_name_en: `${fEn} ${lEn}`.trim(),
      first_name_he: fHe, last_name_he: lHe, full_name_he: `${fHe} ${lHe}`.trim(),
      full_name: `${fEn} ${lEn}`.trim() || `${fHe} ${lHe}`.trim(),
      email: g("pfEmail"), phone: g("pfPhone"), country: g("pfCountry") || "Israel",
      city: g("pfCity"), address: g("pfAddress"), postal_code: g("pfPostal"),
      university: g("pfUni"), degree: g("pfDegree"), degree_type: g("pfDegreeType"),
      study_year: g("pfStudyYear"), semesters_left: g("pfSemesters"),
      graduation_year: g("pfGradYear"), gpa: g("pfGpa"),
      work_auth: g("pfAuthIl"), work_auth_us: g("pfAuthUs"), work_auth_eu: g("pfAuthEu"),
      visa_sponsorship: g("pfVisa"), relocation_note: g("pfRelocation"),
      military_current: g("pfMilCurrent"), military_served: g("pfMilServed"),
      military_service: g("pfMilitary"), reserve_duty: g("pfReserve"),
      security_clearance: g("pfClearance"), dual_citizenship: g("pfDualCit"),
      drivers_license: g("pfDriver"), notice_period: g("pfNotice"),
      availability: g("pfAvail"), salary_expect: g("pfSalary"),
      linkedin: g("pfLinkedin"), github: g("pfGithub"), portfolio: g("pfPortfolio"),
      tech_stack: g("pfStack"), current_company: g("pfCurComp"), intro_template: g("pfIntro")
    };
  }

  function updateMasterBarUI(cfg) {
    const afOn = cfg.autofillEnabled !== false;
    document.getElementById("masterAutofillToggle").checked = afOn;
    document.getElementById("masterAutofillLabel").textContent = afOn ? "⚡ השלמת טפסים: פעילה" : "⏸️ השלמת טפסים: כבויה";
    const qBtn = document.getElementById("quickQuietHudBtn");
    const hidden = Boolean(cfg.hideHudCompletely);
    qBtn.classList.toggle("active", hidden);
    qBtn.textContent = hidden ? "🔕 חלונית מוסתרת" : "🔕 אל תקפוץ בטפסים";
    document.documentElement.setAttribute("data-help", cfg.showHelpDots === false ? "off" : "on");
  }

  function updateReadinessTiles(prof, syncedCvs, vaultCount, cfg, lastAckAt) {
    const setTile = (id, isOk, text) => {
      const el = document.getElementById(id); if (!el) return;
      el.className = "cm-ready-tile " + (isOk ? "ok" : "warn");
      const sp = el.querySelector("span"); if (sp) sp.textContent = text;
    };
    const nm = prof?.full_name || prof?.full_name_en || prof?.full_name_he;
    setTile("chkSyncTile", Boolean(nm), nm ? `מחובר (${nm})` : "פתח את האתר");
    setTile("chkCvTile", syncedCvs.length > 0 || vaultCount > 0, `${syncedCvs.length} ב-Drive • ${vaultCount} מוכנים`);
    const hasPrefs = (cfg.alertPreferredDomains?.length || 0) > 0 || (cfg.alertLevels?.length || 0) > 0 || (cfg.alertIncludeKeywords?.length || 0) > 0 || (cfg.alertExcludeKeywords?.length || 0) > 0;
    setTile("chkPrefsTile", hasPrefs, hasPrefs ? "העדפות שמורות" : "הגדר בהעדפות");
    setTile("chkResetTile", Boolean(lastAckAt), lastAckAt ? `מאז ${fmtDateTime(lastAckAt)}` : "טרם אופס");
    const sumEl = document.getElementById("readySummaryTxt");
    if (sumEl) {
      const okCnt = [Boolean(nm), syncedCvs.length > 0 || vaultCount > 0, hasPrefs, Boolean(lastAckAt)].filter(Boolean).length;
      sumEl.textContent = okCnt === 4
        ? `✅ הכל מחובר ומוכן (${syncedCvs.length} קו״ח • העדפות שמורות)`
        : `⚙️ מוכנות המערכת: ${okCnt}/4 שלבים הושלמו (לחץ לפרטים)`;
    }
  }

  function runPollNow(isAutoOpen = false) {
    const hdrBtn = document.getElementById("hdrPollBtn"); hdrBtn?.classList.add("spinning");
    if (!isAutoOpen) toast("⏳ בודק משרות חדשות...");
    chrome.runtime.sendMessage({ type: "JR_POLL_NOW", suppressNotif: true, markSeen: true }, (res) => {
      const rtErr = chrome.runtime.lastError?.message || "";
      hdrBtn?.classList.remove("spinning");
      if (rtErr || !res || !res.ok) {
        const why = rtErr || res?.error || (res?.status ? `HTTP ${res.status}` : "אין תגובה מהרקע");
        toast(`⚠️ שגיאת תקשורת: ${why}`);
        return;
      }
      unseenBadgeIds.clear();
      loadAll();
      if (isAutoOpen) {
        if ((res.found || 0) > 0) {
          toast(`🔄 עודכן אוטומטית — ${res.found} משרות חדשות! מעכשיו ייספרו רק חדשות.`);
        }
      } else {
        if ((res.found || 0) > 0) {
          toast(`✅ עודכן! נמצאו ${res.found} חדשות (${res.unreadTotal || 0} ברשימה)`);
        } else {
          toast(`✅ מחובר ועדכני — אין משרות חדשות (נבדקו ${res.totalChecked || 0})`);
        }
      }
    });
  }

  function clearBadgeSilently(bumpAckAt = false) {
    badgeClearedThisSession = true;
    unseenBadgeIds.clear();
    const navBadge = document.getElementById("navUnreadBadge");
    if (navBadge) { navBadge.textContent = "0"; navBadge.hidden = true; }
    try {
      if (chrome?.action?.setBadgeText) chrome.action.setBadgeText({ text: "" }, () => { void chrome.runtime.lastError; });
    } catch {}
    chrome.runtime.sendMessage({ type: "JR_CLEAR_BADGE_ONLY", bumpAckAt }, () => { void chrome.runtime.lastError; });
  }

  function loadAll() {
    chrome.storage.local.get([
      "jr_profile_v98", "jr_auth_v10", "jr_qa_bank_v10", "jr_qa_bank_ver_v10", "jr_settings_v10", "jr_unread_alerts_v10", "jr_unseen_badge_ids_v10",
      "jr_batch_v10", "jr_rate_limit_v10", "jr_cv_cache_v10", "jr_cv_vault_meta_v10",
      "jr_synced_cvs_v10", "jr_search_presets_v10", "jr_last_sync_v10", "jr_last_poll_v10",
      "jr_last_ack_at_v10", "jr_notif_stats_v10", "jr_active_job_v10", "jr_company_logos_v10"
    ], (st) => {
      companyLogosMap = st.jr_company_logos_v10?.logos || {};
      if (!Object.keys(companyLogosMap).length) {
        chrome.runtime.sendMessage({ type: "JR_SYNC_COMPANY_LOGOS", force: true }, (r) => {
          void chrome.runtime.lastError;
          if (r?.ok && r.count > 0) loadAll();
        });
      }
      const prof = st.jr_profile_v98 || {}; currentProfile = prof;
      if (!triedAutoProfileRefresh && st.jr_auth_v10?.token && !prof?.full_name && !prof?.email) {
        triedAutoProfileRefresh = true;
        chrome.runtime.sendMessage({ type: "JR_REFRESH_USER_AND_CVS" }, (r) => {
          void chrome.runtime.lastError;
          if (r?.ok) loadAll();
        });
      }
      const cfg = { ...S.DEFAULT_SETTINGS, ...(st.jr_settings_v10 || {}) }; currentSettings = cfg;
      document.documentElement.setAttribute("data-theme", cfg.uiTheme === "dark" ? "dark" : "light");
      updateMasterBarUI(cfg);
      refreshActiveTabBanner(st.jr_active_job_v10, cfg);

      // GUARANTEED Q&A MIGRATION: Never show empty categories from stale v10.0-v10.2 storage!
      const rawBank = st.jr_qa_bank_v10;
      const canonicalBank = S.mergeQaBankCanonical(rawBank, null);
      if (st.jr_qa_bank_ver_v10 !== S.VERSION || !Array.isArray(rawBank) || rawBank.length !== canonicalBank.length) {
        chrome.storage.local.set({ jr_qa_bank_v10: canonicalBank, jr_qa_bank_ver_v10: S.VERSION });
      }
      fullQaBank = canonicalBank;

      if (!cfg.onboardingDone && overlayEl.hidden) {
        document.getElementById("ob-autofill-on").checked = cfg.autofillEnabled !== false;
        document.getElementById("ob-since-ack").checked = cfg.onlySinceLastAck !== false;
        overlayEl.hidden = false;
      }

      const syncedCvs = Array.isArray(st.jr_synced_cvs_v10) ? st.jr_synced_cvs_v10 : [];
      const vaultMeta = Array.isArray(st.jr_cv_vault_meta_v10) ? st.jr_cv_vault_meta_v10 : [];
      const legacyCache = Array.isArray(st.jr_cv_cache_v10) ? st.jr_cv_cache_v10 : [];
      updateReadinessTiles(prof, syncedCvs, vaultMeta.length + legacyCache.length, cfg, st.jr_last_ack_at_v10);

      const connected = Boolean(prof?.full_name || prof?.email);
      document.getElementById("hdrSync").className = "cm-status-pill " + (connected ? "connected" : "disconnected");
      document.getElementById("hdrSyncTxt").textContent = connected ? "מחובר" : "ממתין";
      const lastSyncStr = st.jr_last_sync_v10 ? ` • סונכרן: ${new Date(st.jr_last_sync_v10).toLocaleTimeString("he-IL")}` : "";
      document.getElementById("syncInfo").textContent = connected ? `משתמש: ${prof.full_name || prof.full_name_en || prof.email}${lastSyncStr}` : "פתח את אתר Job Radar לקישור המשתמש והכספת.";

      const cityLbl = cfg.userCity || prof?.city || "לוד";
      const distLbl = Number(cfg.alertMaxDistanceKm) > 0 ? `${cfg.alertMaxDistanceKm} ק"מ` : "הכל";
      document.getElementById("syncCityVal").textContent = `${cityLbl} • ${distLbl}`;
      const cityShort = document.getElementById("syncCityShort");
      if (cityShort) cityShort.textContent = `📍 ${cityLbl} (${distLbl})`;
      document.getElementById("syncQaVal").textContent = `${fullQaBank.length} כללים`;

      const rl = st.jr_rate_limit_v10 || { dailyTimestamps: [] };
      const todayUsed = (rl.dailyTimestamps || []).filter((t) => Date.now() - t < 86400000).length;
      const cap = Number(cfg.mode3DailyCap) || 10;
      document.getElementById("dailyCapTxt").textContent = `הגשות מצב 3 היום: ${todayUsed}/${cap}`;
      document.getElementById("dailyCapBar").style.width = `${Math.min(100, Math.round((todayUsed / Math.max(1, cap)) * 100))}%`;

      allAlerts = Array.isArray(st.jr_unread_alerts_v10) ? st.jr_unread_alerts_v10 : [];
      unseenBadgeIds = badgeClearedThisSession
        ? new Set()
        : new Set(Array.isArray(st.jr_unseen_badge_ids_v10) ? st.jr_unseen_badge_ids_v10 : []);
      const pollMinActive = Math.max(1, Number(cfg.pollIntervalMin ?? 15));
      document.getElementById("lastAckTitle").textContent = `מאז: ${st.jr_last_ack_at_v10 ? fmtDateTime(st.jr_last_ack_at_v10) : "טרם אופס"} • ⏱️ כל ${pollMinActive} דק׳`;
      const pollStEl = document.getElementById("pollStatusLine");
      if (pollStEl) {
        const lastPollTxt = st.jr_last_poll_v10 ? fmtDateTime(st.jr_last_poll_v10) : "טרם בוצעה בדיקה";
        pollStEl.textContent = `🕒 בדיקה אחרונה: ${lastPollTxt} • בדיקה אוטומטית ברקע כל ${pollMinActive} ${pollMinActive === 1 ? "דקה" : "דקות"}`;
      }
      const ns = st.jr_notif_stats_v10 || { count: 0 };
      const maxPerDay = Number(cfg.maxNotifsPerDay ?? 3);
      document.getElementById("notifsTodayBadge").textContent = maxPerDay === 0 ? `🔔 ${ns.count}/∞ היום` : `🔔 ${ns.count}/${maxPerDay} היום`;

      draftPrefDomains = new Set(Array.isArray(cfg.alertPreferredDomains) ? cfg.alertPreferredDomains : []);
      draftPrefLevels = new Set(Array.isArray(cfg.alertLevels) ? cfg.alertLevels : []);
      draftPrefWorkModes = new Set(Array.isArray(cfg.alertWorkModes) ? cfg.alertWorkModes : []);
      document.getElementById("prefIncludeKw").value = (cfg.alertIncludeKeywords || []).join(", ");
      document.getElementById("prefExcludeKw").value = (cfg.alertExcludeKeywords || []).join(", ");
      document.getElementById("prefCityInput").value = cityLbl;
      document.getElementById("prefMaxDistKm").value = String(cfg.alertMaxDistanceKm ?? 45);
      document.getElementById("prefMinScore").value = String(cfg.alertMinScore ?? 70);

      savedPresets = Array.isArray(st.jr_search_presets_v10) ? st.jr_search_presets_v10 : [];
      draftAlertTypes = new Set(Array.isArray(cfg.alertTypes) ? cfg.alertTypes : []);
      const sortSelEl = document.getElementById("filterSortSel");
      if (sortSelEl) sortSelEl.value = cfg.jobSortBy || "score_desc";
      applyViewModeUI(cfg.cardViewMode || "grid");
      renderPrefChips(); renderActivePrefsSummary(cfg);
      renderSyncedPresets(savedPresets);
      renderFilterChips(); renderFilteredAlerts(); renderAlertTypeChips();
      renderVaultAndDriveCvs(syncedCvs, vaultMeta, legacyCache);
      populateProfileEditor(prof);

      document.querySelectorAll('input[name="dial"]').forEach((r) => { r.checked = r.value === cfg.automationDial; r.closest(".dial-opt")?.classList.toggle("sel", r.checked); });
      const b = st.jr_batch_v10;
      document.getElementById("batchStatusTxt").textContent = b && b.status === "RUNNING" ? `🚀 סבב פעיל: ${(b.current_index || 0) + 1}/${b.jobs?.length || 0}` : (b && b.status === "PAUSED" ? `⏸️ מושהה (${(b.current_index || 0) + 1}/${b.jobs?.length || 0})` : "אין סבב פעיל כרגע.");

      renderQaCatChips(); renderQaList(document.getElementById("qaSearch")?.value || "");

      document.getElementById("cfgAutofillOn").checked = cfg.autofillEnabled !== false;
      document.getElementById("cfgHudCollapsed").checked = cfg.hudStartCollapsed !== false;
      document.getElementById("cfgHideHud").checked = Boolean(cfg.hideHudCompletely);
      document.getElementById("cfgShowHelpDots").checked = cfg.showHelpDots !== false;
      const bgSel = document.getElementById("cfgBgMode");
      if (bgSel) bgSel.value = cfg.bgMode || "company_mix";
      document.getElementById("mutedHostsInfo").textContent = `אתרים מושתקים: ${(Array.isArray(cfg.mutedHosts) ? cfg.mutedHosts : []).length}`;
      document.getElementById("cfgAlertsOn").checked = Boolean(cfg.alertsEnabled);
      document.getElementById("cfgOnlySinceAck").checked = cfg.onlySinceLastAck !== false;
      document.getElementById("cfgDirectOnly").checked = Boolean(cfg.alertDirectOnly);
      if (document.getElementById("cfgHighMatchOnly")) document.getElementById("cfgHighMatchOnly").checked = Boolean(cfg.alertHighMatchOnly);
      if (document.getElementById("cfgHighMatchPct")) document.getElementById("cfgHighMatchPct").value = String(cfg.highMatchThreshold ?? 80);
      document.getElementById("cfgMaxNotifsDay").value = String(cfg.maxNotifsPerDay ?? 3);
      document.getElementById("cfgMinJobsNotif").value = String(cfg.minJobsPerNotif ?? 1);
      document.getElementById("cfgMaxDigest").value = String(cfg.maxJobsPerDigest ?? 10);
      document.getElementById("cfgPollMin").value = String(cfg.pollIntervalMin ?? 15);
      document.getElementById("cfgQuietOn").checked = Boolean(cfg.quietHoursEnabled);
      document.getElementById("cfgQuietStart").value = cfg.quietStart || "22:00";
      document.getElementById("cfgQuietEnd").value = cfg.quietEnd || "08:00";
      document.getElementById("cfgMode3On").checked = Boolean(cfg.mode3Enabled);
      document.getElementById("cfgAutoPrivacy").checked = Boolean(cfg.autoAcceptPrivacy);
      document.getElementById("cfgZeroYellow").checked = Boolean(cfg.requireZeroYellowForAuto);
      document.getElementById("cfgDailyCap").value = String(cap);
    });
  }

  // Universal Active-Tab Fallback (works on ANY website via activeTab + scripting!)
  async function getActiveTabInfo() {
    const tabs = await new Promise((res) => chrome.tabs.query({ active: true, currentWindow: true }, (t) => res(t || [])));
    return tabs[0] || null;
  }

  function isRestrictedUrl(url) {
    return !url || /^(chrome|edge|about|devtools|chrome-extension|view-source|moz-extension):/i.test(url) || /chrome\.google\.com\/webstore/i.test(url);
  }

  async function ensureInjectedOnTab(tabId, allFrames = false) {
    if (!chrome.scripting || typeof chrome.scripting.executeScript !== "function") {
      const err = new Error("NEED_EXT_RELOAD");
      err.code = "NEED_EXT_RELOAD";
      throw err;
    }
    const files = ["qa_defaults.js", "form_engine.js", "content_ats.js"];
    if (allFrames) {
      try {
        await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files });
      } catch {
        await chrome.scripting.executeScript({ target: { tabId, allFrames: false }, files });
      }
    } else {
      await chrome.scripting.executeScript({ target: { tabId, allFrames: false }, files });
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  function showNeedReloadNotice(stEl) {
    stEl.replaceChildren();
    stEl.append(document.createTextNode("⚠️ הרשאת ההזרקה החדשה (scripting) דורשת רענון חד-פעמי של התוסף ב-Chrome. "));
    const rBtn = document.createElement("button");
    rBtn.type = "button";
    rBtn.className = "cm-btn cm-btn-amber cm-btn-sm";
    rBtn.style.marginInlineStart = "6px";
    rBtn.textContent = "🔄 רענן תוסף עכשיו";
    rBtn.addEventListener("click", () => {
      try { chrome.runtime.reload(); } catch { chrome.tabs.create({ url: "chrome://extensions" }); }
    });
    stEl.append(rBtn);
  }

  function sendTabMsg(tabId, payload) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, payload, (resp) => {
        if (chrome.runtime.lastError) resolve({ __err: chrome.runtime.lastError.message });
        else resolve(resp || {});
      });
    });
  }

  async function refreshActiveTabBanner(savedCtx, cfg) {
    const badge = document.getElementById("activeTabHostBadge");
    const line = document.getElementById("activeTabCtxLine");
    const tab = await getActiveTabInfo();
    if (!tab || isRestrictedUrl(tab.url)) {
      if (badge) { badge.textContent = "דף דפדפן פנימי"; badge.className = "mini-tag drive"; }
      if (line) line.textContent = "פתח עמוד משרה או טופס רגיל כדי להשתמש בהשלמה האוניברסלית.";
      return;
    }
    let host = "";
    try { host = new URL(tab.url).hostname.replace(/^www\./, ""); } catch { host = "אתר"; }
    const isMuted = Array.isArray(cfg?.mutedHosts) && cfg.mutedHosts.includes(host.toLowerCase());
    if (badge) {
      badge.textContent = isMuted ? `🔇 ${host}` : `🌐 ${host}`;
      badge.className = "mini-tag " + (isMuted ? "drive" : "direct");
    }
    const freshWeb = savedCtx && (savedCtx.from_web || (savedCtx.saved_at && Date.now() - Number(savedCtx.saved_at) < 60 * 60 * 1000));
    const hints = [];
    if (freshWeb && (savedCtx.company || savedCtx.title)) {
      hints.push(`הגיע מהאתר: ${[savedCtx.company, savedCtx.title].filter(Boolean).join(" — ")}`);
    } else if (tab.title) {
      hints.push(`דף פתוח: ${tab.title.slice(0, 62)}`);
    }
    if (cfg?.autofillEnabled === false) hints.push("(⚠️ השלמה כללית כבויה — לחיצה תמלא חד-פעמית)");
    if (isMuted) hints.push("(🔇 מושתק)");
    if (line) line.textContent = hints.join(" • ");
  }

  document.getElementById("universalFillBtn")?.addEventListener("click", async () => {
    const stEl = document.getElementById("universalFillStatus");
    const btn = document.getElementById("universalFillBtn");
    const tab = await getActiveTabInfo();
    if (!tab || isRestrictedUrl(tab.url)) {
      stEl.textContent = "⚠️ אי אפשר להשלים על דף פנימי של כרום — פתח אתר משרה.";
      return;
    }
    btn.disabled = true;
    stEl.textContent = "⏳ סורק וממלא את הדף הפתוח (כולל אתרים כלליים)...";
    try {
      let resp = await sendTabMsg(tab.id, { type: "JR_EXEC_FILL", fastMode: false, forceFill: true });
      if (resp.__err) {
        // Fallback: dynamically inject into ANY website (even non-listed / general pages!)
        await ensureInjectedOnTab(tab.id, true);
        resp = await sendTabMsg(tab.id, { type: "JR_EXEC_FILL", fastMode: false, forceFill: true });
      }
      if (resp.__err) {
        stEl.textContent = `⚠️ לא הצלחנו להתחבר לדף: ${resp.__err}`;
      } else if (resp.captcha && resp.blocking) {
        stEl.textContent = `🛑 זוהה ${resp.captcha} פעיל — עצרנו לבדיקה ידנית.`;
      } else if (resp.ok) {
        const totFilled = resp.filled || 0;
        const totReview = resp.review || 0;
        if (totFilled === 0 && totReview === 0 && !resp.cvAttached) {
          if (resp.pageState === "needs_open_apply") {
            stEl.textContent = "ℹ️ עדיין לא פתחת את טופס ההגשה — לחץ \"Apply / הגשה\" ואז נסה שוב.";
          } else if (resp.pageState === "closed") {
            stEl.textContent = "⚠️ המשרה נסגרה / פגה ואינה מקבלת יותר הגשות.";
          } else if (resp.pageState === "cookie_blocked") {
            stEl.textContent = "🍪 טופס ההגשה חסום עד אישור עוגיות באתר — אשר עוגיות ונסה שוב.";
          } else if (resp.pageState === "mailto") {
            stEl.textContent = "📧 משרה להגשה במייל בלבד — פתח '💬 העתק תשובות' כדי להעתיק פתיח ופרטים!";
          } else if (resp.pageState === "listing") {
            stEl.textContent = "🔎 זה דף רשימת משרות / הפניה — בחר משרה ופתח את הטופס להשלמה.";
          } else {
            stEl.textContent = "ℹ️ לא נמצאו שדות ריקים להשלמה בדף (בדוק שמילאת פרטים בלשונית 'שאלות').";
          }
        } else {
          const parts = [`✅ מולאו ${totFilled} שדות`];
          if (totReview) parts.push(`⚠️ ${totReview} לבדיקה (צהוב)`);
          if (resp.cvAttached) parts.push("📎 קו״ח צורף!");
          if (resp.captchaInvisible) parts.push(`ℹ️ ${resp.captchaInvisible} ברקע — מצב 3 מושהה`);
          stEl.textContent = parts.join(" • ");
          toast(parts.slice(0, 3).join(" • "));
        }
      } else {
        stEl.textContent = "ℹ️ לא נמצאו שדות מוכרים להשלמה בעמוד זה.";
      }
    } catch (err) {
      if (err?.code === "NEED_EXT_RELOAD") showNeedReloadNotice(stEl);
      else stEl.textContent = `⚠️ שגיאת הרצה: ${err?.message || err}`;
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("universalHudBtn")?.addEventListener("click", async () => {
    const stEl = document.getElementById("universalFillStatus");
    const tab = await getActiveTabInfo();
    if (!tab || isRestrictedUrl(tab.url)) {
      stEl.textContent = "⚠️ אי אפשר לפתוח חלונית על דף פנימי של כרום.";
      return;
    }
    try {
      let resp = await sendTabMsg(tab.id, { type: "JR_OPEN_HUD" });
      if (resp.__err) {
        await ensureInjectedOnTab(tab.id, false);
        resp = await sendTabMsg(tab.id, { type: "JR_OPEN_HUD" });
      }
      stEl.textContent = resp.__err ? `⚠️ שגיאה: ${resp.__err}` : "🪟 החלונית הצפה נפתחה בצד הדף!";
      if (!resp.__err) toast("🪟 החלונית הצפה פתוחה על הדף!");
    } catch (err) {
      if (err?.code === "NEED_EXT_RELOAD") showNeedReloadNotice(stEl);
      else stEl.textContent = `⚠️ ${err?.message || err}`;
    }
  });

  document.getElementById("universalClipBtn")?.addEventListener("click", async () => {
    const stEl = document.getElementById("universalFillStatus");
    const tab = await getActiveTabInfo();
    if (!tab || isRestrictedUrl(tab.url)) {
      stEl.textContent = "⚠️ פתח עמוד משרה כדי לשמור.";
      return;
    }
    try {
      let resp = await sendTabMsg(tab.id, { type: "JR_SCRAPE_FOR_CLIP" });
      if (resp.__err) {
        await ensureInjectedOnTab(tab.id, false);
        resp = await sendTabMsg(tab.id, { type: "JR_SCRAPE_FOR_CLIP" });
      }
      const job = resp?.job || {
        url: S.cleanJobUrl(tab.url),
        raw_url: tab.url,
        title: String(tab.title || "משרה שמורה").slice(0, 180),
        company: (() => { try { return new URL(tab.url).hostname.replace(/^www\./, ""); } catch { return ""; } })(),
        location: "Israel",
        description: "",
        source: "Universal Clipper"
      };
      chrome.runtime.sendMessage({ type: "JR_CLIP_JOB", job }, () => {
        stEl.textContent = `✅ נשמרה משרה: ${job.title.slice(0, 48)}`;
        toast("📋 נשמר ל-Job Radar CRM!");
      });
    } catch (err) {
      if (err?.code === "NEED_EXT_RELOAD") showNeedReloadNotice(stEl);
      else stEl.textContent = `⚠️ ${err?.message || err}`;
    }
  });

  // Event Handlers
  document.getElementById("masterAutofillToggle").addEventListener("change", (e) => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { autofillEnabled: Boolean(e.target.checked) } }, () => { loadAll(); toast(e.target.checked ? "✅ השלמת טפסים הופעלה" : "⏸️ השלמת טפסים כבויה"); });
  });
  document.getElementById("quickQuietHudBtn").addEventListener("click", () => {
    const next = !currentSettings.hideHudCompletely;
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { hideHudCompletely: next } }, () => { loadAll(); toast(next ? "🔕 החלונית הצפה הוסתרה" : "👁️ החלונית הצפה חזרה"); });
  });
  document.getElementById("cfgShowHelpDots").addEventListener("change", (e) => {
    const show = Boolean(e.target.checked);
    document.documentElement.setAttribute("data-help", show ? "on" : "off");
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { showHelpDots: show } }, () => {
      toast(show ? "🟢 עיגולי העזרה (?) מוצגים" : "🙈 עיגולי העזרה הוסתרו");
    });
  });

  document.getElementById("hdrPollBtn").addEventListener("click", () => runPollNow(false));
  document.getElementById("pollNowBtn").addEventListener("click", () => runPollNow(false));
  document.getElementById("goToPrefsTip").addEventListener("click", () => switchTab("prefs"));
  document.getElementById("ackAlertsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_ACK_ALERTS" }, () => { closeJobDetail(); loadAll(); toast("🧹 אופס! מעכשיו רק משרות חדשות."); });
  });
  document.getElementById("alertSearchInput").addEventListener("input", renderFilteredAlerts);
  document.getElementById("filterSortSel")?.addEventListener("change", (e) => {
    const jobSortBy = e.target.value || "score_desc";
    currentSettings.jobSortBy = jobSortBy;
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { jobSortBy } });
    renderFilteredAlerts();
  });
  document.querySelectorAll("#viewModeBtns .jr-view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cardViewMode = btn.dataset.view || "grid";
      currentSettings.cardViewMode = cardViewMode;
      applyViewModeUI(cardViewMode);
      chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { cardViewMode } });
    });
  });
  // Delegated cursor-tracking luminous glass ripple coordinates on hovered job card
  document.getElementById("alertsList")?.addEventListener("pointermove", (ev) => {
    const card = ev.target.closest(".job-item");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${Math.round(ev.clientX - rect.left)}px`);
    card.style.setProperty("--my", `${Math.round(ev.clientY - rect.top)}px`);
  });
  ["filterLevelSel", "filterWorkSel", "filterSourceSel"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", renderFilteredAlerts);
  });
  document.getElementById("kpiAllCard")?.addEventListener("click", () => { kpiFilterMode = "all"; renderFilteredAlerts(); });
  document.getElementById("kpiHighCard")?.addEventListener("click", (e) => {
    if (e.target && e.target.id === "kpiHighPctSel") return;
    kpiFilterMode = kpiFilterMode === "high" ? "all" : "high";
    renderFilteredAlerts();
  });
  document.getElementById("kpiHighPctSel")?.addEventListener("change", (e) => {
    const v = Number(e.target.value || 80);
    currentSettings.highMatchThreshold = v;
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { highMatchThreshold: v } }, () => {
      const cfgPct = document.getElementById("cfgHighMatchPct");
      if (cfgPct) cfgPct.value = String(v);
      renderFilteredAlerts();
      toast(`🔥 סף התאמה גבוהה עודכן ל-${v}%+`);
    });
  });
  [0, 1].forEach((idx) => {
    document.getElementById(`kpiSlot${idx}Card`)?.addEventListener("click", () => {
      if (!savedPresets[idx]) { switchTab("prefs"); toast("⭐ שמור חיפוש באתר כדי להפעיל כאן"); return; }
      kpiFilterMode = kpiFilterMode === `slot${idx}` ? "all" : `slot${idx}`;
      renderFilteredAlerts();
    });
  });

  document.getElementById("detailBackBtn").addEventListener("click", closeJobDetail);
  document.getElementById("detailEditProfileBtn").addEventListener("click", () => { switchTab("qa"); document.getElementById("profileEditorDetails").open = true; });
  document.getElementById("detailPrepareApplyBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    const ep = enrichedProfile(currentProfile);
    const intro = S.interpolateTemplate(ep.intro_template || "", ep, currentDetailJob);
    chrome.runtime.sendMessage({ type: "JR_SET_APPLY_CONTEXT", applyCtx: { company: currentDetailJob.company, title: currentDetailJob.title, intro, cv_filename: ep.recommended_cv || "" } }, () => toast("⚡ הקשר המשרה נשמר!"));
  });
  document.getElementById("detailOpenApplyBtn").addEventListener("click", () => { if (currentDetailJob?.url) chrome.tabs.create({ url: currentDetailJob.url, active: true }); });
  document.getElementById("detailSaveBtn").addEventListener("click", () => { if (currentDetailJob) chrome.runtime.sendMessage({ type: "JR_SAVE_JOB_FROM_EXT", job: currentDetailJob }, () => toast("🔖 נשמר ל-CRM!")); });
  document.getElementById("detailMarkAppliedBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    chrome.runtime.sendMessage({ type: "JR_MARK_APPLIED", job_id: currentDetailJob.id, url: currentDetailJob.url, title: currentDetailJob.title, company: currentDetailJob.company }, () => toast("✅ סומן כהוגש!"));
  });
  document.getElementById("detailHideBtn").addEventListener("click", () => {
    if (!currentDetailJob) return;
    chrome.runtime.sendMessage({ type: "JR_HIDE_JOB_FROM_EXT", job: currentDetailJob }, () => { closeJobDetail(); loadAll(); toast("🚫 המשרה הוסתרה"); });
  });

  document.getElementById("presetStudentBtn").addEventListener("click", () => {
    draftPrefLevels = new Set(["student", "intern", "no_exp", "junior"]);
    document.getElementById("prefExcludeKw").value = "senior, staff, principal, team lead, director, vp, 5+ years, 7+ years";
    renderPrefChips(); toast("🎓 תבנית סטודנט/ג׳וניור + חסימת Senior — לחץ שמור");
  });
  document.getElementById("presetCyberDevBtn").addEventListener("click", () => { draftPrefDomains = new Set(["cyber", "dev"]); renderPrefChips(); toast("🛡️ סייבר + פיתוח — לחץ שמור"); });
  document.getElementById("presetClearBtn").addEventListener("click", () => {
    draftPrefDomains = new Set(); draftPrefLevels = new Set(); draftPrefWorkModes = new Set();
    document.getElementById("prefIncludeKw").value = ""; document.getElementById("prefExcludeKw").value = "";
    renderPrefChips(); toast("↺ נוקה");
  });
  function collectWatchlistSettings() {
    return {
      alertPreferredDomains: Array.from(draftPrefDomains), alertLevels: Array.from(draftPrefLevels), alertWorkModes: Array.from(draftPrefWorkModes),
      alertIncludeKeywords: parseKwList(document.getElementById("prefIncludeKw").value), alertExcludeKeywords: parseKwList(document.getElementById("prefExcludeKw").value),
      userCity: document.getElementById("prefCityInput").value.trim() || "לוד",
      alertMaxDistanceKm: Math.max(0, Math.min(250, Number(document.getElementById("prefMaxDistKm").value || 0))),
      alertMinScore: Math.max(40, Math.min(98, Number(document.getElementById("prefMinScore").value || 70))), onlySinceLastAck: true
    };
  }
  document.getElementById("savePrefsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: collectWatchlistSettings(), refilterUnread: true }, (res) => { loadAll(); toast(`💾 נשמר! נשארו ${res?.unreadRemaining ?? allAlerts.length} משרות תואמות.`); });
  });
  document.getElementById("savePrefsAndResetBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: collectWatchlistSettings(), refilterUnread: true }, () => {
      chrome.runtime.sendMessage({ type: "JR_ACK_ALERTS" }, () => { loadAll(); switchTab("alerts"); toast("🧹 ההעדפות נשמרו והרשימה אופסה!"); });
    });
  });

  document.getElementById("refreshAccountBtn").addEventListener("click", (ev) => {
    const btn = ev.currentTarget; btn.disabled = true; toast("⏳ מושך פרופיל וקו״ח...");
    chrome.runtime.sendMessage({ type: "JR_REFRESH_USER_AND_CVS" }, (res) => {
      btn.disabled = false; loadAll(); toast(res?.ok ? `✅ עודכן! ${res.cvsCount} קו״ח` : `⚠️ ${res?.error || "שגיאה"}`);
    });
  });
  document.getElementById("syncAllDriveBtn").addEventListener("click", (ev) => {
    const btn = ev.currentTarget; btn.disabled = true; toast("☁️ מוריד מ-Drive ל-IndexedDB...");
    chrome.runtime.sendMessage({ type: "JR_SYNC_ALL_DRIVE_CVS" }, (res) => {
      btn.disabled = false; loadAll(); toast(res?.ok ? `✅ ירדו ${res.downloaded} (${res.skipped} כבר במטמון)` : `⚠️ ${res?.error || "שגיאה"}`);
    });
  });
  document.getElementById("cvFileInput").addEventListener("change", (ev) => {
    const files = Array.from(ev.target.files || []); if (!files.length) return;
    let done = 0;
    files.forEach((f) => {
      if (f.size > 15 * 1024 * 1024) { toast(`⚠️ ${f.name} גדול מ-15MB`); done++; return; }
      const reader = new FileReader();
      reader.onload = () => {
        chrome.runtime.sendMessage({ type: "JR_SAVE_LOCAL_PDF", file: { filename: f.name, size: f.size, mime: f.type || "application/pdf", base64: String(reader.result || "") } }, () => {
          done++; if (done === files.length) { loadAll(); toast("⚡ הקובץ נשמר במהירות ב-IndexedDB!"); }
        });
      };
      reader.readAsDataURL(f);
    });
  });

  document.querySelectorAll('input[name="dial"]').forEach((r) => {
    r.addEventListener("change", () => {
      const val = r.value; const patch = { automationDial: val }; if (val === "safe_auto") patch.mode3Enabled = true;
      chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: patch }, () => { loadAll(); toast(`🎛️ עודכן למצב ${val}`); });
    });
  });
  document.getElementById("clipPageBtn").addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs?.[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: "JR_SCRAPE_FOR_CLIP" }, (res) => {
        if (chrome.runtime.lastError || !res?.ok || !res.job) { toast("⚠️ פתח עמוד משרה נתמך כדי לשמור."); return; }
        chrome.runtime.sendMessage({ type: "JR_CLIP_JOB", job: res.job }, () => toast("✅ המשרה נשמרה!"));
      });
    });
  });
  document.getElementById("batchResumeBtn").addEventListener("click", () => chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "RESUME" }, () => { loadAll(); toast("▶ ממשיך סבב"); }));
  document.getElementById("batchCancelBtn").addEventListener("click", () => chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "CANCEL" }, () => { loadAll(); toast("⏹️ נעצר"); }));

  document.getElementById("saveFullProfileBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_SAVE_PROFILE_LOCAL", profile: collectProfileEditor(), pushToServer: true }, (res) => {
      loadAll(); toast(res?.syncedWeb ? "💾 נשמר וסונכרן גם לשרת!" : "💾 הפרטים נשמרו מקומית!");
    });
  });
  document.getElementById("qaSearch").addEventListener("input", (e) => renderQaList(e.target.value));
  document.getElementById("resetQaDefaultsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_RESET_QA_DEFAULTS" }, (res) => { loadAll(); toast(`↺ שוחזרו ${res?.count || 60} ברירות מחדל!`); });
  });
  document.getElementById("addQaBtn").addEventListener("click", () => {
    const lbl = document.getElementById("newQaLabel").value.trim();
    const kwRaw = document.getElementById("newQaKw").value.trim();
    const ans = document.getElementById("newQaAns").value.trim();
    if (!lbl || !ans) { toast("⚠️ נא למלא שם שאלה ותשובה"); return; }
    const kws = kwRaw ? kwRaw.split(",").map((s) => s.trim()).filter(Boolean) : [lbl];
    chrome.runtime.sendMessage({
      type: "JR_ADD_QA_RULE",
      rule: {
        id: "custom_" + Date.now(), category: selectedQaCat || "history", labelHe: lbl,
        controlTypes: ["text", "textarea", "select", "radio", "combobox", "number"],
        keywordsHe: kws.filter((w) => /[\u0590-\u05FF]/.test(w)), keywordsEn: kws.filter((w) => !/[\u0590-\u05FF]/.test(w)),
        regex: [], answer: { text: ans, textHe: ans, selectAliases: [ans] }, autoFillAllowed: true, priority: 85, source: "manual"
      }
    }, () => { document.getElementById("newQaLabel").value = ""; document.getElementById("newQaKw").value = ""; document.getElementById("newQaAns").value = ""; loadAll(); toast("✅ הכלל נוסף!"); });
  });

  document.getElementById("clearMutedHostsBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { mutedHosts: [] } }, () => { loadAll(); toast("↺ ההשתקות בוטלו"); });
  });
  document.getElementById("cfgBgMode")?.addEventListener("change", (e) => {
    const bgMode = e.target.value || "company_mix";
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { bgMode } }, () => { loadAll(); toast("🎨 רקע התמונות בתוסף עודכן!"); });
  });
  document.getElementById("saveCfgBtn").addEventListener("click", () => {
    chrome.runtime.sendMessage({
      type: "JR_UPDATE_SETTINGS",
      settings: {
        autofillEnabled: document.getElementById("cfgAutofillOn").checked,
        hudStartCollapsed: document.getElementById("cfgHudCollapsed").checked,
        hideHudCompletely: document.getElementById("cfgHideHud").checked,
        showHelpDots: document.getElementById("cfgShowHelpDots").checked,
        bgMode: document.getElementById("cfgBgMode")?.value || "company_mix",
        alertsEnabled: document.getElementById("cfgAlertsOn").checked,
        onlySinceLastAck: document.getElementById("cfgOnlySinceAck").checked,
        alertDirectOnly: document.getElementById("cfgDirectOnly").checked,
        alertHighMatchOnly: Boolean(document.getElementById("cfgHighMatchOnly")?.checked),
        highMatchThreshold: Math.max(50, Math.min(95, Number(document.getElementById("cfgHighMatchPct")?.value || 80))),
        alertTypes: Array.from(draftAlertTypes),
        maxNotifsPerDay: Math.max(0, Math.min(50, Number(document.getElementById("cfgMaxNotifsDay").value || 3))),
        minJobsPerNotif: Math.max(1, Math.min(30, Number(document.getElementById("cfgMinJobsNotif").value || 1))),
        maxJobsPerDigest: Math.max(1, Math.min(50, Number(document.getElementById("cfgMaxDigest").value || 10))),
        pollIntervalMin: Math.max(1, Math.min(180, Number(document.getElementById("cfgPollMin").value || 15))),
        quietHoursEnabled: document.getElementById("cfgQuietOn").checked,
        quietStart: document.getElementById("cfgQuietStart").value || "22:00",
        quietEnd: document.getElementById("cfgQuietEnd").value || "08:00",
        mode3Enabled: document.getElementById("cfgMode3On").checked,
        autoAcceptPrivacy: document.getElementById("cfgAutoPrivacy").checked,
        requireZeroYellowForAuto: document.getElementById("cfgZeroYellow").checked,
        mode3DailyCap: Math.max(1, Math.min(20, Number(document.getElementById("cfgDailyCap").value || 10)))
      }
    }, () => { loadAll(); toast("💾 כל ההגדרות נשמרו!"); });
  });

  // Extra safeguard: the moment the user scrolls even slightly inside the popup, ensure the unseen badge is cleared.
  const mainScrollEl = document.querySelector(".cm-main");
  if (mainScrollEl) {
    let scrollCleared = false;
    mainScrollEl.addEventListener("scroll", () => {
      if (scrollCleared) return;
      if (mainScrollEl.scrollTop > 0) {
        scrollCleared = true;
        clearBadgeSilently(false);
      }
    }, { passive: true });
  }

  // On every popup open: render cached list immediately, clear the visual unread badge count,
  // and automatically refresh in the background while advancing the "since last seen" timestamp.
  loadAll();
  clearBadgeSilently(false);
  runPollNow(true);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPopup);
else initPopup();
