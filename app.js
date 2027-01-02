/* Modern Digital Cockpit for Officials and Farmers — Option D Mixed Signature System + Full EN/ML */
(function () {
  "use strict";

  const UI_STATE_KEY = "keralaAgriHubUI_v4";
  const STORE = window.PORTAL_STORE;

  const ICONS = {
    sprout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>`,
    cpu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
    "folder-kanban": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 11v4M12 11v2M16 11v5"/></svg>`,
    "id-card": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/></svg>`,
    receipt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
    "bar-chart": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/></svg>`,
    landmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>`,
    flask: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.31L4.6 18.6A2 2 0 0 0 6.3 21.5h11.4a2 2 0 0 0 1.7-2.9L14 9.31V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    gauge: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`,
    "heart-pulse": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg>`,
    wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>`,
    "shield-check": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    "badge-check": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.4 2.4h3.4v3.4L20.2 10l-2.4 2.4v3.4h-3.4L12 18.2l-2.4-2.4H6.2v-3.4L3.8 10l2.4-2.4V4.2h3.4L12 2z"/><path d="m9 10 2 2 4-4"/></svg>`,
    "trending-up": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
    building: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>`,
    "shopping-basket": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 11 4-7"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8c.9 0 1.8-.7 2-1.6l1.7-7.4"/><path d="m9 11 1 9M15 11l-1 9"/></svg>`,
    truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
    "book-open": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
    star: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    starFilled: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
  };

  let DATA = STORE.deepClone(window.DEFAULT_PORTAL_DATA);

  function loadUIState() {
    try { return JSON.parse(localStorage.getItem(UI_STATE_KEY) || "{}") || {}; } catch { return {}; }
  }
  const savedUI = loadUIState();
  const state = {
    category: "all",
    search: "",
    audience: "all",
    sort: "popular",
    view: savedUI.view || "launcher",
    lang: savedUI.lang || "en",
    theme: savedUI.theme || "light",
    font: savedUI.font || "md",
    wing: "All",
    sectionQuery: "",
    intGroup: "All",
    intQuery: "",
    openSections: new Set(),
    pinned: new Set(
      Array.isArray(savedUI.pinned)
        ? savedUI.pinned
        : [
            ...DATA.applications.filter(a => a.defaultPinned).map(a => a.id),
            ...(DATA.internalApps || []).filter(a => a.defaultPinned).map(a => a.id)
          ]
    )
  };

  function persistUI() {
    try { localStorage.setItem(UI_STATE_KEY, JSON.stringify({ view: state.view, lang: state.lang, theme: state.theme, font: state.font, pinned: [...state.pinned] })); } catch {}
  }

  // Bilingual text helper (falls back cleanly to English if ML value is empty)
  function t(enVal, mlVal) {
    if (state.lang === "ml" && mlVal && String(mlVal).trim() !== "") return mlVal;
    return enVal ?? "";
  }
  function tObj(obj, key) {
    if (!obj) return "";
    return t(obj[key], obj[`${key}Ml`]);
  }
  function tArr(obj, key) {
    if (!obj) return [];
    const mlArr = obj[`${key}Ml`];
    if (state.lang === "ml" && Array.isArray(mlArr) && mlArr.length) return mlArr;
    return Array.isArray(obj[key]) ? obj[key] : [];
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const escapeHtml = str => String(str ?? "").replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]);
  const safeUrl = url => (/^(https?:\/\/|mailto:|tel:|#)/i.test(String(url || "").trim()) ? String(url).trim() : "#");

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("#toastStack").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function runPaddyLoader() {
    const loader = $("#paddyLoader");
    const fill = $("#loaderBarFill");
    const pct = $("#loaderPercent");
    const grains = $$(".paddy-loader .grain");
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      grains.forEach(g => g.classList.add("ripe"));
      fill.style.width = "100%"; pct.textContent = "100%";
      setTimeout(() => { loader.classList.add("done"); document.body.classList.remove("is-loading"); }, 220);
      return;
    }
    const duration = 1200, start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      fill.style.width = `${Math.round(p * 100)}%`;
      pct.textContent = `${Math.round(p * 100)}%`;
      const ripeCount = Math.floor(p * grains.length);
      grains.forEach((g, i) => { if (i < ripeCount || p === 1) g.classList.add("ripe"); });
      if (p < 1) requestAnimationFrame(tick);
      else setTimeout(() => { loader.classList.add("done"); document.body.classList.remove("is-loading"); }, 220);
    }
    requestAnimationFrame(tick);
  }

  function applyBrandingAndCopy() {
    const vis = DATA.sectionVisibility || {};
    const site = DATA.site || {};
    const c = DATA.sectionCopy || {};
    const gw = DATA.gateway || {};
    const isMl = state.lang === "ml";

    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.setAttribute("data-font", state.font);
    $("#themeIconMoon").classList.toggle("hidden", state.theme === "dark");
    $("#themeIconSun").classList.toggle("hidden", state.theme !== "dark");
    $$(".font-controls .util-btn").forEach(b => b.classList.toggle("active", b.dataset.font === state.font));
    $("#langToggle").textContent = isMl ? "English" : "മലയാളം";

    $("#gateway-hero").classList.toggle("hidden", vis.gateway === false);
    $("#agri-gateway").classList.toggle("hidden", vis.gatewayLinks === false);
    $("#app-hub").classList.toggle("hidden", vis.appHub === false);
    $("#internal-hub").classList.toggle("hidden", vis.internalHub === false);
    $("#schemes").classList.toggle("hidden", vis.schemes === false);
    $("#divisions").classList.toggle("hidden", vis.directorate === false);
    $("#contact").classList.toggle("hidden", vis.contact === false);
    $$("[data-nav-sec]").forEach(l => l.classList.toggle("hidden", vis[l.dataset.navSec] === false));

    const tf = site.tollFree || "1800-425-1661";
    $("#loaderTitleText").textContent = t(site.loaderTitleEn, site.loaderTitleMl);
    $("#govBannerText").textContent = t(site.govBannerEn, site.govBannerMl);
    $("#brandTitleText").textContent = t(site.brandTitleEn, site.brandTitleMl);
    $("#brandSubText").textContent = t(site.brandSubEn, site.brandSubMl);
    $("#topTollFreeText").textContent = tf;
    $("#topTollFreeLink").href = `tel:${tf.replace(/[^0-9+]/g, "")}`;
    $("#megaTollFreeText").textContent = tf;
    $("#footerTitleText").textContent = t(site.footerTitleEn, site.footerTitleMl);
    $("#footerNoteText").textContent = t(site.footerNoteEn, site.footerNoteMl);

    $("#heroKickerText").textContent = t(gw.kickerEn, gw.kickerMl);
    $("#heroTitleText").textContent = t(gw.titleEn, gw.titleMl);
    $("#heroDescText").textContent = t(gw.descEn, gw.descMl);
    $("#heroPrimaryCta span").textContent = t(gw.primaryCtaEn, gw.primaryCtaMl);
    $("#heroSecondaryCta").textContent = t(gw.secondaryCtaEn, gw.secondaryCtaMl);
    $("#heroOfficialLink").href = safeUrl(site.officialWebUrl || "https://keralaagriculture.gov.in");
    $("#heroOfficialLink").textContent = `${(site.officialWebUrl || "").replace(/^https?:\/\//, "")} ↗`;

    $("#gwEyebrow").textContent = t(c.gatewayLinksEyebrowEn, c.gatewayLinksEyebrowMl);
    $("#gwTitle").textContent = t(c.gatewayLinksTitleEn, c.gatewayLinksTitleMl);
    $("#gwSubtitle").textContent = t(c.gatewayLinksSubtitleEn, c.gatewayLinksSubtitleMl);

    $("#hubEyebrow").textContent = t(c.appHubEyebrowEn, c.appHubEyebrowMl);
    $("#hubTitleText").textContent = t(c.appHubTitleEn, c.appHubTitleMl);
    $("#hubSubtitleText").textContent = t(c.appHubSubtitleEn, c.appHubSubtitleMl);

    $("#intHubEyebrow").textContent = t(c.internalHubEyebrowEn, c.internalHubEyebrowMl);
    $("#intHubTitle").textContent = t(c.internalHubTitleEn, c.internalHubTitleMl);
    $("#intHubSubtitle").textContent = t(c.internalHubSubtitleEn, c.internalHubSubtitleMl);
    $("#internalSearch").placeholder = isMl ? "ആന്തരിക ആപ്പുകൾ തിരയുക..." : "Search internal apps...";
    $("#editInternalHubBtn").textContent = isMl ? "ആപ്പുകൾ എഡിറ്റ് ചെയ്യുക" : "Manage Internal Apps";

    $("#schemesEyebrow").textContent = t(c.schemesEyebrowEn, c.schemesEyebrowMl);
    $("#schemesTitle").textContent = t(c.schemesTitleEn, c.schemesTitleMl);
    $("#schemesSubtitle").textContent = t(c.schemesSubtitleEn, c.schemesSubtitleMl);

    $("#dirEyebrow").textContent = t(c.directorateEyebrowEn, c.directorateEyebrowMl);
    $("#dirTitle").textContent = t(c.directorateTitleEn, c.directorateTitleMl);
    $("#dirSubtitle").textContent = t(c.directorateSubtitleEn, c.directorateSubtitleMl);
    $("#dirColSection").textContent = isMl ? "വിഭാഗം" : "Section";
    $("#dirColHead").textContent = isMl ? "ഓഫീസും മേധാവിയും" : "Office & Head";
    $("#dirColEmail").textContent = isMl ? "ഇമെയിൽ & ഫോൺ" : "Official Email & Phone";
    $("#sectionSearch").placeholder = isMl ? "വിഭാഗം, ഇമെയിൽ തിരയുക..." : "Search section, email, or portfolio...";
    const editDirBtn = document.querySelector('#divisions a[href="admin.html#directorate"]');
    if (editDirBtn) editDirBtn.textContent = isMl ? "വിഭാഗങ്ങൾ എഡിറ്റ് ചെയ്യുക" : "Edit Sections & Mail IDs";
  }

  function renderHeroAndGateway() {
    $("#heroStats").innerHTML = (DATA.gateway?.stats || []).map(s => `
      <div class="stat-pill" role="listitem">
        <strong>${escapeHtml(s.value)}</strong>
        <span>${escapeHtml(t(s.labelEn ?? s.label, s.labelMl))}</span>
      </div>`).join("");

    const pinnedPublic = DATA.applications.filter(a => state.pinned.has(a.id)).map(a => ({ id: a.id, code: a.code, color: a.accent, isInternal: false }));
    const pinnedInternal = (DATA.internalApps || []).filter(a => state.pinned.has(a.id)).map(a => ({ id: a.id, code: a.code, color: a.color || "#4F46E5", isInternal: true }));
    const pinnedAll = [...pinnedPublic, ...pinnedInternal];
    $("#pinnedCountBadge").textContent = pinnedAll.length;
    $("#heroPinnedGrid").innerHTML = pinnedAll.length
      ? pinnedAll.map(a => `<button type="button" class="ql-chip${a.isInternal ? " ql-chip-int" : ""}" data-open-kind="${a.isInternal ? "internal" : "app"}" data-open-app="${escapeHtml(a.id)}" title="${a.isInternal ? "Internal App" : "Application"}"><span class="ql-chip-dot" style="background:${escapeHtml(a.color)};"></span>${a.isInternal ? "🔒 " : ""}${escapeHtml(a.code)}</button>`).join("")
      : `<span style="font-size:0.75rem;color:var(--text-subtle);">Star any app or internal app to pin it here.</span>`;

    // Option D: Asymmetric Bento Tiles for Agri Gateway
    $("#gatewayGrid").innerHTML = (DATA.gateway?.portalCards || []).map(c => {
      const feat = c.featured ? " featured-bento" : "";
      return `
        <a href="${safeUrl(c.url)}" target="_blank" rel="noopener" class="gateway-card${feat}" style="--gw-color:${escapeHtml(c.color || "#0F6B4B")};">
          <div class="gw-top-row">
            <div class="gw-icon">${ICONS[c.icon] || ICONS.sprout}</div>
            <span class="gw-badge">${escapeHtml(tObj(c, "badge"))}</span>
          </div>
          <div class="gw-body">
            <h3>${escapeHtml(tObj(c, "title"))}</h3>
            <p>${escapeHtml(tObj(c, "desc"))}</p>
          </div>
          <div class="gw-foot-row">
            <span>${state.lang === "ml" ? "തുറക്കുക" : "Open Portal"}</span>
            <span aria-hidden="true">↗</span>
          </div>
        </a>`;
    }).join("");

    $("#megaAppsList").innerHTML = DATA.applications.slice(0, 7)
      .map(a => `<a href="#app-hub" data-mega-app="${escapeHtml(a.id)}">${escapeHtml(a.code)} — ${escapeHtml(tObj(a, "name"))}</a>`).join("");
    $("#megaGatewayList").innerHTML = (DATA.gateway?.portalCards || [])
      .map(g => `<a href="${safeUrl(g.url)}" target="_blank" rel="noopener">${escapeHtml(tObj(g, "title"))} ↗</a>`).join("");
  }

  function renderCategories() {
    const valid = new Set(DATA.applications.map(a => a.id));
    const counts = { all: DATA.applications.length, pinned: [...state.pinned].filter(id => valid.has(id)).length };
    for (const a of DATA.applications) counts[a.category] = (counts[a.category] || 0) + 1;

    $("#categoryBar").innerHTML = (DATA.categories || []).map(cat => {
      const active = state.category === cat.id ? "active" : "";
      return `<button type="button" role="tab" aria-selected="${active ? "true" : "false"}" class="cat-chip ${active}" data-cat="${escapeHtml(cat.id)}"><span>${cat.id === "pinned" ? "★ " : ""}${escapeHtml(tObj(cat, "label"))}</span><span class="cat-count">${counts[cat.id] || 0}</span></button>`;
    }).join("");
  }

  function renderAppGrid() {
    const q = state.search.trim().toLowerCase();
    const list = DATA.applications.filter(a => {
      if (state.category === "pinned" && !state.pinned.has(a.id)) return false;
      if (state.category !== "all" && state.category !== "pinned" && a.category !== state.category) return false;
      if (state.audience !== "all" && a.audience !== state.audience) return false;
      if (q) {
        const hay = `${a.code} ${a.name} ${a.nameMl || ""} ${a.shortDesc} ${a.owner} ${(a.modules || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === "az") list.sort((a, b) => a.code.localeCompare(b.code));
    else list.sort((a, b) => (state.pinned.has(b.id) ? 1 : 0) - (state.pinned.has(a.id) ? 1 : 0) || (a.usageRank || 99) - (b.usageRank || 99));

    const online = DATA.applications.filter(a => a.status === "online").length;
    $("#onlineCountLabel").textContent = `${online} Online · ${DATA.applications.length} Total`;
    $("#resultsSummary").textContent = `Showing ${list.length} of ${DATA.applications.length} applications`;

    const grid = $("#appGrid");
    grid.className = `app-grid view-${state.view}`;
    $$(".view-btn").forEach(b => b.classList.toggle("active", b.dataset.view === state.view));

    if (!list.length) {
      grid.innerHTML = "";
      $("#emptyState").classList.remove("hidden");
      return;
    }
    $("#emptyState").classList.add("hidden");

    grid.innerHTML = list.map(app => {
      const isPinned = state.pinned.has(app.id);
      const badge = app.status === "maintenance"
        ? `<span class="mini-badge maint">Maintenance</span>`
        : app.sso ? `<span class="mini-badge sso">SSO</span>` : "";

      return `
        <article class="app-card" style="--card-accent:${escapeHtml(app.accent)};" data-card-id="${escapeHtml(app.id)}" tabindex="0" role="button" aria-label="${escapeHtml(app.code)}">
          <div class="card-top">
            <div class="app-icon-box" style="background:${escapeHtml(app.tint)};color:${escapeHtml(app.accent)};">${ICONS[app.icon] || ICONS.sprout}</div>
            <button type="button" class="pin-btn${isPinned ? " pinned" : ""}" data-pin-id="${escapeHtml(app.id)}" title="${isPinned ? "Unpin" : "Pin to Quick Launch"}" aria-label="${isPinned ? "Unpin" : "Pin"} ${escapeHtml(app.code)}">
              ${isPinned ? ICONS.starFilled : ICONS.star}
            </button>
          </div>
          <div class="app-body">
            <div>
              <div class="app-code">${escapeHtml(app.code)}</div>
              <div class="app-name">${escapeHtml(tObj(app, "name"))}</div>
            </div>
            <p class="app-desc">${escapeHtml(tObj(app, "shortDesc"))}</p>
          </div>
          <div class="card-foot">
            <div class="access-badges"><span class="mini-badge">${escapeHtml(tObj(app, "accessLabel"))}</span>${badge}</div>
            <span class="card-launch">${state.lang === "ml" ? "തുറക്കുക" : "Open"} ↗</span>
          </div>
        </article>`;
    }).join("");
  }

  function renderInternalGroupBar() {
    const groups = ["All", ...new Set((DATA.internalApps || []).map(a => a.group).filter(Boolean))];
    $("#intGroupBar").innerHTML = groups.map(g => {
      const label = g === "All" ? (state.lang === "ml" ? "എല്ലാം" : "All") : (() => {
        const m = (DATA.internalApps || []).find(a => a.group === g);
        return m ? tObj(m, "group") : g;
      })();
      return `<button type="button" class="wing-chip${state.intGroup === g ? " active" : ""}" data-int-group="${escapeHtml(g)}">${escapeHtml(label)}</button>`;
    }).join("");
  }

  function renderInternalHub() {
    const q = state.intQuery.trim().toLowerCase();
    const isMl = state.lang === "ml";
    const list = (DATA.internalApps || []).filter(a => {
      if (state.intGroup !== "All" && a.group !== state.intGroup) return false;
      if (q) {
        const hay = `${a.code} ${a.name} ${a.nameMl || ""} ${a.shortDesc} ${a.shortDescMl || ""} ${a.group} ${a.groupMl || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      $("#internalHubGrid").innerHTML = `<div style="grid-column:1/-1;padding:2rem;text-align:center;color:var(--text-subtle);">${isMl ? "ആന്തരിക ആപ്പുകൾ കണ്ടെത്താനായില്ല." : "No matching internal apps."}</div>`;
      return;
    }

    $("#internalHubGrid").innerHTML = list.map(app => {
      const col = app.color || "#4F46E5";
      const isPinned = state.pinned.has(app.id);
      const stClass = app.status === "maintenance" ? "maintenance" : app.status === "sso-pending" ? "sso-pending" : "";
      const stText = app.status === "maintenance"
        ? (isMl ? "പരിപാലനം" : "Maintenance")
        : app.status === "sso-pending"
          ? (isMl ? "SSO തയ്യാറാകുന്നു" : "SSO Pending")
          : (isMl ? "സജീവം" : "Online");
      return `
        <div class="int-app-card" style="--int-color:${escapeHtml(col)};" data-open-internal="${escapeHtml(app.id)}" role="button" tabindex="0">
          <div class="int-card-head">
            <div class="int-icon-orb">${ICONS[app.icon] || ICONS.cpu}</div>
            <div class="int-head-right">
              <span class="int-lock-badge">${app.ssoOnly ? (isMl ? "🔒 ആന്തരികം" : "🔒 Internal") : escapeHtml(tObj(app, "group"))}</span>
              <button type="button" class="int-pin-btn${isPinned ? " pinned" : ""}" data-pin-internal="${escapeHtml(app.id)}" title="${isPinned ? "Unpin from Quick Launch" : "Pin to Quick Launch"}" aria-label="${isPinned ? "Unpin" : "Pin"} ${escapeHtml(app.code)}">
                ${isPinned ? ICONS.starFilled : ICONS.star}
              </button>
            </div>
          </div>
          <div class="int-card-body">
            <span class="int-code">${escapeHtml(app.code)} · ${escapeHtml(tObj(app, "group"))}</span>
            <h3>${escapeHtml(tObj(app, "name"))}</h3>
            <p>${escapeHtml(tObj(app, "shortDesc"))}</p>
          </div>
          <div class="int-card-foot">
            <span class="int-status"><span class="int-status-dot ${stClass}"></span>${stText}</span>
            <span class="int-launch-lbl">${isMl ? "തുറക്കുക" : "Open"} ↗</span>
          </div>
        </div>`;
    }).join("");
  }

  function openInternalModal(appId) {
    const app = (DATA.internalApps || []).find(a => a.id === appId);
    if (!app) return;
    const isExt = /^https?:\/\//i.test(app.url || "");
    const col = app.color || "#4F46E5";
    const isMl = state.lang === "ml";
    $("#appModalContent").innerHTML = `
      <div class="modal-app-head">
        <div class="app-icon-box" style="background:linear-gradient(145deg,${escapeHtml(col)},${escapeHtml(col)}bb);color:#fff;border-radius:14px;">${ICONS[app.icon] || ICONS.cpu}</div>
        <div>
          <h3 id="modalAppTitle">${escapeHtml(app.code)}</h3>
          <p>${escapeHtml(tObj(app, "name"))}</p>
        </div>
      </div>
      <p style="font-size:0.9rem;color:var(--text-muted);line-height:1.58;">${escapeHtml(tObj(app, "shortDesc"))}</p>
      <div class="modal-info-grid">
        <div class="modal-info-box"><small>${isMl ? "വിഭാഗം" : "Group"}</small><span>${escapeHtml(tObj(app, "group"))}</span></div>
        <div class="modal-info-box"><small>${isMl ? "ആക്സസ്" : "Access"}</small><span>${app.ssoOnly ? "Internal · SSO Protected" : "Internal Intranet"}</span></div>
        <div class="modal-info-box"><small>${isMl ? "നില" : "Status"}</small><span>${escapeHtml(app.status)}</span></div>
        <div class="modal-info-box"><small>${isMl ? "വിലാസം" : "Endpoint"}</small><span>${isExt ? escapeHtml(app.url) : "Set URL in Admin Console"}</span></div>
      </div>
      <div class="modal-actions-row">
        <button type="button" class="btn btn-outline btn-sm" id="modalIntPinBtn">${state.pinned.has(app.id) ? (isMl ? "★ പിൻ നീക്കുക" : "★ Unpin") : (isMl ? "☆ ക്വിക്ക് ലോഞ്ചിൽ പിൻ ചെയ്യുക" : "☆ Pin to Quick Launch")}</button>
        <a href="admin.html#internal" class="btn btn-outline btn-sm admin-only-ui">${isMl ? "അഡ്മിനിൽ എഡിറ്റ്" : "Edit in Admin"}</a>
        ${isExt ? `<a href="${safeUrl(app.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${isMl ? "തുറക്കുക" : "Launch Internal App"} ↗</a>` : `<button type="button" class="btn btn-primary btn-sm" id="modalIntPending">${isMl ? "SSO വഴി തുറക്കുക" : "Connect via SSO"}</button>`}
      </div>`;
    openModal("appModal");
    $("#modalIntPinBtn").onclick = () => { togglePin(app.id); openInternalModal(app.id); };
    const btn = $("#modalIntPending");
    if (btn) btn.onclick = () => showToast(`${app.code} will launch after SSO & intranet URL are configured in Admin Console.`);
  }

  function renderSchemes() {
    const palette = ["#0B5D42", "#A15208", "#155E75", "#166534", "#5B21B6", "#9A3412"];
    $("#schemesGrid").innerHTML = (DATA.schemes || []).map((s, i) => {
      const col = s.color || palette[i % palette.length];
      return `
        <article class="scheme-card" style="--sch-color:${escapeHtml(col)};">
          <span class="scheme-tag">${escapeHtml(tObj(s, "tag"))}</span>
          <h3>${escapeHtml(tObj(s, "title"))}</h3>
          <p>${escapeHtml(tObj(s, "summary"))}</p>
          <div class="scheme-metric">
            <span class="status-dot"></span>
            <span>${escapeHtml(tObj(s, "metric"))}</span>
            ${s.url && s.url.startsWith("http") ? `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener" class="scheme-link">${state.lang === "ml" ? "വിശദാംശം" : "Details"} ↗</a>` : ""}
          </div>
        </article>`;
    }).join("");
  }

  function renderWingFilters() {
    const wings = ["All", ...new Set((DATA.directorateSections || []).map(s => s.wing).filter(Boolean))];
    $("#wingFilterBar").innerHTML = wings.map(w => {
      const label = w === "All" ? (state.lang === "ml" ? "എല്ലാം" : "All") : (() => {
        const match = (DATA.directorateSections || []).find(s => s.wing === w);
        return match ? tObj(match, "wing") : w;
      })();
      return `<button type="button" class="wing-chip${state.wing === w ? " active" : ""}" data-wing="${escapeHtml(w)}">${escapeHtml(label)}</button>`;
    }).join("");
  }

  function updateExpandAllBtn(visibleIds) {
    const btn = $("#toggleAllSectionsBtn");
    if (!btn) return;
    const allOpen = visibleIds.length > 0 && visibleIds.every(id => state.openSections.has(id));
    btn.textContent = allOpen
      ? (state.lang === "ml" ? "എല്ലാം അടക്കുക" : "Collapse All")
      : (state.lang === "ml" ? "എല്ലാം തുറക്കുക" : "Expand All");
    btn.dataset.mode = allOpen ? "collapse" : "expand";
  }

  function renderDirectorateSections() {
    const q = state.sectionQuery.trim().toLowerCase();
    const isMl = state.lang === "ml";
    const list = (DATA.directorateSections || []).filter(sec => {
      if (state.wing !== "All" && sec.wing !== state.wing) return false;
      if (q) {
        const hay = `${sec.code} ${sec.wing} ${sec.wingMl || ""} ${sec.name} ${sec.nameMl || ""} ${sec.head} ${sec.headMl || ""} ${sec.email} ${sec.altEmail || ""} ${sec.phone || ""} ${(sec.portfolios || []).join(" ")} ${(sec.portfoliosMl || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      $("#sectionsGrid").innerHTML = `<div style="padding:2rem;text-align:center;color:var(--text-subtle);">${isMl ? "വിഭാഗങ്ങൾ കണ്ടെത്താനായില്ല." : "No matching Directorate sections."}</div>`;
      updateExpandAllBtn([]);
      return;
    }

    const palette = ["#0F6B4B", "#1D4ED8", "#0F766E", "#0E7490", "#B45309", "#15803D", "#6D28D9", "#C2410C", "#4338CA", "#0369A1", "#BE123C"];
    $("#sectionsGrid").innerHTML = list.map((sec, i) => {
      const col = sec.color || palette[i % palette.length];
      const mail = sec.email || sec.altEmail || "";
      const pfs = tArr(sec, "portfolios");
      const isOpen = state.openSections.has(sec.id);
      const copyLbl = isMl ? "പകർത്തുക" : "Copy";
      const pfBtnLbl = isMl ? `വിഷയങ്ങൾ (${pfs.length})` : `Portfolios (${pfs.length})`;

      return `
        <div class="dir-acc-item${isOpen ? " open" : ""}" style="--sec-color:${escapeHtml(col)};" data-acc-id="${escapeHtml(sec.id)}">
          <div class="dir-acc-row" role="button" tabindex="0" aria-expanded="${isOpen ? "true" : "false"}" data-toggle-sec="${escapeHtml(sec.id)}">
            <div class="dir-badge-col">
              <span class="dir-code-badge">${escapeHtml(sec.code)}</span>
              <span class="dir-wing-mini">${escapeHtml(tObj(sec, "wing"))}</span>
            </div>
            <div class="dir-main-col">
              <strong>${escapeHtml(tObj(sec, "name"))}</strong>
              <div class="dir-head-label">${escapeHtml(tObj(sec, "head"))}</div>
            </div>
            <div class="dir-email-col">
              <div class="dir-mail-line">
                ${mail ? `<a href="mailto:${escapeHtml(mail)}" data-stop-toggle="1">${escapeHtml(mail)}</a><button type="button" class="copy-mail-btn" data-copy-email="${escapeHtml(mail)}">${copyLbl}</button>` : `<span>${isMl ? "ഇമെയിൽ ചേർത്തിട്ടില്ല" : "Email not set"}</span>`}
              </div>
              ${sec.phone ? `<div class="dir-phone-line">${escapeHtml(sec.phone)}</div>` : ""}
            </div>
            <div class="dir-action-col">
              <button type="button" class="dir-toggle-btn" data-toggle-sec="${escapeHtml(sec.id)}">
                <span>${pfBtnLbl}</span>
                <span class="dir-chev" aria-hidden="true">▾</span>
              </button>
            </div>
          </div>
          <div class="dir-acc-panel">
            <div class="dir-panel-inner">
              <div class="dir-pf-heading">${isMl ? "കൈകാര്യം ചെയ്യുന്ന വിഷയങ്ങൾ" : "Portfolios Handled"}</div>
              <div class="dir-pf-grid">
                ${pfs.map(p => `<span class="dir-pf-pill">${escapeHtml(p)}</span>`).join("")}
              </div>
              ${sec.altEmail && sec.altEmail !== mail ? `<div class="dir-alt-mail"><span>${isMl ? "മറ്റ് ഇമെയിൽ:" : "Alternate Email:"}</span><a href="mailto:${escapeHtml(sec.altEmail)}">${escapeHtml(sec.altEmail)}</a><button type="button" class="copy-mail-btn" data-copy-email="${escapeHtml(sec.altEmail)}">${copyLbl}</button></div>` : ""}
            </div>
          </div>
        </div>`;
    }).join("");

    updateExpandAllBtn(list.map(s => s.id));
  }

  function renderContacts() {
    const { hq, minister, helpline } = DATA.contacts || {};
    const hqEmails = (hq?.emails || "").split(",").map(s => s.trim()).filter(Boolean)
      .map(m => `<a href="mailto:${escapeHtml(m)}">${escapeHtml(m)}</a>`).join(" · ");

    $("#contactGrid").innerHTML = `
      <div class="contact-card primary-contact">
        <span class="eyebrow">${escapeHtml(tObj(hq, "eyebrow"))}</span>
        <h3>${escapeHtml(tObj(hq, "title"))}</h3>
        <p class="contact-addr">${escapeHtml(tObj(hq, "addressLine1"))}<br />${escapeHtml(tObj(hq, "addressLine2"))}</p>
        <div class="contact-meta-list">
          <div><span class="meta-label">${state.lang === "ml" ? "ഫോൺ" : "Phone"}</span><span>${escapeHtml(hq?.phones || "")}</span></div>
          ${hq?.fax ? `<div><span class="meta-label">${state.lang === "ml" ? "ഫാക്സ്" : "Fax"}</span><span>${escapeHtml(hq.fax)}</span></div>` : ""}
          <div><span class="meta-label">${state.lang === "ml" ? "ഇമെയിൽ" : "Email"}</span><span>${hqEmails}</span></div>
          <div><span class="meta-label">${state.lang === "ml" ? "വെബ്‌സൈറ്റ്" : "Website"}</span><a href="${safeUrl(hq?.website)}" target="_blank" rel="noopener">${escapeHtml(hq?.website || "")} ↗</a></div>
        </div>
      </div>

      <div class="contact-card">
        <span class="eyebrow">${escapeHtml(tObj(minister, "eyebrow"))}</span>
        <h3>${escapeHtml(tObj(minister, "title"))}</h3>
        <p class="contact-addr">${escapeHtml(tObj(minister, "addressLine1"))}<br />${escapeHtml(tObj(minister, "addressLine2"))}</p>
        <div class="contact-meta-list">
          <div><span class="meta-label">${state.lang === "ml" ? "ഫോൺ" : "Phone"}</span><a href="tel:${escapeHtml((minister?.phone || "").replace(/[^0-9+]/g, ""))}">${escapeHtml(minister?.phone || "")}</a></div>
          ${minister?.fax ? `<div><span class="meta-label">${state.lang === "ml" ? "ഫാക്സ്" : "Fax"}</span><span>${escapeHtml(minister.fax)}</span></div>` : ""}
          <div><span class="meta-label">${state.lang === "ml" ? "ഇമെയിൽ" : "Email"}</span><a href="mailto:${escapeHtml(minister?.email || "")}">${escapeHtml(minister?.email || "")}</a></div>
        </div>
      </div>

      <div class="contact-card helpline-card">
        <span class="eyebrow">${escapeHtml(tObj(helpline, "eyebrow"))}</span>
        <h3>${escapeHtml(tObj(helpline, "title"))}</h3>
        <p>${escapeHtml(tObj(helpline, "description"))}</p>
        <div class="helpline-highlight">
          <small>${escapeHtml(tObj(helpline, "badgeLabel"))}</small>
          <strong>${escapeHtml(helpline?.number || "1800-425-1661")}</strong>
        </div>
        <p class="helpline-sub">${escapeHtml(tObj(helpline, "footnote"))}</p>
      </div>`;
  }

  function renderAll() {
    applyBrandingAndCopy();
    renderHeroAndGateway();
    renderCategories();
    renderAppGrid();
    renderInternalGroupBar();
    renderInternalHub();
    renderSchemes();
    renderWingFilters();
    renderDirectorateSections();
    renderContacts();
  }

  function openModal(id) { $(`#${id}`).classList.remove("hidden"); }
  function closeModal(id) { $(`#${id}`).classList.add("hidden"); }

  function openAppModal(appId) {
    const app = DATA.applications.find(a => a.id === appId);
    if (!app) return;
    const isPinned = state.pinned.has(app.id);
    const isExt = /^https?:\/\//i.test(app.url || "");
    $("#appModalContent").innerHTML = `
      <div class="modal-app-head">
        <div class="app-icon-box" style="background:linear-gradient(145deg,${escapeHtml(app.accent)},${escapeHtml(app.accent)}bb);color:#fff;">${ICONS[app.icon] || ICONS.sprout}</div>
        <div>
          <h3 id="modalAppTitle">${escapeHtml(app.code)}</h3>
          <p>${escapeHtml(tObj(app, "name"))}</p>
        </div>
      </div>
      <p style="font-size:0.9rem;color:var(--text-muted);line-height:1.58;">${escapeHtml(t(app.fullDesc || app.shortDesc, app.shortDescMl))}</p>
      <div class="modal-info-grid">
        <div class="modal-info-box"><small>Status</small><span>${app.status === "maintenance" ? "Maintenance Window" : "Operational"}</span></div>
        <div class="modal-info-box"><small>Access</small><span>${escapeHtml(tObj(app, "accessLabel"))}${app.sso ? " · SSO Ready" : ""}</span></div>
        <div class="modal-info-box"><small>Owner</small><span>${escapeHtml(app.owner)}</span></div>
        <div class="modal-info-box"><small>Endpoint</small><span>${isExt ? escapeHtml(app.url) : "Internal Intranet"}</span></div>
      </div>
      <div class="module-list">${(app.modules || []).map(m => `<span class="module-chip">${escapeHtml(m)}</span>`).join("")}</div>
      <div class="modal-actions-row">
        <button type="button" class="btn btn-outline btn-sm" id="modalPinBtn">${isPinned ? "★ Unpin" : "☆ Pin to Quick Launch"}</button>
        ${isExt ? `<a href="${safeUrl(app.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${state.lang === "ml" ? "തുറക്കുക" : "Launch Portal"} ↗</a>` : `<button type="button" class="btn btn-primary btn-sm" id="modalInternalLaunch">Launch (SSO Pending)</button>`}
      </div>`;
    openModal("appModal");
    $("#modalPinBtn").onclick = () => { togglePin(app.id); openAppModal(app.id); };
    const il = $("#modalInternalLaunch");
    if (il) il.onclick = () => showToast(`${app.code} will connect via Kerala SSO once enabled.`);
  }

  function togglePin(appId) {
    const app = DATA.applications.find(a => a.id === appId) || (DATA.internalApps || []).find(a => a.id === appId);
    if (state.pinned.has(appId)) { state.pinned.delete(appId); if (app) showToast(`Removed ${app.code} from Quick Launch.`); }
    else { state.pinned.add(appId); if (app) showToast(`Pinned ${app.code} to Quick Launch.`); }
    persistUI(); renderHeroAndGateway(); renderCategories(); renderAppGrid(); renderInternalHub();
  }

  function toggleMegaMenu(force) {
    const panel = $("#megaMenuPanel");
    const open = typeof force === "boolean" ? force : panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !open);
    $("#megaMenuBtn").setAttribute("aria-expanded", open ? "true" : "false");
  }

  function renderCmdResults(query = "") {
    const q = query.trim().toLowerCase();
    const entries = [
      ...DATA.applications.map(a => ({ kind: "App", title: `${a.code} — ${tObj(a, "name")}`, sub: tObj(a, "shortDesc"), action: () => openAppModal(a.id) })),
      ...(DATA.internalApps || []).map(a => ({ kind: "Internal", title: `${a.code} — ${tObj(a, "name")}`, sub: tObj(a, "shortDesc"), action: () => openInternalModal(a.id) })),
      ...(DATA.directorateSections || []).map(sec => ({ kind: "Section", title: `${sec.code} — ${tObj(sec, "name")}`, sub: `${sec.email} · ${tArr(sec, "portfolios").join(", ")}`, action: () => { state.wing = "All"; state.sectionQuery = sec.code; $("#sectionSearch").value = sec.code; renderWingFilters(); renderDirectorateSections(); $("#divisions").scrollIntoView({ behavior: "smooth" }); } })),
      ...(DATA.schemes || []).map(s => ({ kind: "Scheme", title: tObj(s, "title"), sub: tObj(s, "summary"), action: () => (location.hash = "#schemes") })),
      ...(DATA.gateway?.portalCards || []).map(g => ({ kind: "Gateway", title: tObj(g, "title"), sub: tObj(g, "desc"), action: () => window.open(safeUrl(g.url), "_blank", "noopener") })),
      ...(document.body.classList.contains("is-admin") ? [{ kind: "Admin", title: "Admin Console", sub: "Edit all EN/ML content, apps, schemes & sections", action: () => (location.href = "admin.html") }] : [])
    ];
    const matches = entries.filter(e => !q || `${e.title} ${e.sub} ${e.kind}`.toLowerCase().includes(q)).slice(0, 12);
    const box = $("#cmdResults");
    if (!matches.length) { box.innerHTML = `<div style="padding:1rem;text-align:center;color:var(--text-subtle);font-size:0.85rem;">No matches</div>`; return; }
    box.innerHTML = matches.map((m, i) => `<button type="button" class="cmd-item" data-cmd-idx="${i}"><div style="min-width:0;"><strong>${escapeHtml(m.title)}</strong><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.sub)}</span></div><span class="cmd-kind">${escapeHtml(m.kind)}</span></button>`).join("");
    $$("[data-cmd-idx]", box).forEach(btn => btn.addEventListener("click", () => { closeModal("cmdModal"); matches[Number(btn.dataset.cmdIdx)].action(); }));
  }

  function bindEvents() {
    $("#themeToggle").addEventListener("click", () => { state.theme = state.theme === "dark" ? "light" : "dark"; applyBrandingAndCopy(); persistUI(); });
    $("#langToggle").addEventListener("click", () => { state.lang = state.lang === "en" ? "ml" : "en"; renderAll(); persistUI(); showToast(state.lang === "ml" ? "മലയാളം ഭാഷ തിരഞ്ഞെടുത്തു" : "Switched to English"); });
    $$(".font-controls .util-btn").forEach(b => b.addEventListener("click", () => { state.font = b.dataset.font; applyBrandingAndCopy(); persistUI(); }));

    $("#megaMenuBtn").addEventListener("click", () => toggleMegaMenu());
    $("#megaMenuPanel").addEventListener("click", e => {
      const appLink = e.target.closest("[data-mega-app]");
      if (appLink) { e.preventDefault(); toggleMegaMenu(false); openAppModal(appLink.dataset.megaApp); return; }
      if (e.target.closest("a.mega-link")) toggleMegaMenu(false);
    });
    $("#megaSsoBtn").addEventListener("click", () => { toggleMegaMenu(false); openModal("ssoModal"); });
    document.addEventListener("click", e => { if (!e.target.closest("#megaMenuPanel") && !e.target.closest("#megaMenuBtn")) toggleMegaMenu(false); });
    $("#ssoTrigger").addEventListener("click", () => openModal("ssoModal"));
    $("#heroPinnedGrid").addEventListener("click", e => {
      const btn = e.target.closest("[data-open-app]");
      if (!btn) return;
      if (btn.dataset.openKind === "internal") openInternalModal(btn.dataset.openApp);
      else openAppModal(btn.dataset.openApp);
    });

    const si = $("#appSearch"), cb = $("#clearSearchBtn");
    si.addEventListener("input", () => { state.search = si.value; cb.classList.toggle("hidden", !state.search); renderAppGrid(); });
    cb.addEventListener("click", () => { state.search = ""; si.value = ""; cb.classList.add("hidden"); si.focus(); renderAppGrid(); });
    $("#audienceFilter").addEventListener("change", e => { state.audience = e.target.value; renderAppGrid(); });
    $("#sortControl").addEventListener("change", e => { state.sort = e.target.value; renderAppGrid(); });
    $$(".view-btn").forEach(btn => btn.addEventListener("click", () => { state.view = btn.dataset.view; persistUI(); renderAppGrid(); }));
    $("#categoryBar").addEventListener("click", e => { const chip = e.target.closest("[data-cat]"); if (!chip) return; state.category = chip.dataset.cat; renderCategories(); renderAppGrid(); });
    $("#resetFiltersBtn").addEventListener("click", () => { state.category = "all"; state.search = ""; state.audience = "all"; si.value = ""; cb.classList.add("hidden"); $("#audienceFilter").value = "all"; renderCategories(); renderAppGrid(); });

    $("#appGrid").addEventListener("click", e => {
      const pin = e.target.closest("[data-pin-id]");
      if (pin) { e.stopPropagation(); togglePin(pin.dataset.pinId); return; }
      const card = e.target.closest("[data-card-id]");
      if (card) openAppModal(card.dataset.cardId);
    });
    $("#appGrid").addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest("[data-card-id]");
      if (card && !e.target.closest("button")) { e.preventDefault(); openAppModal(card.dataset.cardId); }
    });

    $("#intGroupBar").addEventListener("click", e => { const c = e.target.closest("[data-int-group]"); if (!c) return; state.intGroup = c.dataset.intGroup; renderInternalGroupBar(); renderInternalHub(); });
    $("#internalSearch").addEventListener("input", e => { state.intQuery = e.target.value; renderInternalHub(); });
    $("#internalHubGrid").addEventListener("click", e => {
      const pinBtn = e.target.closest("[data-pin-internal]");
      if (pinBtn) { e.stopPropagation(); togglePin(pinBtn.dataset.pinInternal); return; }
      const card = e.target.closest("[data-open-internal]");
      if (card) openInternalModal(card.dataset.openInternal);
    });
    $("#internalHubGrid").addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest("[data-open-internal]");
      if (card && !e.target.closest("button")) { e.preventDefault(); openInternalModal(card.dataset.openInternal); }
    });

    $("#wingFilterBar").addEventListener("click", e => { const chip = e.target.closest("[data-wing]"); if (!chip) return; state.wing = chip.dataset.wing; renderWingFilters(); renderDirectorateSections(); });
    $("#sectionSearch").addEventListener("input", e => { state.sectionQuery = e.target.value; renderDirectorateSections(); });
    $("#toggleAllSectionsBtn").addEventListener("click", e => {
      const mode = e.currentTarget.dataset.mode;
      const items = $$("[data-acc-id]", $("#sectionsGrid"));
      if (mode === "collapse") items.forEach(it => state.openSections.delete(it.dataset.accId));
      else items.forEach(it => state.openSections.add(it.dataset.accId));
      renderDirectorateSections();
    });
    $("#sectionsGrid").addEventListener("click", async e => {
      const copyBtn = e.target.closest("[data-copy-email]");
      if (copyBtn) {
        e.stopPropagation();
        const email = copyBtn.dataset.copyEmail;
        try { await navigator.clipboard.writeText(email); showToast(state.lang === "ml" ? `പകർത്തി: ${email}` : `Copied ${email}`); }
        catch { showToast(`Email: ${email}`); }
        return;
      }
      if (e.target.closest("[data-stop-toggle]")) { e.stopPropagation(); return; }
      const tog = e.target.closest("[data-toggle-sec]");
      if (!tog) return;
      const id = tog.dataset.toggleSec;
      if (state.openSections.has(id)) state.openSections.delete(id);
      else state.openSections.add(id);
      renderDirectorateSections();
    });
    $("#sectionsGrid").addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const row = e.target.closest(".dir-acc-row");
      if (!row || e.target.closest("a, button")) return;
      e.preventDefault();
      const id = row.dataset.toggleSec;
      if (state.openSections.has(id)) state.openSections.delete(id);
      else state.openSections.add(id);
      renderDirectorateSections();
    });

    $("#cmdTrigger").addEventListener("click", () => { renderCmdResults(""); $("#cmdInput").value = ""; openModal("cmdModal"); setTimeout(() => $("#cmdInput").focus(), 30); });
    $("#cmdInput").addEventListener("input", e => renderCmdResults(e.target.value));
    document.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); renderCmdResults(""); $("#cmdInput").value = ""; openModal("cmdModal"); setTimeout(() => $("#cmdInput").focus(), 30); }
      else if (e.key === "Escape") { toggleMegaMenu(false); ["appModal", "ssoModal", "cmdModal"].forEach(closeModal); }
    });

    $$("[data-close-modal]").forEach(btn => btn.addEventListener("click", () => closeModal(btn.dataset.closeModal)));
    $$(".modal-backdrop").forEach(bd => bd.addEventListener("click", e => { if (e.target === bd) bd.classList.add("hidden"); }));

    window.addEventListener("storage", async e => {
      if (e.key === STORE.CONTENT_KEY) { const loaded = await STORE.loadContent(); DATA = loaded.data; renderAll(); showToast("Updated from Admin Console."); }
    });

    const ids = ["agri-gateway", "app-hub", "internal-hub", "schemes", "divisions", "contact"];
    const links = $$(".main-nav .nav-link");
    const obs = new IntersectionObserver(entries => {
      const vis = entries.filter(en => en.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (vis) links.forEach(l => l.classList.toggle("active", l.getAttribute("href") === `#${vis.target.id}`));
    }, { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.35] });
    ids.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
  }

  async function checkAdminSessionBadge() {
    try {
      const sb = STORE.getSupabaseClient && STORE.getSupabaseClient();
      if (!sb) return;
      const { data } = await sb.auth.getSession();
      const userId = data?.session?.user?.id;
      if (!userId) return;
      const cfg = STORE.getSupabaseConfig();
      const { data: row } = await sb.from(cfg.adminsTable).select("user_id").eq("user_id", userId).maybeSingle();
      if (row) document.body.classList.add("is-admin");
    } catch {}
  }

  async function init() {
    runPaddyLoader();
    const loaded = await STORE.loadContent();
    DATA = loaded.data;
    if (!Array.isArray(savedUI.pinned)) state.pinned = new Set([...DATA.applications.filter(a => a.defaultPinned).map(a => a.id), ...(DATA.internalApps || []).filter(a => a.defaultPinned).map(a => a.id)]);
    renderAll();
    bindEvents();
    checkAdminSessionBadge();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
