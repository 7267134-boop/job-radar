// Job Radar Copilot Pro v10.5 — Comprehensive Bilingual (HE+EN) Q&A Bank (52+ Rules), Israeli Geo Coords & URL Canonicalizer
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
    highMatchThreshold: 80,
    alertHighMatchOnly: false,
    alertTypes: [],
    alertMaxAgeHours: 48,
    alertMaxDistanceKm: 45,
    alertDirectOnly: false,
    alertIncludeRemote: true,
    alertPreferredDomains: [],
    alertWorkModes: [],
    alertLevels: [],
    alertIncludeKeywords: [],
    alertExcludeKeywords: [],
    onboardingDone: false,
    userCity: "לוד",
    userCoords: null,
    uiMood: "calm",
    bgMode: "company_mix",
    uiTheme: "light",
    jobSortBy: "score_desc",   // "score_desc" | "newest" | "oldest" | "company_quality" | "smart_combo" | "distance" | "company_az"
    cardViewMode: "grid",      // "grid" | "list" | "compact"
    showHelpDots: true,
    quietHoursEnabled: true,
    quietStart: "22:00",
    quietEnd: "08:00"
  };

  // 52 Canonical Bilingual (HE + EN) Israeli & International ATS Screening Q&A Rules
  const DEFAULT_QA_BANK = [
    // === NAMES & IDENTITY (HE + EN) ===
    {
      id: "first_name_he",
      category: "identity",
      labelHe: "שם פרטי בעברית",
      controlTypes: ["text"],
      keywordsHe: ["שם פרטי", "שם פרטי בעברית", "שם בעברית"],
      keywordsEn: ["first name in hebrew", "hebrew first name", "given name hebrew"],
      regex: ["שם פרטי.{0,12}(בעברית|עברית)?", "(first|given).{0,10}name.{0,12}hebrew|hebrew.{0,10}first.?name"],
      negativeRegex: ["אנגלית|english|latin|לועזית|משפחה|last|family|surname"],
      answer: { text: "{{profile.first_name_he||}}", textHe: "{{profile.first_name_he||}}" },
      autoFillAllowed: true,
      priority: 99,
      source: "default"
    },
    {
      id: "last_name_he",
      category: "identity",
      labelHe: "שם משפחה בעברית",
      controlTypes: ["text"],
      keywordsHe: ["שם משפחה", "שם משפחה בעברית"],
      keywordsEn: ["last name in hebrew", "hebrew last name", "family name hebrew", "surname hebrew"],
      regex: ["שם משפחה.{0,12}(בעברית|עברית)?", "(last|family|sur).?name.{0,12}hebrew|hebrew.{0,10}(last|family).?name"],
      negativeRegex: ["אנגלית|english|latin|לועזית"],
      answer: { text: "{{profile.last_name_he||}}", textHe: "{{profile.last_name_he||}}" },
      autoFillAllowed: true,
      priority: 99,
      source: "default"
    },
    {
      id: "first_name_en",
      category: "identity",
      labelHe: "שם פרטי באנגלית (First Name)",
      controlTypes: ["text"],
      keywordsHe: ["שם פרטי באנגלית", "שם פרטי בלועזית"],
      keywordsEn: ["first name", "given name", "first name in english", "legal first name"],
      regex: ["(legal |preferred )?(first|given).{0,6}name", "שם פרטי.{0,12}(באנגלית|אנגלית|לועזית)"],
      negativeRegex: ["hebrew|עברית|last|family|surname|middle|אמצעי"],
      answer: { text: "{{profile.first_name_en||}}", textHe: "{{profile.first_name_en||}}" },
      autoFillAllowed: true,
      priority: 98,
      source: "default"
    },
    {
      id: "last_name_en",
      category: "identity",
      labelHe: "שם משפחה באנגלית (Last Name)",
      controlTypes: ["text"],
      keywordsHe: ["שם משפחה באנגלית", "שם משפחה בלועזית"],
      keywordsEn: ["last name", "family name", "surname", "last name in english", "legal last name"],
      regex: ["(legal )?(last|family|sur).{0,6}name", "שם משפחה.{0,12}(באנגלית|אנגלית|לועזית)"],
      negativeRegex: ["hebrew|עברית|first|given|middle"],
      answer: { text: "{{profile.last_name_en||}}", textHe: "{{profile.last_name_en||}}" },
      autoFillAllowed: true,
      priority: 98,
      source: "default"
    },
    {
      id: "full_name_he",
      category: "identity",
      labelHe: "שם מלא בעברית",
      controlTypes: ["text"],
      keywordsHe: ["שם מלא", "שם ושם משפחה", "שם המועמד", "שם מלא בעברית"],
      keywordsEn: ["full name in hebrew", "hebrew full name"],
      regex: ["שם מלא|שם ושם משפחה|שם המועמד", "hebrew.{0,10}full.?name|full.?name.{0,10}hebrew"],
      negativeRegex: ["אנגלית|english|latin|לועזית|company|חברה|ממליץ|reference|referral|מנהל"],
      answer: { text: "{{profile.full_name_he||{{profile.full_name||}}}}", textHe: "{{profile.full_name_he||}}" },
      autoFillAllowed: true,
      priority: 97,
      source: "default"
    },
    {
      id: "preferred_name",
      category: "identity",
      labelHe: "שם מועדף / כינוי (Preferred Name)",
      controlTypes: ["text"],
      keywordsHe: ["שם מועדף", "כינוי", "איך לקרוא לך"],
      keywordsEn: ["preferred name", "nickname", "preferred first name", "what should we call you"],
      regex: ["preferred.{0,10}(first )?name|nickname|what should we call you", "שם מועדף|כינוי"],
      answer: { text: "{{profile.first_name_en||}}", textHe: "{{profile.first_name_he||}}" },
      autoFillAllowed: true,
      priority: 82,
      source: "default"
    },
    {
      id: "address_street",
      category: "location",
      labelHe: "כתובת מגורים (רחוב ומספר)",
      controlTypes: ["text"],
      keywordsHe: ["כתובת", "כתובת מגורים", "רחוב"],
      keywordsEn: ["street address", "home address", "address line 1", "mailing address", "address"],
      regex: ["(street|home|mailing|residential).{0,8}address|address.{0,6}line.{0,3}1|\\baddress\\b", "כתובת מגורים|רחוב ומספר"],
      negativeRegex: ["email|ip|web|url|linkedin|mac|מייל|דוא\"ל|אלקטרוני"],
      answer: { text: "{{profile.address||}}", textHe: "{{profile.address||}}" },
      autoFillAllowed: true,
      priority: 83,
      source: "default"
    },
    {
      id: "postal_code",
      category: "location",
      labelHe: "מיקוד (Postal / Zip Code)",
      controlTypes: ["text", "number"],
      keywordsHe: ["מיקוד"],
      keywordsEn: ["postal code", "zip code", "zip", "postcode"],
      regex: ["postal.{0,6}code|\\bzip\\b|postcode", "מיקוד"],
      answer: { text: "{{profile.postal_code||}}", textHe: "{{profile.postal_code||}}" },
      autoFillAllowed: true,
      priority: 82,
      source: "default"
    },
    {
      id: "country_residence",
      category: "location",
      labelHe: "מדינה (Country)",
      controlTypes: ["select", "combobox", "text"],
      keywordsHe: ["מדינה", "ארץ מגורים"],
      keywordsEn: ["country", "country of residence", "location country"],
      regex: ["\\bcountry\\b|country of residence", "מדינ(ה|ת מגורים)|ארץ מגורים"],
      negativeRegex: ["citizenship|אזרחות|phone|code|קידומת"],
      answer: { text: "{{profile.country||Israel}}", textHe: "ישראל", selectAliases: ["Israel", "IL", "ישראל", "ISR"] },
      autoFillAllowed: true,
      priority: 88,
      source: "default"
    },

    // === LEGAL, VISAS & RELOCATION ===
    {
      id: "work_auth_il",
      category: "legal",
      labelHe: "אישור עבודה / אזרחות בישראל",
      controlTypes: ["radio", "select", "checkbox", "combobox", "text"],
      keywordsHe: ["אישור עבודה", "זכאי לעבוד", "אזרח ישראלי", "אזרחות ישראלית", "היתר עבודה"],
      keywordsEn: ["authorized to work", "legally authorized", "eligible to work", "work permit", "israeli citizen", "right to work in israel"],
      regex: ["(authorized|eligible|legally).{0,25}(work|employ).{0,20}(israel|il)?", "אישור עבודה|זכאי.{0,10}לעבוד|אזרח.{0,6} ישראלי"],
      negativeRegex: ["visa|sponsorship|ויזה|חסות|united states|\\bu\\.s\\.|\\bus\\b|europe|\\beu\\b|\\buk\\b|canada"],
      answer: { text: "{{profile.work_auth||Yes}}", textHe: "כן", selectAliases: ["Yes", "כן", "Authorized to work in Israel", "Citizen", "אזרח ישראלי"], boolean: true },
      autoFillAllowed: true,
      priority: 95,
      source: "default"
    },
    {
      id: "work_auth_us",
      category: "legal",
      labelHe: "אישור עבודה בארה״ב (US Work Auth)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["אישור עבודה בארה\"ב", "אזרחות אמריקאית", "גרין קארד"],
      keywordsEn: ["authorized to work in the united states", "us work authorization", "legally authorized to work in the u.s", "green card", "us citizen"],
      regex: ["(authorized|eligible).{0,25}work.{0,20}(united states|u\\.s\\.?|usa|america)", "אישור עבודה.{0,8}ארה|גרין קארד"],
      answer: { text: "{{profile.work_auth_us||}}", textHe: "{{profile.work_auth_us||}}", selectAliases: ["No", "לא", "No, I am not authorized", "Yes", "כן"] },
      autoFillAllowed: true,
      priority: 96,
      source: "default"
    },
    {
      id: "work_auth_eu",
      category: "legal",
      labelHe: "אישור עבודה באירופה / בריטניה (EU/UK)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["דרכון אירופי", "אזרחות אירופית", "אישור עבודה באירופה"],
      keywordsEn: ["eu citizenship", "work in the eu", "work in europe", "uk work permit", "eu passport", "right to work in the uk"],
      regex: ["(authorized|eligible|right).{0,20}work.{0,15}(europe|\\beu\\b|\\buk\\b|united kingdom)|(eu|european).{0,10}(citizen|passport)", "דרכון אירופי|אזרחות אירופית|עבודה באירופה"],
      answer: { text: "{{profile.work_auth_eu||}}", textHe: "{{profile.work_auth_eu||}}", selectAliases: ["No", "לא", "Yes", "כן"] },
      autoFillAllowed: true,
      priority: 95,
      source: "default"
    },
    {
      id: "visa_sponsorship",
      category: "legal",
      labelHe: "צורך בוויזת עבודה / Sponsorship (הווה או עתיד)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["ויזה", "אשרת עבודה", "חסות", "ספונסרשיפ", "תזדקק לוויזה"],
      keywordsEn: ["visa", "sponsorship", "require sponsorship", "future sponsorship", "employment visa"],
      regex: ["(require|need).{0,25}(visa|sponsorship)|sponsorship.{0,15}(now|future)", "זקוק.{0,10}(לויזה|לאשרת עבודה|חסות|ספונסרשיפ)|תזדקק.{0,10}לויזה"],
      answer: { text: "{{profile.visa_sponsorship||No}}", textHe: "לא", selectAliases: ["No", "לא", "No sponsorship required", "Not required", "No, I do not require sponsorship"], boolean: false },
      autoFillAllowed: true,
      priority: 96,
      source: "default"
    },
    {
      id: "relocation_willing",
      category: "location",
      labelHe: "נכונות לרילוקיישן / מעבר דירה (Relocation)",
      controlTypes: ["radio", "select", "combobox", "checkbox", "text"],
      keywordsHe: ["רילוקיישן", "מעבר דירה", "מעבר לאזור", "מוכן לעבור"],
      keywordsEn: ["relocate", "relocation", "willing to relocate", "open to relocation", "move to"],
      regex: ["(willing|open|able).{0,15}relocat|relocation.{0,12}(support|assist|package)?", "רילוקיישן|מעבר דירה|מוכן לעבור"],
      answer: { text: "{{profile.relocation_note||Open to discussion}}", textHe: "{{profile.relocation_note||פתוח לבחינה}}", selectAliases: ["Yes", "כן", "Open to relocation", "No", "לא", "Maybe"], boolean: false },
      autoFillAllowed: false,
      priority: 85,
      source: "default"
    },
    {
      id: "willing_to_travel",
      category: "location",
      labelHe: "נכונות לנסיעות עבודה / טיסות",
      controlTypes: ["radio", "select", "combobox", "text"],
      keywordsHe: ["נסיעות עבודה", "טיסות", "נסיעות לחו\"ל", "נכונות לנסוע"],
      keywordsEn: ["willing to travel", "business travel", "percentage of travel", "travel required"],
      regex: ["(willing|able|open).{0,12}travel|business travel|travel.{0,10}percentage", "נסיעות (עבודה|לחו\"ל)|טיסות עבודה"],
      answer: { text: "Up to 10-20%", textHe: "כן, במידה סבירה", selectAliases: ["Yes", "כן", "Up to 25%", "Up to 10%", "Occasionally"], boolean: true },
      autoFillAllowed: false,
      priority: 72,
      source: "default"
    },

    // === ACADEMIC / EDUCATION ===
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
      labelHe: "מוסד לימודים (University / Institution)",
      controlTypes: ["text", "select", "combobox"],
      keywordsHe: ["מוסד לימודים", "אוניברסיטה", "מכללה", "מוסד אקדמי"],
      keywordsEn: ["university", "institution", "school name", "college", "academic institution", "school"],
      regex: ["(university|institution|school|college)", "מוסד לימודים|אוניברסיטה|מכללה|מוסד אקדמי"],
      negativeRegex: ["high school|תיכון|secondary"],
      answer: { text: "{{profile.university||The Open University of Israel}}", textHe: "{{profile.university||האוניברסיטה הפתוחה}}", selectAliases: ["The Open University of Israel", "Open University of Israel", "Open University", "האוניברסיטה הפתוחה"] },
      autoFillAllowed: true,
      priority: 88,
      source: "default"
    },
    {
      id: "degree_type",
      category: "academic",
      labelHe: "סוג תואר / השכלה (B.Sc. / Bachelor's)",
      controlTypes: ["select", "combobox", "radio", "text"],
      keywordsHe: ["סוג תואר", "השכלה", "רמת השכלה", "תואר אקדמי"],
      keywordsEn: ["education level", "highest degree", "degree type", "bachelor", "b.sc", "degree level"],
      regex: ["(highest|current).{0,10}(degree|education)|education.{0,8}level|degree.{0,8}type", "רמת השכלה|סוג תואר|השכלה אקדמית"],
      answer: { text: "{{profile.degree_type||B.Sc. (Bachelor's Degree)}}", textHe: "תואר ראשון (B.Sc.)", selectAliases: ["Bachelor's", "Bachelor", "B.Sc", "BSc", "B.A", "Undergraduate", "תואר ראשון", "סטודנט לתואר ראשון"] },
      autoFillAllowed: true,
      priority: 85,
      source: "default"
    },
    {
      id: "degree_major",
      category: "academic",
      labelHe: "תואר ותחום לימודים (Major / Discipline)",
      controlTypes: ["text", "select", "combobox"],
      keywordsHe: ["תחום לימודים", "חוג", "מגמה", "תואר ב", "פקולטה", "מקצוע לימודים"],
      keywordsEn: ["major", "field of study", "degree", "discipline", "program", "area of study"],
      regex: ["(major|field of study|degree program|discipline|faculty|area of study)", "תחום לימודים|חוג|מגמה|תואר ב|מקצוע לימודים"],
      answer: { text: "{{profile.degree||B.Sc. Computer Science}}", textHe: "{{profile.degree||מדעי המחשב (B.Sc.)}}", selectAliases: ["Computer Science", "B.Sc. Computer Science", "Software Engineering", "Bachelor", "B.Sc", "מדעי המחשב"] },
      autoFillAllowed: true,
      priority: 86,
      source: "default"
    },
    {
      id: "study_year",
      category: "academic",
      labelHe: "שנת לימודים נוכחית (Year of Study)",
      controlTypes: ["select", "combobox", "number", "text"],
      keywordsHe: ["שנת לימודים", "באיזו שנה", "שנה אקדמית"],
      keywordsEn: ["current year of study", "year of study", "academic year", "which year"],
      regex: ["year.{0,8}of.{0,6}study|current.{0,8}year.{0,10}(degree|uni|school)", "שנת לימודים|באיזו שנה.{0,10}לומד"],
      answer: { text: "{{profile.study_year||}}", textHe: "{{profile.study_year||}}", selectAliases: ["2", "2nd Year", "Sophomore", "Junior", "3", "3rd Year", "שנה ב", "שנה ג"] },
      autoFillAllowed: true,
      priority: 81,
      source: "default"
    },
    {
      id: "semesters_remaining",
      category: "academic",
      labelHe: "יתרת סמסטרים לסיום",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["סמסטרים", "יתרת לימודים", "נותרו לסיום", "כמה סמסטרים"],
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
      labelHe: "צפי שנת סיום תואר (Expected Graduation)",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["שנת סיום", "צפי סיום", "מועד סיום תואר"],
      keywordsEn: ["expected graduation", "graduation year", "estimated graduation", "graduation date"],
      regex: ["(expected|estimated|anticipated).{0,15}graduat|graduat.{0,10}(year|date)", "שנת סיום|צפי סיום|מועד סיום תואר"],
      answer: { text: "{{profile.graduation_year||2027}}", textHe: "{{profile.graduation_year||2027}}", selectAliases: ["2027", "2028", "2029"] },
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
      autoFillAllowed: true,
      priority: 82,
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
    },

    // === WORK HISTORY, COMPANY TIES & REFERRAL ===
    {
      id: "worked_here_before",
      category: "history",
      labelHe: "האם עבדת / התראיינת בעבר בחברה? (משתנה לחברה)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["עבדת בעבר", "התראיינת בעבר", "מועמדות קודמת", "עובד לשעבר", "הגשת בעבר"],
      keywordsEn: ["previously worked", "worked for us", "previously applied", "former employee", "interviewed before", "ever worked", "ever been employed"],
      regex: ["(previously|ever).{0,18}(worked|employed|applied|interviewed)|former.{0,8}employee", "(עבדת|התראיינת|הגשת).{0,18}(בעבר|לפני כן)|עובד לשעבר|מועמדות קודמת"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "Never", "No, I have not"], boolean: false },
      autoFillAllowed: false,
      priority: 90,
      source: "default"
    },
    {
      id: "relatives_in_company",
      category: "history",
      labelHe: "קרובי משפחה / ניגוד עניינים בחברה (משתנה לחברה)",
      controlTypes: ["radio", "select", "combobox", "checkbox", "text"],
      keywordsHe: ["קרוב משפחה", "קרובי משפחה", "קרבה משפחתית", "ניגוד עניינים"],
      keywordsEn: ["relatives working", "relatives currently working", "family member", "conflict of interest", "related to anyone"],
      regex: ["(relatives?|family members?|related to).{0,28}(work|working|employ|company|organization)|conflict of interest", "קרוב.{0,4} משפחה|קרבה משפחתית|ניגוד עניינים"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "None", "N/A"], boolean: false },
      autoFillAllowed: false,
      priority: 89,
      source: "default"
    },
    {
      id: "employee_referral",
      category: "history",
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
      id: "how_heard",
      category: "history",
      labelHe: "איך שמעת עלינו? (Source)",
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
      id: "current_company",
      category: "history",
      labelHe: "חברה / מעסיק נוכחי (Current Company)",
      controlTypes: ["text"],
      keywordsHe: ["חברה נוכחית", "מעסיק נוכחי", "מקום עבודה נוכחי"],
      keywordsEn: ["current company", "current employer", "most recent company"],
      regex: ["current.{0,8}(company|employer|organization)|most recent.{0,8}company", "חברה נוכחית|מעסיק נוכחי|מקום עבודה נוכחי"],
      answer: { text: "{{profile.current_company||}}", textHe: "{{profile.current_company||}}" },
      autoFillAllowed: true,
      priority: 78,
      source: "default"
    },

    // === MILITARY, SECURITY & LOGISTICS ===
    {
      id: "gov_official_former",
      category: "history",
      labelHe: "עובד/ת ממשלה או בכיר/ה לשעבר (Government Official — Amazon/Global)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["עובד ממשלה", "שירות המדינה", "פקיד ממשלתי", "משרד ממשלתי", "תפקיד ציבורי"],
      keywordsEn: ["government official", "government employee", "former government", "current or former government", "senior government", "public sector official"],
      regex: ["(current|former|senior).{0,18}government.{0,12}(official|employee|worker)|government.{0,10}(official|employee)", "עובד.{0,6} ממשלה|שירות המדינה|תפקיד ציבורי"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "No, never", "None", "Not applicable"], boolean: false },
      autoFillAllowed: true,
      priority: 91,
      source: "default"
    },
    {
      id: "military_currently_serving",
      category: "background",
      labelHe: "משרת/ת כיום בצבא / שירות פעיל או קבע (קבוע — Amazon/Global)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["משרת כיום", "שירות פעיל", "כרגע בצבא", "בשירות סדיר", "בקבע"],
      keywordsEn: ["currently serving", "active duty", "actively serving", "currently in the military", "serving in the armed forces", "military active duty"],
      regex: ["currently.{0,12}(serving|active duty|in the military)|active.?duty.{0,10}(military|service)", "משרת.{0,8}(כיום|עכשיו|בשירות פעיל|בקבע|בסדיר)"],
      answer: { text: "{{profile.military_current||}}", textHe: "{{profile.military_current||}}", selectAliases: ["No", "לא", "Yes", "כן", "Reserve / National Guard"] },
      autoFillAllowed: true,
      priority: 86,
      source: "default"
    },
    {
      id: "military_veteran_served",
      category: "background",
      labelHe: "האם שירתת בעבר בצבא / חייל משוחרר (קבוע)",
      controlTypes: ["radio", "select", "combobox", "checkbox"],
      keywordsHe: ["האם שירתת", "שירתת בעבר", "חייל משוחרר", "יוצא צבא", "שירות צבאי מלא"],
      keywordsEn: ["previously served", "ever served", "have you served", "military veteran", "prior military", "armed forces veteran"],
      regex: ["(previously|ever|have you).{0,12}served.{0,15}(military|army|idf|armed)?|prior.{0,8}military|military.{0,8}veteran", "(האם )?שירתת|חייל.{0,4} משוחרר|יוצא.{0,4} צבא"],
      negativeRegex: ["protected veteran"],
      answer: { text: "{{profile.military_served||}}", textHe: "{{profile.military_served||}}", selectAliases: ["Yes", "כן", "Veteran", "No", "לא"] },
      autoFillAllowed: true,
      priority: 85,
      source: "default"
    },
    {
      id: "military_spouse",
      category: "background",
      labelHe: "בן/בת זוג של משרת/ת בצבא (Military Spouse — Amazon/US)",
      controlTypes: ["radio", "select", "combobox"],
      keywordsHe: ["בן זוג של משרת", "בת זוג של משרת"],
      keywordsEn: ["military spouse", "spouse of a veteran", "spouse of an active"],
      regex: ["military.{0,8}spouse|spouse.{0,12}(veteran|active duty)", "בן.{0,3} זוג של משרת"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא", "No, I am not"], boolean: false },
      autoFillAllowed: true,
      priority: 74,
      source: "default"
    },
    {
      id: "military_service",
      category: "background",
      labelHe: "פירוט שירות צבאי / יחידה / תאריכים / סיבת פטור (קבוע)",
      controlTypes: ["text", "textarea", "select", "radio", "combobox"],
      keywordsHe: ["שירות צבאי", "שירות לאומי", "רקע צבאי", "יחידה צבאית", "צבא", "צה\"ל", "פטור"],
      keywordsEn: ["military service", "army service", "idf", "national service", "military background", "military unit", "branch of service"],
      regex: ["(military|army|idf|national).{0,15}(service|background|unit|branch)", "שירות (צבאי|לאומי|טכנולוגי)|רקע צבאי|יחידה צבאית|צה.?ל|סיבת פטור"],
      negativeRegex: ["veteran status|protected veteran|currently serving|military spouse"],
      answer: { text: "{{profile.military_service||}}", textHe: "{{profile.military_service||}}", selectAliases: ["Yes", "כן", "Full service", "Completed", "שירות מלא", "פטור"] },
      autoFillAllowed: true,
      priority: 80,
      source: "default"
    },
    {
      id: "foreign_citizenship_abroad",
      category: "legal",
      labelHe: "אזרחות זרה / כפולה / שהייה ממושכת בחו״ל (קבוע)",
      controlTypes: ["radio", "select", "text", "textarea"],
      keywordsHe: ["אזרחות זרה", "אזרחות כפולה", "דרכון זר", "שהייה בחו\"ל", "מדינות זרות"],
      keywordsEn: ["dual citizenship", "foreign citizenship", "other citizenship", "additional nationalities"],
      regex: ["(dual|foreign|other|second).{0,10}citizen|additional.{0,8}nationalit", "אזרחות (זרה|כפולה)|דרכון זר|שהייה.{0,8}בחו.?ל"],
      answer: { text: "{{profile.dual_citizenship||}}", textHe: "{{profile.dual_citizenship||}}", selectAliases: ["No", "לא", "Yes", "כן"] },
      autoFillAllowed: true,
      priority: 83,
      source: "default"
    },
    {
      id: "reserve_duty",
      category: "background",
      labelHe: "שירות מילואים פעיל (קבוע)",
      controlTypes: ["radio", "select", "text", "combobox"],
      keywordsHe: ["מילואים", "שירות מילואים", "ימי מילואים"],
      keywordsEn: ["reserve duty", "idf reserves", "military reserves", "reservist"],
      regex: ["reserve.{0,8}(duty|service)|reservist", "שירות מילואים|עושה מילואים|מילואים"],
      answer: { text: "{{profile.reserve_duty||}}", textHe: "{{profile.reserve_duty||}}", selectAliases: ["Yes", "כן", "No", "לא"] },
      autoFillAllowed: true,
      priority: 75,
      source: "default"
    },
    {
      id: "security_clearance",
      category: "background",
      labelHe: "סיווג ביטחוני (קבוע — נכנס רק אם הזנת בפרופיל)",
      controlTypes: ["radio", "select", "combobox", "text"],
      keywordsHe: ["סיווג ביטחוני", "סיווג בטחוני", "תחקיר ביטחוני"],
      keywordsEn: ["security clearance", "clearance level", "active clearance"],
      regex: ["security.{0,10}clearance|clearance.{0,10}level", "סיווג בי?טחוני|תחקיר בי?טחוני"],
      answer: { text: "{{profile.security_clearance||}}", textHe: "{{profile.security_clearance||}}", selectAliases: ["No", "לא", "Eligible", "זכאי"] },
      autoFillAllowed: true,
      priority: 78,
      source: "default"
    },
    {
      id: "drivers_license",
      category: "background",
      labelHe: "רישיון נהיגה / רכב פרטי (קבוע)",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["רישיון נהיגה", "רשיון נהיגה", "רכב פרטי", "ניידות עם רכב"],
      keywordsEn: ["driver's license", "drivers license", "driving license", "own a car", "reliable transportation"],
      regex: ["driv(er'?s?|ing).{0,10}licen[cs]e|own.{0,8}car", "רי?שיון נהיגה|רכב פרטי"],
      answer: { text: "{{profile.drivers_license||}}", textHe: "{{profile.drivers_license||}}", selectAliases: ["Yes", "כן", "Category B", "B"] },
      autoFillAllowed: true,
      priority: 74,
      source: "default"
    },

    // === AVAILABILITY, WORK MODE & COMPENSATION ===
    {
      id: "availability_days",
      category: "availability",
      labelHe: "ימי עבודה בשבוע / היקף משרה",
      controlTypes: ["text", "number", "select", "combobox", "radio"],
      keywordsHe: ["ימי עבודה", "כמה ימים", "היקף משרה", "זמינות שבועית", "אחוז משרה"],
      keywordsEn: ["days per week", "hours per week", "weekly availability", "work scope", "part time", "full time or part time"],
      regex: ["(days?|hours?).{0,15}(per week|available|commit)|work.{0,6}scope", "ימי עבודה|כמה ימים.{0,10}(זמין|יכול)|היקף משרה|אחוז משרה"],
      answer: { text: "{{profile.availability||3-4 days/week (flexible)}}", textHe: "{{profile.availability||3-4 ימים בשבוע (גמיש)}}", selectAliases: ["3-4", "3", "4", "Part-time", "Student", "Full-time", "חלקית", "משרת סטודנט", "גמיש"] },
      autoFillAllowed: false,
      priority: 80,
      source: "default"
    },
    {
      id: "availability_shifts",
      category: "availability",
      labelHe: "זמינות למשמרות / ערב / סופ״ש ושבת",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["משמרות", "עבודה בלילה", "סופ\"ש", "סופי שבוע", "שבת", "חגים", "משמרות 24/7"],
      keywordsEn: ["shifts", "shift-based", "night shift", "weekend", "weekends", "shabbat", "holidays", "24/7", "flexible hours", "on-call"],
      regex: ["(shift|evening|night|weekend|shabbat|holiday|24/7|on.?call).{0,18}(work|available|willing|day2day)?", "משמרות|עבודה ב(ערב|לילה|סופ.?ש|שבת|חגים)"],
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
      regex: ["(notice period|earliest start|when can you start|available to start|start date)", "הודעה מוקדמת|זמינות לתחילת עבודה|מתי.{0,10}להתחיל|תאריך התחלה"],
      answer: { text: "{{profile.notice_period||Immediate}}", textHe: "{{profile.notice_period||מיידי}}", selectAliases: ["Immediate", "Immediately", "ASAP", "0", "מיידי", "מיידית"] },
      autoFillAllowed: true,
      priority: 86,
      source: "default"
    },
    {
      id: "salary_expectations",
      category: "availability",
      labelHe: "ציפיות שכר (משתנה למשרה)",
      controlTypes: ["text", "number"],
      keywordsHe: ["ציפיות שכר", "שכר מבוקש", "שכר שעתי", "דרישות שכר"],
      keywordsEn: ["salary expectation", "expected salary", "expected monthly salary", "desired salary", "compensation", "hourly rate", "desired pay"],
      regex: ["(expected|desired).{0,18}(salary|compensation|pay|wage|rate)|salary.{0,10}expect", "ציפיות שכר|שכר מבוקש|דרישות שכר|שכר שעתי"],
      answer: { text: "{{profile.salary_expect||}}", textHe: "{{profile.salary_expect||}}" },
      autoFillAllowed: false,
      priority: 82,
      source: "default"
    },
    {
      id: "location_city",
      category: "location",
      labelHe: "עיר / מיקום מגורים (City)",
      controlTypes: ["text", "combobox", "select"],
      keywordsHe: ["עיר", "עיר בארץ", "עיר מגורים", "מקום מגורים", "יישוב", "מיקום"],
      keywordsEn: ["current location", "city", "where are you located", "residence"],
      regex: ["(current.{0,8}location|\\bcity\\b|where do you live|residence)", "^עיר\\b|עיר (בארץ|מגורים)|מקום מגורים|יישוב"],
      answer: { text: "{{profile.city||Lod, Israel}}", textHe: "{{profile.city||לוד, ישראל}}", selectAliases: ["Lod", "Lod, Israel", "לוד", "Center", "מרכז", "Tel Aviv District", "Israel"] },
      autoFillAllowed: true,
      priority: 84,
      source: "default"
    },
    {
      id: "work_mode_hybrid",
      category: "location",
      labelHe: "עבודה היברידית / מהמשרד (משתנה למשרה)",
      controlTypes: ["radio", "select", "checkbox", "combobox"],
      keywordsHe: ["היברידי", "מהמשרד", "מרחוק", "הגעה למשרדי", "ניידות"],
      keywordsEn: ["hybrid", "on-site", "in-office", "commute", "willing to work on-site", "work arrangement"],
      regex: ["(hybrid|on.?site|in.?office|commute)", "היברידי|מהמשרד|הגעה למשרדי"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן", "Hybrid", "היברידי", "On-site"], boolean: true },
      autoFillAllowed: false,
      priority: 79,
      source: "default"
    },

    // === EXPERIENCE, LANGUAGES & LINKS ===
    {
      id: "years_experience",
      category: "background",
      labelHe: "שנות ניסיון",
      controlTypes: ["number", "text", "select", "combobox"],
      keywordsHe: ["שנות ניסיון", "כמה שנות ניסיון", "ותק"],
      keywordsEn: ["years of experience", "how many years", "total experience"],
      regex: ["(how many|total).{0,12}years?.{0,15}experience|years? of experience", "שנות ניסיון|כמה שנות ניסיון"],
      answer: { text: "{{profile.years_exp||0-1}}", textHe: "{{profile.years_exp||0-1}}", selectAliases: ["0", "0-1", "Less than 1 year", "1", "ללא ניסיון", "פחות משנה"] },
      autoFillAllowed: false,
      priority: 75,
      source: "default"
    },
    {
      id: "programming_languages",
      category: "background",
      labelHe: "שפות תכנות / טכנולוגיות מרכזיות (קבוע)",
      controlTypes: ["text", "textarea"],
      keywordsHe: ["שפות תכנות", "טכנולוגיות עיקריות", "ידע טכני", "כלי פיתוח"],
      keywordsEn: ["programming languages", "tech stack", "main technologies", "coding languages"],
      regex: ["programming.{0,10}language|tech.{0,8}stack|primary.{0,10}technolog", "שפות תכנות|טכנולוגיות.{0,10}עיקריות"],
      answer: { text: "{{profile.tech_stack||}}", textHe: "{{profile.tech_stack||}}" },
      autoFillAllowed: true,
      priority: 76,
      source: "default"
    },
    {
      id: "english_level",
      category: "academic",
      labelHe: "רמת אנגלית (English Proficiency)",
      controlTypes: ["select", "radio", "combobox", "checkbox", "text"],
      keywordsHe: ["רמת אנגלית", "אנגלית ברמה"],
      keywordsEn: ["english proficiency", "english level", "fluent in english", "native or high-level of english", "high-level of english", "high level of english"],
      regex: ["english.{0,15}(level|proficien|fluen)|(native|high[- ]?level|fluent).{0,12}(of )?english", "רמת אנגלית|אנגלית ברמה"],
      answer: { text: "High / Fluent", textHe: "גבוהה מאוד", selectAliases: ["Fluent", "High", "Advanced", "Professional", "גבוהה", "גבוהה מאוד", "Yes", "כן"], boolean: true },
      autoFillAllowed: true,
      priority: 80,
      source: "default"
    },
    {
      id: "hebrew_level",
      category: "academic",
      labelHe: "רמת עברית (Hebrew Proficiency)",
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
      id: "url_linkedin",
      category: "links",
      labelHe: "פרופיל LinkedIn",
      controlTypes: ["text", "url"],
      keywordsHe: ["לינקדאין", "פרופיל לינקדאין"],
      keywordsEn: ["linkedin", "linkedin profile", "linkedin url", "professional site url"],
      regex: ["linkedin|professional.{0,8}site.{0,8}url", "לינקדאין"],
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
      id: "role_title_applied",
      category: "links",
      labelHe: "שם המשרה המבוקשת (לטפסי משרה כלליים)",
      controlTypes: ["textarea", "text"],
      keywordsHe: ["משרה", "שם המשרה", "תפקיד מבוקש"],
      keywordsEn: ["position applying for", "role applying for", "job title applying"],
      regex: ["^משרה(\\s|$)|(שם ה?משרה|תפקיד מבוקש)", "(position|role|job title).{0,12}applying"],
      negativeRegex: ["האם|למה|מדוע|ספר|ניסיון|תיאור|הערה|הודעה|שכר|זמינות|מילואים|why|describe|salary"],
      answer: { text: "{title}", textHe: "{title}" },
      autoFillAllowed: true,
      priority: 88,
      source: "default"
    },
    {
      id: "headline_short",
      category: "links",
      labelHe: "כותרת מקצועית קצרה (Headline)",
      controlTypes: ["text"],
      keywordsHe: ["כותרת מקצועית"],
      keywordsEn: ["headline", "professional headline"],
      regex: ["^headline$|professional headline", "כותרת מקצועית"],
      answer: { text: "{{profile.degree||B.Sc. Computer Science Student}}", textHe: "{{profile.degree||סטודנט למדעי המחשב}}" },
      autoFillAllowed: false,
      priority: 74,
      source: "default"
    },
    {
      id: "cover_letter_dynamic",
      category: "links",
      labelHe: "מכתב מקדים / תקציר / הערה אישית",
      controlTypes: ["textarea"],
      keywordsHe: ["מכתב מקדים", "הערה אישית", "הערות נוספות", "ספר על עצמך", "מידע נוסף", "תקציר"],
      keywordsEn: ["cover letter", "personal note", "summary", "why do you want", "tell us about yourself", "additional information", "anything else", "why are you interested"],
      regex: ["(cover letter|personal note|\\bsummary\\b|why do you want|why are you interested|what appeals to you|joining the .{0,25}team|tell us about yourself|additional info|anything else|\\bcomment\\b)", "מכתב מקדים|הערה אישית|הערות נוספות|ספר על עצמך|מידע נוסף"],
      negativeRegex: ["blog|forum|review|feedback|bug|issue|ticket|תגובה לכתבה|משוב"],
      answer: { text: "{{profile.intro_template||Hi {company} team, I'm a B.Sc. Computer Science student at The Open University of Israel applying for the {title} role. I'd be glad to share relevant production projects and discuss how I can contribute.}}" },
      autoFillAllowed: false,
      priority: 72,
      source: "default"
    },
    {
      id: "proud_project",
      category: "links",
      labelHe: "פרויקט טכני שאתה גאה בו",
      controlTypes: ["textarea", "text"],
      keywordsHe: ["פרויקט שאתה גאה", "ספר על פרויקט"],
      keywordsEn: ["proud project", "project you are proud", "tell us about a project", "most impressive project"],
      regex: ["project.{0,18}(proud|impressive|built|challenging)", "פרויקט.{0,12}(גאה|מאתגר|שבנית)"],
      answer: { text: "{{profile.intro_template||I built full-stack production tools including Job Radar (Cloudflare Workers + D1 + Chrome MV3 Extension) and interactive academic platforms.}}" },
      autoFillAllowed: false,
      priority: 69,
      source: "default"
    },

    // === CONSENT, LEGAL & INTERNATIONAL EEO ===
    {
      id: "privacy_consent",
      category: "legal",
      labelHe: "אישור מדיניות פרטיות, תנאי שימוש ועיבוד נתונים (ללא דיוור)",
      controlTypes: ["checkbox", "radio", "combobox", "select"],
      keywordsHe: ["מדיניות הפרטיות", "מדיניות פרטיות", "תנאי השימוש", "תנאי שימוש", "שמירת נתונים", "שמירת פרטי", "מאשר שמירת", "קראתי ואני מאשר", "אני מאשר", "הסכמה לעיבוד", "מאגר המועמדים", "שמירת קורות החיים"],
      keywordsEn: ["privacy policy", "privacy notice", "recruitment privacy", "candidate privacy", "applicant privacy", "terms of service", "terms and conditions", "gdpr", "consent to process", "data processing", "retain my data", "i acknowledge", "i agree to the", "i have read and agree", "i confirm that"],
      regex: [
        "(privacy.{0,12}(policy|notice|statement)|terms.{0,12}(use|service|conditions)|gdpr|data.{0,10}process|consent.{0,22}(process|store|retain|collect)|i (acknowledge|confirm|agree|have read).{0,30}(privacy|terms|policy|accurate|true|data))",
        "מדיניות ה?פרטיות|תנאי ה?שימוש|קראתי.{0,12}(ומאשר|ואני מאשר)|מאשר.{0,20}(שמירת|עיבוד|תנאי|פרטיות|מאגר|נכונות)|הסכמה.{0,12}(לשמירת|לעיבוד)|שמירת קורות החיים.{0,12}מאגר"
      ],
      negativeRegex: ["newsletter|marketing|promotional|future offers|future.{0,12}(job|opportunit)|contact me about future|talent community|text message|sms|consent\\[marketing\\]|commercial|job posting notification|career opportunit|fbclc_emailenabled|fbclc_campaignemailenabled|דיוור|שיווקי|הצעות שיווקיות|חומר פרסומי|ניוזלטר|פרסומי|background.{0,8}check|בדיקת רקע|non.?compete|אי.?תחרות"],
      answer: { text: "Yes", textHe: "כן", selectAliases: ["Yes", "כן", "I agree", "Agree", "Accept", "I confirm", "מאשר", "אני מאשר"], boolean: true },
      autoFillAllowed: true,
      priority: 92,
      source: "default"
    },
    {
      id: "marketing_opt_in",
      category: "legal",
      labelHe: "סירוב לדיוור שיווקי / הצעות עתידיות",
      controlTypes: ["checkbox", "radio"],
      keywordsHe: ["דיוור", "שיווקי", "ניוזלטר", "הצעות שיווקיות", "עדכונים שיווקיים", "חומר פרסומי"],
      keywordsEn: ["newsletter", "marketing", "promotional", "future offers", "future job opportunities", "mailing consent", "talent community", "receive new job posting notifications", "hear more about career opportunities"],
      regex: ["(newsletter|marketing|promotional|future offers|future.{0,12}(job|opportunit)|contact me about future|talent community|text message consent|mailing.?consent|consent\\[marketing\\]|job posting notification|hear more about career|fbclc_emailenabled|fbclc_campaignemailenabled)", "דיוור|שיווקי|ניוזלטר|הצעות שיווקיות|חומר פרסומי"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא"], boolean: false },
      autoFillAllowed: true,
      priority: 94,
      source: "default"
    },
    {
      id: "ai_integrity_pledge",
      category: "legal",
      labelHe: "הצהרת כתיבה עצמית / אי-שימוש ב-AI (ידני בלבד)",
      controlTypes: ["combobox", "select", "radio", "checkbox"],
      keywordsHe: ["במילים שלך", "ללא בינה מלאכותית", "מקוריות"],
      keywordsEn: ["use only my own words", "plagiarism", "use of ai", "ai generated content"],
      regex: ["own words|plagiarism|use of ai|ai[- ]?generated", "ללא בינה מלאכותית|במילים שלך"],
      answer: { text: "", textHe: "" },
      autoFillAllowed: false,
      priority: 95,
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
      id: "non_compete_agreement",
      category: "legal",
      labelHe: "התחייבות אי-תחרות (Non-Compete — ידני)",
      controlTypes: ["radio", "select", "checkbox"],
      keywordsHe: ["אי תחרות", "הגבלת תחרות", "הסכם סודיות"],
      keywordsEn: ["non-compete", "non compete", "restrictive covenant", "non-solicitation"],
      regex: ["non[- ]?compete|restrictive covenant|non[- ]?solicitation", "אי[- ]?תחרות|הגבלת תחרות"],
      answer: { text: "No", textHe: "לא", selectAliases: ["No", "לא"], boolean: false },
      autoFillAllowed: false,
      priority: 88,
      source: "default"
    },
    {
      id: "eeo_decline_default",
      category: "legal",
      labelHe: "שאלון שוויון/גיוון בינלאומי (EEO / Gender / Disability / Veteran)",
      controlTypes: ["select", "combobox", "radio"],
      keywordsHe: ["מגדר", "מוגבלות", "שוויון הזדמנויות"],
      keywordsEn: ["gender", "pronouns", "hispanic", "race", "ethnicity", "veteran status", "protected veteran", "disability status", "voluntary self-identification"],
      regex: ["(gender|pronouns|hispanic|ethnicity|protected veteran|disability status|self[- ]?identification|\\beeoc?\\b)", "מגדר|שוויון הזדמנויות"],
      answer: { text: "Decline to self-identify", textHe: "מעדיף לא לציין", selectAliases: ["Decline to self-identify", "Prefer not to say", "Prefer not to answer", "I don't wish to answer", "Decline to answer", "Do not want to answer"] },
      autoFillAllowed: false,
      priority: 68,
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
      id: "bg_check_consent",
      category: "legal",
      labelHe: "הסכמה לבדיקת רקע / עבר פלילי (ידני בלבד)",
      controlTypes: ["radio", "select", "checkbox"],
      keywordsHe: ["בדיקת רקע", "בדיקות מהימנות", "מבחני אמינות", "עבר פלילי"],
      keywordsEn: ["background check", "background screening", "reliability test", "criminal history", "felony"],
      regex: ["background.{0,10}(check|screening|verification)|criminal.{0,8}(history|record)|felony", "בדיק(ת|ות) (רקע|מהימנות|אמינות)|עבר פלילי"],
      answer: { text: "", textHe: "" },
      autoFillAllowed: false,
      priority: 94,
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

  function interpolateTemplate(raw, profile, jobCtx) {
    if (!raw) return "";
    let out = String(raw);
    // Support nested fallbacks and single-brace {company}/{title} inside {{profile.key||fallback}}!
    for (let pass = 0; pass < 3; pass++) {
      const next = out.replace(/\{\{profile\.([a-zA-Z0-9_]+)(?:\|\|([\s\S]*?))?\}\}/g, (_m, key, fallback) => {
        const v = profile && profile[key];
        return v !== undefined && v !== null && String(v).trim() !== "" ? String(v).trim() : (fallback || "");
      });
      if (next === out) break;
      out = next;
    }
    out = out
      .replaceAll("{company}", (jobCtx && jobCtx.company) || "your team")
      .replaceAll("{title}", (jobCtx && jobCtx.title) || "this role");
    return out.trim();
  }

  // Canonical Smart Merge: ALWAYS upgrades default rule categories/keywords/regex to latest schema,
  // preserves user-edited answers & autoFillAllowed flags, and keeps all manual/learned rules!
  function mergeQaBankCanonical(existingList, incomingList) {
    const defaultById = new Map();
    for (const d of DEFAULT_QA_BANK) {
      if (d && d.id) defaultById.set(d.id, d);
    }
    const result = new Map();
    for (const d of DEFAULT_QA_BANK) {
      if (d && d.id) result.set(d.id, { ...d });
    }
    for (const list of [existingList, incomingList]) {
      if (!Array.isArray(list)) continue;
      for (const r of list) {
        if (!r || !r.id) continue;
        const canon = defaultById.get(r.id);
        if (canon) {
          // Keep latest canonical metadata (category, label, regex, keywords), only preserve explicit user edits!
          if (r.customEdited || r.source === "manual" || r.source === "learned") {
            result.set(r.id, {
              ...canon,
              answer: r.answer || canon.answer,
              autoFillAllowed: typeof r.autoFillAllowed === "boolean" ? r.autoFillAllowed : canon.autoFillAllowed,
              customEdited: true
            });
          } else {
            result.set(r.id, { ...canon });
          }
        } else {
          // Custom or learned rule — keep it intact!
          result.set(r.id, r);
        }
      }
    }
    return Array.from(result.values()).slice(0, 140);
  }

  // Exact 7-category -> 25-sub-category hierarchy synced with Job Radar web app (scoring_engine.js)
  const JOB_TAXONOMY = [
    {
      id: "dev", emoji: "💻", labelHe: "פיתוח תוכנה",
      subs: [
        { id: "fullstack", labelHe: "Fullstack", kw: ["fullstack", "full-stack", "full stack", "פולסטאק", "פיתוח ווב", "web developer"] },
        { id: "backend", labelHe: "Backend / צד שרת", kw: ["backend", "back-end", "server side", "node.js", "nestjs", "fastapi", "django", "spring boot", "c#", ".net", "golang", "microservices", "בקאנד", "צד שרת"] },
        { id: "frontend", labelHe: "Frontend / React", kw: ["frontend", "front-end", "react", "angular", "vue", "next.js", "tailwind", "ui developer", "פרונטאנד", "צד לקוח"] },
        { id: "embedded", labelHe: "Embedded / C / C++", kw: ["embedded", "firmware", "rtos", "bare metal", "low level", "low-level", "linux kernel", "device driver", "c++", "stm32", "esp32", "אמבדד", "תכנות מערכות"] },
        { id: "mobile", labelHe: "מובייל", kw: ["android", "ios", "swift", "kotlin", "flutter", "react native", "mobile developer", "מובייל", "אנדרואיד"] },
        { id: "general_swe", labelHe: "סטודנט / ג׳וניור תוכנה", kw: ["software engineer", "software developer", "swe", "computer science", "סטודנט תוכנה", "מדעי המחשב", "מפתח תוכנה", "מהנדס תוכנה"] }
      ]
    },
    {
      id: "cyber", emoji: "🛡️", labelHe: "סייבר ואבטחת מידע",
      subs: [
        { id: "soc", labelHe: "SOC / Blue Team", kw: ["soc", "blue team", "siem", "soar", "edr", "xdr", "mdr", "splunk", "sentinel", "qradar", "chronicle", "cortex", "incident response", "alert triage", "אנליסט סייבר", "מרכז בקרה", "הגנת סייבר"] },
        { id: "pentest", labelHe: "Pentest / AppSec", kw: ["pentest", "penetration test", "pentester", "red team", "offensive", "appsec", "application security", "owasp", "burp", "bug bounty", "devsecops", "בדיקות חדירה", "סייבר התקפי"] },
        { id: "research", labelHe: "מחקר אבטחה ומלוור", kw: ["security research", "security researcher", "malware", "reverse engineering", "ghidra", "ida pro", "exploit", "vulnerability research", "binary analysis", "חוקר אבטחה", "ניתוח נוזקות"] },
        { id: "grc", labelHe: "GRC / IAM / ציות", kw: ["grc", "iam", "identity", "access management", "okta", "entra", "cyberark", "iso 27001", "soc 2", "gdpr", "compliance", "dlp", "ניהול זהויות", "רגולציה", "ציות"] },
        { id: "cloud_sec", labelHe: "אבטחת ענן", kw: ["cloud security", "cloudsec", "cnapp", "cspm", "devsecops", "wiz", "upwind", "orca", "aqua", "kubernetes security", "aws security", "אבטחת ענן"] },
        { id: "threat_intel", labelHe: "Threat Intel / רשתות", kw: ["threat intel", "threat intelligence", "threat hunting", "dfir", "forensics", "osint", "mitre att&ck", "firewall", "check point", "fortinet", "palo alto", "waf", "מודיעין איומים", "אבטחת רשתות"] }
      ]
    },
    {
      id: "qa", emoji: "🧪", labelHe: "QA ואוטומציה",
      subs: [
        { id: "qa_auto", labelHe: "QA אוטומציה / SDET", kw: ["qa automation", "automation engineer", "sdet", "playwright", "selenium", "cypress", "appium", "pytest", "בדיקות אוטומטיות", "מהנדס אוטומציה"], domains: ["qa automation & sdet"] },
        { id: "qa_manual", labelHe: "QA ידני / V&V", kw: ["manual qa", "manual testing", "manual tester", "quality assurance", "v&v", "verification & validation", "verification and validation", "test plan", "stp", "std", "jira", "בודק תוכנה", "בדיקות ידניות", "בדיקות תוכנה"], domains: ["qa manual"] },
        { id: "rpa", labelHe: "RPA ואוטומציה עסקית", kw: ["rpa", "uipath", "power automate", "n8n", "zapier", "scripting", "workflow automation", "אוטומציה ארגונית"], domains: ["automation & scripting / rpa"] }
      ]
    },
    {
      id: "it", emoji: "☁️", labelHe: "DevOps, ענן ו-IT",
      subs: [
        { id: "devops", labelHe: "DevOps / SRE / Cloud", kw: ["devops", "sre", "site reliability", "kubernetes", "k8s", "terraform", "docker", "aws", "azure", "gcp", "ci/cd", "תשתיות ענן", "דבאופס"], domains: ["devops & cloud"] },
        { id: "helpdesk", labelHe: "Helpdesk / תמיכה", kw: ["helpdesk", "help desk", "it support", "service desk", "desktop support", "tier 1", "tier 2", "technical support", "customer support engineer", "linux support", "it representative", "active directory", "m365", "תמיכה טכנית", "הלפדסק", "טכנאי מחשבים"], domains: ["it & helpdesk / noc"] },
        { id: "noc", labelHe: "NOC / OCC / ניטור 24/7", kw: ["noc", "occ", "monitoring", "monitoring analyst", "grafana", "kibana", "datadog", "24/7", "מוקד ניטור", "שליטה ובקרה", "בקר רשת", "טכנאי noc"], domains: [] },
        { id: "sysadmin", labelHe: "SysAdmin / רשתות / IP", kw: ["sysadmin", "system administrator", "system engineer", "network engineer", "vmware", "linux admin", "windows server", "cisco", "ccna", "טכנאי ip", "טכנאית ip", "טכנאי", "סיסטם", "מנהל רשתות"], domains: ["system admin & networking"] }
      ]
    },
    {
      id: "data", emoji: "📊", labelHe: "דאטה, BI ו-AI",
      subs: [
        { id: "data_bi", labelHe: "Data Analyst / BI", kw: ["data analyst", "operations analyst", "bi developer", "business intelligence", "power bi", "tableau", "looker", "sql", "analytics", "מעבדאטה", "python & data", "דאטה אנליסט", "אנליסט נתונים"], domains: ["data & bi"] },
        { id: "data_eng", labelHe: "Data Engineer / ETL", kw: ["data engineer", "etl", "airflow", "dbt", "spark", "snowflake", "bigquery", "data pipeline", "מהנדס נתונים"], domains: [] },
        { id: "algo_ai", labelHe: "AI / ML / אלגוריתמים", kw: ["machine learning", "deep learning", "ai engineer", "ml engineer", "llm", "genai", "nlp", "computer vision", "pytorch", "algorithm", "rag", "בינה מלאכותית", "אלגוריתמים"], domains: ["algorithms & ai/ml"] }
      ]
    },
    {
      id: "hardware", emoji: "⚙️", labelHe: "חומרה ושבבים",
      subs: [
        { id: "vlsi_fpga", labelHe: "VLSI / FPGA / ASIC", kw: ["vlsi", "fpga", "asic", "verilog", "systemverilog", "uvm", "rtl", "silicon", "chip design", "שבבים"] },
        { id: "hw_val", labelHe: "אימות ובדיקות חומרה", kw: ["verification engineer", "validation", "board bringup", "oscilloscope", "lab engineer", "hw test", "אימות חומרה"] },
        { id: "hw_elec", labelHe: "חומרה / רובוטיקה", kw: ["hardware engineer", "pcb", "electrical engineer", "robotics", "dsp", "מהנדס חומרה", "אלקטרוניקה", "רובוטיקה"] }
      ]
    },
    {
      id: "product", emoji: "🧭", labelHe: "מוצר ומערכות מידע",
      subs: [
        { id: "is_erp", labelHe: "SAP / Salesforce / ERP", kw: ["salesforce", "sap", "priority", "erp", "crm", "implementer", "servicenow", "מערכות מידע", "מיישם"] },
        { id: "product", labelHe: "מוצר / APM / PMO", kw: ["product manager", "apm", "pmo", "project manager", "tech ops", "ניהול מוצר"] },
        { id: "solutions", labelHe: "Solutions / Pre-Sale", kw: ["solutions engineer", "pre-sale", "presale", "sales engineer", "implementation", "הטמעה", "פריסייל"] },
        { id: "defense", labelHe: "ביטחון ומגזר ציבורי", kw: ["defense", "rafael", "elbit", "iai", "government", "security clearance", "רפאל", "אלביט", "תעשייה אווירית", "ביטחון"] }
      ]
    }
  ];

  // Unified Web-Parity Taxonomy Classifier (eliminates 27/72 category mismatches between web, popup & background!)
  const DOMAIN_TO_PARENT = {
    "fullstack": "dev", "backend": "dev", "frontend": "dev",
    "embedded / c / c++ / low-level": "dev", "mobile (android/ios)": "dev", "software student / general swe": "dev",
    "cyber soc / blue team": "cyber", "pentest & appsec": "cyber", "security research / malware": "cyber", "grc & iam": "cyber",
    "qa automation & sdet": "qa", "qa manual": "qa", "automation & scripting / rpa": "qa",
    "devops & cloud": "it", "it & helpdesk / noc": "it", "system admin & networking": "it",
    "data & bi": "data", "algorithms & ai/ml": "data",
    "product / tech ops": "product", "defense / gov tech": "product"
  };

  function containsTokenSafe(hay, tok) {
    if (!hay || !tok) return false;
    const h = String(hay).toLowerCase();
    const t = String(tok).toLowerCase();
    if (/^[a-z0-9]+$/.test(t) && t.length <= 3) {
      return new RegExp(`(?:^|[^a-z0-9])${t}(?:$|[^a-z0-9])`).test(h);
    }
    return h.includes(t);
  }

  function classifyJobTaxonomy(job) {
    if (!job || typeof job !== "object") return { parentId: "dev", subId: "general_swe" };
    const domLow = String(job.domain || "").trim().toLowerCase();
    const titleLow = String(job.title || "").toLowerCase();
    const bodyLow = `${job.required_skills || ""} ${job.summary_he || ""} ${job.requirements_must || ""}`.toLowerCase();

    // 1. Exact API domain match gets strong base weight (matches web app scoring_engine.js!)
    const mappedParent = DOMAIN_TO_PARENT[domLow] || "";
    let best = null;
    let bestScore = 0;

    for (const parent of JOB_TAXONOMY) {
      for (const sub of parent.subs) {
        let sc = 0;
        if (Array.isArray(sub.domains) && domLow && sub.domains.includes(domLow)) sc += 30;
        else if (mappedParent && parent.id === mappedParent) sc += 12;

        let titleHits = 0;
        for (const k of sub.kw || []) {
          if (containsTokenSafe(titleLow, k)) { sc += 14; titleHits++; }
          else if (containsTokenSafe(domLow, k)) { sc += 9; }
          else if (containsTokenSafe(bodyLow, k)) { sc += 2; }
        }
        // Hardware title boost when API grouped silicon/RTL/PCB under Embedded
        if (parent.id === "hardware" && titleHits > 0 && /rtl|vlsi|fpga|asic|silicon|hardware|pcb|board bringup/.test(titleLow)) {
          sc += 18;
        }
        if (sc > bestScore) {
          bestScore = sc;
          best = { parentId: parent.id, subId: sub.id };
        }
      }
    }

    if (best && bestScore >= 6) return best;
    if (mappedParent) return { parentId: mappedParent, subId: "" };
    if (job.parent_domain && JOB_TAXONOMY.some((g) => g.id === job.parent_domain)) {
      return { parentId: job.parent_domain, subId: "" };
    }
    return { parentId: "dev", subId: "general_swe" };
  }

  const AGENCY_COMPANY_RE = /חברה חסויה|חברת השמה|מיקור חוץ|השמה|placement agency|outsourcing|staffing|confidential|gotfriends|sqlink|nisha|ethosia|manpower|experis|cps\s*jobs|dialog|seev|tcmcareer|matrix\s*global\s*outsourcing/i;
  const TOP_TIER_COMPANIES_RE = /\b(google|microsoft|amazon|aws|apple|meta|nvidia|intel|check\s*point|palo\s*alto|cyberark|wiz|sentinelone|crowdstrike|armis|cato\s*networks|claroty|monday\.com|wix|appsflyer|gong|rapyd|papaya|melio|mobileye|rafael|elbit|iai|israel\s*aerospace|sap|oracle|cisco|ibm|salesforce|dell|hpe|intuit|paypal|ebay|fiverr|jfrog|taboola|similarweb|redis|snyk|island|cyera|upwind|orca\s*security|aqua\s*security|transmit|biocatch|imperva|radware|nice|amdocs|kornit|applied\s*materials|kla|broadcom|qualcomm|marvell|cadence|synopsys|texas\s*instruments|ge\s*healthcare|solaredge|playtika|lightricks|lemonade|global-?e|earnix|drivenets|starkware|canonical|veeva|cloudflare|datadog|snowflake)\b|רפאל|אלביט|תעשייה אווירית|צ׳ק פוינט|צ'ק פוינט|אינטל|אנבידיה|גוגל|מיקרוסופט|אמזון|אפל|מובילאיי|נייס|סייברארק/i;

  function computeCompanyQualityExt(job) {
    if (!job || typeof job !== "object") return { score: 60, tier: "standard", label: "מאומת" };
    let score = 70;
    const comp = String(job.company || "");
    const hay = `${comp} ${job.summary_he || ""} ${job.primary_source || ""}`;
    const isDirect = Boolean(job.is_direct_ats) || Number(job.access_tier) === 1;
    const isAgency = Boolean(job.agency_flag) || AGENCY_COMPANY_RE.test(hay);
    const isTopTier = !isAgency && TOP_TIER_COMPANIES_RE.test(comp);

    if (isDirect) score += 14;
    if (isTopTier) score += 14;
    if (isAgency) score -= 28;

    const ts = Date.parse(job.first_seen_at || job.published_date || job.discoveredAt || "");
    if (!Number.isNaN(ts)) {
      const daysOld = Math.max(0, (Date.now() - ts) / 86400000);
      if (daysOld <= 3) score += 5;
      else if (daysOld <= 7) score += 2;
      else if (daysOld >= 21) score -= 14;
    }
    const reposts = Number(job.repost_count || 1);
    if (reposts >= 3) score -= 12;

    if (job.requirements_must && (job.role_overview || job.required_skills)) score += 4;
    score = Math.max(10, Math.min(100, Math.round(score)));

    if (isAgency) return { score, tier: "agency", label: "🏷️ השמה" };
    if (isTopTier && score >= 88) return { score, tier: "top", label: "🏆 חברה מובילה" };
    if (isDirect && score >= 80) return { score, tier: "direct", label: "🏢 ATS ישיר" };
    if (score < 55) return { score, tier: "low", label: "⚠️ ותיק/בדיקה" };
    return { score, tier: "good", label: "✅ איכות טובה" };
  }

  globalThis.JR_SHARED_V10 = {
    VERSION: "12.1.0",
    JOB_TAXONOMY,
    classifyJobTaxonomy,
    computeCompanyQualityExt,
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
    normalizeCompany,
    interpolateTemplate,
    mergeQaBankCanonical
  };
})();
