// Job Radar v9.4 Flagship (Hardened + MisroTech Direct-ATS) — Explainable 30-CV Router, Ghost-Job/Agency/Seniority-Trap Detector,
// Deterministic Recruiter Outreach Generator & 30-CV Conversion Funnel Analytics (Zero LLM Spend)
(function (global) {
  const TRACKS = [
    { id:"soc", label:"Cyber SOC / Blue Team", adj:["pentest","sysadmin","grc","research","helpdesk"], kw:["soc","soc analyst","blue team","siem","soar","edr","xdr","mdr","incident response","ir","threat hunting","alert triage","log analysis","splunk","sentinel","qradar","chronicle","cortex","crowdstrike","sentinelone","defender","wireshark","tcp/ip","dns","http","https","firewall","ids","ips","pcap","mitre att&ck","secops","cyber analyst","security analyst","cyber defense","אנליסט סייבר","מרכז בקרה","הגנת סייבר","תגובה לאירועים"] },
    { id:"pentest", label:"Pentest & AppSec", adj:["soc","research","backend","devops"], kw:["pentest","penetration testing","pentester","red team","offensive security","appsec","application security","owasp","owasp top 10","burp suite","nmap","metasploit","nuclei","subfinder","ffuf","sqlmap","kali linux","web security","api security","vulnerability assessment","devsecops","sast","dast","sca","ethical hacker","bug bounty","xss","sqli","csrf","ssrf","idor","בדיקות חדירה","אבטחת אפליקציות","סייבר התקפי"] },
    { id:"research", label:"Security Research / Malware", adj:["pentest","embedded","soc"], kw:["security research","security researcher","malware analysis","malware","reverse engineering","ghidra","ida pro","radare2","x64dbg","windbg","procmon","pestudio","sysinternals","exploit","vulnerability research","threat intelligence","threat intel","windows internals","linux internals","kernel","wfp","windivert","assembly","x86","x64","arm","binary analysis","yara","sandbox","חוקר אבטחה","ניתוח נוזקות","הנדסה לאחור"] },
    { id:"grc", label:"GRC & IAM", adj:["soc","sysadmin","product"], kw:["grc","iam","identity","access management","active directory","azure ad","entra id","okta","sso","saml","oauth","oidc","rbac","pam","cyberark","iso 27001","soc 2","soc2","gdpr","nist","hipaa","pci dss","compliance","risk assessment","security audit","governance","privacy","dlp","ניהול זהויות","רגולציה","ציות","בקרת אבטחה"] },
    { id:"qa_auto", label:"QA Automation & SDET", adj:["qa_manual","backend","rpa","general_swe"], kw:["qa automation","automation engineer","sdet","playwright","selenium","cypress","puppeteer","appium","pytest","unittest","junit","testng","nunit","api testing","rest assured","postman","swagger","ci/cd","github actions","jenkins","regression","e2e","end to end","load testing","jmeter","k6","test infrastructure","white box","אוטומציה","בדיקות אוטומטיות","מהנדס אוטומציה"] },
    { id:"qa_manual", label:"QA Manual", adj:["qa_auto","helpdesk","product"], kw:["qa","quality assurance","manual qa","manual testing","bug tracking","jira","testrail","xray","stp","std","str","test plan","test cases","black box","white box","sanity","smoke testing","regression testing","mobile testing","web testing","exploratory testing","uat","בודק תוכנה","בדיקות ידניות","אבטחת איכות"] },
    { id:"helpdesk", label:"IT & Helpdesk / NOC", adj:["sysadmin","soc","qa_manual"], kw:["helpdesk","help desk","it support","service desk","desktop support","tier 1","tier 2","l1","l2","noc","noc engineer","technical support","troubleshooting","office 365","m365","intune","sccm","jamf","active directory","ticketing","servicenow","zendesk","hardware","printers","onboarding","תמיכה טכנית","הלפדסק","איש סיסטם מתחיל","תמיכת מחשוב"] },
    { id:"sysadmin", label:"System Admin & Networking", adj:["helpdesk","devops","soc","grc"], kw:["sysadmin","system administrator","system engineer","network engineer","windows server","linux admin","ubuntu","rhel","centos","vmware","esxi","hyper-v","dhcp","dns","vlan","vpn","bgp","ospf","routing","switching","cisco","fortinet","fortigate","check point","palo alto","powershell","bash","cli","infrastructure","backup","storage","סיסטם","מנהל רשתות","תשתיות מחשוב"] },
    { id:"devops", label:"DevOps & Cloud", adj:["sysadmin","backend","rpa","pentest"], kw:["devops","sre","site reliability","cloud engineer","aws","azure","gcp","cloudflare","cloudflare workers","docker","containers","kubernetes","k8s","helm","terraform","iac","ansible","pulumi","jenkins","gitlab ci","github actions","argocd","prometheus","grafana","datadog","elk","linux","nginx","load balancer","תשתיות ענן","דבאופס"] },
    { id:"embedded", label:"Embedded / C / C++ / Low-Level", adj:["research","general_swe","algo_ai"], kw:["embedded","embedded software","firmware","rtos","freertos","bare metal","c++","c language","c","posix","xv6","linux kernel","device driver","uart","spi","i2c","can bus","jtag","oscilloscope","fpga","vlsi","asic","verilog","systemverilog","uvm","validation","verification","board bringup","mcu","stm32","esp32","אמבדד","תכנות מערכות","זמן אמת","חומרה תוכנה"] },
    { id:"algo_ai", label:"Algorithms & AI/ML", adj:["data_bi","backend","embedded","general_swe"], kw:["algorithm","algorithms","algorithm engineer","machine learning","deep learning","ai","ai engineer","ml engineer","llm","genai","nlp","computer vision","pytorch","tensorflow","scikit-learn","numpy","pandas","rag","langchain","vector db","optimization","graph theory","signal processing","dsp","matlab","python","אלגוריתמים","בינה מלאכותית","למידת מכונה"] },
    { id:"data_bi", label:"Data & BI", adj:["algo_ai","backend","product"], kw:["data analyst","bi","bi developer","business intelligence","sql","t-sql","pl/sql","postgresql","mysql","sqlite","bigquery","snowflake","redshift","power bi","tableau","looker","qlik","etl","elt","airflow","dbt","spark","python","pandas","excel","vba","analytics","data warehouse","דאטה אנליסט","בינה עסקית","אנליסט נתונים"] },
    { id:"mobile", label:"Mobile (Android/iOS)", adj:["frontend","fullstack","general_swe"], kw:["android","ios","mobile","mobile developer","kotlin","java","swift","swiftui","objective-c","flutter","dart","react native","xcode","android studio","gradle","jetpack compose","firebase","app store","google play","מפתח מובייל","אנדרואיד","אפליקציות"] },
    { id:"frontend", label:"Frontend", adj:["fullstack","mobile","qa_auto"], kw:["frontend","front-end","html","html5","css","css3","tailwind","tailwind css","sass","scss","javascript","es6","typescript","react","next.js","angular","vue","svelte","redux","dom","responsive","accessibility","wcag","webpack","vite","web developer","ui developer","פרונטאנד","פיתוח צד לקוח"] },
    { id:"backend", label:"Backend", adj:["fullstack","general_swe","devops","qa_auto","data_bi"], kw:["backend","back-end","c#",".net",".net 8","asp.net","python","fastapi","django","flask","java","spring","spring boot","node.js","express","nestjs","go","golang","rust","rest","rest api","graphql","grpc","microservices","sql","postgresql","sqlite","mongodb","redis","kafka","rabbitmq","distributed systems","בקאנד","פיתוח צד שרת"] },
    { id:"fullstack", label:"Fullstack", adj:["backend","frontend","general_swe"], kw:["fullstack","full-stack","full stack","web application","javascript","typescript","python","c#",".net","java","node.js","react","html5","css3","sql","rest api","cloudflare","cloudflare pages","d1","r2","פולסטאק","פיתוח ווב"] },
    { id:"rpa", label:"Automation & Scripting / RPA", adj:["qa_auto","devops","sysadmin","backend"], kw:["rpa","uipath","power automate","automation anywhere","scripting","python","bash","powershell","cli","workflow automation","n8n","zapier","make","internal tools","it automation","ops automation","api integration","webhooks","אוטומציה ארגונית","סקריפטים"] },
    { id:"defense", label:"Defense / Gov Tech", adj:["embedded","soc","sysadmin","general_swe"], kw:["defense","government","public sector","rafael","elbit","iai","israeli aerospace","security clearance","cyber directorate","national digital","civil service","ביטחון","ממשלה","משרד הביטחון","מערך הסייבר","שירות המדינה","תעשייה אווירית","רפאל","אלביט","מגזר ציבורי"] },
    { id:"product", label:"Product / Tech Ops", adj:["data_bi","qa_manual","grc"], kw:["product","product manager","apm","pmo","project manager","tech ops","technical operations","solutions engineer","implementation engineer","pre-sale","sales engineer","customer engineer","technical account","tam","crm","salesforce","ניהול מוצר","הטמעה","אופריישן טכנולוגי"] },
    { id:"general_swe", label:"Software Student / General SWE", adj:["backend","fullstack","embedded","qa_auto","algo_ai"], kw:["software engineer","software developer","swe","student","intern","internship","junior","entry level","graduate","new grad","computer science","data structures","operating systems","oop","object oriented","git","github","algorithms","databases","סטודנט תוכנה","סטודנט למדעי המחשב","מפתח תוכנה","מדעי המחשב"] },
    { id:"hw_elec", label:"Hardware, Electrical & Chips", adj:["embedded","mech_ind","biomed"], kw:["electrical engineer","electrical design","electronics","hardware engineer","hardware integration","analog","rf engineer","pcb","board design","si/pi","vlsi","asic","fpga","rtl","verilog","systemverilog","uvm","chip design","silicon","verification engineer","validation","lab operator","הנדסת חשמל","אלקטרוניקה","חומרה","שבבים","מעבדת אלקטרוניקה","בדיקות חומרה"] },
    { id:"biomed", label:"Biomedical & MedTech Engineering", adj:["hw_elec","mech_ind","data_bi"], kw:["biomedical","bio-medical","medical device","clinical engineer","clinical data","clinical operations","medical imaging","biotech","bioinformatics","regulatory affairs","הנדסה רפואית","ביורפואה","ביו-רפואה","מכשור רפואי","הדמיה רפואית","ניסויים קליניים"] },
    { id:"mech_ind", label:"Mechanical, Industrial & Optics Engineering", adj:["hw_elec","biomed","product"], kw:["industrial engineer","mechanical engineer","mechatronics","electro-optics","optical engineer","photonics","aerospace","avionics","calibration","manufacturing engineer","production integration","robotics","הנדסת תעשייה וניהול","תעשייה וניהול","הנדסת מכונות","מכטרוניקה","אופטיקה","אלקטרואופטיקה","כיולים ומדידות","מערכות מוטסות"] },
  ];

  const SYNONYM_GROUPS = [
    ["c#", "csharp", ".net", ".net 8", "dotnet", "asp.net"],
    ["c++", "cpp"],
    ["javascript", "js", "es6", "es6+"],
    ["typescript", "ts"],
    ["kubernetes", "k8s"],
    ["postgresql", "postgres", "psql"],
    ["pentest", "penetration testing", "pentester", "בדיקות חדירה", "offensive security"],
    ["appsec", "application security", "אבטחת אפליקציות"],
    ["qa", "quality assurance", "בדיקות תוכנה", "בודק תוכנה"],
    ["qa automation", "test automation", "sdet", "אוטומציה", "בדיקות אוטומטיות"],
    ["helpdesk", "help desk", "it support", "service desk", "תמיכה טכנית", "הלפדסק"],
    ["sysadmin", "system administrator", "סיסטם"],
    ["soc", "soc analyst", "blue team", "secops", "אנליסט סייבר"],
    ["frontend", "front-end", "front end", "פרונטאנד"],
    ["backend", "back-end", "back end", "בקאנד"],
    ["fullstack", "full-stack", "full stack", "פולסטאק"],
    ["embedded", "firmware", "אמבדד", "תכנות מערכות"],
    ["algorithm", "algorithms", "אלגוריתמים"],
    ["linux", "unix", "kali", "kali linux", "posix"],
    ["rest", "rest api", "rest apis", "restful"],
    ["ci/cd", "github actions", "gitlab ci", "jenkins"],
  ];

  const DIRECT_ATS_DOMAINS = [
    "greenhouse.io", "lever.co", "ashbyhq.com", "comeet.com", "comeet.co",
    "myworkdayjobs.com", "smartrecruiters.com", "workable.com",
    "breezy.hr", "recruitee.com", "bamboohr.com", "icims.com", "jobvite.com",
    "successfactors.eu", "successfactors.com", "taleo.net", "pinpointhq.com",
    "rippling.com", "personio.de", "personio.com", "teamtailor.com", "jazzhr.com",
    "jobs.careers.microsoft.com", "amazon.jobs",
    "careers.elbitsystems.com", "careers.rafael.co.il", "jobs.iai.co.il",
    "careers.eladsoft.com", "careers.matrix.co.il"
  ];

  const AGENCY_COMPANY_PATTERNS = [
    /חברה חסויה/i, /חברת השמה/i, /חברת הייטק חסויה/i, /מיקור חוץ/i,
    /\boutsourcing\b/i, /\bstaffing\b/i, /\bconfidential\b/i, /\brecruitment agency\b/i,
    /\bgotfriends\b/i, /\bsqlink\b/i, /\bnisha\b/i, /\bethosia\b/i, /\bcps jobs\b/i,
    /\bmanpower\b/i, /\bors\b/i, /\bdialog\b/i, /\bsee\.v\b/i, /\bexperis\b/i
  ];

  const AGENCY_SUMMARY_PATTERNS = [
    /חברה חסויה/i, /חברת השמה/i, /חברת הייטק חסויה/i, /מיקור חוץ/i,
    /\brecruitment agency\b/i, /\bstaffing agency\b/i, /\bconfidential employer\b/i
  ];

  const EVERGREEN_PATTERNS = [
    /מאגר מועמדים/i, /מאגר קורות חיים/i, /משרות עתידיות/i,
    /\btalent pool\b/i, /\bgeneral application\b/i, /\bfuture opportunities\b/i,
    /\balways hiring\b/i, /\bexpression of interest\b/i
  ];

  const CRM_STAGES = [
    { id: "new", label: "חדש", color: "#64748b" },
    { id: "saved", label: "שמור", color: "#3b82f6" },
    { id: "applied", label: "הוגש", color: "#f59e0b" },
    { id: "screen", label: "שיחה טלפונית", color: "#8b5cf6" },
    { id: "interview", label: "ראיון טכני", color: "#06b6d4" },
    { id: "offer", label: "הצעה 🎉", color: "#22c55e" },
    { id: "rejected", label: "דחייה", color: "#ef4444" },
    { id: "ghosted", label: "Ghosted 👻", color: "#94a3b8" },
  ];

  const SYN_LOOKUP = new Map();
  for (const grp of SYNONYM_GROUPS) {
    for (const term of grp) SYN_LOOKUP.set(term.toLowerCase(), grp);
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Boundary-safe token matcher with Hebrew inseparable prefix support ([בהולמכש]?) and version suffix support (.net 8.0)
  const RE_CACHE = new Map();
  function containsToken(haystackLower, rawToken) {
    const tok = (rawToken || "").trim().toLowerCase();
    if (!tok) return false;
    let re = RE_CACHE.get(tok);
    if (!re) {
      const esc = escapeRegex(tok);
      const isHebrew = /[\u0590-\u05ff]/.test(tok);
      re = isHebrew
        ? new RegExp(`(?:^|[^\u0590-\u05ff])[בהולמכש]?${esc}(?:$|[^\u0590-\u05ff])`, "i")
        : new RegExp(`(?:^|[^a-z0-9_+#.])${esc}${/[+#]$/.test(tok) ? "(?:$|[^a-z_+#])" : "(?:$|[^a-z0-9_+#])"}`, "i");
      RE_CACHE.set(tok, re);
    }
    return re.test(haystackLower);
  }

  function matchesWithSynonyms(haystackLower, rawSkill) {
    const low = (rawSkill || "").trim().toLowerCase();
    if (!low) return false;
    if (containsToken(haystackLower, low)) return true;
    const aliases = SYN_LOOKUP.get(low);
    if (aliases) {
      for (const a of aliases) {
        if (containsToken(haystackLower, a)) return true;
      }
    }
    return false;
  }

  function parseYearsExperience(text) {
    const low = (text || "").toLowerCase();
    const mRange = low.match(/(\d+)\s*[-–]\s*(\d+)\s*(?:\+?\s*)?(?:years|yrs|שנות|שנים)/i);
    if (mRange) return { min: parseInt(mRange[1], 10), max: parseInt(mRange[2], 10) };
    const mPlus = low.match(/(\d+)\s*\+\s*(?:years|yrs|שנות|שנים)/i);
    if (mPlus) return { min: parseInt(mPlus[1], 10), max: 99 };
    const mHeb = low.match(/ניסיון\s+(?:של\s+)?(\d+)\+?\s*שנ/i);
    if (mHeb) return { min: parseInt(mHeb[1], 10), max: 99 };
    return null;
  }

  function normDomainWeight(val) {
    if (typeof val !== "number" || Number.isNaN(val)) return null;
    if (val > 0 && val <= 1.01) return Math.round(val * 100);
    return Math.max(0, Math.min(100, val));
  }

  function splitSkillList(str) {
    return String(str || "")
      .split(/[,;|]+/)
      .map((x) => x.trim())
      .filter((x) => x.length >= 1);
  }

  function daysSince(dateStr) {
    if (!dateStr) return 0;
    const t = Date.parse(dateStr);
    if (Number.isNaN(t)) return 0;
    return Math.max(0, Math.floor((Date.now() - t) / 86400000));
  }

  function isDirectAtsUrl(url) {
    try {
      const u = new URL(String(url || "").trim());
      if (u.protocol !== "https:" && u.protocol !== "http:") return false;
      const host = u.hostname.toLowerCase();
      const path = u.pathname.toLowerCase();
      if (DIRECT_ATS_DOMAINS.some((d) => host === d || host.endsWith("." + d))) return true;
      if ((host === "www.google.com" || host === "google.com") && path.startsWith("/about/careers/")) return true;
      if (path.includes("/careers/co/") || u.searchParams.has("positionuid") || u.searchParams.has("gh_jid")) return true;
      return false;
    } catch {
      return false;
    }
  }

  // Pre-parsed CV token cache for fast 30-CV routing across 1,500+ jobs
  const CV_CACHE = new WeakMap();
  function getCompiledCv(cv) {
    const keySig = `${cv.track_id}|${cv.track_label}|${cv.keywords}|${cv.anti_keywords}|${cv.filename}`;
    const cached = CV_CACHE.get(cv);
    if (cached && cached.sig === keySig) return cached;
    const compiled = {
      sig: keySig,
      trackObj: TRACKS.find((t) => t.label.toLowerCase() === (cv.track_label || "").toLowerCase() || t.id === cv.track_id) || null,
      trackLabelLow: (cv.track_label || "").toLowerCase(),
      kwTokens: splitSkillList(cv.keywords),
      antiTokens: splitSkillList(cv.anti_keywords),
      fnTokens: (cv.filename || "").replace(/\.pdf$/i, "").split(/[^a-z0-9\u0590-\u05ff]+/i).filter((w) => w.length >= 3),
      kwHay: `${cv.keywords || ""} ${cv.filename || ""} ${cv.track_label || ""}`.toLowerCase(),
    };
    CV_CACHE.set(cv, compiled);
    return compiled;
  }

  // Ghost-Job, Agency-Spam & Seniority-Trap Detector (0..100 Traffic Light)
  function analyzeJobQuality(job) {
    let score = 88;
    const flags = [];
    const fullText = `${job.title || ""} ${job.company || ""} ${job.summary_he || ""} ${job.role_overview || ""} ${job.requirements_must || ""} ${job.requirements_nice || ""} ${job.required_skills || ""}`;
    const titleLow = `${job.title || ""} ${job.level || ""}`.toLowerCase();

    const isDirectAts = Boolean(job.is_direct_ats) || isDirectAtsUrl(job.url);
    const isAgency = Boolean(job.agency_flag)
      || AGENCY_COMPANY_PATTERNS.some((re) => re.test(String(job.company || "")))
      || AGENCY_SUMMARY_PATTERNS.some((re) => re.test(String(job.summary_he || "")));
    const isEvergreen = EVERGREEN_PATTERNS.some((re) => re.test(fullText));

    const daysOld = Math.max(daysSince(job.first_seen_at), daysSince(job.published_date));
    const reposts = Number(job.repost_count || 1);
    const isGhostStale = daysOld >= 21 || reposts >= 3;

    const structuredYrs = (typeof job.min_years_exp === "number" && job.min_years_exp > 0) ? job.min_years_exp : 0;
    const parsedYrs = parseYearsExperience(fullText);
    const reqYrs = Math.max(structuredYrs, parsedYrs ? parsedYrs.min : 0);
    const claimsJunior = /student|intern|junior|entry|graduate|new grad|סטודנט|ג'וניור|גוניור|ללא ניסיון/.test(titleLow);
    const isSeniorityTrap = claimsJunior && reqYrs >= 3;

    if (isDirectAts) {
      score += 10;
      flags.push({ id: "direct_ats", type: "good", label: "ATS ישיר מהחברה" });
    }
    if (isAgency) {
      score -= 28;
      flags.push({ id: "agency_spam", type: "warn", label: "חברת השמה / חברה חסויה" });
    }
    if (isGhostStale) {
      score -= (daysOld >= 30 || reposts >= 4) ? 32 : 20;
      flags.push({ id: "ghost_stale", type: "bad", label: reposts >= 3 ? `חשד לרפאים (פורסם ${reposts}x)` : `חשד לרפאים (${daysOld} ימים באוויר)` });
    }
    if (isEvergreen) {
      score -= 30;
      flags.push({ id: "evergreen_pool", type: "bad", label: "מאגר מועמדים (Evergreen)" });
    }
    if (isSeniorityTrap) {
      score -= 35;
      flags.push({ id: "seniority_trap", type: "bad", label: `מלכודת בכירות ("ג'וניור" + ${reqYrs}+ שנות ניסיון)` });
    }
    const sources = Array.isArray(job.sources) ? job.sources : [];
    if (sources.length >= 2) {
      flags.push({ id: "multi_board", type: "info", label: `אוחד מ-${sources.length} לוחות` });
    }

    score = Math.max(5, Math.min(100, score));
    const trafficLight = score >= 75 ? "green" : (score >= 45 ? "amber" : "red");
    const lightLabel = trafficLight === "green" ? "אמינות גבוהה" : (trafficLight === "amber" ? "דורש בדיקה" : "חשד גבוה / מלכודת");

    return {
      qualityScore: score,
      trafficLight,
      lightLabel,
      isDirectAts,
      isAgency,
      isGhostStale,
      isEvergreen,
      isSeniorityTrap,
      daysOld,
      reposts,
      flags,
    };
  }

  function normalizeJobUrlForFp(rawUrl) {
    try {
      const u = new URL(String(rawUrl || "").trim());
      const host = u.hostname.toLowerCase().replace(/^www\./, "");
      const path = u.pathname.replace(/\/+$/, "").toLowerCase();
      // Keep meaningful ATS & board position IDs while stripping tracking params
      const keep = [];
      for (const k of ["gh_jid", "positionuid", "jid", "jobid", "id", "jk", "key", "p_mis_misra"]) {
        if (u.searchParams.has(k)) keep.push(`${k}=${u.searchParams.get(k)}`);
      }
      return `${host}${path}${keep.length ? "?" + keep.join("&") : ""}`;
    } catch {
      return String(rawUrl || "").trim().toLowerCase().replace(/[?#].*$/, "").replace(/\/+$/, "");
    }
  }

  function normalizeFpCompany(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\b(ltd|inc|corp|llc|technologies|technology|tech|software|solutions|systems|group|israel|il|labs|global|בע"מ|בעמ|ישראל)\b/gi, " ")
      .replace(/[^a-z0-9\u0590-\u05ff]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeFpTitle(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\b(tel aviv|herzliya|ramat gan|petah tikva|haifa|jerusalem|israel|hybrid|remote|on-site|onsite|full[- ]?time|part[- ]?time|תל אביב|הרצליה|ישראל|היברידי|משרה מלאה)\b/gi, " ")
      .replace(/[^a-z0-9\u0590-\u05ff+#]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function computeJobDismissFingerprint(job) {
    const payload = {
      id: String(job.id || "").slice(0, 64),
      ck: String(job.canonical_key || "").slice(0, 80),
      u: normalizeJobUrlForFp(job.url).slice(0, 140),
      c: normalizeFpCompany(job.company).slice(0, 60),
      t: normalizeFpTitle(job.title).slice(0, 90),
      cl: String(job.company || "").trim().slice(0, 50),
      tl: String(job.title || "").trim().slice(0, 75),
      s: String(job.source || "").trim().slice(0, 24),
    };
    return JSON.stringify(payload);
  }

  function parseJobDismissFingerprint(rawVal) {
    const s = String(rawVal || "").trim();
    if (!s) return null;
    if (s.startsWith("{")) {
      try { return JSON.parse(s); } catch { return null; }
    }
    return { t: normalizeFpTitle(s), tl: s, c: "", cl: "", id: "", ck: "", u: "" };
  }

  function matchesJobFingerprint(job, rawRuleVal) {
    const fp = parseJobDismissFingerprint(rawRuleVal);
    if (!fp) return false;
    if (fp.id && job.id && String(job.id) === String(fp.id)) return true;
    if (fp.ck && job.canonical_key && String(job.canonical_key) === String(fp.ck)) return true;
    if (fp.u && job.url && !/sqlink\.com\/career\/|dean\.technion\.ac\.il\//i.test(String(job.url))) {
      const ju = normalizeJobUrlForFp(job.url);
      if (ju && ju === fp.u) return true;
    }
    const jc = normalizeFpCompany(job.company);
    const jt = normalizeFpTitle(job.title);
    if (fp.c && jc && fp.t && jt) {
      const compMatch = jc === fp.c || (fp.c.length >= 4 && jc.includes(fp.c)) || (jc.length >= 4 && fp.c.includes(jc));
      if (compMatch) {
        if (jt === fp.t) return true;
        const a = new Set(fp.t.split(" ").filter((w) => w.length >= 2));
        const b = new Set(jt.split(" ").filter((w) => w.length >= 2));
        if (a.size >= 2 && b.size >= 2) {
          let inter = 0;
          for (const w of a) if (b.has(w)) inter++;
          const union = a.size + b.size - inter;
          if (union > 0 && (inter / union) >= 0.72) return true;
        }
      }
    }
    return false;
  }

  function matchesHideRules(job, hideRules) {
    if (!Array.isArray(hideRules) || !hideRules.length) return null;
    const compLow = (job.company || "").toLowerCase();
    const hayLow = `${job.title || ""} ${job.company || ""} ${job.summary_he || ""} ${job.role_overview || ""} ${job.requirements_must || ""} ${job.requirements_nice || ""} ${job.required_skills || ""}`.toLowerCase();
    for (const r of hideRules) {
      const val = (r.value || "").trim();
      if (!val) continue;
      if (r.rule_type === "job_fingerprint" && matchesJobFingerprint(job, val)) return r;
      const valLow = val.toLowerCase();
      if (r.rule_type === "company" && compLow.includes(valLow)) return r;
      if (r.rule_type === "agency" && analyzeJobQuality(job).isAgency) return r;
      if (r.rule_type === "keyword" && containsToken(hayLow, valLow)) return r;
    }
    return null;
  }

  function scoreJob(job, aiProfile, userCvs) {
    const reqList = splitSkillList(job.required_skills);
    const niceList = splitSkillList(job.nice_to_have_skills);
    const hay = `${job.title || ""} ${job.company || ""} ${job.domain || ""} ${job.location || ""} ${job.required_skills || ""} ${job.nice_to_have_skills || ""} ${job.summary_he || ""} ${job.role_overview || ""} ${job.requirements_must || ""} ${job.requirements_nice || ""}`;
    const lowHay = hay.toLowerCase();
    const prof = aiProfile && Object.keys(aiProfile).length ? aiProfile : null;
    const quality = analyzeJobQuality(job);

    // F1: Holistic Candidate Domain Affinity (0..22) — normalizes both 0..1 and 0..100 scales!
    let domainPts = 12;
    let domainScorePct = 55;
    const jobDomLow = (job.domain || "").toLowerCase();
    const jobTrack = TRACKS.find((t) => t.label.toLowerCase() === jobDomLow);
    if (prof && prof.domain_weights && typeof prof.domain_weights === "object") {
      const exactRaw = normDomainWeight(prof.domain_weights[job.domain]);
      if (exactRaw !== null) {
        domainScorePct = exactRaw;
        domainPts = Math.round(exactRaw * 0.22);
      } else if (jobTrack && jobTrack.adj) {
        let bestAdj = 0;
        for (const adjId of jobTrack.adj) {
          const adjT = TRACKS.find((t) => t.id === adjId);
          const adjRaw = adjT ? normDomainWeight(prof.domain_weights[adjT.label]) : null;
          if (adjRaw !== null) bestAdj = Math.max(bestAdj, adjRaw);
        }
        domainScorePct = Math.round(bestAdj * 0.7);
        domainPts = Math.round(bestAdj * 0.14);
      }
    } else {
      domainPts = 14;
    }

    // F2: Structured Skill & Keyword Overlap (0..34)
    let skillPts = 0;
    const matchedSkills = [];
    const seenM = new Set();
    const pushHit = (s) => {
      const k = s.toLowerCase();
      if (!seenM.has(k)) { seenM.add(k); matchedSkills.push(s); }
    };

    const userSkillHay = prof
      ? `${(prof.core_skills || []).join(" | ")} | ${(prof.supporting_skills || []).join(" | ")} | ${(prof.transferable_skills || []).join(" | ")} | ${(prof.positive_keywords || []).join(" | ")}`.toLowerCase()
      : "";

    let missingReqSkills = [];
    if (prof) {
      let rawPts = 0;
      const reqText = reqList.join(" ").toLowerCase();
      const niceText = niceList.join(" ").toLowerCase();

      for (const req of reqList) {
        if (matchesWithSynonyms(userSkillHay, req)) {
          rawPts += 8;
          pushHit(req);
        } else {
          missingReqSkills.push(req);
        }
      }
      for (const nice of niceList) {
        if (matchesWithSynonyms(userSkillHay, nice)) {
          rawPts += 3;
          pushHit(nice);
        }
      }
      for (const s of (prof.core_skills || [])) {
        if (matchesWithSynonyms(lowHay, s)) { rawPts += (reqText && matchesWithSynonyms(reqText, s)) ? 2 : 6; pushHit(s); }
      }
      for (const s of (prof.supporting_skills || [])) {
        if (matchesWithSynonyms(lowHay, s)) { rawPts += (niceText && matchesWithSynonyms(niceText, s)) ? 1.5 : 3; pushHit(s); }
      }
      for (const s of (prof.positive_keywords || [])) {
        if (matchesWithSynonyms(lowHay, s)) { rawPts += 2; pushHit(s); }
      }
      skillPts = Math.min(34, Math.round(rawPts));
    } else {
      const kwPool = jobTrack ? jobTrack.kw : TRACKS[TRACKS.length - 1].kw;
      for (const k of kwPool) {
        if (containsToken(lowHay, k)) pushHit(k);
      }
      for (const req of reqList) {
        if (!matchedSkills.some((m) => m.toLowerCase() === req.toLowerCase())) missingReqSkills.push(req);
      }
      skillPts = Math.min(34, 8 + matchedSkills.length * 5);
    }

    // F3: Seniority & Experience Fit (0..16) + Penalty
    let levelPts = 9;
    let seniorityPenalty = 0;
    const lvlText = `${job.title || ""} ${job.level || ""} ${job.scope || ""}`.toLowerCase();
    const maxYrs = (prof && typeof prof.max_years_experience === "number") ? prof.max_years_experience : 1;
    const structuredYrs = (typeof job.min_years_exp === "number" && job.min_years_exp > 0) ? job.min_years_exp : null;
    const parsedYrs = parseYearsExperience(`${job.title || ""} ${job.summary_he || ""}`);
    const reqYrs = structuredYrs !== null ? structuredYrs : (parsedYrs ? parsedYrs.min : 0);

    if (/student|intern|internship|סטודנט|התמחות/.test(lvlText)) levelPts = 16;
    else if (/junior|entry|graduate|new grad|associate|tier[- ]?1|l1|ג'וניור|גוניור|ללא ניסיון/.test(lvlText)) levelPts = 14;

    if (/senior|sr\.|staff|principal|lead|director|vp|head of|architect|manager|בכיר|ראש צוות|מנהל/.test(lvlText)) {
      levelPts = 0;
      seniorityPenalty += 20;
    } else if (reqYrs > maxYrs) {
      levelPts = Math.max(0, 6 - (reqYrs - maxYrs) * 3);
      seniorityPenalty += Math.min(20, (reqYrs - maxYrs) * 6);
    }

    // F4: Location & Work-Mode Fit (0..10)
    let locPts = 5;
    const locText = `${job.location || ""} ${job.work_mode || ""}`.toLowerCase();
    const prefLocs = (prof && Array.isArray(prof.preferred_locations) && prof.preferred_locations.length)
      ? prof.preferred_locations
      : ["israel", "tel aviv", "jerusalem", "lod", "rehovot", "modiin", "herzliya", "petah tikva", "ramat gan", "remote", "hybrid", "ישראל", "תל אביב", "ירושלים", "לוד", "מרחוק"];
    if (prefLocs.some((pl) => containsToken(locText, pl))) locPts = 10;
    else if (/remote|hybrid|היברידי|מרחוק/.test(locText)) locPts = 8;

    // F5: Freshness Decay (0..10)
    let freshPts = 2;
    const fr = job.freshness || "";
    if (fr.includes("חדש")) freshPts = 10;
    else if (fr.includes("עדכני")) freshPts = 7;
    else if (fr.includes("בינוני")) freshPts = 4;

    // F6: Target Role Title Bonus (0..8)
    let titlePts = 0;
    if (prof && Array.isArray(prof.target_role_titles)) {
      for (const rt of prof.target_role_titles) {
        if (rt && lowHay.includes(rt.toLowerCase())) { titlePts = 8; break; }
      }
    }

    // F7: Dealbreakers & Missing Required Skills Penalty (0 to -38)
    let gapPenalty = seniorityPenalty;
    const gapHits = [];
    const negList = [
      ...((prof && Array.isArray(prof.missing_skills_or_dealbreakers)) ? prof.missing_skills_or_dealbreakers : []),
      ...((prof && Array.isArray(prof.hard_exclusions)) ? prof.hard_exclusions : []),
    ];
    const warnHay = `${job.title || ""} ${job.required_skills || ""} ${job.summary_he || ""} ${job.requirements_must || ""}`.toLowerCase();
    for (const neg of negList) {
      if (neg && matchesWithSynonyms(warnHay, neg) && !gapHits.includes(neg)) {
        gapHits.push(neg);
        gapPenalty += 9;
      }
    }
    for (const mr of missingReqSkills) {
      if (!gapHits.some((g) => g.toLowerCase() === mr.toLowerCase())) {
        gapHits.push(mr);
        gapPenalty += 4;
      }
    }
    gapPenalty = Math.min(38, gapPenalty);

    const finalScore = Math.max(5, Math.min(100, domainPts + skillPts + levelPts + locPts + freshPts + titlePts - gapPenalty));
    const confidence = (prof && reqList.length > 0) ? "גבוהה" : (prof ? "בינונית" : "בסיסית");
    const reqTotal = reqList.length;
    const reqMatched = Math.max(0, reqTotal - missingReqSkills.length);

    // Explainable 30-CV Routing Engine (pre-compiled tokens + deterministic tie-breaking)
    let bestCv = null;
    let isDefaultFallback = false;
    let cvConfidence = 0;
    let cvAvgScore = 0;
    let cvAdvantage = 0;
    let cvCandidates = [];
    let allRankedCvs = [];
    const missingCrossCv = {};

    if (Array.isArray(userCvs) && userCvs.length) {
      const defaultCv = userCvs.find((c) => Number(c.is_default) === 1) || userCvs[0];
      allRankedCvs = userCvs.map((cv) => {
        const comp = getCompiledCv(cv);
        let sc = 0;
        const reasons = [];
        const matchedKeywords = [];
        const antiHits = [];

        if (comp.trackLabelLow === jobDomLow) {
          sc += 35; reasons.push("התאמת תחום ישירה (+35)");
        } else if (jobTrack && comp.trackObj && jobTrack.adj && jobTrack.adj.includes(comp.trackObj.id)) {
          sc += 15; reasons.push("תחום משיק (+15)");
        }

        for (const k of comp.kwTokens) {
          if (matchesWithSynonyms(lowHay, k)) {
            if (!matchedKeywords.some((m) => m.toLowerCase() === k.toLowerCase())) matchedKeywords.push(k);
          }
        }
        if (matchedKeywords.length > 0) {
          const add = Math.min(45, matchedKeywords.length * 9);
          sc += add; reasons.push(`${matchedKeywords.length} מילות מפתח (+${add})`);
        }

        let fnHits = 0;
        for (const fw of comp.fnTokens) {
          if (containsToken(lowHay, fw)) fnHits++;
        }
        if (fnHits > 0) sc += Math.min(10, fnHits * 5);

        for (const ak of comp.antiTokens) {
          if (matchesWithSynonyms(lowHay, ak)) { sc -= 25; antiHits.push(ak); reasons.push(`התנגשות ${ak} (-25)`); }
        }

        return {
          cv,
          score: Math.max(0, Math.min(100, sc)),
          reasons,
          matchedKeywords,
          antiHits,
          kwHay: comp.kwHay,
        };
      }).sort((a, b) =>
        (b.score - a.score)
        || (a.antiHits.length - b.antiHits.length)
        || (b.matchedKeywords.length - a.matchedKeywords.length)
        || (Number(b.cv.is_default || 0) - Number(a.cv.is_default || 0))
      );

      cvAvgScore = Math.round(allRankedCvs.reduce((acc, r) => acc + r.score, 0) / allRankedCvs.length);
      const winnerKwSet = new Set((allRankedCvs[0]?.matchedKeywords || []).map((k) => k.toLowerCase()));

      cvCandidates = allRankedCvs.slice(0, 3).map((r, idx) => {
        const myKwSet = new Set(r.matchedKeywords.map((k) => k.toLowerCase()));
        const plus = r.matchedKeywords.filter((k) => !winnerKwSet.has(k.toLowerCase())).slice(0, 3);
        const minus = (allRankedCvs[0]?.matchedKeywords || []).filter((k) => !myKwSet.has(k.toLowerCase())).slice(0, 3);
        return { ...r, rank: idx + 1, diffPlus: plus, diffMinus: minus };
      });

      if (allRankedCvs[0] && allRankedCvs[0].score >= 25) {
        bestCv = allRankedCvs[0].cv;
        cvConfidence = allRankedCvs[0].score;
        isDefaultFallback = Number(bestCv.is_default) === 1 && allRankedCvs[0].score < 35;
      } else {
        bestCv = defaultCv;
        cvConfidence = allRankedCvs.find((r) => r.cv.id === defaultCv.id)?.score || 20;
        isDefaultFallback = true;
      }
      cvAdvantage = Math.max(0, cvConfidence - cvAvgScore);

      for (const gap of gapHits.slice(0, 6)) {
        const holders = [];
        allRankedCvs.forEach((r, idx) => {
          if (matchesWithSynonyms(r.kwHay, gap)) {
            holders.push({ id: r.cv.id, filename: r.cv.filename, rank: idx + 1, score: r.score });
          }
        });
        if (holders.length) missingCrossCv[gap] = holders.slice(0, 3);
      }
    }

    return {
      score: finalScore,
      confidence,
      reqMatched,
      reqTotal,
      breakdown: { domainPts, skillPts, levelPts, locPts, freshPts, titlePts, penalty: gapPenalty },
      candidateFitSummary: {
        domainScorePct,
        matchedSkills: matchedSkills.slice(0, 6),
        missingReqs: missingReqSkills.slice(0, 4),
      },
      matchedSkills: matchedSkills.slice(0, 10),
      gapHits: gapHits.slice(0, 6),
      missingCrossCv,
      reqYrs,
      bestCv,
      isDefaultFallback,
      cvConfidence,
      cvAvgScore,
      cvAdvantage,
      cvTotalCount: Array.isArray(userCvs) ? userCvs.length : 0,
      cvCandidates,
      quality,
    };
  }

  // Deterministic Zero-Cost Recruiter Outreach & Company Quick-Research Generator (neutral defaults)
  function generateOutreach(job, bestCv, userProfile, match) {
    const p = userProfile || {};
    const name = p.full_name || "Your Name";
    const uni = p.university || "your university";
    const gh = p.github ? `\nGitHub: ${p.github}` : "";
    const li = p.linkedin ? `\nLinkedIn: ${p.linkedin}` : "";
    const topSkills = (match?.matchedSkills?.length ? match.matchedSkills : splitSkillList(bestCv?.keywords || "").slice(0, 4)).slice(0, 4).join(", ") || "software engineering and problem solving";
    const rawCompany = (job?.company || "").trim();
    const company = rawCompany || "your team";
    const title = (job?.title || "").trim() || "the open role";

    const linkedinDm = `Hi! I saw the ${title} opening at ${company} and just applied. I'm a Computer Science student at ${uni} with hands-on project experience in ${topSkills}. Would love to connect and share my resume (${bestCv?.filename || "CV"}) if you're the right person for this role!`;

    const coldEmailSubject = `Application: ${title} at ${company} — ${name} (CS Student)`;
    const coldEmailBody = `Hi ${company} Recruiting Team,\n\nI recently applied for the ${title} position and wanted to briefly reach out. I am a Computer Science student at ${uni} with practical experience in ${topSkills}.\n\nI attached my tailored resume (${bestCv?.filename || "CV.pdf"}) highlighting relevant projects and would welcome the chance to discuss how I can contribute to ${company}.${gh}${li}\n\nBest regards,\n${name}${p.phone ? `\n${p.phone}` : ""}`;

    const whyFit = `I am a strong fit for the ${title} role at ${company} because my academic CS foundation at ${uni} aligns directly with your stack (${topSkills}). I bring proven hands-on engineering habits, fast onboarding, and focused execution tailored to ${job?.domain || "this domain"}.`;

    const researchLinks = rawCompany ? [
      { label: "🔍 מגייסים בלינקדאין", url: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`"${rawCompany}" (recruiter OR "talent acquisition" OR "hiring manager")`)}` },
      { label: "⭐ Glassdoor", url: `https://www.glassdoor.com/Search/results.htm?keyword=${encodeURIComponent(rawCompany)}` },
      { label: "🇮🇱 SNC Finder", url: `https://finder.startupnationcentral.org/search?q=${encodeURIComponent(rawCompany)}` },
      { label: "💰 Levels.fyi", url: `https://www.levels.fyi/companies/${encodeURIComponent(rawCompany.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}/salaries` },
      { label: "📰 חדשות וגיוסים", url: `https://www.google.com/search?q=${encodeURIComponent(`"${rawCompany}" funding OR hiring Israel`)}` },
    ] : [];

    return { linkedinDm, coldEmailSubject, coldEmailBody, whyFit, researchLinks };
  }

  // Client-Side 30-CV Funnel & Follow-Up Analytics
  function computeFunnelAnalytics(jobs, cvs) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const counts = { total: 0, saved: 0, applied: 0, screen: 0, interview: 0, offer: 0, rejected: 0, ghosted: 0 };
    const overdueFollowUps = [];
    const ghostSuggestions = [];
    const cvMap = {};

    for (const c of (cvs || [])) {
      cvMap[c.filename] = { filename: c.filename, track: c.track_label, applied: 0, screen: 0, interview: 0, offer: 0, rejected: 0, ghosted: 0 };
    }

    for (const j of (jobs || [])) {
      if (j.hidden) continue;
      counts.total++;
      const st = j.stage || (j.applied ? "applied" : "new");
      if (counts[st] !== undefined) counts[st]++;

      if (j.follow_up_due_at && j.follow_up_due_at <= todayIso && ["applied", "screen", "interview"].includes(st)) {
        overdueFollowUps.push(j);
      }
      if (st === "applied" && j.applied_at && daysSince(j.applied_at) >= 21) {
        ghostSuggestions.push(j);
      }
      if (j.applied || ["applied", "screen", "interview", "offer", "rejected", "ghosted"].includes(st)) {
        const key = j.sent_cv_filename || j._m?.bestCv?.filename || "לא צוין קו\"ח";
        if (!cvMap[key]) cvMap[key] = { filename: key, track: j.domain || "", applied: 0, screen: 0, interview: 0, offer: 0, rejected: 0, ghosted: 0 };
        cvMap[key].applied++;
        if (["screen", "interview", "offer"].includes(st)) cvMap[key].screen++;
        if (["interview", "offer"].includes(st)) cvMap[key].interview++;
        if (st === "offer") cvMap[key].offer++;
        if (st === "rejected") cvMap[key].rejected++;
        if (st === "ghosted") cvMap[key].ghosted++;
      }
    }

    const totalApplied = counts.applied + counts.screen + counts.interview + counts.offer + counts.rejected + counts.ghosted;
    const totalScreen = counts.screen + counts.interview + counts.offer;
    const totalInterview = counts.interview + counts.offer;
    const totalOffer = counts.offer;

    const cvRows = Object.values(cvMap)
      .filter((r) => r.applied > 0)
      .map((r) => ({
        ...r,
        screenRate: r.applied ? Math.round((r.screen / r.applied) * 100) : 0,
        interviewRate: r.applied ? Math.round((r.interview / r.applied) * 100) : 0,
      }))
      .sort((a, b) => b.applied - a.applied || b.screenRate - a.screenRate);

    return {
      counts,
      funnel: { total: counts.total, saved: counts.saved, applied: totalApplied, screen: totalScreen, interview: totalInterview, offer: totalOffer, rejected: counts.rejected, ghosted: counts.ghosted },
      overdueFollowUps,
      ghostSuggestions,
      cvRows,
    };
  }

  const PROMPT_SINGLE_CV = `אתה מגייס הייטק בכיר (Staff Technical Recruiter) וארכיטקט מערכות ATS בישראל.
צירפתי לכאן את קובץ קורות החיים העיקרי שלי.
המטרה שלך: לבצע ניתוח עומק חד-פעמי ומדויק ב-100%, ולהפיק עבורי **קובץ JSON להורדה/שמירה בשם candidate_profile.json** (בלוק JSON תקני בלבד, ללא טקסט מיותר מסביב) שאותו אעלה ישירות לאתר Job Radar v9 שלי — כך שמאותו רגע האתר יסנן, ינקד (0–100%) וינתב את כל המשרות העתידיות **באופן דטרמיניסטי מלא וללא עזרת AI אקטיבית**!

הפק בלוק JSON תקני בלבד במבנה:
{
  "schema_version": "9.0",
  "mode": "single_cv",
  "candidate_summary_he": "...",
  "default_cv_filename": "שם_הקובץ_המדויק.pdf",
  "max_years_experience": 1,
  "core_skills": ["..."],
  "supporting_skills": ["..."],
  "positive_keywords": ["..."],
  "missing_skills_or_dealbreakers": ["..."],
  "hard_exclusions": ["Senior", "Principal", "Staff", "Team Lead", "5+ years"],
  "target_role_titles": ["Software Engineer Student", "Junior Software Developer"],
  "preferred_locations": ["Israel", "Tel Aviv", "Jerusalem", "Lod", "Rehovot", "Herzliya", "Remote", "Hybrid"],
  "domain_weights": {
    "Cyber SOC / Blue Team": 0, "Pentest & AppSec": 0, "Security Research / Malware": 0, "GRC & IAM": 0,
    "QA Automation & SDET": 0, "QA Manual": 0, "IT & Helpdesk / NOC": 0, "System Admin & Networking": 0,
    "DevOps & Cloud": 0, "Embedded / C / C++ / Low-Level": 0, "Algorithms & AI/ML": 0, "Data & BI": 0,
    "Mobile (Android/iOS)": 0, "Frontend": 0, "Backend": 0, "Fullstack": 0,
    "Automation & Scripting / RPA": 0, "Defense / Gov Tech": 0, "Product / Tech Ops": 0, "Software Student / General SWE": 0
  },
  "cv_profiles": [{ "filename": "שם_הקובץ.pdf", "primary_domain": "Software Student / General SWE", "role_summary_he": "...", "core_keywords": ["..."], "anti_keywords": ["..."] }],
  "intro_template": "Hi {company} team, I am applying for the {title} role..."
}`;

  const PROMPT_MULTI_CV = `אתה מגייס הייטק בכיר (Staff Technical Recruiter) וארכיטקט מערכות ATS בישראל.
צירפתי לכאן חבילה של מספר קבצי קורות חיים שלי (עד 30 קבצי PDF מותאמים לתפקידים שונים).
המטרה שלך: לנתח את כל 30 הקבצים ולהפיק **קובץ JSON תקני בשם candidate_profile.json** עבור Job Radar v9 — הכולל פרופיל-על + וקטור ניתוב מדויק (core_keywords + anti_keywords) עבור כל אחד מ-30 הקבצים, כך שמנוע הניתוב השקוף יבחר תמיד את ה-Top-3 המדויקים ביותר ללא AI אקטיבי!

הפק בלוק JSON תקני בלבד במבנה:
{
  "schema_version": "9.0",
  "mode": "multi_cv_suite",
  "candidate_summary_he": "...",
  "default_cv_filename": "שם_קובץ_ברירת_המחדל.pdf",
  "max_years_experience": 1,
  "core_skills": ["..."],
  "supporting_skills": ["..."],
  "positive_keywords": ["..."],
  "missing_skills_or_dealbreakers": ["..."],
  "hard_exclusions": ["Senior", "Principal", "Staff", "Team Lead", "5+ years"],
  "target_role_titles": ["..."],
  "preferred_locations": ["Israel", "Tel Aviv", "Jerusalem", "Lod", "Rehovot", "Herzliya", "Remote", "Hybrid"],
  "domain_weights": {
    "Cyber SOC / Blue Team": 0, "Pentest & AppSec": 0, "Security Research / Malware": 0, "GRC & IAM": 0,
    "QA Automation & SDET": 0, "QA Manual": 0, "IT & Helpdesk / NOC": 0, "System Admin & Networking": 0,
    "DevOps & Cloud": 0, "Embedded / C / C++ / Low-Level": 0, "Algorithms & AI/ML": 0, "Data & BI": 0,
    "Mobile (Android/iOS)": 0, "Frontend": 0, "Backend": 0, "Fullstack": 0,
    "Automation & Scripting / RPA": 0, "Defense / Gov Tech": 0, "Product / Tech Ops": 0, "Software Student / General SWE": 0
  },
  "cv_profiles": [{ "filename": "example_role.pdf", "primary_domain": "QA Automation & SDET", "role_summary_he": "...", "core_keywords": ["playwright", "python"], "anti_keywords": ["embedded", "fpga"] }],
  "intro_template": "Hi {company} team, I am applying for the {title} role..."
}`;


  // v9.4 Haversine GPS Coordinates for Israeli Cities & Hi-Tech Parks (for km radius filtering)
  const IL_CITY_COORDS = [
    { key: "lod", label: "לוד", lat: 31.9514, lon: 34.8953, aliases: ["lod", "לוד"] },
    { key: "airport_city", label: "איירפורט סיטי", lat: 31.9889, lon: 34.9181, aliases: ["airport city", "איירפורט סיטי", "קריית שדה התעופה", "ben gurion"] },
    { key: "ramla", label: "רמלה", lat: 31.9292, lon: 34.8625, aliases: ["ramla", "רמלה"] },
    { key: "shoham", label: "שוהם", lat: 31.9986, lon: 34.9453, aliases: ["shoham", "שוהם"] },
    { key: "beer_yaakov", label: "באר יעקב", lat: 31.9433, lon: 34.8350, aliases: ["beer yaakov", "be'er ya'akov", "באר יעקב"] },
    { key: "rishon", label: "ראשון לציון", lat: 31.9730, lon: 34.7925, aliases: ["rishon", "rishon lezion", "ראשון לציון", "ראשל\"צ"] },
    { key: "rehovot", label: "רחובות", lat: 31.8928, lon: 34.8113, aliases: ["rehovot", "רחובות"] },
    { key: "nes_ziona", label: "נס ציונה", lat: 31.9293, lon: 34.7987, aliases: ["nes ziona", "ness ziona", "נס ציונה"] },
    { key: "yavne", label: "יבנה", lat: 31.8780, lon: 34.7398, aliases: ["yavne", "יבנה"] },
    { key: "modiin", label: "מודיעין", lat: 31.8969, lon: 35.0104, aliases: ["modiin", "modi'in", "מודיעין"] },
    { key: "or_yehuda", label: "אור יהודה", lat: 32.0292, lon: 34.8578, aliases: ["or yehuda", "אור יהודה"] },
    { key: "yehud", label: "יהוד", lat: 32.0332, lon: 34.8878, aliases: ["yehud", "יהוד"] },
    { key: "kiryat_ono", label: "קריית אונו", lat: 32.0636, lon: 34.8553, aliases: ["kiryat ono", "קריית אונו"] },
    { key: "holon", label: "חולון", lat: 32.0114, lon: 34.7748, aliases: ["holon", "חולון"] },
    { key: "bat_yam", label: "בת ים", lat: 32.0171, lon: 34.7454, aliases: ["bat yam", "בת ים"] },
    { key: "tel_aviv", label: "תל אביב", lat: 32.0853, lon: 34.7818, aliases: ["tel aviv", "tel-aviv", "tlv", "תל אביב", "גוש דן", "gush dan", "center", "מרכז"] },
    { key: "ramat_gan", label: "רמת גן", lat: 32.0680, lon: 34.8248, aliases: ["ramat gan", "רמת גן"] },
    { key: "givatayim", label: "גבעתיים", lat: 32.0723, lon: 34.8125, aliases: ["givatayim", "גבעתיים"] },
    { key: "bnei_brak", label: "בני ברק", lat: 32.0807, lon: 34.8338, aliases: ["bnei brak", "בני ברק"] },
    { key: "petah_tikva", label: "פתח תקווה", lat: 32.0840, lon: 34.8878, aliases: ["petah tikva", "petach tikva", "פתח תקווה", "פ\"ת"] },
    { key: "rosh_haayin", label: "ראש העין", lat: 32.0956, lon: 34.9566, aliases: ["rosh haayin", "rosh ha'ayin", "ראש העין"] },
    { key: "herzliya", label: "הרצליה", lat: 32.1624, lon: 34.8447, aliases: ["herzliya", "herzlia", "הרצליה"] },
    { key: "ramat_hasharon", label: "רמת השרון", lat: 32.1461, lon: 34.8394, aliases: ["ramat hasharon", "רמת השרון"] },
    { key: "hod_hasharon", label: "הוד השרון", lat: 32.1500, lon: 34.8833, aliases: ["hod hasharon", "הוד השרון"] },
    { key: "raanana", label: "רעננה", lat: 32.1848, lon: 34.8713, aliases: ["raanana", "ra'anana", "רעננה"] },
    { key: "kfar_saba", label: "כפר סבא", lat: 32.1750, lon: 34.9069, aliases: ["kfar saba", "כפר סבא"] },
    { key: "netanya", label: "נתניה", lat: 32.3215, lon: 34.8532, aliases: ["netanya", "נתניה"] },
    { key: "hadera", label: "חדרה", lat: 32.4340, lon: 34.9197, aliases: ["hadera", "חדרה"] },
    { key: "caesarea", label: "קיסריה", lat: 32.5000, lon: 34.9000, aliases: ["caesarea", "קיסריה"] },
    { key: "jerusalem", label: "ירושלים", lat: 31.7683, lon: 35.2137, aliases: ["jerusalem", "ירושלים", "har hotzvim", "הר חוצבים"] },
    { key: "beit_shemesh", label: "בית שמש", lat: 31.7470, lon: 34.9881, aliases: ["beit shemesh", "בית שמש"] },
    { key: "haifa", label: "חיפה", lat: 32.7940, lon: 34.9896, aliases: ["haifa", "חיפה", "matam", "מת\"מ"] },
    { key: "yokneam", label: "יקנעם", lat: 32.6594, lon: 35.1100, aliases: ["yokneam", "yoqneam", "יקנעם"] },
    { key: "migdal_haemek", label: "מגדל העמק", lat: 32.6761, lon: 35.2406, aliases: ["migdal haemek", "מגדל העמק"] },
    { key: "karmiel", label: "כרמיאל", lat: 32.9136, lon: 35.2961, aliases: ["karmiel", "כרמיאל"] },
    { key: "ashdod", label: "אשדוד", lat: 31.8044, lon: 34.6553, aliases: ["ashdod", "אשדוד"] },
    { key: "ashkelon", label: "אשקלון", lat: 31.6688, lon: 34.5743, aliases: ["ashkelon", "אשקלון"] },
    { key: "kiryat_gat", label: "קריית גת", lat: 31.6100, lon: 34.7642, aliases: ["kiryat gat", "קריית גת"] },
    { key: "beer_sheva", label: "באר שבע", lat: 31.2530, lon: 34.7915, aliases: ["beer sheva", "be'er sheva", "beersheba", "באר שבע", "omer", "עומר"] },
    { key: "sderot", label: "שדרות", lat: 31.5250, lon: 34.5969, aliases: ["sderot", "שדרות"] },
    { key: "givat_shmuel", label: "גבעת שמואל", lat: 32.0782, lon: 34.8473, aliases: ["givat shmuel", "גבעת שמואל"] },
    { key: "gedera", label: "גדרה", lat: 31.8147, lon: 34.7796, aliases: ["gedera", "גדרה"] },
    { key: "gan_yavne", label: "גן יבנה", lat: 31.7876, lon: 34.7068, aliases: ["gan yavne", "גן יבנה"] },
    { key: "mazkeret_batya", label: "מזכרת בתיה", lat: 31.8536, lon: 34.8464, aliases: ["mazkeret batya", "מזכרת בתיה"] },
    { key: "kfar_yona", label: "כפר יונה", lat: 32.3171, lon: 34.9355, aliases: ["kfar yona", "כפר יונה"] },
    { key: "pardes_hanna", label: "פרדס חנה-כרכור", lat: 32.4730, lon: 34.9700, aliases: ["pardes hanna", "karkur", "פרדס חנה", "כרכור"] },
    { key: "zichron_yaakov", label: "זכרון יעקב", lat: 32.5707, lon: 34.9517, aliases: ["zichron yaakov", "zikhron", "זכרון יעקב"] },
    { key: "binyamina", label: "בנימינה", lat: 32.5210, lon: 34.9467, aliases: ["binyamina", "בנימינה"] },
    { key: "nesher", label: "נשר", lat: 32.7667, lon: 35.0333, aliases: ["nesher", "נשר"] },
    { key: "tirat_carmel", label: "טירת כרמל", lat: 32.7600, lon: 34.9719, aliases: ["tirat carmel", "טירת כרמל"] },
    { key: "kiryat_ata", label: "קריית אתא", lat: 32.8055, lon: 35.1030, aliases: ["kiryat ata", "קריית אתא"] },
    { key: "kiryat_bialik", label: "קריית ביאליק", lat: 32.8333, lon: 35.0833, aliases: ["kiryat bialik", "קריית ביאליק"] },
    { key: "kiryat_motzkin", label: "קריית מוצקין", lat: 32.8372, lon: 35.0772, aliases: ["kiryat motzkin", "קריית מוצקין"] },
    { key: "akko", label: "עכו", lat: 32.9278, lon: 35.0818, aliases: ["akko", "acre", "עכו"] },
    { key: "nahariya", label: "נהריה", lat: 33.0059, lon: 35.0940, aliases: ["nahariya", "נהריה"] },
    { key: "afula", label: "עפולה", lat: 32.6078, lon: 35.2897, aliases: ["afula", "עפולה"] },
    { key: "tiberias", label: "טבריה", lat: 32.7922, lon: 35.5312, aliases: ["tiberias", "טבריה"] },
    { key: "nazareth", label: "נצרת", lat: 32.6996, lon: 35.3035, aliases: ["nazareth", "נצרת", "nof hagalil", "נוף הגליל"] },
    { key: "kiryat_shmona", label: "קריית שמונה", lat: 33.2073, lon: 35.5697, aliases: ["kiryat shmona", "קריית שמונה"] },
    { key: "mevaseret", label: "מבשרת ציון", lat: 31.8017, lon: 35.1506, aliases: ["mevaseret", "מבשרת ציון"] },
    { key: "maale_adumim", label: "מעלה אדומים", lat: 31.7767, lon: 35.2977, aliases: ["maale adumim", "מעלה אדומים"] },
    { key: "meitar", label: "מיתר", lat: 31.3264, lon: 34.9383, aliases: ["meitar", "מיתר"] },
    { key: "lehavim", label: "להבים", lat: 31.3711, lon: 34.8158, aliases: ["lehavim", "להבים"] },
    { key: "arad", label: "ערד", lat: 31.2588, lon: 35.2128, aliases: ["arad", "ערד"] },
    { key: "dimona", label: "דימונה", lat: 31.0700, lon: 35.0333, aliases: ["dimona", "דימונה"] },
    { key: "netivot", label: "נתיבות", lat: 31.4220, lon: 34.5956, aliases: ["netivot", "נתיבות"] },
    { key: "ofakim", label: "אופקים", lat: 31.3141, lon: 34.6203, aliases: ["ofakim", "אופקים"] },
    { key: "eilat", label: "אילת", lat: 29.5577, lon: 34.9519, aliases: ["eilat", "אילת"] },
    { key: "ariel", label: "אריאל", lat: 32.1045, lon: 35.1745, aliases: ["ariel", "אריאל"] },
    { key: "even_yehuda", label: "אבן יהודה", lat: 32.2695, lon: 34.8878, aliases: ["even yehuda", "אבן יהודה"] },
  ];

  function resolveCityCoords(text) {
    const low = String(text || "").toLowerCase();
    if (!low) return null;
    for (const c of IL_CITY_COORDS) {
      if (c.aliases.some((a) => low.includes(a))) return c;
    }
    return null;
  }

  function computeDistanceKm(baseInput, locationText) {
    let base = null;
    if (baseInput && typeof baseInput === "object" && Number.isFinite(baseInput.lat) && Number.isFinite(baseInput.lon)) {
      base = baseInput;
    } else {
      base = IL_CITY_COORDS.find((c) => c.key === baseInput || c.label === baseInput) || resolveCityCoords(baseInput);
    }
    const target = resolveCityCoords(locationText);
    if (!base || !target) return null;
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(target.lat - base.lat);
    const dLon = toRad(target.lon - base.lon);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(base.lat)) * Math.cos(toRad(target.lat)) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function detectJobScope(job) {
    const txt = `${job.scope || ""} ${job.title || ""} ${job.level || ""} ${job.summary_he || ""}`.toLowerCase();
    const isShifts = /משמרות|\bshifts?\b|24\/7|24x7|night shift|משמרת לילה/i.test(txt);
    const isPartStudent = /משרה חלקית|חלקית|\bpart[- ]?time\b|סטודנט|\bstudent\b|\bintern\b|\binternship\b|2-3 ימים|50%|60%|70%|80%/i.test(txt);
    if (isShifts) return { id: "shifts", label: "משמרות" };
    if (isPartStudent) return { id: "part_student", label: "חלקית / סטודנט" };
    return { id: "full", label: "משרה מלאה" };
  }

  const SALARY_BENCHMARKS_IL_2026 = {
    "Cyber SOC / Blue Team": { student: "₪55–₪75 / שעה", junior: "₪18,000–₪20,000 / חודש (GotFriends 2027)" },
    "Pentest & AppSec": { student: "₪65–₪90 / שעה", junior: "₪20,000–₪25,000 / חודש (GotFriends 2027)" },
    "Security Research / Malware": { student: "₪70–₪100 / שעה", junior: "₪20,000–₪35,000 / חודש (GotFriends 2027)" },
    "GRC & IAM": { student: "₪55–₪75 / שעה", junior: "₪15,000–₪20,000 / חודש" },
    "QA Automation & SDET": { student: "₪60–₪85 / שעה", junior: "₪16,000–₪23,000 / חודש" },
    "QA Manual": { student: "₪45–₪65 / שעה", junior: "₪12,000–₪16,000 / חודש" },
    "IT & Helpdesk / NOC": { student: "₪45–₪60 / שעה", junior: "₪11,000–₪15,000 / חודש" },
    "System Admin & Networking": { student: "₪55–₪75 / שעה", junior: "₪14,000–₪19,000 / חודש" },
    "DevOps & Cloud": { student: "₪70–₪95 / שעה", junior: "₪20,000–₪26,000 / חודש" },
    "Embedded / C / C++ / Low-Level": { student: "₪70–₪100 / שעה", junior: "₪22,000–₪27,000 / חודש (GotFriends 2027)" },
    "Algorithms & AI/ML": { student: "₪75–₪105 / שעה", junior: "₪22,000–₪35,000 / חודש (GotFriends 2027)" },
    "Data & BI": { student: "₪55–₪80 / שעה", junior: "₪16,000–₪22,000 / חודש" },
    "Mobile (Android/iOS)": { student: "₪65–₪90 / שעה", junior: "₪18,000–₪25,000 / חודש" },
    "Frontend": { student: "₪60–₪85 / שעה", junior: "₪18,000–₪24,000 / חודש" },
    "Backend": { student: "₪70–₪95 / שעה", junior: "₪22,000–₪27,000 / חודש (GotFriends 2027)" },
    "Fullstack": { student: "₪65–₪95 / שעה", junior: "₪20,000–₪26,000 / חודש (GotFriends 2027)" },
    "Automation & Scripting / RPA": { student: "₪55–₪80 / שעה", junior: "₪15,000–₪21,000 / חודש" },
    "Defense / Gov Tech": { student: "₪55–₪80 / שעה", junior: "₪16,000–₪23,000 / חודש" },
    "Product / Tech Ops": { student: "₪55–₪75 / שעה", junior: "₪14,000–₪20,000 / חודש" },
    "Software Student / General SWE": { student: "₪65–₪95 / שעה", junior: "₪20,000–₪26,000 / חודש (GotFriends 2027)" },
    "Hardware, Electrical & Chips": { student: "₪70–₪100 / שעה", junior: "₪20,000–₪28,000 / חודש" },
    "Biomedical & MedTech Engineering": { student: "₪55–₪80 / שעה", junior: "₪15,000–₪22,000 / חודש" },
    "Mechanical, Industrial & Optics Engineering": { student: "₪55–₪80 / שעה", junior: "₪15,000–₪22,000 / חודש" }
  };

  function getSalaryBenchmark(domain, level) {
    const entry = SALARY_BENCHMARKS_IL_2026[domain] || SALARY_BENCHMARKS_IL_2026["Software Student / General SWE"];
    const isStudent = /student|סטודנט|intern/i.test(String(level || ""));
    return { primary: isStudent ? entry.student : entry.junior, student: entry.student, junior: entry.junior, isStudent };
  }

  // ===== v14.3 Standard Israeli Hi-Tech Job-Board Taxonomy (7 Standard Categories -> Sub-Categories) =====
  const JOB_TAXONOMY = [
    {
      id: "dev", emoji: "💻", labelHe: "פיתוח תוכנה", labelEn: "Software Development",
      subs: [
        { id: "fullstack", labelHe: "Fullstack", labelEn: "Fullstack", kw: ["fullstack", "full-stack", "full stack", "פולסטאק", "פיתוח ווב", "web developer"], domains: ["fullstack"] },
        { id: "backend", labelHe: "Backend / צד שרת", labelEn: "Backend", kw: ["backend", "back-end", "server side", "node.js", "nestjs", "fastapi", "django", "spring boot", "c#", ".net", "golang", "microservices", "בקאנד", "צד שרת"], domains: ["backend"] },
        { id: "frontend", labelHe: "Frontend / React", labelEn: "Frontend", kw: ["frontend", "front-end", "react", "angular", "vue", "next.js", "tailwind", "ui developer", "פרונטאנד", "צד לקוח"], domains: ["frontend"] },
        { id: "embedded", labelHe: "Embedded / C / C++", labelEn: "Embedded / RTOS", kw: ["embedded", "firmware", "rtos", "bare metal", "low level", "low-level", "linux kernel", "device driver", "c++", "stm32", "esp32", "אמבדד", "תכנות מערכות", "זמן אמת"], domains: ["embedded / c / c++ / low-level"] },
        { id: "mobile", labelHe: "מובייל (iOS / Android)", labelEn: "Mobile", kw: ["android", "ios", "swift", "swiftui", "kotlin", "flutter", "react native", "mobile developer", "מובייל", "אנדרואיד"], domains: ["mobile (android/ios)"] },
        { id: "general_swe", labelHe: "סטודנט / ג'וניור תוכנה", labelEn: "Student / Junior SWE", kw: ["software engineer", "software developer", "swe", "computer science", "סטודנט תוכנה", "סטודנט למדעי המחשב", "מפתח תוכנה", "מהנדס תוכנה"], domains: ["software student / general swe"] }
      ]
    },
    {
      id: "cyber", emoji: "🛡️", labelHe: "סייבר ואבטחת מידע", labelEn: "Cyber & InfoSec",
      subs: [
        { id: "soc", labelHe: "SOC / Blue Team", labelEn: "SOC / Blue Team", kw: ["soc", "blue team", "siem", "soar", "edr", "xdr", "mdr", "splunk", "sentinel", "qradar", "chronicle", "cortex", "incident response", "alert triage", "אנליסט סייבר", "מרכז בקרה", "הגנת סייבר", "תגובה לאירועים"], domains: ["cyber soc / blue team"] },
        { id: "pentest", labelHe: "Pentest / AppSec", labelEn: "Pentest & AppSec", kw: ["pentest", "penetration test", "pentester", "red team", "offensive", "appsec", "application security", "owasp", "burp", "bug bounty", "devsecops", "בדיקות חדירה", "סייבר התקפי", "אבטחת אפליקציות"], domains: ["pentest & appsec"] },
        { id: "research", labelHe: "מחקר אבטחה ומלוור", labelEn: "Security Research", kw: ["security research", "security researcher", "malware", "reverse engineering", "ghidra", "ida pro", "exploit", "vulnerability research", "binary analysis", "חוקר אבטחה", "ניתוח נוזקות", "הנדסה לאחור"], domains: ["security research / malware"] },
        { id: "grc", labelHe: "GRC / IAM / ציות", labelEn: "GRC & IAM", kw: ["grc", "iam", "identity", "access management", "okta", "entra", "cyberark", "iso 27001", "soc 2", "gdpr", "compliance", "risk assessment", "governance", "dlp", "ניהול זהויות", "רגולציה", "ציות", "בקרת אבטחה"], domains: ["grc & iam"] },
        { id: "cloud_sec", labelHe: "אבטחת ענן (CloudSec)", labelEn: "Cloud Security", kw: ["cloud security", "cloudsec", "cnapp", "cspm", "devsecops", "wiz", "upwind", "orca", "aqua", "kubernetes security", "aws security", "אבטחת ענן"], domains: [] },
        { id: "threat_intel", labelHe: "Threat Intel / רשתות", labelEn: "Threat Intel & NetSec", kw: ["threat intel", "threat intelligence", "threat hunting", "dfir", "forensics", "osint", "mitre att&ck", "firewall", "check point", "fortinet", "palo alto", "waf", "ot security", "מודיעין איומים", "אבטחת רשתות"], domains: [] }
      ]
    },
    {
      id: "qa", emoji: "🧪", labelHe: "בדיקות ואוטומציה (QA)", labelEn: "QA & Automation",
      subs: [
        { id: "qa_auto", labelHe: "QA אוטומציה / SDET", labelEn: "QA Automation & SDET", kw: ["qa automation", "automation engineer", "sdet", "playwright", "selenium", "cypress", "appium", "pytest", "rest assured", "בדיקות אוטומטיות", "מהנדס אוטומציה"], domains: ["qa automation & sdet"] },
        { id: "qa_manual", labelHe: "QA ידני (Web / Mobile)", labelEn: "Manual QA", kw: ["manual qa", "manual testing", "quality assurance", "test plan", "stp", "std", "jira", "exploratory", "בודק תוכנה", "בדיקות ידניות", "בדיקות תוכנה"], domains: ["qa manual"] },
        { id: "rpa", labelHe: "RPA ואוטומציה עסקית", labelEn: "RPA & Scripting", kw: ["rpa", "uipath", "power automate", "n8n", "zapier", "make", "scripting", "workflow automation", "אוטומציה ארגונית"], domains: ["automation & scripting / rpa"] }
      ]
    },
    {
      id: "it", emoji: "☁️", labelHe: "DevOps, ענן ו-IT", labelEn: "DevOps, Cloud & IT",
      subs: [
        { id: "devops", labelHe: "DevOps / SRE / Cloud", labelEn: "DevOps & Cloud", kw: ["devops", "sre", "site reliability", "kubernetes", "k8s", "terraform", "docker", "aws", "azure", "gcp", "ci/cd", "argocd", "helm", "תשתיות ענן", "דבאופס"], domains: ["devops & cloud"] },
        { id: "helpdesk", labelHe: "Helpdesk / תמיכה טכנית", labelEn: "Helpdesk / IT Support", kw: ["helpdesk", "help desk", "it support", "service desk", "desktop support", "tier 1", "tier 2", "technical support", "active directory", "m365", "intune", "תמיכה טכנית", "הלפדסק", "טכנאי מחשבים"], domains: ["it & helpdesk / noc"] },
        { id: "noc", labelHe: "NOC / מוקד ניטור 24/7", labelEn: "NOC & Monitoring", kw: ["noc", "monitoring", "grafana", "kibana", "datadog", "24/7", "מוקד ניטור", "בקר רשת", "טכנאי noc", "ניטור ענן"], domains: [] },
        { id: "sysadmin", labelHe: "SysAdmin / רשתות", labelEn: "SysAdmin & Networking", kw: ["sysadmin", "system administrator", "system engineer", "network engineer", "vmware", "linux admin", "windows server", "cisco", "ccna", "bgp", "vlan", "סיסטם", "מנהל רשתות", "תשתיות מחשוב"], domains: ["system admin & networking"] }
      ]
    },
    {
      id: "data", emoji: "📊", labelHe: "דאטה, BI ו-AI", labelEn: "Data, BI & AI",
      subs: [
        { id: "data_bi", labelHe: "Data Analyst / BI / SQL", labelEn: "Data Analyst & BI", kw: ["data analyst", "bi developer", "business intelligence", "power bi", "tableau", "looker", "sql", "analytics", "דאטה אנליסט", "בינה עסקית", "אנליסט נתונים"], domains: ["data & bi"] },
        { id: "data_eng", labelHe: "Data Engineer / ETL", labelEn: "Data Engineering", kw: ["data engineer", "etl", "elt", "airflow", "dbt", "spark", "snowflake", "bigquery", "data pipeline", "data warehouse", "מהנדס נתונים"], domains: [] },
        { id: "algo_ai", labelHe: "AI / ML / אלגוריתמים", labelEn: "AI / ML & Algorithms", kw: ["machine learning", "deep learning", "ai engineer", "ml engineer", "llm", "genai", "nlp", "computer vision", "pytorch", "tensorflow", "algorithm", "rag", "בינה מלאכותית", "למידת מכונה", "אלגוריתמים"], domains: ["algorithms & ai/ml"] }
      ]
    },
    {
      id: "hardware", emoji: "⚙️", labelHe: "הנדסה, חומרה וחשמל", labelEn: "Engineering, Hardware & Chips",
      subs: [
        { id: "hw_elec", labelHe: "הנדסת חשמל, אלקטרוניקה ו-PCB", labelEn: "Electrical, Electronics & PCB", kw: ["electrical engineer", "electrical design", "hardware engineer", "hardware integration", "electronics", "analog", "rf engineer", "pcb", "board design", "si/pi", "packaging engineer", "dsp", "הנדסת חשמל", "מהנדס חשמל", "מהנדס חומרה", "אלקטרוניקה", "הנדסאי אלקטרוניקה", "טכנאי אלקטרוניקה"], domains: ["hardware, electrical & chips"] },
        { id: "vlsi_fpga", labelHe: "VLSI / FPGA / ASIC ושבבים", labelEn: "VLSI / FPGA / ASIC", kw: ["vlsi", "fpga", "asic", "verilog", "systemverilog", "uvm", "rtl", "silicon", "chip design", "pre-silicon", "post-silicon", "שבבים", "תכן שבבים"], domains: [] },
        { id: "hw_val", labelHe: "אימות, בדיקות ומעבדת חומרה", labelEn: "HW Verification & Lab", kw: ["verification engineer", "validation", "board bringup", "oscilloscope", "lab engineer", "lab operator", "hw test", "system test", "switch system validation", "product verification", "v&i student", "v&v student", "אימות חומרה", "בדיקות חומרה", "מעבדת אלקטרוניקה", "מעבדת טסט"], domains: [] },
        { id: "biomed", labelHe: "הנדסה רפואית וביו-רפואה", labelEn: "Biomedical & MedTech", kw: ["biomedical", "bio-medical", "medical device", "clinical engineer", "clinical data", "clinical operations", "medical imaging", "biotech", "bioinformatics", "regulatory affairs", "הנדסה רפואית", "ביורפואה", "ביו-רפואה", "מכשור רפואי", "הדמיה רפואית", "ניסויים קליניים"], domains: ["biomedical & medtech engineering"] },
        { id: "mech_opt", labelHe: "מכונות, רובוטיקה ואופטיקה", labelEn: "Mechanical, Robotics & Optics", kw: ["mechanical engineer", "mechatronics", "robotics", "electro-optics", "optical engineer", "photonics", "aerospace", "avionics", "calibration", "הנדסת מכונות", "מכטרוניקה", "רובוטיקה", "אופטיקה", "אלקטרואופטיקה", "כיולים ומדידות", "מערכות מוטסות"], domains: ["mechanical, industrial & optics engineering"] },
        { id: "ind_eng", labelHe: "הנדסת תעשייה וניהול ומערכות", labelEn: "Industrial & Systems Eng.", kw: ["industrial engineer", "manufacturing engineer", "production integration", "process engineer", "supply chain engineer", "הנדסת תעשייה וניהול", "תעשייה וניהול", "אינטגרציה לייצור", "ארכיטקטורת מערכת"], domains: [] }
      ]
    },
    {
      id: "product", emoji: "🧭", labelHe: "מוצר, מערכות מידע וטכנולוגיה", labelEn: "Product, InfoSys & Tech Ops",
      subs: [
        { id: "is_erp", labelHe: "מערכות מידע / CRM / ERP", labelEn: "InfoSys / SAP / Salesforce", kw: ["salesforce", "sap", "priority", "erp", "crm", "implementer", "servicenow", "מערכות מידע", "מיישם", "סיילספורס", "פריוריטי"], domains: [] },
        { id: "product", labelHe: "ניהול מוצר / APM / PMO", labelEn: "Product & PMO", kw: ["product manager", "apm", "pmo", "project manager", "tech ops", "technical operations", "ניהול מוצר", "אופריישן"], domains: ["product / tech ops"] },
        { id: "solutions", labelHe: "Solutions / Pre-Sale / הטמעה", labelEn: "Solutions & Implementation", kw: ["solutions engineer", "solution engineer", "pre-sale", "presale", "sales engineer", "customer engineer", "technical account", "implementation", "הטמעה", "פריסייל"], domains: [] },
        { id: "defense", labelHe: "ביטחון ומגזר ציבורי", labelEn: "Defense & Gov Tech", kw: ["defense", "rafael", "elbit", "iai", "government", "public sector", "security clearance", "רפאל", "אלביט", "תעשייה אווירית", "מערך הדיגיטל", "ביטחון", "מגזר ציבורי"], domains: ["defense / gov tech"] }
      ]
    }
  ];

  function getSimilarJobs(targetJob, allJobs, limit = 6) {
    if (!targetJob || !Array.isArray(allJobs) || !allJobs.length) return [];
    const targetTax = targetJob._tax || classifyJobTaxonomy(targetJob);
    const targetSkills = new Set(splitSkillList(targetJob.required_skills).map((s) => s.toLowerCase()));
    const targetDomain = String(targetJob.domain || "").toLowerCase();
    const targetLoc = String(targetJob.location || "").toLowerCase();
    const targetWork = String(targetJob.work_mode || "").toLowerCase();
    const scored = [];
    for (const j of allJobs) {
      if (!j || j.id === targetJob.id || j.hidden) continue;
      let sc = 0;
      const jTax = j._tax || classifyJobTaxonomy(j);
      if (jTax.subId === targetTax.subId) sc += 45;
      else if (jTax.allSubIds.some((s) => targetTax.allSubIds.includes(s))) sc += 32;
      else if (jTax.parentId === targetTax.parentId) sc += 22;
      if (targetDomain && String(j.domain || "").toLowerCase() === targetDomain) sc += 15;
      if (targetSkills.size) {
        let skHits = 0;
        for (const sk of splitSkillList(j.required_skills)) {
          if (targetSkills.has(sk.toLowerCase())) skHits++;
        }
        sc += Math.min(32, skHits * 8);
      }
      if (targetLoc && String(j.location || "").toLowerCase() === targetLoc) sc += 8;
      if (targetWork && String(j.work_mode || "").toLowerCase() === targetWork) sc += 5;
      if (sc > 0) scored.push({ job: j, simScore: sc });
    }
    scored.sort((a, b) => b.simScore - a.simScore || String(b.job.first_seen_at || b.job.updated_at || "").localeCompare(String(a.job.first_seen_at || a.job.updated_at || "")));
    return scored.slice(0, limit).map((x) => x.job);
  }

  const NON_CS_DOMAINS_SET = new Set([
    "hardware, electrical & chips",
    "biomedical & medtech engineering",
    "mechanical, industrial & optics engineering",
  ]);
  const EXPLICIT_CS_SW_TITLE_RE = /\b(software\s+(?:engineering|engineer|developer|dev|student|intern|qa|test)|backend|back[- ]?end|frontend|front[- ]?end|full[- ]?stack|android|ios\b|mobile\s+dev|devops|sre\b|cloud\s+engineer|linux\s+kernel|embedded\s+(?:software|sw)|firmware\s+(?:engineer|developer)|cyber|soc\s+analyst|appsec|pentest|python\s+dev|java\s+dev|c#\s+(?:software\s+)?dev|golang|react\s+dev|node\.?js|data\s+scientist|machine\s+learning|ml\s+engineer|ai\s+(?:engineer|developer))\b|מפתח(?:ת|\/ת)?\s*(?:תוכנה|אוטומציה|bi|פולסטאק|בקאנד|פרונטאנד|android|ios|web|ai|מובייל|dynamics|crm)|מהנדס(?:ת|\/ת)?\s*(?:תוכנה|פיתוח\s+android|פיתוח\s+ios|פיתוח\s+תוכנה|qa\b|בדיקות\s+תוכנה)|סטודנט(?:ית|\/ית)?\s*(?:למדמ["״]?ח|למדעי\s+המחשב|לתוכנה|לפיתוח\s+תוכנה)|מתכנת/i;
  const NON_CS_TITLE_SIGNAL_RE = /\b(biomedical|bio[- ]?medical|medical\s+device|clinical\s+(?:engineer|data|operations|specialist)|medical\s+imaging|electrical\s+(?:engineer|design|student|intern)|electronics?\s+(?:engineer|technician|student)|analog\s+(?:chip|design)|rf\s+(?:engineer|design)|pcb\s+(?:design|layout|engineer)|board\s+design|si\/pi|packaging\s+engineer|vlsi|asic|fpga|rtl\s+design|chip\s+design|silicon\s+(?:engineer|validation|verification)|hardware\s+(?:engineer|engineering|integration|validation|verification|test|student|intern)|hw\s+(?:engineer|validation|verification|test)|switch\s+system\s+validation|product\s+verification|v&i\s+student|v&v\s+student|industrial\s+engineer|mechanical\s+engineer|mechatronics|electro[- ]?optics|optical\s+engineer|avionics\s+systems|calibration|manufacturing\s+engineer|production\s+engineer)\b|הנדסה\s+רפואית|ביו[- ]?רפוא|ביורפוא|מכשור\s+רפואי|הדמיה\s+רפואית|הנדסת\s+חשמל|מהנדס(?:ת|\/ת)?\s+חשמל|הנדסאי[./]?ת?\s*(?:חשמל|אלקטרוניקה|אינטגרציה\s+לייצור)|טכנאי[./]?ת?\s*(?:אלקטרוניקה|חומרה)|סטודנט(?:ית|\/ית)?\s*(?:להנדסת\s+)?(?:חשמל|אלקטרוניקה|חומרה)|מעבדת\s*(?:טסט|אלקטרוניקה|חומרה)|אופרטור(?:ית|\/ית)?\s*למעבדת|בדיקות\s+חומרה|אימות\s+חומרה|הנדסת\s+תעשייה\s+וניהול|תעשייה\s+וניהול|הנדסת\s+מכונות|מכטרוניקה|אלקטרואופטיקה|כיולים\s+ומדידות|מערכות\s+מוטסות|אינטגרציה\s+לייצור/i;

  function isNonCsEngineeringJob(job) {
    const domLow = String(job?.domain || "").trim().toLowerCase();
    if (NON_CS_DOMAINS_SET.has(domLow)) return true;
    const title = String(job?.title || "").trim();
    if (!title || EXPLICIT_CS_SW_TITLE_RE.test(title)) return false;
    return NON_CS_TITLE_SIGNAL_RE.test(title);
  }

  function classifyJobTaxonomy(job) {
    const domLow = String(job?.domain || "").trim().toLowerCase();
    const titleLow = String(job?.title || "").toLowerCase();
    const skillsLow = String(job?.required_skills || "").toLowerCase();
    const bodyLow = `${titleLow} ${domLow} ${skillsLow} ${String(job?.summary_he || "").toLowerCase()} ${String(job?.role_overview || "").toLowerCase()} ${String(job?.company || "").toLowerCase()}`;
    const isNonCsEng = isNonCsEngineeringJob(job);
    const matchedParents = new Set();
    const matchedSubs = new Set();
    let best = null;
    let bestScore = -1;

    for (const parent of JOB_TAXONOMY) {
      // HARD ISOLATION GUARD (v16.4): Non-CS Engineering roles (Electrical, Biomedical, Mechanical, Industrial, HW)
      // MUST NEVER leak into Software Development ("dev")!
      if (isNonCsEng && parent.id === "dev") continue;
      for (const sub of parent.subs) {
        let sc = 0;
        if (domLow && sub.domains.includes(domLow)) sc += 35;
        let kwHits = 0;
        for (const k of sub.kw) {
          if (containsToken(titleLow, k)) { sc += 14; kwHits++; }
          else if (containsToken(skillsLow, k)) { sc += 7; kwHits++; }
          else if (containsToken(bodyLow, k)) { sc += 4; kwHits++; }
        }
        if (sc >= 14 || (sub.domains.includes(domLow) && sc >= 35)) {
          matchedParents.add(parent.id);
          matchedSubs.add(sub.id);
        }
        if (sc > bestScore) {
          bestScore = sc;
          best = { parentId: parent.id, parentEmoji: parent.emoji, parentLabelHe: parent.labelHe, parentLabelEn: parent.labelEn, subId: sub.id, subLabelHe: sub.labelHe, subLabelEn: sub.labelEn };
        }
      }
    }
    if (isNonCsEng && (!best || best.parentId !== "hardware")) {
      // Force primary parent to "hardware" (Engineering, Hardware & Chips) with best matching engineering sub-category
      const hwParent = JOB_TAXONOMY.find((p) => p.id === "hardware");
      if (hwParent) {
        let hwBest = null, hwScore = -1;
        for (const sub of hwParent.subs) {
          let sc = (domLow && sub.domains.includes(domLow)) ? 40 : 0;
          for (const k of sub.kw) {
            if (containsToken(titleLow, k)) sc += 16;
            else if (containsToken(bodyLow, k)) sc += 5;
          }
          if (sc > hwScore) {
            hwScore = sc;
            hwBest = { parentId: hwParent.id, parentEmoji: hwParent.emoji, parentLabelHe: hwParent.labelHe, parentLabelEn: hwParent.labelEn, subId: sub.id, subLabelHe: sub.labelHe, subLabelEn: sub.labelEn };
          }
        }
        if (hwBest) best = hwBest;
      }
    }
    if (!best || bestScore <= 0) {
      best = isNonCsEng
        ? { parentId: "hardware", parentEmoji: "⚙️", parentLabelHe: "הנדסה, חומרה וחשמל", parentLabelEn: "Engineering, Hardware & Chips", subId: "hw_elec", subLabelHe: "הנדסת חשמל, אלקטרוניקה ו-PCB", subLabelEn: "Electrical, Electronics & PCB" }
        : { parentId: "dev", parentEmoji: "💻", parentLabelHe: "פיתוח תוכנה", parentLabelEn: "Software Development", subId: "general_swe", subLabelHe: "סטודנט / ג'וניור תוכנה", subLabelEn: "Student / Junior SWE" };
    }
    if (isNonCsEng) {
      matchedParents.delete("dev");
      for (const devSubId of ["fullstack", "backend", "frontend", "embedded", "mobile", "general_swe"]) {
        matchedSubs.delete(devSubId);
      }
    }
    matchedParents.add(best.parentId);
    matchedSubs.add(best.subId);
    return { ...best, isNonCsEngineering: isNonCsEng, allParentIds: Array.from(matchedParents), allSubIds: Array.from(matchedSubs) };
  }

  global.JOB_TAXONOMY = JOB_TAXONOMY;
  global.classifyJobTaxonomy = classifyJobTaxonomy;
  global.isNonCsEngineeringJob = isNonCsEngineeringJob;
  global.getSimilarJobs = getSimilarJobs;

  global.JobRadarEngine = {
    TRACKS, JOB_TAXONOMY, classifyJobTaxonomy, isNonCsEngineeringJob, getSimilarJobs, SYNONYM_GROUPS, CRM_STAGES,
    containsToken, matchesWithSynonyms, parseYearsExperience, daysSince, isDirectAtsUrl,
    analyzeJobQuality, matchesHideRules, computeJobDismissFingerprint, parseJobDismissFingerprint, matchesJobFingerprint, scoreJob, generateOutreach, computeFunnelAnalytics, IL_CITY_COORDS, resolveCityCoords, computeDistanceKm, detectJobScope, getSalaryBenchmark,
    PROMPT_SINGLE_CV, PROMPT_MULTI_CV,
  };
})(typeof window !== "undefined" ? window : globalThis);


// ===== v9.8 3-LAYER PRECISION DEDUPLICATION ENGINE (ZERO DUPLICATES, ZERO FALSE DROPS) =====
function normalizeAtsUrl(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","gclid","fbclid","gbraid","coref","t","ref"].forEach(k => u.searchParams.delete(k));
    return (u.origin + u.pathname).replace(/\/+$/, "").toLowerCase();
  } catch { return String(url).trim().toLowerCase(); }
}

function extractAtsUid(url) {
  const s = String(url || "");
  let m = s.match(/comeet\.com\/jobs\/([^/]+)\/[^/]+\/[^/]+\/([A-Za-z0-9.]+)/i);
  if (m) return `comeet:${m[1].toLowerCase()}:${m[2].toUpperCase()}`;
  m = s.match(/greenhouse\.io\/([^/]+)\/jobs\/(\d+)/i);
  if (m) return `gh:${m[1].toLowerCase()}:${m[2]}`;
  m = s.match(/jobs\.lever\.co\/([^/]+)\/([a-f0-9-]{8,})/i);
  if (m) return `lever:${m[1].toLowerCase()}:${m[2].toLowerCase()}`;
  m = s.match(/jobs\.ashbyhq\.com\/([^/]+)\/([a-f0-9-]{8,})/i);
  if (m) return `ashby:${m[1].toLowerCase()}:${m[2].toLowerCase()}`;
  return "";
}

function tokenJaccard(a, b) {
  const ta = new Set(String(a || "").toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, " ").split(/\s+/).filter(w => w.length > 1));
  const tb = new Set(String(b || "").toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, " ").split(/\s+/).filter(w => w.length > 1));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  ta.forEach(x => { if (tb.has(x)) inter++; });
  return inter / (ta.size + tb.size - inter);
}

function smartDeduplicateJobs(rawJobs) {
  const merged = [];
  const byAtsUid = new Map();
  const byUrl = new Map();

  const isConfidential = (c) => /חסוי|חברה מובילה|confidential|stealth|ארגון/i.test(String(c || ""));
  const normComp = (c) => String(c || "").toLowerCase().replace(/\(.*?\)|ltd|inc|israel|בע"מ/g, "").replace(/[^a-z0-9\u0590-\u05ff]+/g, "").trim();
  const normCity = (loc) => String(loc || "").toLowerCase().split(/[,(-]/)[0].trim();
  const isDirect = (j) => /direct|comeet|greenhouse|lever|ashby|workday/i.test((j.sources || []).join(" ") + " " + (j.source_type || ""));

  for (const job of (rawJobs || [])) {
    if (!job || !job.title) continue;
    const jobUrl = job.url || job.apply_url || "";
    const atsUid = extractAtsUid(jobUrl);
    const canonUrl = normalizeAtsUrl(jobUrl);
    let target = (atsUid && byAtsUid.get(atsUid)) || (canonUrl && byUrl.get(canonUrl)) || null;

    // Layer 2: Composite Guard (never falsely drop different level, city, team, or confidential jobs!)
    if (!target) {
      const cKey = normComp(job.company);
      const cityKey = normCity(job.location);
      const lvlKey = String(job.level || "").toLowerCase();
      for (const ex of merged) {
        if (isConfidential(job.company) || isConfidential(ex.company)) {
          if (tokenJaccard(job.summary_he, ex.summary_he) >= 0.92 && tokenJaccard(job.title, ex.title) >= 0.90) {
            target = ex; break;
          }
          continue;
        }
        if (cKey && cKey === normComp(ex.company)) {
          const tSim = tokenJaccard(job.title, ex.title);
          const sameCity = !cityKey || !normCity(ex.location) || cityKey === normCity(ex.location);
          const sameLevel = !lvlKey || !String(ex.level || "").toLowerCase() || lvlKey === String(ex.level || "").toLowerCase();
          if (tSim >= 0.88 && sameCity && sameLevel) {
            target = ex; break;
          } else if (tSim >= 0.65 && sameCity) {
            // Layer 3: Borderline — NEVER drop! Keep both and tag for visual awareness
            ex._similarInCompany = (ex._similarInCompany || 0) + 1;
            job._similarInCompany = (job._similarInCompany || 0) + 1;
          }
        }
      }
    }

    if (target) {
      const combinedSrc = Array.from(new Set([...(target.sources || []), ...(job.sources || [])]));
      target.sources = combinedSrc;
      if (job.source_urls && typeof job.source_urls === "object") {
        target.source_urls = { ...(target.source_urls || {}), ...job.source_urls };
      }
      const hasHe = (s) => /[\u0590-\u05ff]/.test(String(s || ""));
      if (!hasHe(target.summary_he) && hasHe(job.summary_he)) target.summary_he = job.summary_he;
      if (!hasHe(target.role_overview) && hasHe(job.role_overview)) target.role_overview = job.role_overview;
      if (!hasHe(target.requirements_must) && hasHe(job.requirements_must)) target.requirements_must = job.requirements_must;
      const tTier = Number(target.access_tier || 9);
      const jTier = Number(job.access_tier || 9);
      if (jTier < tTier || (!isDirect(target) && isDirect(job))) {
        if (job.url) target.url = job.url;
        if (job.apply_url) target.apply_url = job.apply_url;
        if (job.primary_source) target.primary_source = job.primary_source;
        target.access_tier = Math.min(tTier, jTier);
        target.source_type = "Direct ATS";
      }
    } else {
      const copy = { ...job };
      merged.push(copy);
      if (atsUid) byAtsUid.set(atsUid, copy);
      if (canonUrl) byUrl.set(canonUrl, copy);
    }
  }
  return merged;
}

const V98_ISRAEL_COORDS = {
  "תל אביב": [32.0853, 34.7818], "ירושלים": [31.7683, 35.2137], "חיפה": [32.7940, 34.9896],
  "באר שבע": [31.2530, 34.7915], "ראשון לציון": [31.9730, 34.7925], "פתח תקווה": [32.0840, 34.8878],
  "רמת גן": [32.0684, 34.8248], "הרצליה": [32.1624, 34.8447], "רעננה": [32.1848, 34.8713],
  "כפר סבא": [32.1750, 34.9069], "הוד השרון": [32.1500, 34.8880], "נתניה": [32.3215, 34.8532],
  "רחובות": [31.8928, 34.8113], "מודיעין": [31.8969, 35.0104], "לוד": [31.9510, 34.8881],
  "חולון": [32.0158, 34.7874], "אשדוד": [31.8044, 34.6553], "אילת": [29.5577, 34.9519]
};
function findNearestIsraelCity(lat, lon) {
  const list = (typeof window !== "undefined" && window.JobRadarEngine && Array.isArray(window.JobRadarEngine.IL_CITY_COORDS))
    ? window.JobRadarEngine.IL_CITY_COORDS
    : [];
  const toRad = (d) => (d * Math.PI) / 180;
  const hav = (la1, lo1, la2, lo2) => {
    const a = Math.sin(toRad(la2 - la1) / 2) ** 2 + Math.cos(toRad(la1)) * Math.cos(toRad(la2)) * Math.sin(toRad(lo2 - lo1) / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  let best = "תל אביב", bestD = 1e9;
  for (const c of list) {
    const d = hav(lat, lon, c.lat, c.lon);
    if (d < bestD) { bestD = d; best = c.label; }
  }
  return best;
}
if (typeof window !== "undefined") {
  window.smartDeduplicateJobs = smartDeduplicateJobs;
  window.findNearestIsraelCity = findNearestIsraelCity;
}
