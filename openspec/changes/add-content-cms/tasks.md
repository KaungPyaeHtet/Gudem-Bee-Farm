# Tasks

## 1. Publish checks (gate first, so every later step is protected)

- [x] 1.1 Add the printed QR sign list (`itama: 1` ... `fuscobalteata: 7`) to `tools/check.mjs` and fail when a listed bee is missing or its id/sign changed; verify by temporarily renaming `itama` (check exits 1 with a clear message) and restoring it (check prints "All good")
- [x] 1.2 Add warnings for health-claim words (en/id/zh list from the publish-checks spec) in product descriptions, funFacts and story pages, and for visitor texts with English but no Indonesian/Chinese; verify with a temporary "heals wounds" description (warning printed, exit 0)
- [x] 1.3 Add `vercel.json` with `buildCommand: "node tools/check.mjs"` and `outputDirectory: "."`; verify locally that `node tools/check.mjs` exits 0, and that the guide still runs from `python3 -m http.server` unchanged
- [x] 1.4 Document the publish gate in AGENTS.md, README.md and PANDUAN.md ("a failed check keeps the old version live; see the Vercel dashboard") and verify the three files mention it

## 2. Content shape the editor can handle

- [x] 2.1 Make the guide accept story photos as `{"src": "bee"}` as well as `"bee"` (bee-story.js and tools/check.mjs), then migrate content.json to the object form; verify every story page with a photo still shows it (browser check of all 7 bees) and the checker passes
- [x] 2.2 Document the story photo format change in the add-bee-story skill (both copies) and README's story section; verify `.claude/skills` and `.agents/skills` stay identical (`diff -r`)

## 3. Editor forms (config generator)

- [x] 3.1 Write `tools/make-cms-config.mjs`: reads content.json and writes `cms/config.yml` with one "Guide content" entry covering every key (sections as collapsible groups, `{en,id,zh}` objects as three fields with English required, `_notes`/positions/colours as hidden fields), overrides for labels, hints (no health claims, first person, free licence) and widgets (image/file/select); verify every top-level and nested key of content.json appears in the generated config (script self-check)
- [x] 3.2 Configure fields per spec: products add/edit/reorder/remove; bees edit only (no add/remove) with `id`/`sign` read-only; photo credit+licence required for bee and story photos; media folders `assets/photos`, `assets/audio`, `assets/gif`; image conversion to WebP max 800 px and size limits (photo 150 KB, voice 500 KB); verify by reading the generated YAML for each of these settings
- [x] 3.3 Make `tools/check.mjs` regenerate the config in memory and fail when `cms/config.yml` differs ("run node tools/make-cms-config.mjs"); verify by adding a dummy ui key (check fails) and regenerating (check passes)
- [x] 3.4 Add the duplicate-file warning (two entries using the same media file) to the checker; verify with a temporary duplicate

## 4. Editor page

- [x] 4.1 Vendor a pinned Sveltia CMS release as `cms/sveltia-cms.js` (record version and licence in a comment and in README) and add `cms/index.html` that loads it with `config.yml`; verify `/cms/` loads locally with no console errors
- [x] 4.2 Make sure `sw.js` never caches `/cms/` or `/api/cms-auth` and the guide never links to `/cms/`; bump `CACHE_VERSION`; verify in the browser that a guide visit stores no `/cms/` file in Cache Storage
- [x] 4.3 Round-trip test (Sveltia test backend seeded with the real content.json; GitHub sign-in comes at go-live): content.json stored once in the editor's format (output option omit_empty_optional_fields; harmless normalisations such as `suit: false`; guide re-tested: 19/19 story photos, checker passes); then edited one price and Itama page 2's Indonesian text and saved: the saved file differs in exactly those 2 values. Also fixed two editor summaries found on the way (bee names, title/text spacing)

## 5. Sign-in helper

- [x] 5.1 Write `api/cms-auth.js` (no dependencies): redirect to GitHub OAuth (scope `repo`) with a state value, handle the callback, exchange the code using `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET`, and hand the token to the editor window in the Decap/Sveltia message format; return a clear "not set up yet, see README" page when the env vars are missing; verify with a local run without env vars (message page) and by unit-checking the state/redirect URL
- [x] 5.2 Point `cms/config.yml` backend at the repo, branch `main`, and `base_url` = the site + `auth_endpoint: api/cms-auth`; verify the generated config contains them and no secret
- [x] 5.3 Write the README and PANDUAN steps "Set up editor sign-in" (create the GitHub OAuth App under the farm's account, callback URL, the two Vercel env vars, add editors as collaborators, how to remove one); verify the steps by following them once on the real accounts in task 6.2

## 5b. Adding bee species (owner request, 16 Dec 2026)

- [x] 5b.1 Allow Add on the bees list (no delete/reorder), id/sign editable with hints and patterns, name/short/temper required; checker: basics for every bee, warning for bees not yet in PRINTED_SIGNS; verified: simulated 8th bee gives 8 stamps, "8 kinds", its own QR link + stamp, 10 poster pages, a switch; changing Itama's hive number is still blocked; the editor shows "Add Bee" with empty id/sign boxes

## 6. Go live and integration checks

- [x] 6.1 Run `node tools/check.mjs` and the verify-guide browser walk (all pages, 3 languages, 9 posters) to confirm the visitor guide is unchanged; verify no console errors
- [ ] 6.2 After the owner says "push": create the OAuth App and env vars with the owner, push, sign in at `<site>/cms/`, change a test text, confirm the commit changes only that value and that it appears live within a few minutes, then revert it from the editor history; verify a non-collaborator account cannot save
  - Done 16 Dec 2026: OAuth App + Vercel env vars set (two fixes found on the way: a trailing dot in the redirect URI, a wrong client secret; the helper now trims codes and names GitHub's reason). Live saves: the first, made from an editor opened before a push, overwrote one new label (restored; docs now say reload first) and was not deployed by Vercel; the second (Bees screen) deployed by itself and changed only its own value. Still open: confirm a non-collaborator cannot save.
- [x] 6.3 Push a deliberately broken content.json to a preview branch and verify Vercel refuses the deployment while production stays on the previous version
- [x] 6.4 Add "How to edit with the CMS" (sections, three languages, photos, voices with new file names, undo) to README, PANDUAN and AGENTS, plus the yearly checks (Node version, OAuth App owner, CMS file); verify the docs and the skills mention `/cms/`

## Workflow follow-up

- Archive the change after the owner has used the editor once successfully.
- Verify the archived result (`openspec validate`, main specs created for the three capabilities).
