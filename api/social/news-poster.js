// BreakoutPro - api/social/news-poster.js
// Branded 1080 x 1080 news posters (@vercel/og) for Telegram and social media.
//
// GET  /api/social/news-poster?kind=news            PNG of the newest strong Good / Bad News story
// GET  /api/social/news-poster?kind=wrap            PNG of the market wrap (indices, breadth, movers)
// GET  /api/social/news-poster?kind=daily           PNG (1080 x 1350) of the Daily Market Banner that
//                                                    Home offers to download and share
// GET  /api/social/news-poster?kind=daily&format=json  its data, captions and a signed image link
// GET  /api/social/news-poster?kind=news&format=json  the same as data for Social Studio: story,
//                                                    LTP, English + Telugu captions and a signed
//                                                    image link (imageUrl) that always shows this one
// GET  /api/social/news-poster?kind=premarket[&format=json]  9:10 AM Pre-Market Update poster
// GET  /api/social/news-poster?kind=movers[&format=json]     Hourly Market Movers poster
//      (format=json also returns "post": the title, key levels and hashtags the admin
//       Auto-Poster Studio shows in its "Copy Title & Hashtags" box; &fresh=1 skips the cache)
// GET  /api/social/news-poster?d=...&sig=...&fmt=jpg  the same signed poster as JPEG (for Instagram)
// GET  /api/social/news-poster?d=...&sig=...        PNG of one signed poster (the link sent to
//                                                    Telegram / the social webhook); unsigned or
//                                                    altered content is refused
// GET  /api/social/news-poster?kind=sharelink&link=<story>  Dec 28: a signed share link and share
//                                                    picture for one news story (newsShare.js)
// GET  /story/<d>/<sig>      -> ?story=1&d=&sig=     that story's page (OG tags for WhatsApp)
// GET  /story-img/<d>/<sig>  -> ?storyimg=1&d=&sig=  its 1200 x 630 share picture
// POST /api/social/news-poster  { action:"status" }                    admin only
// POST /api/social/news-poster  { action:"postNow", d, sig, dryRun }   admin only - posts that exact
//                                                    poster to Telegram + SOCIAL_WEBHOOK_URL now
// Admin = the session token api/auth.js gives the admin login (Authorization: Bearer <token>).
// News content only, never advice; every poster and caption carries the disclaimer.
// Rules: no backtick, no triple-equals, ASCII only.

import { verifySession } from "../_lib/alertAuth.js";
import { buildPayload, buildDailyPayload, payloadPng, payloadCaptions, publishPayload, studioCopy } from "../_lib/social/engine.js";
import { signPayload, verifyPayload, publicStatus, openSocialStore } from "../_lib/social/publish.js";
import { jpegPhoto } from "../_lib/imageShrink.js";
import { findStory, storyUrls, linkFromId, storyHtml, storyImage, storyPicture } from "../_lib/social/newsShare.js";

function bearer(req){
  var h = req && req.headers ? String(req.headers["authorization"] || "") : "";
  return h.indexOf("Bearer ") == 0 ? h.slice(7).trim() : "";
}
export function isAdminRequest(req, env){
  env = env || process.env;
  var p = verifySession(bearer(req), env.SESSION_SECRET || "");
  return !!(p && p.role == "admin");
}

function sendPng(res, buf, cache){
  res.setHeader("Content-Type", "image/png");
  res.setHeader("Cache-Control", cache);
  res.setHeader("Content-Length", String(buf.length));
  res.statusCode = 200;
  return res.end(buf);
}
function validPayload(p){
  if(!p || typeof p != "object") return false;
  if(p.k == "news") return !!(p.s && typeof p.s.headline == "string" && (p.s.tone == "good" || p.s.tone == "bad") && typeof p.s.sym == "string");
  if(p.k == "wrap") return !!(p.w && Array.isArray(p.w.indices));
  if(p.k == "daily") return !!(p.b && Array.isArray(p.b.indices) && Array.isArray(p.b.heads));
  if(p.k == "premarket") return !!(p.p && Array.isArray(p.p.global));
  if(p.k == "movers") return !!(p.m && Array.isArray(p.m.gainers) && Array.isArray(p.m.losers) && Array.isArray(p.m.indices));
  return false;
}

