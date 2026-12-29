// Job Radar Copilot Pro v10.2 — Closed Shadow DOM Floating HUD (Non-Intrusive + Instant Autofill Toggle)
(() => {
  if (globalThis.__JR_ATS_LOADED_V10) return;
  globalThis.__JR_ATS_LOADED_V10 = true;
  const SHARED = globalThis.JR_SHARED_V10;
  const ENGINE = globalThis.JR_ENGINE_V10;
  if (!SHARED || !ENGINE) return;

  const IS_TOP = window.self === window.top;
  const ats = ENGINE.detectAts(window.location.hostname);

  // Guard non-form subframes
  if (!IS_TOP) {
    const fieldCount = document.querySelectorAll("form, input, textarea, select").length;
    if (fieldCount < 2 && !document.querySelector("[data-comeet-embed], #application_form, #grnhse_app")) {
      return;
    }
  }

  // Register frame with background coordinator
  try {
    chrome.runtime.sendMessage({
      type: "JR_FRAME_READY",
      isTop: IS_TOP,
      ats: ats.id,
      url: window.location.href,
      fieldCount: document.querySelectorAll("input, textarea, select").length
    });
  } catch {}

  let stateCache = {
    profile: null,
    qa_bank: SHARED.DEFAULT_QA_BANK,
    settings: SHARED.DEFAULT_SETTINGS,
    active_context: null,
    cv_record: null,
    batch_meta: null,
    duplicate_warning: null
  };

  let reviewElements = [];
  let reviewCursor = 0;
  let mode3Timer = null;

  async function loadExtensionState() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: "JR_GET_ACTIVE_CONTEXT",
        url: SHARED.cleanJobUrl(window.location.href),
        ats: ats.id,
        title: document.title
      }, (resp) => {
        if (resp && resp.ok) {
          stateCache = {
            profile: resp.profile || null,
            qa_bank: Array.isArray(resp.qa_bank) && resp.qa_bank.length ? resp.qa_bank : SHARED.DEFAULT_QA_BANK,
            settings: { ...SHARED.DEFAULT_SETTINGS, ...(resp.settings || {}) },
            active_context: resp.active_context || null,
            cv_record: resp.cv_record || null,
            batch_meta: resp.batch_meta || null,
            duplicate_warning: resp.duplicate_warning || null
          };
        }
        resolve(stateCache);
      });
    });
  }

  // Listen for cross-frame fill / clip commands from background
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== "object") return;
  if (msg.type === "JR_EXEC_FILL") {
    loadExtensionState().then(async (st) => {
      if (st.settings?.autofillEnabled === false && !msg.forceFill) {
        sendResponse({ ok: false, disabled: true, filled: 0, review: 0, honeypotsSkipped: 0 });
        return;
      }
        const captcha = ENGINE.detectCaptchaWall();
        if (captcha.detected) {
          sendResponse({ ok: false, captcha: captcha.provider, filled: 0, review: 0, honeypotsSkipped: 0 });
          return;
        }
        const jobCtx = st.active_context || ENGINE.extractClippedJob();
        const rep = await ENGINE.runSmartFill({
          profile: st.profile,
          qaBank: st.qa_bank,
          settings: st.settings,
          jobCtx,
          cvRecord: st.cv_record,
          fastMode: Boolean(msg.fastMode)
        });
        reviewElements = rep.reviewElements || [];
        reviewCursor = 0;

        let subFilled = 0, subReview = 0, subHoney = 0, subCv = false;
        if (IS_TOP && !msg.fromSubframeBroadcast) {
          await new Promise((res) => {
            chrome.runtime.sendMessage({ type: "JR_BROADCAST_SUBFRAME_FILL" }, (r) => {
              if (r) {
                subFilled = r.filled || 0;
                subReview = r.review || 0;
                subHoney = r.honeypotsSkipped || 0;
                subCv = Boolean(r.cvAttached);
              }
              res();
            });
          });
        }
        sendResponse({
          ok: true,
          filled: rep.filled + subFilled,
          review: rep.review + subReview,
          honeypotsSkipped: rep.honeypotsSkipped + subHoney,
          cvAttached: rep.cvAttached || subCv
        });
      });
      return true;
    }
    if (msg.type === "JR_SCRAPE_FOR_CLIP") {
      sendResponse({ ok: true, job: ENGINE.extractClippedJob() });
      return;
    }
    if (msg.type === "JR_OPEN_HUD") {
      loadExtensionState().then((st) => {
        if (st.settings?.hideHudCompletely) {
          st.settings.hideHudCompletely = false;
        }
        userManuallyExpanded = true;
        refreshHudUI();
        pill.style.display = "none";
        drawer.style.display = "block";
        host.style.display = "block";
        sendResponse({ ok: true });
      });
      return true;
    }
  });

  // Only mount HUD in top frame OR inside an embedded Comeet/Greenhouse/Ashby iframe whose parent is an external company site
  if (!IS_TOP && !["comeet", "greenhouse", "ashby"].includes(ats.id)) return;
  if (document.getElementById("jr-v10-host")) return;

  // Build Closed Shadow DOM HUD (Zero innerHTML XSS!)
  const host = document.createElement("div");
  host.id = "jr-v10-host";
  host.setAttribute("data-jr-hud", "1");
  host.style.cssText = "position:fixed;bottom:20px;left:20px;z-index:2147483647;pointer-events:none;";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    *{box-sizing:border-box}
    .wrap{pointer-events:auto;font-family:"Heebo","Rubik",system-ui,-apple-system,sans-serif;direction:rtl;color:#102027}
    .pill{display:none;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:999px;background:rgba(255,255,255,0.96);backdrop-filter:blur(16px);border:1.5px solid rgba(13,148,136,0.34);box-shadow:0 14px 32px -10px rgba(15,45,42,0.24);cursor:pointer;font-size:12px;font-weight:700}
    .drawer{width:316px;max-height:78vh;overflow-y:auto;background:rgba(255,255,255,0.96);backdrop-filter:blur(18px);border:1.5px solid rgba(13,148,136,0.3);border-radius:22px;padding:13px 14px;box-shadow:0 18px 42px -12px rgba(15,45,42,0.25)}
    .hdr{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:9px;cursor:grab;user-select:none}
    .brand{display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:13px;color:var(--jr-accent,#0f766e)}
    .mascot{width:24px;height:24px;border-radius:8px;object-fit:cover;box-shadow:0 2px 6px rgba(15,23,42,0.16)}
    .chips{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
    .chip{font-size:10px;font-weight:700;padding:3px 7px;border-radius:999px;background:rgba(13,148,136,0.12);color:#0f766e}
    .chip.amber{background:rgba(245,158,11,0.15);color:#b45309}
    .chip.red{background:rgba(239,68,68,0.13);color:#be123c}
    .chip.green{background:rgba(16,185,129,0.14);color:#047857}
    .iconbtn{border:none;background:rgba(15,23,42,0.06);color:#526770;border-radius:8px;width:24px;height:24px;cursor:pointer;font-weight:700;font-size:11px}
    .banner{display:none;font-size:11px;font-weight:700;padding:8px 10px;border-radius:12px;margin-bottom:8px;line-height:1.4}
    .banner.red{background:rgba(239,68,68,0.12);color:#be123c;border:1px solid rgba(239,68,68,0.25)}
    .banner.amber{background:rgba(245,158,11,0.14);color:#92400e;border:1px solid rgba(245,158,11,0.28)}
    .cvcard{background:#f2f7f5;border-radius:13px;padding:8px 10px;margin-bottom:9px;font-size:11px;color:#334155;display:flex;flex-direction:column;gap:4px}
    .kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:9px}
    .kpi{font-size:10.5px;font-weight:700;text-align:center;padding:5px 4px;border-radius:10px;background:rgba(15,23,42,0.05);color:#526770}
    .kpi.g{background:rgba(16,185,129,0.12);color:#047857}
    .kpi.y{background:rgba(245,158,11,0.14);color:#b45309;cursor:pointer}
    .cta{width:100%;border:none;border-radius:999px;padding:10px 14px;font-weight:800;font-size:12.5px;cursor:pointer;background:linear-gradient(135deg,#0d9488 0%,#059669 52%,#ff4f79 100%);color:#fff;box-shadow:0 8px 18px -6px rgba(13,148,136,0.4)}
    .cta:disabled{opacity:0.65;cursor:not-allowed}
    .row{display:flex;gap:6px;margin-top:7px}
    .subbtn{flex:1;border:1px solid rgba(15,23,42,0.1);background:#fff;color:#102027;border-radius:999px;padding:7px 8px;font-size:11px;font-weight:700;cursor:pointer}
    .subbtn:hover{background:#f2f7f5}
    .batch{display:none;margin-top:8px;padding:8px 10px;border-radius:12px;background:rgba(13,148,136,0.08);border:1px solid rgba(13,148,136,0.2)}
    .prog{height:5px;border-radius:99px;background:rgba(15,23,42,0.08);overflow:hidden;margin:5px 0 7px}
    .progfill{height:100%;background:linear-gradient(90deg,#0d9488,#ff4f79);width:0%}
    .learn{display:none;margin-top:8px;padding:8px 10px;border-radius:12px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);font-size:11px}
    .autoBar{display:none;margin-top:8px;padding:8px 10px;border-radius:12px;background:rgba(255,79,121,0.1);border:1px solid rgba(255,79,121,0.3);font-size:11px;font-weight:700;color:#be123c;text-align:center}
    .st{font-size:11px;color:#0f766e;margin-top:7px;text-align:center;min-height:15px}
    .foot{font-size:9.5px;color:#64748b;margin-top:6px;text-align:center}
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";

  // Collapsed Pill
  const pill = document.createElement("div");
  pill.className = "pill";
  const pillMascot = document.createElement("img");
  pillMascot.className = "mascot";
  pillMascot.src = chrome.runtime.getURL("icons/icon48.png");
  pillMascot.alt = "";
  const pillText = document.createElement("span");
  pillText.textContent = `Job Radar • ${ats.label} ▾`;
  pill.append(pillMascot, pillText);

  // Expanded Drawer
  const drawer = document.createElement("div");
  drawer.className = "drawer";

  const hdr = document.createElement("div");
  hdr.className = "hdr";
  const brand = document.createElement("span");
  brand.className = "brand";
  const hdrMascot = document.createElement("img");
  hdrMascot.className = "mascot";
  hdrMascot.src = chrome.runtime.getURL("icons/icon48.png");
  hdrMascot.alt = "";
  const brandTxt = document.createElement("span");
  brandTxt.textContent = "Job Radar v10.8";
  brand.append(hdrMascot, brandTxt);
  const chips = document.createElement("div");
  chips.className = "chips";
  const atsBadge = document.createElement("span");
  atsBadge.className = "chip";
  atsBadge.textContent = ats.label;
  const dialBadge = document.createElement("span");
  dialBadge.className = "chip";
  dialBadge.textContent = "מצב 1 • Copilot";
  const minBtn = document.createElement("button");
  minBtn.type = "button";
  minBtn.className = "iconbtn";
  minBtn.textContent = "—";
  minBtn.setAttribute("aria-label", "מזער");
  chips.append(atsBadge, dialBadge, minBtn);
  hdr.append(brand, chips);

  const captchaBanner = document.createElement("div");
  captchaBanner.className = "banner red";
  const dupBanner = document.createElement("div");
  dupBanner.className = "banner amber";

  const cvCard = document.createElement("div");
  cvCard.className = "cvcard";
  const cvTitle = document.createElement("div");
  cvTitle.textContent = "📄 טוען פרופיל וקו\"ח...";
  const cvStatus = document.createElement("div");
  cvStatus.style.fontWeight = "700";
  cvCard.append(cvTitle, cvStatus);

  const kpis = document.createElement("div");
  kpis.className = "kpis";
  const kpiGreen = document.createElement("div");
  kpiGreen.className = "kpi g";
  kpiGreen.textContent = "✅ 0 מולאו";
  const kpiYellow = document.createElement("div");
  kpiYellow.className = "kpi y";
  kpiYellow.textContent = "⚠️ 0 לבדיקה";
  const kpiHoney = document.createElement("div");
  kpiHoney.className = "kpi";
  kpiHoney.textContent = "🍯 0 מלכודות";
  kpis.append(kpiGreen, kpiYellow, kpiHoney);

  const fillBtn = document.createElement("button");
  fillBtn.type = "button";
  fillBtn.className = "cta";
  fillBtn.textContent = "⚡ מלא טופס (Copilot)";

  const autoBar = document.createElement("div");
  autoBar.className = "autoBar";
  const autoText = document.createElement("div");
  const autoCancelBtn = document.createElement("button");
  autoCancelBtn.type = "button";
  autoCancelBtn.className = "subbtn";
  autoCancelBtn.style.marginTop = "6px";
  autoCancelBtn.textContent = "✋ בטל שליחה אוטומטית";
  autoBar.append(autoText, autoCancelBtn);

  const row = document.createElement("div");
  row.className = "row";
  const clipBtn = document.createElement("button");
  clipBtn.type = "button";
  clipBtn.className = "subbtn";
  clipBtn.textContent = "📋 שמור ל-Job Radar";
  const markBtn = document.createElement("button");
  markBtn.type = "button";
  markBtn.className = "subbtn";
  markBtn.textContent = "✅ סמן שהוגש";
  row.append(clipBtn, markBtn);

  const quietRow = document.createElement("div");
  quietRow.className = "row";
  const toggleAfBtn = document.createElement("button");
  toggleAfBtn.type = "button";
  toggleAfBtn.className = "subbtn";
  toggleAfBtn.textContent = "⏸️ כבה השלמה";
  const muteSiteBtn = document.createElement("button");
  muteSiteBtn.type = "button";
  muteSiteBtn.className = "subbtn";
  muteSiteBtn.textContent = "🔇 אל תקפוץ פה";
  quietRow.append(toggleAfBtn, muteSiteBtn);

  const qaQuickRow = document.createElement("div");
  qaQuickRow.className = "row";
  const toggleQaBtn = document.createElement("button");
  toggleQaBtn.type = "button";
  toggleQaBtn.className = "subbtn";
  toggleQaBtn.textContent = "💬 העתק תשובות מהירות";
  qaQuickRow.append(toggleQaBtn);

  const qaDrawer = document.createElement("div");
  qaDrawer.style.cssText = "display:none;margin-top:8px;max-height:190px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:7px;";

  // Batch Runner Bar
  const batchBox = document.createElement("div");
  batchBox.className = "batch";
  const batchLbl = document.createElement("div");
  batchLbl.style.fontSize = "11px";
  batchLbl.style.fontWeight = "700";
  const prog = document.createElement("div");
  prog.className = "prog";
  const progFill = document.createElement("div");
  progFill.className = "progfill";
  prog.append(progFill);
  const batchRow = document.createElement("div");
  batchRow.className = "row";
  const batchNextBtn = document.createElement("button");
  batchNextBtn.type = "button";
  batchNextBtn.className = "subbtn";
  batchNextBtn.textContent = "◀ הבא בתור";
  const batchStopBtn = document.createElement("button");
  batchStopBtn.type = "button";
  batchStopBtn.className = "subbtn";
  batchStopBtn.textContent = "✕ סיים סבב";
  batchRow.append(batchNextBtn, batchStopBtn);
  batchBox.append(batchLbl, prog, batchRow);

  // Learn-As-You-Apply Prompt
  const learnBox = document.createElement("div");
  learnBox.className = "learn";
  const learnText = document.createElement("div");
  const learnRow = document.createElement("div");
  learnRow.className = "row";
  const learnSaveBtn = document.createElement("button");
  learnSaveBtn.type = "button";
  learnSaveBtn.className = "subbtn";
  learnSaveBtn.textContent = "💾 שמור לבנק השאלות";
  const learnDismissBtn = document.createElement("button");
  learnDismissBtn.type = "button";
  learnDismissBtn.className = "subbtn";
  learnDismissBtn.textContent = "התעלם";
  learnRow.append(learnSaveBtn, learnDismissBtn);
  learnBox.append(learnText, learnRow);

  const status = document.createElement("div");
  status.className = "st";
  const foot = document.createElement("div");
  foot.className = "foot";
  foot.textContent = "🛡️ Shadow DOM סגור • 6 שכבות הגנת Anti-Bot";

  drawer.append(hdr, captchaBanner, dupBanner, cvCard, kpis, fillBtn, autoBar, row, quietRow, qaQuickRow, qaDrawer, batchBox, learnBox, status, foot);
  wrap.append(pill, drawer);
  shadow.append(style, wrap);
  document.documentElement.appendChild(host);

  // Start collapsed by default until settings hydrate so HUD NEVER jumps over the page!
  drawer.style.display = "none";
  pill.style.display = "inline-flex";
  let userManuallyExpanded = false;

  // Collapse / Expand
  minBtn.addEventListener("click", () => {
    userManuallyExpanded = false;
    drawer.style.display = "none";
    pill.style.display = "inline-flex";
  });
  pill.addEventListener("click", () => {
    userManuallyExpanded = true;
    pill.style.display = "none";
    drawer.style.display = "block";
  });

  toggleAfBtn.addEventListener("click", () => {
    const nextOn = stateCache.settings?.autofillEnabled === false;
    chrome.runtime.sendMessage({ type: "JR_UPDATE_SETTINGS", settings: { autofillEnabled: nextOn } }, () => {
      stateCache.settings = { ...stateCache.settings, autofillEnabled: nextOn };
      refreshHudUI();
      status.textContent = nextOn ? "✅ השלמה אוטומטית הופעלה" : "⏸️ השלמה כבויה — לא נמלא אוטומטית";
    });
  });

  muteSiteBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_MUTE_HOST", host: window.location.hostname }, () => {
      host.style.display = "none";
    });
  });

  toggleQaBtn.addEventListener("click", async () => {
    if (qaDrawer.style.display === "block") {
      qaDrawer.style.display = "none";
      return;
    }
    await loadExtensionState();
    qaDrawer.replaceChildren();
    const p = stateCache.profile || {};
    const jobCtx = stateCache.active_context || ENGINE.extractClippedJob();
    const quickItems = [
      ["שם מלא (EN)", p.full_name_en || p.full_name],
      ["שם מלא (HE)", p.full_name_he || p.full_name],
      ["אימייל", p.email],
      ["טלפון", p.phone],
      ["עיר", p.city],
      ["LinkedIn", p.linkedin],
      ["GitHub", p.github],
      ["מוסד / תואר", [p.university, p.degree].filter(Boolean).join(" — ")],
      ["זמינות / הודעה מוקדמת", p.notice_period || p.availability],
      ["שירות צבאי", p.military_service],
      ["ציפיות שכר", p.salary_expect],
      ["פתיח מותאם למשרה", SHARED.interpolateTemplate(p.intro_template || "", p, jobCtx)]
    ].filter(([, v]) => v && String(v).trim());

    if (!quickItems.length) {
      const em = document.createElement("div");
      em.style.cssText = "font-size:11px;color:#64748b;text-align:center;padding:6px;";
      em.textContent = "השלם פרטים בלשונית 'שאלות' בתוסף כדי להעתיק תשובות כאן בלחיצה.";
      qaDrawer.append(em);
    } else {
      quickItems.forEach(([lbl, val]) => {
        const line = document.createElement("div");
        line.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-bottom:1px solid #e2e8f0;font-size:10.5px;";
        const txt = document.createElement("div");
        txt.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;";
        const b = document.createElement("b");
        b.textContent = lbl + ": ";
        const sp = document.createElement("span");
        sp.textContent = String(val).slice(0, 60);
        txt.append(b, sp);
        const cp = document.createElement("button");
        cp.type = "button";
        cp.style.cssText = "border:1px solid #cbd5e1;background:#fff;border-radius:7px;padding:2px 7px;font-size:10px;font-weight:700;cursor:pointer;";
        cp.textContent = "📋";
        cp.addEventListener("click", () => {
          navigator.clipboard?.writeText(String(val)).then(() => {
            status.textContent = `📋 הועתק: ${lbl}`;
          }).catch(() => {
            status.textContent = `⚠️ לא ניתן להעתיק אוטומטית`;
          });
        });
        line.append(txt, cp);
        qaDrawer.append(line);
      });
    }
    qaDrawer.style.display = "block";
  });

  // Click yellow KPI to scroll through needs-review fields
  kpiYellow.addEventListener("click", () => {
    if (!reviewElements.length) return;
    const target = reviewElements[reviewCursor % reviewElements.length];
    reviewCursor++;
    try {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.focus();
    } catch {}
  });

  function cancelMode3Countdown(reason) {
    if (mode3Timer) {
      clearInterval(mode3Timer);
      mode3Timer = null;
    }
    autoBar.style.display = "none";
    if (reason) status.textContent = reason;
  }
  autoCancelBtn.addEventListener("click", () => cancelMode3Countdown("✋ שליחה אוטומטית בוטלה — תוכל לבדוק ולשלוח ידנית."));

  const MOOD_ACCENTS = {
    calm: "#0f766e", fun: "#ec4899", art: "#c2410c", work: "#1e3a8a", people: "#b45309", mix: "#8b5cf6", company: "#0284c7"
  };

  function refreshHudUI() {
    const st = stateCache;
    const cfg = st.settings || {};
    const curHost = window.location.hostname.toLowerCase();
    const muted = Array.isArray(cfg.mutedHosts) && cfg.mutedHosts.includes(curHost);
    if (cfg.hideHudCompletely || muted) {
      host.style.display = "none";
      return;
    }
    host.style.display = "block";

    const accent = MOOD_ACCENTS[cfg.uiMood] || "#0f766e";
    drawer.style.setProperty("--jr-accent", accent);
    drawer.style.borderColor = accent + "55";
    pill.style.borderColor = accent + "66";

    const afOn = cfg.autofillEnabled !== false;
    const dial = cfg.automationDial || "copilot";
    toggleAfBtn.textContent = afOn ? "⏸️ כבה השלמה" : "▶️ הפעל השלמה";
    fillBtn.disabled = !afOn;

    if (!afOn) {
      dialBadge.textContent = "⏸️ השלמה כבויה";
      dialBadge.className = "chip amber";
      fillBtn.textContent = "⏸️ השלמה כבויה (הפעל בתוסף)";
      pillText.textContent = `Job Radar • מושהה ▾`;
      if (!userManuallyExpanded) { drawer.style.display = "none"; pill.style.display = "inline-flex"; }
    } else if (dial === "observer") {
      dialBadge.textContent = "מצב 0 • תצפית";
      dialBadge.className = "chip green";
      fillBtn.textContent = "👁️ מצב תצפית (לחץ למילוי ידני)";
      pillText.textContent = `Job Radar • ${ats.label} ▾`;
      if (!userManuallyExpanded) { drawer.style.display = "none"; pill.style.display = "inline-flex"; }
    } else if (dial === "safe_auto" && cfg.mode3Enabled && SHARED.MODE3_ALLOWED_ATS.includes(ats.id)) {
      dialBadge.textContent = "מצב 3 • Auto בטוח";
      dialBadge.className = "chip red";
      fillBtn.textContent = "⚡ מלא טופס (Auto בטוח)";
      pillText.textContent = `Job Radar • ${ats.label} ▾`;
      if (!cfg.hudStartCollapsed && !userManuallyExpanded) { pill.style.display = "none"; drawer.style.display = "block"; }
    } else if (dial === "batch" || st.batch_meta) {
      dialBadge.textContent = "מצב 2 • Batch";
      dialBadge.className = "chip amber";
      fillBtn.textContent = "⚡ מלא טופס (Batch)";
      pillText.textContent = `Job Radar • Batch ▾`;
      if (st.batch_meta?.active || !cfg.hudStartCollapsed) { pill.style.display = "none"; drawer.style.display = "block"; }
    } else {
      dialBadge.textContent = "מצב 1 • Copilot";
      dialBadge.className = "chip";
      fillBtn.textContent = "⚡ מלא טופס (Copilot)";
      pillText.textContent = `Job Radar • ${ats.label} ▾`;
      if (!cfg.hudStartCollapsed && !userManuallyExpanded) { pill.style.display = "none"; drawer.style.display = "block"; }
    }

    const captcha = ENGINE.detectCaptchaWall();
    if (captcha.detected) {
      captchaBanner.style.display = "block";
      captchaBanner.textContent = `🛑 זוהה ${captcha.provider} — אוטומציה הופסקה. השלם ידנית והמשך.`;
      cancelMode3Countdown();
    } else {
      captchaBanner.style.display = "none";
    }

    if (st.duplicate_warning) {
      dupBanner.style.display = "block";
      dupBanner.textContent = `⚠️ כבר הגשת למשרה זו (${st.duplicate_warning.applied_at || "בעבר"}${st.duplicate_warning.sent_cv ? " • קו\"ח: " + st.duplicate_warning.sent_cv : ""})`;
    } else {
      dupBanner.style.display = "none";
    }

    if (st.profile && st.profile.full_name) {
      const recCv = st.active_context?.recommended_cv || st.profile.recommended_cv;
      cvTitle.textContent = recCv ? `📄 קו"ח מומלץ: ${recCv}` : `👤 פרופיל מסונכרן: ${st.profile.full_name}`;
      cvStatus.textContent = st.cv_record?.base64 ? `📎 PDF במטמון מהיר (${st.cv_record.source === "drive" ? "Drive" : "מקומי"}) — יצורף אוטומטית` : "📭 PDF לא במטמון — הורד מ-Drive או העלה בלשונית הגשה";
    } else {
      cvTitle.textContent = "פתח את אתר Job Radar לסנכרון פרופיל חד-פעמי.";
      cvStatus.textContent = "";
    }

    if (st.batch_meta && st.batch_meta.active) {
      batchBox.style.display = "block";
      const idx = (st.batch_meta.index || 0) + 1;
      const tot = st.batch_meta.total || 1;
      batchLbl.textContent = `🚀 סבב הגשות פעיל: ${idx}/${tot}`;
      progFill.style.width = `${Math.round((idx / tot) * 100)}%`;
      batchNextBtn.textContent = idx < tot ? `◀ הבא בתור (${idx + 1}/${tot})` : "🏁 סיים סבב";
    } else {
      batchBox.style.display = "none";
    }
  }

  // Primary Fill Action (respects Master Autofill ON/OFF + 6-Layer Anti-Bot Mode 3 Countdown)
  fillBtn.addEventListener("click", async () => {
    cancelMode3Countdown();
    await loadExtensionState();
    refreshHudUI();

    if (stateCache.settings?.autofillEnabled === false) {
      status.textContent = "⏸️ ההשלמה האוטומטית כבויה — הפעל אותה במתג העליון בתוסף.";
      return;
    }

    if (!stateCache.profile || !stateCache.profile.full_name) {
      status.textContent = "⚠️ אין פרופיל שמור עדיין — לחץ סנכרון באתר Job Radar.";
      return;
    }
    const captcha = ENGINE.detectCaptchaWall();
    if (captcha.detected) {
      status.textContent = `🛑 זוהה ${captcha.provider} — עצירה לבדיקה ידנית.`;
      return;
    }

    fillBtn.disabled = true;
    fillBtn.textContent = "⏳ ממלא טופס בקצב אנושי...";
    const jobCtx = stateCache.active_context || ENGINE.extractClippedJob();

    const rep = await ENGINE.runSmartFill({
      profile: stateCache.profile,
      qaBank: stateCache.qa_bank,
      settings: stateCache.settings,
      jobCtx,
      cvRecord: stateCache.cv_record,
      fastMode: false
    });
    reviewElements = rep.reviewElements || [];
    reviewCursor = 0;

    // Also trigger embedded iframes if top frame
    let subFilled = 0;
    let subReview = 0;
    let subHoney = 0;
    let subCv = false;
    if (IS_TOP) {
      await new Promise((res) => {
        chrome.runtime.sendMessage({ type: "JR_BROADCAST_SUBFRAME_FILL" }, (r) => {
          if (r) {
            subFilled = r.filled || 0;
            subReview = r.review || 0;
            subHoney = r.honeypotsSkipped || 0;
            subCv = Boolean(r.cvAttached);
          }
          res();
        });
      });
    }

    const totFilled = rep.filled + subFilled;
    const totReview = rep.review + subReview;
    const totHoney = rep.honeypotsSkipped + subHoney;
    const cvAttached = rep.cvAttached || subCv;

    kpiGreen.textContent = `✅ ${totFilled} מולאו`;
    kpiYellow.textContent = `⚠️ ${totReview} לבדיקה`;
    kpiHoney.textContent = `🍯 ${totHoney} מלכודות`;
    if (cvAttached) cvStatus.textContent = "📎 קובץ הקו\"ח צורף אוטומטית!";

    fillBtn.disabled = false;
    fillBtn.textContent = "⚡ מלא טופס (Copilot)";
    status.textContent = totFilled > 0
      ? `✅ מולאו ${totFilled} שדות${totReview > 0 ? ` (${totReview} מסומנים בצהוב לבדיקה)` : ""}!`
      : "ℹ️ לא נמצאו שדות ריקים למילוי בעמוד זה.";

    // Mode 3 Safe Auto-Submit Gate (Strictly Direct ATS + Explicitly Enabled + 0 Yellow + 0 CAPTCHA + 100% Required + SW Token)
    const s = stateCache.settings || {};
    if (
      s.automationDial === "safe_auto" &&
      s.mode3Enabled === true &&
      SHARED.MODE3_ALLOWED_ATS.includes(ats.id) &&
      !stateCache.duplicate_warning &&
      (!s.requireZeroYellowForAuto || totReview === 0)
    ) {
      const cap2 = ENGINE.detectCaptchaWall();
      const gate = ENGINE.checkRequiredFieldsGate();
      if (!cap2.detected && gate.ok && gate.submitBtn) {
        chrome.runtime.sendMessage({
          type: "JR_REQUEST_SUBMIT_TOKEN",
          ats: ats.id,
          url: SHARED.cleanJobUrl(window.location.href)
        }, (tok) => {
          if (!tok || !tok.allowed) {
            status.textContent = `🛡️ הגנת Rate-Limit: ${tok?.reason || "המתן לפני שליחה אוטומטית"}.`;
            return;
          }
          let sec = 5;
          autoBar.style.display = "block";
          autoText.textContent = `🚀 מצב 3 (Direct ATS): שליחה מבוקרת בעוד ${sec} שניות...`;
          mode3Timer = setInterval(() => {
            sec--;
            if (sec > 0) {
              autoText.textContent = `🚀 מצב 3 (Direct ATS): שליחה מבוקרת בעוד ${sec} שניות...`;
            } else {
              cancelMode3Countdown();
              if (!ENGINE.detectCaptchaWall().detected) {
                gate.submitBtn.click();
                status.textContent = "✅ נשלח במצב 3 המבוקר! מעדכן CRM...";
                chrome.runtime.sendMessage({
                  type: "JR_MARK_APPLIED",
                  url: SHARED.cleanJobUrl(window.location.href),
                  job_id: stateCache.active_context?.job_id || "",
                  title: jobCtx.title,
                  company: jobCtx.company,
                  sent_cv: stateCache.cv_record?.filename || stateCache.profile?.recommended_cv || ""
                });
              }
            }
          }, 1000);
        });
      } else if (!gate.ok) {
        status.textContent = `⚠️ מצב 3 נעצר: חסרים שדות חובה (${gate.missing.slice(0, 2).join(", ") || "בדיקה ידנית"}).`;
      }
    }
  });

  // 1-Click Job Clipper
  clipBtn.addEventListener("click", () => {
    const job = ENGINE.extractClippedJob();
    clipBtn.disabled = true;
    status.textContent = "⏳ שומר משרה ל-Job Radar...";
    chrome.runtime.sendMessage({ type: "JR_CLIP_JOB", job }, (res) => {
      clipBtn.disabled = false;
      status.textContent = res?.ok ? "✅ המשרה נשמרה ל-Job Radar!" : "📋 נשמר בתור סנכרון מקומי.";
    });
  });

  // Manual Mark Applied -> Bi-Directional CRM Sync
  markBtn.addEventListener("click", () => {
    const jobCtx = stateCache.active_context || ENGINE.extractClippedJob();
    chrome.runtime.sendMessage({
      type: "JR_MARK_APPLIED",
      url: SHARED.cleanJobUrl(window.location.href),
      job_id: stateCache.active_context?.job_id || "",
      title: jobCtx.title,
      company: jobCtx.company,
      sent_cv: stateCache.cv_record?.filename || stateCache.profile?.recommended_cv || ""
    }, () => {
      status.textContent = "✅ סומן כ'הוגשה מועמדות' ב-Job Radar CRM!";
    });
  });

  // Batch Runner Buttons
  batchNextBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "NEXT" });
  });
  batchStopBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "JR_BATCH_ACTION", action: "CANCEL" }, () => {
      batchBox.style.display = "none";
      status.textContent = "⏹️ סבב ההגשות הופסק.";
    });
  });

  // Learn-As-You-Apply Loop (captures unrecognized non-sensitive manual answers on blur)
  let pendingLearn = null;
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (!el || !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
    if (el.getAttribute("data-jr-status") === "filled") return;
    if (ENGINE.isHoneypot(el) || ENGINE.isSensitiveField(el)) return;
    const val = el.tagName === "SELECT" ? (el.options[el.selectedIndex]?.textContent || el.value) : (el.type === "checkbox" ? String(el.checked) : el.value);
    if (!val || String(val).trim().length < 2 || String(val).length > 300) return;
    const label = ENGINE.getAssociatedLabel(el) || ENGINE.getGroupQuestionText(el);
    if (!label || label.length < 3) return;
    pendingLearn = {
      question: label.slice(0, 80),
      answer: String(val).trim(),
      controlType: el.tagName === "TEXTAREA" ? "textarea" : (el.tagName === "SELECT" ? "select" : (el.type || "text"))
    };
    learnText.textContent = `💡 תשובה חדשה זוהתה עבור "${pendingLearn.question}": "${pendingLearn.answer.slice(0, 45)}"`;
    learnBox.style.display = "block";
  }, true);

  learnSaveBtn.addEventListener("click", () => {
    if (!pendingLearn) return;
    const kw = pendingLearn.question.split(/\s+/).filter((w) => w.length > 2).slice(0, 4);
    const rule = {
      id: "learned_" + Date.now(),
      category: "meta",
      labelHe: pendingLearn.question,
      controlTypes: [pendingLearn.controlType, "text"],
      keywordsHe: /[\u0590-\u05FF]/.test(pendingLearn.question) ? kw : [],
      keywordsEn: /[\u0590-\u05FF]/.test(pendingLearn.question) ? [] : kw,
      regex: [],
      answer: { text: pendingLearn.answer, textHe: pendingLearn.answer, selectAliases: [pendingLearn.answer] },
      autoFillAllowed: true,
      priority: 83,
      source: "learned"
    };
    chrome.runtime.sendMessage({ type: "JR_ADD_QA_RULE", rule }, () => {
      learnBox.style.display = "none";
      pendingLearn = null;
      status.textContent = "💾 התשובה נשמרה לבנק השאלות לפעמים הבאות!";
    });
  });
  learnDismissBtn.addEventListener("click", () => {
    learnBox.style.display = "none";
    pendingLearn = null;
  });

  // Auto-detect submission confirmation on page transitions
  let submissionReported = false;
  const checkSub = () => {
    if (submissionReported) return;
    const det = ENGINE.detectSubmissionConfirmation();
    if (det.confirmed) {
      submissionReported = true;
      const jobCtx = stateCache.active_context || ENGINE.extractClippedJob();
      chrome.runtime.sendMessage({
        type: "JR_MARK_APPLIED",
        url: SHARED.cleanJobUrl(window.location.href),
        job_id: stateCache.active_context?.job_id || "",
        title: jobCtx.title,
        company: jobCtx.company,
        sent_cv: stateCache.cv_record?.filename || stateCache.profile?.recommended_cv || ""
      });
      status.textContent = "🎉 זוהתה הגשה מוצלחת — סומן אוטומטית ב-Job Radar CRM!";
    }
  };
  setTimeout(checkSub, 1200);
  const mo = new MutationObserver(() => checkSub());
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });

  // Live sync when user toggles autofill/HUD settings in Popup
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.jr_settings_v10) {
        stateCache.settings = { ...SHARED.DEFAULT_SETTINGS, ...(changes.jr_settings_v10.newValue || {}) };
        refreshHudUI();
      }
    });
  } catch {}

  // Initial state hydration
  loadExtensionState().then(refreshHudUI);
})();
