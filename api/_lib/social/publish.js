// BreakoutPro - api/_lib/social/publish.js
// Where posters go, and the guards that keep the accounts safe:
//   * Telegram channel (TELEGRAM_BOT_TOKEN + TELEGRAM_CHANNEL_ID) - poster + caption.
//   * SOCIAL_WEBHOOK_URL (Make.com scenario) - JSON with the poster's public image URL and captions.
//     Scheduled posts (9:10 AM pre-market, hourly movers 9:30 AM to 3:30 PM) always go here, once per
//     slot. The 30-minute news posters go to Telegram only, unless SOCIAL_NEWS_TO_WEBHOOK=true; then
//     high-priority stories are forwarded too, at most SOCIAL_MAX_PER_DAY a day (default 5) and
//     SOCIAL_MIN_GAP_MIN apart (default 120). Post Now (admin) sends to both.
// Storage (Upstash REST, same env as Smart Alerts) remembers what was posted and the daily counts.
// Without storage the limits fall back to the fixed schedule (see socialLimits below).
// Nothing is ever posted unless the keys exist; the auto run also needs AUTO_POST_ENABLED=true.
// Rules: no backtick, no triple-equals, ASCII only.

import crypto from "crypto";
import { upstashConfig } from "../alertStore.js";
import { istDay, istMinutes } from "./newsPicker.js";

// ---- settings --------------------------------------------------------------------------------
function intEnv(v, d, lo, hi){ var n = parseInt(v, 10); if(!isFinite(n)) return d; return Math.max(lo, Math.min(hi, n)); }
export function socialConfig(env){
  env = env || process.env;
  return {
    autoEnabled: String(env.AUTO_POST_ENABLED || "").trim().toLowerCase() == "true",
    telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHANNEL_ID),
    webhook: /^https:\/\//.test(String(env.SOCIAL_WEBHOOK_URL || "").trim()),
    storage: !!upstashConfig(env),
    signing: !!signingSecret(env),
    tgMaxPerDay: intEnv(env.TELEGRAM_MAX_PER_DAY, 24, 1, 48),
    whMaxPerDay: intEnv(env.SOCIAL_MAX_PER_DAY, 5, 1, 12),
    whMinGapMin: intEnv(env.SOCIAL_MIN_GAP_MIN, 120, 30, 720)
  };
}
// Public status (no secret values, only whether each one is set).
export function publicStatus(env){
  var c = socialConfig(env);
  return { autoEnabled:c.autoEnabled, telegram:c.telegram, webhook:c.webhook, storage:c.storage, signing:c.signing,
    limits:{ telegramPerDay:c.tgMaxPerDay, webhookPerDay:c.whMaxPerDay, webhookMinGapMin:c.whMinGapMin } };
}

