/* Honey Passport: the 7 stamps, the badge when all are found, how it works, tips. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, stamp = App.stamp, rows = App.rows, badgeCard = App.badgeCard;

  // Bee safety card: for each label (gentle / careful / danger) what it means, what to do, and which bees
  // (tap a bee to open its story). Texts: content.json passport.safety. Ends with the bee suit tip.
  function safety() {
    var S = App.C.passport.safety || { levels: {} };
    var levels = ["danger", "careful", "gentle"].map(function (k) {
      var L = S.levels[k] || {};
      var bees = beesBySign().filter(function (b) { return (b.temper || "gentle") === k; }).map(function (b) {
        return '<a class="lvl-bee" href="#/bee/' + esc(b.id) + '">' + App.beePic(b) + "<span>" + esc(t(b.short || b.name)) + "</span><small>" + ui("hiveN", { n: esc(b.sign) }) + "</small></a>";
      }).join("");
      return '<div class="lvl lvl-' + k + '">' + App.temperChip({ temper: k }) +
        '<div class="lvl-bees">' + bees + "</div>" +
        (L.means ? '<p class="lvl-line"><b>' + ui("safetyMeans") + "</b>" + esc(t(L.means)) + "</p>" : "") +
        (L.do ? '<p class="lvl-line"><b>' + ui("safetyDo") + "</b>" + esc(t(L.do)) + "</p>" : "") + "</div>";
    }).join("");
    return '<section class="section safety" id="safety"><div class="safety-head">' + icon("alert") + "<div><h2>" + ui("safetyTitle") + "</h2>" +
      (S.intro ? "<p>" + esc(t(S.intro)) + "</p>" : "") + "</div></div>" + levels + App.suitCard() + "</section>";
  }

  App.pages.passport = function () {
    var s = seen(), n = stampCount(), total = App.BEES.length;
    var cells = beesBySign().map(function (b, i) {
      var on = s.indexOf(b.id) !== -1;
      return '<a class="stamp-cell' + (on ? " on" : "") + '" href="#/bee/' + esc(b.id) + '" style="--d:' + (i * 60) + 'ms">' +
        (b.temper && b.temper !== "gentle" ? '<span class="cell-warn warn-' + esc(b.temper) + '" title="' + ui("temper_" + b.temper) + '">' + icon("alert") + "</span>" : "") +
        stamp(b, on) + '<span class="nm">' + esc(t(b.short || b.name)) + '</span><span class="hv">' + ui("hiveN", { n: esc(b.sign) }) + "</span></a>";
    }).join("");
    app.innerHTML =
      (complete() ? badgeCard(badgeDate()) + '<p class="finish-hint">' + App.art("qr") + "<span>" + ui("endHint") + "</span></p>" : "") + // badge page: only via the FINISH QR sign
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
