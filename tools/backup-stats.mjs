// Monthly backup of the visitor statistics (run by .github/workflows/monthly-backup.yml, or by hand):
//   STATS_PIN=<staff PIN> node tools/backup-stats.mjs <output folder>
// Downloads every day since counting began from the live site (api/stats.js, needs the staff PIN) and the Bees & shop
// switches (api/settings.js), and writes:
//   <folder>/stats-all.csv            every day, one row per day, Total at the bottom (overwritten each month)
//   <folder>/months/YYYY-MM.csv       one file per finished month (kept forever, never changed)
//   <folder>/switches.json            which bees / products were switched off
// No packages needed (plain Node.js 18+). The PIN comes from the environment, never from a file.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";

const SITE = (process.env.SITE || "https://gudem-bee-farm.vercel.app").replace(/\/$/, "");
const START = "2026-12-16"; // first day of counting (same as js/pages/admin.js STATS_START)
const OUT = process.argv[2] || "backup";
const PIN = String(process.env.STATS_PIN || "").trim();
if (!PIN) { console.error("Set STATS_PIN (the staff PIN) first."); process.exit(1); }

const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // Bintan time (UTC+7)
async function get(path, headers) {
  const r = await fetch(SITE + path, { headers, cache: "no-store" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}${r.status === 401 ? " (wrong STATS_PIN?)" : ""}`);
  return r.json();
}

const COLS = [["Date", (d) => d.date], ["Visitors", (d) => d.checkin || 0],
  ["Indonesia", (d) => (d.from || {}).id || 0], ["Foreign", (d) => (d.from || {}).foreign || 0],
  ["English", (d) => (d.lang || {}).en || 0], ["Bahasa Indonesia", (d) => (d.lang || {}).id || 0], ["Chinese", (d) => (d.lang || {}).zh || 0],
  ["Loved it", (d) => (d.rate || {}).great || 0], ["It was OK", (d) => (d.rate || {}).ok || 0], ["Not great", (d) => (d.rate || {}).bad || 0]];
function csv(days) { // days: oldest first
  const rows = days.map((d) => COLS.map(([, f]) => f(d)).join(","));
  const total = COLS.map(([name, f], i) => (i === 0 ? "Total" : days.reduce((s, d) => s + Number(f(d)), 0))).join(",");
  return COLS.map(([n]) => n).join(",") + "\n" + rows.join("\n") + (rows.length ? "\n" : "") + total + "\n";
}

const stats = await get(`/api/stats?from=${START}&to=${today}`, { "x-staff-pin": PIN }).catch((e) => { console.error("Backup failed: " + e.message); process.exit(1); });
const days = stats.days.slice().reverse(); // oldest first
const switches = await get("/api/settings", {}).catch(() => ({ note: "could not read the switches" }));

mkdirSync(OUT + "/months", { recursive: true });
writeFileSync(OUT + "/stats-all.csv", csv(days));
writeFileSync(OUT + "/switches.json", JSON.stringify(switches, null, 2) + "\n");
// One file per FINISHED month (the current month is still running), written once and then left alone.
const months = [...new Set(days.map((d) => d.date.slice(0, 7)))].filter((m) => m < today.slice(0, 7));
let wrote = 0;
months.forEach((m) => {
  const f = `${OUT}/months/${m}.csv`;
  if (existsSync(f)) return;
  writeFileSync(f, csv(days.filter((d) => d.date.startsWith(m)))); wrote++;
});
console.log(`Backup of ${days.length} days (${START} to ${today}) written to ${OUT}/ (new month files: ${wrote}).`);
