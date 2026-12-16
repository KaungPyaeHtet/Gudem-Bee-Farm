/* Service worker: keeps the guide working with no signal after the first visit.
 * Bump CACHE_VERSION whenever you change index.html, js/, styles.css or files in APP_SHELL. */
var CACHE_VERSION = "gudem-shell-v118";
var MEDIA_CACHE = "gudem-media"; // filled by js/main.js with images named in content.json
var APP_SHELL = [
  "./",
  "index.html",
  "styles.css",
  "js/core.js",
  "js/pages/admin.js",
  "js/pages/bee-story.js",
  "js/pages/end.js",
  "js/pages/help.js",
  "js/pages/language.js",
  "js/pages/map.js",
  "js/pages/passport.js",
  "js/pages/shop.js",
  "js/pages/signs.js",
  "js/pages/start.js",
  "js/tour.js",
  "js/main.js",
  "content.json",
  "manifest.webmanifest",
  "assets/logo-192.png",
  "assets/logo.jpg",
  "assets/bee-suit.svg",
  "assets/illus/bee.svg",
  "assets/illus/globe.svg",
  "assets/illus/tree.svg",
  "assets/illus/toilet.svg",
  "assets/illus/gazebo.svg",
  "assets/illus/flower.svg",
  "assets/illus/bag.svg",
  "assets/illus/person.svg",
  "assets/illus/no-entry.svg",
  "assets/illus/hand.svg",
  "assets/illus/eye.svg",
  "assets/illus/drop.svg",
  "assets/illus/alert.svg",
  "assets/illus/map.svg",
  "assets/illus/jar.svg",
  "assets/illus/help.svg",
  "assets/illus/gift.svg",
  "assets/illus/hex.svg",
  "assets/illus/no-touch.svg",
  "assets/illus/qr.svg",
  "assets/illus/rain.svg",
  "assets/illus/walk.svg",
  "assets/illus/wifi-off.svg",
  "assets/vendor/qrcode.js",
  "js/scan.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE_VERSION).then(function (c) { return c.addAll(APP_SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE_VERSION && k !== MEDIA_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Weak signal on the farm: wait at most NET_TIMEOUT for the network, then use the saved copy.
var NET_TIMEOUT = 3500;
function fromCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error());
  });
}
function networkFirst(req) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () {
      caches.match(req, { ignoreSearch: true }).then(function (hit) { if (hit && !done) { done = true; resolve(hit); } });
    }, NET_TIMEOUT);
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE_VERSION).then(function (c) { c.put(req, copy); });
      }
      if (!done) { done = true; clearTimeout(timer); resolve(res); }
    }).catch(function () {
      if (!done) { done = true; clearTimeout(timer); resolve(fromCache(req)); }
    });
  });
}

// Audio and video ask for byte ranges ("Range: bytes=0-"). Answer those from the saved file so
// Mr Meldi's video and voice recordings also play without signal (needed on iPhone).
function rangeResponse(req, res) {
  var range = req.headers.get("range");
  if (!range || !res || res.status !== 200) return Promise.resolve(res);
  return res.arrayBuffer().then(function (buf) {
    var m = /bytes=(\d*)-(\d*)/.exec(range) || [];
    var size = buf.byteLength;
    var start = m[1] ? parseInt(m[1], 10) : 0;
    var end = m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
    if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    return new Response(buf.slice(start, end + 1), {
      status: 206,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
        "Content-Range": "bytes " + start + "-" + end + "/" + size,
        "Content-Length": String(end - start + 1),
        "Accept-Ranges": "bytes"
      }
    });
  });
}

function cacheFirst(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return rangeResponse(req, hit);
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(MEDIA_CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // e.g. Instagram link
  if (url.pathname.indexOf("/api/") === 0) return;    // statistics, switches, editor sign-in: always live
  if (url.pathname.indexOf("/cms/") === 0) return;    // the staff content editor: never saved on visitors' phones

  // Pages, code and content: try the network so edits show up, fall back to cache offline.
  if (req.mode === "navigate" || /\.(html|js|css|json|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/")) {
    e.respondWith(networkFirst(req));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
