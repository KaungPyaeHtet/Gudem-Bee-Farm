// Builds the content editor's form definition (cms/config.yml) from content.json, so the forms always match the content.
// Run from the project folder after changing the structure of content.json (new keys, new sections):
//   node tools/make-cms-config.mjs
// tools/check.mjs runs the same builder and fails if cms/config.yml is out of date.
// The file is written as JSON, which is also valid YAML (Sveltia CMS and Decap CMS both read it).
// No packages needed (plain Node.js 18+).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const REPO = "KaungPyaeHtet/Gudem-Bee-Farm"; // owner/name on GitHub: change it if the repository moves
export const SITE = "https://gudem-bee-farm.vercel.app";

// Section order and names in the editor. Keys not listed here come after, with a generated label.
const SECTIONS = {
  products: ["Shop products", "What visitors can buy. Prices from the farm's price list. Honey: describe taste and texture only, never health effects."],
  bees: ["Bees and stories", "The bees and their story pages. Add a new species with Add (it gets its own QR sign on the QR posters page). Never change the id or hive number of an existing bee: they are printed in its QR sign. To hide a bee, use the staff page (Bees & shop)."],
  farm: ["Farm", "Farm name, place, Instagram and Mr Meldi's welcome."],
  contact: ["Contact", "The farm's phone number on the Help page."],
  faq: ["Questions (FAQ)", "Questions and answers on the Help page."],
  funFacts: ["About our honey", "Short facts under the shop. Taste and farm facts only, no health claims."],
  about: ["Our story", "The farm's history on the Welcome page."],
  passport: ["Passport", "How it works, tips and the bee safety card."],
  ranks: ["Ranks", "Finish page ranks by number of bees found."],
  tour: ["First-visit tour", "Steps of the short tour. Do not change \"target\" (it points at a button)."],
  posters: ["QR posters", "Texts on the START and FINISH posters."],
  feedback: ["Finish page questions", "The two one-tap questions. Do not change the ids (they are the stored answers)."],
  places: ["Map places", "Names and notes of the places on the farm map."],
  ui: ["Buttons and labels", "Every button and label in the guide. Write {bees} instead of a number of bees; keep words in {curly brackets} as they are."],
  credits: ["Credits", "Who made the guide (Welcome and Help pages). Logos only from official files."],
  languages: ["Languages", "The guide's languages. Do not change."],
};

// Per-field settings by path ("bees.*.id" = the id of every bee). Anything not listed is inferred from the content.
const LIST_SUMMARY = {
  products: "{{name.en}} · {{price}}", bees: "Hive {{sign}}: {{short}}", "bees.*.story": "{{title.en}} {{text.en}}",
  faq: "{{q.en}}", funFacts: "{{text.en}}", places: "{{name.en}}", ranks: "{{title.en}}", tour: "{{text.en}}",
};
const OVERRIDES = {
  bees: { allow_add: true, allow_remove: true, allow_reorder: false, label_singular: "Bee",
    hint: "Delete (three dots on a bee): only for a new bee whose QR sign is not printed yet. A printed bee cannot be deleted (publishing is blocked); hide it with the staff switch instead." },
  "bees.*.id": { required: true, pattern: ["^[a-z0-9-]+$", "Lowercase letters, numbers and - only"],
    hint: "New bee: a short lowercase id, e.g. tetragonula-x (it goes into the QR code). Existing bee: never change it (its printed QR sign would stop working; publishing is blocked)." },
  "bees.*.sign": { required: true, pattern: ["^[0-9]+$", "Numbers only, e.g. 8"], hint: "Hive number shown on the map, passport and QR poster. New bee: the next free number (8, 9, ...). Existing bee: never change it." },
  "bees.*.name": { required: true, hint: "Full name in 3 languages, e.g. Itama bee / Lebah Itama / Itama 蜂." },
  "bees.*.short": { required: true, hint: "Short name shown everywhere, e.g. Itama." },
  "bees.*.scientific": { hint: "Scientific name, e.g. Heterotrigona itama." },
  "bees.*.temper": { widget: "select", options: ["gentle", "careful", "danger"], default: "gentle", required: true, hint: "Safety label: gentle = low, careful = medium, danger = high aggression (owner confirms)." },
  "bees.*.product": { hint: "Id of the shop product made from this bee's honey (e.g. itama), or empty." },
  "bees.*.photo": { hint: "Free-licence photo only (iNaturalist, Wikimedia Commons). Credit and licence are required." },
  "bees.*.photo.credit": { required: true }, "bees.*.photo.license": { required: true },
  "bees.*.story": { hint: "5-6 pages. The bee speaks: first person, 2-3 short sentences. Honey: taste and texture only, no health claims." },
  "bees.*.story.*.photo": { hint: "Write bee in \"src\" to show the bee's main photo. Your own photo needs credit and licence (publishing stops without them)." },
  "bees.*.story.*.voice": { hint: "Processed MP3 (mono, 20 kbps). Upload a replaced recording under a NEW file name so phones fetch it." },
  products: { hint: "Order here = order in the shop." },
  "products.*.id": { hint: "Short id, lowercase, no spaces (e.g. honey-jar). Do not change it later (used by the staff switches)." , pattern: ["^[a-z0-9-]+$", "Lowercase letters, numbers and - only"] },
  "products.*.group": { widget: "select", options: [{ label: "Our honey", value: "honey" }, { label: "More from the farm", value: "more" }] },
  "products.*.price": { required: false, hint: "Like Rp250,000. Empty = \"Ask at reception\"." },
  "products.*.description": { hint: "Taste, texture or use only. Never say it treats or prevents illness." },
  "products.*.image": { hint: "The product photo (upright, product in the middle). It is made small automatically." },
  "ranks.*.min": { hint: "Bees needed for this rank." },
  "tour.*.target": { hint: "Technical: which button the step points at. Leave as it is." },
  "feedback.rate.*.id": { readonly: true }, "feedback.from.*.id": { readonly: true },
  languages: { readonly: true },
  "credits.orgs.*.logo": { readonly: true },
};
const HIDDEN_KEYS = new Set(["color", "look", "spots", "mapX", "mapY", "art", "icon", "anim", "levels", "siteUrl"]);
const IMAGE_KEYS = new Set(["src", "image", "gif", "poster", "logo"]);
const FOLDERS = { gif: "assets/gif", voice: "assets/audio", video: "assets/gif", default: "assets/photos" };

