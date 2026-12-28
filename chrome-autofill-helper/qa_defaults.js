// Job Radar Copilot Pro v10.0 — Shared Bilingual Q&A Bank, Israeli Geo Coords & URL Canonicalizer
(() => {
  if (typeof globalThis.JR_SHARED_V10 !== "undefined") return;

  const DEFAULT_API_BASE = "https://job-radar-api.7267134.workers.dev";
  const DEFAULT_WEB_BASE = "https://job-radar-web.7267134.workers.dev";
  const MODE3_ALLOWED_ATS = ["comeet", "greenhouse", "lever", "ashby"];

  const DEFAULT_SETTINGS = {
    autofillEnabled: true,     // Master Quick ON/OFF switch ("כן השלמה / לא השלמה")
    hudStartCollapsed: true,   // Start HUD as tiny non-intrusive pill (never jumps over form!)
    hideHudCompletely: false,  // Optional zero-popup silent mode on external ATS sites
    mutedHosts: [],            // Per-domain muted HUD list
    automationDial: "copilot", // "observer" | "copilot" | "batch" | "safe_auto"
    mode3Enabled: false,       // Hard OFF by default; restricted to MODE3_ALLOWED_ATS
    mode3DailyCap: 10,
    mode3HourlyCap: 5,
    mode3CooldownMinMs: 120000,
    mode3CooldownMaxMs: 300000,
    autoAcceptPrivacy: true,
    stopOnCaptcha: true,
    skipHoneypots: true,
    requireZeroYellowForAuto: true,
    alertsEnabled: true,
    pollIntervalMin: 15,
    onlySinceLastAck: true,    // Count ONLY new jobs added since last click/ack!
    maxNotifsPerDay: 3,        // Daily desktop reminder cap (0 = unlimited)
    minJobsPerNotif: 1,        // Min accumulated new jobs before desktop alert fires
    maxJobsPerDigest: 10,      // Max jobs summarized per reminder
    alertMinScore: 70,
    alertMaxAgeHours: 48,
    alertMaxDistanceKm: 45,
    alertDirectOnly: false,
    alertIncludeRemote: true,
    alertPreferredDomains: [],
    alertWorkModes: [],
    alertLevels: [],
    userCity: "לוד",
    userCoords: null,
    uiMood: "calm",
    uiTheme: "light",
    quietHoursEnabled: true,
    quietStart: "22:00",
    quietEnd: "08:00"
  };

  // 34 Canonical Bilingual (HE + EN) Recurring Israeli Hi-Tech Screening Q&A Rules
  const DEFAULT_QA_BANK = [
    {
      id: "work_auth_il",
      category: "legal",
      labelHe: "אישור עבודה / אזרחות בישראל",
      controlTypes: ["radio", "select", "checkbox", "combobox", "text"],
      keywordsHe: ["אישור עבודה", "זכאי לעבוד", "אזרח ישראלי", "אזרחות ישראלית", "היתר עבודה"],
      keywordsEn: ["authorized to work", "legally authorized", "eligible to work", "work permit", "israeli citizen"],
      regex: ["(authorized|eligible|legally).{0,25}(work|employ).{0,20}(israel|il)?", "אישור עבודה|זכאי.{0,10}לעבוד|אזרח.{0,6} ישראלי"],
      negativeRegex: ["visa|sponsorship|ויזה|חסות"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן", "Authorized to work in Israel", "Citizen", "אזרח ישראלי"], boolean: true },
      autoFillAllowed: true,
      priority: 95,
      source: "default"
    },
    {
      id: "visa_sponsorship",
      category: "legal",
      labelHe: "צורך בוויזה / Sponsorship",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["ויזה", "אשרת עבודה", "חסות", "ספונסרשיפ"],
      keywordsEn: ["visa", "sponsorship", "require sponsorship", "future sponsorship"],
      regex: ["(require|need).{0,25}(visa|sponsorship)", "זקוק.{0,10}(לויזה|לאשרת עבודה|חסות|ספונסרשיפ)"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "No sponsorship required", "Not required"], boolean: false },
      autoFillAllowed: true,
      priority: 96,
      source: "default"
    },
    {
      id: "student_status",
      category: "academic",
      labelHe: "סטטוס סטודנט פעיל",
      controlTypes: ["radio", "select", "combobox", "text"],
      keywordsHe: ["סטודנט", "לומד לתואר", "סטודנט פעיל", "לימודים אקדמיים"],
      keywordsEn: ["currently enrolled", "current student", "pursuing a degree", "are you a student"],
      regex: ["(currently|are you).{0,18}(enrolled|studying|student)", "(סטודנט|לומד).{0,15}(פעיל|לתואר)"],
      answer: { text: "Yes - B.Sc. Computer Science student at The Open University of Israel", textHe: "כן — סטודנט למדעי המחשב באוניברסיטה הפתוחה", selectAliases: ["Yes", "כן", "Student", "Currently enrolled", "סטודנט"], boolean: true },
      autoFillAllowed: true,
      priority: 90,
      source: "default"
    },
    {
      id: "university_name",
      category: "academic",
      labelHe: "מוסד לימודים",
      controlTypes: ["text", "select", "combobox"],
      keywordsHe: ["מוסד לימודים", "אוניברסיטה", "מכללה", "מוסד אקדמי"],
      keywordsEn: ["university", "institution", "school name", "college", "academic institution"],
      regex: ["(university|institution|school|college)", "מוסד לימודים|אוניברסיטה|מכללה|מוסד אקדמי"],
      negativeRegex: ["high school|תיכון"],
      answer: { text: "{{profile.university||The Open University of Israel}}", textHe: "האוניברסיטה הפתוחה", selectAliases: ["The Open University of Israel", "Open University of Israel", "Open University", "האוניברסיטה הפתוחה"] },
      autoFillAllowed: true,
      priority: 88,
      source: "default"
    },
    {
      id: "degree_major",
      category: "academic",
      labelHe: "תואר ותחום לימודים",
      controlTypes: ["text", "select", "combobox"],
      keywordsHe: ["תחום לימודים", "חוג", "מגמה", "תואר ב", "פקולטה"],
      keywordsEn: ["major", "field of study", "degree", "discipline", "program"],
      regex: ["(major|field of study|degree program|discipline|faculty)", "תחום לימודים|חוג|מגמה|תואר ב"],
      answer: { text: "{{profile.degree||B.Sc. Computer Science}}", textHe: "מדעי המחשב (B.Sc.)", selectAliases: ["Computer Science", "B.Sc. Computer Science", "Bachelor", "B.Sc", "מדעי המחשב"] },
      autoFillAllowed: true,
      priority: 86,
      source: "default"
    },
    {
      id: "semesters_remaining",
      category: "academic",
      labelHe: "יתרת סמסטרים לסיום",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["סמסטרים", "יתרת לימודים", "נותרו לסיום", "שנת לימודים"],
      keywordsEn: ["semesters remaining", "semesters left", "remaining semesters", "years left"],
      regex: ["(semesters?|years?).{0,18}(remaining|left|to graduat)", "סמסטרים.{0,12}(נותר|עד לסיום)|יתרת (לימודים|סמסטרים)"],
      answer: { text: "{{profile.semesters_left||4}}", textHe: "{{profile.semesters_left||4}}", selectAliases: ["4", "3", "3-4", "4+", "2+ years"] },
      autoFillAllowed: true,
      priority: 85,
      source: "default"
    },
    {
      id: "graduation_year",
      category: "academic",
      labelHe: "צפי שנת סיום תואר",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["שנת סיום", "צפי סיום", "מועד סיום תואר"],
      keywordsEn: ["expected graduation", "graduation year", "estimated graduation"],
      regex: ["(expected|estimated).{0,15}graduat|graduat.{0,10}year", "שנת סיום|צפי סיום"],
      answer: { text: "{{profile.graduation_year||2027}}", textHe: "{{profile.graduation_year||2027}}", selectAliases: ["2027", "2028"] },
      autoFillAllowed: true,
      priority: 84,
      source: "default"
    },
    {
      id: "gpa_score",
      category: "academic",
      labelHe: "ממוצע ציונים (GPA)",
      controlTypes: ["number", "text"],
      keywordsHe: ["ממוצע ציונים", "ממוצע תואר", "ממוצע אקדמי"],
      keywordsEn: ["gpa", "grade point average", "academic average", "grade average"],
      regex: ["\\bgpa\\b|grade.{0,12}average|academic.{0,10}score", "ממוצע.{0,10}(ציונים|תואר|אקדמי)"],
      answer: { text: "{{profile.gpa||}}", textHe: "{{profile.gpa||}}" },
      autoFillAllowed: false,
      priority: 82,
      source: "default"
    },
    {
      id: "availability_days",
      category: "availability",
      labelHe: "ימי עבודה בשבוע / היקף משרה",
      controlTypes: ["text", "number", "select", "combobox", "radio"],
      keywordsHe: ["ימי עבודה", "כמה ימים", "היקף משרה", "זמינות שבועית"],
      keywordsEn: ["days per week", "hours per week", "weekly availability", "work scope", "part time"],
      regex: ["(days?|hours?).{0,15}(per week|available|commit)", "ימי עבודה|כמה ימים.{0,10}(זמין|יכול)|היקף משרה"],
      answer: { text: "{{profile.availability||3-4 days/week (flexible)}}", textHe: "{{profile.availability||3-4 ימים בשבוע (גמיש)}}", selectAliases: ["3-4", "3", "4", "Part-time", "Student", "Full-time", "חלקית", "משרת סטודנט", "גמיש"] },
      autoFillAllowed: false,
      priority: 80,
      source: "default"
    },
    {
      id: "availability_shifts",
      category: "availability",
      labelHe: "זמינות למשמרות / ערב / סופ\"ש",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["משמרות", "עבודה בלילה", "סופ\"ש", "משמרות 24/7"],
      keywordsEn: ["shifts", "night shift", "weekend", "24/7", "flexible hours"],
      regex: ["(shift|evening|night|weekend|24/7).{0,15}(work|available|willing)?", "משמרות|עבודה ב(ערב|לילה|סופ.?ש)"],
      answer: { text: "Yes, flexible", textHe: "כן, גמיש", selectAliases: ["Yes", "כן", "Flexible", "גמיש"], boolean: true },
      autoFillAllowed: false,
      priority: 78,
      source: "default"
    },
    {
      id: "notice_period",
      category: "availability",
      labelHe: "תקופת הודעה מוקדמת / תאריך התחלה",
      controlTypes: ["text", "select", "combobox", "number"],
      keywordsHe: ["הודעה מוקדמת", "זמינות לתחילת עבודה", "מתי תוכל להתחיל", "תאריך התחלה"],
      keywordsEn: ["notice period", "earliest start", "when can you start", "start date", "available to start"],
      regex: ["(notice period|earliest start|when can you start|available to start)", "הודעה מוקדמת|זמינות לתחילת עבודה|מתי.{0,10}להתחיל"],
      answer: { text: "{{profile.notice_period||Immediate}}", textHe: "{{profile.notice_period||מיידי}}", selectAliases: ["Immediate", "Immediately", "ASAP", "0", "מיידי", "מיידית"] },
      autoFillAllowed: true,
      priority: 86,
      source: "default"
    },
    {
      id: "salary_expectations",
      category: "comp",
      labelHe: "ציפיות שכר",
      controlTypes: ["text", "number"],
      keywordsHe: ["ציפיות שכר", "שכר מבוקש", "שכר שעתי", "דרישות שכר"],
      keywordsEn: ["salary expectation", "expected salary", "desired salary", "compensation", "hourly rate"],
      regex: ["(salary|compensation|expected.{0,10}(pay|wage|rate))", "ציפיות שכר|שכר מבוקש|דרישות שכר"],
      answer: { text: "{{profile.salary_expect||Flexible / Market Standard}}", textHe: "{{profile.salary_expect||גמיש / בהתאם למקובל}}" },
      autoFillAllowed: false,
      priority: 82,
      source: "default"
    },
    {
      id: "years_experience",
      category: "experience",
      labelHe: "שנות ניסיון",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["שנות ניסיון", "כמה שנות ניסיון", "ותק"],
      keywordsEn: ["years of experience", "how many years", "total experience"],
      regex: ["(how many|total).{0,12}years?.{0,15}experience|years? of experience", "שנות ניסיון|כמה שנות ניסיון"],
      answer: { text: "0-1", textHe: "0-1", selectAliases: ["0", "0-1", "Less than 1 year", "1", "ללא ניסיון", "פחות משנה"] },
      autoFillAllowed: false,
      priority: 75,
      source: "default"
    },
    {
      id: "location_city",
      category: "location",
      labelHe: "עיר / מיקום מגורים",
      controlTypes: ["text", "combobox", "select"],
      keywordsHe: ["עיר מגורים", "מקום מגורים", "יישוב", "מיקום"],
      keywordsEn: ["current location", "city", "where are you located", "residence"],
      regex: ["(current.{0,8}location|\\bcity\\b|where do you live|residence)", "עיר מגורים|מקום מגורים|יישוב"],
      answer: { text: "{{profile.city||Lod, Israel}}", textHe: "{{profile.city||לוד, ישראל}}", selectAliases: ["Lod", "Lod, Israel", "לוד", "Center", "מרכז", "Tel Aviv District", "Israel"] },
      autoFillAllowed: true,
      priority: 84,
      source: "default"
    },
    {
      id: "work_mode_hybrid",
      category: "location",
      labelHe: "עבודה היברידית / מהמשרד / ניידות",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["היברידי", "מהמשרד", "מרחוק", "הגעה למשרדי", "ניידות"],
      keywordsEn: ["hybrid", "on-site", "in-office", "commute", "willing to work on-site"],
      regex: ["(hybrid|on.?site|in.?office|commute)", "היברידי|מהמשרד|הגעה למשרדי"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן", "Hybrid", "היברידי", "On-site"], boolean: true },
      autoFillAllowed: true,
      priority: 79,
      source: "default"
    },
    {
      id: "privacy_consent",
      category: "consent",
      labelHe: "אישור מדיניות פרטיות ותנאי שימוש",
      controlTypes: ["checkbox"],
      keywordsHe: ["מדיניות הפרטיות", "תנאי השימוש", "שמירת נתונים", "מאשר שמירת"],
      keywordsEn: ["privacy policy", "terms of service", "gdpr", "consent to process", "retain my data", "privacy notice"],
      regex: ["(privacy policy|privacy notice|terms.{0,10}(use|service)|gdpr|consent.{0,20}(process|store|data))", "מדיניות הפרטיות|תנאי השימוש|מאשר.{0,15}(שמירת|עיבוד)"],
      negativeRegex: ["newsletter|marketing|promotional|דיוור|שיווקי|ניוזלטר"],
      answer: { boolean: true },
      autoFillAllowed: true,
      priority: 92,
      source: "default"
    },
    {
      id: "marketing_opt_in",
      category: "consent",
      labelHe: "סירוב לדיוור שיווקי",
      controlTypes: ["checkbox"],
      keywordsHe: ["דיוור", "שיווקי", "ניוזלטר"],
      keywordsEn: ["newsletter", "marketing", "promotional", "future offers"],
      regex: ["(newsletter|marketing|promotional|future offers)", "דיוור|שיווקי|ניוזלטר"],
      answer: { boolean: false },
      autoFillAllowed: true,
      priority: 93,
      source: "default"
    },
    {
      id: "how_heard",
      category: "meta",
      labelHe: "איך שמעת עלינו?",
      controlTypes: ["select", "combobox", "text"],
      keywordsHe: ["איך שמעת", "מאיפה הגעת", "כיצד הגעת למשרה", "מקור הגעה"],
      keywordsEn: ["how did you hear", "where did you find", "referral source", "how did you learn"],
      regex: ["(how did you hear|where did you find|referral source|how did you learn)", "איך שמעת|מאיפה הגעת|כיצד הגעת"],
      answer: { text: "Company Website", textHe: "אתר החברה", selectAliases: ["Company Website", "LinkedIn", "Job Board", "Other", "לינקדאין", "אתר החברה", "אחר"] },
      autoFillAllowed: true,
      priority: 81,
      source: "default"
    },
    {
      id: "english_level",
      category: "academic",
      labelHe: "רמת אנגלית",
      controlTypes: ["select", "radio", "combobox", "text"],
      keywordsHe: ["רמת אנגלית", "אנגלית ברמה"],
      keywordsEn: ["english proficiency", "english level", "fluent in english"],
      regex: ["english.{0,15}(level|proficien|fluen)", "רמת אנגלית|אנגלית ברמה"],
      answer: { text: "High / Fluent", textHe: "גבוהה מאוד", selectAliases: ["Fluent", "High", "Advanced", "Professional", "גבוהה", "גבוהה מאוד", "Yes", "כן"], boolean: true },
      autoFillAllowed: true,
      priority: 80,
      source: "default"
    },
    {
      id: "url_linkedin",
      category: "links",
      labelHe: "פרופיל LinkedIn",
      controlTypes: ["text", "url"],
      keywordsHe: ["לינקדאין", "פרופיל לינקדאין"],
      keywordsEn: ["linkedin", "linkedin profile", "linkedin url"],
      regex: ["linkedin", "לינקדאין"],
      answer: { text: "{{profile.linkedin||}}" },
      autoFillAllowed: true,
      priority: 97,
      source: "default"
    },
    {
      id: "url_github",
      category: "links",
      labelHe: "פרופיל GitHub",
      controlTypes: ["text", "url"],
      keywordsHe: ["גיטהאב"],
      keywordsEn: ["github", "git repository", "github url"],
      regex: ["github", "גיטהאב"],
      answer: { text: "{{profile.github||}}" },
      autoFillAllowed: true,
      priority: 97,
      source: "default"
    },
    {
      id: "cover_letter_dynamic",
      category: "cover",
      labelHe: "מכתב מקדים / הערות נוספות",
      controlTypes: ["textarea"],
      keywordsHe: ["מכתב מקדים", "הערות נוספות", "ספר על עצמך", "מידע נוסף"],
      keywordsEn: ["cover letter", "why do you want", "tell us about yourself", "additional information", "anything else"],
      regex: ["(cover letter|why do you want|tell us about yourself|additional info|anything else)", "מכתב מקדים|הערות נוספות|ספר על עצמך|מידע נוסף"],
      answer: { text: "{{profile.intro_template||Hi {company} team, I'm a B.Sc. Computer Science student at The Open University of Israel applying for the {title} role. I'd be glad to share relevant production projects and discuss how I can contribute.}}" },
      autoFillAllowed: false,
      priority: 72,
      source: "default"
    },
    {
      id: "id_number_policy",
      category: "legal",
      labelHe: "מספר תעודת זהות (ידני בלבד — אבטחה)",
      controlTypes: ["text", "number"],
      keywordsHe: ["תעודת זהות", "ת.ז", "ת״ז", "מספר זהות"],
      keywordsEn: ["national id", "israeli id", "id number", "passport number"],
      regex: ["(national|israeli|citizen).{0,10}id.{0,8}(number|num)?|\\bssn\\b", "תעודת זהות|מספר זהות|ת\\.?\"?ז"],
      answer: { text: "", textHe: "" },
      autoFillAllowed: false,
      priority: 99,
      source: "default"
    },
    {
      id: "military_service",
      category: "background",
      labelHe: "שירות צבאי / לאומי / טכנולוגי",
      controlTypes: ["text", "textarea", "select", "radio", "combobox"],
      keywordsHe: ["שירות צבאי", "שירות לאומי", "רקע צבאי", "יחידה צבאית", "צבא"],
      keywordsEn: ["military service", "army service", "idf", "national service", "veteran"],
      regex: ["(military|army|idf|national).{0,15}service", "שירות (צבאי|לאומי|טכנולוגי)|רקע צבאי"],
      answer: { text: "Completed full service", textHe: "שירות מלא", selectAliases: ["Yes", "כן", "Full service", "Completed", "שירות מלא", "פטור"] },
      autoFillAllowed: false,
      priority: 77,
      source: "default"
    },
    {
      id: "security_clearance",
      category: "legal",
      labelHe: "סיווג ביטחוני",
      controlTypes: ["radio", "select", "combobox", "text"],
      keywordsHe: ["סיווג ביטחוני", "סיווג בטחוני", "תחקיר ביטחוני"],
      keywordsEn: ["security clearance", "clearance level", "active clearance"],
      regex: ["security.{0,10}clearance|clearance.{0,10}level", "סיווג בי?טחוני|תחקיר בי?טחוני"],
      answer: { text: "Eligible / No active clearance", textHe: "זכאי לעבור סיווג / אין סיווג פעיל", selectAliases: ["No", "לא", "Eligible", "זכאי"] },
      autoFillAllowed: false,
      priority: 78,
      source: "default"
    },
    {
      id: "drivers_license",
      category: "logistics",
      labelHe: "רישיון נהיגה / רכב פרטי",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["רישיון נהיגה", "רשיון נהיגה", "רכב פרטי", "ניידות עם רכב"],
      keywordsEn: ["driver's license", "drivers license", "driving license", "own a car", "reliable transportation"],
      regex: ["driv(er'?s?|ing).{0,10}licen[cs]e|own.{0,8}car", "רי?שיון נהיגה|רכב פרטי"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן", "Category B", "B"], boolean: true },
      autoFillAllowed: false,
      priority: 74,
      source: "default"
    },
    {
      id: "portfolio_website",
      category: "links",
      labelHe: "אתר אישי / תיק עבודות (Portfolio)",
      controlTypes: ["text", "url"],
      keywordsHe: ["תיק עבודות", "פורטפוליו", "אתר אישי", "קישור לפרויקטים"],
      keywordsEn: ["portfolio", "personal website", "website url", "project link"],
      regex: ["portfolio|personal.{0,8}(site|website|page)", "תיק עבודות|פורטפוליו|אתר אישי"],
      answer: { text: "{{profile.portfolio||}}", textHe: "{{profile.portfolio||}}" },
      autoFillAllowed: true,
      priority: 91,
      source: "default"
    },
    {
      id: "hebrew_level",
      category: "academic",
      labelHe: "רמת עברית",
      controlTypes: ["select", "radio", "combobox", "text"],
      keywordsHe: ["רמת עברית", "ידיעת עברית", "שפת אם עברית"],
      keywordsEn: ["hebrew proficiency", "hebrew level", "fluent in hebrew", "speak hebrew"],
      regex: ["hebrew.{0,15}(level|proficien|fluen|native)", "רמת עברית|שליטה בעברית"],
      answer: { text: "Native / Mother tongue", textHe: "שפת אם", selectAliases: ["Native", "Fluent", "Mother tongue", "שפת אם", "גבוהה מאוד", "Yes", "כן"], boolean: true },
      autoFillAllowed: true,
      priority: 83,
      source: "default"
    },
    {
      id: "worked_here_before",
      category: "meta",
      labelHe: "האם עבדת / התראיינת בעבר בחברה?",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["עבדת בעבר", "התראיינת בעבר", "מועמדות קודמת", "עובד לשעבר"],
      keywordsEn: ["previously worked", "worked for us", "previously applied", "former employee", "interviewed before"],
      regex: ["(previously|ever).{0,15}(worked|employed|applied|interviewed)", "(עבדת|התראיינת|הגשת).{0,12}(בעבר|לפני כן)|עובד לשעבר"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "Never"], boolean: false },
      autoFillAllowed: true,
      priority: 87,
      source: "default"
    },
    {
      id: "employee_referral",
      category: "meta",
      labelHe: "הפניית עובד / חבר מביא חבר",
      controlTypes: ["text", "radio", "select"],
      keywordsHe: ["חבר מביא חבר", "הפניית עובד", "מכיר עובד", "מי הפנה אותך"],
      keywordsEn: ["referred by", "employee referral", "know someone", "referral name"],
      regex: ["employee.{0,10}referral|referred.{0,8}by|referral.{0,8}name", "חבר מביא חבר|הפניית עובד|מכיר עובד"],
      answer: { text: "No / N/A", textHe: "לא", selectAliases: ["No", "לא", "None", "N/A"], boolean: false },
      autoFillAllowed: false,
      priority: 73,
      source: "default"
    },
    {
      id: "programming_languages",
      category: "experience",
      labelHe: "שפות תכנות / טכנולוגיות מרכזיות",
      controlTypes: ["text", "textarea"],
      keywordsHe: ["שפות תכנות", "טכנולוגיות עיקריות", "ידע טכני", "כלי פיתוח"],
      keywordsEn: ["programming languages", "tech stack", "main technologies", "coding languages"],
      regex: ["programming.{0,10}language|tech.{0,8}stack|primary.{0,10}technolog", "שפות תכנות|טכנולוגיות.{0,10}עיקריות"],
      answer: { text: "Python, JavaScript/TypeScript, C, C#, SQL, Git, Linux", textHe: "Python, JavaScript/TypeScript, C, C#, SQL, Git, Linux" },
      autoFillAllowed: false,
      priority: 76,
      source: "default"
    },
    {
      id: "age_18_confirm",
      category: "legal",
      labelHe: "אישור גיל 18 ומעלה",
      controlTypes: ["radio", "select", "checkbox"],
      keywordsHe: ["בן 18", "מעל גיל 18", "גיל 18 ומעלה"],
      keywordsEn: ["18 years of age", "at least 18", "over 18", "age 18"],
      regex: ["(at least|over|above).{0,8}18|18.{0,10}(years|older)", "מעל גיל 18|גיל 18 ומעלה|בן 18"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן"], boolean: true },
      autoFillAllowed: true,
      priority: 89,
      source: "default"
    },
    {
      id: "bg_check_consent",
      category: "consent",
      labelHe: "הסכמה לבדיקת רקע (ידני בלבד)",
      controlTypes: ["radio", "select", "checkbox"],
      keywordsHe: ["בדיקת רקע", "בדיקות מהימנות", "מבחני אמינות"],
      keywordsEn: ["background check", "background screening", "reliability test"],
      regex: ["background.{0,10}(check|screening|verification)", "בדיק(ת|ות) (רקע|מהימנות|אמינות)"],
      answer: { text: "", textHe: "" },
      autoFillAllowed: false,
      priority: 94,
      source: "default"
    },
    {
      id: "transcript_note",
      category: "academic",
      labelHe: "הערה על גיליון ציונים / אישור לימודים",
      controlTypes: ["text", "textarea"],
      keywordsHe: ["גיליון ציונים", "גליון ציונים", "אישור לימודים", "הערה על לימודים"],
      keywordsEn: ["transcript", "grade sheet", "academic transcript", "enrollment confirmation"],
      regex: ["(grade|academic).{0,10}(sheet|transcript)|\\btranscript\\b", "גל?יון ציונים|אישור לימודים"],
      answer: { text: "Available upon request (Open University B.Sc. Computer Science).", textHe: "זמין על פי דרישה (האוניברסיטה הפתוחה, מדעי המחשב)." },
      autoFillAllowed: false,
      priority: 71,
      source: "default"
    }
  ];

  // 70 Israeli Cities & Hi-Tech Parks Coordinate Map for Haversine Distance (Synced with scoring_engine.js v14.0)
  const IL_CITY_COORDS = {
    lod: [31.9514, 34.8953], "לוד": [31.9514, 34.8953],
    "airport city": [31.9889, 34.9181], "איירפורט סיטי": [31.9889, 34.9181], "קריית שדה התעופה": [31.9889, 34.9181], "ben gurion": [31.9889, 34.9181],
    ramla: [31.9292, 34.8625], "רמלה": [31.9292, 34.8625],
    shoham: [31.9986, 34.9453], "שוהם": [31.9986, 34.9453],
    "beer yaakov": [31.9433, 34.8350], "be'er ya'akov": [31.9433, 34.8350], "באר יעקב": [31.9433, 34.8350],
    rishon: [31.9730, 34.7925], "rishon lezion": [31.9730, 34.7925], "ראשון לציון": [31.9730, 34.7925], "ראשל\"צ": [31.9730, 34.7925],
    rehovot: [31.8928, 34.8113], "רחובות": [31.8928, 34.8113],
    "ness ziona": [31.9293, 34.7987], "nes ziona": [31.9293, 34.7987], "נס ציונה": [31.9293, 34.7987],
    yavne: [31.8780, 34.7398], "יבנה": [31.8780, 34.7398],
    modiin: [31.8969, 35.0104], "modi'in": [31.8969, 35.0104], "מודיעין": [31.8969, 35.0104],
    "or yehuda": [32.0292, 34.8578], "אור יהודה": [32.0292, 34.8578],
    yehud: [32.0332, 34.8878], "יהוד": [32.0332, 34.8878],
    "kiryat ono": [32.0636, 34.8553], "קריית אונו": [32.0636, 34.8553],
    holon: [32.0114, 34.7748], "חולון": [32.0114, 34.7748],
    "bat yam": [32.0171, 34.7454], "בת ים": [32.0171, 34.7454],
    "tel aviv": [32.0853, 34.7818], "tel-aviv": [32.0853, 34.7818], "תל אביב": [32.0853, 34.7818], tlv: [32.0853, 34.7818], "gush dan": [32.0853, 34.7818], "גוש דן": [32.0853, 34.7818], center: [32.0853, 34.7818], "מרכז": [32.0853, 34.7818],
    "ramat gan": [32.0680, 34.8248], "רמת גן": [32.0680, 34.8248],
    givatayim: [32.0723, 34.8125], "גבעתיים": [32.0723, 34.8125],
    "bnei brak": [32.0807, 34.8338], "בני ברק": [32.0807, 34.8338],
    "givat shmuel": [32.0782, 34.8473], "גבעת שמואל": [32.0782, 34.8473],
    "petah tikva": [32.0840, 34.8878], "petach tikva": [32.0840, 34.8878], "פתח תקווה": [32.0840, 34.8878], "פ\"ת": [32.0840, 34.8878],
    "rosh haayin": [32.0956, 34.9566], "rosh ha'ayin": [32.0956, 34.9566], "ראש העין": [32.0956, 34.9566],
    herzliya: [32.1624, 34.8447], herzlia: [32.1624, 34.8447], "הרצליה": [32.1624, 34.8447],
    "ramat hasharon": [32.1461, 34.8394], "רמת השרון": [32.1461, 34.8394],
    "hod hasharon": [32.1500, 34.8833], "הוד השרון": [32.1500, 34.8833],
    raanana: [32.1848, 34.8713], "ra'anana": [32.1848, 34.8713], "רעננה": [32.1848, 34.8713],
    "kfar saba": [32.1750, 34.9069], "כפר סבא": [32.1750, 34.9069],
    "even yehuda": [32.2695, 34.8878], "אבן יהודה": [32.2695, 34.8878],
    netanya: [32.3215, 34.8532], "נתניה": [32.3215, 34.8532],
    "kfar yona": [32.3171, 34.9355], "כפר יונה": [32.3171, 34.9355],
    hadera: [32.4340, 34.9197], "חדרה": [32.4340, 34.9197],
    "pardes hanna": [32.4730, 34.9700], "פרדס חנה": [32.4730, 34.9700], "כרכור": [32.4730, 34.9700],
    caesarea: [32.5000, 34.9000], "קיסריה": [32.5000, 34.9000],
    binyamina: [32.5210, 34.9467], "בנימינה": [32.5210, 34.9467],
    "zichron yaakov": [32.5707, 34.9517], "זכרון יעקב": [32.5707, 34.9517],
    jerusalem: [31.7683, 35.2137], "ירושלים": [31.7683, 35.2137], "har hotzvim": [31.7683, 35.2137], "הר חוצבים": [31.7683, 35.2137],
    "beit shemesh": [31.7470, 34.9881], "בית שמש": [31.7470, 34.9881],
    mevaseret: [31.8017, 35.1506], "מבשרת ציון": [31.8017, 35.1506],
    "maale adumim": [31.7767, 35.2977], "מעלה אדומים": [31.7767, 35.2977],
    ariel: [32.1045, 35.1745], "אריאל": [32.1045, 35.1745],
    haifa: [32.7940, 34.9896], "חיפה": [32.7940, 34.9896], matam: [32.7940, 34.9896], "מת\"מ": [32.7940, 34.9896],
    nesher: [32.7667, 35.0333], "נשר": [32.7667, 35.0333],
    "tirat carmel": [32.7600, 34.9719], "טירת כרמל": [32.7600, 34.9719],
    "kiryat ata": [32.8055, 35.1030], "קריית אתא": [32.8055, 35.1030],
    "kiryat bialik": [32.8333, 35.0833], "קריית ביאליק": [32.8333, 35.0833],
    "kiryat motzkin": [32.8372, 35.0772], "קריית מוצקין": [32.8372, 35.0772],
    yokneam: [32.6594, 35.1100], yoqneam: [32.6594, 35.1100], "יקנעם": [32.6594, 35.1100],
    "migdal haemek": [32.6761, 35.2406], "מגדל העמק": [32.6761, 35.2406],
    afula: [32.6078, 35.2897], "עפולה": [32.6078, 35.2897],
    nazareth: [32.6996, 35.3035], "נצרת": [32.6996, 35.3035], "נוף הגליל": [32.6996, 35.3035],
    karmiel: [32.9136, 35.2961], "כרמיאל": [32.9136, 35.2961],
    akko: [32.9278, 35.0818], acre: [32.9278, 35.0818], "עכו": [32.9278, 35.0818],
    nahariya: [33.0059, 35.0940], "נהריה": [33.0059, 35.0940],
    tiberias: [32.7922, 35.5312], "טבריה": [32.7922, 35.5312],
    "kiryat shmona": [33.2073, 35.5697], "קריית שמונה": [33.2073, 35.5697],
    gedera: [31.8147, 34.7796], "גדרה": [31.8147, 34.7796],
    "gan yavne": [31.7876, 34.7068], "גן יבנה": [31.7876, 34.7068],
    "mazkeret batya": [31.8536, 34.8464], "מזכרת בתיה": [31.8536, 34.8464],
    ashdod: [31.8044, 34.6553], "אשדוד": [31.8044, 34.6553],
    ashkelon: [31.6688, 34.5743], "אשקלון": [31.6688, 34.5743],
    "kiryat gat": [31.6100, 34.7642], "קריית גת": [31.6100, 34.7642],
    sderot: [31.5250, 34.5969], "שדרות": [31.5250, 34.5969],
    netivot: [31.4220, 34.5956], "נתיבות": [31.4220, 34.5956],
    ofakim: [31.3141, 34.6203], "אופקים": [31.3141, 34.6203],
    "beer sheva": [31.2530, 34.7915], "be'er sheva": [31.2530, 34.7915], beersheba: [31.2530, 34.7915], "באר שבע": [31.2530, 34.7915], omer: [31.2530, 34.7915], "עומר": [31.2530, 34.7915],
    meitar: [31.3264, 34.9383], "מיתר": [31.3264, 34.9383],
    lehavim: [31.3711, 34.8158], "להבים": [31.3711, 34.8158],
    arad: [31.2588, 35.2128], "ערד": [31.2588, 35.2128],
    dimona: [31.0700, 35.0333], "דימונה": [31.0700, 35.0333],
    eilat: [29.5577, 34.9519], "אילת": [29.5577, 34.9519]
  };

  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function resolveCityCoordsExt(input) {
    if (input && typeof input === "object" && Number.isFinite(Number(input.lat)) && Number.isFinite(Number(input.lon))) {
      return [Number(input.lat), Number(input.lon)];
    }
    const raw = String(input || "").toLowerCase().trim();
    if (!raw) return null;
    for (const [city, coords] of Object.entries(IL_CITY_COORDS)) {
      if (raw.includes(city)) return coords;
    }
    return null;
  }

  function distanceFromOriginKm(originInput, locationStr) {
    const origin = resolveCityCoordsExt(originInput) || [31.9514, 34.8953];
    const target = resolveCityCoordsExt(locationStr);
    if (!target) return null;
    return Math.round(haversineKm(origin[0], origin[1], target[0], target[1]));
  }

  function distanceFromLodKm(locationStr) {
    return distanceFromOriginKm("lod", locationStr);
  }

  function cleanJobUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      u.hash = "";
      const dropPrefixes = ["utm_", "fbclid", "gclid", "mc_", "ref", "trk", "trackingid", "gh_src", "coref"];
      for (const key of Array.from(u.searchParams.keys())) {
        const kl = key.toLowerCase();
        if (dropPrefixes.some((p) => kl === p || kl.startsWith(p))) {
          u.searchParams.delete(key);
        }
      }
      // LinkedIn canonical /jobs/view/<id>/
      if (/linkedin\.com$/i.test(u.hostname)) {
        const currentId = u.searchParams.get("currentJobId");
        const pathMatch = u.pathname.match(/\/jobs\/view\/(\d+)/);
        const id = currentId || (pathMatch && pathMatch[1]);
        if (id) return `https://www.linkedin.com/jobs/view/${id}/`;
      }
      u.hostname = u.hostname.toLowerCase();
      return u.toString().replace(/\/$/, "");
    } catch {
      return String(rawUrl || "").trim();
    }
  }

  function normalizeText(s) {
    return String(s ?? "")
      .normalize("NFKC")
      .replace(/[\u0591-\u05C7]/g, "")
      .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .replace(/[^\p{L}\p{N}\s%+./-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function normalizeCompany(s) {
    return normalizeText(s)
      .replace(/\b(ltd|inc|corp|llc|co|בע"מ|בע״מ)\b\.?/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  globalThis.JR_SHARED_V10 = {
    VERSION: "10.2.0",
    DEFAULT_API_BASE,
    DEFAULT_WEB_BASE,
    MODE3_ALLOWED_ATS,
    DEFAULT_SETTINGS,
    DEFAULT_QA_BANK,
    IL_CITY_COORDS,
    haversineKm,
    resolveCityCoordsExt,
    distanceFromOriginKm,
    distanceFromLodKm,
    cleanJobUrl,
    normalizeText,
    normalizeCompany
  };
})();
