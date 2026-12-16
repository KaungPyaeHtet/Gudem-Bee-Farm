/* Start page: what the START QR sign at the entrance opens (#/start?from=qr). Checks the visitor in, and asks
 * "Just me or a group?" so one phone (e.g. a kindergarten teacher's) can check in the whole group.
 * Mr Meldi welcomes them: his looping video (farm.guide.video) and his recorded voice (farm.guide.voice). */
(function () {
  "use strict";
  var esc = App.esc, guideHero = App.guideHero, app = App.app, store = App.store, t = App.t, ui = App.ui, icon = App.icon, bee = App.bee, setActions = App.setActions, farmDate = App.farmDate, track = App.track, toggleSpeak = App.toggleSpeak, listenButton = App.listenButton, beeArt = App.beeArt, cleanQr = App.cleanQr, rows = App.rows;

  // "Why Gudem Bee Farm is special" (content.json "highlights"): the owner's three highlights, picture + bold title + text.
  function highlights() {
    var H = App.C.highlights;
    if (!H || !H.items) return "";
    return '<section class="section highlights"><div class="hl-panel">' +
      '<img class="hl-logo" src="assets/logo-192.png" alt="" width="48" height="48">' +
      '<h2 class="hl-title">' + esc(t(H.title)) + "</h2>" +
      '<div class="hl-list">' + H.items.map(function (x, i) {
        return '<div class="hl-item"><span class="hl-badge">' + App.art(x.icon) + '<b class="hl-num">' + (i + 1) + "</b></span>" +
          '<div class="hl-body"><h3>' + esc(t(x.title)) + "</h3><p>" + esc(t(x.text)) + "</p></div></div>";
      }).join("") + "</div></div></section>";
  }

  // "Our story": a short history of the farm (content.json "about"), right under Mr Meldi's welcome.
  function ourStory() {
    var A = App.C.about;
    if (!A) return "";
    return '<section class="section about"><h2>' + icon("book") + esc(t(A.title)) + "</h2>" +
      '<blockquote class="about-quote">' + esc(t(A.quote)) + "</blockquote>" + rows(A.points) + "</section>";
  }

  // "Just me or a group?" at the entrance. A teacher or tour leader checks in the whole group from one phone,
  // so the owner's count of people is right. Asked ONCE per phone, ever (App.KEY.PARTY = "<day>:<people>").
  // This answer is the only thing that counts visitors (owner's choice): "Just me" = 1, a group = its number of people.
  // It is a must-answer window over the whole page (no close, no skip): nothing else can be tapped until they choose.
  var MAX_GROUP = 200; // same as api/hit.js
  function partyCard() {
    var saved = String(store("get", App.KEY.PARTY) || "");
    if (saved) {
      var n = parseInt(saved.slice(11), 10) || 1;
      return '<p class="party-done" id="party">' + icon("check") + "<span>" + (n > 1 ? ui("partyThanks", { n: n }) : ui("partyThanksOne")) + "</span></p>";
    }
    return '<div class="party-modal" id="party" role="dialog" aria-modal="true" aria-labelledby="party-q"><section class="party">' +
      '<img class="party-logo" src="assets/logo-192.png" alt="" width="56" height="56"><h2 id="party-q">' + ui("partyQ") + '</h2><div class="party-pick">' +
      '<button type="button" class="party-btn" data-party="me">' + icon("person") + "<span>" + ui("partyMe") + "</span></button>" +
      '<button type="button" class="party-btn" data-party="group">' + icon("people") + "<span>" + ui("partyGroup") + "</span></button></div>" +
      '<form class="party-count" id="party-count" hidden><label for="party-n">' + ui("partyHow") + "</label>" +
        '<div class="party-step"><button type="button" class="step-btn" data-step="-1" aria-label="-1">' + icon("minus") + "</button>" +
        '<input id="party-n" type="number" inputmode="numeric" min="2" max="' + MAX_GROUP + '" value="2">' +
        '<button type="button" class="step-btn" data-step="1" aria-label="+1">' + icon("plus") + "</button></div>" +
        '<button type="submit" class="btn">' + icon("check") + ui("partyDone") + "</button></form></section></div>";
  }
  function wireParty() {
    var box = document.getElementById("party"), form = document.getElementById("party-count");
    document.body.classList.toggle("party-open", !!form); // stops the page behind from scrolling
    if (!form) return;
    window.addEventListener("hashchange", function off() { document.body.classList.remove("party-open"); window.removeEventListener("hashchange", off); });
    var input = document.getElementById("party-n");
    function size() { return Math.min(Math.max(parseInt(input.value, 10) || 2, 2), MAX_GROUP); }
    function done(n) {
      store("set", App.KEY.PARTY, farmDate() + ":" + n);
      track("checkin", { value: String(n) }); // Visitors goes up by n (1 for "Just me")
      box.outerHTML = partyCard();
      document.body.classList.remove("party-open");
      if (App.tour) App.tour.maybeStart("start"); // the first-visit tour waits until they have answered
    }
    box.querySelectorAll("[data-party]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.party === "me") return done(1);
        box.querySelectorAll("[data-party]").forEach(function (x) { x.classList.toggle("on", x === b); });
        form.hidden = false; input.focus(); input.select();
      });
    });
    box.querySelectorAll("[data-step]").forEach(function (b) {
      b.addEventListener("click", function () { input.value = Math.min(Math.max(size() + Number(b.dataset.step), 2), MAX_GROUP); });
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); done(size()); });
  }

  // Mr Meldi's recorded welcome (about 2.5 min): play / pause, a bar to drag to any point, and the time.
  // Not saved in advance (it is played at reception, on Wi-Fi), so only its length is fetched until someone taps play.
  function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function meldiPlayer(src) {
    return '<div class="meldi-player" id="meldi-player"><audio id="meldi-audio" preload="metadata" src="' + esc(src) + '"></audio>' +
      '<button type="button" class="mp-play" id="mp-play" aria-pressed="false" aria-label="' + ui("listenMeldi") + '">' + icon("play") + "</button>" +
      '<div class="mp-body"><p class="mp-title">' + ui("listenMeldi") + "</p>" +
        '<input type="range" id="mp-seek" min="0" max="0" step="1" value="0" aria-label="' + ui("listenMeldi") + '">' +
        '<p class="mp-time"><span id="mp-now">0:00</span><span id="mp-len">--:--</span></p></div></div>';
  }
  function wireMeldiPlayer() {
    var a = document.getElementById("meldi-audio"), play = document.getElementById("mp-play"), seek = document.getElementById("mp-seek");
    var now = document.getElementById("mp-now"), len = document.getElementById("mp-len"), card = document.getElementById("meldi-player");
    function paint() {
      if (!document.body.contains(card)) return; // the page was left (leave() pauses the audio, which fires "pause")
      var d = isFinite(a.duration) ? a.duration : 0;
      seek.max = Math.floor(d); seek.value = Math.floor(a.currentTime);
      seek.style.setProperty("--p", d ? (a.currentTime / d * 100) + "%" : "0%");
      now.textContent = fmtTime(a.currentTime); len.textContent = d ? fmtTime(d) : "--:--";
      var on = !a.paused && !a.ended;
      play.setAttribute("aria-pressed", on ? "true" : "false");
      play.setAttribute("aria-label", on ? ui("pauseMeldi") : ui("listenMeldi"));
      play.innerHTML = icon(on ? "pause" : "play");
      card.classList.toggle("on", on);
    }
    play.addEventListener("click", function () { if (a.paused) { App.stopSpeech(); var p = a.play(); if (p && p.catch) p.catch(function () {}); } else a.pause(); });
    seek.addEventListener("input", function () { a.currentTime = Number(seek.value); paint(); });
    ["loadedmetadata", "timeupdate", "play", "pause", "ended"].forEach(function (e) { a.addEventListener(e, paint); });
    function leave() { a.pause(); window.removeEventListener("hashchange", leave); }
    window.addEventListener("hashchange", leave);
    paint();
  }

  App.pages.start = function (query) {
    cleanQr(query, "#/start");
    store("set", App.KEY.CHECKIN, farmDate()); // on this phone only (opens the passport next time); not counted
    var voice = App.C.farm.guide && t(App.C.farm.guide.voice);
    app.innerHTML =
      '<div class="start-hero">' +
      guideHero() +
      "<h1>" + ui("startTitle") + '</h1><p class="lead" id="s-text">' + ui("startText") + "</p></div>" +
      partyCard() +
      (voice ? meldiPlayer(voice) : listenButton("", "")) +
      '<p class="offline-ready" id="offline-ready" hidden></p>' +
      highlights() +
      ourStory() +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(App.C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + App.suitCard() + rows(App.C.passport.tips) + "</section>";
    // No bottom action button here: the Passport tab right below does the same.
    // "Saving for no-signal areas… 60%" → "Ready to use without signal". Staff can check this at reception.
    function offlineStatus() {
      var el = document.getElementById("offline-ready"), o = App.offline;
      if (!el) return window.removeEventListener("gudem-offline", offlineStatus);
      if (!o || !("serviceWorker" in navigator)) return;
      var ready = o.done >= o.total && !o.failed;
      el.hidden = false;
      el.className = "offline-ready" + (ready ? " ok" : "");
      var mb = (o.bytes / 1048576).toFixed(1);
      el.innerHTML = icon(ready ? "check" : "wifi-off") + "<span>" + (ready ? ui("offlineReady", { mb: mb }) : ui("offlineSaving", { n: Math.round(o.done / Math.max(1, o.total) * 100), mb: mb })) + "</span>";
    }
    window.addEventListener("gudem-offline", offlineStatus);
    offlineStatus();
    wireParty();
    if (voice) wireMeldiPlayer();
    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(App.C.ui.startTitle) }, { text: t(App.C.ui.startText), el: document.getElementById("s-text") }];
      app.querySelectorAll("[data-say]").forEach(function (el) { items.push({ text: el.textContent, el: el }); });
      toggleSpeak(items, voice); // his recording when there is one, otherwise the phone reads the text
    });
  };
})();
