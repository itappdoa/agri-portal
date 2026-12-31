// Shared persistence layer for Portal (index.html) and Admin Console (admin.html)
// Priority:
//   1. Local Node API (/api/content) when running server.js
//   2. Browser localStorage preview edits (when saved in Admin Console)
//   3. Static ./portal-content.json (used automatically on GitHub Pages)
//   4. Canonical window.DEFAULT_PORTAL_DATA
(function () {
  "use strict";

  const CONTENT_KEY = "keralaAgriPortalContent_v4";

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function mergeWithDefaults(partial) {
    const def = deepClone(window.DEFAULT_PORTAL_DATA);
    if (!partial || typeof partial !== "object") return def;
    return {
      ...def,
      ...partial,
      site: { ...def.site, ...(partial.site || {}) },
      sectionVisibility: { ...def.sectionVisibility, ...(partial.sectionVisibility || {}) },
      sectionCopy: { ...def.sectionCopy, ...(partial.sectionCopy || {}) },
      gateway: {
        ...def.gateway,
        ...(partial.gateway || {}),
        stats: Array.isArray(partial.gateway?.stats) ? partial.gateway.stats : def.gateway.stats,
        portalCards: Array.isArray(partial.gateway?.portalCards) ? partial.gateway.portalCards : def.gateway.portalCards
      },
      categories: Array.isArray(partial.categories) ? partial.categories : def.categories,
      applications: Array.isArray(partial.applications) ? partial.applications : def.applications,
      internalApps: Array.isArray(partial.internalApps) ? partial.internalApps : def.internalApps,
      schemes: Array.isArray(partial.schemes) ? partial.schemes : def.schemes,
      directorateSections: Array.isArray(partial.directorateSections) ? partial.directorateSections : def.directorateSections,
      contacts: {
        hq: { ...def.contacts.hq, ...(partial.contacts?.hq || {}) },
        minister: { ...def.contacts.minister, ...(partial.contacts?.minister || {}) },
        helpline: { ...def.contacts.helpline, ...(partial.contacts?.helpline || {}) }
      }
    };
  }

  function canUseHttp() { return location.protocol === "http:" || location.protocol === "https:"; }

  async function loadContent() {
    // 1. Try local Node API first (only when running server.js)
    if (canUseHttp()) {
      try {
        const res = await fetch("/api/content", { cache: "no-store" });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const json = await res.json();
          if (json && json.exists && json.data) {
            try { localStorage.setItem(CONTENT_KEY, JSON.stringify(json.data)); } catch {}
            return { data: mergeWithDefaults(json.data), source: "server", updatedAt: json.data._updatedAt || null };
          }
          const localRaw = localStorage.getItem(CONTENT_KEY);
          if (localRaw) return { data: mergeWithDefaults(JSON.parse(localRaw)), source: "server-ready", updatedAt: null };
          return { data: deepClone(window.DEFAULT_PORTAL_DATA), source: "server-ready", updatedAt: null };
        }
      } catch {}
    }

    // 2. Check static ./portal-content.json (GitHub Pages) + compare with localStorage preview
    let staticData = null;
    if (canUseHttp()) {
      try {
        const res = await fetch("./portal-content.json?ts=" + Date.now(), { cache: "no-store" });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("json")) {
          staticData = await res.json();
        }
      } catch {}
    }

    let localData = null;
    try {
      const raw = localStorage.getItem(CONTENT_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch {}

    if (localData && staticData) {
      const lt = Date.parse(localData._updatedAt || "") || 0;
      const st = Date.parse(staticData._updatedAt || "") || 0;
      if (st >= lt) {
        return { data: mergeWithDefaults(staticData), source: "static-json", updatedAt: staticData._updatedAt || null };
      }
      return { data: mergeWithDefaults(localData), source: "local", updatedAt: localData._updatedAt || null };
    }
    if (staticData) return { data: mergeWithDefaults(staticData), source: "static-json", updatedAt: staticData._updatedAt || null };
    if (localData) return { data: mergeWithDefaults(localData), source: "local", updatedAt: localData._updatedAt || null };
    return { data: deepClone(window.DEFAULT_PORTAL_DATA), source: "default", updatedAt: null };
  }

  async function saveContent(data) {
    const payload = deepClone(data);
    payload._updatedAt = new Date().toISOString();
    try { localStorage.setItem(CONTENT_KEY, JSON.stringify(payload)); } catch {}
    if (canUseHttp()) {
      try {
        const res = await fetch("/api/content", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) return { ok: true, mode: "server", updatedAt: payload._updatedAt };
      } catch {}
    }
    return { ok: true, mode: "local", updatedAt: payload._updatedAt };
  }

  async function resetContent() {
    try { localStorage.removeItem(CONTENT_KEY); } catch {}
    if (canUseHttp()) { try { await fetch("/api/reset", { method: "POST" }); } catch {} }
    return deepClone(window.DEFAULT_PORTAL_DATA);
  }

  window.PORTAL_STORE = { CONTENT_KEY, deepClone, mergeWithDefaults, loadContent, saveContent, resetContent };
})();
