/* VCR Portal — Video Conference Reservation Portal — Production SPA */
(function () {
  const CFG = window.VC_PORTAL_CONFIG || {};
  const API_URL = (CFG.APPS_SCRIPT_URL || "").trim();
  const IS_LIVE_API = Boolean(API_URL);

  const BASE_SLOTS = [
    "09:00", "10:00", "11:00", "12:00", "13:00",
    "14:00", "15:00", "16:00", "17:00", "18:00"
  ];
  const VC_OPTIONS = [
    "Physical meeting",
    "Studio + Link",
    "Hall VC + Link",
    "Link Only",
    "Client Link + Studio",
    "Client Link + Hall VC"
  ];
  const RESOURCE_LANES = ["Studio", "Hall", "Link Only"];
  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const DISPLAY_REFRESH_MS = 60 * 60 * 1000; // Refresh every 1 hour

  function isClientLinkOption(vcOption) {
    return String(vcOption || "").startsWith("Client Link");
  }

  function getResourceBucket(vcOption, category) {
    const opt = String(vcOption || "");
    const cat = String(category || "");
    if (cat === "Physical meeting" || /^physical$/i.test(opt)) return "Hall";
    if (/studio/i.test(opt)) return "Studio";
    if (/hall/i.test(opt)) return "Hall";
    return "Link Only";
  }

  function defaultVcOptionForLane(lane) {
    if (lane === "Studio") return "Studio + Link";
    if (lane === "Hall") return "Hall VC + Link";
    return "Link Only";
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const TODAY = getTodayISO();

  function normalizeDate(val) {
    if (!val) return "";
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, "0")}-${String(val.getDate()).padStart(2, "0")}`;
    }
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) {
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      }
    }
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    return s;
  }

  function normalizeTime(val) {
    if (!val) return "";
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${String(val.getHours()).padStart(2, "0")}:${String(val.getMinutes()).padStart(2, "0")}`;
    }
    const s = String(val).trim();
    const hm24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (hm24) return `${hm24[1].padStart(2, "0")}:${hm24[2]}`;
    const hm12 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])$/);
    if (hm12) {
      let h = Number(hm12[1]);
      const ap = hm12[3].toUpperCase();
      if (ap === "PM" && h < 12) h += 12;
      if (ap === "AM" && h === 12) h = 0;
      return `${String(h).padStart(2, "0")}:${hm12[2]}`;
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) {
        return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
      }
    }
    return "";
  }

  function normalizeBooking(b) {
    const vcOption = b.vcOption || b.vc_option || "";
    const category = b.category || "";
    return {
      ...b,
      date: normalizeDate(b.date),
      startTime: normalizeTime(b.startTime ?? b.start_time),
      endTime: normalizeTime(b.endTime ?? b.end_time),
      vcOption,
      category,
      resourceBucket: b.resourceBucket || getResourceBucket(vcOption, category)
    };
  }

  function timeToMins(t) {
    const clean = normalizeTime(t);
    if (!clean) return 0;
    const [h, m] = clean.split(":").map(Number);
    return h * 60 + m;
  }

  function minsToTime(m) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function addMins(t, delta) {
    return minsToTime(timeToMins(t) + delta);
  }

  function addDaysISO(iso, days) {
    const clean = normalizeDate(iso);
    const [y, m, d] = clean.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  }

  function format12h(t) {
    const clean = normalizeTime(t);
    if (!clean) return "--:--";
    const [h, m] = clean.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    const hr = h % 12 === 0 ? 12 : h % 12;
    return `${String(hr).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  function formatDateDMY(iso) {
    const clean = normalizeDate(iso);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean || "";
    const [y, m, d] = clean.split("-");
    return `${d}-${m}-${y}`;
  }

  function formatDateTimeShort(iso) {
    if (!iso) return "";
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return String(iso);
    return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseCcList(str) {
    if (!str) return [];
    return [...new Set(String(str).split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(s => s && s.includes("@")))];
  }

  function randomMeetCode() {
    const seg = (n) => Array.from({ length: n }, () => "abcdefghijkmnpqrstuvwxyz"[Math.floor(Math.random() * 24)]).join("");
    return `https://meet.google.com/${seg(3)}-${seg(4)}-${seg(3)}`;
  }

  function sortBookingsLatestFirst(list) {
    return [...list].sort((a, b) => {
      if (a.date !== b.date) return String(b.date).localeCompare(String(a.date));
      const tDiff = timeToMins(b.startTime) - timeToMins(a.startTime);
      if (tDiff !== 0) return tDiff;
      return String(b.id).localeCompare(String(a.id));
    });
  }

  function enforceBookingConstraints(formObj) {
    const p = Number(formObj.participants) || 0;
    if (!VC_OPTIONS.includes(formObj.vcOption)) {
      formObj.vcOption = formObj.category === "Physical meeting" ? "Physical meeting" : "Hall VC + Link";
    }
    if (formObj.vcOption === "Physical meeting") {
      if (p > 50) {
        formObj.vcOption = "Hall VC + Link";
        formObj.category = p > 100 ? "Zoho meet" : "Gmeet";
      } else {
        formObj.category = "Physical meeting";
      }
      return;
    }
    if (isClientLinkOption(formObj.vcOption)) {
      formObj.category = "Client Link";
      return;
    }
    if (formObj.category === "Physical meeting" || !["Gmeet", "Zoho meet"].includes(formObj.category)) {
      formObj.category = "Gmeet";
    }
    if (p > 100 && p <= 250) {
      formObj.category = "Zoho meet";
    }
  }

  function autoCompleteLocalBookings() {
    if (IS_LIVE_API) return;
    const now = new Date();
    const today = getTodayISO();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    state.bookings.forEach(b => {
      if (b.status !== "Active") return;
      if (b.date < today || (b.date === today && timeToMins(b.endTime) <= nowMins)) {
        b.status = "Completed";
      }
    });
  }

  const savedSession = (() => {
    try {
      return JSON.parse(localStorage.getItem("vc_portal_session") || "null");
    } catch {
      return null;
    }
  })();

  const [todayY, todayM] = TODAY.split("-").map(Number);

  const PUBLIC_CACHE_KEY = "vcr_public_cache_v1";
  const cachedPublic = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(PUBLIC_CACHE_KEY) || "null");
      if (parsed && parsed.serverDate === TODAY) return parsed;
      return null;
    } catch {
      return null;
    }
  })();

  const state = {
    theme: localStorage.getItem("vc_theme") || CFG.DEFAULT_THEME || "light",
    displayMode: window.location.hash === "#display" || new URLSearchParams(window.location.search).get("display") === "1",
    displayLoaded: false,
    displayRefreshedAt: "",
    token: savedSession?.token || "",
    isAuthenticated: Boolean(savedSession?.token),
    role: savedSession?.user?.role || "User",
    currentUserName: savedSession?.user?.name || "Guest",
    currentUserEmail: savedSession?.user?.email || "",
    bookingOtpVerified: Boolean(savedSession?.token),
    bookingEmail: "",
    bookingEmailModal: false,
    bookingEmailError: "",
    submitAfterOtp: false,
    pendingBookingPayload: null,
    pendingNavToBook: false,
    pendingBookSlot: null,
    submitting: false,
    otpMode: "login",
    loginRole: "User",
    loading: false,
    view: "overview",
    learnTab: "all",
    selectedDate: TODAY,
    calYear: todayY,
    calMonth: todayM - 1,
    mobileMenu: false,
    bookForm: {
      date: TODAY,
      selectedSlots: [],
      vcOption: "Hall VC + Link",
      category: "Gmeet",
      participants: 25,
      clientLink: "",
      needRecording: false,
      needStreaming: false,
      needParticipantList: false,
      repeatWeeks: 1,
      ccEmails: "",
      title: "",
      notes: ""
    },
    bulkUsersText: "",
    confirmBookingModal: null,
    inviteModal: null,
    approveModal: null,
    rejectModal: null,
    rescheduleModal: null,
    extendModal: null,
    avReadyModal: null,
    editUserModal: null,
    deleteUserModal: null,
    linkModal: null,
    otpModal: false,
    otpStep: "email",
    userAuthMethod: "otp",
    otpEmail: savedSession?.user?.email || "",
    otpCode: "",
    otpError: "",
    loadingLabel: "Saving…",
    historyFilter: "All",
    historyYear: "All",
    historyMonth: "All",
    historySearch: "",
    historyPage: 1,
    historyPageSize: 100,
    historyTotal: 0,
    historyTotalPages: 1,
    historyRows: [],
    historyLoading: false,
    historyYears: (cachedPublic && Array.isArray(cachedPublic.metrics?.years)) ? cachedPublic.metrics.years : [],
    serverMetrics: (cachedPublic && cachedPublic.metrics) ? cachedPublic.metrics : null,
    metricsLoaded: Boolean(cachedPublic && cachedPublic.metrics),
    toast: null,
    users: IS_LIVE_API ? [] : [
      { id: "U-01", name: "Portal Admin", email: "admin@enterprise.org", dept: "IT / Admin", role: "SuperAdmin", status: "Active" },
      { id: "U-02", name: "Standard User", email: "user@enterprise.org", dept: "General", role: "User", status: "Active" }
    ],
    bookings: (cachedPublic && Array.isArray(cachedPublic.bookings)) ? cachedPublic.bookings : [],
    displayBookings: (cachedPublic && Array.isArray(cachedPublic.bookings)) ? cachedPublic.bookings : [],
    emails: [],
    auditLogs: [],
    otpLogs: [],
    priorYearBaseCount: 0,
    priorAllTimeBaseCount: 0
  };

  let displayRefreshTimer = null;
  let displayClockTimer = null;

  function startDisplayTimers() {
    stopDisplayTimers();
    displayClockTimer = setInterval(() => {
      const el = document.getElementById("display-live-clock");
      if (el) {
        el.textContent = new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
        });
      }
    }, 1000);
    // Refresh VC Display data every 1 hour
    displayRefreshTimer = setInterval(() => {
      if (state.displayMode && IS_LIVE_API) {
        loadPublicDisplay();
      } else if (state.displayMode) {
        autoCompleteLocalBookings();
        state.displayRefreshedAt = new Date().toISOString();
        render();
      }
    }, DISPLAY_REFRESH_MS);
  }

  function stopDisplayTimers() {
    if (displayClockTimer) { clearInterval(displayClockTimer); displayClockTimer = null; }
    if (displayRefreshTimer) { clearInterval(displayRefreshTimer); displayRefreshTimer = null; }
  }

  function loadingLabelForAction(action) {
    const map = {
      createBooking: "Creating meeting…",
      approveBooking: "Confirming & sending invite…",
      rejectBooking: "Rejecting & emailing user…",
      cancelBooking: "Cancelling meeting…",
      rescheduleBooking: "Postponing / rescheduling…",
      extendMeeting: "Extending live meeting…",
      toggleAvReady: "Updating AV status…",
      updateClientLink: "Saving meeting link…",
      onboardUser: "Onboarding user…",
      bulkOnboardUsers: "Onboarding users…",
      editUser: "Saving user details…",
      deleteUser: "Deleting user…",
      setAdminPassword: "Updating VC Admin password…",
      setUserPin: "Saving 4-digit PIN…",
      requestOtp: "Sending OTP…",
      verifyOtp: "Verifying OTP…",
      verifyPin: "Verifying 4-digit PIN…",
      verifyPassword: "Signing in…",
      getBootstrapData: "Loading portal data…",
      getPublicDisplayData: "Loading schedule…",
      exportBookingsHistory: "Preparing CSV export…"
    };
    return map[action] || "Saving…";
  }

  async function apiCall(action, payload = {}) {
    if (!IS_LIVE_API) return null;
    state.loading = true;
    state.loadingLabel = loadingLabelForAction(action);
    render();
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, token: state.token, ...payload })
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error("Backend returned HTML instead of JSON. Check config.js /exec URL and ensure Apps Script Web App access is set to 'Anyone'.");
      }
      if (!data.ok) {
        if (data.code === "UNAUTHORIZED") {
          signOut(false);
        }
        throw new Error(data.error || "Action failed");
      }
      return data;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function apiCallSilent(action, payload = {}) {
    if (!IS_LIVE_API) return null;
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, token: state.token, ...payload })
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Backend returned HTML instead of JSON. Check config.js /exec URL and Apps Script 'Anyone' access.");
    }
    if (!data.ok) {
      if (data.code === "UNAUTHORIZED") signOut(false);
      throw new Error(data.error || "Action failed");
    }
    return data;
  }

  let historySearchTimer = null;
  let historyReqSeq = 0;

  async function loadHistoryPage(page = state.historyPage) {
    if (!IS_LIVE_API || !state.token) return;
    const targetPage = Math.max(1, Number(page) || 1);
    const reqId = ++historyReqSeq;
    state.historyPage = targetPage;
    state.historyLoading = true;
    renderHistoryPreserveFocus();
    try {
      const data = await apiCallSilent("getBookingsHistory", {
        year: state.historyYear,
        month: state.historyMonth,
        filter: state.historyFilter,
        search: state.historySearch,
        page: targetPage,
        pageSize: state.historyPageSize
      });
      if (reqId !== historyReqSeq || !data) return;
      state.historyRows = (data.rows || []).map(normalizeBooking);
      state.historyTotal = Number(data.total) || 0;
      state.historyPage = Number(data.page) || targetPage;
      state.historyTotalPages = Number(data.totalPages) || 1;
    } catch (err) {
      if (reqId === historyReqSeq) toast(err.message, "error");
    } finally {
      if (reqId === historyReqSeq) {
        state.historyLoading = false;
        renderHistoryPreserveFocus();
      }
    }
  }

  function renderHistoryPreserveFocus() {
    const active = document.activeElement;
    const isSearch = active && active.id === "history-search";
    const sStart = isSearch ? active.selectionStart : null;
    const sEnd = isSearch ? active.selectionEnd : null;
    render();
    if (isSearch) {
      const el = document.getElementById("history-search");
      if (el) {
        el.focus();
        try { if (sStart !== null && sEnd !== null) el.setSelectionRange(sStart, sEnd); } catch {}
      }
    }
  }

  function findBookingById(idOrPredicate) {
    const pred = typeof idOrPredicate === "function"
      ? idOrPredicate
      : (x => x.id === idOrPredicate);
    const live = state.bookings || [];
    const hit = live.find(pred);
    if (hit) return hit;
    const hist = state.historyRows || [];
    const histHit = hist.find(pred);
    if (histHit) return histHit;
    const disp = state.displayBookings || [];
    return disp.find(pred) || null;
  }

  async function loadBootstrap() {
    if (!IS_LIVE_API || !state.token) return;
    try {
      const data = await apiCall("getBootstrapData");
      if (data) {
        state.bookings = sortBookingsLatestFirst((data.bookings || []).map(normalizeBooking));
        state.users = data.users || [];
        state.auditLogs = data.auditLogs || [];
        state.otpLogs = data.otpLogs || [];
        state.emails = data.emails || [];
        if (data.metrics) {
          state.serverMetrics = data.metrics;
          state.metricsLoaded = true;
          if (Array.isArray(data.metrics.years)) state.historyYears = data.metrics.years;
        }
        if (data.user) {
          state.role = data.user.role;
          state.currentUserName = data.user.name;
          state.currentUserEmail = data.user.email;
        }
        render();
        if (state.view === "history") loadHistoryPage(state.historyPage);
      }
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function loadPublicDisplay(silent = false) {
    if (!IS_LIVE_API) {
      autoCompleteLocalBookings();
      state.displayRefreshedAt = new Date().toISOString();
      state.displayLoaded = true;
      render();
      return;
    }
    try {
      const data = silent
        ? await apiCallSilent("getPublicDisplayData")
        : await apiCall("getPublicDisplayData");
      if (data && Array.isArray(data.bookings)) {
        state.displayBookings = data.bookings.map(normalizeBooking);
        if (data.metrics) {
          state.serverMetrics = data.metrics;
          state.metricsLoaded = true;
          if (Array.isArray(data.metrics.years)) state.historyYears = data.metrics.years;
        }
        try {
          localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
            serverDate: TODAY,
            bookings: state.displayBookings,
            metrics: state.serverMetrics
          }));
        } catch {}
        state.displayRefreshedAt = data.refreshedAt || new Date().toISOString();
        state.displayLoaded = true;
        render();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function signOut(showToast = true) {
    state.token = "";
    state.isAuthenticated = false;
    state.bookingOtpVerified = false;
    state.bookingEmail = "";
    state.serverMetrics = null;
    state.historyRows = [];
    state.historyTotal = 0;
    state.historyTotalPages = 1;
    state.historyPage = 1;
    state.bookingEmailModal = false;
    state.bookingEmailError = "";
    state.submitAfterOtp = false;
    state.pendingBookingPayload = null;
    state.pendingNavToBook = false;
    state.pendingBookSlot = null;
    state.role = "User";
    state.currentUserName = "Guest";
    state.currentUserEmail = "";
    state.otpLogs = [];
    state.auditLogs = [];
    state.view = "overview";
    localStorage.removeItem("vc_portal_session");
    if (showToast) toast("Signed out.");
    render();
  }

  function isAdminRole() {
    return state.role === "VC Admin" || state.role === "SuperAdmin";
  }

  function canViewMeetingLink(b) {
    if (state.role !== "User") return true;
    return String(b.email || "").toLowerCase() === state.currentUserEmail.toLowerCase();
  }

  function visibleEmails() {
    if (state.role !== "User") return state.emails;
    const me = state.currentUserEmail.toLowerCase();
    return state.emails.filter(em => String(em.to || "").toLowerCase() === me || parseCcList(em.cc).includes(me));
  }

  function toast(msg, tone = "success") {
    state.toast = { msg, tone };
    render();
    setTimeout(() => {
      if (state.toast && state.toast.msg === msg) { state.toast = null; render(); }
    }, 4500);
  }

  function queueEmail(to, subject, body, ccStr = "") {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    state.emails.unshift({ ts, to, cc: parseCcList(ccStr).join(", "), subject, body });
  }

  function logAudit(action, target, detail = "") {
    const now = new Date();
    const ts = `${TODAY} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    state.auditLogs.unshift({ ts, actor: state.currentUserEmail, role: state.role, action, target, detail });
  }

  // Bookings that hold a slot on a date (Active, Pending, Completed; Cancelled & Rejected are open)
  function holdingBookingsOn(dateStr, listOverride = null) {
    const src = listOverride || state.bookings;
    return src
      .filter(b => b.date === dateStr && (b.status === "Active" || b.status === "Pending" || b.status === "Completed"))
      .sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime));
  }

  function confirmedOn(dateStr) {
    return holdingBookingsOn(dateStr).filter(b => b.status === "Active" || b.status === "Completed");
  }

  // Returns ALL holding bookings (Active, Pending, Completed) overlapping a slot in a given lane
  function getLaneBookings(dateStr, startStr, endStr, lane, listOverride = null) {
    const s1 = timeToMins(startStr);
    const e1 = timeToMins(endStr);
    return holdingBookingsOn(dateStr, listOverride).filter(b => {
      const bucket = b.resourceBucket || getResourceBucket(b.vcOption, b.category);
      if (lane && bucket !== lane) return false;
      return s1 < timeToMins(b.endTime) && e1 > timeToMins(b.startTime);
    });
  }

  // Resource-scoped conflict check:
  // - Studio: strictly 1 per slot (blocks Active, Pending, Completed)
  // - Hall: strictly 1 per slot (blocks Active, Pending, Completed)
  // - Link Only: UNLIMITED concurrent bookings per slot (never conflicts)
  function findConflict(dateStr, startStr, endStr, resourceBucket = null, ignoreId = null, listOverride = null) {
    if (resourceBucket === "Link Only") return null;
    const s1 = timeToMins(startStr);
    const e1 = timeToMins(endStr);
    const list = holdingBookingsOn(dateStr, listOverride);
    return list.find(b => {
      if (b.id === ignoreId) return false;
      const bucket = b.resourceBucket || getResourceBucket(b.vcOption, b.category);
      if (resourceBucket && bucket !== resourceBucket) return false;
      return s1 < timeToMins(b.endTime) && e1 > timeToMins(b.startTime);
    }) || null;
  }

  function getMetrics() {
    if (IS_LIVE_API && state.serverMetrics) {
      return {
        totalAllCount: Number(state.serverMetrics.totalAllCount) || 0,
        yearCount: Number(state.serverMetrics.yearCount) || 0,
        monthCount: Number(state.serverMetrics.monthCount) || 0,
        monthStudio: Number(state.serverMetrics.monthStudio) || 0,
        monthHall: Number(state.serverMetrics.monthHall) || 0,
        monthLink: Number(state.serverMetrics.monthLink) || 0,
        todayCount: Number(state.serverMetrics.todayCount) || 0,
        pendingCount: Number(state.serverMetrics.pendingCount) || 0
      };
    }
    const allDoneOrActive = state.bookings.filter(b => b.status === "Active" || b.status === "Completed");
    const curYear = TODAY.slice(0, 4);
    const curMonth = TODAY.slice(0, 7);
    const yearList = allDoneOrActive.filter(b => String(b.date).startsWith(curYear));
    const monthList = allDoneOrActive.filter(b => String(b.date).startsWith(curMonth));
    const todayList = allDoneOrActive.filter(b => b.date === TODAY);
    const pendingCount = state.bookings.filter(b => b.status === "Pending").length;
    return {
      totalAllCount: state.priorAllTimeBaseCount + allDoneOrActive.length,
      yearCount: state.priorYearBaseCount + yearList.length,
      monthCount: monthList.length,
      monthStudio: monthList.filter(b => getResourceBucket(b.vcOption, b.category) === "Studio").length,
      monthHall: monthList.filter(b => getResourceBucket(b.vcOption, b.category) === "Hall").length,
      monthLink: monthList.filter(b => getResourceBucket(b.vcOption, b.category) === "Link Only").length,
      todayCount: todayList.length,
      pendingCount
    };
  }

  // --- Navigation & Auth Prompts ---
  // Clicking Book VC asks for registered email ID ONLY — does NOT send OTP yet.
  // OTP is sent only after the user fills meeting details and clicks Confirm & Book VC.
  function requireLoginForBook(slotPayload = null) {
    state.pendingBookSlot = slotPayload;
    state.bookingEmailError = "";
    state.bookingEmailModal = true;
    state.mobileMenu = false;
    render();
  }

  function proceedWithBookingEmail(e) {
    if (e && e.preventDefault) e.preventDefault();
    const inputEl = document.getElementById("booking-entry-email");
    const email = (inputEl ? inputEl.value : state.bookingEmail).trim().toLowerCase();
    if (!email || !email.includes("@")) {
      state.bookingEmailError = "Please enter a valid registered email ID.";
      render();
      return;
    }
    state.bookingEmail = email;
    state.otpEmail = email;
    state.bookingEmailError = "";
    state.bookingEmailModal = false;
    if (state.pendingBookSlot) {
      state.bookForm.date = state.pendingBookSlot.date;
      state.bookForm.selectedSlots = [state.pendingBookSlot.startTime];
      if (state.pendingBookSlot.vcOption) {
        state.bookForm.vcOption = state.pendingBookSlot.vcOption;
        enforceBookingConstraints(state.bookForm);
      }
      state.pendingBookSlot = null;
    }
    state.view = "book";
    render();
  }

  function setView(v) {
    if (v === "book" && !state.isAuthenticated && !state.bookingEmail) {
      requireLoginForBook(null);
      return;
    }
    state.view = v;
    state.mobileMenu = false;
    render();
    if (v === "history" && IS_LIVE_API && state.token) {
      loadHistoryPage(state.historyPage || 1);
    }
  }

  function jumpToBookSlot(date, startTime, lane = null) {
    if (date < TODAY) {
      toast("Past dates cannot be booked. Please select today or a future date.", "error");
      return;
    }
    const vcOpt = lane ? defaultVcOptionForLane(lane) : state.bookForm.vcOption;
    if (!state.isAuthenticated && !state.bookingEmail) {
      requireLoginForBook({ date, startTime, vcOption: vcOpt });
      return;
    }
    state.bookForm.date = date;
    state.bookForm.selectedSlots = [startTime];
    if (lane) {
      state.bookForm.vcOption = vcOpt;
      enforceBookingConstraints(state.bookForm);
    }
    state.view = "book";
    render();
  }

  // --- Actions ---
  function switchRole(role) {
    if (IS_LIVE_API) return;
    state.role = role;
    const mapUser = {
      "User": { name: "Priya Nair", email: "priya.nair@enterprise.org" },
      "VC Admin": { name: "Ananya Rao", email: "ananya.rao@enterprise.org" },
      "Monitoring Admin": { name: "Rohan Deshmukh", email: "rohan.d@enterprise.org" },
      "SuperAdmin": { name: "Vikram Mehta", email: "vikram.mehta@enterprise.org" }
    };
    const u = mapUser[role] || mapUser["User"];
    state.currentUserName = u.name;
    state.currentUserEmail = u.email;
    state.otpEmail = u.email;
    if (role === "User" && ["approvals", "users", "monitoring", "audit", "otplogs"].includes(state.view)) state.view = "overview";
    if (role === "Monitoring Admin" && ["approvals", "users", "audit", "otplogs"].includes(state.view)) state.view = "monitoring";
    render();
  }

  function toggleTheme() {
    state.theme = state.theme === "light" ? "dark" : "light";
    localStorage.setItem("vc_theme", state.theme);
    render();
  }

  function toggleBookSlot(slot) {
    const f = state.bookForm;
    const bucket = getResourceBucket(f.vcOption, f.category);
    const conflict = findConflict(f.date, slot, addMins(slot, 60), bucket);
    if (conflict && isAdminRole()) {
      toast(`${bucket} slot (${format12h(slot)}) is already ${conflict.status.toLowerCase()} ("${conflict.title}"). Cancel or postpone it first to book directly.`, "error");
      return;
    }
    if (conflict && !f.selectedSlots.includes(slot)) {
      toast(`⚠️ ${bucket} slot (${format12h(slot)}) is already booked. Selecting as Waitlist — it may not be confirmed unless cancelled.`, "error");
    }
    if (f.selectedSlots.includes(slot)) {
      f.selectedSlots = f.selectedSlots.filter(s => s !== slot);
    } else {
      f.selectedSlots = [...f.selectedSlots, slot].sort((a, b) => timeToMins(a) - timeToMins(b));
    }
    render();
  }

  function onBookDateChange(val) {
    if (val && val < TODAY) {
      toast("Past dates are not allowed. Resetting to today.", "error");
      state.bookForm.date = TODAY;
    } else {
      state.bookForm.date = val || TODAY;
    }
    if (isAdminRole()) {
      const bucket = getResourceBucket(state.bookForm.vcOption, state.bookForm.category);
      state.bookForm.selectedSlots = state.bookForm.selectedSlots.filter(
        s => !findConflict(state.bookForm.date, s, addMins(s, 60), bucket)
      );
    }
    render();
  }

  function dropConflictingSelectedSlots() {
    if (!isAdminRole()) return;
    const f = state.bookForm;
    const bucket = getResourceBucket(f.vcOption, f.category);
    f.selectedSlots = f.selectedSlots.filter(s => !findConflict(f.date, s, addMins(s, 60), bucket));
  }

  function submitBookingRequest(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!state.isAuthenticated && !state.bookingEmail) {
      requireLoginForBook(null);
      return;
    }
    const f = state.bookForm;
    if (!f.date || f.date < TODAY) {
      toast("Past dates cannot be booked. Please select today or a future date.", "error");
      return;
    }
    if (!f.selectedSlots || f.selectedSlots.length === 0) {
      toast("Please select at least one 1-hour slot.", "error");
      return;
    }
    const participants = Number(f.participants);
    if (!participants || participants < 1) {
      toast("Please enter a valid number of participants (minimum 1).", "error");
      return;
    }
    if (participants > 250) {
      toast("Maximum allowed participants is 250.", "error");
      return;
    }
    if (f.category === "Physical meeting" && participants > 50) {
      toast("Physical meeting limit is 50 participants.", "error");
      return;
    }
    if (participants > 100 && !isClientLinkOption(f.vcOption) && f.category !== "Zoho meet") {
      toast("For 101–250 participants, only Zoho meet is available.", "error");
      return;
    }
    if (f.vcOption === "Link Only" && f.category === "Physical meeting") {
      toast("Link Only option cannot be used with Physical meeting.", "error");
      return;
    }
    if (!f.title.trim()) {
      toast("Please enter a meeting subject.", "error");
      return;
    }

    const weeks = Math.max(1, Math.min(4, Number(f.repeatWeeks) || 1));
    const bucket = getResourceBucket(f.vcOption, f.category);

    // Check Studio/Hall conflicts: Admin cannot double-book directly; Users are warned & submitted as WAITLIST.
    // Link Only is exempted (multiple concurrent bookings allowed).
    const waitlistHits = [];
    if (bucket !== "Link Only") {
      for (let w = 0; w < weeks; w++) {
        const dStr = addDaysISO(f.date, w * 7);
        f.selectedSlots.forEach((slot) => {
          const ov = findConflict(dStr, slot, addMins(slot, 60), bucket);
          if (ov) waitlistHits.push(`${formatDateDMY(dStr)} ${format12h(slot)} (${ov.title})`);
        });
      }
    }
    if (waitlistHits.length > 0 && isAdminRole()) {
      toast(`${bucket} slot already booked/held on ${waitlistHits[0]}. Cancel or postpone that booking first.`, "error");
      return;
    }

    // Show confirmation prompt stating which registered email ID will receive the link & details
    state.confirmBookingModal = {
      date: f.date,
      slots: [...f.selectedSlots],
      repeatWeeks: weeks,
      vcOption: f.category === "Physical meeting" ? "Physical" : f.vcOption,
      resourceBucket: bucket,
      category: f.category,
      participants,
      title: f.title.trim(),
      ccEmails: parseCcList(f.ccEmails).join(", "),
      clientLink: (isClientLinkOption(f.vcOption) || f.category === "Zoho meet") ? (f.clientLink || "").trim() : "",
      needRecording: Boolean(f.needRecording),
      needStreaming: Boolean(f.needStreaming),
      needParticipantList: Boolean(f.needParticipantList),
      waitlistHits,
      notes: f.notes.trim()
    };
    render();
  }

  async function finalizeBookingSubmission() {
    if (state.submitting || !state.confirmBookingModal) return;
    const cm = state.confirmBookingModal;

    // Guest flow: send OTP ONLY NOW (after user filled details and clicked Confirm & Book VC)
    if (!state.isAuthenticated) {
      state.pendingBookingPayload = cm;
      state.confirmBookingModal = null;
      state.submitAfterOtp = true;
      state.otpMode = "booking";
      state.loginRole = "User";
      state.otpEmail = state.bookingEmail;
      state.otpStep = "email";
      state.otpError = "";
      state.otpModal = true;
      await sendOtp();
      return;
    }

    state.submitting = true;
    render();

    if (IS_LIVE_API) {
      try {
        const res = await apiCall("createBooking", {
          date: cm.date,
          slots: cm.slots,
          repeatWeeks: cm.repeatWeeks,
          vcOption: cm.vcOption,
          category: cm.category,
          participants: cm.participants,
          clientLink: cm.clientLink,
          needRecording: Boolean(cm.needRecording),
          needStreaming: Boolean(cm.needStreaming),
          needParticipantList: Boolean(cm.needParticipantList),
          ccEmails: cm.ccEmails,
          title: cm.title,
          notes: cm.notes
        });
        state.confirmBookingModal = null;
        await loadBootstrap();
        toast(res.message || "VC booking submitted.");
        state.bookForm.title = "";
        state.bookForm.notes = "";
        state.bookForm.clientLink = "";
        state.bookForm.needRecording = false;
        state.bookForm.needStreaming = false;
        state.bookForm.needParticipantList = false;
        state.bookForm.ccEmails = "";
        state.bookForm.repeatWeeks = 1;
        state.bookForm.selectedSlots = [];
        state.selectedDate = cm.date;
        state.view = "overview";
      } catch (err) {
        toast(err.message, "error");
      } finally {
        state.submitting = false;
        render();
      }
      return;
    }

    // Demo mode
    const createdIds = [];
    for (let w = 0; w < cm.repeatWeeks; w++) {
      const dStr = addDaysISO(cm.date, w * 7);
      cm.slots.forEach((slot) => {
        const endTime = addMins(slot, 60);
        if (findConflict(dStr, slot, endTime, cm.resourceBucket)) return;
        let seq = state.bookings.length + 1;
        let id = `#VC${dStr.replace(/-/g, "").slice(2)}${String(seq).padStart(2, "0")}`;
        while (state.bookings.some(b => b.id === id)) {
          seq++;
          id = `#VC${dStr.replace(/-/g, "").slice(2)}${String(seq).padStart(2, "0")}`;
        }
        const autoConfirm = isAdminRole() && (cm.category !== "Zoho meet" || isClientLinkOption(cm.vcOption));
        const meetLink = cm.clientLink || (autoConfirm && cm.category === "Gmeet" && !isClientLinkOption(cm.vcOption) ? randomMeetCode() : "");
        const status = autoConfirm ? "Active" : "Pending";
        state.bookings.unshift({
          id, date: dStr, startTime: slot, endTime, title: cm.title,
          category: cm.category, meetLink, vcOption: cm.vcOption, resourceBucket: cm.resourceBucket,
          participants: cm.participants, ccEmails: cm.ccEmails,
          bookedBy: state.currentUserName, email: state.currentUserEmail, status, notes: cm.notes, avReady: false, shiftedMins: 0
        });
        createdIds.push(id);
        if (autoConfirm) {
          queueEmail(state.currentUserEmail, `Confirmed: ${cm.title} [${cm.category}]`, `Booking ${id} confirmed for ${formatDateDMY(dStr)} ${format12h(slot)}.${meetLink ? ` Link: ${meetLink}` : ""}`, cm.ccEmails);
          logAudit("BOOK_CONFIRM", id, `${cm.vcOption} · ${cm.category} (${dStr} ${slot})`);
        } else {
          logAudit("BOOK_SUBMIT", id, `${cm.vcOption} · ${cm.category} (${dStr} ${slot})`);
        }
      });
    }
    state.bookings = sortBookingsLatestFirst(state.bookings);
    state.confirmBookingModal = null;
    state.submitting = false;
    state.bookForm.title = "";
    state.bookForm.notes = "";
    state.bookForm.clientLink = "";
    state.bookForm.ccEmails = "";
    state.bookForm.repeatWeeks = 1;
    state.bookForm.selectedSlots = [];
    state.selectedDate = cm.date;
    state.view = "overview";
    toast(createdIds.length ? `Booked ${createdIds.length} ${cm.resourceBucket} slot(s) (${createdIds.join(", ")}). Details will be emailed to ${state.currentUserEmail}.` : "No slots booked (already occupied/held).", createdIds.length ? "success" : "error");
    render();
  }

  function openApproveModal(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    state.approveModal = {
      id: b.id,
      date: b.date,
      startTime: b.startTime,
      vcOption: b.category === "Physical meeting" ? "Physical meeting" : b.vcOption,
      participants: b.participants || 25,
      category: b.category,
      ccEmails: b.ccEmails || "",
      zohoLink: b.meetLink || "",
      adminNote: ""
    };
    render();
  }

  async function confirmApproval(e) {
    e.preventDefault();
    const m = state.approveModal;
    const b = findBookingById(x => x.id === m.id);
    if (!b) return;

    if (m.date < TODAY) { toast("Cannot confirm a booking on a past date.", "error"); return; }
    const p = Number(m.participants);
    if (!p || p < 1 || p > 250) { toast("Participants must be between 1 and 250.", "error"); return; }
    if (m.category === "Physical meeting" && p > 50) { toast("Physical meeting limit is 50 participants.", "error"); return; }
    if (p > 100 && !isClientLinkOption(m.vcOption) && m.category !== "Zoho meet") { toast("For 101–250 participants, only Zoho meet is available.", "error"); return; }
    if (m.category === "Zoho meet" && !isClientLinkOption(m.vcOption) && !m.zohoLink.trim()) { toast("Please enter the Zoho Meet link before confirming.", "error"); return; }

    if (IS_LIVE_API) {
      try {
        const res = await apiCall("approveBooking", {
          id: m.id, date: m.date, startTime: m.startTime, vcOption: m.vcOption,
          participants: p, category: m.category, ccEmails: parseCcList(m.ccEmails).join(", "),
          zohoLink: m.zohoLink.trim(), adminNote: m.adminNote.trim()
        });
        state.approveModal = null;
        await loadBootstrap();
        toast(res.message || `Approved ${m.id}`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }

    const newEnd = addMins(m.startTime, 60);
    const bucket = getResourceBucket(m.vcOption, m.category);
    const conflict = findConflict(m.date, m.startTime, newEnd, bucket, b.id);
    if (conflict) {
      toast(`${bucket} conflict on ${formatDateDMY(m.date)} ${format12h(m.startTime)} with "${conflict.title}".`, "error");
      return;
    }
    b.date = m.date; b.startTime = m.startTime; b.endTime = newEnd;
    b.vcOption = m.vcOption; b.resourceBucket = bucket; b.participants = p;
    b.category = m.category; b.ccEmails = parseCcList(m.ccEmails).join(", ");
    b.status = "Active";
    b.meetLink = m.category === "Physical meeting" ? "" : (isClientLinkOption(m.vcOption) ? (m.zohoLink.trim() || b.meetLink || "") : (m.category === "Gmeet" ? randomMeetCode() : m.zohoLink.trim()));
    queueEmail(b.email, `Approved: ${b.title} [${b.category}]`, `Confirmed ${formatDateDMY(b.date)} (${format12h(b.startTime)}–${format12h(b.endTime)}). ${b.meetLink ? `Link: ${b.meetLink}` : ""}`, b.ccEmails);
    logAudit("BOOK_CONFIRM", b.id, `${b.category} · ${b.vcOption} (${b.date} ${b.startTime})`);
    state.bookings = sortBookingsLatestFirst(state.bookings);
    state.approveModal = null;
    state.selectedDate = b.date;
    toast(`Approved ${b.id} and notified ${b.email}.`);
    render();
  }

  function openRejectModal(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    const baseDate = b.date < TODAY ? TODAY : b.date;
    const bucket = getResourceBucket(b.vcOption, b.category);
    const nextOpen = BASE_SLOTS.find(s => !findConflict(baseDate, s, addMins(s, 60), bucket, b.id));
    state.rejectModal = {
      id,
      suggestedDate: baseDate,
      suggestedTime: nextOpen || "17:00",
      ccEmails: b.ccEmails || "",
      reason: "Selected slot is unavailable."
    };
    render();
  }

  async function confirmReject(e) {
    e.preventDefault();
    const r = state.rejectModal;
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("rejectBooking", {
          id: r.id, suggestedDate: r.suggestedDate, suggestedTime: r.suggestedTime,
          ccEmails: parseCcList(r.ccEmails).join(", "), reason: r.reason.trim()
        });
        state.rejectModal = null;
        await loadBootstrap();
        toast(res.message || `Rejected ${r.id}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const b = findBookingById(x => x.id === r.id);
    if (!b) return;
    b.status = "Rejected";
    queueEmail(b.email, `Not Allotted — Revised Time Suggested: ${b.title}`, `Reason: ${r.reason}. Revised time: ${formatDateDMY(r.suggestedDate)} at ${format12h(r.suggestedTime)}.`, r.ccEmails);
    logAudit("BOOK_REJECT", b.id, r.reason);
    state.rejectModal = null;
    toast(`Rejected ${b.id}. Slot is now open for public booking.`);
    render();
  }

  function openRescheduleModal(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    const baseDate = b.date < TODAY ? TODAY : b.date;
    const vcOpt = b.category === "Physical meeting" ? "Physical meeting" : (VC_OPTIONS.includes(b.vcOption) ? b.vcOption : "Hall VC + Link");
    const bucket = getResourceBucket(vcOpt, b.category);
    const nextOpen = BASE_SLOTS.find(s => !findConflict(baseDate, s, addMins(s, 60), bucket, b.id));
    state.rescheduleModal = {
      id: b.id,
      origStatus: b.status,
      title: b.title,
      date: baseDate,
      startTime: nextOpen || "09:00",
      vcOption: vcOpt,
      category: b.category || "Gmeet",
      participants: b.participants || 25,
      ccEmails: b.ccEmails || "",
      zohoLink: b.meetLink || "",
      adminNote: ""
    };
    render();
  }

  async function confirmReschedule(e) {
    e.preventDefault();
    const m = state.rescheduleModal;
    if (!m) return;
    if (m.date < TODAY) { toast("Cannot reschedule to a past date.", "error"); return; }
    const p = Number(m.participants) || 0;
    if (p < 1 || p > 250) { toast("Participants must be between 1 and 250.", "error"); return; }
    if (m.category === "Physical meeting" && p > 50) { toast("Physical meeting limit is 50 participants.", "error"); return; }
    if (m.category === "Zoho meet" && !isClientLinkOption(m.vcOption) && !m.zohoLink.trim()) {
      toast("Please enter the Zoho Meet link.", "error");
      return;
    }

    if (IS_LIVE_API) {
      try {
        const res = await apiCall("rescheduleBooking", {
          id: m.id, date: m.date, startTime: m.startTime,
          vcOption: m.category === "Physical meeting" ? "Physical" : m.vcOption,
          category: m.category, participants: p,
          ccEmails: parseCcList(m.ccEmails).join(", "),
          zohoLink: m.zohoLink.trim(), adminNote: m.adminNote.trim()
        });
        state.rescheduleModal = null;
        await loadBootstrap();
        toast(res.message || `Rescheduled ${m.id}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }

    const b = findBookingById(x => x.id === m.id);
    if (!b) return;
    const newEnd = addMins(m.startTime, 60);
    const bucket = getResourceBucket(m.vcOption, m.category);
    const conflict = findConflict(m.date, m.startTime, newEnd, bucket, b.id);
    if (conflict) {
      toast(`Target ${bucket} slot conflicts with "${conflict.title}". Choose another slot.`, "error");
      return;
    }
    const oldStatus = b.status;
    b.date = m.date; b.startTime = m.startTime; b.endTime = newEnd;
    b.vcOption = m.category === "Physical meeting" ? "Physical" : m.vcOption;
    b.resourceBucket = bucket; b.category = m.category; b.participants = p;
    b.ccEmails = parseCcList(m.ccEmails).join(", ");
    b.status = "Active"; b.avReady = false; b.shiftedMins = 0;
    b.meetLink = m.category === "Physical meeting" ? "" : (isClientLinkOption(m.vcOption) ? (m.zohoLink.trim() || b.meetLink) : (m.category === "Gmeet" ? randomMeetCode() : m.zohoLink.trim()));
    state.bookings = sortBookingsLatestFirst(state.bookings);
    queueEmail(b.email, `Rescheduled: ${b.title} [${b.category}]`, `Revoked from ${oldStatus} and rescheduled to ${formatDateDMY(b.date)} ${format12h(b.startTime)} (${b.vcOption}).`, b.ccEmails);
    logAudit("BOOK_REVOKE_RESCHEDULE", b.id, `${oldStatus} → Active (${b.date} ${b.startTime}, ${b.vcOption})`);
    state.rescheduleModal = null;
    toast(`Revoked & rescheduled ${b.id} to ${formatDateDMY(b.date)} ${format12h(b.startTime)}.`);
    render();
  }

  async function adminCancelBooking(id) {
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("cancelBooking", { id });
        await loadBootstrap();
        toast(res.message || `Cancelled ${id}. Slot is now open for public booking.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    b.status = "Cancelled";
    queueEmail(b.email, `Cancelled by Admin: ${b.title}`, `Booking ${b.id} on ${formatDateDMY(b.date)} (${format12h(b.startTime)}) was cancelled. Slot released for public booking.`, b.ccEmails || "");
    logAudit("BOOK_CANCEL", b.id, `Cancelled by ${state.role}`);
    toast(`Cancelled ${b.id}. Slot ${format12h(b.startTime)} is now open for public booking.`);
    render();
  }

  async function userCancelOwnBooking(id) {
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("cancelBooking", { id });
        await loadBootstrap();
        toast(res.message || `Cancelled ${id}. Slot released.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    if (b.email.toLowerCase() !== state.currentUserEmail.toLowerCase()) {
      toast("You can only cancel your own bookings.", "error");
      return;
    }
    b.status = "Cancelled";
    queueEmail(b.email, `Self-Cancelled: ${b.title}`, `You cancelled ${b.id} on ${formatDateDMY(b.date)} (${format12h(b.startTime)}). Slot released.`, b.ccEmails || "");
    logAudit("USER_SELF_CANCEL", b.id, `Cancelled by ${b.email}`);
    toast(`Cancelled ${b.id}. Slot released for public booking.`);
    render();
  }

  function openExtendModal(id) {
    state.extendModal = { id, extraMins: 30 };
    render();
  }

  async function confirmExtend(e) {
    e.preventDefault();
    const ex = state.extendModal;
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("extendMeeting", { id: ex.id, extraMins: Number(ex.extraMins) });
        state.extendModal = null;
        await loadBootstrap();
        toast(res.message || `Extended ${ex.id}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const target = findBookingById(x => x.id === ex.id);
    if (!target) return;
    const delta = Number(ex.extraMins);
    const oldEnd = timeToMins(target.endTime);
    const tBucket = getResourceBucket(target.vcOption, target.category);
    target.endTime = addMins(target.endTime, delta);
    target.shiftedMins = (target.shiftedMins || 0) + delta;

    const affected = state.bookings.filter(b =>
      b.id !== target.id && b.date === target.date &&
      getResourceBucket(b.vcOption, b.category) === tBucket &&
      (b.status === "Active" || b.status === "Pending") && timeToMins(b.startTime) >= oldEnd
    );
    affected.forEach(b => {
      const prev = `${format12h(b.startTime)}–${format12h(b.endTime)}`;
      b.startTime = addMins(b.startTime, delta);
      b.endTime = addMins(b.endTime, delta);
      b.shiftedMins = (b.shiftedMins || 0) + delta;
      queueEmail(b.email, `Schedule Extended (+${delta} min): ${b.title}`, `Live ${tBucket} meeting extended. Shifted from ${prev} to ${format12h(b.startTime)}–${format12h(b.endTime)}.`, b.ccEmails || "");
    });
    logAudit("EXTEND_LIVE", target.id, `+${delta}m (${tBucket}, ${affected.length} shifted)`);
    state.extendModal = null;
    toast(`Extended live ${tBucket} meeting +${delta}m. ${affected.length} later booking(s) shifted.`);
    render();
  }

  function openAvReadyModal(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    if (b.avReady) {
      // Directly unmark AV Ready
      submitAvReady(id, false, false, "");
      return;
    }
    state.avReadyModal = {
      id: b.id,
      title: b.title,
      email: b.email,
      ccEmails: b.ccEmails || "",
      notifyUsers: true,
      avNote: ""
    };
    render();
  }

  async function submitAvReady(id, avReady, notifyUsers, avNote) {
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("toggleAvReady", { id, avReady, notifyUsers, avNote });
        state.avReadyModal = null;
        await loadBootstrap();
        toast(res.message || "AV readiness updated.");
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    b.avReady = avReady;
    if (avReady && notifyUsers) {
      queueEmail(b.email, `AV Ready: ${b.title} (${b.vcOption})`, `AV setup is ready for ${b.id}.${avNote ? ` Note: ${avNote}` : ""}`, b.ccEmails || "");
    }
    logAudit("AV_READY_TOGGLE", b.id, (avReady ? "AV Ready" : "Pending") + (avReady && notifyUsers ? " (emailed)" : ""));
    state.avReadyModal = null;
    toast(`${b.id} marked ${avReady ? "AV Ready" : "AV Pending"}${avReady && notifyUsers ? " & user notified" : ""}.`);
    render();
  }

  async function confirmAvReadyModal(e) {
    e.preventDefault();
    const m = state.avReadyModal;
    if (!m) return;
    await submitAvReady(m.id, true, Boolean(m.notifyUsers), (m.avNote || "").trim());
  }

  async function onboardUser(e) {
    e.preventDefault();
    const f = e.target;
    const name = f.name.value.trim();
    const email = f.email.value.trim().toLowerCase();
    const dept = f.dept.value.trim() || "General";
    const role = f.role.value;
    const pin = (f.pin?.value || "").trim();
    if (!name || !email) return;
    if (pin && !/^\d{4}$/.test(pin)) { toast("Optional PIN must be exactly 4 digits.", "error"); return; }

    if (IS_LIVE_API) {
      try {
        const res = await apiCall("onboardUser", { name, email, dept, role, pin });
        f.reset();
        await loadBootstrap();
        toast(res.message || `Onboarded ${name}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    if (state.users.some(u => u.email === email)) { toast("Email already onboarded.", "error"); return; }
    const nextNum = state.users.reduce((max, u) => Math.max(max, parseInt(u.id.replace(/\D/g, ""), 10) || 0), 0) + 1;
    const id = `U-${String(nextNum).padStart(2, "0")}`;
    state.users.push({ id, name, email, dept, role, status: "Active" });
    logAudit("USER_ONBOARD", id, `${name} (${email}, ${role})`);
    f.reset();
    toast(`Onboarded ${name} (${role}) for OTP login.`);
    render();
  }

  async function bulkOnboardUsers(e) {
    e.preventDefault();
    const lines = (state.bulkUsersText || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) { toast("Paste at least one user line (Name, email, Section) or email.", "error"); return; }
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("bulkOnboardUsers", { lines });
        state.bulkUsersText = "";
        await loadBootstrap();
        toast(res.message || "Bulk onboarding completed.");
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    let added = 0; let skipped = 0;
    lines.forEach(line => {
      const parts = line.split(",").map(p => p.trim());
      let name = "", email = "", dept = "General";
      if (parts.length === 1 && parts[0].includes("@")) {
        email = parts[0].toLowerCase();
        name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      } else if (parts.length >= 2) {
        name = parts[0]; email = parts[1].toLowerCase(); dept = parts[2] || "General";
      }
      if (!email || !email.includes("@") || state.users.some(u => u.email.toLowerCase() === email)) { skipped++; return; }
      const nextNum = state.users.reduce((max, u) => Math.max(max, parseInt(u.id.replace(/\D/g, ""), 10) || 0), 0) + 1;
      state.users.push({ id: `U-${String(nextNum).padStart(2, "0")}`, name: name || email, email, dept, role: "User", status: "Active" });
      added++;
    });
    if (added > 0) logAudit("USER_BULK_ONBOARD", `${added} users`, `Skipped ${skipped}`);
    state.bulkUsersText = "";
    toast(`Bulk onboarded ${added} user(s)${skipped ? ` (${skipped} skipped/duplicate)` : ""}.`, added > 0 ? "success" : "error");
    render();
  }

  function canManageTargetUser(u) {
    if (state.role === "SuperAdmin") return true;
    if (state.role === "VC Admin") return u.role === "User";
    return false;
  }

  function openEditUserModal(id) {
    const u = state.users.find(x => x.id === id);
    if (!u || !canManageTargetUser(u)) { toast("Only SuperAdmin can edit admin accounts.", "error"); return; }
    state.editUserModal = { id: u.id, name: u.name, email: u.email, dept: u.dept || "General", role: u.role, status: u.status, pin: "" };
    render();
  }

  async function saveAdminPassword(e) {
    e.preventDefault();
    const p1 = (e.target.newPass?.value || "").trim();
    const p2 = (e.target.confirmPass?.value || "").trim();
    if (p1.length < 6) { toast("Password must be at least 6 characters.", "error"); return; }
    if (p1 !== p2) { toast("Passwords do not match.", "error"); return; }
    if (!IS_LIVE_API) { toast("Demo mode: password updated locally."); e.target.reset(); return; }
    try {
      const res = await apiCall("setAdminPassword", { newPassword: p1 });
      e.target.reset();
      toast(res.message || "VC Admin password updated.");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function saveEditUser(e) {
    e.preventDefault();
    const m = state.editUserModal;
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("editUser", m);
        state.editUserModal = null;
        await loadBootstrap();
        toast(res.message || `Updated user ${m.name}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const u = state.users.find(x => x.id === m.id);
    if (!u) return;
    const email = m.email.trim().toLowerCase();
    if (state.users.some(x => x.id !== u.id && x.email.toLowerCase() === email)) { toast("Another user already uses this email.", "error"); return; }
    u.name = m.name.trim(); u.email = email; u.dept = m.dept.trim() || "General";
    if (state.role === "SuperAdmin") u.role = m.role;
    u.status = m.status;
    state.editUserModal = null;
    toast(`Updated user ${u.name}.`);
    render();
  }

  async function toggleUserStatus(id) {
    const u = state.users.find(x => x.id === id);
    if (!u || !canManageTargetUser(u)) return;
    const nextStatus = u.status === "Active" ? "Suspended" : "Active";
    if (IS_LIVE_API) {
      try {
        await apiCall("editUser", { id: u.id, name: u.name, email: u.email, dept: u.dept, role: u.role, status: nextStatus });
        await loadBootstrap();
        toast(`${u.name} is now ${nextStatus}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    u.status = nextStatus;
    render();
  }

  function openDeleteUserModal(id) {
    const u = state.users.find(x => x.id === id);
    if (!u) return;
    if (!canManageTargetUser(u)) { toast("Only SuperAdmin can delete admin accounts.", "error"); return; }
    if (u.email.toLowerCase() === state.currentUserEmail.toLowerCase()) { toast("You cannot delete your own active account.", "error"); return; }
    state.deleteUserModal = { id: u.id, name: u.name, email: u.email, role: u.role };
    render();
  }

  async function confirmDeleteUser() {
    const d = state.deleteUserModal;
    if (!d) return;
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("deleteUser", { id: d.id });
        state.deleteUserModal = null;
        await loadBootstrap();
        toast(res.message || `Deleted ${d.name}.`);
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    state.users = state.users.filter(u => u.id !== d.id);
    state.deleteUserModal = null;
    toast(`Deleted user ${d.name}.`);
    render();
  }

  // --- OTP & Password Auth ---
  async function sendOtp() {
    const isBookingMode = state.otpMode === "booking";
    const selectedRole = isBookingMode ? "User" : (document.getElementById("login-role")?.value || state.loginRole || "User");
    state.loginRole = selectedRole;
    const useEmailInput = isBookingMode || selectedRole === "User";

    let email = "";
    if (useEmailInput) {
      const el = document.getElementById("otp-email");
      email = (el ? el.value : state.otpEmail).trim().toLowerCase();
      state.otpEmail = email;
      if (!email || !email.includes("@")) {
        state.otpError = "Please enter your valid registered email ID.";
        render();
        return;
      }
    }

    if (IS_LIVE_API) {
      try {
        const preferredMethod = (useEmailInput && state.userAuthMethod === "pin") ? "pin" : "otp";
        const res = await apiCall("requestOtp", useEmailInput ? { email, preferredMethod } : { role: selectedRole });
        state.otpError = "";
        if (res.email) state.otpEmail = res.email;
        if (res.authMethod === "password") {
          state.otpStep = "password";
          toast("VC Admin detected. Enter your password.");
        } else if (res.authMethod === "pin") {
          state.otpStep = "pin";
          toast("Enter your 4-digit PIN.");
        } else {
          state.otpStep = "code";
          toast(`6-digit OTP sent to ${state.otpEmail}.`);
        }
        render();
      } catch (err) {
        state.otpError = err.message;
        render();
      }
      return;
    }

    const user = useEmailInput
      ? state.users.find(u => u.email.toLowerCase() === email)
      : state.users.find(u => u.role === selectedRole && u.status === "Active");

    if (!user) {
      state.otpError = useEmailInput
        ? "Email is not registered. Please contact VC Admin for registration."
        : `No active account found for role: ${selectedRole}.`;
      render();
      return;
    }
    if (user.status !== "Active") { state.otpError = "Account is Suspended. Contact VC Admin."; render(); return; }
    state.otpEmail = user.email;
    state.otpError = "";
    if (user.role === "VC Admin") { state.otpStep = "password"; render(); return; }
    state.otpCode = String(Math.floor(100000 + Math.random() * 900000));
    state.otpStep = "code";
    state.otpLogs.unshift({ email: user.email, otpCode: state.otpCode, expiresAt: new Date(Date.now() + 600000).toISOString(), attempts: 0, used: false, createdAt: new Date().toISOString() });
    queueEmail(user.email, `Login OTP: ${state.otpCode}`, `Your one-time login code is ${state.otpCode}.`);
    render();
  }

  async function finishSignIn(user, token) {
    state.token = token || state.token;
    state.isAuthenticated = true;
    state.bookingOtpVerified = true;
    state.role = user.role;
    state.currentUserName = user.name;
    state.currentUserEmail = user.email;
    state.otpModal = false;
    state.otpStep = "email";
    state.otpError = "";
    if (token) {
      localStorage.setItem("vc_portal_session", JSON.stringify({ token, user }));
    }
    if (IS_LIVE_API) {
      await loadBootstrap();
    }
    if (state.submitAfterOtp && state.pendingBookingPayload) {
      const payload = state.pendingBookingPayload;
      state.submitAfterOtp = false;
      state.pendingBookingPayload = null;
      state.confirmBookingModal = payload;
      await finalizeBookingSubmission();
      return;
    }
    if (state.pendingNavToBook) {
      const ps = state.pendingBookSlot;
      state.pendingNavToBook = false;
      state.pendingBookSlot = null;
      if (ps) {
        state.bookForm.date = ps.date;
        state.bookForm.selectedSlots = [ps.startTime];
        if (ps.vcOption) {
          state.bookForm.vcOption = ps.vcOption;
          enforceBookingConstraints(state.bookForm);
        }
      }
      state.view = "book";
      toast(`Signed in as ${user.name}. Ready to book VC.`);
      render();
      return;
    }
    toast(`Signed in as ${user.name} (${user.role})`);
    render();
  }

  async function verifyPassword() {
    const password = (document.getElementById("otp-password")?.value || "");
    if (!password) { state.otpError = "Please enter VC Admin password."; render(); return; }
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("verifyPassword", { email: state.otpEmail, password });
        await finishSignIn(res.user, res.token);
      } catch (err) {
        state.otpError = err.message;
        render();
      }
      return;
    }
    if (password !== "VCAdmin@2026") { state.otpError = "Incorrect VC Admin password."; render(); return; }
    const user = state.users.find(u => u.email.toLowerCase() === state.otpEmail.toLowerCase());
    if (user) await finishSignIn(user, "");
  }

  async function verifyOtp() {
    const entered = (document.getElementById("otp-code")?.value || "").trim();
    if (!entered) { state.otpError = "Please enter the 6-digit OTP."; render(); return; }
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("verifyOtp", { email: state.otpEmail, otp: entered });
        await finishSignIn(res.user, res.token);
      } catch (err) {
        state.otpError = err.message;
        render();
      }
      return;
    }
    if (entered !== state.otpCode) { state.otpError = "Incorrect OTP. Please retry."; render(); return; }
    const user = state.users.find(u => u.email.toLowerCase() === state.otpEmail.toLowerCase());
    if (user) await finishSignIn(user, "");
  }

  // --- History Filtering ---
  function getFilteredHistory() {
    const q = state.historySearch.toLowerCase();
    return sortBookingsLatestFirst(state.bookings).filter(b => {
      const yr = String(b.date || "").slice(0, 4);
      const mo = String(b.date || "").slice(5, 7);
      const my = state.historyYear === "All" || yr === state.historyYear;
      const mm = state.historyMonth === "All" || mo === state.historyMonth;
      const mf =
        state.historyFilter === "All" ||
        b.category === state.historyFilter ||
        b.vcOption === state.historyFilter ||
        b.resourceBucket === state.historyFilter ||
        getResourceBucket(b.vcOption, b.category) === state.historyFilter ||
        b.status === state.historyFilter;
      const mq = !q || String(b.title || "").toLowerCase().includes(q) || String(b.bookedBy || "").toLowerCase().includes(q) || String(b.id || "").toLowerCase().includes(q);
      return my && mm && mf && mq;
    });
  }

  async function exportHistoryCsv() {
    let filtered = [];
    if (IS_LIVE_API && state.token) {
      try {
        toast("Preparing CSV export...", "success");
        const data = await apiCall("exportBookingsHistory", {
          year: state.historyYear,
          month: state.historyMonth,
          filter: state.historyFilter,
          search: state.historySearch
        });
        filtered = (data && data.rows ? data.rows : []).map(normalizeBooking);
      } catch (err) {
        toast(err.message, "error");
        return;
      }
    } else {
      filtered = getFilteredHistory();
    }
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Booking ID", "Date", "Start", "End", "Resource", "VC Option", "Category", "Participants", "Subject", "Host", "Status", "CC Emails", "Meeting Link"];
    const rows = filtered.map(b => [
      b.id, formatDateDMY(b.date), format12h(b.startTime), format12h(b.endTime),
      getResourceBucket(b.vcOption, b.category), b.vcOption, b.category, b.participants,
      b.title, b.bookedBy, b.status, b.ccEmails || "",
      canViewMeetingLink(b) ? (b.meetLink || "") : "Restricted"
    ].map(esc).join(","));
    const csv = [header.map(esc).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vcr-portal-bookings-${TODAY}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast(`Exported ${filtered.length} booking(s) to CSV.`);
  }

  function toggleDisplayMode(enable) {
    state.displayMode = enable;
    if (enable) {
      window.location.hash = "display";
      startDisplayTimers();
      loadPublicDisplay();
    } else {
      stopDisplayTimers();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    render();
  }

  function toggleBrowserFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => toast("Browser fullscreen unavailable; display view is active.", "error"));
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  function appendCcEmail(email, targetObj) {
    const existing = parseCcList(targetObj.ccEmails);
    if (!existing.includes(email.toLowerCase())) existing.push(email.toLowerCase());
    targetObj.ccEmails = existing.join(", ");
    render();
  }

  // --- UI Helpers ---
  function statusBadge(status) {
    const styles = {
      Active: "bg-[#19C39C] text-white",
      Completed: "bg-[#64748B] text-white",
      Pending: "bg-[#F59E0B] text-white",
      Rejected: "bg-[#EF4444] text-white",
      Cancelled: "bg-[#94A3B8] text-white"
    };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${styles[status] || 'bg-slate-500 text-white'}">${escapeHtml(status)}</span>`;
  }

  function laneChip(lane, bookingsOrBooking, isPastDate = false) {
    const list = Array.isArray(bookingsOrBooking)
      ? bookingsOrBooking
      : (bookingsOrBooking ? [bookingsOrBooking] : []);
    if (lane === "Link Only") {
      if (list.length === 0) {
        if (isPastDate) {
          return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#64748B]/15 text-[var(--text-muted)]">Link: Closed</span>`;
        }
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#10B981]/15 text-[#10B981]">Link: Open</span>`;
      }
      if (isPastDate) {
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#64748B]/15 text-[var(--text-muted)]">Link: ${list.length} Completed</span>`;
      }
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#009AA8]/15 text-[var(--text-id)]">Link: ${list.length} Booked · Open</span>`;
    }
    const booking = list[0];
    if (!booking) {
      if (isPastDate) {
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#64748B]/15 text-[var(--text-muted)]">${lane}: Closed</span>`;
      }
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#10B981]/15 text-[#10B981]">${lane}: Free</span>`;
    }
    const isPending = booking.status === "Pending";
    const isDone = booking.status === "Completed" || isPastDate;
    const cls = isDone ? "bg-[#64748B]/15 text-[var(--text-muted)]" : isPending ? "bg-[#F59E0B]/20 text-[#D97706]" : "bg-[#EF4444]/15 text-[#EF4444]";
    const lbl = isDone ? "Booked" : isPending ? "Pending" : "Booked";
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}">${lane}: ${lbl}</span>`;
  }

  async function verifyPin() {
    const pin = (document.getElementById("otp-pin")?.value || "").trim();
    if (!/^\d{4}$/.test(pin)) { state.otpError = "Please enter a valid 4-digit numeric PIN."; render(); return; }
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("verifyPin", { email: state.otpEmail, pin });
        await finishSignIn(res.user, res.token);
      } catch (err) {
        state.otpError = err.message;
        render();
      }
      return;
    }
    const user = state.users.find(u => u.email.toLowerCase() === state.otpEmail.toLowerCase());
    if (user) await finishSignIn(user, "");
  }

  function formatShareInvite(b) {
    const extras = [];
    if (b.needRecording) extras.push("Recording");
    if (b.needStreaming) extras.push("Streaming");
    if (b.needParticipantList) extras.push("Participant List");
    const lines = [
      `Meeting: ${b.title}`,
      `Date: ${formatDateDMY(b.date)}`,
      `Time: ${format12h(b.startTime)} – ${format12h(b.endTime)}`,
      `Mode: ${b.vcOption} (${b.category})`,
      b.meetLink ? `Join Link: ${b.meetLink}` : `Venue: VC Hall (In-Person)`
    ];
    if (extras.length) lines.push(`Options: ${extras.join(", ")}`);
    return lines.join("\n");
  }

  function copyInviteMessage(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    state.inviteModal = {
      id: b.id,
      title: b.title,
      text: formatShareInvite(b),
      copied: false
    };
    render();
  }

  function copyInviteModalText() {
    if (!state.inviteModal) return;
    const text = state.inviteModal.text;
    const markCopied = () => {
      if (state.inviteModal) {
        state.inviteModal.copied = true;
        toast("✓ Invitation copied — ready to paste in WhatsApp / Email!");
        render();
        setTimeout(() => {
          if (state.inviteModal && state.inviteModal.copied) {
            state.inviteModal.copied = false;
            render();
          }
        }, 2500);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(() => {
        const ta = document.getElementById("invite-modal-text");
        if (ta) { ta.select(); try { document.execCommand("copy"); markCopied(); } catch { toast("Select the text and press Ctrl+C.", "error"); } }
      });
    } else {
      const ta = document.getElementById("invite-modal-text");
      if (ta) { ta.select(); try { document.execCommand("copy"); markCopied(); } catch { toast("Select the text and press Ctrl+C.", "error"); } }
    }
  }

  function openLinkModal(id) {
    const b = findBookingById(x => x.id === id);
    if (!b) return;
    state.linkModal = { id: b.id, title: b.title, meetLink: b.meetLink || "" };
    render();
  }

  async function saveClientLink(e) {
    e.preventDefault();
    const lm = state.linkModal;
    if (!lm) return;
    const meetLink = (lm.meetLink || "").trim();
    if (IS_LIVE_API) {
      try {
        const res = await apiCall("updateClientLink", { id: lm.id, meetLink });
        state.linkModal = null;
        await loadBootstrap();
        toast(res.message || "Client meeting link updated.");
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    const b = findBookingById(x => x.id === lm.id);
    if (b) b.meetLink = meetLink;
    state.linkModal = null;
    toast(`Client meeting link updated for ${lm.id}.`);
    render();
  }

  function renderLinkDisplay(b) {
    if (b.category === "Physical meeting") return "";
    const isOwner = String(b.email || "").toLowerCase() === state.currentUserEmail.toLowerCase();
    const canEditClientLink = isClientLinkOption(b.vcOption) && (isAdminRole() || isOwner) && (b.status === "Pending" || b.status === "Active");

    if (b.status !== "Active" && b.status !== "Completed") {
      if (canEditClientLink) {
        return `
          <div class="flex flex-wrap items-center gap-2 mt-0.5">
            ${b.meetLink ? `<span class="text-xs text-[var(--text-id)] truncate font-medium">${escapeHtml(b.meetLink)}</span>` : `<span class="text-xs text-[var(--text-muted)]">Client link pending</span>`}
            <button type="button" onclick="VC.openLinkModal('${b.id}')" class="px-2 py-0.5 rounded-full text-[11px] font-semibold border border-[#5B6DF6]/40 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">${b.meetLink ? "✏ Edit Link" : "🔗 Add Link"}</button>
          </div>
        `;
      }
      return "";
    }
    if (!canViewMeetingLink(b)) {
      return `<div class="text-xs text-[var(--text-muted)] mt-0.5">🔒 Meeting link visible to host only</div>`;
    }
    if (!b.meetLink && !canEditClientLink) return "";
    return `
      <div class="flex flex-wrap items-center gap-2 mt-0.5">
        ${b.meetLink ? `<span class="text-xs text-[var(--text-id)] truncate font-medium">${escapeHtml(b.meetLink)}</span>` : `<span class="text-xs text-[var(--text-muted)]">Client link not added yet</span>`}
        ${b.meetLink ? `<button type="button" onclick="VC.copyInviteMessage('${b.id}')" class="px-2 py-0.5 rounded-full text-[11px] font-semibold border border-[#009AA8]/40 text-[var(--text-id)] hover:bg-[var(--bg-hover)]">📋 Copy Invite</button>` : ""}
        ${canEditClientLink ? `<button type="button" onclick="VC.openLinkModal('${b.id}')" class="px-2 py-0.5 rounded-full text-[11px] font-semibold border border-[#5B6DF6]/40 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">${b.meetLink ? "✏ Edit Link" : "🔗 Add Link"}</button>` : ""}
      </div>
    `;
  }

  // --- Layout ---
  function renderTopHeader() {
    const topLinks = [
      { id: "overview", label: "Overview" },
      { id: "book", label: "Book VC" },
      { id: "history", label: "Meeting History" }
    ];
    return `
      <header class="grad-topbar border-b border-[var(--border-ui)] sticky top-0 z-30">
        <div class="h-16 px-5 sm:px-7 flex items-center justify-between gap-4">
          <div class="flex items-center gap-6 min-w-0">
            <button onclick="VC.toggleMobileMenu()"
              class="md:hidden px-3 py-1.5 rounded-lg border border-[var(--border-input)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm font-medium">
              Menu
            </button>
            <div class="flex items-center gap-3 shrink-0">
              <div class="w-10 h-10 rounded-xl grad-pill text-white flex items-center justify-center text-xs font-extrabold tracking-wider shadow-sm">VCR</div>
              <div class="min-w-0 leading-tight">
                <h1 class="text-base sm:text-lg font-bold tracking-tight truncate" style="color: var(--topbar-text)">${escapeHtml(CFG.PORTAL_TITLE || "VCR Portal")}</h1>
                <div class="text-[11px] font-medium truncate text-[var(--text-muted)]">Video Conference Reservation Portal</div>
              </div>
            </div>
            <nav class="hidden lg:flex items-center gap-6 shrink-0">
              ${topLinks.map(l => `
                <button onclick="VC.setView('${l.id}')"
                  class="text-sm font-medium py-5 whitespace-nowrap border-b-2 transition ${state.view === l.id ? 'border-[#5B6DF6] font-semibold text-[var(--text-main)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'}">
                  ${l.label}
                </button>
              `).join("")}
            </nav>
          </div>

          <div class="flex items-center gap-2.5 shrink-0">
            <button onclick="VC.toggleDisplayMode(true)" title="Open No-Login Full-Screen VC Display"
              class="px-3 py-1.5 rounded-full text-sm font-semibold border border-[#009AA8]/40 bg-[var(--bg-card)] text-[var(--text-id)] hover:bg-[var(--bg-hover)]">
              📺 VC Display
            </button>
            <button onclick="VC.toggleTheme()" title="Toggle Light / Dark Mode"
              class="px-3 py-1.5 rounded-full text-sm font-medium border border-[var(--border-input)] bg-[var(--bg-card)] text-[var(--text-main)] hover:opacity-90">
              ${state.theme === "dark" ? "☀ Light" : "🌙 Dark"}
            </button>
            ${state.isAuthenticated ? `
              <button onclick="VC.signOut()" class="px-3.5 py-1.5 rounded-full text-sm font-semibold border border-[var(--border-input)] bg-[var(--bg-card)] text-[var(--text-main)]">
                Sign Out
              </button>
            ` : `
              <button onclick="VC.openOtpModal('login')" title="Login (User / Admin)"
                class="px-4 py-1.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-input)] flex items-center justify-center text-sm font-semibold text-[#5B6DF6] hover:opacity-90">
                🔑 Login
              </button>
            `}
          </div>
        </div>
      </header>
    `;
  }

  function renderSidebar() {
    const pendingCount = state.bookings.filter(b => b.status === "Pending").length;
    const mailCount = visibleEmails().length;
    // Overview tab is FIRST
    const items = [
      { id: "overview", label: "Overview", icon: "⊞" },
      { id: "book", label: "Book VC", icon: "🔍" },
      { id: "history", label: "Meeting History", icon: "🎫" }
    ];
    if (isAdminRole()) {
      items.push({ id: "approvals", label: `Approvals (${pendingCount})`, icon: "✓" });
      items.push({ id: "users", label: "Onboard Users", icon: "👥" });
      items.push({ id: "otplogs", label: `OTP Logs (${state.otpLogs.length})`, icon: "🔐" });
    }
    if (state.isAuthenticated && state.role !== "User") {
      items.push({ id: "monitoring", label: "Live & AV Monitor", icon: "📡" });
    }
    if (state.role === "SuperAdmin") {
      items.push({ id: "audit", label: `Audit Logs (${state.auditLogs.length})`, icon: "🛡" });
    }
    if (isAdminRole()) {
      items.push({ id: "mail", label: `Mail Outbox (${mailCount})`, icon: "✉" });
    }
    items.push({ id: "learn", label: "Learn This Portal", icon: "📖" });

    return `
      <aside class="${state.mobileMenu ? 'fixed inset-y-16 left-0 z-40 block' : 'hidden'} md:block w-64 shrink-0 p-5 flex flex-col justify-between border-r border-[var(--border-sidebar)]" style="background: var(--bg-sidebar)">
        <div class="space-y-2">
          ${items.map(it => {
            const active = state.view === it.id;
            return `
              <button onclick="VC.setView('${it.id}')"
                class="w-full flex items-center gap-3 px-4 py-3 rounded-full text-sm font-medium transition text-left
                  ${active ? 'grad-pill text-white shadow-sm' : 'text-[var(--text-main)] hover:bg-[var(--bg-card)]/70'}">
                <span class="text-sm opacity-90">${it.icon}</span>
                <span class="truncate">${it.label}</span>
              </button>
            `;
          }).join("")}

          <div class="pt-6 mt-6 border-t border-[var(--border-ui)]">
            <div class="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">My Account</div>
            <div class="px-4 py-2 text-sm text-[var(--text-main)]">
              <div class="font-medium truncate">👤 ${escapeHtml(state.currentUserName)}</div>
              <div class="text-xs text-[var(--text-muted)] truncate pl-5">${escapeHtml(state.role)}</div>
              ${state.currentUserEmail ? `<div class="text-[11px] text-[var(--text-muted)] truncate pl-5">${escapeHtml(state.currentUserEmail)}</div>` : ""}
            </div>
          </div>
        </div>
      </aside>
    `;
  }

  // --- Views ---
  function renderOverview() {
    const m = getMetrics();
    const pendingList = state.bookings.filter(b => b.status === "Pending");
    const isToday = state.selectedDate === TODAY;
    const isPastDate = state.selectedDate < TODAY;

    const year = state.calYear;
    const month = state.calMonth;
    const monthName = new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let cells = "";
    for (let i = 0; i < firstDay; i++) cells += `<div class="h-9"></div>`;
    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const hasB = holdingBookingsOn(dStr).length > 0;
      const sel = state.selectedDate === dStr;
      const tod = dStr === TODAY;
      const past = dStr < TODAY;
      cells += `
        <button onclick="VC.selectDate('${dStr}')"
          class="h-9 rounded-lg flex flex-col items-center justify-center text-sm tabular-nums transition
            ${sel ? 'grad-pill text-white font-semibold' : tod ? 'border border-[#009AA8] text-[var(--text-id)] font-semibold' : past ? 'text-[var(--text-muted)]/60 hover:bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)] text-[var(--text-main)]'}">
          <span>${day}</span>
          ${hasB ? `<span class="w-1.5 h-1.5 rounded-full ${sel ? 'bg-white' : 'bg-[#009AA8]'}"></span>` : ""}
        </button>
      `;
    }

    const recentSix = sortBookingsLatestFirst(state.bookings).slice(0, 6);

    return `
      <div class="space-y-7">
        ${!IS_LIVE_API ? `
          <div class="px-4 py-2.5 rounded-xl bg-[#5B6DF6]/10 border border-[#5B6DF6]/30 text-xs text-[var(--text-main)]">
            <strong>Demo Mode:</strong> Running with local sample data. Set <code class="font-mono">APPS_SCRIPT_URL</code> in <code class="font-mono">config.js</code> for live Google Sheets + Calendar + OTP emails.
          </div>
        ` : ""}

        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 class="text-2xl font-bold text-[var(--text-main)]">Welcome ${escapeHtml(state.currentUserName)},</h2>
            <p class="text-sm text-[var(--text-muted)] mt-1">1-hour slots · Per slot: <strong>1 Studio · 1 Hall · Multiple Link Only</strong></p>
          </div>
          <button onclick="VC.setView('book')" class="grad-cta text-white px-5 py-2.5 rounded-full text-sm font-semibold shadow-sm hover:opacity-95">
            + Book VC
          </button>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5">
            <div class="text-sm text-[var(--text-muted)]">Total Meetings (All)</div>
            <div class="mt-1.5 text-3xl font-bold text-[var(--text-main)] tabular-nums">${IS_LIVE_API && !state.metricsLoaded ? "…" : m.totalAllCount}</div>
            <div class="mt-1 text-xs text-[var(--text-id)]">All-time sessions</div>
          </div>
          <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5">
            <div class="text-sm text-[var(--text-muted)]">VC This Year</div>
            <div class="mt-1.5 text-3xl font-bold text-[var(--text-main)] tabular-nums">${IS_LIVE_API && !state.metricsLoaded ? "…" : m.yearCount}</div>
            <div class="mt-1 text-xs text-[var(--text-muted)]">${TODAY.slice(0, 4)} sessions</div>
          </div>
          <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5">
            <div class="text-sm text-[var(--text-muted)]">VC This Month</div>
            <div class="mt-1.5 text-3xl font-bold text-[var(--text-main)] tabular-nums">${IS_LIVE_API && !state.metricsLoaded ? "…" : m.monthCount}</div>
            <div class="mt-1 text-xs text-[var(--text-muted)]">${IS_LIVE_API && !state.metricsLoaded ? "Loading…" : `${m.monthStudio} Studio · ${m.monthHall} Hall · ${m.monthLink} Link`}</div>
          </div>
          <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5">
            <div class="text-sm text-[var(--text-muted)]">Today's VCs</div>
            <div class="mt-1.5 text-3xl font-bold text-[var(--text-main)] tabular-nums">${IS_LIVE_API && !state.metricsLoaded ? "…" : m.todayCount}</div>
            <div class="mt-1 text-xs text-[var(--text-muted)]">${formatDateDMY(TODAY)}</div>
          </div>
          <div class="bg-[var(--bg-card)] border border-[#F59E0B]/40 rounded-2xl p-5">
            <div class="text-sm text-[var(--text-muted)]">Pending Bookings</div>
            <div class="mt-1.5 text-3xl font-bold text-[#F59E0B] tabular-nums">${IS_LIVE_API && !state.metricsLoaded ? "…" : m.pendingCount}</div>
            <div class="mt-1 text-xs">${isAdminRole() ? `<button onclick="VC.setView('approvals')" class="text-[#5B6DF6] font-medium hover:underline">Review queue →</button>` : `<span class="text-[var(--text-muted)]">Listed below</span>`}</div>
          </div>
        </div>

        <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[var(--border-ui)] bg-[var(--bg-subtle)] flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span>
              <h3 class="text-base font-bold text-[var(--text-main)]">Pending Approvals (${pendingList.length})</h3>
            </div>
            ${isAdminRole() && pendingList.length > 0 ? `<button onclick="VC.setView('approvals')" class="text-sm font-medium text-[#5B6DF6] hover:underline">Open Full Queue →</button>` : ""}
          </div>
          <div class="p-5">
            ${pendingList.length === 0 ? `<p class="text-sm text-[var(--text-muted)]">No pending bookings right now.</p>` : `
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${pendingList.map(b => `
                  <div class="p-4 rounded-xl border border-[var(--border-ui)] bg-[var(--bg-subtle)]/60 flex flex-col justify-between gap-3">
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-mono text-sm font-semibold" style="color: var(--text-id)">${escapeHtml(b.id)}</span>
                        ${statusBadge(b.status)}
                      </div>
                      <div class="text-base font-semibold text-[var(--text-main)]">${escapeHtml(b.title)}</div>
                      <div class="text-sm text-[var(--text-muted)]">📅 ${formatDateDMY(b.date)} · ${format12h(b.startTime)} – ${format12h(b.endTime)}</div>
                      <div class="text-sm text-[var(--text-muted)]"><strong>${escapeHtml(getResourceBucket(b.vcOption, b.category))}</strong> · ${escapeHtml(b.vcOption)} · ${escapeHtml(b.category)} · ${b.participants} pax · By ${escapeHtml(b.bookedBy)}</div>
                    </div>
                    ${isAdminRole() ? `
                      <div class="flex items-center gap-2 pt-2 border-t border-[var(--border-ui)]">
                        <button onclick="VC.openApproveModal('${b.id}')" class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#19C39C] text-white hover:opacity-95">Review & Confirm</button>
                        <button onclick="VC.openRejectModal('${b.id}')" class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#EF4444]/15 text-[#EF4444] hover:bg-[#EF4444]/25">Reject</button>
                      </div>
                    ` : String(b.email || "").toLowerCase() === state.currentUserEmail.toLowerCase() ? `
                      <div class="flex items-center gap-2 pt-2 border-t border-[var(--border-ui)]">
                        <button onclick="VC.userCancelOwnBooking('${b.id}')" class="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/10">Cancel My Booking</button>
                      </div>
                    ` : ""}
                  </div>
                `).join("")}
              </div>
            `}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-7 bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl overflow-hidden">
            <div class="teal-header text-white px-5 py-3.5 flex items-center justify-between">
              <div class="text-sm font-semibold">${isToday ? `Today Availability · ${formatDateDMY(state.selectedDate)}` : `Schedule · ${formatDateDMY(state.selectedDate)}`}</div>
              ${!isToday ? `<button onclick="VC.backToToday()" class="text-sm underline">Back to Today</button>` : `<span class="text-xs opacity-90">Studio · Hall · Link Only</span>`}
            </div>
            <div class="divide-y divide-[var(--border-ui)]">
              ${isPastDate && !state.isAuthenticated ? `
                <div class="px-5 py-10 text-center space-y-3">
                  <div class="text-sm font-semibold text-[var(--text-main)]">Past Date (${formatDateDMY(state.selectedDate)}) — Completed / Closed</div>
                  <p class="text-xs text-[var(--text-muted)]">Historical meetings for previous dates are available after signing in.</p>
                  <button onclick="VC.openOtpModal('login')" class="grad-cta text-white px-4 py-2 rounded-full text-xs font-semibold">Login to View History</button>
                </div>
              ` : BASE_SLOTS.map(slot => {
                const end = addMins(slot, 60);
                const laneMap = {};
                RESOURCE_LANES.forEach(l => {
                  laneMap[l] = getLaneBookings(state.selectedDate, slot, end, l);
                });
                const slotBookings = [...new Set(Object.values(laneMap).flat())];
                const openLanes = RESOURCE_LANES.filter(l => l === "Link Only" || laneMap[l].length === 0);
                return `
                  <div class="px-5 py-3 space-y-2 ${slotBookings.length ? 'bg-[var(--bg-subtle)]/50' : 'hover:bg-[var(--bg-subtle)]'}">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-mono tabular-nums font-semibold text-[var(--text-main)]">${format12h(slot)} – ${format12h(end)}</span>
                        ${RESOURCE_LANES.map(l => laneChip(l, laneMap[l], isPastDate)).join("")}
                      </div>
                      ${isPastDate || openLanes.length === 0 ? "" : `
                        <div class="flex flex-wrap gap-1.5">
                          ${openLanes.map(l => `
                            <button onclick="VC.jumpToBookSlot('${state.selectedDate}', '${slot}', '${l}')"
                              class="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[#5B6DF6] text-[#5B6DF6] hover:bg-[#5B6DF6] hover:text-white transition">
                              + ${l === "Link Only" ? "Link" : l}
                            </button>
                          `).join("")}
                        </div>
                      `}
                    </div>
                    ${slotBookings.length ? `
                      <div class="space-y-1.5 pl-1 border-l-2 border-[#009AA8]/40">
                        ${slotBookings.map(b => `
                          <div class="pl-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div class="min-w-0">
                              <span class="font-semibold text-[var(--text-main)]">${escapeHtml(b.title)}</span>
                              <span class="text-[var(--text-muted)]"> · ${escapeHtml(getResourceBucket(b.vcOption, b.category))} (${escapeHtml(b.vcOption)}) · ${b.participants} pax · ${escapeHtml(b.bookedBy)}</span>
                              ${b.shiftedMins > 0 ? `<span class="text-[#F59E0B] font-semibold"> +${b.shiftedMins}m shifted</span>` : ""}
                              ${renderLinkDisplay(b)}
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                              ${statusBadge(b.status)}
                              ${isAdminRole() && b.status === "Pending" ? `
                                <button onclick="VC.openApproveModal('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#19C39C] text-white">Confirm</button>
                                <button onclick="VC.openRejectModal('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EF4444] text-white">Reject</button>
                              ` : ""}
                              ${isAdminRole() && b.status === "Active" ? `
                                <button onclick="VC.openExtendModal('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-[var(--border-input)] hover:bg-[var(--bg-hover)]">Extend</button>
                                <button onclick="VC.openRescheduleModal('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#5B6DF6]/50 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">Postpone</button>
                                <button onclick="VC.adminCancelBooking('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/10">Cancel</button>
                              ` : ""}
                              ${isAdminRole() && (b.status === "Completed" || b.status === "Cancelled" || b.status === "Rejected") ? `
                                <button onclick="VC.openRescheduleModal('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#5B6DF6]/50 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">Revoke & Reschedule</button>
                              ` : ""}
                              ${!isAdminRole() && String(b.email || "").toLowerCase() === state.currentUserEmail.toLowerCase() && b.date >= TODAY && (b.status === "Pending" || b.status === "Active") ? `
                                <button onclick="VC.userCancelOwnBooking('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/10">Cancel</button>
                              ` : ""}
                            </div>
                          </div>
                        `).join("")}
                      </div>
                    ` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="lg:col-span-5 bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-bold text-[var(--text-main)]">Month Calendar · ${monthName}</h3>
              <div class="flex items-center gap-1.5">
                <button onclick="VC.prevMonth()" class="w-8 h-8 rounded-lg border border-[var(--border-ui)] text-sm text-[var(--text-main)] hover:bg-[var(--bg-hover)]">‹</button>
                <button onclick="VC.backToToday()" class="px-3 h-8 rounded-lg border border-[var(--border-ui)] text-sm text-[var(--text-main)] hover:bg-[var(--bg-hover)]">Today</button>
                <button onclick="VC.nextMonth()" class="w-8 h-8 rounded-lg border border-[var(--border-ui)] text-sm text-[var(--text-main)] hover:bg-[var(--bg-hover)]">›</button>
              </div>
            </div>
            <div class="grid grid-cols-7 gap-1.5 text-center text-xs text-[var(--text-muted)] font-semibold">
              ${["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(w => `<div class="py-1">${w}</div>`).join("")}
            </div>
            <div class="grid grid-cols-7 gap-1.5">${cells}</div>
          </div>
        </div>

        <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 sm:p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-[var(--text-main)]">Recent Bookings (Latest First)</h3>
            <button onclick="VC.setView('history')" class="text-sm text-[var(--text-id)] font-semibold hover:underline">View Full History →</button>
          </div>
          <div class="overflow-x-auto rounded-xl border border-[var(--border-ui)]">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="teal-header text-white">
                  <th class="py-3 px-4 font-semibold">Booking ID</th>
                  <th class="py-3 px-4 font-semibold">Resource / Option</th>
                  <th class="py-3 px-4 font-semibold">Subject & Category</th>
                  <th class="py-3 px-4 font-semibold">Pax</th>
                  <th class="py-3 px-4 font-semibold">Slot Date / Time</th>
                  <th class="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-ui)]">
                ${recentSix.map(b => `
                  <tr class="hover:bg-[var(--bg-subtle)]">
                    <td class="py-3.5 px-4 font-mono font-semibold whitespace-nowrap" style="color: var(--text-id)">${escapeHtml(b.id)}</td>
                    <td class="py-3.5 px-4 text-[var(--text-muted)] whitespace-nowrap">
                      <div class="font-semibold text-[var(--text-main)] text-xs">${escapeHtml(getResourceBucket(b.vcOption, b.category))}</div>
                      <div class="text-xs">${escapeHtml(b.vcOption)}</div>
                    </td>
                    <td class="py-3.5 px-4">
                      <div class="font-semibold text-[var(--text-main)]">${escapeHtml(b.title)} <span class="text-[var(--text-muted)] font-normal">(${escapeHtml(b.category)})</span></div>
                      ${renderLinkDisplay(b)}
                    </td>
                    <td class="py-3.5 px-4 text-[var(--text-main)] tabular-nums">${b.participants}</td>
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <div class="font-medium" style="color: var(--text-date)">📅 ${formatDateDMY(b.date)}</div>
                      <div class="text-xs" style="color: var(--text-date)">${format12h(b.startTime)} – ${format12h(b.endTime)}</div>
                    </td>
                    <td class="py-3.5 px-4">${statusBadge(b.status)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderBookView() {
    const f = state.bookForm;
    const p = Number(f.participants) || 0;
    const isOverMax = p > 250;
    const isPhysicalBlocked = p > 50;
    const isGmeetBlocked = p > 100;
    const activeBucket = getResourceBucket(f.vcOption, f.category);
    const hideVcType = f.vcOption === "Physical meeting" || isClientLinkOption(f.vcOption);

    return `
      <div class="max-w-4xl mx-auto py-2">
        <div class="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-ui)] shadow-sm overflow-hidden">
          <div class="grad-banner px-6 py-5 text-white flex items-center gap-4">
            <div class="w-11 h-11 rounded-full bg-white/95 text-[#009AA8] flex items-center justify-center text-lg font-bold shrink-0">🏛</div>
            <div>
              <h2 class="text-lg font-bold">Book VC</h2>
              <p class="text-sm text-white/90">Per slot capacity: 1 Studio · 1 Hall · Multiple Link Only simultaneously · Today or future dates only</p>
            </div>
          </div>

          <form onsubmit="VC.submitBookingRequest(event)" class="p-6 sm:p-7 space-y-6">
            <div class="grid grid-cols-1 ${hideVcType ? "md:grid-cols-2" : "md:grid-cols-3"} gap-5">
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Meeting Category <span class="text-[#EF4444]">*</span></label>
                <select onchange="VC.setBookField('vcOption', this.value, true)" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" ${isOverMax ? "disabled" : ""}>
                  ${VC_OPTIONS.map(opt => {
                    const isPhys = opt === "Physical meeting";
                    return `<option value="${opt}" ${f.vcOption === opt ? "selected" : ""} ${isPhys && isPhysicalBlocked ? "disabled" : ""}>${opt}${isPhys ? (isPhysicalBlocked ? " (Max 50)" : " (Up to 50)") : ""}</option>`;
                  }).join("")}
                </select>
                <div class="text-xs text-[var(--text-muted)] mt-1.5 pl-2">
                  Resource lane: <strong>${escapeHtml(activeBucket)}</strong> · ${f.vcOption === "Physical meeting" ? "No VC link needed" : isClientLinkOption(f.vcOption) ? "Client link — enter below or later" : "Link provided on confirmation"}
                </div>
              </div>
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Participants <span class="text-[#EF4444]">*</span></label>
                <input type="number" min="1" max="250" required value="${f.participants}"
                  oninput="VC.setBookField('participants', this.value, true)" placeholder="Max 250"
                  class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
                <div class="text-xs mt-1.5 pl-2 ${isOverMax ? 'text-[#EF4444] font-semibold' : 'text-[var(--text-muted)]'}">
                  ${isOverMax ? "Maximum allowed is 250 participants." : "Max 250 (Physical limit: 50 · >100: Zoho only)"}
                </div>
              </div>
              ${hideVcType ? "" : `
                <div>
                  <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">VC Type <span class="text-[#EF4444]">*</span></label>
                  <select onchange="VC.setBookField('category', this.value, true)" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" ${isOverMax ? "disabled" : ""}>
                    <option value="Gmeet" ${f.category === "Gmeet" ? "selected" : ""} ${isGmeetBlocked ? "disabled" : ""}>Gmeet (Up to 100)</option>
                    <option value="Zoho meet" ${f.category === "Zoho meet" ? "selected" : ""}>Zoho meet (Up to 250)</option>
                  </select>
                </div>
              `}
            </div>

            ${f.category !== "Physical meeting" && (isClientLinkOption(f.vcOption) || f.category === "Zoho meet") ? `
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">
                  ${f.category === "Zoho meet" ? "Zoho Meet Link" : "Client Meeting Link"}
                  <span class="text-xs font-normal text-[var(--text-muted)]">(Paste now, or Admin can add/update later)</span>
                </label>
                <input type="url" value="${escapeHtml(f.clientLink || "")}" oninput="VC.setBookFieldSilent('clientLink', this.value)"
                  placeholder="${f.category === "Zoho meet" ? "https://meet.zoho.in/..." : "https://... (Leave blank if adding later)"}"
                  class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
              </div>
            ` : ""}

            ${f.category === "Gmeet" && !isClientLinkOption(f.vcOption) && !isOverMax ? `
              <div class="p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 text-sm text-[var(--text-main)]">
                <strong>✨ Gmeet (Up to 100):</strong> Google Meet link will be <strong>auto-generated</strong> and a Calendar invite will be sent automatically on confirmation.
              </div>
            ` : f.category === "Zoho meet" && !isOverMax ? `
              <div class="p-3.5 rounded-xl bg-[#009AA8]/10 border border-[#009AA8]/35 text-sm text-[var(--text-main)]">
                <strong>Zoho meet (Up to 250):</strong> Paste your Zoho Meet link above (or Admin can add it during confirmation). Recording, streaming & participant list supported.
              </div>
            ` : ""}

            <div class="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-ui)]">
              <div class="text-sm font-semibold text-[var(--text-main)] mb-2.5">Additional Requirements (Optional)</div>
              <div class="flex flex-wrap gap-5 text-sm text-[var(--text-main)]">
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" ${f.needRecording ? "checked" : ""} onchange="VC.setBookField('needRecording', this.checked)" class="w-4 h-4 accent-[#009AA8]" />
                  <span>Recording</span>
                </label>
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" ${f.needStreaming ? "checked" : ""} onchange="VC.setBookField('needStreaming', this.checked)" class="w-4 h-4 accent-[#009AA8]" />
                  <span>Streaming</span>
                </label>
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" ${f.needParticipantList ? "checked" : ""} onchange="VC.setBookField('needParticipantList', this.checked)" class="w-4 h-4 accent-[#009AA8]" />
                  <span>Need Participant List</span>
                </label>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Meeting Date <span class="text-[#EF4444]">*</span></label>
                <input type="date" min="${TODAY}" value="${f.date}" onchange="VC.onBookDateChange(this.value)" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
                <div class="text-xs text-[var(--text-muted)] mt-1.5 pl-2">Past dates disabled · dd-mm-yyyy</div>
              </div>
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Repeat Weekly</label>
                <select onchange="VC.setBookField('repeatWeeks', Number(this.value))" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border">
                  <option value="1" ${Number(f.repeatWeeks) === 1 ? "selected" : ""}>Single Date Only</option>
                  <option value="2" ${Number(f.repeatWeeks) === 2 ? "selected" : ""}>Weekly × 2 weeks</option>
                  <option value="3" ${Number(f.repeatWeeks) === 3 ? "selected" : ""}>Weekly × 3 weeks</option>
                  <option value="4" ${Number(f.repeatWeeks) === 4 ? "selected" : ""}>Weekly × 4 weeks</option>
                </select>
              </div>
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Meeting Subject <span class="text-[#EF4444]">*</span></label>
                <input type="text" required value="${escapeHtml(f.title)}" oninput="VC.setBookFieldSilent('title', this.value)" placeholder="e.g. Executive Client Review"
                  class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
              </div>
            </div>

            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label class="text-sm font-semibold text-[var(--text-main)]">Select 1-Hour Slot(s) for <strong>${escapeHtml(activeBucket)}</strong> <span class="text-[#EF4444]">*</span></label>
                <span class="text-xs text-[var(--text-muted)]">${f.selectedSlots.length} slot(s) selected · ${activeBucket === "Link Only" ? "Multiple Link Only bookings allowed per slot" : `Already booked ${escapeHtml(activeBucket)} slots are locked`}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                ${BASE_SLOTS.map(s => {
                  const end = addMins(s, 60);
                  const conflict = findConflict(f.date, s, end, activeBucket);
                  const linkCount = getLaneBookings(f.date, s, end, "Link Only").length;
                  const sel = f.selectedSlots.includes(s);
                  const laneStatus = RESOURCE_LANES.map(l => {
                    const hits = getLaneBookings(f.date, s, end, l);
                    if (l === "Link Only") {
                      return `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#10B981]/20 text-[#10B981]" title="Link Only: ${hits.length} booked (multi-allowed)">L${hits.length ? `·${hits.length}` : ""}</span>`;
                    }
                    const hit = hits[0];
                    const sh = l[0];
                    const stLbl = hit ? (hit.status === "Pending" ? "Pending" : "Booked") : "Free";
                    return `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold ${hit ? (hit.status === 'Pending' ? 'bg-[#F59E0B]/25 text-[#B45309]' : 'bg-[#EF4444]/20 text-[#EF4444]') : 'bg-[#10B981]/20 text-[#10B981]'}" title="${l}: ${stLbl}">${sh}</span>`;
                  }).join("");
                  const statusText = conflict
                    ? (isAdminRole()
                        ? `${escapeHtml(activeBucket)} ${conflict.status === "Pending" ? "Pending" : "Booked"} — Cancel First`
                        : (sel ? "Waitlist Selected" : `${escapeHtml(activeBucket)} Booked — Waitlist`))
                    : (sel
                        ? "Selected"
                        : (activeBucket === "Link Only" && linkCount > 0 ? `${linkCount} booked · Open` : (activeBucket === "Link Only" ? "Open (Multi)" : "Available")));
                  return `
                    <button type="button" onclick="VC.toggleBookSlot('${s}')"
                      class="px-3 py-2.5 rounded-xl text-xs font-semibold border transition text-center space-y-1.5
                        ${conflict && isAdminRole()
                          ? 'opacity-55 cursor-not-allowed border-[var(--border-ui)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                          : conflict && sel
                            ? 'bg-[#F59E0B] text-white border-[#D97706] shadow-sm'
                            : conflict
                              ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[#B45309] hover:border-[#F59E0B]'
                              : sel
                                ? 'grad-pill text-white border-transparent shadow-sm'
                                : 'border-[var(--border-input)] bg-[var(--bg-input)] text-[var(--text-main)] hover:border-[#5B6DF6]'}">
                      <div>${format12h(s)} – ${format12h(end)}</div>
                      <div class="text-[11px] opacity-90">${statusText}</div>
                      <div class="flex justify-center gap-1">${laneStatus}</div>
                    </button>
                  `;
                }).join("")}
              </div>
              <div class="text-[11px] text-[var(--text-muted)] mt-2">Slot badges: <strong>S</strong> = Studio (1/slot) · <strong>H</strong> = Hall (1/slot) · <strong>L</strong> = Link Only (Multiple/slot) · Green = Free/Open, Amber = Pending, Red = Booked</div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">CC / Copy Notification To (Multiple Emails)</label>
                <input type="text" value="${escapeHtml(f.ccEmails)}" oninput="VC.setBookFieldSilent('ccEmails', this.value)" placeholder="e.g. colleague1@org, colleague2@org"
                  class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
                <div class="flex flex-wrap items-center gap-1.5 mt-2">
                  <span class="text-xs text-[var(--text-muted)]">Quick add:</span>
                  ${state.users.filter(u => u.status === "Active" && u.email !== state.currentUserEmail).slice(0, 6).map(u => `
                    <button type="button" onclick="VC.appendBookCc('${u.email}')"
                      class="px-2.5 py-0.5 rounded-full text-xs border border-[var(--border-input)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]">
                      + ${escapeHtml(u.name)}
                    </button>
                  `).join("")}
                </div>
              </div>
              <div>
                <label class="text-sm font-semibold text-[var(--text-main)] block mb-2">Notes / AV Instructions</label>
                <input type="text" value="${escapeHtml(f.notes)}" oninput="VC.setBookFieldSilent('notes', this.value)" placeholder="Optional mic or bridge notes"
                  class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
              </div>
            </div>

            ${isOverMax ? `
              <div class="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444] font-medium">
                Participant count (${p}) exceeds the maximum limit of 250.
              </div>
            ` : f.selectedSlots.length > 0 ? `
              <div class="p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/40 text-sm text-[#10B981]">
                Ready to book <strong>${f.selectedSlots.length}</strong> <strong>${escapeHtml(activeBucket)}</strong> slot(s) on <strong>${formatDateDMY(f.date)}</strong> (${escapeHtml(f.vcOption)} · ${escapeHtml(f.category)} · ${p} pax).
              </div>
            ` : `
              <div class="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-ui)] text-sm text-[var(--text-muted)]">
                Please select one or more available 1-hour slots above.
              </div>
            `}

            <div>
              <button type="submit" ${isOverMax || f.selectedSlots.length === 0 || state.submitting ? "disabled" : ""}
                class="grad-cta text-white px-7 py-3 rounded-full text-sm font-semibold shadow-sm disabled:opacity-40 hover:opacity-95">
                ${state.submitting ? "Submitting..." : "Book VC →"}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderHistory() {
    const isGuest = !state.isAuthenticated;
    const isLiveAuthed = IS_LIVE_API && Boolean(state.token);
    const localYears = state.bookings.map(b => String(b.date || "").slice(0, 4)).filter(Boolean);
    const years = [...new Set([TODAY.slice(0, 4), ...(state.historyYears || []), ...localYears])].sort((a, b) => b.localeCompare(a));

    let pageRows = [];
    let totalCount = 0;
    let totalPages = 1;
    let curPage = Math.max(1, Number(state.historyPage) || 1);
    const pageSize = Math.max(10, Number(state.historyPageSize) || 100);

    if (isGuest) {
      const todayRows = sortBookingsLatestFirst(state.displayBookings.length ? state.displayBookings : state.bookings)
        .filter(b => b.date === TODAY && (b.status === "Active" || b.status === "Pending" || b.status === "Completed"));
      pageRows = todayRows;
      totalCount = todayRows.length;
      totalPages = 1;
      curPage = 1;
    } else if (isLiveAuthed) {
      pageRows = state.historyRows || [];
      totalCount = Number(state.historyTotal) || 0;
      totalPages = Math.max(1, Number(state.historyTotalPages) || 1);
      if (curPage > totalPages) curPage = totalPages;
    } else {
      const allFiltered = getFilteredHistory();
      totalCount = allFiltered.length;
      totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      if (curPage > totalPages) curPage = totalPages;
      const startIdx = (curPage - 1) * pageSize;
      pageRows = allFiltered.slice(startIdx, startIdx + pageSize);
    }

    const fromNum = totalCount === 0 ? 0 : (curPage - 1) * pageSize + 1;
    const toNum = Math.min(totalCount, curPage * pageSize);

    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 sm:p-6 space-y-5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-[var(--text-main)]">${isGuest ? `Today's Meetings (${formatDateDMY(TODAY)})` : "Meeting History & All Bookings"}</h2>
            <p class="text-sm text-[var(--text-muted)]">
              ${isGuest
                ? `${totalCount} meeting(s) today · Sign in to view full history (2020–${TODAY.slice(0, 4)})`
                : `${state.historyLoading ? "Loading records..." : `${totalCount.toLocaleString()} records (showing ${fromNum}–${toNum})`} · Latest first · ${state.role === "User" ? "Links visible for your own bookings only" : "Full admin view"}`}
            </p>
          </div>
          ${isGuest ? `
            <button onclick="VC.openOtpModal('login')" class="grad-cta text-white px-5 py-2 rounded-full text-sm font-semibold">
              Login for Full History
            </button>
          ` : `
          <div class="flex flex-wrap items-center gap-2">
            <input id="history-search" type="text" value="${escapeHtml(state.historySearch)}" oninput="VC.setHistorySearch(this.value)" placeholder="Search ID, subject, host..."
              class="ui-field px-4 py-2 rounded-full text-sm border w-48" />
            <select onchange="VC.setHistoryYear(this.value)" aria-label="Filter by Year" class="ui-field px-3.5 py-2 rounded-full text-sm border">
              <option value="All" ${state.historyYear === "All" ? "selected" : ""}>All Years</option>
              ${years.map(y => `<option value="${y}" ${state.historyYear === y ? "selected" : ""}>${y}</option>`).join("")}
            </select>
            <select onchange="VC.setHistoryMonth(this.value)" aria-label="Filter by Month" class="ui-field px-3.5 py-2 rounded-full text-sm border">
              <option value="All" ${state.historyMonth === "All" ? "selected" : ""}>All Months</option>
              ${MONTH_NAMES.map((mn, i) => {
                const mv = String(i + 1).padStart(2, "0");
                return `<option value="${mv}" ${state.historyMonth === mv ? "selected" : ""}>${mn}</option>`;
              }).join("")}
            </select>
            <select onchange="VC.setHistoryFilter(this.value)" aria-label="Filter by Option or Status" class="ui-field px-3.5 py-2 rounded-full text-sm border">
              ${["All", "Studio", "Hall", "Link Only", "Gmeet", "Zoho meet", "Physical meeting", "Active", "Pending", "Completed", "Rejected", "Cancelled"].map(f => `<option value="${f}" ${state.historyFilter === f ? "selected" : ""}>${f}</option>`).join("")}
            </select>
            <button onclick="VC.exportHistoryCsv()" class="px-4 py-2 rounded-full text-sm font-semibold border border-[#009AA8] text-[var(--text-id)] hover:bg-[var(--bg-hover)]">
              ⬇ Export CSV
            </button>
          </div>
          `}
        </div>

        <div class="overflow-x-auto rounded-xl border border-[var(--border-ui)]">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="teal-header text-white">
                <th class="py-3 px-4 font-semibold">Booking ID</th>
                <th class="py-3 px-4 font-semibold">Resource / Option</th>
                <th class="py-3 px-4 font-semibold">Subject & Link</th>
                <th class="py-3 px-4 font-semibold">Pax</th>
                <th class="py-3 px-4 font-semibold">Date & Slot</th>
                <th class="py-3 px-4 font-semibold">Host</th>
                <th class="py-3 px-4 font-semibold">Status</th>
                ${isAdminRole() ? `<th class="py-3 px-4 font-semibold">Admin Actions</th>` : ""}
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-ui)] ${state.historyLoading ? "opacity-60" : ""}">
              ${pageRows.length === 0 ? `<tr><td colspan="${isAdminRole() ? 8 : 7}" class="py-8 text-center text-[var(--text-muted)]">${state.historyLoading ? "Loading matching meetings..." : "No matching meetings found."}</td></tr>` : pageRows.map(b => `
                <tr class="hover:bg-[var(--bg-subtle)]">
                  <td class="py-3.5 px-4 font-mono font-semibold whitespace-nowrap" style="color: var(--text-id)">${escapeHtml(b.id)}</td>
                  <td class="py-3.5 px-4 text-[var(--text-muted)] whitespace-nowrap">
                    <div class="font-semibold text-[var(--text-main)] text-xs">${escapeHtml(getResourceBucket(b.vcOption, b.category))}</div>
                    <div class="text-xs">${escapeHtml(b.vcOption)}</div>
                  </td>
                  <td class="py-3.5 px-4">
                    <div class="font-semibold text-[var(--text-main)]">${escapeHtml(b.title)} <span class="text-[var(--text-muted)] font-normal">(${escapeHtml(b.category)})</span></div>
                    ${renderLinkDisplay(b)}
                  </td>
                  <td class="py-3.5 px-4 text-[var(--text-main)] tabular-nums">${b.participants}</td>
                  <td class="py-3.5 px-4 whitespace-nowrap">
                    <div class="font-medium" style="color: var(--text-date)">📅 ${formatDateDMY(b.date)}</div>
                    <div class="text-xs" style="color: var(--text-date)">${format12h(b.startTime)} – ${format12h(b.endTime)}</div>
                  </td>
                  <td class="py-3.5 px-4 text-[var(--text-muted)]">${escapeHtml(b.bookedBy)}</td>
                  <td class="py-3.5 px-4">${statusBadge(b.status)}</td>
                  ${isAdminRole() ? `
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${b.status === "Pending" ? `
                          <button onclick="VC.openApproveModal('${b.id}')" class="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#19C39C] text-white">Confirm</button>
                          <button onclick="VC.adminCancelBooking('${b.id}')" class="px-2.5 py-1 rounded-full text-xs font-semibold text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/10">Cancel</button>
                        ` : ""}
                        ${b.status === "Active" ? `
                          <button onclick="VC.openRescheduleModal('${b.id}')" class="px-2.5 py-1 rounded-full text-xs font-semibold border border-[#5B6DF6]/40 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">Postpone</button>
                          <button onclick="VC.adminCancelBooking('${b.id}')" class="px-2.5 py-1 rounded-full text-xs font-semibold text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/10">Cancel</button>
                        ` : ""}
                        ${b.status === "Completed" || b.status === "Cancelled" || b.status === "Rejected" ? `
                          <button onclick="VC.openRescheduleModal('${b.id}')" class="px-2.5 py-1 rounded-full text-xs font-semibold border border-[#5B6DF6]/40 text-[#5B6DF6] hover:bg-[var(--bg-hover)]">Revoke & Reschedule</button>
                        ` : ""}
                      </div>
                    </td>
                  ` : ""}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        ${totalPages > 1 ? `
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
            <div class="text-[var(--text-muted)]">
              Page <strong class="text-[var(--text-main)]">${curPage}</strong> of <strong class="text-[var(--text-main)]">${totalPages}</strong> · ${totalCount.toLocaleString()} total
            </div>
            <div class="flex items-center gap-2">
              <button onclick="VC.setHistoryPage(1)" ${curPage <= 1 || state.historyLoading ? "disabled" : ""}
                class="px-3 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">« First</button>
              <button onclick="VC.setHistoryPage(${curPage - 1})" ${curPage <= 1 || state.historyLoading ? "disabled" : ""}
                class="px-3.5 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">‹ Prev</button>
              <button onclick="VC.setHistoryPage(${curPage + 1})" ${curPage >= totalPages || state.historyLoading ? "disabled" : ""}
                class="px-3.5 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">Next ›</button>
              <button onclick="VC.setHistoryPage(${totalPages})" ${curPage >= totalPages || state.historyLoading ? "disabled" : ""}
                class="px-3 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">Last »</button>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderApprovals() {
    const pending = state.bookings.filter(b => b.status === "Pending");
    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl overflow-hidden">
        <div class="grad-banner px-6 py-5 text-white">
          <h2 class="text-lg font-bold">Admin Approval Queue (${pending.length})</h2>
          <p class="text-sm text-white/90">Edit slot/resource if needed, enter Zoho Meet link, auto-create Gmeet Calendar invites, or reject/cancel to reopen the slot.</p>
        </div>
        <div class="p-6 space-y-4">
          ${pending.length === 0 ? `<p class="text-sm text-[var(--text-muted)] py-4">No pending bookings right now.</p>` : pending.map(b => `
            <div class="p-5 rounded-xl border border-[var(--border-ui)] bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2.5">
                  <span class="font-mono font-semibold" style="color: var(--text-id)">${escapeHtml(b.id)}</span>
                  <span class="font-bold text-[var(--text-main)] text-base">${escapeHtml(b.title)}</span>
                  ${statusBadge(b.status)}
                  ${(b.isWaitlist || String(b.notes || "").includes("[WAITLIST]")) ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F59E0B]/20 text-[#B45309] border border-[#F59E0B]/40">WAITLIST</span>` : ""}
                  ${b.needRecording ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EF4444]/15 text-[#EF4444]">REC</span>` : ""}
                  ${b.needStreaming ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#7C5CFA]/15 text-[#7C5CFA]">STREAM</span>` : ""}
                  ${b.needParticipantList ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#009AA8]/15 text-[var(--text-id)]">LIST</span>` : ""}
                </div>
                <div class="text-[var(--text-main)]">
                  📅 ${formatDateDMY(b.date)} · ${format12h(b.startTime)}–${format12h(b.endTime)} · <strong>${escapeHtml(getResourceBucket(b.vcOption, b.category))}</strong> (${escapeHtml(b.vcOption)}) · ${escapeHtml(b.category)} · ${b.participants} pax
                </div>
                <div class="text-[var(--text-muted)]">Booked by ${escapeHtml(b.bookedBy)} (${escapeHtml(b.email)}) ${b.notes ? `· Note: ${escapeHtml(b.notes)}` : ""}</div>
              </div>
              <div class="flex flex-wrap items-center gap-2.5 shrink-0">
                <button onclick="VC.openApproveModal('${b.id}')" class="grad-cta text-white px-4 py-2 rounded-full font-semibold">Edit Slot / Confirm</button>
                <button onclick="VC.openRejectModal('${b.id}')" class="px-4 py-2 rounded-full font-semibold bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 hover:bg-[#EF4444]/25">Reject (Reopen)</button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderOtpLogsView() {
    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-6 space-y-4">
        <div>
          <h2 class="text-lg font-bold text-[var(--text-main)]">OTP Logs (Admin View)</h2>
          <p class="text-sm text-[var(--text-muted)]">Latest OTP codes stored in the <code class="font-mono">OTP_Codes</code> database table (expires in 10 minutes).</p>
        </div>
        <div class="overflow-x-auto rounded-xl border border-[var(--border-ui)]">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="teal-header text-white">
                <th class="py-3 px-4 font-semibold">Email</th>
                <th class="py-3 px-4 font-semibold">OTP Code</th>
                <th class="py-3 px-4 font-semibold">Created</th>
                <th class="py-3 px-4 font-semibold">Expires</th>
                <th class="py-3 px-4 font-semibold">Attempts</th>
                <th class="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-ui)]">
              ${state.otpLogs.length === 0 ? `<tr><td colspan="6" class="py-6 text-center text-[var(--text-muted)]">No OTP records yet.</td></tr>` : state.otpLogs.map(o => {
                const expired = o.expiresAt && Date.now() > new Date(o.expiresAt).getTime();
                return `
                  <tr class="hover:bg-[var(--bg-subtle)]">
                    <td class="py-3 px-4 text-[var(--text-main)]">${escapeHtml(o.email)}</td>
                    <td class="py-3 px-4 font-mono font-bold tracking-widest" style="color: var(--text-id)">${escapeHtml(o.otpCode)}</td>
                    <td class="py-3 px-4 text-xs text-[var(--text-muted)]">${escapeHtml(formatDateTimeShort(o.createdAt))}</td>
                    <td class="py-3 px-4 text-xs text-[var(--text-muted)]">${escapeHtml(formatDateTimeShort(o.expiresAt))}</td>
                    <td class="py-3 px-4 tabular-nums">${o.attempts}</td>
                    <td class="py-3 px-4">
                      <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${o.used ? 'bg-[#64748B] text-white' : expired ? 'bg-[#EF4444]/15 text-[#EF4444]' : 'bg-[#19C39C] text-white'}">
                        ${o.used ? "Used" : expired ? "Expired" : "Active"}
                      </span>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderUsersView() {
    const canAssignAdmin = state.role === "SuperAdmin";
    return `
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="space-y-6">
          <form onsubmit="VC.onboardUser(event)" class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 space-y-4">
            <h3 class="text-base font-bold text-[var(--text-main)]">Onboard User</h3>
            <p class="text-sm text-[var(--text-muted)]">Users sign in via OTP or optional 4-digit PIN.</p>
            <input name="name" placeholder="Full Name" required class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
            <input name="email" type="email" placeholder="Work Email" required class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
            <input name="dept" placeholder="Section" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
            <input name="pin" type="text" maxlength="4" pattern="[0-9]{4}" placeholder="Optional 4-digit PIN (e.g. 1234)" class="ui-field w-full px-4 py-2.5 rounded-full text-sm font-mono border" />
            <select name="role" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border">
              <option value="User">User</option>
              ${canAssignAdmin ? `<option value="VC Admin">VC Admin</option><option value="Monitoring Admin">Monitoring Admin</option><option value="SuperAdmin">SuperAdmin</option>` : ""}
            </select>
            <button type="submit" class="w-full grad-cta text-white py-2.5 rounded-full text-sm font-semibold">+ Onboard User</button>
          </form>

          ${canAssignAdmin ? `
            <form onsubmit="VC.saveAdminPassword(event)" class="bg-[var(--bg-card)] border border-[#5B6DF6]/40 rounded-2xl p-5 space-y-3.5">
              <h3 class="text-base font-bold text-[var(--text-main)]">VC Admin Login Password</h3>
              <p class="text-xs text-[var(--text-muted)]">Set or change the password used when signing in as <strong>VC Admin</strong> (stored as SHA-256 hash).</p>
              <input name="newPass" type="password" minlength="6" required placeholder="New VC Admin Password (min 6 chars)" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
              <input name="confirmPass" type="password" minlength="6" required placeholder="Confirm Password" class="ui-field w-full px-4 py-2.5 rounded-full text-sm border" />
              <button type="submit" class="w-full px-4 py-2.5 rounded-full text-sm font-semibold bg-[#5B6DF6] text-white hover:opacity-95">Save VC Admin Password</button>
            </form>
          ` : ""}

          <form onsubmit="VC.bulkOnboardUsers(event)" class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 space-y-3.5">
            <h3 class="text-base font-bold text-[var(--text-main)]">Bulk Onboard (CSV / Emails)</h3>
            <p class="text-xs text-[var(--text-muted)]">One per line: <span class="font-mono">Name, email@org, Section</span> or <span class="font-mono">email@org</span></p>
            <textarea rows="4" oninput="VC.setBulkUsersText(this.value)" placeholder="Asha Menon, asha.m@enterprise.org, Finance&#10;dev.kapoor@enterprise.org"
              class="ui-field w-full p-3.5 rounded-xl text-xs border font-mono">${escapeHtml(state.bulkUsersText)}</textarea>
            <button type="submit" class="w-full px-4 py-2.5 rounded-full text-sm font-semibold border border-[#5B6DF6] text-[#5B6DF6] hover:bg-[#5B6DF6] hover:text-white transition">+ Bulk Onboard Users</button>
          </form>
        </div>

        <div class="lg:col-span-2 bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 overflow-x-auto">
          <h3 class="text-base font-bold text-[var(--text-main)] mb-4">Onboarded Users (${state.users.length})</h3>
          <table class="w-full text-left border-collapse text-sm">
            <thead><tr class="teal-header text-white"><th class="py-2.5 px-4">Name</th><th class="py-2.5 px-4">Email</th><th class="py-2.5 px-4">Section</th><th class="py-2.5 px-4">Role</th><th class="py-2.5 px-4">Status</th><th class="py-2.5 px-4">Actions</th></tr></thead>
            <tbody class="divide-y divide-[var(--border-ui)]">
              ${state.users.map(u => {
                const canManage = canManageTargetUser(u);
                const isSelf = String(u.email || "").toLowerCase() === state.currentUserEmail.toLowerCase();
                return `<tr>
                  <td class="py-3 px-4 font-medium text-[var(--text-main)]">${escapeHtml(u.name)}</td>
                  <td class="py-3 px-4 text-[var(--text-muted)]">${escapeHtml(u.email)}</td>
                  <td class="py-3 px-4 text-[var(--text-muted)]">${escapeHtml(u.dept || "General")}</td>
                  <td class="py-3 px-4 text-[var(--text-main)]">${escapeHtml(u.role)}</td>
                  <td class="py-3 px-4">
                    <button ${canManage ? `onclick="VC.toggleUserStatus('${u.id}')"` : "disabled"}
                      class="px-3 py-1 rounded-full border border-[var(--border-input)] text-xs font-semibold ${u.status === 'Active' ? 'text-[#10B981]' : 'text-[#EF4444]'} disabled:opacity-50">${escapeHtml(u.status)}</button>
                  </td>
                  <td class="py-3 px-4 whitespace-nowrap">
                    <div class="flex items-center gap-2">
                      <button ${canManage ? `onclick="VC.openEditUserModal('${u.id}')"` : "disabled"}
                        class="px-3 py-1 rounded-full border border-[var(--border-input)] text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40">Edit</button>
                      <button ${canManage && !isSelf ? `onclick="VC.openDeleteUserModal('${u.id}')"` : "disabled"}
                        class="px-3 py-1 rounded-full border border-[#EF4444]/40 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10 disabled:opacity-40">Delete</button>
                    </div>
                  </td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderMonitoringView() {
    const todayConfirmed = confirmedOn(TODAY);
    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-6 space-y-4">
        <h2 class="text-lg font-bold text-[var(--text-main)]">Live & AV Readiness Monitor (${formatDateDMY(TODAY)})</h2>
        <div class="space-y-3">
          ${todayConfirmed.length === 0 ? `<p class="text-sm text-[var(--text-muted)]">No confirmed sessions for today.</p>` : todayConfirmed.map(b => `
            <div class="p-4 rounded-xl border border-[var(--border-ui)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <span class="font-mono font-semibold mr-2" style="color: var(--text-id)">${format12h(b.startTime)}–${format12h(b.endTime)}</span>
                <span class="font-semibold text-[var(--text-main)]">${escapeHtml(b.title)}</span>
                <span class="text-[var(--text-muted)] ml-2">${escapeHtml(getResourceBucket(b.vcOption, b.category))} · ${escapeHtml(b.vcOption)} · ${b.participants} pax</span>
                <span class="ml-2">${statusBadge(b.status)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                ${isAdminRole() && b.status === "Active" ? `<button onclick="VC.openExtendModal('${b.id}')" class="px-3.5 py-1.5 rounded-full border border-[var(--border-input)] text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-hover)]">Extend Live</button>` : ""}
                ${isAdminRole() && b.status === "Active" ? `<button onclick="VC.adminCancelBooking('${b.id}')" class="px-3.5 py-1.5 rounded-full border border-[#EF4444]/40 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10">Cancel</button>` : ""}
                ${isAdminRole() && b.status === "Completed" ? `<button onclick="VC.openRescheduleModal('${b.id}')" class="px-3.5 py-1.5 rounded-full border border-[#5B6DF6]/40 text-xs font-semibold text-[#5B6DF6] hover:bg-[var(--bg-hover)]">Revoke & Reschedule</button>` : ""}
                ${b.status === "Active" ? `
                  <button onclick="VC.openAvReadyModal('${b.id}')"
                    class="px-3.5 py-1.5 rounded-full text-xs font-semibold ${b.avReady ? 'bg-[#19C39C] text-white' : 'border border-[var(--border-input)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]'}">
                    ${b.avReady ? "✓ AV Ready" : "Mark AV Ready"}
                  </button>
                ` : ""}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderMailOutbox() {
    const list = visibleEmails();
    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-6 space-y-4">
        <h2 class="text-lg font-bold text-[var(--text-main)]">Mail Outbox (${list.length})</h2>
        <p class="text-sm text-[var(--text-muted)]">System email log (including CC copies).</p>
        <div class="space-y-3">
          ${list.length === 0 ? `<p class="text-sm text-[var(--text-muted)]">No notifications recorded yet.</p>` : list.map(em => `
            <div class="p-4 rounded-xl border border-[var(--border-ui)] bg-[var(--bg-subtle)] text-sm space-y-1">
              <div class="flex justify-between gap-2"><span class="font-semibold text-[var(--text-main)]">${escapeHtml(em.subject)}</span><span class="font-mono text-xs text-[var(--text-muted)]">${escapeHtml(em.ts)}</span></div>
              <div style="color: var(--text-id)">To: ${escapeHtml(em.to)}</div>
              ${em.cc ? `<div class="text-xs text-[var(--text-muted)]">CC: ${escapeHtml(em.cc)}</div>` : ""}
              <div class="text-[var(--text-main)]">${escapeHtml(em.body)}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderAuditLogsView() {
    return `
      <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-6 space-y-4">
        <div>
          <h2 class="text-lg font-bold text-[var(--text-main)]">SuperAdmin Audit Logs (${state.auditLogs.length})</h2>
          <p class="text-sm text-[var(--text-muted)]">Immutable trail of bookings, approvals, cancellations, revokes/reschedules, extensions, and user changes.</p>
        </div>
        <div class="overflow-x-auto rounded-xl border border-[var(--border-ui)]">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="teal-header text-white">
                <th class="py-3 px-4 font-semibold">Timestamp</th>
                <th class="py-3 px-4 font-semibold">Actor</th>
                <th class="py-3 px-4 font-semibold">Role</th>
                <th class="py-3 px-4 font-semibold">Action</th>
                <th class="py-3 px-4 font-semibold">Target</th>
                <th class="py-3 px-4 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-ui)]">
              ${state.auditLogs.map(a => `
                <tr class="hover:bg-[var(--bg-subtle)]">
                  <td class="py-3 px-4 font-mono text-xs text-[var(--text-muted)] whitespace-nowrap">${escapeHtml(a.ts)}</td>
                  <td class="py-3 px-4 text-[var(--text-main)]">${escapeHtml(a.actor)}</td>
                  <td class="py-3 px-4 text-[var(--text-muted)]">${escapeHtml(a.role)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold" style="color: var(--text-id)">${escapeHtml(a.action)}</td>
                  <td class="py-3 px-4 font-mono text-xs text-[var(--text-main)]">${escapeHtml(a.target)}</td>
                  <td class="py-3 px-4 text-[var(--text-muted)]">${escapeHtml(a.detail)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        ${totalPages > 1 ? `
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
            <div class="text-[var(--text-muted)]">
              Page <strong class="text-[var(--text-main)]">${curPage}</strong> of <strong class="text-[var(--text-main)]">${totalPages}</strong> · ${totalCount.toLocaleString()} total
            </div>
            <div class="flex items-center gap-2">
              <button onclick="VC.setHistoryPage(1)" ${curPage <= 1 || state.historyLoading ? "disabled" : ""}
                class="px-3 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">« First</button>
              <button onclick="VC.setHistoryPage(${curPage - 1})" ${curPage <= 1 || state.historyLoading ? "disabled" : ""}
                class="px-3.5 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">‹ Prev</button>
              <button onclick="VC.setHistoryPage(${curPage + 1})" ${curPage >= totalPages || state.historyLoading ? "disabled" : ""}
                class="px-3.5 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">Next ›</button>
              <button onclick="VC.setHistoryPage(${totalPages})" ${curPage >= totalPages || state.historyLoading ? "disabled" : ""}
                class="px-3 py-1.5 rounded-full border border-[var(--border-ui)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed">Last »</button>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderLearnView() {
    const isAdmin = isAdminRole();
    const isSuper = state.role === "SuperAdmin";
    const isMonitor = state.isAuthenticated && state.role === "Monitoring Admin";
    const guides = [
      {
        cat: "user", screen: "1. Overview Dashboard & 3-Lane Availability", targetView: "overview", roleBadge: "All Roles",
        summary: "At-a-glance status of total sessions, pending approvals, monthly calendar, and per-slot Studio / Hall / Link Only availability.",
        features: [
          "Simultaneous Capacity: Every 1-hour slot supports 1 Studio, 1 Hall, and multiple Link Only bookings simultaneously.",
          "Click any open + Studio / + Hall / + Link button on Today's schedule to jump straight to Book VC."
        ]
      },
      {
        cat: "user", screen: "2. Book VC", targetView: "book", roleBadge: "Registered Users",
        summary: "Sign in via registered email OTP when opening Book VC, pick your meeting category/slots, and confirm before submission.",
        features: [
          "Strict Slot Blocking: Any slot already booked, pending, or completed in the same resource lane is blocked — contact VC Admin for assistance.",
          "Confirmation Prompt: Before finalizing, the portal confirms the exact registered email ID where the meeting link and details will be sent."
        ]
      },
      {
        cat: "user", screen: "3. Meeting History, Filters & Export", targetView: "history", roleBadge: "All Roles",
        summary: "Latest-first archive with Year, Month, Resource, Category, and Status filters plus CSV export.",
        features: [
          "Strict Link Privacy & Copy Invite: Users see meeting links ONLY for their own bookings, with a Copy Invite button for WhatsApp / Email."
        ]
      },
      {
        cat: "admin", screen: "4. Approvals, Cancel & Revoke/Reschedule", targetView: "approvals", roleBadge: "VC Admin & SuperAdmin",
        summary: "Confirm, reject, cancel (reopening slots for public booking), or revoke and reschedule Completed/Cancelled meetings.",
        features: [
          "OTP Logs tab lets Admins inspect active OTPs stored in the OTP_Codes table."
        ]
      },
      {
        cat: "monitoring", screen: "5. Live & AV Readiness Monitor", targetView: "monitoring", roleBadge: "Monitoring Admin & Admins",
        summary: "Mark AV Ready with optional email notification to the host & CC recipients, and extend live meetings (resource-scoped).",
        features: [
          "Public VC Display (#display) refreshes automatically every hour and shows today's past, active, and upcoming meetings across all 3 lanes."
        ]
      }
    ];
    const shown = guides.filter(g => g.cat === "user" || (g.cat === "monitoring" && (isMonitor || isAdmin)) || (g.cat === "admin" && (isAdmin || isSuper)));
    return `
      <div class="space-y-6">
        <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl overflow-hidden">
          <div class="grad-banner px-6 py-5 text-white">
            <h2 class="text-lg font-bold">📖 Learn This Portal</h2>
            <p class="text-sm text-white/90">Guide for ${escapeHtml(state.role)}</p>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          ${shown.map(g => `
            <div class="bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="text-base font-bold text-[var(--text-main)]">${g.screen}</h3>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#009AA8]/15 text-[var(--text-id)] shrink-0">${g.roleBadge}</span>
                </div>
                <p class="text-sm text-[var(--text-muted)]">${g.summary}</p>
                <ul class="space-y-1.5 text-sm text-[var(--text-main)] list-disc pl-5">${g.features.map(ft => `<li>${ft}</li>`).join("")}</ul>
              </div>
              <div class="pt-3 border-t border-[var(--border-ui)] flex justify-end">
                <button onclick="VC.setView('${g.targetView}')" class="text-sm font-semibold text-[#5B6DF6] hover:underline">Open Screen →</button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderDisplayMode() {
    const source = IS_LIVE_API && state.displayLoaded ? state.displayBookings : state.bookings;
    const todayAll = source
      .filter(b => b.date === TODAY && (b.status === "Active" || b.status === "Pending" || b.status === "Completed"))
      .sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime));
    const futureList = source
      .filter(b => b.date > TODAY && (b.status === "Active" || b.status === "Pending"))
      .sort((a, b) => a.date === b.date ? timeToMins(a.startTime) - timeToMins(b.startTime) : a.date.localeCompare(b.date));

    const nowObj = new Date();
    const nowMins = nowObj.getHours() * 60 + nowObj.getMinutes();
    const nowStr = nowObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    const fullDateStr = nowObj.toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
    const syncedStr = state.displayRefreshedAt
      ? new Date(state.displayRefreshedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
      : nowObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

    const isOngoing = (b) => b.status === "Active" && timeToMins(b.startTime) <= nowMins && nowMins < timeToMins(b.endTime);
    const isCompleted = (b) => b.status === "Completed" || (b.status === "Active" && timeToMins(b.endTime) <= nowMins);

    const todayActive = todayAll.filter(b => !isCompleted(b));
    const todayDone = todayAll.filter(isCompleted);

    function laneSpotlightCard(lane, accentHex, icon, ruleText) {
      const laneAll = todayAll.filter(b => getResourceBucket(b.vcOption, b.category) === lane && b.status === "Active");
      const liveItems = laneAll.filter(isOngoing);
      const nextItem = laneAll.find(b => timeToMins(b.startTime) > nowMins);
      const isLive = liveItems.length > 0;
      const featured = liveItems[0] || nextItem || null;

      return `
        <div class="relative overflow-hidden rounded-3xl border border-[var(--border-ui)] bg-[var(--bg-card)] shadow-sm p-6 sm:p-7 flex flex-col justify-between gap-4 min-h-[175px]">
          <div class="absolute inset-x-0 top-0 h-1.5" style="background:${accentHex}"></div>
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0" style="background:${accentHex}1F; color:${accentHex}">${icon}</div>
              <div>
                <div class="text-xl sm:text-2xl font-extrabold text-[var(--text-main)] leading-tight">${lane}</div>
                <div class="text-xs sm:text-sm text-[var(--text-muted)]">${ruleText}</div>
              </div>
            </div>
            ${isLive ? `
              <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wide bg-[#19C39C] text-white shadow-sm shrink-0">
                <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse"></span>${lane === "Link Only" && liveItems.length > 1 ? `${liveItems.length} Live` : "Live Now"}
              </span>
            ` : nextItem ? `
              <span class="px-4 py-1.5 rounded-full text-sm font-bold bg-[#5B6DF6]/15 text-[#5B6DF6] shrink-0">Next ${format12h(nextItem.startTime)}</span>
            ` : `
              <span class="px-4 py-1.5 rounded-full text-sm font-bold bg-[#10B981]/15 text-[#10B981] shrink-0">Available</span>
            `}
          </div>

          ${featured ? `
            <div class="space-y-1.5">
              <div class="text-xl sm:text-2xl font-bold text-[var(--text-main)] truncate">${escapeHtml(featured.title)}</div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:text-base text-[var(--text-muted)]">
                <span class="font-mono font-bold" style="color: var(--text-id)">${format12h(featured.startTime)} – ${format12h(featured.endTime)}</span>
                <span>${escapeHtml(featured.bookedBy)}</span>
                ${featured.participants > 0 ? `<span>${featured.participants} pax</span>` : ""}
              </div>
            </div>
          ` : `
            <div class="pt-1">
              <div class="text-lg sm:text-xl font-bold text-[#10B981]">Free for the rest of today</div>
            </div>
          `}
        </div>
      `;
    }

    function displayBadge(b) {
      if (isOngoing(b)) {
        return `<span class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wide bg-[#19C39C] text-white"><span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>Live</span>`;
      }
      if (b.status === "Pending") {
        return `<span class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wide bg-[#F59E0B]/20 text-[#D97706]">Pending</span>`;
      }
      if (isCompleted(b)) {
        return `<span class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wide bg-[#64748B]/15 text-[var(--text-muted)]">Completed</span>`;
      }
      return `<span class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wide bg-[#5B6DF6]/15 text-[#5B6DF6]">Upcoming</span>`;
    }

    function laneTag(lane) {
      const cls = lane === "Studio"
        ? "bg-[#7C5CFA]/15 text-[#7C5CFA]"
        : lane === "Hall"
        ? "bg-[#009AA8]/15 text-[#009AA8]"
        : "bg-[#10B981]/15 text-[#10B981]";
      return `<span class="px-3 py-1 rounded-full text-xs sm:text-sm font-bold ${cls}">${lane}</span>`;
    }

    function formatDateBadge(iso) {
      const clean = normalizeDate(iso);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return { day: "--", mon: "---" };
      const [y, m, d] = clean.split("-").map(Number);
      return { day: String(d).padStart(2, "0"), mon: MONTH_NAMES[m - 1].slice(0, 3).toUpperCase() };
    }

    function meetingRowCard(b) {
      const lane = getResourceBucket(b.vcOption, b.category);
      const ongoing = isOngoing(b);
      const done = isCompleted(b);
      const accent = ongoing ? "#19C39C" : (done ? "#94A3B8" : (lane === "Studio" ? "#7C5CFA" : lane === "Hall" ? "#009AA8" : "#10B981"));
      return `
        <div class="rounded-2xl border ${ongoing ? "border-[#19C39C] shadow-md" : "border-[var(--border-ui)]"} ${done ? "bg-[var(--bg-subtle)]/50 opacity-80" : "bg-[var(--bg-subtle)]/80"} px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" style="border-left: 6px solid ${accent}">
          <div class="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 min-w-0 flex-1">
            <div class="shrink-0 sm:min-w-[190px]">
              <div class="font-mono text-lg sm:text-xl font-extrabold tabular-nums ${done ? "text-[var(--text-muted)]" : "text-[var(--text-main)]"}">${format12h(b.startTime)} – ${format12h(b.endTime)}</div>
              <div class="mt-1.5 flex items-center gap-2">
                ${laneTag(lane)}
                <span class="text-xs sm:text-sm text-[var(--text-muted)]">${escapeHtml(b.category)}</span>
              </div>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-lg sm:text-2xl font-bold text-[var(--text-main)] truncate">${escapeHtml(b.title)}</div>
              <div class="text-sm sm:text-base text-[var(--text-muted)] mt-0.5 truncate">
                ${escapeHtml(b.bookedBy)}${b.participants > 0 ? ` · ${b.participants} pax` : ""}${b.shiftedMins > 0 ? ` · <span class="text-[#F59E0B] font-semibold">+${b.shiftedMins}m shifted</span>` : ""}
              </div>
            </div>
          </div>
          <div class="shrink-0">${displayBadge(b)}</div>
        </div>
      `;
    }

    return `
      <div class="min-h-screen flex flex-col p-5 sm:p-8 gap-6" style="background: var(--bg-page); color: var(--text-main)">
        <!-- Large Clean Header Bar -->
        <div class="grad-banner rounded-3xl px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-base font-extrabold tracking-widest shadow-inner shrink-0">VCR</div>
            <div class="min-w-0">
              <div class="flex items-center gap-3 flex-wrap">
                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight">VCR Portal</h1>
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold tracking-wider">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#6EE7B7] animate-pulse"></span> LIVE
                </span>
              </div>
              <p class="text-sm sm:text-base text-white/90 mt-0.5 truncate">${escapeHtml(fullDateStr)}</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3 shrink-0">
            <div class="text-right pr-4 border-r border-white/25 hidden sm:block">
              <div id="display-live-clock" class="font-mono text-3xl sm:text-4xl font-extrabold leading-none tabular-nums tracking-tight">${nowStr}</div>
              <div class="text-xs text-white/80 mt-1">Auto-refresh 1h · Synced ${syncedStr}</div>
            </div>
            <button onclick="VC.refreshDisplayNow()" title="Refresh Now" class="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-semibold transition">↻ Refresh</button>
            <button onclick="VC.toggleTheme()" title="Toggle Theme" class="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-semibold transition">${state.theme === "dark" ? "☀ Light" : "🌙 Dark"}</button>
            <button onclick="VC.toggleBrowserFullscreen()" title="Fullscreen" class="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-semibold transition">⛶ Full</button>
            <button onclick="VC.toggleDisplayMode(false)" class="px-4 py-2.5 rounded-xl bg-white text-[#2D2A55] text-xs sm:text-sm font-bold hover:opacity-95 shadow-sm transition">Exit</button>
          </div>
        </div>

        <!-- 3 Large Status Spotlight Cards -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          ${laneSpotlightCard("Studio", "#7C5CFA", "🎬", "1 booking per slot")}
          ${laneSpotlightCard("Hall", "#009AA8", "🏛", "1 booking per slot")}
          ${laneSpotlightCard("Link Only", "#10B981", "🔗", "Multiple bookings per slot")}
        </div>

        <!-- Spacious Primary Schedule + Upcoming Sidebar -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 flex-1">
          <div class="xl:col-span-8 bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col gap-6">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-ui)]">
              <div>
                <h2 class="text-xl sm:text-2xl font-extrabold text-[var(--text-main)]">Today's Meetings</h2>
                <p class="text-sm text-[var(--text-muted)] mt-0.5">${formatDateDMY(TODAY)} · ${todayAll.length} scheduled · Private links hidden</p>
              </div>
              <span class="px-4 py-1.5 rounded-full text-sm font-bold bg-[#009AA8]/10 text-[var(--text-id)]">${todayActive.length} Active / Upcoming</span>
            </div>

            ${todayActive.length > 0 ? `
              <div class="space-y-4">
                ${todayActive.map(meetingRowCard).join("")}
              </div>
            ` : `
              <div class="rounded-2xl border border-dashed border-[var(--border-ui)] bg-[var(--bg-subtle)]/50 px-6 py-12 text-center space-y-2">
                <div class="text-2xl sm:text-3xl font-extrabold text-[#10B981]">All Rooms & Links Available</div>
                <p class="text-base text-[var(--text-muted)]">No more meetings scheduled for today.</p>
              </div>
            `}

            ${todayDone.length > 0 ? `
              <div class="space-y-3 pt-2">
                <div class="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Completed Earlier Today</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-[#64748B]/15 text-xs">${todayDone.length}</span>
                </div>
                <div class="space-y-3">
                  ${todayDone.map(meetingRowCard).join("")}
                </div>
              </div>
            ` : ""}
          </div>

          <div class="xl:col-span-4 bg-[var(--bg-card)] border border-[var(--border-ui)] rounded-3xl p-6 sm:p-7 shadow-sm flex flex-col gap-5">
            <div class="flex items-center justify-between pb-4 border-b border-[var(--border-ui)]">
              <h2 class="text-xl sm:text-2xl font-extrabold text-[var(--text-main)]">Upcoming Days</h2>
              <span class="px-3.5 py-1 rounded-full text-sm font-bold bg-[#5B6DF6]/15 text-[#5B6DF6]">${futureList.length}</span>
            </div>

            ${futureList.length === 0 ? `
              <div class="flex-1 flex items-center justify-center py-12 text-center">
                <div class="space-y-1.5">
                  <div class="text-lg font-bold text-[var(--text-muted)]">No upcoming meetings</div>
                  <p class="text-sm text-[var(--text-muted)]/80">Future bookings will appear here automatically.</p>
                </div>
              </div>
            ` : `
              <div class="space-y-4">
                ${futureList.slice(0, 6).map(b => {
                  const db = formatDateBadge(b.date);
                  const lane = getResourceBucket(b.vcOption, b.category);
                  return `
                    <div class="rounded-2xl border border-[var(--border-ui)] bg-[var(--bg-subtle)]/70 p-4 flex items-center gap-4">
                      <div class="w-16 h-16 rounded-2xl grad-pill text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
                        <span class="text-2xl font-extrabold leading-none tabular-nums">${db.day}</span>
                        <span class="text-[11px] font-bold tracking-wider mt-1 opacity-95">${db.mon}</span>
                      </div>
                      <div class="min-w-0 flex-1 space-y-1">
                        <div class="text-lg font-bold text-[var(--text-main)] truncate">${escapeHtml(b.title)}</div>
                        <div class="text-sm font-mono font-bold" style="color: var(--text-id)">${format12h(b.startTime)} – ${format12h(b.endTime)}</div>
                        <div class="text-xs sm:text-sm text-[var(--text-muted)] truncate">${lane} · ${escapeHtml(b.bookedBy)}${b.participants > 0 ? ` · ${b.participants} pax` : ""}</div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  }

  // --- Modals ---
  function renderModals() {
    let html = "";

    if (state.bookingEmailModal) {
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.proceedWithBookingEmail(event)" class="w-full max-w-sm bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)]">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">Enter Registered Email ID</h3>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-3.5 text-sm">
              <div>
                <label class="font-semibold block mb-1 text-[var(--text-main)]">Registered Email ID <span class="text-[#EF4444]">*</span></label>
                <input id="booking-entry-email" type="email" required value="${escapeHtml(state.bookingEmail)}" oninput="VC.setBookingEmailSilent(this.value)" placeholder="name@organization.org" class="ui-field w-full px-4 py-2.5 rounded-full border" />
                <p class="text-xs text-[var(--text-muted)] mt-2">Not registered yet? Please contact <strong>VC Admin</strong> for registration. OTP will be sent only after you enter meeting details and click <strong>Book VC</strong>.</p>
              </div>
              ${state.bookingEmailError ? `<div class="text-[#EF4444] text-xs font-medium">${escapeHtml(state.bookingEmailError)}</div>` : ""}
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
                <button type="submit" class="grad-cta text-white px-5 py-2 rounded-full font-semibold">Continue to Book VC →</button>
              </div>
            </div>
          </form>
        </div>
      `;
    }

    if (state.confirmBookingModal) {
      const cm = state.confirmBookingModal;
      const targetEmail = state.isAuthenticated ? state.currentUserEmail : state.bookingEmail;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)] text-sm">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">Confirm Book VC Details</h3>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-4">
              <div class="p-3.5 rounded-xl bg-[#009AA8]/10 border border-[#009AA8]/35 text-[var(--text-main)]">
                Meeting link and confirmation details will be sent to your registered email ID:<br/>
                <strong class="font-mono text-[var(--text-id)]">${escapeHtml(targetEmail)}</strong>
                ${cm.ccEmails ? `<div class="text-xs text-[var(--text-muted)] mt-1">CC: ${escapeHtml(cm.ccEmails)}</div>` : ""}
                ${!state.isAuthenticated ? `<div class="text-xs text-[#F59E0B] font-medium mt-2">Clicking Confirm will send a 6-digit OTP to this email to verify and complete your booking.</div>` : ""}
              </div>
              <div class="space-y-1 text-xs text-[var(--text-muted)]">
                <div><strong class="text-[var(--text-main)]">Subject:</strong> ${escapeHtml(cm.title)}</div>
                <div><strong class="text-[var(--text-main)]">Date:</strong> ${formatDateDMY(cm.date)} ${cm.repeatWeeks > 1 ? `(Weekly × ${cm.repeatWeeks})` : ""}</div>
                <div><strong class="text-[var(--text-main)]">Slot(s):</strong> ${cm.slots.map(s => `${format12h(s)}–${format12h(addMins(s, 60))}`).join(", ")}</div>
                <div><strong class="text-[var(--text-main)]">Resource:</strong> ${escapeHtml(cm.resourceBucket)} (${escapeHtml(cm.vcOption)} · ${escapeHtml(cm.category)}) · ${cm.participants} pax</div>
                ${(cm.needRecording || cm.needStreaming || cm.needParticipantList) ? `<div><strong class="text-[var(--text-main)]">Options:</strong> ${[cm.needRecording && "Recording", cm.needStreaming && "Streaming", cm.needParticipantList && "Participant List"].filter(Boolean).join(", ")}</div>` : ""}
              </div>
              ${cm.waitlistHits && cm.waitlistHits.length > 0 ? `
                <div class="p-3.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/50 text-xs text-[var(--text-main)]">
                  <strong class="text-[#B45309]">⚠️ Slot Already Booked (Waitlist Request):</strong><br/>
                  Your request may <strong>not get confirmed</strong> because this slot is already booked (${escapeHtml(cm.waitlistHits[0])}). Admin can confirm it <strong>only if the existing booking is cancelled</strong>. If Admin takes no action, it will be <strong>auto-cancelled at the scheduled time</strong>.
                </div>
              ` : ""}
              <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-ui)]">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Back</button>
                <button type="button" ${state.submitting ? "disabled" : ""} onclick="VC.finalizeBookingSubmission()" class="grad-cta text-white px-5 py-2 rounded-full font-semibold disabled:opacity-50">
                  ${state.submitting ? "Submitting..." : (!state.isAuthenticated ? "Send OTP & Book VC" : "Confirm & Book VC")}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (state.avReadyModal) {
      const m = state.avReadyModal;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.confirmAvReadyModal(event)" class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)] text-sm">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">Mark AV Ready (${escapeHtml(m.id)})</h3>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-4">
              <p class="text-[var(--text-muted)]">Marking <strong class="text-[var(--text-main)]">${escapeHtml(m.title)}</strong> as AV Ready.</p>
              <label class="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-ui)] cursor-pointer">
                <input type="checkbox" ${m.notifyUsers ? "checked" : ""} onchange="VC.setAvReadyField('notifyUsers', this.checked)" class="mt-0.5" />
                <span>
                  <strong>Notify user via email</strong><br/>
                  <span class="text-xs text-[var(--text-muted)]">Send email to ${escapeHtml(m.email)}${m.ccEmails ? ` (CC: ${escapeHtml(m.ccEmails)})` : ""}</span>
                </span>
              </label>
              <div>
                <label class="font-medium block mb-1">Optional AV Note</label>
                <input type="text" value="${escapeHtml(m.avNote)}" oninput="VC.setAvReadyField('avNote', this.value)" placeholder="e.g. Mics & screen tested" class="ui-field w-full px-4 py-2 rounded-full border" />
              </div>
              <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-ui)]">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
                <button type="submit" class="grad-cta text-white px-5 py-2 rounded-full font-semibold">Mark AV Ready</button>
              </div>
            </div>
          </form>
        </div>
      `;
    }

    if (state.approveModal || state.rescheduleModal) {
      const isResched = Boolean(state.rescheduleModal);
      const m = isResched ? state.rescheduleModal : state.approveModal;
      const orig = findBookingById(x => x.id === m.id) || {};
      const endT = addMins(m.startTime, 60);
      const bucket = getResourceBucket(m.vcOption, m.category);
      const conflict = findConflict(m.date, m.startTime, endT, bucket, m.id);
      const p = Number(m.participants) || 0;
      const isOverMax = p > 250;
      const isGmeetBlocked = p > 100;
      const isPhysicalBlocked = p > 50;
      const prefix = isResched ? "Resched" : "Approve";

      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.${isResched ? "confirmReschedule" : "confirmApproval"}(event)" class="w-full max-w-lg bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)]">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold">${isResched ? `Revoke & Reschedule (${escapeHtml(m.id)})` : `Review, Edit Slot & Confirm (${escapeHtml(m.id)})`}</h3>
                <p class="text-xs text-white/90">${escapeHtml(orig.title)} · ${isResched ? `Previous status: ${escapeHtml(m.origStatus)}` : `By ${escapeHtml(orig.bookedBy)}`}</p>
              </div>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20 hover:bg-white/30">Close</button>
            </div>
            <div class="p-5 space-y-4 text-sm">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="font-medium block mb-1">Date</label>
                  <input type="date" min="${TODAY}" value="${m.date}" onchange="VC.set${prefix}Field('date', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border" />
                </div>
                <div>
                  <label class="font-medium block mb-1">1-Hr Slot (${escapeHtml(bucket)})</label>
                  <select onchange="VC.set${prefix}Field('startTime', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border">
                    ${BASE_SLOTS.map(s => {
                      const occ = findConflict(m.date, s, addMins(s, 60), bucket, m.id);
                      return `<option value="${s}" ${m.startTime === s ? "selected" : ""}>${format12h(s)}–${format12h(addMins(s, 60))} ${occ ? `(${bucket} ${occ.status})` : ""}</option>`;
                    }).join("")}
                  </select>
                </div>
              </div>

              <div class="grid ${m.vcOption === "Physical meeting" || isClientLinkOption(m.vcOption) ? "grid-cols-2" : "grid-cols-3"} gap-3">
                <div>
                  <label class="font-medium block mb-1">Meeting Category</label>
                  <select onchange="VC.set${prefix}Field('vcOption', this.value, true)" class="ui-field w-full px-3 py-2 rounded-full border">
                    ${VC_OPTIONS.map(opt => {
                      const isPhys = opt === "Physical meeting";
                      return `<option value="${opt}" ${m.vcOption === opt ? "selected" : ""} ${isPhys && isPhysicalBlocked ? "disabled" : ""}>${opt}</option>`;
                    }).join("")}
                  </select>
                </div>
                <div>
                  <label class="font-medium block mb-1">Participants</label>
                  <input type="number" min="1" max="250" value="${m.participants}" oninput="VC.set${prefix}Field('participants', this.value, true)" class="ui-field w-full px-3 py-2 rounded-full border" />
                </div>
                ${m.vcOption === "Physical meeting" || isClientLinkOption(m.vcOption) ? "" : `
                  <div>
                    <label class="font-medium block mb-1">VC Type</label>
                    <select onchange="VC.set${prefix}Field('category', this.value, true)" class="ui-field w-full px-3 py-2 rounded-full border">
                      <option value="Gmeet" ${m.category === "Gmeet" ? "selected" : ""} ${isGmeetBlocked ? "disabled" : ""}>Gmeet</option>
                      <option value="Zoho meet" ${m.category === "Zoho meet" ? "selected" : ""}>Zoho meet</option>
                    </select>
                  </div>
                `}
              </div>

              ${m.category === "Zoho meet" && !isClientLinkOption(m.vcOption) ? `
                <div class="p-3.5 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/35 space-y-1.5">
                  <label class="font-semibold block">Enter Zoho Meet Link <span class="text-[#EF4444]">*</span></label>
                  <input type="url" required value="${escapeHtml(m.zohoLink)}" oninput="VC.set${prefix}Silent('zohoLink', this.value)" placeholder="https://meet.zoho.com/..." class="ui-field w-full px-3.5 py-2 rounded-full border" />
                </div>
              ` : isClientLinkOption(m.vcOption) ? `
                <div class="p-3.5 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/35 space-y-1.5">
                  <label class="font-semibold block">Client Meeting Link (Optional)</label>
                  <input type="url" value="${escapeHtml(m.zohoLink)}" oninput="VC.set${prefix}Silent('zohoLink', this.value)" placeholder="https://..." class="ui-field w-full px-3.5 py-2 rounded-full border" />
                </div>
              ` : m.category === "Gmeet" ? `
                <div class="p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 text-[#10B981]">
                  Confirming will create a <strong>Google Calendar Event + Gmeet link</strong> and email ${escapeHtml(orig.email)}.
                </div>
              ` : ""}

              <div>
                <label class="font-medium block mb-1">CC / Copy Emails</label>
                <input type="text" value="${escapeHtml(m.ccEmails || "")}" oninput="VC.set${prefix}Silent('ccEmails', this.value)" placeholder="user1@org, user2@org" class="ui-field w-full px-3.5 py-2 rounded-full border" />
              </div>

              <div>
                <label class="font-medium block mb-1">Admin Note (Optional)</label>
                <input type="text" value="${escapeHtml(m.adminNote)}" oninput="VC.set${prefix}Silent('adminNote', this.value)" placeholder="Optional note" class="ui-field w-full px-3.5 py-2 rounded-full border" />
              </div>

              ${conflict ? `<div class="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 text-[#EF4444]">${escapeHtml(bucket)} conflict with "${escapeHtml(conflict.title)}" (${escapeHtml(conflict.status)}). Pick another slot.</div>` : ""}
              ${isOverMax ? `<div class="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 text-[#EF4444]">Maximum allowed participants is 250.</div>` : ""}

              <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-ui)]">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
                <button type="submit" ${conflict || isOverMax ? "disabled" : ""} class="grad-cta text-white px-5 py-2 rounded-full font-semibold disabled:opacity-40">
                  ${isResched ? "Revoke & Reschedule" : "Confirm & Notify User"}
                </button>
              </div>
            </div>
          </form>
        </div>
      `;
    }

    if (state.rejectModal) {
      const r = state.rejectModal;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.confirmReject(event)" class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl p-6 space-y-4 shadow-xl border border-[var(--border-ui)] text-sm">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-bold">Reject & Suggest Revised Time</h3>
              <button type="button" onclick="VC.closeModals()" class="px-3 py-1 rounded-full border border-[var(--border-input)] text-xs">Close</button>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="font-medium block mb-1">Revised Date</label>
                <input type="date" min="${TODAY}" value="${r.suggestedDate}" onchange="VC.setRejectSilent('suggestedDate', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border" />
              </div>
              <div>
                <label class="font-medium block mb-1">Revised 1-Hr Slot</label>
                <select onchange="VC.setRejectSilent('suggestedTime', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border">
                  ${BASE_SLOTS.map(s => `<option value="${s}" ${r.suggestedTime === s ? "selected" : ""}>${format12h(s)}–${format12h(addMins(s, 60))}</option>`).join("")}
                </select>
              </div>
            </div>
            <div>
              <label class="font-medium block mb-1">CC / Copy Emails (Optional)</label>
              <input type="text" value="${escapeHtml(r.ccEmails || "")}" oninput="VC.setRejectSilent('ccEmails', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border" />
            </div>
            <div>
              <label class="font-medium block mb-1">Rejection Note (Sent via Email)</label>
              <input type="text" required value="${escapeHtml(r.reason)}" oninput="VC.setRejectSilent('reason', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border" />
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
              <button type="submit" class="px-5 py-2 rounded-full font-semibold bg-[#EF4444] text-white">Reject & Reopen Slot</button>
            </div>
          </form>
        </div>
      `;
    }

    if (state.extendModal) {
      const ex = state.extendModal;
      const target = findBookingById(x => x.id === ex.id) || {};
      const tBucket = target.id ? getResourceBucket(target.vcOption, target.category) : "";
      const affected = target.id ? state.bookings.filter(b => b.id !== target.id && b.date === target.date && getResourceBucket(b.vcOption, b.category) === tBucket && (b.status === "Active" || b.status === "Pending") && timeToMins(b.startTime) >= timeToMins(target.endTime)) : [];
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.confirmExtend(event)" class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl p-6 space-y-4 shadow-xl border border-[var(--border-ui)] text-sm">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-bold">Extend Live Meeting (${escapeHtml(tBucket)})</h3>
              <button type="button" onclick="VC.closeModals()" class="px-3 py-1 rounded-full border border-[var(--border-input)] text-xs">Close</button>
            </div>
            <p class="text-[var(--text-muted)]">Extending <strong class="text-[var(--text-main)]">${escapeHtml(target.title)}</strong> will shift <strong>${affected.length}</strong> later <strong>${escapeHtml(tBucket)}</strong> meeting(s) today and email affected users.</p>
            <div class="grid grid-cols-3 gap-2">
              ${[15, 30, 60].map(mins => `
                <button type="button" onclick="VC.setExtendMins(${mins})"
                  class="py-2 rounded-full font-semibold border ${ex.extraMins === mins ? 'grad-pill text-white border-transparent' : 'border-[var(--border-input)] text-[var(--text-main)]'}">+${mins} min</button>
              `).join("")}
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
              <button type="submit" class="grad-cta text-white px-5 py-2 rounded-full font-semibold">Extend & Notify</button>
            </div>
          </form>
        </div>
      `;
    }

    if (state.editUserModal) {
      const u = state.editUserModal;
      const canAssignAdmin = state.role === "SuperAdmin";
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.saveEditUser(event)" class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)]">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">Edit User (${escapeHtml(u.id)})</h3>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-3.5 text-sm">
              <div><label class="font-medium block mb-1">Full Name</label><input type="text" required value="${escapeHtml(u.name)}" oninput="VC.setEditUserSilent('name', this.value)" class="ui-field w-full px-4 py-2 rounded-full border" /></div>
              <div><label class="font-medium block mb-1">Work Email</label><input type="email" required value="${escapeHtml(u.email)}" oninput="VC.setEditUserSilent('email', this.value)" class="ui-field w-full px-4 py-2 rounded-full border" /></div>
              <div><label class="font-medium block mb-1">Section</label><input type="text" value="${escapeHtml(u.dept)}" oninput="VC.setEditUserSilent('dept', this.value)" class="ui-field w-full px-4 py-2 rounded-full border" /></div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="font-medium block mb-1">Role</label>
                  <select ${canAssignAdmin ? "" : "disabled"} onchange="VC.setEditUserSilent('role', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border">
                    <option value="User" ${u.role === "User" ? "selected" : ""}>User</option>
                    ${canAssignAdmin ? `<option value="VC Admin" ${u.role === "VC Admin" ? "selected" : ""}>VC Admin</option><option value="Monitoring Admin" ${u.role === "Monitoring Admin" ? "selected" : ""}>Monitoring Admin</option><option value="SuperAdmin" ${u.role === "SuperAdmin" ? "selected" : ""}>SuperAdmin</option>` : ""}
                  </select>
                </div>
                <div>
                  <label class="font-medium block mb-1">Status</label>
                  <select onchange="VC.setEditUserSilent('status', this.value)" class="ui-field w-full px-3.5 py-2 rounded-full border">
                    <option value="Active" ${u.status === "Active" ? "selected" : ""}>Active</option>
                    <option value="Suspended" ${u.status === "Suspended" ? "selected" : ""}>Suspended</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="font-medium block mb-1">Set / Reset 4-Digit PIN <span class="text-xs font-normal text-[var(--text-muted)]">(Optional — leave blank to keep current)</span></label>
                <input type="text" maxlength="4" pattern="[0-9]{4}" value="${escapeHtml(u.pin || "")}" oninput="VC.setEditUserSilent('pin', this.value)" placeholder="e.g. 1234" class="ui-field w-full px-4 py-2 rounded-full font-mono border" />
              </div>
              <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-ui)]">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
                <button type="submit" class="grad-cta text-white px-5 py-2 rounded-full font-semibold">Save Changes</button>
              </div>
            </div>
          </form>
        </div>
      `;
    }

    if (state.deleteUserModal) {
      const d = state.deleteUserModal;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div class="w-full max-w-sm bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl p-6 space-y-4 shadow-xl border border-[var(--border-ui)] text-sm">
            <h3 class="text-base font-bold text-[#EF4444]">Delete User</h3>
            <p class="text-[var(--text-muted)]">Remove <strong class="text-[var(--text-main)]">${escapeHtml(d.name)}</strong> (${escapeHtml(d.email)}, ${escapeHtml(d.role)}) from OTP access?</p>
            <div class="flex justify-end gap-2">
              <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
              <button type="button" onclick="VC.confirmDeleteUser()" class="px-5 py-2 rounded-full font-semibold bg-[#EF4444] text-white">Delete User</button>
            </div>
          </div>
        </div>
      `;
    }

    if (state.linkModal) {
      const lm = state.linkModal;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onsubmit="VC.saveClientLink(event)" class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)]">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <div><h3 class="text-base font-bold">Client Meeting Link (${escapeHtml(lm.id)})</h3><p class="text-xs text-white/90">${escapeHtml(lm.title)}</p></div>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-4 text-sm">
              <div><label class="font-medium block mb-1">Client Meeting URL</label><input type="url" required value="${escapeHtml(lm.meetLink)}" oninput="VC.setLinkModalVal(this.value)" placeholder="https://..." class="ui-field w-full px-4 py-2.5 rounded-full border" /></div>
              <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-ui)]">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Cancel</button>
                <button type="submit" class="grad-cta text-white px-5 py-2 rounded-full font-semibold">Save Link</button>
              </div>
            </div>
          </form>
        </div>
      `;
    }

    if (state.inviteModal) {
      const inv = state.inviteModal;
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div class="w-full max-w-md bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)] text-sm">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">Ready-to-Share Invitation (${escapeHtml(inv.id)})</h3>
              <button type="button" onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-4">
              <textarea id="invite-modal-text" readonly rows="7" class="ui-field w-full p-3.5 rounded-xl border font-mono text-xs leading-relaxed">${escapeHtml(inv.text)}</textarea>
              <div class="flex items-center justify-end gap-2">
                <button type="button" onclick="VC.closeModals()" class="px-4 py-2 rounded-full border border-[var(--border-input)]">Close</button>
                <button type="button" onclick="VC.copyInviteModalText()"
                  class="px-5 py-2 rounded-full font-semibold text-white transition transform ${inv.copied ? "bg-[#10B981] scale-105 shadow-md" : "grad-cta hover:opacity-95"}">
                  ${inv.copied ? "✓ Copied!" : "📋 Copy Invitation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (state.otpModal) {
      const isBookingMode = state.otpMode === "booking";
      const showEmailInput = isBookingMode || state.loginRole === "User";
      html += `
        <div class="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div class="w-full max-w-sm bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl overflow-hidden shadow-xl border border-[var(--border-ui)]">
            <div class="grad-banner px-5 py-4 text-white flex items-center justify-between">
              <h3 class="text-base font-bold">${isBookingMode ? "Sign In to Book VC" : "Login"}</h3>
              <button onclick="VC.closeModals()" class="text-xs px-3 py-1 rounded-full bg-white/20">Close</button>
            </div>
            <div class="p-5 space-y-3.5 text-sm">
              ${state.otpStep === "email" ? `
                ${isBookingMode ? "" : `
                  <div>
                    <label class="font-semibold block mb-1 text-[var(--text-main)]">Select Role</label>
                    <select id="login-role" onchange="VC.setLoginRole(this.value)" class="ui-field w-full px-4 py-2.5 rounded-full border">
                      ${["User", "SuperAdmin", "VC Admin", "Monitoring Admin"].map(r => `<option value="${r}" ${state.loginRole === r ? "selected" : ""}>${r}</option>`).join("")}
                    </select>
                  </div>
                `}
                ${showEmailInput ? `
                  <div class="space-y-2.5">
                    <div>
                      <label class="font-semibold block mb-1 text-[var(--text-main)]">Registered Email ID</label>
                      <input id="otp-email" type="email" value="${escapeHtml(state.otpEmail)}" oninput="VC.setOtpEmailSilent(this.value)" placeholder="name@organization.org" class="ui-field w-full px-4 py-2.5 rounded-full border" />
                    </div>
                    <div class="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-ui)] text-xs font-semibold">
                      <button type="button" onclick="VC.setUserAuthMethod('otp')" class="py-1.5 rounded-full transition ${state.userAuthMethod !== 'pin' ? 'grad-pill text-white shadow-sm' : 'text-[var(--text-muted)]'}">6-Digit OTP</button>
                      <button type="button" onclick="VC.setUserAuthMethod('pin')" class="py-1.5 rounded-full transition ${state.userAuthMethod === 'pin' ? 'grad-pill text-white shadow-sm' : 'text-[var(--text-muted)]'}">4-Digit PIN</button>
                    </div>
                    <p class="text-xs text-[var(--text-muted)]">Not registered yet? Please contact <strong>VC Admin</strong> for registration.</p>
                  </div>
                ` : `
                  <p class="text-xs text-[var(--text-muted)]">${state.loginRole === "VC Admin" ? "Click Continue to enter your VC Admin password." : "Click below to send a 6-digit OTP to the registered admin email."}</p>
                `}
                ${state.otpError ? `<div class="text-[#EF4444] text-xs font-medium">${escapeHtml(state.otpError)}</div>` : ""}
                <button onclick="VC.sendOtp()" class="w-full grad-cta text-white py-2.5 rounded-full font-semibold">
                  ${!isBookingMode && state.loginRole === "VC Admin" ? "Continue (Password)" : (showEmailInput && state.userAuthMethod === "pin" ? "Continue (4-Digit PIN)" : "Send 6-Digit OTP")}
                </button>
              ` : state.otpStep === "pin" ? `
                <div class="p-3 rounded-xl bg-[#6366F1]/15 text-xs">Account: <strong>${escapeHtml(state.otpEmail)}</strong></div>
                <input id="otp-pin" type="password" inputmode="numeric" maxlength="4" placeholder="Enter 4-digit PIN" class="ui-field w-full px-4 py-2.5 rounded-full font-mono tracking-[0.5em] text-center text-lg border" />
                ${state.otpError ? `<div class="text-[#EF4444] text-xs font-medium">${escapeHtml(state.otpError)}</div>` : ""}
                <div class="flex gap-2">
                  <button onclick="VC.backToEmail()" class="px-4 py-2.5 rounded-full border border-[var(--border-input)]">Back</button>
                  <button onclick="VC.verifyPin()" class="flex-1 grad-cta text-white py-2.5 rounded-full font-semibold">${state.submitAfterOtp ? "Verify PIN & Book VC" : "Verify & Sign In"}</button>
                </div>
              ` : state.otpStep === "password" ? `
                <div class="p-3 rounded-xl bg-[#6366F1]/15 text-xs">VC Admin account: <strong>${escapeHtml(state.otpEmail)}</strong></div>
                <input id="otp-password" type="password" placeholder="Enter VC Admin Password" class="ui-field w-full px-4 py-2.5 rounded-full border" />
                ${state.otpError ? `<div class="text-[#EF4444] text-xs font-medium">${escapeHtml(state.otpError)}</div>` : ""}
                <div class="flex gap-2">
                  <button onclick="VC.backToEmail()" class="px-4 py-2.5 rounded-full border border-[var(--border-input)]">Back</button>
                  <button onclick="VC.verifyPassword()" class="flex-1 grad-cta text-white py-2.5 rounded-full font-semibold">Sign In</button>
                </div>
              ` : `
                ${!IS_LIVE_API ? `<div class="p-3 rounded-xl bg-[#6366F1]/15">Local test OTP: <strong class="font-mono">${escapeHtml(state.otpCode)}</strong></div>` : `<div class="p-3 rounded-xl bg-[#6366F1]/15 text-xs">Enter the 6-digit OTP sent to <strong>${escapeHtml(state.otpEmail)}</strong>.</div>`}
                <input id="otp-code" type="text" maxlength="6" placeholder="Enter 6-digit OTP" class="ui-field w-full px-4 py-2.5 rounded-full font-mono tracking-widest border" />
                ${state.otpError ? `<div class="text-[#EF4444] text-xs font-medium">${escapeHtml(state.otpError)}</div>` : ""}
                <div class="flex gap-2">
                  <button onclick="VC.backToEmail()" class="px-4 py-2.5 rounded-full border border-[var(--border-input)]">Back</button>
                  <button onclick="VC.verifyOtp()" class="flex-1 grad-cta text-white py-2.5 rounded-full font-semibold">${state.submitAfterOtp ? "Verify OTP & Book VC" : (isBookingMode ? "Verify & Open Book VC" : "Verify & Sign In")}</button>
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    }
    return html;
  }

  function render() {
    const app = document.getElementById("app");
    if (!app) return;
    app.className = `min-h-screen flex flex-col ${state.theme === "dark" ? "theme-dark" : "theme-light"}`;
    app.style.backgroundColor = "var(--bg-page)";
    app.style.color = "var(--text-main)";

    if (state.displayMode) {
      app.innerHTML = renderDisplayMode();
      return;
    }

    if (!isAdminRole() && ["approvals", "users", "otplogs", "mail", "audit"].includes(state.view)) state.view = "overview";
    if ((!state.isAuthenticated || state.role === "User") && state.view === "monitoring") state.view = "overview";
    if (state.view === "book" && !state.isAuthenticated && !state.bookingEmail) state.view = "overview";

    let page = "";
    if (state.view === "overview") page = renderOverview();
    else if (state.view === "book") page = renderBookView();
    else if (state.view === "history") page = renderHistory();
    else if (state.view === "approvals") page = renderApprovals();
    else if (state.view === "users") page = renderUsersView();
    else if (state.view === "otplogs") page = renderOtpLogsView();
    else if (state.view === "monitoring") page = renderMonitoringView();
    else if (state.view === "audit") page = renderAuditLogsView();
    else if (state.view === "mail") page = renderMailOutbox();
    else if (state.view === "learn") page = renderLearnView();

    app.innerHTML = `
      ${renderTopHeader()}
      <div class="flex-1 flex min-w-0">
        ${renderSidebar()}
        <main class="flex-1 min-w-0 p-5 sm:p-8 max-w-6xl mx-auto w-full">${page}</main>
      </div>
      ${renderModals()}
      ${state.loading ? `
        <div class="fixed inset-0 z-[60] bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div class="px-6 py-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-ui)] shadow-2xl flex items-center gap-4 min-w-[240px]">
            <div class="w-8 h-8 rounded-full border-4 border-[#009AA8]/25 border-t-[#009AA8] animate-spin shrink-0"></div>
            <div>
              <div class="text-sm font-bold text-[var(--text-main)]">${escapeHtml(state.loadingLabel || "Saving…")}</div>
              <div class="text-xs text-[var(--text-muted)]">Please wait a moment…</div>
            </div>
          </div>
        </div>
      ` : ""}
      ${state.toast ? `
        <div class="fixed bottom-5 right-5 z-50 max-w-md px-5 py-3 rounded-xl border text-sm font-medium shadow-lg bg-[var(--bg-card)] ${state.toast.tone === 'error' ? 'border-[#EF4444] text-[#EF4444]' : 'border-[#19C39C] text-[#10B981]'}">
          ${escapeHtml(state.toast.msg)}
        </div>
      ` : ""}
    `;
  }

  window.VC = {
    setView,
    setLearnTab(t) { state.learnTab = t; render(); },
    toggleMobileMenu() { state.mobileMenu = !state.mobileMenu; render(); },
    toggleTheme,
    switchRole,
    signOut,
    toggleDisplayMode,
    refreshDisplayNow: loadPublicDisplay,
    toggleBrowserFullscreen,
    selectDate(d) { state.selectedDate = d; render(); },
    backToToday() { state.selectedDate = TODAY; state.calYear = todayY; state.calMonth = todayM - 1; render(); },
    prevMonth() { state.calMonth = state.calMonth === 0 ? 11 : state.calMonth - 1; if (state.calMonth === 11) state.calYear--; render(); },
    nextMonth() { state.calMonth = state.calMonth === 11 ? 0 : state.calMonth + 1; if (state.calMonth === 0) state.calYear++; render(); },
    jumpToBookSlot,
    toggleBookSlot,
    onBookDateChange,
    setBookField(k, v, enforce = false) {
      state.bookForm[k] = v;
      if (enforce) enforceBookingConstraints(state.bookForm);
      if (k === "vcOption" || k === "category") dropConflictingSelectedSlots();
      render();
    },
    setBookFieldSilent(k, v) { state.bookForm[k] = v; },
    appendBookCc(email) { appendCcEmail(email, state.bookForm); },
    submitBookingRequest,
    finalizeBookingSubmission,
    proceedWithBookingEmail,
    setBookingEmailSilent(v) { state.bookingEmail = v; },
    openApproveModal,
    setApproveField(k, v, enforce = false) { state.approveModal[k] = v; if (enforce) enforceBookingConstraints(state.approveModal); render(); },
    setApproveSilent(k, v) { state.approveModal[k] = v; },
    confirmApproval,
    openRescheduleModal,
    setReschedField(k, v, enforce = false) { state.rescheduleModal[k] = v; if (enforce) enforceBookingConstraints(state.rescheduleModal); render(); },
    setReschedSilent(k, v) { state.rescheduleModal[k] = v; },
    confirmReschedule,
    openRejectModal,
    setRejectSilent(k, v) { state.rejectModal[k] = v; },
    confirmReject,
    adminCancelBooking,
    userCancelOwnBooking,
    openExtendModal,
    setExtendMins(m) { state.extendModal.extraMins = m; render(); },
    confirmExtend,
    openAvReadyModal,
    setAvReadyField(k, v) { if (state.avReadyModal) state.avReadyModal[k] = v; },
    confirmAvReadyModal,
    onboardUser,
    saveAdminPassword,
    setUserAuthMethod(m) { state.userAuthMethod = m; state.otpError = ""; render(); },
    verifyPin,
    copyInviteModalText,
    setBulkUsersText(v) { state.bulkUsersText = v; },
    bulkOnboardUsers,
    openEditUserModal,
    setEditUserSilent(k, v) { state.editUserModal[k] = v; },
    saveEditUser,
    toggleUserStatus,
    openDeleteUserModal,
    confirmDeleteUser,
    setHistorySearch(v) {
      state.historySearch = v;
      state.historyPage = 1;
      if (IS_LIVE_API && state.token) {
        clearTimeout(historySearchTimer);
        historySearchTimer = setTimeout(() => loadHistoryPage(1), 250);
      } else {
        renderHistoryPreserveFocus();
      }
    },
    setHistoryFilter(v) {
      state.historyFilter = v;
      state.historyPage = 1;
      if (IS_LIVE_API && state.token) loadHistoryPage(1);
      else render();
    },
    setHistoryYear(v) {
      state.historyYear = v;
      state.historyPage = 1;
      if (IS_LIVE_API && state.token) loadHistoryPage(1);
      else render();
    },
    setHistoryMonth(v) {
      state.historyMonth = v;
      state.historyPage = 1;
      if (IS_LIVE_API && state.token) loadHistoryPage(1);
      else render();
    },
    setHistoryPage(p) {
      state.historyPage = Math.max(1, Number(p) || 1);
      if (IS_LIVE_API && state.token) loadHistoryPage(state.historyPage);
      else render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    exportHistoryCsv,
    copyInviteMessage,
    openLinkModal,
    setLinkModalVal(v) { if (state.linkModal) state.linkModal.meetLink = v; },
    saveClientLink,
    openOtpModal(mode = "login") {
      state.pendingNavToBook = false;
      state.pendingBookSlot = null;
      state.otpMode = mode;
      state.otpModal = true;
      state.otpStep = "email";
      state.otpError = "";
      render();
    },
    setLoginRole(r) { state.loginRole = r; state.otpError = ""; render(); },
    setOtpEmailSilent(v) { state.otpEmail = v; },
    backToEmail() { state.otpStep = "email"; state.otpError = ""; render(); },
    sendOtp,
    verifyOtp,
    verifyPassword,
    closeModals() {
      state.bookingEmailModal = false;
      state.bookingEmailError = "";
      state.confirmBookingModal = null;
      state.inviteModal = null;
      state.approveModal = null;
      state.rescheduleModal = null;
      state.rejectModal = null;
      state.extendModal = null;
      state.avReadyModal = null;
      state.editUserModal = null;
      state.deleteUserModal = null;
      state.linkModal = null;
      state.otpModal = false;
      state.submitAfterOtp = false;
      state.pendingBookingPayload = null;
      state.pendingNavToBook = false;
      state.pendingBookSlot = null;
      render();
    }
  };

  render();
  if (state.displayMode) {
    startDisplayTimers();
    loadPublicDisplay();
  } else if (IS_LIVE_API) {
    if (!state.token) {
      loadPublicDisplay(true).then(() => {
        if (!state.token) {
          state.bookings = sortBookingsLatestFirst(state.displayBookings);
          render();
        }
      });
    } else {
      loadBootstrap();
    }
  }
})();
