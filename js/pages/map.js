/* Map: our own drawn map of the farm (traced from the farm's sign board), with clear markers only:
 * every bee as its cartoon character with its hive number, and picture markers for the places.
 * Tap a marker (or a quick button / grid below) to see its name and open it. Pinch, drag and +/- to zoom.
 * Positions: bees[].mapX/mapY (and spots), places[].mapX/mapY, in % of the map (same as the sign photo).
 * "Farm sign photo" switches to the photo of the real board (assets/map.webp, loaded only when asked). */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon;
  var W = 1155, H = 895; // map size (same proportions as the farm sign photo)

  function items() {
    var list = [];
    App.beesBySign().forEach(function (b) {
      list.push({ key: "bee:" + b.id, kind: "bee", b: b, x: b.mapX, y: b.mapY, title: t(b.short || b.name), sub: App.ui("hiveN", { n: esc(b.sign) }) + " · " + App.nm(b.scientific),
        spots: b.spots && b.spots.length > 1 ? b.spots : null, href: "#/bee/" + b.id });
    });
    (App.C.places || []).forEach(function (pl) {
      list.push({ key: "place:" + pl.num, kind: "place", art: pl.icon, x: pl.mapX, y: pl.mapY, title: t(pl.name), sub: pl.note ? esc(t(pl.note)) : "", quick: pl.quick, quickLabel: t(pl.quickLabel || pl.name) });
    });
    return list;
  }

  // The drawn farm: ground, road and fence, entrance, paths, trees, the small Itama hives. Coordinates in map pixels.
  function drawing() {
    function tree(x, y, r) {
      return '<g><rect x="' + (x - 3) + '" y="' + y + '" width="6" height="' + (r * 1.2) + '" rx="2" fill="#7A5230"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#6FAE58"/><circle cx="' + (x - r * .35) + '" cy="' + (y - r * .3) + '" r="' + (r * .55) + '" fill="#86C36B"/></g>';
    }
    var trees = [[120, 175, 30], [215, 115, 26], [290, 90, 24], [410, 95, 24], [520, 85, 26], [640, 100, 24], [780, 95, 26], [890, 170, 30], [990, 250, 28],
      [75, 300, 30], [100, 420, 30], [1000, 420, 28], [990, 560, 28], [110, 560, 26], [620, 470, 22], [900, 650, 30], [1020, 660, 26], [560, 640, 24]];
    var fence = "";
    for (var fx = 40; fx <= 1110; fx += 26) { if (fx > 455 && fx < 555) continue; fence += '<rect x="' + fx + '" y="735" width="12" height="46" rx="3" fill="#B98552" stroke="#7A5230" stroke-width="2"/>'; }
    var hives = "";
    App.BEES.forEach(function (b) { (b.spots || []).forEach(function (p) {
      hives += '<g transform="translate(' + (p[0] / 100 * W) + " " + (p[1] / 100 * H) + ')"><ellipse rx="13" ry="16" fill="#F2B705" stroke="#2A2420" stroke-width="2.5"/><circle r="4" cy="2" fill="#2A2420"/></g>';
    }); });
    return '<svg id="map-art" class="map-art" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' +
      '<rect width="' + W + '" height="' + H + '" fill="#F6EFD9"/>' +
      '<path d="M55 230C70 140 170 95 225 40L420 70 640 45 760 78 900 95 985 140 1090 310 1110 520 1095 735H45C25 600 20 420 55 230Z" fill="#BFE3B4" stroke="#8CC47E" stroke-width="6"/>' +
      // paths
      '<g fill="none" stroke="#FBF5E3" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M505 790V300"/><path d="M445 375H665"/><path d="M505 480H300L255 455"/><path d="M505 565H380"/><path d="M505 300H440"/>' +
        '<path d="M860 520C800 520 790 560 790 620S740 690 690 690"/></g>' +
      // road and fence
      '<rect y="800" width="' + W + '" height="95" fill="#4D6E6A"/><path d="M0 848H' + W + '" stroke="#fff" stroke-width="5" stroke-dasharray="30 26"/>' +
      fence +
      trees.map(function (tr) { return tree(tr[0], tr[1], tr[2]); }).join("") +
      hives +
      // compass
      '<g transform="translate(70 70)"><circle r="34" fill="#fff" stroke="#2A2420" stroke-width="3"/><path d="M0 -26L8 0 0 26-8 0Z" fill="#2A2420"/><path d="M0 -26L8 0H-8Z" fill="#D9473B"/>' +
        '<text y="-38" text-anchor="middle" font-size="22" font-weight="900" fill="#2A2420" font-family="system-ui,sans-serif">N</text></g>' +
      "</svg>";
  }

  App.pages.map = function (query) {
    var list = items(), byKey = {};
    list.forEach(function (it) { byKey[it.key] = it; });
    var sel = (query.place && byKey["place:" + query.place]) || (query.bee && byKey["bee:" + query.bee]) || null;

    var markers = list.map(function (it) {
      var inner = it.kind === "bee" ? App.beePic(it.b) + '<b class="mk-no">' + esc(it.b.sign) + "</b>" : App.art(it.art);
      return '<button type="button" class="mk mk-' + it.kind + '" data-key="' + esc(it.key) + '" style="left:' + Number(it.x) + "%;top:" + Number(it.y) + '%" aria-label="' + esc(it.title) + '">' + inner + "</button>";
    }).join("");
    var quick = list.filter(function (it) { return it.quick; }).map(function (it) {
      return '<button type="button" class="quick" data-key="' + esc(it.key) + '">' + App.art(it.art) + "<span>" + esc(it.quickLabel) + "</span></button>";
    }).join("");
    var beeGrid = list.filter(function (it) { return it.kind === "bee"; }).map(function (it) {
      return '<button type="button" class="pick-cell" data-key="' + esc(it.key) + '">' + App.beePic(it.b) + '<b class="mk-no">' + esc(it.b.sign) + "</b><span>" + (it.kind === "bee" ? App.nm(it.title) : esc(it.title)) + "</span></button>";
    }).join("");
    var placeGrid = list.filter(function (it) { return it.kind === "place"; }).map(function (it) {
      return '<button type="button" class="pick-cell" data-key="' + esc(it.key) + '">' + App.art(it.art) + "<span>" + esc(it.title) + "</span></button>";
    }).join("");

    app.innerHTML =
      '<div class="quick-row">' + quick + "</div>" +
      '<div class="map-wrap" id="map-wrap">' +
        '<div class="map-canvas" id="map-canvas">' + drawing() +
          '<span class="mk-gate" style="left:44%;top:86%">' + icon("walk") + "<span>" + ui("entrance") + "</span></span>" +
          '<div id="pins">' + markers + "</div></div>" +
        '<div class="map-tools">' +
          '<button type="button" id="map-photo-btn" aria-pressed="false">' + icon("map") + "<span>" + ui("signPhoto") + "</span></button>" +
          '<button type="button" data-z="in" aria-label="' + ui("zoomIn") + '">' + icon("plus") + "</button>" +
          '<button type="button" data-z="out" aria-label="' + ui("zoomOut") + '">' + icon("minus") + "</button></div></div>" +
      '<div class="map-caption" id="map-caption" aria-live="polite"></div>' +
      '<section class="section"><h2>' + icon("bee") + ui("mapHives") + '</h2><div class="pick-grid">' + beeGrid + "</div></section>" +
      '<section class="section"><h2>' + icon("pin") + ui("places") + '</h2><div class="pick-grid">' + placeGrid + "</div></section>";

    var zoom = setupMapZoom();
    function select(it, scroll) {
      sel = it;
      app.querySelectorAll("[data-key]").forEach(function (b) { b.classList.toggle("current", !!it && b.dataset.key === it.key); });
      app.querySelector("#pins").classList.toggle("has-sel", !!it);
      // Bees with several hives (Itama): ring every hive.
      app.querySelectorAll(".spot-ring").forEach(function (r) { r.remove(); });
      if (it && it.spots) it.spots.forEach(function (p) {
        app.querySelector("#pins").insertAdjacentHTML("afterbegin", '<span class="spot-ring" style="left:' + Number(p[0]) + "%;top:" + Number(p[1]) + '%"></span>');
      });
      var cap = document.getElementById("map-caption");
      if (!it) {
        cap.innerHTML = '<span class="cap-hint">' + App.art("hand") + "<span>" + ui("mapPick") + "</span></span>";
        zoom.overview(); history.replaceState(null, "", "#/map");
        return;
      }
      cap.innerHTML = '<span class="cap-pic">' + (it.kind === "bee" ? App.beePic(it.b) : App.art(it.art)) + '</span><span class="cap-text"><strong>' + (it.kind === "bee" ? App.nm(it.title) : esc(it.title)) + "</strong>" +
        (it.sub ? '<span class="muted">' + it.sub + "</span>" : "") + (it.spots ? '<span class="muted">' + ui("spots", { n: it.spots.length }) + "</span>" : "") + "</span>" +
        (it.href ? '<a class="btn cap-go" href="' + esc(it.href) + '">' + ui("open") + icon("arrow-right") + "</a>" : "");
      zoom.fit(it.spots || [[it.x, it.y]]);
      var k = it.key.split(":");
      history.replaceState(null, "", "#/map?" + k[0] + "=" + encodeURIComponent(k[1]));
      if (scroll) document.getElementById("map-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    app.querySelectorAll("[data-key]").forEach(function (b) {
      b.addEventListener("click", function () { var it = byKey[b.dataset.key]; select(sel === it && b.classList.contains("mk") ? null : it, !b.classList.contains("mk")); });
    });
    // The real farm sign, only downloaded when asked.
    var photoBtn = document.getElementById("map-photo-btn"), photo = null;
    photoBtn.addEventListener("click", function () {
      var on = photoBtn.getAttribute("aria-pressed") !== "true";
      if (on && !photo) {
        photo = document.createElement("img");
        photo.id = "map-photo"; photo.className = "map-photo"; photo.alt = t(App.C.ui.mapTitle); photo.src = App.C.farm.mapImage;
        photo.addEventListener("error", function () { photo.hidden = true; photoBtn.setAttribute("aria-pressed", "false"); });
        document.getElementById("map-art").after(photo);
      }
      if (photo) photo.hidden = !on;
      photoBtn.setAttribute("aria-pressed", String(on));
    });
    zoom.ready(function () { select(sel, false); });
  };

  function setupMapZoom() {
    var wrap = document.getElementById("map-wrap"), canvas = document.getElementById("map-canvas"), art = document.getElementById("map-art");
    var scale = 1, x = 0, y = 0, minS = 1, maxS = 4, pts = new Map(), start = null;
    function clamp() {
      scale = Math.min(Math.max(scale, minS), maxS);
      var w = canvas.offsetWidth * scale, h = canvas.offsetHeight * scale, W = wrap.clientWidth, H = wrap.clientHeight;
      x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x));
      y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
    }
    function apply() {
      clamp();
      canvas.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
      canvas.style.setProperty("--inv", String(1 / scale)); // pins keep the same size at any zoom
    }
    function animate() { canvas.style.transition = "transform .35s ease"; setTimeout(function () { canvas.style.transition = ""; }, 400); }
    function zoomAt(ns, cx, cy) { var k = Math.min(Math.max(ns, minS), maxS) / scale; x = cx - (cx - x) * k; y = cy - (cy - y) * k; scale *= k; apply(); }
    function layout() {
      // Map fills the frame (no empty bands); frame is at least 45% of the screen tall on phones.
      canvas.style.width = wrap.clientWidth + "px";
      var h = canvas.offsetHeight;
      wrap.style.height = Math.round(Math.min(h, window.innerHeight * 0.7)) + "px"; // the whole farm fits at first
      minS = Math.max(1, wrap.clientHeight / Math.max(1, h));
    }
    var last = null;
    function overview() { scale = minS; x = (wrap.clientWidth - canvas.offsetWidth * scale) / 2; y = 0; animate(); apply(); last = null; }
    function fit(points) {
      last = points;
      var cw = canvas.offsetWidth, ch = canvas.offsetHeight, W = wrap.clientWidth, H = wrap.clientHeight;
      var xs = points.map(function (p) { return p[0] / 100 * cw; }), ys = points.map(function (p) { return p[1] / 100 * ch; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var pad = 70;
      var s = Math.min(W / (x1 - x0 + 2 * pad), H / (y1 - y0 + 2 * pad), 2.2);
      scale = Math.max(s, minS);
      x = W / 2 - (x0 + x1) / 2 * scale;
      y = H / 2 - (y0 + y1) / 2 * scale + (points.length === 1 ? 20 : 0); // leave room for the pin above a single spot
      animate(); apply();
    }
    function local(e) { var r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function snapshot() {
      var a = Array.from(pts.values());
      if (!a.length) { start = null; return; }
      var mid = a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 } : a[0];
      start = { x: x, y: y, scale: scale, mid: mid, dist: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0, n: a.length };
    }
    wrap.addEventListener("pointerdown", function (e) { if (e.target.closest(".map-tools") || e.target.closest(".mk")) return; pts.set(e.pointerId, local(e)); snapshot(); });
    wrap.addEventListener("pointermove", function (e) {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, local(e));
      var a = Array.from(pts.values());
      if (a.length >= 2 && start.n >= 2) {
        var mid = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        scale = Math.min(Math.max(start.scale * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / (start.dist || 1), minS), maxS);
        var k = scale / start.scale;
        x = mid.x - (start.mid.x - start.x) * k; y = mid.y - (start.mid.y - start.y) * k;
      } else { x = start.x + (a[0].x - start.mid.x); y = start.y + (a[0].y - start.mid.y); }
      apply();
    });
    function up(e) { pts.delete(e.pointerId); snapshot(); }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { wrap.addEventListener(ev, up); });
    wrap.addEventListener("wheel", function (e) { e.preventDefault(); var p = local(e); zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y); }, { passive: false });
    wrap.querySelectorAll("[data-z]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cx = wrap.clientWidth / 2, cy = wrap.clientHeight / 2;
        animate();
        if (b.dataset.z === "in") zoomAt(scale * 1.4, cx, cy); else if (b.dataset.z === "out") zoomAt(scale / 1.4, cx, cy); else if (last) fit(last); else overview();
      });
    });
    var readyCbs = [], isReady = false;
    function onReady() { layout(); overview(); isReady = true; readyCbs.splice(0).forEach(function (cb) { cb(); }); }
    setTimeout(onReady, 0); // the drawn map is ready at once (no image to wait for)
    window.addEventListener("resize", function onR() {
      if (!document.body.contains(wrap)) return window.removeEventListener("resize", onR);
      layout(); if (last) fit(last); else overview();
    });
    return { ready: function (cb) { if (isReady) cb(); else readyCbs.push(cb); }, fit: fit, overview: overview };
  }
})();
