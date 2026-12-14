/* Map: the farm's own map board. Shows only what the visitor picked (one pin, or dots). */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon;

  /* ---------- Map ----------
   * Clean by design: the farm's own map, plus ONLY the thing the visitor picked (one pin,
   * or a few dots when one thing is in several places). Everything is chosen from the lists below. */
  function mapItems() {
    var items = [];
    App.BEES.forEach(function (b) {
      var pts = b.spots && b.spots.length ? b.spots : [[b.mapX, b.mapY]];
      items.push({ key: "bee:" + b.id, icon: "bee", sign: b.sign, title: t(b.name), sub: b.scientific, pts: pts, href: "#/bee/" + b.id,
        spots: pts.length > 1 ? ui("spots", { n: pts.length }) : "" });
    });
    (App.C.places || []).forEach(function (pl) {
      items.push({ key: "place:" + pl.num, icon: pl.icon, num: pl.num, title: t(pl.name), sub: ui("boardNumber", { n: pl.num }), pts: [[pl.mapX, pl.mapY]], quick: pl.quick, quickLabel: t(pl.quickLabel || pl.name) });
    });
    return items;
  }

  App.pages.map = function (query) {
    var items = mapItems();
    var byKey = {}; items.forEach(function (it) { byKey[it.key] = it; });
    var sel = (query.place && byKey["place:" + query.place]) || (query.bee && byKey["bee:" + query.bee]) || null;

    function row(it) {
      var lead = it.key.indexOf("bee:") === 0 ? '<span class="sign-letter">' + esc(it.sign) + "</span>"
               : it.key.indexOf("place:") === 0 ? '<span class="num-dot place">' + esc(it.num) + "</span>"
               : '<span class="bubble">' + icon(it.icon) + "</span>";
      var label = esc(it.title);
      var end = it.spots ? '<span class="end muted small">' + it.spots + "</span>"
              : it.key.indexOf("place:") === 0 ? '<span class="end">' + icon(it.icon) + "</span>"
              : it.staff ? '<span class="end">' + icon("person") + "</span>" : "";
      return '<button type="button" class="row pick" data-key="' + esc(it.key) + '">' + lead + "<span>" + label + "</span>" + end + "</button>";
    }
    var quick = items.filter(function (it) { return it.quick; }).map(function (it) {
      return '<button type="button" class="quick" data-key="' + esc(it.key) + '">' + icon(it.icon) + "<span>" + esc(it.quickLabel) + "</span></button>";
    }).join("");

    app.innerHTML =
      (quick ? '<div class="quick-row">' + quick + "</div>" : "") +
      '<div class="map-wrap" id="map-wrap">' +
      '<div class="map-canvas" id="map-canvas"><img src="' + esc(App.C.farm.mapImage) + '" alt="' + ui("mapTitle") + '" id="map-img"><div id="pins"></div></div>' +
      '<div class="map-tools">' +
      '<button type="button" data-z="in" aria-label="' + ui("zoomIn") + '">' + icon("plus") + "</button>" +
      '<button type="button" data-z="out" aria-label="' + ui("zoomOut") + '">' + icon("minus") + "</button>" +
      '<button type="button" data-z="reset" aria-label="' + ui("zoomReset") + '">' + icon("reset") + "</button></div></div>" +
      '<div class="map-caption" id="map-caption" aria-live="polite"></div>' +
      '<section class="section"><h2>' + icon("bee") + ui("mapHives") + '</h2><div class="panel legend">' + items.filter(function (it) { return it.key.indexOf("bee:") === 0; }).map(row).join("") + "</div></section>" +
      '<section class="section"><h2>' + icon("pin") + ui("places") + '</h2><div class="panel legend">' + items.filter(function (it) { return it.key.indexOf("place:") === 0; }).map(row).join("") + "</div></section>";

    var zoom = setupMapZoom();
    function select(it, scroll) {
      sel = it;
      app.querySelectorAll("[data-key]").forEach(function (b) { b.classList.toggle("current", !!it && b.dataset.key === it.key); });
      var cap = document.getElementById("map-caption"), pins = document.getElementById("pins");
      if (!it) {
        pins.innerHTML = "";
        cap.innerHTML = '<span class="bubble">' + icon("hand") + '</span><span class="muted">' + ui("mapPick") + "</span>";
        zoom.overview();
        history.replaceState(null, "", "#/map");
        return;
      }
      var many = it.pts.length > 1;
      pins.innerHTML = it.pts.map(function (p) {
        return '<span class="' + (many ? "pin-dot" : "pin") + '" style="left:' + Number(p[0]) + "%;top:" + Number(p[1]) + '%">' + (many ? "" : icon(it.icon)) + "</span>";
      }).join("");
      cap.innerHTML = '<span class="bubble honey">' + icon(it.icon) + '</span><span class="cap-text"><strong>' + esc(it.title) + "</strong>" +
        '<span class="muted">' + esc(it.spots || it.sub) + "</span></span>" +
        (it.href ? '<a class="btn cap-go" href="' + esc(it.href) + '" aria-label="' + ui("open") + '">' + icon("arrow-right") + "</a>" : "");
      zoom.fit(it.pts);
      var k = it.key.split(":");
      history.replaceState(null, "", "#/map?" + k[0] + "=" + encodeURIComponent(k[1]));
      if (scroll) document.getElementById("map-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    app.querySelectorAll("[data-key]").forEach(function (b) {
      b.addEventListener("click", function () { select(byKey[b.dataset.key], true); });
    });
    zoom.ready(function () { select(sel, false); });
  };

  function setupMapZoom() {
    var wrap = document.getElementById("map-wrap"), canvas = document.getElementById("map-canvas"), img = document.getElementById("map-img");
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
      wrap.style.height = Math.round(Math.min(Math.max(h, window.innerHeight * 0.45), window.innerHeight * 0.6)) + "px";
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
    wrap.addEventListener("pointerdown", function (e) { if (e.target.closest(".map-tools")) return; pts.set(e.pointerId, local(e)); snapshot(); });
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
    if (img.complete && img.naturalWidth) onReady(); else img.addEventListener("load", onReady);
    window.addEventListener("resize", function onR() {
      if (!document.body.contains(wrap)) return window.removeEventListener("resize", onR);
      layout(); if (last) fit(last); else overview();
    });
    return { ready: function (cb) { if (isReady) cb(); else readyCbs.push(cb); }, fit: fit, overview: overview };
  }
})();
