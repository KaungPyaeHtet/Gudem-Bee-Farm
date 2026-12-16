# Design

## Context

- The guide is static (plain HTML/CSS/ES5 JS, no build, no npm in the app) and reads everything from one file,
  `content.json` (about 2,400 lines: `farm`, `products`, `bees[].story[]`, `ui` with ~150 keys, `faq`, `funFacts`, `ranks`,
  `tour`, `posters`, `about`, `credits`, plus `_readme`/`_todo` notes). Assets live in `assets/photos`, `assets/audio`, `assets/gif`.
- GitHub `main` auto-deploys to Vercel (Hobby). Vercel already runs three small Functions in `api/` (no dependencies)
  and the Upstash store for stats and the Bees & shop switches.
- `tools/check.mjs` already exits with code 1 on errors, so it can act as a gate.
- Story page photos are stored either as the string `"bee"` (use the bee's main photo) or as an object
  `{src, credit, license, link, fit}`; voices carry a cache-busting query (`?v=6`).
- See proposal.md for why; see the three spec files for the required behaviour.

## Goals / Non-Goals

**Goals:**
- Farm staff edit content in a browser form; every save is a Git commit; nothing can break the live guide.
- No new paid service, no new database, nothing that needs updating to keep working; works if the CMS project disappears.

**Non-Goals:**
- Deleting a bee in the editor (its printed sign would break); removing a bee from view is done with the PIN switches.
  (Adding a species IS in scope since 16 Dec 2026: the owner plans more species; a new bee gets a new QR sign.)
- Processing voice recordings (noise removal) in the browser; voices are uploaded already processed.
- Editing the guide's code, map positions or the staff QR card.
- A preview of the visitor guide inside the editor (editors check the live site after about a minute).

## Decisions

1. **Sveltia CMS, vendored.** A single JS file, Git-based, GitHub backend, Decap-compatible `config.yml`, and it can
   convert and resize images in the browser (WebP, max width). We pin one release and commit it as `cms/sveltia-cms.js`
   instead of loading it from a CDN, so the editor keeps working even if the CDN or the project changes.
   *Alternatives:* Decap CMS (older, no built-in image conversion, but same config, so it stays the fallback);
   Pages CMS (hosted app, another service to depend on); TinaCMS (needs a build step and its cloud); a hosted CMS like
   Sanity (another company's free plan for 10 years, and the guide would need rewriting).

2. **One "Guide content" entry that models the whole `content.json`.** Decap/Sveltia file collections write the whole
   file from the fields they know, so any key without a field would be lost on save. A generator,
   `tools/make-cms-config.mjs`, reads `content.json` and writes `cms/config.yml` covering every key: visible sections as
   collapsible groups, `_notes` and internal data (map positions, colours, `look`) as hidden fields. A small overrides table in
   the generator sets labels, hints and widget types (image, file, select, markdown-free text). The checker regenerates
   the config and fails if the committed one differs (spec: Editor forms match the content).
   *Alternative:* split `content.json` into several files. Rejected: changes how the guide loads data and the rule "all
   visitor text in content.json".

3. **Text fields as `{en, id, zh}` objects.** Each text becomes an object field with three string fields, English
   required. This keeps the current JSON shape, so the guide's `App.t()` works unchanged. (Sveltia's own i18n mode
   expects one file per language, which does not fit.)

4. **Bees: add and edit, no delete.** The bees list allows Add but not remove or reorder. `id` and `sign` are editable
   (a new bee needs them) with hints and patterns; the checker's printed-sign list blocks any change to a printed bee
   (decision 7) and warns about new bees until their sign is printed and listed. Without a GIF the guide draws the bee.

5. **Story page photo: one object shape.** The CMS cannot edit "string or object" in one field, so the content is
   migrated once from `"photo": "bee"` to `"photo": {"src": "bee"}` and the guide accepts both forms (a one-line change in
   `bee-story.js`; also `tools/check.mjs`). This is the only change to the guide's code.

6. **Sign-in: own OAuth helper on Vercel.** A GitHub OAuth App (owned by the farm's GitHub account) plus
   `api/cms-auth.js` (no dependencies) does the standard Decap/Sveltia handshake: `/api/cms-auth` redirects to GitHub,
   `/api/cms-auth?code=...` exchanges the code and hands the token to the editor window. Client id and secret are Vercel
   env vars (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`); without them the helper returns a clear "not set up" page.
   Write access is enforced by GitHub itself (only collaborators can commit). The repository is private, so the
   OAuth scope is `repo`. Sveltia's "sign in with token" remains
   as a fallback for maintainers.
   *Alternatives:* the Sveltia/Decap authenticator on Cloudflare Workers (a second hosting account to keep alive);
   token-only sign-in (too hard for farm staff).

7. **Publish gate on Vercel.** `vercel.json` sets `buildCommand: "node tools/check.mjs"` and `outputDirectory: "."`,
   so the existing files are served as now, but a failed check fails the deployment and Vercel keeps the previous one
   live. The checker gains: a fixed list of printed QR signs (`{itama: 1, ...}`) that must still exist unchanged;
   warnings for health-claim words in en/id/zh and for missing translations; the config-up-to-date check.
   This is a check, not a build: the guide still runs unchanged from `python3 -m http.server`.

8. **Uploads.** Media folders per field: photos to `assets/photos/`, voices to `assets/audio/`, animations to
   `assets/gif/`. Images are converted to WebP (quality ~65, max 800 px wide) in the browser; file size limits per field
   (photo 150 KB, voice 500 KB). Phones cache files by name, so the voice and photo hints tell editors to upload a
   replaced file under a new name; the checker warns when two content entries use the same file.

9. **Offline cache untouched.** `sw.js` must never cache `/cms/` or the OAuth helper; the guide never links to `/cms/`.

## Risks / Trade-offs

- [The CMS drops a key it has no field for, losing data] → generator covers every key; checker fails when config is
  stale; an automated round-trip test (load and save without changes gives identical JSON) before going live.
- [Sveltia CMS stops being maintained] → vendored pinned file keeps working; config is Decap-compatible, so switching
  means replacing one JS file; hand-editing `content.json` always works.
- [GitHub OAuth App or account lost when students leave] → create it under the farm-owned GitHub account; README
  explains how to recreate it in 5 minutes; token sign-in as fallback.
- [An editor saves a health claim or a bad translation] → field hints, checker warnings visible in Vercel logs, and
  every save is a commit that can be reverted.
- [Two editors save at the same time] → the CMS detects the newer version on GitHub and asks to reload; worst case is
  a Git conflict a maintainer resolves.
- [A failed check blocks a good urgent change, e.g. a price] → the dashboard shows the exact error; the checker only
  fails on real breakage, everything else is a warning.
- [The vendored CMS file is large (around 1-2 MB)] → it lives only under `/cms/`, is never cached by the guide, and
  visitors never download it.
- [Editor JSON formatting differs from the hand-written file] → accept the CMS's formatting after the first save
  (2-space JSON); the round-trip test checks content, not whitespace.

## Migration Plan

1. Add files (CMS, config generator, OAuth helper, checker updates, photo migration, `vercel.json`) and test locally
   with token sign-in against a test branch; run the round-trip test.
2. Farm owner (or maintainer) creates the GitHub OAuth App and sets the two Vercel env vars (README steps).
3. Push (only when the owner says so). Verify: sign in, change a test text, see it live, revert it.
4. Add the farm's editors as GitHub collaborators.
5. Rollback: remove `cms/`, `api/cms-auth.js` and `vercel.json` (or revert the commit); the guide is unaffected.

## Open Questions

- Which GitHub account owns the OAuth App (ideally the farm's own, as part of moving the repo there). The steps are the
  same for any account; only who clicks them changes.
