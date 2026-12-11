// Tiny Upstash Redis REST client (no dependencies).
// Env vars are added automatically by the Vercel Marketplace "Upstash for Redis" integration.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

function configured() { return Boolean(URL_ && TOKEN); }

// commands: [["INCR","key"], ["EXPIRE","key","100"], ...] → array of results
async function pipeline(commands) {
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error("redis " + r.status);
  const out = await r.json();
  return out.map((x) => (x && "result" in x ? x.result : null));
}

// Farm day in Bintan time (WIB, UTC+7), as YYYY-MM-DD.
function farmDate(offsetDays = 0) {
  const d = new Date(Date.now() + 7 * 3600e3 - offsetDays * 86400e3);
  return d.toISOString().slice(0, 10);
}

module.exports = { configured, pipeline, farmDate };
