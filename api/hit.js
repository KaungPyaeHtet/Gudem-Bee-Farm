// POST /api/hit  { type: "visit" | "checkin" | "finish" | "badge" | "scan" | "rate" | "from", bee?: "itama", value?: "great", lang?: "en" }
// Anonymous counter. Stores only daily totals: no cookies, no IP, no device ID.
// The app sends each type at most once per device per day, so totals ≈ people.
const { configured, pipeline, farmDate } = require("./_redis");

const TYPES = new Set(["visit", "checkin", "finish", "badge", "scan", "rate", "from"]);
// One-tap answers on the Finish page (content.json "feedback"). Only these values are counted.
const VALUES = { rate: new Set(["great", "ok", "bad"]), from: new Set(["sg", "id", "my", "cn", "other"]) };
const LANGS = new Set(["en", "id", "zh"]);
const ID = /^[a-z0-9-]{1,32}$/;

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
  if (type === "visit") {
    keys.push(day + ":visits");
    if (LANGS.has(body.lang)) keys.push(day + ":lang:" + body.lang);
  } else if (type === "finish" || type === "checkin" || type === "badge") {
    keys.push(day + ":" + type);
  } else if (type === "rate" || type === "from") {
    if (!VALUES[type].has(String(body.value || ""))) return res.status(400).json({ error: "bad value" });
    keys.push(day + ":" + type + ":" + body.value);
  } else {
    if (!ID.test(String(body.bee || ""))) return res.status(400).json({ error: "bad bee" });
    keys.push(day + ":scan:" + body.bee);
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
