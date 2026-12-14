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
- The bee speaks in first person: "Hi, I'm Itama!". 3–4 pages, 2–3 short sentences each, all three languages.
  No health or medical claims.
- Keep the bee `id` unchanged: it is printed inside the QR code on the hive sign.
- Every language: `{ "en": "...", "id": "...", "zh": "..." }`. Missing languages fall back to English.

## Steps
1. **Files**
   - Every new file goes through `sh tools/optimize.sh <file>` (keeps the guide small for busy farm Wi-Fi):
     GIF → `assets/gif/<name>.webp` (animated, ~30 KB), photo → `assets/photos/<name>.webp`, voice → `assets/audio/<name>.mp3`.
     Name them `<id>.webp` (bee character) or `<id>-<page>.webp` (one page).
   - Voice → `assets/audio/<id>-<page>-<lang>.mp3`, mono, 64 kbps, short.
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
   - Story pattern (keep it consistent for all bees, 4 pages):
     1. `"title"` ("Meet Canifrons, the Forest Guardian") + who I am and what I look like, with `"photo": "bee"` (close-up)
     2. my home / how I behave, with the nest or guard photo if there is one (`"tag"` Visitor tip + `"suit": true` for biting bees)
     3. my honey (bee GIF alone)
     4. where I live, with the distribution map `assets/maps/<id>.webp` (`fit: "contain"`, tag "Where I live")
   - A page can have `"title"` (bold heading in the bubble) and `"tag"` ("Visitor tip", "Where I live").
   - A page can show a real photo that explains it (close-up, nest entrance, guards at the door): `"photo": "bee"`
     (the bee's main photo) or `"photo": { "src", "credit", "license", "link" }`. The bee GIF then shrinks into the
     corner, presenting the photo; visitors tap it to see it full screen. Use it where a picture explains the text.
   - `"suit": true` shows the bee suit card on that page. Use it once per careful/danger bee (its visitor tip page).
   - Set `"temper"`: `gentle` / `careful` / `danger` (how it behaves towards people; owner confirms).
3. **Replacing a species** (e.g. hive 3): edit that bee's `id`, `name`, `short`, `scientific`, `gif`, `photo`, and
   (no other list to update). A new `id` means the hive's QR sign must be reprinted (`#/signs`).
4. Run `node tools/check.mjs`, then the `verify-guide` skill.
5. If you changed the data format, update `AGENTS.md`, `PANDUAN.md` and `README.md` in the same change.
