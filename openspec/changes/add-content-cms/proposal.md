# Proposal

## Why

All guide content (bees, stories, prices, products, texts in three languages) lives in `content.json`, and today the only
way to add or change it is editing that file by hand. One missing comma breaks the whole guide, and the people who will
maintain it for the next 10 years (the farm owner, rotating NUS and Politeknik students) are not developers. The PIN
switches (Bees & shop) only turn existing things on or off; they cannot add a product, change a price or fix a story text.

## What Changes

- New content editor at `<site>/cms/`, built on Sveltia CMS (a free, open-source, Git-based CMS whose config is
  Decap CMS compatible). Editors fill in forms; saving commits the change to `content.json` / `assets/` on GitHub `main`,
  and Vercel publishes it in about a minute. Every save is a Git commit, so any old version can be restored.
- Editable in forms, each text with English / Indonesian / Chinese fields:
  - Shop products: add, edit, reorder, remove (name, group, size, price, description, photo).
  - Bees: names, safety label, product link, main photo (with credit and licence), and story pages
    (title, tag, text, page photo, voice file per language). Existing bee ids and hive numbers cannot be changed in the
    form (they are printed in the QR signs).
  - Farm contact and Instagram, FAQ, "About our honey" facts, "Our story", ranks, tour steps, and the interface texts.
- Photo uploads are shrunk in the browser before saving (WebP, at most 800 px wide), so files stay small for farm Wi-Fi.
- Editors sign in with their GitHub account. A small sign-in helper (`api/cms-auth`, no dependencies) runs on the
  existing Vercel project; only people added to the GitHub repo can save.
- A broken or rule-breaking edit never goes live: Vercel runs `node tools/check.mjs` before publishing, and a failed
  check keeps the previous version online. The checker gains warnings for health-claim words and missing translations.
- The CMS program file is kept in the repo (pinned version), not loaded from a CDN, so the editor keeps working for years.
- The visitor guide's code is unchanged, except a tiny compatibility tweak if the story photo format needs it
  (see design). The PIN switches stay for quick daily on/off (e.g. "sold out today").
- Docs (README, PANDUAN, AGENTS, skills) get a "How to edit with the CMS" section; hand-editing `content.json` stays possible.

## Capabilities

### New Capabilities
- `content-editing`: editing the guide's content through forms in the browser: what can be edited, three-language
  fields, locked bee ids, photo and voice uploads, saving as versioned commits.
- `editor-access`: who can open and save in the editor (GitHub sign-in limited to repo collaborators) and how sign-in works.
- `publish-checks`: automatic checks that run before any change goes live, so broken or rule-breaking content is never published.

### Modified Capabilities
<!-- none: openspec/specs/ has no existing specs -->

## Impact

- New files: `cms/index.html`, `cms/config.yml`, vendored `cms/sveltia-cms.js`, `api/cms-auth.js`,
  `tools/make-cms-config.mjs` (keeps the form fields in step with `content.json`), `vercel.json` (check before publish).
- `tools/check.mjs`: new warnings (health claims, missing languages, CMS config out of date).
- Accounts: a GitHub OAuth App (free) owned by the farm's GitHub account; its id and secret are set as Vercel env vars.
- Editors need a free GitHub account added to the repository.
- No new database, no npm packages in the app, no build step for the guide; the service worker ignores `/cms/`.
