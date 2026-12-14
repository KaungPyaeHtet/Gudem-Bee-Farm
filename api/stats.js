// GET /api/stats?days=7&bees=itama,thoracica   header: x-admin-pin: <ADMIN_PIN>
// Returns daily totals for the owner's dashboard (#/admin). Set ADMIN_PIN in Vercel env vars.
const crypto = require("crypto");
const { configured, pipeline, farmDate } = require("./_redis");

const LANGS = ["en", "id", "zh"];
const ID = /^[a-z0-9-]{1,32}$/;

function pinOk(given) {
  const want = process.env.ADMIN_PIN || "";
  if (!want || typeof given !== "string") return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

// Lets the owner dashboard opened from a computer during testing (http://localhost:<port>/#/admin) read the
// live numbers. Only localhost is allowed; the PIN is still required.
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const origin = req.headers.origin || "";
  if (LOCAL.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "x-admin-pin");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") return res.status(204).end();
  }
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  if (!pinOk(req.headers["x-admin-pin"])) return res.status(401).json({ error: "wrong PIN" });
  if (!configured()) return res.status(503).json({ error: "stats not configured" });

  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 60);
  const bees = String(req.query.bees || "").split(",").filter((b) => ID.test(b)).slice(0, 20);

  const dates = Array.from({ length: days }, (_, i) => farmDate(i));
  const COUNTS = ["visits", "checkin", "finish", "badge"];
  const fields = [...COUNTS, ...LANGS.map((l) => "lang:" + l), ...bees.map((b) => "scan:" + b)];
  try {
    const keys = dates.flatMap((d) => fields.map((f) => "d:" + d + ":" + f));
    const values = await pipeline([["MGET", ...keys]]).then((r) => r[0] || []);
    // Make sure days counted by older versions (which expired after 400 days) are kept forever too.
    const old = keys.filter((k, n) => values[n] != null).map((k) => ["PERSIST", k]);
    if (old.length) await pipeline(old).catch(() => {});
    let i = 0;
    const out = dates.map((date) => {
      const row = { date, visits: 0, checkin: 0, finish: 0, badge: 0, lang: {}, scans: {} };
      fields.forEach((f) => {
        const n = parseInt(values[i++], 10) || 0;
        if (COUNTS.includes(f)) row[f] = n;
        else if (f.startsWith("lang:")) row.lang[f.slice(5)] = n;
        else row.scans[f.slice(5)] = n;
      });
      return row;
    });
    return res.status(200).json({ timezone: "Asia/Jakarta (WIB)", days: out });
  } catch (e) {
    return res.status(502).json({ error: "store unavailable" });
  }
};
