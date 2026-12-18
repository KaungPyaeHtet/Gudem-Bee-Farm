# Gudem Bee Farm Honey Passport

Mobile web guide for visitors to Gudem Bee Farm (stingless bee / kelulut farm, Sri Bintan, Indonesia).
A local guide leads the group; **9 QR signs** fill in the details in English, Bahasa Indonesia and Simplified Chinese:

| QR sign | Opens | Page file |
|---|---|---|
| START (entrance) | `#/start?from=qr` | `js/pages/start.js` (Mr Meldi's welcome video, check-in counted, "Just me / A group" + number of people, how it works) |
| Hive 1–7 | `#/bee/<id>?from=qr` | `js/pages/bee-story.js` (the bee's story: GIF + text + voice, page by page) |
| FINISH (exit) | `#/end?from=qr` | `js/pages/end.js` (badge when all 7 stamps are collected) |

Mr Meldi (`farm.guide`: looping `video` + `voice` per language: id = his own recording, en/zh = AI voice made by the team) welcomes visitors only at the first stage: the language
screen (video) and the Start page (video + a player card: play/pause, draggable progress bar, time; check-in is
counted there). Seeking needs a server with byte ranges (Vercel yes; `python3 -m http.server` no, so locally it restarts).
Stamps ("seen" hives) are stored only on the visitor's phone in `localStorage` key `gudem.seen`.
Other pages: `passport` (7 stamps), `map`, `shop`, `help`, `language`, `signs` (print the 9 posters, staff),
`admin` (owner statistics), both staff pages locked with the staff PIN (not linked, opened from the staff QR card). Live: https://gudem-bee-farm.vercel.app (GitHub `main` auto-deploys to Vercel).

People who maintain this: the farm owner, NUS students, and students from Politeknik in Bintan, mostly with AI help.
Keep everything simple enough for them: plain words, small files, no new tools.

## Hard rules
- **No build step, no frameworks, no npm packages in the app.** Plain HTML, CSS and JavaScript (ES5 style, `var`,
  `function`). It must run from `python3 -m http.server` and any static host.
- **All visitor text lives in `content.json`.** Never hard-code visitor-facing words in JS. Add a key to `ui` instead.
  Every text is `{ "en": "...", "id": "...", "zh": "..." }`. English must exist; missing languages fall back to English.
- **Stories follow the team's storytelling guide and bee notes** (Dec 2026): 5–6 pages per bee, written to be easy to
  read aloud: 1 hello + name + size (title, close-up photo), 2 "Fun fact" (what to spot), then home / behaviour /
  "Visitor tip" / honey (taste and texture only, no benefits), last "Where I live" with the distribution map (`assets/maps/<id>-3.webp`, 800 px wide; a replaced map gets a new name like `<id>-4.webp` so phones fetch it). See the add-bee-story skill.
- **Stories: the bee talks about itself.** First person, 2–3 short sentences per page, simple words, same meaning in all
  three languages. Current stories are AI drafts made at the team's request from the farm booklet and
  https://lianimul.github.io/GudemBeeFarm/ (marked `_storyTodo`); the farm checks them. Only write or change story
  text when asked. Honey pages may say what the farm's notes say about the honey itself (texture, taste, antioxidants, enzymes,
  vitamins, energy). Never add claims that it treats or prevents illness (e.g. "recovering from diabetes", "heals
  wounds", "heart health", "4x/8x the benefits"): Indonesian food rules (BPOM) do not allow them and they can mislead. Never invent GIFs or voices: those come from the team.
- **Bee pages are only the story.** No top bar, no farm info, no extra sections on `#/bee/<id>`. Keep the screen simple:
  bottom bar shows only Back (from page 2) and Next / "See my stamps". The bee's voice is a big button inside the speech
  bubble (only if a recording exists in the visitor's language): it plays by itself on each page, unless the visitor tapped
  Stop (`gudem.voiceOff`, until they tap Listen again). Phones block sound before the first tap, so after a QR scan it
  pulses "Tap to hear me". Say things once
  (e.g. the bee suit card appears on one page per bee, not every page). Real photos sit on the page they explain,
  with the bee GIF small in the corner (`story[].photo`).
- **Animation:** the bee GIFs, Mr Meldi's video, and small looping animations inside the illustration icons
  (`assets/illus/*.svg`, CSS inside each SVG, switched off for "reduce motion"). Keep animations gentle and looping;
  no animation that blocks reading or delays buttons.
- **Bee safety labels.** `bees[].temper` is `gentle` / `careful` / `danger`, shown as an aggression scale: "Low / Medium / High aggression" (owner's wording, Dec 2026: "does not bite" was too strong a promise),
  from the farm booklet and the owner. It shows on the story header, passport (warning dot + the short "Bee safety" card:
  per label a small looping animation (the team's drawings in `levels.<k>.anim`, e.g. hair cutting / finger nibbling;
  several take turns), the label and the bee tiles (no extra sentences: pictures explain), `content.json` passport.safety) and QR posters.
  `careful`/`danger` bees also show the bee suit card (`assets/bee-suit.svg`, `App.suitCard()`). Never remove these labels.
- **Only scanning gives a stamp.** `?from=qr` marks the hive as found; opening a page from a link does not.
- **Privacy.** Stats are anonymous daily counts only (`api/hit.js`, `api/stats.js`, Upstash Redis), kept forever
  (no expiry: a long-term record for the farm and Bintan tourism; never add EXPIRE). Never store names,
  IPs, cookies or device IDs. The guide must work fully if the stats API is missing or offline.
- **Farm contact** (`content.json` "contact"): only Gudem Bee Farm's own number, with a call button on Help (no
  emergency section, owner's choice). Number: +62 812-1348-3136.
- **Shop = what the farm sells** (`content.json` "products": `group` "honey" | "more", name, size, price, `image`
  `assets/photos/shop-<id>.webp` (the team's photos, cropped 480x600, ~25-50 KB), short description: taste / use only, no health claims),
  shown as a 2-column picture grid: "Our honey" (Itama large / medium / small, Apicalis) and "More from the farm"
  (butterfly pea tea with honey, honey sachets pack + single honey stick, honey soap = body soap, not food, crochet bee keychain), prices from the
  farm's price list (16 Dec 2026), then "About our honey" facts (`content.json` "funFacts", icon + text). Nothing else on that page (owner's choice). A product with an empty `price` shows "Ask at reception".
- **Map** (`js/pages/map.js`): our own drawn SVG map traced from the farm sign (no confusing board numbers). Places only,
  as picture markers (`assets/illus/<place icon>.svg`); tap = caption. **No bees on the map**: the farm moves its hives
  often (owner's choice, Dec 2026), so never add bee markers or hive positions. Positions are % (places[].mapX/mapY). No photo of the farm sign
  (removed, owner's choice).
- **Places** may have a `note` (shown on the map card), e.g. place 14 "Rubber tree tapping" (an activity with staff).
- **"Taste my honey!"** card on the last story page of bees whose honey the farm sells (`bees[].product` → `products`):
  Itama, Apicalis, Canifrons (the farm harvests only these 3; the other 4 bees are kept for learning). If the product id
  is not in `products` (Canifrons, not sold in the shop), the card only says "taste it fresh at the hive" (no shop link).
- **Credits** at the bottom of the Welcome (Start) and Help pages only (added by main.js):
  "Made by students of" NUS Computing, CCSGP and Politeknik Bintan Cakrawala (PBC), "together with" Gudem Bee Farm
  (its real logo) (`content.json` "credits": `host`, `orgs[].logo` = assets/logo-*.webp).
  Logos only from the official files given by the team; never draw one,
  recolour or stretch one. NUS rules: at least 20 mm wide, clear space around it equal to the height of the "N".
- **"Why Gudem Bee Farm is special"** on the Start page (`content.json` "highlights", right after Mr Meldi's player): the owner's
  three highlights (7 species, more species planned, breeding centre), picture + bold title + text, in the owner's own words.
- **"Our story"** on the Start page (`content.json` "about"): the farm's history, the MADU idea and GERTAKANLAH,
  from the farm's own text. Keep it short.
- **First-visit tour** (`js/tour.js`, steps in `content.json` "tour"): short overlay on the real page (11 steps, no time promised in the texts), one lit
  element + picture + short sentence per step, big Next, small Skip. Shown once (`gudem.tourDone`), replay from Help.
  If you rename a button/selector a step points at, update that step's `target` (missing targets are skipped).
- **Finish page only through the FINISH QR sign** (`gudem.finish` is set by `#/end?from=qr`; without it `#/end` goes to the
  passport). No link in the site points to it. Everyone can save a badge picture there; missing bees are greyed out.
- **Passport bottom button**: "Save my badge", only after the FINISH QR was scanned (`gudem.finish`). (`App.saveBadge`, also on the Finish page; works at any count, missing bees greyed out.) At 7/7 the passport shows one short line ("You found all 7 bees! Scan the Finish sign…"; after the Finish scan: "Honey
  Expert · Earned on …"), not a big badge card: the badge itself lives on the Finish page.
- **Finish page feedback** (`content.json` "feedback"): under the badge, two one-tap questions, "How was your visit?"
  (great / ok / bad) and "Where are you from?" with two buttons only: Indonesia / Foreign (`id` / `foreign`, the locals' choice;
  older answers sg / my / cn / other are counted as foreign). Counted like the other numbers (`track("rate"|"from",
  {value})`, once per phone per day, `api/hit.js` accepts only those ids). Never add free-text questions (personal data).
  Below them, a "Review us on Google" button opens the farm's own Google Maps listing (`farm.reviewUrl`, place in Pasiran, Sri Bintan;
  empty = no button). Only a link: nothing is counted.
- **Group check-in** (Start page): scanning START shows the language screen first (main.js, until the question has been answered once on that phone), then a must-answer pop-up over the whole page (no close / skip; the first-visit tour waits for it): "Who is visiting? Just me / A group"; a group enters the number of people (2–200,
  e.g. a kindergarten teacher for the whole class). Asked ONCE per phone, ever (`gudem.party`). The answer is the only
  visitor count (owner's choice): `track("checkin", {value: n})` adds n (1 for "Just me"); opening pages or scanning
  signs counts nothing. (`api/hit.js` still accepts the older `checkin` without value and `group` from cached phones.) Hive sign scans, finishes and badges are not counted (the owner only needs visitors at the entrance).
- **Owner dashboard** (`#/admin`) filter: Day (date), Month (year + Jan…Dec buttons), Year, All. Shows Visitors (= people
  checked in at the entrance; guide opens are not shown, only used for languages), Indonesia / Foreign, visitors over time, languages, rating.
  "Download this period (CSV)": one row per day + a Total row, column names in the dashboard language (All = every day
  since `STATS_START`, 2026-12-16: the old test numbers were cleared that day, backup kept outside the repo).
  Every day is kept forever; `api/stats.js?from=YYYY-MM-DD&to=YYYY-MM-DD`.
- **Finish page rewards every visitor**, not only 7/7: rank from `content.json` "ranks" (by bees found; a negative `min` counts from the total, -1 = "Just one bee left!", and the last rank = every bee on show, so ranks stay right with 8 bees or a bee switched off; the badge picture lays out any number of bees in two rows), a honey jar
  that fills up, the 7 bees (missing ones greyed out with their hive number, not linked), and "What you learned" (each found bee's "Fun fact" page).
- **Content editor** (`/cms/`, Sveltia CMS 5.1.0 vendored in `cms/vendor/`, MIT): GitHub sign-in through `api/cms-auth.js`
  (OAuth App; env `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET`; token only posted to trusted origins). "Isi panduan (Guide content)" =
  one screen per part (Toko, Lebah dan cerita, Halaman Selamat datang, Bantuan dan peta, Paspor dan selesai, Tombol dan label, Kredit dan lainnya;
  labels are "Bahasa (English)" and hints are in Indonesian for the Politeknik students and farm staff (`SECTIONS`, `NAMES`, `OVERRIDES`; the
  editor's own buttons stay English); an "English" button at the top switches to `cms/config-en.yml` (same forms, English names and hints
  from `EN_LABEL`/`EN_TEXT`; a new Indonesian hint without English stops the checker), remembered per device (`gudem.cmsLang`); every delete (the ✕ or a menu Delete) asks "Hapus ini?" first (script in cms/index.html), and a removed item can be brought back with Restore until Save;
  `SCREENS` in the generator), each a file entry on the same content.json listing ALL top-level fields with the others
  hidden, so a save keeps every other part and the key order (tested); `cms/config.yml` (JSON, valid YAML) is generated by `tools/make-cms-config.mjs` and
  checked by `tools/check.mjs` (run the generator after changing content.json's structure; keep value types consistent,
  e.g. every product `size` is `{en,id,zh}`). Output option `omit_empty_optional_fields`; content.json is kept in the
  editor's key order. Bees: add, edit and delete (no reorder; deleting a printed bee is blocked by the checker, hide it with the switch); id/sign editable for new bees, printed ones guarded by
  `PRINTED_SIGNS` in tools/check.mjs (add a new bee's `id: sign` there after its QR sign is printed). Never cache `/cms/` in sw.js; the guide never links to it.
- **Staff menu**: every staff page starts with 4 tabs (`App.staffTabs`): Statistics `#/admin`, Bees & shop `#/admin?view=show`,
  QR posters `#/signs` (hidden when printing), Edit content (`/cms/`, new tab, GitHub sign-in). One PIN entry covers all three.
- **Bees & shop switches** (`#/admin?view=show`, staff PIN): the owner switches off a bee the farm no longer keeps or a
  sold-out product. Saved in `api/settings.js` (one Redis key `settings:show` = `{hiddenBees, hiddenProducts}`, public GET,
  POST needs the PIN). `main.js` applies the phone's saved copy at once (`gudem.settings`, works offline), then fetches the
  latest and redraws (not during a story or on Start). `App.ALL_BEES` / `App.C.allProducts` = everything in content.json;
  `App.BEES` / `App.C.products` = what visitors see (passport, stamps count, badge, ranks, posters, safety card, shop). Texts
  never say "7": they use `{bees}` (and `{posters}` = bees + 2), filled in by `App.t()`. At least one bee always stays on.
  A switched-off bee's old QR sign opens the passport (no stamp). To remove a bee or product for good, delete it from content.json.
- **Staff pages** (`#/admin`, `#/signs`) are not linked in the guide and open only with the staff PIN (remembered in that browser tab until "Lock"). Staff reach them with the staff QR card
  (`docs/staff-qr-card.pdf`, A5, kept at reception). If the site address changes, remake that card too.
- **QR posters** (`#/signs`, A5, one per page): START/FINISH are picture-first (hero, 7 bee characters, 3 picture
  steps from `content.json` "posters", QR); hive posters show photo, character, name, safety label, QR. QR codes always use `farm.siteUrl` (never
  the address the page was opened at). After any change, print-preview: exactly 9 pages and nothing cut off at the bottom.
- **In-guide QR scanner** (`js/scan.js`): a small round QR button, bottom right, on all main pages (`#scan-fab`). Camera
  full screen; BarcodeDetector where the phone has it, else `assets/vendor/jsqr.js` (Apache-2.0, loaded on first use and
  saved offline). It only follows Gudem signs (`App.scan.gudemHash`: our site + #/start, #/bee/<id>, #/end + ?from=qr),
  so a stamp still needs the real sign.
- **Navigation = bottom tab bar** (`#tabbar` in index.html, shown by main.js on start, passport, map, shop, help, end):
  Welcome (Mr Meldi, `#/start`), Passport (with the stamp count `#pp-chip`), Map, Shop, Help, each a picture + word, where the thumb is. The top bar has
  only the logo (opens the passport) and the language button. Bee stories, language, admin and signs pages have no tab bar.
  A new main page = a new tab (5 tabs at most).
- **Offline after the first visit.** The Start page shows "Saving for offline… 60% · 1.2 MB", then "Ready offline · 2.1 MB
  saved" (real size on the phone). Files no longer named in content.json are removed from the phone's media cache.
  `sw.js` falls back to the saved copy after 3.5 s on weak signal and serves audio/video byte ranges offline.
  Test it for real: load once, set the browser offline, walk the whole visit (see the verify-guide skill). New files the app needs go into `APP_SHELL` in `sw.js`; bump `CACHE_VERSION`
  whenever `index.html`, `js/`, `styles.css` or shell files change. Media named in `content.json` is cached by `js/main.js`.
- **Small and quick download** (many visitors share one farm Wi-Fi). Budget: first screen < 100 KB, whole guide saved
  for offline < 1.5 MB without voices (16 Dec 2026: 1.82 MB without voices, over budget mainly because of the 9 shop photos;
  maps are 800 px wide; with the voices of one language ~2.9-3.2 MB: all 42 pages voiced in en/id/zh (AI-cleaned, no noise
  gate, only edge silence trimmed, 20 kbps); each bee's voices add ~150-200 KB per language). Measure with the script in the
  verify-guide skill before adding many files. Offline saving starts 3 s
  after the first screen; Mr Meldi's video shows its poster first and starts ~1 s later (`data-later` in `App.media`). Animations are animated WebP (~30 KB, 420 px), photos WebP (≤ 150 KB, 800 px),
  voices mono 16 kHz 20 kbps MP3 (speech quality, tested by the team). Convert anything new with `sh tools/optimize.sh <file>`. Background saving runs 2 files at a
  time. Mr Meldi's voice is not saved in advance (played at reception only when tapped). Story voices are saved only in
  the visitor's chosen language (`App.precacheMedia` runs again after a language is picked); an empty `voice` slot = no
  Listen button for that language.
- **Photos must be free to use, with credit.** Use CC-licensed photos (iNaturalist, Wikimedia Commons) and fill
  `photo.credit`, `photo.license`, `photo.link`. Never copy from Pinterest/Google Images.
- **Design:** follows the farm's black-and-gold logo: dark top bar and passport cover (`--ink`), gold accents (`--gold`),
  cream background with a faint honeycomb texture, white cards, honey yellow for the main action, leaf green for done.
  Lists ("How it works", tips, Help) and the tabs use the colourful animated illustrations in `assets/illus/<icon>.svg` when one exists
  (`ILLUS` in `js/core.js`); otherwise the line icon. Same drawing style for new ones: thick dark outline #2A2420,
  honey/leaf/sky fills, round pastel background. Buttons say what they do ("See my stamps", not "My passport").
  Use the farm's real logo (`assets/logo*.`) only; never draw a substitute logo. No emojis anywhere: use the line icons in `index.html` via `App.icon("name")`. Tap targets ≥ 48 px, text ≥ 16 px.
- **Low-literacy friendly:** icons with every instruction, the main action in the bottom bar (`App.setActions()`),
  numbers and pictures over words.

## Files
```
index.html          page shell, icon set (<symbol id="i-...">), loads the scripts in order
styles.css          all styling; colour tokens on :root; sections per page
content.json        ALL content: bees, stories, texts, prices, FAQ, contact, map places, UI labels
js/core.js          shared tools, available as App.* (esc, t, ui, icon, track, media, beePic, stamps...)
js/pages/<name>.js  one page each; adds App.pages.<name> = function (query, arg) { ... }
js/main.js          loads content.json, top bar, bottom tab bar, language menu, router (#/<name> → App.pages.<name>)
sw.js               offline cache
api/                Vercel Functions (CommonJS, no dependencies): hit/stats = anonymous counts, settings = Bees & shop switches, _pin/_redis = helpers
assets/             gif/ (bee characters + guide video), photos/, maps/ (bee distribution maps), logo.jpg + logo-192/512.png (the farm's real logo), vendor/qrcode.js
docs/staff-qr-card.pdf  printable staff card: QR codes for #/admin and #/signs (keep at reception)
tools/check.mjs     content + wiring checker: run `node tools/check.mjs` before every commit (Vercel runs it too: vercel.json)
tools/make-cms-config.mjs  builds cms/config.yml (editor forms, Bahasa) and cms/config-en.yml (English) from content.json
cms/                content editor for the farm team (/cms/): index.html, config.yml + config-en.yml, vendor/ (Sveltia CMS, pinned)
vercel.json         publish gate: Vercel runs the checker before every deployment
tools/backup-stats.mjs  statistics backup (CSV + switches); run monthly by .github/workflows/monthly-backup.yml into the
                    unpublished `backups` branch (secret STATS_PIN). Never write backups into main (Vercel publishes main).
PANDUAN.md          maintenance guide in Bahasa Indonesia for students (keep it in sync)
README.md           guide for the farm team (English)
openspec/           OpenSpec workflow for planning bigger changes (proposal → specs → tasks)
.claude/skills/     project skills: add-bee-story, verify-guide
.agents/skills/     the same skills for other AI tools: keep an exact copy of .claude/skills
```

## How to work here
- To add a page: create `js/pages/<name>.js` (copy a small one like `shop.js`), add its `<script>` to `index.html`
  before `js/main.js`, add it to `APP_SHELL` in `sw.js`, bump `CACHE_VERSION`. `tools/check.mjs` catches misses.
- Escape all content with `App.esc()` before putting it in HTML. Read text with `App.t()` / `App.ui("key")`.
- Bee names and scientific names are "do not translate": show them with `App.nm()` (or `App.withNames()` for text
  that contains them), or phone translators turn "Terminata" into "Termination".
- Bees are ordered by `sign` (1–7, the number on the farm's map board). "Next hive" = lowest number not found yet.
- Owner stats: live at `<site>/#/admin` (staff PIN; counts are anonymous). Only the PIN's SHA-256 is in the code (`STAFF_PIN_HASH` in js/core.js and api/_pin.js; change both, or set `STAFF_PIN` on Vercel for the server); never write the PIN itself in the repo. Step-by-step for the team: README "Change the staff PIN" / PANDUAN "Mengganti PIN staf". Opened from localhost, the dashboard reads the live numbers from
  `farm.siteUrl` (api/stats.js and api/settings.js allow only localhost origins); local test visits are never counted.
- Test on a phone-sized screen in all three languages: `python3 -m http.server 8080`, open `http://localhost:8080`.
  `/api/*` only runs on Vercel; locally stats calls fail quietly (that is fine).
- **Publish gate:** `vercel.json` runs `node tools/check.mjs` as the Vercel build command (output = the repo folder as is,
  no build). An ERROR stops the deployment and the previous version stays live. The checker also guards the printed QR
  signs (`PRINTED_SIGNS`: bee id + hive number; update it only after reprinting) and warns about health-claim words
  (en/id/zh) and missing translations. Warnings never block.
- Before finishing: `node tools/check.mjs` passes, no errors in the browser console, the 9 QR posters still print
  on 9 pages (`#/signs`, print preview A5).
- **Keep the docs in sync.** When you change structure, rules, content fields or workflows, update this file,
  `PANDUAN.md`, `README.md` and the skills in `.claude/skills/` in the same change.
- Do not push to GitHub or deploy unless the owner asks: pushing `main` publishes the live site.

## Open questions for the farm
- Hive 3 is **Lepidotrigona terminata** (from the farm booklet and the GIF set). The older map board listed
  *Tetragonula drescheri*. Confirm which bee lives at hive 3. The booklet also lists *Tetragonula testaceitarsis*.
- Draft stories need the farm's fact check; student voices and per-page GIFs are still to come from the team.