// ---- signed poster links ---------------------------------------------------------------------
// A poster URL carries its own content (so the image matches the caption even hours later) and an
// HMAC, so nobody can make the endpoint draw a Breakout Pro poster with words we did not pick.
export function signingSecret(env){
  env = env || process.env;
  // Use the first secret that is long enough (a short SESSION_SECRET must not block CRON_SECRET).
  var base = "";
  [env.SESSION_SECRET, env.CRON_SECRET].forEach(function(v){ v = String(v || ""); if(!base && v.length >= 16) base = v; });
  if(!base) return "";
  return crypto.createHmac("sha256", base).update("bp-social-poster-v1").digest("base64url");
}
export function signPayload(obj, env){
  var key = signingSecret(env);
  if(!key) return null;
  var d = Buffer.from(JSON.stringify(obj)).toString("base64url");
  var sig = crypto.createHmac("sha256", key).update(d).digest("base64url").slice(0, 32);
  return { d:d, sig:sig };
}
export function verifyPayload(d, sig, env){
  var key = signingSecret(env);
  if(!key || typeof d != "string" || typeof sig != "string" || d.length > 6000) return null;
  var want = crypto.createHmac("sha256", key).update(d).digest("base64url").slice(0, 32);
  var a = Buffer.from(sig), b = Buffer.from(want);
  if(a.length != b.length || !crypto.timingSafeEqual(a, b)) return null;
  try{ return JSON.parse(Buffer.from(d, "base64url").toString()); }catch(e){ return null; }
}
export function publicBase(env){
  env = env || process.env;
  var u = String(env.SOCIAL_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if(/^https:\/\//.test(u)) return u;
  if(env.VERCEL_PROJECT_PRODUCTION_URL) return "https://" + String(env.VERCEL_PROJECT_PRODUCTION_URL).replace(/\/+$/, "");
  return "https://www.breakoutpro.in";
}
export function posterUrl(signed, env){
  if(!signed) return null;
  return publicBase(env) + "/api/social/news-poster?d=" + signed.d + "&sig=" + signed.sig;
}

// ---- storage ---------------------------------------------------------------------------------
export function openSocialStore(env, fetchImpl){
  var cfg = upstashConfig(env || process.env);
  if(!cfg) return null;
  var f = fetchImpl || fetch;
  async function cmd(args){
    var r = await f(cfg.url, { method:"POST", headers:{ Authorization:"Bearer " + cfg.token, "Content-Type":"application/json" }, body:JSON.stringify(args) });
    if(!r.ok) throw new Error("store_http_" + r.status);
    var j = await r.json();
    if(j && j.error) throw new Error("store_error");
    return j ? j.result : null;
  }
  return {
    wasPosted: async function(ids){
      if(!ids.length) return {};
      var out = {};
      var vals = await cmd(["MGET"].concat(ids.map(function(id){ return "bp:s:posted:" + id; })));
      (vals || []).forEach(function(v, i){ if(v != null) out[ids[i]] = true; });
      return out;
    },
    markPosted: async function(id, info){ await cmd(["SET", "bp:s:posted:" + id, JSON.stringify(info || {}).slice(0, 500), "EX", 3 * 86400]); },
    count: async function(name, day){ var v = await cmd(["GET", "bp:s:n:" + name + ":" + day]); return v ? parseInt(v, 10) || 0 : 0; },
    bump: async function(name, day){ await cmd(["INCR", "bp:s:n:" + name + ":" + day]); await cmd(["EXPIRE", "bp:s:n:" + name + ":" + day, 2 * 86400]); },
    getLast: async function(name){ var v = await cmd(["GET", "bp:s:last:" + name]); return v ? parseInt(v, 10) || 0 : 0; },
    setLast: async function(name, ms){ await cmd(["SET", "bp:s:last:" + name, String(ms), "EX", 2 * 86400]); },
    // Scheduled posts: true the first time a key is claimed, false after (one post per slot).
    claim: async function(key, ttlSec){ var v = await cmd(["SET", "bp:s:claim:" + key, "1", "NX", "EX", ttlSec || 86400]); return v == "OK"; },
    log: async function(entry){ await cmd(["LPUSH", "bp:s:log", JSON.stringify(entry).slice(0, 800)]); await cmd(["LTRIM", "bp:s:log", 0, 29]); },
    recent: async function(){ var r = await cmd(["LRANGE", "bp:s:log", 0, 9]); return (r || []).map(function(x){ try{ return JSON.parse(x); }catch(e){ return null; } }).filter(Boolean); }
  };
}

// ---- rate limits -----------------------------------------------------------------------------
// Returns { telegram:{ ok, reason }, webhook:{ ok, reason } } for one post.
// opts: { now, priority, manual, store, cfg }
export async function socialLimits(opts){
  var now = opts.now, cfg = opts.cfg, store = opts.store, day = istDay(now);
  var tg = { ok:true, reason:"" }, wh = { ok:true, reason:"" };
  if(!opts.manual && opts.priority != "high"){ wh = { ok:false, reason:"not_high_priority" }; }
  if(store){
    try{
      var tgCount = await store.count("tg", day);
      if(tgCount >= cfg.tgMaxPerDay) tg = { ok:false, reason:"telegram_daily_limit" };
      if(wh.ok){
        var whCount = await store.count("wh", day);
        var last = await store.getLast("wh");
        if(whCount >= cfg.whMaxPerDay) wh = { ok:false, reason:"webhook_daily_limit" };
        else if(last && now - last < cfg.whMinGapMin * 60000) wh = { ok:false, reason:"webhook_min_gap" };
      }
    }catch(e){
      // Storage error: be careful, skip the social accounts this time, Telegram stays on schedule.
      wh = { ok:false, reason:"storage_error" };
    }
  } else if(wh.ok && !opts.manual){
    // No storage: forward only on the 2-hourly slots (10:00, 12:00, ... IST), so at most 6 a day.
    var slotMin = Math.floor(istMinutes(now) / 30) * 30;
    if(slotMin % 120 != 0) wh = { ok:false, reason:"webhook_2h_slot_only" };
  }
  return { telegram:tg, webhook:wh };
}

// ---- senders ---------------------------------------------------------------------------------
export async function sendTelegram(png, caption, env, fetchImpl){
  env = env || process.env;
  var f = fetchImpl || fetch;
  var fd = new FormData();
  fd.append("chat_id", String(env.TELEGRAM_CHANNEL_ID).trim());
  fd.append("caption", caption);
  fd.append("photo", new Blob([png], { type:"image/png" }), "breakoutpro-news.png");
  try{
    var r = await f("https://api.telegram.org/bot" + String(env.TELEGRAM_BOT_TOKEN).trim() + "/sendPhoto", { method:"POST", body:fd });
    var j = await r.json().catch(function(){ return null; });
    if(r.ok && j && j.ok) return { ok:true, messageId:j.result ? j.result.message_id : null };
    return { ok:false, reason:"telegram_http_" + r.status, detail:j && j.description ? String(j.description).slice(0, 160) : "" };
  }catch(e){
    return { ok:false, reason:"telegram_network" };
  }
}

export async function sendWebhook(body, env, fetchImpl){
  env = env || process.env;
  var f = fetchImpl || fetch;
  try{
    var r = await f(String(env.SOCIAL_WEBHOOK_URL).trim(), { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(body) });
    return r.ok ? { ok:true } : { ok:false, reason:"webhook_http_" + r.status };
  }catch(e){
    return { ok:false, reason:"webhook_network" };
  }
}
