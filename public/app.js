// Job Radar v16.5.3 Flagship — Frontend Controller
(function () {
  const {
    TRACKS, CRM_STAGES, scoreJob, generateOutreach,
    computeFunnelAnalytics, matchesHideRules, computeJobDismissFingerprint, parseJobDismissFingerprint, matchesJobFingerprint, analyzeJobQuality, daysSince, computeDistanceKm, detectJobScope, getSalaryBenchmark, IL_CITY_COORDS,
    PROMPT_SINGLE_CV, PROMPT_MULTI_CV
  } = window.JobRadarEngine;

  document.getElementById("promptSingle").textContent = PROMPT_SINGLE_CV;
  document.getElementById("promptMulti").textContent = PROMPT_MULTI_CV;

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function sanitizeCsvCell(val) {
    const s = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  // Toast with max-3 cap + optional Undo action button
  function toast(msg, type = "ok", action = null) {
    const host = document.getElementById("toastHost");
    while (host.children.length >= 3) host.firstElementChild?.remove();
    const t = document.createElement("div");
    t.className = "toast " + type;
    const span = document.createElement("span");
    span.textContent = msg;
    t.appendChild(span);
    if (action && action.label && typeof action.onClick === "function") {
      const btn = document.createElement("button");
      btn.className = "btn sec sm";
      btn.textContent = action.label;
      btn.onclick = () => { action.onClick(); t.remove(); };
      t.appendChild(btn);
    }
    host.appendChild(t);
    setTimeout(() => t.remove(), action ? 6000 : 3600);
  }
  window.toast = toast;

  // Theme Toggle (Light-first default, optional dark mode + smooth OU hub orb)
  const themeBtn = document.getElementById("themeBtn");
  const applyTheme = (mode) => {
    document.documentElement.setAttribute("data-theme", mode);
    const orb = document.getElementById("themeIcon");
    if (orb) orb.textContent = mode === "dark" ? "☀️" : "🌙";
    else if (themeBtn) themeBtn.textContent = mode === "dark" ? "☀️" : "🌙";
    localStorage.setItem("jr_theme", mode);
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
  };
  applyTheme(localStorage.getItem("jr_theme") || "light");
  if (themeBtn) {
    themeBtn.onclick = () => {
      const curr = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(curr);
    };
  }

  // ===== Job Radar v14.3 State (Standard 7-Cat Taxonomy, Multi-Company Picker, Compact Tiles, Shareable ?job=<id> Pages) =====
  let COMPANY_LOGOS = {};
  let SELECTED_COMPANIES = new Set();
  let SELECTED_SUBCATS = new Set();
  let SELECTED_LEVELS = new Set();
  let SELECTED_WORK_MODES = new Set();
  let SELECTED_REGIONS = new Set();
  let FIRST_SEEN_DAYS = 0;
  let ADDED_FROM = "";
  let ADDED_TO = "";
  let LOC_INCLUDE_REMOTE = true;
  let USER_COORDS = null;
  try { USER_COORDS = JSON.parse(localStorage.getItem("jr_user_coords") || "null"); } catch {}
  let CRM_VIEW_MODE = localStorage.getItem("jr_crm_view") || "graphic";
  let GRID_DENSITY = localStorage.getItem("jr_grid_density_v143") || "compact";
  let BG_MODE = localStorage.getItem("jr_bg_mode_v145") || "company_mix";
  if (!["company_mix", "company_regular", "company_cartoon", "mood_mix", "mood_calm", "mood_art", "none"].includes(BG_MODE)) {
    BG_MODE = "company_mix";
  }
  let DETAIL_LEVEL = localStorage.getItem("jr_detail_level_v145") || "focused";
  if (!["tldr", "focused", "detailed"].includes(DETAIL_LEVEL)) DETAIL_LEVEL = "focused";
  let VISUAL_STYLE = BG_MODE === "company_regular" || BG_MODE === "mood_calm" ? "regular" : (BG_MODE === "company_cartoon" || BG_MODE === "mood_art" ? "cartoon" : "mix");
  let SAMPLE_PREVIEW_STYLE = "regular";
  let STUDIO_PREVIEW_MODE = "card"; // "card" | "page"
  let OPEN_FILTER_PANEL = "";
  let SHOW_POPULAR_SUBCATS = false;
  let ACTIVE_DETAIL_JOB_ID = "";
  let ORIGIN_DETAIL_JOB_ID = "";

  function getCardVisualStyle(idx = 0) {
    if (BG_MODE === "company_regular" || BG_MODE === "mood_calm" || BG_MODE === "none") return "regular";
    if (BG_MODE === "company_cartoon" || BG_MODE === "mood_art") return "cartoon";
    return (Number(idx) % 2 === 1) ? "cartoon" : "regular";
  }

  const DEFAULT_BLOCK_ORDER = ["header", "taxonomy", "meta", "overview", "reqs", "fit", "cv", "source", "actions"];
  let CARD_BLOCK_ORDER = [...DEFAULT_BLOCK_ORDER];
  try {
    const savedOrd = JSON.parse(localStorage.getItem("jr_card_order_v14") || "null");
    if (Array.isArray(savedOrd) && savedOrd.length >= 6) {
      const mergedOrd = savedOrd.filter((k) => DEFAULT_BLOCK_ORDER.includes(k));
      for (const k of DEFAULT_BLOCK_ORDER) if (!mergedOrd.includes(k)) mergedOrd.push(k);
      CARD_BLOCK_ORDER = mergedOrd;
    }
  } catch {}

  // Simplified 3 Importance-Ranked Detail Presets (tldr | focused [DEFAULT] | detailed)
  const CARD_PRESETS = {
    tldr: { showImage: true, showMatchScore: false, showTaxonomy: false, showAddedDate: false, showMetaPills: true, showOverview: false, showMustReqs: true, maxMustReqs: 2, showTechTags: false, showProfileFit: false, showCvBadge: false, showSourceBar: false, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: false, ultraMinimal: true, compactTile: true },
    focused: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: false, showMustReqs: true, maxMustReqs: 3, showTechTags: true, showProfileFit: false, showCvBadge: false, showSourceBar: false, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: true },
    detailed: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: true, showMustReqs: true, maxMustReqs: 5, showTechTags: true, showProfileFit: true, showCvBadge: true, showSourceBar: true, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: false },
    // Backward-compat aliases
    compact: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: false, showMustReqs: true, maxMustReqs: 3, showTechTags: true, showProfileFit: false, showCvBadge: false, showSourceBar: false, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: true },
    ultra: { showImage: true, showMatchScore: false, showTaxonomy: false, showAddedDate: false, showMetaPills: true, showOverview: false, showMustReqs: true, maxMustReqs: 2, showTechTags: false, showProfileFit: false, showCvBadge: false, showSourceBar: false, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: false, ultraMinimal: true, compactTile: true },
    minimal: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: false, showMustReqs: true, maxMustReqs: 3, showTechTags: false, showProfileFit: false, showCvBadge: false, showSourceBar: false, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: true },
    balanced: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: true, showMustReqs: true, maxMustReqs: 4, showTechTags: true, showProfileFit: false, showCvBadge: false, showSourceBar: true, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: false },
    full: { showImage: true, showMatchScore: true, showTaxonomy: true, showAddedDate: true, showMetaPills: true, showOverview: true, showMustReqs: true, maxMustReqs: 5, showTechTags: true, showProfileFit: true, showCvBadge: true, showSourceBar: true, showBtnApply: true, showBtnSave: true, showBtnDismiss: true, showBtnDirect: true, ultraMinimal: false, compactTile: false }
  };
  let CARD_CONFIG = { ...CARD_PRESETS[DETAIL_LEVEL] };
  try {
    const savedCfg = JSON.parse(localStorage.getItem("jr_card_config_v145") || "null");
    if (savedCfg && typeof savedCfg === "object") CARD_CONFIG = { ...CARD_PRESETS[DETAIL_LEVEL], ...savedCfg };
  } catch {}
  let PINNED_FILTERS = ["tracks", "levels", "work_mode", "first_seen"];
  try {
    const sp = JSON.parse(localStorage.getItem("jr_pinned_filters_v14") || "null");
    if (Array.isArray(sp)) PINNED_FILTERS = sp;
  } catch {}
  let SEARCH_PRESETS = [];
  try { SEARCH_PRESETS = JSON.parse(localStorage.getItem("jr_search_presets_v14") || "[]") || []; } catch {}
  let DEFAULT_PRESET_ID = localStorage.getItem("jr_default_preset_v14") || "";
  let ACTIVE_PRESET_ID = "";

  // ===== v14.8 Interactive Top Match Threshold + 2 Quick Saved-Search Slots =====
  let TOP_MATCH_THRESHOLD = 80;
  try {
    const savedTm = parseInt(localStorage.getItem("jr_top_match_threshold_v14") || "80", 10);
    if (!Number.isNaN(savedTm) && savedTm >= 50 && savedTm <= 95) TOP_MATCH_THRESHOLD = savedTm;
  } catch {}
  let TOP_MATCH_ACTIVE = false;
  let PREV_SORT_BEFORE_TOP_MATCH = "";

  const MAX_SAVED_SLOTS = 12;
  function normalizeSavedSlots(rawSlots) {
    const out = Array.isArray(rawSlots)
      ? rawSlots.slice(0, MAX_SAVED_SLOTS).map((s) => (s && typeof s === "object" ? s : null))
      : [];
    while (out.length < 2) out.push(null);
    return out;
  }
  let SAVED_SEARCH_SLOTS = [null, null];
  try {
    const rawSlots = JSON.parse(localStorage.getItem("jr_saved_search_slots_v148") || "null");
    if (Array.isArray(rawSlots)) {
      SAVED_SEARCH_SLOTS = normalizeSavedSlots(rawSlots);
    }
  } catch {}
  let ACTIVE_SAVED_SLOT_IDX = -1;
  let EDITING_SLOT_IDX = 0;
  let SLOT_EDIT_EXTRAS = { companies: [], subcats: [], city: "" };
  let __cloudSearchPrefsTimer = null;

  function getVisibleSlotCount() {
    let lastFilled = -1;
    for (let i = 0; i < SAVED_SEARCH_SLOTS.length; i++) {
      if (SAVED_SEARCH_SLOTS[i]) lastFilled = i;
    }
    let count = 2;
    while (count < MAX_SAVED_SLOTS) {
      const rowEndFilled = Boolean(SAVED_SEARCH_SLOTS[count - 1]);
      const hasMoreBeyond = lastFilled >= count;
      if (rowEndFilled || hasMoreBeyond) count += 2;
      else break;
    }
    return Math.min(count, MAX_SAVED_SLOTS);
  }

  function applyGridDensity(density) {
    const val = ["compact", "balanced", "spacious", "list"].includes(density) ? density : "compact";
    GRID_DENSITY = val;
    try { localStorage.setItem("jr_grid_density_v143", val); } catch {}
    for (const gid of ["jobsGrid", "jdSimilarGrid"]) {
      const g = document.getElementById(gid);
      if (!g) continue;
      g.classList.remove("density-compact", "density-balanced", "density-spacious", "density-list");
      g.classList.add("density-" + val);
    }
    const sel = document.getElementById("gridDensitySelect");
    if (sel) sel.value = val;
    document.querySelectorAll("#fViewDensityPills [data-density]").forEach((b) => {
      b.classList.toggle("active", b.dataset.density === val);
    });
  }

  const HE_LOC_REPLACEMENTS = [
    [/\bInternational\s+Remote\s*\([^)]*\)/gi, "מרחוק בינלאומי"],
    [/\bRemote\s*\(?\s*Israel\s*\)?/gi, "מרחוק (ישראל)"],
    [/\bHaifa\s*\(\s*MATAM\s*\)/gi, 'חיפה (מת"ם)'],
    [/\bKrayot\s*\(\s*Machon\s+David\s*\)/gi, "קריות (מכון דוד)"],
    [/\bGush\s+Segev\b/gi, "גוש שגב"],
    [/\bBen\s+Gurion\s+Airport\b/gi, 'נתב"ג'],
    [/\bAirport\s+City\b/gi, "איירפורט סיטי"],
    [/\bWest\s+Jerusalem\b/gi, "מערב ירושלים"],
    [/\bTel[\s-]+Aviv[\s-]+Yafo\b/gi, "תל אביב-יפו"],
    [/\bTel[\s-]+Aviv\b/gi, "תל אביב"],
    [/\bPetah\s+Tikva\b|\bPetach\s+Tikva\b/gi, "פתח תקווה"],
    [/\bRishon\s+Le[\s-]?Zion\b/gi, "ראשון לציון"],
    [/\bMigdal\s+Ha['’]?Emek\b/gi, "מגדל העמק"],
    [/\bYokneam\s+Illit\b|\bYoqne['’]?am\s+Illit\b/gi, "יקנעם עילית"],
    [/\bRamat\s+HaSharon\b/gi, "רמת השרון"],
    [/\bHod\s+HaSharon\b/gi, "הוד השרון"],
    [/\bRosh\s+Ha['’]?Ayin\b/gi, "ראש העין"],
    [/\bRamat\s+Gan\b/gi, "רמת גן"],
    [/\bRamat\s+Hovav\b/gi, "רמת חובב"],
    [/\bBnei\s+Brak\b/gi, "בני ברק"],
    [/\bBat\s+Yam\b/gi, "בת ים"],
    [/\bOr\s+Yehuda\b/gi, "אור יהודה"],
    [/\bGivat\s+Shmuel\b/gi, "גבעת שמואל"],
    [/\bKfar\s+Saba\b/gi, "כפר סבא"],
    [/\bKfar\s+Yona\b/gi, "כפר יונה"],
    [/\bKiryat\s+Ono\b/gi, "קריית אונו"],
    [/\bKiryat\s+Tivon\b/gi, "קריית טבעון"],
    [/\bKiryat\s+Gat\b/gi, "קריית גת"],
    [/\bKiryat\s+Ata\b/gi, "קריית אתא"],
    [/\bKiryat\s+Bialik\b/gi, "קריית ביאליק"],
    [/\bKiryat\s+Motzkin\b/gi, "קריית מוצקין"],
    [/\bKiryat\s+Yam\b/gi, "קריית ים"],
    [/\bKiryat\s+Shmona\b/gi, "קריית שמונה"],
    [/\bTirat\s+Carmel\b/gi, "טירת כרמל"],
    [/\bNess?\s+Ziona\b/gi, "נס ציונה"],
    [/\bBe['’]?er\s+Sheva\b|\bBeersheba\b/gi, "באר שבע"],
    [/\bBe['’]?er\s+Ya['’]?akov\b/gi, "באר יעקב"],
    [/\bBeit\s+Shemesh\b/gi, "בית שמש"],
    [/\bMevaseret\s+Zion\b/gi, "מבשרת ציון"],
    [/\bNof\s+HaGalil\b/gi, "נוף הגליל"],
    [/\bPardes\s+Hanna\b/gi, "פרדס חנה"],
    [/\bZikhron\s+Ya['’]?akov\b/gi, "זכרון יעקב"],
    [/\bEven\s+Yehuda\b/gi, "אבן יהודה"],
    [/\bTel\s+Mond\b/gi, "תל מונד"],
    [/\bHerzliya\s+Pituach\b/gi, "הרצליה פיתוח"],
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
    [/\bYokneam\b|\bYoqne['’]?am\b/gi, "יקנעם"],
    [/\bKarmiel\b/gi, "כרמיאל"],
    [/\bGivatayim\b/gi, "גבעתיים"],
    [/\bLod\b/gi, "לוד"],
    [/\bRamla\b/gi, "רמלה"],
    [/\bYavne\b/gi, "יבנה"],
    [/\bYehud\b/gi, "יהוד"],
    [/\bShoham\b/gi, "שוהם"],
    [/\bCaesarea\b/gi, "קיסריה"],
    [/\bHadera\b/gi, "חדרה"],
    [/\bNesher\b/gi, "נשר"],
    [/\bNahariya\b/gi, "נהריה"],
    [/\bAkko\b|\bAcre\b/gi, "עכו"],
    [/\bAfula\b/gi, "עפולה"],
    [/\bTiberias\b/gi, "טבריה"],
    [/\bNazareth\b/gi, "נצרת"],
    [/\bEilat\b/gi, "אילת"],
    [/\bSderot\b/gi, "שדרות"],
    [/\bOfakim\b/gi, "אופקים"],
    [/\bNetivot\b/gi, "נתיבות"],
    [/\bDimona\b/gi, "דימונה"],
    [/\bArad\b/gi, "ערד"],
    [/\bGedera\b/gi, "גדרה"],
    [/\bYakum\b/gi, "יקום"],
    [/\bAzor\b/gi, "אזור"],
    [/\bOmer\b/gi, "עומר"],
    [/\bMisgav\b/gi, "משגב"],
    [/\bKrayot\b/gi, "קריות"],
    [/\bGush\s+Dan\b/gi, "גוש דן"],
    [/\bCenter\s+District\b|\bCentral\s+Israel\b|\bCenter\s*\(\s*Israel\s*\)/gi, "מרכז"],
    [/\bNorthern\s+District\b|\bNorth\b/gi, "צפון"],
    [/\bSouthern\s+District\b|\bSouth\b/gi, "דרום"],
    [/\bSharon\b/gi, "שרון"],
    [/\bShfela\b/gi, "שפלה"],
    [/\bCenter\b/gi, "מרכז"],
    [/\bRemote\b/gi, "מרחוק"],
    [/\bIsrael\b/gi, "ישראל"]
  ];

  function localizeLocation(raw) {
    const src = String(raw || "").trim();
    if (!src) return isEn() ? "Israel" : "ישראל";
    if (isEn()) return src;
    let out = src;
    // Strip redundant English-only parenthetical when Hebrew is already present (e.g. "תל אביב (Tel Aviv)")
    if (/[\u0590-\u05ff]/.test(out)) {
      out = out.replace(/\s*\([A-Za-z0-9\s/,'’.-]+\)/g, "").trim();
    }
    for (const [re, he] of HE_LOC_REPLACEMENTS) {
      out = out.replace(re, he);
    }
    // Remove redundant ", ישראל" suffix when a specific Israeli city is already shown
    out = out.replace(/,\s*ישראל\s*$/g, "").replace(/\s{2,}/g, " ").trim();
    return out || "ישראל";
  }

  const HE_TITLE_REPLACEMENTS = [
    [/\bForward\s+Deployed\s+Engineer\b/gi, "מהנדס/ת הטמעה ופיתוח"],
    [/\bDeveloper\s+Support\s+Engineer\b/gi, "מהנדס/ת תמיכת מפתחים"],
    [/\bTechnical\s+Support\s+Engineer\b/gi, "מהנדס/ת תמיכה טכנית"],
    [/\bCustomer\s+Support\s+Engineer\b/gi, "מהנדס/ת תמיכת לקוחות"],
    [/\bManual\s+QA\s+Engineer\b/gi, "מהנדס/ת QA ידני"],
    [/\bQA\s+Automation\s+Engineer\b/gi, "מהנדס/ת QA ואוטומציה"],
    [/\bAutomation\s+Engineer\b/gi, "מהנדס/ת אוטומציה"],
    [/\bEmbedded\s+Software\s+Engineer\b/gi, "מהנדס/ת תוכנה Embedded"],
    [/\bEmbedded\s+Engineer\b/gi, "מהנדס/ת Embedded"],
    [/\bFull[\s-]?Stack\s+(?:Software\s+)?(?:Engineer|Developer)\b/gi, "מפתח/ת Full-Stack"],
    [/\bBack[\s-]?End\s+(?:Software\s+)?(?:Engineer|Developer)\b/gi, "מפתח/ת Backend"],
    [/\bFront[\s-]?End\s+(?:Software\s+)?(?:Engineer|Developer)\b/gi, "מפתח/ת Frontend"],
    [/\bMobile\s+(?:Software\s+)?(?:Engineer|Developer)\b/gi, "מפתח/ת מובייל"],
    [/\bSoftware\s+(?:Development\s+)?Engineer\b/gi, "מהנדס/ת תוכנה"],
    [/\bSoftware\s+Developer\b/gi, "מפתח/ת תוכנה"],
    [/\bAlgorithm(?:s)?\s+(?:Engineer|Developer)\b/gi, "מהנדס/ת אלגוריתמים"],
    [/\bMachine\s+Learning\s+Engineer\b/gi, "מהנדס/ת Machine Learning"],
    [/\bAI\s+Engineer\b/gi, "מהנדס/ת AI"],
    [/\bData\s+Engineer\b/gi, "מהנדס/ת דאטה"],
    [/\bData\s+Analyst\b/gi, "אנליסט/ית דאטה"],
    [/\bBI\s+Developer\b/gi, "מפתח/ת BI"],
    [/\bBI\s+Analyst\b/gi, "אנליסט/ית BI"],
    [/\bSecurity\s+Researcher\b/gi, "חוקר/ת אבטחת מידע"],
    [/\bNetwork\s*&\s*Information\s+Security\s+Specialist\b/gi, "מומחה/ית רשתות ואבטחת מידע"],
    [/\bInformation\s+Security\s+(?:Specialist|Engineer|Analyst)\b/gi, "מומחה/ית אבטחת מידע"],
    [/\bCyber\s*Security\s+Analyst\b/gi, "אנליסט/ית סייבר"],
    [/\bCyber\s*Security\s+Engineer\b/gi, "מהנדס/ת סייבר"],
    [/\bSecurity\s+Analyst\b/gi, "אנליסט/ית אבטחת מידע"],
    [/\bSecurity\s+Engineer\b/gi, "מהנדס/ת אבטחת מידע"],
    [/\bSOC\s+Analyst\b/gi, "אנליסט/ית SOC"],
    [/\bGRC\s+Analyst\b/gi, "אנליסט/ית GRC"],
    [/\bDevOps\s+Engineer\b/gi, "מהנדס/ת DevOps"],
    [/\bCloud\s+Engineer\b/gi, "מהנדס/ת Cloud"],
    [/\bSite\s+Reliability\s+Engineer\b/gi, "מהנדס/ת SRE"],
    [/\bIT\s+Support\s+(?:Specialist|Technician|Engineer)\b/gi, "טכנאי/ת תמיכת IT"],
    [/\bIT\s+Technician\b/gi, "טכנאי/ת IT"],
    [/\bHelp\s*Desk\s+(?:Technician|Specialist|Engineer)\b/gi, "טכנאי/ת IT / Help Desk"],
    [/\bSystem\s+Administrator\b/gi, "מנהל/ת מערכות (SysAdmin)"],
    [/\bNetwork\s+Engineer\b/gi, "מהנדס/ת רשתות"],
    [/\bHardware\s+Engineer\b/gi, "מהנדס/ת חומרה"],
    [/\bVerification\s+Engineer\b/gi, "מהנדס/ת וריפיקציה"],
    [/\bSolutions?\s+Engineer\b/gi, "מהנדס/ת פתרונות"],
    [/\bProduct\s+Manager\b/gi, "מנהל/ת מוצר"],
    [/\bProject\s+Manager\b/gi, "מנהל/ת פרויקטים"],
    [/\bQA\s+Engineer\b/gi, "מהנדס/ת QA"],
    [/\bQA\s+Tester\b/gi, "בודק/ת QA"],
    [/\bNOC\s+Engineer\b/gi, "מהנדס/ת NOC"],
    [/\bNOC\s+Operator\b/gi, "מפעיל/ת NOC"],
    [/\bSystem\s+Automation\b/gi, "אוטומציית מערכות"],
    [/\bStudent\s+Position\b/gi, "משרת סטודנט"],
    [/\bOutstanding\s+Graduate\b/gi, "בוגר/ת מצטיין/ת"],
    [/\bNew\s+Grad(?:uate)?\b/gi, "בוגר/ת תואר"],
    [/\bEntry[\s-]?Level\b/gi, "ללא ניסיון"],
    [/\bInternship\b/gi, "התמחות"],
    [/\bIntern\b/gi, "מתמחה"],
    [/\bStudent\b/gi, "סטודנט/ית"],
    [/\bGraduate\b/gi, "בוגר/ת"],
    [/\bJunior\b/gi, "ג'וניור"]
  ];

  function localizeJobTitle(rawTitle) {
    const src = String(rawTitle || "").trim();
    if (!src) return "";
    if (isEn()) return src;
    let out = src;
    // If title is already written in Hebrew, keep it natural and only localize trailing English city names
    if (!/[\u0590-\u05ff]/.test(out)) {
      for (const [re, he] of HE_TITLE_REPLACEMENTS) {
        out = out.replace(re, he);
      }
    }
    // Localize trailing English city names inside title (e.g. "— Netanya" -> "— נתניה")
    for (const [re, he] of HE_LOC_REPLACEMENTS) {
      if (re.source.includes("Remote") || re.source.includes("Center") || re.source.includes("North") || re.source.includes("South") || re.source.includes("Israel")) continue;
      out = out.replace(re, he);
    }
    return out.replace(/\s{2,}/g, " ").trim();
  }

  function localizeWorkMode(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (isEn()) return s;
    const low = s.toLowerCase();
    if (/remote|מרחוק|מהבית/.test(low)) return "מרחוק";
    if (/hybrid|היברידי/.test(low)) return "היברידי";
    if (/on[\s-]?site|office|משרד/.test(low)) return "במשרד";
    return s;
  }

  function jobSummaryText(j) {
    if (isEn() && j?.summary_en && j.summary_en.trim().length >= 10) return j.summary_en.trim();
    return cleanHeText(j?.summary_he);
  }
  function jobOverviewText(j) {
    if (isEn() && j?.role_overview_en && j.role_overview_en.trim().length >= 12) return j.role_overview_en.trim();
    return cleanHeText(j?.role_overview);
  }
  function jobMustText(j) {
    if (isEn() && j?.requirements_must_en && j.requirements_must_en.trim().length >= 12) return j.requirements_must_en.trim();
    return cleanHeText(j?.requirements_must);
  }
  function jobNiceText(j) {
    if (isEn() && j?.requirements_nice_en && j.requirements_nice_en.trim().length >= 6) return j.requirements_nice_en.trim();
    return cleanHeText(j?.requirements_nice);
  }

  function getJobShareUrl(jobOrId) {
    const jid = typeof jobOrId === "string" ? jobOrId : (jobOrId?.id || jobOrId?.canonical_key || "");
    const base = `${window.location.origin}${window.location.pathname}`;
    return jid ? `${base}?job=${encodeURIComponent(jid)}` : base;
  }

  window.shareJob = async (jobId) => {
    const j = JOBS.find((x) => x.id === jobId) || { id: jobId, title: "", company: "" };
    const shareUrl = getJobShareUrl(j.id);
    const shareTitle = j.title ? `${j.title} — ${j.company || "Job Radar"}` : "Job Radar";
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast(isEn() ? "🔗 Share link copied!" : `🔗 קישור למשרה הועתק לשיתוף!`);
        return;
      }
    } catch {}
    try {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(isEn() ? "🔗 Share link copied!" : "🔗 קישור למשרה הועתק לשיתוף!");
    } catch {
      window.prompt(shareTitle, shareUrl);
    }
  };

  function cleanHeText(s) {
    return String(s || "").replace(/^\s*(?:hebrew|עברית)\s*:\s*/i, "").replace(/\|\s*(?:hebrew|עברית)\s*:\s*/gi, "| ").trim();
  }
  function formatShortDate(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 10);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  function slugifyCompany(name) {
    return String(name || "").toLowerCase().replace(/\b(ltd|inc|corp|llc|co|il|israel|בע"מ|בע״מ)\b\.?/gi, "").replace(/[^a-z0-9\u0590-\u05ff]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function isConfidentialCompany(name) {
    return /חסוי|confidential|stealth|חברת השמה|אנונימ/i.test(String(name || ""));
  }

  // ===== v16.4 Bilingual Company Search Engine (Hebrew <-> English) =====
  // Canonical names remain 100% uniform English across the site, while users can search ANY company
  // in Hebrew or English (e.g., "אמזון" <-> "Amazon", "נס" <-> "Ness", "רפאל" <-> "Rafael", "מטריקס" <-> "Matrix")
  const COMPANY_BILINGUAL_FALLBACK = {
    "amazon": ["אמזון", "אמאזון", "aws", "אנפורנה", "annapurna"],
    "annapurna labs (aws)": ["אנפורנה", "אמזון", "amazon", "aws"],
    "microsoft": ["מיקרוסופט", "מייקרוסופט"],
    "google": ["גוגל"],
    "apple": ["אפל"],
    "meta": ["מטא", "פייסבוק", "facebook"],
    "nvidia": ["אנבידיה", "נבידיה", "נווידיה", "מלאנוקס"],
    "intel": ["אינטל"],
    "mobileye": ["מובילאיי", "מוביליי"],
    "qualcomm": ["קוואלקום", "קוולקום"],
    "broadcom": ["ברודקום"],
    "marvell": ["מארוול", "מרוול"],
    "applied materials": ["אפלייד", "אפלייד מטיריאלס"],
    "kla": ["קיי אל איי"],
    "sap": ["סאפ"],
    "ibm": ["יבמ", "איי בי אם"],
    "oracle": ["אורקל"],
    "cisco": ["סיסקו"],
    "salesforce": ["סיילספורס"],
    "servicenow": ["סרוויס נאו", "סרוויסנאו"],
    "intuit": ["אינטואיט"],
    "paypal": ["פייפאל"],
    "ebay": ["איביי"],
    "red hat": ["רד האט", "רדהאט"],
    "sandisk": ["סנדיסק", "ווסטרן דיגיטל"],
    "check point": ["צ'ק פוינט", "צ׳ק פוינט", "צק פוינט"],
    "palo alto networks": ["פאלו אלטו"],
    "cyberark": ["סייברארק", "סייבר ארק"],
    "wiz": ["וויז", "ויז"],
    "sentinelone": ["סנטינל וואן", "סנטינלוואן"],
    "armis": ["ארמיס"],
    "claroty": ["קלרוטי"],
    "snyk": ["סניק"],
    "wix": ["וויקס", "ויקס"],
    "monday.com": ["מאנדיי", "מנדיי"],
    "fiverr": ["פייבר"],
    "amdocs": ["אמדוקס"],
    "nice": ["נייס"],
    "solaredge": ["סולאראדג'", "סולאראדג", "סולאר אדג"],
    "ness": ["נס", "נס טכנולוגיות", "ness"],
    "נס": ["ness", "ness technologies", "נס טכנולוגיות"],
    "matrix": ["מטריקס", "matrix"],
    "מטריקס": ["matrix"],
    "malamteam": ["מלם תים", "מלם", "מרטנס"],
    "מלם תים": ["malamteam", "malam team", "mertens"],
    "one technologies": ["וואן", "וואן טכנולוגיות", "one1"],
    "abra": ["אברא"],
    "אברא": ["abra", "abra it"],
    "elad systems": ["אלעד", "אלעד מערכות", "אלעד תוכנה"],
    "אלעד מערכות": ["elad", "elad systems", "elad software"],
    "yael group": ["יעל", "קבוצת יעל"],
    "יעל": ["yael", "yael group"],
    "aman group": ["אמן", "קבוצת אמן"],
    "אמן": ["aman", "aman group"],
    "amanet": ["אמנט", "קבוצת אמנט", "amanet group"],
    "bynet": ["בינת", "בינת סמך"],
    "בינת": ["bynet", "bynet semech"],
    "חילן": ["hilan"],
    "תגבור": ["tigbur"],
    "גב מערכות": ["gav", "gav systems"],
    "rafael": ["רפאל"],
    "רפאל": ["rafael"],
    "elbit systems": ["אלביט", "אלביט מערכות"],
    "אלביט": ["elbit", "elbit systems"],
    "iai": ["תעשייה אווירית", "התעשייה האווירית", "אלתא", "תע\"א"],
    "התעשייה האווירית": ["iai", "elta", "אלתא", "תעשייה אווירית"],
    "מערך הדיגיטל הלאומי": ["israel digital", "digijob", "מערך הדיגיטל"],
    "משרד התחבורה": ["ministry of transport"],
    "הלמ\"ס": ["cbs", "cbs israel", "הלשכה המרכזית לסטטיסטיקה"],
    "bezeq": ["בזק", "בזק בינלאומי"],
    "בזק": ["bezeq", "bezeq international", "בזק בינלאומי"],
    "cellcom": ["סלקום"],
    "סלקום": ["cellcom"],
    "partner": ["פרטנר"],
    "פרטנר": ["partner"],
    "פנגו": ["pango"],
    "hot": ["הוט", "הוט מובייל", "hot mobile"],
    "הוט": ["hot", "hot mobile", "קבוצת הוט", "הוט מובייל"],
    "electra": ["אלקטרה"],
    "אלקטרה": ["electra"],
    "iscar": ["ישקר"],
    "ישקר": ["iscar"],
    "zim": ["צים"],
    "צים": ["zim"],
    "ituran": ["איתוראן"],
    "איתוראן": ["ituran"],
    "איסתא": ["issta"],
    "אמרל": ["amarel"],
    "אדמטק": ["admetec"],
    "יוטרון": ["utron"],
    "אינטרספייס": ["interspace"],
    "עוז תוכנה": ["oz software"],
    "וובס": ["webs"],
    "א.ש בינה": ["as bina"],
    "ש.ב שמירה וביטחון": ["sb security"],
    "עודכנית": ["odkhanit"],
    "שביט תוכנה": ["shavit software"],
    "אידור מחשבים": ["idor computers"],
    "יסוד": ["yesod"],
    "הראל": ["harel", "harel insurance", "הראל ביטוח"],
    "מנורה מבטחים": ["menora", "menora mivtachim", "מנורה"],
    "הפניקס": ["phoenix", "פניקס"],
    "כלל ביטוח": ["clal", "כלל"],
    "מגדל": ["migdal"],
    "שלמה ביטוח": ["shlomo", "shlomo insurance"],
    "מימון ישיר": ["mimun yashir"],
    "כאל": ["cal"],
    "בנק לאומי": ["leumi", "bank leumi", "לאומי"],
    "בנק הפועלים": ["hapoalim", "bank hapoalim", "הפועלים"],
    "בנק דיסקונט": ["discount", "discount bank", "דיסקונט"],
    "מזרחי טפחות": ["mizrahi", "mizrahi tefahot", "מזרחי"],
    "חברת החשמל": ["iec", "israel electric", "israel electric corporation", "חברת חשמל"],
    "הטכניון": ["technion", "טכניון"],
    "אוניברסיטת תל אביב": ["tau", "tel aviv university"],
    "האוניברסיטה העברית": ["huji", "hebrew university"],
    "האוניברסיטה הפתוחה": ["open university", "openu"],
    "מכללת אורנים": ["oranim", "oranim college"],
    "המכללה למינהל": ["colman"],
    "איכילוב": ["ichilov"],
    "טבע": ["teva"],
    "ג'וינט ישראל": ["jdc", "jdc israel"],
    "medtronic": ["מדטרוניק"],
    "ge healthcare": ["ג'י אי", "ג'י אי הלת'קר"],
    "philips": ["פיליפס"],
    "insightec": ["אינסייטק"],
    "alma lasers": ["אלמה", "אלמה לייזרס"],
    "edwards lifesciences": ["אדוארדס"],
    "sqlink": ["אסקיולינק"],
    "ethosia": ["אתוסיה"],
    "gotfriends": ["גוטפרינדס"],
    "מעסיק חסוי": ["confidential", "confidential employer", "חברה חסויה", "חסוי"],
    "confidential employer": ["מעסיק חסוי", "חברה חסויה", "חסוי"],
  };

  const HE_PHONETIC_MAP = {
    "א": "a", "ב": "b", "ג": "g", "ד": "d", "ה": "h", "ו": "o", "ז": "z",
    "ח": "h", "ט": "t", "י": "i", "כ": "k", "ך": "k", "ל": "l", "מ": "m",
    "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "a", "פ": "p", "ף": "f",
    "צ": "ts", "ץ": "ts", "ק": "k", "ר": "r", "ש": "sh", "ת": "t",
  };
  function hebrewToSkeleton(s) {
    return String(s || "")
      .replace(/['"״׳]/g, "")
      .split("")
      .map((ch) => HE_PHONETIC_MAP[ch] || ch)
      .join("")
      .toLowerCase()
      .replace(/[aeiouy]+/g, "")
      .replace(/[^a-z0-9]+/g, "");
  }
  function latinToSkeleton(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ph/g, "f").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k")
      .replace(/v/g, "b").replace(/w/g, "o").replace(/x/g, "ks")
      .replace(/[aeiouy]+/g, "")
      .replace(/[^a-z0-9]+/g, "");
  }

  const COMPANY_SEARCH_CACHE = new Map();
  function clearCompanySearchCache() { COMPANY_SEARCH_CACHE.clear(); }

  function getCompanySearchMeta(rawCompanyName) {
    const name = String(rawCompanyName || "").trim();
    if (!name) return { aliases: [], heAliases: [], searchBlob: "", skeleton: "" };
    if (COMPANY_SEARCH_CACHE.has(name)) return COMPANY_SEARCH_CACHE.get(name);
    const low = name.toLowerCase();
    const slug = slugifyCompany(name);
    const aliasSet = new Set([name]);
    const rec = COMPANY_LOGOS[slug];
    if (rec) {
      if (rec.name) aliasSet.add(rec.name);
      if (Array.isArray(rec.aliases)) rec.aliases.forEach((a) => { if (a) aliasSet.add(String(a).trim()); });
    }
    // Also check fallback dictionary by exact lower name or stripped name
    const fb = COMPANY_BILINGUAL_FALLBACK[low] || COMPANY_BILINGUAL_FALLBACK[slug.replace(/-/g, " ")];
    if (fb) fb.forEach((a) => aliasSet.add(a));
    // Also scan COMPANY_LOGOS entries whose canonical name matches
    if (!rec) {
      for (const v of Object.values(COMPANY_LOGOS)) {
        const vn = String(v?.name || "").toLowerCase();
        if (vn && (vn === low || (Array.isArray(v?.aliases) && v.aliases.some((a) => String(a || "").toLowerCase() === low)))) {
          if (v.name) aliasSet.add(v.name);
          if (Array.isArray(v.aliases)) v.aliases.forEach((a) => { if (a) aliasSet.add(String(a).trim()); });
          break;
        }
      }
    }
    const aliases = Array.from(aliasSet);
    const heAliases = aliases.filter((a) => /[\u0590-\u05ff]/.test(a));
    const enAliases = aliases.filter((a) => /[a-zA-Z]/.test(a) && !/[\u0590-\u05ff]/.test(a));
    const searchBlob = aliases.join(" ").toLowerCase().replace(/['"״׳]/g, "");
    const skeleton = latinToSkeleton(enAliases[0] || name);
    const meta = { aliases, heAliases, enAliases, searchBlob, skeleton };
    COMPANY_SEARCH_CACHE.set(name, meta);
    return meta;
  }

  function matchesCompanySearch(companyName, rawQuery) {
    const q = String(rawQuery || "").trim().toLowerCase().replace(/['"״׳]/g, "");
    if (!q) return true;
    const meta = getCompanySearchMeta(companyName);
    if (meta.searchBlob.includes(q)) return true;
    // Phonetic fallback when user types Hebrew (>= 2 Hebrew chars) against an English company name
    if (/[\u0590-\u05ff]{2,}/.test(q) && meta.skeleton.length >= 2) {
      const qSkel = hebrewToSkeleton(q);
      if (qSkel.length >= 2 && meta.skeleton.includes(qSkel)) return true;
    }
    return false;
  }

  function getCompanySearchTokens(companyName) {
    return getCompanySearchMeta(companyName).searchBlob;
  }
  function resolveCompanyBrand(job) {
    const rawName = String(job?.company || "").trim();
    if (!rawName || isConfidentialCompany(rawName) || /placement agency|השמה|חברה חסויה|confidential|gotfriends|sqlink|ethosia|nisha|dialog|seev|tcmcareer|manpower|experis|cps/i.test(rawName)) {
      return { isMascot: true, isAgency: true, hasCompanyAsset: false, squareUrl: "", cartoonUrl: "", logo: "assets/logo_mascot.png", banner: "", color: "#0f766e", name: rawName || "מעסיק חסוי" };
    }
    const slug = slugifyCompany(rawName);
    let rec = COMPANY_LOGOS[slug];
    if (!rec) {
      const low = rawName.toLowerCase();
      const stripName = low.replace(/\s*\([^)]*\)/g, "").replace(/בע["״]מ|ltd\.?|inc\.?|israel|ישראל/gi, "").trim();
      // Pass 1: exact alias / exact name match first (prefer READY_BOTH / asset-backed entries over empty legacy stubs)
      const hasAsset = (v) => Boolean(v && ((v.square_url && /^https:\/\//i.test(v.square_url)) || (v.cartoon_logo_url && /^https:\/\//i.test(v.cartoon_logo_url)) || (v.logo_url && /^https:\/\//i.test(v.logo_url)) || v.is_agency || v.asset_status === "MASCOT"));
      for (const [k, v] of Object.entries(COMPANY_LOGOS)) {
        const nm = String(v?.name || v?.company_name || "").toLowerCase();
        const exactAlias = Array.isArray(v?.aliases) && v.aliases.some((a) => {
          const al = String(a || "").toLowerCase().trim();
          return al && (low === al || (stripName && stripName === al));
        });
        if (exactAlias || (nm && (nm === low || (stripName && nm === stripName))) || (k && k === slug)) {
          if (!rec || (!hasAsset(rec) && hasAsset(v))) rec = v;
          if (hasAsset(rec)) break;
        }
      }
      // Pass 2: safe substring fallback (only for >= 4-char keys/aliases)
      if (!rec) {
        for (const [k, v] of Object.entries(COMPANY_LOGOS)) {
          const nm = String(v?.name || v?.company_name || "").toLowerCase();
          const subAlias = Array.isArray(v?.aliases) && v.aliases.some((a) => {
            const al = String(a || "").toLowerCase().trim();
            return al.length >= 4 && low.includes(al);
          });
          if (subAlias || (k && k.length >= 4 && (slug.includes(k) || k.includes(slug))) || (nm && nm.length >= 4 && low.includes(nm))) {
            rec = v;
            break;
          }
        }
      }
    }
    if (rec?.is_agency || rec?.asset_status === "MASCOT" || rec?.logo_url === "mascot") {
      return { isMascot: true, isAgency: true, hasCompanyAsset: false, squareUrl: "", cartoonUrl: "", logo: "assets/logo_mascot.png", banner: "", color: rec?.brand_color || "#0f766e", name: rawName };
    }
    const sqRaw = rec?.square_url || rec?.logo_url || "";
    const caRaw = rec?.cartoon_logo_url || "";
    const squareUrl = /^https:\/\//i.test(sqRaw) && !/google\.com\/s2\/favicons/i.test(sqRaw) ? sqRaw : "";
    const cartoonUrl = /^https:\/\//i.test(caRaw) ? caRaw : "";
    const hasCompanyAsset = Boolean(squareUrl || cartoonUrl);
    return {
      isMascot: !hasCompanyAsset,
      isAgency: false,
      hasCompanyAsset,
      squareUrl,
      cartoonUrl,
      logo: squareUrl || cartoonUrl || "assets/logo_mascot.png",
      banner: (rec?.banner_url && /^https:\/\//i.test(rec.banner_url)) ? rec.banner_url : "",
      color: rec?.brand_color || "#0f766e",
      name: rawName
    };
  }

  // Modular Dual-Mode Controller (Clean View vs Advanced Filters) + Optional CV Mode + Guest Mode
  let UI_MODE = localStorage.getItem("jr_ui_mode") || "simple";
  let SIMPLE_TRACK_GROUP = "";
  let CV_DISABLED = localStorage.getItem("jr_cv_disabled") === "1";
  let GUEST_MODE = false;
  const T = (k, ...args) => (window.JobRadarI18n ? window.JobRadarI18n.t(k, ...args) : k);
  const D = (v) => (window.JobRadarI18n?.domainLabel ? window.JobRadarI18n.domainLabel(v) : v);
  const isEn = () => (window.JobRadarI18n ? window.JobRadarI18n.getLang() === "en" : false);

  function splitBullets(str) {
    return String(str || "")
      .split(/\s*\|\s*|\r?\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
  }

  function trimPreview(s, maxLen = 78) {
    const t = String(s || "").trim();
    if (t.length <= maxLen) return t;
    const cut = t.slice(0, maxLen - 1);
    const sp = cut.lastIndexOf(" ");
    return (sp > maxLen * 0.55 ? cut.slice(0, sp) : cut).trim() + "…";
  }

  function extractCriticalSpecs(j) {
    const specs = [];
    const blob = `${j.title || ""} ${j.level || ""} ${j.scope || ""} ${j.summary_he || ""} ${j.role_overview || ""} ${j.requirements_must || ""}`;
    const yoeNum = Number(j.min_years_exp || 0);
    const isIntern = j.level === "Intern" || /\b(intern|internship)\b|מתמחה|התמחות/i.test(`${j.level || ""} ${j.title || ""}`);
    const isStu = !isIntern && (j.level === "Student" || /\bstudent\b|סטודנט/i.test(`${j.level || ""} ${j.title || ""} ${j.scope || ""}`));
    const expTxt = isStu
      ? (isEn() ? (yoeNum > 0 ? `Student (${yoeNum} YOE)` : "Student (0 YOE)") : (yoeNum > 0 ? `סטודנט (${yoeNum} שנ')` : "סטודנט (ללא ניסיון)"))
      : isIntern
        ? (isEn() ? "Intern (0 YOE)" : "מתמחה / התמחות")
        : (yoeNum === 0
          ? (isEn() ? "0 YOE · Entry" : "ללא ניסיון (0 שנים)")
          : (yoeNum === 1 ? (isEn() ? "1 YOE · Junior" : "שנת ניסיון (1)") : (isEn() ? "2 YOE · Junior" : "עד שנתיים (2)")));
    specs.push({ cls: "spec-exp", txt: `⏳ ${expTxt}` });

    // Degree / Student / Semesters
    const semM = blob.match(/(?:יתרת\s*)?([2-6]\+?)\s*סמסטרים|([2-6]\+?)\s*semesters?/i);
    if (semM) {
      const n = semM[1] || semM[2];
      specs.push({ cls: "spec-deg", txt: isEn() ? `🎓 ${n} semesters left` : `🎓 יתרת ${n} סמסטרים` });
    } else if (/סטודנט.*(?:מדמ"ח|מדעי המחשב|הנדס|תוכנה|מערכות מידע)|(?:computer science|software engineering|cs)\s+student/i.test(blob)) {
      specs.push({ cls: "spec-deg", txt: isEn() ? "🎓 CS / Eng Student" : '🎓 סטודנט מדמ"ח/הנדסה' });
    } else if (/תואר\s*(?:ראשון|b\.?sc)|b\.?sc\.?|bachelor|בוגר[ת]?\s*(?:מדמ"ח|מדעי המחשב|הנדס|תוכנה)|מדעי המחשב|מדמ"ח/i.test(blob)) {
      specs.push({ cls: "spec-deg", txt: isEn() ? "🎓 B.Sc CS / Eng" : '🎓 תואר מדמ"ח/הנדסה' });
    }

    // GPA / Grades Transcript (highlight ONLY when actually mentioned)
    const gpaHeM = blob.match(/ממוצע\s*(?:ציונים\s*)?(?:של\s*)?(\d{2}\+?)/);
    const gpaEnM = blob.match(/\bGPA\s*(?:of\s*)?(\d{2}\+?|\d\.\d\+?)/i);
    if (gpaHeM) {
      specs.push({ cls: "spec-gpa", txt: isEn() ? `📊 GPA ${gpaHeM[1]}` : `📊 ממוצע ${gpaHeM[1]}` });
    } else if (gpaEnM) {
      specs.push({ cls: "spec-gpa", txt: isEn() ? `📊 GPA ${gpaEnM[1]}` : `📊 ממוצע ${gpaEnM[1]}` });
    } else if (/גיליון ציונים|grade\s*sheet|academic transcript/i.test(blob)) {
      specs.push({ cls: "spec-gpa", txt: isEn() ? "📊 Transcript required" : "📊 נדרש גיליון ציונים" });
    }

    // Critical requirements
    if (/סיווג\s*ביטחוני|security\s*clearance/i.test(blob)) {
      specs.push({ cls: "spec-crit", txt: isEn() ? "🔐 Security Clearance" : "🔐 סיווג ביטחוני" });
    }
    const daysM = blob.match(/([2-4]\s*[-–]?\s*[2-5]?)\s*ימים\s*בשבוע/);
    if (daysM) {
      specs.push({ cls: "spec-crit", txt: isEn() ? `⏱️ ${daysM[1].trim()} days/wk` : `⏱️ ${daysM[1].trim()} ימים בשבוע` });
    } else if (/משמרות|24\/7|night shift|לילה/i.test(blob)) {
      specs.push({ cls: "spec-crit", txt: isEn() ? "⏱️ Shifts" : "⏱️ משמרות" });
    }
    if (/אנגלית\s*(?:ברמה\s*)?(?:גבוהה|שוטפת|מצוינת|שפת אם)|fluent\s+english|high\s+level\s+english/i.test(blob)) {
      specs.push({ cls: "spec-crit", txt: isEn() ? "🌐 High English" : "🌐 אנגלית ברמה גבוהה" });
    }
    return specs.slice(0, 6);
  }

  function buildCardFitHtml(j, m, activeCv, hideMatchScore) {
    if (hideMatchScore) return "";
    const matched = (m.candidateFitSummary?.matchedSkills || m.matchedSkills || []).slice(0, 4);
    const missing = (m.candidateFitSummary?.missingReqs || m.gapHits || []).slice(0, 3);
    if (!matched.length && !missing.length && !activeCv) return "";
    const cls = m.score >= TOP_MATCH_THRESHOLD ? "hi" : (m.score >= 60 ? "mid" : "");
    return `<div class="card-fit-box">
      <div class="card-fit-head">
        <span>${esc(T("card_fit_label"))}</span>
        <b class="card-fit-score ${cls}"><bdi dir="ltr">${m.score}%</bdi></b>
      </div>
      ${matched.length ? `<div class="tags">${matched.map((sk) => `<span class="tag kw">✓ <bdi dir="auto">${esc(sk)}</bdi></span>`).join("")}</div>` : ""}
      ${missing.length ? `<div class="card-fit-gaps"><span class="mn-label">${esc(T("card_fit_gaps"))}</span><div class="tags">${missing.map((sk) => `<span class="tag gap"><bdi dir="auto">${esc(sk)}</bdi></span>`).join("")}</div></div>` : ""}
      ${activeCv ? `<div class="simple-cv-pill"><span>📄 ${isEn() ? "Best CV:" : 'קו"ח מומלץ:'}</span><bdi class="mono" dir="ltr">${esc(activeCv.filename)}</bdi></div>` : ""}
    </div>`;
  }

  function setProfileSubTab(subtab) {
    const target = ["mood", "customize", "hidden", "crm", "cvs", "profile", "analytics", "ai"].includes(subtab) ? subtab : "mood";
    document.querySelectorAll(".ptab").forEach((b) => {
      const act = b.dataset.ptab === target;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", String(act));
    });
    document.querySelectorAll(".profile-panel").forEach((p) => {
      p.classList.toggle("active", p.id === "tab-" + target);
    });
    if (target === "hidden" && typeof renderControlCenterHidden === "function") renderControlCenterHidden();
    if (target === "mood" && typeof renderMoodStudio === "function") renderMoodStudio();
    if (target === "customize" && typeof renderCustomizeTab === "function") renderCustomizeTab();
    if (target === "crm" && typeof renderCrmViews === "function") renderCrmViews();
    if (target === "cvs" && typeof renderCvs === "function") renderCvs();
    if (target === "analytics" && typeof renderAnalytics === "function") renderAnalytics();
    if (target === "profile" && typeof renderCandidateInsights === "function") renderCandidateInsights();
    if (typeof updateControlCenterKpis === "function") updateControlCenterKpis();
  }

  window.openJobsView = (clearUrl = true) => {
    document.getElementById("view-jobs")?.classList.add("active");
    document.getElementById("view-profile")?.classList.remove("active");
    document.getElementById("view-job-detail")?.classList.remove("active");
    document.getElementById("profileBtn")?.classList.remove("active");
    ACTIVE_DETAIL_JOB_ID = "";
    if (clearUrl && window.location.search.includes("job=")) {
      try { window.history.pushState({}, "", window.location.pathname); } catch {}
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.openProfileView = (subtab = "crm") => {
    const targetTab = (GUEST_MODE && !["mood", "hidden", "customize", "profile"].includes(subtab)) ? "customize" : subtab;
    document.getElementById("view-jobs")?.classList.remove("active");
    document.getElementById("view-job-detail")?.classList.remove("active");
    document.getElementById("view-profile")?.classList.add("active");
    document.getElementById("profileBtn")?.classList.add("active");
    if (__profileTabsDirty) {
      __profileTabsDirty = false;
      if (typeof renderCandidateInsights === "function") renderCandidateInsights();
      if (typeof renderCvs === "function") renderCvs();
      if (typeof renderCrmViews === "function") renderCrmViews();
      if (typeof renderAnalytics === "function") renderAnalytics();
    }
    setProfileSubTab(targetTab);
    if (typeof renderControlCenterHidden === "function") renderControlCenterHidden();
    if (typeof renderMoodStudio === "function") renderMoodStudio();
    if (typeof updateControlCenterKpis === "function") updateControlCenterKpis();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function hashStr32(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mapDomainToAssetKey(domain, job) {
    const d = `${domain || ""} ${job?.title || ""}`.toLowerCase();
    if (/grc|iam|compliance|audit|governance|malware|reverse|research|threat/.test(d)) return { key: "grc", label: "GRC, זהויות ומחקר אבטחה", group: "cyber" };
    if (/cyber|soc|pentest|appsec|blue team|red team|security|secops|defense/.test(d)) return { key: "cyber", label: "סייבר ואבטחת מידע", group: "cyber" };
    if (/qa|sdet|automation|test|בדיקות|אוטומציה/.test(d)) return { key: "qa", label: "QA ואוטומציה", group: "qa" };
    if (/devops|cloud|sre|kubernetes|aws|azure|gcp|terraform/.test(d)) return { key: "cloud", label: "DevOps וענן", group: "it" };
    if (/helpdesk|noc|it support|sysadmin|system admin|network|תמיכה|רשתות|סיסטם/.test(d)) return { key: "it", label: "IT, NOC ורשתות", group: "it" };
    if (/embedded|firmware|rtos|fpga|vlsi|hardware|silicon|c\+\+|low-level|אמבדד/.test(d)) return { key: "embedded", label: "Embedded וחומרה", group: "dev" };
    if (/data|bi|analytics|algorithm|ai|ml|machine learning|nlp|sql|דאטה/.test(d)) return { key: "data", label: "Data, BI ו-AI", group: "dev" };
    if (/backend|frontend|fullstack|full-stack|react|node|web/.test(d)) return { key: "web", label: "פיתוח Web ו-Fullstack", group: "dev" };
    if (/product|tech ops|pmo|solutions|implementation|customer/.test(d)) return { key: "product", label: "מוצר והייטק בישראל", group: "global_il" };
    if (job && (job.is_global_il || /samsung|via|taboola|microsoft|google|nvidia|amazon|meta|palo alto|crowdstrike|hibob|at-bay|wiz|monday|wix|check point/i.test(String(job.company || "")))) {
      return { key: "product", label: "חברה גלובלית בישראל", group: "global_il" };
    }
    return { key: "dev", label: "פיתוח תוכנה והנדסה", group: "dev" };
  }

  function getCategoryVisual(domain, job, styleOverride = "") {
    const mapped = mapDomainToAssetKey(domain, job);
    const seed = job ? `${job.id || ""}|${job.company || ""}|${job.title || ""}` : mapped.key;
    const h = hashStr32(seed);
    const baseMoods = ["calm", "fun", "art", "work", "people"];
    if (CURRENT_MOOD === "company") {
      const brand = resolveCompanyBrand(job);
      return { img: brand.logo, banner: brand.banner, brandColor: brand.color, isCompanyMode: true, isMascot: brand.isMascot, label: mapped.label, group: mapped.group, assetKey: mapped.key };
    }
    let effectiveMood;
    if (styleOverride === "cartoon") {
      const cartoonMoods = ["art", "fun"];
      effectiveMood = cartoonMoods[h % cartoonMoods.length];
    } else if (styleOverride === "regular") {
      const regularMoods = ["calm", "work"];
      effectiveMood = regularMoods[h % regularMoods.length];
    } else {
      effectiveMood = CURRENT_MOOD === "mix"
        ? baseMoods[h % baseMoods.length]
        : ((window.MOOD_ASSETS && window.MOOD_ASSETS[CURRENT_MOOD]) ? CURRENT_MOOD : "calm");
    }
    const pack = window.MOOD_ASSETS?.[effectiveMood];
    if (pack && pack.domains) {
      const primaryPool = pack.domains[mapped.key] || pack.domains.dev || [];
      const careerPool = pack.domains.career || [];
      const pool = primaryPool.length ? primaryPool : careerPool;
      if (pool.length) {
        const useCareer = careerPool.length && (h % 7 === 0) && mapped.key === "dev";
        const srcArr = useCareer ? careerPool : pool;
        const img = srcArr[h % srcArr.length];
        return { img, label: mapped.label, group: mapped.group, assetKey: mapped.key, isCompanyMode: false };
      }
    }
    return { img: `assets/moods/${effectiveMood}/hero.webp`, label: mapped.label, group: mapped.group, isCompanyMode: false };
  }

  function isGlobalIsraelJob(job) {
    if (!job) return false;
    if (job.is_global_il) return true;
    const c = String(job.company || "");
    const s = (job.sources || []).join(" ");
    return /samsung|via|taboola|microsoft|google|nvidia|amazon|meta|palo alto|crowdstrike|hibob|at-bay|wiz|check point|cyberark|sentinelone|cato|imperva/i.test(c) || /comeet|greenhouse|lever|ashby|wellfound|hiring\.cafe/i.test(s);
  }

  function guessPublisherTier(url, srcName = "", agencyFlag = false) {
    if (agencyFlag || /gotfriends|sqlink|ethosia|nisha|dialog|seev|cps|experis|manpower|ors|sahbak/i.test(`${srcName} ${url}`)) return 5;
    if (/greenhouse\.io|lever\.co|ashbyhq\.com|comeet\.com|comeet\.co|smartrecruiters\.com|workable\.com|bamboohr\.com|breezy\.hr|recruitee\.com|pinpointhq\.com|rippling\.com|jobs\.careers\.microsoft\.com|amazon\.jobs/i.test(String(url || ""))) return 1;
    if (/myworkdayjobs\.com|successfactors\.|icims\.com|taleo\.net|jobvite\.com|jobs\.gov\.il|\.gov\.il/i.test(String(url || ""))) return 2;
    if (/secrettelaviv\.com|drushim\.co\.il|hire-me\.co\.il|goozali\.com|secrethunter\.io|startupnationcentral\.org|jobmaster\.co\.il|techjobs\.co\.il|jobinfo\.co\.il|remotive\.com|arbeitnow\.com|himalayas\.app|jobicy\.com/i.test(String(url || ""))) return 3;
    if (/linkedin\.com|glassdoor\.com|indeed\.com|wellfound\.com|alljobs\.co\.il/i.test(String(url || ""))) return 4;
    return 3;
  }

  function getTierLabel(tier, src) {
    if (tier === 1) return `⚡ ${T("src_direct_nologin")} • ${src} ↗`;
    if (tier === 2) return `🏢 ${T("src_official_portal")} • ${src} ↗`;
    if (tier === 3) return `🔗 ${T("src_open_board")}: ${src} ↗`;
    if (tier === 5) return `🏷️ ${T("src_agency")}: ${src} ↗`;
    return `🌐 ${T("src_source")}: ${src} ↗`;
  }

  function buildSourceAttributionHtml(j, compact = false) {
    const src = j.primary_source || (j.sources && j.sources[0]) || "Source";
    const tier = Number(j.access_tier || guessPublisherTier(j.url, src, Boolean(j.agency_flag)));
    const safeUrl = /^https?:\/\//i.test(String(j.url || "")) ? j.url : "#";
    const extraCount = Math.max(0, Object.keys(j.source_urls || {}).length - 1);
    const label = getTierLabel(tier, src);
    const extraHtml = extraCount > 0 ? `<span class="source-extra-badge">${esc(T("src_more", extraCount))}</span>` : "";
    return `<div class="source-attr-row${compact ? " compact" : ""}"><a class="source-link-pill tier-${tier}" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="${esc(safeUrl)}"><bdi dir="auto">${esc(label)}</bdi></a>${extraHtml}</div>`;
  }

  function buildModalSourcesHtml(j) {
    const map = (j.source_urls && Object.keys(j.source_urls).length) ? { ...j.source_urls } : {};
    const primarySrc = j.primary_source || (j.sources && j.sources[0]) || "Source";
    if (j.url && !Object.values(map).includes(j.url)) map[primarySrc] = j.url;
    const entries = Object.entries(map)
      .filter(([, u]) => /^https?:\/\//i.test(String(u || "")))
      .map(([src, u]) => ({ src, url: u, tier: guessPublisherTier(u, src, Boolean(j.agency_flag)) }))
      .sort((a, b) => a.tier - b.tier);
    if (!entries.length) return "";
    return `<div class="modal-sources-box"><div class="modal-sources-title">${esc(T("src_all_publishers"))}</div><div class="modal-sources-list">${entries.map((e) => `<a class="source-link-pill tier-${e.tier}" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer"><bdi dir="auto">${esc(getTierLabel(e.tier, e.src))}</bdi></a>`).join("")}</div></div>`;
  }

  function buildV97IntelBadges(j, activeCv) {
    const refDate = j.published_date || j.first_seen_at || j.created_at;
    const ageD = refDate ? Math.max(0, Math.floor((Date.now() - Date.parse(refDate)) / 86400000)) : 0;
    const isFresh = ageD <= 1 || (j.freshness || "").includes("חדש") || (j.freshness || "").includes("24h");
    const isStale = ageD >= 30;
    const isGlobal = isGlobalIsraelJob(j);
    const srcText = (j.sources || []).join(" ");
    const srcType = j.source_type || (/sqlink|gotfriends|ethosia|agency|השמה/i.test(srcText) ? "Placement / OS" : "Direct ATS");
    const yoeNumBadge = Number(j.min_years_exp || 0);
    const isStuBadge = j.level === "Student" || /\bstudent\b|סטודנט/i.test(`${j.level || ""} ${j.title || ""}`);
    const isIntBadge = j.level === "Intern" || /\b(intern|internship)\b|מתמחה|התמחות/i.test(`${j.level || ""} ${j.title || ""}`);
    const yoe = j.yoe_badge || (isStuBadge ? "0 YOE · Student" : (isIntBadge ? "0 YOE · Intern" : (yoeNumBadge === 0 ? "0 YOE · Entry" : (yoeNumBadge === 1 ? "1 YOE · Junior" : "2–3 YOE · Junior"))));
    const stack = String(j.required_skills || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 4);
    const cvText = activeCv ? `${activeCv.filename || ""} ${(activeCv.skills || []).join(" ")}`.toLowerCase() : "python linux sql networking security git playwright java";
    const matched = stack.filter(sk => cvText.includes(sk.toLowerCase().split(" ")[0]));
    const missing = stack.filter(sk => !matched.includes(sk)).slice(0, 2);
    return { ageD, isFresh, isStale, isGlobal, srcType, yoe, stack, matched, missing };
  }

  function matchesSimpleTrackGroup(job, group) {
    if (!group) return true;
    if (group === "global_il") return isGlobalIsraelJob(job);
    const tax = job._tax || (window.classifyJobTaxonomy ? window.classifyJobTaxonomy(job) : null);
    if (tax && Array.isArray(tax.allParentIds)) {
      return tax.allParentIds.includes(group);
    }
    const d = `${job.domain || ""} ${job.title || ""}`.toLowerCase();
    if (group === "cyber") return /cyber|soc|pentest|appsec|security|malware|grc|iam|סייבר|אבטחת מידע/.test(d);
    if (group === "dev") return /software|swe|backend|frontend|fullstack|embedded|mobile|developer|engineer|פיתוח|תוכנה/.test(d) && !/qa|helpdesk|soc|vlsi|fpga|hardware/.test(d);
    if (group === "data") return /data|bi |analyst|algorithm|ai\b|ml\b|machine learning|nlp|sql|דאטה|בינה/.test(d);
    if (group === "qa") return /qa|sdet|automation|test|בדיקות|אוטומציה/.test(d);
    if (group === "it") return /it\b|helpdesk|help desk|noc|system|network|devops|cloud|טכנאי|תמיכה|רשתות/.test(d);
    if (group === "hardware") return /vlsi|fpga|asic|hardware|silicon|verification|pcb|robotics|חומרה|שבבים|אלקטרוניקה/.test(d);
    if (group === "product") return /product|pmo|solutions|pre-sale|defense|salesforce|sap|erp|crm|ביטחון|מוצר|הטמעה|מערכות מידע/.test(d);
    return true;
  }

  function renderSubCategoryBar(scoredPool) {
    const bar = document.getElementById("subCategoryBar");
    if (bar) bar.dataset.dom = SIMPLE_TRACK_GROUP || "";
    const taxList = window.JOB_TAXONOMY || [];
    const visibleJobs = (scoredPool || []).filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES));

    // Compute live counts for ALL parent categories & sub-categories
    const parentCounts = {};
    const subCounts = {};
    for (const p of taxList) {
      parentCounts[p.id] = 0;
      for (const s of p.subs) subCounts[s.id] = 0;
    }
    for (const j of visibleJobs) {
      const tx = j._tax || (window.classifyJobTaxonomy ? window.classifyJobTaxonomy(j) : null);
      if (!tx) continue;
      for (const pid of tx.allParentIds) {
        if (parentCounts[pid] !== undefined) parentCounts[pid]++;
      }
      for (const sid of tx.allSubIds) {
        if (subCounts[sid] !== undefined) subCounts[sid]++;
      }
    }

    // Update branded live count badges on main category chips!
    document.querySelectorAll("#simpleTrackChips .track-chip").forEach((chip) => {
      const grp = chip.dataset.trackGroup || "";
      const cnt = grp ? (parentCounts[grp] || 0) : visibleJobs.length;
      let badge = chip.querySelector(".cat-cnt-badge");
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "cat-cnt-badge";
        chip.appendChild(badge);
      }
      badge.textContent = String(cnt);
    });

    if (!bar) return;
    const parent = taxList.find((p) => p.id === SIMPLE_TRACK_GROUP);
    const popBtn = document.getElementById("togglePopularSubcatsBtn");
    if (popBtn) {
      if (parent) {
        popBtn.style.display = "none";
      } else {
        popBtn.style.display = "inline-flex";
        popBtn.textContent = SHOW_POPULAR_SUBCATS
          ? (isEn() ? "✕ Hide Popular Sub-Categories" : "✕ הסתר תתי-קטגוריות נפוצות")
          : (isEn() ? "✨ Open Popular Sub-Categories" : "✨ פתח תתי-קטגוריות נפוצות");
      }
    }

    if (!parent && !SHOW_POPULAR_SUBCATS && SELECTED_SUBCATS.size === 0) {
      bar.style.display = "none";
      return;
    }

    bar.style.display = "flex";

    if (!parent) {
      // Optional Popular Sub-Categories ONLY when user explicitly opens them or has active sub-categories
      const allSubs = [];
      for (const p of taxList) {
        for (const s of p.subs) {
          allSubs.push({ ...s, parentEmoji: p.emoji, count: subCounts[s.id] || 0 });
        }
      }
      allSubs.sort((a, b) => (SELECTED_SUBCATS.has(b.id) ? 1 : 0) - (SELECTED_SUBCATS.has(a.id) ? 1 : 0) || b.count - a.count);
      const topSubs = allSubs.filter((s) => s.count > 0 || SELECTED_SUBCATS.has(s.id)).slice(0, 14);
      const headTitle = isEn() ? "🎯 Popular Sub-Categories (click to filter):" : "🎯 תתי-קטגוריות נפוצות (סינון מהיר בלחיצה):";
      bar.innerHTML = `
        <div class="subcat-drill-head">
          <span>${esc(headTitle)}</span>
          ${SELECTED_SUBCATS.size ? `<button type="button" class="btn sec sm" id="clearSubcatsBtn">↺ נקה תתי-קטגוריות (${SELECTED_SUBCATS.size})</button>` : `<span style="font-size:11.5px;color:var(--muted)">בחר תחום למעלה לכל תתי-הקטגוריות</span>`}
        </div>
        <div class="subcat-pills-wrap">
          ${topSubs.map((s) => {
            const act = SELECTED_SUBCATS.has(s.id);
            return `<button type="button" class="subcat-pill${act ? " active" : ""}" data-sub="${esc(s.id)}">${esc(isEn() ? s.labelEn : s.labelHe)} <span class="subcat-cnt">${s.count}</span></button>`;
          }).join("")}
        </div>`;
    } else {
      const parentTotal = parentCounts[parent.id] || 0;
      const headTitle = isEn() ? `${parent.emoji} ${parent.labelEn} — Sub-Categories` : `${parent.emoji} ${parent.labelHe} — תתי-קטגוריות (בחירה מרובה)`;
      bar.innerHTML = `
        <div class="subcat-drill-head">
          <span>${esc(headTitle)}</span>
          ${SELECTED_SUBCATS.size ? `<button type="button" class="btn sec sm" id="clearSubcatsBtn">↺ כל תתי-הקטגוריות (${parentTotal})</button>` : `<span style="font-size:11.5px;color:var(--muted)">${parentTotal} משרות בתחום</span>`}
        </div>
        <div class="subcat-pills-wrap">
          <button type="button" class="subcat-pill${SELECTED_SUBCATS.size === 0 ? " active" : ""}" data-sub="">✨ הכל ב${esc(isEn() ? parent.labelEn : parent.labelHe)} <span class="subcat-cnt">${parentTotal}</span></button>
          ${parent.subs.map((s) => {
            const c = subCounts[s.id] || 0;
            const act = SELECTED_SUBCATS.has(s.id);
            return `<button type="button" class="subcat-pill${act ? " active" : ""}${c === 0 && !act ? " zero" : ""}" data-sub="${esc(s.id)}">${esc(isEn() ? s.labelEn : s.labelHe)} <span class="subcat-cnt">${c}</span></button>`;
          }).join("")}
        </div>`;
    }

    bar.querySelector("#clearSubcatsBtn")?.addEventListener("click", () => {
      SELECTED_SUBCATS.clear();
      renderJobs();
    });
    bar.querySelectorAll(".subcat-pill").forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.dataset.sub || "";
        if (!sid) SELECTED_SUBCATS.clear();
        else if (SELECTED_SUBCATS.has(sid)) SELECTED_SUBCATS.delete(sid);
        else SELECTED_SUBCATS.add(sid);
        renderJobs();
      };
    });
  }

  // ===== v14.4 Progressive-Disclosure Primary Filter Tiles =====
  function setOpenFilterPanel(fpName) {
    const next = (fpName && OPEN_FILTER_PANEL === fpName) ? "" : (fpName || "");
    OPEN_FILTER_PANEL = next;
    const stage = document.getElementById("filterExpandStage");
    if (stage) stage.style.display = next ? "block" : "none";
    document.querySelectorAll("#filterExpandStage .fp-panel").forEach((p) => {
      p.style.display = (next && p.dataset.fpPanel === next) ? "block" : "none";
    });
    document.querySelectorAll("#primaryFilterTiles .pf-tile").forEach((t) => {
      const isOpen = Boolean(next && t.dataset.fp === next);
      t.classList.toggle("open", isOpen);
      t.setAttribute("aria-expanded", String(isOpen));
    });
    if (next === "company") {
      renderCompanyPickerList(document.getElementById("companySearchInput")?.value || "");
      setTimeout(() => document.getElementById("companySearchInput")?.focus(), 20);
    } else if (next === "location") {
      renderLocCityList(document.getElementById("locCitySearch")?.value || "");
    }
  }

  function updatePrimaryFilterTilesUI() {
    const setTile = (fp, lblId, text, active) => {
      const lbl = document.getElementById(lblId);
      if (lbl) lbl.textContent = text;
      const btn = document.querySelector(`#primaryFilterTiles .pf-tile[data-fp="${fp}"]`);
      if (btn) btn.classList.toggle("has-active", Boolean(active));
    };

    const taxList = window.JOB_TAXONOMY || [];
    const parent = taxList.find((p) => p.id === SIMPLE_TRACK_GROUP);
    const catActive = Boolean(SIMPLE_TRACK_GROUP || SELECTED_SUBCATS.size > 0);
    const catTxt = parent
      ? `${isEn() ? parent.labelEn : parent.labelHe}${SELECTED_SUBCATS.size ? ` (${SELECTED_SUBCATS.size})` : ""}`
      : (SELECTED_SUBCATS.size ? (isEn() ? `${SELECTED_SUBCATS.size} sub-cats` : `${SELECTED_SUBCATS.size} תתי-תחומים`) : (isEn() ? "Category & Role" : "תחום ותפקיד"));
    setTile("category", "pfLblCategory", catTxt, catActive);

    const cCnt = SELECTED_COMPANIES.size;
    const compTxt = cCnt === 0 ? (isEn() ? "Companies" : "חברות") : (cCnt === 1 ? [...SELECTED_COMPANIES][0] : (isEn() ? `${cCnt} companies` : `${cCnt} חברות`));
    setTile("company", "pfLblCompany", compTxt, cCnt > 0);

    const km = parseInt(document.getElementById("fRadiusKm")?.value || "0", 10);
    const rCnt = SELECTED_REGIONS.size;
    const locActive = km > 0 || rCnt > 0;
    const locTxt = km > 0
      ? `${getUserCity()} • ${km} ק"מ`
      : (rCnt > 0 ? (isEn() ? `${rCnt} regions` : `${rCnt} אזורים`) : (isEn() ? "Location & Distance" : "מיקום ומרחק"));
    setTile("location", "pfLblLocation", locTxt, locActive);

    const lCnt = SELECTED_LEVELS.size;
    const lvlMap = { student: "סטודנט", intern: "מתמחה", entry: "ללא ניסיון (0)", junior01: "ג'וניור (שנה 1)", junior12: "ג'וניור (עד שנתיים)" };
    const lvlTxt = lCnt === 0 ? (isEn() ? "Experience & Level" : "ניסיון ורמה") : (lCnt === 1 ? (lvlMap[[...SELECTED_LEVELS][0]] || "רמה") : (isEn() ? `${lCnt} levels` : `${lCnt} רמות`));
    setTile("level", "pfLblLevel", lvlTxt, lCnt > 0);

    const wCnt = SELECTED_WORK_MODES.size;
    const wMap = { remote: "מרחוק", hybrid: "היברידי", onsite: "משרד" };
    const workTxt = wCnt === 0 ? (isEn() ? "Work Mode" : "אופן עבודה") : (wCnt === 1 ? (wMap[[...SELECTED_WORK_MODES][0]] || "אופן עבודה") : (isEn() ? `${wCnt} modes` : `${wCnt} אופנים`));
    setTile("work", "pfLblWork", workTxt, wCnt > 0);

    const dateActive = FIRST_SEEN_DAYS > 0 || Boolean(ADDED_FROM || ADDED_TO);
    const dateTxt = FIRST_SEEN_DAYS > 0
      ? (FIRST_SEEN_DAYS === 1 ? (isEn() ? "Last 24h" : "היום (24 ש')") : (isEn() ? `Last ${FIRST_SEEN_DAYS}d` : `עד ${FIRST_SEEN_DAYS} ימים`))
      : ((ADDED_FROM || ADDED_TO) ? (isEn() ? "Date Range" : "טווח תאריכים") : (isEn() ? "Date Added" : "תאריך הוספה"));
    setTile("date", "pfLblDate", dateTxt, dateActive);

    const sortVal = document.getElementById("fSort")?.value || "first_seen_desc";
    const sortMap = {
      first_seen_desc: isEn() ? "Newest First" : "החדש ביותר",
      score: isEn() ? "Best Match" : "התאמה גבוהה",
      company_quality: isEn() ? "Company Quality" : "איכות חברה",
      smart_combo: isEn() ? "Recommended" : "מומלץ משולב",
      distance: isEn() ? "Closest" : "הכי קרוב",
      first_seen_asc: isEn() ? "Oldest First" : "הישן ביותר",
      company_az: isEn() ? "Company A–Z" : "שם חברה",
      quality: isEn() ? "Reliability" : "אמינות משרה",
      recent: isEn() ? "Recently Updated" : "עדכניות אחרונה"
    };
    const sortNonDefault = sortVal !== "first_seen_desc" || GRID_DENSITY !== "compact";
    setTile("sort", "pfLblSort", sortNonDefault ? (sortMap[sortVal] || "מיון ותצוגה") : (isEn() ? "Sort & View" : "מיון ותצוגה"), sortNonDefault);
    document.querySelectorAll("#fSortPills [data-sort]").forEach((b) => {
      b.classList.toggle("active", b.dataset.sort === sortVal);
    });
    document.querySelectorAll("#fViewDensityPills [data-density]").forEach((b) => {
      b.classList.toggle("active", b.dataset.density === GRID_DENSITY);
    });

    const moreBtn = document.querySelector('#primaryFilterTiles .pf-tile[data-fp="more"]');
    const extraActive = Boolean(
      document.getElementById("fDomain")?.value ||
      parseInt(document.getElementById("fMinScore")?.value || "0", 10) > 0 ||
      parseInt(document.getElementById("fMaxAge")?.value || "0", 10) > 0 ||
      document.getElementById("fScope")?.value ||
      document.getElementById("fLang")?.value ||
      document.getElementById("fSource")?.value ||
      document.getElementById("fCompany")?.value ||
      document.getElementById("tDirectOnly")?.checked ||
      document.getElementById("tGlobalIl")?.checked ||
      document.getElementById("tHideAgency")?.checked ||
      document.getElementById("tHideGhosts")?.checked ||
      document.getElementById("tNoGpaGate")?.checked
    );
    if (moreBtn) moreBtn.classList.toggle("has-active", extraActive);
  }

  function updateCompanyTriggerUI() {
    updatePrimaryFilterTilesUI();
    const btn = document.getElementById("companyTriggerBtn");
    const txt = document.getElementById("companyTriggerText");
    if (!txt || !btn) return;
    const cnt = SELECTED_COMPANIES.size;
    btn.classList.toggle("has-selection", cnt > 0);
    if (cnt === 0) {
      txt.textContent = isEn() ? "🏢 All Companies" : "🏢 כל החברות";
    } else if (cnt === 1) {
      txt.textContent = `🏢 ${[...SELECTED_COMPANIES][0]}`;
    } else {
      txt.textContent = isEn() ? `🏢 ${cnt} Companies` : `🏢 ${cnt} חברות נבחרו`;
    }
  }

  function renderCompanyPickerList(searchTerm = "") {
    const listEl = document.getElementById("companyList");
    const selEl = document.getElementById("companySelectedPills");
    if (!listEl) return;
    const counts = new Map();
    for (const j of JOBS) {
      if (j.hidden || matchesHideRules(j, HIDE_RULES) || !j.company) continue;
      counts.set(j.company, (counts.get(j.company) || 0) + 1);
    }
    const q = String(searchTerm || "").trim().toLowerCase();
    const qHasHe = /[\u0590-\u05ff]/.test(q);
    const sorted = [...counts.entries()]
      .filter(([name]) => !q || matchesCompanySearch(name, q))
      .sort((a, b) => (SELECTED_COMPANIES.has(b[0]) ? 1 : 0) - (SELECTED_COMPANIES.has(a[0]) ? 1 : 0) || b[1] - a[1] || a[0].localeCompare(b[0]));

    if (selEl) {
      selEl.innerHTML = SELECTED_COMPANIES.size
        ? [...SELECTED_COMPANIES].map((c) => {
            const br = resolveCompanyBrand({ company: c });
            return `<button type="button" class="company-sel-chip" data-rm-comp="${esc(c)}"><img class="company-sel-logo" src="${esc(br.squareUrl || br.logo)}" alt="" onerror="this.onerror=null;this.src='assets/logo_mascot.png'" /><span><bdi dir="auto">${esc(c)}</bdi></span> ✕</button>`;
          }).join("")
        : "";
      selEl.querySelectorAll("[data-rm-comp]").forEach((b) => {
        b.onclick = () => {
          SELECTED_COMPANIES.delete(b.dataset.rmComp);
          updateCompanyTriggerUI();
          renderCompanyPickerList(document.getElementById("companySearchInput")?.value || "");
          renderJobs();
        };
      });
    }

    if (!sorted.length) {
      listEl.innerHTML = `<div style="padding:10px;font-size:12px;color:var(--muted);text-align:center">${isEn() ? "No matching companies" : "לא נמצאו חברות תואמות"}</div>`;
      return;
    }
    listEl.innerHTML = sorted.slice(0, 120).map(([name, cnt]) => {
      const act = SELECTED_COMPANIES.has(name);
      const br = resolveCompanyBrand({ company: name });
      const logoSrc = br.squareUrl || br.cartoonUrl || br.logo;
      const meta = getCompanySearchMeta(name);
      const qHasEn = /[a-z]/i.test(q);
      const nameIsHe = /[\u0590-\u05ff]/.test(name);
      const aliasHint = (qHasHe && !nameIsHe && meta.heAliases.length)
        ? ` <span style="opacity:.68;font-size:.86em">(${esc(meta.heAliases[0])})</span>`
        : ((qHasEn && nameIsHe && meta.enAliases && meta.enAliases.length)
          ? ` <span style="opacity:.68;font-size:.86em">(${esc(meta.enAliases[0])})</span>`
          : "");
      return `<button type="button" class="company-opt-btn${act ? " active" : ""}" data-comp="${esc(name)}">
        <span class="company-opt-main">
          <img class="company-opt-logo" src="${esc(logoSrc)}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='assets/logo_mascot.png'" />
          <span class="company-opt-name">${act ? "✓ " : ""}<bdi dir="auto">${esc(name)}</bdi>${aliasHint}</span>
        </span>
        <span class="company-opt-cnt">${cnt}</span>
      </button>`;
    }).join("");
    listEl.querySelectorAll(".company-opt-btn").forEach((b) => {
      b.onclick = () => {
        const comp = b.dataset.comp;
        if (SELECTED_COMPANIES.has(comp)) SELECTED_COMPANIES.delete(comp);
        else SELECTED_COMPANIES.add(comp);
        updateCompanyTriggerUI();
        renderCompanyPickerList(document.getElementById("companySearchInput")?.value || "");
        renderJobs();
      };
    });
  }

  window.setUiMode = (_mode, _silent = false) => {
    UI_MODE = "unified";
    document.body.classList.add("v14-unified");
    document.body.classList.remove("mode-simple", "mode-advanced");
  };
  document.getElementById("modeSimpleBtn")?.addEventListener("click", () => window.setUiMode("simple"));
  document.getElementById("modeAdvancedBtn")?.addEventListener("click", () => window.setUiMode("advanced"));
  document.querySelectorAll("#simpleTrackChips .track-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      SIMPLE_TRACK_GROUP = chip.dataset.trackGroup || "";
      SELECTED_SUBCATS.clear();
      ACTIVE_SAVED_SLOT_IDX = -1;
      ACTIVE_PRESET_ID = "";
      document.querySelectorAll("#simpleTrackChips .track-chip").forEach((c) => c.classList.toggle("active", c === chip));
      if (typeof renderSearchPresetsUI === "function") renderSearchPresetsUI();
      if (typeof renderSavedSlotsUI === "function") renderSavedSlotsUI();
      renderJobs();
    });
  });


  const DEFAULT_API_BASE = "https://job-radar-api.7267134.workers.dev";
  let API_BASE = DEFAULT_API_BASE;
  try { localStorage.setItem("jr_api_base", DEFAULT_API_BASE); } catch {}
  let TOKEN = localStorage.getItem("jr_token") || "";
  let CURRENT_MOOD = localStorage.getItem("jr_mood") || "calm";
  const GUEST_HIDE_RULES_KEY = "jr_guest_hide_rules_v13";
  function loadGuestHideRules() {
    try {
      const raw = JSON.parse(localStorage.getItem(GUEST_HIDE_RULES_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }
  function saveGuestHideRules(rules) {
    try { localStorage.setItem(GUEST_HIDE_RULES_KEY, JSON.stringify(rules || [])); } catch {}
  }
  let USER = null, JOBS = [], CVS = [], HIDE_RULES = [];
  let FILTERED_JOBS = [];
  let ACTIVE_CARD_IDX = 0;
  let CARD_CV_OVERRIDE = {};
  let HIDE_TARGET_JOB_ID = null;
  let LAST_MODAL_TRIGGER = null;
  window.setUiMode(UI_MODE, true);

  // Onboarding persistence
  document.querySelectorAll(".onb-chk").forEach((chk) => {
    const k = "jr_onb_" + chk.dataset.k;
    chk.checked = localStorage.getItem(k) === "1";
    chk.onchange = () => localStorage.setItem(k, chk.checked ? "1" : "0");
  });

  // Strict Origin-Verified Extension Messaging (Zero "*" wildcards)
  function postToExtension(payload) {
    if (window.location.origin && window.location.origin !== "null") {
      window.postMessage(payload, window.location.origin);
    }
  }

  // Chrome Extension Bridge v10.0.1 (Strict Origin Verified)
  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    if (ev.data?.type === "JOB_RADAR_EXT_READY") {
      const b = document.getElementById("extBadge");
      if (b) {
        b.textContent = `🟢 תוסף כרום מחובר (v${ev.data.version || "10.0.1"})`;
        b.className = "pill ok";
      }
    }
    if (ev.data?.type === "JOB_RADAR_SYNC_OK") {
      const st = document.getElementById("extSyncStatus");
      if (st) {
        st.style.display = "inline-flex";
        st.className = "pill ok";
        st.textContent = `✅ סונכרן v${ev.data.version || "10.0.1"} (${ev.data.qa_count || 0} שאלות)`;
      }
      toast("✅ הפרופיל, בנק השאלות והגדרות האנטי-בוט סונכרנו לתוסף הכרום!");
    }
    if (ev.data?.type === "JOB_RADAR_BATCH_STATUS") {
      const bar = document.getElementById("jobsBatchBar");
      const btn = document.getElementById("startBatchBtn");
      const status = ev.data.status || "";
      if (bar && btn) {
        if (status === "RUNNING") {
          btn.textContent = `🚀 סבב פעיל (${(ev.data.current_index || 0) + 1}/${ev.data.total || 0})`;
        } else if (status === "COMPLETED") {
          btn.textContent = "🚀 הפעל סבב הגשה מונחה (Batch)";
          toast("🎉 סבב ההגשות הושלם בהצלחה!");
        } else if (status === "CANCELLED") {
          btn.textContent = "🚀 הפעל סבב הגשה מונחה (Batch)";
        }
      }
    }
    if (ev.data?.type === "JOB_RADAR_BATCH_STARTED") {
      toast(ev.data.ok ? `🚀 סבב הגשות הופעל בתוסף (${ev.data.total} משרות)!` : `⚠️ ${ev.data.error || "לא ניתן להפעיל סבב"}`, ev.data.ok ? "ok" : "err");
    }
    if (ev.data?.type === "JOB_RADAR_APPLY_UPDATE") {
      toast(`✅ התקבל עדכון מהתוסף: הוגשה מועמדות ל-${ev.data.company || "משרה"}!`);
      if (typeof loadJobs === "function") loadJobs().catch(() => {});
    }
    if (ev.data?.type === "JOB_RADAR_JOB_CLIPPED") {
      toast(`📋 נשמרה משרה חדשה מהתוסף: ${ev.data.job?.title || ""}`);
      if (typeof loadJobs === "function") loadJobs().catch(() => {});
    }
  });
  setTimeout(() => postToExtension({ type: "JOB_RADAR_PING" }), 400);

  window.copyPrompt = (id) => {
    navigator.clipboard?.writeText(document.getElementById(id).textContent).catch(() => {});
    toast("📋 הפרומפט הועתק! הדבק ב-Gemini יחד עם קבצי קורות החיים שלך.");
  };

  window.copyText = (txt, label) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    toast(`📋 הועתק: ${label}`);
  };

  async function api(path, opts = {}) {
    const headers = opts.headers || {};
    if (TOKEN) headers["Authorization"] = "Bearer " + TOKEN;
    if (!(opts.body instanceof FormData) && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const r = await fetch(API_BASE.replace(/\/+$/, "") + path, { ...opts, headers, credentials: "include" });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== "/api/auth/login" && path !== "/api/auth/register") {
      TOKEN = "";
      localStorage.removeItem("jr_token");
    }
    if (!r.ok) throw new Error(data.error || "API error " + r.status);
    return data;
  }

  function detectTrackFromFilename(fname) {
    const low = fname.toLowerCase();
    let best = TRACKS[TRACKS.length - 1], bestScore = 0;
    for (const t of TRACKS) {
      let sc = 0;
      for (const w of [t.id, t.label, ...t.kw].join(" ").toLowerCase().split(/\s+/)) {
        if (w.length > 2 && low.includes(w)) sc++;
      }
      if (sc > bestScore) { bestScore = sc; best = t; }
    }
    return best;
  }

  // Theme-aware WCAG-AA score ring (uses CSS vars instead of light-hostile hardcoded hex)
  function scoreRingSvg(score) {
    const r = 21, circ = 2 * Math.PI * r;
    const offset = circ - (Math.max(0, Math.min(100, score)) / 100) * circ;
    const col = score >= TOP_MATCH_THRESHOLD ? "var(--green-text)" : (score >= 60 ? "var(--amber-text)" : "var(--red-text)");
    return `
      <div class="ring-wrap" role="img" aria-label="ציון התאמה ${score} אחוז" title="ציון התאמה ${score}%">
        <svg viewBox="0 0 52 52" aria-hidden="true">
          <circle cx="26" cy="26" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="5"></circle>
          <circle cx="26" cy="26" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="ring-val mono" style="color:${col}"><bdi dir="ltr">${score}%</bdi></div>
      </div>`;
  }

  function showAppChrome() {
    const appSec = document.getElementById("appSection");
    if (appSec) appSec.style.display = "block";
    const isGuest = GUEST_MODE;
    const gb = document.getElementById("guestBanner");
    const openAuth = document.getElementById("openAuthBtn");
    const profileBtn = document.getElementById("profileBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const topWrap = document.getElementById("heroTopWrap");
    const metricsQuad = document.getElementById("heroMetricsQuad");
    if (gb) gb.style.display = isGuest ? "flex" : "none";
    if (openAuth) openAuth.style.display = isGuest ? "inline-flex" : "none";
    if (profileBtn) profileBtn.style.display = "inline-flex";
    if (logoutBtn) logoutBtn.style.display = isGuest ? "none" : "inline-flex";
    const hideTop = isGuest || CV_DISABLED;
    if (topWrap) topWrap.style.display = hideTop ? "none" : "inline-flex";
    if (metricsQuad) metricsQuad.classList.toggle("no-top-match", hideTop);
  }

  // ===== v14.2 Dynamic Loading, SWR Cache & Scoring Memoization =====
  const SWR_JOBS_KEY = "jr_pub_jobs_swr_v14";
  const SWR_TTL_MS = 3 * 60 * 1000;
  let LAST_JOBS_FETCH_AT = 0;
  let IS_REFRESHING_JOBS = false;
  const JOBS_PAGE_SIZE = 24;
  let RENDERED_JOB_COUNT = 0;
  let LAST_RENDER_CTX = { distOrigin: "lod", hideMatchScore: true, isLoadingMoreBg: false };
  let __jobsLoadMoreObserver = null;
  let __scoredCacheRef = { jobs: null, cvs: null, cvDisabled: null, aiProf: null, result: null };
  let __profileTabsDirty = true;

  function renderJobSkeletons(count = 6) {
    const grid = document.getElementById("jobsGrid");
    if (!grid) return;
    const item = `<div class="job-skeleton-card" aria-hidden="true">
      <div class="skel-block skel-cover"></div>
      <div class="skel-pad">
        <div class="skel-block skel-title"></div>
        <div class="skel-block skel-sub"></div>
        <div class="skel-pills"><span class="skel-block skel-pill"></span><span class="skel-block skel-pill"></span></div>
        <div class="skel-block skel-line"></div>
        <div class="skel-block skel-line short"></div>
      </div>
    </div>`;
    grid.innerHTML = item.repeat(count);
  }

  function readSwrPublicJobs() {
    try {
      const raw = JSON.parse(localStorage.getItem(SWR_JOBS_KEY) || "null");
      if (raw && Array.isArray(raw.jobs) && raw.jobs.length && (Date.now() - Number(raw.ts || 0)) < SWR_TTL_MS) {
        return raw.jobs;
      }
    } catch {}
    return null;
  }

  function saveSwrPublicJobs(jobsList) {
    try {
      if (!Array.isArray(jobsList) || !jobsList.length) return;
      const newest = [...jobsList]
        .sort((a, b) => String(b.first_seen_at || b.published_date || b.updated_at || "").localeCompare(String(a.first_seen_at || a.published_date || a.updated_at || "")))
        .slice(0, 60);
      localStorage.setItem(SWR_JOBS_KEY, JSON.stringify({ ts: Date.now(), jobs: newest }));
    } catch {}
  }

  async function initGuestMode() {
    GUEST_MODE = true;
    USER = null;
    CVS = [];
    HIDE_RULES = loadGuestHideRules();
    showAppChrome();

    // 1. Instant Paint from localStorage SWR cache (<50ms) OR sleek shimmer skeletons
    const cached = readSwrPublicJobs();
    let paintedInstant = false;
    if (cached && cached.length) {
      JOBS = cached;
      LAST_RENDER_CTX.isLoadingMoreBg = true;
      populateFilterDropdowns();
      renderAll();
      paintedInstant = true;
    } else {
      renderJobSkeletons(6);
    }

    // 2. Two-stage progressive network load:
    //    Stage A (~45KB, Edge-cached 180s) paints first 30 live jobs ASAP on cold visit
    //    Stage B (full lean feed, Edge-cached 180s) fills the complete catalog in parallel
    const fastPromise = paintedInstant
      ? Promise.resolve(null)
      : fetch(`${DEFAULT_API_BASE}/api/jobs/public?limit=30&offset=0`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
    const fullPromise = fetch(`${DEFAULT_API_BASE}/api/jobs/public`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    let fullDone = false;
    fastPromise.then((fastData) => {
      if (fullDone || !fastData || !Array.isArray(fastData.jobs) || !fastData.jobs.length) return;
      JOBS = window.smartDeduplicateJobs ? window.smartDeduplicateJobs(fastData.jobs) : fastData.jobs;
      LAST_RENDER_CTX.isLoadingMoreBg = Boolean(fastData.has_more);
      populateFilterDropdowns();
      renderAll();
    });

    try {
      const fullData = await fullPromise;
      fullDone = true;
      LAST_RENDER_CTX.isLoadingMoreBg = false;
      const rawJobs = Array.isArray(fullData?.jobs) ? fullData.jobs : [];
      if (rawJobs.length) {
        JOBS = window.smartDeduplicateJobs ? window.smartDeduplicateJobs(rawJobs) : rawJobs;
        LAST_JOBS_FETCH_AT = Date.now();
        saveSwrPublicJobs(JOBS);
      } else if (!JOBS.length) {
        toast(isEn() ? "Unable to load live jobs right now." : "לא ניתן לטעון כרגע את המשרות החיות.", "err");
      }
    } catch {
      fullDone = true;
      LAST_RENDER_CTX.isLoadingMoreBg = false;
      if (!JOBS.length) {
        toast(isEn() ? "Unable to load live jobs right now." : "לא ניתן לטעון כרגע את המשרות החיות.", "err");
      }
    }
    populateFilterDropdowns();
    renderAll();
  }

  async function initApp() {
    GUEST_MODE = false;
    showAppChrome();
    if (!JOBS.length) renderJobSkeletons(6);
    const me = await api("/api/auth/me");
    USER = me.user;
    const pl = document.getElementById("profileBtnLabel");
    if (pl) pl.textContent = USER.name ? `${USER.name} · מרכז בקרה` : T("nav_profile");
    if (USER.profile?.ui_mood && window.MOOD_CATALOG?.[USER.profile.ui_mood]) {
      applyMood(USER.profile.ui_mood, false);
    }
    if (typeof USER.profile?.top_match_threshold === "number") {
      const cloudTm = Math.max(50, Math.min(95, Math.round(USER.profile.top_match_threshold)));
      TOP_MATCH_THRESHOLD = cloudTm;
      try { localStorage.setItem("jr_top_match_threshold_v14", String(cloudTm)); } catch {}
    }
    if (Array.isArray(USER.profile?.saved_search_slots)) {
      SAVED_SEARCH_SLOTS = normalizeSavedSlots(USER.profile.saved_search_slots);
      try { localStorage.setItem("jr_saved_search_slots_v148", JSON.stringify(SAVED_SEARCH_SLOTS)); } catch {}
    } else if (SAVED_SEARCH_SLOTS.some(Boolean)) {
      syncUserSearchPrefsToCloud(true);
    }
    updateTopMatchUI();
    renderSavedSlotsUI();
    fillProfileForm(USER.profile || {});
    updateAiStatusBadge();
    await Promise.all([loadCvs(), loadJobs()]);
  }

  function updateAiStatusBadge() {
    const st = document.getElementById("aiProfileStatus");
    const ap = USER?.ai_profile;
    if (ap && (ap.core_skills?.length || ap.domain_weights)) {
      st.textContent = `🟢 פרופיל AI פעיל (${ap.mode || "custom"} • ${(ap.core_skills || []).length} מיומנויות ליבה • ${(ap.positive_keywords || []).length} מילות מפתח)`;
      st.className = "pill ok";
      document.getElementById("aiJsonInput").value = JSON.stringify(ap, null, 2);
    }
  }

  function fillProfileForm(p) {
    let cached = {};
    try { cached = JSON.parse(localStorage.getItem("jr_v10_profile_cache") || "{}") || {}; } catch {}
    const src = (p && Object.keys(p).length) ? p : cached;
    document.getElementById("pName").value = src.full_name || USER?.name || "";
    document.getElementById("pEmail").value = src.email || USER?.email || "";
    document.getElementById("pPhone").value = src.phone || "";
    document.getElementById("pCity").value = src.city || "Lod, Israel";
    document.getElementById("pLinkedin").value = src.linkedin || "";
    document.getElementById("pGithub").value = src.github || "";
    document.getElementById("pPortfolio").value = src.portfolio || "";
    document.getElementById("pUni").value = src.university || "The Open University of Israel";
    document.getElementById("pIntro").value = src.intro_template || USER?.ai_profile?.intro_template || "Hi {company} team, I am a Computer Science student applying for the {title} role.";
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null && v !== "") el.value = String(v); };
    setVal("pDegree", src.degree);
    setVal("pGpa", src.gpa);
    setVal("pSemestersLeft", src.semesters_left);
    setVal("pGraduationYear", src.graduation_year);
    setVal("pWorkAuth", src.work_auth);
    setVal("pNoticePeriod", src.notice_period);
    setVal("pSalaryExpect", src.salary_expect);
    setVal("pAvailability", src.availability);
    const reloc = document.getElementById("pRelocation");
    if (reloc && src.relocation_hybrid !== undefined) reloc.checked = Boolean(src.relocation_hybrid);
    if (src.copilot_settings && typeof src.copilot_settings === "object") {
      const cs = src.copilot_settings;
      if (cs.automationDial) {
        const rad = document.querySelector(`input[name="automationDial"][value="${cs.automationDial}"]`);
        if (rad) rad.checked = true;
      }
      setVal("alertMinScore", cs.alertMinScore);
      setVal("alertPollInterval", cs.pollIntervalMin);
      setVal("alertQuietStart", cs.quietStart);
      setVal("alertQuietEnd", cs.quietEnd);
      setVal("mode3DailyCap", cs.mode3DailyCap);
      const ado = document.getElementById("alertDirectOnly");
      if (ado && cs.alertDirectOnly !== undefined) ado.checked = Boolean(cs.alertDirectOnly);
    }
    if (Array.isArray(src.qa_bank) && src.qa_bank.length && typeof window.__setV10QaBank === "function") {
      window.__setV10QaBank(src.qa_bank);
    }
  }

  function populateFilterDropdowns() {
    const doms = [...new Set(JOBS.map((j) => j.domain).filter(Boolean))].sort();
    const fd = document.getElementById("fDomain");
    if (fd) {
      const prevD = fd.value;
      fd.innerHTML = `<option value="">${esc(T("opt_all_domains"))} (${doms.length})</option>` + doms.map((d) => `<option value="${esc(d)}" ${d === prevD ? "selected" : ""}>${esc(D(d))}</option>`).join("");
    }
    const srcs = [...new Set(JOBS.flatMap((j) => j.sources || []))].sort();
    const fs = document.getElementById("fSource");
    if (fs) fs.innerHTML = `<option value="">${isEn() ? "All Sources" : "כל המקורות"} (${srcs.length})</option>` + srcs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
    const compCounts = new Map();
    for (const j of JOBS) {
      if (j.hidden || !j.company) continue;
      compCounts.set(j.company, (compCounts.get(j.company) || 0) + 1);
    }
    const comps = [...compCounts.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const fc = document.getElementById("fCompany");
    if (fc) {
      const prevComp = fc.value;
      fc.innerHTML = `<option value="">🏢 ${isEn() ? "All Companies" : "כל החברות"} (${comps.length})</option>` + comps.map(([c, n]) => `<option value="${esc(c)}" ${c === prevComp ? "selected" : ""}>${esc(c)} (${n})</option>`).join("");
    }
    const cvTracks = [...new Set(CVS.map((c) => c.track_label).filter(Boolean))].sort();
    const ctf = document.getElementById("cvTrackFilter");
    if (ctf) {
      const prev = ctf.value;
      ctf.innerHTML = `<option value="">${isEn() ? "All Roles" : "כל התפקידים"} (${cvTracks.length})</option>` + cvTracks.map((t) => `<option value="${esc(t)}" ${t === prev ? "selected" : ""}>${esc(D(t))}</option>`).join("");
    }
    if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
  }

  async function loadCvs() {
    if (!GUEST_MODE) {
      const res = await api("/api/cvs");
      CVS = res.cvs || [];
    }
    populateFilterDropdowns();
    document.getElementById("cvsCountTab").textContent = CVS.length;
    renderCvs();
  }

  async function loadJobs(opts = {}) {
    if (IS_REFRESHING_JOBS) return { added: 0 };
    IS_REFRESHING_JOBS = true;
    const prevIds = new Set(JOBS.map((j) => j.id));
    const btn = document.getElementById("refreshJobsBtn");
    if (btn && opts.manual) { btn.disabled = true; btn.textContent = "⏳ מרענן..."; }
    try {
      let rawJobs = [];
      if (!GUEST_MODE) {
        const res = await api("/api/jobs", { cache: "no-store" });
        rawJobs = res.jobs || [];
        HIDE_RULES = res.hide_rules || [];
      } else {
        const r = await fetch(`${DEFAULT_API_BASE}/api/jobs/public`, { cache: "no-store" });
        if (r.ok) {
          const data = await r.json().catch(() => ({}));
          rawJobs = Array.isArray(data.jobs) ? data.jobs : [];
        }
      }
      if (rawJobs.length || !JOBS.length) {
        const nextJobs = window.smartDeduplicateJobs ? window.smartDeduplicateJobs(rawJobs) : rawJobs;
        const added = prevIds.size ? nextJobs.filter((j) => !prevIds.has(j.id)).length : 0;
        JOBS = nextJobs;
        LAST_JOBS_FETCH_AT = Date.now();
        if (GUEST_MODE && JOBS.length) saveSwrPublicJobs(JOBS);
        populateFilterDropdowns();
        renderAll();
        const nowTime = new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
        if (btn) btn.title = isEn() ? `Last updated ${nowTime} — click to refresh` : `עודכן לאחרונה ב-${nowTime} — לחץ לרענון`;
        if (added > 0 && !opts.silent) {
          toast(isEn() ? `🆕 ${added} new jobs added!` : `🆕 התווספו ${added} משרות חדשות ללוח!`);
        } else if (opts.manual) {
          toast(isEn() ? `✅ Board is up to date (${JOBS.length} jobs)` : `✅ הלוח מעודכן (${JOBS.length} משרות חיות)`);
        }
        return { added };
      }
      return { added: 0 };
    } catch (e) {
      if (opts.manual) toast(isEn() ? "Refresh failed, try again" : "שגיאה ברענון — נסה שוב", "err");
      return { added: 0 };
    } finally {
      IS_REFRESHING_JOBS = false;
      if (btn) { btn.disabled = false; btn.textContent = isEn() ? "🔄 Refresh" : "🔄 רענן"; }
    }
  }

  document.getElementById("refreshJobsBtn")?.addEventListener("click", () => {
    loadJobs({ manual: true });
  });

  // Live Auto-Refresh: keep Website in sync with Extension & 15-min Cron (every 5 min while open + on tab return after >3 min)
  setInterval(() => {
    if (document.visibilityState === "visible" && LAST_JOBS_FETCH_AT > 0 && (Date.now() - LAST_JOBS_FETCH_AT) >= 4.5 * 60 * 1000) {
      loadJobs({ silent: false }).catch(() => {});
    }
  }, 5 * 60 * 1000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && LAST_JOBS_FETCH_AT > 0 && (Date.now() - LAST_JOBS_FETCH_AT) >= 3 * 60 * 1000) {
      loadJobs({ silent: false }).catch(() => {});
    }
  });

  function normDomWeight(v) {
    if (typeof v !== "number" || Number.isNaN(v)) return 0;
    return v > 0 && v <= 1.01 ? Math.round(v * 100) : Math.round(Math.max(0, Math.min(100, v)));
  }

  function renderCandidateInsights() {
    const box = document.getElementById("candidateInsightsBox");
    if (!box) return;
    if (GUEST_MODE) { box.style.display = "none"; return; }
    box.style.display = "block";
    const ap = USER?.ai_profile || {};
    const hasAi = Boolean(ap.candidate_summary_he || (ap.core_skills && ap.core_skills.length) || (ap.domain_weights && Object.keys(ap.domain_weights).length));
    const doneCnt = CVS.filter((c) => c.analysis_status === "DONE" || c.analysis_status === "SYNCED").length;
    const pendCnt = CVS.filter((c) => c.analysis_status === "PENDING").length;

    const queueBadge = CVS.length
      ? `<span class="tag ${pendCnt > 0 ? "hot" : "kw"}">${isEn() ? `${doneCnt} analyzed • ${pendCnt} queued` : `${doneCnt} נותחו • ${pendCnt} ממתינים ל-AI`}</span>`
      : "";

    if (!hasAi) {
      box.innerHTML = `
        <div class="cand-head">
          <div>
            <h3>${esc(T("cand_profile_title"))}</h3>
            <p>${esc(T("cand_empty_note"))}</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${queueBadge}</div>
        </div>`;
      return;
    }

    const topDomains = Object.entries(ap.domain_weights || {})
      .map(([k, v]) => [k, normDomWeight(v)])
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const strengths = Array.isArray(ap.strengths_he) && ap.strengths_he.length
      ? ap.strengths_he.slice(0, 5)
      : (ap.core_skills || []).slice(0, 6);
    const gaps = Array.isArray(ap.weaknesses_or_gaps_he) && ap.weaknesses_or_gaps_he.length
      ? ap.weaknesses_or_gaps_he.slice(0, 5)
      : (ap.missing_skills_or_dealbreakers || []).slice(0, 5);
    const watchout = Array.isArray(ap.watchout_roles_he) ? ap.watchout_roles_he.slice(0, 4) : [];

    box.innerHTML = `
      <div class="cand-head">
        <div style="flex:1;min-width:240px">
          <h3>${esc(T("cand_profile_title"))}</h3>
          <p>${esc(ap.candidate_summary_he || T("cand_profile_sub"))}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${queueBadge}
          <button type="button" id="reanalyzeCvsBtn" class="btn sec sm">${esc(T("cand_reanalyze_btn"))}</button>
        </div>
      </div>
      <div class="cand-insights-grid">
        <div class="cand-col">
          <div class="cand-col-title">${esc(T("cand_strengths_title"))}</div>
          <div class="tags">${strengths.map((s) => `<span class="tag kw"><bdi dir="auto">${esc(s)}</bdi></span>`).join("")}</div>
          ${watchout.length ? `<div class="cand-col-title" style="margin-top:10px">${esc(T("cand_watchout_title"))}</div><div class="tags">${watchout.map((w) => `<span class="tag gap"><bdi dir="auto">${esc(w)}</bdi></span>`).join("")}</div>` : ""}
        </div>
        <div class="cand-col">
          <div class="cand-col-title">${esc(T("cand_gaps_title"))}</div>
          <div class="tags">${gaps.map((g) => `<span class="tag gap"><bdi dir="auto">${esc(g)}</bdi></span>`).join("")}</div>
        </div>
        <div class="cand-col">
          <div class="cand-col-title">${esc(T("cand_tracks_title"))}</div>
          <div class="cand-domain-bars">
            ${topDomains.map(([dom, pct]) => `
              <div class="cand-bar-row">
                <span class="cand-bar-lbl">${esc(D(dom))}</span>
                <div class="cand-bar-track"><i style="width:${pct}%"></i></div>
                <b class="mono">${pct}%</b>
              </div>`).join("")}
          </div>
        </div>
      </div>`;

    document.getElementById("reanalyzeCvsBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("reanalyzeCvsBtn");
      if (btn) btn.disabled = true;
      try {
        const res = await api("/api/cvs/reanalyze", { method: "POST", body: "{}" });
        toast(res.message_he || "✅ נשלח לניתוח מועמד מלא!");
        await loadCvs();
      } catch (e) {
        toast(e.message, "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  function renderAll() {
    const ct = document.getElementById("cvsCountTab");
    if (ct) ct.textContent = CVS.length;
    __scoredCacheRef.result = null; // Invalidate score memo on data refresh
    renderJobs();
    if (ACTIVE_DETAIL_JOB_ID) {
      const dj = JOBS.find((x) => x.id === ACTIVE_DETAIL_JOB_ID || x.canonical_key === ACTIVE_DETAIL_JOB_ID);
      if (dj) renderJobDetailSimilar(dj);
    }
    const profileActive = document.getElementById("view-profile")?.classList.contains("active");
    if (profileActive) {
      __profileTabsDirty = false;
      renderCandidateInsights();
      renderCvs();
      renderCrmViews();
      renderAnalytics();
      if (typeof renderControlCenterHidden === "function") renderControlCenterHidden();
      if (typeof updateControlCenterKpis === "function") updateControlCenterKpis();
    } else {
      __profileTabsDirty = true;
    }
  }

  function getScoredJobs() {
    const aiProf = CV_DISABLED ? null : (USER?.ai_profile || null);
    const activeCvs = CV_DISABLED ? [] : CVS;
    if (
      __scoredCacheRef.result &&
      __scoredCacheRef.jobs === JOBS &&
      __scoredCacheRef.cvs === activeCvs &&
      __scoredCacheRef.cvDisabled === CV_DISABLED &&
      __scoredCacheRef.aiProf === aiProf &&
      __scoredCacheRef.result.length === JOBS.length
    ) {
      // Refresh mutable stage/starred/hidden flags in O(n) without re-running NLP scoring!
      const cached = __scoredCacheRef.result;
      for (let i = 0; i < JOBS.length; i++) {
        const j = JOBS[i], c = cached[i];
        c.stage = j.stage; c.applied = j.applied; c.starred = j.starred; c.hidden = j.hidden;
        c.hide_reason = j.hide_reason; c.notes = j.notes; c.follow_up_due_at = j.follow_up_due_at;
      }
      return cached;
    }
    const res = JOBS.map((j) => ({
      ...j,
      _m: scoreJob(j, aiProf, activeCvs),
      _tax: window.classifyJobTaxonomy ? window.classifyJobTaxonomy(j) : null
    }));
    __scoredCacheRef = { jobs: JOBS, cvs: activeCvs, cvDisabled: CV_DISABLED, aiProf, result: res };
    return res;
  }

  function renderActiveRulesBar() {
    const bar = document.getElementById("activeRulesBar");
    if (!HIDE_RULES.length) { bar.style.display = "none"; return; }
    bar.style.display = "block";
    bar.innerHTML = `<div class="tags" style="align-items:center"><span style="font-size:12px;color:var(--muted);font-weight:700">🚫 חוקי סינון שליליים פעילים:</span>` +
      HIDE_RULES.map((r) => `<span class="tag gap">${esc(r.rule_type)}: <bdi dir="ltr">${esc(r.value)}</bdi> <button style="background:none;border:none;color:inherit;cursor:pointer;font-weight:800" aria-label="הסר חוק סינון" onclick="deleteHideRule('${esc(r.id)}')">✕</button></span>`).join("") + `</div>`;
  }

  // QA Bug #1 Fix: Deleting a company/agency hide rule also restores jobs hidden by that rule
  window.deleteHideRule = async (id) => {
    const removed = HIDE_RULES.find((r) => r.id === id);
    if (!GUEST_MODE) {
      await api(`/api/hide-rules/${id}`, { method: "DELETE" }).catch(() => {});
    }
    HIDE_RULES = HIDE_RULES.filter((r) => r.id !== id);
    if (GUEST_MODE) saveGuestHideRules(HIDE_RULES);
    if (removed) {
      const valLow = (removed.value || "").toLowerCase();
      for (const j of JOBS) {
        if (!j.hidden) continue;
        const matchFp = removed.rule_type === "job_fingerprint" && matchesJobFingerprint(j, removed.value);
        const matchCompany = removed.rule_type === "company" && (j.company || "").toLowerCase().includes(valLow);
        const matchAgency = removed.rule_type === "agency" && analyzeJobQuality(j).isAgency;
        if (matchFp || matchCompany || matchAgency) {
          j.hidden = false;
          j.hide_reason = "";
          if (!GUEST_MODE) await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: false, hide_reason: "" }) }).catch(() => {});
        }
      }
    }
    toast("↩️ המודעה / חוק הסינון שוחזר ללוח המשרות");
    renderAll();
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
  };

  function resetFilterControlsState(skipUiSync = false) {
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = v; };
    setVal("fSearch", "");
    setVal("fSort", "first_seen_desc");
    setVal("fMinScore", "0");
    setVal("fDomain", "");
    setVal("fLevel", "");
    setVal("fStage", "todo");
    setVal("fLocation", "");
    setVal("fWorkMode", "");
    setVal("fSource", "");
    setVal("fCompany", "");
    setVal("fRadiusKm", "0");
    setVal("fScope", "");
    setVal("fMaxAge", "0");
    setVal("fLang", "");
    setVal("fAddedFrom", "");
    setVal("fAddedTo", "");
    setChk("tDirectOnly", false);
    setChk("tHideAgency", false);
    setChk("tHideGhosts", false);
    setChk("tGlobalIl", false);
    setChk("tSearchFullText", true);
    setChk("tNoGpaGate", false);
    setChk("locIncludeRemote", true);
    SIMPLE_TRACK_GROUP = "";
    SELECTED_COMPANIES.clear();
    SELECTED_SUBCATS.clear();
    SELECTED_LEVELS.clear();
    SELECTED_WORK_MODES.clear();
    SELECTED_REGIONS.clear();
    FIRST_SEEN_DAYS = 0;
    ADDED_FROM = "";
    ADDED_TO = "";
    LOC_INCLUDE_REMOTE = true;
    ACTIVE_PRESET_ID = "";
    TOP_MATCH_ACTIVE = false;
    PREV_SORT_BEFORE_TOP_MATCH = "";
    ACTIVE_SAVED_SLOT_IDX = -1;
    if (!skipUiSync) {
      document.querySelectorAll("#simpleTrackChips .track-chip").forEach((c) => c.classList.toggle("active", (c.dataset.trackGroup || "") === ""));
      updateCompanyTriggerUI();
      if (typeof syncMultiPillUI === "function") syncMultiPillUI();
      if (typeof updateLocTriggerUI === "function") updateLocTriggerUI();
      if (typeof renderSearchPresetsUI === "function") renderSearchPresetsUI();
      if (typeof updateTopMatchUI === "function") updateTopMatchUI();
      if (typeof renderSavedSlotsUI === "function") renderSavedSlotsUI();
      if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
    }
  }

  window.resetAllFilters = () => {
    resetFilterControlsState(false);
    renderJobs();
  };
  document.getElementById("resetFiltersBtn").onclick = window.resetAllFilters;
  const resetSimpleBtn = document.getElementById("resetFiltersSimpleBtn");
  if (resetSimpleBtn) resetSimpleBtn.onclick = window.resetAllFilters;

  function renderStagePills(scored) {
    const cur = document.getElementById("fStage").value;
    const visible = scored.filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES));
    const hiddenCnt = scored.length - visible.length;
    const pills = [
      { id: "todo", label: "חדשות + שמורות", cnt: visible.filter((j) => ["new", "saved"].includes(j.stage || (j.applied ? "applied" : "new"))).length },
      { id: "all", label: "הכול", cnt: visible.length },
      { id: "saved", label: "שמורות", cnt: visible.filter((j) => j.stage === "saved").length },
      { id: "applied", label: "הגשתי / בתהליך", cnt: visible.filter((j) => ["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(j.stage || (j.applied ? "applied" : "new"))).length },
      { id: "starred", label: "מועדפים ★", cnt: visible.filter((j) => j.starred).length },
      { id: "hidden", label: "מוסתרות 🙈", cnt: hiddenCnt },
    ];
    document.getElementById("stagePills").innerHTML = pills.map((p) =>
      `<button class="stage-pill ${cur === p.id ? "active" : ""}" onclick="document.getElementById('fStage').value='${p.id}';document.getElementById('fStage').dispatchEvent(new Event('change'))">${esc(p.label)} (${p.cnt})</button>`
    ).join("");
  }

  function renderJobs() {
    renderActiveRulesBar();
    const q = document.getElementById("fSearch").value.trim().toLowerCase();
    const sortBy = document.getElementById("fSort").value;
    const minScore = parseInt(document.getElementById("fMinScore").value || "0", 10);
    const effectiveMinScore = Math.max(minScore, TOP_MATCH_ACTIVE ? TOP_MATCH_THRESHOLD : 0);
    const dom = document.getElementById("fDomain").value;
    const lvl = document.getElementById("fLevel").value;
    const stageF = document.getElementById("fStage").value;
    const locFilter = (document.getElementById("fLocation")?.value || "").toLowerCase();
    const radiusCity = document.getElementById("fRadiusCity")?.value || "lod";
    const radiusKm = parseInt(document.getElementById("fRadiusKm")?.value || "0", 10);
    const scopeFilter = document.getElementById("fScope")?.value || "";
    const workModeFilter = (document.getElementById("fWorkMode")?.value || "").toLowerCase();
    const src = document.getElementById("fSource").value;
    const compFilter = document.getElementById("fCompany")?.value || "";
    const maxAgeDays = parseInt(document.getElementById("fMaxAge")?.value || "0", 10);
    const langFilter = document.getElementById("fLang")?.value || "";
    const directOnly = document.getElementById("tDirectOnly").checked;
    const hideAgency = document.getElementById("tHideAgency").checked;
    const globalIlOnly = Boolean(document.getElementById("tGlobalIl")?.checked);
    const hideGhosts = document.getElementById("tHideGhosts").checked;
    const searchFullText = document.getElementById("tSearchFullText") ? document.getElementById("tSearchFullText").checked : true;
    const noGpaGate = document.getElementById("tNoGpaGate")?.checked || false;

    const hasCustomFilter = Boolean(q || SIMPLE_TRACK_GROUP || SELECTED_COMPANIES.size > 0 || SELECTED_SUBCATS.size > 0 || FIRST_SEEN_DAYS > 0 || ADDED_FROM || ADDED_TO || sortBy !== "first_seen_desc" || effectiveMinScore > 0 || TOP_MATCH_ACTIVE || ACTIVE_SAVED_SLOT_IDX >= 0 || dom || lvl || locFilter || radiusKm > 0 || scopeFilter || workModeFilter || stageF !== "todo" || src || compFilter || maxAgeDays > 0 || langFilter || directOnly || hideAgency || hideGhosts || !searchFullText || noGpaGate);
    const heroTotalBtn = document.getElementById("heroTotalWrap");
    if (heroTotalBtn) {
      const isShowingAllOpen = !hasCustomFilter && !TOP_MATCH_ACTIVE && ACTIVE_SAVED_SLOT_IDX < 0 && !ACTIVE_PRESET_ID;
      heroTotalBtn.classList.toggle("active", isShowingAllOpen);
    }
    document.getElementById("resetFiltersBtn").style.display = hasCustomFilter ? "inline-flex" : "none";
    const rsb = document.getElementById("resetFiltersSimpleBtn");
    if (rsb) rsb.style.display = (q || SIMPLE_TRACK_GROUP || SELECTED_COMPANIES.size > 0 || SELECTED_SUBCATS.size > 0 || FIRST_SEEN_DAYS > 0 || dom || radiusKm > 0 || workModeFilter) ? "inline-flex" : "none";

    const scored = getScoredJobs();
    renderSubCategoryBar(scored);
    renderStagePills(scored);
    updatePrimaryFilterTilesUI();

    const analytics = computeFunnelAnalytics(scored, CVS);
    const activeCount = scored.filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES)).length;
    const fdEl = document.getElementById("v98FreshDate");
    const dsEl = document.getElementById("v98DynamicSources");
    if (fdEl) { const _d = new Date(); fdEl.textContent = `עודכן לאחרונה: ${String(_d.getDate()).padStart(2,"0")}/${String(_d.getMonth()+1).padStart(2,"0")}/${_d.getFullYear()}`; }
    if (dsEl) { const _ss = new Set(); JOBS.forEach(j => (j.sources || []).forEach(s => _ss.add(s))); dsEl.textContent = `${_ss.size} מקורות פעילים • ${activeCount} משרות ייחודיות (אחרי ניקוי כפילויות 3-שכבתי)`; }

    const jobsTabEl = document.getElementById("jobsCountTab");
    if (jobsTabEl) jobsTabEl.textContent = activeCount;
    const crmTabEl = document.getElementById("crmCountTab");
    if (crmTabEl) crmTabEl.textContent = analytics.funnel.saved + analytics.funnel.applied;
    const overdueDot = document.getElementById("crmOverdueDot");
    if (overdueDot) {
      overdueDot.textContent = analytics.overdueFollowUps.length;
      overdueDot.classList.toggle("show", analytics.overdueFollowUps.length > 0);
    }

    const topMatchCount = scored.filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES) && j._m.score >= TOP_MATCH_THRESHOLD).length;
    document.getElementById("stTotal").textContent = activeCount;
    document.getElementById("stTopMatch").textContent = topMatchCount;
    document.getElementById("stDirectAts").textContent = scored.filter((j) => !j.hidden && j._m.quality.isDirectAts).length;
    document.getElementById("stFollowUps").textContent = analytics.overdueFollowUps.length;
    document.getElementById("stApplied").textContent = analytics.funnel.applied;
    const hTot = document.getElementById("heroTotalCnt");
    const hTop = document.getElementById("heroTopCnt");
    if (hTot) hTot.textContent = activeCount;
    if (hTop) hTop.textContent = topMatchCount;
    if (typeof updateTopMatchUI === "function") updateTopMatchUI(topMatchCount);

    let filtered = scored.filter((j) => {
      const ruleHit = matchesHideRules(j, HIDE_RULES);
      const isHidden = Boolean(j.hidden || ruleHit);
      if (stageF === "hidden") return isHidden;
      if (isHidden) return false;

      if (j._m.score < effectiveMinScore) return false;
      if (q) {
        const compTokens = getCompanySearchTokens(j.company);
        const searchHay = searchFullText
          ? `${j.title} ${j.company} ${compTokens} ${j.location} ${j.domain} ${j.required_skills || ""} ${j.nice_to_have_skills || ""} ${j.summary_he || ""} ${j.role_overview || ""} ${j.requirements_must || ""} ${j.requirements_nice || ""}`
          : `${j.title} ${j.company} ${compTokens} ${j.location} ${j.domain} ${j.required_skills || ""} ${j.nice_to_have_skills || ""}`;
        const qNorm = q.replace(/['"״׳]/g, "");
        const hitDirect = searchHay.toLowerCase().replace(/['"״׳]/g, "").includes(qNorm);
        if (!hitDirect && !matchesCompanySearch(j.company, q)) return false;
      }
      if (SELECTED_COMPANIES.size > 0 && !SELECTED_COMPANIES.has(j.company)) return false;
      if (compFilter && j.company !== compFilter) return false;
      if (maxAgeDays > 0) {
        const refDate = j.published_date || j.first_seen_at || j.created_at || j.updated_at;
        const ageD = refDate ? Math.max(0, Math.floor((Date.now() - Date.parse(refDate)) / 86400000)) : 999;
        if (!Number.isNaN(ageD) && ageD > maxAgeDays) return false;
      }
      if (FIRST_SEEN_DAYS > 0 || ADDED_FROM || ADDED_TO) {
        const fsRaw = j.first_seen_at || j.created_at || j.published_date || j.updated_at || "";
        const fsTs = Date.parse(fsRaw);
        const fsIsoDay = !Number.isNaN(fsTs) ? new Date(fsTs).toISOString().slice(0, 10) : String(fsRaw).slice(0, 10);
        if (FIRST_SEEN_DAYS > 0) {
          const ageFs = !Number.isNaN(fsTs) ? Math.max(0, (Date.now() - fsTs) / 86400000) : 999;
          if (ageFs > FIRST_SEEN_DAYS) return false;
        }
        if (ADDED_FROM && fsIsoDay && fsIsoDay < ADDED_FROM) return false;
        if (ADDED_TO && fsIsoDay && fsIsoDay > ADDED_TO) return false;
      }
      if (langFilter) {
        const isHeTitle = /[֐-׿]/.test(j.title || "");
        if (langFilter === "he" && !isHeTitle) return false;
        if (langFilter === "en" && isHeTitle) return false;
      }
      if (globalIlOnly && !isGlobalIsraelJob(j)) return false;
      if (noGpaGate && /\[gpa|\bgpa\s*\d|ממוצע\s*\d{2}|סמסטר/i.test(`${j.summary_he || ""} ${j.title || ""}`)) return false;
      if (SIMPLE_TRACK_GROUP && !matchesSimpleTrackGroup(j, SIMPLE_TRACK_GROUP)) return false;
      if (SELECTED_SUBCATS.size > 0) {
        const tx = j._tax || (window.classifyJobTaxonomy ? window.classifyJobTaxonomy(j) : null);
        if (!tx || !tx.allSubIds.some((sid) => SELECTED_SUBCATS.has(sid))) return false;
      }
      if (dom && j.domain !== dom) return false;
      if (SELECTED_LEVELS.size > 0) {
        const metaHay = `${j.level || ""} ${j.title || ""} ${j.scope || ""}`.toLowerCase();
        const yrs = Number(j.min_years_exp ?? 0);
        const isInternRole = j.level === "Intern" || /\b(intern|internship)\b|מתמחה|התמחות/.test(`${j.level || ""} ${j.title || ""}`.toLowerCase());
        const isStudentRole = !isInternRole && (j.level === "Student" || /\bstudent\b|סטודנט/.test(metaHay));
        const matchAny = [...SELECTED_LEVELS].some((lk) => {
          if (lk === "student") return isStudentRole;
          if (lk === "intern") return isInternRole;
          if (lk === "entry") return !isStudentRole && !isInternRole && yrs === 0;
          if (lk === "junior01") return !isStudentRole && !isInternRole && yrs === 1;
          if (lk === "junior12") return !isStudentRole && !isInternRole && yrs >= 2;
          return true;
        });
        if (!matchAny) return false;
      } else if (lvl && !(j.level || "").includes(lvl)) return false;
      if (src && !(j.sources || []).includes(src)) return false;
      if (SELECTED_WORK_MODES.size > 0) {
        const wm = `${j.work_mode || ""} ${j.location || ""}`.toLowerCase();
        const okWm = [...SELECTED_WORK_MODES].some((w) =>
          (w === "remote" && /remote|מרחוק|מהבית/.test(wm)) ||
          (w === "hybrid" && /hybrid|היברידי/.test(wm)) ||
          (w === "onsite" && (/on[- ]?site|משרד/.test(wm) || !/remote|hybrid|מרחוק|היברידי/.test(wm)))
        );
        if (!okWm) return false;
      } else if (workModeFilter) {
        const wm = (j.work_mode || "").toLowerCase();
        if (!wm.includes(workModeFilter)) return false;
      }
      const LOC_MAP = {
        center: ["tel aviv", "תל אביב", "ramat gan", "רמת גן", "givatayim", "גבעתיים", "petah tikva", "פתח תקווה", "bnei brak", "holon", "bat yam", "center", "מרכז", "givat shmuel"],
        shfela: ["lod", getUserCity(), "rehovot", "רחובות", "rishon", "ראשון", "nes ziona", "נס ציונה", "airport city", "איירפורט סיטי", "modiin", "מודיעין", "yavne", "יבנה", "ramla", "רמלה", "shfela", "שפלה", "shoham", "שוהם"],
        sharon: ["herzliya", "הרצליה", "raanana", "ra'anana", "רעננה", "kfar saba", "כפר סבא", "netanya", "נתניה", "hod hasharon", "הוד השרון", "ramat hasharon", "sharon", "שרון"],
        jerusalem: ["jerusalem", "ירושלים", "beit shemesh", "mevaseret"],
        north: ["haifa", "חיפה", "yokneam", "יקנעם", "karmiel", "כרמיאל", "caesarea", "קיסריה", "north", "צפון", "migdal haemek", "nesher", "akko", "nahariya", "tiberias", "afula"],
        south: ["beer sheva", "be'er sheva", "באר שבע", "ashdod", "אשדוד", "ashkelon", "אשקלון", "kiryat gat", "south", "דרום", "eilat"],
        remote: ["remote", "מרחוק", "מהבית"]
      };
      if (SELECTED_REGIONS.size > 0) {
        const locTxt = `${j.location || ""} ${j.work_mode || ""}`.toLowerCase();
        if (![...SELECTED_REGIONS].some((rk) => (LOC_MAP[rk] || [rk]).some((k) => locTxt.includes(k)))) return false;
      } else if (locFilter) {
        const locTxt = `${j.location || ""} ${j.work_mode || ""}`.toLowerCase();
        const keys = LOC_MAP[locFilter] || [locFilter];
        if (!keys.some((k) => locTxt.includes(k))) return false;
      }
      const distOrigin = USER_COORDS || radiusCity;
      if (radiusKm > 0) {
        const isRem = /remote|מרחוק|מהבית/i.test(`${j.location || ""} ${j.work_mode || ""}`);
        if (isRem && LOC_INCLUDE_REMOTE) {
          // keep remote jobs when toggle is enabled
        } else {
          const dKm = computeDistanceKm(distOrigin, j.location);
          if (dKm === null || dKm > radiusKm) return false;
        }
      }
      if (scopeFilter) {
        const sc = detectJobScope(j);
        if (sc.id !== scopeFilter) return false;
      }
      if (directOnly && !j._m.quality.isDirectAts) return false;
      if (hideAgency && j._m.quality.isAgency) return false;
      if (hideGhosts && (j._m.quality.isGhostStale || j._m.quality.isEvergreen || j._m.quality.isSeniorityTrap)) return false;

      const st = j.stage || (j.applied ? "applied" : "new");
      if (stageF === "todo" && !["new", "saved"].includes(st)) return false;
      if (stageF === "saved" && st !== "saved") return false;
      if (stageF === "applied" && !["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(st)) return false;
      if (stageF === "starred" && !j.starred) return false;
      return true;
    });

    const activeBadgeCnt = (dom ? 1 : 0) + (effectiveMinScore > 0 ? 1 : 0) + (maxAgeDays > 0 ? 1 : 0) + (FIRST_SEEN_DAYS > 0 ? 1 : 0) + (ADDED_FROM || ADDED_TO ? 1 : 0) + SELECTED_COMPANIES.size + SELECTED_SUBCATS.size + (langFilter ? 1 : 0) + (scopeFilter ? 1 : 0) + (src ? 1 : 0) + (compFilter ? 1 : 0) + SELECTED_LEVELS.size + SELECTED_WORK_MODES.size + SELECTED_REGIONS.size + (directOnly ? 1 : 0) + (hideAgency ? 1 : 0) + (hideGhosts ? 1 : 0) + (noGpaGate ? 1 : 0) + (globalIlOnly ? 1 : 0);
    const fcb = document.getElementById("activeFilterCountBadge");
    if (fcb) { fcb.textContent = String(activeBadgeCnt); fcb.style.display = activeBadgeCnt > 0 ? "inline-flex" : "none"; }
    const TOP_TIER_WEB_RE = /\b(google|microsoft|amazon|aws|apple|meta|nvidia|intel|check\s*point|palo\s*alto|cyberark|wiz|sentinelone|crowdstrike|armis|cato\s*networks|claroty|monday\.com|wix|appsflyer|gong|rapyd|papaya|melio|mobileye|rafael|elbit|iai|sap|oracle|cisco|ibm|salesforce|dell|hpe|intuit|paypal|ebay|fiverr|jfrog|taboola|similarweb|redis|snyk|island|cyera|upwind|orca\s*security|aqua\s*security|transmit|biocatch|imperva|radware|nice|amdocs|kornit|applied\s*materials|kla|broadcom|qualcomm|marvell|cadence|synopsys|texas\s*instruments|ge\s*healthcare|solaredge|playtika|lightricks|lemonade|global-?e|earnix|drivenets|starkware|canonical|veeva|cloudflare|datadog|snowflake)\b|רפאל|אלביט|תעשייה אווירית|צ׳ק פוינט|צ'ק פוינט|אינטל|אנבידיה|גוגל|מיקרוסופט|אמזון|אפל|מובילאיי|נייס|סייברארק/i;
    const companyQualityScore = (j) => {
      const q = j._m?.quality || {};
      let s = Number(q.qualityScore || 75);
      if (!q.isAgency && TOP_TIER_WEB_RE.test(String(j.company || ""))) s += 16;
      if (q.isDirectAts) s += 6;
      return Math.min(120, s);
    };
    const distOrigSort = USER_COORDS || radiusCity;
    if (sortBy === "score") filtered.sort((a, b) => (b._m.score - a._m.score) || String(b.first_seen_at || "").localeCompare(String(a.first_seen_at || "")));
    else if (sortBy === "first_seen_desc") filtered.sort((a, b) => String(b.first_seen_at || b.published_date || b.updated_at || "").localeCompare(String(a.first_seen_at || a.published_date || a.updated_at || "")));
    else if (sortBy === "first_seen_asc") filtered.sort((a, b) => String(a.first_seen_at || a.published_date || a.updated_at || "").localeCompare(String(b.first_seen_at || b.published_date || b.updated_at || "")));
    else if (sortBy === "distance") filtered.sort((a, b) => (computeDistanceKm(distOrigSort, a.location) ?? 9999) - (computeDistanceKm(distOrigSort, b.location) ?? 9999));
    else if (sortBy === "company_quality") filtered.sort((a, b) => (companyQualityScore(b) - companyQualityScore(a)) || (b._m.score - a._m.score));
    else if (sortBy === "smart_combo") {
      const combo = (j) => {
        const sc = Number(j._m?.score || 75);
        const cq = Math.min(100, companyQualityScore(j));
        const ts = Date.parse(j.first_seen_at || j.published_date || j.updated_at || "");
        const days = Number.isNaN(ts) ? 14 : Math.max(0, (Date.now() - ts) / 86400000);
        const fresh = Math.max(0, 100 - days * 6);
        return sc * 0.48 + cq * 0.30 + fresh * 0.22;
      };
      filtered.sort((a, b) => combo(b) - combo(a));
    }
    else if (sortBy === "company_az") filtered.sort((a, b) => String(a.company || "תתת").localeCompare(String(b.company || "תתת"), "he", { sensitivity: "base" }));
    else if (sortBy === "quality") filtered.sort((a, b) => b._m.quality.qualityScore - a._m.quality.qualityScore || b._m.score - a._m.score);
    else filtered.sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));

    FILTERED_JOBS = filtered;
    if (ACTIVE_CARD_IDX >= FILTERED_JOBS.length) ACTIVE_CARD_IDX = Math.max(0, FILTERED_JOBS.length - 1);

    const srcCnt = document.getElementById("simpleResultCount");
    if (srcCnt) srcCnt.textContent = T("showing_jobs", filtered.length);

    const grid = document.getElementById("jobsGrid");
    if (!FILTERED_JOBS.length) {
      grid.innerHTML = `<div class="box" style="grid-column:1/-1;text-align:center">${isEn() ? "No jobs match the current filters." : "לא נמצאו משרות לפי הסינון הנוכחי."}<br/><button class="btn sec sm" style="margin-top:10px" onclick="resetAllFilters()">${T("reset_filters")}</button></div>`;
      updateJobsLoadMoreBar();
      return;
    }

    const hideMatchScore = CV_DISABLED || GUEST_MODE;
    LAST_RENDER_CTX.distOrigin = distOrigSort;
    LAST_RENDER_CTX.hideMatchScore = hideMatchScore;

    // Dynamic Chunked Rendering: paint only the first 24 cards immediately (~14x fewer DOM nodes!)
    const initialBatch = FILTERED_JOBS.slice(0, JOBS_PAGE_SIZE);
    RENDERED_JOB_COUNT = initialBatch.length;
    grid.innerHTML = initialBatch.map((j, idx) => buildJobCardHtml(j, idx, distOrigSort, hideMatchScore, false)).join("");
    updateJobsLoadMoreBar();
    return;
  }

  function ensureJobsLoadMoreWrap() {
    let wrap = document.getElementById("jobsLoadMoreWrap");
    if (!wrap) {
      const grid = document.getElementById("jobsGrid");
      if (!grid || !grid.parentNode) return null;
      wrap = document.createElement("div");
      wrap.id = "jobsLoadMoreWrap";
      wrap.className = "jobs-load-more-wrap";
      grid.parentNode.insertBefore(wrap, grid.nextSibling);
    }
    return wrap;
  }

  function appendMoreJobsBatch() {
    if (RENDERED_JOB_COUNT >= FILTERED_JOBS.length) return;
    const grid = document.getElementById("jobsGrid");
    if (!grid) return;
    const nextSlice = FILTERED_JOBS.slice(RENDERED_JOB_COUNT, RENDERED_JOB_COUNT + JOBS_PAGE_SIZE);
    if (!nextSlice.length) return;
    const startIdx = RENDERED_JOB_COUNT;
    const html = nextSlice.map((j, i) => buildJobCardHtml(j, startIdx + i, LAST_RENDER_CTX.distOrigin, LAST_RENDER_CTX.hideMatchScore, false)).join("");
    grid.insertAdjacentHTML("beforeend", html);
    RENDERED_JOB_COUNT += nextSlice.length;
    updateJobsLoadMoreBar();
  }

  function updateJobsLoadMoreBar() {
    const wrap = ensureJobsLoadMoreWrap();
    if (!wrap) return;
    if (__jobsLoadMoreObserver) {
      __jobsLoadMoreObserver.disconnect();
      __jobsLoadMoreObserver = null;
    }
    const total = FILTERED_JOBS.length;
    if (!total || (RENDERED_JOB_COUNT >= total && !LAST_RENDER_CTX.isLoadingMoreBg)) {
      wrap.innerHTML = "";
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "flex";
    const remaining = Math.max(0, total - RENDERED_JOB_COUNT);
    const nextN = Math.min(JOBS_PAGE_SIZE, remaining);
    const metaText = LAST_RENDER_CTX.isLoadingMoreBg
      ? (isEn() ? `Showing ${RENDERED_JOB_COUNT} jobs • loading full catalog in background…` : `מציג ${RENDERED_JOB_COUNT} משרות ראשונות • טוען את שאר המשרות ברקע...`)
      : (isEn() ? `Showing ${RENDERED_JOB_COUNT} of ${total} jobs` : `מציג ${RENDERED_JOB_COUNT} מתוך ${total} משרות`);
    wrap.innerHTML = `
      <div class="jobs-load-more-meta">${esc(metaText)}</div>
      ${remaining > 0 ? `<button type="button" id="jobsLoadMoreBtn" class="btn sec jobs-load-more-btn">${isEn() ? `Load ${nextN} more jobs` : `⬇️ טען עוד ${nextN} משרות`}</button>` : ""}`;
    const btn = document.getElementById("jobsLoadMoreBtn");
    if (btn) btn.onclick = appendMoreJobsBatch;
    if (remaining > 0 && typeof IntersectionObserver === "function") {
      __jobsLoadMoreObserver = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) appendMoreJobsBatch();
      }, { rootMargin: "550px 0px" });
      __jobsLoadMoreObserver.observe(wrap);
    }
  }

  const BLOCK_META = {
    cover: { label: "🖼️ תמונה / לוגו חברה", cfgKey: "showImage" },
    header: { label: "📌 כותרת וחברה", cfgKey: null },
    taxonomy: { label: "🧭 תחום › תת-קטגוריה ותאריך הוספה", cfgKey: "showTaxonomy" },
    meta: { label: "📍 מרחק, ניסיון ואופן עבודה", cfgKey: "showMetaPills" },
    overview: { label: "🎯 מה כוללת המשרה", cfgKey: "showOverview" },
    reqs: { label: "✅ דרישות חובה וטכנולוגיות", cfgKey: "showMustReqs" },
    fit: { label: "🧠 התאמה לפרופיל", cfgKey: "showProfileFit" },
    cv: { label: '📄 קו"ח מומלץ', cfgKey: "showCvBadge" },
    source: { label: "🔗 מקור ומפרסם", cfgKey: "showSourceBar" },
    actions: { label: "⚡ כפתורי פעולה", cfgKey: "showBtnApply" }
  };

  function wrapSampleBlock(key, innerHtml, visibleBlocks) {
    if (!innerHtml) return "";
    const meta = BLOCK_META[key] || { label: key, cfgKey: null };
    const idx = visibleBlocks.indexOf(key);
    return `<div class="editable-block" draggable="true" data-block-key="${key}">
      <div class="block-ctl-bar" onclick="event.stopPropagation()">
        <span>⋮⋮ ${esc(meta.label)}</span>
        <span class="block-ctl-btns">
          <button type="button" class="block-ctl-btn" title="הזז למעלה" ${idx <= 0 ? "disabled" : ""} onclick="window.__jrMoveBlock('${key}', -1)">▲</button>
          <button type="button" class="block-ctl-btn" title="הזז למטה" ${idx >= visibleBlocks.length - 1 ? "disabled" : ""} onclick="window.__jrMoveBlock('${key}', 1)">▼</button>
          ${meta.cfgKey ? `<button type="button" class="block-ctl-btn hide-btn" title="הסתר רכיב זה" onclick="window.__jrToggleBlock('${key}', false)">👁️ הסתר</button>` : ""}
        </span>
      </div>
      ${innerHtml}
    </div>`;
  }

  function buildCardBackgroundLayerHtml(j, brand, vis, cardStyle, cfg) {
    if (!cfg.showImage || BG_MODE === "none") return "";
    const isCompanyBg = BG_MODE.startsWith("company_");
    if (isCompanyBg) {
      if (brand.isAgency) {
        return `<div class="card-bg-layer" aria-hidden="true">
          <img class="card-bg-img is-mascot-wm" src="assets/logo_mascot.png" alt="" loading="lazy" decoding="async" />
          <div class="card-bg-scrim"></div>
        </div>`;
      }
      let bgImg = "";
      let imgCls = "is-company-square";
      if (cardStyle === "cartoon") {
        bgImg = brand.cartoonUrl || brand.squareUrl;
        imgCls = brand.cartoonUrl ? "is-company-cartoon" : "is-company-square";
      } else {
        bgImg = brand.squareUrl || brand.cartoonUrl;
        imgCls = brand.squareUrl ? "is-company-square" : "is-company-cartoon";
      }
      if (bgImg) {
        return `<div class="card-bg-layer" aria-hidden="true">
          <img class="card-bg-img ${imgCls}" src="${esc(bgImg)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />
          <div class="card-bg-scrim"></div>
        </div>`;
      }
      // Graceful fallback when company doesn't have an image yet: clean typographic company-name watermark
      return `<div class="card-bg-layer" aria-hidden="true" style="background:radial-gradient(circle at 85% 15%, ${esc(brand.color || "#0f766e")}1c 0%, transparent 62%)">
        <div class="card-bg-watermark-text"><bdi dir="auto">${esc(j.company || "Job Radar")}</bdi></div>
        <div class="card-bg-scrim"></div>
      </div>`;
    }
    // Secondary thematic mood background (translucent overlay behind text!)
    const moodUrl = vis?.img || "assets/moods/calm/hero.webp";
    return `<div class="card-bg-layer" aria-hidden="true">
      <img class="card-bg-img is-mood-art" src="${esc(moodUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />
      <div class="card-bg-scrim"></div>
    </div>`;
  }

  function buildJobCardHtml(j, idx, distOrigin, hideMatchScore, isSample = false) {
    const cfg = CARD_CONFIG || CARD_PRESETS.focused;
    const isCompactTile = Boolean(cfg.compactTile || GRID_DENSITY === "compact");
    const cardStyle = isSample
      ? (BG_MODE === "company_mix" || BG_MODE === "mood_mix" ? SAMPLE_PREVIEW_STYLE : getCardVisualStyle(0))
      : getCardVisualStyle(idx);
    const m = j._m || { score: 86, matchedSkills: ["Python", "SQL"], gapHits: ["Docker"], cvCandidates: [], bestCv: null, missingCrossCv: {} };
    const tx = j._tax || (window.classifyJobTaxonomy ? window.classifyJobTaxonomy(j) : null);
    const vis = getCategoryVisual(j.domain, j, cardStyle);
    const brand = resolveCompanyBrand(j);
    const bgLayerHtml = buildCardBackgroundLayerHtml(j, brand, vis, cardStyle, cfg);
    const hasTopBg = Boolean(bgLayerHtml);
    const overrideCvId = CARD_CV_OVERRIDE[j.id];
    const activeCand = !CV_DISABLED && ((overrideCvId && m.cvCandidates?.find((c) => c.cv.id === overrideCvId)) || m.cvCandidates?.[0] || null);
    const activeCv = activeCand ? activeCand.cv : (CV_DISABLED ? null : m.bestCv);
    const v97 = buildV97IntelBadges(j, activeCv);
    const dKm = computeDistanceKm(distOrigin || getUserCity(), j.location);
    const locLabel = localizeLocation(j.location);
    const wmLabel = localizeWorkMode(j.work_mode);
    const titleLabel = localizeJobTitle(j.title);
    const scoreCls = m.score >= TOP_MATCH_THRESHOLD ? "hi" : (m.score >= 60 ? "mid" : "");
    const scoreBadgeHtml = cfg.showMatchScore
      ? (hideMatchScore
          ? ""
          : `<span class="simple-score-pill ${scoreCls}">✨ <bdi dir="ltr">${m.score}%</bdi></span>`)
      : "";
    const cleanOv = jobOverviewText(j);
    const cleanSum = jobSummaryText(j);
    const overviewBullets = splitBullets(cleanOv).slice(0, 2);
    const overviewHtml = cfg.showOverview
      ? (overviewBullets.length
          ? `<div class="card-overview-box"><div class="card-overview-title">${esc(T("card_overview_label"))}</div><ul class="card-overview-list">${overviewBullets.map((r) => `<li><bdi dir="auto">${esc(trimPreview(r, 125))}</bdi></li>`).join("")}</ul></div>`
          : (cleanSum ? `<div class="card-overview-box"><div class="card-overview-title">${esc(T("card_overview_label"))}</div><p class="simple-card-summary"><bdi dir="auto">${esc(cleanSum)}</bdi></p></div>` : ""))
      : "";
    const maxReqs = Math.max(1, Math.min(8, Number(cfg.maxMustReqs) || 3));
    const mustBullets = splitBullets(jobMustText(j)).slice(0, maxReqs);
    const techChips = String(j.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean).slice(0, isCompactTile ? 4 : 6);
    const critSpecs = extractCriticalSpecs(j).slice(0, isCompactTile ? 3 : 6);
    const reqsPreviewHtml = ((cfg.showMustReqs && mustBullets.length) || (cfg.showTechTags && techChips.length))
      ? `<div class="card-reqs-preview">
          ${cfg.showMustReqs && mustBullets.length ? `<div class="card-reqs-title">${esc(T("card_must_label"))}</div><ul class="card-reqs-list">${mustBullets.map((r) => `<li><bdi dir="auto">${esc(trimPreview(r, isCompactTile ? 88 : 118))}</bdi></li>`).join("")}</ul>` : ""}
          ${cfg.showTechTags && techChips.length ? `<div class="card-tech-row"><div class="tags">${techChips.map((sk) => `<span class="tag kw"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("")}</div></div>` : ""}
        </div>`
      : "";

    // MATRIX-Style Full-Height Translucent Side-Square Background in Top Zone + Clean Solid Bottom Zone
    const miniLogoSrc = (cardStyle === "cartoon" && brand.cartoonUrl) ? brand.cartoonUrl : brand.logo;
    const compactBrandRow = `<div class="tile-brand-row">
      <div class="tile-brand-left">
        <img class="tile-mini-logo" src="${esc(miniLogoSrc)}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='assets/logo_mascot.png'" />
        <span class="tile-brand-comp"><bdi dir="auto">${esc(j.company || "")}</bdi></span>
      </div>
      <div style="display:inline-flex;align-items:center;gap:4px">
        ${scoreBadgeHtml}
        <button type="button" class="simple-star-btn ${j.starred ? "starred" : ""}" style="width:26px;height:26px;font-size:13px" aria-label="מועדף" onclick="${isSample ? "event.stopPropagation()" : `event.stopPropagation();quickPatchJob('${esc(j.id)}',{starred:${!j.starred}})`}">${j.starred ? "★" : "☆"}</button>
      </div>
    </div>`;

    const metaParts = [
      `<span><bdi dir="auto">${esc(locLabel)}</bdi></span>`,
      dKm !== null ? `<span>📍 ~${dKm} ${isEn() ? "km" : 'ק"מ'}</span>` : "",
      wmLabel ? `<span><bdi dir="auto">${esc(wmLabel)}</bdi></span>` : ""
    ].filter(Boolean);

    const headerHtml = `
      <div class="simple-card-head">
        ${compactBrandRow}
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px">
          <h3 style="margin:0"><bdi dir="auto">${esc(titleLabel)}</bdi></h3>
        </div>
        <div class="simple-card-comp">${metaParts.join(' <span class="meta-sep">•</span> ')}</div>
      </div>`;

    const addedLbl = formatShortDate(j.first_seen_at || j.published_date);
    const taxonomyHtml = ((cfg.showTaxonomy !== false && tx) || (cfg.showAddedDate !== false && addedLbl))
      ? `<div class="tax-breadcrumb-row">
          ${cfg.showTaxonomy !== false && tx ? `<span class="tax-breadcrumb-pill">${tx.parentEmoji} ${esc(isEn() ? tx.subLabelEn : tx.subLabelHe)}</span>` : ""}
          ${cfg.showAddedDate !== false && addedLbl ? `<span class="added-date-pill" title="תאריך הוספה ללוח">🆕 ${esc(addedLbl)}</span>` : ""}
        </div>`
      : "";

    const metaHtml = cfg.showMetaPills
      ? `<div class="tags spec-tags">
          ${critSpecs.map((sp) => `<span class="tag ${sp.cls}"><bdi dir="auto">${esc(sp.txt)}</bdi></span>`).join("")}
        </div>`
      : "";

    const fitHtml = cfg.showProfileFit ? buildCardFitHtml(j, m, CV_DISABLED ? null : activeCv, hideMatchScore) : "";
    const cvBadgeHtml = (cfg.showCvBadge && activeCv) ? `<div class="simple-cv-pill"><span>📄 ${isEn() ? "Best CV:" : 'קו"ח מומלץ:'}</span><bdi class="mono" dir="ltr">${esc(activeCv.filename)}</bdi></div>` : "";
    const sourceHtml = cfg.showSourceBar ? buildSourceAttributionHtml(j, true) : "";
    const shareHref = getJobShareUrl(j.id);
    const isSavedJob = j.stage === "saved";
    const icoBookmark = isSavedJob
      ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
    const icoLink = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
    const icoPageTab = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14L21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`;
    const icoHide = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
    const actionsHtml = (cfg.showBtnApply || cfg.showBtnSave || cfg.showBtnDismiss)
      ? `<div class="simple-card-foot card-actions-v13 card-actions-modern" onclick="event.stopPropagation()">
          ${cfg.showBtnApply ? `<button type="button" class="card-cta-primary" ${isSample ? "" : `onclick="openApply('${esc(j.id)}')"`}><span>${isEn() ? "Details" : "פרטים"}</span></button>` : ""}
          <div class="card-icon-dock">
            ${cfg.showBtnSave ? `<button type="button" class="card-ico-btn ico-save${isSavedJob ? " saved" : ""}" title="${isSavedJob ? (isEn() ? "Remove bookmark" : "בטל שמירה") : (isEn() ? "Save job" : "שמור משרה")}" aria-label="${isSavedJob ? "בטל שמירה" : "שמור משרה"}" aria-pressed="${String(isSavedJob)}" ${isSample ? "" : `onclick="quickPatchJob('${esc(j.id)}',{stage:'${isSavedJob ? "new" : "saved"}'})"`}>${icoBookmark}</button>` : ""}
            <button type="button" class="card-ico-btn ico-copy" title="${isEn() ? "Copy share link" : "העתק קישור לשיתוף"}" aria-label="העתק קישור לשיתוף" ${isSample ? "" : `onclick="shareJob('${esc(j.id)}')"`}>${icoLink}</button>
            <a class="card-ico-btn ico-tab" href="${esc(shareHref)}" target="_blank" rel="noopener noreferrer" title="${isEn() ? "Open job page in new tab" : "פתח עמוד משרה בלשונית נפרדת"}" aria-label="פתח עמוד משרה בלשונית נפרדת">${icoPageTab}</a>
            ${cfg.showBtnDismiss ? `<button type="button" class="card-ico-btn ico-hide" title="${isEn() ? "Don't show this job again" : "אל תציג מודעה זו יותר"}" aria-label="אל תציג מודעה זו יותר" ${isSample ? "" : `onclick="dismissJobForever('${esc(j.id)}')"`}>${icoHide}</button>` : ""}
          </div>
        </div>`
      : "";

    const blocksMap = {
      header: headerHtml,
      taxonomy: taxonomyHtml,
      meta: metaHtml,
      overview: overviewHtml,
      reqs: reqsPreviewHtml,
      fit: fitHtml,
      cv: cvBadgeHtml,
      source: sourceHtml,
      actions: actionsHtml
    };

    const TOP_KEYS = new Set(["header", "taxonomy", "meta"]);
    const order = Array.isArray(CARD_BLOCK_ORDER) ? CARD_BLOCK_ORDER : DEFAULT_BLOCK_ORDER;
    const bodyKeys = order.filter((k) => k !== "cover" && Object.prototype.hasOwnProperty.call(blocksMap, k));
    const visibleBodyKeys = bodyKeys.filter((k) => Boolean(blocksMap[k]));

    const topInner = bodyKeys.filter((k) => TOP_KEYS.has(k)).map((k) => {
      const html = blocksMap[k];
      if (!html) return "";
      return isSample ? wrapSampleBlock(k, html, visibleBodyKeys) : html;
    }).join("");

    const bottomInner = bodyKeys.filter((k) => !TOP_KEYS.has(k)).map((k) => {
      const html = blocksMap[k];
      if (!html) return "";
      return isSample ? wrapSampleBlock(k, html, visibleBodyKeys) : html;
    }).join("");

    const parentDomId = (tx && tx.parentId) ? tx.parentId : "dev";
    return `
      <article class="job-card simple-card style-${cardStyle}${hasTopBg ? " has-split-bg" : ""}${isCompactTile ? " compact-tile" : ""}${cfg.ultraMinimal ? " ultra-minimal" : ""} ${j.applied ? "applied" : ""}" data-dom="${esc(parentDomId)}" data-job-idx="${idx}" data-job-id="${esc(j.id)}" ${isSample ? "" : `onclick="openApply('${esc(j.id)}')"`}>
        <div class="card-top-hero${hasTopBg ? " has-top-art" : ""}">
          ${bgLayerHtml}
          <div class="card-top-hero-inner">
            ${topInner}
          </div>
        </div>
        ${bottomInner ? `<div class="card-bottom-zone">${bottomInner}</div>` : ""}
      </article>`;
  }

  window.setActiveCard = (idx) => {
    ACTIVE_CARD_IDX = idx;
    document.querySelectorAll(".job-card").forEach((el, i) => el.classList.toggle("kbd-active", i === idx));
  };

  window.selectCardCv = (jobId, cvId) => {
    CARD_CV_OVERRIDE[jobId] = cvId;
    const cv = CVS.find((c) => c.id === cvId);
    if (cv) toast(`🎯 נבחר קו"ח חלופי לכרטיס: ${cv.filename}`);
    renderJobs();
  };

  window.showMissingCrossCv = (jobId, gap) => {
    const j = JOBS.find((x) => x.id === jobId);
    if (!j) return;
    const m = scoreJob(j, USER?.ai_profile, CVS);
    const holders = m.missingCrossCv[gap] || [];
    if (!holders.length) return;
    const txt = holders.map((h) => `#${h.rank} ${h.filename} (${h.score}%)`).join(" | ");
    toast(`🔎 "${gap}" קיים אצלך ב: ${txt}`);
  };

  window.quickPatchJob = async (id, patch, silent = false) => {
    if (GUEST_MODE) {
      window.openAuthModal("login", T("auth_prompt_save"));
      return;
    }
    const j = JOBS.find((x) => x.id === id);
    if (!j) return;
    const now = new Date().toISOString();
    const nextStage = patch.stage || j.stage || "new";
    const isApp = patch.applied !== undefined ? patch.applied : ["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(nextStage);
    const payload = { ...patch, stage: nextStage, applied: isApp };
    if (isApp && !j.applied_at) payload.applied_at = now;
    if (nextStage === "applied" && !j.follow_up_due_at && !patch.follow_up_due_at) {
      const d = new Date(); d.setUTCDate(d.getUTCDate() + 7);
      payload.follow_up_due_at = d.toISOString().slice(0, 10);
    }

    if (true) {
      const res = await api(`/api/jobs/${id}/state`, { method: "POST", body: JSON.stringify(payload) });
      if (res.state) Object.assign(j, res.state);
    } else {
      Object.assign(j, payload);
    }
    if (!silent) toast(isEn() ? "✅ Saved to your tracker" : "✅ נשמר במעקב שלך");
    renderAll();
  };

  // Bulletproof Cross-Source "Don't Show This Job Again" (works across ALL sources + saved in Control Center)
  window.dismissJobForever = async (jobId, reason = "אל תציג מודעה זו יותר") => {
    const j = JOBS.find((x) => x.id === jobId);
    if (!j) return;
    const prevHidden = Boolean(j.hidden);
    const prevReason = j.hide_reason || "";
    const fpVal = computeJobDismissFingerprint(j);
    let createdRuleId = null;

    j.hidden = true;
    j.hide_reason = reason;
    if (!GUEST_MODE) {
      await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: true, hide_reason: reason }) }).catch(() => {});
      const res = await api("/api/hide-rules", { method: "POST", body: JSON.stringify({ rule_type: "job_fingerprint", value: fpVal }) }).catch(() => ({}));
      if (res.rule) {
        if (!HIDE_RULES.some((r) => r.id === res.rule.id)) HIDE_RULES.unshift(res.rule);
        createdRuleId = res.rule.id;
      }
    } else {
      const exists = HIDE_RULES.find((r) => r.rule_type === "job_fingerprint" && matchesJobFingerprint(j, r.value));
      if (exists) {
        createdRuleId = exists.id;
      } else {
        createdRuleId = "local_" + crypto.randomUUID();
        HIDE_RULES.unshift({ id: createdRuleId, rule_type: "job_fingerprint", value: fpVal, created_at: new Date().toISOString() });
        saveGuestHideRules(HIDE_RULES);
      }
    }

    // Also mark any duplicate copies from other sources currently in JOBS
    for (const other of JOBS) {
      if (other.id !== j.id && matchesJobFingerprint(other, fpVal)) {
        other.hidden = true;
        other.hide_reason = reason;
      }
    }

    renderAll();
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
    toast(`🚫 המודעה הוסתרה לצמיתות מכל המקורות ונשמרה במרכז הבקרה`, "ok", {
      label: "בטל",
      onClick: async () => {
        if (createdRuleId) await deleteHideRule(createdRuleId);
        j.hidden = prevHidden;
        j.hide_reason = prevReason;
        if (!GUEST_MODE) await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: prevHidden, hide_reason: prevReason }) }).catch(() => {});
        renderAll();
      }
    });
  };

  // Hide with Reason Modal + Undo Toast
  window.openHideModal = (jobId) => {
    const j = JOBS.find((x) => x.id === jobId);
    if (!j) return;
    LAST_MODAL_TRIGGER = document.activeElement;
    HIDE_TARGET_JOB_ID = jobId;
    document.getElementById("hideJobLabel").textContent = `${j.title} — ${j.company}`;
    const m = document.getElementById("hideModal");
    m.classList.add("open");
    m.querySelector("button")?.focus();
  };

  window.confirmHide = async (reason, ruleType) => {
    const j = JOBS.find((x) => x.id === HIDE_TARGET_JOB_ID);
    if (!j) return;
    closeModal("hideModal");
    if (ruleType === "job_fingerprint" || !ruleType) {
      await window.dismissJobForever(j.id, reason);
      return;
    }
    const prevHidden = Boolean(j.hidden);
    const prevReason = j.hide_reason || "";
    let createdRuleId = null;
    j.hidden = true;
    j.hide_reason = reason;
    const val = ruleType === "company" ? j.company : "agency";
    if (!GUEST_MODE) {
      await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: true, hide_reason: reason }) }).catch(() => {});
      const res = await api("/api/hide-rules", { method: "POST", body: JSON.stringify({ rule_type: ruleType, value: val }) }).catch(() => ({}));
      if (res.rule) {
        if (!HIDE_RULES.some((r) => r.id === res.rule.id)) HIDE_RULES.unshift(res.rule);
        createdRuleId = res.rule.id;
      }
    } else {
      createdRuleId = "local_" + crypto.randomUUID();
      HIDE_RULES.unshift({ id: createdRuleId, rule_type: ruleType, value: val, created_at: new Date().toISOString() });
      saveGuestHideRules(HIDE_RULES);
    }
    renderAll();
    toast(`🚫 נוסף חוק חסימה (${reason}) ונשמר במרכז הבקרה`, "ok", {
      label: "בטל",
      onClick: async () => {
        if (createdRuleId) await deleteHideRule(createdRuleId);
        j.hidden = prevHidden;
        j.hide_reason = prevReason;
        if (!GUEST_MODE) await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: prevHidden, hide_reason: prevReason }) }).catch(() => {});
        renderAll();
      }
    });
  };

  // Horizontal-Rail Kanban CRM Board
  function renderKanban() {
    const scored = getScoredJobs();
    const analytics = computeFunnelAnalytics(scored, CVS);
    const alertsBox = document.getElementById("crmAlertsBox");
    let alertsHtml = "";

    if (analytics.overdueFollowUps.length) {
      alertsHtml += `<div class="box" style="border-color:var(--red);padding:12px 16px"><b style="color:var(--red-text)">⏰ ${analytics.overdueFollowUps.length} משרות ממתינות ל-Follow-Up היום:</b> ` +
        analytics.overdueFollowUps.slice(0, 6).map((j) => `<button class="btn sec sm" style="margin:3px" onclick="openApply('${esc(j.id)}','outreach')"><bdi dir="auto">${esc(j.company)}</bdi> (${esc(j.follow_up_due_at)})</button>`).join("") + `</div>`;
    }
    if (analytics.ghostSuggestions.length) {
      alertsHtml += `<div class="box" style="border-color:var(--amber);padding:12px 16px"><b style="color:var(--amber-text)">👻 ${analytics.ghostSuggestions.length} הגשות ללא מענה מעל 21 יום — להעביר ל-Ghosted?</b> ` +
        analytics.ghostSuggestions.slice(0, 6).map((j) => `<button class="btn amber sm" style="margin:3px" onclick="quickPatchJob('${esc(j.id)}',{stage:'ghosted'})">סמן Ghosted: ${esc(j.company)} (${daysSince(j.applied_at)} ימים)</button>`).join("") + `</div>`;
    }
    alertsBox.innerHTML = alertsHtml;

    const boardStages = CRM_STAGES.filter((s) => s.id !== "new");
    const todayIso = new Date().toISOString().slice(0, 10);

    document.getElementById("kanbanBoard").innerHTML = boardStages.map((st) => {
      const items = scored.filter((j) => !j.hidden && (j.stage || (j.applied ? "applied" : "new")) === st.id);
      return `
        <div class="kanban-col">
          <div class="kanban-head" style="border-color:${st.color}">
            <span>${esc(st.label)}</span>
            <span class="tag">${items.length}</span>
          </div>
          ${items.length ? items.map((j) => {
            const isOverdue = Boolean(j.follow_up_due_at && j.follow_up_due_at <= todayIso && ["applied", "screen", "interview"].includes(st.id));
            return `
              <div class="kanban-card ${isOverdue ? "overdue" : ""}">
                <div style="font-weight:700"><bdi dir="auto">${esc(j.title)}</bdi></div>
                <div style="color:var(--accent-text);font-weight:600"><bdi dir="auto">${esc(j.company)}</bdi> • <bdi dir="ltr">${j._m.score}%</bdi></div>
                ${j.sent_cv_filename ? `<div class="mono" style="font-size:10.5px;color:var(--muted)">📄 <bdi dir="ltr">${esc(j.sent_cv_filename)}</bdi></div>` : ""}
                ${j.follow_up_due_at ? `<div style="font-size:11px;color:${isOverdue ? "var(--red-text)" : "var(--amber-text)"}">${isOverdue ? "⏰ Follow-Up באיחור:" : "📅 Follow-Up:"} <bdi dir="ltr">${esc(j.follow_up_due_at)}</bdi></div>` : ""}
                ${j.interview_notes ? `<div style="font-size:11px;color:var(--muted)">📝 ${esc(j.interview_notes.slice(0, 75))}${j.interview_notes.length > 75 ? "..." : ""}</div>` : ""}
                <div style="display:flex;gap:5px;margin-top:4px">
                  <select style="padding:4px 6px;font-size:11px" aria-label="שנה שלב ב-CRM" onchange="quickPatchJob('${esc(j.id)}',{stage:this.value})">
                    ${CRM_STAGES.map((opt) => `<option value="${opt.id}" ${opt.id === st.id ? "selected" : ""}>${opt.id === "new" ? "↩️ החזר לרשימת החדשות" : esc(opt.label)}</option>`).join("")}
                  </select>
                  <button class="btn sec sm" title="פתח הערות ומודיעין" aria-label="פתח הערות ומודיעין" onclick="openApply('${esc(j.id)}','intel')">📝</button>
                </div>
              </div>`;
          }).join("") : `<div class="kanban-empty">אין משרות בשלב זה</div>`}
        </div>`;
    }).join("");
  }

  // Export CRM to CSV with CSV Formula Injection Protection
  document.getElementById("exportCsvBtn").onclick = () => {
    const rows = [["Title", "Company", "Stage", "Score", "Sent CV", "Applied At", "Follow Up Due", "URL", "Interview Notes"]];
    for (const j of getScoredJobs()) {
      const st = j.stage || (j.applied ? "applied" : "new");
      if (st === "new") continue;
      rows.push([j.title, j.company, st, j._m.score, j.sent_cv_filename || "", j.applied_at || "", j.follow_up_due_at || "", j.url, j.interview_notes || ""]);
    }
    const csv = "\uFEFF" + rows.map((r) => r.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `job_radar_v9_crm_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("⬇️ קובץ CSV של ה-CRM הורד (מוגן מפני CSV Injection)!");
  };

  // RTL Pure SVG Sankey Conversion Chart (WCAG AA contrast + min-width 640px for crisp mobile scroll)
  function renderAnalytics() {
    const scored = getScoredJobs();
    const { funnel, cvRows } = computeFunnelAnalytics(scored, CVS);
    const pct = (n) => funnel.applied ? Math.round((n / funnel.applied) * 100) : 0;
    const sw = (n) => Math.max(4, Math.min(26, Math.round(pct(n) * 0.26)));

    document.getElementById("sankeyWrap").innerHTML = `
      <svg viewBox="0 0 760 215" style="width:100%;min-width:640px;max-width:760px;height:auto;display:block;margin:0 auto" role="img" aria-label="תרשים משפך המרה מימין לשמאל">
        <defs>
          <linearGradient id="gApp" x1="1" x2="0"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient>
          <linearGradient id="gInt" x1="1" x2="0"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient>
          <linearGradient id="gOff" x1="1" x2="0"><stop offset="0%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#22c55e"/></linearGradient>
        </defs>
        <g font-family="Heebo, system-ui, sans-serif" font-size="13" font-weight="700" fill="currentColor">
          <!-- Rightmost: Applied -->
          <rect x="610" y="25" width="130" height="46" rx="10" fill="rgba(245,158,11,0.18)" stroke="#f59e0b"/>
          <text x="675" y="45" text-anchor="middle">הוגש (${funnel.applied})</text>
          <text x="675" y="62" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.82">100%</text>

          <!-- Applied -> Phone Screen -->
          <path d="M610,48 C565,48 565,48 530,48" fill="none" stroke="url(#gApp)" stroke-width="${sw(funnel.screen)}" opacity="0.72"/>
          <rect x="390" y="25" width="140" height="46" rx="10" fill="rgba(139,92,246,0.18)" stroke="#8b5cf6"/>
          <text x="460" y="45" text-anchor="middle">שיחה טלפונית (${funnel.screen})</text>
          <text x="460" y="62" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.82">${pct(funnel.screen)}% המרה</text>

          <!-- Screen -> Tech Interview -->
          <path d="M390,48 C355,48 355,48 320,48" fill="none" stroke="url(#gInt)" stroke-width="${sw(funnel.interview)}" opacity="0.72"/>
          <rect x="185" y="25" width="135" height="46" rx="10" fill="rgba(6,182,212,0.18)" stroke="#06b6d4"/>
          <text x="252" y="45" text-anchor="middle">ראיון טכני (${funnel.interview})</text>
          <text x="252" y="62" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.82">${pct(funnel.interview)}% המרה</text>

          <!-- Interview -> Offer -->
          <path d="M185,48 C155,48 155,48 130,48" fill="none" stroke="url(#gOff)" stroke-width="${sw(funnel.offer)}" opacity="0.8"/>
          <rect x="20" y="25" width="110" height="46" rx="10" fill="rgba(34,197,94,0.18)" stroke="#22c55e"/>
          <text x="75" y="45" text-anchor="middle">הצעה 🎉 (${funnel.offer})</text>
          <text x="75" y="62" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.82">${pct(funnel.offer)}%</text>

          <!-- Rejected & Ghosted branches -->
          <path d="M655,71 C655,132 595,146 530,146" fill="none" stroke="#ef4444" stroke-width="${sw(funnel.rejected)}" opacity="0.52"/>
          <rect x="370" y="124" width="160" height="44" rx="10" fill="rgba(239,68,68,0.14)" stroke="#ef4444"/>
          <text x="450" y="150" text-anchor="middle">דחייה (${funnel.rejected})</text>

          <path d="M695,71 C695,188 470,188 330,146" fill="none" stroke="#64748b" stroke-width="${sw(funnel.ghosted)}" opacity="0.52"/>
          <rect x="150" y="124" width="180" height="44" rx="10" fill="rgba(148,163,184,0.16)" stroke="#64748b"/>
          <text x="240" y="150" text-anchor="middle">Ghosted / ללא מענה (${funnel.ghosted})</text>
        </g>
      </svg>`;

    const tblWrap = document.getElementById("cvPerfTableWrap");
    if (!cvRows.length) {
      tblWrap.innerHTML = `<div style="color:var(--muted);font-size:13px">עדיין אין הגשות מתועדות ב-CRM. ברגע שתגיש משרות ותנעל קו"ח, טבלת ההמרה תתמלא אוטומטית.</div>`;
      return;
    }
    tblWrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>קובץ קו"ח (מתוך 30)</th><th>תחום</th><th>הגשות</th><th>שיחה טלפונית</th><th>ראיון טכני</th><th>הצעות</th><th>% המרה לשיחה</th></tr></thead>
        <tbody>
          ${cvRows.map((r) => `
            <tr>
              <td class="mono" style="font-size:11.5px;max-width:240px;overflow:hidden;text-overflow:ellipsis" title="${esc(r.filename)}"><bdi dir="ltr">${esc(r.filename)}</bdi></td>
              <td>${esc(r.track)}</td>
              <td><b>${r.applied}</b></td>
              <td>${r.screen}</td>
              <td>${r.interview}</td>
              <td style="color:var(--green-text);font-weight:700">${r.offer}</td>
              <td><span class="tag ${r.screenRate >= 35 ? "kw" : "cv"}"><bdi dir="ltr">${r.screenRate}%</bdi></span><span class="rate-bar"><i style="width:${r.screenRate}%"></i></span></td>
            </tr>`).join("")}
        </tbody>
      </table>`;
  }

  // Focused v11.0 Job Brief Modal with 2 Subtle Collapsible Circular Tool Buttons
  function setModalDrawer(which) {
    const dOut = document.getElementById("mDrawerOutreach");
    const dNotes = document.getElementById("mDrawerNotes");
    const bOut = document.getElementById("mToggleOutreachBtn");
    const bNotes = document.getElementById("mToggleNotesBtn");
    const showOut = which === "outreach";
    const showNotes = which === "intel" || which === "notes";
    if (dOut) dOut.style.display = showOut ? "block" : "none";
    if (dNotes) dNotes.style.display = showNotes ? "block" : "none";
    if (bOut) { bOut.classList.toggle("active", showOut); bOut.setAttribute("aria-expanded", String(showOut)); }
    if (bNotes) { bNotes.classList.toggle("active", showNotes); bNotes.setAttribute("aria-expanded", String(showNotes)); }
  }
  function toggleModalDrawer(which) {
    const dOut = document.getElementById("mDrawerOutreach");
    const dNotes = document.getElementById("mDrawerNotes");
    const isOpen = (which === "outreach" && dOut && dOut.style.display === "block")
      || ((which === "notes" || which === "intel") && dNotes && dNotes.style.display === "block");
    setModalDrawer(isOpen ? "" : which);
  }
  document.getElementById("mToggleOutreachBtn")?.addEventListener("click", () => toggleModalDrawer("outreach"));
  document.getElementById("mToggleNotesBtn")?.addEventListener("click", () => toggleModalDrawer("notes"));

  window.openApply = (id, initialDrawer = "") => {
    const j = JOBS.find((x) => x.id === id);
    if (!j) return;
    LAST_MODAL_TRIGGER = document.activeElement;
    const m = scoreJob(j, CV_DISABLED ? null : USER?.ai_profile, CV_DISABLED ? [] : CVS);
    const p = USER?.profile || {};
    const overrideCvId = CARD_CV_OVERRIDE[j.id];
    let selectedCv = CV_DISABLED ? null : ((overrideCvId && CVS.find((c) => c.id === overrideCvId)) || m.bestCv);

    const intro = (p.intro_template || "").replace(/\{company\}/g, j.company).replace(/\{title\}/g, j.title);
    const radiusCity = document.getElementById("fRadiusCity")?.value || getUserCity();
    const dKm = computeDistanceKm(radiusCity, j.location);
    const sc = detectJobScope(j);
    const hideMatchScore = CV_DISABLED || GUEST_MODE;

    document.getElementById("mTitle").textContent = localizeJobTitle(j.title);
    document.getElementById("mSub").textContent = `${j.company} • ${localizeLocation(j.location)}`;

    const metaPillsEl = document.getElementById("mMetaPills");
    if (metaPillsEl) {
      const specsModal = extractCriticalSpecs(j);
      const modalWm = localizeWorkMode(j.work_mode);
      metaPillsEl.innerHTML = [
        !hideMatchScore ? `<span class="tag ${m.score >= TOP_MATCH_THRESHOLD ? "kw" : (m.score >= 60 ? "hot" : "")}">✨ <bdi dir="ltr">${m.score}%</bdi> ${esc(T("match_label"))}</span>` : "",
        ...specsModal.map((sp) => `<span class="tag ${sp.cls}"><bdi dir="auto">${esc(sp.txt)}</bdi></span>`),
        dKm !== null ? `<span class="tag dist-tag">📍 ~${dKm} ${isEn() ? "km" : 'ק"מ'}</span>` : "",
        modalWm ? `<span class="tag cv">🏠 ${esc(modalWm)}</span>` : "",
        j.domain ? `<span class="tag">${esc(D(j.domain))}</span>` : "",
      ].filter(Boolean).join("");
    }

    const srcBox = document.getElementById("mSourcesBox");
    if (srcBox) srcBox.innerHTML = buildModalSourcesHtml(j);

    // 1. What the role actually includes ("תכל'ס" — bilingual HE/EN!)
    const ovListEl = document.getElementById("mOverviewList");
    if (ovListEl) {
      const ovBullets = splitBullets(jobOverviewText(j));
      const sumTxt = jobSummaryText(j);
      const ovItems = ovBullets.length ? ovBullets : (sumTxt ? [sumTxt] : [T("modal_no_details")]);
      ovListEl.innerHTML = ovItems.map((item) => `<li><bdi dir="auto">${esc(item)}</bdi></li>`).join("");
    }

    // 2. Mandatory requirements ("דרישות חובה" — bilingual HE/EN!)
    const mustListEl = document.getElementById("mMustList");
    const mustFallbackEl = document.getElementById("mMustFallbackChips");
    const mustBullets = splitBullets(jobMustText(j));
    const reqSkills = String(j.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean);
    if (mustListEl && mustFallbackEl) {
      if (mustBullets.length) {
        mustListEl.style.display = "flex";
        mustListEl.innerHTML = mustBullets.map((item) => `<li><bdi dir="auto">${esc(item)}</bdi></li>`).join("");
        if (reqSkills.length) {
          mustFallbackEl.style.display = "flex";
          mustFallbackEl.innerHTML = reqSkills.map((sk) => `<span class="tag kw"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("");
        } else {
          mustFallbackEl.style.display = "none";
          mustFallbackEl.innerHTML = "";
        }
      } else if (reqSkills.length) {
        mustListEl.style.display = "none";
        mustListEl.innerHTML = "";
        mustFallbackEl.style.display = "flex";
        mustFallbackEl.innerHTML = reqSkills.map((sk) => `<span class="tag kw"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("");
      } else {
        mustListEl.style.display = "flex";
        mustListEl.innerHTML = `<li class="brief-muted">${esc(T("modal_no_details"))}</li>`;
        mustFallbackEl.style.display = "none";
        mustFallbackEl.innerHTML = "";
      }
    }

    // 3. Nice to have ("יתרון" — bilingual HE/EN!)
    const niceSecEl = document.getElementById("mNiceSection");
    const niceListEl = document.getElementById("mNiceList");
    const niceFallbackEl = document.getElementById("mNiceFallbackChips");
    const niceBullets = splitBullets(jobNiceText(j));
    const niceSkills = String(j.nice_to_have_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean);
    if (niceSecEl && niceListEl && niceFallbackEl) {
      if (niceBullets.length || niceSkills.length) {
        niceSecEl.style.display = "block";
        if (niceBullets.length) {
          niceListEl.style.display = "flex";
          niceListEl.innerHTML = niceBullets.map((item) => `<li><bdi dir="auto">${esc(item)}</bdi></li>`).join("");
        } else {
          niceListEl.style.display = "none";
          niceListEl.innerHTML = "";
        }
        if (niceSkills.length) {
          niceFallbackEl.style.display = "flex";
          niceFallbackEl.innerHTML = niceSkills.map((sk) => `<span class="tag nice-tag"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("");
        } else {
          niceFallbackEl.style.display = "none";
          niceFallbackEl.innerHTML = "";
        }
      } else {
        niceSecEl.style.display = "none";
      }
    }

    const renderOutreachPanel = () => {
      const out = generateOutreach(j, selectedCv, p, m);
      document.getElementById("mOutreachContent").innerHTML = `
        <div class="box" style="padding:12px;margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap">
            <b>💼 LinkedIn DM למגייס</b>
            <button class="btn sm" onclick="copyText(document.getElementById('outDm').value,'LinkedIn DM')">📋 העתק DM</button>
          </div>
          <textarea id="outDm" rows="3" dir="ltr" aria-label="הודעת LinkedIn DM">${esc(out.linkedinDm)}</textarea>
        </div>
        <div class="box" style="padding:12px;margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap">
            <b>📧 מייל פתיחה / Follow-Up</b>
            <button class="btn sm" onclick="copyText('Subject: '+document.getElementById('outSubj').value+'\\n\\n'+document.getElementById('outBody').value,'מייל מלא')">📋 העתק מייל</button>
          </div>
          <input id="outSubj" dir="ltr" value="${esc(out.coldEmailSubject)}" style="margin-bottom:6px" aria-label="נושא המייל" />
          <textarea id="outBody" rows="4" dir="ltr" aria-label="גוף המייל">${esc(out.coldEmailBody)}</textarea>
        </div>
        <div class="box" style="padding:12px;margin-bottom:0">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap">
            <b>🎯 פסקת "Why I'm a Fit" לטפסי ATS</b>
            <button class="btn sm" onclick="copyText(document.getElementById('outFit').value,'Why Fit')">📋 העתק פסקה</button>
          </div>
          <textarea id="outFit" rows="3" dir="ltr" aria-label="פסקת התאמה">${esc(out.whyFit)}</textarea>
        </div>`;

      const qcWrap = document.getElementById("mQuickCopyWrap");
      if (qcWrap) {
        const snippets = [
          ["שם מלא", p.full_name || ""],
          ["אימייל", p.email || ""],
          ["טלפון", p.phone || ""],
          ["LinkedIn", p.linkedin || ""],
          ["GitHub", p.github || ""],
        ].filter(([, val]) => Boolean(String(val || "").trim()));
        if (snippets.length) {
          qcWrap.style.display = "block";
          qcWrap.innerHTML = `<div class="field-label" style="margin-bottom:6px">${esc(T("modal_quick_copy_title"))}</div><div class="tags">${snippets.map(([lbl, val], i) => `<button type="button" class="btn sec sm" data-qc-idx="${i}" onclick="copyText(this.dataset.qcVal,'${esc(lbl)}')" data-qc-val="${esc(val)}">📋 ${esc(lbl)}</button>`).join("")}</div>`;
        } else {
          qcWrap.style.display = "none";
          qcWrap.innerHTML = "";
        }
      }

      const sal = getSalaryBenchmark(j.domain, j.level);
      const salBox = document.getElementById("mSalaryBox");
      if (salBox) {
        salBox.innerHTML = `
          <div><b>💰 טווח שכר שוק משוער 2026–2027 (${esc(D(j.domain) || "הייטק")}):</b> <span style="color:var(--green-text);font-weight:700">${esc(sal.primary)}</span></div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px">סטודנט: ${esc(sal.student)} • ג'וניור (0–2 שנים): ${esc(sal.junior)}</div>`;
      }
      const extraSalaryLinks = [
        { label: "📈 טבלאות שכר 2027 (GotFriends)", url: "https://www.gotfriends.co.il/%D7%91%D7%9C%D7%95%D7%92%D7%99%D7%9D/high-tech-salary-tables/" },
        { label: "📊 טבלאות שכר 2026 (דרושים IL)", url: "https://www.drushim.co.il/article/87/" },
      ];
      document.getElementById("mResearchLinks").innerHTML = [...out.researchLinks, ...extraSalaryLinks]
        .map((l) => `<a class="btn sec sm" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`)
        .join("");
    };

    const renderModalFit = () => {
      const fitEl = document.getElementById("mCandidateFitSection");
      if (!fitEl) return;
      const ap = USER?.ai_profile;
      const hasAi = !CV_DISABLED && !GUEST_MODE && ap && ((ap.core_skills || []).length || Object.keys(ap.domain_weights || {}).length);
      if (!hasAi) { fitEl.style.display = "none"; return; }
      const cfs = m.candidateFitSummary || {};
      const matched = cfs.matchedSkills || [];
      const missing = cfs.missingReqs || [];
      fitEl.style.display = "block";
      fitEl.innerHTML = `
        <h4 class="brief-title">${esc(T("modal_fit_title"))} — <span style="color:var(--accent-text)">${m.score}%</span></h4>
        <div style="font-size:12.5px;color:var(--muted);margin-bottom:6px">${isEn() ? `Holistic fit across your full profile (Domain affinity: ${cfs.domainScorePct || 0}%).` : `התאמה כללית לפרופיל המועמד שלך מכלל קורות החיים (התאמת תחום: ${cfs.domainScorePct || 0}%).`}</div>
        ${matched.length ? `<div class="tags" style="margin-bottom:6px">${matched.map((sk) => `<span class="tag kw">✓ <bdi dir="auto">${esc(sk)}</bdi></span>`).join("")}</div>` : ""}
        ${missing.length ? `<div class="tags"><span style="font-size:12px;color:var(--muted);font-weight:700">${isEn() ? "Watch out / prepare:" : "כדאי להתכונן / פערים:"}</span>${missing.map((sk) => `<span class="tag gap"><bdi dir="auto">${esc(sk)}</bdi></span>`).join("")}</div>` : ""}`;
    };
    renderModalFit();

    const renderModalCv = () => {
      const cvBox = document.getElementById("mCvBox");
      if (!cvBox) return;
      if (CV_DISABLED) {
        cvBox.style.display = "none";
        return;
      }
      cvBox.style.display = "block";
      if (GUEST_MODE) {
        cvBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:13px;color:var(--muted)">${esc(T("cv_empty_guest"))}</span><button type="button" class="btn sec sm" onclick="closeModal('applyModal');openAuthModal('register',T('auth_prompt_cvs'))">${esc(T("btn_open_auth"))}</button></div>`;
        return;
      }
      if (!CVS.length) {
        cvBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:13px;color:var(--muted)">${isEn() ? "No CVs uploaded yet — add one in your Profile." : 'אין עדיין קורות חיים — אפשר להוסיף מתוך הפרופיל שלך.'}</span><button type="button" class="btn sec sm" onclick="closeModal('applyModal');openProfileView('cvs')">📄 ${esc(T("ptab_cvs"))}</button></div>`;
        return;
      }
      cvBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
           <div style="flex:1;min-width:220px">
             <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:5px">${esc(T("modal_cv_title"))} ${m.isDefaultFallback ? (isEn() ? "(Default)" : "(ברירת מחדל)") : `(${m.cvConfidence}% ${esc(T("match_label"))})`}</div>
             <select id="mCvSelect" aria-label="בחירת קובץ קורות חיים">${CVS.map((c) => `<option value="${esc(c.id)}" ${selectedCv && c.id === selectedCv.id ? "selected" : ""}>${Number(c.is_default) === 1 ? "★ " : ""}${esc(c.filename)} (${esc(D(c.track_id || c.track_label))})</option>`).join("")}</select>
           </div>
           <button type="button" class="btn sec sm" id="mDlCvBtn">⬇️ PDF</button>
         </div>`;
      const sel = document.getElementById("mCvSelect");
      if (sel) sel.onchange = () => { selectedCv = CVS.find((c) => c.id === sel.value); renderOutreachPanel(); };
      const dl = document.getElementById("mDlCvBtn");
      if (dl) dl.onclick = () => selectedCv && downloadCv(selectedCv.id, selectedCv.filename);
    };
    renderModalCv();
    renderOutreachPanel();

    document.getElementById("mGoApply").onclick = () => {
      postToExtension({ type: "JOB_RADAR_PREPARE_APPLY", applyCtx: { job_id: j.id || "", url: j.url || "", company: j.company, title: j.title, intro, cv_filename: selectedCv?.filename || "" } });
      trackOutboundApply(j, selectedCv);
      window.open(j.url, "_blank", "noopener,noreferrer");
    };
    // Applicant Pre-Submit Verification Checklist
    const readyBar = document.getElementById("applyReadinessBar");
    if (readyBar) {
      const hasUrl = /^https?:\/\//i.test(String(j.url || ""));
      const hasProf = Boolean(p && (p.full_name || p.email || p.phone));
      const hasCv = Boolean(selectedCv);
      readyBar.innerHTML = `
        <span class="readiness-chip ${hasUrl ? "ok" : "warn"}">${hasUrl ? "✅" : "⚠️"} קישור הגשה ${m.quality.isDirectAts ? "ישיר מהמעסיק" : "מאומת"}</span>
        <span class="readiness-chip ${hasProf ? "ok" : "warn"}">${hasProf ? "✅" : "⚡"} פרטי מועמד ${hasProf ? "מוכנים להעתקה" : "חסרים במרכז הבקרה"}</span>
        <span class="readiness-chip ${hasCv ? "ok" : "warn"}">${hasCv ? "✅" : "📄"} קו"ח: ${hasCv ? esc(selectedCv.filename.slice(0, 26)) : "אופציונלי / ללא קו&quot;ח"}</span>`;
    }

    const mSaveToggle = document.getElementById("mSaveToggle");
    if (mSaveToggle) {
      const isSaved = j.stage === "saved";
      mSaveToggle.textContent = isSaved ? "✓ נשמר (בטל)" : "🔖 שמור לאחר כך";
      mSaveToggle.classList.toggle("saved", isSaved);
      mSaveToggle.onclick = async () => {
        await quickPatchJob(j.id, { stage: j.stage === "saved" ? "new" : "saved" });
        const nowSaved = j.stage === "saved";
        mSaveToggle.textContent = nowSaved ? "✓ נשמר (בטל)" : "🔖 שמור לאחר כך";
        mSaveToggle.classList.toggle("saved", nowSaved);
      };
    }

    const mDismissBtn = document.getElementById("mDismissForever");
    if (mDismissBtn) {
      mDismissBtn.onclick = async () => {
        closeModal("applyModal");
        await window.dismissJobForever(j.id);
      };
    }

    document.getElementById("mMarkApplied").onclick = async () => {
      await quickPatchJob(j.id, { stage: "applied", applied: true, chosen_cv_id: selectedCv?.id || "", sent_cv_id: selectedCv?.id || "", sent_cv_filename: selectedCv?.filename || "" });
      closeModal("applyModal");
    };

    document.getElementById("mStageSelect").innerHTML = CRM_STAGES.map((s) => `<option value="${s.id}" ${(j.stage || "new") === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("");
    document.getElementById("mFollowUpInput").value = j.follow_up_due_at || "";
    document.getElementById("mInterviewNotes").value = j.interview_notes || j.notes || "";
    document.getElementById("mSaveIntelBtn").onclick = async () => {
      await quickPatchJob(j.id, {
        stage: document.getElementById("mStageSelect").value,
        follow_up_due_at: document.getElementById("mFollowUpInput").value,
        interview_notes: document.getElementById("mInterviewNotes").value.trim(),
        sent_cv_id: j.sent_cv_id || selectedCv?.id || "",
        sent_cv_filename: j.sent_cv_filename || selectedCv?.filename || "",
      });
      closeModal("applyModal");
    };

    // Wire Share & Open-in-New-Tab + Similar Jobs inside Modal
    const mShareBtn = document.getElementById("mShareJobBtn");
    if (mShareBtn) mShareBtn.onclick = () => window.shareJob(j.id);
    const mTabLink = document.getElementById("mOpenTabLink");
    if (mTabLink) mTabLink.href = getJobShareUrl(j.id);

    const mSimSec = document.getElementById("mSimilarSection");
    const mSimList = document.getElementById("mSimilarList");
    if (mSimSec && mSimList && window.getSimilarJobs) {
      const sims = window.getSimilarJobs(j, JOBS, 4);
      if (sims.length) {
        mSimSec.style.display = "block";
        mSimList.innerHTML = sims.map((sj) => `
          <div class="m-sim-card" onclick="openApply('${esc(sj.id)}')">
            <div class="m-sim-title"><bdi dir="auto">${esc(localizeJobTitle(sj.title))}</bdi></div>
            <div class="m-sim-meta"><bdi dir="auto">${esc(sj.company)}</bdi> • <bdi dir="auto">${esc(localizeLocation(sj.location))}</bdi></div>
            <div class="m-sim-foot" onclick="event.stopPropagation()">
              <button type="button" class="btn sec sm" onclick="openApply('${esc(sj.id)}')">צפה</button>
              <div style="display:inline-flex;gap:4px">
                <button type="button" class="btn sec sm btn-share-mini" title="שתף" onclick="shareJob('${esc(sj.id)}')">🔗</button>
                <a class="btn sec sm btn-share-mini" href="${esc(getJobShareUrl(sj.id))}" target="_blank" rel="noopener noreferrer" title="פתח בלשונית נפרדת">⧉</a>
              </div>
            </div>
          </div>`).join("");
      } else {
        mSimSec.style.display = "none";
        mSimList.innerHTML = "";
      }
    }

    // Update URL cleanly so copying address bar also shares this exact job
    try {
      if (!ACTIVE_DETAIL_JOB_ID) {
        window.history.replaceState({ modalJobId: j.id }, "", `?job=${encodeURIComponent(j.id)}`);
      }
    } catch {}

    // By default BOTH circular drawers are collapsed so the popup opens straight to the job brief
    setModalDrawer(initialDrawer === "outreach" || initialDrawer === "intel" || initialDrawer === "notes" ? initialDrawer : "");
    const modal = document.getElementById("applyModal");
    modal.classList.add("open");
    document.getElementById("mGoApply")?.focus();
  };

  // ===== Dedicated Standalone Shareable Job Page (?job=<id>) with Similar Jobs & Back-to-Origin =====
  async function fetchSingleJobById(jobId) {
    const localHit = JOBS.find((x) => x.id === jobId || x.canonical_key === jobId);
    if (localHit) return localHit;
    try {
      const r = await fetch(`${DEFAULT_API_BASE}/api/jobs/public/${encodeURIComponent(jobId)}`);
      if (r.ok) {
        const d = await r.json();
        if (d && d.job) {
          if (!JOBS.some((x) => x.id === d.job.id)) JOBS.unshift(d.job);
          return d.job;
        }
      }
    } catch {}
    return null;
  }

  function renderJobDetailSimilar(targetJob) {
    const sec = document.getElementById("jdSimilarSection");
    const grid = document.getElementById("jdSimilarGrid");
    const sub = document.getElementById("jdSimilarSub");
    if (!sec || !grid || !window.getSimilarJobs || !targetJob) return;
    const sims = window.getSimilarJobs(targetJob, JOBS, 8);
    if (!sims.length) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "block";
    if (sub) sub.textContent = isEn() ? `${sims.length} similar openings` : `${sims.length} משרות דומות זמינות`;
    const distOrigin = USER_COORDS || getUserCity();
    const hideScore = CV_DISABLED || GUEST_MODE;
    const scoredSims = sims.map((sj) => ({
      ...sj,
      _m: scoreJob(sj, CV_DISABLED ? null : USER?.ai_profile, CV_DISABLED ? [] : CVS),
      _tax: window.classifyJobTaxonomy ? window.classifyJobTaxonomy(sj) : null
    }));
    grid.innerHTML = scoredSims.map((sj, i) => {
      const cardHtml = buildJobCardHtml(sj, i, distOrigin, hideScore, false);
      // Route clicks inside Similar Jobs grid to openJobDetailPage so "Back to Origin Job" works seamlessly!
      return cardHtml.replace(new RegExp(`onclick="openApply\\('${sj.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}'\\)"`, "g"), `onclick="openJobDetailPage('${esc(sj.id)}')"`);
    }).join("");
  }

  window.openJobDetailPage = async (jobId, opts = {}) => {
    if (!jobId) return;
    closeModal();
    if (opts.isOrigin || !ORIGIN_DETAIL_JOB_ID) ORIGIN_DETAIL_JOB_ID = jobId;
    ACTIVE_DETAIL_JOB_ID = jobId;

    document.getElementById("view-jobs")?.classList.remove("active");
    document.getElementById("view-profile")?.classList.remove("active");
    document.getElementById("view-job-detail")?.classList.add("active");
    document.getElementById("profileBtn")?.classList.remove("active");

    if (!opts.skipPush) {
      try { window.history.pushState({ detailJobId: jobId }, "", `?job=${encodeURIComponent(jobId)}`); } catch {}
    }

    const backOriginBtn = document.getElementById("jdBackOriginBtn");
    if (backOriginBtn) {
      const showBackOrig = Boolean(ORIGIN_DETAIL_JOB_ID && ORIGIN_DETAIL_JOB_ID !== jobId);
      backOriginBtn.style.display = showBackOrig ? "inline-flex" : "none";
      backOriginBtn.onclick = () => window.openJobDetailPage(ORIGIN_DETAIL_JOB_ID);
    }

    const mainCard = document.getElementById("jdMainCard");
    if (mainCard) {
      mainCard.innerHTML = `<div style="padding:28px;text-align:center;color:var(--muted)">⏳ טוען את פרטי המשרה...</div>`;
    }

    const j = await fetchSingleJobById(jobId);
    if (!j) {
      if (mainCard) {
        mainCard.innerHTML = `<div style="padding:28px;text-align:center">
          <h3 style="margin:0 0 8px">המשרה לא נמצאה או שכבר נסגרה</h3>
          <p style="color:var(--muted);margin:0 0 14px">ייתכן שהמשרה הוסרה מהלוח הפעיל — אפשר לצפות במאות המשרות הפתוחות בעמוד הראשי.</p>
          <button type="button" class="btn green" onclick="openJobsView(true)">🏠 עבור לכל המשרות הפתוחות</button>
        </div>`;
      }
      return;
    }

    document.title = `${j.title} — ${j.company} | Job Radar`;
    const shareUrl = getJobShareUrl(j.id);
    const copyBtn = document.getElementById("jdCopyLinkBtn");
    if (copyBtn) copyBtn.onclick = () => window.shareJob(j.id);
    const jdLoc = localizeLocation(j.location);
    const jdWm = localizeWorkMode(j.work_mode);
    const waBtn = document.getElementById("jdWhatsAppBtn");
    if (waBtn) waBtn.href = `https://wa.me/?text=${encodeURIComponent(`🎯 ${j.title} בחברת ${j.company} (${jdLoc})\n${shareUrl}`)}`;

    const m = scoreJob(j, CV_DISABLED ? null : USER?.ai_profile, CV_DISABLED ? [] : CVS);
    const tx = window.classifyJobTaxonomy ? window.classifyJobTaxonomy(j) : null;
    const brand = resolveCompanyBrand(j);
    const jdStyle = getCardVisualStyle(0);
    const jdVis = getCategoryVisual(j.domain, j, jdStyle);
    const jdBgLayer = buildCardBackgroundLayerHtml(j, brand, jdVis, jdStyle, { showImage: true });
    const dKm = computeDistanceKm(USER_COORDS || getUserCity(), j.location);
    const specs = extractCriticalSpecs(j);
    const ovBullets = splitBullets(jobOverviewText(j));
    const sumTxt = jobSummaryText(j);
    const ovItems = ovBullets.length ? ovBullets : (sumTxt ? [sumTxt] : [T("modal_no_details")]);
    const mustBullets = splitBullets(jobMustText(j));
    const niceBullets = splitBullets(jobNiceText(j));
    const reqSkills = String(j.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean);
    const niceSkills = String(j.nice_to_have_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean);
    const addedLbl = formatShortDate(j.first_seen_at || j.published_date);
    const safeUrl = /^https?:\/\//i.test(String(j.url || "")) ? j.url : "#";

    if (mainCard) {
      mainCard.innerHTML = `
        <div class="jd-hero-row card-top-hero${jdBgLayer ? " has-top-art" : ""}">
          ${jdBgLayer}
          <div class="card-top-hero-inner jd-hero-inner">
            <div class="jd-brand-wrap">
              <img class="jd-logo" src="${esc((jdStyle === "cartoon" && brand.cartoonUrl) ? brand.cartoonUrl : brand.logo)}" alt="${esc(j.company)}" onerror="this.onerror=null;this.src='assets/logo_mascot.png'" />
              <div>
                <h2 class="jd-title"><bdi dir="auto">${esc(localizeJobTitle(j.title))}</bdi></h2>
                <div class="jd-company-line"><bdi dir="auto">${esc(j.company)}</bdi> • <bdi dir="auto">${esc(jdLoc)}</bdi>${dKm !== null ? ` • 📍 ~${dKm} ${isEn() ? "km" : 'ק"מ'}` : ""}${jdWm ? ` • 🏠 <bdi dir="auto">${esc(jdWm)}</bdi>` : ""}</div>
                <div class="tags" style="margin-top:8px">
                  ${tx ? `<span class="tax-breadcrumb-pill">${tx.parentEmoji} ${esc(isEn() ? tx.parentLabelEn : tx.parentLabelHe)} › ${esc(isEn() ? tx.subLabelEn : tx.subLabelHe)}</span>` : ""}
                  ${addedLbl ? `<span class="added-date-pill">🆕 ${isEn() ? "Added" : "נוסף"} ${esc(addedLbl)}</span>` : ""}
                  ${j.original_date_source ? `<span class="tag">${esc(j.original_date_source)}</span>` : ""}
                  ${specs.map((sp) => `<span class="tag ${sp.cls}"><bdi dir="auto">${esc(sp.txt)}</bdi></span>`).join("")}
                </div>
              </div>
            </div>
            ${!(CV_DISABLED || GUEST_MODE) ? `<span class="simple-score-pill ${m.score >= TOP_MATCH_THRESHOLD ? "hi" : "mid"}" style="font-size:14px;padding:6px 12px">✨ ${m.score}% התאמה</span>` : ""}
          </div>
        </div>

        ${buildModalSourcesHtml(j)}

        <section class="brief-section">
          <h4 class="brief-title">${esc(T("modal_overview_title"))}</h4>
          <ul class="brief-list">${ovItems.map((it) => `<li><bdi dir="auto">${esc(it)}</bdi></li>`).join("")}</ul>
        </section>

        <section class="brief-section brief-must">
          <h4 class="brief-title">${esc(T("modal_must_title"))}</h4>
          ${mustBullets.length ? `<ul class="brief-list">${mustBullets.map((it) => `<li><bdi dir="auto">${esc(it)}</bdi></li>`).join("")}</ul>` : ""}
          ${reqSkills.length ? `<div class="tags" style="margin-top:6px">${reqSkills.map((sk) => `<span class="tag kw"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("")}</div>` : ""}
        </section>

        ${(niceBullets.length || niceSkills.length) ? `
        <section class="brief-section brief-nice">
          <h4 class="brief-title">${esc(T("modal_nice_title"))}</h4>
          ${niceBullets.length ? `<ul class="brief-list">${niceBullets.map((it) => `<li><bdi dir="auto">${esc(it)}</bdi></li>`).join("")}</ul>` : ""}
          ${niceSkills.length ? `<div class="tags" style="margin-top:6px">${niceSkills.map((sk) => `<span class="tag nice-tag"><bdi dir="ltr">${esc(sk)}</bdi></span>`).join("")}</div>` : ""}
        </section>` : ""}

        <div class="jd-cta-strip">
          <a class="btn green" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" onclick="trackOutboundApply(JOBS.find(x=>x.id==='${esc(j.id)}'), null)">🚀 פתח להגשה באתר המעסיק ↗</a>
          <button type="button" class="btn btn-save" onclick="quickPatchJob('${esc(j.id)}',{stage:'applied',applied:true})">✅ סמן כ"הגשתי"</button>
          <button type="button" class="btn btn-bookmark${j.stage === "saved" ? " saved" : ""}" onclick="quickPatchJob('${esc(j.id)}',{stage:'${j.stage === "saved" ? "new" : "saved"}'});openJobDetailPage('${esc(j.id)}',{skipPush:true})">${j.stage === "saved" ? "✓ נשמר" : "🔖 שמור לאחר כך"}</button>
          <button type="button" class="btn sec" onclick="shareJob('${esc(j.id)}')">🔗 העתק קישור לשיתוף</button>
          <button type="button" class="btn btn-dismiss" onclick="dismissJobForever('${esc(j.id)}');openJobsView(true)">🚫 אל תציג יותר</button>
        </div>`;
    }

    renderJobDetailSimilar(j);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.closeModal = (id) => {
    if (id) document.getElementById(id)?.classList.remove("open");
    else document.querySelectorAll(".modal-bg.open").forEach((m) => m.classList.remove("open"));
    if ((!id || id === "applyModal") && !ACTIVE_DETAIL_JOB_ID && window.location.search.includes("job=")) {
      try { window.history.replaceState({}, "", window.location.pathname); } catch {}
    }
    if (LAST_MODAL_TRIGGER && typeof LAST_MODAL_TRIGGER.focus === "function") {
      LAST_MODAL_TRIGGER.focus();
      LAST_MODAL_TRIGGER = null;
    }
  };

  document.querySelectorAll(".modal-bg").forEach((bg) => {
    bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(bg.id); });
  });

  // High-Velocity Keyboard Triage
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (["input", "textarea", "select"].includes((e.target?.tagName || "").toLowerCase())) { e.target.blur(); return; }
      closeModal();
      return;
    }
    if (document.getElementById("appSection").style.display === "none") return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (["input", "textarea", "select"].includes(tag)) return;
    if (document.querySelector(".modal-bg.open")) return;
    if (e.key === "/") {
      e.preventDefault();
      const s = document.getElementById("fSearch");
      if (s) { s.focus(); s.select(); }
      return;
    }

    const k = e.key.toLowerCase();
    if (e.key === "?") {
      LAST_MODAL_TRIGGER = document.activeElement;
      const km = document.getElementById("kbdModal");
      km.classList.add("open");
      km.querySelector("button")?.focus();
      return;
    }
    if (!document.getElementById("view-jobs")?.classList.contains("active")) return;
    if (!FILTERED_JOBS.length) return;

    if (k === "j") {
      ACTIVE_CARD_IDX = Math.min(FILTERED_JOBS.length - 1, ACTIVE_CARD_IDX + 1);
      setActiveCard(ACTIVE_CARD_IDX);
      document.querySelector(`.job-card[data-job-idx="${ACTIVE_CARD_IDX}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (k === "k") {
      ACTIVE_CARD_IDX = Math.max(0, ACTIVE_CARD_IDX - 1);
      setActiveCard(ACTIVE_CARD_IDX);
      document.querySelector(`.job-card[data-job-idx="${ACTIVE_CARD_IDX}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else {
      const job = FILTERED_JOBS[ACTIVE_CARD_IDX];
      if (!job) return;
      if (k === "s") quickPatchJob(job.id, { stage: job.stage === "saved" ? "new" : "saved" });
      else if (k === "a") openApply(job.id, "apply");
      else if (k === "h") openHideModal(job.id);
      else if (k === "o") {
        const cv = (CARD_CV_OVERRIDE[job.id] && CVS.find((c) => c.id === CARD_CV_OVERRIDE[job.id])) || job._m.bestCv;
        postToExtension({ type: "JOB_RADAR_PREPARE_APPLY", applyCtx: { job_id: job.id || "", url: job.url || "", company: job.company || "", title: job.title || "", intro: "", cv_filename: cv?.filename || "" } });
        trackOutboundApply(job, cv);
        window.open(job.url, "_blank", "noopener,noreferrer");
      }
      else if (k === "c") {
        const cv = (CARD_CV_OVERRIDE[job.id] && CVS.find((c) => c.id === CARD_CV_OVERRIDE[job.id])) || job._m.bestCv;
        if (cv) copyText(cv.filename, "שם קו\"ח מנצח");
      } else if (k === "d") {
        const cv = (CARD_CV_OVERRIDE[job.id] && CVS.find((c) => c.id === CARD_CV_OVERRIDE[job.id])) || job._m.bestCv;
        const out = generateOutreach(job, cv, USER?.profile, job._m);
        copyText(out.linkedinDm, "הודעת LinkedIn DM למגייס");
      } else if (["1", "2", "3"].includes(k)) {
        const cand = job._m.cvCandidates[parseInt(k, 10) - 1];
        if (cand) selectCardCv(job.id, cand.cv.id);
      }
    }
  });

  const kbdBtnEl = document.getElementById("kbdHelpBtn");
  if (kbdBtnEl) kbdBtnEl.onclick = () => {
    LAST_MODAL_TRIGGER = document.activeElement;
    const km = document.getElementById("kbdModal");
    if (km) { km.classList.add("open"); km.querySelector("button")?.focus(); }
  };

  // CV Vault Rendering & Search/Filter (Max 30) — Clear Hebrew Role Titles
  function renderCvs() {
    const el = document.getElementById("cvList");
    if (!el) return;
    if (GUEST_MODE) {
      el.innerHTML = `<div style="color:var(--muted);font-size:13.5px">${esc(T("cv_empty_guest"))}</div>`;
      return;
    }
    const q = (document.getElementById("cvSearch")?.value || "").trim().toLowerCase();
    const tf = document.getElementById("cvTrackFilter")?.value || "";

    const list = CVS.filter((cv) => {
      if (tf && cv.track_label !== tf) return false;
      if (q && !`${cv.filename} ${cv.track_label} ${D(cv.track_id || cv.track_label)} ${cv.keywords}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!list.length) {
      el.innerHTML = `<div style="color:var(--muted);font-size:13.5px">${CVS.length ? (isEn() ? "No CVs match your search." : "לא נמצאו קבצי קו\"ח לפי החיפוש.") : (isEn() ? "No CVs yet. Upload from your computer or import from Google Drive above." : "עדיין לא העלית קורות חיים. אפשר להעלות מהמחשב או לייבא מ-Google Drive למעלה.")}</div>`;
      return;
    }
    el.innerHTML = list.map((cv) => {
      const isDef = Number(cv.is_default) === 1;
      const statusBadge = cv.analysis_status === "DONE"
        ? `<span class="tag kw">${esc(T("cv_status_done"))}</span>`
        : (cv.analysis_status === "PENDING" ? `<span class="tag hot">${esc(T("cv_status_pending"))}</span>` : `<span class="tag">${esc(T("cv_status_local"))}</span>`);
      return `
        <div class="cv-item ${isDef ? "is-def" : ""}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <div style="font-weight:700;font-size:13.5px;word-break:break-word">📄 <bdi dir="ltr">${esc(cv.filename)}</bdi></div>
            ${isDef ? `<span class="tag cvdef">★ ${isEn() ? "Default" : "ברירת מחדל"}</span>` : `<button class="btn sec sm" onclick="setDefaultCv('${esc(cv.id)}')">☆ ${isEn() ? "Set Default" : "קבע כראשי"}</button>`}
          </div>
          <div style="font-size:11.5px;color:var(--muted);display:flex;gap:5px;flex-wrap:wrap;align-items:center">
            <span><bdi dir="ltr">${Math.round((cv.size_bytes || 0) / 1024)} KB</bdi> • ${esc((cv.uploaded_at || "").slice(0, 10))}</span>
            ${statusBadge}
            ${cv.drive_file_id ? `<span class="tag src">☁️ Google Drive</span>` : ""}
          </div>
          <label class="cv-role-lbl">${esc(T("cv_role_label"))}</label>
          <select aria-label="${esc(T("cv_role_label"))}" onchange="updateCvTrack('${esc(cv.id)}', this.value)">
            ${TRACKS.map((t) => `<option value="${esc(t.id)}" ${t.id === cv.track_id ? "selected" : ""}>${esc(D(t.id))}</option>`).join("")}
          </select>
          <div style="display:flex;gap:6px">
            <button class="btn sec sm" style="flex:1" onclick="downloadCv('${esc(cv.id)}','${esc(cv.filename)}')">⬇️ ${isEn() ? "Download PDF" : "הורד PDF"}</button>
            <button class="btn red sm" aria-label="${isEn() ? "Delete CV" : "מחק קובץ קורות חיים"}" onclick="deleteCv('${esc(cv.id)}')">🗑️</button>
          </div>
        </div>`;
    }).join("");
  }

  document.getElementById("cvSearch")?.addEventListener("input", renderCvs);
  document.getElementById("cvTrackFilter")?.addEventListener("change", renderCvs);

  window.setDefaultCv = async (id) => {
    await api(`/api/cvs/${id}/default`, { method: "PUT", body: "{}" });
    CVS.forEach((c) => { c.is_default = c.id === id ? 1 : 0; });
    toast("★ קורות חיים ברירת מחדל עודכנו!");
    renderAll();
  };

  window.updateCvTrack = async (id, trackId) => {
    const t = TRACKS.find((x) => x.id === trackId) || TRACKS[TRACKS.length - 1];
    await api("/api/cvs/" + id, { method: "PUT", body: JSON.stringify({ track_id: t.id, track_label: t.label, keywords: t.kw.join(", ") }) });
    const c = CVS.find((x) => x.id === id);
    if (c) { c.track_id = t.id; c.track_label = t.label; c.keywords = t.kw.join(", "); }
    populateFilterDropdowns();
    toast("✅ תחום קורות החיים עודכן!");
    renderAll();
  };

  window.downloadCv = async (id, filename) => {
    const rec = await window.LocalPdfVault.getPdfLocal(id);
    let blob = rec && rec.blob ? rec.blob : null;
    if (!blob) {
      try {
        toast("☁️ מוריד PDF מכספת Google Drive...");
        const r = await fetch(API_BASE.replace(/\/+$/, "") + `/api/cvs/${id}/download`, { headers: TOKEN ? { Authorization: "Bearer " + TOKEN } : {}, credentials: "include" });
        if (!r.ok) throw new Error("לא נמצא בכספת Drive");
        blob = await r.blob();
        await window.LocalPdfVault.savePdfLocal(id, filename, await blob.arrayBuffer()).catch(() => {});
      } catch (err) { toast("⚠️ " + err.message, "err"); return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  // Safe CV Delete with Undo Toast (in Demo) & Confirm (in Live API)
  window.deleteCv = async (id) => {
    const target = CVS.find((c) => c.id === id);
    if (!target) return;
    if (true) {
      if (!window.confirm(`למחוק את קובץ קורות החיים "${target.filename}"?`)) return;
      await api("/api/cvs/" + id, { method: "DELETE" });
      await window.LocalPdfVault.deletePdfLocal(id).catch(() => {});
      CVS = CVS.filter((c) => c.id !== id);
      toast("🗑️ קובץ קורות החיים נמחק");
      renderAll();
      return;
    }
    const idx = CVS.indexOf(target);
    CVS = CVS.filter((c) => c.id !== id);
    renderAll();
    toast(`🗑️ הוסר: ${target.filename}`, "ok", {
      label: "בטל",
      onClick: () => {
        CVS.splice(Math.min(idx, CVS.length), 0, target);
        renderAll();
        toast("↩️ קובץ קורות החיים שוחזר");
      }
    });
  };

  async function uploadFiles(files) {
    const st = document.getElementById("uploadStatus");
    const arr = [...files].filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (!arr.length) return;
    let ok = 0;
    for (const f of arr) {
      if (CVS.length + ok >= 30) { toast("הגעת למקסימום 30 קורות חיים", "err"); break; }
      st.textContent = `מעלה ${f.name} (${ok + 1}/${arr.length})...`;
      const t = detectTrackFromFilename(f.name);
      try {
        const cvId = crypto.randomUUID();
        const buf = await f.arrayBuffer();
        await window.LocalPdfVault.savePdfLocal(cvId, f.name, buf);
        if (true) {
          const fd = new FormData();
          fd.append("file", f); fd.append("id", cvId);
          fd.append("track_id", t.id); fd.append("track_label", t.label); fd.append("keywords", t.kw.join(", "));
          await api("/api/cvs/upload", { method: "POST", body: fd });
        } else {
          CVS.push({ id: cvId, filename: f.name, track_id: t.id, track_label: t.label, keywords: t.kw.join(", "), anti_keywords: "", is_default: CVS.length === 0 ? 1 : 0, analysis_status: "LOCAL_ONLY", size_bytes: buf.byteLength, uploaded_at: new Date().toISOString() });
        }
        ok++;
      } catch (e) { toast(e.message, "err"); }
    }
    st.textContent = "";
    toast(`✅ הועלו בהצלחה ${ok} קבצי PDF לכספת!`);
    await loadCvs();
    populateFilterDropdowns();
    renderAll();
  }

  // Profile View Navigation & Internal Sub-Tabs (v11.0)
  document.getElementById("profileBtn")?.addEventListener("click", () => window.openProfileView("crm"));
  document.getElementById("backToJobsBtn")?.addEventListener("click", () => window.openJobsView());
  document.getElementById("brandHomeBtn")?.addEventListener("click", () => window.openJobsView());
  document.getElementById("brandHomeBtn")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); window.openJobsView(); }
  });
  document.querySelectorAll(".ptab").forEach((btn) => {
    btn.onclick = () => setProfileSubTab(btn.dataset.ptab);
  });

  let __searchDebounceTimer = null;
  ["fSearch", "fSort", "fMinScore", "fDomain", "fLevel", "fStage", "fLocation", "fRadiusCity", "fRadiusKm", "fScope", "fWorkMode", "fSource", "fCompany", "fMaxAge", "fLang", "tDirectOnly", "tHideAgency", "tHideGhosts", "tSearchFullText", "tNoGpaGate"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "fSearch") {
      el.addEventListener("input", () => {
        clearTimeout(__searchDebounceTimer);
        __searchDebounceTimer = setTimeout(renderJobs, 120);
      });
      el.addEventListener("change", renderJobs);
    } else {
      el.addEventListener("input", renderJobs);
      el.addEventListener("change", renderJobs);
    }
  });

  // AI JSON Validator & Saver
  function parseAiTextarea() {
    let raw = document.getElementById("aiJsonInput").value.trim();
    raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    return JSON.parse(raw);
  }

  document.getElementById("aiJsonFile").onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      document.getElementById("aiJsonInput").value = await f.text();
      document.getElementById("previewAiBtn").click();
      toast("📂 קובץ " + f.name + " נטען!");
    } catch (err) { toast("שגיאה: " + err.message, "err"); }
    e.target.value = "";
  };

  document.getElementById("previewAiBtn").onclick = () => {
    const box = document.getElementById("aiPreviewBox");
    try {
      const obj = parseAiTextarea();
      const topDoms = Object.entries(obj.domain_weights || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
      box.innerHTML = `<div class="bars-box" style="color:var(--text)"><div>✅ <b>JSON תקני!</b> מיומנויות ליבה: <b>${(obj.core_skills || []).length}</b> • מילות מפתח: <b>${(obj.positive_keywords || []).length}</b> • פערים: <b>${(obj.missing_skills_or_dealbreakers || []).length}</b></div><div class="tags" style="margin-top:6px">${topDoms.map(([d, v]) => `<span class="tag kw">${esc(d)}: <bdi dir="ltr">${v}%</bdi></span>`).join("")}</div></div>`;
      toast("✅ ה-JSON תקני ומוכן לשמירה!");
    } catch (e) {
      box.innerHTML = `<div class="bars-box" style="color:var(--red-text)">❌ שגיאת תחביר JSON: ${esc(e.message)}</div>`;
      toast("שגיאת JSON", "err");
    }
  };

  document.getElementById("saveAiProfileBtn").onclick = async () => {
    try {
      const parsed = parseAiTextarea();
      await api("/api/auth/ai-profile", { method: "PUT", body: JSON.stringify(parsed) });
      USER.ai_profile = parsed;
      updateAiStatusBadge();
      await loadCvs();
      renderAll();
      toast("✅ פרופיל ה-AI נשמר וכל המשרות חושבו מחדש!");
    } catch (e) { toast("❌ שגיאה: " + e.message, "err"); }
  };

  // Dropzone
  const dz = document.getElementById("dropzone"), fi = document.getElementById("cvFileInput");
  dz.onclick = () => fi.click();
  dz.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fi.click(); } };
  fi.onchange = (e) => uploadFiles(e.target.files);
  dz.ondragover = (e) => { e.preventDefault(); dz.style.background = "rgba(59,130,246,0.18)"; };
  dz.ondragleave = () => { dz.style.background = "rgba(59,130,246,0.06)"; };
  dz.ondrop = (e) => { e.preventDefault(); dz.style.background = "rgba(59,130,246,0.06)"; uploadFiles(e.dataTransfer.files); };

  // Profile, Extended v10.0.1 Q&A Bank, Settings & Extension Sync
  let V10_QA_BANK = [];
  try { V10_QA_BANK = JSON.parse(localStorage.getItem("jr_v10_qa_bank") || "[]"); } catch {}

  function renderWebQaBank() {
    const list = document.getElementById("qaBankList");
    if (!list) return;
    list.replaceChildren();
    if (!V10_QA_BANK.length) {
      const em = document.createElement("div");
      em.style.cssText = "font-size:12px;color:var(--muted)";
      em.textContent = "התוסף כולל כבר 22 שאלות ברירת מחדל (אישור עבודה, ויזה, אונ' פתוחה, זמינות, פרטיות וכו'). הוסף כאן כללים אישיים נוספים לסנכרון.";
      list.append(em);
      return;
    }
    V10_QA_BANK.forEach((rule, idx) => {
      const row = document.createElement("div");
      row.className = "step-item";
      row.style.justifyContent = "space-between";
      const txt = document.createElement("div");
      txt.style.fontSize = "12px";
      txt.textContent = `💬 ${rule.labelHe || rule.id} → EN: ${rule.answer?.text || ""} | HE: ${rule.answer?.textHe || ""}`;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn sec sm";
      del.textContent = "🗑";
      del.onclick = () => {
        V10_QA_BANK.splice(idx, 1);
        try { localStorage.setItem("jr_v10_qa_bank", JSON.stringify(V10_QA_BANK)); } catch {}
        renderWebQaBank();
      };
      row.append(txt, del);
      list.append(row);
    });
  }
  window.__setV10QaBank = (arr) => {
    V10_QA_BANK = Array.isArray(arr) ? arr : [];
    try { localStorage.setItem("jr_v10_qa_bank", JSON.stringify(V10_QA_BANK)); } catch {}
    renderWebQaBank();
  };
  renderWebQaBank();

  const saveQaBtn = document.getElementById("saveQaRuleBtn");
  if (saveQaBtn) {
    saveQaBtn.onclick = () => {
      const kw = (document.getElementById("qaKeywords")?.value || "").trim();
      const en = (document.getElementById("qaAnswerEn")?.value || "").trim();
      const he = (document.getElementById("qaAnswerHe")?.value || "").trim();
      if (!kw || (!en && !he)) { toast("⚠️ נא למלא מילות מפתח ותשובה", "err"); return; }
      const tokens = kw.split(",").map((s) => s.trim()).filter(Boolean);
      V10_QA_BANK.unshift({
        id: "web_" + Date.now(),
        category: "meta",
        labelHe: tokens[0],
        controlTypes: ["text", "textarea", "select", "radio", "combobox", "number"],
        keywordsHe: tokens.filter((w) => /[\u0590-\u05FF]/.test(w)),
        keywordsEn: tokens.filter((w) => !/[\u0590-\u05FF]/.test(w)),
        regex: [],
        answer: { text: en || he, textHe: he || en, selectAliases: [en, he].filter(Boolean) },
        autoFillAllowed: true,
        priority: 86,
        source: "web_settings"
      });
      try { localStorage.setItem("jr_v10_qa_bank", JSON.stringify(V10_QA_BANK)); } catch {}
      document.getElementById("qaKeywords").value = "";
      document.getElementById("qaAnswerEn").value = "";
      document.getElementById("qaAnswerHe").value = "";
      renderWebQaBank();
      toast("✅ הכלל נוסף! לחץ 'סנכרן לתוסף הכרום' להפעלה.");
    };
  }

  function getCopilotSettingsFromForm() {
    const dial = document.querySelector('input[name="automationDial"]:checked')?.value || "copilot";
    return {
      automationDial: dial,
      mode3Enabled: dial === "safe_auto",
      alertMinScore: Number(document.getElementById("alertMinScore")?.value || 75),
      pollIntervalMin: Number(document.getElementById("alertPollInterval")?.value || 15),
      quietStart: document.getElementById("alertQuietStart")?.value || "22:00",
      quietEnd: document.getElementById("alertQuietEnd")?.value || "08:00",
      mode3DailyCap: Number(document.getElementById("mode3DailyCap")?.value || 10),
      alertDirectOnly: Boolean(document.getElementById("alertDirectOnly")?.checked)
    };
  }

  function getProfileFromForm() {
    return {
      full_name: document.getElementById("pName").value.trim(),
      email: document.getElementById("pEmail").value.trim(),
      phone: document.getElementById("pPhone").value.trim(),
      city: document.getElementById("pCity").value.trim(),
      linkedin: document.getElementById("pLinkedin").value.trim(),
      github: document.getElementById("pGithub").value.trim(),
      portfolio: document.getElementById("pPortfolio").value.trim(),
      university: document.getElementById("pUni").value.trim(),
      intro_template: document.getElementById("pIntro").value.trim(),
      degree: (document.getElementById("pDegree")?.value || "").trim(),
      gpa: (document.getElementById("pGpa")?.value || "").trim(),
      semesters_left: (document.getElementById("pSemestersLeft")?.value || "").trim(),
      graduation_year: (document.getElementById("pGraduationYear")?.value || "").trim(),
      work_auth: document.getElementById("pWorkAuth")?.value || "",
      notice_period: document.getElementById("pNoticePeriod")?.value || "",
      salary_expect: (document.getElementById("pSalaryExpect")?.value || "").trim(),
      availability: document.getElementById("pAvailability")?.value || "",
      relocation_hybrid: Boolean(document.getElementById("pRelocation")?.checked),
      qa_bank: V10_QA_BANK,
      copilot_settings: getCopilotSettingsFromForm(),
      ui_mood: CURRENT_MOOD,
      top_match_threshold: TOP_MATCH_THRESHOLD,
      saved_search_slots: SAVED_SEARCH_SLOTS
    };
  }
  document.getElementById("saveProfileBtn").onclick = async () => {
    const profile = getProfileFromForm();
    if (USER && TOKEN) {
      await api("/api/auth/profile", { method: "PUT", body: JSON.stringify(profile) });
      USER.profile = profile;
    }
    try { localStorage.setItem("jr_v10_profile_cache", JSON.stringify(profile)); } catch {}
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
    toast("💾 הפרופיל המורחב והגדרות התוסף נשמרו ומסונכרנים!");
  };
  document.getElementById("syncExtBtn").onclick = () => {
    const profile = getProfileFromForm();
    const appliedJobs = Array.isArray(JOBS)
      ? JOBS.filter((j) => j.applied).map((j) => ({ job_id: j.id, url: j.url, title: j.title, company: j.company, applied_at: (j.applied_at || "").slice(0, 10), sent_cv: j.sent_cv_filename || "" }))
      : [];
    const syncedCvs = Array.isArray(CVS)
      ? CVS.slice(0, 30).map((c) => ({ id: c.id, filename: c.filename, drive_file_id: c.drive_file_id || "", is_default: Boolean(Number(c.is_default || 0) === 1 || c.is_default === true), size_bytes: Number(c.size_bytes || 0), track_id: c.track_id || "", analysis_status: c.analysis_status || "" }))
      : [];
    postToExtension({
      type: "JOB_RADAR_SYNC_ALL",
      profile,
      qa_bank: V10_QA_BANK.length ? V10_QA_BANK : null,
      settings: {
        ...getCopilotSettingsFromForm(),
        userCity: getUserCity(),
        userCoords: USER_COORDS,
        alertMaxDistanceKm: parseInt(document.getElementById("fRadiusKm")?.value || "45", 10) || 45,
        alertWorkModes: [...SELECTED_WORK_MODES],
        alertLevels: [...SELECTED_LEVELS],
        uiMood: CURRENT_MOOD,
        uiTheme: document.documentElement.getAttribute("data-theme") || "light"
      },
      applied_jobs: appliedJobs,
      hide_rules: HIDE_RULES,
      search_presets: SEARCH_PRESETS,
      synced_cvs: syncedCvs,
      auth_token: TOKEN,
      api_base: API_BASE
    });
    toast("⚡ פקודת סנכרון מלאה (v10.5.0) נשלחה לתוסף הכרום");
  };

  const batchBtn = document.getElementById("startBatchBtn");
  if (batchBtn) {
    batchBtn.onclick = () => {
      const srcList = (Array.isArray(FILTERED_JOBS) && FILTERED_JOBS.length) ? FILTERED_JOBS : JOBS;
      const pool = (Array.isArray(srcList) ? srcList : []).filter((j) => !j.applied && !j.hidden && j.url).slice(0, 10);
      if (!pool.length) { toast("⚠️ אין משרות פעילות להרצה בסבב", "err"); return; }
      postToExtension({
        type: "JOB_RADAR_START_BATCH",
        jobs: pool.map((j) => ({
          job_id: j.id,
          title: j.title,
          company: j.company,
          url: j.url,
          recommended_cv: j._m?.bestCv?.filename || ""
        }))
      });
      toast(`🚀 שולח ${pool.length} משרות לתור ההגשה בתוסף הכרום...`);
    };
  }

  const syncNowBtnEl = document.getElementById("syncNowBtn");
  if (syncNowBtnEl) syncNowBtnEl.onclick = async () => {
    syncNowBtnEl.textContent = "⏳...";
    try {
      const r = await api("/api/sync/gemini", { method: "POST", body: "{}" });
      toast(`🔄 +${r.inserted} / ${r.merged}`);
      await loadJobs();
    } catch (e) { toast(e.message, "err"); }
    syncNowBtnEl.textContent = "🔄";
  };

  document.getElementById("logoutBtn").onclick = async () => {
    await api("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => {});
    TOKEN = "";
    localStorage.removeItem("jr_token");
    await initGuestMode();
    toast(isEn() ? "Signed out. Viewing as Guest." : "התנתקת בהצלחה. עברת לצפייה כאורח.");
  };

  // v10.0 Clean Auth Modal & Hardened Form Handler
  let AUTH_TAB = "login";
  function setAuthTab(mode) {
    AUTH_TAB = mode === "register" ? "register" : "login";
    const isReg = AUTH_TAB === "register";
    const tL = document.getElementById("authTabLogin");
    const tR = document.getElementById("authTabRegister");
    const nameWrap = document.getElementById("authNameWrap");
    const loginBtn = document.getElementById("loginBtn");
    const regBtn = document.getElementById("registerBtn");
    const passInp = document.getElementById("authPass");
    const sub = document.getElementById("authSubtitle");
    if (tL) { tL.classList.toggle("active", !isReg); tL.setAttribute("aria-selected", String(!isReg)); }
    if (tR) { tR.classList.toggle("active", isReg); tR.setAttribute("aria-selected", String(isReg)); }
    if (nameWrap) nameWrap.style.display = isReg ? "flex" : "none";
    if (loginBtn) loginBtn.style.display = isReg ? "none" : "inline-flex";
    if (regBtn) regBtn.style.display = isReg ? "inline-flex" : "none";
    if (passInp) passInp.setAttribute("autocomplete", isReg ? "new-password" : "current-password");
    if (sub) {
      sub.setAttribute("data-i18n", isReg ? "auth_sub_register" : "auth_sub_login");
      sub.textContent = T(isReg ? "auth_sub_register" : "auth_sub_login");
    }
    const msg = document.getElementById("authMsg");
    if (msg) msg.textContent = "";
  }

  window.openAuthModal = (tab = "login", promptMsg = "") => {
    setAuthTab(tab);
    const pb = document.getElementById("authPromptBanner");
    if (pb) {
      if (promptMsg) { pb.textContent = promptMsg; pb.style.display = "block"; }
      else { pb.style.display = "none"; }
    }
    const m = document.getElementById("authModal");
    if (m) {
      m.classList.add("open");
      setTimeout(() => document.getElementById(tab === "register" ? "authName" : "authEmail")?.focus(), 40);
    }
  };

  async function doAuth(endpoint) {
    API_BASE = DEFAULT_API_BASE;
    try { localStorage.setItem("jr_api_base", DEFAULT_API_BASE); } catch {}
    const msg = document.getElementById("authMsg");
    const email = (document.getElementById("authEmail")?.value || "").trim();
    const password = document.getElementById("authPass")?.value || "";
    const name = (document.getElementById("authName")?.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (msg) msg.textContent = isEn() ? "Please enter a valid email address." : "אנא הזן כתובת אימייל תקינה.";
      return;
    }
    if (password.length < 8 || password.length > 128) {
      if (msg) msg.textContent = isEn() ? "Password must be 8–128 characters." : "הסיסמה חייבת להיות באורך 8 עד 128 תווים.";
      return;
    }
    if (msg) msg.textContent = "";
    const activeBtn = document.getElementById(endpoint.includes("register") ? "registerBtn" : "loginBtn");
    if (activeBtn) activeBtn.disabled = true;
    try {
      const res = await api(endpoint, {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          invite_code: (document.getElementById("authInvite")?.value || "").trim(),
        }),
      });
      TOKEN = res.token;
      localStorage.setItem("jr_token", TOKEN);
      closeModal("authModal");
      await initApp();
      toast(endpoint.includes("register")
        ? (isEn() ? "✅ Account created! Welcome email sent." : "✅ החשבון נוצר בהצלחה! נשלח מייל אישור.")
        : (isEn() ? "✅ Welcome back!" : "✅ התחברת בהצלחה!"));
    } catch (e) {
      if (msg) msg.textContent = e.message;
    } finally {
      if (activeBtn) activeBtn.disabled = false;
    }
  }

  document.getElementById("authForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    doAuth(AUTH_TAB === "register" ? "/api/auth/register" : "/api/auth/login");
  });
  document.getElementById("authTabLogin")?.addEventListener("click", () => setAuthTab("login"));
  document.getElementById("authTabRegister")?.addEventListener("click", () => setAuthTab("register"));
  document.getElementById("openAuthBtn")?.addEventListener("click", () => window.openAuthModal("login"));
  document.getElementById("guestAuthCta")?.addEventListener("click", () => window.openAuthModal("register"));
  document.getElementById("guestControlCenterBtn")?.addEventListener("click", () => window.openProfileView("customize"));
  document.getElementById("togglePassVisBtn")?.addEventListener("click", () => {
    const p = document.getElementById("authPass");
    const btn = document.getElementById("togglePassVisBtn");
    if (!p) return;
    const show = p.type === "password";
    p.type = show ? "text" : "password";
    if (btn) btn.textContent = show ? "🙈" : "👁️";
  });

  // v9.9 Optional CV Mode Toggle + Skip Button
  function applyCvDisabledUi() {
    const chk = document.getElementById("cvDisableToggle");
    const box = document.getElementById("cvVaultBox");
    if (chk) chk.checked = CV_DISABLED;
    if (box) box.classList.toggle("cv-vault-muted", CV_DISABLED);
  }
  applyCvDisabledUi();
  document.getElementById("cvDisableToggle")?.addEventListener("change", (e) => {
    CV_DISABLED = Boolean(e.target.checked);
    try { localStorage.setItem("jr_cv_disabled", CV_DISABLED ? "1" : "0"); } catch {}
    applyCvDisabledUi();
    renderAll();
    toast(CV_DISABLED ? T("cv_disabled_toast") : T("cv_enabled_toast"));
  });
  document.getElementById("cvSkipToJobsBtn")?.addEventListener("click", () => {
    window.openJobsView();
  });

  // v9.9 Direct Google Drive PDF Import
  document.getElementById("importDriveBtn")?.addEventListener("click", async () => {
    const urlInp = document.getElementById("driveUrlInput");
    const nameInp = document.getElementById("driveFileNameInput");
    const st = document.getElementById("driveImportStatus");
    const btn = document.getElementById("importDriveBtn");
    const driveUrl = (urlInp?.value || "").trim();
    const customName = (nameInp?.value || "").trim();
    if (!driveUrl) {
      if (st) st.textContent = isEn() ? "Please paste a Google Drive PDF link or File ID." : "אנא הדבק קישור קובץ PDF מ-Google Drive או מזהה קובץ.";
      return;
    }
    if (CV_DISABLED) {
      CV_DISABLED = false;
      try { localStorage.setItem("jr_cv_disabled", "0"); } catch {}
      applyCvDisabledUi();
    }
    if (btn) btn.disabled = true;
    if (st) st.textContent = T("drive_importing");
    try {
      const tGuess = detectTrackFromFilename(customName || "Drive_CV.pdf");
      if (false) {
        const fakeName = customName || "GoogleDrive_CV_Demo.pdf";
        CVS.unshift({
          id: "drv-" + Date.now(),
          filename: fakeName.endsWith(".pdf") ? fakeName : fakeName + ".pdf",
          drive_file_id: "demo_drive_id",
          analysis_status: "PENDING",
          track_id: tGuess.id,
          track_label: tGuess.label,
          keywords: tGuess.kw.join(", "),
          anti_keywords: "",
          is_default: CVS.length === 0 ? 1 : 0,
          size_bytes: 94208,
          uploaded_at: new Date().toISOString(),
        });
        renderAll();
        if (st) st.textContent = T("drive_import_ok", fakeName);
        toast(T("drive_import_ok", fakeName));
      } else {
        const res = await api("/api/cvs/import-drive", {
          method: "POST",
          body: JSON.stringify({
            drive_url: driveUrl,
            filename: customName,
            track_id: tGuess.id,
            track_label: tGuess.label,
            keywords: tGuess.kw.join(", "),
          }),
        });
        await loadCvs();
        renderAll();
        const fname = res.cv?.filename || customName || "CV.pdf";
        if (st) st.textContent = T("drive_import_ok", fname);
        toast(T("drive_import_ok", fname));
      }
      if (urlInp) urlInp.value = "";
      if (nameInp) nameInp.value = "";
    } catch (e) {
      if (st) st.textContent = T("drive_import_err", e.message);
      toast(T("drive_import_err", e.message), "err");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  window.onJobRadarLangChange = () => {
    if (typeof applyMood === 'function') applyMood(CURRENT_MOOD, false);
    if (typeof renderControlCenterHidden === 'function') renderControlCenterHidden();
    if (typeof updateTopMatchUI === 'function') updateTopMatchUI();
    if (typeof renderSavedSlotsUI === 'function') renderSavedSlotsUI();
    setAuthTab(AUTH_TAB);
    populateFilterDropdowns();
    renderAll();
  };

  const apiInp = document.getElementById("apiBaseInput");
  if (apiInp) apiInp.value = DEFAULT_API_BASE;
  if (TOKEN) {
    initApp().catch(() => {
      TOKEN = "";
      localStorage.removeItem("jr_token");
      initGuestMode();
    });
  } else {
    initGuestMode();
  }

  // Post-Apply Return Prompt (tracks outbound ATS clicks & prompts on tab return)
  function trackOutboundApply(job, cv) {
    try {
      sessionStorage.setItem("jr_pending_apply", JSON.stringify({
        id: job.id,
        title: job.title,
        company: job.company,
        cvId: cv?.id || "",
        cvFilename: cv?.filename || "",
        openedAt: Date.now()
      }));
    } catch {}
  }

  function dismissPostApplyBanner() {
    const b = document.getElementById("postApplyBanner");
    if (b) b.style.display = "none";
    try { sessionStorage.removeItem("jr_pending_apply"); } catch {}
  }
  window.dismissPostApplyBanner = dismissPostApplyBanner;

  window.confirmPostApply = async (action) => {
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem("jr_pending_apply") || "null"); } catch {}
    dismissPostApplyBanner();
    if (!pending) return;
    if (action === "applied") {
      await quickPatchJob(pending.id, {
        stage: "applied",
        applied: true,
        chosen_cv_id: pending.cvId || "",
        sent_cv_id: pending.cvId || "",
        sent_cv_filename: pending.cvFilename || ""
      });
      toast(`✅ סומן כ"הגשתי" ב-${pending.company} + תזכורת Follow-Up ל-7 ימים!`);
    } else if (action === "saved") {
      await quickPatchJob(pending.id, { stage: "saved" });
      toast(`📌 המשרה ב-${pending.company} נשמרה לאחר כך`);
    } else if (action === "dismiss") {
      await window.dismissJobForever(pending.id);
    }
  };

  function checkPendingApplyReturn() {
    if (document.visibilityState === "hidden") return;
    if (document.getElementById("appSection")?.style.display === "none") return;
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem("jr_pending_apply") || "null"); } catch {}
    if (!pending || Date.now() - (pending.openedAt || 0) < 3000) return;
    const job = JOBS.find((x) => x.id === pending.id);
    if (!job || job.applied || job.stage === "applied") { dismissPostApplyBanner(); return; }
    const b = document.getElementById("postApplyBanner");
    if (!b) return;
    b.innerHTML = `
      <div class="pa-text">🚀 חזרת מאתר ההגשה של <b>${esc(pending.company)}</b> (<bdi dir="auto">${esc(pending.title)}</bdi>) — האם הגשת מועמדות?</div>
      <div class="pa-actions">
        <button class="btn btn-save sm" onclick="confirmPostApply('applied')">✅ כן, הגשתי (שמור במעקב)</button>
        <button class="btn btn-bookmark sm" onclick="confirmPostApply('saved')">🔖 שמור לאחר כך</button>
        <button class="btn btn-dismiss sm" onclick="confirmPostApply('dismiss')">🚫 אל תציג יותר</button>
        <button class="btn btn-cancel sm" onclick="dismissPostApplyBanner()">ביטול</button>
      </div>`;
    b.style.display = "flex";
  }
  document.addEventListener("visibilitychange", checkPendingApplyReturn);
  window.addEventListener("focus", checkPendingApplyReturn);

  /* ==========================================================================
     JOB RADAR v13.0.0 — 5-MOOD ENGINE & CONTROL CENTER MODULES
     ========================================================================== */
  let MOOD_PREVIEW_SEED = 0;

  function applyMood(moodId, persist = true) {
    const catalog = window.MOOD_CATALOG || {};
    const validId = catalog[moodId] ? moodId : "calm";
    CURRENT_MOOD = validId;
    document.documentElement.dataset.mood = validId;
    const meta = catalog[validId];

    const qe = document.getElementById("moodQuickEmoji");
    const ql = document.getElementById("moodQuickLabel");
    if (qe && meta) qe.textContent = meta.emoji;
    if (ql && meta) ql.textContent = isEn() ? meta.name_en : meta.name_he;

    const heroImg = document.getElementById("moodHeroImg");
    const heroBadge = document.getElementById("moodHeroBadge");
    const heroSub = document.getElementById("moodHeroSub");
    const assets = window.MOOD_ASSETS?.[validId];
    const fallbackHero = validId === "mix"
      ? `assets/moods/${["calm","fun","art","work","people"][Math.floor(Date.now() / 60000) % 5]}/hero.webp`
      : (validId === "company" ? "assets/moods/work/hero.webp" : `assets/moods/${validId}/hero.webp`);
    if (heroImg) heroImg.src = assets?.hero || fallbackHero;
    if (heroBadge && meta) heroBadge.textContent = isEn() ? meta.hero_badge_en : meta.hero_badge_he;
    if (heroSub && meta) heroSub.textContent = isEn() ? meta.tagline_en : meta.tagline_he;

    const ccE = document.getElementById("ccMoodEmoji");
    const ccN = document.getElementById("ccMoodName");
    if (ccE && meta) ccE.textContent = meta.emoji;
    if (ccN && meta) ccN.textContent = isEn() ? meta.name_en : meta.name_he;

    renderMoodPopoversAndChips();
    renderMoodStudio();
    if (typeof renderCustomizeTab === "function") renderCustomizeTab();

    if (persist) {
      try { localStorage.setItem("jr_mood", validId); } catch {}
      if (!GUEST_MODE && USER) {
        USER.profile = { ...(USER.profile || {}), ui_mood: validId };
        api("/api/auth/profile", { method: "PUT", body: JSON.stringify(USER.profile) }).catch(() => {});
      }
      if (JOBS.length) renderJobs();
      if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
    }
  }
  window.applyMood = applyMood;

  function renderMoodPopoversAndChips() {
    const catalog = window.MOOD_CATALOG || {};
    const moods = Object.values(catalog);
    const pop = document.getElementById("moodPopover");
    if (pop) {
      pop.innerHTML = moods.map((m) => `
        <button type="button" class="mood-pop-item${m.id === CURRENT_MOOD ? " active" : ""}" role="menuitem" onclick="applyMood('${m.id}', true); document.getElementById('moodPopover').style.display='none';">
          <span class="mood-pop-emoji">${m.emoji}</span>
          <span class="mood-pop-meta">
            <strong>${esc(isEn() ? m.name_en : m.name_he)}</strong>
            <small>${esc(isEn() ? m.tagline_en : m.tagline_he)}</small>
          </span>
          <span class="mood-pop-dots">${m.swatches.slice(0, 3).map((c) => `<i style="background:${c}"></i>`).join("")}</span>
        </button>`).join("");
    }
    const chips = document.getElementById("moodHeroChips");
    if (chips) {
      chips.innerHTML = moods.map((m) => `
        <button type="button" class="mood-chip-btn${m.id === CURRENT_MOOD ? " active" : ""}" onclick="applyMood('${m.id}', true)">
          ${m.emoji} ${esc(isEn() ? m.name_en : m.name_he)}
        </button>`).join("");
    }
  }

  function renderMoodStudio() {
    const grid = document.getElementById("moodStudioGrid");
    const catalog = window.MOOD_CATALOG || {};
    const assetsMap = window.MOOD_ASSETS || {};
    const baseMoodIds = ["calm", "fun", "art", "work", "people"];
    if (grid) {
      grid.innerHTML = Object.values(catalog).map((m) => {
        const isAct = m.id === CURRENT_MOOD;
        let thumbHtml = "";
        let countLabel = isEn() ? "100 images" : "100 תמונות";
        if (m.id === "mix") {
          countLabel = isEn() ? "500 mixed" : "500 משולבות";
          const quad = ["calm", "fun", "art", "people"].map((id) => assetsMap[id]?.hero || `assets/moods/${id}/hero.webp`);
          thumbHtml = `<div class="mood-studio-collage">${quad.map((s) => `<img src="${esc(s)}" alt="" loading="lazy" />`).join("")}</div>`;
        } else if (m.id === "company") {
          const logoCount = Object.keys(COMPANY_LOGOS || {}).length || 140;
          countLabel = isEn() ? `${logoCount}+ logos` : `${logoCount}+ חברות`;
          thumbHtml = `<div class="mood-studio-company-thumb"><img src="assets/logo_mascot.png" alt="${esc(isEn() ? m.name_en : m.name_he)}" loading="lazy" /><div class="mini-brands"><span>WIZ</span><span>CKP</span><span>MND</span><span>NVDA</span></div></div>`;
        } else {
          const heroSrc = assetsMap[m.id]?.hero || `assets/moods/${m.id}/hero.webp`;
          thumbHtml = `<img src="${esc(heroSrc)}" alt="${esc(isEn() ? m.name_en : m.name_he)}" loading="lazy" />`;
        }
        return `
          <div class="mood-studio-card${isAct ? " active" : ""}" role="button" tabindex="0" aria-pressed="${isAct}" onclick="applyMood('${m.id}', true)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();applyMood('${m.id}',true);}">
            <div class="mood-studio-thumb">
              ${thumbHtml}
              ${isAct ? `<span class="mood-studio-active-badge">${isEn() ? "✓ Active Mood" : "✓ אווירה פעילה"}</span>` : ""}
            </div>
            <div class="mood-studio-body">
              <div class="mood-studio-title">
                <span>${m.emoji} ${esc(isEn() ? m.name_en : m.name_he)}</span>
                <span class="pill" style="font-size:11px">${countLabel}</span>
              </div>
              <p class="mood-studio-desc">${esc(isEn() ? m.tagline_en : m.tagline_he)}</p>
              <div class="mood-studio-foot">
                <div class="mood-swatches">${m.swatches.map((c) => `<i style="background:${c}"></i>`).join("")}</div>
                <span style="font-size:12px;font-weight:700;color:var(--accent-text)">${isAct ? (isEn() ? "Active now" : "פעיל כעת") : (isEn() ? "Activate →" : "הפעל אווירה →")}</span>
              </div>
            </div>
          </div>`;
      }).join("");
    }

    const gal = document.getElementById("moodPreviewGallery");
    if (gal) {
      const domLabels = {
        dev: "פיתוח תוכנה", cyber: "סייבר SOC", it: "IT ורשתות", qa: "QA ואוטומציה",
        web: "Fullstack", cloud: "DevOps וענן", embedded: "Embedded", data: "Data & AI",
        grc: "GRC & IAM", product: "הייטק ותל אביב", career: "אווירת קריירה"
      };
      if (CURRENT_MOOD === "company") {
        const entries = Object.entries(COMPANY_LOGOS || {}).slice(0, 11);
        gal.innerHTML = entries.map(([slug, info]) => {
          const nm = (info && (info.name || info.company_name)) || slug;
          const col = (info && info.brand_color) || "#0d9488";
          const dom = (info && (info.domain || info.official_domain)) || "";
          const logoUrl = (info && info.logo_url && info.logo_url !== "mascot") ? info.logo_url : (dom ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(dom)}&sz=128` : "assets/logo_mascot.png");
          return `<div class="mood-gal-item company-gal-tile" style="background:linear-gradient(135deg,${esc(col)}22,${esc(col)}55)">
            <img src="${esc(logoUrl)}" alt="${esc(nm)}" loading="lazy" onerror="this.onerror=null;this.src='assets/logo_mascot.png';" />
            <span class="mood-gal-lbl">${esc(nm)}</span>
          </div>`;
        }).join("") + `<div class="mood-gal-item company-gal-tile" style="background:linear-gradient(135deg,#0d948822,#f59e0b33)">
          <img src="assets/logo_mascot.png" alt="חברה חסויה" loading="lazy" />
          <span class="mood-gal-lbl">${isEn() ? "Confidential (Mascot)" : "חברה חסויה (סמל)"}</span>
        </div>`;
      } else if (CURRENT_MOOD === "mix") {
        const items = [];
        const domKeys = Object.keys(domLabels);
        domKeys.forEach((dk, idx) => {
          const moodPick = baseMoodIds[(idx + MOOD_PREVIEW_SEED) % baseMoodIds.length];
          const arr = assetsMap[moodPick]?.domains?.[dk];
          if (Array.isArray(arr) && arr.length) {
            items.push({ src: arr[(MOOD_PREVIEW_SEED + idx) % arr.length], lbl: `${domLabels[dk]} · ${catalog[moodPick]?.emoji || ""}` });
          }
        });
        gal.innerHTML = items.map((it) => `
          <div class="mood-gal-item">
            <img src="${esc(it.src)}" alt="${esc(it.lbl)}" loading="lazy" />
            <span class="mood-gal-lbl">${esc(it.lbl)}</span>
          </div>`).join("");
      } else {
        const pack = assetsMap[CURRENT_MOOD];
        if (pack && pack.domains) {
          const items = [];
          for (const [dk, arr] of Object.entries(pack.domains)) {
            if (!Array.isArray(arr) || !arr.length) continue;
            const pick = arr[(MOOD_PREVIEW_SEED + dk.length) % arr.length];
            items.push({ src: pick, lbl: domLabels[dk] || dk });
          }
          gal.innerHTML = items.map((it) => `
            <div class="mood-gal-item">
              <img src="${esc(it.src)}" alt="${esc(it.lbl)}" loading="lazy" />
              <span class="mood-gal-lbl">${esc(it.lbl)}</span>
            </div>`).join("");
        }
      }
    }
  }

  function updateControlCenterKpis() {
    const visibleJobs = JOBS.filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES));
    const trackedJobs = JOBS.filter((j) => ["saved", "applied", "screen", "interview", "offer"].includes(j.stage || (j.applied ? "applied" : "new")));
    const hiddenJobsOnly = JOBS.filter((j) => j.hidden && !HIDE_RULES.some((r) => r.rule_type === "job_fingerprint" && matchesJobFingerprint(j, r.value)));
    const totalHiddenEntries = HIDE_RULES.length + hiddenJobsOnly.length;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setTxt("ccKpiLive", visibleJobs.length);
    setTxt("ccKpiTracked", trackedJobs.length);
    setTxt("ccKpiHidden", totalHiddenEntries);
    setTxt("ccKpiCvs", CVS.length);
    setTxt("hiddenCountTab", totalHiddenEntries);
    setTxt("crmCountTab", trackedJobs.length);
    setTxt("cvsCountTab", CVS.length);
  }

  function renderControlCenterHidden() {
    const listEl = document.getElementById("ccHiddenList");
    const restoreAllBtn = document.getElementById("restoreAllHiddenBtn");
    if (!listEl) return;

    const q = (document.getElementById("hiddenSearchInput")?.value || "").trim().toLowerCase();
    const entries = [];

    for (const r of HIDE_RULES) {
      if (r.rule_type === "job_fingerprint") {
        const fp = parseJobDismissFingerprint(r.value) || {};
        const title = fp.tl || fp.t || "משרה מוסתרת";
        const comp = fp.cl || fp.c || "ללא שם חברה";
        entries.push({
          kind: "rule",
          id: r.id,
          badge: "🚫 מודעה חסומה (מכל מקור)",
          title,
          meta: `${comp}${fp.s ? ` • מקור: ${fp.s}` : ""}${r.created_at ? ` • ${String(r.created_at).slice(0, 10)}` : ""}`,
          searchHay: `${title} ${comp} ${fp.s || ""}`.toLowerCase(),
        });
      } else {
        const typeLbl = r.rule_type === "company" ? "🏢 חברה חסומה" : (r.rule_type === "agency" ? "🛑 חברות השמה" : "🔑 מילת מפתח");
        entries.push({
          kind: "rule",
          id: r.id,
          badge: typeLbl,
          title: r.value,
          meta: `חוק סינון פעיל${r.created_at ? ` • ${String(r.created_at).slice(0, 10)}` : ""}`,
          searchHay: `${r.value} ${r.rule_type}`.toLowerCase(),
        });
      }
    }

    // Also include legacy hidden jobs without a job_fingerprint rule
    for (const j of JOBS) {
      if (!j.hidden) continue;
      if (HIDE_RULES.some((r) => r.rule_type === "job_fingerprint" && matchesJobFingerprint(j, r.value))) continue;
      entries.push({
        kind: "job",
        id: j.id,
        badge: "🙈 משרה מוסתרת",
        title: j.title || "משרה",
        meta: `${j.company || ""}${j.hide_reason ? ` • סיבה: ${j.hide_reason}` : ""}`,
        searchHay: `${j.title || ""} ${j.company || ""} ${j.hide_reason || ""}`.toLowerCase(),
      });
    }

    if (restoreAllBtn) restoreAllBtn.style.display = entries.length ? "inline-flex" : "none";
    const filtered = q ? entries.filter((e) => e.searchHay.includes(q)) : entries;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="cc-empty-state">
        <div style="font-size:28px;margin-bottom:6px">✨</div>
        <b>${entries.length ? "לא נמצאו תוצאות לחיפוש זה" : "אין כרגע מודעות מוסתרות או חוקי חסימה"}</b>
        <p style="margin:6px 0 0;font-size:13px">כל מודעה שתלחץ עליה "🚫 אל תציג יותר" תישמר כאן ותיחסם אוטומטית מכל מקור.</p>
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map((e) => `
      <div class="cc-hidden-item">
        <div class="cc-hidden-item-main">
          <div class="cc-hidden-item-title">
            <span class="cc-rule-pill">${esc(e.badge)}</span>
            <bdi dir="auto">${esc(e.title)}</bdi>
          </div>
          <div class="cc-hidden-item-meta"><bdi dir="auto">${esc(e.meta)}</bdi></div>
        </div>
        <button type="button" class="btn btn-bookmark sm" onclick="${e.kind === "rule" ? `deleteHideRule('${esc(e.id)}')` : `restoreHiddenJob('${esc(e.id)}')`}">${isEn() ? "↩️ Restore" : "↩️ החזר ללוח"}</button>
      </div>`).join("");
  }

  window.restoreHiddenJob = async (jobId) => {
    const j = JOBS.find((x) => x.id === jobId);
    if (!j) return;
    j.hidden = false;
    j.hide_reason = "";
    if (!GUEST_MODE) {
      await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: false, hide_reason: "" }) }).catch(() => {});
    }
    toast("↩️ המשרה הוחזרה ללוח המשרות");
    renderAll();
  };

  // Wire Mood Switcher Popover & Control Center interactive controls
  const moodQuickBtn = document.getElementById("moodQuickBtn");
  const moodPopover = document.getElementById("moodPopover");
  if (moodQuickBtn && moodPopover) {
    moodQuickBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = moodPopover.style.display === "block";
      moodPopover.style.display = isOpen ? "none" : "block";
      moodQuickBtn.setAttribute("aria-expanded", String(!isOpen));
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#moodSwitcherWrap")) {
        moodPopover.style.display = "none";
        moodQuickBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && moodPopover.style.display === "block") {
        moodPopover.style.display = "none";
        moodQuickBtn.setAttribute("aria-expanded", "false");
        moodQuickBtn.focus();
      }
    });
  }

  document.getElementById("openMoodStudioBtn")?.addEventListener("click", () => window.openProfileView("mood"));
  document.getElementById("ccActiveMoodPill")?.addEventListener("click", () => setProfileSubTab("mood"));
  document.getElementById("shuffleMoodPreviewBtn")?.addEventListener("click", () => {
    MOOD_PREVIEW_SEED = (MOOD_PREVIEW_SEED + 1) % 9;
    renderMoodStudio();
  });
  document.getElementById("hiddenSearchInput")?.addEventListener("input", () => renderControlCenterHidden());
  document.getElementById("addHideRuleBtn")?.addEventListener("click", async () => {
    const rt = document.getElementById("newRuleTypeSelect")?.value || "company";
    const inp = document.getElementById("newRuleValueInput");
    const val = rt === "agency" ? "agency" : (inp?.value || "").trim();
    if (!val) { toast("יש להזין ערך לחוק החסימה", "err"); return; }
    if (!GUEST_MODE) {
      const res = await api("/api/hide-rules", { method: "POST", body: JSON.stringify({ rule_type: rt, value: val }) }).catch(() => ({}));
      if (res.rule && !HIDE_RULES.some((r) => r.id === res.rule.id)) HIDE_RULES.unshift(res.rule);
    } else {
      if (!HIDE_RULES.some((r) => r.rule_type === rt && String(r.value || "").toLowerCase() === val.toLowerCase())) {
        HIDE_RULES.unshift({ id: "local_" + crypto.randomUUID(), rule_type: rt, value: val, created_at: new Date().toISOString() });
        saveGuestHideRules(HIDE_RULES);
      }
    }
    if (inp) inp.value = "";
    toast(isEn() ? "🚫 Hide rule added" : "🚫 חוק החסימה נוסף בהצלחה");
    renderAll();
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
  });
  document.getElementById("newRuleValueInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); document.getElementById("addHideRuleBtn")?.click(); }
  });
  document.getElementById("restoreAllHiddenBtn")?.addEventListener("click", async () => {
    const rulesCopy = [...HIDE_RULES];
    for (const r of rulesCopy) {
      if (!GUEST_MODE) await api(`/api/hide-rules/${r.id}`, { method: "DELETE" }).catch(() => {});
    }
    HIDE_RULES = [];
    if (GUEST_MODE) saveGuestHideRules([]);
    for (const j of JOBS) {
      if (j.hidden) {
        j.hidden = false;
        j.hide_reason = "";
        if (!GUEST_MODE) await api(`/api/jobs/${j.id}/state`, { method: "POST", body: JSON.stringify({ hidden: false, hide_reason: "" }) }).catch(() => {});
      }
    }
    toast("↩️ כל המודעות המוסתרות וחוקי החסימה שוחזרו");
    renderAll();
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
  });

  // ===== v14.0 Graphical CRM (Zero-Jitter 360° Ring + Funnel + Sortable Table + Kanban) =====
  function renderCrmViews() {
    document.querySelectorAll(".crm-vbtn").forEach((b) => b.classList.toggle("active", b.dataset.crmView === CRM_VIEW_MODE));
    document.getElementById("crmGraphicWrap")?.classList.toggle("active", CRM_VIEW_MODE === "graphic");
    document.getElementById("crmTableWrap")?.classList.toggle("active", CRM_VIEW_MODE === "table");
    document.getElementById("kanbanBoard")?.classList.toggle("active", CRM_VIEW_MODE === "kanban");
    renderKanban();
    const scored = getScoredJobs();
    const analytics = computeFunnelAnalytics(scored, CVS);
    renderCrmGraphic(scored, analytics);
    renderCrmTable(scored);
  }
  document.querySelectorAll(".crm-vbtn").forEach((b) => {
    b.addEventListener("click", () => {
      CRM_VIEW_MODE = b.dataset.crmView || "graphic";
      try { localStorage.setItem("jr_crm_view", CRM_VIEW_MODE); } catch {}
      renderCrmViews();
    });
  });

  function renderCrmGraphic(scored, analytics) {
    const host = document.getElementById("crmGraphicWrap");
    if (!host) return;
    const f = analytics.funnel;
    const ringStages = [
      { id: "saved", label: "שמורות", color: "#3b82f6", cnt: f.saved },
      { id: "applied", label: "הוגשו", color: "#f59e0b", cnt: Math.max(0, f.applied - f.screen - f.interview - f.offer - f.rejected - f.ghosted) },
      { id: "screen", label: "שיחה טלפונית", color: "#8b5cf6", cnt: f.screen },
      { id: "interview", label: "ראיון טכני", color: "#06b6d4", cnt: f.interview },
      { id: "offer", label: "הצעה 🎉", color: "#10b981", cnt: f.offer },
      { id: "rejected", label: "דחייה", color: "#ef4444", cnt: f.rejected },
      { id: "ghosted", label: "Ghosted", color: "#94a3b8", cnt: f.ghosted }
    ];
    const total = ringStages.reduce((s, x) => s + x.cnt, 0);
    const R = 82, C = 2 * Math.PI * R;
    let offset = 0;
    const arcs = total > 0 ? ringStages.filter((x) => x.cnt > 0).map((s) => {
      const len = (s.cnt / total) * C;
      const svgSeg = `<circle class="crm-ring-seg" cx="110" cy="110" r="${R}" fill="none" stroke="${s.color}" stroke-width="22" stroke-linecap="butt" stroke-dasharray="${Math.max(1, len - 2)} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 110 110)" data-lbl="${esc(s.label)}" data-cnt="${s.cnt}" />`;
      offset += len;
      return svgSeg;
    }).join("") : "";

    const baseApp = Math.max(1, f.applied);
    const funnelRows = [
      { label: "🔖 שמורות למעקב", val: f.saved, pct: total ? Math.round((f.saved / total) * 100) : 0, grad: "linear-gradient(90deg,#3b82f6,#60a5fa)" },
      { label: "🚀 הוגשו", val: f.applied, pct: f.applied ? 100 : 0, grad: "linear-gradient(90deg,#f59e0b,#fbbf24)" },
      { label: "📞 שיחה טלפונית", val: f.screen, pct: Math.round((f.screen / baseApp) * 100), grad: "linear-gradient(90deg,#8b5cf6,#a78bfa)" },
      { label: "💻 ראיון טכני", val: f.interview, pct: Math.round((f.interview / baseApp) * 100), grad: "linear-gradient(90deg,#06b6d4,#22d3ee)" },
      { label: "🎉 הצעה", val: f.offer, pct: Math.round((f.offer / baseApp) * 100), grad: "linear-gradient(90deg,#059669,#34d399)" }
    ];

    host.innerHTML = `
      <div class="crm-graphic-grid">
        <div class="crm-ring-card">
          <h3 style="margin:0 0 12px;text-align:center">🎯 התפלגות שלבי המעקב</h3>
          <div class="crm-ring-wrap">
            <svg class="crm-ring-svg" viewBox="0 0 220 220" role="img" aria-label="גרף התפלגות מעקב הגשות">
              <circle cx="110" cy="110" r="${R}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="22"></circle>
              ${arcs}
            </svg>
            <div class="crm-ring-center">
              <b id="crmRingVal">${total}</b>
              <span id="crmRingLbl">סה"כ במעקב</span>
            </div>
          </div>
          <div class="crm-legend-grid">
            ${ringStages.map((s) => `<span class="crm-legend-chip"><i class="crm-legend-dot" style="background:${s.color}"></i>${esc(s.label)} (${s.cnt})</span>`).join("")}
          </div>
        </div>
        <div class="crm-funnel-card">
          <h3 style="margin:0 0 14px">📈 משפך המרה חי (מההגשה עד ההצעה)</h3>
          ${funnelRows.map((r) => `
            <div class="crm-funnel-row">
              <div class="crm-funnel-head"><span>${esc(r.label)}</span><span>${r.val} (${r.pct}%)</span></div>
              <div class="crm-funnel-track"><div class="crm-funnel-fill" style="width:${Math.min(100, Math.max(r.val ? 4 : 0, r.pct))}%;background:${r.grad}"></div></div>
            </div>`).join("")}
          ${total === 0 ? `<div class="cc-empty-state" style="margin-top:14px;padding:16px">שמור משרה או סמן שהגשת — והגרף יתמלא מיד בצבעים חיים!</div>` : ""}
        </div>
      </div>`;

    host.querySelectorAll(".crm-ring-seg").forEach((seg) => {
      seg.addEventListener("mouseenter", () => {
        const v = document.getElementById("crmRingVal"), l = document.getElementById("crmRingLbl");
        if (v) v.textContent = seg.dataset.cnt || "0";
        if (l) l.textContent = seg.dataset.lbl || "";
        host.querySelectorAll(".crm-ring-seg").forEach((o) => { o.style.opacity = o === seg ? "1" : "0.45"; });
      });
    });
    const svg = host.querySelector(".crm-ring-svg");
    if (svg) svg.addEventListener("mouseleave", () => {
      const v = document.getElementById("crmRingVal"), l = document.getElementById("crmRingLbl");
      if (v) v.textContent = String(total);
      if (l) l.textContent = 'סה"כ במעקב';
      host.querySelectorAll(".crm-ring-seg").forEach((o) => { o.style.opacity = "1"; });
    });
  }

  function renderCrmTable(scored) {
    const host = document.getElementById("crmTableWrap");
    if (!host) return;
    const rows = scored.filter((j) => !j.hidden && (j.stage || (j.applied ? "applied" : "new")) !== "new");
    if (!rows.length) {
      host.innerHTML = `<div class="box cc-empty-state">אין עדיין משרות במעקב. לחץ "🔖 שמור" או "הגשתי" על משרה כדי שתופיע כאן.</div>`;
      return;
    }
    host.innerHTML = `<div class="box table-wrap"><table class="data-table">
      <thead><tr><th>משרה</th><th>חברה</th><th>התאמה</th><th>שלב</th><th>תאריך הגשה</th><th>Follow-Up</th><th>פעולות</th></tr></thead>
      <tbody>${rows.map((j) => {
        const st = j.stage || (j.applied ? "applied" : "new");
        return `<tr>
          <td><b><bdi dir="auto">${esc(j.title)}</bdi></b></td>
          <td><bdi dir="auto">${esc(j.company)}</bdi></td>
          <td><bdi dir="ltr">${j._m.score}%</bdi></td>
          <td><select style="padding:4px 6px;font-size:11.5px" onchange="quickPatchJob('${esc(j.id)}',{stage:this.value})">${CRM_STAGES.map((opt) => `<option value="${opt.id}" ${opt.id === st ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}</select></td>
          <td>${esc((j.applied_at || "").slice(0, 10) || "—")}</td>
          <td>${esc(j.follow_up_due_at || "—")}</td>
          <td style="white-space:nowrap"><button class="btn sec sm" onclick="openApply('${esc(j.id)}','intel')">📝</button> <a class="btn sec sm" href="${esc(/^https?:\/\//i.test(j.url || "") ? j.url : "#")}" target="_blank" rel="noopener noreferrer">↗</a></td>
        </tr>`;
      }).join("")}</tbody></table></div>`;
  }

  // ===== v14.1 Card Studio, First-Added Date Filter, Pinned Filters, Saved Presets & Location Popover =====
  const CARD_TOGGLE_DEFS = [
    ["showImage", "🖼️ תמונת כרטיס / לוגו חברה"],
    ["showTaxonomy", "🧭 תחום › תת-קטגוריה"],
    ["showAddedDate", "🆕 תגית תאריך הוספה"],
    ["showMatchScore", "✨ ציון התאמה (%)"],
    ["showMetaPills", "📍 מרחק, ניסיון, אופן עבודה"],
    ["showOverview", "🎯 מה כוללת המשרה"],
    ["showMustReqs", "✅ דרישות חובה"],
    ["showTechTags", "🛠️ תגיות טכנולוגיות"],
    ["showProfileFit", "🧠 פירוט התאמה לפרופיל"],
    ["showCvBadge", '📄 קו"ח מומלץ'],
    ["showSourceBar", "🔗 קישור מקור ומפרסם"],
    ["showBtnApply", "⚡ כפתור הגשה ופרטים"],
    ["showBtnSave", "🔖 כפתור שמור"],
    ["showBtnDismiss", "🚫 כפתור אל תציג"]
  ];
  const PIN_DEFS = [
    ["tracks", "🎯 עיגולי תחומים ותתי-קטגוריות"],
    ["levels", "🎓 עיגולי רמות (סטודנט/מתמחה/ג'וניור)"],
    ["work_mode", "🏠 עיגולי אופן עבודה (מרחוק/היברידי/משרד)"],
    ["first_seen", "🆕 עיגולי תאריך הוספה ללוח"]
  ];
  const FIRST_SEEN_DEFS = [
    [0, "הכל"],
    [1, "🆕 היום (24 ש')"],
    [3, "3 ימים"],
    [7, "שבוע"],
    [30, "חודש"]
  ];
  const LEVEL_DEFS = [
    ["student", "🎓 סטודנט"],
    ["intern", "🌱 מתמחה / Intern"],
    ["entry", "🚀 ללא ניסיון (0)"],
    ["junior01", "⚡ ג'וניור (שנה 1)"],
    ["junior12", "💼 ג'וניור (עד שנתיים)"]
  ];
  const WORK_DEFS = [
    ["remote", "🏠 מרחוק"],
    ["hybrid", "🔀 היברידי"],
    ["onsite", "🏢 משרד"]
  ];
  const REGION_DEFS = [
    ["center", "מרכז ות\"א"],
    ["shfela", "שפלה ולוד"],
    ["sharon", "שרון והרצליה"],
    ["jerusalem", "ירושלים"],
    ["north", "צפון וחיפה"],
    ["south", "דרום וב\"ש"],
    ["remote", "מרחוק"]
  ];

  function renderMultiPillSet(hostId, defs, setObj, onToggle) {
    const el = document.getElementById(hostId);
    if (!el) return;
    el.innerHTML = defs.map(([k, lbl]) => `<button type="button" class="multi-pill${setObj.has(k) ? " active" : ""}" data-k="${k}">${esc(lbl)}</button>`).join("");
    el.querySelectorAll(".multi-pill").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k;
        if (setObj.has(k)) setObj.delete(k); else setObj.add(k);
        syncMultiPillUI();
        onToggle();
      };
    });
  }
  function renderFirstSeenChips() {
    for (const hostId of ["fFirstSeenChips", "pinnedFirstSeenChips"]) {
      const el = document.getElementById(hostId);
      if (!el) continue;
      el.innerHTML = FIRST_SEEN_DEFS.map(([days, lbl]) => `<button type="button" class="multi-pill${FIRST_SEEN_DAYS === days ? " active" : ""}" data-days="${days}">${esc(lbl)}</button>`).join("");
      el.querySelectorAll(".multi-pill").forEach((b) => {
        b.onclick = () => {
          FIRST_SEEN_DAYS = parseInt(b.dataset.days || "0", 10) || 0;
          renderFirstSeenChips();
          renderJobs();
        };
      });
    }
  }
  function syncMultiPillUI() {
    renderMultiPillSet("fLevelChips", LEVEL_DEFS, SELECTED_LEVELS, renderJobs);
    renderMultiPillSet("pinnedLevelChips", LEVEL_DEFS, SELECTED_LEVELS, renderJobs);
    renderMultiPillSet("fWorkChips", WORK_DEFS, SELECTED_WORK_MODES, renderJobs);
    renderMultiPillSet("pinnedWorkChips", WORK_DEFS, SELECTED_WORK_MODES, renderJobs);
    renderMultiPillSet("fRegionChips", REGION_DEFS, SELECTED_REGIONS, renderJobs);
    renderFirstSeenChips();
    const tc = document.getElementById("simpleTrackChips");
    if (tc) tc.style.display = "flex";
    document.querySelectorAll("#pinnedQuickRow .pinned-group").forEach((g) => {
      g.style.display = PINNED_FILTERS.includes(g.dataset.pin) ? "flex" : "none";
    });
    updatePrimaryFilterTilesUI();
  }

  function syncDensityButtons() {
    document.querySelectorAll("#layoutPresetSwitch .preset-card-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.density === GRID_DENSITY);
    });
    document.querySelectorAll("#detailLevelSwitch .preset-card-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.detail === DETAIL_LEVEL);
    });
    const maxSel = document.getElementById("cardMaxReqsSelect");
    if (maxSel) maxSel.value = String(CARD_CONFIG.maxMustReqs || 3);
  }

  window.__jrApplyCardPreset = (presetKey) => {
    const p = CARD_PRESETS[presetKey];
    if (!p) return;
    if (["tldr", "focused", "detailed"].includes(presetKey)) {
      DETAIL_LEVEL = presetKey;
      try { localStorage.setItem("jr_detail_level_v145", DETAIL_LEVEL); } catch {}
    }
    CARD_CONFIG = { ...p };
    try { localStorage.setItem("jr_card_config_v145", JSON.stringify(CARD_CONFIG)); } catch {}
    syncDensityButtons();
    renderCustomizeTab();
    if (JOBS.length) renderJobs();
  };

  window.__jrMoveBlock = (key, dir) => {
    const idx = CARD_BLOCK_ORDER.indexOf(key);
    if (idx < 0) return;
    const next = idx + dir;
    if (next < 0 || next >= CARD_BLOCK_ORDER.length) return;
    const copy = [...CARD_BLOCK_ORDER];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    CARD_BLOCK_ORDER = copy;
    try { localStorage.setItem("jr_card_order_v14", JSON.stringify(CARD_BLOCK_ORDER)); } catch {}
    renderSampleCardPreview();
    if (JOBS.length) renderJobs();
  };

  window.__jrToggleBlock = (key, show) => {
    const meta = BLOCK_META[key];
    if (!meta || !meta.cfgKey) return;
    CARD_CONFIG[meta.cfgKey] = Boolean(show);
    if (key === "taxonomy") CARD_CONFIG.showAddedDate = Boolean(show);
    if (key === "actions") { CARD_CONFIG.showBtnSave = Boolean(show); CARD_CONFIG.showBtnDismiss = Boolean(show); }
    CARD_CONFIG.ultraMinimal = false;
    try { localStorage.setItem("jr_card_config_v143", JSON.stringify(CARD_CONFIG)); } catch {}
    syncDensityButtons();
    renderCustomizeTab();
    if (JOBS.length) renderJobs();
  };

  function renderHiddenBlocksTray() {
    const tray = document.getElementById("hiddenBlocksTray");
    if (!tray) return;
    const hidden = DEFAULT_BLOCK_ORDER.filter((k) => {
      const m = BLOCK_META[k];
      return m && m.cfgKey && !CARD_CONFIG[m.cfgKey];
    });
    if (!hidden.length) {
      tray.innerHTML = `<div class="hidden-blocks-title">✅ כל רכיבי הכרטיס מוצגים כעת — לחץ "👁️ הסתר" על כל רכיב למעלה כדי להסיר אותו.</div>`;
      return;
    }
    tray.innerHTML = `<div class="hidden-blocks-title">➕ רכיבים מוסתרים — לחץ כדי להחזיר לכרטיס:</div>
      <div class="hidden-blocks-pills">${hidden.map((k) => `<button type="button" class="restore-block-pill" onclick="window.__jrToggleBlock('${k}', true)">➕ ${esc(BLOCK_META[k].label)}</button>`).join("")}</div>`;
  }

  function syncVisualStyleButtons() {
    document.querySelectorAll("#visualStyleSwitch .vs-btn, #visualStyleExtraSwitch .vs-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.bgmode === BG_MODE);
    });
  }

  function renderCustomizeTab() {
    syncDensityButtons();
    syncVisualStyleButtons();
    const list = document.getElementById("cardTogglesList");
    if (list) {
      list.innerHTML = CARD_TOGGLE_DEFS.map(([k, lbl]) => `
        <label class="builder-toggle"><span>${esc(lbl)}</span><input type="checkbox" data-ck="${k}" ${CARD_CONFIG[k] ? "checked" : ""} /></label>`).join("");
      list.querySelectorAll("input[data-ck]").forEach((inp) => {
        inp.onchange = () => {
          CARD_CONFIG[inp.dataset.ck] = inp.checked;
          CARD_CONFIG.ultraMinimal = false;
          STUDIO_PREVIEW_MODE = "card";
          try { localStorage.setItem("jr_card_config_v145", JSON.stringify(CARD_CONFIG)); } catch {}
          syncDensityButtons();
          renderSampleCardPreview();
          if (JOBS.length) renderJobs();
        };
      });
    }
    const pinHost = document.getElementById("pinFiltersChecklist");
    if (pinHost) {
      pinHost.innerHTML = PIN_DEFS.map(([k, lbl]) => `
        <label class="builder-toggle"><span>${esc(lbl)}</span><input type="checkbox" data-pk="${k}" ${PINNED_FILTERS.includes(k) ? "checked" : ""} /></label>`).join("");
      pinHost.querySelectorAll("input[data-pk]").forEach((inp) => {
        inp.onchange = () => {
          const pk = inp.dataset.pk;
          if (inp.checked && !PINNED_FILTERS.includes(pk)) PINNED_FILTERS.push(pk);
          if (!inp.checked) PINNED_FILTERS = PINNED_FILTERS.filter((x) => x !== pk);
          try { localStorage.setItem("jr_pinned_filters_v14", JSON.stringify(PINNED_FILTERS)); } catch {}
          syncMultiPillUI();
        };
      });
    }
    renderSampleCardPreview();
    renderSearchPresetsUI();
  }

  function setStudioPreviewMode(mode) {
    STUDIO_PREVIEW_MODE = mode === "page" ? "page" : "card";
    document.querySelectorAll("#studioPreviewModeSwitch .spm-btn").forEach((b) => {
      const act = b.dataset.pmode === STUDIO_PREVIEW_MODE;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", String(act));
    });
    const lbl = document.getElementById("studioPreviewBadgeLbl");
    if (lbl) {
      lbl.textContent = STUDIO_PREVIEW_MODE === "page"
        ? "🖥️ תצוגת עמוד לדוגמה — ככה הלוח נראה בפריסה שבחרת (לחץ על עריכת כרטיסייה לסידור שדות)"
        : "👆 תצוגה חיה במקביל — לחץ ▲ / ▼ / 👁️ או גרור ⋮⋮ לסידור רכיבים";
    }
    const tray = document.getElementById("hiddenBlocksTray");
    if (tray) tray.style.display = STUDIO_PREVIEW_MODE === "page" ? "none" : "";
    renderSampleCardPreview();
  }

  function renderStudioPageLayoutPreview(host) {
    const densMeta = {
      compact: { cols: 4, count: 8, title: "🔲 צפוף — 4–5 כרטיסיות בשורה", sub: "מקסימום משרות במבט אחד" },
      balanced: { cols: 3, count: 6, title: "⚖️ מאוזן — 3 כרטיסיות בשורה", sub: "איזון נוח בין קריאה לכמות" },
      spacious: { cols: 2, count: 4, title: "🖥️ מרווח — 2 כרטיסיות בשורה", sub: "כרטיסיות רחבות ומפורטות" }
    };
    const dm = densMeta[GRID_DENSITY] || densMeta.compact;
    const fallbackSamples = [
      { id: "m1", title: "Junior Backend Developer", company: "Check Point", location: "תל אביב", work_mode: "היברידי", domain: "Backend", required_skills: "Python, SQL, Docker" },
      { id: "m2", title: "SOC Analyst Student", company: "Wiz", location: "תל אביב", work_mode: "היברידי", domain: "Cyber SOC / Blue Team", required_skills: "SIEM, Linux, Networking" },
      { id: "m3", title: "QA Automation Junior", company: "Monday.com", location: "תל אביב", work_mode: "היברידי", domain: "QA Automation & SDET", required_skills: "Playwright, JS, API" },
      { id: "m4", title: "Embedded C++ Student", company: "Elbit Systems", location: "חיפה", work_mode: "משרד", domain: "Embedded / C / C++ / Low-Level", required_skills: "C, C++, RTOS" },
      { id: "m5", title: "DevOps / Cloud Intern", company: "AppsFlyer", location: "הרצליה", work_mode: "היברידי", domain: "DevOps & Cloud", required_skills: "AWS, Kubernetes, CI/CD" },
      { id: "m6", title: "Data & BI Analyst", company: "Wix", location: "תל אביב", work_mode: "היברידי", domain: "Data & BI", required_skills: "SQL, Python, Tableau" },
      { id: "m7", title: "Fullstack Student", company: "CyberArk", location: "פתח תקווה", work_mode: "היברידי", domain: "Fullstack", required_skills: "React, Node.js, TypeScript" },
      { id: "m8", title: "Security Research Intern", company: "SentinelOne", location: "תל אביב", work_mode: "מרחוק", domain: "Security Research / Malware", required_skills: "Python, Assembly, Linux" }
    ];
    const pool = (Array.isArray(JOBS) && JOBS.length >= 4)
      ? JOBS.filter((j) => !j.hidden).slice(0, dm.count)
      : fallbackSamples.slice(0, dm.count);

    const miniCardsHtml = pool.map((j, idx) => {
      const st = getCardVisualStyle(idx);
      const brand = resolveCompanyBrand(j);
      const vis = getCategoryVisual(j.domain, j, st);
      const artSrc = BG_MODE === "none" ? "" : (
        BG_MODE.startsWith("company_")
          ? ((st === "cartoon" && brand.cartoonUrl) ? brand.cartoonUrl : (brand.squareUrl || brand.logo || vis.img || ""))
          : (vis.img || "")
      );
      const skills = String(j.required_skills || "").split(/[,;|]+/).map((s) => s.trim()).filter(Boolean).slice(0, dm.cols === 2 ? 3 : 2);
      const showDesc = CARD_CONFIG.showOverview || dm.cols === 2;
      const showTags = CARD_CONFIG.showTechTags && skills.length > 0;
      const locLbl = localizeLocation(j.location);
      return `
        <div class="mini-page-card${artSrc ? " has-art" : ""}">
          ${artSrc ? `<div class="mini-card-art" style="background-image:url('${esc(artSrc)}')"></div>` : ""}
          <div class="mini-card-body">
            <div class="mini-card-head">
              <div class="mini-card-title">${esc(localizeJobTitle(j.title))}</div>
              <div class="mini-card-comp">${esc(j.company)} • ${esc(locLbl)}</div>
            </div>
            <div class="mini-card-pills">
              <span class="mini-pill">🎓 ג'וניור</span>
              <span class="mini-pill">🏠 ${esc(localizeWorkMode(j.work_mode) || "היברידי")}</span>
            </div>
            ${showDesc ? `<div class="mini-card-lines"><i></i><i class="w70"></i></div>` : `<div class="mini-card-lines"><i></i></div>`}
            ${showTags ? `<div class="mini-card-tags">${skills.map((sk) => `<span>${esc(sk)}</span>`).join("")}</div>` : ""}
            <div class="mini-card-foot">
              <span class="mini-btn-cta">פרטים</span>
              <span class="mini-btn-icos"><i></i><i></i><i></i></span>
            </div>
          </div>
        </div>`;
    }).join("");

    host.innerHTML = `
      <div class="studio-page-mockup">
        <div class="spm-browser-top">
          <div class="spm-dots"><i></i><i></i><i></i></div>
          <div class="spm-density-pill">${esc(dm.title)}</div>
          <span class="spm-sub-note">${esc(dm.sub)}</span>
        </div>
        <div class="spm-fake-search">
          <div class="spm-search-pill">🔍 חיפוש משרות...</div>
          <div class="spm-metric-mini"><b>${JOBS.length || 439}</b></div>
          <div class="spm-metric-mini acc"><b>80%+</b></div>
        </div>
        <div class="spm-mini-grid cols-${dm.cols}">
          ${miniCardsHtml}
        </div>
        <div class="spm-footer-cta">
          <button type="button" class="btn sec sm" id="switchBackToCardBuilderBtn">🃏 עבור לעריכת פרטי כרטיסייה בודדת</button>
        </div>
      </div>`;

    document.getElementById("switchBackToCardBuilderBtn")?.addEventListener("click", () => {
      setStudioPreviewMode("card");
    });
  }

  function renderSampleCardPreview() {
    const host = document.getElementById("sampleCardPreview");
    if (!host) return;
    document.querySelectorAll("#studioPreviewModeSwitch .spm-btn").forEach((b) => {
      const act = b.dataset.pmode === STUDIO_PREVIEW_MODE;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", String(act));
    });
    const tray = document.getElementById("hiddenBlocksTray");
    if (tray) tray.style.display = STUDIO_PREVIEW_MODE === "page" ? "none" : "";
    if (STUDIO_PREVIEW_MODE === "page") {
      renderStudioPageLayoutPreview(host);
      return;
    }
    const sample = JOBS[0] || {
      id: "sample_v14", title: "Junior Backend / Cyber Developer", company: "Check Point",
      location: "Tel Aviv", work_mode: "Hybrid", domain: "Cyber SOC / Blue Team",
      level: "Student / Junior", freshness: "חדש: 24 שעות", min_years_exp: 0,
      first_seen_at: new Date().toISOString(),
      required_skills: "Python, SQL, Linux, Docker, Git",
      role_overview: "פיתוח שירותי אבטחה וניתוח אירועים בזמן אמת | עבודה עם צוות הנדסה ותשתיות ענן",
      requirements_must: "ללא ניסיון / סטודנט (עד שנה יתרון) | סטודנט למדמ\"ח, יתרת 3 סמסטרים | שליטה ב-Python ו-Linux",
      url: "https://jobs.checkpoint.com", primary_source: "Check Point", access_tier: 1, sources: ["Direct ATS"]
    };
    const mixPreviewToggleHtml = (BG_MODE === "company_mix" || BG_MODE === "mood_mix")
      ? `<div style="display:flex;gap:6px;margin-bottom:8px;justify-content:center">
          <button type="button" class="vs-btn${SAMPLE_PREVIEW_STYLE === "regular" ? " active" : ""}" data-sample-vstyle="regular" style="padding:4px 10px;font-size:11.5px">🏢 דגם רקע רגיל</button>
          <button type="button" class="vs-btn${SAMPLE_PREVIEW_STYLE === "cartoon" ? " active" : ""}" data-sample-vstyle="cartoon" style="padding:4px 10px;font-size:11.5px">🎨 דגם רקע קריקטורי</button>
        </div>`
      : "";
    host.innerHTML = mixPreviewToggleHtml + buildJobCardHtml({ ...sample, _m: sample._m || { score: 89, matchedSkills: ["Python", "Linux"], gapHits: ["Docker"], cvCandidates: [], bestCv: null, missingCrossCv: {} }, _tax: window.classifyJobTaxonomy ? window.classifyJobTaxonomy(sample) : null }, 0, USER_COORDS || getUserCity(), false, true);
    host.querySelectorAll("[data-sample-vstyle]").forEach((b) => {
      b.onclick = () => {
        SAMPLE_PREVIEW_STYLE = b.dataset.sampleVstyle || "regular";
        renderSampleCardPreview();
      };
    });
    renderHiddenBlocksTray();

    // Wire native drag-and-drop block reordering directly on the sample card!
    let dragSrcKey = null;
    host.querySelectorAll(".editable-block").forEach((blk) => {
      blk.addEventListener("dragstart", (e) => {
        dragSrcKey = blk.dataset.blockKey;
        blk.classList.add("dragging");
        try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragSrcKey); } catch {}
      });
      blk.addEventListener("dragend", () => {
        blk.classList.remove("dragging");
        host.querySelectorAll(".editable-block").forEach((b) => b.classList.remove("drag-over"));
      });
      blk.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (blk.dataset.blockKey !== dragSrcKey) blk.classList.add("drag-over");
      });
      blk.addEventListener("dragleave", () => blk.classList.remove("drag-over"));
      blk.addEventListener("drop", (e) => {
        e.preventDefault();
        blk.classList.remove("drag-over");
        const targetKey = blk.dataset.blockKey;
        if (!dragSrcKey || !targetKey || dragSrcKey === targetKey) return;
        const arr = [...CARD_BLOCK_ORDER];
        const fromIdx = arr.indexOf(dragSrcKey);
        const toIdx = arr.indexOf(targetKey);
        if (fromIdx < 0 || toIdx < 0) return;
        arr.splice(fromIdx, 1);
        arr.splice(toIdx, 0, dragSrcKey);
        CARD_BLOCK_ORDER = arr;
        try { localStorage.setItem("jr_card_order_v14", JSON.stringify(CARD_BLOCK_ORDER)); } catch {}
        renderSampleCardPreview();
        if (JOBS.length) renderJobs();
      });
    });
  }

  function captureCurrentPreset(name) {
    return {
      id: "pre_" + Date.now(),
      name: String(name || "חיפוש שמור").trim().slice(0, 40),
      q: document.getElementById("fSearch")?.value || "",
      track: SIMPLE_TRACK_GROUP,
      subcats: [...SELECTED_SUBCATS],
      levels: [...SELECTED_LEVELS],
      works: [...SELECTED_WORK_MODES],
      regions: [...SELECTED_REGIONS],
      firstSeenDays: FIRST_SEEN_DAYS,
      addedFrom: ADDED_FROM,
      addedTo: ADDED_TO,
      city: getUserCity(),
      radiusKm: parseInt(document.getElementById("fRadiusKm")?.value || "0", 10),
      incRemote: LOC_INCLUDE_REMOTE,
      domain: document.getElementById("fDomain")?.value || "",
      minScore: document.getElementById("fMinScore")?.value || "0",
      maxAge: document.getElementById("fMaxAge")?.value || "0",
      sort: document.getElementById("fSort")?.value || "first_seen_desc"
    };
  }
  function applyPreset(pre) {
    if (!pre) return;
    resetFilterControlsState(true);
    ACTIVE_PRESET_ID = pre.id;
    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = String(v); };
    set("fSearch", pre.q || "");
    SIMPLE_TRACK_GROUP = pre.track || "";
    SELECTED_SUBCATS = new Set(pre.subcats || []);
    document.querySelectorAll("#simpleTrackChips .track-chip").forEach((c) => c.classList.toggle("active", (c.dataset.trackGroup || "") === SIMPLE_TRACK_GROUP));
    SELECTED_LEVELS = new Set(pre.levels || []);
    SELECTED_WORK_MODES = new Set(pre.works || []);
    SELECTED_REGIONS = new Set(pre.regions || []);
    FIRST_SEEN_DAYS = Number(pre.firstSeenDays || 0);
    ADDED_FROM = pre.addedFrom || "";
    ADDED_TO = pre.addedTo || "";
    set("fAddedFrom", ADDED_FROM);
    set("fAddedTo", ADDED_TO);
    LOC_INCLUDE_REMOTE = pre.incRemote !== false;
    const ir = document.getElementById("locIncludeRemote"); if (ir) ir.checked = LOC_INCLUDE_REMOTE;
    if (pre.city) setUserCity(pre.city, true);
    set("fRadiusKm", pre.radiusKm || 0);
    set("fDomain", pre.domain || "");
    set("fMinScore", pre.minScore || "0");
    set("fMaxAge", pre.maxAge || "0");
    set("fSort", pre.sort || "first_seen_desc");
    updateCompanyTriggerUI();
    syncMultiPillUI();
    updateLocTriggerUI();
    updateTopMatchUI();
    renderSavedSlotsUI();
    renderSearchPresetsUI();
    if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
    renderJobs();
  }
  function renderSearchPresetsUI() {
    const bar = document.getElementById("searchPresetsList");
    if (bar) {
      bar.innerHTML = SEARCH_PRESETS.length
        ? SEARCH_PRESETS.map((p) => `<button type="button" class="preset-pill${p.id === ACTIVE_PRESET_ID ? " active" : ""}" data-pre="${esc(p.id)}">${p.id === DEFAULT_PRESET_ID ? "⭐ " : ""}${esc(p.name)}</button>`).join("")
        : `<span style="font-size:12px;color:var(--muted)">שמור שילובי סינון (למשל "סטודנט סייבר מרכז") למעבר בלחיצה</span>`;
      bar.querySelectorAll(".preset-pill").forEach((b) => {
        b.onclick = () => { const p = SEARCH_PRESETS.find((x) => x.id === b.dataset.pre); if (p) applyPreset(p); };
      });
    }
    const mgr = document.getElementById("ccPresetsManager");
    if (mgr) {
      mgr.innerHTML = SEARCH_PRESETS.length
        ? SEARCH_PRESETS.map((p) => `<div class="cc-hidden-item">
            <div class="cc-hidden-item-main"><div class="cc-hidden-item-title">${p.id === DEFAULT_PRESET_ID ? "⭐ " : ""}${esc(p.name)}</div>
            <div class="cc-hidden-item-meta">${esc(p.city || "ישראל")} • רדיוס ${p.radiusKm ? p.radiusKm + ' ק"מ' : "הכל"} • ${(p.levels || []).join(", ") || "כל הרמות"}</div></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn sec sm" data-pre-act="apply" data-id="${esc(p.id)}">הפעל</button>
              <button type="button" class="btn sec sm" data-pre-act="def" data-id="${esc(p.id)}">${p.id === DEFAULT_PRESET_ID ? "✓ ברירת מחדל" : "☆ כברירת מחדל"}</button>
              <button type="button" class="btn btn-dismiss sm" data-pre-act="del" data-id="${esc(p.id)}">🗑</button>
            </div></div>`).join("")
        : `<div class="cc-empty-state">עדיין לא שמרת חיפושים מותאמים אישית.</div>`;
      mgr.querySelectorAll("button[data-pre-act]").forEach((b) => {
        b.onclick = () => {
          const id = b.dataset.id, act = b.dataset.preAct;
          if (act === "apply") { applyPreset(SEARCH_PRESETS.find((x) => x.id === id)); window.openJobsView(); }
          if (act === "def") { DEFAULT_PRESET_ID = DEFAULT_PRESET_ID === id ? "" : id; try { localStorage.setItem("jr_default_preset_v14", DEFAULT_PRESET_ID); } catch {} renderSearchPresetsUI(); toast("⭐ ברירת המחדל עודכנה"); }
          if (act === "del") { SEARCH_PRESETS = SEARCH_PRESETS.filter((x) => x.id !== id); if (DEFAULT_PRESET_ID === id) DEFAULT_PRESET_ID = ""; try { localStorage.setItem("jr_search_presets_v14", JSON.stringify(SEARCH_PRESETS)); localStorage.setItem("jr_default_preset_v14", DEFAULT_PRESET_ID); } catch {} renderSearchPresetsUI(); }
        };
      });
    }
  }
  function savePresetInteractive() {
    const name = prompt("שם לחיפוש השמור (למשל: סייבר סטודנט מרכז):", SIMPLE_TRACK_GROUP ? `חיפוש ${SIMPLE_TRACK_GROUP}` : "החיפוש שלי");
    if (!name || !name.trim()) return;
    const pre = captureCurrentPreset(name.trim());
    SEARCH_PRESETS.unshift(pre);
    SEARCH_PRESETS = SEARCH_PRESETS.slice(0, 12);
    ACTIVE_PRESET_ID = pre.id;
    try { localStorage.setItem("jr_search_presets_v14", JSON.stringify(SEARCH_PRESETS)); } catch {}
    renderSearchPresetsUI();
    toast(`✅ החיפוש "${pre.name}" נשמר!`);
    if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
  }

  function updateLocTriggerUI() {
    const txt = document.getElementById("locTriggerText");
    const btn = document.getElementById("locTriggerBtn");
    const km = parseInt(document.getElementById("fRadiusKm")?.value || "0", 10);
    const city = getUserCity();
    if (txt) txt.textContent = km > 0 ? `📍 ${city} • עד ${km} ק"מ` : `📍 ${city} • הכל`;
    if (btn) btn.classList.toggle("has-radius", km > 0);
    document.querySelectorAll("#locRadiusChips .multi-pill").forEach((c) => c.classList.toggle("active", Number(c.dataset.km) === km));
  }
  function renderLocCityList(filter = "") {
    const host = document.getElementById("locCityList");
    if (!host || !Array.isArray(IL_CITY_COORDS)) return;
    const q = filter.trim().toLowerCase();
    const cur = getUserCity();
    const matches = IL_CITY_COORDS.filter((c) => !q || c.label.toLowerCase().includes(q) || (c.aliases || []).some((a) => a.toLowerCase().includes(q)));
    host.innerHTML = matches.map((c) => `<button type="button" class="loc-city-item${c.label === cur ? " active" : ""}" data-city="${esc(c.label)}">${esc(c.label)}</button>`).join("");
    host.querySelectorAll(".loc-city-item").forEach((b) => {
      b.onclick = () => {
        USER_COORDS = null;
        try { localStorage.removeItem("jr_user_coords"); } catch {}
        setUserCity(b.dataset.city, false);
        updateLocTriggerUI();
        renderLocCityList(document.getElementById("locCitySearch")?.value || "");
        if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
      };
    });
  }

  // Silent Auto-Sync helper to Chrome Extension Copilot Pro v10.2
  window.__jrAutoSyncExt = (silent = true) => {
    try {
      const profile = typeof getProfileFromForm === "function" ? getProfileFromForm() : (USER?.profile || {});
      const settings = typeof getCopilotSettingsFromForm === "function" ? getCopilotSettingsFromForm() : {};
      postToExtension({
        type: "JOB_RADAR_SYNC_ALL",
        profile,
        qa_bank: (typeof V10_QA_BANK !== "undefined" && V10_QA_BANK.length) ? V10_QA_BANK : null,
        settings: {
          ...settings,
          userCity: getUserCity(),
          userCoords: USER_COORDS,
          alertMaxDistanceKm: parseInt(document.getElementById("fRadiusKm")?.value || "45", 10) || 45,
          alertWorkModes: [...SELECTED_WORK_MODES],
          alertLevels: [...SELECTED_LEVELS],
          uiMood: CURRENT_MOOD,
          bgMode: BG_MODE,
          uiTheme: document.documentElement.getAttribute("data-theme") || "light"
        },
        applied_jobs: Array.isArray(JOBS) ? JOBS.filter((j) => j.applied).map((j) => ({ job_id: j.id, url: j.url, title: j.title, company: j.company, applied_at: (j.applied_at || "").slice(0, 10), sent_cv: j.sent_cv_filename || "" })) : [],
        hide_rules: HIDE_RULES,
        search_presets: SEARCH_PRESETS,
        synced_cvs: Array.isArray(CVS) ? CVS.slice(0, 30).map((c) => ({ id: c.id, filename: c.filename, drive_file_id: c.drive_file_id || "", is_default: Boolean(Number(c.is_default || 0) === 1 || c.is_default === true), size_bytes: Number(c.size_bytes || 0), track_id: c.track_id || "", analysis_status: c.analysis_status || "" })) : [],
        auth_token: TOKEN,
        api_base: API_BASE,
        silent
      });
    } catch {}
  };

  // Always load pre-bundled company_logos.json immediately + merge live 05:45-synced /api/company-logos!
  async function loadCompanyLogos() {
    try {
      const r = await fetch("company_logos.json?v=16.4.1");
      if (r.ok) {
        COMPANY_LOGOS = { ...COMPANY_LOGOS, ...(await r.json()) };
        clearCompanySearchCache();
        if (JOBS.length) renderJobs();
        if (document.getElementById("tab-customize")?.classList.contains("active")) renderSampleCardPreview();
      }
    } catch {}
    try {
      const r2 = await fetch(API_BASE.replace(/\/+$/, "") + "/api/company-logos");
      if (r2.ok) {
        const j2 = await r2.json();
        if (j2 && j2.logos) {
          for (const [k, v] of Object.entries(j2.logos)) {
            COMPANY_LOGOS[k] = { ...(COMPANY_LOGOS[k] || {}), ...v, ...(COMPANY_LOGOS[k]?.aliases ? { aliases: COMPANY_LOGOS[k].aliases } : {}) };
          }
          clearCompanySearchCache();
          if (JOBS.length) renderJobs();
          if (document.getElementById("tab-customize")?.classList.contains("active")) renderSampleCardPreview();
        }
      }
    } catch {}
  }
  loadCompanyLogos();

  // Wire v14.4 controls (Studio Discovery Hint, Progressive Filter Tiles, Visual Style Switch, Optional Popular Subcats)
  const discBar = document.getElementById("studioDiscoveryBar");
  if (discBar) {
    discBar.style.display = (localStorage.getItem("jr_studio_disc_dismissed") === "1") ? "none" : "flex";
    document.getElementById("openStudioFromDiscoveryBtn")?.addEventListener("click", () => window.openProfileView("customize"));
    document.getElementById("dismissStudioDiscoveryBtn")?.addEventListener("click", () => {
      discBar.style.display = "none";
      try { localStorage.setItem("jr_studio_disc_dismissed", "1"); } catch {}
    });
  }

  document.querySelectorAll("#primaryFilterTiles .pf-tile").forEach((tile) => {
    tile.addEventListener("click", () => setOpenFilterPanel(tile.dataset.fp || ""));
  });

  document.getElementById("togglePopularSubcatsBtn")?.addEventListener("click", () => {
    SHOW_POPULAR_SUBCATS = !SHOW_POPULAR_SUBCATS;
    renderJobs();
  });

  document.querySelectorAll("#visualStyleSwitch .vs-btn, #visualStyleExtraSwitch .vs-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.bgmode || "company_mix";
      if (!["company_mix", "company_regular", "company_cartoon", "mood_mix", "mood_calm", "mood_art", "none"].includes(next)) return;
      BG_MODE = next;
      VISUAL_STYLE = next === "company_regular" || next === "mood_calm" ? "regular" : (next === "company_cartoon" || next === "mood_art" ? "cartoon" : "mix");
      try { localStorage.setItem("jr_bg_mode_v145", BG_MODE); } catch {}
      syncVisualStyleButtons();
      renderSampleCardPreview();
      if (JOBS.length) renderJobs();
      if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
      const labels = {
        company_mix: "🎲 רקע חברות מעורב (רגיל + קריקטורי)",
        company_regular: "🏢 רקע חברה רגיל",
        company_cartoon: "🎨 רקע חברה קריקטורי",
        mood_mix: "🌈 אווירה כללית (מעורב)",
        mood_calm: "🌿 אווירה רגועה",
        mood_art: "🖼️ אווירה מאוירת",
        none: "⬜ ללא תמונת רקע"
      };
      toast(`עודכן: ${labels[BG_MODE]}`);
    });
  });

  document.querySelectorAll("#studioPreviewModeSwitch .spm-btn").forEach((btn) => {
    btn.addEventListener("click", () => setStudioPreviewMode(btn.dataset.pmode || "card"));
  });

  document.querySelectorAll("#layoutPresetSwitch .preset-card-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dens = btn.dataset.density || "compact";
      applyGridDensity(dens);
      syncDensityButtons();
      setStudioPreviewMode("page");
      if (JOBS.length) renderJobs();
      const dLabels = { compact: "🔲 פריסה צפופה (4–5 בשורה)", balanced: "⚖️ פריסה מאוזנת (3 בשורה)", spacious: "🖥️ פריסה מרווחת (2 בשורה)" };
      toast(dLabels[dens] || dens);
    });
  });

  document.querySelectorAll("#detailLevelSwitch .preset-card-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const det = btn.dataset.detail || "focused";
      STUDIO_PREVIEW_MODE = "card";
      window.__jrApplyCardPreset(det);
      setStudioPreviewMode("card");
      const detLabels = { tldr: "⚡ רמת תכל'ס (מינימלי)", focused: "🎯 רמת ממוקד (מומלץ)", detailed: "🔬 רמת מפורט (מלא)" };
      toast(detLabels[det] || det);
    });
  });

  // Wire v14.3 controls (Company Multi-Picker, Grid Density, Dedicated Job Page Back Nav & Deep-Link)
  document.getElementById("customizeSearchBtn")?.addEventListener("click", () => window.openProfileView("customize"));
  document.getElementById("savePresetQuickBtn")?.addEventListener("click", savePresetInteractive);
  document.getElementById("ccSavePresetBtn")?.addEventListener("click", savePresetInteractive);
  document.getElementById("cardPresetCompactBtn")?.addEventListener("click", () => window.__jrApplyCardPreset("compact"));
  document.getElementById("cardPresetUltraBtn")?.addEventListener("click", () => window.__jrApplyCardPreset("ultra"));
  document.getElementById("cardPresetMinBtn")?.addEventListener("click", () => window.__jrApplyCardPreset("minimal"));
  document.getElementById("cardPresetBalBtn")?.addEventListener("click", () => window.__jrApplyCardPreset("balanced"));
  document.getElementById("cardPresetFullBtn")?.addEventListener("click", () => window.__jrApplyCardPreset("full"));
  document.getElementById("gridDensitySelect")?.addEventListener("change", (e) => {
    applyGridDensity(e.target.value);
    if (JOBS.length) renderJobs();
  });
  document.getElementById("jdBackHomeBtn")?.addEventListener("click", () => {
    document.title = "Job Radar — משרות הייטק פתוחות ומעקב הגשות";
    window.openJobsView(true);
  });

  document.getElementById("companySearchInput")?.addEventListener("input", (e) => renderCompanyPickerList(e.target.value));
  document.getElementById("companyClearBtn")?.addEventListener("click", () => {
    SELECTED_COMPANIES.clear();
    updateCompanyTriggerUI();
    renderCompanyPickerList(document.getElementById("companySearchInput")?.value || "");
    renderJobs();
  });

  // Popstate support for shared ?job=<id> links and browser Back/Forward
  window.addEventListener("popstate", () => {
    const jid = new URLSearchParams(window.location.search).get("job");
    if (jid) window.openJobDetailPage(jid, { skipPush: true });
    else {
      document.title = "Job Radar — משרות הייטק פתוחות ומעקב הגשות";
      window.openJobsView(false);
    }
  });
  document.getElementById("cardResetOrderBtn")?.addEventListener("click", () => {
    CARD_BLOCK_ORDER = [...DEFAULT_BLOCK_ORDER];
    try { localStorage.setItem("jr_card_order_v14", JSON.stringify(CARD_BLOCK_ORDER)); } catch {}
    setStudioPreviewMode("card");
    if (JOBS.length) renderJobs();
    toast("↺ סדר הרכיבים בכרטיס אופס לברירת המחדל");
  });
  document.getElementById("cardMaxReqsSelect")?.addEventListener("change", (e) => {
    CARD_CONFIG.maxMustReqs = Math.max(1, Math.min(8, parseInt(e.target.value || "4", 10) || 4));
    try { localStorage.setItem("jr_card_config_v145", JSON.stringify(CARD_CONFIG)); } catch {}
    setStudioPreviewMode("card");
    if (JOBS.length) renderJobs();
  });
  document.querySelectorAll("#boardDensitySwitch .dens-btn").forEach((b) => {
    b.onclick = () => window.__jrApplyCardPreset(b.dataset.preset);
  });
  document.getElementById("fAddedFrom")?.addEventListener("change", (e) => { ADDED_FROM = e.target.value || ""; renderJobs(); });
  document.getElementById("fAddedTo")?.addEventListener("change", (e) => { ADDED_TO = e.target.value || ""; renderJobs(); });

  document.getElementById("locCitySearch")?.addEventListener("input", (e) => renderLocCityList(e.target.value));
  document.querySelectorAll("#locRadiusChips .multi-pill").forEach((c) => {
    c.onclick = () => {
      const rk = document.getElementById("fRadiusKm");
      if (rk) rk.value = c.dataset.km || "0";
      updateLocTriggerUI();
      renderJobs();
      if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
    };
  });
  document.getElementById("locIncludeRemote")?.addEventListener("change", (e) => {
    LOC_INCLUDE_REMOTE = Boolean(e.target.checked);
    renderJobs();
  });
  document.getElementById("locGpsAutoBtn")?.addEventListener("click", () => {
    if (!navigator.geolocation) { toast("הדפדפן לא תומך ב-GPS — בחר עיר מהרשימה", "err"); return; }
    toast("📡 מאתר את המיקום שלך...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        USER_COORDS = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        try { localStorage.setItem("jr_user_coords", JSON.stringify(USER_COORDS)); } catch {}
        const nearest = window.findNearestIsraelCity ? window.findNearestIsraelCity(pos.coords.latitude, pos.coords.longitude) : "תל אביב";
        setUserCity(nearest, false);
        updateLocTriggerUI();
        renderLocCityList();
        toast(`📍 זוהה מיקום מדויק ליד ${nearest}!`);
        if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
      },
      () => toast("לא ניתנה הרשאת GPS — בחר עיר בקלות מהרשימה", "err"),
      { timeout: 5000 }
    );
  });

  // ===== v14.8 Interactive Top Match Chip & Configurable Threshold Popover =====
  function syncUserSearchPrefsToCloud(immediate = false) {
    if (GUEST_MODE || !USER || !TOKEN) return;
    const run = () => {
      USER.profile = {
        ...(USER.profile || {}),
        ui_mood: CURRENT_MOOD,
        top_match_threshold: TOP_MATCH_THRESHOLD,
        saved_search_slots: SAVED_SEARCH_SLOTS
      };
      api("/api/auth/profile", { method: "PUT", body: JSON.stringify(USER.profile) }).catch(() => {});
      if (typeof window.__jrAutoSyncExt === "function") window.__jrAutoSyncExt(true);
    };
    clearTimeout(__cloudSearchPrefsTimer);
    if (immediate) run();
    else __cloudSearchPrefsTimer = setTimeout(run, 400);
  }

  function setTopMatchThreshold(val, shouldRender = true) {
    const n = Math.max(50, Math.min(95, parseInt(val, 10) || 80));
    TOP_MATCH_THRESHOLD = n;
    try { localStorage.setItem("jr_top_match_threshold_v14", String(n)); } catch {}
    syncUserSearchPrefsToCloud(false);
    updateTopMatchUI();
    if (shouldRender && JOBS.length) renderJobs();
  }

  function updateTopMatchUI(overrideCount) {
    const wrap = document.getElementById("heroTopWrap");
    const btn = document.getElementById("heroTopBtn");
    const badge = document.getElementById("heroTopThreshBadge");
    const readout = document.getElementById("topMatchValReadout");
    const slider = document.getElementById("topMatchSlider");
    const preview = document.getElementById("topMatchPreviewCount");

    if (wrap) wrap.classList.toggle("active", TOP_MATCH_ACTIVE);
    if (btn) btn.setAttribute("aria-pressed", String(TOP_MATCH_ACTIVE));
    if (badge) badge.textContent = `${TOP_MATCH_THRESHOLD}%+`;
    if (readout) readout.textContent = `${TOP_MATCH_THRESHOLD}%+`;
    if (slider && Number(slider.value) !== TOP_MATCH_THRESHOLD) slider.value = String(TOP_MATCH_THRESHOLD);

    document.querySelectorAll("#topMatchPresets .tm-preset-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.tm) === TOP_MATCH_THRESHOLD);
    });

    let cnt = overrideCount;
    if (typeof cnt !== "number" && JOBS.length) {
      const scored = getScoredJobs();
      cnt = scored.filter((j) => !j.hidden && !matchesHideRules(j, HIDE_RULES) && j._m.score >= TOP_MATCH_THRESHOLD).length;
      const hTop = document.getElementById("heroTopCnt");
      const stTop = document.getElementById("stTopMatch");
      if (hTop) hTop.textContent = cnt;
      if (stTop) stTop.textContent = cnt;
    }
    if (preview && typeof cnt === "number") {
      preview.textContent = isEn() ? `${cnt} matching jobs` : `${cnt} משרות עומדות בסף`;
    }
  }

  function setTopMatchPopoverOpen(open) {
    const pop = document.getElementById("topMatchPopover");
    const cfgBtn = document.getElementById("heroTopCfgBtn");
    if (!pop) return;
    pop.style.display = open ? "block" : "none";
    if (cfgBtn) cfgBtn.setAttribute("aria-expanded", String(open));
    if (open) updateTopMatchUI();
  }

  function toggleTopMatchFilter(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !TOP_MATCH_ACTIVE;
    if (next) {
      // Clear any previous saved search, preset, category or filters so Top Match runs cleanly on ALL open jobs
      resetFilterControlsState(true);
      const sortEl = document.getElementById("fSort");
      if (sortEl) sortEl.value = "score";
      TOP_MATCH_ACTIVE = true;
    } else {
      resetFilterControlsState(true);
    }
    document.querySelectorAll("#simpleTrackChips .track-chip").forEach((c) => c.classList.toggle("active", (c.dataset.trackGroup || "") === ""));
    updateCompanyTriggerUI();
    if (typeof syncMultiPillUI === "function") syncMultiPillUI();
    if (typeof updateLocTriggerUI === "function") updateLocTriggerUI();
    if (typeof renderSearchPresetsUI === "function") renderSearchPresetsUI();
    if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
    updateTopMatchUI();
    renderSavedSlotsUI();
    renderJobs();
    if (next) {
      toast(isEn() ? `🎯 Showing Top Match jobs (${TOP_MATCH_THRESHOLD}%+)` : `🎯 מציג משרות בהתאמה מובילה (${TOP_MATCH_THRESHOLD}%+)`);
    } else {
      toast(isEn() ? "Showing all open jobs" : "מציג את כל המשרות הפתוחות");
    }
  }

  document.getElementById("heroTopBtn")?.addEventListener("click", () => {
    setTopMatchPopoverOpen(false);
    toggleTopMatchFilter();
  });

  document.getElementById("heroTotalWrap")?.addEventListener("click", () => {
    setTopMatchPopoverOpen(false);
    window.resetAllFilters();
    toast(isEn() ? "Showing all open jobs" : "מציג את כל המשרות הפתוחות");
  });

  document.getElementById("heroTopCfgBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const pop = document.getElementById("topMatchPopover");
    const isOpen = pop && pop.style.display === "block";
    setTopMatchPopoverOpen(!isOpen);
  });

  document.querySelectorAll("#topMatchPresets .tm-preset-btn").forEach((b) => {
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      setTopMatchThreshold(b.dataset.tm, true);
    });
  });

  document.getElementById("topMatchSlider")?.addEventListener("input", (e) => {
    setTopMatchThreshold(e.target.value, true);
  });

  document.getElementById("topMatchApplyBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setTopMatchPopoverOpen(false);
    toggleTopMatchFilter(true);
  });

  document.addEventListener("click", (e) => {
    const wrap = document.getElementById("heroTopWrap");
    const pop = document.getElementById("topMatchPopover");
    if (pop && pop.style.display === "block" && wrap && !wrap.contains(e.target)) {
      setTopMatchPopoverOpen(false);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setTopMatchPopoverOpen(false);
  });

  // ===== v14.8 2 Quick Saved-Search Slot Tiles =====
  const SLOT_REGION_OPTS = [
    { id: "center", he: "מרכז", en: "Center" },
    { id: "sharon", he: "שרון", en: "Sharon" },
    { id: "shfela", he: "שפלה", en: "Shfela" },
    { id: "jerusalem", he: "ירושלים", en: "Jerusalem" },
    { id: "north", he: "צפון", en: "North" },
    { id: "south", he: "דרום", en: "South" },
    { id: "remote", he: "מרחוק", en: "Remote" }
  ];
  const SLOT_LEVEL_OPTS = [
    { id: "student", he: "סטודנט", en: "Student" },
    { id: "intern", he: "מתמחה", en: "Intern" },
    { id: "entry", he: "ללא ניסיון (0)", en: "Entry (0)" },
    { id: "junior01", he: "ג'וניור (שנה 1)", en: "Junior (1y)" },
    { id: "junior12", he: "ג'וניור (2–3)", en: "Junior (2-3y)" }
  ];
  const SLOT_WORK_OPTS = [
    { id: "remote", he: "מרחוק", en: "Remote" },
    { id: "hybrid", he: "היברידי", en: "Hybrid" },
    { id: "onsite", he: "משרד", en: "On-site" }
  ];
  const SLOT_TRACK_NAMES = {
    dev: { he: "💻 פיתוח", en: "💻 Software" },
    cyber: { he: "🛡️ סייבר", en: "🛡️ Cyber" },
    qa: { he: "🧪 QA ואוטומציה", en: "🧪 QA" },
    it: { he: "☁️ DevOps/IT", en: "☁️ DevOps/IT" },
    data: { he: "📊 דאטה ו-AI", en: "📊 Data/AI" },
    hardware: { he: "⚙️ חומרה", en: "⚙️ Hardware" },
    product: { he: "🧭 מוצר", en: "🧭 Product" }
  };

  function persistSavedSlots() {
    try { localStorage.setItem("jr_saved_search_slots_v148", JSON.stringify(SAVED_SEARCH_SLOTS)); } catch {}
    syncUserSearchPrefsToCloud(true);
  }

  function summarizeSavedSlot(slot) {
    if (!slot) return T("saved_slot_empty");
    const parts = [];
    if (slot.q) parts.push(`"${slot.q}"`);
    if (slot.track && SLOT_TRACK_NAMES[slot.track]) {
      parts.push(isEn() ? SLOT_TRACK_NAMES[slot.track].en : SLOT_TRACK_NAMES[slot.track].he);
    }
    if (Array.isArray(slot.regions) && slot.regions.length) {
      const rLbls = slot.regions.slice(0, 2).map((id) => {
        const o = SLOT_REGION_OPTS.find((x) => x.id === id);
        return o ? (isEn() ? o.en : o.he) : id;
      });
      parts.push(`📍 ${rLbls.join(", ")}${slot.regions.length > 2 ? ` +${slot.regions.length - 2}` : ""}`);
    } else if (Number(slot.radiusKm) > 0) {
      parts.push(`📍 ${slot.city || getUserCity()} • ${slot.radiusKm} ק"מ`);
    }
    if (Array.isArray(slot.levels) && slot.levels.length) {
      const lLbls = slot.levels.slice(0, 2).map((id) => {
        const o = SLOT_LEVEL_OPTS.find((x) => x.id === id);
        return o ? (isEn() ? o.en : o.he) : id;
      });
      parts.push(`🎓 ${lLbls.join(", ")}`);
    }
    if (Array.isArray(slot.works) && slot.works.length) {
      const wLbls = slot.works.map((id) => {
        const o = SLOT_WORK_OPTS.find((x) => x.id === id);
        return o ? (isEn() ? o.en : o.he) : id;
      });
      parts.push(`🏠 ${wLbls.join("/")}`);
    }
    if (slot.minScore === "top") parts.push(`🎯 ${TOP_MATCH_THRESHOLD}%+`);
    else if (Number(slot.minScore) > 0) parts.push(`🔥 ${slot.minScore}%+`);
    if (Number(slot.firstSeenDays) > 0) parts.push(isEn() ? `🆕 ${slot.firstSeenDays}d` : `🆕 עד ${slot.firstSeenDays} ימים`);
    if (Array.isArray(slot.companies) && slot.companies.length) parts.push(isEn() ? `🏢 ${slot.companies.length} cos.` : `🏢 ${slot.companies.length} חברות`);
    if (slot.directOnly) parts.push(isEn() ? "Direct" : "ישיר");
    if (slot.hideAgency) parts.push(isEn() ? "No Agency" : "ללא השמה");
    return parts.length ? parts.join(" • ") : (isEn() ? "All open jobs" : "כל המשרות הפתוחות");
  }

  function renderSavedSlotsUI() {
    const row = document.getElementById("savedSearchSlotsRow");
    if (!row) return;
    const visibleCount = getVisibleSlotCount();
    const indices = Array.from({ length: visibleCount }, (_, i) => i);
    row.innerHTML = indices.map((idx) => {
      const slot = SAVED_SEARCH_SLOTS[idx];
      const isConfigured = Boolean(slot);
      const isActive = isConfigured && ACTIVE_SAVED_SLOT_IDX === idx;
      const defaultTitle = T("saved_slot_default", idx + 1);
      const title = isConfigured ? (slot.name || defaultTitle) : defaultTitle;
      const sub = isConfigured ? summarizeSavedSlot(slot) : T("saved_slot_empty");
      const fullTooltip = isConfigured ? `${title} — ${sub}` : `${defaultTitle} (${T("saved_slot_empty")})`;
      return `
        <div class="saved-slot-card${isConfigured ? " configured" : ""}${isActive ? " active" : ""}" data-slot-idx="${idx}" title="${esc(fullTooltip)}">
          <button type="button" class="saved-slot-main-btn" data-slot-click="${idx}" aria-pressed="${String(isActive)}">
            <span class="saved-slot-title-row">
              <span class="saved-slot-mini-ico" aria-hidden="true">${isConfigured ? (isActive ? "✓" : "⭐") : "＋"}</span>
              <span class="saved-slot-title">${esc(title)}</span>
            </span>
            <span class="saved-slot-sub">${esc(isActive ? T("saved_slot_active") : sub)}</span>
          </button>
          ${isConfigured ? `<button type="button" class="saved-slot-edit-btn" data-slot-edit="${idx}" title="${esc(T("saved_slot_edit_tip"))}" aria-label="${esc(T("saved_slot_edit_tip"))}">⚙️</button>` : ""}
        </div>`;
    }).join("");

    row.querySelectorAll("[data-slot-click]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.slotClick);
        if (!SAVED_SEARCH_SLOTS[idx]) {
          openSavedSlotModal(idx);
        } else if (ACTIVE_SAVED_SLOT_IDX === idx) {
          window.resetAllFilters();
          toast(isEn() ? "Saved search cleared" : "חיפוש שמור בוטל — מציג את כל המשרות");
        } else {
          applySavedSlot(idx);
        }
      });
    });

    row.querySelectorAll("[data-slot-edit]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openSavedSlotModal(Number(btn.dataset.slotEdit));
      });
    });
  }

  function renderSlotModalPills(hostId, opts, selectedArr) {
    const host = document.getElementById(hostId);
    if (!host) return;
    const sel = new Set(selectedArr || []);
    host.innerHTML = opts.map((o) =>
      `<button type="button" class="multi-pill${sel.has(o.id) ? " active" : ""}" data-val="${esc(o.id)}">${esc(isEn() ? o.en : o.he)}</button>`
    ).join("");
    host.querySelectorAll(".multi-pill").forEach((b) => {
      b.addEventListener("click", () => b.classList.toggle("active"));
    });
  }

  function getSlotModalSelectedPills(hostId) {
    return [...document.querySelectorAll(`#${hostId} .multi-pill.active`)].map((b) => b.dataset.val).filter(Boolean);
  }

  function renderSlotExtraBadges() {
    const box = document.getElementById("slotExtraBadges");
    if (!box) return;
    const items = [];
    if (SLOT_EDIT_EXTRAS.companies.length) {
      items.push(isEn() ? `🏢 ${SLOT_EDIT_EXTRAS.companies.length} companies selected` : `🏢 ${SLOT_EDIT_EXTRAS.companies.length} חברות נבחרו`);
    }
    if (SLOT_EDIT_EXTRAS.subcats.length) {
      items.push(isEn() ? `🎯 ${SLOT_EDIT_EXTRAS.subcats.length} sub-categories` : `🎯 ${SLOT_EDIT_EXTRAS.subcats.length} תתי-תחומים`);
    }
    if (!items.length) {
      box.style.display = "none";
      box.innerHTML = "";
      return;
    }
    box.style.display = "flex";
    box.innerHTML = `<span>${items.join(" • ")}</span><button type="button" id="slotClearExtrasBtn" class="btn sec sm" style="margin-inline-start:auto">✕ נקה בחירות נוספות</button>`;
    document.getElementById("slotClearExtrasBtn")?.addEventListener("click", () => {
      SLOT_EDIT_EXTRAS.companies = [];
      SLOT_EDIT_EXTRAS.subcats = [];
      renderSlotExtraBadges();
    });
  }

  function populateSlotModalForm(data, idx) {
    const d = data || {};
    const defName = T("saved_slot_default", idx + 1);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v ?? ""); };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

    set("slotNameInput", d.name || "");
    const nameInp = document.getElementById("slotNameInput");
    if (nameInp) nameInp.placeholder = defName;
    set("slotQueryInput", d.q || "");
    set("slotTrackSelect", d.track || "");
    set("slotMinScoreSelect", d.minScore !== undefined ? String(d.minScore) : "0");
    set("slotRadiusSelect", String(d.radiusKm || 0));
    set("slotFirstSeenSelect", String(d.firstSeenDays || 0));
    set("slotSortSelect", d.sort || "first_seen_desc");
    setChk("slotIncludeRemote", d.incRemote !== false);
    setChk("slotDirectOnly", Boolean(d.directOnly));
    setChk("slotHideAgency", Boolean(d.hideAgency));
    setChk("slotHideGhosts", Boolean(d.hideGhosts));
    setChk("slotNoGpaGate", Boolean(d.noGpaGate));

    SLOT_EDIT_EXTRAS = {
      companies: Array.isArray(d.companies) ? [...d.companies] : [],
      subcats: Array.isArray(d.subcats) ? [...d.subcats] : [],
      city: d.city || getUserCity()
    };

    renderSlotModalPills("slotRegionsPills", SLOT_REGION_OPTS, d.regions || []);
    renderSlotModalPills("slotLevelsPills", SLOT_LEVEL_OPTS, d.levels || []);
    renderSlotModalPills("slotWorkPills", SLOT_WORK_OPTS, d.works || []);
    renderSlotExtraBadges();
  }

  function openSavedSlotModal(idx) {
    EDITING_SLOT_IDX = Math.max(0, Math.min(MAX_SAVED_SLOTS - 1, Number(idx) || 0));
    const existing = SAVED_SEARCH_SLOTS[EDITING_SLOT_IDX];
    const titleEl = document.getElementById("savedSlotModalTitle");
    if (titleEl) {
      titleEl.textContent = isEn()
        ? `⭐ Configure Saved Search ${EDITING_SLOT_IDX + 1}`
        : `⭐ הגדרת חיפוש שמור ${EDITING_SLOT_IDX + 1}`;
    }
    const clearBtn = document.getElementById("slotClearBtn");
    if (clearBtn) clearBtn.style.display = existing ? "inline-flex" : "none";

    populateSlotModalForm(existing, EDITING_SLOT_IDX);
    const modal = document.getElementById("savedSlotModal");
    if (modal) modal.classList.add("open");
    setTimeout(() => document.getElementById("slotNameInput")?.focus(), 40);
  }

  function applySavedSlot(idx) {
    const slot = SAVED_SEARCH_SLOTS[idx];
    if (!slot) { openSavedSlotModal(idx); return; }

    // Always start from a completely clean slate so previous searches never bleed into or mix with this saved search!
    resetFilterControlsState(true);

    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = String(v); };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

    set("fSearch", slot.q || "");
    SIMPLE_TRACK_GROUP = slot.track || "";
    SELECTED_SUBCATS = new Set(slot.subcats || []);
    SELECTED_COMPANIES = new Set(slot.companies || []);
    SELECTED_REGIONS = new Set(slot.regions || []);
    SELECTED_LEVELS = new Set(slot.levels || []);
    SELECTED_WORK_MODES = new Set(slot.works || []);
    FIRST_SEEN_DAYS = Number(slot.firstSeenDays || 0);
    ADDED_FROM = "";
    ADDED_TO = "";
    set("fAddedFrom", "");
    set("fAddedTo", "");
    LOC_INCLUDE_REMOTE = slot.incRemote !== false;
    setChk("locIncludeRemote", LOC_INCLUDE_REMOTE);
    if (slot.city) setUserCity(slot.city, true);
    set("fRadiusKm", slot.radiusKm || 0);
    set("fDomain", "");
    set("fLevel", "");
    set("fLocation", "");
    set("fWorkMode", "");
    set("fMaxAge", "0");
    set("fScope", "");
    set("fLang", "");
    set("fSource", "");
    set("fCompany", "");
    set("fStage", "todo");

    if (slot.minScore === "top") {
      TOP_MATCH_ACTIVE = true;
      set("fMinScore", "0");
    } else {
      TOP_MATCH_ACTIVE = false;
      set("fMinScore", String(slot.minScore || 0));
    }

    setChk("tDirectOnly", Boolean(slot.directOnly));
    setChk("tHideAgency", Boolean(slot.hideAgency));
    setChk("tHideGhosts", Boolean(slot.hideGhosts));
    setChk("tGlobalIl", false);
    setChk("tNoGpaGate", Boolean(slot.noGpaGate));
    set("fSort", slot.sort || "first_seen_desc");

    ACTIVE_PRESET_ID = "";
    ACTIVE_SAVED_SLOT_IDX = idx;
    document.querySelectorAll("#simpleTrackChips .track-chip").forEach((c) => c.classList.toggle("active", (c.dataset.trackGroup || "") === SIMPLE_TRACK_GROUP));
    if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
    updateCompanyTriggerUI();
    if (typeof syncMultiPillUI === "function") syncMultiPillUI();
    if (typeof updateLocTriggerUI === "function") updateLocTriggerUI();
    if (typeof updateTopMatchUI === "function") updateTopMatchUI();
    if (typeof renderSearchPresetsUI === "function") renderSearchPresetsUI();
    renderSavedSlotsUI();
    renderJobs();
    toast(isEn() ? `⭐ Applied "${slot.name}"` : `⭐ הופעל חיפוש שמור: "${slot.name}"`);
  }

  document.getElementById("slotImportCurrentBtn")?.addEventListener("click", () => {
    const currentSnapshot = {
      name: document.getElementById("slotNameInput")?.value.trim() || "",
      q: document.getElementById("fSearch")?.value.trim() || "",
      track: SIMPLE_TRACK_GROUP,
      subcats: [...SELECTED_SUBCATS],
      companies: [...SELECTED_COMPANIES],
      regions: [...SELECTED_REGIONS],
      city: getUserCity(),
      radiusKm: parseInt(document.getElementById("fRadiusKm")?.value || "0", 10),
      incRemote: LOC_INCLUDE_REMOTE,
      levels: [...SELECTED_LEVELS],
      works: [...SELECTED_WORK_MODES],
      firstSeenDays: FIRST_SEEN_DAYS,
      minScore: TOP_MATCH_ACTIVE ? "top" : (document.getElementById("fMinScore")?.value || "0"),
      directOnly: Boolean(document.getElementById("tDirectOnly")?.checked),
      hideAgency: Boolean(document.getElementById("tHideAgency")?.checked),
      hideGhosts: Boolean(document.getElementById("tHideGhosts")?.checked),
      noGpaGate: Boolean(document.getElementById("tNoGpaGate")?.checked),
      sort: document.getElementById("fSort")?.value || "first_seen_desc"
    };
    populateSlotModalForm(currentSnapshot, EDITING_SLOT_IDX);
    toast(isEn() ? "📥 Current filters imported" : "📥 הסינון הפעיל נמשך בהצלחה!");
  });

  document.getElementById("slotSaveApplyBtn")?.addEventListener("click", () => {
    const idx = EDITING_SLOT_IDX;
    const rawName = (document.getElementById("slotNameInput")?.value || "").trim();
    const slotObj = {
      name: rawName || T("saved_slot_default", idx + 1),
      q: (document.getElementById("slotQueryInput")?.value || "").trim(),
      track: document.getElementById("slotTrackSelect")?.value || "",
      subcats: [...SLOT_EDIT_EXTRAS.subcats],
      companies: [...SLOT_EDIT_EXTRAS.companies],
      regions: getSlotModalSelectedPills("slotRegionsPills"),
      city: SLOT_EDIT_EXTRAS.city || getUserCity(),
      radiusKm: parseInt(document.getElementById("slotRadiusSelect")?.value || "0", 10),
      incRemote: Boolean(document.getElementById("slotIncludeRemote")?.checked),
      levels: getSlotModalSelectedPills("slotLevelsPills"),
      works: getSlotModalSelectedPills("slotWorkPills"),
      firstSeenDays: parseInt(document.getElementById("slotFirstSeenSelect")?.value || "0", 10),
      minScore: document.getElementById("slotMinScoreSelect")?.value || "0",
      directOnly: Boolean(document.getElementById("slotDirectOnly")?.checked),
      hideAgency: Boolean(document.getElementById("slotHideAgency")?.checked),
      hideGhosts: Boolean(document.getElementById("slotHideGhosts")?.checked),
      noGpaGate: Boolean(document.getElementById("slotNoGpaGate")?.checked),
      sort: document.getElementById("slotSortSelect")?.value || "first_seen_desc"
    };
    while (SAVED_SEARCH_SLOTS.length <= idx) SAVED_SEARCH_SLOTS.push(null);
    SAVED_SEARCH_SLOTS[idx] = slotObj;
    SAVED_SEARCH_SLOTS = normalizeSavedSlots(SAVED_SEARCH_SLOTS);
    persistSavedSlots();
    window.closeModal("savedSlotModal");
    applySavedSlot(idx);
  });

  document.getElementById("slotClearBtn")?.addEventListener("click", () => {
    const idx = EDITING_SLOT_IDX;
    SAVED_SEARCH_SLOTS[idx] = null;
    persistSavedSlots();
    const wasActive = ACTIVE_SAVED_SLOT_IDX === idx;
    if (wasActive) ACTIVE_SAVED_SLOT_IDX = -1;
    window.closeModal("savedSlotModal");
    renderSavedSlotsUI();
    if (wasActive) window.resetAllFilters();
    toast(isEn() ? `Cleared Saved Search ${idx + 1}` : `🗑️ חיפוש שמור ${idx + 1} אופס להגדרה מחדש`);
  });

  // Boot initial v14.4 state + apply compact multi-tile grid + visual style + deep-link ?job=<id> detection!
  window.setUiMode("unified", true);
  applyGridDensity(GRID_DENSITY);
  syncVisualStyleButtons();
  syncMultiPillUI();
  updateLocTriggerUI();
  updateCompanyTriggerUI();

  // v14.9 Sort & View Density Glass Pills + Liquid-Glass Card Hover Ripple Coordinates
  document.querySelectorAll("#fSortPills [data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.sort || "first_seen_desc";
      const sel = document.getElementById("fSort");
      if (sel) {
        sel.value = val;
        if (typeof window.v98SyncAllCustomSelects === "function") window.v98SyncAllCustomSelects();
      }
      updatePrimaryFilterTilesUI();
      renderJobs();
    });
  });
  document.querySelectorAll("#fViewDensityPills [data-density]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyGridDensity(btn.dataset.density || "compact");
      if (typeof syncDensityButtons === "function") syncDensityButtons();
      updatePrimaryFilterTilesUI();
      renderJobs();
    });
  });
  document.getElementById("jobsGrid")?.addEventListener("pointermove", (ev) => {
    const card = ev.target.closest(".job-card");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${Math.round(ev.clientX - rect.left)}px`);
    card.style.setProperty("--my", `${Math.round(ev.clientY - rect.top)}px`);
  });
  updatePrimaryFilterTilesUI();
  renderSearchPresetsUI();
  updateTopMatchUI();
  renderSavedSlotsUI();
  applyMood(CURRENT_MOOD, false);
  const initialSharedJobId = new URLSearchParams(window.location.search).get("job");
  if (initialSharedJobId) {
    window.openJobDetailPage(initialSharedJobId, { isOrigin: true, skipPush: true });
  }
  if (DEFAULT_PRESET_ID && !initialSharedJobId) {
    const dp = SEARCH_PRESETS.find((x) => x.id === DEFAULT_PRESET_ID);
    if (dp) setTimeout(() => applyPreset(dp), 250);
  }

})();


// ===== v9.8 DYNAMIC USER CITY + HERO CAROUSEL + CUSTOM POPOVER DROPDOWNS =====
function getUserCity() {
  return localStorage.getItem("jr_user_city") || (window.USER && window.USER.profile && window.USER.profile.city) || "תל אביב";
}

function setUserCity(city, silent) {
  if (!city) return;
  localStorage.setItem("jr_user_city", city);
  const rc = document.getElementById("fRadiusCity");
  if (rc) {
    let found = [...rc.options].some(o => o.value === city);
    if (!found) {
      const opt = document.createElement("option");
      opt.value = city;
      opt.textContent = "📍 מוצא: " + city;
      rc.appendChild(opt);
    }
    rc.value = city;
  }
  const rk = document.getElementById("fRadiusKm");
  if (rk) {
    [...rk.options].forEach((opt, i) => {
      if (i === 0) opt.textContent = `📍 מרחק מ${city}: הכל`;
      else if (opt.value) opt.textContent = `📍 עד ${opt.value} ק"מ מ${city}`;
    });
  }
  const gpsBtn = document.getElementById("v98GpsBtn");
  if (gpsBtn) gpsBtn.textContent = `📍 המיקום שלי (${city})`;
  if (window.v98SyncAllCustomSelects) window.v98SyncAllCustomSelects();
  if (!silent && typeof renderJobs === "function") renderJobs();
}

function initV98HeroCarousel() {
  const slides = [...document.querySelectorAll("#v98HeroSlides .v98-hero-slide")];
  const dots = [...document.querySelectorAll("#v98CarouselDots .v98-dot")];
  const quoteEl = document.querySelector("#v98QuotePill span");
  if (!slides.length) return;
  const quotes = [
    "הצעד הבא בקריירה מתחיל במשרה אחת מדויקת — אנחנו כבר ניפינו את הרעש.",
    "כל שליחה חכמה עם הקו\"ח המתאים ביותר שווה 20 שליחות עיוורות.",
    "מוכנים להרים את הרמה? ההזדמנויות הכי טריות בישראל מחכות לך כאן.",
    "פחות זמן על חיפושים מתישים, יותר אנרגיה לראיונות שבאמת חשובים לך."
  ];
  let idx = 0, paused = false;
  const go = (n) => {
    idx = (n + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle("active", i === idx));
    dots.forEach((d, i) => d.classList.toggle("active", i === idx));
    if (quoteEl) quoteEl.textContent = quotes[idx % quotes.length];
  };
  dots.forEach((d, i) => d.addEventListener("click", () => go(i)));
  const hero = document.getElementById("simpleHero");
  if (hero) {
    hero.addEventListener("mouseenter", () => { paused = true; });
    hero.addEventListener("mouseleave", () => { paused = false; });
  }
  setInterval(() => { if (!paused) go(idx + 1); }, 5500);
}

function initV98CustomSelects() {
  let activeMenu = null, activeWrap = null;
  const closeActive = () => {
    if (activeMenu) activeMenu.classList.remove("open");
    if (activeWrap) activeWrap.classList.remove("open");
    activeMenu = null; activeWrap = null;
  };
  document.addEventListener("click", (e) => {
    if (activeMenu && !activeMenu.contains(e.target) && activeWrap && !activeWrap.contains(e.target)) closeActive();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeActive(); });

  const syncList = [];
  document.querySelectorAll(".filter-bar select, #simpleFilters select, .adv-filters select, select[id^='f']").forEach((sel) => {
    if (sel.dataset.v98Enhanced) return;
    sel.dataset.v98Enhanced = "1";
    const wrap = document.createElement("div");
    wrap.className = "v98-select-wrap" + (sel.classList.contains("adv-only") ? " adv-only" : "") + (sel.classList.contains("simple-only") ? " simple-only" : "");
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add("v98-native-hidden");

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "v98-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    const lbl = document.createElement("span");
    lbl.className = "v98-lbl";
    const chev = document.createElement("span");
    chev.className = "v98-select-chev";
    chev.textContent = "▼";
    trigger.append(lbl, chev);
    wrap.appendChild(trigger);

    const menu = document.createElement("div");
    menu.className = "v98-select-menu";
    menu.setAttribute("role", "listbox");
    document.body.appendChild(menu);

    const rebuildOptions = (filterText = "") => {
      const q = filterText.trim().toLowerCase();
      let listEl = menu.querySelector(".v98-menu-list");
      if (!listEl) {
        if (sel.options.length > 7) {
          const inp = document.createElement("input");
          inp.type = "search";
          inp.className = "v98-menu-search";
          inp.placeholder = "חפש אפשרות...";
          inp.addEventListener("input", () => rebuildOptions(inp.value));
          menu.appendChild(inp);
        }
        listEl = document.createElement("div");
        listEl.className = "v98-menu-list";
        menu.appendChild(listEl);
      }
      listEl.innerHTML = "";
      [...sel.options].forEach((opt) => {
        if (q && !opt.textContent.toLowerCase().includes(q)) return;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "v98-opt-btn" + (opt.value === sel.value ? " selected" : "");
        const tSpan = document.createElement("span");
        tSpan.textContent = opt.textContent;
        b.appendChild(tSpan);
        if (opt.value === sel.value) {
          const ck = document.createElement("span");
          ck.textContent = "✓";
          b.appendChild(ck);
        }
        b.addEventListener("click", () => {
          sel.value = opt.value;
          if (sel.id === "fRadiusCity") setUserCity(opt.value, true);
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          sync();
          closeActive();
        });
        listEl.appendChild(b);
      });
    };

    const sync = () => {
      const cur = sel.options[sel.selectedIndex] || sel.options[0];
      lbl.textContent = cur ? cur.textContent : "";
      wrap.classList.toggle("has-val", Boolean(sel.value && sel.selectedIndex > 0));
    };
    sync();
    syncList.push(sync);
    sel.addEventListener("change", sync);

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = menu.classList.contains("open");
      closeActive();
      if (!wasOpen) {
        menu.innerHTML = "";
        rebuildOptions("");
        const rect = trigger.getBoundingClientRect();
        menu.style.minWidth = Math.max(210, rect.width) + "px";
        menu.style.top = Math.min(window.innerHeight - 320, rect.bottom + 6) + "px";
        menu.style.left = Math.max(12, Math.min(window.innerWidth - 260, rect.left)) + "px";
        menu.classList.add("open");
        wrap.classList.add("open");
        activeMenu = menu; activeWrap = wrap;
        const sInp = menu.querySelector(".v98-menu-search");
        if (sInp) setTimeout(() => sInp.focus(), 20);
      }
    });
  });

  window.v98SyncAllCustomSelects = () => syncList.forEach(fn => fn());
}

function updateV98DynamicFreshness() {
  const fd = document.getElementById("v98FreshDate");
  const ds = document.getElementById("v98DynamicSources");
  if (fd) {
    const d = new Date();
    fd.textContent = `עודכן לאחרונה: ${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
  }
  if (ds && typeof JOBS !== "undefined") {
    const srcSet = new Set();
    JOBS.forEach(j => (j.sources || []).forEach(s => srcSet.add(s)));
    ds.textContent = `${srcSet.size} מקורות פעילים • ${JOBS.length} משרות ייחודיות (אחרי ניקוי כפילויות 3-שכבתי)`;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  initV98HeroCarousel();
  setTimeout(() => {
    setUserCity(getUserCity(), true);
    initV98CustomSelects();
    updateV98DynamicFreshness();
  }, 160);
  const gpsBtn = document.getElementById("v98GpsBtn");
  if (gpsBtn) {
    gpsBtn.addEventListener("click", () => {
      if (!navigator.geolocation) {
        const picked = prompt("הזן את שם העיר שלך (לדוגמה: תל אביב, חיפה, ירושלים, באר שבע, רחובות):", getUserCity());
        if (picked && picked.trim()) setUserCity(picked.trim());
        return;
      }
      gpsBtn.textContent = "📡 מאתר מיקום...";
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const city = window.findNearestIsraelCity ? window.findNearestIsraelCity(pos.coords.latitude, pos.coords.longitude) : "תל אביב";
          setUserCity(city);
          if (typeof toast === "function") toast(`📍 המיקום עודכן אוטומטית לעיר הקרובה: ${city}`);
        },
        () => {
          const picked = prompt("לא ניתן לקרוא GPS — הזן את העיר שלך (לדוגמה: תל אביב, חיפה, ירושלים, לוד, רחובות):", getUserCity());
          if (picked && picked.trim()) setUserCity(picked.trim());
          else setUserCity(getUserCity(), true);
        },
        { timeout: 4500 }
      );
    });
  }
});
