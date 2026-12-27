// Job Radar Copilot Pro v10.0 — Universal Form Control Engine & 6-Layer Anti-Bot Core
(() => {
  if (typeof globalThis.JR_ENGINE_V10 !== "undefined") return;
  const SHARED = globalThis.JR_SHARED_V10;

  const HONEYPOT_NAME_RE = /(honey|honeypot|hp_|_hp\b|bot_?trap|spam_?check|website_url|fax_number|confirm_email_hidden|leave_blank|do_not_fill|middle_name_hp)/i;
  const SENSITIVE_FIELD_RE = /(password|passwd|passcode|otp|pin|credit.?card|card.?number|cvv|cvc|ssn|tz|teudat|תעודת זהות|סיסמה)/i;
  const PLACEHOLDER_RE = /^(?:select|choose|please select|--|—|בחר|בחרי|בחר\/י|נא לבחור|\.\.\.)\s*$/i;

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

  // Layer 2: Honeypot Detection Heuristics
  function isHoneypot(el) {
    if (!el || el.nodeType !== 1) return true;
    const type = (el.type || "").toLowerCase();
    if (type === "hidden") return true;
    // File inputs in Comeet/Greenhouse are legitimately visually hidden behind dropzones
    if (type === "file") return false;

    const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("autocomplete") || ""}`;
    if (HONEYPOT_NAME_RE.test(hint)) return true;

    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.05) {
      return true;
    }

    const rect = el.getBoundingClientRect();
    if ((cs.position === "absolute" || cs.position === "fixed") && (rect.right < 0 || rect.left > window.innerWidth + 150 || rect.bottom < -50)) {
      return true;
    }
    if ((rect.width <= 2 || rect.height <= 2) && type !== "checkbox" && type !== "radio") {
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

  // Layer 3: CAPTCHA / Bot-Wall Detector (Immediate Abort)
  function detectCaptchaWall() {
    const checks = [
      { name: "reCAPTCHA", sel: 'iframe[src*="recaptcha/api2/anchor"], iframe[src*="recaptcha/api2/bframe"], iframe[src*="recaptcha.net"], .g-recaptcha[data-sitekey]' },
      { name: "hCaptcha", sel: 'iframe[src*="hcaptcha.com"], .h-captcha[data-sitekey], textarea[name="h-captcha-response"]' },
      { name: "Cloudflare Turnstile", sel: 'iframe[src*="challenges.cloudflare.com"], .cf-turnstile, input[name="cf-turnstile-response"], #challenge-form, #cf-challenge-running' },
      { name: "Arkose / FunCaptcha", sel: 'iframe[src*="arkoselabs.com"], iframe[src*="funcaptcha.com"], #arkose, #funcaptcha, input[name="fc-token"]' }
    ];
    for (const c of checks) {
      const node = document.querySelector(c.sel);
      if (node) return { detected: true, provider: c.name };
    }
    const title = (document.title || "").toLowerCase();
    if (title.includes("just a moment") || title.includes("verify you are human") || title.includes("access denied")) {
      return { detected: true, provider: "Bot Interstitial" };
    }
    return { detected: false, provider: null };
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
    if (el.getAttribute("aria-label")) parts.push(el.getAttribute("aria-label"));
    if (!parts.length) {
      const next = el.nextElementSibling;
      const prev = el.previousElementSibling;
      if (next && !["INPUT", "SELECT", "TEXTAREA"].includes(next.tagName)) parts.push(next.textContent);
      else if (prev && !["INPUT", "SELECT", "TEXTAREA"].includes(prev.tagName)) parts.push(prev.textContent);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  function getGroupQuestionText(el) {
    const fs = el.closest("fieldset");
    if (fs) {
      const legend = fs.querySelector("legend");
      if (legend) return (legend.innerText || legend.textContent || "").trim();
    }
    const group = el.closest('[role="radiogroup"], [role="group"], [data-automation-id*="formField"], .field, .question, .form-group, .application-question');
    if (group) {
      const heading = group.querySelector('legend, h1, h2, h3, h4, .label, .question-title, [data-automation-id="formLabel"]');
      if (heading && !heading.contains(el)) return (heading.innerText || heading.textContent || "").trim();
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
    if (!el || el.disabled) return false;
    if (el.checked === shouldCheck) return true;
    el.click();
    if (el.checked !== shouldCheck) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
      if (setter) setter.call(el, shouldCheck);
      else el.checked = shouldCheck;
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    }
    return el.checked === shouldCheck;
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
  async function runSmartFill({ profile, qaBank, settings, jobCtx, cvRecord, fastMode = false }) {
    const p = profile || {};
    const bank = Array.isArray(qaBank) && qaBank.length ? qaBank : (SHARED ? SHARED.DEFAULT_QA_BANK : []);
    const parts = String(p.full_name || "").trim().split(/\s+/);
    const firstName = parts[0] || "";
    const lastName = parts.slice(1).join(" ") || "";

    const directRules = [
      { re: /first.?name|given.?name|fname|שם פרטי/i, val: firstName },
      { re: /last.?name|family.?name|surname|lname|שם משפחה/i, val: lastName },
      { re: /full.?name|^name$|שם מלא/i, val: p.full_name },
      { re: /e-?mail|דוא"ל|מייל/i, val: p.email },
      { re: /phone|mobile|tel|טלפון|נייד/i, val: p.phone },
      { re: /linkedin|לינקדאין/i, val: p.linkedin },
      { re: /github|גיטהאב/i, val: p.github },
      { re: /portfolio|website|אתר/i, val: p.portfolio }
    ];

    const report = { filled: 0, review: 0, honeypotsSkipped: 0, cvAttached: false, reviewElements: [] };

    // 1. Attach CV PDF if cached
    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]')).filter((f) => !f.disabled);
    if (cvRecord && cvRecord.base64 && fileInputs.length) {
      for (const fi of fileInputs) {
        const hint = normalizeText(`${fi.name || ""} ${fi.id || ""} ${getAssociatedLabel(fi)} ${fi.accept || ""}`);
        if (!hint || /resume|cv|קורות|pdf|document|file/i.test(hint)) {
          if (attachCvFile(fi, cvRecord)) {
            report.cvAttached = true;
            break;
          }
        }
      }
    }

    // 2. Text / Email / Tel / URL / Number / Textarea
    const textControls = Array.from(document.querySelectorAll("input, textarea")).filter((el) => {
      const t = (el.type || "text").toLowerCase();
      return !["hidden", "file", "submit", "button", "reset", "image", "checkbox", "radio"].includes(t);
    });

    for (const el of textControls) {
      if (isHoneypot(el)) { report.honeypotsSkipped++; continue; }
      if (isSensitiveField(el)) continue;
      if (el.value && el.value.trim().length > 0) continue;

      const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${getAssociatedLabel(el)}`;
      let matchedDirect = false;
      for (const r of directRules) {
        if (r.val && r.re.test(hint)) {
          if (await setNativeValueHuman(el, r.val, fastMode)) {
            markFieldVisual(el, "filled");
            report.filled++;
            matchedDirect = true;
            break;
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
        const isHebrewPage = /[\u0590-\u05FF]/.test(qNorm);
        const rawAns = isHebrewPage && best.entry.answer?.textHe ? best.entry.answer.textHe : best.entry.answer?.text;
        const val = interpolateTemplate(rawAns, p, jobCtx);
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

    // 3. Native <select>
    const selects = Array.from(document.querySelectorAll("select"));
    for (const sel of selects) {
      if (isHoneypot(sel)) { report.honeypotsSkipped++; continue; }
      const qNorm = extractQuestionText(sel);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "select", entry);
        if (s > best.score) best = { entry, score: s };
      }
      if (best.entry && best.score >= 0.55) {
        const aliases = (best.entry.answer?.selectAliases || [best.entry.answer?.text, best.entry.answer?.textHe])
          .map((a) => interpolateTemplate(a, p, jobCtx))
          .filter(Boolean);
        const res = setNativeSelect(sel, aliases);
        if (res.ok) {
          markFieldVisual(sel, best.entry.autoFillAllowed !== false && best.score >= 0.75 ? "filled" : "review");
          if (best.entry.autoFillAllowed !== false && best.score >= 0.75) report.filled++;
          else { report.review++; report.reviewElements.push(sel); }
        }
      }
    }

    // 4. Radio & Checkbox groups
    const checkables = Array.from(document.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
    const handledRadioNames = new Set();
    for (const chk of checkables) {
      if (isHoneypot(chk)) { report.honeypotsSkipped++; continue; }
      const isRadio = chk.type === "radio";
      if (isRadio && chk.name && handledRadioNames.has(chk.name)) continue;

      const qNorm = extractQuestionText(chk);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, chk.type, entry);
        if (s > best.score) best = { entry, score: s };
      }
      if (!best.entry || best.score < 0.6) continue;

      if (!isRadio) {
        // Checkbox
        if (best.entry.category === "consent" && best.entry.answer?.boolean === true && settings?.autoAcceptPrivacy === false) {
          markFieldVisual(chk, "review");
          report.review++;
          report.reviewElements.push(chk);
          continue;
        }
        if (typeof best.entry.answer?.boolean === "boolean") {
          setCheckable(chk, best.entry.answer.boolean);
          markFieldVisual(chk, best.entry.autoFillAllowed !== false ? "filled" : "review");
          if (best.entry.autoFillAllowed !== false) report.filled++;
          else { report.review++; report.reviewElements.push(chk); }
        }
      } else {
        // Radio group
        const group = chk.name
          ? Array.from(document.querySelectorAll(`input[type="radio"][name="${CSS.escape(chk.name)}"]`))
          : [chk];
        if (chk.name) handledRadioNames.add(chk.name);
        const aliases = (best.entry.answer?.selectAliases || (best.entry.answer?.boolean === true ? ["yes", "כן"] : ["no", "לא"]))
          .map(normalizeText);
        for (const r of group) {
          const optLbl = normalizeText(`${getAssociatedLabel(r)} ${r.value || ""}`);
          if (aliases.some((a) => optLbl === a || optLbl.startsWith(a) || a === optLbl)) {
            setCheckable(r, true);
            markFieldVisual(r, best.entry.autoFillAllowed !== false ? "filled" : "review");
            if (best.entry.autoFillAllowed !== false) report.filled++;
            else { report.review++; report.reviewElements.push(r); }
            break;
          }
        }
      }
    }

    // 5. Custom Comboboxes (Greenhouse React-Select / Workday / Ashby / Comeet)
    const combos = Array.from(document.querySelectorAll('[role="combobox"], button[aria-haspopup="listbox"][data-automation-id]'));
    for (const cb of combos) {
      if (isHoneypot(cb)) continue;
      const qNorm = extractQuestionText(cb);
      let best = { entry: null, score: 0 };
      for (const entry of bank) {
        const s = scoreQAEntry(qNorm, "combobox", entry);
        if (s > best.score) best = { entry, score: s };
      }
      if (best.entry && best.score >= 0.7 && best.entry.autoFillAllowed !== false) {
        const aliases = (best.entry.answer?.selectAliases || [best.entry.answer?.text])
          .map((a) => interpolateTemplate(a, p, jobCtx))
          .filter(Boolean);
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

  // 1-Click Job Clipper Extractor (JSON-LD -> Site Selectors -> Fallback)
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
    company = company || q([".company-name", "[data-company-name]", 'meta[property="og:site_name"]']) || document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") || window.location.hostname.replace(/^www\./, "");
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
