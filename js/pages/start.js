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

  App.pages.start = function (query) {
    cleanQr(query, "#/start");
    store("set", App.KEY.CHECKIN, farmDate());
    track("checkin");
    var voice = App.C.farm.guide && t(App.C.farm.guide.voice);
    app.innerHTML =
      '<div class="start-hero">' +
      guideHero() +
      "<h1>" + ui("startTitle") + '</h1><p class="lead" id="s-text">' + ui("startText") + "</p></div>" +
      listenButton(voice, voice ? ui("listenMeldi") : "") +
      '<p class="offline-ready" id="offline-ready" hidden></p>' +
      ourStory() +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(App.C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + App.suitCard() + rows(App.C.passport.tips) + "</section>" +
      App.credits();
    setActions('<a class="btn" href="#/passport">' + icon("hex") + ui("openPassport") + icon("arrow-right") + "</a>");
    // "Saving for no-signal areas… 60%" → "Ready to use without signal". Staff can check this at reception.
    function offlineStatus() {
      var el = document.getElementById("offline-ready"), o = App.offline;
      if (!el) return window.removeEventListener("gudem-offline", offlineStatus);
      if (!o || !("serviceWorker" in navigator)) return;
      var ready = o.done >= o.total && !o.failed;
      el.hidden = false;
      el.className = "offline-ready" + (ready ? " ok" : "");
      el.innerHTML = icon(ready ? "check" : "wifi-off") + "<span>" + (ready ? ui("offlineReady") : ui("offlineSaving", { n: Math.round(o.done / Math.max(1, o.total) * 100) })) + "</span>";
    }
    window.addEventListener("gudem-offline", offlineStatus);
    offlineStatus();
    var lb = document.getElementById("listen");
    if (lb) lb.addEventListener("click", function () {
      var items = [{ text: t(App.C.ui.startTitle) }, { text: t(App.C.ui.startText), el: document.getElementById("s-text") }];
      app.querySelectorAll("[data-say]").forEach(function (el) { items.push({ text: el.textContent, el: el }); });
      toggleSpeak(items, voice); // his recording when there is one, otherwise the phone reads the text
    });
  };
})();