export default async function handler(req, res){
  var q = req.query || {};
  try{
    if(req.method == "GET"){
      // Dec 28 (his ask): one share picture + one story page per news story (WhatsApp preview).
      if(q.kind == "sharelink"){
        var sp = await findStory(String(q.link || "").slice(0, 600));
        var su = storyUrls(sp);
        res.setHeader("Cache-Control", su ? "public, s-maxage=3600, stale-while-revalidate=86400" : "s-maxage=60");
        if(!su) return res.status(200).json({ ok:false, reason:"story_not_found" });
        return res.status(200).json({ ok:true, url:su.url, image:su.image, title:sp.t, source:sp.s });
      }
      if(q.story == "1" || q.storyimg == "1"){
        var sl = linkFromId(q.id);
        var st = sl ? await findStory(sl) : null;
        if(!st){ res.setHeader("Cache-Control", "s-maxage=60"); return res.status(404).json({ ok:false, reason:"story_not_found" }); }
        if(q.storyimg == "1" && q.why == "1"){ var wl = []; var wp = await storyPicture(st, undefined, wl); res.setHeader("Cache-Control", "no-store"); return res.status(200).json({ ok:true, kind:wp.kind, photo:st.i, tried:wl }); }
        if(q.storyimg == "1"){
          var si = await storyImage(st);
          res.setHeader("Content-Type", si.type);
          res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800");
          res.setHeader("Content-Length", String(si.buf.length));
          res.statusCode = 200;
          return res.end(si.buf);
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
        res.statusCode = 200;
        return res.end(storyHtml(st, storyUrls(st)));
      }
      if(q.d || q.sig){
        var p = verifyPayload(String(q.d || ""), String(q.sig || ""));
        if(!validPayload(p)) return res.status(403).json({ ok:false, reason:"bad_signature" });
        var png = await payloadPng(p);
        // &fmt=jpg: the same poster as JPEG (Instagram's API takes JPEG only). PNG if it cannot.
        if(q.fmt == "jpg"){
          var jp = await jpegPhoto(png, 1080, p.k == "daily" ? 1350 : 1080);
          if(jp){
            res.setHeader("Content-Type", "image/jpeg");
            res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable");
            res.setHeader("Content-Length", String(jp.length));
            res.statusCode = 200;
            return res.end(jp);
          }
        }
        return sendPng(res, png, "public, max-age=86400, s-maxage=604800, immutable");
      }
      var kind = q.kind == "daily" ? "daily" : (["wrap", "premarket", "movers"].indexOf(q.kind) >= 0 ? q.kind : "news");
      var built = kind == "daily" ? await buildDailyPayload({}) : await buildPayload(kind, kind == "news" ? { mode:"preview", store:openSocialStore() } : {});
      if(q.format == "json"){
        res.setHeader("Cache-Control", q.fresh == "1" ? "no-store" : "s-maxage=120, stale-while-revalidate=300");
        if(!built.ok) return res.status(200).json({ ok:false, kind:kind, reason:built.reason, meta:built.meta });
        var signed = signPayload(built.payload);
        return res.status(200).json({
          ok:true, kind:kind, payload:built.payload, captions:payloadCaptions(built.payload), post:studioCopy(built.payload), meta:built.meta,
          d:signed ? signed.d : null, sig:signed ? signed.sig : null,
          imageUrl: signed ? "/api/social/news-poster?d=" + signed.d + "&sig=" + signed.sig : "/api/social/news-poster?kind=" + kind
        });
      }
      if(!built.ok){
        res.setHeader("Cache-Control", "s-maxage=60");
        return res.status(404).json({ ok:false, kind:kind, reason:built.reason });
      }
      return sendPng(res, await payloadPng(built.payload), "public, s-maxage=300, stale-while-revalidate=600");
    }

    if(req.method == "POST"){
      res.setHeader("Cache-Control", "no-store");
      if(!isAdminRequest(req)) return res.status(401).json({ ok:false, reason:"admin_only" });
      var body = req.body && typeof req.body == "object" ? req.body : {};
      if(typeof req.body == "string"){ try{ body = JSON.parse(req.body); }catch(e){ body = {}; } }
      if(body.action == "status"){
        var store = openSocialStore();
        var recent = store ? await store.recent().catch(function(){ return []; }) : [];
        return res.status(200).json({ ok:true, status:publicStatus(), recent:recent });
      }
      if(body.action == "postNow"){
        var pp = verifyPayload(String(body.d || ""), String(body.sig || ""));
        if(!validPayload(pp)) return res.status(400).json({ ok:false, reason:"bad_signature" });
        var out = await publishPayload(pp, { manual:true, dryRun:!!body.dryRun });
        return res.status(200).json({ ok:out.ok, dryRun:out.dryRun, posted:out.posted, skipped:out.skipped });
      }
      return res.status(400).json({ ok:false, reason:"unsupported_action" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok:false, reason:"method" });
  }catch(e){
    res.setHeader("Cache-Control", "no-store");
    return res.status(500).json({ ok:false, reason:"poster_error" });
  }
}
