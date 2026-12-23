// BreakoutPro - api/cron/auto-news-poster.js
// The auto poster run: scheduled market posts + the 30-minute news poster. The work is in
// api/_lib/social/engine.js; this file is only the door.
//
// Who calls it: the free GitHub Actions schedule .github/workflows/auto-news-poster.yml every
// 30 minutes, with "Authorization: Bearer CRON_SECRET". (Vercel Hobby crons can only run once a
// day, so a 30-minute Vercel cron in vercel.json would make the deploy fail.)
// By hand: /api/cron/auto-news-poster?secret=YOUR_CRON_SECRET&dry=1 shows what it would post.
// ?job=premarket or ?job=movers with dry=1 shows that scheduled post now, whatever the time.
//
// Schedule (all IST, trading days): 9:10 AM Pre-Market Update and 9:30 AM to 3:30 PM hourly Market
// Movers go to SOCIAL_WEBHOOK_URL (Make.com -> Telegram, Instagram, LinkedIn); the news poster runs
// every 30 minutes 9:00 AM to 9:00 PM to Telegram. Each post has a 10-minute window, so a run that
// arrives late posts nothing for that slot. For exact times call this URL from a scheduler that
// runs on time (for example cron-job.org) at 9:10 and every :00 and :30, with the same
// "Authorization: Bearer CRON_SECRET" header the GitHub workflow sends.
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
    var out = await runAuto({ dryRun: q.dry == "1" || viaLink && q.dry != "0", job:String(q.job || "auto") });
    out.trigger = viaLink ? "manual" : "schedule";
    return res.status(200).json(out);
  }catch(e){
    return res.status(500).json({ ok:false, reason:"error" });
  }
}
