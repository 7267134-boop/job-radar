// Job Radar Copilot Pro v10.2 — Strict Origin-Verified Bi-Directional Bridge (Zero PII Leak)
(() => {
  const ALLOWED_ORIGIN_RE = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(workers|pages)\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;
  if (!ALLOWED_ORIGIN_RE.test(window.location.origin)) return;

  function postToPage(payload) {
    window.postMessage(payload, window.location.origin);
  }

  // Announce readiness on load so #extBadge turns green immediately
  function announceReady() {
    postToPage({
      type: "JOB_RADAR_EXT_READY",
      version: "10.2.0",
      caps: ["autofill", "autofill_toggle", "qa_bank_34", "cv_attach", "alerts_digest", "since_last_ack", "inline_job_details", "batch", "observer", "crm_sync", "clipper", "mood_sync", "preset_sync", "antibot_v10"]
    });
  }
  announceReady();

  // Page -> Extension
  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    const msg = ev.data;
    if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;

    if (msg.type === "JOB_RADAR_PING") {
      announceReady();
      return;
    }

    if (msg.type === "JOB_RADAR_SYNC_PROFILE" || msg.type === "JOB_RADAR_SYNC_ALL") {
      const p = msg.profile || {};
      const safeProfile = {
        full_name: String(p.full_name || "").slice(0, 120),
        email: String(p.email || "").slice(0, 160),
        phone: String(p.phone || "").slice(0, 40),
        city: String(p.city || "").slice(0, 80),
        linkedin: String(p.linkedin || "").slice(0, 240),
        github: String(p.github || "").slice(0, 240),
        portfolio: String(p.portfolio || "").slice(0, 240),
        university: String(p.university || "").slice(0, 140),
        intro_template: String(p.intro_template || "").slice(0, 1500),
        degree: String(p.degree || "").slice(0, 120),
        gpa: String(p.gpa || "").slice(0, 20),
        semesters_left: String(p.semesters_left || "").slice(0, 20),
        graduation_year: String(p.graduation_year || "").slice(0, 10),
        work_auth: String(p.work_auth || "").slice(0, 80),
        notice_period: String(p.notice_period || "").slice(0, 60),
        salary_expect: String(p.salary_expect || "").slice(0, 80),
        availability: String(p.availability || "").slice(0, 80),
        relocation_hybrid: Boolean(p.relocation_hybrid),
        recommended_cv: String(msg.recommended_cv || p.recommended_cv || "").slice(0, 180),
        updated_at: Date.now()
      };

      const payload = {
        type: "JR_SYNC_FROM_WEB",
        profile: safeProfile,
        qa_bank: Array.isArray(msg.qa_bank) ? msg.qa_bank.slice(0, 120) : null,
        settings: msg.settings && typeof msg.settings === "object" ? msg.settings : null,
        applied_jobs: Array.isArray(msg.applied_jobs) ? msg.applied_jobs.slice(0, 1000) : null,
        hide_rules: Array.isArray(msg.hide_rules) ? msg.hide_rules.slice(0, 300) : null,
        search_presets: Array.isArray(msg.search_presets) ? msg.search_presets.slice(0, 40) : null,
        auth_token: typeof msg.auth_token === "string" ? msg.auth_token.slice(0, 2048) : null,
        api_base: typeof msg.api_base === "string" ? msg.api_base.slice(0, 240) : null,
        active_job: msg.active_job && typeof msg.active_job === "object" ? msg.active_job : null
      };

      chrome.runtime.sendMessage(payload, (resp) => {
        const qaCount = resp?.qa_count ?? (payload.qa_bank ? payload.qa_bank.length : 0);
        const hideCount = resp?.hide_count ?? (payload.hide_rules ? payload.hide_rules.length : 0);
        const syncedAt = resp?.synced_at ?? Date.now();
        // Emit canonical JOB_RADAR_SYNC_OK plus legacy JOB_RADAR_EXT_ACK
        postToPage({ type: "JOB_RADAR_SYNC_OK", version: "10.2.0", qa_count: qaCount, hide_count: hideCount, synced_at: syncedAt });
        postToPage({ type: "JOB_RADAR_EXT_ACK", version: "10.2.0", qa_count: qaCount, hide_count: hideCount });
      });
      return;
    }

    if (msg.type === "JOB_RADAR_PREPARE_APPLY" && msg.applyCtx) {
      chrome.runtime.sendMessage({
        type: "JR_SET_APPLY_CONTEXT",
        applyCtx: {
          company: String(msg.applyCtx.company || "").slice(0, 120),
          title: String(msg.applyCtx.title || "").slice(0, 180),
          intro: String(msg.applyCtx.intro || "").slice(0, 2000),
          cv_filename: String(msg.applyCtx.cv_filename || "").slice(0, 180)
        }
      }, () => { void chrome.runtime.lastError; });
      return;
    }

    if (msg.type === "JOB_RADAR_START_BATCH") {
      const jobs = Array.isArray(msg.jobs) ? msg.jobs.slice(0, 25) : [];
      chrome.runtime.sendMessage({
        type: "JR_START_BATCH",
        jobs,
        auto_mark_applied: msg.auto_mark_applied !== false
      }, (resp) => {
        postToPage({
          type: "JOB_RADAR_BATCH_STARTED",
          ok: Boolean(resp?.ok),
          total: resp?.total || jobs.length,
          error: resp?.error || ""
        });
      });
    }
  });

  // Extension -> Page (live CRM updates, clipped jobs, batch status)
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "JR_FORWARD_TO_WEB" && msg.payload) {
      postToPage(msg.payload);
    }
  });
})();
