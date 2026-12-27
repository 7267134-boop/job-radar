// Job Radar Copilot Pro v10.0 — Shared Bilingual Q&A Bank, Israeli Geo Coords & URL Canonicalizer
(() => {
  if (typeof globalThis.JR_SHARED_V10 !== "undefined") return;

  const DEFAULT_API_BASE = "https://job-radar-api.7267134.workers.dev";
  const DEFAULT_WEB_BASE = "https://job-radar-web.7267134.workers.dev";
  const MODE3_ALLOWED_ATS = ["comeet", "greenhouse", "lever", "ashby"];

  const DEFAULT_SETTINGS = {
    automationDial: "copilot", // "copilot" | "batch" | "safe_auto"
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
    alertMinScore: 75,
    alertMaxAgeHours: 24,
    alertMaxDistanceKm: 45,
    alertDirectOnly: false,
    alertIncludeRemote: true,
    alertPreferredDomains: [],
    quietHoursEnabled: true,
    quietStart: "22:00",
    quietEnd: "08:00"
  };

  // 22 Canonical Bilingual (HE + EN) Recurring Screening Q&A Rules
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
    }
  ];

  // Israeli Cities Coordinate Map for Haversine Distance (Origin: Lod 31.9510, 34.8881)
  const IL_CITY_COORDS = {
    lod: [31.9510, 34.8881], "לוד": [31.9510, 34.8881],
    ramla: [31.9292, 34.8656], "רמלה": [31.9292, 34.8656],
    "airport city": [32.0005, 34.9154], "קריית שדה התעופה": [32.0005, 34.9154],
    "tel aviv": [32.0853, 34.7818], "תל אביב": [32.0853, 34.7818], "tlv": [32.0853, 34.7818],
    "ramat gan": [32.0680, 34.8248], "רמת גן": [32.0680, 34.8248],
    "givatayim": [32.0723, 34.8125], "גבעתיים": [32.0723, 34.8125],
    "bnei brak": [32.0834, 34.8344], "בני ברק": [32.0834, 34.8344],
    "petah tikva": [32.0840, 34.8878], "פתח תקווה": [32.0840, 34.8878],
    "rishon lezion": [31.9730, 34.7925], "ראשון לציון": [31.9730, 34.7925],
    holon: [32.0158, 34.7874], "חולון": [32.0158, 34.7874],
    "bat yam": [32.0132, 34.7480], "בת ים": [32.0132, 34.7480],
    rehovot: [31.8928, 34.8113], "רחובות": [31.8928, 34.8113],
    "ness ziona": [31.9293, 34.7987], "נס ציונה": [31.9293, 34.7987],
    yavne: [31.8780, 34.7398], "יבנה": [31.8780, 34.7398],
    modiin: [31.8903, 35.0104], "מודיעין": [31.8903, 35.0104],
    "or yehuda": [32.0292, 34.8579], "אור יהודה": [32.0292, 34.8579],
    yehud: [32.0332, 34.8909], "יהוד": [32.0332, 34.8909],
    "rosh haayin": [32.0956, 34.9566], "ראש העין": [32.0956, 34.9566],
    herzliya: [32.1624, 34.8447], "הרצליה": [32.1624, 34.8447],
    raanana: [32.1848, 34.8713], "רעננה": [32.1848, 34.8713],
    "kfar saba": [32.1782, 34.9076], "כפר סבא": [32.1782, 34.9076],
    "hod hasharon": [32.1500, 34.8888], "הוד השרון": [32.1500, 34.8888],
    "ramat hasharon": [32.1461, 34.8394], "רמת השרון": [32.1461, 34.8394],
    netanya: [32.3215, 34.8532], "נתניה": [32.3215, 34.8532],
    jerusalem: [31.7683, 35.2137], "ירושלים": [31.7683, 35.2137],
    ashdod: [31.8044, 34.6553], "אשדוד": [31.8044, 34.6553],
    ashkelon: [31.6688, 34.5743], "אשקלון": [31.6688, 34.5743],
    haifa: [32.7940, 34.9896], "חיפה": [32.7940, 34.9896],
    yokneam: [32.6594, 35.1100], "יקנעם": [32.6594, 35.1100],
    caesarea: [32.5189, 34.9045], "קיסריה": [32.5189, 34.9045],
    "beer sheva": [31.2530, 34.7915], "באר שבע": [31.2530, 34.7915]
  };

  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function distanceFromLodKm(locationStr) {
    const raw = String(locationStr || "").toLowerCase().trim();
    if (!raw) return null;
    for (const [city, coords] of Object.entries(IL_CITY_COORDS)) {
      if (raw.includes(city)) {
        return Math.round(haversineKm(31.9510, 34.8881, coords[0], coords[1]));
      }
    }
    return null;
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
    VERSION: "10.0.1",
    DEFAULT_API_BASE,
    DEFAULT_WEB_BASE,
    MODE3_ALLOWED_ATS,
    DEFAULT_SETTINGS,
    DEFAULT_QA_BANK,
    IL_CITY_COORDS,
    haversineKm,
    distanceFromLodKm,
    cleanJobUrl,
    normalizeText,
    normalizeCompany
  };
})();
