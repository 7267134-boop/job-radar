// Job Radar Autofill Pro v9.8 — Closed Shadow-DOM HUD (Zero innerHTML XSS, Zero Auto-Submit)
(() => {
  if (document.getElementById("jr-v98-host")) return;

  const ATS_LABELS = [
    [/comeet\.(com|co)/i, "Comeet Direct ATS"],
    [/greenhouse\.io/i, "Greenhouse ATS"],
    [/lever\.co/i, "Lever ATS"],
    [/ashbyhq\.com/i, "Ashby ATS"],
    [/myworkdayjobs\.com/i, "Workday ATS"],
    [/secrettelaviv\.com/i, "Secret Tel Aviv"],
    [/drushim\.co\.il/i, "Drushim IL"],
    [/jobmaster\.co\.il/i, "JobMaster IL"],
    [/sqlink\.com/i, "SQLink"],
    [/wellfound\.com/i, "Wellfound"]
  ];
  const hostName = window.location.hostname;
  const atsName = (ATS_LABELS.find(([re]) => re.test(hostName)) || [null, "Job Portal"])[1];

  function setNativeValue(el, val) {
    if (!el || !val || el.disabled || el.readOnly) return false;
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function smartFill(profile) {
    const parts = String(profile.full_name || "").trim().split(/\s+/);
    const first = parts[0] || "";
    const last = parts.slice(1).join(" ") || "";
    const rules = [
      { re: /first.?name|given.?name|fname|שם פרטי/i, val: first },
      { re: /last.?name|family.?name|surname|lname|שם משפחה/i, val: last },
      { re: /full.?name|^name$|שם מלא/i, val: profile.full_name },
      { re: /e-?mail|דוא"ל|מייל/i, val: profile.email },
      { re: /phone|mobile|tel|טלפון|נייד/i, val: profile.phone },
      { re: /city|location|עיר|מיקום|ישוב/i, val: profile.city },
      { re: /linkedin/i, val: profile.linkedin },
      { re: /github/i, val: profile.github },
      { re: /portfolio|website|אתר/i, val: profile.portfolio }
    ];
    let filled = 0;
    document.querySelectorAll("input:not([type='hidden']):not([type='file']):not([type='submit']):not([type='checkbox']):not([type='radio']), textarea").forEach((el) => {
      if (el.value && el.value.trim().length > 0) return;
      const hint = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute("aria-label") || ""}`;
      for (const r of rules) {
        if (r.val && r.re.test(hint)) {
          if (setNativeValue(el, r.val)) { filled++; break; }
        }
      }
    });
    return filled;
  }

  // Mount isolated Closed Shadow DOM floating pill (page scripts cannot read or tamper with it!)
  const host = document.createElement("div");
  host.id = "jr-v98-host";
  host.style.cssText = "position:fixed;bottom:20px;left:20px;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    .hud { font-family: system-ui, -apple-system, sans-serif; direction: rtl; background: rgba(255,255,255,0.94); backdrop-filter: blur(16px); border: 1.5px solid rgba(13,148,136,0.28); border-radius: 24px; padding: 12px 16px; box-shadow: 0 18px 40px -12px rgba(15,23,42,0.22); min-width: 240px; max-width: 290px; color: #0f172a; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
    .brand { font-weight: 800; font-size: 13px; color: #0f766e; }
    .badge { font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: rgba(13,148,136,0.12); color: #0f766e; }
    .cv { font-size: 11.5px; color: #475569; margin-bottom: 10px; background: rgba(240,253,250,0.85); padding: 6px 10px; border-radius: 12px; }
    .btn { width: 100%; border: none; border-radius: 999px; padding: 9px 14px; font-weight: 700; font-size: 12.5px; cursor: pointer; background: linear-gradient(135deg, #0d9488, #ff4f79); color: #fff; box-shadow: 0 6px 16px -4px rgba(13,148,136,0.35); }
    .btn:hover { filter: brightness(1.05); }
    .status { font-size: 11px; color: #0f766e; margin-top: 7px; text-align: center; min-height: 15px; }
    .sec { font-size: 10px; color: #64748b; margin-top: 6px; text-align: center; }
  `;
  const hud = document.createElement("div"); hud.className = "hud";
  const top = document.createElement("div"); top.className = "top";
  const brand = document.createElement("span"); brand.className = "brand"; brand.textContent = "🎯 Job Radar Pro";
  const badge = document.createElement("span"); badge.className = "badge"; badge.textContent = atsName;
  top.append(brand, badge);

  const cvBox = document.createElement("div"); cvBox.className = "cv"; cvBox.textContent = "טוען פרופיל מאובטח...";
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn"; btn.textContent = "⚡ מלא טופס בבדיקה ידנית";
  const status = document.createElement("div"); status.className = "status";
  const sec = document.createElement("div"); sec.className = "sec"; sec.textContent = "🛡️ Shadow DOM מאובטח • ללא שליחה אוטומטית";
  hud.append(top, cvBox, btn, status, sec);
  shadow.append(style, hud);
  document.documentElement.appendChild(host);

  let cachedProfile = null;
  chrome.storage.local.get(["jr_profile_v98"], (res) => {
    cachedProfile = res.jr_profile_v98 || null;
    if (cachedProfile && cachedProfile.full_name) {
      cvBox.textContent = cachedProfile.recommended_cv
        ? `📄 קו"ח מומלץ: ${cachedProfile.recommended_cv}`
        : `👤 פרופיל מסונכרן: ${cachedProfile.full_name}`;
    } else {
      cvBox.textContent = "פתח את אתר Job Radar לסנכרון פרופיל חד-פעמי.";
    }
  });

  btn.addEventListener("click", () => {
    if (!cachedProfile) {
      status.textContent = "⚠️ אין פרופיל שמור עדיין — לחץ סנכרון באתר.";
      return;
    }
    const n = smartFill(cachedProfile);
    status.textContent = n > 0
      ? `✅ מולאו ${n} שדות! בדוק ולחץ Submit ידנית.`
      : "ℹ️ לא נמצאו שדות ריקים למילוי בעמוד זה.";
  });
})();
