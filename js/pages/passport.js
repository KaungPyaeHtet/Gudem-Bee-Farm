/* Honey Passport: the 7 stamps, the badge when all are found, how it works, tips. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, stamp = App.stamp, rows = App.rows, badgeCard = App.badgeCard;

  // Bee safety: one short row per label (danger / careful / gentle) with a small looping animation: the team's drawings
  // (passport.safety.levels.<k>.anim: hair cutting, finger nibbling) or, without one, our drawn scene (shy bee hiding),
  // the label and the bees (tap one to open its story). Few words on purpose: pictures do the explaining.
  // Texts: content.json passport.safety. Ends with the bee suit tip.
  var SCENE = {
    danger: '<svg class="sc-hair" viewBox="0 0 40 80" aria-hidden="true"><path d="M8 0 C14 20 2 40 10 80M18 0 C24 22 12 42 20 80M28 0 C34 20 22 44 30 80" fill="none" stroke="#5A3A22" stroke-width="3" stroke-linecap="round"/></svg>' +
      '<svg class="sc-cut" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2 C8 8 2 12 6 18" fill="none" stroke="#5A3A22" stroke-width="3" stroke-linecap="round"/></svg>' +
      '<svg class="sc-snap" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 L9 12 L3 15M21 9 L15 12 L21 15" fill="none" stroke="#B3261E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    careful: '<span class="sc-bang">!</span>',
    gentle: '<svg class="sc-door" viewBox="0 0 60 70" aria-hidden="true"><path d="M30 2 L57 17 L57 53 L30 68 L3 53 L3 17 Z" fill="#E9C46A" stroke="#2A2420" stroke-width="3"/><ellipse cx="30" cy="40" rx="9" ry="11" fill="#2A2420"/></svg>'
  };
  function safety() {
    var S = App.C.passport.safety || { levels: {} };
    var rows = ["danger", "careful", "gentle"].map(function (k) {
      var L = S.levels[k] || {}, bees = beesBySign().filter(function (b) { return (b.temper || "gentle") === k; });
      if (!bees.length) return "";
      var names = bees.map(function (b) {
        return '<a class="lvl-bee" href="#/bee/' + esc(b.id) + '">' + App.beePic(b) + '<i class="hx">' + esc(b.sign) + "</i><b>" + App.nm(t(b.short || b.name)) + "</b></a>";
      }).join("");
      // The team's drawn animations when there are some (several take turns), else our small drawn scene.
      var scene = L.anim && L.anim.length
        ? '<div class="scene scene-anim n' + L.anim.length + '" aria-hidden="true">' + L.anim.map(function (src) { return '<img src="' + esc(src) + '" alt="">'; }).join("") + "</div>"
        : '<div class="scene scene-' + k + '" aria-hidden="true">' + SCENE[k] + '<span class="sc-bee">' + App.beePic(bees[0]) + "</span></div>";
      return '<div class="lvl lvl-' + k + '">' + scene +
        '<div class="lvl-txt">' + App.temperChip({ temper: k }) + '<div class="lvl-bees">' + names + "</div></div></div>";
    }).join("");
    return '<section class="section safety" id="safety"><h2>' + icon("alert") + ui("safetyTitle") + "</h2>" +
      '<div class="panel safety-rows">' + rows + "</div>" + App.suitCard() + "</section>";
  }

  App.pages.passport = function () {
    var s = seen(), n = stampCount(), total = App.BEES.length;
    var cells = beesBySign().map(function (b, i) {
      var on = s.indexOf(b.id) !== -1;
      return '<a class="stamp-cell' + (on ? " on" : "") + '" href="#/bee/' + esc(b.id) + '" style="--d:' + (i * 60) + 'ms">' +
        (b.temper && b.temper !== "gentle" ? '<span class="cell-warn warn-' + esc(b.temper) + '" title="' + ui("temper_" + b.temper) + '">' + icon("alert") + "</span>" : "") +
        stamp(b, on) + '<span class="nm">' + App.nm(t(b.short || b.name)) + '</span><span class="hv">' + ui("hiveN", { n: esc(b.sign) }) + "</span></a>";
    }).join("");
    app.innerHTML =
      // 7/7: one short line, not a big card (the badge itself is on the Finish page, opened only by the FINISH sign).
      (complete() ? (App.store("get", App.KEY.FINISH)
        ? '<p class="finish-hint done">' + icon("check") + "<span><b>" + ui("badgeTitle") + "</b> · " + ui("badgeEarned", { date: App.niceDate(badgeDate()) }) + "</span></p>"
        : '<p class="finish-hint">' + App.art("qr") + "<span>" + ui("allFoundHint") + "</span></p>") : "") +
      // Passport "cover": the farm's black-and-gold look, with one honeycomb cell per bee found.
      '<div class="pp-cover"><div class="pp-cover-top"><img src="assets/logo-192.png" alt="" width="56" height="56">' +
        '<div><p class="pp-kicker">' + esc(t(App.C.farm.name)) + " · Bintan</p><h1>" + ui("passportTitle") + "</h1>" +
        '<p class="pp-sub">' + ui("passportSub") + "</p></div></div>" +
        '<div class="pp-progress" role="img" aria-label="' + ui("stampsOf", { n: n, total: total }) + '"><span class="pips">' +
          beesBySign().map(function (b) { return '<i class="' + (s.indexOf(b.id) !== -1 ? "on" : "") + '"></i>'; }).join("") +
        "</span><strong>" + n + "<small>/" + total + "</small></strong></div></div>" +
      // Mr Meldi's welcome stays one tap away for visitors who already checked in.
      (App.C.farm.guide && App.C.farm.guide.poster ? '<a class="meldi-card" href="#/start"><img src="' + esc(App.C.farm.guide.poster) + '" alt="">' +
        '<span><strong>' + ui("meldiCard") + "</strong><small>" + ui("meldiCardSub") + '</small></span><span class="play">' + icon("arrow-right") + "</span></a>" : "") +
      '<div class="stamp-grid">' + cells + "</div>" +
      safety() +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(App.C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + rows(App.C.passport.tips) + "</section>";
    // "Save my badge" only after the visitor has scanned the FINISH sign (gudem.finish); before that, no bottom button.
    if (App.store("get", App.KEY.FINISH)) {
      setActions('<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>");
      document.getElementById("save-badge").addEventListener("click", function () { App.saveBadge(); });
    }
  };
})();
