/* Gudem Bee Farm Visitor Guide — no build step, no dependencies.
 * All visitor-facing text comes from content.json. Icons come from the <symbol> set in index.html. */
(function () {
  "use strict";

  var KEY_LANG = "gudem.lang";
  var KEY_STOP = "gudem.stop";   // 1-based position of the current stop
  var KEY_SEEN = "gudem.seen";   // bee ids whose hive sign was opened
  var KEY_AFTER_LANG = "gudem.afterLang";
  var KEY_CHECKIN = "gudem.checkin"; // day the visitor scanned the Start sign
  var KEY_BADGE = "gudem.badge";     // day all 7 stamps were collected
  var MEDIA_CACHE = "gudem-media";
  var LANG_TAG = { en: "en-US", id: "id-ID", zh: "zh-CN" };

  var C = null, STOPS = [], BEES = [];
  var lang = store("get", KEY_LANG) || null;
  var app = document.getElementById("app");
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
    return v[lang] || v.en || "";
  }
  function fmt(s, vars) {
    return String(s).replace(/\{(\w+)\}/g, function (_, k) { return vars && k in vars ? vars[k] : "{" + k + "}"; });
  }
  function ui(key, vars) { var v = C.ui[key]; return esc(fmt(v ? t(v) : key, vars)); }
  function icon(name, cls) {
    if (!name || !document.getElementById("i-" + name)) name = "dot";
    return '<svg class="ic' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + esc(name) + '"/></svg>';
  }
  function totalMinutes() { return STOPS.reduce(function (s, x) { return s + (Number(x.durationMin) || 0); }, 0); }
  function progressPos() { var n = parseInt(store("get", KEY_STOP), 10); return n >= 1 && n <= STOPS.length ? n : 0; }
  function seen() { try { return JSON.parse(store("get", KEY_SEEN) || "[]"); } catch (e) { return []; } }
  function markSeen(id) { var s = seen(); if (s.indexOf(id) === -1) { s.push(id); store("set", KEY_SEEN, JSON.stringify(s)); } }
  function bee(id) { return BEES.find(function (b) { return b.id === id; }); }
  function setActions(html) { actionbar.innerHTML = html || ""; actionbar.hidden = !html; document.body.classList.toggle("has-actions", !!html); }

  /* ---------- anonymous daily counts for the owner (#/admin) ----------
   * Each event is sent at most once per phone per day. No IDs, cookies or personal data.
   * While offline, events wait in localStorage and are sent when signal returns. */
  var KEY_QUEUE = "gudem.statsQueue";
  function farmDate() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); } // Bintan time (UTC+7)
  function track(type, extra) {
    var key = "gudem.sent." + farmDate() + "." + type + (extra && extra.bee ? "." + extra.bee : "");
    if (store("get", key)) return;
    store("set", key, "1");
    var q; try { q = JSON.parse(store("get", KEY_QUEUE) || "[]"); } catch (e) { q = []; }
    var ev = { type: type, lang: lang, day: farmDate() };
    if (extra && extra.bee) ev.bee = extra.bee;
    q.push(ev);
    store("set", KEY_QUEUE, JSON.stringify(q.slice(-50)));
    flushStats();
  }
  function flushStats() {
    if (navigator.onLine === false || !window.fetch) return;
    var q; try { q = JSON.parse(store("get", KEY_QUEUE) || "[]"); } catch (e) { q = []; }
    if (!q.length) return;
    store("set", KEY_QUEUE, "[]");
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
    var q; try { q = JSON.parse(store("get", KEY_QUEUE) || "[]"); } catch (e) { q = []; }
    q.push(ev); store("set", KEY_QUEUE, JSON.stringify(q.slice(-50)));
  }

  /* ---------- read aloud (for visitors who prefer listening) ---------- */
  var speechId = 0, audioEl = null;
  function canSpeak() { return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window; }
  function pickVoice() {
    var pre = (lang || "en").toLowerCase();
    var vs = speechSynthesis.getVoices() || [];
    return vs.find(function (v) { return v.lang.toLowerCase().replace("_", "-").indexOf(pre + "-") === 0; }) ||
           vs.find(function (v) { return v.lang.toLowerCase().indexOf(pre) === 0; }) || null;
  }
  function setListenState(on) {
    var b = document.getElementById("listen");
    if (!b) return;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.innerHTML = icon(on ? "stop" : "volume") + "<span>" + (on ? ui("stopListening") : ui("listen")) + "</span>";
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
      u.lang = LANG_TAG[lang] || "en-US";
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
  function listenButton(audioSrc) {
    if (!canSpeak() && !audioSrc) return "";
    return '<div class="listen-wrap"><button type="button" class="btn listen" id="listen" aria-pressed="false">' +
      icon("volume") + "<span>" + ui("listen") + "</span></button></div>";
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
  function jarSvg(color, label) {
    return '<svg viewBox="0 0 64 84" width="60" height="78" role="img" aria-label="' + esc(label) + '">' +
      '<rect x="16" y="2" width="32" height="11" rx="3" fill="#24190E"/>' +
      '<path d="M12 17h40c3 0 6 3 6 6v51c0 4-3 8-8 8H14c-5 0-8-4-8-8V23c0-3 3-6 6-6Z" fill="' + esc(color || "#C98A1B") + '"/>' +
      '<rect x="14" y="40" width="36" height="20" rx="3" fill="#FAF7F0"/>' +
      '<path d="M22 47h20M26 53h12" stroke="#24190E" stroke-width="2.5" stroke-linecap="round"/></svg>';
  }

  /* ---------- chrome ---------- */
  function updateChrome(route) {
    var bare = route === "language" || route === "signs";
    document.getElementById("topbar").hidden = route === "language";
    document.body.classList.toggle("bare", bare);
    closeLangMenu();
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : (lang || "en");
    document.getElementById("brand-name").textContent = t(C.farm.name);
    document.getElementById("lang-label").textContent = (lang || "en").toUpperCase();
    document.getElementById("lang-btn").setAttribute("aria-label", t(C.ui.language));
    document.getElementById("pp-chip").textContent = stampCount() + "/" + BEES.length;
    document.querySelectorAll("[data-ui-label]").forEach(function (el) { el.setAttribute("aria-label", t(C.ui[el.dataset.uiLabel])); });
    document.querySelectorAll("[data-ui]").forEach(function (el) { el.textContent = t(C.ui[el.dataset.ui]); });
    var navKey = route;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === navKey) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    updateOffline();
  }
  // Language switch in place (one tap, any page): a small menu under the globe button.
  function closeLangMenu() { var m = document.getElementById("lang-menu"); if (m) m.hidden = true; document.getElementById("lang-btn").setAttribute("aria-expanded", "false"); }
  function setupLangMenu() {
    var btn = document.getElementById("lang-btn"), menu = document.getElementById("lang-menu");
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!menu.hidden) return closeLangMenu();
      menu.innerHTML = C.languages.map(function (l) {
        return '<button type="button" data-lang="' + esc(l.code) + '" aria-pressed="' + (l.code === lang) + '">' + esc(l.label) + "</button>";
      }).join("");
      menu.hidden = false; btn.setAttribute("aria-expanded", "true");
    });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lang]"); if (!b) return;
      lang = b.dataset.lang; store("set", KEY_LANG, lang); closeLangMenu(); render();
    });
    document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) closeLangMenu(); });
  }
  function updateOffline() {
    var bar = document.getElementById("offline-bar");
    var off = navigator.onLine === false && !!C;
    bar.hidden = !off;
    if (off) bar.innerHTML = icon("wifi-off") + "<span>" + ui("offline") + "</span>";
  }

  /* ---------- views ---------- */
  function viewLanguage() {
    var btns = C.languages.map(function (l) {
      return '<button type="button" data-lang="' + esc(l.code) + '" aria-pressed="' + (l.code === lang) + '">' + esc(l.label) + "</button>";
    }).join("");
    var title = C.languages.map(function (l) { return esc(C.ui.chooseLanguage[l.code] || C.ui.chooseLanguage.en); }).join(" · ");
    app.innerHTML =
      '<section class="lang-screen">' +
      '<img class="logo" src="assets/icon.svg" alt="">' +
      "<h1>" + esc(C.farm.name.en) + "</h1>" +
      '<p class="sub">' + title + "</p>" +
      '<div class="lang-list">' + btns + "</div></section>";
    app.querySelectorAll("[data-lang]").forEach(function (b) {
      b.addEventListener("click", function () {
        lang = b.dataset.lang;
        store("set", KEY_LANG, lang);
        var after = store("get", KEY_AFTER_LANG);
        store("del", KEY_AFTER_LANG);
        go(after || (store("get", KEY_CHECKIN) ? "#/passport" : "#/start"));
      });
    });
  }

  // The hive walk: the 7 hives in the farm's recommended order (stop.beeRoute in content.json).
  function walkStopPos() { return STOPS.findIndex(function (s) { return s.showBees; }) + 1; }
  function beeRoute() {
    var st = STOPS[walkStopPos() - 1], order = (st && st.beeRoute) || [];
    var list = order.map(bee).filter(Boolean);
    BEES.forEach(function (b) { if (list.indexOf(b) === -1) list.push(b); });
    return list;
  }
  function hiveWalkList() {
    var s = seen();
    return '<div class="panel">' + beeRoute().map(function (b) {
      var done = s.indexOf(b.id) !== -1;
      return '<a class="row walk-row' + (done ? " seen" : "") + '" href="#/bee/' + esc(b.id) + '" style="text-decoration:none">' +
        '<span class="sign-letter">' + esc(b.sign) + "</span><span>" + esc(t(b.name)) + "</span>" +
        (done ? '<span class="end state ok">' + icon("check") + ui("visited") + "</span>"
              : '<span class="end state">' + icon("qr") + ui("scanSign") + "</span>") + "</a>";
    }).join("") + "</div>";
  }

  function viewStop(pos) {
    if (!(pos >= 1 && pos <= STOPS.length)) return go("#/passport");
    var s = STOPS[pos - 1], total = STOPS.length;
    store("set", KEY_STOP, String(pos));

    var dots = STOPS.map(function (x, i) {
      var n = i + 1;
      return '<a class="' + (n === pos ? "current" : n < pos ? "done" : "") + '" href="#/stop/' + n + '" aria-label="' + ui("stopOf", { n: n, total: total }) + '"></a>';
    }).join("");
    var steps = (s.steps || []).map(function (st, i) {
      return '<div class="row" data-step="' + i + '"><span class="bubble">' + icon(st.icon) + "</span><span>" + esc(t(st.text)) + "</span></div>";
    }).join("");
    var safety = s.safety && s.safety.length
      ? '<section class="section"><h2>' + icon("alert") + ui("safety") + '</h2><div class="panel">' +
        s.safety.map(function (x) { return '<div class="row"><span class="bubble dark">' + icon(x.icon) + "</span><span>" + esc(t(x.text)) + "</span></div>"; }).join("") +
        "</div></section>"
      : "";
    var more = "";
    if (s.story && t(s.story)) more += '<details class="more"><summary><span class="bubble">' + icon("bulb") + "</span>" + ui("didYouKnow") + icon("chevron", "chev") + '</summary><div class="body"><p>' + esc(t(s.story)) + "</p></div></details>";
    if (s.rainNote && t(s.rainNote)) more += '<details class="more"><summary><span class="bubble rain">' + icon("rain") + "</span>" + ui("ifRaining") + icon("chevron", "chev") + '</summary><div class="body"><p>' + esc(t(s.rainNote)) + "</p></div></details>";
    var who = s.needsStaff
      ? '<div class="who"><span class="bubble dark">' + icon("person") + "</span><div><strong>" + ui("staffBadgeTitle") + "</strong><small>" + ui("staffBadgeText") + "</small></div></div>"
      : '<div class="who"><span class="bubble green">' + icon("phone") + "</span><div><strong>" + ui("selfGuided") + "</strong></div></div>";
    var route = s.showBees ? beeRoute() : [];
    var visited = route.filter(function (b) { return seen().indexOf(b.id) !== -1; }).length;
    var firstOpen = route.find(function (b) { return seen().indexOf(b.id) === -1; }) || route[0];
    var bees = route.length
      ? '<section class="section"><h2>' + icon("route") + ui("hiveWalk") + " · " + ui("found", { n: visited, total: route.length }) + "</h2>" + hiveWalkList() +
        (pos < total ? '<a class="text-link" href="#/stop/' + (pos + 1) + '">' + ui("skipHiveWalk") + icon("arrow-right") + "</a>" : "") + "</section>"
      : "";

    app.innerHTML =
      '<div class="progress"><nav class="dots" aria-label="Stops">' + dots + '</nav><span class="progress-num" aria-label="' + ui("stopOf", { n: pos, total: total }) + '">' + pos + "/" + total + "</span></div>" +
      '<div class="hero-pic">' + (s.image ? '<img src="' + esc(s.image) + '" alt="' + esc(t(s.title)) + '">' : icon(s.icon, "xl")) + "</div>" +
      '<div class="title-row"><h1>' + esc(t(s.title)) + '</h1><span class="time">' + icon("clock") + ui("minutes", { min: s.durationMin }) + "</span></div>" +
      listenButton(t(s.audio)) + who +
      '<section class="section"><h2>' + ui("whatToDo") + '</h2><div class="panel steps">' + steps + "</div>" +
      '<a class="text-link" href="#/map?stop=' + pos + '">' + icon("map") + ui("showOnMap") + "</a></section>" +
      bees + safety + (more ? '<section class="section">' + more + "</section>" : "") +
      (pos < total ? '<p class="muted center" style="margin-top:24px">' + ui("upNext", { name: t(STOPS[pos].title) }) + "</p>" : "");

    setActions(
      '<a class="btn quiet icon-only" href="' + (pos > 1 ? "#/stop/" + (pos - 1) : "#/map") + '" aria-label="' + ui("back") + '">' + icon("arrow-left") + "</a>" +
      (route.length
        ? '<a class="btn" href="#/bee/' + esc(firstOpen.id) + '">' + ui(visited ? "continueHiveWalk" : "startHiveWalk") + icon("arrow-right") + "</a>"
        : pos === total
          ? '<a class="btn" href="#/end">' + ui("finishVisit") + icon("check") + "</a>"
          : '<a class="btn" href="#/stop/' + (pos + 1) + '">' + ui("nextStop") + icon("arrow-right") + "</a>"));

    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(s.title) }];
      app.querySelectorAll("[data-step]").forEach(function (el, i) { items.push({ text: t(s.steps[i].text), el: el }); });
      (s.safety || []).forEach(function (x) { items.push({ text: t(x.text) }); });
      toggleSpeak(items, t(s.audio));
    });
  }

  /* ---------- Honey Passport: 9 QR codes ----------
   * Start sign  → #/start?from=qr   (check-in, farm intro)
   * Hive 1–7    → #/bee/<id>?from=qr (the bee tells its story; a stamp is added)
   * Finish sign → #/end?from=qr     (wrap-up; badge card when all 7 stamps are collected) */
  function beesBySign() { return BEES.slice().sort(function (a, b) { return Number(a.sign) - Number(b.sign); }); }
  function stampCount() { var s = seen(); return BEES.filter(function (b) { return s.indexOf(b.id) !== -1; }).length; }
  function complete() { return BEES.length > 0 && stampCount() >= BEES.length; }
  function badgeDate() {
    var d = store("get", KEY_BADGE);
    if (!d && complete()) { d = farmDate(); store("set", KEY_BADGE, d); }
    return d;
  }
  function niceDate(iso) {
    try { return new Date(iso + "T12:00:00").toLocaleDateString(LANG_TAG[lang] || "en-US", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return iso; }
  }
  function cleanQr(query, hash) { if (query && query.from === "qr") { history.replaceState(null, "", hash); return true; } return false; }
  function stamp(b, on, extra) { // hexagon stamp: the bee drawing when collected, the hive number when not
    return '<span class="stamp' + (on ? " on" : "") + (extra ? " " + extra : "") + '">' +
      (on ? beeArt(b.look, t(b.name)) : '<b>' + esc(b.sign) + "</b>") + "</span>";
  }
  function rows(list) {
    return '<div class="panel">' + list.map(function (x, i) {
      return '<div class="row" data-say="' + i + '"><span class="bubble">' + icon(x.icon) + "</span><span>" + esc(t(x.text)) + "</span></div>";
    }).join("") + "</div>";
  }
  function badgeCard(date) {
    return '<div class="badge-card">' +
      '<div class="badge-hex">' + icon("check") + "</div>" +
      "<h2>" + ui("badgeTitle") + "</h2><p>" + ui("badgeText") + "</p>" +
      '<div class="mini-stamps">' + beesBySign().map(function (b) { return stamp(b, true, "mini"); }).join("") + "</div>" +
      '<p class="muted small">' + ui("badgeEarned", { date: niceDate(date) }) + " · " + esc(t(C.farm.name)) + "</p></div>";
  }

  function viewStart(query) {
    cleanQr(query, "#/start");
    store("set", KEY_CHECKIN, farmDate());
    track("checkin");
    var host = bee("itama") || BEES[0];
    app.innerHTML =
      '<div class="start-hero">' +
      (host ? '<div class="bee-avatar">' + beeArt(host.look, "") + "</div>" : "") +
      "<h1>" + ui("startTitle") + '</h1><p class="lead" id="s-text">' + ui("startText") + "</p></div>" +
      listenButton() +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + rows(C.passport.tips) + "</section>";
    setActions('<a class="btn" href="#/passport">' + icon("hex") + ui("openPassport") + icon("arrow-right") + "</a>");
    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(C.ui.startTitle) }, { text: t(C.ui.startText), el: document.getElementById("s-text") }];
      app.querySelectorAll("[data-say]").forEach(function (el) { items.push({ text: el.textContent, el: el }); });
      toggleSpeak(items);
    });
  }

  function viewPassport() {
    var s = seen(), n = stampCount(), total = BEES.length;
    var cells = beesBySign().map(function (b, i) {
      var on = s.indexOf(b.id) !== -1;
      return '<a class="stamp-cell' + (on ? " on" : "") + '" href="#/bee/' + esc(b.id) + '" style="--d:' + (i * 60) + 'ms">' +
        stamp(b, on) + '<span class="nm">' + esc(t(b.short || b.name)) + '</span><span class="hv">' + ui("hiveN", { n: esc(b.sign) }) + "</span></a>";
    }).join("");
    var next = beeRoute().find(function (b) { return s.indexOf(b.id) === -1; });
    app.innerHTML =
      (complete() ? badgeCard(badgeDate()) : "") +
      '<div class="pp-head"><h1>' + ui("passportTitle") + '</h1><p class="muted">' + ui("passportSub") + "</p>" +
      '<div class="pp-progress" role="img" aria-label="' + ui("stampsOf", { n: n, total: total }) + '"><span class="bar"><i style="width:' + Math.round(n / total * 100) + '%"></i></span><strong>' + n + "/" + total + "</strong></div></div>" +
      '<div class="stamp-grid">' + cells + "</div>" +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + rows(C.passport.tips) + "</section>";
    setActions(next
      ? '<a class="btn" href="#/map?bee=' + esc(next.id) + '">' + icon("map") + ui("hiveN", { n: esc(next.sign) }) + " · " + ui("findOnMap") + "</a>"
      : '<a class="btn" href="#/end">' + icon("gift") + ui("endLabel") + icon("arrow-right") + "</a>");
  }

  function viewBee(id, query) {
    var b = bee(id);
    if (!b) return go("#/passport");
    var fresh = false;
    if (cleanQr(query, "#/bee/" + b.id)) { fresh = seen().indexOf(b.id) === -1; markSeen(b.id); }
    track("scan", { bee: b.id });
    var stamped = seen().indexOf(b.id) !== -1;
    if (complete()) badgeDate();

    var facts = (b.facts || []).map(function (f) {
      return '<div class="fact">' + icon(f.icon) + '<div class="v">' + esc(t(f.value)) + '</div><div class="l">' + esc(t(f.label)) + "</div></div>";
    }).join("");
    function meter(kind) {
      var v = Math.max(0, Math.min(5, Number((b.taste || {})[kind]) || 0)), cells = "";
      for (var i = 1; i <= 5; i++) cells += '<i class="' + (i <= v ? "on" : "") + '"></i>';
      return '<div class="taste-row"><span>' + ui(kind) + '</span><span class="meter ' + kind + '" role="img" aria-label="' + ui(kind) + " " + v + '/5">' + cells + "</span></div>";
    }
    var prod = b.product && C.products.find(function (p) { return p.id === b.product; });
    var name = t(b.short || b.name);
    // Each chapter: what the bee "says" (html) and what Listen reads (say).
    var chapters = [
      { key: "greet", title: fmt(t(C.ui.hiIm), { name: name }), say: t(b.greeting),
        html: '<p>' + esc(t(b.greeting)) + "</p>" +
          (stamped ? '<p class="visited-pill">' + icon("check") + ui("stampGot") + "</p>"
                   : '<p class="note">' + icon("qr") + "<span>" + ui("notStamped", { n: esc(b.sign) }) + "</span></p>") },
      { key: "look", title: t(C.ui.chLook), say: t(b.intro),
        html: (b.photo && b.photo.src
          ? '<figure class="bee-photo"><img src="' + esc(b.photo.src) + '" alt="' + esc(t(b.name)) + '">' +
            '<figcaption><a href="' + esc(b.photo.link || "#") + '" target="_blank" rel="noopener">' + ui("photoBy", { name: b.photo.credit }) + " · " + esc(b.photo.license) + "</a></figcaption></figure>"
          : '<p class="muted small">' + ui("drawingNote") + "</p>") +
          "<p>" + esc(t(b.intro)) + '</p><div class="fact-grid">' + facts + "</div>" },
      { key: "behave", title: t(C.ui.chBehave), say: (b.behaviour || []).map(function (x) { return t(x.text); }).join(" "),
        html: (b.behaviour || []).map(function (x) { return '<div class="row"><span class="bubble">' + icon(x.icon) + "</span><span>" + esc(t(x.text)) + "</span></div>"; }).join("") },
      { key: "honey", title: t(C.ui.chHoney), say: t(b.tasteNote),
        html: '<div class="taste">' + meter("sweet") + meter("sour") + meter("bitter") + "</div><p>" + esc(t(b.tasteNote)) + "</p>" +
          (prod ? '<a class="row prod" href="#/shop"><span class="product-img" style="width:40px;height:52px">' + jarSvg(prod.color, t(prod.name)) + "</span>" +
            '<span><strong style="display:block">' + esc(t(prod.name)) + '</strong><span class="muted">' + ui("buyThisHoney") + " · " + esc(prod.price) + "</span></span></a>" : "") },
      { key: "story", title: t(C.ui.chStory), say: t(b.history), html: "<p>" + esc(t(b.history)) + "</p>" },
      { key: "why", title: t(C.ui.chWhy), say: t(b.whyHere),
        html: "<p>" + esc(t(b.whyHere)) + '</p><a class="text-link" href="#/map?bee=' + esc(b.id) + '">' + icon("map") + ui("showOnMap") + "</a>" }
    ].filter(function (c) { return c.say; });

    var ch = 0;
    app.innerHTML =
      '<div class="bee-stage">' +
      '<p class="kicker" id="kicker"></p><p class="sci">' + esc(b.scientific) + "</p>" +
      '<div class="bee-avatar">' + beeArt(b.look, t(b.name)) + "</div></div>" +
      '<div class="speech" id="speech" aria-live="polite"></div>' +
      '<div class="ch-dots" id="ch-dots">' + chapters.map(function (c, i) { return '<button type="button" data-ch="' + i + '" aria-label="' + esc(c.title) + '"></button>'; }).join("") + "</div>" +
      listenButton(voiceOf(b, "greet"));

    function show(i, dir) {
      stopSpeech();
      ch = i;
      var c = chapters[i], sp = document.getElementById("speech");
      document.getElementById("kicker").textContent = fmt(t(C.ui.chapterOf), { n: b.sign, c: i + 1 });
      sp.innerHTML = "<h2>" + esc(c.title) + "</h2>" + c.html;
      sp.classList.remove("pop", "pop-l", "pop-r"); void sp.offsetWidth; sp.classList.add(dir < 0 ? "pop-l" : dir > 0 ? "pop-r" : "pop");
      app.querySelectorAll("[data-ch]").forEach(function (d, k) { d.classList.toggle("on", k === i); d.classList.toggle("done", k < i); });
      var last = i === chapters.length - 1;
      setActions(
        '<button type="button" class="btn quiet icon-only" id="ch-prev" aria-label="' + ui("back") + '">' + icon("arrow-left") + "</button>" +
        (last ? '<a class="btn" href="#/passport">' + icon("hex") + ui("myPassport") + "</a>"
              : '<button type="button" class="btn" id="ch-next">' + ui("nextChapter") + icon("arrow-right") + "</button>"));
      document.getElementById("ch-prev").addEventListener("click", function () { if (ch > 0) show(ch - 1, -1); else go("#/passport"); });
      var nx = document.getElementById("ch-next");
      if (nx) nx.addEventListener("click", function () { show(ch + 1, 1); window.scrollTo({ top: 0, behavior: "smooth" }); });
    }
    app.querySelectorAll("[data-ch]").forEach(function (d) { d.addEventListener("click", function () { var k = +d.dataset.ch; show(k, k - ch); }); });
    // Swipe left/right between chapters.
    var sx = null;
    var sp0 = document.getElementById("speech");
    sp0.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    sp0.addEventListener("touchend", function (e) {
      if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (dx < -60 && ch < chapters.length - 1) show(ch + 1, 1); else if (dx > 60 && ch > 0) show(ch - 1, -1);
    });
    show(0, 0);

    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var c = chapters[ch];
      toggleSpeak([{ text: c.title }, { text: c.say, el: document.getElementById("speech") }], voiceOf(b, c.key));
    });

    if (fresh) stampOverlay(b);
  }

  // Recorded voices (students voice each bee): content.json bees[].voice.<chapter> = "file" or {en,id,zh}.
  // Chapters: greet, look, behave, honey, story, why. No file → the phone reads the text aloud.
  function voiceOf(b, key) { return t((b.voice || {})[key]) || (key === "greet" ? t(b.audio) : ""); }

  function stampOverlay(b) {
    var n = stampCount(), total = BEES.length;
    var ov = document.createElement("div");
    ov.className = "stamp-overlay";
    ov.setAttribute("role", "dialog");
    ov.innerHTML = '<div class="stamp-drop">' + stamp(b, true, "big") + '<span class="ink" aria-hidden="true"></span></div>' +
      "<strong>" + ui("stampGot") + "</strong><span>" + ui("stampsOf", { n: n, total: total }) + "</span>" +
      (n >= total ? '<span class="all">' + ui("badgeText") + "</span>" : "") +
      '<small class="muted">' + ui("tapToContinue") + "</small>";
    document.body.appendChild(ov);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    function close() { if (!ov.parentNode) return; ov.classList.add("out"); setTimeout(function () { ov.remove(); }, 250); }
    ov.addEventListener("click", close);
    setTimeout(close, n >= total ? 4000 : 2600);
    window.addEventListener("hashchange", close, { once: true });
  }

  function viewEnd(query) {
    cleanQr(query, "#/end");
    track("finish");
    var n = stampCount(), total = BEES.length, s = seen(), done = complete();
    if (done) track("badge");
    var missing = beesBySign().filter(function (b) { return s.indexOf(b.id) === -1; });
    app.innerHTML =
      '<h1 class="center" style="margin-top:4px">' + ui("endTitle") + "</h1>" +
      (done
        ? badgeCard(badgeDate()) +
          '<div class="panel reward"><div class="row"><span class="bubble honey">' + icon("gift") + "</span><strong>" + ui("badgeReward") + "</strong></div></div>"
        : '<div class="end-count"><span class="stamp on big-count"><b>' + n + "/" + total + "</b></span><p class=\"lead\">" + ui("endFound", { n: n, total: total }) + "</p></div>" +
          '<section class="section"><h2>' + icon("hex") + ui("endMissing") + '</h2><div class="panel">' +
          missing.map(function (b) {
            return '<a class="row" href="#/map?bee=' + esc(b.id) + '" style="text-decoration:none">' + stamp(b, false, "sm") + "<span>" + esc(t(b.short || b.name)) + '</span><span class="end muted">' + icon("map") + "</span></a>";
          }).join("") + "</div></section>") +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("finishGifts") + "</span></div>" +
      '<a class="row" href="#/shop" style="text-decoration:none"><span class="bubble">' + icon("jar") + "</span><strong>" + ui("shopShort") + '</strong><span class="end">' + icon("arrow-right") + "</span></a>" +
      '<a class="row" href="https://instagram.com/' + esc(C.farm.instagram) + '" target="_blank" rel="noopener" style="text-decoration:none"><span class="bubble">' + icon("instagram") + "</span><span>@" + esc(C.farm.instagram) + "</span></a>" +
      "</div></section>";
    setActions(done
      ? '<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>"
      : '<a class="btn" href="#/passport">' + icon("hex") + ui("myPassport") + "</a>");
    var sv = document.getElementById("save-badge");
    if (sv) sv.addEventListener("click", saveBadge);
  }

  // Draws the badge as a picture the visitor can keep (share sheet on phones, download elsewhere).
  function saveBadge() {
    var W = 1080, H = 1350, cv = document.createElement("canvas"), x = cv.getContext("2d");
    cv.width = W; cv.height = H;
    var font = '"PingFang SC","Microsoft YaHei","Noto Sans",system-ui,sans-serif';
    function hex(cx, cy, r, fill) {
      x.beginPath();
      for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i - Math.PI / 2; x[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
      x.closePath(); x.fillStyle = fill; x.fill();
    }
    function text(s, y, size, weight, color) { x.font = weight + " " + size + "px " + font; x.fillStyle = color; x.textAlign = "center"; x.fillText(s, W / 2, y, W - 120); }
    x.fillStyle = "#FAF7F0"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#FFFFFF"; x.fillRect(60, 60, W - 120, H - 120);
    text(t(C.ui.passportTitle).toUpperCase(), 170, 40, "800", "#8A5A00");
    hex(W / 2, 430, 210, "#F2B705");
    x.strokeStyle = "#24190E"; x.lineWidth = 34; x.lineCap = "round"; x.lineJoin = "round";
    x.beginPath(); x.moveTo(W / 2 - 90, 435); x.lineTo(W / 2 - 25, 500); x.lineTo(W / 2 + 100, 365); x.stroke();
    text(t(C.ui.badgeTitle), 760, 96, "800", "#24190E");
    text(t(C.ui.badgeText), 840, 44, "600", "#24190E");
    beesBySign().forEach(function (b, i) { var cx = W / 2 + (i - 3) * 120; hex(cx, 990, 52, (b.look && b.look.body) || "#2A2420"); });
    x.strokeStyle = "#F2B705"; x.lineWidth = 6;
    text(niceDate(badgeDate()), 1140, 40, "600", "#6E6152");
    text(t(C.farm.name) + " · Bintan", 1200, 40, "700", "#24190E");
    cv.toBlob(function (blob) {
      if (!blob) return;
      var file = window.File ? new File([blob], "gudem-honey-badge.png", { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: t(C.ui.badgeTitle) }).catch(function () {});
      } else {
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "gudem-honey-badge.png";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }
    }, "image/png");
  }

  /* ---------- Map ----------
   * Clean by design: the farm's own map, plus ONLY the thing the visitor picked (one pin,
   * or a few dots when one thing is in several places). Everything is chosen from the lists below. */
  function mapItems() {
    var items = [];
    STOPS.forEach(function (s, i) {
      var pts = s.showBees && BEES.length ? beeRoute().map(function (b) { return [b.mapX, b.mapY]; }) : [[s.mapX, s.mapY]];
      items.push({ key: "stop:" + (i + 1), icon: s.icon, title: t(s.title), sub: ui("stopOf", { n: i + 1, total: STOPS.length }), pts: pts, href: "#/stop/" + (i + 1), n: i + 1, staff: s.needsStaff });
    });
    BEES.forEach(function (b) {
      var pts = b.spots && b.spots.length ? b.spots : [[b.mapX, b.mapY]];
      items.push({ key: "bee:" + b.id, icon: "bee", sign: b.sign, title: t(b.name), sub: b.scientific, pts: pts, href: "#/bee/" + b.id,
        spots: pts.length > 1 ? ui("spots", { n: pts.length }) : "" });
    });
    (C.places || []).forEach(function (pl) {
      items.push({ key: "place:" + pl.num, icon: pl.icon, num: pl.num, title: t(pl.name), sub: ui("boardNumber", { n: pl.num }), pts: [[pl.mapX, pl.mapY]], quick: pl.quick, quickLabel: t(pl.quickLabel || pl.name) });
    });
    return items;
  }

  function viewMap(query) {
    var items = mapItems();
    var byKey = {}; items.forEach(function (it) { byKey[it.key] = it; });
    var sel = (query.place && byKey["place:" + query.place]) || (query.bee && byKey["bee:" + query.bee]) ||
              (query.stop && byKey["stop:" + query.stop]) || (progressPos() && byKey["stop:" + progressPos()]) || null;

    function row(it) {
      var lead = it.key.indexOf("bee:") === 0 ? '<span class="sign-letter">' + esc(it.sign) + "</span>"
               : it.key.indexOf("place:") === 0 ? '<span class="num-dot place">' + esc(it.num) + "</span>"
               : '<span class="bubble">' + icon(it.icon) + "</span>";
      var label = it.key.indexOf("stop:") === 0 ? '<span class="muted n">' + it.n + "</span>" + esc(it.title) : esc(it.title);
      var end = it.spots ? '<span class="end muted small">' + it.spots + "</span>"
              : it.key.indexOf("place:") === 0 ? '<span class="end">' + icon(it.icon) + "</span>"
              : it.staff ? '<span class="end">' + icon("person") + "</span>" : "";
      return '<button type="button" class="row pick" data-key="' + esc(it.key) + '">' + lead + "<span>" + label + "</span>" + end + "</button>";
    }
    var quick = items.filter(function (it) { return it.quick; }).map(function (it) {
      return '<button type="button" class="quick" data-key="' + esc(it.key) + '">' + icon(it.icon) + "<span>" + esc(it.quickLabel) + "</span></button>";
    }).join("");

    app.innerHTML =
      (quick ? '<div class="quick-row">' + quick + "</div>" : "") +
      '<div class="map-wrap" id="map-wrap">' +
      '<div class="map-canvas" id="map-canvas"><img src="' + esc(C.farm.mapImage) + '" alt="' + ui("mapTitle") + '" id="map-img"><div id="pins"></div></div>' +
      '<div class="map-tools">' +
      '<button type="button" data-z="in" aria-label="' + ui("zoomIn") + '">' + icon("plus") + "</button>" +
      '<button type="button" data-z="out" aria-label="' + ui("zoomOut") + '">' + icon("minus") + "</button>" +
      '<button type="button" data-z="reset" aria-label="' + ui("zoomReset") + '">' + icon("reset") + "</button></div></div>" +
      '<div class="map-caption" id="map-caption" aria-live="polite"></div>' +
      '<section class="section"><h2>' + icon("route") + ui("mapTour") + '</h2><div class="panel legend">' + items.filter(function (it) { return it.key.indexOf("stop:") === 0; }).map(row).join("") + "</div></section>" +
      '<section class="section"><h2>' + icon("bee") + ui("mapHives") + '</h2><div class="panel legend">' + items.filter(function (it) { return it.key.indexOf("bee:") === 0; }).map(row).join("") + "</div></section>" +
      '<section class="section"><h2>' + icon("pin") + ui("places") + '</h2><div class="panel legend">' + items.filter(function (it) { return it.key.indexOf("place:") === 0; }).map(row).join("") + "</div></section>";

    var zoom = setupMapZoom();
    function select(it, scroll) {
      sel = it;
      app.querySelectorAll("[data-key]").forEach(function (b) { b.classList.toggle("current", !!it && b.dataset.key === it.key); });
      var cap = document.getElementById("map-caption"), pins = document.getElementById("pins");
      if (!it) {
        pins.innerHTML = "";
        cap.innerHTML = '<span class="bubble">' + icon("hand") + '</span><span class="muted">' + ui("mapPick") + "</span>";
        zoom.overview();
        history.replaceState(null, "", "#/map");
        return;
      }
      var many = it.pts.length > 1;
      pins.innerHTML = it.pts.map(function (p) {
        return '<span class="' + (many ? "pin-dot" : "pin") + '" style="left:' + Number(p[0]) + "%;top:" + Number(p[1]) + '%">' + (many ? "" : icon(it.icon)) + "</span>";
      }).join("");
      cap.innerHTML = '<span class="bubble honey">' + icon(it.icon) + '</span><span class="cap-text"><strong>' + esc(it.title) + "</strong>" +
        '<span class="muted">' + esc(it.spots || it.sub) + "</span></span>" +
        (it.href ? '<a class="btn cap-go" href="' + esc(it.href) + '" aria-label="' + ui("open") + '">' + icon("arrow-right") + "</a>" : "");
      zoom.fit(it.pts);
      var k = it.key.split(":");
      history.replaceState(null, "", "#/map?" + k[0] + "=" + encodeURIComponent(k[1]));
      if (scroll) document.getElementById("map-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    app.querySelectorAll("[data-key]").forEach(function (b) {
      b.addEventListener("click", function () { select(byKey[b.dataset.key], true); });
    });
    zoom.ready(function () { select(sel, false); });
  }

  function setupMapZoom() {
    var wrap = document.getElementById("map-wrap"), canvas = document.getElementById("map-canvas"), img = document.getElementById("map-img");
    var scale = 1, x = 0, y = 0, minS = 1, maxS = 4, pts = new Map(), start = null;
    function clamp() {
      scale = Math.min(Math.max(scale, minS), maxS);
      var w = canvas.offsetWidth * scale, h = canvas.offsetHeight * scale, W = wrap.clientWidth, H = wrap.clientHeight;
      x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x));
      y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
    }
    function apply() {
      clamp();
      canvas.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
      canvas.style.setProperty("--inv", String(1 / scale)); // pins keep the same size at any zoom
    }
    function animate() { canvas.style.transition = "transform .35s ease"; setTimeout(function () { canvas.style.transition = ""; }, 400); }
    function zoomAt(ns, cx, cy) { var k = Math.min(Math.max(ns, minS), maxS) / scale; x = cx - (cx - x) * k; y = cy - (cy - y) * k; scale *= k; apply(); }
    function layout() {
      // Map fills the frame (no empty bands); frame is at least 45% of the screen tall on phones.
      canvas.style.width = wrap.clientWidth + "px";
      var h = canvas.offsetHeight;
      wrap.style.height = Math.round(Math.min(Math.max(h, window.innerHeight * 0.45), window.innerHeight * 0.6)) + "px";
      minS = Math.max(1, wrap.clientHeight / Math.max(1, h));
    }
    var last = null;
    function overview() { scale = minS; x = (wrap.clientWidth - canvas.offsetWidth * scale) / 2; y = 0; animate(); apply(); last = null; }
    function fit(points) {
      last = points;
      var cw = canvas.offsetWidth, ch = canvas.offsetHeight, W = wrap.clientWidth, H = wrap.clientHeight;
      var xs = points.map(function (p) { return p[0] / 100 * cw; }), ys = points.map(function (p) { return p[1] / 100 * ch; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var pad = 70;
      var s = Math.min(W / (x1 - x0 + 2 * pad), H / (y1 - y0 + 2 * pad), 2.2);
      scale = Math.max(s, minS);
      x = W / 2 - (x0 + x1) / 2 * scale;
      y = H / 2 - (y0 + y1) / 2 * scale + (points.length === 1 ? 20 : 0); // leave room for the pin above a single spot
      animate(); apply();
    }
    function local(e) { var r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function snapshot() {
      var a = Array.from(pts.values());
      if (!a.length) { start = null; return; }
      var mid = a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 } : a[0];
      start = { x: x, y: y, scale: scale, mid: mid, dist: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0, n: a.length };
    }
    wrap.addEventListener("pointerdown", function (e) { if (e.target.closest(".map-tools")) return; pts.set(e.pointerId, local(e)); snapshot(); });
    wrap.addEventListener("pointermove", function (e) {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, local(e));
      var a = Array.from(pts.values());
      if (a.length >= 2 && start.n >= 2) {
        var mid = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        scale = Math.min(Math.max(start.scale * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / (start.dist || 1), minS), maxS);
        var k = scale / start.scale;
        x = mid.x - (start.mid.x - start.x) * k; y = mid.y - (start.mid.y - start.y) * k;
      } else { x = start.x + (a[0].x - start.mid.x); y = start.y + (a[0].y - start.mid.y); }
      apply();
    });
    function up(e) { pts.delete(e.pointerId); snapshot(); }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { wrap.addEventListener(ev, up); });
    wrap.addEventListener("wheel", function (e) { e.preventDefault(); var p = local(e); zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y); }, { passive: false });
    wrap.querySelectorAll("[data-z]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cx = wrap.clientWidth / 2, cy = wrap.clientHeight / 2;
        animate();
        if (b.dataset.z === "in") zoomAt(scale * 1.4, cx, cy); else if (b.dataset.z === "out") zoomAt(scale / 1.4, cx, cy); else if (last) fit(last); else overview();
      });
    });
    var readyCbs = [], isReady = false;
    function onReady() { layout(); overview(); isReady = true; readyCbs.splice(0).forEach(function (cb) { cb(); }); }
    if (img.complete && img.naturalWidth) onReady(); else img.addEventListener("load", onReady);
    window.addEventListener("resize", function onR() {
      if (!document.body.contains(wrap)) return window.removeEventListener("resize", onR);
      layout(); if (last) fit(last); else overview();
    });
    return { ready: function (cb) { if (isReady) cb(); else readyCbs.push(cb); }, fit: fit, overview: overview };
  }

  function viewShop() {
    var cards = C.products.map(function (p) {
      var name = t(p.name);
      return '<article class="product"><div class="product-img">' + (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(name) + '" loading="lazy">' : jarSvg(p.color, name)) + "</div>" +
        "<div><h3>" + esc(name) + '</h3><div class="meta">' + esc(p.size) + '</div><div class="price">' + esc(p.price) + '</div><p class="desc">' + esc(t(p.description)) + "</p></div></article>";
    }).join("");
    app.innerHTML =
      "<h1>" + ui("shopTitle") + "</h1>" +
      '<section class="section"><div class="panel">' + cards + "</div></section>" +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("shopIncluded") + "</span></div>" +
      '<div class="row"><span class="bubble dark">' + icon("home") + "</span><strong>" + ui("shopBuyAt") + "</strong></div></div></section>" +
      '<section class="section"><details class="more"><summary><span class="bubble">' + icon("bulb") + "</span>" + ui("whyTasteTitle") + icon("chevron", "chev") +
      '</summary><div class="body"><p>' + ui("whyTasteText") + "</p></div></details></section>";
  }

  function viewHelp() {
    var faq = C.faq.map(function (f) {
      return "<details><summary>" + esc(t(f.q)) + icon("chevron", "chev") + "</summary><p>" + esc(t(f.a)) + "</p></details>";
    }).join("");
    app.innerHTML =
      '<div class="center"><div class="big-mark honey">' + icon("home") + "</div><h1>" + ui("helpTitle") + '</h1><p class="lead">' + ui("helpText") + "</p></div>" +
      '<section class="section stack">' +
      '<a class="btn" href="#/map?place=13">' + icon("toilet") + ui("findToilet") + "</a>" +
      '<a class="btn quiet" href="#/map?place=11">' + icon("map") + ui("helpMap") + "</a>" +
      '<a class="btn quiet" href="#/language">' + icon("globe") + ui("language") + "</a>" +
      '<a class="btn quiet" href="https://instagram.com/' + esc(C.farm.instagram) + '" target="_blank" rel="noopener">' + icon("instagram") + "@" + esc(C.farm.instagram) + "</a></section>" +
      '<section class="section"><h2>' + icon("help") + ui("faqTitle") + '</h2><div class="panel faq">' + faq + "</div></section>" +
      '<section class="section"><h2>' + icon("person") + ui("staffArea") + '</h2><div class="panel">' +
      '<a class="row" href="#/admin" style="text-decoration:none"><span class="bubble">' + icon("route") + "</span>" + ui("adminTitle") + "</a>" +
      '<a class="row" href="#/signs" style="text-decoration:none"><span class="bubble">' + icon("print") + "</span>" + ui("signsTitle") + "</a></div></section>";
  }

  // Printable QR signs, one per hive. For staff; shows all three languages.
  function viewSigns() {
    var base = location.href.split("#")[0];
    var all = function (key) { return C.languages.map(function (l) { return esc(C.ui[key][l.code] || C.ui[key].en); }).join("<br>"); };
    app.innerHTML =
      '<div class="no-print"><h1>' + ui("signsTitle") + '</h1><p class="lead muted">' + ui("signsHint") + "</p>" +
      '<div class="stack" style="margin:16px 0 24px"><button type="button" class="btn" onclick="window.print()">' + icon("print") + ui("print") + "</button>" +
      '<a class="btn quiet" href="#/help">' + icon("arrow-left") + ui("back") + "</a></div></div>" +
      signList().map(function (g) {
        return '<div class="print-sign"><div class="letter' + (g.word ? " word" : "") + '">' + esc(g.mark) + "</div>" +
          '<div class="langs" style="margin-top:8px">' + esc(g.title) + "</div>" +
          (g.sci ? '<div style="font-style:italic;color:#6E6152">' + esc(g.sci) + "</div>" : "") +
          '<div class="qr" data-url="' + esc(g.url) + '"></div>' +
          '<div class="langs">' + all(g.say) + '</div><div class="url">' + esc(g.url) + "</div></div>";
      }).join("");
    function signList() {
      var both = function (v) { return C.languages.map(function (l) { return v[l.code] || v.en; }).join(" · "); };
      return [{ mark: both(C.ui.startLabel), word: true, title: t(C.farm.name), say: "signStart", url: base + "#/start?from=qr" }]
        .concat(beesBySign().map(function (b) { return { mark: b.sign, title: both(b.name), sci: b.scientific, say: "signHive", url: base + "#/bee/" + b.id + "?from=qr" }; }))
        .concat([{ mark: both(C.ui.endLabel), word: true, title: t(C.farm.name), say: "signEnd", url: base + "#/end?from=qr" }]);
    }
    loadScript("assets/vendor/qrcode.js", function () {
      app.querySelectorAll(".qr").forEach(function (el) {
        var q = qrcode(0, "M"); q.addData(el.dataset.url); q.make();
        el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      });
    });
  }

  // Owner dashboard. PIN is checked by the server (ADMIN_PIN env var); kept only for this browser tab.
  function viewAdmin() {
    var KEY_PIN = "gudem.adminPin", pin = null;
    try { pin = sessionStorage.getItem(KEY_PIN); } catch (e) {}
    function form(msg) {
      app.innerHTML =
        "<h1>" + ui("adminTitle") + "</h1>" +
        (msg ? '<p class="lead" style="color:#A0361C">' + msg + "</p>" : "") +
        '<form class="section stack" id="pin-form"><label for="pin" class="muted">' + ui("adminPin") + "</label>" +
        '<input id="pin" type="password" inputmode="numeric" autocomplete="current-password" required ' +
        'style="min-height:60px;font:inherit;font-size:1.4rem;padding:0 16px;border-radius:14px;border:1.5px solid var(--line);background:var(--surface)">' +
        '<button class="btn" type="submit">' + ui("adminEnter") + "</button></form>" +
        '<p class="muted" style="margin-top:16px;font-size:.9rem">' + ui("privacyNote") + "</p>";
      document.getElementById("pin-form").addEventListener("submit", function (e) {
        e.preventDefault();
        pin = document.getElementById("pin").value;
        try { sessionStorage.setItem(KEY_PIN, pin); } catch (er) {}
        load();
      });
    }
    function load() {
      if (navigator.onLine === false) return form(ui("adminOffline"));
      app.innerHTML = '<div class="loading"><img src="assets/icon.svg" alt="" width="56" height="56"></div>';
      fetch("api/stats?days=7&bees=" + BEES.map(function (b) { return b.id; }).join(","), { headers: { "x-admin-pin": pin }, cache: "no-store" })
        .then(function (r) {
          if (r.status === 401) { try { sessionStorage.removeItem(KEY_PIN); } catch (e) {} throw ui("adminWrongPin"); }
          if (!r.ok) throw ui("adminNotReady");
          return r.json();
        })
        .then(show)
        .catch(function (m) { form(typeof m === "string" ? m : ui("adminNotReady")); });
    }
    function bar(n, max) { return '<span class="meter"><i class="on" style="flex:none;width:' + (max ? Math.round(n / max * 100) : 0) + '%;background:var(--honey)"></i></span>'; }
    function show(data) {
      var today = data.days[0];
      var tile = function (ic, v, label) { return '<div class="fact">' + icon(ic) + '<div class="v">' + v + '</div><div class="l">' + label + "</div></div>"; };
      var langs = C.languages.map(function (l) { return '<div class="taste-row"><span>' + esc(l.code.toUpperCase()) + "</span>" + bar(today.lang[l.code] || 0, today.visits) + "</div>"; }).join("");
      var maxScan = Math.max.apply(null, BEES.map(function (b) { return today.scans[b.id] || 0; }).concat([1]));
      var scans = BEES.map(function (b) {
        return '<div class="row"><span class="sign-letter">' + esc(b.sign) + '</span><span style="flex:1">' + esc(t(b.name)) +
          bar(today.scans[b.id] || 0, maxScan) + '</span><strong style="min-width:2ch;text-align:right">' + (today.scans[b.id] || 0) + "</strong></div>";
      }).join("");
      var maxDay = Math.max.apply(null, data.days.map(function (d) { return d.visits; }).concat([1]));
      var week = data.days.slice().reverse().map(function (d) {
        return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px">' +
          '<strong style="font-size:.9rem">' + d.visits + "</strong>" +
          '<span style="width:100%;max-width:32px;height:' + Math.max(4, Math.round(d.visits / maxDay * 120)) + 'px;background:' + (d === today ? "var(--honey)" : "var(--line)") + ';border-radius:6px"></span>' +
          '<span class="muted" style="font-size:.75rem">' + esc(d.date.slice(8)) + "/" + esc(d.date.slice(5, 7)) + "</span></div>";
      }).join("");
      app.innerHTML =
        '<h1>' + ui("adminTitle") + '</h1><p class="muted" style="margin-top:4px">' + ui("today") + " · " + esc(today.date) + " · " + esc(data.timezone) + "</p>" +
        '<section class="section"><div class="fact-grid">' + tile("person", today.visits, ui("visitors")) + tile("qr", today.checkin || 0, ui("checkins")) + tile("check", today.finish, ui("finished")) + tile("hex", today.badge || 0, ui("badges")) + "</div></section>" +
        '<section class="section"><h2>' + icon("qr") + ui("hivePages") + '</h2><div class="panel">' + scans + "</div></section>" +
        '<section class="section"><h2>' + icon("globe") + ui("languages") + '</h2><div class="panel taste">' + langs + "</div></section>" +
        '<section class="section"><h2>' + icon("route") + ui("lastDays", { n: data.days.length }) + '</h2><div class="panel" style="display:flex;align-items:flex-end;gap:6px;padding:16px;min-height:180px">' + week + "</div></section>" +
        '<p class="muted" style="margin-top:16px;font-size:.9rem">' + ui("privacyNote") + "</p>" +
        '<div class="section stack"><button type="button" class="btn quiet" id="lock">' + icon("no-entry") + ui("logout") + "</button></div>";
      setActions('<button type="button" class="btn" id="refresh">' + icon("reset") + ui("refresh") + "</button>");
      document.getElementById("refresh").addEventListener("click", load);
      document.getElementById("lock").addEventListener("click", function () { try { sessionStorage.removeItem(KEY_PIN); } catch (e) {} form(""); });
    }
    if (pin) load(); else form("");
  }

  function loadScript(src, cb) {
    if (window.qrcode) return cb();
    var s = document.createElement("script"); s.src = src; s.onload = cb; document.head.appendChild(s);
  }

  /* ---------- router ---------- */
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ""), qi = h.indexOf("?");
    var path = qi === -1 ? h : h.slice(0, qi), query = {};
    if (qi !== -1) h.slice(qi + 1).split("&").forEach(function (kv) { var p = kv.split("="); query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ""); });
    var parts = path.split("/").filter(Boolean);
    return { name: parts[0] || "", arg: parts[1], query: query };
  }
  function render() {
    stopSpeech();
    setActions("");
    var r = parseHash();
    if (!lang && r.name !== "language" && r.name !== "signs" && r.name !== "admin") {
      // Arrived from a hive QR code before choosing a language: ask first, then continue there.
      if (r.name) store("set", KEY_AFTER_LANG, location.hash);
      r.name = "language";
    }
    if (r.name === "") r.name = store("get", KEY_CHECKIN) ? "passport" : "start";
    if (r.name === "faq") r.name = "help";
    if (r.name === "welcome") r.name = "start";
    if (r.name === "finish") r.name = "end";
    if (lang && r.name !== "admin" && r.name !== "signs" && r.name !== "language") track("visit");
    if (r.name === "visit") r.name = "passport";
    updateChrome(r.name);
    switch (r.name) {
      case "language": viewLanguage(); break;
      case "start": viewStart(r.query); break;
      case "passport": viewPassport(); break;
      case "stop": viewStop(parseInt(r.arg, 10)); break;
      case "bee": viewBee(r.arg, r.query); break;
      case "end": viewEnd(r.query); break;
      case "map": viewMap(r.query); break;
      case "shop": viewShop(); break;
      case "help": viewHelp(); break;
      case "signs": viewSigns(); break;
      case "admin": viewAdmin(); break;
      default: viewPassport();
    }
    if (C) document.getElementById("pp-chip").textContent = stampCount() + "/" + BEES.length; // after a scan added a stamp
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  /* ---------- boot ---------- */
  function precacheMedia() {
    if (!("caches" in window)) return;
    var urls = [C.farm.mapImage];
    STOPS.concat(BEES).forEach(function (s) { if (s.image) urls.push(s.image); if (s.photo && s.photo.src) urls.push(s.photo.src); if (t(s.audio)) urls.push(t(s.audio)); });
    C.products.forEach(function (p) { if (p.image) urls.push(p.image); });
    BEES.forEach(function (b) { Object.keys(b.voice || {}).forEach(function (k) { var v = b.voice[k]; (typeof v === "string" ? [v] : Object.keys(v).map(function (l) { return v[l]; })).forEach(function (u) { if (u) urls.push(u); }); }); });
    caches.open(MEDIA_CACHE).then(function (c) {
      urls.forEach(function (u) { c.match(u).then(function (hit) { if (!hit) c.add(u).catch(function () {}); }); });
    }).catch(function () {});
  }

  fetch("content.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      C = data;
      STOPS = C.stops.slice().sort(function (a, b) { return a.order - b.order; });
      BEES = (C.bees || []).slice();
      if (lang && !C.languages.some(function (l) { return l.code === lang; })) lang = null;
      window.addEventListener("hashchange", render);
      setupLangMenu();
      window.addEventListener("online", function () { updateOffline(); flushStats(); });
      window.addEventListener("offline", updateOffline);
      if (canSpeak()) speechSynthesis.getVoices(); // warm up voice list
      render();
      precacheMedia();
    })
    .catch(function () {
      app.innerHTML = '<div class="panel" style="padding:16px"><p>Could not load the guide. Please ask at the reception.</p>' +
        "<p>Panduan gagal dimuat. Silakan tanya di resepsionis.</p><p>指南加载失败，请到接待处询问。</p></div>";
    });

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
