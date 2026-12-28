// Job Radar Copilot Pro v10.2 — LinkedIn Safe Assist Bundle (NO Auto-Submit, NO Scraping, Non-Intrusive Pill)
(() => {
  if (window.self !== window.top) return;
  if (document.getElementById("jr-li-v10-host")) return;
  const SHARED = globalThis.JR_SHARED_V10;

  function extractLinkedInJob() {
    const q = (sels) => {
      for (const s of sels) {
        const el = document.querySelector(s);
        if (el && el.textContent && el.textContent.trim()) return el.textContent.trim();
      }
      return "";
    };
    const title = q([
      ".job-details-jobs-unified-top-card__job-title h1",
      ".job-details-jobs-unified-top-card__job-title",
      ".top-card-layout__title",
      "h1"
    ]);
    const company = q([
      ".job-details-jobs-unified-top-card__company-name a",
      ".job-details-jobs-unified-top-card__company-name",
      ".topcard__org-name-link"
    ]);
    const location = q([
      ".job-details-jobs-unified-top-card__primary-description-container span",
      ".topcard__flavor--bullet"
    ]);
    const description = q([
      "#job-details",
      ".jobs-description-content__text",
      ".show-more-less-html__markup"
    ]).slice(0, 12000);

    return {
      url: SHARED ? SHARED.cleanJobUrl(window.location.href) : window.location.href,
      raw_url: window.location.href,
      title: title || document.title.replace(/\s*\|\s*LinkedIn.*$/i, "").trim(),
      company: company || "LinkedIn Employer",
      location: location || "Israel",
      description,
      source: "LinkedIn Clipper"
    };
  }

  // Closed Shadow DOM minimal safety pill — zero innerHTML
  const host = document.createElement("div");
  host.id = "jr-li-v10-host";
  host.setAttribute("data-jr-hud", "linkedin");
  host.style.cssText = "position:fixed;bottom:20px;left:20px;z-index:2147483647;pointer-events:none;";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    .wrap{pointer-events:auto;font-family:system-ui,-apple-system,sans-serif;direction:rtl;color:#102027}
    .pill{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 13px;border-radius:999px;background:rgba(255,255,255,0.96);backdrop-filter:blur(14px);border:1.5px solid rgba(13,148,136,0.34);box-shadow:0 12px 28px -10px rgba(15,23,42,0.22);cursor:pointer;font-size:11.5px;font-weight:800;color:#0f766e}
    .card{display:none;background:rgba(255,255,255,0.97);backdrop-filter:blur(16px);border:1.5px solid rgba(13,148,136,0.3);border-radius:22px;padding:13px 14px;box-shadow:0 16px 36px -12px rgba(15,23,42,0.24);width:292px}
    .hdr{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}
    .brand{display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:12.5px;color:#0f766e}
    .mascot{width:24px;height:24px;border-radius:8px;object-fit:cover;box-shadow:0 2px 6px rgba(15,23,42,0.16)}
    .lock{font-size:10px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(239,68,68,0.12);color:#be123c}
    .minbtn{border:none;background:rgba(15,23,42,0.06);color:#526770;border-radius:8px;width:24px;height:24px;cursor:pointer;font-weight:800}
    .warn{display:none;font-size:11px;font-weight:700;padding:7px 9px;border-radius:12px;background:rgba(245,158,11,0.15);color:#92400e;margin-bottom:8px;line-height:1.35}
    .note{font-size:10.5px;color:#526770;margin-bottom:9px;line-height:1.4}
    .btn{width:100%;border:none;border-radius:999px;padding:9px 12px;font-weight:700;font-size:12px;cursor:pointer;background:linear-gradient(135deg,#0d9488,#059669);color:#fff}
    .btn:hover{filter:brightness(1.06)}
    .st{font-size:11px;color:#0f766e;margin-top:6px;text-align:center;min-height:14px}
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";

  const pill = document.createElement("div");
  pill.className = "pill";
  const pillImg = document.createElement("img");
  pillImg.className = "mascot";
  pillImg.src = chrome.runtime.getURL("icons/icon48.png");
  pillImg.alt = "";
  const pillLbl = document.createElement("span");
  pillLbl.textContent = "Job Radar • LinkedIn ▾";
  pill.append(pillImg, pillLbl);

  const card = document.createElement("div");
  card.className = "card";

  const hdr = document.createElement("div");
  hdr.className = "hdr";
  const brand = document.createElement("span");
  brand.className = "brand";
  const mascotImg = document.createElement("img");
  mascotImg.className = "mascot";
  mascotImg.src = chrome.runtime.getURL("icons/icon48.png");
  mascotImg.alt = "";
  const brandTxt = document.createElement("span");
  brandTxt.textContent = "Job Radar v10.2";
  brand.append(mascotImg, brandTxt);
  const rightGrp = document.createElement("div");
  rightGrp.style.cssText = "display:flex;align-items:center;gap:4px";
  const lock = document.createElement("span");
  lock.className = "lock";
  lock.textContent = "🔒 Safe Lock";
  const minBtn = document.createElement("button");
  minBtn.type = "button";
  minBtn.className = "minbtn";
  minBtn.textContent = "—";
  rightGrp.append(lock, minBtn);
  hdr.append(brand, rightGrp);

  const warn = document.createElement("div");
  warn.className = "warn";

  const note = document.createElement("div");
  note.className = "note";
  note.textContent = "מצב 3 (שליחה אוטומטית) חסום ב-LinkedIn להגנת החשבון. שמור משרה ל-Job Radar או המשך להגשה ידנית.";

  const clipBtn = document.createElement("button");
  clipBtn.type = "button";
  clipBtn.className = "btn";
  clipBtn.textContent = "📋 שמור משרה ל-Job Radar";

  const status = document.createElement("div");
  status.className = "st";

  card.append(hdr, warn, note, clipBtn, status);
  wrap.append(pill, card);
  shadow.append(style, wrap);
  document.documentElement.appendChild(host);

  pill.addEventListener("click", () => { pill.style.display = "none"; card.style.display = "block"; });
  minBtn.addEventListener("click", () => { card.style.display = "none"; pill.style.display = "inline-flex"; });

  function syncLinkedInVisibility() {
    chrome.storage.local.get(["jr_settings_v10"], (st) => {
      const cfg = st.jr_settings_v10 || {};
      const muted = Array.isArray(cfg.mutedHosts) && cfg.mutedHosts.includes(window.location.hostname.toLowerCase());
      host.style.display = (cfg.hideHudCompletely || muted) ? "none" : "block";
    });
  }
  syncLinkedInVisibility();
  try {
    chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.jr_settings_v10) syncLinkedInVisibility(); });
  } catch {}

  function checkDuplicate() {
    const job = extractLinkedInJob();
    chrome.runtime.sendMessage({
      type: "JR_CHECK_DUPLICATE",
      url: job.url,
      company: job.company,
      title: job.title
    }, (res) => {
      if (res && res.duplicate) {
        warn.style.display = "block";
        warn.textContent = `⚠️ כבר הגשת למשרה זו (${res.applied_at || "בעבר"}${res.sent_cv ? " • קו\"ח: " + res.sent_cv : ""})`;
      } else {
        warn.style.display = "none";
      }
    });
  }

  checkDuplicate();
  let lastHref = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;
      setTimeout(checkDuplicate, 600);
    }
  }, 1500);

  clipBtn.addEventListener("click", () => {
    const job = extractLinkedInJob();
    clipBtn.disabled = true;
    status.textContent = "⏳ שומר ל-Job Radar...";
    chrome.runtime.sendMessage({ type: "JR_CLIP_JOB", job }, (res) => {
      clipBtn.disabled = false;
      status.textContent = res?.ok ? "✅ המשרה נשמרה ל-Job Radar!" : "⚠️ נשמר בתור מקומי לסנכרון.";
    });
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "JR_SCRAPE_FOR_CLIP") {
      sendResponse({ ok: true, job: extractLinkedInJob() });
    }
  });
})();
