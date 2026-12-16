// POST /api/hit  { type: "visit" | "checkin" | "rate" | "from" | "group", value?: "great", lang?: "en" }
// "group" (value = number of people, 2 to 200): one phone checks in a whole group (e.g. a kindergarten teacher).
// The phone already counted itself with "checkin", so the others (people - 1) are added: Visitors goes up by the number entered.
// (Hive sign scans, finishes and badges are no longer counted: the owner only needs visitors at the entrance, Dec 2026.)
// Anonymous counter. Stores only daily totals: no cookies, no IP, no device ID.
// The app sends each type at most once per device per day, so totals ≈ people.
const { configured, pipeline, farmDate } = require("./_redis");

const TYPES = new Set(["visit", "checkin", "rate", "from", "group"]);
const MAX_GROUP = 200;
// One-tap answers on the Finish page (content.json "feedback"). Only these values are counted.
const VALUES = { rate: new Set(["great", "ok", "bad"]), from: new Set(["id", "foreign"]) };
const LANGS = new Set(["en", "id", "zh"]);

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!configured()) return res.status(503).json({ error: "stats not configured" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  const type = body && body.type;
  if (!TYPES.has(type)) return res.status(400).json({ error: "bad type" });

  const day = "d:" + farmDate();
  const keys = [];
  if (type === "group") {
    const n = parseInt(body.value, 10);
    if (!(n >= 2 && n <= MAX_GROUP)) return res.status(400).json({ error: "bad group size" });
    try {
      await pipeline([["INCRBY", day + ":checkin", n - 1], ["PERSIST", day + ":checkin"]]);
      return res.status(204).end();
    } catch (e) {
      return res.status(502).json({ error: "store unavailable" });
    }
  }
  if (type === "visit") {
    keys.push(day + ":visits");
    if (LANGS.has(body.lang)) keys.push(day + ":lang:" + body.lang);
  } else if (type === "checkin") {
    keys.push(day + ":checkin");
  } else {
    if (!VALUES[type].has(String(body.value || ""))) return res.status(400).json({ error: "bad value" });
    keys.push(day + ":" + type + ":" + body.value);
  }

  try {
    // Kept forever (no expiry): the daily totals are a long-term record for the farm and Bintan tourism.
    // PERSIST also removes the 400-day expiry that older versions put on keys.
    await pipeline(keys.flatMap((k) => [["INCR", k], ["PERSIST", k]]));
    return res.status(204).end();
  } catch (e) {
    return res.status(502).json({ error: "store unavailable" });
  }
};
