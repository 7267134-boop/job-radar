// Job Radar v9.9 — Full Bilingual Hebrew (RTL) & English (LTR) Engine
(function () {
  const DICT = {
    he: {
      page_title: 'Job Radar v9.9 — משרות הייטק חיות, מעקב הגשות וכספת קו"ח',
      brand_sub: 'משרות הייטק חיות • מעקב הגשות CRM • קו"ח אופציונלי מהמחשב או מ-Drive',
      mode_simple: '✨ מצב פשוט',
      mode_advanced: '🎛️ מצב מתקדם',
      ext_disconnected: '⚪ תוסף כרום לא מחובר',
      sync_waiting: '🩺 סטטוס שרת וחיבורים',
      guest: 'אורח',
      sync_now: '🔄 סנכרן',
      logout: 'התנתק',

      // Onboarding & Auth
      onb_kicker: 'ברוך הבא ל-Job Radar v9.9',
      onb_title: 'מקום אחד נקי למציאת משרות הייטק ומעקב הגשות',
      onb_desc: 'המערכת אוספת עבורך משרות הייטק חיות ישירות מאתרי חברות, עוזרת לעקוב אחרי כל הגשה, ומאפשרת התאמת קורות חיים אופציונלית — ללא עלות.',
      onb_step1_title: '1. מתחברים ב-10 שניות',
      onb_step1_desc: 'פותחים חשבון חינמי (נשלח מייל אישור אוטומטי) או נכנסים לחשבון קיים. אפשר גם לנסות מיד במצב דמו.',
      onb_step2_title: '2. רואים משרות מיד — בלי חובת קו"ח',
      onb_step2_desc: 'מסננים לפי תחום, עיר, מרחק ואופן עבודה. המשרות מתעדכנות אוטומטית כל 15 דקות.',
      onb_step3_title: '3. קו"ח אופציונלי מהמחשב או מ-Google Drive',
      onb_step3_desc: 'רוצה ציון התאמה? אפשר להעלות PDF מהמחשב או לייבא ישירות מקישור ב-Google Drive — או לעבוד לגמרי בלי קו"ח.',
      onb_health_btn: '🩺 בדוק סטטוס שרת וחיבורי API',
      auth_tab_login: 'התחברות',
      auth_tab_register: 'הרשמה חדשה',
      auth_sub_login: 'הכנס אימייל וסיסמה כדי להיכנס ללוח המשרות והמעקב שלך.',
      auth_sub_register: 'צור חשבון חדש בחינם — מייל אישור יישלח אוטומטית לכתובת שלך.',
      ph_name: 'שם מלא',
      ph_email: 'כתובת אימייל',
      ph_pass: 'סיסמה (מינימום 8 תווים)',
      btn_login: 'התחבר לחשבון',
      btn_register: 'צור חשבון חדש',
      btn_demo: '✨ נסה מצב דמו אינטראקטיבי (ללא הרשמה)',
      auth_or: 'או',

      // Main Tabs
      tab_jobs: '🎯 משרות',
      tab_crm: '📋 המעקב שלי',
      tab_analytics: '📊 משפך קו"ח',
      tab_cvs: '📄 קורות חיים (אופציונלי)',
      tab_ai: '🧠 אשף פרופיל AI',
      tab_profile: '⚡ פרופיל ותוסף',

      // Hero & Filters
      hero_pill: '✨ מצב פשוט • נקי ומהיר',
      hero_title: 'המשרות הכי מדויקות עבורך היום',
      hero_sub: 'משרות הייטק מעודכנות מ-ATS ישיר — עם אפשרות להתאמת קו"ח או עבודה חופשית בלי קו"ח.',
      hero_quote: 'הצעד הבא בקריירה מתחיל במשרה אחת מדויקת — אנחנו כבר ניפינו את הרעש.',
      metric_active_jobs: 'משרות פעילות',
      metric_top_match: 'התאמה 80%+',
      chip_all: '✨ הכל',
      chip_cyber: '🛡️ סייבר ואבטחת מידע',
      chip_dev: '💻 פיתוח תוכנה',
      chip_qa: '🧪 QA ואוטומציה',
      chip_it: '☁️ IT, רשתות ו-Help Desk',
      chip_global: '🌍 חברות גלובליות בישראל',
      ph_search: '🔍 חפש תפקיד, חברה או טכנולוגיה ( / )...',
      gps_btn: '📍 המיקום שלי',
      opt_all_domains: 'כל התחומים',
      opt_all_work: '🏠 כל אופני העבודה',
      opt_remote: 'מהבית (Remote)',
      opt_hybrid: 'היברידי (Hybrid)',
      opt_onsite: 'מהמשרד (On-site)',
      reset_filters: '↺ נקה סינון',
      upsell_adv: '🎛️ צריך סינון מתקדם לפי שכר, חברה ו-No-GPA? עבור למצב מתקדם ←',
      fresh_il_filter: '🌍 סינון IL פעיל',
      fresh_src_tag: '🛡️ תיוג Direct / Agency',

      // CV Vault & Optional Mode & Google Drive
      cv_optional_title: 'מצב קורות חיים אופציונלי',
      cv_optional_desc: 'העלאת קורות חיים אינה חובה. ניתן לכבות התאמת קו"ח ולגלוש בכל המשרות וה-CRM בחופשיות, או להעלות מהמחשב / מ-Google Drive.',
      cv_optional_toggle: 'כבה התאמת קורות חיים (גלישה ללא קו"ח)',
      cv_skip_btn: '← דלג וחזור למשרות',
      cv_title: '📄 כספת קורות החיים (אופציונלי • עד 30 PDF)',
      cv_sub: 'בחר אם להעלות קובץ PDF מהמחשב או לייבא ישירות מקישור ב-Google Drive.',
      cv_local_title: '💻 העלאה מהמחשב',
      cv_local_drop: '⬆️ לחץ כאן או גרור קבצי PDF',
      cv_local_hint: 'נשמר מקומית + גיבוי מאובטח ב-Google Drive Vault',
      cv_drive_title: '☁️ יבוא ישירות מ-Google Drive',
      cv_drive_desc: 'הדבק קישור לקובץ PDF ב-Google Drive (או מזהה קובץ) — המערכת תייבא אותו ישירות לכספת ללא צורך בהורדה למחשב.',
      ph_drive_url: 'https://drive.google.com/file/d/.../view',
      ph_drive_name: 'שם קובץ מותאם (אופציונלי, למשל CV_Cyber.pdf)',
      btn_import_drive: '☁️ ייבא PDF מ-Google Drive',
      cv_drive_hint: 'טיפ: ודא שבקובץ ב-Drive מוגדר שיתוף "כל מי שיש לו קישור → צפייה" (או משותף עם חשבון המערכת).',
      ph_cv_search: '🔍 חפש קובץ קו"ח לפי שם או מילת מפתח...',

      // CRM / AI / Profile
      crm_title: '📋 לוח CRM ומעקב הגשות (Kanban)',
      crm_desc: 'מעקב אחרי כל משרה, תזכורת Follow-Up אוטומטית אחרי 7 ימים וזיהוי Ghosted אחרי 21 ימים.',
      export_csv: '⬇️ ייצוא CRM ל-CSV',
      profile_title: '⚡ פרופיל הגשה מהירה + סנכרון לתוסף כרום',
      btn_save_profile: '💾 שמור פרופיל',
      btn_sync_ext: '⚡ סנכרן לתוסף הכרום',
      btn_download_ext: '⬇️ הורד תוסף כרום (ZIP)',

      // System Health & API Warnings Modal
      health_title: '🩺 סטטוס שרת, מקורות מידע ואזהרות API',
      health_sub: 'בדיקה חיה של Worker API, בסיס הנתונים D1, גיליון המשרות, Drive Bridge והיסטוריית Cron.',
      health_run_btn: '🔄 הרץ בדיקת חיבורים חיה',
      health_loading: 'מריץ בדיקות חיות מול כל השירותים...',
      health_warnings_title: '⚠️ אזהרות ובדיקות API',
      health_no_warnings: '✅ אין אזהרות פעילות — כל החיבורים תקינים.',
      health_sources_title: '📡 מקורות מידע פעילים ב-D1',
      health_syncs_title: '🕒 ריצות Cron וסנכרון אחרונות (האזנת שרת)',
      health_obs_note: 'Cloudflare Worker Observability מופעל בשרת לתיעוד בקשות ושגיאות.',

      // Dynamic UI strings
      showing_jobs: (n) => `מציג ${n} משרות`,
      cv_mode_off_badge: 'ללא קו"ח',
      open_details: 'פרטים והגשה',
      direct_apply: 'הגשה ישירה ↗',
      save_job: 'שמור',
      saved_job: 'נשמר ✓',
      hide_job: 'הסתר',
      match_label: 'התאמה',
      drive_importing: '⏳ מייבא PDF מ-Google Drive...',
      drive_import_ok: (name) => `✅ הקובץ "${name}" יובא בהצלחה מ-Google Drive!`,
      drive_import_err: (msg) => `❌ שגיאה ביבוא מ-Drive: ${msg}`,
      cv_disabled_toast: '✅ מצב ללא קו"ח הופעל — ניתן לגלוש ולהגיש למשרות בחופשיות.',
      cv_enabled_toast: '✅ התאמת קורות חיים הופעלה מחדש.',
      src_direct_nologin: 'גישה ישירה ללא הרשמה',
      src_official_portal: 'פורטל מעסיק רשמי',
      src_open_board: 'מקור פתוח (ללא הרשמה)',
      src_source: 'מקור',
      src_agency: 'חברת השמה',
      src_all_publishers: 'כל המקורות והקישורים הישירים למשרה זו:',
      src_more: (n) => `+${n} מקורות`,
    },
    en: {
      page_title: 'Job Radar v9.9 — Live Hi-Tech Jobs, CRM & Optional CV Vault',
      brand_sub: 'Live Hi-Tech Jobs • Application CRM • Optional Local & Google Drive CV Vault',
      mode_simple: '✨ Simple Mode',
      mode_advanced: '🎛️ Advanced Mode',
      ext_disconnected: '⚪ Chrome Ext Disconnected',
      sync_waiting: '🩺 System & API Status',
      guest: 'Guest',
      sync_now: '🔄 Sync Now',
      logout: 'Sign Out',

      // Onboarding & Auth
      onb_kicker: 'Welcome to Job Radar v9.9',
      onb_title: 'One clean workspace to find hi-tech jobs and track every application',
      onb_desc: 'Automatically collects live hi-tech roles from direct company ATS boards, tracks your applications, and offers optional CV matching — 100% free.',
      onb_step1_title: '1. Connect in 10 seconds',
      onb_step1_desc: 'Create a free account (welcome email sent automatically) or sign in. You can also explore instantly in Demo Mode.',
      onb_step2_title: '2. Browse live jobs immediately — no CV required',
      onb_step2_desc: 'Filter by domain, city, radius, and work mode. Live jobs sync automatically every 15 minutes.',
      onb_step3_title: '3. Optional CV upload from Computer or Google Drive',
      onb_step3_desc: 'Want smart match scores? Upload a PDF from your device or import straight from a Google Drive link — or browse with CV matching turned off.',
      onb_health_btn: '🩺 Check Live Server & API Status',
      auth_tab_login: 'Sign In',
      auth_tab_register: 'Create Account',
      auth_sub_login: 'Enter your email and password to access your job board and CRM.',
      auth_sub_register: 'Open a free account — a confirmation email will be sent automatically.',
      ph_name: 'Full Name',
      ph_email: 'Email Address',
      ph_pass: 'Password (min 8 characters)',
      btn_login: 'Sign In',
      btn_register: 'Create Account',
      btn_demo: '✨ Try Interactive Demo (No Sign-Up)',
      auth_or: 'or',

      // Main Tabs
      tab_jobs: '🎯 Jobs',
      tab_crm: '📋 My Tracker',
      tab_analytics: '📊 CV Funnel',
      tab_cvs: '📄 CVs (Optional)',
      tab_ai: '🧠 AI Profile Wizard',
      tab_profile: '⚡ Profile & Extension',

      // Hero & Filters
      hero_pill: '✨ Simple Mode • Clean & Fast',
      hero_title: 'Your best-matched hi-tech roles today',
      hero_sub: 'Fresh roles synced directly from company ATS boards — with optional CV matching or pure distraction-free browsing.',
      hero_quote: 'Your next career move starts with one accurate role — we already filtered out the noise.',
      metric_active_jobs: 'Active Jobs',
      metric_top_match: '80%+ Match',
      chip_all: '✨ All',
      chip_cyber: '🛡️ Cyber & Security',
      chip_dev: '💻 Software Engineering',
      chip_qa: '🧪 QA & Automation',
      chip_it: '☁️ IT, Cloud & Help Desk',
      chip_global: '🌍 Global Tech in Israel',
      ph_search: '🔍 Search role, company, or skill ( / )...',
      gps_btn: '📍 My Location',
      opt_all_domains: 'All Domains',
      opt_all_work: '🏠 All Work Modes',
      opt_remote: 'Remote',
      opt_hybrid: 'Hybrid',
      opt_onsite: 'On-site',
      reset_filters: '↺ Reset Filters',
      upsell_adv: '🎛️ Need salary, company, or No-GPA filters? Switch to Advanced Mode →',
      fresh_il_filter: '🌍 IL Filter Active',
      fresh_src_tag: '🛡️ Direct / Agency Tagging',

      // CV Vault & Optional Mode & Google Drive
      cv_optional_title: 'Optional CV Mode',
      cv_optional_desc: 'Uploading a CV is completely optional. You can turn off CV matching to browse jobs & use the CRM freely, or add CVs from your computer or Google Drive.',
      cv_optional_toggle: 'Disable CV matching (Browse without CV)',
      cv_skip_btn: 'Skip & Back to Jobs →',
      cv_title: '📄 Personal CV Vault (Optional • Up to 30 PDFs)',
      cv_sub: 'Upload PDF files from your computer or import directly from a Google Drive link.',
      cv_local_title: '💻 Upload from Computer',
      cv_local_drop: '⬆️ Click or drag PDF files here',
      cv_local_hint: 'Stored locally + securely backed up to Google Drive Vault',
      cv_drive_title: '☁️ Import Directly from Google Drive',
      cv_drive_desc: 'Paste any Google Drive PDF link (or File ID) — imported directly to your vault without downloading to your device.',
      ph_drive_url: 'https://drive.google.com/file/d/.../view',
      ph_drive_name: 'Custom filename (optional, e.g. CV_Backend.pdf)',
      btn_import_drive: '☁️ Import PDF from Google Drive',
      cv_drive_hint: 'Tip: Make sure the Drive file is shared as "Anyone with the link → Viewer" (or shared with the system account).',
      ph_cv_search: '🔍 Search CVs by filename or keyword...',

      // CRM / AI / Profile
      crm_title: '📋 Application CRM & Tracker (Kanban)',
      crm_desc: 'Track every application stage, automatic 7-day Follow-Up reminders, and 21-day Ghosted alerts.',
      export_csv: '⬇️ Export CRM to CSV',
      profile_title: '⚡ Quick-Apply Profile & Chrome Extension Sync',
      btn_save_profile: '💾 Save Profile',
      btn_sync_ext: '⚡ Sync to Chrome Extension',
      btn_download_ext: '⬇️ Download Chrome Extension (ZIP)',

      // System Health & API Warnings Modal
      health_title: '🩺 Server Telemetry, Data Sources & API Warnings',
      health_sub: 'Live diagnostics for Worker API, D1 database, Live Jobs Sheet, Drive Bridge, and Cron sync runs.',
      health_run_btn: '🔄 Run Live Connection Check',
      health_loading: 'Running live probes across all services...',
      health_warnings_title: '⚠️ API Warnings & Health Checks',
      health_no_warnings: '✅ Zero active warnings — all connections are healthy.',
      health_sources_title: '📡 Active Data Sources in D1',
      health_syncs_title: '🕒 Recent Cron & Server Sync Runs',
      health_obs_note: 'Cloudflare Worker Observability is enabled for server request & error logging.',

      // Dynamic UI strings
      showing_jobs: (n) => `Showing ${n} jobs`,
      cv_mode_off_badge: 'No CV Mode',
      open_details: 'Details & Apply',
      direct_apply: 'Apply Direct ↗',
      save_job: 'Save',
      saved_job: 'Saved ✓',
      hide_job: 'Hide',
      match_label: 'Match',
      drive_importing: '⏳ Importing PDF from Google Drive...',
      drive_import_ok: (name) => `✅ "${name}" imported directly from Google Drive!`,
      drive_import_err: (msg) => `❌ Drive import failed: ${msg}`,
      cv_disabled_toast: '✅ Browse-without-CV mode enabled — all jobs & CRM remain fully active.',
      cv_enabled_toast: '✅ CV matching re-enabled.',
      src_direct_nologin: 'Direct No-Login',
      src_official_portal: 'Official Employer Portal',
      src_open_board: 'Open Board (No Login)',
      src_source: 'Source',
      src_agency: 'Placement Agency',
      src_all_publishers: 'All Publishers & Direct Links for This Role:',
      src_more: (n) => `+${n} more`,
    },
  };

  let currentLang = "he";
  try {
    const saved = localStorage.getItem("jr_lang");
    if (saved === "en" || saved === "he") currentLang = saved;
  } catch {}

  function t(key, ...args) {
    const table = DICT[currentLang] || DICT.he;
    const val = table[key] !== undefined ? table[key] : (DICT.he[key] !== undefined ? DICT.he[key] : key);
    return typeof val === "function" ? val(...args) : val;
  }

  function applyDomTranslations() {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === "en" ? "ltr" : "rtl";
    document.title = t("page_title");

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (k) el.textContent = t(k);
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      const k = el.getAttribute("data-i18n-ph");
      if (k) el.setAttribute("placeholder", t(k));
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const k = el.getAttribute("data-i18n-title");
      if (k) el.setAttribute("title", t(k));
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const isAct = btn.dataset.lang === currentLang;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-pressed", String(isAct));
    });
  }

  function setLang(lang) {
    currentLang = lang === "en" ? "en" : "he";
    try { localStorage.setItem("jr_lang", currentLang); } catch {}
    applyDomTranslations();
    if (typeof window.onJobRadarLangChange === "function") {
      window.onJobRadarLangChange(currentLang);
    }
  }

  window.JobRadarI18n = {
    t,
    getLang: () => currentLang,
    setLang,
    applyDomTranslations,
  };

  document.addEventListener("DOMContentLoaded", () => {
    applyDomTranslations();
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.dataset.lang));
    });
  });
})();
