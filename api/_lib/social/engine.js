// BreakoutPro - api/_lib/social/engine.js
// Ties it together for the 30-minute run, Social Studio preview and Post Now:
//   build a payload (news story or market wrap) -> render the PNG -> captions -> post.
// A "payload" is the small JSON the poster is drawn from: { k:"news", s:story, q:quote, t } or
// { k:"wrap", w:wrap, t }. It is what gets signed into the public poster URL.
// Rules: no backtick, no triple-equals, ASCII only.

import { pickStory, slotWindow, istMinutes } from "./newsPicker.js";
import { latestNews, marketQuotes, storyQuote, buildWrap } from "./data.js";
import { newsCaptions, wrapCaptions, dailyCaptions, telegramCaption } from "./captions.js";
import { newsPosterTree, wrapPosterTree, dailyPosterTree, premarketPosterTree, moversPosterTree, renderPng, DAILY_W, DAILY_H } from "./poster.js";
import { fetchPremarket, fetchMovers, premarketCaptions, moversCaptions, scheduledJob, studioPost } from "./schedule.js";
import { dailyExtras, buildDaily } from "./daily.js";
import { socialConfig, openSocialStore, socialLimits, sendTelegram, sendWebhook, signPayload, posterUrl } from "./publish.js";

// The auto run posts from 9:00 AM to 9:00 PM IST.
export var WINDOW_START_MIN = 9 * 60, WINDOW_END_MIN = 21 * 60;
export function inPostingHours(now){ var m = istMinutes(now); return m >= WINDOW_START_MIN && m <= WINDOW_END_MIN; }

function cleanStory(s){
  return { id:s.id, type:s.type, tone:s.tone, score:s.score, priority:s.priority || "normal",
    headline:String(s.headline || "").slice(0, 200), source:String(s.source || "").slice(0, 60), link:String(s.link || "").slice(0, 300),
    pubDate:s.pubDate || "", sym:s.sym, name:s.name, symKind:s.symKind };
}

// mode "preview": newest strong story of the last 6 hours (what Social Studio shows).
// mode "slot":    only headlines from this run's fixed 30-minute slot (what the auto run posts).
export async function buildNewsPayload(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var store = opts.store || null;
  var got = await Promise.all([latestNews().catch(function(){ return { items:[], sources:[] }; }), marketQuotes().catch(function(){ return {}; })]);
  var news = got[0], quotes = got[1];
  var win = opts.mode == "slot" ? slotWindow(now) : { start:now - 6 * 3600000, end:now + 60000 };
  var posted = {};
  var first = pickStory({ now:now, news:news.items, quotes:quotes, windowStart:win.start, windowEnd:win.end, allowMovers: opts.mode != "slot" || !!store, posted:{} });
  if(store && first.candidates.length){
    posted = await store.wasPosted(first.candidates.map(function(c){ return c.id; })).catch(function(){ return {}; });
  }
  var pick = Object.keys(posted).length ? pickStory({ now:now, news:news.items, quotes:quotes, windowStart:win.start, windowEnd:win.end, allowMovers: opts.mode != "slot" || !!store, posted:posted }) : first;
  var meta = { sources:news.sources, headlines:news.items.length, quotes:Object.keys(quotes).length, window:{ start:new Date(win.start).toISOString(), end:new Date(win.end).toISOString() },
    candidates:pick.candidates.map(function(c){ return { sym:c.sym, tone:c.tone, score:c.score, type:c.type, headline:c.headline }; }) };
  if(!pick.story) return { ok:false, reason:"no_strong_story", meta:meta };
  var q = await storyQuote(pick.story.sym, quotes).catch(function(){ return null; });
  return { ok:true, payload:{ k:"news", s:cleanStory(pick.story), q:q, t:now }, meta:meta };
}

export async function buildWrapPayload(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var quotes = await marketQuotes().catch(function(){ return {}; });
  var wrap = buildWrap(quotes, now);
  var any = wrap.indices.some(function(i){ return i.ltp != null; });
  if(!any) return { ok:false, reason:"no_market_data", meta:{ quotes:0 } };
  return { ok:true, payload:{ k:"wrap", w:wrap, t:now }, meta:{ quotes:Object.keys(quotes).length } };
}

