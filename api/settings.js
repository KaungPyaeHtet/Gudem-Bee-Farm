// GET  /api/settings   (public)  → { hiddenBees: ["biroi"], hiddenProducts: ["soap"] }
// POST /api/settings   header x-staff-pin: <staff PIN>, body { hiddenBees: [...], hiddenProducts: [...] }
// What the owner switched off in the staff page (#/admin → "Bees & shop"): a bee the farm no longer keeps, or a product
// that is sold out. Every visitor's guide hides them. Ids only (no personal data). Stored in one Redis key, kept forever.
const { configured, pipeline } = require("./_redis");
const { pinOk, LOCAL } = require("./_pin");

const KEY = "settings:show";
const ID = /^[a-z0-9-]{1,40}$/;
function clean(list) {
  return Array.isArray(list) ? Array.from(new Set(list.filter((x) => typeof x === "string" && ID.test(x)))).slice(0, 60) : [];
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (LOCAL.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "x-staff-pin, content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") return res.status(204).end();
  }
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "settings not configured" });

  if (req.method === "GET") {
    try {
      const [raw] = await pipeline([["GET", KEY]]);
      let s = {}; try { s = JSON.parse(raw || "{}") || {}; } catch (e) { s = {}; }
      return res.status(200).json({ hiddenBees: clean(s.hiddenBees), hiddenProducts: clean(s.hiddenProducts) });
    } catch (e) {
      return res.status(502).json({ error: "store unavailable" });
    }
  }
  if (req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
  if (!pinOk(req.headers["x-staff-pin"])) return res.status(401).json({ error: "wrong PIN" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "bad body" });
  const s = { hiddenBees: clean(body.hiddenBees), hiddenProducts: clean(body.hiddenProducts) };
  try {
    await pipeline([["SET", KEY, JSON.stringify(s)]]); // no expiry
    return res.status(200).json(s);
  } catch (e) {
    return res.status(502).json({ error: "store unavailable" });
  }
};
