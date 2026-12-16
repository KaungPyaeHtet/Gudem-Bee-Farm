---
name: verify-guide
description: Check the Gudem Bee Farm guide works before committing or publishing - runs the content checker and walks the visitor flow (Start QR, hive QR stories, passport, Finish badge, QR posters) on a phone-sized screen in all three languages.
---

# Verify the guide

## 1. Content and wiring
```
node tools/check.mjs
```
Fix every `ERROR` (it also catches broken JavaScript). Warnings are allowed but read them (missing translation,
file too big, picture not yet WebP).

## 2. Run it
```
python3 -m http.server 8080
```
Open http://localhost:8080 at phone size (DevTools device toolbar, ~375 × 760). `/api/*` returns 404 locally: expected.

## 3. Walk the visit (fresh browser profile, so storage is empty)
1. `#/start?from=qr` → language screen → Start page with the guide video. Address bar becomes `#/start`.
   The pop-up is asked once per phone, ever: after answering, reloads, new START scans and the next day show no pop-up.
   Only the answer is counted (one `checkin` hit with the number of people); opening pages sends no check-in.
   "Who is visiting?" pop-up covers the page (tabs cannot be tapped, no tour yet): "A group" → number box (−/+, 2–200) → Check in → "Welcome! N people checked in." (a `group` hit is sent); "Just me" → "You are checked in."
2. `#/bee/itama?from=qr` → story page only (no top bar). Arrows and swipe move pages; voice button in the bubble ("Tap to hear me" after a scan, then plays by itself on each page until Stop) when a file
   exists; language button cycles EN → ID → 中文 and stays on the same page. Back to passport: stamp 1/7 shows.
3. Open every hive `?from=qr` → passport shows 7/7 and the Honey Expert badge.
4. `#/end` typed without scanning → goes to the passport (Finish is QR-only). `#/end?from=qr` → rank or badge,
   "Save my badge" makes a PNG (missing bees greyed out when not all 7).
   The passport shows no "Save my badge" button before the Finish scan, and shows it after.
   Under the badge: tap a face and Indonesia / Foreign once each, both show "Thank you!" and lock.
5. Fresh profile, `#/end?from=qr` with no stamps → "Bee Explorer" rank, empty honey jar, faded bees (not links).
6. `#/map`: drawn map shows the whole farm with places only (no bees: hives move often); tapping the toilet or the rubber tree zooms to it with a caption.
6d. `/cms/` (content editor) loads with "Sign In with GitHub" and no config error; `node tools/check.mjs` says the editor forms match content.json.
6c. `#/admin?view=show` (staff PIN): switch Biroi and a product off → a fresh phone shows 6 stamps (x/6), "6 kinds", no product in the shop, 8 posters, the Biroi sign opens the passport; switch them back on afterwards (it is the live setting!).
6b. `#/admin` (staff PIN): Day / Month (Jan…Dec) / Year / All filter changes the numbers; "Download this period (CSV)" has one row per day and a Total row.
6a. Bottom tab bar (Welcome, Passport, Map, Shop, Help) on start, passport, map, shop, help and finish: the current tab is highlighted, the stamp count shows on
   Passport, the yellow action button sits above the tabs. No tab bar on bee stories.
6c. Round QR button (bottom right, main pages): the camera opens full screen; a hive sign opens that bee with a stamp; any other QR
   code shows "This is not a Gudem Bee Farm sign"; Close returns to the passport. Test on an Android phone and an iPhone.
6b. First visit: the short tour appears after choosing a language (on Start or passport), once; Help can replay it.
7. `#/signs` → print preview: exactly 9 A5 pages (START, 1–7, FINISH), nothing cut off at the bottom,
   QR codes scan with a phone camera.
8. Repeat 1–2 in Bahasa Indonesia and 中文: no text overflow, no English left where a translation exists.
9. Offline: load once, DevTools → Network → Offline, reload → still works, GIFs and photos show.

## 3b. Download size (keep it small: many phones share the farm Wi-Fi)
Ask the AI: "measure the offline download per language". It adds up every file the guide saves (APP_SHELL in sw.js +
media in content.json, voices only in the visitor's language), text files gzipped. Target: first screen ~100 KB,
whole guide under 1.5 MB per language.

## 4. Report
Say what was checked, what failed (with the error text), and what was not checked. No push or deploy unless the owner asked.
