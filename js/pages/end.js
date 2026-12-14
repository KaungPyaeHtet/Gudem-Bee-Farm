/* Finish page: what the FINISH QR sign at the exit opens (#/end?from=qr).
 * Rewarding at every stage: a rank that grows with the bees found, a honey jar that fills up, the 7 bees (found in
 * colour, missing ones faded and linked to the map), "What you learned" (one fun fact per bee met), and the badge at 7/7. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, track = App.track, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, niceDate = App.niceDate, cleanQr = App.cleanQr, stamp = App.stamp, badgeCard = App.badgeCard;

  // Rank for the number of bees found (content.json "ranks": [{ min, title, text }], highest min that fits).
  function rankFor(n) {
    var r = null;
    (App.C.ranks || []).forEach(function (x) { if (n >= x.min) r = x; });
    return r;
  }
  // A honey jar that fills up with each bee found (drawn here so it can show any level).
  function honeyJar(n, total) {
    var level = total ? n / total : 0, top = 34, bottom = 128, y = bottom - (bottom - top) * level;
    return '<svg class="honey-jar" viewBox="0 0 120 140" role="img" aria-label="' + n + "/" + total + '">' +
      '<defs><clipPath id="jar-in"><path d="M30 34h60c6 0 10 4 10 10v74c0 7-6 12-12 12H32c-6 0-12-5-12-12V44c0-6 4-10 10-10z"/></clipPath></defs>' +
      '<rect x="34" y="8" width="52" height="16" rx="5" fill="#7A4C20" stroke="#2A2420" stroke-width="3.5"/>' +
      '<path d="M30 28h60c6 0 12 5 12 12v78c0 9-7 16-16 16H34c-9 0-16-7-16-16V40c0-7 6-12 12-12z" fill="#FFF8E1" stroke="#2A2420" stroke-width="3.5"/>' +
      '<g clip-path="url(#jar-in)"><g class="honey-fill" style="--y:' + (bottom - y).toFixed(1) + 'px"><rect x="10" y="' + y.toFixed(1) + '" width="100" height="120" fill="#F2B705"/>' +
      '<path d="M10 ' + y.toFixed(1) + ' q12 -6 25 0 t25 0 t25 0 t25 0 v6 h-100z" fill="#FFD95A"/></g></g>' +
      '<path d="M32 44c-3 12-3 30 0 44" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>' +
      '<text x="60" y="96" text-anchor="middle" font-size="30" font-weight="900" fill="#2A2420" font-family="system-ui,sans-serif">' + n + "/" + total + "</text></svg>";
  }
  function rankCard(n, total) {
    var r = rankFor(n);
    return '<div class="rank-card">' + honeyJar(n, total) +
      '<div class="rank-text"><span class="rank-kicker">' + ui("yourRank") + "</span>" +
      "<strong>" + esc(r ? t(r.title) : "") + "</strong><p>" + esc(r ? t(r.text) : "") + "</p>" +
      '<p class="muted small">' + ui("endFound", { n: n, total: total }) + "</p></div></div>";
  }
  // The 7 bees: found ones in colour, missing ones faded with their hive number (tap = show on the map).
  function beeLine(s) {
    return '<section class="section"><h2>' + icon("bee") + ui("yourBees") + '</h2><div class="bee-line">' +
      beesBySign().map(function (b) {
        var on = s.indexOf(b.id) !== -1;
        return '<a class="bee-dot' + (on ? " on" : "") + '" href="' + (on ? "#/bee/" : "#/map?bee=") + esc(b.id) + '">' +
          App.beePic(b) + (on ? "" : '<b class="hive-no">' + esc(b.sign) + "</b>") + "<small>" + esc(t(b.short || b.name)) + "</small></a>";
      }).join("") + '</div><p class="muted small center">' + ui("tapMissing") + "</p></section>";
  }
  // One fun fact from each bee the visitor met (the story page tagged "Fun fact"), so the visit feels like learning.
  function learned(s) {
    var facts = beesBySign().filter(function (b) { return s.indexOf(b.id) !== -1; }).map(function (b) {
      var pg = (b.story || []).filter(function (p) { return p.tag && p.tag.en === "Fun fact"; })[0];
      return pg ? '<div class="fact-row">' + '<span class="fact-pic">' + App.beePic(b) + "</span><div><strong>" + esc(t(b.short || b.name)) + "</strong><p>" + esc(t(pg.text)) + "</p></div></div>" : "";
    }).join("");
    return facts ? '<section class="section"><h2>' + icon("bulb") + ui("youLearned") + '</h2><div class="panel">' + facts + "</div></section>" : "";
  }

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
        : rankCard(n, total)) +
      beeLine(s) +
      learned(s) +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("finishGifts") + "</span></div>" +
      '<a class="row" href="#/shop" style="text-decoration:none"><span class="bubble">' + icon("jar") + "</span><strong>" + ui("shopShort") + '</strong><span class="end">' + icon("arrow-right") + "</span></a>" +
      '<a class="row" href="https://instagram.com/' + esc(App.C.farm.instagram) + '" target="_blank" rel="noopener" style="text-decoration:none"><span class="bubble">' + icon("instagram") + "</span><span>@" + esc(App.C.farm.instagram) + "</span></a>" +
      "</div></section>";
    setActions(done
      ? '<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>"
      : '<a class="btn" href="#/passport">' + icon("hex") + ui("seeStamps") + "</a>");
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
