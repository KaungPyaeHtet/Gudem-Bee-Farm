# Gudem Bee Farm Honey Passport

A mobile web guide for visitors. A local guide leads the tour; visitors scan QR signs to hear each bee's story
and collect stamps. No app to download, no login, no personal data, and it keeps working without signal once loaded.

> Students in Bintan: read **PANDUAN.md** (Bahasa Indonesia). AI tools: read **AGENTS.md**.

**Languages:** English, Bahasa Indonesia, 中文 (Simplified Chinese)
**The Honey Passport (9 QR codes):** a local guide leads the group, and the QR signs fill in the details.
| Sign | Opens | What happens |
|---|---|---|
| Start (entrance) | `#/start?from=qr` | Mr Meldi's welcome video, check-in (counted; a pop-up they must answer: "Just me" or "A group" + number of people), how the passport works |
| Hive 1–7 | `#/bee/<id>?from=qr` | A stamp is added and the bee's story opens: GIF + text + voice, one page at a time with arrows |
| Finish (exit) | `#/end?from=qr` | Wrap-up; with all 7 stamps the visitor gets the Honey Expert badge to show at reception and save |

Only scanning a sign gives a stamp (stamps are saved on the phone). The passport's "Save my badge" button appears only after the FINISH sign is scanned. Staff open the staff pages from the **staff QR card** (`docs/staff-qr-card.pdf`, keep it at reception): visitor
statistics (`#/admin`) and printing the 9 signs (`#/signs`). They are not linked anywhere in the guide.
**Navigation:** a bottom tab bar on the main pages (Welcome with Mr Meldi, Passport with the stamp count, Map, Shop, Help); the top bar has only
the logo and the language button. Bee story pages show only the story (no bars).
**In-guide scanner:** the small round QR button (bottom right) opens the camera inside the guide (no need to switch to the
camera app). It only follows Gudem Bee Farm signs.
**For visitors who don't read much:** every step has a picture, and the Listen button reads the page aloud.
**Owner statistics:** scan the staff QR card, or open `<site>/#/admin` and type the staff PIN (ask the owner; it is not written in the repo). The QR posters page (`#/signs`) asks for the same PIN. Daily counts are kept forever (no automatic deletion).
The Finish page asks two one-tap questions (visit rating, Indonesia / Foreign), then shows a "Review us on Google" button to the farm's Google Maps listing (`farm.reviewUrl` in content.json; empty = no button). The dashboard filters by Day, Month, Year
or All; **Download this period (CSV)** saves it as a spreadsheet (choose All once a month as a backup and for reports).
To change the staff PIN, see "Change the staff PIN" below.

---

## Run it on your computer

```bash
cd Gudem-Bee-Farm
python3 -m http.server 8080
```
Open http://localhost:8080. To see the phone view, open DevTools (F12) and turn on the device toolbar.
To test offline use: load the page once, then go to DevTools → Network → **Offline** and reload.

## Put it online (free)

It is a plain static site with no build step.
- **Vercel:** `npx vercel` in this folder, or drag the folder onto vercel.com/new.
- **GitHub Pages:** push the folder to a repo, then go to Settings → Pages → Deploy from branch.

Then make a QR code for the URL and print it for the reception desk.

