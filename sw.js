/* Service worker: keeps the guide working with no signal after the first visit.
 * Bump CACHE_VERSION whenever you change index.html, js/, styles.css or files in APP_SHELL. */
var CACHE_VERSION = "gudem-shell-v24";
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
  "js/main.js",
  "content.json",
  "manifest.webmanifest",
  "assets/logo-192.png",
  "assets/logo.jpg",
  "assets/bee-suit.svg",
  "assets/illus/bee.svg",
  "assets/illus/gift.svg",
  "assets/illus/hex.svg",
  "assets/illus/no-touch.svg",
  "assets/illus/qr.svg",
  "assets/illus/rain.svg",
  "assets/illus/walk.svg",
  "assets/illus/wifi-off.svg",
  "assets/map.jpg",
  "assets/vendor/qrcode.js"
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

function networkFirst(req) {
  return fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(CACHE_VERSION).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error());
    });
  });
}

function cacheFirst(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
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
  if (url.pathname.indexOf("/api/") === 0) return;    // statistics: always live

  // Pages, code and content: try the network so edits show up, fall back to cache offline.
  if (req.mode === "navigate" || /\.(html|js|css|json|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/")) {
    e.respondWith(networkFirst(req));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
