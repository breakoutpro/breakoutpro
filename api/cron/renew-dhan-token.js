// BreakoutPro - api/cron/renew-dhan-token.js
// Dhan access token auto-renew. All the work is in api/_lib/dhanToken.js; this file is only the door.
// Rules: no backtick, no triple-equals, ASCII only.
//
// Who may call it (CRON_SECRET must be set in Vercel, 16+ characters):
//   * Vercel cron (vercel.json) - Vercel sends "Authorization: Bearer CRON_SECRET" by itself.
//     Refreshes only when the token has under 13 hours left, so each run about 12 hours apart renews.
//   * You, by hand: /api/cron/renew-dhan-token?secret=YOUR_CRON_SECRET
//     Always tries now (at most once per 2 minutes). Note: a secret in a link is saved in browser
//     history and Vercel request logs, so change CRON_SECRET if you ever share such a link.
//   * GitHub schedule (.github/workflows/dhan-token-refresh.yml) with the same Bearer header.
//
// What it does (api/_lib/dhanToken.js):
//   DHAN_PIN + DHAN_TOTP_SECRET set -> new token from Dhan's PIN + TOTP login (works even after expiry).
//   otherwise                       -> Dhan RenewToken on the current token (only while it is still alive).
//   Then saves it: Upstash if set, else DHAN_ACCESS_TOKEN in Vercel (VERCEL_API_TOKEN) + production redeploy.
// The response never contains a token or any secret.

import { refreshDhanToken } from "../_lib/dhanToken.js";
import { cronAuthorized, tsEqual } from "../_lib/alertAuth.js";

function secretFromQuery(req){
  var q = (req && req.query) || {};
  var s = q.secret;
  return typeof s == "string" ? s : "";
}

export function manualAuthorized(req, env){
  env = env || process.env;
  var secret = String(env.CRON_SECRET || "");
  var given = secretFromQuery(req);
  if(secret.length < 16 || !given) return false;
  return tsEqual(given, secret);
}

export default async function handler(req, res){
  res.setHeader("Cache-Control", "no-store");
  var viaCron = cronAuthorized(req);
  var viaLink = !viaCron && manualAuthorized(req);
  if(!viaCron && !viaLink){
    var hasSecret = String(process.env.CRON_SECRET || "").length >= 16;
    return res.status(401).json({ ok:false, reason: hasSecret ? "unauthorized" : "CRON_SECRET is not set (16+ characters) in Vercel" });
  }
  var q = req.query || {};
  try{
    var out = await refreshDhanToken({ force: viaLink || q.force == "1" });
    out.trigger = viaLink ? "manual" : "schedule";
    // Not set up yet is not a failure (no failing cron mails); a real Dhan or Vercel error is.
    return res.status((out.ok || out.action == "none") ? 200 : 502).json(out);
  }catch(e){
    return res.status(500).json({ ok:false, reason:"error" });
  }
}
