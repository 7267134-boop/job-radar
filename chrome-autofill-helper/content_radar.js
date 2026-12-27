// Job Radar Autofill Pro v9.8 — Strict Origin-Verified Bridge (Zero PII Leak to Page Globals)
(() => {
  const ALLOWED_ORIGIN_RE = /^(https:\/\/[a-z0-9-]+\.pages\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;
  if (!ALLOWED_ORIGIN_RE.test(window.location.origin)) return;

  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    const msg = ev.data;
    if (!msg || typeof msg !== "object" || msg.type !== "JOB_RADAR_SYNC_PROFILE") return;
    const p = msg.profile || {};
    const safeProfile = {
      full_name: String(p.full_name || "").slice(0, 120),
      email: String(p.email || "").slice(0, 160),
      phone: String(p.phone || "").slice(0, 40),
      city: String(p.city || "").slice(0, 80),
      linkedin: String(p.linkedin || "").slice(0, 240),
      github: String(p.github || "").slice(0, 240),
      portfolio: String(p.portfolio || "").slice(0, 240),
      recommended_cv: String(msg.recommended_cv || "").slice(0, 160),
      updated_at: Date.now()
    };
    chrome.storage.local.set({ jr_profile_v98: safeProfile }, () => {
      window.postMessage({ type: "JOB_RADAR_EXT_ACK", version: "9.8.0" }, window.location.origin);
    });
  });
})();
