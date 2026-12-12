# Gudem Bee Farm Visitor Guide

Mobile web app that visitors open from a QR code at the reception of Gudem Bee Farm
(stingless bee / kelulut farm, Sri Bintan, Indonesia). It guides them through the
"Paket Education" visit stop by stop, in English, Bahasa Indonesia or Simplified Chinese.

## Hard constraints (from the PRD, iteration 1, plus owner requests since)
- **Static site + one tiny stats API.** No login, payments, bookings or GPS. The only server code is
  `api/hit.js` / `api/stats.js` (Vercel Functions, CommonJS, no dependencies) storing anonymous daily
  counts in Upstash Redis. Never store personal data, IPs, cookies or device IDs. The guide must work
  fully if the API is missing or offline (stats calls fail silently and queue).
- **No build step.** Plain HTML/CSS/vanilla JS (ES modules not required). Must run from any static host
  (Vercel / GitHub Pages) and from `python3 -m http.server`.
- **All farm content lives in `content.json`.** Text, prices, stop order, translations, FAQ and UI labels.
  Never hard-code visitor-facing text in `app.js`; add a key to `content.json` (`ui` section) instead.
- **Every translatable value** is an object `{ "en": "...", "id": "...", "zh": "..." }`.
  Missing languages fall back to English (`t()` in `app.js`). English must always exist.
- **Offline after first load.** Any new file the app needs must be added to `APP_SHELL` in `sw.js`,
  and `CACHE_VERSION` bumped whenever shell files change. Images referenced in `content.json`
  are precached automatically by `app.js`.
- **Lightweight:** total download under 3 MB. Prefer SVG; compress photos (≤ 150 KB each, ~1000 px wide).
- **Mobile-first & outdoor-readable:** tap targets ≥ 48 px, body text ≥ 16 px (18 px default),
  high contrast, very short sentences.
- **Design:** minimal. Off-white background, white panels, honey yellow for the main action, dark brown text,
  leaf green for "done". No gradients, patterns or decorative shadows.
- **No emojis anywhere.** Use the line icons in the `<symbol>` sprite in `index.html` via `icon("name")`.
  Content refers to icons by name (`"icon": "bee"`). Add new icons to the sprite, same 24×24 stroke style.
- **Low-literacy friendly:** every instruction has an icon; every stop and bee page has a Listen button
  (speech synthesis, or a recorded `audio` file if provided); the main "next" action is always in the
  fixed bottom action bar (`setActions()`); numbers and pictures over words wherever possible.

## Layout
- `index.html` – shell (header, `<main id="app">`, bottom nav).
- `app.js` – hash router (`#/language`, `#/start`, `#/passport`, `#/bee/<id>`, `#/end`, `#/stop/<n>` (reached from the map),
  `#/map`, `#/shop`, `#/help`, `#/signs` the 9 printable QR signs, `#/admin` owner stats), rendering, read-aloud, map pinch-zoom,
  anonymous `track()` pings. Language, stamps (`gudem.seen`), check-in and badge date are in `localStorage`.
- **Honey Passport:** 9 QR codes. Start `#/start?from=qr`, hives `#/bee/<id>?from=qr`, Finish `#/end?from=qr`.
  Only `?from=qr` adds a stamp. Bee pages are 6 chapters told by the bee; per-chapter recorded voices in `bees[].voice`.
  Animation is kept minimal on purpose (stamp thump, chapter fade); the owner wants storytelling first.
- No bottom nav. Top bar: logo + stamp count, Map, Help, in-place language menu.
- `api/` – stats functions; `_redis.js` is a fetch-based Upstash REST client. Env: `KV_REST_API_URL`,
  `KV_REST_API_TOKEN` (from the Marketplace integration), `ADMIN_PIN` (set by the owner).
- `assets/vendor/qrcode.js` – qrcode-generator (MIT), loaded only on `#/signs`.
- `styles.css` – all styling; colour tokens on `:root`.
- `content.json` – the single editable content file (see README for the guide given to farm staff).
- `sw.js` – service worker (network-first for HTML/`content.json`, cache-first for everything else).
- `assets/` – `map.jpg` (the farm's real map board), `icon.svg`, `photos/`, `audio/` (student voice recordings, when ready).
- QR codes carry `?from=qr`. If a visitor has no language yet, the language screen
  shows first and then returns them to that bee page.

## Conventions
- Stops are rendered in `order`, not array position. `mapX`/`mapY` are percentages (0–100) on the map image.
- Strings in `ui` may contain `{n}`, `{total}`, `{min}` placeholders, filled by `fmt()`.
- Escape all content through `esc()` before inserting into HTML.
- Items marked `TO CONFIRM` in the PRD (stop order, durations, staff needs, taste notes, toilets, total time)
  are sample data — keep them easy to find in `content.json` (`"_todo"` notes).

## Run / test
```
python3 -m http.server 8080   # then open http://localhost:8080
```
Test in a phone-sized viewport, all three languages, and offline (DevTools → Network → Offline) after one load.
`/api/*` only runs on Vercel (or `vercel dev`); with the plain Python server the stats calls 404 and are dropped.
