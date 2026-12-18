/* Finish page: what the FINISH QR sign at the exit opens (#/end?from=qr).
 * Rewarding at every stage: a rank that grows with the bees found, a honey jar that fills up, the 7 bees (found in
 * colour, missing ones faded and linked to the map), "What you learned" (one fun fact per bee met), and the badge at 7/7. */
(function () {
  "use strict";
  var fmt = App.fmt, app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, seen = App.seen, setActions = App.setActions, track = App.track, beesBySign = App.beesBySign, stampCount = App.stampCount, complete = App.complete, badgeDate = App.badgeDate, niceDate = App.niceDate, cleanQr = App.cleanQr, stamp = App.stamp, badgeCard = App.badgeCard;

  // Rank for the number of bees found (content.json "ranks": [{ min, title, text }], highest min that fits).
  // Ranks by bees found (content.json "ranks", min = bees needed). The last rank (Honey Expert) = every bee on show,
  // even when the owner switched a bee off (then there are fewer than 7 to find). A negative min counts from the end:
  // -1 = all bees but one ("Just one bee left!"), so the ranks stay right when the farm adds or hides a bee.
  function rankFor(n) {
    var R = App.C.ranks || [], r = null, total = App.BEES.length;
    if (complete() && R.length) return R[R.length - 1];
    R.slice(0, -1).forEach(function (x) { var m = x.min < 0 ? Math.max(1, total + x.min) : x.min; if (n >= m) r = x; });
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
  // The 7 bees: found ones in colour (tap = its story), missing ones faded with their hive number (no map link: hives move often).
  function beeLine(s) {
    return '<section class="section"><h2>' + icon("bee") + ui("yourBees") + '</h2><div class="bee-line">' +
      beesBySign().map(function (b) {
        var on = s.indexOf(b.id) !== -1;
        var inner = App.beePic(b) + (on ? "" : '<b class="hive-no">' + esc(b.sign) + "</b>") + "<small>" + App.nm(t(b.short || b.name)) + "</small>";
        return on ? '<a class="bee-dot on" href="#/bee/' + esc(b.id) + '">' + inner + "</a>" : '<span class="bee-dot">' + inner + "</span>";
      }).join("") + "</div></section>";
  }
  // One fun fact from each bee the visitor met (the story page tagged "Fun fact"), so the visit feels like learning.
  function learned(s) {
    var facts = beesBySign().filter(function (b) { return s.indexOf(b.id) !== -1; }).map(function (b) {
      var pg = (b.story || []).filter(function (p) { return p.tag && p.tag.en === "Fun fact"; })[0];
      return pg ? '<div class="fact-row">' + '<span class="fact-pic">' + App.beePic(b) + "</span><div><strong>" + App.nm(t(b.short || b.name)) + "</strong><p>" + esc(t(pg.text)) + "</p></div></div>" : "";
    }).join("");
    return facts ? '<section class="section"><h2>' + icon("bulb") + ui("youLearned") + '</h2><div class="panel">' + facts + "</div></section>" : "";
  }

  // Two one-tap questions under the badge: how was the visit, where are you from (content.json "feedback").
  // Counted anonymously like the other numbers: once per phone per day, no names or free text.
  function face(kind) {
    var mouth = kind === "great" ? "M14 27 Q24 36 34 27" : kind === "ok" ? "M15 30 L33 30" : "M15 33 Q24 25 33 33";
    var fill = kind === "great" ? "#F2B705" : kind === "ok" ? "#F6D77A" : "#E9D9B8";
    return '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="' + fill + '" stroke="#2A2420" stroke-width="3"/>' +
      '<circle cx="17" cy="19" r="2.8" fill="#2A2420"/><circle cx="31" cy="19" r="2.8" fill="#2A2420"/>' +
      '<path d="' + mouth + '" fill="none" stroke="#2A2420" stroke-width="3" stroke-linecap="round"/></svg>';
  }
  function feedback() {
    var F = App.C.feedback;
    if (!F) return "";
    var rate = App.store("get", App.KEY.RATE), from = App.store("get", App.KEY.FROM);
    var rates = F.rate.map(function (o) {
      return '<button type="button" class="fb-btn fb-rate' + (rate === o.id ? " on" : "") + '" data-rate="' + esc(o.id) + '"' + (rate ? " disabled" : "") + ">" + face(o.id) + "<span>" + esc(t(o.label)) + "</span></button>";
    }).join("");
    var froms = F.from.map(function (o) {
      return '<button type="button" class="fb-btn fb-from' + (from === o.id ? " on" : "") + '" data-from="' + esc(o.id) + '"' + (from ? " disabled" : "") + ">" + esc(t(o.label)) + "</button>";
    }).join("");
    return '<section class="section feedback" id="feedback">' +
      '<h2>' + ui("rateQ") + '</h2><div class="fb-row">' + rates + "</div>" +
      (rate ? '<p class="fb-thanks">' + icon("check") + ui("feedbackThanks") + "</p>" : "") +
      '<h2 style="margin-top:18px">' + ui("fromQ") + '</h2><div class="fb-row wrap">' + froms + "</div>" +
      (from ? '<p class="fb-thanks">' + icon("check") + ui("feedbackThanks") + "</p>" : "") + review() + "</section>";
  }

  // A link to the farm's own Google Maps listing (content.json farm.reviewUrl), so happy visitors help others find it.
  // Only a link: nothing is counted or sent. Empty reviewUrl = no button.
  function review() {
    var url = App.C.farm.reviewUrl;
    if (!url) return "";
    return '<p class="fb-review-ask">' + ui("reviewAsk") + "</p>" +
      '<a class="btn fb-review" href="' + esc(url) + '" target="_blank" rel="noopener">' + icon("pin") + ui("reviewButton") + "</a>";
  }
  function wireFeedback() {
    var box = document.getElementById("feedback");
    if (!box) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".fb-btn");
      if (!b || b.disabled) return;
      if (b.dataset.rate) { App.store("set", App.KEY.RATE, b.dataset.rate); track("rate", { value: b.dataset.rate }); }
      if (b.dataset.from) { App.store("set", App.KEY.FROM, b.dataset.from); track("from", { value: b.dataset.from }); }
      box.outerHTML = feedback();
      wireFeedback();
    });
  }

  App.pages.end = function (query) {
    // The Finish page opens only through the FINISH QR sign at the exit. Without that scan: back to the passport.
    if (cleanQr(query, "#/end")) App.store("set", App.KEY.FINISH, App.farmDate());
    if (!App.store("get", App.KEY.FINISH)) return App.go("#/passport");
    var n = stampCount(), total = App.BEES.length, s = seen(), done = complete();
    var missing = beesBySign().filter(function (b) { return s.indexOf(b.id) === -1; });
    app.innerHTML =
      '<h1 class="center" style="margin-top:4px">' + ui("endTitle") + "</h1>" +
      (done
        ? badgeCard(badgeDate())
        : rankCard(n, total)) +
      feedback() +
      beeLine(s) +
      learned(s) +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("finishGifts") + "</span></div>" +
      '<a class="row" href="https://instagram.com/' + esc(App.C.farm.instagram) + '" target="_blank" rel="noopener" style="text-decoration:none"><span class="bubble">' + icon("instagram") + "</span><span>@" + esc(App.C.farm.instagram) + "</span></a>" +
      "</div></section>";
    wireFeedback();
    // Everyone can save their badge picture; bees not found yet are greyed out on it.
    setActions('<button type="button" class="btn" id="save-badge">' + icon("hex") + ui("saveBadge") + "</button>");
    var sv = document.getElementById("save-badge");
    if (sv) sv.addEventListener("click", saveBadge);
  };

  // Draws the badge as a picture the visitor can keep (share sheet on phones, download elsewhere):
  // farm logo, medal, rank title, the 7 bee characters on honeycomb cells with their names, date.
  // Not all 7 found: the medal and the missing bees are greyed out (not unlocked yet), the title is the visitor's rank.
  function loadImg(src) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
      im.src = src;
    });
  }
  function saveBadge() {
    var bees = beesBySign(), s = seen(), done = complete(), n = stampCount(), total = bees.length, rank = rankFor(n);
    var srcs = ["assets/logo-192.png", "assets/illus/gift.svg"].concat(bees.map(function (b) { return b.gif || ""; }));
    Promise.all(srcs.map(function (s) { return s ? loadImg(s) : Promise.resolve(null); })).then(function (im) {
      var logo = im[0], medal = im[1], pics = im.slice(2);
      var W = 1080, H = 1350, cv = document.createElement("canvas"), x = cv.getContext("2d");
      cv.width = W; cv.height = H;
      var font = '"PingFang SC","Microsoft YaHei","Noto Sans",system-ui,sans-serif';
      function hexPath(cx, cy, r) {
        x.beginPath();
        for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i - Math.PI / 2; x[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
        x.closePath();
      }
      function text(s, cx, y, size, weight, color, maxW) { x.font = weight + " " + size + "px " + font; x.fillStyle = color; x.textAlign = "center"; x.fillText(s, cx, y, maxW || W - 160); }
      function round(x0, y0, w, h, r) { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }
      // background: cream with a faint honeycomb, gold frame
      x.fillStyle = "#FAF5E9"; x.fillRect(0, 0, W, H);
      x.strokeStyle = "rgba(233,178,26,.16)"; x.lineWidth = 2;
      for (var row = 0; row < 16; row++) for (var col = 0; col < 13; col++) { hexPath(col * 90 + (row % 2) * 45, row * 78, 50); x.stroke(); }
      round(40, 40, W - 80, H - 80, 48); x.fillStyle = "#FFFFFF"; x.fill(); x.lineWidth = 14; x.strokeStyle = "#E9B21A"; x.stroke();
      // header: logo + title
      if (logo) { round(W / 2 - 60, 80, 120, 120, 24); x.save(); x.clip(); x.drawImage(logo, W / 2 - 60, 80, 120, 120); x.restore(); }
      text(t(App.C.ui.passportTitle).toUpperCase(), W / 2, 250, 38, "800", "#8A5A00");
      // medal
      x.fillStyle = "#FFF1C2"; x.beginPath(); x.arc(W / 2, 420, 150, 0, Math.PI * 2); x.fill();
      function dim(on) { x.globalAlpha = on ? 1 : .3; if ("filter" in x) x.filter = on ? "none" : "grayscale(1)"; }
      if (!done) { x.fillStyle = "#EFEBE3"; x.beginPath(); x.arc(W / 2, 420, 150, 0, Math.PI * 2); x.fill(); }
      dim(done);
      if (medal) x.drawImage(medal, W / 2 - 150, 270, 300, 300);
      else { hexPath(W / 2, 420, 140); x.fillStyle = "#F2B705"; x.fill(); }
      dim(true);
      text(done ? t(App.C.ui.badgeTitle) : (rank ? t(rank.title) : ""), W / 2, 660, 92, "800", "#24190E");
      text(done ? t(App.C.ui.badgeText) : fmt(t(App.C.ui.endFound), { n: n, total: total }), W / 2, 722, 40, "600", "#4A3D2E");
      // The bees on honeycomb cells, in at most two rows (7 bees: 4 + 3, 8: 4 + 4, 9: 5 + 4 a little smaller...),
      // so the picture stays right when the farm adds or switches off a bee.
      var N = bees.length, per = Math.max(4, Math.ceil(N / 2)), rows = Math.ceil(N / per), first = Math.ceil(N / rows), sc = Math.min(1, 4 / per);
      bees.forEach(function (b, i) {
        var rowN = i < first ? 0 : 1, inRow = rowN ? N - first : first, k = rowN ? i - first : i;
        var cx = W / 2 + (k - (inRow - 1) / 2) * 220 * sc, cy = rows === 1 ? 900 : 850 + rowN * 185;
        var on = s.indexOf(b.id) !== -1;
        hexPath(cx, cy, 78 * sc); x.fillStyle = on ? "#FFE9A6" : "#EFEBE3"; x.fill(); x.lineWidth = 6; x.strokeStyle = on ? "#E9B21A" : "#CFC6B6"; x.stroke();
        dim(on);
        if (pics[i]) x.drawImage(pics[i], cx - 66 * sc, cy - 70 * sc, 132 * sc, 132 * sc);
        dim(true);
        text(t(b.short || b.name), cx, cy + 78 * sc + 28, Math.round(Math.max(20, 26 * sc)), "700", on ? "#24190E" : "#9A8F80", 210 * sc);
      });
      text(niceDate(badgeDate() || App.farmDate()), W / 2, 1222, 34, "600", "#6E6152");
      text(t(App.C.farm.name) + " · Bintan", W / 2, 1272, 38, "800", "#24190E");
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
    });
  }
  App.saveBadge = saveBadge; // also used by the passport's "Save my badge" button
})();
