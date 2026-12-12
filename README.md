# Gudem Bee Farm Visitor Guide (iteration 1 prototype)

A mobile web guide for visitors. They scan a QR code at the reception, choose a language and
follow the visit stop by stop. It has no app to download, no login and no tracking, and it keeps
working without signal once it has loaded.

**Languages:** English, Bahasa Indonesia, 中文 (Simplified Chinese)
**The Honey Passport (9 QR codes):** a local guide leads the group, and the QR signs fill in the details.
| Sign | Opens | What happens |
|---|---|---|
| Start (entrance) | `#/start?from=qr` | Check-in (counted), farm welcome, how the passport works |
| Hive 1–7 | `#/bee/<id>?from=qr` | A stamp is added, then the bee tells its own story in 6 short chapters |
| Finish (exit) | `#/end?from=qr` | Wrap-up; with all 7 stamps the visitor gets the Honey Expert badge to show at reception and save |

Only scanning a sign gives a stamp (stamps are saved on the phone). Staff print all 9 signs from Help → Staff (`#/signs`).
**Top bar only:** logo with stamp count (opens the passport), Map, Help, Language (switches in place). No bottom bar.
**For visitors who don't read much:** every step has a picture, and the Listen button reads the page aloud.
**Owner statistics:** Help → Staff → Visitor statistics (`#/admin`, PIN protected).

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

### Turn on visitor statistics (Vercel only)
1. Link the project: `vercel link`
2. Add the free Redis store: `vercel integration add upstash/upstash-kv` (adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`)
3. Choose an owner PIN: `vercel env add ADMIN_PIN production`
4. Deploy: `vercel --prod`, then open `<your-site>/#/admin`.

What is counted: guide opened, Start sign check-ins, Finish sign scans, badges earned, each hive page opened, and which language was used.
Each phone counts at most once per day for each of these. It stores no names, cookies, IP addresses or device IDs.
Without steps 1–3 the guide still works normally. It just doesn't count.

---

## How to edit the content (for the farm team)

**All text, prices and stops are in one file: `content.json`.** You do not need to touch any other file.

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
"price": "IDR 175,000",
```

### Change the order of stops
Each stop has an `"order"` number. The guide sorts the stops by this number, so to swap two
stops just swap their numbers. You do not need to move the blocks.

### Change a stop
| Field | What it does |
|---|---|
| `title` | Name of the stop |
| `steps` | "What to do here" list (2–4 short lines) |
| `durationMin` | Minutes the stop takes. The welcome screen adds them up for the total time. |
| `needsStaff` | `true` shows the "Staff will help you here" badge, `false` shows "Self-guided" |
| `story` | "Did you know?" box. Use `null` to hide it. |
| `safety` | List of safety tips. Use `null` to hide it. |
| `rainNote` | "If it's raining" box. Use `null` to hide it. |
| `icon` | Icon name shown when there is no photo (see list below) |
| `audio` | Optional recorded voice file, e.g. `"assets/audio/harvest-en.mp3"`, or one per language `{ "en": "...", "id": "..." }`. Played by Listen instead of the phone's voice. |
| `image` | Photo path, e.g. `"assets/photos/harvest.jpg"`. Leave as `""` for the placeholder. |
| `mapX`, `mapY` | Where the number sits on the map, in % from the left and from the top (0–100) |

### Steps and safety tips
Each item has a picture and a text: `{ "icon": "walk", "text": { "en": "...", "id": "...", "zh": "..." } }`

**Icon names you can use:** cup, bee, jar, straw, tree, gift, ticket, walk, eye, hand, no-touch, no-entry,
drop, knife, book, smile, clock, person, phone, alert, bulb, rain, home, info, map, bag, qr, ruler, hex,
flower, sun, pin, route, check. Please don't use emojis. Ask the developer if you need a new icon.

### Bees and hive signs (`"bees"`)
| Field | What it does |
|---|---|
| `sign` | Hive number on the printed sign (1–7, same as the farm's map board) |
| `short`, `greeting` | Short name, and what the bee says first (in its own voice) |
| `voice` | Optional recorded voices per chapter (see below) |
| `name`, `scientific` | Bee name and Latin name |
| `look` | Colours and size (mm) for the bee drawing |
| `intro` | Background story |
| `facts` | 4 tiles: `icon`, `value` (short, numbers are best), `label` |
| `taste` | `sweet`, `sour`, `bitter` from 0 to 5, shown as bars |
| `tasteNote`, `whyHere` | Taste in words, and why the hive is placed there |
| `product` | id of a honey in `"products"` to link to, or `""` |
| `mapX`, `mapY` | Position of the hive on the map |

After adding or removing a bee, print the signs again. The QR code uses the bee's `id`, so don't change the
`id` of a hive that already has a printed sign.

### Bee voices (recorded by students)
Each bee page has 6 chapters: `greet`, `look`, `behave`, `honey`, `story`, `why`. Listen plays a recording when there is
one for that chapter, otherwise the phone reads the text aloud. Put MP3 files in `assets/audio/` and add to the bee:
```json
"voice": {
  "greet": { "en": "assets/audio/itama-greet-en.mp3", "id": "assets/audio/itama-greet-id.mp3", "zh": "assets/audio/itama-greet-zh.mp3" },
  "honey": { "en": "assets/audio/itama-honey-en.mp3" }
}
```
Missing chapters or languages simply use the phone's voice. Keep each clip short (20–40 s, mono, 64 kbps MP3).
The chapter text the bee "says" is `greeting` (first chapter), `intro` + `facts`, `behaviour`, `tasteNote`, `history`, `whyHere`.

### Honey Passport text
`"passport"` holds the "How it works" steps and "Good to know" tips. The badge reward line is `ui.badgeReward`.

### Add photos
1. Make the photo about 1000 px wide and under 150 KB (use https://squoosh.app).
2. Put it in `assets/photos/`.
3. Set `"image": "assets/photos/your-photo.jpg"` on the stop or product.

### Use the real farm map
1. Save the map as `assets/map.jpg` (or .png or .svg).
2. Set `"mapImage": "assets/map.jpg"` in `"farm"`.
3. Move each stop's `mapX` and `mapY` so the numbers sit in the right places.

### Buttons and labels
All button text and headings are in the `"ui"` section. Words in curly brackets, such as `{n}`, `{total}`,
`{min}` and `{name}`, are filled in by the app, so keep them in every language.

### After editing
Visitors get the new content the next time they open the guide with signal.
If you change `index.html`, `app.js` or `styles.css`, also change `CACHE_VERSION` in `sw.js`
(e.g. `v1` → `v2`).

---

## Still to confirm with the farm (sample data for now)

Notes marked `"_todo"` in `content.json` show where these go.
- Order of stops, minutes per stop, and which stops always need staff (the rubber tree stop especially)
- Taste notes for the three honeys
- Total visit time (currently 80 min) and where the toilets are
- **All bee facts, taste scores and "why here" reasons**: which 5 species the farm really keeps, and where
- The real map and photos of each stop
- Indonesian and Chinese text should be checked by a native speaker

## Files
```
index.html            app shell
styles.css            design (honey, brown, leaf green, cream)
app.js                screens and navigation (no frameworks)
content.json          ← all editable content
sw.js                 offline support
api/                  visitor statistics (Vercel Functions + Upstash Redis)
manifest.webmanifest  "Add to home screen" info
assets/               icon, map placeholder, photos/, vendor/qrcode.js (MIT)
```
