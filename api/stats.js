// GET /api/stats?from=2026-12-01&to=2026-12-31   header: x-staff-pin: <staff PIN>
// Returns anonymous daily totals for the owner's dashboard (#/admin), one row per day from "to" back to "from"
// (the dashboard's Day / Month / Year / All filter). All days are kept forever. Older form: ?days=7 (the last 7 days).
// Needs the staff PIN (same as js/core.js STAFF_PIN_HASH; set STAFF_PIN in Vercel env vars to use a different PIN).
const crypto = require("crypto");
const { configured, pipeline, farmDate } = require("./_redis");

const STAFF_PIN_HASH = "6d036232c409dd5d717c895d8d695d9e1750d9062a13788bb2dda8dad603a5c5";
function pinOk(given) {
  if (typeof given !== "string" || !given) return false;
  const want = process.env.STAFF_PIN ? crypto.createHash("sha256").update(process.env.STAFF_PIN).digest() : Buffer.from(STAFF_PIN_HASH, "hex");
  return crypto.timingSafeEqual(crypto.createHash("sha256").update(given).digest(), want);
}

const LANGS = ["en", "id", "zh"];
const RATES = ["great", "ok", "bad"];
// Home: Indonesia or foreign (the farm's choice, Dec 2026). Answers saved before that (sg, my, cn, other) count as foreign.
const FROMS = ["id", "foreign"];
const OLD_FOREIGN = ["sg", "my", "cn", "other"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 40000; // about 100 years

// Every date from "to" back to "from" (YYYY-MM-DD, newest first), or the last n days.
function dateList(q) {
  const today = farmDate();
  if (DAY.test(q.from || "") && DAY.test(q.to || "")) {
    const out = [];
    let t = Date.parse((q.to < today ? q.to : today) + "T00:00:00Z");
    const f = Date.parse(q.from + "T00:00:00Z");
    while (t >= f && out.length < MAX_DAYS) { out.push(new Date(t).toISOString().slice(0, 10)); t -= 864e5; }
    return out;
  }
  const days = Math.min(Math.max(parseInt(q.days, 10) || 7, 1), MAX_DAYS);
  return Array.from({ length: days }, (_, i) => farmDate(i));
}

// Lets the owner dashboard opened from a computer during testing (http://localhost:<port>/#/admin) read the
// live numbers. Only localhost is allowed.
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const origin = req.headers.origin || "";
  if (LOCAL.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "x-staff-pin");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") return res.status(204).end();
  }
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  if (!pinOk(req.headers["x-staff-pin"])) return res.status(401).json({ error: "wrong PIN" });
  if (!configured()) return res.status(503).json({ error: "stats not configured" });

  const dates = dateList(req.query || {});
  const COUNTS = ["visits", "checkin"];
  const fields = [...COUNTS, ...LANGS.map((l) => "lang:" + l), ...RATES.map((r) => "rate:" + r),
    ...FROMS.map((f) => "from:" + f), ...OLD_FOREIGN.map((f) => "from:" + f)];
  try {
    const keys = dates.flatMap((d) => fields.map((f) => "d:" + d + ":" + f));
    // MGET in chunks so a long history (CSV download) stays within the request size limits.
    const values = [];
    for (let k = 0; k < keys.length; k += 2000) {
      const part = await pipeline([["MGET", ...keys.slice(k, k + 2000)]]).then((r) => r[0] || []);
      values.push(...part);
    }
    // Make sure days counted by older versions (which expired after 400 days) are kept forever too.
    const old = keys.filter((k, n) => values[n] != null).map((k) => ["PERSIST", k]);
    for (let k = 0; k < old.length; k += 1000) await pipeline(old.slice(k, k + 1000)).catch(() => {});
    let i = 0;
    const out = dates.map((date) => {
      const row = { date, visits: 0, checkin: 0, lang: {}, rate: {}, from: { id: 0, foreign: 0 } };
      fields.forEach((f) => {
        const n = parseInt(values[i++], 10) || 0;
        if (COUNTS.includes(f)) row[f] = n;
        else if (f.startsWith("lang:")) row.lang[f.slice(5)] = n;
        else if (f.startsWith("rate:")) row.rate[f.slice(5)] = n;
        else if (f === "from:id") row.from.id += n;
        else row.from.foreign += n; // from:foreign and the older sg / my / cn / other
      });
      return row;
    });
    return res.status(200).json({ timezone: "Asia/Jakarta (WIB)", days: out });
  } catch (e) {
    return res.status(502).json({ error: "store unavailable" });
  }
};
