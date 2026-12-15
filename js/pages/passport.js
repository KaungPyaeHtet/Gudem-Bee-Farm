/* Honey Passport: the 7 stamps, the badge when all are found, how it works, tips. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, stamp = App.stamp, rows = App.rows, badgeCard = App.badgeCard;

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
      // Bee safety: what the labels mean, and the bee suit.
      '<section class="section"><h2>' + icon("alert") + ui("safetyTitle") + '</h2><div class="panel safety-legend">' +
        ["gentle", "careful", "danger"].map(function (k) {
          var who = beesBySign().filter(function (b) { return (b.temper || "gentle") === k; }).map(function (b) { return esc(t(b.short || b.name)); }).join(", ");
          return '<div class="row">' + App.temperChip({ temper: k }) + '<span class="muted small">' + who + "</span></div>";
        }).join("") + "</div>" + App.suitCard() + "</section>" +
      '<section class="section"><h2>' + icon("route") + ui("howItWorks") + "</h2>" + rows(App.C.passport.steps) + "</section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("tipsTitle") + "</h2>" + rows(App.C.passport.tips) + "</section>";
    // "Save my badge" (download / share the badge picture) is always here; bees not found yet are greyed out on it.
    // "Save my badge" only after the visitor has scanned the FINISH sign (gudem.finish); before that, no bottom button.
    if (App.store("get", App.KEY.FINISH)) {
      setActions('<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>");
      document.getElementById("save-badge").addEventListener("click", function () { App.saveBadge(); });
    }
  };
})();
