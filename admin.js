/* Admin Console CMS — Full English & Malayalam Editing */
(function () {
  "use strict";

  const STORE = window.PORTAL_STORE;
  const AUTH_SESSION_KEY = "keralamDoaAdminSession_v1";
  let DATA = STORE.deepClone(window.DEFAULT_PORTAL_DATA);
  let dirty = false;
  let storageSource = "default";
  let initialized = false;
  let failCount = 0;

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function getAuthCfg() {
    return window.ADMIN_AUTH_CONFIG || { userId: "doaadmin", salt: "keralam-doa-v1", passwordHash: "" };
  }

  async function verifySupabaseAdmin(sb, userId) {
    const cfg = STORE.getSupabaseConfig();
    const { data, error } = await sb
      .from(cfg.adminsTable)
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return { ok: false, reason: error.message };
    return { ok: Boolean(data), reason: data ? "" : "This account is not listed in public.portal_admins." };
  }

  function unlockAdmin(userId) {
    document.body.classList.remove("locked");
    $("#loginGate").classList.add("hidden");
    $("#signedInUser").textContent = userId;
    if (!initialized) {
      initialized = true;
      bootConsole();
    }
  }

  async function lockAdmin() {
    const sb = STORE.getSupabaseClient();
    if (sb) { try { await sb.auth.signOut(); } catch {} }
    try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch {}
    document.body.classList.add("locked");
    $("#loginGate").classList.remove("hidden");
    $("#loginPass").value = "";
    $("#loginError").classList.add("hidden");
  }

  function bindLoginGate() {
    const savedTheme = localStorage.getItem("adminTheme");
    if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

    const sbMode = STORE.isSupabaseConfigured();
    if (sbMode) {
      $("#loginUserLabel").textContent = "Admin Email (Supabase Auth)";
      $("#loginUser").type = "email";
      $("#loginUser").placeholder = "admin@example.com";
      $("#loginModeHint").innerHTML = "Secured by <strong>Supabase Auth</strong> &amp; Postgres Row-Level Security (RLS).";
      $("#authPublishHint").innerHTML = "<strong>Live Supabase Mode Active:</strong> Every click on <em>Save All Changes</em> updates the live portal instantly for all visitors worldwide — no GitHub re-upload needed.";
      $("#genAuthConfigBtn").textContent = "Update My Supabase Password";
      $("#newAuthUser").disabled = true;
      $("#newAuthUser").placeholder = "Managed in Supabase Auth";
      $("#authUpdateNote").textContent = "Updates the password for your currently signed-in Supabase admin account.";
    } else {
      $("#loginUserLabel").textContent = "User ID";
      $("#loginUser").type = "text";
      $("#loginUser").placeholder = "Enter Admin User ID";
      $("#loginModeHint").innerHTML = "Local preview mode (<code>auth-config.js</code>). Paste your keys into <code>supabase-config.js</code> to activate real Supabase Auth &amp; instant live updates.";
    }

    $("#togglePwBtn").addEventListener("click", () => {
      const inp = $("#loginPass");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      $("#togglePwBtn").textContent = show ? "Hide" : "Show";
    });

    $("#loginForm").addEventListener("submit", async e => {
      e.preventDefault();
      const errBox = $("#loginError");
      errBox.classList.add("hidden");
      const btn = $("#loginSubmitBtn");
      const uid = ($("#loginUser").value || "").trim();
      const pw = $("#loginPass").value || "";

      btn.disabled = true;
      btn.textContent = "Verifying…";

      try {
        // Real Supabase Auth path
        const sb = STORE.getSupabaseClient();
        if (sb) {
          const { data, error } = await sb.auth.signInWithPassword({ email: uid, password: pw });
          if (error || !data?.user) {
            errBox.textContent = error?.message || "Invalid email or password.";
            errBox.classList.remove("hidden");
            return;
          }
          const check = await verifySupabaseAdmin(sb, data.user.id);
          if (!check.ok) {
            await sb.auth.signOut();
            errBox.textContent = check.reason || "Access denied: not an authorized admin.";
            errBox.classList.remove("hidden");
            return;
          }
          unlockAdmin(data.user.email || uid);
          showToast(`Signed in via Supabase as ${data.user.email || uid}`);
          return;
        }

        // Local preview fallback (SHA-256 hash in auth-config.js)
        const cfg = getAuthCfg();
        if (!window.crypto || !crypto.subtle) {
          throw new Error("Secure browser context (HTTPS or localhost) is required for sign-in.");
        }
        const computed = await sha256Hex(`${cfg.salt}:${pw}`);
        if (uid === cfg.userId && computed === cfg.passwordHash) {
          failCount = 0;
          try { sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ userId: uid, at: Date.now() })); } catch {}
          unlockAdmin(uid);
          showToast(`Welcome, ${uid}`);
        } else {
          failCount += 1;
          await new Promise(r => setTimeout(r, Math.min(2000, failCount * 400)));
          errBox.textContent = "Invalid User ID or Password. Please try again.";
          errBox.classList.remove("hidden");
        }
      } catch (err) {
        errBox.textContent = err.message || "Unable to verify credentials.";
        errBox.classList.remove("hidden");
      } finally {
        btn.disabled = false;
        btn.textContent = "Sign In to Admin Console";
      }
    });
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const PANEL_META = {
    overview: ["Overview & Backup", "Edit every English & Malayalam element on the portal."],
    gateway: ["Agri Gateway & Hero", "Branding, loader, CTAs, stats & asymmetric bento gateway cards (EN / ML)."],
    apps: ["Employee App Hub", "Manage all squircle launcher applications in English & Malayalam."],
    internal: ["Internal App Hub", "Manage intranet & SSO-only internal Directorate apps (EN / ML)."],
    schemes: ["Flagship Schemes", "Edit vibrant gradient spotlight scheme cards (EN / ML)."],
    directorate: ["Directorate Sections", "Update section mail IDs, phone, colors & portfolios (EN / ML)."],
    contact: ["Contact & Footer", "Edit HQ, Minister office, 1800-425-1661 helpline & footer (EN / ML)."],
    layout: ["Sections & Headings", "Toggle section visibility and edit every heading/subtitle (EN / ML)."]
  };

  const ICON_CHOICES = [
    "sprout", "cpu", "folder-kanban", "id-card", "receipt", "bar-chart",
    "landmark", "flask", "clock", "gauge", "heart-pulse", "wallet",
    "shield-check", "badge-check", "trending-up", "building",
    "shopping-basket", "truck", "book-open"
  ];

  const COLOR_PRESETS = [
    { accent: "#0F6B4B", tint: "#E6F4EE" }, { accent: "#0E7490", tint: "#E6F5F8" },
    { accent: "#1D4ED8", tint: "#EAF0FE" }, { accent: "#B45309", tint: "#FEF3E2" },
    { accent: "#C2410C", tint: "#FFF0E8" }, { accent: "#6D28D9", tint: "#F1ECFC" },
    { accent: "#BE123C", tint: "#FDECEF" }, { accent: "#0F766E", tint: "#E6F5F3" }
  ];

  const escapeHtml = str => String(str ?? "").replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]);
  function showToast(msg) { const el = document.createElement("div"); el.className = "toast"; el.textContent = msg; $("#toastStack").appendChild(el); setTimeout(() => el.remove(), 3000); }
  function markDirty(val = true) { dirty = val; $("#dirtyPill").classList.toggle("hidden", !val); }
  function moveItem(arr, i, d) { const t = i + d; if (t < 0 || t >= arr.length) return; [arr[i], arr[t]] = [arr[t], arr[i]]; }

  function updateNavCounts() {
    $("#navCountApps").textContent = DATA.applications.length;
    $("#navCountInternal").textContent = (DATA.internalApps || []).length;
    $("#navCountSchemes").textContent = DATA.schemes.length;
    $("#navCountSections").textContent = DATA.directorateSections.length;
  }

  function updateStorageBadge(source, updatedAt) {
    storageSource = source;
    const labels = {
      supabase: "Live · Supabase Postgres",
      "supabase-empty": "Supabase Connected (Save to Seed)",
      server: "Synced via Server JSON API",
      "server-ready": "Synced via Server JSON API",
      "static-json": "Static portal-content.json",
      local: "Browser Local Draft",
      default: "Default Content"
    };
    $("#storageBadge").textContent = labels[source] || "Ready";
    $("#lastSavedMeta").textContent = updatedAt ? `Last saved: ${new Date(updatedAt).toLocaleString()}` : "Showing canonical defaults. Click Save All Changes to publish.";
  }

  function switchPanel(id) {
    if (!PANEL_META[id]) id = "overview";
    $$(".side-link").forEach(b => b.classList.toggle("active", b.dataset.panel === id));
    $$(".panel").forEach(p => p.classList.toggle("hidden", p.id !== `panel-${id}`));
    $("#panelTitle").textContent = PANEL_META[id][0];
    $("#panelSubtitle").textContent = PANEL_META[id][1];
    $("#adminSidebar").classList.remove("open");
    history.replaceState(null, "", `#${id}`);
  }

  function bindField(selector, getter, setter, evt = "input") {
    const el = $(selector);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(getter());
    else el.value = getter() ?? "";
    el.oninput = null; el.onchange = null;
    el.addEventListener(evt, () => { setter(el.type === "checkbox" ? el.checked : el.value); markDirty(true); });
  }

  function populateScalars() {
    [
      "govBannerEn", "govBannerMl", "brandTitleEn", "brandTitleMl",
      "brandSubEn", "brandSubMl", "loaderTitleEn", "loaderTitleMl",
      "topPhone", "tollFree", "officialWebUrl",
      "footerTitleEn", "footerTitleMl", "footerNoteEn", "footerNoteMl"
    ].forEach(k => bindField(`#site_${k}`, () => DATA.site[k], v => (DATA.site[k] = v)));

    [
      "kickerEn", "kickerMl", "titleEn", "titleMl", "descEn", "descMl",
      "primaryCtaEn", "primaryCtaMl", "secondaryCtaEn", "secondaryCtaMl"
    ].forEach(k => bindField(`#gw_${k}`, () => DATA.gateway[k], v => (DATA.gateway[k] = v)));

    ["eyebrow", "eyebrowMl", "title", "titleMl", "addressLine1", "addressLine1Ml", "addressLine2", "addressLine2Ml", "phones", "fax", "emails", "website"]
      .forEach(k => bindField(`#c_hq_${k}`, () => DATA.contacts.hq[k], v => (DATA.contacts.hq[k] = v)));

    ["eyebrow", "eyebrowMl", "title", "titleMl", "addressLine1", "addressLine1Ml", "addressLine2", "addressLine2Ml", "phone", "fax", "email"]
      .forEach(k => bindField(`#c_min_${k}`, () => DATA.contacts.minister[k], v => (DATA.contacts.minister[k] = v)));

    ["eyebrow", "eyebrowMl", "title", "titleMl", "badgeLabel", "badgeLabelMl", "number", "description", "descriptionMl", "footnote", "footnoteMl"]
      .forEach(k => bindField(`#c_hl_${k}`, () => DATA.contacts.helpline[k], v => (DATA.contacts.helpline[k] = v)));

    ["gateway", "gatewayLinks", "appHub", "internalHub", "schemes", "directorate", "contact"]
      .forEach(k => bindField(`#vis_${k}`, () => DATA.sectionVisibility[k] !== false, v => (DATA.sectionVisibility[k] = v), "change"));

    [
      "gatewayLinksEyebrowEn", "gatewayLinksEyebrowMl", "gatewayLinksTitleEn", "gatewayLinksTitleMl", "gatewayLinksSubtitleEn", "gatewayLinksSubtitleMl",
      "appHubEyebrowEn", "appHubEyebrowMl", "appHubTitleEn", "appHubTitleMl", "appHubSubtitleEn", "appHubSubtitleMl",
      "internalHubEyebrowEn", "internalHubEyebrowMl", "internalHubTitleEn", "internalHubTitleMl", "internalHubSubtitleEn", "internalHubSubtitleMl",
      "schemesEyebrowEn", "schemesEyebrowMl", "schemesTitleEn", "schemesTitleMl", "schemesSubtitleEn", "schemesSubtitleMl",
      "directorateEyebrowEn", "directorateEyebrowMl", "directorateTitleEn", "directorateTitleMl", "directorateSubtitleEn", "directorateSubtitleMl"
    ].forEach(k => bindField(`#cp_${k}`, () => DATA.sectionCopy[k], v => (DATA.sectionCopy[k] = v)));
  }

  function renderOverview() {
    $("#overviewKpis").innerHTML = [
      { v: DATA.gateway.portalCards.length, l: "Agri Gateway Cards" },
      { v: DATA.applications.length, l: "Employee Hub Apps" },
      { v: (DATA.internalApps || []).length, l: "Internal App Hub" },
      { v: DATA.directorateSections.length, l: "Directorate Sections" }
    ].map(k => `<div class="kpi-card"><strong>${k.v}</strong><span>${k.l}</span></div>`).join("");
    updateNavCounts();
  }

  function renderStatsEditor() {
    $("#statsEditorList").innerHTML = DATA.gateway.stats.map((st, i) => `
      <div class="inline-row cols-3">
        <input type="text" class="input" data-stat-field="value" data-idx="${i}" value="${escapeHtml(st.value)}" placeholder="Value" />
        <input type="text" class="input" data-stat-field="labelEn" data-idx="${i}" value="${escapeHtml(st.labelEn ?? st.label ?? "")}" placeholder="Label (EN)" />
        <input type="text" class="input" data-stat-field="labelMl" data-idx="${i}" value="${escapeHtml(st.labelMl || "")}" placeholder="Label (മലയാളം)" />
        <button type="button" class="btn btn-danger-outline btn-xs" data-del-stat="${i}">Delete</button>
      </div>`).join("");
  }

  function renderGatewayCardsList() {
    $("#gatewayCardsAdminList").innerHTML = DATA.gateway.portalCards.map((c, i) => `
      <div class="crud-item">
        <div class="crud-main">
          <div class="crud-title-row">
            <strong>${escapeHtml(c.title)}</strong>
            <span class="crud-tag">${escapeHtml(c.badge)}</span>
            ${c.featured ? `<span class="crud-tag warn">Featured Bento</span>` : ""}
          </div>
          <div class="crud-sub">${escapeHtml(c.titleMl || "— ML empty —")} · ${escapeHtml(c.url)}</div>
        </div>
        <div class="crud-actions">
          <button type="button" class="btn btn-outline btn-xs" data-move-gw="${i}:-1" ${i === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-outline btn-xs" data-move-gw="${i}:1" ${i === DATA.gateway.portalCards.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn btn-outline btn-xs" data-edit-gw="${i}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-xs" data-del-gw="${i}">Delete</button>
        </div>
      </div>`).join("");
  }

  function renderAppsList() {
    const q = ($("#adminAppSearch").value || "").trim().toLowerCase();
    const list = DATA.applications.map((a, idx) => ({ a, idx }))
      .filter(({ a }) => !q || `${a.code} ${a.name} ${a.nameMl || ""} ${a.category}`.toLowerCase().includes(q));
    $("#appsAdminList").innerHTML = list.map(({ a, idx }) => `
      <div class="crud-item">
        <div class="crud-main">
          <div class="crud-title-row">
            <strong>${escapeHtml(a.code)}</strong>
            <span class="crud-tag">${escapeHtml(a.category)}</span>
            ${a.status === "maintenance" ? `<span class="crud-tag warn">Maintenance</span>` : ""}
            ${a.defaultPinned ? `<span class="crud-tag">★ Pinned</span>` : ""}
          </div>
          <div class="crud-sub">${escapeHtml(a.name)} · ${escapeHtml(a.nameMl || "— ML empty —")}</div>
        </div>
        <div class="crud-actions">
          <button type="button" class="btn btn-outline btn-xs" data-dup-app="${idx}">Copy</button>
          <button type="button" class="btn btn-outline btn-xs" data-edit-app="${idx}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-xs" data-del-app="${idx}">Delete</button>
        </div>
      </div>`).join("") || `<p class="muted">No matching applications.</p>`;
  }

  function renderSchemesList() {
    $("#schemesAdminList").innerHTML = DATA.schemes.map((s, i) => `
      <div class="crud-item">
        <div class="crud-main">
          <div class="crud-title-row"><strong>${escapeHtml(s.title)}</strong><span class="crud-tag">${escapeHtml(s.tag)}</span></div>
          <div class="crud-sub">${escapeHtml(s.titleMl || "— ML empty —")} · ${escapeHtml(s.summary)}</div>
        </div>
        <div class="crud-actions">
          <button type="button" class="btn btn-outline btn-xs" data-move-sch="${i}:-1" ${i === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-outline btn-xs" data-move-sch="${i}:1" ${i === DATA.schemes.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn btn-outline btn-xs" data-edit-sch="${i}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-xs" data-del-sch="${i}">Delete</button>
        </div>
      </div>`).join("");
  }

  function renderSectionsList() {
    const q = ($("#adminSectionSearch").value || "").trim().toLowerCase();
    const list = DATA.directorateSections.map((s, idx) => ({ s, idx }))
      .filter(({ s }) => !q || `${s.code} ${s.wing} ${s.name} ${s.nameMl || ""} ${s.email}`.toLowerCase().includes(q));
    $("#sectionsAdminList").innerHTML = list.map(({ s, idx }) => `
      <div class="crud-item">
        <div class="crud-main">
          <div class="crud-title-row">
            <strong>${escapeHtml(s.code)} — ${escapeHtml(s.name)}</strong>
            <span class="crud-tag">${escapeHtml(s.wing)}</span>
          </div>
          <div class="crud-sub">
            ${escapeHtml(s.nameMl || "— ML empty —")} · Mail: <strong>${escapeHtml(s.email || "not set")}</strong>
            <br/>Portfolios: ${escapeHtml((s.portfolios || []).join(", "))}
          </div>
        </div>
        <div class="crud-actions">
          <button type="button" class="btn btn-outline btn-xs" data-move-sec="${idx}:-1" ${idx === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-outline btn-xs" data-move-sec="${idx}:1" ${idx === DATA.directorateSections.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn btn-outline btn-xs" data-edit-sec="${idx}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-xs" data-del-sec="${idx}">Delete</button>
        </div>
      </div>`).join("") || `<p class="muted">No matching sections.</p>`;
  }

  function openEditor(title, html, onSubmit) {
    $("#editorModalTitle").textContent = title;
    const form = $("#editorForm");
    form.innerHTML = html + `<div class="modal-actions"><button type="button" class="btn btn-outline btn-sm" id="cancelEditorBtn">Cancel</button><button type="submit" class="btn btn-primary btn-sm">Apply Changes</button></div>`;
    $("#editorModal").classList.remove("hidden");
    $("#cancelEditorBtn").onclick = () => $("#editorModal").classList.add("hidden");
    form.onsubmit = e => { e.preventDefault(); onSubmit(form); $("#editorModal").classList.add("hidden"); markDirty(true); renderOverview(); };
  }

  function openGatewayCardModal(idx) {
    const isNew = idx === null;
    const c = isNew ? { id: `gw-${Date.now()}`, badge: "Portal", badgeMl: "", title: "", titleMl: "", desc: "", descMl: "", url: "https://", icon: "sprout", color: "#0F6B4B", featured: false } : { ...DATA.gateway.portalCards[idx] };
    openEditor(isNew ? "Add Agri Gateway Card" : "Edit Agri Gateway Card (EN / ML)", `
      <div class="form-grid-2">
        <div class="field"><label>Badge (EN)</label><input class="input" name="badge" value="${escapeHtml(c.badge)}" required /></div>
        <div class="field"><label>Badge (മലയാളം)</label><input class="input" name="badgeMl" value="${escapeHtml(c.badgeMl || "")}" /></div>
        <div class="field"><label>Title (EN)</label><input class="input" name="title" value="${escapeHtml(c.title)}" required /></div>
        <div class="field"><label>Title (മലയാളം)</label><input class="input" name="titleMl" value="${escapeHtml(c.titleMl || "")}" /></div>
        <div class="field"><label>Description (EN)</label><textarea class="input" name="desc" rows="2" required>${escapeHtml(c.desc)}</textarea></div>
        <div class="field"><label>Description (മലയാളം)</label><textarea class="input" name="descMl" rows="2">${escapeHtml(c.descMl || "")}</textarea></div>
        <div class="field"><label>Target URL</label><input class="input" name="url" type="url" value="${escapeHtml(c.url)}" required /></div>
        <div class="field"><label>Icon</label><select class="input" name="icon">${ICON_CHOICES.map(ic => `<option value="${ic}"${c.icon === ic ? " selected" : ""}>${ic}</option>`).join("")}</select></div>
        <div class="field"><label>Accent Color</label><input class="input" name="color" type="color" value="${escapeHtml(c.color || "#0F6B4B")}" style="height:38px;padding:3px;" /></div>
        <div class="field" style="justify-content:end;"><label><input type="checkbox" name="featured" ${c.featured ? "checked" : ""}/> Featured Wide Bento Tile</label></div>
      </div>`, form => {
      const fd = new FormData(form);
      const u = {
        id: c.id,
        badge: String(fd.get("badge") || "").trim(), badgeMl: String(fd.get("badgeMl") || "").trim(),
        title: String(fd.get("title") || "").trim(), titleMl: String(fd.get("titleMl") || "").trim(),
        desc: String(fd.get("desc") || "").trim(), descMl: String(fd.get("descMl") || "").trim(),
        url: String(fd.get("url") || "").trim(), icon: String(fd.get("icon") || "sprout"),
        color: String(fd.get("color") || "#0F6B4B"),
        featured: form.querySelector('[name="featured"]').checked
      };
      if (isNew) DATA.gateway.portalCards.push(u); else DATA.gateway.portalCards[idx] = u;
      renderGatewayCardsList(); showToast("Updated — click Save All Changes to publish.");
    });
  }

  function openAppModalEditor(idx) {
    const isNew = idx === null;
    const app = isNew ? {
      id: `app-${Date.now()}`, code: "", name: "", nameMl: "", shortDesc: "", shortDescMl: "", fullDesc: "",
      category: "agri", audience: "internal", accessLabel: "Internal · SSO", accessLabelMl: "ആന്തരികം · SSO",
      sso: true, status: "online", url: "https://", owner: "Directorate of Agriculture",
      accent: "#0F6B4B", tint: "#E6F4EE", usageRank: DATA.applications.length + 1, defaultPinned: false, modules: [], icon: "sprout"
    } : STORE.deepClone(DATA.applications[idx]);

    let accent = app.accent, tint = app.tint;
    const catOpts = DATA.categories.filter(c => c.id !== "all" && c.id !== "pinned")
      .map(c => `<option value="${escapeHtml(c.id)}"${app.category === c.id ? " selected" : ""}>${escapeHtml(c.label)}</option>`).join("");

    openEditor(isNew ? "Add Application (EN / ML)" : `Edit ${app.code} (EN / ML)`, `
      <div class="form-grid-2">
        <div class="field"><label>Short Code</label><input class="input" name="code" value="${escapeHtml(app.code)}" required /></div>
        <div class="field"><label>Category</label><select class="input" name="category">${catOpts}</select></div>
        <div class="field"><label>Name (EN)</label><input class="input" name="name" value="${escapeHtml(app.name)}" required /></div>
        <div class="field"><label>Name (മലയാളം)</label><input class="input" name="nameMl" value="${escapeHtml(app.nameMl || "")}" /></div>
        <div class="field"><label>Short Description (EN)</label><textarea class="input" name="shortDesc" rows="2" required>${escapeHtml(app.shortDesc)}</textarea></div>
        <div class="field"><label>Short Description (മലയാളം)</label><textarea class="input" name="shortDescMl" rows="2">${escapeHtml(app.shortDescMl || "")}</textarea></div>
        <div class="field"><label>Access Label (EN)</label><input class="input" name="accessLabel" value="${escapeHtml(app.accessLabel)}" /></div>
        <div class="field"><label>Access Label (മലയാളം)</label><input class="input" name="accessLabelMl" value="${escapeHtml(app.accessLabelMl || "")}" /></div>
        <div class="field"><label>Audience</label><select class="input" name="audience"><option value="internal"${app.audience === "internal" ? " selected" : ""}>Internal (Employee)</option><option value="dual"${app.audience === "dual" ? " selected" : ""}>Officer &amp; Citizen</option></select></div>
        <div class="field"><label>Status</label><select class="input" name="status"><option value="online"${app.status === "online" ? " selected" : ""}>Online</option><option value="maintenance"${app.status === "maintenance" ? " selected" : ""}>Maintenance</option></select></div>
        <div class="field"><label>Portal URL</label><input class="input" name="url" value="${escapeHtml(app.url)}" /></div>
        <div class="field"><label>Priority Order</label><input class="input" name="usageRank" type="number" value="${app.usageRank || 1}" /></div>
        <div class="field"><label>Owner</label><input class="input" name="owner" value="${escapeHtml(app.owner)}" /></div>
        <div class="field"><label>Icon</label><select class="input" name="icon">${ICON_CHOICES.map(ic => `<option value="${ic}"${app.icon === ic ? " selected" : ""}>${ic}</option>`).join("")}</select></div>
        <div class="field full"><label>Squircle Color Preset</label><div class="swatch-row">${COLOR_PRESETS.map(p => `<button type="button" class="swatch-btn${p.accent.toLowerCase() === (accent || "").toLowerCase() ? " active" : ""}" data-accent="${p.accent}" data-tint="${p.tint}" style="background:${p.accent};"></button>`).join("")}</div></div>
        <div class="field full"><label>Key Modules (comma separated)</label><input class="input" name="modules" value="${escapeHtml((app.modules || []).join(", "))}" /></div>
        <div class="field"><label><input type="checkbox" name="sso" ${app.sso ? "checked" : ""}/> SSO Ready</label></div>
        <div class="field"><label><input type="checkbox" name="defaultPinned" ${app.defaultPinned ? "checked" : ""}/> Default Pinned</label></div>
      </div>`, form => {
      const fd = new FormData(form);
      const u = {
        id: app.id, code: String(fd.get("code") || "").trim(), category: String(fd.get("category") || "agri"),
        name: String(fd.get("name") || "").trim(), nameMl: String(fd.get("nameMl") || "").trim(),
        shortDesc: String(fd.get("shortDesc") || "").trim(), shortDescMl: String(fd.get("shortDescMl") || "").trim(),
        fullDesc: String(fd.get("shortDesc") || "").trim(),
        accessLabel: String(fd.get("accessLabel") || "").trim(), accessLabelMl: String(fd.get("accessLabelMl") || "").trim(),
        audience: String(fd.get("audience") || "internal"), status: String(fd.get("status") || "online"),
        url: String(fd.get("url") || "").trim(), usageRank: Number(fd.get("usageRank") || 99),
        owner: String(fd.get("owner") || "").trim(), icon: String(fd.get("icon") || "sprout"),
        accent, tint, sso: form.querySelector('[name="sso"]').checked, defaultPinned: form.querySelector('[name="defaultPinned"]').checked,
        modules: String(fd.get("modules") || "").split(",").map(s => s.trim()).filter(Boolean)
      };
      if (isNew) DATA.applications.push(u); else DATA.applications[idx] = u;
      renderAppsList(); showToast(`${u.code} updated.`);
    });
    $$(".swatch-btn", $("#editorForm")).forEach(b => b.addEventListener("click", () => { accent = b.dataset.accent; tint = b.dataset.tint; $$(".swatch-btn", $("#editorForm")).forEach(x => x.classList.toggle("active", x === b)); }));
  }

  function openSchemeModalEditor(idx) {
    const isNew = idx === null;
    const s = isNew ? { id: `sch-${Date.now()}`, tag: "State Scheme", tagMl: "", title: "", titleMl: "", summary: "", summaryMl: "", metric: "Active", metricMl: "", url: "https://keralaagriculture.gov.in/", color: "#0B5D42" } : { ...DATA.schemes[idx] };
    openEditor(isNew ? "Add Flagship Scheme (EN / ML)" : "Edit Flagship Scheme (EN / ML)", `
      <div class="form-grid-2">
        <div class="field"><label>Tag (EN)</label><input class="input" name="tag" value="${escapeHtml(s.tag)}" required /></div>
        <div class="field"><label>Tag (മലയാളം)</label><input class="input" name="tagMl" value="${escapeHtml(s.tagMl || "")}" /></div>
        <div class="field"><label>Title (EN)</label><input class="input" name="title" value="${escapeHtml(s.title)}" required /></div>
        <div class="field"><label>Title (മലയാളം)</label><input class="input" name="titleMl" value="${escapeHtml(s.titleMl || "")}" /></div>
        <div class="field"><label>Summary (EN)</label><textarea class="input" name="summary" rows="3" required>${escapeHtml(s.summary)}</textarea></div>
        <div class="field"><label>Summary (മലയാളം)</label><textarea class="input" name="summaryMl" rows="3">${escapeHtml(s.summaryMl || "")}</textarea></div>
        <div class="field"><label>Metric / Status (EN)</label><input class="input" name="metric" value="${escapeHtml(s.metric)}" required /></div>
        <div class="field"><label>Metric / Status (മലയാളം)</label><input class="input" name="metricMl" value="${escapeHtml(s.metricMl || "")}" /></div>
        <div class="field"><label>Guidelines URL</label><input class="input" name="url" type="url" value="${escapeHtml(s.url || "")}" /></div>
        <div class="field"><label>Spotlight Color</label><input class="input" name="color" type="color" value="${escapeHtml(s.color || "#0B5D42")}" style="height:38px;padding:3px;" /></div>
      </div>`, form => {
      const fd = new FormData(form);
      const u = {
        id: s.id,
        tag: String(fd.get("tag") || "").trim(), tagMl: String(fd.get("tagMl") || "").trim(),
        title: String(fd.get("title") || "").trim(), titleMl: String(fd.get("titleMl") || "").trim(),
        summary: String(fd.get("summary") || "").trim(), summaryMl: String(fd.get("summaryMl") || "").trim(),
        metric: String(fd.get("metric") || "").trim(), metricMl: String(fd.get("metricMl") || "").trim(),
        url: String(fd.get("url") || "").trim(), color: String(fd.get("color") || "#0B5D42")
      };
      if (isNew) DATA.schemes.push(u); else DATA.schemes[idx] = u;
      renderSchemesList(); showToast("Scheme updated.");
    });
  }

  function openSectionModalEditor(idx) {
    const isNew = idx === null;
    const sec = isNew ? { id: `sec-${Date.now()}`, code: "", wing: "Central", wingMl: "", name: "", nameMl: "", head: "", headMl: "", email: "", altEmail: "", phone: "", color: "#1D4ED8", portfolios: [], portfoliosMl: [] } : STORE.deepClone(DATA.directorateSections[idx]);
    openEditor(isNew ? "Add Directorate Section (EN / ML)" : `Edit ${sec.code} (EN / ML)`, `
      <div class="form-grid-2">
        <div class="field"><label>Section Code</label><input class="input" name="code" value="${escapeHtml(sec.code)}" required /></div>
        <div class="field"><label>Badge Color</label><input class="input" name="color" type="color" value="${escapeHtml(sec.color || "#1D4ED8")}" style="height:38px;padding:3px;" /></div>
        <div class="field"><label>Wing (EN)</label><input class="input" name="wing" value="${escapeHtml(sec.wing)}" required /></div>
        <div class="field"><label>Wing (മലയാളം)</label><input class="input" name="wingMl" value="${escapeHtml(sec.wingMl || "")}" /></div>
        <div class="field"><label>Section Name (EN)</label><input class="input" name="name" value="${escapeHtml(sec.name)}" required /></div>
        <div class="field"><label>Section Name (മലയാളം)</label><input class="input" name="nameMl" value="${escapeHtml(sec.nameMl || "")}" /></div>
        <div class="field"><label>Head Designation (EN)</label><input class="input" name="head" value="${escapeHtml(sec.head)}" required /></div>
        <div class="field"><label>Head Designation (മലയാളം)</label><input class="input" name="headMl" value="${escapeHtml(sec.headMl || "")}" /></div>
        <div class="field"><label>Official Email ID</label><input class="input" name="email" type="email" value="${escapeHtml(sec.email)}" /></div>
        <div class="field"><label>Alternate Email ID</label><input class="input" name="altEmail" type="email" value="${escapeHtml(sec.altEmail || "")}" /></div>
        <div class="field full"><label>Phone / Intercom / Mobile</label><input class="input" name="phone" value="${escapeHtml(sec.phone || "")}" /></div>
        <div class="field"><label>Portfolios (EN, comma separated)</label><textarea class="input" name="portfolios" rows="2">${escapeHtml((sec.portfolios || []).join(", "))}</textarea></div>
        <div class="field"><label>Portfolios (മലയാളം, comma separated)</label><textarea class="input" name="portfoliosMl" rows="2">${escapeHtml((sec.portfoliosMl || []).join(", "))}</textarea></div>
      </div>`, form => {
      const fd = new FormData(form);
      const u = {
        id: sec.id, code: String(fd.get("code") || "").trim(), color: String(fd.get("color") || "#1D4ED8"),
        wing: String(fd.get("wing") || "").trim(), wingMl: String(fd.get("wingMl") || "").trim(),
        name: String(fd.get("name") || "").trim(), nameMl: String(fd.get("nameMl") || "").trim(),
        head: String(fd.get("head") || "").trim(), headMl: String(fd.get("headMl") || "").trim(),
        email: String(fd.get("email") || "").trim(), altEmail: String(fd.get("altEmail") || "").trim(),
        phone: String(fd.get("phone") || "").trim(),
        portfolios: String(fd.get("portfolios") || "").split(",").map(s => s.trim()).filter(Boolean),
        portfoliosMl: String(fd.get("portfoliosMl") || "").split(",").map(s => s.trim()).filter(Boolean)
      };
      if (isNew) DATA.directorateSections.push(u); else DATA.directorateSections[idx] = u;
      renderSectionsList(); showToast(`${u.code} updated.`);
    });
  }

  function renderInternalAdminList() {
    if (!Array.isArray(DATA.internalApps)) DATA.internalApps = [];
    const q = ($("#adminInternalSearch").value || "").trim().toLowerCase();
    const list = DATA.internalApps.map((a, idx) => ({ a, idx }))
      .filter(({ a }) => !q || `${a.code} ${a.name} ${a.nameMl || ""} ${a.group}`.toLowerCase().includes(q));
    $("#internalAdminList").innerHTML = list.map(({ a, idx }) => `
      <div class="crud-item">
        <div class="crud-main">
          <div class="crud-title-row">
            <strong>${escapeHtml(a.code)} — ${escapeHtml(a.name)}</strong>
            <span class="crud-tag">${escapeHtml(a.group)}</span>
            ${a.status !== "online" ? `<span class="crud-tag warn">${escapeHtml(a.status)}</span>` : ""}
            ${a.defaultPinned ? `<span class="crud-tag">★ Pinned</span>` : ""}
          </div>
          <div class="crud-sub">${escapeHtml(a.nameMl || "— ML empty —")} · ${escapeHtml(a.url)}</div>
        </div>
        <div class="crud-actions">
          <button type="button" class="btn btn-outline btn-xs" data-move-int="${idx}:-1" ${idx === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-outline btn-xs" data-move-int="${idx}:1" ${idx === DATA.internalApps.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn btn-outline btn-xs" data-dup-int="${idx}">Copy</button>
          <button type="button" class="btn btn-outline btn-xs" data-edit-int="${idx}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-xs" data-del-int="${idx}">Delete</button>
        </div>
      </div>`).join("") || `<p class="muted">No matching internal apps.</p>`;
  }

  function openInternalModalEditor(idx) {
    if (!Array.isArray(DATA.internalApps)) DATA.internalApps = [];
    const isNew = idx === null;
    const app = isNew ? {
      id: `int-${Date.now()}`, code: "", name: "", nameMl: "", shortDesc: "", shortDescMl: "",
      group: "Operations", groupMl: "", status: "sso-pending", ssoOnly: true,
      url: "#internal-new", icon: "cpu", color: "#4F46E5"
    } : { ...DATA.internalApps[idx] };

    openEditor(isNew ? "Add Internal App (EN / ML)" : `Edit Internal App: ${app.code}`, `
      <div class="form-grid-2">
        <div class="field"><label>Short Code</label><input class="input" name="code" value="${escapeHtml(app.code)}" required /></div>
        <div class="field"><label>Accent Color</label><input class="input" name="color" type="color" value="${escapeHtml(app.color || "#4F46E5")}" style="height:38px;padding:3px;" /></div>
        <div class="field"><label>App Name (EN)</label><input class="input" name="name" value="${escapeHtml(app.name)}" required /></div>
        <div class="field"><label>App Name (മലയാളം)</label><input class="input" name="nameMl" value="${escapeHtml(app.nameMl || "")}" /></div>
        <div class="field"><label>Short Description (EN)</label><textarea class="input" name="shortDesc" rows="2" required>${escapeHtml(app.shortDesc)}</textarea></div>
        <div class="field"><label>Short Description (മലയാളം)</label><textarea class="input" name="shortDescMl" rows="2">${escapeHtml(app.shortDescMl || "")}</textarea></div>
        <div class="field"><label>Group (EN)</label><input class="input" name="group" value="${escapeHtml(app.group)}" placeholder="Operations / Admin / IT / Finance" required /></div>
        <div class="field"><label>Group (മലയാളം)</label><input class="input" name="groupMl" value="${escapeHtml(app.groupMl || "")}" /></div>
        <div class="field"><label>Status</label><select class="input" name="status"><option value="online"${app.status === "online" ? " selected" : ""}>Online</option><option value="sso-pending"${app.status === "sso-pending" ? " selected" : ""}>SSO Pending</option><option value="maintenance"${app.status === "maintenance" ? " selected" : ""}>Maintenance</option></select></div>
        <div class="field"><label>Icon</label><select class="input" name="icon">${ICON_CHOICES.map(ic => `<option value="${ic}"${app.icon === ic ? " selected" : ""}>${ic}</option>`).join("")}</select></div>
        <div class="field full"><label>Intranet / App URL</label><input class="input" name="url" value="${escapeHtml(app.url)}" placeholder="https://intranet.example.gov.in" /></div>
        <div class="field"><label><input type="checkbox" name="ssoOnly" ${app.ssoOnly ? "checked" : ""}/> SSO-Only / Restricted Internal Tool</label></div>
        <div class="field"><label><input type="checkbox" name="defaultPinned" ${app.defaultPinned ? "checked" : ""}/> Default Pinned in Quick Launch</label></div>
      </div>`, form => {
      const fd = new FormData(form);
      const u = {
        id: app.id, code: String(fd.get("code") || "").trim(), color: String(fd.get("color") || "#4F46E5"),
        name: String(fd.get("name") || "").trim(), nameMl: String(fd.get("nameMl") || "").trim(),
        shortDesc: String(fd.get("shortDesc") || "").trim(), shortDescMl: String(fd.get("shortDescMl") || "").trim(),
        group: String(fd.get("group") || "Operations").trim(), groupMl: String(fd.get("groupMl") || "").trim(),
        status: String(fd.get("status") || "sso-pending"), icon: String(fd.get("icon") || "cpu"),
        url: String(fd.get("url") || "").trim(), ssoOnly: form.querySelector('[name="ssoOnly"]').checked,
        defaultPinned: form.querySelector('[name="defaultPinned"]').checked
      };
      if (isNew) DATA.internalApps.push(u); else DATA.internalApps[idx] = u;
      renderInternalAdminList(); showToast(`${u.code} updated.`);
    });
  }

  function renderAllPanels() {
    renderOverview(); populateScalars(); renderStatsEditor(); renderGatewayCardsList();
    renderAppsList(); renderInternalAdminList(); renderSchemesList(); renderSectionsList();
  }

  function bindEvents() {
    $("#adminThemeBtn").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next); localStorage.setItem("adminTheme", next);
    });
    const st = localStorage.getItem("adminTheme"); if (st) document.documentElement.setAttribute("data-theme", st);

    $("#mobileSideToggle").addEventListener("click", () => $("#adminSidebar").classList.toggle("open"));
    $$(".side-link").forEach(b => b.addEventListener("click", () => switchPanel(b.dataset.panel)));
    $$("[data-jump]").forEach(b => b.addEventListener("click", () => switchPanel(b.dataset.jump)));

    $("#saveAllBtn").addEventListener("click", async () => {
      const btn = $("#saveAllBtn");
      btn.disabled = true;
      btn.textContent = "Saving…";
      try {
        const res = await STORE.saveContent(DATA);
        if (!res.ok) {
          showToast(`Save failed: ${res.error || "Unknown error"}`);
          return;
        }
        markDirty(false);
        updateStorageBadge(res.mode, res.updatedAt);
        const msgs = {
          supabase: "Saved LIVE to Supabase — all visitors see this instantly!",
          server: "Saved to portal-content.json & live portal!",
          local: "Saved locally in browser. Connect Supabase or download JSON to publish."
        };
        showToast(msgs[res.mode] || "Saved.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Save All Changes";
      }
    });

    $("#exportJsonBtn").addEventListener("click", () => {
      const copy = STORE.deepClone(DATA);
      copy._updatedAt = copy._updatedAt || new Date().toISOString();
      const blob = new Blob([JSON.stringify(copy, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = "portal-content.json"; a.click(); URL.revokeObjectURL(url);
      showToast("Downloaded portal-content.json — upload to GitHub repo root to publish.");
    });

    $("#logoutBtn").addEventListener("click", () => {
      if (dirty && !confirm("You have unsaved changes. Sign out anyway?")) return;
      lockAdmin();
    });

    $("#genAuthConfigBtn").addEventListener("click", async () => {
      const newPw = $("#newAuthPass").value || "";
      if (newPw.length < 8) { showToast("Please enter a password with at least 8 characters."); return; }

      const sb = STORE.getSupabaseClient();
      if (sb) {
        const { error } = await sb.auth.updateUser({ password: newPw });
        if (error) { showToast(`Password update failed: ${error.message}`); return; }
        $("#newAuthPass").value = "";
        showToast("Supabase admin password updated!");
        return;
      }

      const newUid = ($("#newAuthUser").value || "").trim() || getAuthCfg().userId;
      const saltBytes = new Uint8Array(12);
      crypto.getRandomValues(saltBytes);
      const salt = [...saltBytes].map(b => b.toString(16).padStart(2, "0")).join("");
      const hash = await sha256Hex(`${salt}:${newPw}`);
      const fileContent =
`// Admin Console access configuration (salted SHA-256 hash — no plain-text password)
window.ADMIN_AUTH_CONFIG = {
  userId: ${JSON.stringify(newUid)},
  salt: ${JSON.stringify(salt)},
  passwordHash: ${JSON.stringify(hash)}
};
`;
      const blob = new Blob([fileContent], { type: "application/javascript" });
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = "auth-config.js"; a.click(); URL.revokeObjectURL(url);
      $("#newAuthPass").value = "";
      showToast("Downloaded auth-config.js — replace it in GitHub root to activate.");
    });

    $("#importJsonInput").addEventListener("change", async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { DATA = STORE.mergeWithDefaults(JSON.parse(await f.text())); renderAllPanels(); markDirty(true); showToast("Imported JSON — click Save All Changes."); }
      catch { showToast("Invalid JSON file."); }
      e.target.value = "";
    });

    $("#resetDefaultsBtn").addEventListener("click", async () => {
      if (!confirm("Reset all EN/ML portal content back to defaults?")) return;
      DATA = await STORE.resetContent(); markDirty(false); renderAllPanels();
      updateStorageBadge(storageSource === "server" ? "server-ready" : "default", null);
      showToast("Reset to canonical defaults.");
    });

    $("#addStatBtn").addEventListener("click", () => { DATA.gateway.stats.push({ id: `st-${Date.now()}`, value: "0", labelEn: "Metric", labelMl: "" }); renderStatsEditor(); markDirty(true); });
    $("#statsEditorList").addEventListener("input", e => { const inp = e.target.closest("[data-stat-field]"); if (!inp) return; DATA.gateway.stats[Number(inp.dataset.idx)][inp.dataset.statField] = inp.value; markDirty(true); });
    $("#statsEditorList").addEventListener("click", e => { const b = e.target.closest("[data-del-stat]"); if (!b) return; DATA.gateway.stats.splice(Number(b.dataset.delStat), 1); renderStatsEditor(); markDirty(true); });

    $("#addGatewayCardBtn").addEventListener("click", () => openGatewayCardModal(null));
    $("#gatewayCardsAdminList").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit-gw]"); if (ed) return openGatewayCardModal(Number(ed.dataset.editGw));
      const dl = e.target.closest("[data-del-gw]"); if (dl) { DATA.gateway.portalCards.splice(Number(dl.dataset.delGw), 1); renderGatewayCardsList(); renderOverview(); markDirty(true); return; }
      const mv = e.target.closest("[data-move-gw]"); if (mv) { const [i, d] = mv.dataset.moveGw.split(":").map(Number); moveItem(DATA.gateway.portalCards, i, d); renderGatewayCardsList(); markDirty(true); }
    });

    $("#adminAppSearch").addEventListener("input", renderAppsList);
    $("#addAppBtn").addEventListener("click", () => openAppModalEditor(null));
    $("#appsAdminList").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit-app]"); if (ed) return openAppModalEditor(Number(ed.dataset.editApp));
      const dp = e.target.closest("[data-dup-app]"); if (dp) { const c = STORE.deepClone(DATA.applications[Number(dp.dataset.dupApp)]); c.id = `app-${Date.now()}`; c.code = `${c.code} Copy`; DATA.applications.push(c); renderAppsList(); renderOverview(); markDirty(true); return; }
      const dl = e.target.closest("[data-del-app]"); if (dl) { DATA.applications.splice(Number(dl.dataset.delApp), 1); renderAppsList(); renderOverview(); markDirty(true); }
    });

    $("#adminInternalSearch").addEventListener("input", renderInternalAdminList);
    $("#addInternalBtn").addEventListener("click", () => openInternalModalEditor(null));
    $("#internalAdminList").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit-int]"); if (ed) return openInternalModalEditor(Number(ed.dataset.editInt));
      const dp = e.target.closest("[data-dup-int]"); if (dp) { const c = STORE.deepClone(DATA.internalApps[Number(dp.dataset.dupInt)]); c.id = `int-${Date.now()}`; c.code = `${c.code} Copy`; DATA.internalApps.push(c); renderInternalAdminList(); renderOverview(); markDirty(true); return; }
      const dl = e.target.closest("[data-del-int]"); if (dl) { DATA.internalApps.splice(Number(dl.dataset.delInt), 1); renderInternalAdminList(); renderOverview(); markDirty(true); return; }
      const mv = e.target.closest("[data-move-int]"); if (mv) { const [i, d] = mv.dataset.moveInt.split(":").map(Number); moveItem(DATA.internalApps, i, d); renderInternalAdminList(); markDirty(true); }
    });

    $("#addSchemeBtn").addEventListener("click", () => openSchemeModalEditor(null));
    $("#schemesAdminList").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit-sch]"); if (ed) return openSchemeModalEditor(Number(ed.dataset.editSch));
      const dl = e.target.closest("[data-del-sch]"); if (dl) { DATA.schemes.splice(Number(dl.dataset.delSch), 1); renderSchemesList(); renderOverview(); markDirty(true); return; }
      const mv = e.target.closest("[data-move-sch]"); if (mv) { const [i, d] = mv.dataset.moveSch.split(":").map(Number); moveItem(DATA.schemes, i, d); renderSchemesList(); markDirty(true); }
    });

    $("#adminSectionSearch").addEventListener("input", renderSectionsList);
    $("#addSectionBtn").addEventListener("click", () => openSectionModalEditor(null));
    $("#sectionsAdminList").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit-sec]"); if (ed) return openSectionModalEditor(Number(ed.dataset.editSec));
      const dl = e.target.closest("[data-del-sec]"); if (dl) { DATA.directorateSections.splice(Number(dl.dataset.delSec), 1); renderSectionsList(); renderOverview(); markDirty(true); return; }
      const mv = e.target.closest("[data-move-sec]"); if (mv) { const [i, d] = mv.dataset.moveSec.split(":").map(Number); moveItem(DATA.directorateSections, i, d); renderSectionsList(); markDirty(true); }
    });

    $("#closeEditorModal").addEventListener("click", () => $("#editorModal").classList.add("hidden"));
    $("#editorModal").addEventListener("click", e => { if (e.target === $("#editorModal")) $("#editorModal").classList.add("hidden"); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") $("#editorModal").classList.add("hidden");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); $("#saveAllBtn").click(); }
    });
  }

  async function bootConsole() {
    const loaded = await STORE.loadContent();
    DATA = loaded.data;
    updateStorageBadge(loaded.source, loaded.updatedAt);
    renderAllPanels();
    bindEvents();
    switchPanel((location.hash || "#overview").replace("#", ""));
  }

  async function init() {
    bindLoginGate();
    const sb = STORE.getSupabaseClient();
    if (sb) {
      const { data } = await sb.auth.getSession();
      const user = data?.session?.user;
      if (user) {
        const check = await verifySupabaseAdmin(sb, user.id);
        if (check.ok) {
          unlockAdmin(user.email || "admin");
          return;
        }
        await sb.auth.signOut();
      }
      lockAdmin();
      return;
    }

    try {
      const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.userId === getAuthCfg().userId) {
          unlockAdmin(s.userId);
          return;
        }
      }
    } catch {}
    lockAdmin();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
