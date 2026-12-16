// Staff PIN check shared by api/stats.js and api/settings.js. Only the PIN's SHA-256 is stored (same as js/core.js
// STAFF_PIN_HASH); set STAFF_PIN in Vercel env vars to use a different PIN on the server without changing code.
const crypto = require("crypto");

const STAFF_PIN_HASH = "6d036232c409dd5d717c895d8d695d9e1750d9062a13788bb2dda8dad603a5c5";
function pinOk(given) {
  if (typeof given !== "string" || !given) return false;
  const want = process.env.STAFF_PIN ? crypto.createHash("sha256").update(process.env.STAFF_PIN).digest() : Buffer.from(STAFF_PIN_HASH, "hex");
  return crypto.timingSafeEqual(crypto.createHash("sha256").update(given).digest(), want);
}

// The staff pages opened from a computer during testing (http://localhost:<port>) may call the live API.
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

module.exports = { pinOk, LOCAL };
