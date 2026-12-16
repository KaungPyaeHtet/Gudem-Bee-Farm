---
name: add-bee-story
description: Add or change a bee's story in the Gudem Bee Farm guide - story pages, GIF animations, student voice recordings, real photos, or replacing a species. Use when the team sends new GIFs, MP3 voices, story text or bee photos.
---

# Add a bee story

A hive QR code opens `#/bee/<id>`, which shows only that bee's story, one page at a time
(`js/pages/bee-story.js`). All story content is data in `content.json` → `bees[]`. Do not change code for this.

## Rules
- GIFs and voices come only from the team. Story text: use the team's text; draft it yourself only when asked,
  from farm sources (farm booklet, https://lianimul.github.io/GudemBeeFarm/), and mark the bee `_storyTodo` for review.
- The bee speaks in first person: "Hi, I'm Itama!". 5–6 pages, 2–3 short sentences each (easy to read aloud for the voice recording), all three languages.
  No health or medical claims.
- Keep the bee `id` unchanged: it is printed inside the QR code on the hive sign.
- Every language: `{ "en": "...", "id": "...", "zh": "..." }`. Missing languages fall back to English.

Story text, photos and voices of existing bees can also be changed by the farm team in the content editor
(`<site>/cms/` → Guide content → Bees and stories), and they can add a new species there (Add Bee). Use this skill
for new GIFs, voice processing, photo research and bigger changes; after a new bee's QR sign is printed, add it to
`PRINTED_SIGNS` in tools/check.mjs.
After changing the structure of content.json (new keys), run `node tools/make-cms-config.mjs` so the editor's forms match.

## Steps
1. **Files**
   - Every new file goes through `sh tools/optimize.sh <file>` (keeps the guide small for busy farm Wi-Fi):
     GIF → `assets/gif/<name>.webp` (animated, ~30 KB), photo → `assets/photos/<name>.webp`, voice → `assets/audio/<name>.mp3`.
     Name them `<id>.webp` (bee character) or `<id>-<page>.webp` (one page).
   - Voice → `assets/audio/<id>-<page>-<lang>.mp3`, made by `tools/optimize.sh` (mono, 16 kHz, 20 kbps: about 15 KB per page).
     Recording tip: wait one second after the last word before stopping, or the last word gets cut off.
     Replacing a voice that is already live: keep the file name and add a version to its path in content.json
     (`"assets/audio/fuscobalteata-3-id.mp3?v=2"`), so phones that saved the old one fetch the new one.
     Clean them, but never cut words (owner's choice, Dec 2026): no noise gate, and only the silence before the
     first word and after the last word is shortened. Don't ask for re-recordings over small noises. The voices are made this way:
     1. DeepFilterNet AI noise removal: `deep-filter -D file.wav` (free program, 48 kHz mono WAV in; no `--pf`).
     2. ffmpeg: `highpass=f=80,lowpass=f=7000`, then edge silence only:
        `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.3:detection=peak,areverse,`
        `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.4:detection=peak,areverse`
        (keeps 0.3 s before and 0.4 s after the speech), then two-pass `loudnorm` with `linear=true`, then a soft
        ending `areverse,afade=t=in:d=0.15,areverse,afade=t=in:d=0.02,apad=pad_dur=0.2` (recordings that stop
        mid-sound don't click).
     3. Mono, 16 kHz, 20 kbps MP3. Compare the length with the original: only a little silence should be gone.
   - Photo → `assets/photos/bee-<id>.webp` (≤ 150 KB), CC-licensed only (iNaturalist / Wikimedia Commons;
     never Pinterest). Look at candidates before choosing: sharp, whole bee visible, correct species.
2. **content.json**, inside the bee:
   ```json
   "gif": "assets/gif/itama.webp",
   "photo": { "src": "assets/photos/bee-itama.webp", "credit": "Angie Gan", "license": "CC BY 4.0", "link": "https://..." },
   "story": [
     { "text": { "en": "Hi, I'm Itama!", "id": "Hai, aku Itama!", "zh": "你好，我是 Itama！" },
       "voice": { "en": "assets/audio/itama-1-en.mp3", "id": "assets/audio/itama-1-id.mp3", "zh": "assets/audio/itama-1-zh.mp3" } },
     { "gif": "assets/gif/itama-2.webp", "text": { "en": "..." } }
   ]
   ```
   - `bees[].gif` shows on every page; a page's own `gif` overrides it.
   - Empty `story` = 4 blank template pages (used while the team is still writing).
   - `photo.fit: "contain"` shows the whole photo (use for museum-specimen pictures).
   - Story pattern (keep it consistent for all bees, 5–6 pages):
     1. `"title"` ("Meet Canifrons, the Forest Guardian") + "Hi, I'm ... My full name is ... I'm about ... mm long", with `"photo": {"src": "bee"}`
     2. `"tag"` "Fun fact": one thing to spot (spoon legs, floury face, milky wing tips). The Finish page shows this page.
     3. my home, with the nest photo if there is one
     4. how I behave (`"tag"` Visitor tip + `"suit": true` for careful/danger bees, guard photo if there is one)
     5. my honey (bee GIF alone; skip or merge if short)
     6. where I live, with the distribution map `assets/maps/<id>-3.webp`, 800 px wide (a replaced map gets a new name like `<id>-4.webp`) (`fit: "contain"`, tag "Where I live")
   - Write like you talk: short sentences, everyday words, numbers as "about 5 millimetres". Nutrition facts from the farm are fine (antioxidants, energy); no claims that honey treats illness.
   - A page can have `"title"` (bold heading in the bubble) and `"tag"` ("Visitor tip", "Where I live").
   - A page can show a real photo that explains it (close-up, nest entrance, guards at the door): `"photo": {"src": "bee"}` (the content editor at /cms/ needs this object form; the older `"bee"` still works)
     (the bee's main photo) or `"photo": { "src", "credit", "license", "link" }`. The bee GIF then shrinks into the
     corner, presenting the photo; visitors tap it to see it full screen. Use it where a picture explains the text.
   - `"suit": true` shows the bee suit card on that page. Use it once per careful/danger bee (its visitor tip page).
   - Set `"temper"`: `gentle` / `careful` / `danger` (how it behaves towards people; owner confirms).
3. **Replacing a species** (e.g. hive 3): edit that bee's `id`, `name`, `short`, `scientific`, `gif`, `photo`, and
   (no other list to update). A new `id` means the hive's QR sign must be reprinted (`#/signs`).
4. Run `node tools/check.mjs`, then the `verify-guide` skill.
5. If you changed the data format, update `AGENTS.md`, `PANDUAN.md` and `README.md` in the same change.
