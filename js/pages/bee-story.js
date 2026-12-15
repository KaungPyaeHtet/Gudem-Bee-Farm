/* Bee story player: what each HIVE QR sign opens (#/bee/<id>?from=qr).
 * Only the story, one page at a time, at the visitor's own pace. Pages come from content.json bees[].story:
 *   { "title": {en,id,zh}, "tag": {en,id,zh}, "photo": "bee" | {src,credit,license,link,fit}, "suit": true, "gif": "...", "text": {en,id,zh}, "voice": {en,id,zh} }
 * - No photo: the bee's GIF fills the stage, speaking through the bubble.
 * - With a photo: the real photo fills the stage and the bee GIF sits small in the corner, "presenting" it.
 * - "suit": true adds the bee suit card (used once per careful/danger bee, on its visitor tip page).
 * Until the farm adds pages, empty template pages are shown. */
(function () {
  "use strict";
  var app = App.app, store = App.store, esc = App.esc, t = App.t, fmt = App.fmt, ui = App.ui, icon = App.icon, markSeen = App.markSeen, bee = App.bee, setActions = App.setActions, track = App.track, stopSpeech = App.stopSpeech, toggleSpeak = App.toggleSpeak, complete = App.complete, badgeDate = App.badgeDate, cleanQr = App.cleanQr;

  var TEMPLATE_PAGES = 4;
  var voiceTurn = 0;
  var KEY_OFF = "gudem.voiceOff"; // "1" = the visitor tapped Stop: voices do not start by themselves

  // Full-screen view of a photo (tap anywhere to close), so visitors can see every detail.
  function photoViewer(b, photo) {
    var v = document.createElement("div");
    v.className = "photo-viewer"; v.setAttribute("role", "dialog");
    v.innerHTML = '<img src="' + esc(photo.src) + '" alt="' + esc(t(b.name)) + '">' +
      "<p>" + App.withNames(t(b.name)) + " · <em>" + App.nm(b.scientific) + "</em><br><small>" + ui("photoBy", { name: photo.credit }) + " · " + esc(photo.license) + "</small></p>" +
      '<button type="button" class="btn quiet">' + icon("check") + ui("close") + "</button>";
    function close() { v.remove(); window.removeEventListener("hashchange", close); }
    v.addEventListener("click", close);
    window.addEventListener("hashchange", close);
    document.body.appendChild(v);
  }

  // "Taste my honey!" card: on the last story page of the bees the farm harvests (bees[].product).
  // If that honey is in the shop ("products"), the card shows its name and price and opens the shop;
  // otherwise (e.g. Canifrons) it only invites visitors to taste it fresh at the hive.
  function honeyCard(b) {
    var p = App.C.products.filter(function (x) { return x.id === b.product; })[0];
    var inner = App.art("jar") + "<span><strong>" + ui("tasteMyHoney") + "</strong>" +
      (p ? "<small>" + esc(t(p.name)) + (p.price ? " · " + esc(p.price) : "") + "</small>" : "") + "<small>" + ui("tasteAt") + "</small></span>";
    return p ? '<a class="honey-card" href="#/shop">' + inner + icon("arrow-right") + "</a>" : '<div class="honey-card">' + inner + "</div>";
  }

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
      '<header class="story-head"><a class="top-btn" href="#/passport" aria-label="' + ui("myPassport") + '">' + icon("arrow-left") + "</a>" +
        '<span class="hive-hex">' + esc(b.sign) + "</span>" +
        '<span class="story-title"><strong>' + App.nm(name) + "</strong><em>" + App.nm(b.scientific) + "</em></span>" +
        '<button type="button" class="lang-btn" id="st-lang" aria-label="' + ui("language") + '"><img class="top-art" src="assets/illus/globe.svg" alt=""><span>' + esc((App.lang || "en").toUpperCase()) + "</span></button></header>" +
      '<div class="story-meta">' + App.temperChip(b) + "</div>" +
      '<div class="story-bar" id="st-bar">' + pages.map(function () { return "<i></i>"; }).join("") + "</div>" +
      // The bee "speaks": its words sit in a speech bubble pointing down at it.
      '<div class="speech-bubble"><span class="story-tag" id="st-tag" hidden></span><strong class="story-h" id="st-h" hidden></strong><p class="story-text" id="st-text" aria-live="polite"></p>' +
        '<button type="button" class="voice-pill" id="voice-pill" hidden></button></div>' +
      '<div class="story-gif" id="st-gif"></div>' +
      '<div id="st-extra"></div>' +
      "</div>";

    function show(n) {
      stopSpeech();
      i = n;
      var pg = pages[i], gif = pg.gif || b.gif, text = t(pg.text);
      var photo = pg.photo === "bee" ? b.photo : pg.photo;
      var stage = document.getElementById("st-gif");
      stage.classList.toggle("has-media", !!gif);
      stage.classList.toggle("real", !!(photo && photo.src));
      stage.innerHTML = photo && photo.src
        ? '<button type="button" class="real-photo" id="st-real" aria-label="' + ui("realZoom") + '"><img class="' + (photo.fit === "contain" ? "contain" : "") + '" src="' + esc(photo.src) + '" alt="' + esc(t(b.name)) + '">' +
            '<span class="credit">' + esc(photo.credit) + " · " + esc(photo.license) + '</span><span class="zoom">' + icon("plus") + "</span></button>" +
            (b.gif ? '<span class="real-char">' + App.media(b.gif, "") + "</span>" : "")
        : gif ? App.media(gif, name)
        : '<span class="placeholder">' + icon("bee", "xl") + "<span>" + ui("storyGifHere", { n: i + 1 }) + "</span></span>";
      var zoom = document.getElementById("st-real");
      if (zoom) zoom.addEventListener("click", function () { photoViewer(b, photo); });
      var honey = i === pages.length - 1 && b.product;
      document.getElementById("st-extra").innerHTML = (pg.suit ? App.suitCard() : "") + (honey ? honeyCard(b) : "");
      var head = document.getElementById("st-h");
      head.hidden = !pg.title; head.innerHTML = pg.title ? App.withNames(t(pg.title)) : "";
      var tag = document.getElementById("st-tag");
      tag.hidden = !pg.tag; tag.textContent = pg.tag ? t(pg.tag) : "";
      var tx = document.getElementById("st-text");
      tx.innerHTML = text ? App.withNames(text) : esc(fmt(t(App.C.ui.storyTextHere), { n: i + 1 }));
      tx.classList.toggle("placeholder-text", !text);
      document.querySelectorAll("#st-bar i").forEach(function (el, k) { el.className = k <= i ? "on" : ""; });
      history.replaceState(null, "", "#/bee/" + b.id + (i ? "?p=" + (i + 1) : ""));

      // The bee's voice: a big button inside the speech bubble. It plays by itself on every page with a recording,
      // unless the visitor tapped Stop (remembered until they tap Listen again). Phones block sound until the first
      // tap, so right after a QR scan the button pulses "Tap to hear me".
      var voice = t(pg.voice), last = i === pages.length - 1;
      voiceButton(voice);
      // Bottom bar: as few buttons as possible. Back (not on page 1), Next / Done.
      setActions(
        (i ? '<button type="button" class="btn quiet icon-only" id="st-prev" aria-label="' + ui("back") + '">' + icon("arrow-left") + "</button>" : "") +
        (last ? '<a class="btn" href="#/passport">' + icon("hex") + ui("seeStamps") + ' <span class="pill-count">' + App.stampCount() + "/" + App.BEES.length + "</span></a>"
              : '<button type="button" class="btn" id="st-next">' + ui("next") + icon("arrow-right") + "</button>"));
      var pv = document.getElementById("st-prev");
      if (pv) pv.addEventListener("click", function () { show(i - 1); });
      var nx = document.getElementById("st-next");
      if (nx) nx.addEventListener("click", function () { show(i + 1); });
    }
    function voiceButton(src) {
      var b = document.getElementById("voice-pill");
      b.hidden = !src;
      if (!src) return;
      function state(s) { // "play" | "tap" | "again" | "playing"
        b.className = "voice-pill " + s;
        var label = s === "playing" ? ui("voiceStop") : s === "tap" ? ui("voiceTap") : s === "again" ? ui("voiceAgain") : ui("voiceListen");
        b.innerHTML = (s === "playing" ? '<span class="bars"><i></i><i></i><i></i><i></i></span>' : icon("volume")) + "<span>" + label + "</span>";
        b.setAttribute("aria-pressed", s === "playing" ? "true" : "false");
      }
      var mine = ++voiceTurn; // a sound cancelled by turning the page must not change the new page's button
      function play() {
        state("playing");
        App.playVoice(src, function () { if (mine === voiceTurn) state("again"); })
          .catch(function () { if (mine === voiceTurn) state("tap"); });
      }
      b.onclick = function () {
        if (b.classList.contains("playing")) { stopSpeech(); store("set", KEY_OFF, "1"); state("play"); }
        else { store("set", KEY_OFF, ""); play(); }
      };
      if (store("get", KEY_OFF) === "1") state("play"); else play();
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
