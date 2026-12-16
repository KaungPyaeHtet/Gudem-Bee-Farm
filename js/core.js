/* Gudem Bee Farm guide: shared tools used by every page.
 * Load order (index.html): core.js → pages/*.js → main.js. No build step, no frameworks.
 *
 * Every page can use these through the global App object, e.g. App.ui("listen") or App.icon("bee").
 * State:  App.C (all of content.json), App.BEES (the bees on show; App.ALL_BEES = all in content.json), App.lang ("en" | "id" | "zh").
 * Pages:  each file in js/pages/ adds one function: App.pages.<name> = function (query, arg) { ... }  */
var App = window.App = {
  C: null,          // content.json, loaded by main.js
  BEES: [],         // content.json "bees"
  lang: null,       // current language code
  pages: {},        // filled by js/pages/*.js
  app: document.getElementById("app"),             // <main>: pages draw into this
  KEY: {            // names used in the phone's storage (localStorage)
    LANG: "gudem.lang",
    SEEN: "gudem.seen",           // bee ids whose hive sign was scanned = stamps
    AFTER_LANG: "gudem.afterLang",
    CHECKIN: "gudem.checkin",     // day the visitor scanned the Start sign
    BADGE: "gudem.badge",         // day all 7 stamps were collected
    FINISH: "gudem.finish",       // day the visitor scanned the FINISH sign (the only way into the Finish page)
    RATE: "gudem.rate",           // the visitor's one-tap rating on the Finish page (great / ok / bad)
    FROM: "gudem.from",           // where the visitor said they come from (id = Indonesia / foreign)
    SETTINGS: "gudem.settings",   // last copy of /api/settings (bees / products the owner switched off), for offline
    PARTY: "gudem.party",         // "<day>:<people>": answer to "Just me or a group?" (asked once per phone, ever; the only visitor count)
    QUEUE: "gudem.statsQueue"
  },
  MEDIA_CACHE: "gudem-media",
  LANG_TAG: { en: "en-US", id: "id-ID", zh: "zh-CN" }
};

