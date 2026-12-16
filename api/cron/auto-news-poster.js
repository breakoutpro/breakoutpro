// BreakoutPro - api/cron/auto-news-poster.js
// The 30-minute auto news poster run (9:00 AM to 9:00 PM IST). The work is in
// api/_lib/social/engine.js; this file is only the door.
//
// Who calls it: the free GitHub Actions schedule .github/workflows/auto-news-poster.yml every
// 30 minutes, with "Authorization: Bearer CRON_SECRET". (Vercel Hobby crons can only run once a
// day, so a 30-minute Vercel cron in vercel.json would make the deploy fail.)
// By hand: /api/cron/auto-news-poster?secret=YOUR_CRON_SECRET&dry=1 shows what it would post.
//
// It posts NOTHING unless AUTO_POST_ENABLED=true and the Telegram keys (and/or SOCIAL_WEBHOOK_URL)
// are set in Vercel. ?dry=1 never posts: it picks the story and reports it.
// Each run looks only at headlines from its own fixed 30-minute slot, and with Upstash set it also
// remembers what it posted, so the same news is not posted twice.
// Rules: no backtick, no triple-equals, ASCII only.

import { cronAuthorized } from "../_lib/alertAuth.js";
import { manualAuthorized } from "./renew-dhan-token.js";
import { runAuto } from "../_lib/social/engine.js";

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
    var out = await runAuto({ dryRun: q.dry == "1" || viaLink && q.dry != "0" });
    out.trigger = viaLink ? "manual" : "schedule";
    return res.status(200).json(out);
  }catch(e){
    return res.status(500).json({ ok:false, reason:"error" });
  }
}
