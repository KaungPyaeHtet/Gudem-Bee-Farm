/* Finish page: what the FINISH QR sign at the exit opens (#/end?from=qr). Badge card or missing hives. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, track = App.track, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, niceDate = App.niceDate, cleanQr = App.cleanQr, stamp = App.stamp, badgeCard = App.badgeCard;

  App.pages.end = function (query) {
    cleanQr(query, "#/end");
    track("finish");
    var n = stampCount(), total = App.BEES.length, s = seen(), done = complete();
    if (done) track("badge");
    var missing = beesBySign().filter(function (b) { return s.indexOf(b.id) === -1; });
    app.innerHTML =
      '<h1 class="center" style="margin-top:4px">' + ui("endTitle") + "</h1>" +
      (done
        ? badgeCard(badgeDate()) +
          '<div class="panel reward"><div class="row"><span class="bubble honey">' + icon("gift") + "</span><strong>" + ui("badgeReward") + "</strong></div></div>"
        : '<div class="end-count"><span class="stamp on big-count"><b>' + n + "/" + total + "</b></span><p class=\"lead\">" + ui("endFound", { n: n, total: total }) + "</p></div>" +
          '<section class="section"><h2>' + icon("hex") + ui("endMissing") + '</h2><div class="panel">' +
          missing.map(function (b) {
            return '<a class="row" href="#/map?bee=' + esc(b.id) + '" style="text-decoration:none">' + stamp(b, false, "sm") + "<span>" + esc(t(b.short || b.name)) + '</span><span class="end muted">' + icon("map") + "</span></a>";
          }).join("") + "</div></section>") +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("finishGifts") + "</span></div>" +
      '<a class="row" href="#/shop" style="text-decoration:none"><span class="bubble">' + icon("jar") + "</span><strong>" + ui("shopShort") + '</strong><span class="end">' + icon("arrow-right") + "</span></a>" +
      '<a class="row" href="https://instagram.com/' + esc(App.C.farm.instagram) + '" target="_blank" rel="noopener" style="text-decoration:none"><span class="bubble">' + icon("instagram") + "</span><span>@" + esc(App.C.farm.instagram) + "</span></a>" +
      "</div></section>";
    setActions(done
      ? '<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>"
      : '<a class="btn" href="#/passport">' + icon("hex") + ui("myPassport") + "</a>");
    var sv = document.getElementById("save-badge");
    if (sv) sv.addEventListener("click", saveBadge);
  };

  // Draws the badge as a picture the visitor can keep (share sheet on phones, download elsewhere).
  function saveBadge() {
    var W = 1080, H = 1350, cv = document.createElement("canvas"), x = cv.getContext("2d");
    cv.width = W; cv.height = H;
    var font = '"PingFang SC","Microsoft YaHei","Noto Sans",system-ui,sans-serif';
    function hex(cx, cy, r, fill) {
      x.beginPath();
      for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i - Math.PI / 2; x[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
      x.closePath(); x.fillStyle = fill; x.fill();
    }
    function text(s, y, size, weight, color) { x.font = weight + " " + size + "px " + font; x.fillStyle = color; x.textAlign = "center"; x.fillText(s, W / 2, y, W - 120); }
    x.fillStyle = "#FAF7F0"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#FFFFFF"; x.fillRect(60, 60, W - 120, H - 120);
    text(t(App.C.ui.passportTitle).toUpperCase(), 170, 40, "800", "#8A5A00");
    hex(W / 2, 430, 210, "#F2B705");
    x.strokeStyle = "#24190E"; x.lineWidth = 34; x.lineCap = "round"; x.lineJoin = "round";
    x.beginPath(); x.moveTo(W / 2 - 90, 435); x.lineTo(W / 2 - 25, 500); x.lineTo(W / 2 + 100, 365); x.stroke();
    text(t(App.C.ui.badgeTitle), 760, 96, "800", "#24190E");
    text(t(App.C.ui.badgeText), 840, 44, "600", "#24190E");
    beesBySign().forEach(function (b, i) { var cx = W / 2 + (i - 3) * 120; hex(cx, 990, 52, (b.look && b.look.body) || "#2A2420"); });
    x.strokeStyle = "#F2B705"; x.lineWidth = 6;
    text(niceDate(badgeDate()), 1140, 40, "600", "#6E6152");
    text(t(App.C.farm.name) + " · Bintan", 1200, 40, "700", "#24190E");
    cv.toBlob(function (blob) {
      if (!blob) return;
      var file = window.File ? new File([blob], "gudem-honey-badge.png", { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: t(App.C.ui.badgeTitle) }).catch(function () {});
      } else {
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "gudem-honey-badge.png";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }
    }, "image/png");
  }
})();
