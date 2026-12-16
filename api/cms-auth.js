// GitHub sign-in for the content editor (<site>/cms/). No dependencies.
// The editor (Sveltia CMS, backend.base_url = the site, auth_endpoint = api/cms-auth) opens this in a popup:
//   1. GET /api/cms-auth?provider=github&scope=repo      -> redirect to GitHub (with a one-time CSRF cookie)
//   2. GitHub sends the editor back: GET /api/cms-auth?code=...&state=...  -> exchange the code for a token and hand it
//      to the editor window (Decap/Sveltia "authorization:github:success:{...}" message, only to trusted sites).
// Needs two Vercel environment variables from the GitHub OAuth App (README "Set up editor sign-in"):
//   GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET. Without them the popup says that sign-in is not set up yet.
// Only people with write access to the GitHub repository can save: GitHub itself refuses everyone else.
const crypto = require("crypto");

const PROVIDER = "github";
const SCOPES = ["repo", "public_repo"]; // the repository is private, so the editor asks for "repo"
const COOKIE = "gudem-cms-csrf";
// Sites allowed to receive the token: the live guide and a computer during testing.
const TRUSTED = [/^gudem-bee-farm\.vercel\.app$/, /^gudem-bee-farm-[a-z0-9-]+\.vercel\.app$/, /^localhost$/, /^127\.0\.0\.1$/];
const SETUP_HELP = "README.md, section \"Set up editor sign-in\" (PANDUAN.md: \"Menyiapkan login editor\")";

// The two codes from Vercel, without stray spaces or line breaks from copy-paste.
const clientId = () => String(process.env.GITHUB_CLIENT_ID || "").trim();
const clientSecret = () => String(process.env.GITHUB_CLIENT_SECRET || "").trim();
function configured() { return Boolean(clientId() && clientSecret()); }

// The popup page: tells the editor window the result, and shows a short note for people.
function page(res, { token, error, errorCode, note }) {
  const content = error ? { provider: PROVIDER, error, errorCode } : { provider: PROVIDER, token };
  const handshake = `authorizing:${PROVIDER}`;
  const message = `authorization:${PROVIDER}:${error ? "error" : "success"}:${JSON.stringify(content)}`;
  const js = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Set-Cookie", `${COOKIE}=deleted; HttpOnly; Max-Age=0; Path=/api/; SameSite=Lax; Secure`);
  res.status(error ? 400 : 200).end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>Gudem Bee Farm editor sign-in</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#24190E}</style></head>
<body><h1 style="font-size:1.2rem">Gudem Bee Farm editor sign-in</h1><p>${note || (error ? "Sign-in did not work." : "Signed in. You can close this window.")}</p>
<script>(function () {
  var trusted = ${js(TRUSTED.map((r) => r.source))}, hasToken = ${js(!!token)}, handshake = ${js(handshake)}, message = ${js(message)};
  function ok(origin) { try { var h = new URL(origin).hostname; return trusted.some(function (p) { return new RegExp(p).test(h); }); } catch (e) { return false; } }
  window.addEventListener("message", function (e) {
    if (e.data !== handshake) return;
    if (hasToken && !ok(e.origin)) return; // never hand a token to another site
    if (window.opener) window.opener.postMessage(message, e.origin);
  });
  if (window.opener) window.opener.postMessage(handshake, "*");
})();</script></body></html>`);
}

function cookieValue(req) {
  const m = String(req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{32})`));
  return m ? m[1] : "";
}
function selfUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}/api/cms-auth`;
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  const q = req.query || {};

  // Step 2: GitHub sent the editor back with a code.
  if (q.code || q.state || q.error) {
    if (q.error) return page(res, { error: String(q.error_description || q.error), errorCode: "AUTH_CODE_REQUEST_FAILED", note: "GitHub did not allow the sign-in. Close this window and try again." });
    const csrf = cookieValue(req);
    if (!csrf || !q.state || q.state !== csrf) return page(res, { error: "The sign-in expired or came from another page.", errorCode: "CSRF_DETECTED", note: "The sign-in expired. Close this window and tap Sign In again." });
    if (!configured()) return page(res, { error: "Sign-in is not set up yet.", errorCode: "MISCONFIGURED_CLIENT", note: `Sign-in is not set up yet. See ${SETUP_HELP}.` });
    let data = null;
    try {
      const r = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId(), client_secret: clientSecret(), code: String(q.code), redirect_uri: selfUrl(req) }),
      });
      data = await r.json();
    } catch (e) {
      console.error("cms-auth: could not reach GitHub:", e && e.message);
      return page(res, { error: "Could not reach GitHub.", errorCode: "TOKEN_REQUEST_FAILED", note: "Could not reach GitHub. Check the internet and try again." });
    }
    if (!data || !data.access_token) {
      // GitHub's reason (never the secret), visible in Vercel -> Logs. The usual one: incorrect_client_credentials
      // = GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET in Vercel do not match the OAuth App (copy them again, then Redeploy).
      const why = String((data && data.error) || "no_token"), detail = String((data && data.error_description) || "");
      console.error("cms-auth: GitHub refused the token request:", why, detail, "| client id ends with", clientId().slice(-4));
      const hint = why === "incorrect_client_credentials" ? " The Client ID or secret in Vercel does not match the GitHub OAuth App: copy them again, save, and Redeploy."
        : why === "redirect_uri_mismatch" ? " The Redirect URI in the GitHub OAuth App must be exactly " + selfUrl(req) + "."
        : why === "bad_verification_code" ? " The sign-in took too long or was used twice. Try again." : "";
      return page(res, { error: `${why}: ${detail}${hint}`, errorCode: "TOKEN_REQUEST_FAILED", note: `GitHub did not give a sign-in token (${why}).${hint}` });
    }
    return page(res, { token: data.access_token });
  }

  // Step 1: the editor asks to sign in.
  if ((q.provider || PROVIDER) !== PROVIDER) return page(res, { error: "Only GitHub is supported.", errorCode: "UNSUPPORTED_BACKEND" });
  if (!configured()) return page(res, { error: "Sign-in is not set up yet.", errorCode: "MISCONFIGURED_CLIENT", note: `Sign-in is not set up yet. See ${SETUP_HELP}.` });
  const scope = SCOPES.includes(String(q.scope)) ? String(q.scope) : "repo";
  const state = crypto.randomBytes(16).toString("hex");
  const url = "https://github.com/login/oauth/authorize?" + new URLSearchParams({ client_id: clientId(), scope, state, redirect_uri: selfUrl(req) });
  res.setHeader("Set-Cookie", `${COOKIE}=${state}; HttpOnly; Max-Age=600; Path=/api/; SameSite=Lax; Secure`);
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = 302;
  res.setHeader("Location", url);
  return res.end();
};
