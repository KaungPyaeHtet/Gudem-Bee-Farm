/* In-guide QR scanner: "Scan a QR sign" on the passport opens the camera full screen, reads the hive sign and goes
 * straight to that bee's story (with the stamp), so visitors never have to leave the guide.
 * - Android / Chrome: the phone's own BarcodeDetector.
 * - iPhone and others: assets/vendor/jsqr.js, loaded only when the scanner opens (then saved for offline).
 * Only Gudem Bee Farm signs are followed (#/start, #/bee/<id>, #/end with ?from=qr); any other code shows a message. */
(function () {
  "use strict";
  var ui = App.ui, icon = App.icon;
  var layer = null, stream = null, timer = null, detector = null;

  function loadJsQR(cb) {
    if (window.jsQR) return cb(true);
    var s = document.createElement("script");
    s.src = "assets/vendor/jsqr.js";
    s.onload = function () { cb(!!window.jsQR); };
    s.onerror = function () { cb(false); };
    document.head.appendChild(s);
  }

  // A Gudem sign holds the guide's own address with a page and ?from=qr. Returns the hash to open, or "".
  function gudemHash(text) {
    var m = String(text || "").match(/#\/(start|end|bee\/[a-z0-9-]+)\?from=qr$/);
    if (!m) return "";
    var site = (App.C.farm.siteUrl || "").replace(/\/$/, "");
    var here = location.origin;
    var ok = text.indexOf(site + "/") === 0 || text.indexOf(here + "/") === 0;
    if (!ok) return "";
    if (m[1].indexOf("bee/") === 0 && !App.bee(m[1].slice(4))) return "";
    return "#/" + m[1] + "?from=qr";
  }

  function close() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (layer) { layer.remove(); layer = null; }
    window.removeEventListener("hashchange", close);
  }

  function message(text) {
    var m = layer && layer.querySelector(".scan-msg");
    if (m) { m.textContent = text; m.hidden = false; }
  }

  function found(text) {
    var hash = gudemHash(text);
    if (!hash) { message(ui("scanNotOurs")); return false; }
    if (navigator.vibrate) navigator.vibrate(60);
    close();
    location.hash = hash;
    return true;
  }

  function loop(video, canvas, ctx) {
    if (!layer) return;
    var next = function () { timer = setTimeout(function () { loop(video, canvas, ctx); }, 250); };
    if (video.readyState < 2) return next();
    if (detector) {
      detector.detect(video).then(function (codes) {
        if (codes && codes.length && found(codes[0].rawValue)) return;
        next();
      }, next);
      return;
    }
    // jsQR: read a scaled-down frame (fast enough on older phones)
    var w = Math.min(640, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
    canvas.width = w; canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    var r = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
    if (r && r.data && found(r.data)) return;
    next();
  }

  function open() {
    close();
    layer = document.createElement("div");
    layer.className = "scanner"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true");
    layer.innerHTML = '<video playsinline muted autoplay></video><div class="scan-frame"></div>' +
      '<p class="scan-hint">' + ui("scanHint") + '</p><p class="scan-msg" hidden></p>' +
      '<button type="button" class="btn scan-close">' + icon("arrow-left") + ui("scanClose") + "</button>";
    document.body.appendChild(layer);
    layer.querySelector(".scan-close").addEventListener("click", close);
    window.addEventListener("hashchange", close);
    var video = layer.querySelector("video"), canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { message(ui("scanNoCamera")); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }).then(function (s) {
      if (!layer) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s;
      var p = video.play(); if (p && p.catch) p.catch(function () {});
      var start = function () { loop(video, canvas, ctx); };
      if ("BarcodeDetector" in window) {
        window.BarcodeDetector.getSupportedFormats().then(function (f) {
          if (f.indexOf("qr_code") !== -1) { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); start(); }
          else loadJsQR(function (ok) { if (ok) start(); else message(ui("scanNoCamera")); });
        }, function () { loadJsQR(function (ok) { if (ok) start(); else message(ui("scanNoCamera")); }); });
      } else {
        loadJsQR(function (ok) { if (ok) start(); else message(ui("scanNoCamera")); });
      }
    }, function () { message(ui("scanNoCamera")); });
  }

  App.scan = { open: open, close: close, gudemHash: gudemHash };
})();