const isText = (v) => v && typeof v === "object" && !Array.isArray(v) && "en" in v && Object.keys(v).every((k) => ["en", "id", "zh"].includes(k));
const label = (k) => k.replace(/^_/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

// Merge the shapes of several values (the items of a list) into one, so every item gets the same fields.
function merge(values) {
  const objs = values.filter((v) => v && typeof v === "object" && !Array.isArray(v) && !isText(v));
  if (!objs.length) return values.find((v) => v !== undefined && v !== null && v !== "") ?? values[0];
  const out = {};
  objs.forEach((o) => Object.keys(o).forEach((k) => { if (!(k in out)) out[k] = []; out[k].push(o[k]); }));
  Object.keys(out).forEach((k) => { out[k] = { __merged: out[k] }; });
  return out;
}

function field(key, value, path, problems) {
  const o = OVERRIDES[path] || {};
  const base = { name: key, label: SECTIONS[path] ? SECTIONS[path][0] : label(key) };
  if (SECTIONS[path]) base.hint = SECTIONS[path][1];
  if (key.startsWith("_") || HIDDEN_KEYS.has(key)) return { name: key, widget: "hidden" };
  let samples = value && value.__merged ? value.__merged : [value];
  const kinds = new Set(samples.filter((v) => v !== undefined && v !== null).map((v) => (isText(v) ? "text" : Array.isArray(v) ? "list" : typeof v)));
  if (kinds.size > 1) problems.push(`${path}: mixed types (${[...kinds].join(", ")}); make them all the same in content.json`);
  const kind = [...kinds][0] || "string";
  let f;
  if (kind === "text") {
    const voice = /(^|\.)voice$/.test(path);
    const media = voice ? { widget: "file", accept: "audio/mpeg,.mp3", media_folder: FOLDERS.voice, public_folder: FOLDERS.voice, media_libraries: { default: { config: { max_file_size: 512000 } } } } : null;
    const long = samples.some((v) => v && String(v.en || "").length > 70);
    const sub = (l, req) => Object.assign({ name: l, label: { en: "English", id: "Indonesian", zh: "Chinese" }[l], required: req }, media || { widget: long ? "text" : "string" });
    f = Object.assign(base, { widget: "object", required: false, fields: [sub("en", !voice), sub("id", false), sub("zh", false)] }); // optional group; English required once it is used
  } else if (kind === "list") {
    const items = samples.flat();
    const shape = merge(items);
    f = Object.assign(base, { widget: "list", collapsed: true, required: false });
    if (shape && typeof shape === "object" && !isText(shape)) {
      f.fields = Object.keys(shape).map((k) => field(k, shape[k], `${path}.*.${k}`, problems));
      if (LIST_SUMMARY[path]) f.summary = LIST_SUMMARY[path];
    } else if (isText(shape)) {
      f.field = field("text", { __merged: items }, `${path}.*`, problems);
    } else {
      return { name: key, widget: "hidden" }; // lists of numbers or plain strings are technical data
    }
  } else if (kind === "object") {
    const shape = merge(samples);
    f = Object.assign(base, { widget: "object", collapsed: !!SECTIONS[path] || path.split(".").length > 1, required: false,
      fields: Object.keys(shape).map((k) => field(k, shape[k], `${path}.${k}`, problems)) });
  } else if (kind === "number") {
    f = Object.assign(base, { widget: "number", value_type: samples.every((v) => v == null || Number.isInteger(v)) ? "int" : "float", required: false });
  } else if (kind === "boolean") {
    f = Object.assign(base, { widget: "boolean", required: false });
  } else {
    const str = samples.filter((v) => typeof v === "string");
    const isMedia = IMAGE_KEYS.has(key) || str.some((v) => /^assets\/.+\.(webp|png|jpe?g|gif|svg|mp4|mp3)(\?.*)?$/.test(v));
    if (isMedia && key !== "video" && !/\.(mp3|mp4)/.test(str.join(" "))) {
      const folder = FOLDERS[key] || FOLDERS.default;
      f = Object.assign(base, { widget: "image", choose_url: true, media_folder: folder, public_folder: folder, required: false });
      // Bee animations are animated WebP made with tools/optimize.sh: no conversion (it would make them still), max 200 KB.
      if (key === "gif") Object.assign(f, { hint: "Animated WebP made with  sh tools/optimize.sh  (about 30 KB). It is not converted here.",
        media_libraries: { default: { config: { max_file_size: 200000, transformations: {} } } } });
    } else if (isMedia) {
      const folder = FOLDERS[key] || FOLDERS.voice;
      f = Object.assign(base, { widget: "file", media_folder: folder, public_folder: folder, required: false });
    } else {
      f = Object.assign(base, { widget: str.some((v) => v.length > 70) ? "text" : "string", required: false });
    }
  }
  return Object.assign(f, o);
}

// The editor shows one screen per part of the guide (easier on a phone). Every screen edits the same content.json and
// lists ALL top-level sections, the ones it does not edit as hidden fields: then saving one screen keeps every other part
// and the order of the file unchanged (tested: two screens saved one after the other keep both changes).
const SCREENS = [
  ["shop", "Shop", "storefront", "Products, prices and honey facts.", ["products", "funFacts"]],
  ["bees", "Bees and stories", "emoji_nature", "Bees, their story pages, photos and voices. Add a new species here.", ["bees"]],
  ["welcome", "Welcome page", "home", "Why Gudem is special, Our story, farm name and Mr Meldi.", ["highlights", "about", "farm"]],
  ["help", "Help and map", "help", "Questions (FAQ), phone number and the places on the map.", ["faq", "contact", "places"]],
  ["passport", "Passport and finish", "badge", "How it works, tips, safety card, ranks, tour, posters and finish questions.", ["passport", "ranks", "tour", "posters", "feedback"]],
  ["labels", "Buttons and labels", "translate", "Every button and label in the guide, in 3 languages.", ["ui"]],
];
function screens(fields) {
  const used = new Set(SCREENS.flatMap((x) => x[4]));
  const rest = fields.filter((f) => f.widget !== "hidden" && !used.has(f.name)).map((f) => f.name); // credits, languages, new sections
  const list = SCREENS.concat([["more", "Credits and other", "info", "Credits, languages and anything else.", rest]]);
  return list.filter((x) => x[4].length).map(([name, label, icon, description, keys]) => ({
    name, label, icon, description, file: "content.json", format: "json",
    fields: fields.map((f) => (keys.includes(f.name) ? f : { name: f.name, widget: "hidden" })),
  }));
}

export function buildConfig(C) {
  const problems = [];
  const keys = Object.keys(C);
  const order = Object.keys(SECTIONS).filter((k) => keys.includes(k)).concat(keys.filter((k) => !(k in SECTIONS)));
  const fields = order.map((k) => field(k, C[k], k, problems));
  const config = {
    backend: { name: "github", repo: REPO, branch: "main", base_url: SITE, auth_endpoint: "api/cms-auth",
      commit_messages: { update: "Content: edited {{slug}} in the editor (by {{author-name}})", uploadMedia: "Content: uploaded {{path}}" } },
    site_url: SITE, display_url: SITE, logo: { src: "/assets/logo-192.png" },
    publish_mode: "simple",
    output: { omit_empty_optional_fields: true, json: { indent_style: "space", indent_size: 2 } }, // keep content.json as clean as hand-written
    media_folder: FOLDERS.default, public_folder: FOLDERS.default,
    media_libraries: { default: { config: { max_file_size: 15000000, slugify_filename: true,
      transformations: { raster_image: { format: "webp", quality: 65, width: 800, height: 1200 } } } } },
    collections: [{ name: "guide", label: "Guide content", icon: "edit_note",
      description: "Choose a part of the guide. Each text has English (required), Indonesian and Chinese. Saving publishes in about a minute; every save can be undone (GitHub history).",
      editor: { preview: false },
      files: screens(fields) }],
  };
  return { config, problems };
}

export function configText(C) { return JSON.stringify(buildConfig(C).config, null, 2) + "\n"; }

// Run as a script: write cms/config.yml.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const C = JSON.parse(readFileSync("content.json", "utf8"));
  const { problems } = buildConfig(C);
  if (problems.length) { problems.forEach((p) => console.log("PROBLEM: " + p)); process.exit(1); }
  writeFileSync("cms/config.yml", configText(C));
  console.log("cms/config.yml written (" + Math.round(configText(C).length / 1024) + " KB).");
}
