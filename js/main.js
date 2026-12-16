/* Starts the guide: loads content.json, draws the top bar, and shows the right page for the address.
 * Address → page:  #/start  #/passport  #/bee/<id>  #/end  #/map  #/shop  #/help  #/signs  #/admin  #/language */
(function () {
  "use strict";
  var store = App.store, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, setActions = App.setActions, track = App.track, flushStats = App.flushStats, canSpeak = App.canSpeak, stopSpeech = App.stopSpeech, stampCount = App.stampCount;
  var app = App.app;

  /* ---------- chrome ---------- */
  function updateChrome(route) {
    var bare = route === "language" || route === "signs";
    document.getElementById("topbar").hidden = route === "language" || route === "bee"; // story pages: nothing but the story
    var tabs = ["start", "passport", "map", "shop", "help", "end"].indexOf(route) !== -1; // bottom tab bar on the main pages
    document.getElementById("tabbar").hidden = !tabs;
    document.body.classList.toggle("has-tabs", tabs);
    document.getElementById("scan-fab").hidden = !tabs || !App.scan; // round QR scan button, bottom right
    document.body.classList.toggle("bare", bare);
    closeLangMenu();
    document.documentElement.lang = App.lang === "zh" ? "zh-Hans" : (App.lang || "en");
    // Farm name on two lines: first word big ("Gudem"), the rest small ("Bee Farm" / "蜜蜂农场").
    var fname = t(App.C.farm.name), sp = fname.indexOf(" ");
    document.getElementById("brand-name").innerHTML = sp === -1 ? "<b>" + App.esc(fname) + "</b>"
      : "<b>" + App.esc(fname.slice(0, sp)) + "</b><small>" + App.esc(fname.slice(sp + 1)) + "</small>";
    document.getElementById("lang-label").textContent = (App.lang || "en").toUpperCase();
    document.getElementById("lang-btn").setAttribute("aria-label", t(App.C.ui.language));
    document.getElementById("pp-chip").textContent = stampCount() + "/" + App.BEES.length;
    document.querySelectorAll("[data-ui-label]").forEach(function (el) { el.setAttribute("aria-label", t(App.C.ui[el.dataset.uiLabel])); });
    document.querySelectorAll("[data-ui]").forEach(function (el) { el.textContent = t(App.C.ui[el.dataset.ui]); });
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
      menu.innerHTML = App.C.languages.map(function (l) {
        return '<button type="button" data-lang="' + esc(l.code) + '" aria-pressed="' + (l.code === App.lang) + '">' + esc(l.label) + "</button>";
      }).join("");
      menu.hidden = false; btn.setAttribute("aria-expanded", "true");
    });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lang]"); if (!b) return;
      App.lang = b.dataset.lang; store("set", App.KEY.LANG, App.lang); closeLangMenu(); App.render(); setTimeout(precacheMedia, 3000);
    });
    document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) closeLangMenu(); });
  }
  function updateOffline() {
    var bar = document.getElementById("offline-bar");
    var off = navigator.onLine === false && !!App.C;
    bar.hidden = !off;
    if (off) bar.innerHTML = icon("wifi-off") + "<span>" + ui("offline") + "</span>";
  }

  /* ---------- router ---------- */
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
    if (!App.lang && r.name !== "language" && r.name !== "signs" && r.name !== "admin") {
      // Arrived from a hive QR code before choosing a language: ask first, then continue there.
      if (r.name) store("set", App.KEY.AFTER_LANG, r.name === "start" ? "#/start" : location.hash); // START: then the pop-up, no second language screen
      r.name = "language";
    } else if (r.name === "start" && r.query.from === "qr" && String(store("get", App.KEY.PARTY) || "").indexOf(App.farmDate() + ":") !== 0) {
      // START sign at the entrance: language first, then the must-answer "Just me / A group?" pop-up (start.js),
      // every day until that question is answered (a phone used yesterday may need another language today).
      store("set", App.KEY.AFTER_LANG, "#/start");
      r.name = "language";
    }
    if (r.name === "") r.name = store("get", App.KEY.CHECKIN) ? "passport" : "start";
    if (r.name === "faq") r.name = "help";
    if (r.name === "welcome") r.name = "start";
    if (r.name === "finish") r.name = "end";
    if (App.lang && r.name !== "admin" && r.name !== "signs" && r.name !== "language") track("visit");
    if (r.name === "visit" || r.name === "stop") r.name = "passport";
    updateChrome(r.name);
    var page = App.pages[r.name] || App.pages.passport; // each page lives in js/pages/<name>.js
    page(r.query, r.arg);
    // Who made the guide: last thing on the Welcome and Help pages.
    if (App.C && ["start", "help"].indexOf(r.name) !== -1) app.insertAdjacentHTML("beforeend", App.credits());
    if (App.tour) App.tour.maybeStart(r.name); // first visit only: the short tour
    if (App.C) document.getElementById("pp-chip").textContent = stampCount() + "/" + App.BEES.length; // after a scan added a stamp
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
    // Start videos (Mr Meldi) a moment after the page shows: the first screen loads first.
    setTimeout(function () {
      document.querySelectorAll("video[data-later]").forEach(function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); });
    }, 1000);
  }

  /* ---------- boot ---------- */
  function precacheMedia() {
    if (!("caches" in window)) return;
    var urls = [];
    function add(v) { if (!v) return; if (typeof v === "string") urls.push(v); else Object.keys(v).forEach(function (k) { if (v[k]) urls.push(v[k]); }); }
    App.BEES.forEach(function (b) {
      if (b.photo) add(b.photo.src);
      add(b.gif);
      // Every GIF and photo works offline; voices only in the visitor's language (all languages would be several MB).
      (b.story || []).forEach(function (pg) { add(pg.gif); if (pg.voice && App.lang) add(pg.voice[App.lang]); var ph = App.pagePhoto(b, pg); if (ph) add(ph.src); });
    });
    // Mr Meldi's voice is NOT saved in advance: it is played at reception (Wi-Fi) only when someone taps it.
    if (App.C.farm.guide) { add(App.C.farm.guide.video); add(App.C.farm.guide.poster); }
    App.C.products.forEach(function (p) { add(p.image); });
    ((App.C.credits || {}).orgs || []).forEach(function (o) { add(o.logo); }); // NUS / PBC logos on the Start page
    if (!("BarcodeDetector" in window)) add("assets/vendor/jsqr.js"); // in-guide QR scanner on iPhone, also offline
    var lv = (App.C.passport.safety || {}).levels || {}; // safety animations on the passport
    Object.keys(lv).forEach(function (k) { (lv[k].anim || []).forEach(add); });
    // Progress is shown on the Start page ("Ready to use without signal"), so staff at reception know when it is safe to walk on.
    urls = urls.filter(function (u, k) { return urls.indexOf(u) === k; });
    App.offline = { done: 0, total: urls.length, failed: 0, bytes: 0 };
    function tick(ok) { App.offline.done++; if (!ok) App.offline.failed++; window.dispatchEvent(new Event("gudem-offline")); }
    // Old files from earlier versions (replaced voices, photos) are removed, so the phone keeps only what the guide uses.
    var keep = urls.concat(App.C.farm.guide && App.C.farm.guide.voice ? [t(App.C.farm.guide.voice)] : []).map(function (u) { return new URL(u, location.href).href; });
    function prune() {
      return caches.open(App.MEDIA_CACHE).then(function (c) {
        return c.keys().then(function (reqs) {
          return Promise.all(reqs.filter(function (r) { return keep.indexOf(r.url) === -1; }).map(function (r) { return c.delete(r); }));
        });
      }).catch(function () {});
    }
    // Size of everything saved on the phone (shell + media), shown on the Start page in MB.
    function measure() {
      prune().then(function () { return caches.keys(); }).then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return caches.open(k).then(function (c) { return c.keys().then(function (reqs) {
            return Promise.all(reqs.map(function (r) { return c.match(r).then(function (res) { return res ? res.clone().blob().then(function (b) { return b.size; }) : 0; }); }));
          }); });
        }));
      }).then(function (sizes) {
        App.offline.bytes = [].concat.apply([], sizes).reduce(function (a, b) { return a + b; }, 0);
        window.dispatchEvent(new Event("gudem-offline"));
      }).catch(function () {});
    }
    // Gentle on shared farm Wi-Fi: at most 2 downloads at a time, in the background.
    caches.open(App.MEDIA_CACHE).then(function (c) {
      var queue = urls.slice(), running = 0;
      function save(u) {
        running++;
        c.match(u).then(function (hit) { return hit ? true : c.add(u).then(function () { return true; }, function () { return false; }); })
          .then(function (ok) { running--; tick(ok); if (App.offline.done % 10 === 0 || App.offline.done >= App.offline.total) measure(); next(); });
      }
      function next() { while (running < 2 && queue.length) save(queue.shift()); }
      if (!queue.length) measure();
      next();
    }).catch(function () {});
  }

  // Bees / products the owner switched off (api/settings.js). Redraw only if something changed since the saved copy.
  function loadSettings() {
    if (!window.fetch || navigator.onLine === false) return;
    fetch(App.settingsUrl(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (s) {
        var now = JSON.stringify({ hiddenBees: s.hiddenBees || [], hiddenProducts: s.hiddenProducts || [] });
        if (now === JSON.stringify(App.settings)) return;
        store("set", App.KEY.SETTINGS, now);
        App.applySettings(JSON.parse(now));
        var r = parseHash().name;
        if (r !== "admin" && r !== "bee" && r !== "start") render(); // never interrupt a story or Mr Meldi's welcome
        document.getElementById("pp-chip").textContent = stampCount() + "/" + App.BEES.length;
      })
      .catch(function () { /* offline or no API: keep the saved copy */ });
  }

  fetch("content.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      App.C = data;
      App.ALL_BEES = (App.C.bees || []).slice();
      App.C.allProducts = (App.C.products || []).slice();
      var savedSettings = null; try { savedSettings = JSON.parse(store("get", App.KEY.SETTINGS) || "null"); } catch (e) { /* none yet */ }
      App.applySettings(savedSettings); // the last copy, so it also works offline
      if (App.lang && !App.C.languages.some(function (l) { return l.code === App.lang; })) App.lang = null;
      window.addEventListener("hashchange", render);
      setupLangMenu();
      document.getElementById("scan-fab").addEventListener("click", function () { if (App.scan) App.scan.open(); });
      window.addEventListener("online", function () { updateOffline(); flushStats(); });
      window.addEventListener("offline", updateOffline);
      if (canSpeak()) speechSynthesis.getVoices(); // warm up voice list
      render();
      loadSettings();
      setTimeout(precacheMedia, 3000); // save the rest for offline after the first screen has loaded
    })
    .catch(function () {
      app.innerHTML = '<div class="panel" style="padding:16px"><p>Could not load the guide. Please ask at the reception.</p>' +
        "<p>Panduan gagal dimuat. Silakan tanya di resepsionis.</p><p>指南加载失败，请到接待处询问。</p></div>";
    });

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  App.render = render; // pages call App.render() / App.go() to redraw
  App.precacheMedia = precacheMedia; // run again after the visitor picks a language, to save that language's voices
})();