// Daily Market Banner: indices + VIX + NIFTY 50 stocks (one quote batch), sector indices and
// USD/INR (Yahoo daily candles) and the newest publisher headlines, fetched in parallel.
export async function buildDailyPayload(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var got = await Promise.all([
    marketQuotes(["VIX"]).catch(function(){ return {}; }),
    dailyExtras().catch(function(){ return {}; }),
    latestNews().catch(function(){ return { items:[], sources:[] }; })
  ]);
  var b = buildDaily(got[0], got[1], got[2].items, now);
  var any = b.indices.some(function(i){ return i.ltp != null; });
  if(!any) return { ok:false, reason:"no_market_data", meta:{ quotes:Object.keys(got[0]).length } };
  return { ok:true, payload:{ k:"daily", b:b, t:now }, meta:{ quotes:Object.keys(got[0]).length, extras:Object.keys(got[1]).length, headlines:got[2].items.length } };
}

// 9:10 AM Pre-Market Update and the hourly Market Movers (see schedule.js).
export async function buildPremarketPayload(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var pm = await fetchPremarket(now, opts.deps);
  var any = pm.gift || pm.nifty || pm.fii != null || pm.global.some(function(g){ return g.ltp != null; });
  if(!any) return { ok:false, reason:"no_market_data", meta:{} };
  return { ok:true, payload:{ k:"premarket", p:pm, t:now }, meta:{ gift:!!pm.gift, flows:pm.fii != null, levels:!!pm.nifty } };
}
export async function buildMoversPayload(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var mv = await fetchMovers(now, opts.deps);
  if(!mv.gainers.length && !mv.losers.length) return { ok:false, reason:"no_market_data", meta:{ scanned:mv.scanned } };
  return { ok:true, payload:{ k:"movers", m:mv, t:now }, meta:{ scanned:mv.scanned } };
}
export async function buildPayload(kind, opts){
  if(kind == "premarket") return buildPremarketPayload(opts);
  if(kind == "movers") return buildMoversPayload(opts);
  if(kind == "wrap") return buildWrapPayload(opts);
  if(kind == "daily") return buildDailyPayload(opts);
  return buildNewsPayload(Object.assign({ mode:"preview" }, opts || {}));
}

var KIND_NAMES = { news:"news_alert", wrap:"market_wrap", daily:"daily_banner", premarket:"pre_market", movers:"hourly_movers" };
function platformList(env, scheduled){
  var raw = String(env.SOCIAL_PLATFORMS || "").trim();
  if(raw) return raw.toLowerCase().split(/[\s,]+/).filter(Boolean).slice(0, 8);
  return scheduled ? ["telegram", "instagram", "linkedin"] : ["instagram", "linkedin", "x", "facebook"];
}
export function payloadSummary(p){
  if(p.k == "news") return p.s.headline.slice(0, 120);
  if(p.k == "premarket") return "Pre-market update";
  if(p.k == "movers") return "Hourly movers " + p.m.timeLabel;
  return p.k == "daily" ? "Daily market banner" : "Market wrap";
}
export function studioCopy(p){ return studioPost(p, payloadCaptions(p)); }

export function payloadTree(p){
  if(p.k == "premarket") return premarketPosterTree(p.p, p.t);
  if(p.k == "movers") return moversPosterTree(p.m, p.t);
  if(p.k == "daily") return dailyPosterTree(p.b);
  if(p.k == "wrap") return wrapPosterTree(p.w, p.t);
  return newsPosterTree(p.s, p.q, p.t);
}
export function payloadCaptions(p){
  if(p.k == "premarket") return premarketCaptions(p.p);
  if(p.k == "movers") return moversCaptions(p.m);
  if(p.k == "daily") return dailyCaptions(p.b);
  if(p.k == "wrap") return wrapCaptions(p.w);
  return newsCaptions(p.s, p.q);
}
export async function payloadPng(p){ return p.k == "daily" ? renderPng(payloadTree(p), DAILY_W, DAILY_H) : renderPng(payloadTree(p)); }

