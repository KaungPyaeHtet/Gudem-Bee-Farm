// Checks the guide before you publish it. Run from the project folder:
//   node tools/check.mjs
// It finds the mistakes that break the guide most often: broken JSON, missing translations,
// files that do not exist, wrong bee ids, and new JS files missing from index.html or sw.js.
// No packages needed (plain Node.js 18+).
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import vm from "node:vm";

const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

// 1. content.json must be valid JSON
let C;
try { C = JSON.parse(readFileSync("content.json", "utf8")); }
catch (e) { console.error("content.json is not valid JSON:\n  " + e.message); process.exit(1); }

const LANGS = (C.languages || []).map((l) => l.code);
const isText = (v) => v && typeof v === "object" && !Array.isArray(v) && ("en" in v);

// 2. every translatable text has English, and ideally every language
function checkText(v, where) {
  if (!isText(v)) return;
  // Voice recordings may exist in one language only (an empty slot = no Listen button in that language).
  if (/\.voice$/.test(where)) return;
  if (!String(v.en || "").trim()) err(`${where}: English text is empty`);
  LANGS.forEach((l) => { if (!(l in v)) warn(`${where}: no "${l}" text (English will be shown)`); });
}
function walk(v, where) {
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
  else if (v && typeof v === "object") {
    if (isText(v)) return checkText(v, where);
    Object.keys(v).forEach((k) => { if (!k.startsWith("_")) walk(v[k], where ? `${where}.${k}` : k); });
  }
}
walk(C, "");

// 3. files named in content.json exist and are not too big for phones
function checkFile(path, where, maxKB) {
  if (!path) return;
  const paths = typeof path === "string" ? [path] : Object.values(path);
  paths.filter(Boolean).forEach((p) => {
    if (/^https?:/.test(p)) return;
    p = p.split("?")[0]; // "file.mp3?v=2": a new version of a re-recorded file, so phones fetch it again
    if (!existsSync(p)) return err(`${where}: file not found: ${p}`);
    const kb = Math.round(statSync(p).size / 1024);
    if (maxKB && kb > maxKB) warn(`${where}: ${p} is ${kb} KB (keep under ${maxKB} KB for slow phones)`);
  });
}
checkFile(C.farm?.mapImage, "farm.mapImage", 400);
checkFile(C.farm?.guide?.video, "farm.guide.video", 1500);
checkFile(C.farm?.guide?.poster, "farm.guide.poster", 200);
checkFile(C.farm?.guide?.voice, "farm.guide.voice", 2500);

// 4. bees: unique ids and sign numbers, files exist, story pages well formed
const ids = new Set(), signs = new Set();
(C.bees || []).forEach((b, i) => {
  const at = `bees[${i}] (${b.id})`;
  if (!/^[a-z0-9-]+$/.test(b.id || "")) err(`${at}: id must be lowercase letters/numbers (it is in the QR code)`);
  if (ids.has(b.id)) err(`${at}: id used twice`); ids.add(b.id);
  if (signs.has(String(b.sign))) err(`${at}: sign number ${b.sign} used twice`); signs.add(String(b.sign));
  checkFile(b.gif, `${at}.gif`, 150);
  if (b.photo) {
    checkFile(b.photo.src, `${at}.photo`, 150);
    if (!b.photo.credit || !b.photo.license) err(`${at}.photo: credit and license are required for every photo`);
  }
  (b.story || []).forEach((pg, k) => {
    const pAt = `${at}.story[${k}]`;
    if (!pg.text && !pg.gif) warn(`${pAt}: page has no text and no gif`);
    checkFile(pg.gif, pAt + ".gif", 150);
    checkFile(pg.voice, pAt + ".voice", 800);
    if (pg.photo === "bee" && !(b.photo && b.photo.src)) err(`${pAt}.photo: "bee" but this bee has no main photo`);
    if (pg.photo && typeof pg.photo === "object") {
      checkFile(pg.photo.src, pAt + ".photo", 150);
      if (!pg.photo.credit || !pg.photo.license) err(`${pAt}.photo: credit and license are required for every photo`);
    }
  });
});
(C.products || []).forEach((p, i) => checkFile(p.image, `products[${i}].image`, 200));

// 4b. keep the download small for busy farm Wi-Fi: pictures should be WebP (run tools/optimize.sh)
const heavy = JSON.stringify(C).match(/"assets\/[^"]+\.(gif|jpe?g|png)"/g) || [];
heavy.filter((p) => !/logo/.test(p)).forEach((p) => warn(`${p}: convert to WebP with  sh tools/optimize.sh <file>  (much smaller)`));

// 5. every page file is loaded by index.html and saved for offline use by sw.js
const html = readFileSync("index.html", "utf8"), sw = readFileSync("sw.js", "utf8");
const jsFiles = ["js/core.js", "js/main.js", ...readdirSync("js/pages").filter((f) => f.endsWith(".js")).map((f) => "js/pages/" + f)];
jsFiles.forEach((f) => {
  if (!html.includes(`src="${f}"`)) err(`index.html does not load ${f}`);
  if (!sw.includes(`"${f}"`)) err(`sw.js APP_SHELL is missing ${f} (it will not work offline)`);
});

// 5b. every code file must be valid JavaScript (a missing quote or bracket breaks the whole guide)
jsFiles.concat(["sw.js"]).forEach((f) => {
  try { new vm.Script(readFileSync(f, "utf8"), { filename: f }); }
  catch (e) { err(`${f}: JavaScript error: ${e.message}`); }
});

// 6. every ui text used in the code exists in content.json "ui"
const code = jsFiles.map((f) => readFileSync(f, "utf8")).join("\n");
const used = new Set([...code.matchAll(/\bui\("([A-Za-z0-9]+)"/g)].map((m) => m[1]));
used.forEach((k) => { if (!C.ui?.[k]) err(`ui text "${k}" is used in the code but missing in content.json "ui"`); });

// 7. no emojis in visitor text (the design uses line icons only)
const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
if (emoji.test(JSON.stringify(C))) err("content.json contains an emoji. Use an icon name instead.");

warnings.forEach((w) => console.log("warning: " + w));
errors.forEach((e) => console.log("ERROR:   " + e));
console.log(errors.length ? `\n${errors.length} error(s). Fix them before publishing.` : `\nAll good. ${warnings.length} warning(s).`);
process.exit(errors.length ? 1 : 0);
