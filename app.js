/* Gudem Bee Farm Visitor Guide — no build step, no dependencies.
 * All visitor-facing text comes from content.json. Icons come from the <symbol> set in index.html. */
(function () {
  "use strict";

  var KEY_LANG = "gudem.lang";
  var KEY_STOP = "gudem.stop";   // 1-based position of the current stop
  var KEY_SEEN = "gudem.seen";   // bee ids whose hive sign was opened
  var KEY_AFTER_LANG = "gudem.afterLang";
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
    var tips = look.wingTips
      ? '<ellipse cx="-58" cy="-30" rx="14" ry="9" fill="#F7F5F0" transform="rotate(-28 -58 -30)"/><ellipse cx="58" cy="-30" rx="14" ry="9" fill="#F7F5F0" transform="rotate(28 58 -30)"/>'
      : "";
    return '<svg class="bee-art" viewBox="-90 -75 180 150" role="img" aria-label="' + esc(label) + '">' +
      '<g transform="scale(' + k.toFixed(2) + ')">' +
      '<ellipse cx="-36" cy="-20" rx="34" ry="17" fill="' + esc(wing) + '" opacity=".85" transform="rotate(-28 -36 -20)"/>' +
      '<ellipse cx="36" cy="-20" rx="34" ry="17" fill="' + esc(wing) + '" opacity=".85" transform="rotate(28 36 -20)"/>' + tips +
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
    document.getElementById("bottomnav").hidden = bare;
    document.body.classList.toggle("no-nav", bare);
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : (lang || "en");
    document.getElementById("brand-name").textContent = t(C.farm.name);
    document.getElementById("lang-label").textContent = (lang || "en").toUpperCase();
    document.getElementById("lang-btn").setAttribute("aria-label", t(C.ui.language));
    document.querySelectorAll("[data-ui]").forEach(function (el) { el.textContent = t(C.ui[el.dataset.ui]); });
    var navKey = { welcome: "visit", stop: "visit", finish: "visit", bee: "visit" }[route] || route;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === navKey) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    updateOffline();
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
        go(after || (progressPos() ? "#/visit" : "#/welcome"));
      });
    });
  }

  function viewWelcome() {
    var pos = progressPos();
    var items = C.package.items.map(function (i) {
      return '<div class="row"><span class="bubble">' + icon(i.icon) + "</span><span>" + esc(t(i.text)) + "</span></div>";
    }).join("");
    app.innerHTML =
      "<h1>" + esc(t(C.farm.name)) + "</h1>" +
      '<p class="muted" style="display:flex;gap:6px;align-items:center;margin-top:6px">' + icon("pin") + esc(t(C.farm.place)) + "</p>" +
      '<p class="lead">' + esc(t(C.farm.intro)) + "</p>" +
      '<div class="facts-inline"><span>' + icon("clock") + ui("totalTime", { min: totalMinutes() }) + "</span>" +
      "<span>" + icon("route") + ui("stops", { n: STOPS.length }) + "</span></div>" +
      '<section class="section"><h2>' + ui("packageIncludes") + "</h2>" +
      '<div class="panel">' + items + "</div>" +
      '<p class="muted" style="margin-top:8px;font-size:.9rem">' + esc(t(C.package.name)) + " · " + esc(C.package.price) + "</p></section>" +
      (pos ? '<button type="button" class="text-link" id="restart" style="background:none;border:0;font:inherit;font-weight:700;cursor:pointer">' + icon("reset") + ui("restartVisit") + "</button>" : "");
    setActions(pos
      ? '<a class="btn" href="#/stop/' + pos + '">' + ui("continueVisit", { n: pos }) + icon("arrow-right") + "</a>"
      : '<a class="btn" href="#/stop/1">' + ui("startVisit") + icon("arrow-right") + "</a>");
    var r = document.getElementById("restart");
    if (r) r.addEventListener("click", function () { store("set", KEY_STOP, "1"); go("#/stop/1"); });
  }

  function signsGrid() {
    var s = seen();
    return '<div class="signs">' + BEES.map(function (b) {
      return '<a class="sign-card' + (s.indexOf(b.id) !== -1 ? " seen" : "") + '" href="#/bee/' + esc(b.id) + '">' +
        '<span class="sign-letter">' + esc(b.sign) + "</span><span>" + esc(t(b.name)) + "</span></a>";
    }).join("") + "</div>";
  }

  function viewStop(pos) {
    if (!(pos >= 1 && pos <= STOPS.length)) return go("#/welcome");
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
    var bees = s.showBees && BEES.length
      ? '<section class="section"><h2>' + icon("qr") + ui("hiveSigns") + " · " + ui("found", { n: seen().filter(function (id) { return bee(id); }).length, total: BEES.length }) + "</h2>" + signsGrid() + "</section>"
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
      '<a class="btn quiet icon-only" href="' + (pos > 1 ? "#/stop/" + (pos - 1) : "#/welcome") + '" aria-label="' + ui("back") + '">' + icon("arrow-left") + "</a>" +
      (pos === total
        ? '<a class="btn" href="#/finish">' + ui("finishVisit") + icon("check") + "</a>"
        : '<a class="btn" href="#/stop/' + (pos + 1) + '">' + ui("nextStop") + icon("arrow-right") + "</a>"));

    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(s.title) }];
      app.querySelectorAll("[data-step]").forEach(function (el, i) { items.push({ text: t(s.steps[i].text), el: el }); });
      (s.safety || []).forEach(function (x) { items.push({ text: t(x.text) }); });
      toggleSpeak(items, t(s.audio));
    });
  }

  function viewBee(id) {
    var b = bee(id);
    if (!b) return go("#/welcome");
    markSeen(b.id);
    track("scan", { bee: b.id });
    var idx = BEES.indexOf(b);
    var nextBee = BEES[(idx + 1) % BEES.length];
    var guideStop = STOPS.findIndex(function (s) { return s.showBees; }) + 1;
    var facts = (b.facts || []).map(function (f) {
      return '<div class="fact">' + icon(f.icon) + '<div class="v">' + esc(t(f.value)) + '</div><div class="l">' + esc(t(f.label)) + "</div></div>";
    }).join("");
    function meter(kind) {
      var v = Math.max(0, Math.min(5, Number((b.taste || {})[kind]) || 0)), cells = "";
      for (var i = 1; i <= 5; i++) cells += '<i class="' + (i <= v ? "on" : "") + '"></i>';
      return '<div class="taste-row"><span>' + ui(kind) + '</span><span class="meter ' + kind + '" role="img" aria-label="' + ui(kind) + " " + v + '/5">' + cells + "</span></div>";
    }
    var prod = b.product && C.products.find(function (p) { return p.id === b.product; });
    var prodRow = prod
      ? '<section class="section"><a class="panel row" href="#/shop" style="text-decoration:none"><span class="product-img" style="width:48px;height:60px">' + jarSvg(prod.color, t(prod.name)) + "</span>" +
        '<span><strong style="display:block">' + esc(t(prod.name)) + '</strong><span class="muted">' + ui("buyThisHoney") + " · " + esc(prod.price) + "</span></span></a></section>"
      : "";

    app.innerHTML =
      '<div class="bee-hero">' +
      '<span class="scan-tag"><b>' + esc(b.sign) + "</b>" + ui("sign", { n: esc(b.sign) }) + "</span>" +
      beeArt(b.look, t(b.name)) +
      "<h1>" + esc(t(b.name)) + '</h1><p class="sci">' + esc(b.scientific) + "</p></div>" +
      listenButton(t(b.audio)) +
      '<section class="section"><h2>' + icon("bee") + ui("beeIntro") + '</h2><p id="b-intro" class="panel" style="padding:16px">' + esc(t(b.intro)) + "</p></section>" +
      '<section class="section"><h2>' + icon("info") + ui("beeFacts") + '</h2><div class="fact-grid">' + facts + "</div></section>" +
      '<section class="section"><h2>' + icon("drop") + ui("beeTaste") + '</h2><div class="panel" style="padding:0"><div class="taste">' + meter("sweet") + meter("sour") + meter("bitter") + "</div>" +
      '<p class="taste-note" id="b-taste">' + esc(t(b.tasteNote)) + "</p></div></section>" +
      '<section class="section"><h2>' + icon("pin") + ui("whyHere") + '</h2><p id="b-why" class="panel" style="padding:16px">' + esc(t(b.whyHere)) + "</p>" +
      '<a class="text-link" href="#/map?bee=' + esc(b.id) + '">' + icon("map") + ui("showOnMap") + "</a></section>" +
      prodRow;

    setActions(
      '<a class="btn quiet icon-only" href="' + (guideStop ? "#/stop/" + guideStop : "#/visit") + '" aria-label="' + ui("backToGuide") + '">' + icon("arrow-left") + "</a>" +
      '<a class="btn" href="#/bee/' + esc(nextBee.id) + '">' + ui("nextBee") + " " + esc(nextBee.sign) + icon("arrow-right") + "</a>");

    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      toggleSpeak([
        { text: t(b.name) },
        { text: t(b.intro), el: document.getElementById("b-intro") },
        { text: t(C.ui.beeTaste) + ". " + t(b.tasteNote), el: document.getElementById("b-taste") },
        { text: t(C.ui.whyHere) + " " + t(b.whyHere), el: document.getElementById("b-why") }
      ], t(b.audio));
    });
  }

  function viewFinish() {
    store("set", KEY_STOP, String(STOPS.length));
    track("finish");
    app.innerHTML =
      '<div class="center"><div class="big-mark">' + icon("check") + "</div><h1>" + ui("finishTitle") + "</h1></div>" +
      '<section class="section"><div class="panel"><div class="row"><span class="bubble">' + icon("gift") + "</span><strong>" + ui("finishGifts") + "</strong></div></div></section>" +
      '<section class="section"><details class="more"><summary><span class="bubble">' + icon("bulb") + "</span>" + ui("whyTasteTitle") + icon("chevron", "chev") +
      '</summary><div class="body"><p>' + ui("whyTasteText") + "</p></div></details></section>" +
      '<section class="section stack">' +
      '<a class="btn quiet" href="https://instagram.com/' + esc(C.farm.instagram) + '" target="_blank" rel="noopener">' + icon("instagram") + "@" + esc(C.farm.instagram) + "</a>" +
      '<button type="button" class="btn quiet" id="restart">' + icon("reset") + ui("restartVisit") + "</button></section>";
    setActions('<a class="btn" href="#/shop">' + icon("bag") + ui("finishShop") + "</a>");
    document.getElementById("restart").addEventListener("click", function () { store("del", KEY_STOP); go("#/welcome"); });
  }

  function viewMap(query) {
    var focusBee = query.bee && bee(query.bee) ? query.bee : "";
    var focus = focusBee ? 0 : (parseInt(query.stop, 10) || progressPos() || 0);
    var reached = progressPos();
    // One layer at a time, so the tour numbers and hive numbers never mix.
    var layer = query.layer === "hives" || (focusBee && query.layer !== "route") ? "hives" : "route";

    // Tour layer: a picture marker per place (stops at the same spot share one marker) + dotted route line.
    var groups = [];
    STOPS.forEach(function (s, i) {
      var g = groups.find(function (g) { return g.x === s.mapX && g.y === s.mapY; });
      if (!g) { g = { x: s.mapX, y: s.mapY, pos: [] }; groups.push(g); }
      g.pos.push(i + 1);
    });
    var stopMarkers = groups.map(function (g) {
      var cur = g.pos.indexOf(focus) !== -1;
      var main = cur ? focus : g.pos[0];
      var state = cur ? " current" : (g.pos.every(function (p) { return reached && p < reached; }) ? " done" : "");
      var label = g.pos.map(function (p) { return p + ". " + t(STOPS[p - 1].title); }).join(" / ");
      return '<button type="button" class="marker stop' + state + '" style="left:' + Number(g.x) + "%;top:" + Number(g.y) +
        '%" data-href="#/stop/' + main + '" aria-label="' + esc(label) + '">' + icon(STOPS[main - 1].icon) +
        '<span class="badge-num">' + g.pos.join("·") + "</span></button>";
    }).join("");
    var pts = [];
    STOPS.forEach(function (s) { var l = pts[pts.length - 1]; if (!l || l[0] !== s.mapX || l[1] !== s.mapY) pts.push([s.mapX, s.mapY]); });
    var routeLine = '<svg class="route-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="' +
      pts.map(function (p) { return Number(p[0]) + "," + Number(p[1]); }).join(" ") + '"/></svg>';

    // Hive layer: green markers placed on the numbers printed on the farm's own map.
    var hiveMarkers = BEES.map(function (b) {
      return '<button type="button" class="marker hive' + (b.id === focusBee ? " current" : "") + '" style="left:' + Number(b.mapX) + "%;top:" + Number(b.mapY) +
        '%" data-href="#/bee/' + esc(b.id) + '" aria-label="' + esc(b.sign + ": " + t(b.name)) + '">' + esc(b.sign) + "</button>";
    }).join("");

    var stopRows = STOPS.map(function (s, i) {
      var n = i + 1;
      return '<a class="row' + (n === focus ? " current" : "") + '" href="#/stop/' + n + '"><span class="bubble' + (n === focus ? "" : reached && n < reached ? " green" : "") + '">' + icon(s.icon) +
        '</span><span><span class="muted" style="font-weight:800;margin-right:6px">' + n + "</span>" + esc(t(s.title)) + "</span>" +
        (s.needsStaff ? '<span class="end">' + icon("person") + "</span>" : "") + "</a>";
    }).join("");
    var hiveRows = BEES.map(function (b) {
      return '<a class="row' + (b.id === focusBee ? " current" : "") + '" href="#/bee/' + esc(b.id) + '"><span class="num-dot hive">' + esc(b.sign) + "</span><span>" + esc(t(b.name)) +
        ' <span class="muted" style="font-style:italic;font-size:.9rem">' + esc(b.scientific) + "</span></span></a>";
    }).join("");
    var placeRows = (C.places || []).map(function (pl) {
      return '<div class="row"><span class="num-dot place">' + esc(pl.num) + "</span><span>" + esc(t(pl.name)) + '</span><span class="end">' + icon(pl.icon) + "</span></div>";
    }).join("");

    app.innerHTML =
      '<div class="seg" role="tablist">' +
      '<button type="button" role="tab" data-layer="route" aria-selected="' + (layer === "route") + '">' + icon("route") + ui("mapTour") + "</button>" +
      '<button type="button" role="tab" data-layer="hives" aria-selected="' + (layer === "hives") + '">' + icon("bee") + ui("mapHives") + "</button></div>" +
      '<div class="map-wrap layer-' + layer + '" id="map-wrap">' +
      '<div class="map-canvas" id="map-canvas"><img src="' + esc(C.farm.mapImage) + '" alt="' + ui("mapTitle") + '" id="map-img">' +
      routeLine + stopMarkers + hiveMarkers + "</div>" +
      '<div class="map-tools">' +
      '<button type="button" data-z="in" aria-label="' + ui("zoomIn") + '">' + icon("plus") + "</button>" +
      '<button type="button" data-z="out" aria-label="' + ui("zoomOut") + '">' + icon("minus") + "</button>" +
      '<button type="button" data-z="reset" aria-label="' + ui("zoomReset") + '">' + icon("reset") + "</button></div></div>" +
      '<section class="section" data-for="route"><div class="panel legend">' + stopRows + "</div></section>" +
      '<section class="section" data-for="hives"><p class="muted" style="margin-bottom:10px">' + ui("mapHivesHint") + '</p><div class="panel legend">' + hiveRows + "</div></section>" +
      (placeRows ? '<section class="section"><h2>' + icon("pin") + ui("places") + '</h2><div class="panel legend">' + placeRows + "</div></section>" : "");

    function showLayer(l) {
      var wrap = document.getElementById("map-wrap");
      wrap.className = "map-wrap layer-" + l;
      app.querySelectorAll("[data-layer]").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.layer === l)); });
      app.querySelectorAll("[data-for]").forEach(function (sec) { sec.hidden = sec.dataset.for !== l; });
      history.replaceState(null, "", "#/map?layer=" + l + (focusBee ? "&bee=" + focusBee : focus ? "&stop=" + focus : ""));
    }
    app.querySelectorAll("[data-layer]").forEach(function (b) { b.addEventListener("click", function () { showLayer(b.dataset.layer); }); });
    showLayer(layer);

    var f = focusBee ? bee(focusBee) : STOPS[focus - 1];
    setupMapZoom(f ? { x: f.mapX, y: f.mapY } : null);
  }

  function setupMapZoom(focusPt) {
    var wrap = document.getElementById("map-wrap"), canvas = document.getElementById("map-canvas"), img = document.getElementById("map-img");
    var scale = 1, x = 0, y = 0, minS = 1, maxS = 4, pts = new Map(), start = null, moved = false;
    function clamp() {
      scale = Math.min(Math.max(scale, minS), maxS);
      var w = canvas.offsetWidth * scale, h = canvas.offsetHeight * scale, W = wrap.clientWidth, H = wrap.clientHeight;
      x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x));
      y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
    }
    function apply() { clamp(); canvas.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")"; }
    function zoomAt(ns, cx, cy) { var k = Math.min(Math.max(ns, minS), maxS) / scale; x = cx - (cx - x) * k; y = cy - (cy - y) * k; scale *= k; apply(); }
    function reset() {
      // Fit the whole map to the screen width; the frame takes the map's height (max 70% of screen).
      canvas.style.width = wrap.clientWidth + "px";
      wrap.style.height = Math.min(canvas.offsetHeight, window.innerHeight * 0.7) + "px";
      minS = Math.min(1, wrap.clientHeight / Math.max(1, canvas.offsetHeight));
      if (focusPt && canvas.offsetHeight > wrap.clientHeight) {
        scale = 1;
        x = wrap.clientWidth / 2 - (focusPt.x / 100) * canvas.offsetWidth * scale;
        y = wrap.clientHeight / 2 - (focusPt.y / 100) * canvas.offsetHeight * scale;
      } else { scale = minS; x = 0; y = 0; }
      apply();
    }
    function local(e) { var r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function snapshot() {
      var a = Array.from(pts.values());
      if (!a.length) { start = null; return; }
      var mid = a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 } : a[0];
      start = { x: x, y: y, scale: scale, mid: mid, dist: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0, n: a.length };
    }
    wrap.addEventListener("pointerdown", function (e) { if (e.target.closest(".map-tools")) return; pts.set(e.pointerId, local(e)); moved = false; snapshot(); });
    wrap.addEventListener("pointermove", function (e) {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, local(e));
      var a = Array.from(pts.values());
      if (a.length >= 2 && start.n >= 2) {
        var mid = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        scale = Math.min(Math.max(start.scale * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / (start.dist || 1), minS), maxS);
        var k = scale / start.scale;
        x = mid.x - (start.mid.x - start.x) * k; y = mid.y - (start.mid.y - start.y) * k; moved = true;
      } else {
        var dx = a[0].x - start.mid.x, dy = a[0].y - start.mid.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        x = start.x + dx; y = start.y + dy;
      }
      apply();
    });
    function up(e) { pts.delete(e.pointerId); snapshot(); }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { wrap.addEventListener(ev, up); });
    wrap.addEventListener("wheel", function (e) { e.preventDefault(); var p = local(e); zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y); }, { passive: false });
    wrap.querySelectorAll(".marker").forEach(function (m) {
      m.addEventListener("click", function (e) { if (moved) { e.preventDefault(); return; } go(m.dataset.href); });
    });
    wrap.querySelectorAll("[data-z]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cx = wrap.clientWidth / 2, cy = wrap.clientHeight / 2;
        if (b.dataset.z === "in") zoomAt(scale * 1.4, cx, cy); else if (b.dataset.z === "out") zoomAt(scale / 1.4, cx, cy); else reset();
      });
    });
    if (img.complete && img.naturalWidth) reset(); else img.addEventListener("load", reset);
    window.addEventListener("resize", function onR() { if (!document.body.contains(wrap)) return window.removeEventListener("resize", onR); reset(); });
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
      '<a class="btn" href="#/map?stop=1">' + icon("map") + ui("helpMap") + "</a>" +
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
      BEES.map(function (b) {
        var url = base + "#/bee/" + b.id;
        return '<div class="print-sign"><div class="letter">' + esc(b.sign) + "</div>" +
          '<div class="langs" style="margin-top:8px">' + C.languages.map(function (l) { return esc(b.name[l.code] || b.name.en); }).join(" · ") + "</div>" +
          '<div style="font-style:italic;color:#6E6152">' + esc(b.scientific) + "</div>" +
          '<div class="qr" data-url="' + esc(url) + '"></div>' +
          '<div class="langs">' + all("scanMe") + '</div><div class="url">' + esc(url) + "</div></div>";
      }).join("");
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
        '<section class="section"><div class="fact-grid">' + tile("person", today.visits, ui("visitors")) + tile("check", today.finish, ui("finished")) + "</div></section>" +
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
    if (r.name === "") r.name = "welcome";
    if (r.name === "faq") r.name = "help";
    if (lang && r.name !== "admin" && r.name !== "signs" && r.name !== "language") track("visit");
    if (r.name === "visit") { var p = progressPos(); r = p ? { name: "stop", arg: String(p), query: {} } : { name: "welcome", query: {} }; }
    updateChrome(r.name);
    switch (r.name) {
      case "language": viewLanguage(); break;
      case "welcome": viewWelcome(); break;
      case "stop": viewStop(parseInt(r.arg, 10)); break;
      case "bee": viewBee(r.arg); break;
      case "finish": viewFinish(); break;
      case "map": viewMap(r.query); break;
      case "shop": viewShop(); break;
      case "help": viewHelp(); break;
      case "signs": viewSigns(); break;
      case "admin": viewAdmin(); break;
      default: viewWelcome();
    }
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  /* ---------- boot ---------- */
  function precacheMedia() {
    if (!("caches" in window)) return;
    var urls = [C.farm.mapImage];
    STOPS.concat(BEES).forEach(function (s) { if (s.image) urls.push(s.image); if (t(s.audio)) urls.push(t(s.audio)); });
    C.products.forEach(function (p) { if (p.image) urls.push(p.image); });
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
