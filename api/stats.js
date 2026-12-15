// GET /api/stats?days=7&bees=itama,canifrons   header: x-staff-pin: <staff PIN>
// Returns anonymous daily totals for the owner's dashboard (#/admin). Needs the staff PIN (same as js/core.js
// STAFF_PIN_HASH; set STAFF_PIN in Vercel env vars to use a different PIN without changing code).
// days: 1 to 2000 (the dashboard asks for 7; "Download all data (CSV)" asks for every day since the start).
const crypto = require("crypto");
const { configured, pipeline, farmDate } = require("./_redis");

const STAFF_PIN_HASH = "ec8fd213b99e34d381f205f640bb42bf16bbcc781e17437656ae8d1c0bb0f4f6";
function pinOk(given) {
  if (typeof given !== "string" || !given) return false;
  const want = process.env.STAFF_PIN ? crypto.createHash("sha256").update(process.env.STAFF_PIN).digest() : Buffer.from(STAFF_PIN_HASH, "hex");
  return crypto.timingSafeEqual(crypto.createHash("sha256").update(given).digest(), want);
}

const LANGS = ["en", "id", "zh"];
const RATES = ["great", "ok", "bad"];
const FROMS = ["sg", "id", "my", "cn", "other"];
const ID = /^[a-z0-9-]{1,32}$/;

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

  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 2000);
  const bees = String(req.query.bees || "").split(",").filter((b) => ID.test(b)).slice(0, 20);

  const dates = Array.from({ length: days }, (_, i) => farmDate(i));
  const COUNTS = ["visits", "checkin", "finish", "badge"];
  const fields = [...COUNTS, ...LANGS.map((l) => "lang:" + l), ...bees.map((b) => "scan:" + b),
    ...RATES.map((r) => "rate:" + r), ...FROMS.map((f) => "from:" + f)];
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
      const row = { date, visits: 0, checkin: 0, finish: 0, badge: 0, lang: {}, scans: {}, rate: {}, from: {} };
      fields.forEach((f) => {
        const n = parseInt(values[i++], 10) || 0;
        if (COUNTS.includes(f)) row[f] = n;
        else if (f.startsWith("lang:")) row.lang[f.slice(5)] = n;
        else if (f.startsWith("rate:")) row.rate[f.slice(5)] = n;
        else if (f.startsWith("from:")) row.from[f.slice(5)] = n;
        else row.scans[f.slice(5)] = n;
      });
      return row;
    });
    return res.status(200).json({ timezone: "Asia/Jakarta (WIB)", days: out });
  } catch (e) {
    return res.status(502).json({ error: "store unavailable" });
  }
};
