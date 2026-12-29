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
      version: "10.8.0",
      caps: ["autofill", "autofill_toggle", "universal_fallback", "qa_bank_60", "bilingual_names", "cv_attach", "cv_drive_direct", "cv_indexeddb_vault", "alerts_digest", "since_last_ack", "saved_watchlist", "inline_job_details", "quick_copy_answers", "batch", "observer", "crm_sync", "clipper", "mood_sync", "preset_sync", "antibot_v10"]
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
        full_name_en: String(p.full_name_en || "").slice(0, 120),
        full_name_he: String(p.full_name_he || "").slice(0, 120),
        first_name_en: String(p.first_name_en || "").slice(0, 80),
        last_name_en: String(p.last_name_en || "").slice(0, 80),
        first_name_he: String(p.first_name_he || "").slice(0, 80),
        last_name_he: String(p.last_name_he || "").slice(0, 80),
        email: String(p.email || "").slice(0, 160),
        phone: String(p.phone || "").slice(0, 40),
        city: String(p.city || "").slice(0, 80),
        country: String(p.country || "").slice(0, 80),
        address: String(p.address || "").slice(0, 160),
        postal_code: String(p.postal_code || "").slice(0, 24),
        linkedin: String(p.linkedin || "").slice(0, 240),
        github: String(p.github || "").slice(0, 240),
        portfolio: String(p.portfolio || "").slice(0, 240),
        university: String(p.university || "").slice(0, 140),
        intro_template: String(p.intro_template || "").slice(0, 1500),
        degree: String(p.degree || "").slice(0, 120),
        degree_type: String(p.degree_type || "").slice(0, 80),
        study_year: String(p.study_year || "").slice(0, 40),
        gpa: String(p.gpa || "").slice(0, 20),
        semesters_left: String(p.semesters_left || "").slice(0, 20),
        graduation_year: String(p.graduation_year || "").slice(0, 10),
        work_auth: String(p.work_auth || "").slice(0, 80),
        work_auth_us: String(p.work_auth_us || "").slice(0, 40),
        work_auth_eu: String(p.work_auth_eu || "").slice(0, 40),
        visa_sponsorship: String(p.visa_sponsorship || "").slice(0, 40),
        relocation_note: String(p.relocation_note || "").slice(0, 120),
        military_current: String(p.military_current || "").slice(0, 40),
        military_served: String(p.military_served || "").slice(0, 40),
        military_service: String(p.military_service || "").slice(0, 160),
        reserve_duty: String(p.reserve_duty || "").slice(0, 80),
        security_clearance: String(p.security_clearance || "").slice(0, 100),
        dual_citizenship: String(p.dual_citizenship || "").slice(0, 80),
        drivers_license: String(p.drivers_license || "").slice(0, 40),
        current_company: String(p.current_company || "").slice(0, 120),
        years_exp: String(p.years_exp || "").slice(0, 30),
        tech_stack: String(p.tech_stack || "").slice(0, 300),
        notice_period: String(p.notice_period || "").slice(0, 60),
        salary_expect: String(p.salary_expect || "").slice(0, 80),
        availability: String(p.availability || "").slice(0, 80),
        relocation_hybrid: Boolean(p.relocation_hybrid),
        recommended_cv: String(msg.recommended_cv || p.recommended_cv || "").slice(0, 180),
        updated_at: Date.now()
      };

      const safeSyncedCvs = Array.isArray(msg.synced_cvs)
        ? msg.synced_cvs.slice(0, 30).map((c) => ({
            id: String(c?.id || "").slice(0, 80),
            filename: String(c?.filename || "CV.pdf").slice(0, 160),
            drive_file_id: String(c?.drive_file_id || "").slice(0, 160),
            source: c?.drive_file_id ? "drive" : "local",
            is_default: Boolean(c?.is_default),
            size_bytes: Number(c?.size_bytes || 0),
            track_id: String(c?.track_id || "").slice(0, 50),
            analysis_status: String(c?.analysis_status || "").slice(0, 30)
          }))
        : null;

      const payload = {
        type: "JR_SYNC_FROM_WEB",
        profile: safeProfile,
        qa_bank: Array.isArray(msg.qa_bank) ? msg.qa_bank.slice(0, 120) : null,
        settings: msg.settings && typeof msg.settings === "object" ? msg.settings : null,
        applied_jobs: Array.isArray(msg.applied_jobs) ? msg.applied_jobs.slice(0, 1000) : null,
        hide_rules: Array.isArray(msg.hide_rules) ? msg.hide_rules.slice(0, 300) : null,
        search_presets: Array.isArray(msg.search_presets) ? msg.search_presets.slice(0, 40) : null,
        synced_cvs: safeSyncedCvs,
        auth_token: typeof msg.auth_token === "string" ? msg.auth_token.slice(0, 2048) : null,
        api_base: typeof msg.api_base === "string" ? msg.api_base.slice(0, 240) : null,
        active_job: msg.active_job && typeof msg.active_job === "object" ? msg.active_job : null
      };

      chrome.runtime.sendMessage(payload, (resp) => {
        const qaCount = resp?.qa_count ?? (payload.qa_bank ? payload.qa_bank.length : 0);
        const hideCount = resp?.hide_count ?? (payload.hide_rules ? payload.hide_rules.length : 0);
        const syncedAt = resp?.synced_at ?? Date.now();
        // Emit canonical JOB_RADAR_SYNC_OK plus legacy JOB_RADAR_EXT_ACK
        postToPage({ type: "JOB_RADAR_SYNC_OK", version: "10.8.0", qa_count: qaCount, hide_count: hideCount, synced_at: syncedAt });
        postToPage({ type: "JOB_RADAR_EXT_ACK", version: "10.8.0", qa_count: qaCount, hide_count: hideCount });
      });
      return;
    }

    if (msg.type === "JOB_RADAR_PREPARE_APPLY" && msg.applyCtx) {
      chrome.runtime.sendMessage({
        type: "JR_SET_APPLY_CONTEXT",
        applyCtx: {
          job_id: String(msg.applyCtx.job_id || "").slice(0, 120),
          url: String(msg.applyCtx.url || "").slice(0, 600),
          company: String(msg.applyCtx.company || "").slice(0, 120),
          title: String(msg.applyCtx.title || "").slice(0, 180),
          intro: String(msg.applyCtx.intro || "").slice(0, 2000),
          cv_filename: String(msg.applyCtx.cv_filename || "").slice(0, 180),
          from_web: true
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