// Sends one payload. opts: { now, manual, scheduled, env, store, dryRun }
// scheduled: the 9:10 AM / hourly posts - webhook only (Make.com posts them to the linked platforms).
// News from the 30-minute run goes to Telegram only unless SOCIAL_NEWS_TO_WEBHOOK=true.
// Returns { ok, posted:{ telegram, webhook }, skipped:{...}, imageUrl }
export async function publishPayload(p, opts){
  opts = opts || {};
  var env = opts.env || process.env;
  var now = opts.now != null ? opts.now : Date.now();
  var cfg = socialConfig(env);
  var store = ("store" in opts) ? opts.store : openSocialStore(env);
  var caps = payloadCaptions(p);
  var signed = signPayload(p, env);
  var imageUrl = posterUrl(signed, env);
  var priority = p.k == "news" ? (p.s.priority || "normal") : (opts.manual ? "high" : "normal");
  var lim = opts.scheduled ? { telegram:{ ok:false, reason:"scheduled_posts_go_to_webhook_only" }, webhook:{ ok:true, reason:"" } }
    : await socialLimits({ now:now, priority:priority, manual:!!opts.manual, store:store, cfg:cfg });
  if(!opts.scheduled && !opts.manual && String(env.SOCIAL_NEWS_TO_WEBHOOK || "").trim().toLowerCase() != "true") lim.webhook = { ok:false, reason:"news_goes_to_telegram_only" };
  var result = { ok:false, dryRun:!!opts.dryRun, posted:{ telegram:null, webhook:null }, skipped:{}, imageUrl:imageUrl, captions:caps };

  if(!lim.telegram.ok && opts.scheduled) result.skipped.telegram = lim.telegram.reason;
  else if(!cfg.telegram) result.skipped.telegram = "TELEGRAM_BOT_TOKEN / TELEGRAM_CHANNEL_ID not set";
  else if(!lim.telegram.ok) result.skipped.telegram = lim.telegram.reason;
  if(!cfg.webhook) result.skipped.webhook = "SOCIAL_WEBHOOK_URL not set";
  else if(!lim.webhook.ok) result.skipped.webhook = lim.webhook.reason;
  else if(!imageUrl) result.skipped.webhook = "no_signing_secret";

  if(opts.dryRun) { result.ok = true; return result; }

  var png = null;
  if(cfg.telegram && lim.telegram.ok){
    png = await payloadPng(p);
    result.posted.telegram = await sendTelegram(png, telegramCaption(caps), env);
  }
  if(cfg.webhook && lim.webhook.ok && imageUrl){
    result.posted.webhook = await sendWebhook({
      event:"breakoutpro.poster", kind:KIND_NAMES[p.k] || "news_alert", scheduled:!!opts.scheduled,
      platforms:platformList(env, !!opts.scheduled), title:caps.title || null,
      imageUrl:imageUrl, imageUrlJpg:imageUrl + "&fmt=jpg", caption:caps.en, caption_te:caps.te, caption_short:caps.short, hashtags:caps.tags,
      tone:p.k == "news" ? p.s.tone : null, symbol:p.k == "news" ? p.s.sym : null, headline:p.k == "news" ? p.s.headline : null,
      priority:priority, createdAt:new Date(now).toISOString()
    }, env);
  }
  var tgOk = result.posted.telegram && result.posted.telegram.ok;
  var whOk = result.posted.webhook && result.posted.webhook.ok;
  result.ok = !!(tgOk || whOk);
  if(store){
    try{
      var day = new Date(now + 330 * 60000).toISOString().slice(0, 10);
      if(tgOk) await store.bump("tg", day);
      if(whOk && !opts.scheduled){ await store.bump("wh", day); await store.setLast("wh", now); }
      if(result.ok && p.k == "news") await store.markPosted(p.s.id, { at:now, sym:p.s.sym });
      await store.log({ at:now, kind:p.k, sym:p.k == "news" ? p.s.sym : null, tone:p.k == "news" ? p.s.tone : null,
        headline:payloadSummary(p), telegram:tgOk ? "sent" : (result.skipped.telegram || (result.posted.telegram ? result.posted.telegram.reason : "")),
        webhook:whOk ? "sent" : (result.skipped.webhook || (result.posted.webhook ? result.posted.webhook.reason : "")), manual:!!opts.manual });
    }catch(e){}
  }
  return result;
}

