/* Print the 9 QR signs (staff only): START, hives 1-7, FINISH.
 * One poster per sheet (A5 portrait; also fine scaled up to A4). Everything is sized in "cqw"
 * (percent of the sign's width), so the screen preview and the printed sheet look the same. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, beesBySign = App.beesBySign, loadScript = App.loadScript;

  // One text in all three languages, each on its own line (visitors find their own language).
  function all3(v) {
    return App.C.languages.map(function (l) { return '<span lang="' + esc(l.code) + '">' + esc(v[l.code] || v.en) + "</span>"; }).join("");
  }

  function hexRow(current) { // "collect all 7": the 7 hive numbers, this sign's number highlighted
    return beesBySign().map(function (b) {
      return '<span class="hx' + (String(b.sign) === String(current) ? " on" : "") + '">' + esc(b.sign) + "</span>";
    }).join("");
  }

  function sign(g) {
    return '<article class="sign sign-' + g.kind + '">' +
      '<header class="sign-head"><img src="assets/logo-192.png" alt=""><span><strong>' + esc(t(App.C.farm.name)) + "</strong>" +
        "<small>" + esc(App.C.ui.passportTitle.en) + " · " + esc(App.C.ui.passportTitle.id) + " · " + esc(App.C.ui.passportTitle.zh) + "</small></span></header>" +
      (g.photo
        // Hive sign: real photo, hive number on one corner, the bee character popping out of the other.
        ? '<div class="sign-photo"><img class="real' + (g.photo.fit === "contain" ? " contain" : "") + '" src="' + esc(g.photo.src) + '" alt="">' +
            '<span class="credit">' + esc(g.photo.credit) + " · " + esc(g.photo.license) + "</span>" +
            '<div class="sign-mark">' + g.mark + "</div>" +
            (g.picture ? '<div class="sign-char">' + g.picture + "</div>" : "") + "</div>"
        : '<div class="sign-hero"><div class="sign-mark">' + g.mark + "</div>" +
            (g.picture ? '<div class="sign-pic">' + g.picture + "</div>" : "") + "</div>") +
      '<h2 class="sign-name">' + g.name + "</h2>" +
      (g.sci ? '<p class="sign-sci">' + esc(g.sci) + "</p>" : "") +
      (g.temper ? '<p class="sign-temper temper-' + esc(g.temper) + '">' + icon(g.temper === "gentle" ? "smile" : "alert") +
        "<span>" + App.C.languages.map(function (l) { var v = App.C.ui["temper_" + g.temper]; return esc(v[l.code] || v.en); }).join(" · ") + "</span></p>" : "") +
      '<div class="sign-qr-wrap"><div class="sign-qr" data-url="' + esc(g.url) + '"></div>' +
        '<div class="sign-cta">' + icon("qr") + '<div class="sign-say">' + all3(App.C.ui[g.say]) + "</div></div></div>" +
      '<footer class="sign-foot"><div class="hex-row">' + hexRow(g.number) + "</div>" +
        '<p>' + esc(App.C.ui.passportSub.en) + " · @" + esc(App.C.farm.instagram) + "</p></footer>" +
      "</article>";
  }

  App.pages.signs = function () {
    var base = location.href.split("#")[0];
    var guide = App.C.farm.guide || {};
    var guidePic = guide.poster ? '<img src="' + esc(guide.poster) + '" alt="">' : "";
    var start = { kind: "start", mark: icon("walk"), name: all3(App.C.ui.startLabel), picture: guidePic, say: "signStart", url: base + "#/start?from=qr", number: "" };
    var allBees = '<div class="bee-row">' + beesBySign().map(App.beePic).join("") + "</div>"; // the 7 characters to collect
    var finish = { kind: "end", mark: icon("gift"), name: all3(App.C.ui.endLabel), picture: allBees, say: "signEnd", url: base + "#/end?from=qr", number: "" };
    var hives = beesBySign().map(function (b) {
      return { kind: "hive", mark: '<b>' + esc(b.sign) + "</b>", number: b.sign, temper: b.temper, photo: b.photo && b.photo.src ? b.photo : null,
        picture: App.beePic(b),
        name: esc(t(b.short || b.name)), sci: b.scientific, say: "signHive", url: base + "#/bee/" + b.id + "?from=qr" };
    });

    app.innerHTML =
      '<div class="no-print"><h1>' + ui("signsTitle") + '</h1><p class="lead muted">' + ui("signsHint") + "</p>" +
      '<div class="stack" style="margin:16px 0 24px"><button type="button" class="btn" onclick="window.print()">' + icon("print") + ui("print") + "</button>" +
      '<a class="btn quiet" href="#/help">' + icon("arrow-left") + ui("back") + "</a></div></div>" +
      '<div class="sign-list">' + [start].concat(hives, [finish]).map(sign).join("") + "</div>";

    loadScript("assets/vendor/qrcode.js", function () {
      app.querySelectorAll(".sign-qr").forEach(function (el) {
        var q = qrcode(0, "Q"); // "Q" = still scans when a quarter of the code is dirty or wet
        q.addData(el.dataset.url); q.make();
        el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      });
    });
  };
})();
