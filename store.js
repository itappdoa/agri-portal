// Shared persistence layer for Portal (index.html) and Admin Console (admin.html)
// Priority:
//   1. Supabase Postgres (when supabase-config.js url + publishableKey are set)
//   2. Local Node API (/api/content) when running server.js
//   3. Static ./portal-content.json (GitHub Pages fallback) + localStorage drafts
//   4. Canonical window.DEFAULT_PORTAL_DATA
(function () {
  "use strict";

  const CONTENT_KEY = "keralaAgriPortalContent_v4";
  let sbClient = null;

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function getSupabaseConfig() {
    const cfg = window.SUPABASE_CONFIG || {};
    const url = String(cfg.url || "").trim().replace(/\/+$/, "");
    const key = String(cfg.publishableKey || cfg.anonKey || "").trim();
    return {
      url,
      key,
      table: cfg.table || "portal_content",
      adminsTable: cfg.adminsTable || "portal_admins",
      rowId: cfg.rowId || "main",
      enabled: Boolean(url && key && /^https:\/\//i.test(url))
    };
  }

  function isSupabaseConfigured() {
    return getSupabaseConfig().enabled;
  }

  function getSupabaseClient() {
    const cfg = getSupabaseConfig();
    if (!cfg.enabled) return null;
    if (!window.supabase || typeof window.supabase.createClient !== "function") return null;
    if (!sbClient) {
      sbClient = window.supabase.createClient(cfg.url, cfg.key);
    }
    return sbClient;
  }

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
    // 1. Supabase Postgres (instant live global source of truth)
    const sb = getSupabaseClient();
    const cfg = getSupabaseConfig();
    if (sb) {
      try {
        const { data, error } = await sb
          .from(cfg.table)
          .select("content, updated_at")
          .eq("id", cfg.rowId)
          .maybeSingle();

        if (!error && data && data.content && Object.keys(data.content).length > 0) {
          try { localStorage.setItem(CONTENT_KEY, JSON.stringify({ ...data.content, _updatedAt: data.updated_at })); } catch {}
          return { data: mergeWithDefaults(data.content), source: "supabase", updatedAt: data.updated_at || data.content._updatedAt || null };
        }
        if (!error && !data) {
          // Connected cleanly to Supabase, table exists, row not yet saved
          return { data: deepClone(window.DEFAULT_PORTAL_DATA), source: "supabase-empty", updatedAt: null };
        }
      } catch (err) {
        console.warn("Supabase load fallback:", err);
      }
    }

    // 2. Local Node server API (only when running server.js)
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

    // 3. Static ./portal-content.json (GitHub Pages fallback) + localStorage preview
    let staticData = null;
    if (canUseHttp()) {
      try {
        const res = await fetch("./portal-content.json?ts=" + Date.now(), { cache: "no-store" });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("json")) staticData = await res.json();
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
      if (st >= lt) return { data: mergeWithDefaults(staticData), source: "static-json", updatedAt: staticData._updatedAt || null };
      return { data: mergeWithDefaults(localData), source: "local", updatedAt: localData._updatedAt || null };
    }
    if (staticData) return { data: mergeWithDefaults(staticData), source: "static-json", updatedAt: staticData._updatedAt || null };
    if (localData) return { data: mergeWithDefaults(localData), source: "local", updatedAt: localData._updatedAt || null };
    return { data: deepClone(window.DEFAULT_PORTAL_DATA), source: "default", updatedAt: null };
  }

  async function saveContent(data) {
    const payload = deepClone(data);
    payload._updatedAt = new Date().toISOString();

    // 1. Save directly to Supabase when configured
    const sb = getSupabaseClient();
    const cfg = getSupabaseConfig();
    if (sb) {
      const { data: userRes, error: userErr } = await sb.auth.getUser();
      if (userErr || !userRes?.user) {
        return { ok: false, mode: "supabase", error: "Your Supabase session expired. Please sign in again." };
      }
      const { data: savedRow, error } = await sb
        .from(cfg.table)
        .upsert(
          {
            id: cfg.rowId,
            content: payload,
            updated_at: payload._updatedAt,
            updated_by: userRes.user.id
          },
          { onConflict: "id" }
        )
        .select("updated_at")
        .single();

      if (error) {
        return { ok: false, mode: "supabase", error: error.message || "Supabase rejected the save (check portal_admins RLS)." };
      }
      try { localStorage.setItem(CONTENT_KEY, JSON.stringify(payload)); } catch {}
      return { ok: true, mode: "supabase", updatedAt: savedRow?.updated_at || payload._updatedAt };
    }

    // 2. Otherwise local cache + optional local Node server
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
    const def = deepClone(window.DEFAULT_PORTAL_DATA);
    const sb = getSupabaseClient();
    if (sb) {
      const res = await saveContent(def);
      if (!res.ok) throw new Error(res.error || "Failed to reset Supabase content.");
      return def;
    }
    try { localStorage.removeItem(CONTENT_KEY); } catch {}
    if (canUseHttp()) { try { await fetch("/api/reset", { method: "POST" }); } catch {} }
    return def;
  }

  window.PORTAL_STORE = {
    CONTENT_KEY,
    deepClone,
    mergeWithDefaults,
    getSupabaseConfig,
    isSupabaseConfigured,
    getSupabaseClient,
    loadContent,
    saveContent,
    resetContent
  };
})();