### Visitor statistics (Vercel only), already set up
This is done for gudem-bee-farm.vercel.app (December 2026). You only need these steps for a new Vercel project:
1. Link the project: `vercel link`
2. Add the free Redis store: `vercel integration add upstash/upstash-kv` (adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`)
3. Publish: push to GitHub `main` (Vercel deploys it), then open `<your-site>/#/admin`.

What is counted: guide opened, people checked in at the Start sign (a group leader, e.g. a kindergarten teacher, can
check in the whole group with one phone by entering the number of people), which
language was used, and on the Finish page the one-tap visit rating and Indonesia / Foreign. Hive signs, finishes and badges are not counted.
Each phone counts at most once per day for each of these. It stores no names, cookies, IP addresses or device IDs.
Daily totals are kept permanently. The dashboard filters by Day, Month (Jan to Dec), Year or All, and
"Download this period (CSV)" saves the chosen period as a spreadsheet (one row per day, Total at the bottom; choose All
monthly as a backup). "Visitors" on the dashboard = the people from the "Just me / A group" answer (asked once per phone; opening pages or scanning signs is not counted). Counting restarted on 16 Dec 2026.
Without steps 1–2 the guide still works normally. It just doesn't count.

---

### Staff pages
Open `<site>/#/admin` (or scan the staff QR card) and type the staff PIN. Three tabs at the top: **Statistics**,
**Bees & shop** (switches) and **QR posters** (print the signs). The PIN is asked once per browser tab, until **Lock**.

### Edit the guide in the browser (content editor, no code)
Open **`<site>/cms/`** (for example https://gudem-bee-farm.vercel.app/cms/) on a computer or tablet and tap
**Sign In with GitHub** (staff can also tap **Edit content** in the staff menu). **Guide content** then lists the parts
of the guide, one screen each (easy on a phone). The names and help texts are in Bahasa Indonesia with the English in brackets,
e.g. "Lebah dan cerita (Bees and stories)", "Harga (Price)"; the editor's own buttons (Save, Add, Expand All) stay in
English. Prefer English only? Tap **English** at the top of the editor (tap **Bahasa** to go back); it is remembered on that device. Each screen saves on its own; the other parts stay as they are. Every ✕ (delete) asks "Hapus ini?" first; a
removed item shows **Restore** until you save. **Every Save goes live for visitors:** never type test entries.

- Every text has **English** (required), **Indonesian** and **Chinese** boxes. An empty Indonesian or Chinese box shows English.
- **Add a product:** Shop products → Add → fill id (lowercase, no spaces), group, name, size, price, description, photo.
  Photos are made small automatically (WebP, 800 px). Remove or reorder products with the item's buttons.
- **Bees:** edit names, safety label, photos (credit and licence are required), story pages and voices. Never change
  the id or hive number of an existing bee (they are in its printed QR sign; publishing is blocked if you do).
- **Add a new bee species:** Lebah dan cerita (Bees and stories) → Add Bee → id (lowercase, e.g. `tetragonula-x`), the next free hive
  number, names, safety label, story pages. No animation yet? The guide draws a simple bee. Save, then print its QR sign
  on the staff page (QR posters) and put it at the hive. Finally a maintainer adds `id: number` to `PRINTED_SIGNS` in
  `tools/check.mjs` so that sign is protected too (the checker reminds you). A new bee that is not printed yet can be deleted (the ✕ on the bee, then OK); a printed bee cannot (publishing is blocked): hide it with the switch.
- **Voices and photos that replace an old one:** upload them under a **new file name**, so phones fetch the new file.
- **Reload the editor page before you start editing** (and do not keep it open for hours): it works from the copy of
  the content it loaded, so a change someone else published meanwhile (another editor, or a maintainer's push) could be
  written over. The publish check catches the most harmful cases, but reloading first avoids them.
- **Save** publishes in about a minute. If the automatic check finds a problem, nothing changes on the site and the
  error is in Vercel → Deployments → Build Logs.
- **Undo:** every save is a version on GitHub (repository → History of `content.json`). A maintainer can restore any
  older version; the editor's entry menu also shows recent changes.
- Honey and product texts: taste, texture and use only, never that it treats or prevents illness.
- The program is Sveltia CMS 5.1.0, stored in `cms/vendor/` so it keeps working (see `cms/vendor/VERSION.txt` to update).
  The forms come from `cms/config.yml`, made by `node tools/make-cms-config.mjs` (run it after changing the structure of
  content.json; the checker reminds you). The file is also valid for Decap CMS if Sveltia ever stops.

### Set up editor sign-in (once, about 5 minutes)
The editor's "Sign In with GitHub" needs a free GitHub OAuth App. Do this with the account that owns the repository
(ideally the farm's own GitHub account):
1. GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**.
   - Application name: `Gudem Bee Farm editor`
   - Homepage URL: `https://gudem-bee-farm.vercel.app`
   - Authorization callback URL: `https://gudem-bee-farm.vercel.app/api/cms-auth`
2. Register, then **Generate a new client secret**. Copy the Client ID and the secret (the secret is shown once).
3. Vercel → the project → Settings → Environment Variables: add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`
   (Production). Then Deployments → the newest → Redeploy. Never put the secret in a file in the repository.
4. **Add editors:** GitHub repository → Settings → Collaborators → Add people (role Write). Each editor needs a free
   GitHub account. **Remove an editor** the same way; they can no longer save, even if they are still signed in.
5. Test: open `<site>/cms/`, Sign In with GitHub, change a test text, save, check the live guide after a minute, then undo.
If the site address changes, update the two URLs in the OAuth App and `SITE` in `tools/make-cms-config.mjs`.
If the repository moves to another account, update `REPO` there too, then run `node tools/make-cms-config.mjs`.

### Keep it running for years (check once a year)
- **Accounts:** the GitHub repository, the Vercel project and the OAuth App belong to an account the farm controls,
  with at least two people who can log in. Move them before a student leaves.
- **Node.js on Vercel:** Project Settings → Node.js Version: choose the newest offered (old ones are retired).
- **Backups:** automatic. On the 1st of every month a GitHub Action (`.github/workflows/monthly-backup.yml`) saves all
  statistics into the **`backups` branch** of the repository: `stats-all.csv` (every day), `months/YYYY-MM.csv` (one
  file per finished month, never changed) and `switches.json`. That branch is never published, so the numbers stay
  private. Setup once: GitHub repository → Settings → Secrets and variables → Actions → New repository secret
  `STATS_PIN` = the staff PIN (change it there too if the PIN changes). Run it by hand: Actions → Monthly backup → Run
  workflow. A failed run e-mails the repository owner. An extra copy now and then (Statistics → All → Download CSV,
  kept in the farm's Google Drive) does not hurt.
- **Editor:** open `/cms/` and sign in. If it ever stops working, the guide is not affected; content.json can still be
  edited by hand, and `cms/vendor/VERSION.txt` explains how to update or swap the editor program.
- **QR signs:** never rename or delete the Vercel project (`gudem-bee-farm.vercel.app` is printed on every sign).

### Switch a bee or a product off (no code)
Open `<site>/#/admin` (staff PIN) → **Bees & shop**. Tap a switch: a bee the farm no longer keeps, or a product that is
sold out, disappears from every visitor's guide within a minute (passport, stamp count, badge, posters, shop). Tap again to
bring it back. Take the bee's hive sign down too. At least one bee always stays on. In texts, write `{bees}` instead of a
number of bees, so they stay right.

### Change the staff PIN
The staff PIN opens the statistics (`#/admin`) and the QR posters (`#/signs`). **Never write the PIN itself in any file**
(the repo can be read by others). Only its SHA-256 hash (64 random-looking letters and digits) is stored.

1. Pick the new PIN and make its hash (replace `123456`):
   - Mac: `printf '123456' | shasum -a 256`
   - Linux: `printf '123456' | sha256sum`
   - Windows PowerShell: `[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes('123456'))).Replace('-','').ToLower()`

   Copy the 64 characters (not the trailing `-`).
2. Paste it as `STAFF_PIN_HASH` in **both** `js/core.js` (the PIN screen) and `api/_pin.js` (the server, used by the statistics and the Bees & shop switches). They must match.
3. Bump `CACHE_VERSION` in `sw.js` so phones load the new version.
   Also update the GitHub secret `STATS_PIN` (Settings → Secrets and variables → Actions) so the monthly backup keeps working.
4. Run `node tools/check.mjs` ("All good"), commit and push to `main`.
5. Test on the live site: the new PIN opens `#/admin`, the old one is refused. Tell staff the new PIN in person.
   The staff QR card does not change.

(The `STAFF_PIN` env var on Vercel only changes the server check, not the PIN screen, so use the steps above.)

## How to edit the content (for the farm team)

**All text, prices and stories are in one file: `content.json`.** You do not need to touch any other file.

### Golden rules
1. Change only the text **inside the quotes** `"like this"`.
2. Keep every comma, `{ }` and `[ ]` as it is. A missing comma breaks the whole guide.
3. After editing, paste the whole file into https://jsonlint.com to check it. It should say **Valid JSON**.
4. Every text has three languages:
   ```json
   "title": { "en": "Harvest honey", "id": "Panen madu", "zh": "采收蜂蜜" }
   ```
   If you leave out `"id"` or `"zh"`, the English text is shown.

### Change a price
Find the product in `"products"` and edit `"price"`:
```json
"price": "Rp175,000",
```
To add a product: copy one `{ ... }` in `"products"`, give it a new `"id"`, `"group"` (`"honey"` or `"more"`), name, size,
price and description, and a photo made with `sh tools/optimize.sh photo.jpg` (crop it around the product first, upright, 4:5),
saved as `assets/photos/shop-<id>.webp`. Leave `"price"` empty to show "Ask at reception". The "About our honey" facts under the products are in `"funFacts"`.
The farm phone number on Help is in `"contact"` → `"number"` (+62 812-1348-3136).

### Steps and safety tips
Each item has a picture and a text: `{ "icon": "walk", "text": { "en": "...", "id": "...", "zh": "..." } }`

**Icon names you can use:** cup, bee, jar, straw, tree, gift, ticket, walk, eye, hand, no-touch, no-entry,
drop, knife, book, smile, clock, person, phone, alert, bulb, rain, home, info, map, bag, qr, ruler, hex,
flower, sun, pin, route, check. Please don't use emojis. Ask the developer if you need a new icon.

### Bees and hive signs (`"bees"`)
| Field | What it does |
|---|---|
| `id` | Short name inside the QR code (`#/bee/<id>`). Never change it after the sign is printed. |
| `sign` | Hive number on the printed sign (1–7, same as the farm's map board) |
| `name`, `short`, `scientific` | Full name (3 languages), short name, Latin name |
| `gif` | The bee's character animation (`assets/gif/`), shown on its story and on the passport stamps |
| `photo` | Real photo for the QR poster: `src`, `credit`, `license`, `link` (free licence only), optional `fit: "contain"` |
| `temper` | `gentle`, `careful` or `danger`: how the bee behaves towards people. Shown on posters, passport and story, with the bee suit tip for careful/danger bees |
| `story` | The story pages (see below). A page may have a `tag` ("Fun fact", "Visitor tip"), a real `photo` (`{"src": "bee"}` = the bee's main photo, or its own `{src, credit, license, link}`; the cartoon bee shrinks into the corner) and `suit: true` (bee suit card, once per careful/danger bee) |
| `look` | Colours for the simple drawing, used only when there is no GIF |

The farm's guide is in `"farm"` → `"guide"` (`video`, `poster`, `voice`): Mr Meldi welcomes visitors on the first
screen and the Start page; the Start page's "Listen to Mr Meldi" button plays his recording
in the visitor's language: `mr-meldi-welcome-3.mp3` (Indonesian, his own voice), `mr-meldi-welcome-en.mp3` and
`mr-meldi-welcome-zh.mp3` (English and Chinese, AI voice made by the team), all in `assets/audio/`. To replace one: run `sh tools/optimize.sh <file>`, give it a NEW file name and
update `farm.guide.voice` in `content.json` (phones keep a saved copy of the old file, so the same name would not update).

After adding or removing a bee, print the signs again. The QR code uses the bee's `id`, so don't change the
`id` of a hive that already has a printed sign.

### Bee stories (GIF + text + student voices)
A hive QR code opens only the story: one page at a time, the visitor moves with the arrows (or a swipe).
Each bee has `"story"`, a list of pages. While it is empty, 4 blank template pages are shown. Stories now have 5–6 short pages each, written to be easy to read aloud.
```json
"story": [
  { "gif": "assets/gif/itama-1.webp",
    "text": { "en": "Hi, I'm Itama!", "id": "Hai, aku Itama!", "zh": "你好，我是 Itama！" },
    "voice": { "en": "assets/audio/itama-1-en.mp3", "id": "assets/audio/itama-1-id.mp3", "zh": "assets/audio/itama-1-zh.mp3" } }
]
```
Voice plays only when the visitor taps it. Missing languages fall back to English. GIFs and voices are saved for offline use.
Keep GIFs small (square, about 600 px, under 1 MB each) and voice clips short: run `sh tools/optimize.sh recording.m4a` (mono, 16 kHz, 20 kbps, about 15 KB per page).

### Honey Passport text
`"passport"` holds the "How it works" steps and "Good to know" tips.

### Add photos
1. Make the photo about 1000 px wide and under 150 KB (use https://squoosh.app).
2. Put it in `assets/photos/`.
3. Set it on the bee (`"photo"`, with credit and licence) or product (`"image"`).
Use only photos with a free licence (iNaturalist or Wikimedia Commons: CC BY, CC BY-SA, CC0). Never Pinterest.

### The farm map
1. The map page draws its own clean map (no photo of the farm sign).
2. Move each place's `mapX` and `mapY` so the pins sit in the right places. Bees are not on the map (the hives move often).

### Buttons and labels
All button text and headings are in the `"ui"` section. Words in curly brackets, such as `{n}`, `{total}`,
`{min}` and `{name}`, are filled in by the app, so keep them in every language.

### After editing
Visitors get the new content the next time they open the guide with signal.
If you change `index.html`, anything in `js/` or `styles.css`, also change `CACHE_VERSION` in `sw.js`
(e.g. `v13` → `v14`). Before publishing, run `node tools/check.mjs`: it lists broken JSON, missing files and
missing translations, and warns about words that sound like health claims.

**Safety net when publishing:** Vercel runs the same check (`vercel.json` → `node tools/check.mjs`) before every
publish. If it finds an ERROR, the new version is not published and the previous one stays live; the error is shown in
the Vercel dashboard (Deployments → the failed one → Build Logs). Fix it and push again. The check also stops a change
that would break a printed QR sign (a bee id or hive number changed or removed).

---

## Still to confirm with the farm

Notes marked `"_todo"` in `content.json` show where these go.
- **Hive 3:** now *Lepidotrigona terminata* (farm booklet and GIFs). The map board said *Tetragonula drescheri*.
  The booklet also lists *Tetragonula testaceitarsis*. Which 7 bees are at the 7 hives?
- Draft bee stories (written with AI from the farm booklet and lianimul.github.io/GudemBeeFarm): check every fact
- Per-page GIFs and the students' voice recordings
- Draft bee facts, taste notes and "why here" reasons
- Indonesian and Chinese text should be checked by a native speaker

## Files
```
index.html            page shell and icons
styles.css            design (honey, brown, leaf green, cream)
js/core.js            shared tools (App.*)
js/pages/*.js         one file per page: start, passport, bee-story, end, map, shop, help, signs, admin, language
js/main.js            loads content.json, top bar, bottom tab bar, chooses the page
content.json          <- all editable content
sw.js                 offline support
api/                  visitor statistics (Vercel Functions + Upstash Redis)
tools/check.mjs       checker: node tools/check.mjs
assets/               gif/, photos/, maps/ (distribution maps), audio/, illus/ (icons), logo, vendor/qrcode.js (MIT)
AGENTS.md, CLAUDE.md  rules for AI tools          PANDUAN.md  student guide (Bahasa Indonesia)
.claude/skills/       add-bee-story, verify-guide
```
