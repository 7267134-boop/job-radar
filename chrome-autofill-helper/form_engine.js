// Job Radar Copilot Pro v10.0 — Universal Form Control Engine & 6-Layer Anti-Bot Core
(() => {
  if (typeof globalThis.JR_ENGINE_V10 !== "undefined") return;
  const SHARED = globalThis.JR_SHARED_V10;

  const HONEYPOT_NAME_RE = /(honey|honeypot|hp_|_hp\b|bot_?trap|spam_?check|fax_number|confirm_email_hidden|leave_blank|do_not_fill|middle_name_hp)/i;
  const SENSITIVE_FIELD_RE = /(password|passwd|passcode|otp|pin|credit.?card|card.?number|cvv|cvc|ssn|tz|teudat|תעודת זהות|סיסמה)/i;
  const NON_APP_FIELD_RE = /(\bsearch\b|searchbox|site.?search|job.?search|keyword.?search|job.?alert|alert.?email|notify.?me|get.?job.?alerts|התראות משרות|חיפוש|סנן|סינון|newsletter|subscribe|הרשמה לניוזלטר|דיוור|promo.?code|coupon)/i;
  const PLACEHOLDER_RE = /^(?:select|choose|please select|--|—|בחר|בחרי|בחר\/י|נא לבחור|\.\.\.)\s*$/i;

  // Recursively query inside open Shadow DOMs as well as normal DOM (handles modern Comeet / Workday / Web Components)
  function queryAllDeep(selector, root = document) {
    const out = [];
    const seen = new Set();
    const walk = (node) => {
      if (!node || typeof node.querySelectorAll !== "function") return;
      try {
        for (const el of node.querySelectorAll(selector)) {
          if (!seen.has(el)) { seen.add(el); out.push(el); }
        }
      } catch {}
      try {
        for (const el of node.querySelectorAll("*")) {
          if (el.shadowRoot) walk(el.shadowRoot);
        }
      } catch {}
    };
    walk(root);
    return out;
  }

  function escapeRegExp(s) {
    return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function isNonApplicationField(el) {
    if (!el) return true;
    const t = (el.type || "").toLowerCase();
    if (t === "search" || el.getAttribute("role") === "searchbox") return true;
    // Skip hidden duplicate widget fields (e.g. Workable aria-hidden="true" city/postcode/country) & FAQ accordion toggles (Jobify360)!
    if (t !== "file" && (el.getAttribute("aria-hidden") === "true" || el.closest('[aria-hidden="true"]'))) return true;
    if (t === "checkbox" && (el.classList?.contains("toggle-accordion") || el.closest('.accordion-item, [data-accordion]'))) return true;
    if (el.closest('header, nav, footer, [role="search"], [role="navigation"], [data-jr-hud="1"]')) return true;
    const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("aria-label") || ""} ${getAssociatedLabel(el)}`;
    if (t !== "checkbox" && NON_APP_FIELD_RE.test(hint)) return true;
    return false;
  }

  function detectAts(hostname) {
    const h = String(hostname || window.location.hostname || "").toLowerCase();
    const map = [
      [/comeet\.(com|co)$/, "comeet", "Comeet Direct ATS"],
      [/greenhouse\.io$/, "greenhouse", "Greenhouse ATS"],
      [/lever\.co$/, "lever", "Lever ATS"],
      [/ashbyhq\.com$/, "ashby", "Ashby ATS"],
      [/myworkday(jobs|site)\.com$/, "workday", "Workday ATS"],
      [/smartrecruiters\.com$/, "smartrecruiters", "SmartRecruiters ATS"],
      [/workable\.com$/, "workable", "Workable ATS"],
      [/rippling\.com$/, "rippling", "Rippling ATS"],
      [/bamboohr\.com$/, "bamboohr", "BambooHR ATS"],
      [/amazon\.jobs$/, "amazon", "Amazon Jobs"],
      [/drushim\.co\.il$/, "drushim", "Drushim IL"],
      [/jobmaster\.co\.il$/, "jobmaster", "JobMaster IL"],
      [/alljobs\.co\.il$/, "alljobs", "AllJobs IL"],
      [/secrettelaviv\.com$/, "secrettelaviv", "Secret Tel Aviv"],
      [/goozali\.com$/, "goozali", "Goozali IL"],
      [/gotfriends\.co\.il$/, "gotfriends", "GotFriends"],
      [/sqlink\.com$/, "sqlink", "SQLink"],
      [/sahbak\.co\.il$/, "sahbak", "Sahbak"],
      [/wellfound\.com$/, "wellfound", "Wellfound"],
      [/linkedin\.com$/, "linkedin", "LinkedIn Jobs"]
    ];
    for (const [re, id, label] of map) {
      if (re.test(h)) return { id, label };
    }
    return { id: "generic", label: "Job Portal" };
  }

  function jitter(minMs, maxMs) {
    return minMs + Math.floor(Math.random() * Math.max(1, maxMs - minMs));
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function normalizeText(s) {
    return SHARED ? SHARED.normalizeText(s) : String(s || "").trim().toLowerCase();
  }

  function tokenJaccard(a, b) {
    const sa = new Set(normalizeText(a).split(" ").filter(Boolean));
    const sb = new Set(normalizeText(b).split(" ").filter(Boolean));
    if (!sa.size || !sb.size) return 0;
    let inter = 0;
    for (const t of sa) if (sb.has(t)) inter++;
    return inter / (sa.size + sb.size - inter);
  }

  // Layer 2: Honeypot Detection Heuristics (Safe for modern custom-styled React/Comeet/Ashby checkboxes & radios!)
  function isElementVisuallyVisible(node) {
    if (!node || node.nodeType !== 1) return false;
    const cs = window.getComputedStyle(node);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.05) return false;
    const r = node.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }

  function isHoneypot(el) {
    if (!el || el.nodeType !== 1) return true;
    const type = (el.type || "").toLowerCase();
    if (type === "hidden") return true;
    // File inputs in Comeet/Greenhouse are legitimately visually hidden behind dropzones
    if (type === "file") return false;

    const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("autocomplete") || ""}`;
    if (HONEYPOT_NAME_RE.test(hint)) return true;

    // Modern UI libs (Comeet, Ashby, Workday, MUI, Tailwind) hide the native <input type="checkbox|radio">
    // with opacity:0 / sr-only inside a visible <label> or wrapper! Check label visibility before rejecting.
    if (type === "checkbox" || type === "radio") {
      if (isElementVisuallyVisible(el)) return false;
      const wrapLbl = el.closest("label");
      if (wrapLbl && isElementVisuallyVisible(wrapLbl)) return false;
      if (el.id) {
        try {
          const forLbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (forLbl && isElementVisuallyVisible(forLbl)) return false;
        } catch {}
      }
      if (el.parentElement && isElementVisuallyVisible(el.parentElement)) return false;
      return true;
    }

    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.05) {
      return true;
    }

    const rect = el.getBoundingClientRect();
    if ((cs.position === "absolute" || cs.position === "fixed") && (rect.right < 0 || rect.left > window.innerWidth + 150 || rect.bottom < -50)) {
      return true;
    }
    if (rect.width <= 2 || rect.height <= 2) {
      return true;
    }
    if (el.getAttribute("aria-hidden") === "true" && el.getAttribute("role") !== "combobox") {
      return true;
    }
    if (el.getAttribute("tabindex") === "-1" && (el.getAttribute("autocomplete") === "off" || rect.width < 10)) {
      return true;
    }
    return false;
  }

  function isSensitiveField(el) {
    const type = (el.type || "").toLowerCase();
    if (type === "password") return true;
    const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${getAssociatedLabel(el)}`;
    return SENSITIVE_FIELD_RE.test(hint);
  }

  // Layer 3: CAPTCHA / Bot-Wall Detector
  // Distinguishes BLOCKING bot-walls / visible challenge widgets from INVISIBLE background badges (like Comeet's hidden reCAPTCHA v3).
  // Copilot/Batch STILL fill forms when only an invisible badge is present; Mode 3 auto-submit stays BLOCKED on ANY detected CAPTCHA!
  function detectCaptchaWall() {
    const title = (document.title || "").toLowerCase();
    if (title.includes("just a moment") || title.includes("verify you are human") || title.includes("access denied") || title.includes("רק רגע") || title.includes("אימות אבטחה")) {
      return { detected: true, blocking: true, provider: "Bot Interstitial" };
    }
    if (document.querySelector('#challenge-form, #cf-challenge-running')) {
      return { detected: true, blocking: true, provider: "Cloudflare Turnstile" };
    }

    const isChallengeVisible = (node) => {
      if (!node || node.nodeType !== 1) return false;
      try {
        const cs = window.getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) return false;
        const r = node.getBoundingClientRect();
        return r.width >= 120 && r.height >= 80;
      } catch {
        return false;
      }
    };

    const isRecaptchaV2CheckboxVisible = (node) => {
      if (!node || node.nodeType !== 1) return false;
      const src = String(node.getAttribute("src") || "").toLowerCase();
      if (src.includes("size=invisible") || src.includes("badge=")) return false;
      try {
        const cs = window.getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) return false;
        const r = node.getBoundingClientRect();
        return (r.width >= 200 && r.height >= 68) || (src.includes("size=normal") && r.width >= 120 && r.height >= 50);
      } catch {
        return false;
      }
    };

    const checks = [
      { name: "reCAPTCHA", sel: 'iframe[src*="recaptcha/api2/bframe"], iframe[src*="recaptcha/enterprise/bframe"]', anchorSel: 'iframe[src*="recaptcha/api2/anchor"], iframe[src*="recaptcha/enterprise/anchor"]', badgeSel: '.g-recaptcha[data-sitekey], .grecaptcha-badge, recaptcha[site-key], iframe[src*="recaptcha/api2/anchor"], iframe[src*="recaptcha.net"]' },
      { name: "hCaptcha", sel: 'iframe[src*="hcaptcha.com"]', badgeSel: '.h-captcha[data-sitekey], textarea[name="h-captcha-response"]' },
      { name: "Cloudflare Turnstile", sel: 'iframe[src*="challenges.cloudflare.com"]', badgeSel: '.cf-turnstile, input[name="cf-turnstile-response"]' },
      { name: "Arkose / FunCaptcha", sel: 'iframe[src*="arkoselabs.com"], iframe[src*="funcaptcha.com"]', badgeSel: '#arkose, #funcaptcha, input[name="fc-token"]' },
      { name: "PerimeterX / Bot Check", sel: '#px-captcha iframe, div[id*="px-captcha"]', badgeSel: '#px-captcha' }
    ];
    for (const c of checks) {
      const challengeNodes = Array.from(document.querySelectorAll(c.sel));
      if (challengeNodes.some(isChallengeVisible)) {
        return { detected: true, blocking: true, provider: c.name };
      }
      if (c.anchorSel) {
        const anchorNodes = Array.from(document.querySelectorAll(c.anchorSel));
        if (anchorNodes.some(isRecaptchaV2CheckboxVisible)) {
          return { detected: true, blocking: true, provider: `${c.name} v2` };
        }
      }
      if (document.querySelector(c.badgeSel) || challengeNodes.length > 0) {
        return { detected: true, blocking: false, provider: c.name };
      }
    }
    return { detected: false, blocking: false, provider: null };
  }

  // Detect whether current page has a form, needs clicking "Apply for this job", or is a multi-job listing/redirect page
  function detectPageState() {
    const visibleInputs = queryAllDeep("input, textarea, select").filter((el) => {
      const t = (el.type || "text").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image", "search"].includes(t)) return false;
      if (isHoneypot(el) || isNonApplicationField(el)) return false;
      return true;
    });
    if (visibleInputs.length >= 2) return { state: "form", fieldCount: visibleInputs.length, applyBtn: null };

    const applyBtn = Array.from(document.querySelectorAll('a, button, [role="tab"]')).find((b) => {
      if (!isElementVisuallyVisible(b)) return false;
      const txt = normalizeText(b.innerText || b.textContent || b.getAttribute("aria-label") || "");
      return /^(apply|apply now|apply to position|apply for this job|apply for this position|apply for this role|apply for job|submit resume|start application|application|הגשה|הגש מועמדות|הגשת מועמדות|להגשת מועמדות|הגשה למשרה|הגשת קורות חיים|קובץ קורות חיים|שלח קורות חיים|שליחת קורות חיים|שלחו קורות חיים|שלחו קו)/i.test(txt);
    });
    if (applyBtn) return { state: "needs_open_apply", fieldCount: visibleInputs.length, applyBtn };

    const bodyTxt = (document.body?.innerText || "").slice(0, 3000);
    if (/(this job has expired|no longer accepting applications|position has been filled|job is closed|המשרה לא פעילה|משרה זו אינה זמינה|המשרה נסגרה|המשרה הוקפאה)/i.test(bodyTxt)) {
      return { state: "closed", fieldCount: visibleInputs.length, applyBtn: null };
    }
    if (document.querySelector("#CybotCookiebotDialog, #position-apply-wrapper:empty, [data-comeet-embed]:empty")) {
      return { state: "cookie_blocked", fieldCount: visibleInputs.length, applyBtn: null };
    }

    const jobLinks = document.querySelectorAll('a[href*="/jobs/"], a[href*="/careers/"], a[href*="/position"]').length;
    if (jobLinks >= 4) return { state: "listing", fieldCount: visibleInputs.length, applyBtn: null };

    const hasMailtoApply = Array.from(document.querySelectorAll('a[href^="mailto:"]')).some((a) => {
      const h = `${a.getAttribute("href") || ""} ${a.innerText || a.textContent || ""}`;
      return /(jobs@|careers@|hr@|rec@|cv@|talent@|apply|email|מייל|קורות חיים|שלחו קו)/i.test(h);
    });
    if (hasMailtoApply) return { state: "mailto", fieldCount: visibleInputs.length, applyBtn: null };

    return { state: "empty", fieldCount: visibleInputs.length, applyBtn: null };
  }

  // Label & Group Question Extraction
  function getAssociatedLabel(el) {
    const parts = [];
    if (el.id) {
      try {
        const explicit = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (explicit) parts.push(explicit.innerText || explicit.textContent);
      } catch {}
    }
    const wrapping = el.closest("label");
    if (wrapping) parts.push(wrapping.innerText || wrapping.textContent);
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      for (const id of labelledBy.trim().split(/\s+/)) {
        const ref = document.getElementById(id);
        if (ref) parts.push(ref.innerText || ref.textContent);
      }
    }
    const describedBy = el.getAttribute("aria-describedby");
    if (describedBy) {
      for (const id of describedBy.trim().split(/\s+/)) {
        const ref = document.getElementById(id);
        if (ref && (ref.textContent || "").length < 260) parts.push(ref.innerText || ref.textContent);
      }
    }
    if (el.getAttribute("aria-label")) parts.push(el.getAttribute("aria-label"));
    if (!parts.length) {
      const next = el.nextElementSibling;
      const prev = el.previousElementSibling;
      if (next && !["INPUT", "SELECT", "TEXTAREA"].includes(next.tagName) && (next.textContent || "").length < 260) parts.push(next.textContent);
      else if (prev && !["INPUT", "SELECT", "TEXTAREA"].includes(prev.tagName) && (prev.textContent || "").length < 260) parts.push(prev.textContent);
    }
    if (!parts.length && el.parentElement) {
      const par = el.parentElement;
      const lblInGroup = el.closest(".form-group, .input-group, .field, .question, .marketo-form__field")?.querySelector("label");
      if (lblInGroup && !lblInGroup.contains(el)) {
        const lt = (lblInGroup.innerText || lblInGroup.textContent || "").trim();
        if (lt.length >= 2 && lt.length < 180) parts.push(lt);
      }
      if (!parts.length) {
        const ownTxt = (par.innerText || par.textContent || "").trim();
        if (ownTxt.length >= 2 && ownTxt.length < 220) parts.push(ownTxt);
      }
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  function getGroupQuestionText(el) {
    const fs = el.closest("fieldset");
    if (fs) {
      const legend = fs.querySelector("legend");
      if (legend) return (legend.innerText || legend.textContent || "").trim();
    }
    const group = el.closest('[role="radiogroup"], [role="group"], [data-automation-id*="formField"], .field, .question, .form-group, .application-question, .ashby-application-form-field-entry, [class*="field-wrapper"], [class*="form-field"], [class*="consent"], [class*="agreement"]');
    if (group) {
      const heading = group.querySelector('legend, h1, h2, h3, h4, h5, .label, .question-title, [class*="label"], [class*="title"], [data-automation-id="formLabel"]');
      if (heading && !heading.contains(el)) return (heading.innerText || heading.textContent || "").trim();
      const firstP = group.querySelector("p");
      if (firstP && !firstP.contains(el) && (firstP.textContent || "").length < 260) return (firstP.innerText || firstP.textContent || "").trim();
    }
    return "";
  }

  function extractQuestionText(el) {
    const type = (el.type || "").toLowerCase();
    if (type === "radio" || type === "checkbox") {
      return normalizeText(`${getGroupQuestionText(el)} ${getAssociatedLabel(el)} ${el.name || ""}`);
    }
    const label = getAssociatedLabel(el);
    const placeholder = el.getAttribute("placeholder") || "";
    const nameAttr = (el.getAttribute("name") || el.id || "").replace(/[_\-.[\]]+/g, " ");
    return normalizeText(`${label} ${placeholder} ${nameAttr}`);
  }

  // Layer 1: Human-Jitter Native Value Setter (React / Angular / Vue safe)
  async function setNativeValueHuman(el, rawValue, fastMode = false) {
    if (!el || el.disabled || el.readOnly) return false;
    const tag = el.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") return false;
    const value = String(rawValue ?? "");
    const proto = tag === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (!desc || !desc.set) return false;

    try { el.scrollIntoView({ behavior: fastMode ? "auto" : "smooth", block: "center" }); } catch {}
    if (!fastMode) await sleep(jitter(40, 110));

    el.dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    el.focus?.({ preventScroll: true });
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    const prev = el.value;
    desc.set.call(el, value);
    if (el._valueTracker) {
      try { el._valueTracker.setValue(prev); } catch {}
    }

    el.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, composed: true, inputType: "insertText", data: value }));
    if (!fastMode) await sleep(jitter(35, 90));
    el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    el.dispatchEvent(new FocusEvent("blur", { bubbles: true, composed: true }));
    return true;
  }

  // Native <select> Fuzzy Bilingual Matcher
  function setNativeSelect(selectEl, candidates) {
    if (!selectEl || selectEl.tagName !== "SELECT" || selectEl.disabled) return { ok: false };
    const cands = (Array.isArray(candidates) ? candidates : [candidates]).map(normalizeText).filter(Boolean);
    if (!cands.length) return { ok: false };

    const options = Array.from(selectEl.options).filter(
      (opt) => !opt.disabled && !PLACEHOLDER_RE.test((opt.textContent || "").trim())
    );
    let best = { opt: null, score: 0 };
    for (const opt of options) {
      const tNorm = normalizeText(opt.textContent);
      const vNorm = normalizeText(opt.value);
      for (const c of cands) {
        let s = 0;
        if (tNorm === c || vNorm === c) s = 1.0;
        else if (tNorm.startsWith(c) || c.startsWith(tNorm) || vNorm.startsWith(c)) s = 0.88;
        else if (tNorm.includes(c) || c.includes(tNorm)) s = 0.8;
        else s = Math.max(tokenJaccard(tNorm, c), tokenJaccard(vNorm, c)) * 0.85;
        if (s > best.score) best = { opt, score: s };
      }
    }
    if (!best.opt || best.score < 0.65) return { ok: false, score: best.score };

    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
    if (setter) setter.call(selectEl, best.opt.value);
    else selectEl.value = best.opt.value;
    selectEl.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    selectEl.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    return { ok: true, value: best.opt.value, label: (best.opt.textContent || "").trim(), score: best.score };
  }

  function setCheckable(el, shouldCheck) {
    if (!el || el.disabled) return { ok: false, changed: false };
    if (el.checked === shouldCheck) return { ok: true, changed: false };
    // Prefer clicking visible label if input is custom-styled/sr-only
    const clickTarget = isElementVisuallyVisible(el)
      ? el
      : (el.closest("label") || (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null) || el);
    clickTarget.click();
    if (el.checked !== shouldCheck) {
      el.click();
    }
    if (el.checked !== shouldCheck) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
      if (setter) setter.call(el, shouldCheck);
      else el.checked = shouldCheck;
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    }
    return { ok: el.checked === shouldCheck, changed: el.checked === shouldCheck };
  }

  function resolveChoiceBoolean(entry, ep, jobCtx) {
    const rawPrimary = entry.answer?.text || entry.answer?.textHe || "";
    if (/\{\{profile\./.test(rawPrimary)) {
      const resolved = normalizeText(interpolateTemplate(rawPrimary, ep, jobCtx));
      if (!resolved) return null;
      if (/^(yes|כן|true|y)\b/.test(resolved)) return true;
      if (/^(no|לא|false|n)\b/.test(resolved)) return false;
      return null;
    }
    if (typeof entry.answer?.boolean === "boolean") return entry.answer.boolean;
    return null;
  }

  function optionMatchesAlias(optNorm, aliasNorm) {
    if (!optNorm || !aliasNorm) return false;
    if (optNorm === aliasNorm) return true;
    try {
      return new RegExp(`^${escapeRegExp(aliasNorm)}(?:\\b|[\\s,.:;\\-–—!/()]|$)`, "i").test(optNorm);
    } catch {
      return optNorm === aliasNorm;
    }
  }

  // Custom ARIA / React-Select / Workday / Comeet Combobox
  async function fillCustomCombobox(triggerEl, candidates) {
    const targetNorms = (Array.isArray(candidates) ? candidates : [candidates]).map(normalizeText).filter(Boolean);
    if (!triggerEl || !targetNorms.length) return { ok: false };
    const optionSel = '[role="option"], [data-automation-id="promptOption"], .select__option, .select2-results__option';

    triggerEl.focus?.({ preventScroll: true });
    triggerEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    triggerEl.click();

    if (triggerEl.tagName === "INPUT" && triggerEl.getAttribute("role") === "combobox") {
      await setNativeValueHuman(triggerEl, Array.isArray(candidates) ? candidates[0] : candidates, true);
    }

    let options = [];
    const start = performance.now();
    while (performance.now() - start < 900) {
      options = Array.from(document.querySelectorAll(optionSel)).filter((o) => o.offsetParent !== null && o.getAttribute("aria-disabled") !== "true");
      if (options.length) break;
      await sleep(70);
    }
    if (!options.length) {
      triggerEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return { ok: false };
    }

    let best = { opt: null, score: 0 };
    for (const opt of options) {
      const txt = normalizeText(opt.innerText || opt.textContent);
      for (const c of targetNorms) {
        let s = 0;
        if (txt === c) s = 1.0;
        else if (txt.startsWith(c) || c.startsWith(txt)) s = 0.88;
        else if (txt.includes(c) || c.includes(txt)) s = 0.8;
        else s = tokenJaccard(txt, c) * 0.85;
        if (s > best.score) best = { opt, score: s };
      }
    }
    if (!best.opt || best.score < 0.7) {
      triggerEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return { ok: false };
    }
    best.opt.scrollIntoView({ block: "nearest" });
    best.opt.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    best.opt.click();
    return { ok: true, label: (best.opt.innerText || "").trim(), score: best.score };
  }

  // 30-CV Auto-Attach via DataTransfer API
  function attachCvFile(fileInput, cvRecord) {
    if (!fileInput || fileInput.disabled || !cvRecord || !cvRecord.base64) return false;
    try {
      const b64 = cvRecord.base64.includes(",") ? cvRecord.base64.split(",")[1] : cvRecord.base64;
      const binStr = atob(b64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const file = new File([bytes], cvRecord.filename || "CV.pdf", { type: cvRecord.mime || "application/pdf", lastModified: Date.now() });
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      return fileInput.files && fileInput.files.length > 0;
    } catch {
      return false;
    }
  }

  function interpolateTemplate(raw, profile, jobCtx) {
    if (SHARED && typeof SHARED.interpolateTemplate === "function") {
      return SHARED.interpolateTemplate(raw, profile, jobCtx);
    }
    if (!raw) return "";
    let out = String(raw).replace(/\{\{profile\.([a-zA-Z0-9_]+)(?:\|\|([^}]*))?\}\}/g, (_m, key, fallback) => {
      const v = profile && profile[key];
      return v !== undefined && v !== null && String(v).trim() !== "" ? String(v).trim() : (fallback || "");
    });
    out = out
      .replaceAll("{company}", (jobCtx && jobCtx.company) || "your team")
      .replaceAll("{title}", (jobCtx && jobCtx.title) || "this role");
    return out.trim();
  }

  // Build choice aliases dynamically from the user's actual profile answer — NEVER guess Yes/No if blank!
  function resolveChoiceAliases(entry, ep, jobCtx) {
    const rawPrimary = entry.answer?.text || entry.answer?.textHe || "";
    const hasPlaceholder = /\{\{profile\./.test(rawPrimary);
    const resolved = interpolateTemplate(rawPrimary, ep, jobCtx);
    const resolvedHe = interpolateTemplate(entry.answer?.textHe || "", ep, jobCtx);

    if (hasPlaceholder) {
      if (!resolved && !resolvedHe) {
        // Profile field not configured yet — do NOT guess Yes/No blindly!
        return [];
      }
      const norm = normalizeText(`${resolved} ${resolvedHe}`);
      if (/^(yes|כן|true|y)\b/.test(norm)) return [resolved, resolvedHe, "Yes", "כן"].filter(Boolean);
      if (/^(no|לא|false|n)\b/.test(norm)) return [resolved, resolvedHe, "No", "לא"].filter(Boolean);
      return [resolved, resolvedHe, ...(entry.answer?.selectAliases || [])].filter(Boolean);
    }

    const base = (entry.answer?.selectAliases || []).map((a) => interpolateTemplate(a, ep, jobCtx)).filter(Boolean);
    if (base.length) return base;
    if (entry.answer?.boolean === true) return ["Yes", "כן"];
    if (entry.answer?.boolean === false) return ["No", "לא"];
    return [resolved, resolvedHe].filter(Boolean);
  }

  function scoreQAEntry(qNorm, controlType, entry) {
    if (!qNorm) return 0;
    for (const neg of entry.negativeRegex || []) {
      try { if (new RegExp(neg, "i").test(qNorm)) return 0; } catch {}
    }
    let score = 0;
    if (Array.isArray(entry.controlTypes) && entry.controlTypes.includes(controlType)) score += 0.1;
    for (const pat of entry.regex || []) {
      try { if (new RegExp(pat, "i").test(qNorm)) { score += 0.55; break; } } catch {}
    }
    const kws = [...(entry.keywordsHe || []), ...(entry.keywordsEn || [])];
    let hits = 0;
    for (const kw of kws) {
      const kn = normalizeText(kw);
      if (kn && qNorm.includes(kn)) hits++;
    }
    score += Math.min(0.4, hits * 0.2);
    return Math.max(0, Math.min(1, score));
  }

  function markFieldVisual(el, status) {
    el.setAttribute("data-jr-status", status);
    if (status === "filled") {
      el.style.outline = "2px solid rgba(16,185,129,0.65)";
      el.style.outlineOffset = "1px";
    } else if (status === "review") {
      el.style.outline = "2px dashed #f59e0b";
      el.style.outlineOffset = "2px";
    }
  }

  // Main Universal Smart Fill
  // Detect overall page/form language ("he" vs "en") so Israeli Hebrew sites & international English sites get exact right names/phones/answers
  function detectPageLanguage() {
    const htmlLang = String(document.documentElement?.lang || "").toLowerCase();
    const dir = String(document.documentElement?.dir || document.body?.dir || "").toLowerCase();
    const formScope = document.querySelector("form") || document.body;
    const labelText = Array.from((formScope || document).querySelectorAll("label, h1, h2, legend, [placeholder]"))
      .slice(0, 35)
      .map((n) => `${n.innerText || n.textContent || ""} ${n.getAttribute?.("placeholder") || ""}`)
      .join(" ");
    const hebCount = (labelText.match(/[\u0590-\u05FF]/g) || []).length;
    const latCount = (labelText.match(/[a-zA-Z]/g) || []).length;
    if (hebCount >= 6 && hebCount * 2 >= latCount) return "he";
    if (latCount >= 12 && hebCount < 4) return "en";
    if (htmlLang.startsWith("he") || htmlLang.startsWith("iw") || dir === "rtl") return "he";
    if (/\.(co|org|gov|ac)\.il$/i.test(window.location.hostname || "")) return "he";
    return "en";
  }

  // Smart Israeli / International Phone Formatter (handles intl-tel-input on Comeet & Greenhouse, separate country code selects, Israeli 05X, and +972)
  function parseIsraeliPhone(rawPhone) {
    const raw = String(rawPhone || "").trim();
    if (!raw) return null;
    const digits = raw.replace(/\D/g, "");
    let local9 = "";
    if (digits.startsWith("972") && digits.length >= 11 && digits.length <= 13) {
      local9 = digits.slice(3).replace(/^0+/, "");
    } else if (digits.startsWith("0") && (digits.length === 9 || digits.length === 10)) {
      local9 = digits.slice(1);
    } else if (/^[5723489]\d{7,8}$/.test(digits)) {
      local9 = digits;
    } else {
      return null; // Non-Israeli number — keep as-is
    }
    if (local9.length < 8 || local9.length > 9) return null;
    const isMobile = local9.length === 9 && local9.startsWith("5");
    const dashedNoZero = isMobile ? `${local9.slice(0, 2)}-${local9.slice(2, 5)}-${local9.slice(5)}` : `${local9.slice(0, 1)}-${local9.slice(1, 4)}-${local9.slice(4)}`;
    const dashedWithZero = isMobile ? `0${local9.slice(0, 2)}-${local9.slice(2)}` : `0${local9.slice(0, 1)}-${local9.slice(1)}`;
    return {
      raw,
      localNoZero: local9,
      localWithZero: "0" + local9,
      dashedNoZero,
      dashedWithZero,
      intlCompact: "+972" + local9,
      intlDashed: "+972-" + dashedNoZero
    };
  }

  function findSiblingCountryCodeControl(el) {
    const scope = el.closest("form, fieldset, .field, .form-group, section") || document;
    const selects = Array.from(scope.querySelectorAll("select"));
    return selects.find((s) => {
      if (s === el) return false;
      const h = `${s.name || ""} ${s.id || ""} ${s.getAttribute("aria-label") || ""} ${getAssociatedLabel(s)}`;
      return /(country.?code|dial.?code|phone.?code|calling.?code|קידומת)/i.test(h);
    }) || null;
  }

  function formatPhoneForField(rawPhone, el, pageLang, applyCountrySelect = false) {
    const parsed = parseIsraeliPhone(rawPhone);
    if (!parsed) return String(rawPhone || "").trim();
    const elType = String(el?.type || "").toLowerCase();
    const maxLen = Number(el?.maxLength || el?.getAttribute?.("maxlength") || 0);
    const ph = String(el?.placeholder || "").trim();
    const pattern = String(el?.getAttribute?.("pattern") || "");
    const digitsOnly = elType === "number" || (maxLen > 0 && maxLen <= 10) || (pattern && !pattern.includes("-") && /^\^?\[?0-9\\d\]/.test(pattern));
    const allowDash = !digitsOnly;

    // 0. HTML5 <input type="number"> (e.g. JFrog) strictly rejects '+' and '-' — return digits ONLY!
    if (elType === "number") {
      const fieldLabel = `${getAssociatedLabel(el) || ""} ${ph}`;
      const isIl = /[\u0590-\u05FF]/.test(fieldLabel) || /\.il$/i.test(window.location.hostname || "");
      return isIl ? parsed.localWithZero : `972${parsed.localNoZero}`;
    }

    // 0B. Hard maxlength="10" (e.g. IBI CF7) — 050-1234567 is 11 chars and truncates last digit!
    if (maxLen > 0 && maxLen <= 10) {
      return parsed.localWithZero;
    }

    // 0C. autocomplete="tel-national" (e.g. Oracle Recruiting Cloud / Emerson) expects national number without +972 or leading 0!
    if (String(el?.getAttribute?.("autocomplete") || "").toLowerCase() === "tel-national") {
      return allowDash ? parsed.dashedNoZero : parsed.localNoZero;
    }

    // 1. Inside intl-tel-input widget (.iti / .intl-tel-input — Comeet, Greenhouse, Ashby, Workable, Skechers)
    const itiWrap = el?.closest?.(".iti, .intl-tel-input");
    if (itiWrap) {
      const selDial = itiWrap.querySelector(".iti__selected-dial-code, .selected-dial-code, .iti__selected-country, .iti__selected-flag");
      const dialTxt = `${selDial?.innerText || selDial?.textContent || ""} ${selDial?.getAttribute?.("title") || ""} ${selDial?.getAttribute?.("aria-label") || ""}`;
      const isIsraelSelected = /\+972|israel|ישראל/i.test(dialTxt) || Boolean(itiWrap.querySelector(".iti__il"));
      if (isIsraelSelected) {
        return allowDash ? parsed.dashedNoZero : parsed.localNoZero;
      }
      // If another country flag is selected (e.g. default +1 US on Greenhouse), typing +972 auto-switches flag to Israel!
      return parsed.intlCompact;
    }

    // 2. Separate Country Code <select> in same form
    const ccSelect = el ? findSiblingCountryCodeControl(el) : null;
    if (ccSelect) {
      if (applyCountrySelect) {
        setNativeSelect(ccSelect, ["+972", "972", "Israel (+972)", "Israel", "IL", "ישראל"]);
      }
      if (/^0\d/.test(ph)) return allowDash ? parsed.dashedWithZero : parsed.localWithZero;
      return allowDash ? parsed.dashedNoZero : parsed.localNoZero;
    }

    // 3. Explicit placeholder format cues
    if (/^\+/.test(ph)) return allowDash ? parsed.intlDashed : parsed.intlCompact;
    if (/^5\d[-\s]?\d{3}/.test(ph)) return allowDash ? parsed.dashedNoZero : parsed.localNoZero;
    if (/^05\d/.test(ph)) return allowDash ? parsed.dashedWithZero : parsed.localWithZero;

    // 4. Israeli Hebrew field / .il host -> local 05X format; International English field -> +972 format
    const fieldLabel = `${getAssociatedLabel(el) || ""} ${el?.placeholder || ""}`;
    const hasHebField = /[\u0590-\u05FF]/.test(fieldLabel);
    const hasEnField = /[a-zA-Z]{3,}/.test(fieldLabel);
    const isIsraeliSite = hasHebField || /\.il$/i.test(window.location.hostname || "") || (!hasEnField && pageLang === "he");
    if (isIsraeliSite) {
      return allowDash ? parsed.dashedWithZero : parsed.localWithZero;
    }
    if (/^\+972/.test(parsed.raw) && allowDash) return parsed.raw;
    return allowDash ? parsed.intlDashed : parsed.intlCompact;
  }

  const HE_TO_EN_CITY_MAP = {
    "לוד": "Lod", "רמלה": "Ramla", "שוהם": "Shoham", "באר יעקב": "Beer Yaakov",
    "ראשון לציון": "Rishon LeZion", "ראשל\"צ": "Rishon LeZion", "רחובות": "Rehovot",
    "נס ציונה": "Ness Ziona", "יבנה": "Yavne", "מודיעין": "Modiin", "אור יהודה": "Or Yehuda",
    "יהוד": "Yehud", "קריית אונו": "Kiryat Ono", "חולון": "Holon", "בת ים": "Bat Yam",
    "תל אביב": "Tel Aviv", "רמת גן": "Ramat Gan", "גבעתיים": "Givatayim", "בני ברק": "Bnei Brak",
    "פתח תקווה": "Petah Tikva", "ראש העין": "Rosh HaAyin", "הרצליה": "Herzliya",
    "רמת השרון": "Ramat HaSharon", "הוד השרון": "Hod HaSharon", "רעננה": "Raanana",
    "כפר סבא": "Kfar Saba", "נתניה": "Netanya", "חדרה": "Hadera", "ירושלים": "Jerusalem",
    "בית שמש": "Beit Shemesh", "חיפה": "Haifa", "יקנעם": "Yokneam", "אשדוד": "Ashdod",
    "אשקלון": "Ashkelon", "קריית גת": "Kiryat Gat", "באר שבע": "Beer Sheva", "אילת": "Eilat"
  };

  function hasHebChars(s) {
    return /[\u0590-\u05FF]/.test(String(s || ""));
  }

  function cityToEnglish(city) {
    const raw = String(city || "").trim();
    if (!raw || !hasHebChars(raw)) return raw;
    for (const [he, en] of Object.entries(HE_TO_EN_CITY_MAP)) {
      if (raw.includes(he)) return en;
    }
    return ""; // Never leak Hebrew city to English international form
  }

  function buildProfileContext(profile, pageLang = detectPageLanguage()) {
    const p = profile || {};
    const baseParts = String(p.full_name || "").trim().split(/\s+/);
    const hasHebBase = hasHebChars(p.full_name || "");
    // STRICT language separation: NEVER copy Hebrew into *_en fields!
    const rawFirstEn = String(p.first_name_en || (!hasHebBase ? baseParts[0] : "") || "").trim();
    const rawLastEn = String(p.last_name_en || (!hasHebBase ? baseParts.slice(1).join(" ") : "") || "").trim();
    const firstNameEn = hasHebChars(rawFirstEn) ? "" : rawFirstEn;
    const lastNameEn = hasHebChars(rawLastEn) ? "" : rawLastEn;
    const rawFullEn = String(p.full_name_en || `${firstNameEn} ${lastNameEn}`.trim() || (!hasHebBase ? p.full_name : "") || "").trim();
    const fullNameEn = hasHebChars(rawFullEn) ? `${firstNameEn} ${lastNameEn}`.trim() : rawFullEn;

    const rawFirstHe = String(p.first_name_he || (hasHebBase ? baseParts[0] : "") || "").trim();
    const rawLastHe = String(p.last_name_he || (hasHebBase ? baseParts.slice(1).join(" ") : "") || "").trim();
    const firstNameHe = rawFirstHe;
    const lastNameHe = rawLastHe;
    const fullNameHe = String(p.full_name_he || `${firstNameHe} ${lastNameHe}`.trim() || (hasHebBase ? p.full_name : "") || "").trim();

    const ep = {
      ...p,
      first_name_en: firstNameEn,
      last_name_en: lastNameEn,
      full_name_en: fullNameEn,
      first_name_he: firstNameHe,
      last_name_he: lastNameHe,
      full_name_he: fullNameHe,
      city_en: cityToEnglish(p.city || "")
    };

    const pickNameVal = (hint, kind) => {
      const asksHeb = /hebrew|בעברית|עברית/i.test(hint);
      const asksEn = /english|latin|באנגלית|אנגלית|לועזית/i.test(hint);
      const isHebLabel = hasHebChars(hint);
      const hasClearEnLabel = /\b(first|last|full|given|family|sur|preferred)\s*name\b/i.test(hint);
      const wantHeb = asksHeb || (!asksEn && (isHebLabel || (!hasClearEnLabel && pageLang === "he")));
      if (wantHeb) {
        if (kind === "first") return firstNameHe;
        if (kind === "last") return lastNameHe;
        return fullNameHe;
      }
      // English site / English field: STRICTLY English ONLY (empty -> caller marks YELLOW review!)
      if (kind === "first") return firstNameEn;
      if (kind === "last") return lastNameEn;
      return fullNameEn;
    };

    const directRules = [
      { label: "שם פרטי", isName: true, re: /first.?name|given.?name|fname|שם פרטי/i, notRe: /company|חברה|ממליץ|reference|referral|עיר|city|address|location|משרה|job|title/i, valFn: (h) => pickNameVal(h, "first") },
      { label: "שם משפחה", isName: true, re: /last.?name|family.?name|surname|lname|שם משפחה/i, notRe: /company|חברה|ממליץ|reference|referral|עיר|city|address|location|משרה|job|title/i, valFn: (h) => pickNameVal(h, "last") },
      { label: "שם מלא", isName: true, re: /full.?name|your.?name|^name$|_systemfield_name|שם מלא|שם ושם משפחה/i, notRe: /company|חברה|ממליץ|reference|referral|project|file|school|university|user.?name|עיר|city|address|location|משרה|job|title/i, valFn: (h) => pickNameVal(h, "full") },
      { label: "אימייל", re: /e-?mail|fbclc_username|fbclc_emailconf|דוא"ל|דוא״ל|מייל/i, val: ep.email },
      { label: "טלפון", re: /phone|mobile|cell|\btel\b|טלפון|נייד/i, valFn: (_h, el, applyCc) => formatPhoneForField(ep.phone, el, pageLang, applyCc) },
      { label: "LinkedIn", re: /linkedin|לינקדאין/i, val: ep.linkedin },
      { label: "GitHub", re: /github|גיטהאב/i, val: ep.github },
      { label: "אתר / פורטפוליו", re: /portfolio|personal.{0,8}(web)?site|website|homepage|קישור לאתר|אתר אישי|פורטפוליו/i, notRe: /company|חברה/i, val: ep.portfolio || ep.github || ep.linkedin, isFallback: !ep.portfolio && Boolean(ep.github || ep.linkedin) },
      { label: "מיקוד", re: /postal.?code|\bzip\b|postcode|מיקוד/i, val: ep.postal_code },
      { label: "כתובת", re: /street.{0,6}address|address.{0,6}line.{0,3}1|home.?address|כתובת מגורים/i, notRe: /email|ip|web|url/i, val: ep.address }
    ];
    return { ep, directRules, pageLang };
  }

  // Strictly READ-ONLY scanner for Assisted Copy-Paste Chips (safe on CAPTCHA / chatbot / strict forms — zero DOM mutation!)
  const CHAT_INPUT_RE = /(chat|message|reply|ask|type.?your.?answer|write.?a.?message|conversation|הודעה|תשובה|כתוב כאן|שוחח|צ'אט|צ׳אט)/i;
  function scanCopySuggestions({ profile, qaBank, jobCtx }) {
    const bank = Array.isArray(qaBank) && qaBank.length ? qaBank : (SHARED ? SHARED.DEFAULT_QA_BANK : []);
    const pageLang = detectPageLanguage();
    const { ep, directRules } = buildProfileContext(profile, pageLang);
    const items = [];
    const controls = queryAllDeep("input, textarea, select").filter((el) => {
      const t = (el.type || "text").toLowerCase();
      return !["hidden", "file", "submit", "button", "reset", "image", "checkbox", "radio", "search", "password"].includes(t);
    });

    for (const el of controls) {
      if (isHoneypot(el) || isSensitiveField(el) || isNonApplicationField(el)) continue;
      if (!isElementVisuallyVisible(el)) continue;

      const elType = (el.type || "").toLowerCase();
      const rawLabel = getAssociatedLabel(el) || getGroupQuestionText(el) || el.placeholder || el.getAttribute("aria-label") || el.name || "";
      const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("autocomplete") || ""} ${rawLabel}`;
      let val = "";
      let label = rawLabel.trim().slice(0, 60);
      let isReview = false;
      let isChat = false;
      let ruleId = "";

      if (elType === "email" && ep.email) {
        val = ep.email; label = label || "אימייל"; ruleId = "email";
      } else if (elType === "tel" && ep.phone) {
        val = formatPhoneForField(ep.phone, el, pageLang, false); label = label || "טלפון"; ruleId = "phone";
      } else {
        for (const r of directRules) {
          if (r.notRe && r.notRe.test(hint)) continue;
          if (r.re.test(hint)) {
            const candidate = r.valFn ? r.valFn(hint, el, false) : r.val;
            if (candidate) {
              val = String(candidate).trim();
              label = r.label || label;
              isReview = Boolean(r.isFallback);
              ruleId = r.label;
              break;
            }
          }
        }
      }

      if (!val) {
        const qNorm = extractQuestionText(el);
        const cType = el.tagName === "TEXTAREA" ? "textarea" : (el.tagName === "SELECT" ? "select" : (el.type || "text").toLowerCase());
        let best = { entry: null, score: 0 };
        for (const entry of bank) {
          const s = scoreQAEntry(qNorm, cType, entry);
          if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) {
            best = { entry, score: s };
          }
        }
        if (best.entry && best.score >= 0.45) {
          const isHebrewField = /[\u0590-\u05FF]/.test(qNorm) || pageLang === "he";
          const rawAns = isHebrewField && best.entry.answer?.textHe ? best.entry.answer.textHe : best.entry.answer?.text;
          const interp = interpolateTemplate(rawAns, ep, jobCtx);
          if (interp) {
            val = interp;
            label = best.entry.labelHe || label;
            isReview = best.entry.autoFillAllowed === false || best.score < 0.75;
            ruleId = best.entry.id;
          }
        }
      }

      // Detect conversational / chatbot apply boxes so the user always gets a 1-click intro copy tab!
      if (!val && CHAT_INPUT_RE.test(hint)) {
        const intro = interpolateTemplate(ep.intro_template || "Hi {company} team, I'm applying for the {title} role.", ep, jobCtx);
        if (intro) {
          val = intro;
          label = "פתיח לצ׳אטבוט / הודעה";
          isChat = true;
          isReview = true;
          ruleId = "chat_intro";
        }
      }

      if (val) {
        items.push({
          el,
          label: label || "שדה",
          value: val,
          isReview,
          isChat,
          ruleId
        });
      }
    }

    const cap = detectCaptchaWall();
    return {
      items,
      hasBlockingCaptcha: Boolean(cap.blocking),
      captchaProvider: cap.provider || null,
      pageLang,
      pageState: detectPageState().state
    };
  }

  async function runSmartFill({ profile, qaBank, settings, jobCtx, cvRecord, fastMode = false }) {
    const bank = Array.isArray(qaBank) && qaBank.length ? qaBank : (SHARED ? SHARED.DEFAULT_QA_BANK : []);
    const pageLang = detectPageLanguage();
    const { ep, directRules } = buildProfileContext(profile, pageLang);

    const report = { filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false, reviewElements: [], pageLang };

    // 1. Attach CV PDF if cached (skip Cover Letter, Portfolio, and Video/Image-only inputs like Recruitee's .mp4!)
    const fileInputs = queryAllDeep('input[type="file"]').filter((f) => !f.disabled && (!f.files || f.files.length === 0));
    if (cvRecord && cvRecord.base64 && fileInputs.length) {
      for (const fi of fileInputs) {
        const acceptRaw = String(fi.accept || fi.getAttribute?.("accept") || "").toLowerCase();
        if (acceptRaw && /(video\/|\.mp4|\.mov|\.avi|\.mkv|audio\/)/.test(acceptRaw) && !/(pdf|doc|word|rtf)/.test(acceptRaw)) continue;
        const parentBox = fi.closest('.file-upload, .field, [class*="upload"], [class*="attach"], [class*="dropzone"], [class*="resume"], [class*="cv"], label, section') || fi.parentElement;
        const containerTxt = String(parentBox?.innerText || parentBox?.textContent || "").slice(0, 140);
        const hint = normalizeText(`${fi.name || ""} ${fi.id || ""} ${getAssociatedLabel(fi)} ${fi.accept || ""} ${containerTxt}`);
        if (/cover.?letter|מכתב מקדים|portfolio|פורטפוליו|תיק עבודות|video|וידאו/i.test(hint)) continue;
        if (!hint || /resume|cv|קורות|pdf|document|file|attach|העלאת/i.test(hint)) {
          if (attachCvFile(fi, cvRecord)) {
            report.cvAttached = true;
            break;
          }
        }
      }
    }

    // 2. Text / Email / Tel / URL / Number / Textarea (Zero duplicates, pierces open Shadow DOM!)
    const textControls = queryAllDeep("input, textarea").filter((el) => {
      const t = (el.type || "text").toLowerCase();
      if (el.hasAttribute && el.hasAttribute("data-file-input")) return false; // Skip AppsFlyer file-display mirror input!
      return !["hidden", "file", "submit", "button", "reset", "image", "checkbox", "radio", "search"].includes(t);
    });

    for (const el of textControls) {
      if (isHoneypot(el)) { report.honeypotsSkipped++; continue; }
      if (isSensitiveField(el) || isNonApplicationField(el)) continue;
      if (el.getAttribute("data-jr-status") === "filled") continue;
      const curVal = String(el.value || "").trim();
      const elType = (el.type || "").toLowerCase();
      // Allow replacing bare default dial codes like Recruitee's "+44" or "+1"!
      const isBareDialCode = (elType === "tel" || /phone|mobile|tel/i.test(`${el.name || ""} ${el.id || ""}`)) && /^\+\d{1,4}$/.test(curVal);
      if (curVal.length > 0 && !isBareDialCode) continue;

      const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("autocomplete") || ""} ${getAssociatedLabel(el)}`;
      // Skip duplicate "Home phone" when a "Mobile phone" field exists in the same form (e.g. Intuit Avature!)
      if ((elType === "tel" || /phone/i.test(hint)) && /home\s*phone/i.test(hint)) {
        const scope = el.closest("form") || document;
        const hasMobile = queryAllDeep('input[type="tel"], input', scope).some((o) => o !== el && /mobile\s*phone|cell\s*phone/i.test(`${o.name || ""} ${o.id || ""} ${getAssociatedLabel(o)}`));
        if (hasMobile) continue;
      }
      let matchedDirect = false;

      // Strong input-type fallbacks for unlabeled Email / Tel inputs (Comeet, Greenhouse, Elbit, CF7, Recruitee, Skechers data-type="phone")
      const isPhoneInput = elType === "tel" || String(el.getAttribute?.("data-type") || "").toLowerCase() === "phone";
      if (elType === "email" && ep.email) {
        if (await setNativeValueHuman(el, ep.email, fastMode)) {
          markFieldVisual(el, "filled"); report.filled++; matchedDirect = true;
        }
      } else if (isPhoneInput && ep.phone) {
        const formattedPhone = formatPhoneForField(ep.phone, el, pageLang, true);
        if (formattedPhone && await setNativeValueHuman(el, formattedPhone, fastMode)) {
          markFieldVisual(el, "filled"); report.filled++; matchedDirect = true;
        }
      }

      if (!matchedDirect) {
        for (const r of directRules) {
          if (r.notRe && r.notRe.test(hint)) continue;
          if (r.re.test(hint)) {
            const val = r.valFn ? r.valFn(hint, el, true) : r.val;
            if (val && await setNativeValueHuman(el, val, fastMode)) {
              if (r.isFallback) {
                markFieldVisual(el, "review");
                report.review++;
                report.reviewElements.push(el);
              } else {
                markFieldVisual(el, "filled");
                report.filled++;
              }
              matchedDirect = true;
              break;
            } else if (r.isName && !val) {
              // Strictly missing matching-language name (e.g. English name blank on English site): NEVER write Hebrew! Flag yellow!
              markFieldVisual(el, "review");
              report.review++;
              report.reviewElements.push(el);
              matchedDirect = true;
              break;
            }
          }
        }
      }
      if (matchedDirect) {
        if (!fastMode) await sleep(jitter(120, 280));
        continue;
      }

      // Check Q&A Bank
      const qNorm = extractQuestionText(el);
      const cType = el.tagName === "TEXTAREA" ? "textarea" : (el.type || "text").toLowerCase();
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, cType, entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) {
          best = { entry, score: s };
        }
      }
      if (best.entry && best.score >= 0.45) {
        const fieldHasHeb = hasHebChars(qNorm);
        const fieldHasEn = /[a-zA-Z]{3,}/.test(qNorm);
        const isHebrewField = fieldHasHeb || (!fieldHasEn && pageLang === "he");
        const rawAns = isHebrewField && best.entry.answer?.textHe ? best.entry.answer.textHe : best.entry.answer?.text;
        let val = interpolateTemplate(rawAns, ep, jobCtx);
        // Final safety guard: never write Hebrew into an English-only name/city field!
        if (!isHebrewField && ["first_name_en", "last_name_en", "preferred_name", "location_city"].includes(best.entry.id) && hasHebChars(val)) {
          val = best.entry.id === "location_city" ? cityToEnglish(val) : "";
        }
        if (val && best.score >= 0.75 && best.entry.autoFillAllowed !== false) {
          if (await setNativeValueHuman(el, val, fastMode)) {
            markFieldVisual(el, "filled");
            report.filled++;
            if (!fastMode) await sleep(jitter(120, 280));
          }
        } else {
          if (val) await setNativeValueHuman(el, val, true);
          markFieldVisual(el, "review");
          report.review++;
          report.reviewElements.push(el);
        }
      }
    }

    // 3. Native <select> (skip already-chosen non-placeholder selects -> zero duplicates!)
    const selects = queryAllDeep("select");
    for (const sel of selects) {
      if (isHoneypot(sel) || isNonApplicationField(sel)) { report.honeypotsSkipped++; continue; }
      if (sel.getAttribute("data-jr-status") === "filled") continue;
      const curOpt = sel.options[sel.selectedIndex];
      if (curOpt && curOpt.value && !PLACEHOLDER_RE.test((curOpt.textContent || "").trim()) && sel.selectedIndex > 0) continue;

      const qNorm = extractQuestionText(sel);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "select", entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) best = { entry, score: s };
      }
      if (best.entry && best.score >= 0.55) {
        const aliases = resolveChoiceAliases(best.entry, ep, jobCtx);
        if (!aliases.length) continue;
        const res = setNativeSelect(sel, aliases);
        if (res.ok) {
          markFieldVisual(sel, best.entry.autoFillAllowed !== false && best.score >= 0.75 ? "filled" : "review");
          if (best.entry.autoFillAllowed !== false && best.score >= 0.75) report.filled++;
          else { report.review++; report.reviewElements.push(sel); }
        }
      }
    }

    // 4. Native Radio & Checkbox groups (supports custom-styled hidden inputs, zero duplicates, strict word-boundary matching!)
    const checkables = queryAllDeep('input[type="radio"], input[type="checkbox"]');
    const handledRadioNames = new Set();
    for (const chk of checkables) {
      if (isHoneypot(chk)) { report.honeypotsSkipped++; continue; }
      if (isNonApplicationField(chk)) continue;
      const isRadio = chk.type === "radio";
      if (isRadio && chk.name && handledRadioNames.has(chk.name)) continue;

      const qNorm = extractQuestionText(chk);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, chk.type, entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) best = { entry, score: s };
      }
      if (!best.entry || best.score < 0.6) continue;

      if (!isRadio) {
        if (chk.getAttribute("data-jr-status") === "filled") continue;
        const isPrivacyRule = best.entry.id === "privacy_consent" || best.entry.category === "consent";
        if (isPrivacyRule && best.entry.answer?.boolean === true && settings?.autoAcceptPrivacy === false) {
          markFieldVisual(chk.closest("label") || chk, "review");
          report.review++;
          report.reviewElements.push(chk);
          continue;
        }
        const desired = resolveChoiceBoolean(best.entry, ep, jobCtx);
        if (typeof desired === "boolean") {
          const res = setCheckable(chk, desired);
          if (res.changed) {
            const visEl = isElementVisuallyVisible(chk) ? chk : (chk.closest("label") || chk.parentElement || chk);
            markFieldVisual(visEl, best.entry.autoFillAllowed !== false ? "filled" : "review");
            chk.setAttribute("data-jr-status", best.entry.autoFillAllowed !== false ? "filled" : "review");
            if (best.entry.autoFillAllowed !== false) report.filled++;
            else { report.review++; report.reviewElements.push(chk); }
          }
        }
      } else {
        const group = chk.name
          ? Array.from(document.querySelectorAll(`input[type="radio"][name="${CSS.escape(chk.name)}"]`))
          : [chk];
        if (chk.name) handledRadioNames.add(chk.name);
        // Never overwrite an already-selected radio group!
        if (group.some((r) => r.checked)) continue;
        const aliases = resolveChoiceAliases(best.entry, ep, jobCtx).map(normalizeText).filter(Boolean);
        if (!aliases.length) continue;
        for (const r of group) {
          const optLbl = normalizeText(`${getAssociatedLabel(r)} ${r.value || ""}`);
          if (aliases.some((a) => optionMatchesAlias(optLbl, a))) {
            const res = setCheckable(r, true);
            if (res.changed) {
              const visEl = isElementVisuallyVisible(r) ? r : (r.closest("label") || r.parentElement || r);
              markFieldVisual(visEl, best.entry.autoFillAllowed !== false ? "filled" : "review");
              r.setAttribute("data-jr-status", best.entry.autoFillAllowed !== false ? "filled" : "review");
              if (best.entry.autoFillAllowed !== false) report.filled++;
              else { report.review++; report.reviewElements.push(r); }
            }
            break;
          }
        }
      }
    }

    // 4B. Modern ARIA Checkboxes / Switches & ARIA Radio Button Groups (Ashby, Comeet, Workday, Google Forms, React UI, open Shadow DOM)
    const ariaChecks = queryAllDeep('[role="checkbox"], [role="switch"]').filter((el) => el.tagName !== "INPUT");
    for (const ac of ariaChecks) {
      if (isHoneypot(ac) || isNonApplicationField(ac)) continue;
      if (ac.getAttribute("data-jr-status") === "filled") continue;
      const isChecked = ac.getAttribute("aria-checked") === "true";
      const qNorm = normalizeText(`${getGroupQuestionText(ac)} ${getAssociatedLabel(ac)} ${ac.innerText || ac.textContent || ""}`);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "checkbox", entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) best = { entry, score: s };
      }
      if (!best.entry || best.score < 0.65) continue;
      const isPrivacyRule = best.entry.id === "privacy_consent" || best.entry.category === "consent";
      if (isPrivacyRule && settings?.autoAcceptPrivacy === false) {
        markFieldVisual(ac, "review");
        report.review++;
        report.reviewElements.push(ac);
        continue;
      }
      const desired = resolveChoiceBoolean(best.entry, ep, jobCtx);
      if (typeof desired === "boolean" && isChecked !== desired) {
        ac.click();
        markFieldVisual(ac, best.entry.autoFillAllowed !== false ? "filled" : "review");
        if (best.entry.autoFillAllowed !== false) report.filled++;
        else { report.review++; report.reviewElements.push(ac); }
      }
    }

    const ariaRadioGroups = queryAllDeep('[role="radiogroup"]');
    for (const rg of ariaRadioGroups) {
      if (isNonApplicationField(rg)) continue;
      const radios = Array.from(rg.querySelectorAll('[role="radio"]')).filter((r) => r.tagName !== "INPUT" && !isHoneypot(r));
      if (!radios.length || radios.some((r) => r.getAttribute("aria-checked") === "true")) continue;
      const qNorm = normalizeText(`${getGroupQuestionText(rg)} ${getAssociatedLabel(rg)}`);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "radio", entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) best = { entry, score: s };
      }
      if (!best.entry || best.score < 0.65) continue;
      const aliases = resolveChoiceAliases(best.entry, ep, jobCtx).map(normalizeText).filter(Boolean);
      if (!aliases.length) continue;
      for (const r of radios) {
        const optLbl = normalizeText(`${r.innerText || r.textContent || ""} ${r.getAttribute("aria-label") || ""}`);
        if (aliases.some((a) => optionMatchesAlias(optLbl, a))) {
          r.click();
          markFieldVisual(r, best.entry.autoFillAllowed !== false ? "filled" : "review");
          if (best.entry.autoFillAllowed !== false) report.filled++;
          else { report.review++; report.reviewElements.push(r); }
          break;
        }
      }
    }

    // 5. Custom Comboboxes (Greenhouse React-Select / Workday / Ashby / Comeet / open Shadow DOM)
    const combos = queryAllDeep('[role="combobox"], button[aria-haspopup="listbox"][data-automation-id]');
    for (const cb of combos) {
      if (isHoneypot(cb) || isNonApplicationField(cb)) continue;
      if (cb.getAttribute("data-jr-status") === "filled") continue;
      if (cb.tagName === "INPUT" && cb.value && cb.value.trim().length > 0) continue;
      const qNorm = extractQuestionText(cb);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "combobox", entry);
        if (s > best.score || (s === best.score && best.entry && (entry.priority || 0) > (best.entry.priority || 0))) best = { entry, score: s };
      }
      if (best.entry && best.score >= 0.7 && best.entry.autoFillAllowed !== false) {
        const aliases = resolveChoiceAliases(best.entry, ep, jobCtx);
        if (!aliases.length) continue;
        const res = await fillCustomCombobox(cb, aliases);
        if (res.ok) {
          markFieldVisual(cb, "filled");
          report.filled++;
        }
      }
    }

    return report;
  }

  // Layer 4: 100% Required-Fields Pre-Submit Gate
  function checkRequiredFieldsGate() {
    const missing = [];
    const controls = Array.from(document.querySelectorAll("input, textarea, select"));
    const checkedRadioGroups = new Set();

    for (const el of controls) {
      if (isHoneypot(el) || el.disabled) continue;
      const isReq = el.required || el.getAttribute("aria-required") === "true" || /\*/.test(getAssociatedLabel(el));
      if (!isReq) continue;
      const t = (el.type || "text").toLowerCase();
      if (t === "radio") {
        if (el.name && checkedRadioGroups.has(el.name)) continue;
        if (el.name) checkedRadioGroups.add(el.name);
        const grp = el.name ? Array.from(document.querySelectorAll(`input[type="radio"][name="${CSS.escape(el.name)}"]`)) : [el];
        if (!grp.some((r) => r.checked)) missing.push(getGroupQuestionText(el) || el.name || "Radio");
      } else if (t === "checkbox") {
        if (!el.checked) missing.push(getAssociatedLabel(el) || "Checkbox");
      } else if (t === "file") {
        if (!el.files || el.files.length === 0) missing.push("Resume / CV File");
      } else if (el.tagName === "SELECT") {
        if (el.selectedIndex < 0 || !String(el.value || "").trim()) missing.push(getAssociatedLabel(el) || "Select");
      } else {
        if (!String(el.value || "").trim() || (typeof el.checkValidity === "function" && !el.checkValidity())) {
          missing.push(getAssociatedLabel(el) || el.name || "Required Field");
        }
      }
    }

    const visibleErrors = Array.from(document.querySelectorAll('[aria-invalid="true"], .field-error:not(:empty), .error-message:not(:empty)'))
      .filter((n) => n.offsetParent !== null);

    const submitBtn = Array.from(document.querySelectorAll('button[type="submit"], input[type="submit"], button'))
      .find((b) => {
        if (b.disabled || b.getAttribute("aria-disabled") === "true" || b.offsetParent === null) return false;
        const txt = normalizeText(b.innerText || b.value || b.getAttribute("aria-label") || "");
        return /\b(submit|apply|send application|submit application|שלח|הגש מועמדות)\b/i.test(txt) && !/\b(next|continue|login|sign in|search)\b/i.test(txt);
      });

    return {
      ok: missing.length === 0 && visibleErrors.length === 0 && Boolean(submitBtn),
      missing,
      errorCount: visibleErrors.length,
      submitBtn: submitBtn || null
    };
  }

  // 1-Click Job Clipper Extractor (JSON-LD -> Site Selectors -> URL/Referrer -> Never returns ATS hostname like comeet.co!)
  const GENERIC_ATS_HOST_RE = /(comeet\.(com|co)|greenhouse\.io|lever\.co|ashbyhq\.com|myworkday(jobs|site)\.com|smartrecruiters\.com|workable\.com|rippling\.com|bamboohr\.com|icims\.com|recruitee\.com|drushim\.co\.il|alljobs\.co\.il|goozali\.com|jobmaster\.co\.il|linkedin\.com)$/i;
  function extractCompanyFromUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const host = u.hostname.toLowerCase();
      // Comeet: /jobs/<company>/... | Greenhouse/Lever/Ashby: /<company>/...
      const mComeet = host.includes("comeet.com") && u.pathname.match(/^\/jobs\/([^/]+)/i);
      if (mComeet && !/^[0-9a-f]{2}\.[0-9a-f]{3}$/i.test(mComeet[1])) {
        return decodeURIComponent(mComeet[1]).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      }
      const mBoard = /(greenhouse\.io|lever\.co|ashbyhq\.com)$/i.test(host) && u.pathname.match(/^\/([^/]+)/);
      if (mBoard && !/^(jobs|embed|careers)$/i.test(mBoard[1])) {
        return decodeURIComponent(mBoard[1]).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      }
    } catch {}
    return "";
  }

  function extractClippedJob() {
    let title = "";
    let company = "";
    let location = "";
    let description = "";

    // Tier 1: JSON-LD JobPosting
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const parsed = JSON.parse(s.textContent || "{}");
        const nodes = Array.isArray(parsed) ? parsed : (parsed["@graph"] || [parsed]);
        const jp = nodes.find((n) => n && (n["@type"] === "JobPosting" || (Array.isArray(n["@type"]) && n["@type"].includes("JobPosting"))));
        if (jp) {
          title = title || String(jp.title || "").trim();
          company = company || String(jp.hiringOrganization?.name || "").trim();
          const loc = jp.jobLocation?.address || jp.jobLocation?.[0]?.address;
          if (loc) location = location || [loc.addressLocality, loc.addressCountry].filter(Boolean).join(", ");
          if (jp.description) description = description || String(jp.description).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        }
      } catch {}
    }

    const q = (sels) => {
      for (const s of sels) {
        const n = document.querySelector(s);
        if (n && n.textContent && n.textContent.trim()) return n.textContent.trim();
      }
      return "";
    };

    title = title || q(["h1.app-title", "h1.position-name", ".posting-headline h2", '[data-automation-id="jobPostingHeader"]', ".job-title", "h1"]) || document.title;
    const rawComp = q([".company-name", "[data-company-name]", 'meta[property="og:site_name"]']) || document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") || "";
    company = company || (!GENERIC_ATS_HOST_RE.test(rawComp.trim()) && !/^comeet$/i.test(rawComp.trim()) ? rawComp.trim() : "");
    if (!company) company = extractCompanyFromUrl(window.location.href) || extractCompanyFromUrl(document.referrer || "");
    if (!company) {
      const bodySnippet = (document.body?.innerText || "").slice(0, 2500);
      const mPriv = bodySnippet.match(/Privacy policy:\s*([^\n|•]{2,45})/i) || bodySnippet.match(/Do you work at\s+([^\n?]{2,45})\?/i);
      if (mPriv && !GENERIC_ATS_HOST_RE.test(mPriv[1].trim())) company = mPriv[1].trim();
    }
    if (!company) {
      const hostClean = window.location.hostname.replace(/^www\./, "");
      if (!GENERIC_ATS_HOST_RE.test(hostClean)) company = hostClean;
    }
    location = location || q([".location", ".position-location", ".job-location", '[data-automation-id="locations"]']) || "Israel";
    description = description || q(["#content", ".position-description", ".job-description", '[data-automation-id="jobPostingDescription"]', "main", "article"]).slice(0, 12000);

    return {
      url: SHARED ? SHARED.cleanJobUrl(window.location.href) : window.location.href,
      raw_url: window.location.href,
      title: title.slice(0, 180),
      company: company.slice(0, 120),
      location: location.slice(0, 120),
      description: description.slice(0, 12000),
      source: detectAts(window.location.hostname).label
    };
  }

  // Weighted Submission Confirmation Detector
  function detectSubmissionConfirmation() {
    let score = 0;
    const href = window.location.href;
    if (/\/(thank[-_]?you|confirmation|applied|application[-_]?submitted|success)\b|confirmation=true/i.test(href)) {
      score += 0.5;
    }
    const bodyText = (document.body?.innerText || "").slice(0, 6000);
    if (/(thank you for applying|application (has been |was )?(received|submitted)|we('ve| have) received your application|successfully applied|תודה שהגשת|המועמדות (שלך )?(התקבלה|נשלחה)|הפנייה (שלך )?התקבלה בהצלחה)/i.test(bodyText)) {
      score += 0.55;
    }
    return { confirmed: score >= 0.7, confidence: Math.min(1, score) };
  }

  globalThis.JR_ENGINE_V10 = {
    detectAts,
    jitter,
    sleep,
    isHoneypot,
    isSensitiveField,
    detectCaptchaWall,
    detectPageState,
    detectPageLanguage,
    formatPhoneForField,
    scanCopySuggestions,
    getAssociatedLabel,
    getGroupQuestionText,
    extractQuestionText,
    setNativeValueHuman,
    setNativeSelect,
    setCheckable,
    fillCustomCombobox,
    attachCvFile,
    runSmartFill,
    checkRequiredFieldsGate,
    extractClippedJob,
    detectSubmissionConfirmation
  };
})();
