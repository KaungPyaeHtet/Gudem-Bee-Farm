/* Start page: what the START QR sign at the entrance opens (#/start?from=qr). Checks the visitor in.
 * Mr Meldi welcomes them: his looping video (farm.guide.video) and his recorded voice (farm.guide.voice). */
(function () {
  "use strict";
  var esc = App.esc, guideHero = App.guideHero, app = App.app, store = App.store, t = App.t, ui = App.ui, icon = App.icon, bee = App.bee, setActions = App.setActions, farmDate = App.farmDate, track = App.track, toggleSpeak = App.toggleSpeak, listenButton = App.listenButton, beeArt = App.beeArt, cleanQr = App.cleanQr, rows = App.rows;

  // "Our story": a short history of the farm (content.json "about"), right under Mr Meldi's welcome.
  function ourStory() {
    var A = App.C.about;
    if (!A) return "";
    return '<section class="section about"><h2>' + icon("book") + esc(t(A.title)) + "</h2>" +
      '<blockquote class="about-quote">' + esc(t(A.quote)) + "</blockquote>" + rows(A.points) + "</section>";
  }

  // Mr Meldi's recorded welcome (about 2.5 min): play / pause, a bar to jump anywhere, 10 s back and forward, time left.
  // Not saved in advance (it is played at reception, on Wi-Fi), so only its length is fetched until someone taps play.
  function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function meldiPlayer(src) {
    var g = App.C.farm.guide || {};
    return '<div class="meldi-player" id="meldi-player"><audio id="meldi-audio" preload="metadata" src="' + esc(src) + '"></audio>' +
      '<button type="button" class="mp-play" id="mp-play" aria-pressed="false" aria-label="' + ui("listenMeldi") + '">' + icon("play") + "</button>" +
      '<div class="mp-body"><p class="mp-title">' + (g.poster ? '<img src="' + esc(g.poster) + '" alt="">' : "") + "<span>" + ui("listenMeldi") + "</span></p>" +
        '<div class="mp-row"><button type="button" class="mp-skip" id="mp-back" aria-label="' + ui("back10") + '">−10</button>' +
        '<input type="range" id="mp-seek" min="0" max="0" step="1" value="0" aria-label="' + ui("listenMeldi") + '">' +
        '<button type="button" class="mp-skip" id="mp-fwd" aria-label="' + ui("fwd10") + '">+10</button></div>' +
        '<p class="mp-time"><span id="mp-now">0:00</span><span id="mp-len">--:--</span></p></div></div>';
  }
  function wireMeldiPlayer() {
    var a = document.getElementById("meldi-audio"), play = document.getElementById("mp-play"), seek = document.getElementById("mp-seek");
    var now = document.getElementById("mp-now"), len = document.getElementById("mp-len");
    function paint() {
      var d = isFinite(a.duration) ? a.duration : 0;
      seek.max = Math.floor(d); seek.value = Math.floor(a.currentTime);
      seek.style.setProperty("--p", d ? (a.currentTime / d * 100) + "%" : "0%");
      now.textContent = fmtTime(a.currentTime); len.textContent = d ? fmtTime(d) : "--:--";
      var on = !a.paused && !a.ended;
      play.setAttribute("aria-pressed", on ? "true" : "false");
      play.setAttribute("aria-label", on ? ui("pauseMeldi") : ui("listenMeldi"));
      play.innerHTML = icon(on ? "pause" : "play");
      document.getElementById("meldi-player").classList.toggle("on", on);
    }
    play.addEventListener("click", function () { if (a.paused) { App.stopSpeech(); var p = a.play(); if (p && p.catch) p.catch(function () {}); } else a.pause(); });
    seek.addEventListener("input", function () { a.currentTime = Number(seek.value); paint(); });
    document.getElementById("mp-back").addEventListener("click", function () { a.currentTime = Math.max(0, a.currentTime - 10); paint(); });
    document.getElementById("mp-fwd").addEventListener("click", function () { a.currentTime = Math.min(a.duration || 0, a.currentTime + 10); paint(); });
    ["loadedmetadata", "timeupdate", "play", "pause", "ended"].forEach(function (e) { a.addEventListener(e, paint); });
    function leave() { a.pause(); window.removeEventListener("hashchange", leave); }
    window.addEventListener("hashchange", leave);
    paint();
  }

  App.pages.start = function (query) {
    cleanQr(query, "#/start");
    store("set", App.KEY.CHECKIN, farmDate());
    track("checkin");
    var voice = App.C.farm.guide && t(App.C.farm.guide.voice);
    app.innerHTML =
      '<div class="start-hero">' +
      guideHero() +
      "<h1>" + ui("startTitle") + '</h1><p class="lead" id="s-text">' + ui("startText") + "</p></div>" +
      (voice ? meldiPlayer(voice) : listenButton("", "")) +
      '<p class="offline-ready" id="offline-ready" hidden></p>' +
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
    if (voice) wireMeldiPlayer();
    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(App.C.ui.startTitle) }, { text: t(App.C.ui.startText), el: document.getElementById("s-text") }];
      app.querySelectorAll("[data-say]").forEach(function (el) { items.push({ text: el.textContent, el: el }); });
      toggleSpeak(items, voice); // his recording when there is one, otherwise the phone reads the text
    });
  };
})();
