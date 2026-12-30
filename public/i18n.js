// Job Radar v10.0 — Full Bilingual Hebrew (RTL) & English (LTR) Engine + Hebrew Role Titles
(function () {
  const TRACK_LABELS = {
    soc: { he: "אבטחת מידע ו-SOC", en: "Cyber SOC / Blue Team" },
    "Cyber SOC / Blue Team": { he: "אבטחת מידע ו-SOC", en: "Cyber SOC / Blue Team" },
    pentest: { he: "בדיקות חדירה ואבטחת אפליקציות", en: "Pentest & AppSec" },
    "Pentest & AppSec": { he: "בדיקות חדירה ואבטחת אפליקציות", en: "Pentest & AppSec" },
    research: { he: "מחקר אבטחה ונוזקות", en: "Security Research / Malware" },
    "Security Research / Malware": { he: "מחקר אבטחה ונוזקות", en: "Security Research / Malware" },
    grc: { he: "ממשל סיכונים וניהול זהויות (GRC/IAM)", en: "GRC & IAM" },
    "GRC & IAM": { he: "ממשל סיכונים וניהול זהויות (GRC/IAM)", en: "GRC & IAM" },
    qa_auto: { he: "בדיקות אוטומציה (QA Automation)", en: "QA Automation & SDET" },
    "QA Automation & SDET": { he: "בדיקות אוטומציה (QA Automation)", en: "QA Automation & SDET" },
    qa_manual: { he: "בדיקות תוכנה ידניות (QA)", en: "QA Manual" },
    "QA Manual": { he: "בדיקות תוכנה ידניות (QA)", en: "QA Manual" },
    helpdesk: { he: "תמיכה טכנית, IT ו-NOC", en: "IT & Helpdesk / NOC" },
    "IT & Helpdesk / NOC": { he: "תמיכה טכנית, IT ו-NOC", en: "IT & Helpdesk / NOC" },
    sysadmin: { he: "ניהול מערכות ורשתות (SysAdmin)", en: "System Admin & Networking" },
    "System Admin & Networking": { he: "ניהול מערכות ורשתות (SysAdmin)", en: "System Admin & Networking" },
    devops: { he: "ענן ותשתיות (DevOps / Cloud)", en: "DevOps & Cloud" },
    "DevOps & Cloud": { he: "ענן ותשתיות (DevOps / Cloud)", en: "DevOps & Cloud" },
    embedded: { he: "תוכנה משובצת ו-C/C++ (Embedded)", en: "Embedded / C / C++ / Low-Level" },
    "Embedded / C / C++ / Low-Level": { he: "תוכנה משובצת ו-C/C++ (Embedded)", en: "Embedded / C / C++ / Low-Level" },
    algo_ai: { he: "אלגוריתמים ובינה מלאכותית (AI/ML)", en: "Algorithms & AI/ML" },
    "Algorithms & AI/ML": { he: "אלגוריתמים ובינה מלאכותית (AI/ML)", en: "Algorithms & AI/ML" },
    data_bi: { he: "נתונים ואנליטיקה (Data & BI)", en: "Data & BI" },
    "Data & BI": { he: "נתונים ואנליטיקה (Data & BI)", en: "Data & BI" },
    mobile: { he: "פיתוח מובייל (Android / iOS)", en: "Mobile (Android/iOS)" },
    "Mobile (Android/iOS)": { he: "פיתוח מובייל (Android / iOS)", en: "Mobile (Android/iOS)" },
    frontend: { he: "פיתוח צד לקוח (Frontend)", en: "Frontend" },
    Frontend: { he: "פיתוח צד לקוח (Frontend)", en: "Frontend" },
    backend: { he: "פיתוח צד שרת (Backend)", en: "Backend" },
    Backend: { he: "פיתוח צד שרת (Backend)", en: "Backend" },
    fullstack: { he: "פיתוח Fullstack", en: "Fullstack" },
    Fullstack: { he: "פיתוח Fullstack", en: "Fullstack" },
    rpa: { he: "אוטומציה וסקריפטים (RPA)", en: "Automation & Scripting / RPA" },
    "Automation & Scripting / RPA": { he: "אוטומציה וסקריפטים (RPA)", en: "Automation & Scripting / RPA" },
    defense: { he: "תעשייה ביטחונית וממשלה", en: "Defense / Gov Tech" },
    "Defense / Gov Tech": { he: "תעשייה ביטחונית וממשלה", en: "Defense / Gov Tech" },
    product: { he: "ניהול מוצר ותפעול טכנולוגי", en: "Product / Tech Ops" },
    "Product / Tech Ops": { he: "ניהול מוצר ותפעול טכנולוגי", en: "Product / Tech Ops" },
    general_swe: { he: "סטודנט תוכנה / פיתוח כללי", en: "Software Student / General SWE" },
    "Software Student / General SWE": { he: "סטודנט תוכנה / פיתוח כללי", en: "Software Student / General SWE" },
    "International Remote (No IL Office)": { he: "רימוט בינלאומי (חו\"ל)", en: "International Remote (No IL Office)" },
    hw_elec: { he: "הנדסת חשמל, אלקטרוניקה ושבבים", en: "Hardware, Electrical & Chips" },
    "Hardware, Electrical & Chips": { he: "הנדסת חשמל, אלקטרוניקה ושבבים", en: "Hardware, Electrical & Chips" },
    biomed: { he: "הנדסה רפואית וביו-רפואה (MedTech)", en: "Biomedical & MedTech Engineering" },
    "Biomedical & MedTech Engineering": { he: "הנדסה רפואית וביו-רפואה (MedTech)", en: "Biomedical & MedTech Engineering" },
    mech_ind: { he: "הנדסת מכונות, תעשייה וניהול ואופטיקה", en: "Mechanical, Industrial & Optics Engineering" },
    "Mechanical, Industrial & Optics Engineering": { he: "הנדסת מכונות, תעשייה וניהול ואופטיקה", en: "Mechanical, Industrial & Optics Engineering" },
  };

  const DICT = {
    he: {
      page_title: "Job Radar — משרות הייטק פתוחות ומעקב הגשות",
      brand_sub: "משרות הייטק חיות • חיפוש נקי ומעקב הגשות",
      mode_simple: "✨ תצוגה נקייה",
      mode_advanced: "🎛️ סינון מתקדם",
      btn_open_auth: "כניסה / הרשמה",
      guest_badge: "אורח",
      logout: "התנתק",

      // Guest Welcome Banner
      guest_kicker: "👋 צפייה כאורח • ללא התחברות",
      guest_title: "כל משרות ההייטק הפתוחות במקום אחד — נקי ופשוט",
      guest_desc: "אפשר לחפש, לסנן ולגשת ישירות לכל משרה כבר עכשיו. רוצה לשמור משרות, לעקוב אחרי הגשות ולהתאים קורות חיים?",
      guest_cta_auth: "כניסה / הרשמה בחינם",
      btn_open_control_center: "🎛️ מרכז הבקרה ואווירה",

      // Clean Auth Modal
      auth_tab_login: "התחברות",
      auth_tab_register: "הרשמה חדשה",
      auth_sub_login: "הכנס אימייל וסיסמה כדי לגשת למשרות השמורות, למעקב ולקורות החיים שלך.",
      auth_sub_register: "צור חשבון חינמי תוך שניות — מייל אישור יישלח אוטומטית לכתובת שלך.",
      lbl_full_name: "שם מלא",
      lbl_email: "כתובת אימייל",
      lbl_password: "סיסמה",
      ph_name: "לדוגמה: יעל לוי",
      ph_email: "name@example.com",
      ph_pass: "מינימום 8 תווים",
      auth_pass_hint: "מומלץ לשלב אותיות ומספרים (8–128 תווים).",
      btn_login: "התחבר לחשבון",
      btn_register: "צור חשבון חדש",
      auth_security_note: "🔒 החיבור מוצפן ומאובטח • ללא שיתוף מידע לצד שלישי",
      guest_continue_btn: "המשך צפייה כאורח",
      auth_prompt_save: "התחבר או פתח חשבון חינמי כדי לשמור משרות ולנהל את המעקב האישי שלך.",
      auth_prompt_cvs: "התחבר או פתח חשבון חינמי כדי להעלות קורות חיים ולקבל התאמה אישית.",
      auth_prompt_profile: "התחבר כדי לשמור את פרטי הפרופיל שלך למילוי מהיר.",
      auth_or: "או",

      // Main Tabs / Profile Workspace (v11.0)
      tab_jobs: "🎯 משרות",
      tab_crm: "📋 המעקב שלי",
      tab_analytics: "📊 סטטיסטיקת קו\"ח",
      tab_cvs: "📄 קורות חיים",
      tab_ai: "🧠 פרופיל AI",
      tab_profile: "⚡ הפרופיל שלי",
      metric_active_jobs: "משרות פתוחות",
      metric_top_match: "התאמה מובילה",
      top_match_cfg_title: "🎯 סף התאמה מובילה",
      top_match_cfg_sub: "מאיזה אחוז התאמה משרה תיחשב \"התאמה מובילה\":",
      top_match_apply_btn: "הצג משרות",
      saved_slot_default: (n) => `חיפוש שמור ${n}`,
      saved_slot_empty: "לחץ להגדרה",
      saved_slot_active: "פעיל כרגע ✓",
      saved_slot_edit_tip: "ערוך הגדרות חיפוש שמור",
      nav_profile: "מרכז הבקרה",
      back_to_jobs: "← חזרה לחיפוש משרות",
      profile_hub_title: "מרכז הבקרה והפרופיל",
      profile_hub_sub: "ניהול המעקב אחרי הגשות, קורות החיים והפרטים האישיים במקום אחד.",
      ptab_crm: "📋 המעקב שלי",
      ptab_cvs: "📄 קורות החיים שלי",
      ptab_details: "⚡ פרטים אישיים ותוסף",
      ptab_analytics: "📊 סטטיסטיקת קו\"ח",
      ptab_ai: "🧠 פרופיל AI",

      // Focused Card & Job Details Popup (v12.1)
      card_overview_label: "🎯 מה כוללת המשרה:",
      card_must_label: "✅ דרישות חובה (טכנולוגיות, ניסיון, תואר וקריטי):",
      card_tech_label: "🛠️ טכנולוגיות:",
      card_fit_label: "🧠 התאמה לפרופיל שלך:",
      card_fit_gaps: "לשים לב / חסר:",
      modal_overview_title: "🎯 מה כוללת המשרה (תכל'ס)",
      modal_must_title: "✅ דרישות חובה (טכנולוגיות, ניסיון, תואר, ממוצע וקריטי)",
      modal_nice_title: "✨ יתרון / כדאי שיהיה",
      modal_cv_title: "📄 קורות החיים המומלצים",
      modal_btn_outreach_tip: "הודעות למגייס וטקסטים להדבקה",
      modal_btn_notes_tip: "הערות אישיות, שלב מעקב ושכר משוער",
      modal_apply_btn: "🚀 פתח להגשה ↗",
      modal_mark_applied: "✅ סמן כ\"הגשתי\"",
      modal_no_details: "לצפייה בפירוט המלא פתח את קישור המשרה הישיר באתר המעסיק.",
      modal_quick_copy_title: "⚡ העתקה מהירה (פרטים אישיים)",

      // Search & Filters
      search_label: "מצא את המשרה הבאה שלך",
      search_sub: "חיפוש חופשי וסינון פשוט — כל המשרות הפתוחות ישירות מהמעסיקים.",
      ph_search: "🔍 חפש תפקיד, חברה או טכנולוגיה...",
      gps_btn: "📍 המיקום שלי",
      chip_all: "✨ הכל",
      chip_dev: "💻 פיתוח תוכנה",
      chip_cyber: "🛡️ סייבר ואבטחת מידע",
      chip_qa: "🧪 QA ואוטומציה",
      chip_it: "☁️ IT ותמיכה",
      chip_global: "🌍 חברות גלובליות",
      opt_all_domains: "כל התחומים",
      opt_all_work: "🏠 כל אופני העבודה",
      opt_remote: "מהבית (Remote)",
      opt_hybrid: "היברידי (Hybrid)",
      opt_onsite: "מהמשרד (On-site)",
      reset_filters: "↺ נקה סינון",
      upsell_adv: "צריך עוד אפשרויות סינון? עבור לסינון מתקדם ←",
      showing_jobs: (n) => `מציג ${n} משרות פתוחות`,
      no_jobs_found: "לא נמצאו משרות לפי הסינון שבחרת.",

      // CV Vault & Optional Mode & Google Drive
      cv_optional_title: "קורות חיים — אופציונלי לגמרי",
      cv_optional_desc: "לא חובה להעלות קורות חיים. אפשר לגלוש בכל המשרות בלי קו\"ח, להעלות PDF מהמחשב או לייבא ישירות מ-Google Drive.",
      cv_optional_toggle: "גלוש ללא התאמת קורות חיים",
      cv_skip_btn: "← חזרה למשרות",
      cv_title: "📄 קורות החיים שלי",
      cv_sub: "העלה קובצי PDF מהמחשב או ייבא ישירות מקישור ב-Google Drive (עד 30 קבצים).",
      cv_local_title: "💻 העלאה מהמחשב",
      cv_local_drop: "⬆️ לחץ כאן או גרור קובץ PDF",
      cv_local_hint: "שמירה מאובטחת ופרטית לחשבון שלך",
      cv_drive_title: "☁️ יבוא מ-Google Drive",
      cv_drive_desc: "הדבק קישור לקובץ PDF ב-Google Drive — המערכת תייבא אותו ישירות ללא הורדה למחשב.",
      ph_drive_url: "https://drive.google.com/file/d/.../view",
      ph_drive_name: "שם קובץ (אופציונלי)",
      btn_import_drive: "☁️ ייבא מ-Google Drive",
      cv_drive_hint: "טיפ: הגדר בקובץ שיתוף \"כל מי שיש לו קישור → צפייה\".",
      ph_cv_search: "🔍 חפש קובץ קו\"ח...",
      cv_role_label: "תפקיד / תחום:",
      cv_status_done: "✅ מוכן להתאמה",
      cv_status_pending: "⏳ בעיבוד",
      cv_status_local: "💾 שמור במכשיר",
      cv_empty_guest: "התחבר כדי להעלות קורות חיים ולקבל התאמה אישית למשרות.",

      // CRM / Profile
      crm_title: "📋 המעקב שלי",
      crm_desc: "כל המשרות ששמרת או הגשת אליהן — כולל תזכורת מעקב אחרי 7 ימים.",
      export_csv: "⬇️ ייצוא ל-CSV",
      profile_title: "⚡ פרופיל למילוי מהיר",
      profile_desc: "הפרטים כאן משמשים להעתקה מהירה בטפסי הגשה ובתוסף הכרום האופציונלי.",
      btn_save_profile: "💾 שמור פרופיל",
      btn_download_ext: "⬇️ הורד תוסף כרום (אופציונלי)",
      btn_sync_ext: "⚡ סנכרן לתוסף הכרום",

      // Source trust labels (clean consumer copy — no "no registration" clutter)
      src_direct_nologin: "פתח להגשה",
      src_official_portal: "פתח להגשה",
      src_open_board: "מקור",
      src_source: "מקור",
      src_agency: "השמה",
      src_all_publishers: "כל הקישורים למשרה זו:",
      src_more: (n) => `+${n} מקורות`,

      // Holistic Candidate Profile & External Telegram/Community Search (v11.5)
      cand_profile_title: "🧠 פרופיל מועמד מאוחד (ניתוח AI של כלל קורות החיים)",
      cand_profile_sub: "ניתוח רוחבי של כל קורות החיים שלך יחד — כדי להבין חוזקות, פערים והתאמה כללית למועמד.",
      cand_strengths_title: "💪 חוזקות בולטות שלך",
      cand_gaps_title: "🎯 נקודות לחיזוק / פערים לשים לב אליהם",
      cand_tracks_title: "🏆 התאמה לפי תחומים",
      cand_watchout_title: "⚠️ תפקידים עם סיכוי נמוך יותר",
      cand_reanalyze_btn: "🔄 רענן ניתוח מועמד מלא",
      cand_empty_note: "כדי לקבל ניתוח עומק של חוזקות, פערים והתאמה לפי תחומים, העלה לפחות קובץ קורות חיים אחד והמתן לסבב ה-AI.",
      modal_fit_title: "🧠 התאמה אישית לפרופיל המועמד שלך",
      exp_student: "סטודנט / ללא ניסיון",
      exp_0: "ללא ניסיון נדרש",
      exp_1: "עד שנת ניסיון",
      exp_2: "עד שנתיים ניסיון",

      // Actions
      cv_mode_off_badge: "צפייה חופשית",
      open_details: "פרטים והגשה",
      direct_apply: "פתיחת המשרה ↗",
      salary_info: "שכר ופרטים",
      save_job: "שמור",
      saved_job: "נשמר ✓",
      hide_job: "הסתר",
      match_label: "התאמה",
      best_cv_lbl: "קו\"ח מומלץ:",
      drive_importing: "⏳ מייבא קובץ מ-Google Drive...",
      drive_import_ok: (name) => `✅ "${name}" יובא בהצלחה מ-Google Drive!`,
      drive_import_err: (msg) => `❌ שגיאה ביבוא מ-Drive: ${msg}`,
      cv_disabled_toast: "✅ מצב ללא קורות חיים הופעל.",
      cv_enabled_toast: "✅ התאמת קורות חיים הופעלה מחדש.",
    },
    en: {
      page_title: "Job Radar — Live Hi-Tech Jobs & Application Tracker",
      brand_sub: "Live Hi-Tech Jobs • Clean Search & Application Tracker",
      mode_simple: "✨ Clean View",
      mode_advanced: "🎛️ Advanced Filters",
      btn_open_auth: "Sign In / Join",
      guest_badge: "Guest",
      logout: "Sign Out",

      // Guest Welcome Banner
      guest_kicker: "👋 Guest Preview • No Login Needed",
      guest_title: "All open hi-tech roles in one calm, clean place",
      guest_desc: "Browse, filter, and apply directly right now. Want to save roles, track applications, and match your CV?",
      guest_cta_auth: "Sign In / Free Account",

      // Clean Auth Modal
      auth_tab_login: "Sign In",
      auth_tab_register: "Create Account",
      auth_sub_login: "Enter your email and password to access your saved jobs, tracker, and CVs.",
      auth_sub_register: "Create a free account in seconds — a confirmation email will be sent automatically.",
      lbl_full_name: "Full Name",
      lbl_email: "Email Address",
      lbl_password: "Password",
      ph_name: "e.g. Alex Cohen",
      ph_email: "name@example.com",
      ph_pass: "Minimum 8 characters",
      auth_pass_hint: "Use at least 8 characters (up to 128).",
      btn_login: "Sign In",
      btn_register: "Create Account",
      auth_security_note: "🔒 Encrypted & secure connection • Zero third-party sharing",
      guest_continue_btn: "Continue browsing as Guest",
      auth_prompt_save: "Sign in or create a free account to save roles and track applications.",
      auth_prompt_cvs: "Sign in or create a free account to upload CVs and get personalized matching.",
      auth_prompt_profile: "Sign in to save your quick-apply profile details.",
      auth_or: "or",

      // Main Tabs / Profile Workspace (v11.0)
      tab_jobs: "🎯 Jobs",
      tab_crm: "📋 My Tracker",
      tab_analytics: "📊 CV Stats",
      tab_cvs: "📄 My CVs",
      tab_ai: "🧠 AI Profile",
      tab_profile: "⚡ My Profile",
      metric_active_jobs: "Open Jobs",
      metric_top_match: "Top Match",
      top_match_cfg_title: "🎯 Top Match Threshold",
      top_match_cfg_sub: "Minimum match percentage to qualify as Top Match:",
      top_match_apply_btn: "Show Jobs",
      saved_slot_default: (n) => `Saved Search ${n}`,
      saved_slot_empty: "Click to configure",
      saved_slot_active: "Active ✓",
      saved_slot_edit_tip: "Edit saved search settings",
      nav_profile: "Control Center",
      back_to_jobs: "← Back to Job Search",
      profile_hub_title: "Control Center & Profile",
      profile_hub_sub: "Manage your application tracker, CVs, and personal details in one place.",
      ptab_crm: "📋 My Tracker",
      ptab_cvs: "📄 My CVs",
      ptab_details: "⚡ Details & Extension",
      ptab_analytics: "📊 CV Stats",
      ptab_ai: "🧠 AI Profile",

      // Focused Card & Job Details Popup (v12.1)
      card_overview_label: "🎯 What You'll Do:",
      card_must_label: "✅ Must-Have Requirements:",
      card_tech_label: "🛠️ Tech Stack:",
      card_fit_label: "🧠 Your Fit:",
      card_fit_gaps: "Gaps to note:",
      modal_overview_title: "🎯 What You'll Actually Do",
      modal_must_title: "✅ Must-Have Requirements (Tech, YOE, Degree, GPA & Critical)",
      modal_nice_title: "✨ Nice to Have",
      modal_cv_title: "📄 Recommended CV",
      modal_btn_outreach_tip: "Recruiter messages & copy snippets",
      modal_btn_notes_tip: "Personal notes, tracker & salary",
      modal_apply_btn: "🚀 Open to Apply ↗",
      modal_mark_applied: "✅ Mark as Applied",
      modal_no_details: "Open the direct job link to see full details on the employer's site.",
      modal_quick_copy_title: "⚡ Quick Copy (Personal Details)",

      // Search & Filters
      search_label: "Find your next role",
      search_sub: "Simple search and clear filters — fresh openings linked straight to employers.",
      ph_search: "🔍 Search role, company, or skill...",
      gps_btn: "📍 My Location",
      chip_all: "✨ All",
      chip_dev: "💻 Software",
      chip_cyber: "🛡️ Cyber & Security",
      chip_qa: "🧪 QA & Automation",
      chip_it: "☁️ IT & Support",
      chip_global: "🌍 Global Tech",
      opt_all_domains: "All Roles",
      opt_all_work: "🏠 All Work Modes",
      opt_remote: "Remote",
      opt_hybrid: "Hybrid",
      opt_onsite: "On-site",
      reset_filters: "↺ Clear Filters",
      upsell_adv: "Need more filters? Switch to Advanced →",
      showing_jobs: (n) => `Showing ${n} open roles`,
      no_jobs_found: "No jobs match your current filters.",

      // CV Vault & Optional Mode & Google Drive
      cv_optional_title: "CVs are completely optional",
      cv_optional_desc: "You can browse all open roles without a CV, upload a PDF from your device, or import directly from Google Drive.",
      cv_optional_toggle: "Browse without CV matching",
      cv_skip_btn: "Back to Jobs →",
      cv_title: "📄 My CVs",
      cv_sub: "Upload PDFs from your computer or import straight from a Google Drive link (up to 30 files).",
      cv_local_title: "💻 Upload from Computer",
      cv_local_drop: "⬆️ Click or drag PDF here",
      cv_local_hint: "Stored privately and securely in your account",
      cv_drive_title: "☁️ Import from Google Drive",
      cv_drive_desc: "Paste a Google Drive PDF link — imported directly without downloading to your device.",
      ph_drive_url: "https://drive.google.com/file/d/.../view",
      ph_drive_name: "Custom filename (optional)",
      btn_import_drive: "☁️ Import from Google Drive",
      cv_drive_hint: "Tip: Set Drive sharing to \"Anyone with the link → Viewer\".",
      ph_cv_search: "🔍 Search CVs...",
      cv_role_label: "Target Role:",
      cv_status_done: "✅ Ready to Match",
      cv_status_pending: "⏳ Processing",
      cv_status_local: "💾 Saved Locally",
      cv_empty_guest: "Sign in to upload CVs and unlock personalized job matching.",

      // CRM / Profile
      crm_title: "📋 My Application Tracker",
      crm_desc: "Track every saved and applied role — with automatic 7-day follow-up reminders.",
      export_csv: "⬇️ Export CSV",
      profile_title: "⚡ Quick-Apply Profile",
      profile_desc: "Used for fast copy-paste on application forms and the optional Chrome extension.",
      btn_save_profile: "💾 Save Profile",
      btn_download_ext: "⬇️ Download Chrome Extension (Optional)",
      btn_sync_ext: "⚡ Sync to Chrome Extension",

      // Source trust labels (clean consumer copy)
      src_direct_nologin: "Apply Direct",
      src_official_portal: "Official Portal",
      src_open_board: "Source",
      src_source: "Source",
      src_agency: "Agency",
      src_all_publishers: "All links for this role:",
      src_more: (n) => `+${n} more`,

      // Holistic Candidate Profile & External Telegram/Community Search (v11.5)
      cand_profile_title: "🧠 Holistic Candidate Profile (All CVs Combined)",
      cand_profile_sub: "Cross-CV synthesis of your strengths, gaps, and best-fit tracks as one candidate.",
      cand_strengths_title: "💪 Your Key Strengths",
      cand_gaps_title: "🎯 Gaps to Watch / Strengthen",
      cand_tracks_title: "🏆 Domain Fit Breakdown",
      cand_watchout_title: "⚠️ Lower-Fit Roles",
      cand_reanalyze_btn: "🔄 Refresh Full Candidate Analysis",
      cand_empty_note: "Upload at least one PDF CV to unlock holistic strengths, gaps, and domain-fit scoring.",
      modal_fit_title: "🧠 Personal Fit for Your Profile",
      exp_student: "Student / Entry-Level",
      exp_0: "0 YOE required",
      exp_1: "Up to 1 YOE",
      exp_2: "Up to 2 YOE",

      // Actions
      cv_mode_off_badge: "Open Browse",
      open_details: "Details & Apply",
      direct_apply: "Open Role ↗",
      salary_info: "Salary & Info",
      btn_open_control_center: "🎛️ Control Center & Moods",
      save_job: "Save",
      saved_job: "Saved ✓",
      hide_job: "Hide",
      match_label: "Match",
      best_cv_lbl: "Best CV:",
      drive_importing: "⏳ Importing PDF from Google Drive...",
      drive_import_ok: (name) => `✅ "${name}" imported from Google Drive!`,
      drive_import_err: (msg) => `❌ Drive import failed: ${msg}`,
      cv_disabled_toast: "✅ Browse-without-CV mode enabled.",
      cv_enabled_toast: "✅ CV matching re-enabled.",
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

  function domainLabel(domainOrId) {
    if (!domainOrId) return "";
    const entry = TRACK_LABELS[domainOrId];
    if (!entry) return domainOrId;
    return currentLang === "en" ? entry.en : entry.he;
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
    domainLabel,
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