(function () {
  "use strict";
  var actionbar = document.getElementById("actionbar");

  /* ---------- helpers ---------- */
  function store(op, k, v) {
    try {
      if (op === "get") return localStorage.getItem(k);
      if (op === "set") localStorage.setItem(k, v);
      if (op === "del") localStorage.removeItem(k);
    } catch (e) { /* private mode */ }
    return null;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function t(v) { // {en,id,zh} → current language, falling back to English
    if (v == null) return "";
    if (typeof v === "string" || typeof v === "number") return String(v);
    return counts(v[App.lang] || v.en || "");
  }
  // Texts say "{bees}" instead of 7, so they stay right when the owner switches a bee off (#/admin → Bees & shop).
  // "{posters}" = bees + START + FINISH.
  function counts(s) {
    if (s.indexOf("{") === -1 || !App.BEES) return s;
    return s.replace(/\{bees\}/g, App.BEES.length).replace(/\{posters\}/g, App.BEES.length + 2);
  }

  /* ---------- what the owner switched off (api/settings.js) ----------
   * App.ALL_BEES / App.C.allProducts keep everything in content.json; App.BEES / App.C.products are what visitors see. */
  function applySettings(s) {
    s = s || {};
    var hb = s.hiddenBees || [], hp = s.hiddenProducts || [];
    App.settings = { hiddenBees: hb.slice(), hiddenProducts: hp.slice() };
    App.BEES = App.ALL_BEES.filter(function (b) { return hb.indexOf(b.id) === -1; });
    if (!App.BEES.length) App.BEES = App.ALL_BEES.slice(); // never an empty guide
    App.C.products = App.C.allProducts.filter(function (p) { return hp.indexOf(p.id) === -1; });
  }
  // Staff menu on every staff page: Statistics, Bees & shop (#/admin?view=show), QR posters (#/signs), Edit content (/cms/).
  function staffTabs(cur) {
    function tab(id, href, ic, key) { return '<a href="' + href + '" aria-pressed="' + (cur === id) + '"' + (cur === id ? ' aria-current="page"' : "") + ">" + icon(ic) + "<span>" + ui(key) + "</span></a>"; }
    return '<nav class="adm-tabs adm-views no-print" aria-label="' + ui("staffMenu") + '">' +
      tab("stats", "#/admin", "person", "adminViewStats") + tab("show", "#/admin?view=show", "hex", "adminViewShow") + tab("signs", "#/signs", "print", "adminViewSigns") +
      '<a href="cms/" target="_blank" rel="noopener">' + icon("book") + "<span>" + ui("adminViewEdit") + "</span></a></nav>"; // the content editor (/cms/), signs in with GitHub
  }
  function settingsUrl() { // on a computer (localhost) there is no API: use the live site (content.json farm.siteUrl)
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return local && App.C.farm.siteUrl ? App.C.farm.siteUrl.replace(/\/$/, "") + "/api/settings" : "api/settings";
  }
  function fmt(s, vars) {
    return String(s).replace(/\{(\w+)\}/g, function (_, k) { return vars && k in vars ? vars[k] : "{" + k + "}"; });
  }
  function ui(key, vars) { var v = App.C.ui[key]; return esc(fmt(v ? t(v) : key, vars)); }
  function icon(name, cls) {
    if (!name || !document.getElementById("i-" + name)) name = "dot";
    return '<svg class="ic' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + esc(name) + '"/></svg>';
  }
  function seen() { try { return JSON.parse(store("get", App.KEY.SEEN) || "[]"); } catch (e) { return []; } }
  function markSeen(id) { var s = seen(); if (s.indexOf(id) === -1) { s.push(id); store("set", App.KEY.SEEN, JSON.stringify(s)); } }
  function bee(id) { return App.BEES.find(function (b) { return b.id === id; }); }
  function setActions(html) { actionbar.innerHTML = html || ""; actionbar.hidden = !html; document.body.classList.toggle("has-actions", !!html); }

  /* ---------- anonymous daily counts for the owner (#/admin) ----------
   * Each event is sent at most once per phone per day. No IDs, cookies or personal data.
   * While offline, events wait in localStorage and are sent when signal returns. */
  function farmDate() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); } // Bintan time (UTC+7)
  function track(type, extra) {
    var key = "gudem.sent." + farmDate() + "." + type + (extra && extra.bee ? "." + extra.bee : "");
    if (store("get", key)) return;
    store("set", key, "1");
    var q; try { q = JSON.parse(store("get", App.KEY.QUEUE) || "[]"); } catch (e) { q = []; }
    var ev = { type: type, lang: App.lang, day: farmDate() };
    if (extra && extra.bee) ev.bee = extra.bee;
    if (extra && extra.value) ev.value = extra.value; // "rate" / "from": one answer per phone per day (the first one)
    q.push(ev);
    store("set", App.KEY.QUEUE, JSON.stringify(q.slice(-50)));
    flushStats();
  }
  function flushStats() {
    if (navigator.onLine === false || !window.fetch) return;
    var q; try { q = JSON.parse(store("get", App.KEY.QUEUE) || "[]"); } catch (e) { q = []; }
    if (!q.length) return;
    store("set", App.KEY.QUEUE, "[]");
    q.forEach(function (ev) {
      if (ev.day !== farmDate()) return; // counts belong to the day they happened; drop stale ones
      fetch("api/hit", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev) })
        .then(function (r) {
          // Network/server trouble: put it back for later. 4xx/404 (e.g. local preview without the API): drop.
          if (r.status >= 500 && r.status !== 503) requeue(ev);
        })
        .catch(function () { requeue(ev); });
    });
  }
  function requeue(ev) {
    var q; try { q = JSON.parse(store("get", App.KEY.QUEUE) || "[]"); } catch (e) { q = []; }
    q.push(ev); store("set", App.KEY.QUEUE, JSON.stringify(q.slice(-50)));
  }

  /* ---------- read aloud (for visitors who prefer listening) ---------- */
  var speechId = 0, audioEl = null;
  function canSpeak() { return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window; }
  function pickVoice() {
    var pre = (App.lang || "en").toLowerCase();
    var vs = speechSynthesis.getVoices() || [];
    return vs.find(function (v) { return v.lang.toLowerCase().replace("_", "-").indexOf(pre + "-") === 0; }) ||
           vs.find(function (v) { return v.lang.toLowerCase().indexOf(pre) === 0; }) || null;
  }
  function setListenState(on) {
    var b = document.getElementById("listen");
    if (!b) return;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    if (b.classList.contains("icon-only")) { b.innerHTML = icon(on ? "stop" : "volume"); return; }
    b.innerHTML = icon(on ? "stop" : "volume") + "<span>" + (on ? ui("stopListening") : (b.dataset.label || ui("listen"))) + "</span>";
  }
  function stopSpeech() {
    speechId++;
    if (canSpeak()) speechSynthesis.cancel();
    if (audioEl) { audioEl.pause(); audioEl = null; }
    document.querySelectorAll(".speaking").forEach(function (e) { e.classList.remove("speaking"); });
    setListenState(false);
  }
  function speakTTS(items, id) {
    if (!canSpeak()) return stopSpeech();
    var voice = pickVoice();
    items.forEach(function (it, i) {
      var u = new SpeechSynthesisUtterance(it.text);
      u.lang = App.LANG_TAG[App.lang] || "en-US";
      if (voice) u.voice = voice;
      u.rate = 0.9;
      u.onstart = function () {
        if (id !== speechId) return;
        document.querySelectorAll(".speaking").forEach(function (e) { e.classList.remove("speaking"); });
        if (it.el) { it.el.classList.add("speaking"); it.el.scrollIntoView({ block: "center", behavior: "smooth" }); }
      };
      if (i === items.length - 1) u.onend = function () { if (id === speechId) stopSpeech(); };
      speechSynthesis.speak(u);
    });
  }
  // items: [{text, el?}]. audioSrc: optional recorded file (preferred when the farm provides one).
  function toggleSpeak(items, audioSrc) {
    var btn = document.getElementById("listen");
    if (btn && btn.getAttribute("aria-pressed") === "true") return stopSpeech();
    stopSpeech();
    var id = speechId;
    setListenState(true);
    if (audioSrc) {
      audioEl = new Audio(audioSrc);
      audioEl.onended = function () { if (id === speechId) stopSpeech(); };
      audioEl.play().catch(function () { audioEl = null; speakTTS(items, id); });
    } else speakTTS(items, id);
  }
  // Play one recorded voice (bee stories). Returns the play() promise: it rejects when the phone blocks sound
  // because the visitor has not tapped anything yet. stopSpeech() (page change, Stop) also stops it.
  function playVoice(src, onEnd) {
    stopSpeech();
    var id = speechId, a = new Audio(src);
    audioEl = a;
    a.onended = function () { if (id === speechId) { audioEl = null; if (onEnd) onEnd(); } };
    var p = a.play();
    return p && p.then ? p : Promise.resolve();
  }
  // label (optional, already escaped): e.g. ui("listenMeldi") for a recorded voice instead of "Listen".
  function listenButton(audioSrc, label) {
    if (!canSpeak() && !audioSrc) return "";
    return '<div class="listen-wrap"><button type="button" class="btn listen" id="listen" aria-pressed="false"' +
      (label ? ' data-label="' + label + '"' : "") + ">" + icon("volume") + "<span>" + (label || ui("listen")) + "</span></button></div>";
  }

  /* ---------- bee illustration (drawn from content.json "look") ---------- */
  function beeArt(look, label) {
    look = look || {};
    var k = 0.6 + (Number(look.sizeMm) || 6) / 30; // bigger bees draw bigger
    var wing = look.wings || "#C9D3D8";
    return '<svg class="bee-art" viewBox="-90 -75 180 150"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + '>' +
      '<g transform="scale(' + k.toFixed(2) + ')">' +
      '<g class="wing wl"><ellipse cx="-36" cy="-20" rx="34" ry="17" fill="' + esc(wing) + '" opacity=".85" transform="rotate(-28 -36 -20)"/>' + (look.wingTips ? '<ellipse cx="-58" cy="-30" rx="14" ry="9" fill="#F7F5F0" transform="rotate(-28 -58 -30)"/>' : "") + "</g>" +
      '<g class="wing wr"><ellipse cx="36" cy="-20" rx="34" ry="17" fill="' + esc(wing) + '" opacity=".85" transform="rotate(28 36 -20)"/>' + (look.wingTips ? '<ellipse cx="58" cy="-30" rx="14" ry="9" fill="#F7F5F0" transform="rotate(28 58 -30)"/>' : "") + "</g>" +
      '<ellipse cx="0" cy="28" rx="20" ry="28" fill="' + esc(look.body || "#2A2420") + '"/>' +
      '<path d="M-18 20h36M-16 34h32" stroke="#fff" stroke-opacity=".22" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="0" cy="-8" r="16" fill="' + esc(look.thorax || look.body || "#2A2420") + '"/>' +
      '<circle cx="0" cy="-30" r="11" fill="' + esc(look.body || "#2A2420") + '"/>' +
      '<path d="M-5 -39q-6 -14 -14 -16M5 -39q6 -14 14 -16" stroke="' + esc(look.body || "#2A2420") + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      "</g></svg>";
  }
  // A picture or an animation: .gif/.jpg/.png as <img>, .mp4/.webm as a silent looping video (plays like a GIF).
  // With a poster, the video is not downloaded until main.js starts it (~1 s after the page shows), so the
  // first screen stays small on busy farm Wi-Fi; the poster picture shows meanwhile.
  function media(src, alt, poster) {
    if (!src) return "";
    if (/\.(mp4|webm)$/i.test(src)) {
      return '<video src="' + esc(src) + '"' + (poster ? ' poster="' + esc(poster) + '" preload="none" data-later' : " autoplay") +
        ' muted loop playsinline aria-label="' + esc(alt) + '"></video>';
    }
    return '<img src="' + esc(src) + '" alt="' + esc(alt) + '">';
  }
  // The bee's character art (its GIF from content.json); the simple drawing only if there is no GIF yet.
  // Bee names are Latin: phone translators turn "Terminata" into "Termination". Mark them "do not translate".
  function nm(s) { return '<span translate="no" class="notranslate">' + esc(s) + "</span>"; }
  // Escape a text and mark every bee name / scientific name in it as "do not translate".
  function withNames(s) {
    var out = esc(s);
    (App.BEES || []).forEach(function (b) {
      [b.scientific, t(b.short || b.name), b.short].filter(Boolean).forEach(function (n) {
        out = out.split(esc(n)).join('<span translate="no" class="notranslate">' + esc(n) + "</span>");
      });
    });
    return out;
  }
  function beePic(b) { return b.gif ? '<img class="bee-pic" src="' + esc(b.gif) + '" alt="' + esc(t(b.name)) + '">' : beeArt(b.look, t(b.name)); }
  function jarSvg(color, label) {
    return '<svg viewBox="0 0 64 84" width="60" height="78" role="img" aria-label="' + esc(label) + '">' +
      '<rect x="16" y="2" width="32" height="11" rx="3" fill="#24190E"/>' +
      '<path d="M12 17h40c3 0 6 3 6 6v51c0 4-3 8-8 8H14c-5 0-8-4-8-8V23c0-3 3-6 6-6Z" fill="' + esc(color || "#C98A1B") + '"/>' +
      '<rect x="14" y="40" width="36" height="20" rx="3" fill="#FAF7F0"/>' +
      '<path d="M22 47h20M26 53h12" stroke="#24190E" stroke-width="2.5" stroke-linecap="round"/></svg>';
  }


  /* ---------- Honey Passport: 9 QR codes ----------
   * Start sign  → #/start?from=qr   (check-in, farm intro)
   * Hive 1–7    → #/bee/<id>?from=qr (the bee tells its story; a stamp is added)
   * Finish sign → #/end?from=qr     (wrap-up; badge card when all 7 stamps are collected) */
  // A story page's photo: {"src": "bee"} (or the older "bee") = the bee's main photo; otherwise its own photo object.
  function pagePhoto(b, pg) {
    var p = pg && pg.photo;
    if (p === "bee" || (p && p.src === "bee")) return b.photo || null;
    return p && p.src ? p : null;
  }
  function beesBySign() { return App.BEES.slice().sort(function (a, b) { return Number(a.sign) - Number(b.sign); }); }
  function stampCount() { var s = seen(); return App.BEES.filter(function (b) { return s.indexOf(b.id) !== -1; }).length; }
  function complete() { return App.BEES.length > 0 && stampCount() >= App.BEES.length; }
  function badgeDate() {
    var d = store("get", App.KEY.BADGE);
    if (!d && complete()) { d = farmDate(); store("set", App.KEY.BADGE, d); }
    return d;
  }
  function niceDate(iso) {
    try { return new Date(iso + "T12:00:00").toLocaleDateString(App.LANG_TAG[App.lang] || "en-US", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return iso; }
  }
  function cleanQr(query, hash) { if (query && query.from === "qr") { history.replaceState(null, "", hash); return true; } return false; }
  // Passport stamp: the whole bee on a hexagon. Not found yet = faded grey bee with its hive number.
  function stamp(b, on, extra) {
    var small = extra === "sm" || extra === "mini";
    return '<span class="stamp' + (on ? " on" : "") + (extra ? " " + extra : "") + '">' +
      (small && !on ? "" : beePic(b)) +
      (on ? "" : '<b class="hive-no">' + esc(b.sign) + "</b>") + "</span>";
  }
  // Colourful illustrations in assets/illus/<name>.svg replace the line icon of the same name in these lists.
  // To add one: draw assets/illus/<name>.svg, add the name here and to APP_SHELL in sw.js.
  var ILLUS = ["alert", "bag", "bee", "drop", "eye", "flower", "gazebo", "gift", "globe", "hand", "help", "hex", "jar", "map", "no-entry", "no-touch", "person", "qr", "rain", "toilet", "tree", "walk", "wifi-off"];
  function art(name) {
    return ILLUS.indexOf(name) !== -1 ? '<img class="illus" src="assets/illus/' + esc(name) + '.svg" alt="">' : '<span class="bubble">' + icon(name) + "</span>";
  }
  function rows(list) {
    return '<div class="panel">' + list.map(function (x, i) {
      return '<div class="row" data-say="' + i + '">' + art(x.icon) + "<span>" + esc(t(x.text)) + "</span></div>";
    }).join("") + "</div>";
  }
  // How the bee behaves towards people (content.json bees[].temper): gentle / careful / danger.
  function temperChip(b) {
    var k = b.temper || "gentle";
    return '<span class="temper temper-' + esc(k) + '">' + icon(k === "gentle" ? "smile" : "alert") + "<span>" + ui("temper_" + k) + "</span></span>";
  }
  // "Wear a bee suit" card with the farm's illustration.
  // "Made by students of NUS and PBC" (content.json "credits"): the official logos when their files are given, else the names.
  function credits() {
    var c = App.C.credits;
    if (!c) return "";
    var h = c.host;
    // Students' schools first, then "together with" the farm.
    return '<section class="section credits"><p class="credits-title">' + esc(t(c.title)) + '</p><div class="credits-card"><div class="credits-orgs">' +
      c.orgs.map(function (o) {
        // With its official logo the logo says it all (name as alt text); without one, the name.
        return '<div class="credit-org">' + (o.logo ? '<img src="' + esc(o.logo) + '" alt="' + esc(o.name) + '" loading="lazy">' : "<span>" + esc(o.name) + "</span>") + "</div>";
      }).join("") + "</div>" +
      (c.with ? '<p class="credits-with">' + esc(t(c.with)) + "</p>" : "") +
      (h ? '<div class="credits-host"><img src="' + esc(h.logo) + '" alt="" width="56" height="56"><strong>' + esc(h.name) + "</strong></div>" : "") +
      "</div></section>";
  }
  function suitCard() {
    return '<div class="suit-card"><img src="assets/bee-suit.svg" alt="" loading="lazy"><div><strong>' + ui("suitTitle") + "</strong><p>" + ui("suitTip") + "</p></div></div>";
  }
  // The farm's guide (Mr Meldi) welcoming visitors: the first screen (language) and the Start page, where check-in is counted.
  function guideHero() {
    var g = App.C.farm.guide;
    return g && g.video ? '<div class="guide-hero">' + media(g.video, g.name, g.poster) + "</div>" : "";
  }
  // The Honey Expert badge. href: makes the whole card a big button (used on the passport to open the badge page).
  function badgeCard(date, href) {
    var tag = href ? "a" : "div";
    return "<" + tag + ' class="badge-card' + (href ? " tap" : "") + '"' + (href ? ' href="' + esc(href) + '"' : "") + ">" +
      '<div class="badge-hex">' + icon("check") + "</div>" +
      "<h2>" + ui("badgeTitle") + "</h2><p>" + ui("badgeText") + "</p>" +
      '<div class="mini-stamps">' + beesBySign().map(function (b) { return stamp(b, true, "mini"); }).join("") + "</div>" +
      '<p class="muted small">' + ui("badgeEarned", { date: niceDate(date) }) + " · " + esc(t(App.C.farm.name)) + "</p>" +
      (href ? '<span class="btn badge-open">' + icon("gift") + ui("openBadge") + icon("arrow-right") + "</span>" : "") + "</" + tag + ">";
  }

  function loadScript(src, cb) {
    if (window.qrcode) return cb();
    var s = document.createElement("script"); s.src = src; s.onload = cb; document.head.appendChild(s);
  }

  // Go to another page, e.g. App.go("#/passport"). App.render is set in main.js.
  function go(hash) { if (location.hash === hash) App.render(); else location.hash = hash; }

  // Make every tool above available as App.<name>.
  // Staff pages (#/admin, #/signs) open only with the staff PIN. Only its SHA-256 fingerprint is kept here;
  // the stats server checks the same PIN again (api/stats.js). Remembered in this browser tab until "Lock".
  var STAFF_PIN_HASH = "6d036232c409dd5d717c895d8d695d9e1750d9062a13788bb2dda8dad603a5c5";
  function sha256(text) {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return Promise.reject();
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  }
  function staffGate(title, open) {
    var saved = null;
    try { saved = sessionStorage.getItem("gudem.staffPin"); } catch (e) {}
    function form(msg) {
      App.app.innerHTML = "<h1>" + title + "</h1>" + (msg ? '<p class="lead" style="color:#A0361C">' + msg + "</p>" : "") +
        '<form class="section stack" id="pin-form"><label for="pin" class="muted">' + ui("staffPin") + "</label>" +
        '<input id="pin" class="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="12" required>' +
        '<button class="btn" type="submit">' + icon("arrow-right") + ui("staffEnter") + "</button></form>";
      var input = document.getElementById("pin"); input.focus();
      document.getElementById("pin-form").addEventListener("submit", function (e) { e.preventDefault(); check(input.value, true); });
    }
    function check(pin, typed) {
      sha256(pin).then(function (h) {
        if (h !== STAFF_PIN_HASH) { try { sessionStorage.removeItem("gudem.staffPin"); } catch (e) {} return form(typed ? ui("staffWrongPin") : ""); }
        try { sessionStorage.setItem("gudem.staffPin", pin); } catch (e) {}
        open(pin);
      }, function () { form(ui("staffWrongPin")); });
    }
    if (saved) check(saved, false); else form("");
  }
  function staffLock() { try { sessionStorage.removeItem("gudem.staffPin"); } catch (e) {} window.dispatchEvent(new HashChangeEvent("hashchange")); }

  Object.assign(App, {
    staffGate: staffGate, staffLock: staffLock,
    store: store,
    esc: esc,
    t: t,
    fmt: fmt,
    ui: ui,
    icon: icon,
    seen: seen,
    markSeen: markSeen,
    bee: bee,
    setActions: setActions,
    applySettings: applySettings, settingsUrl: settingsUrl, counts: counts, staffTabs: staffTabs,
    farmDate: farmDate,
    track: track,
    flushStats: flushStats,
    canSpeak: canSpeak,
    stopSpeech: stopSpeech,
    toggleSpeak: toggleSpeak, playVoice: playVoice,
    listenButton: listenButton,
    beeArt: beeArt,
    media: media,
    beePic: beePic,
    jarSvg: jarSvg,
    beesBySign: beesBySign, pagePhoto: pagePhoto,
    stampCount: stampCount,
    complete: complete,
    badgeDate: badgeDate,
    niceDate: niceDate,
    cleanQr: cleanQr,
    stamp: stamp,
    art: art,
    rows: rows,
    temperChip: temperChip,
    suitCard: suitCard, credits: credits, nm: nm, withNames: withNames,
    guideHero: guideHero,
    badgeCard: badgeCard,
    loadScript: loadScript,
    go: go
  });
  App.lang = store("get", App.KEY.LANG) || null;
})();
