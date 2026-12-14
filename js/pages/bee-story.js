/* Bee story player: what each HIVE QR sign opens (#/bee/<id>?from=qr). GIF + text + voice, page by page. */
(function () {
  "use strict";
  var app = App.app, store = App.store, esc = App.esc, t = App.t, fmt = App.fmt, ui = App.ui, icon = App.icon, markSeen = App.markSeen, bee = App.bee, setActions = App.setActions, track = App.track, stopSpeech = App.stopSpeech, toggleSpeak = App.toggleSpeak, complete = App.complete, badgeDate = App.badgeDate, cleanQr = App.cleanQr;

  /* Bee story player (what a hive QR code opens). Only the story: a GIF, a few lines of text and a voice,
   * page by page, at the visitor's own pace. Pages come from content.json bees[].story:
   *   { "gif": "assets/gif/itama-1.gif", "text": {en,id,zh}, "voice": "file.mp3" or {en,id,zh} }
   * Until the farm adds pages, empty template pages are shown. */
  var TEMPLATE_PAGES = 4;
  App.pages.bee = function (query, id) {
    var b = bee(id);
    if (!b) return App.go("#/passport");
    if (cleanQr(query, "#/bee/" + b.id)) markSeen(b.id); // scanning the sign = stamp in the passport
    track("scan", { bee: b.id });
    if (complete()) badgeDate();

    var pages = (b.story && b.story.length) ? b.story : Array.apply(null, Array(TEMPLATE_PAGES)).map(function () { return {}; });
    var i = Math.min(Math.max((parseInt(query && query.p, 10) || 1) - 1, 0), pages.length - 1);
    var name = t(b.short || b.name);

    app.innerHTML =
      '<div class="story">' +
      '<div class="story-top"><a class="top-btn" href="#/passport" aria-label="' + ui("myPassport") + '">' + icon("arrow-left") + "</a>" +
      '<span class="story-title">' + ui("hiveN", { n: esc(b.sign) }) + " · " + esc(name) + "</span>" +
      '<span class="story-count" id="st-count"></span>' +
      '<button type="button" class="lang-btn" id="st-lang" aria-label="' + ui("language") + '">' + icon("globe") + "<span>" + esc((App.lang || "en").toUpperCase()) + "</span></button></div>" +
      '<div class="story-bar" id="st-bar">' + pages.map(function () { return "<i></i>"; }).join("") + "</div>" +
      // The bee "speaks": its words sit in a speech bubble pointing down at it.
      '<div class="speech-bubble"><p class="story-text" id="st-text" aria-live="polite"></p></div>' +
      '<div class="story-gif" id="st-gif"></div>' +
      "</div>";

    function show(n) {
      stopSpeech();
      i = n;
      var pg = pages[i], gif = pg.gif || b.gif, text = t(pg.text);
      document.getElementById("st-count").textContent = (i + 1) + "/" + pages.length;
      document.getElementById("st-gif").classList.toggle("has-media", !!gif);
      document.getElementById("st-gif").innerHTML = gif
        ? App.media(gif, name)
        : '<span class="placeholder">' + icon("bee", "xl") + "<span>" + ui("storyGifHere", { n: i + 1 }) + "</span></span>";
      var tx = document.getElementById("st-text");
      tx.textContent = text || fmt(t(App.C.ui.storyTextHere), { n: i + 1 });
      tx.classList.toggle("placeholder-text", !text);
      document.querySelectorAll("#st-bar i").forEach(function (el, k) { el.className = k <= i ? "on" : ""; });
      history.replaceState(null, "", "#/bee/" + b.id + (i ? "?p=" + (i + 1) : ""));
      var voice = t(pg.voice), last = i === pages.length - 1;
      setActions(
        '<button type="button" class="btn quiet icon-only" id="st-prev" aria-label="' + ui("back") + '"' + (i ? "" : " disabled") + ">" + icon("arrow-left") + "</button>" +
        '<button type="button" class="btn listen" id="listen" aria-pressed="false"' + (voice ? "" : " disabled") + ">" + icon("volume") +
          "<span>" + (voice ? ui("listen") : ui("noVoiceYet")) + "</span></button>" +
        (last ? '<a class="btn icon-only" href="#/passport" aria-label="' + ui("myPassport") + '">' + icon("check") + "</a>"
              : '<button type="button" class="btn icon-only" id="st-next" aria-label="' + ui("next") + '">' + icon("arrow-right") + "</button>"));
      document.getElementById("st-prev").addEventListener("click", function () { if (i > 0) show(i - 1); });
      var nx = document.getElementById("st-next");
      if (nx) nx.addEventListener("click", function () { show(i + 1); });
      if (voice) document.getElementById("listen").addEventListener("click", function () { toggleSpeak([{ text: text }], voice); });
    }
    // One tap switches language (EN → ID → 中文), staying on the same page.
    document.getElementById("st-lang").addEventListener("click", function () {
      var codes = App.C.languages.map(function (l) { return l.code; });
      App.lang = codes[(codes.indexOf(App.lang) + 1) % codes.length]; store("set", App.KEY.LANG, App.lang);
      App.render();
    });
    // Swipe on the picture or text to turn the page.
    var sx = null, st = app.querySelector(".story");
    st.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    st.addEventListener("touchend", function (e) {
      if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (dx < -60 && i < pages.length - 1) show(i + 1); else if (dx > 60 && i > 0) show(i - 1);
    });
    show(i);
  };
})();