// Runs one scheduled post (premarket / movers): webhook only, once per slot.
async function runScheduled(job, slotMin, opts, env, now, store){
  var built = await buildPayload(job, { now:now });
  if(!built.ok) return { job:job, action:"nothing", reason:built.reason };
  var key = job + ":" + new Date(now + 330 * 60000).toISOString().slice(0, 10) + ":" + slotMin;
  if(!opts.dryRun && store){
    var first = await store.claim(key, 2 * 86400).catch(function(){ return true; });
    if(!first) return { job:job, action:"already_posted", slotMin:slotMin };
  }
  var res = await publishPayload(built.payload, { now:now, env:env, store:store, dryRun:!!opts.dryRun, scheduled:true });
  return { job:job, action:opts.dryRun ? "dry_run" : (res.ok ? "posted" : "not_posted"), slotMin:slotMin, title:res.captions.title,
    posted:res.posted, skipped:res.skipped, imageUrl:res.imageUrl };
}

// One run. opts: { now, env, dryRun, job }
// job "auto" (default): the 9:10 AM pre-market post or the hourly movers post when this run is in
// its 10-minute window, plus the 30-minute news poster (Telegram) when the run is on time.
// job "premarket" | "movers" | "news": only that one; with dryRun the time window is not checked,
// so ?job=movers&dry=1 shows what the next movers post would be.
export async function runAuto(opts){
  opts = opts || {};
  var env = opts.env || process.env;
  var now = opts.now != null ? opts.now : Date.now();
  var job = opts.job == "premarket" || opts.job == "movers" || opts.job == "news" ? opts.job : "auto";
  var cfg = socialConfig(env);
  if(!opts.dryRun && !cfg.autoEnabled) return { ok:true, action:"off", reason:"AUTO_POST_ENABLED is not true, nothing posted" };
  if(!opts.dryRun && !inPostingHours(now)) return { ok:true, action:"outside_hours", reason:"posts run 9:00 AM to 9:00 PM IST" };
  if(!opts.dryRun && !cfg.telegram && !cfg.webhook) return { ok:true, action:"no_keys", reason:"no Telegram or webhook keys set" };
  var store = openSocialStore(env);
  var out = { ok:true, job:job, scheduled:null, news:null };

  var due = scheduledJob(now);
  if(opts.dryRun && (job == "premarket" || job == "movers")) due = { job:job, slotMin:istMinutes(now) };
  if(due && (job == "auto" || job == due.job)){
    out.scheduled = await runScheduled(due.job, due.slotMin, opts, env, now, store).catch(function(){ return { job:due.job, action:"error" }; });
  }

  if(job == "auto" || job == "news"){
    var late = istMinutes(now) % 30 >= 10;
    if(late && !opts.dryRun) out.news = { action:"late_run", reason:"the run came more than 10 minutes after its 30-minute slot" };
    else {
      var built = await buildNewsPayload({ now:now, mode:"slot", store:store });
      if(!built.ok) out.news = { action:"nothing_new", reason:built.reason, meta:built.meta };
      else {
        var res = await publishPayload(built.payload, { now:now, env:env, store:store, dryRun:!!opts.dryRun });
        out.news = { action:opts.dryRun ? "dry_run" : (res.ok ? "posted" : "not_posted"), story:built.payload.s, quote:built.payload.q,
          posted:res.posted, skipped:res.skipped, imageUrl:res.imageUrl, meta:built.meta };
      }
    }
  }
  out.action = (out.scheduled && out.scheduled.action) || (out.news && out.news.action) || "nothing";
  if(opts.dryRun) out.action = "dry_run";
  return out;
}
