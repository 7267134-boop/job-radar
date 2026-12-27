document.addEventListener("DOMContentLoaded", () => {
  const fields = { full_name: "pName", email: "pEmail", phone: "pPhone", city: "pCity", linkedin: "pLinkedin" };
  chrome.storage.local.get(["jr_profile_v98"], (res) => {
    const p = res.jr_profile_v98 || {};
    Object.entries(fields).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el && p[k]) el.value = p[k];
    });
  });
  document.getElementById("saveBtn").addEventListener("click", () => {
    const profile = { updated_at: Date.now() };
    Object.entries(fields).forEach(([k, id]) => {
      profile[k] = (document.getElementById(id).value || "").trim().slice(0, 200);
    });
    chrome.storage.local.set({ jr_profile_v98: profile }, () => {
      document.getElementById("msg").textContent = "✅ הפרופיל נשמר מקומית בצורה מאובטחת!";
    });
  });
});