// BreakoutPro - api/_lib/giftNifty.js
// GIFT NIFTY (NSE IX Nifty futures) last price and change. Server only.
//
// IMPORTANT: Yahoo's ^NSEI is the NIFTY 50 spot index, not GIFT NIFTY, so it is never used here.
// Sources, in order, each accepted only when it carries its own fresh trade time:
//   1. NSE's public GIFT NIFTY quote (the same one nseindia.com shows on its home page).
//      NSE wants its home-page cookies first, so that page is opened once and its cookies reused.
//   2. Dhan market quote for the GIFT NIFTY index id. Used only when its last trade time is
//      under 30 minutes old (Dhan's REST value for this id is reported to go stale).
// If neither works, the result says unavailable and the app keeps showing "No feed".
// Rules: no backtick, no triple-equals, ASCII only.

import { dhanPost } from "./providers/dhan.js";

var NSE_HOME = "https://www.nseindia.com/";
var NSE_GIFT = "https://www.nseindia.com/api/NextApi/apiClient?functionName=getGiftNifty";
var DHAN_GIFT_ID = 5024;
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var CACHE_MS = 20000;
var FRESH_MS = 30 * 60 * 1000;

var cache = { at:0, body:null };
var nseCookie = { value:"", at:0 };

function num(v){ var n = Number(String(v == null ? "" : v).replace(/,/g, "")); return isFinite(n) ? n : null; }

export function timed(url, init, ms){
  var c = new AbortController();
  var t = setTimeout(function(){ c.abort(); }, ms);
  init = init || {}; init.signal = c.signal;
  return fetch(url, init).finally(function(){ clearTimeout(t); });
}

function readCookies(r){
  var list = [];
  if(r.headers && typeof r.headers.getSetCookie == "function") list = r.headers.getSetCookie();
  else { var one = r.headers.get("set-cookie"); if(one) list = one.split(/,(?=\s*[A-Za-z0-9_]+=)/); }
  return list.map(function(c){ return String(c).split(";")[0].trim(); }).filter(Boolean).join("; ");
}

export async function warmNse(){
  if(nseCookie.value && Date.now() - nseCookie.at < 10 * 60 * 1000) return nseCookie.value;
  var r = await timed(NSE_HOME, { headers:{ "User-Agent":UA, "Accept":"text/html", "Accept-Language":"en-US,en;q=0.9" } }, 6000);
  var ck = readCookies(r);
  try{ await r.arrayBuffer(); }catch(e){}
  if(ck){ nseCookie.value = ck; nseCookie.at = Date.now(); }
  return ck;
}

// NSE time text like "15-Dec-2026 09:42" (IST) -> epoch ms, or null.
var MON = { JAN:0, FEB:1, MAR:2, APR:3, MAY:4, JUN:5, JUL:6, AUG:7, SEP:8, OCT:9, NOV:10, DEC:11 };
export function parseNseTime(s){
  var m = /(\d{1,2})-([A-Za-z]{3})-(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(s || ""));
  if(!m) return null;
  var mon = MON[m[2].toUpperCase()];
  if(mon == null) return null;
  return Date.UTC(Number(m[3]), mon, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] || 0)) - 19800000;
}

export function parseNseGift(j){
  var g = j && (j.data && j.data.giftNifty ? j.data.giftNifty : j.giftNifty);
  if(!g) return null;
  var ltp = num(g.lastprice != null ? g.lastprice : g.lastPrice);
  if(!ltp || ltp <= 0) return null;
  var chg = num(g.daychange != null ? g.daychange : g.dayChange);
  var pct = num(g.perchange != null ? g.perchange : g.perChange);
  return { ltp:ltp, chg:chg, chgPct:pct, asOf:parseNseTime(g.timestmp || g.timestamp), expiry:g.expirydate || null };
}

async function fromNse(){
  var ck = await warmNse();
  var r = await timed(NSE_GIFT, { headers:{ "User-Agent":UA, "Accept":"application/json", "Referer":NSE_HOME, "Cookie":ck || "" } }, 6000);
  if(!r.ok){ nseCookie.at = 0; return { ok:false, reason:"nse_http_" + r.status }; }
  var j = await r.json().catch(function(){ return null; });
  var q = parseNseGift(j);
  if(!q) return { ok:false, reason:"nse_no_value" };
  if(q.asOf && Date.now() - q.asOf > 4 * 86400000) return { ok:false, reason:"nse_stale" };
  return { ok:true, q:q };
}

async function fromDhan(){
  var r = await dhanPost("/marketfeed/quote", { IDX_I:[DHAN_GIFT_ID] });
  if(!r || !r.ok) return { ok:false, reason:"dhan_http_" + (r ? r.httpStatus : 0) };
  var row = r.json && r.json.data && r.json.data.IDX_I && (r.json.data.IDX_I[DHAN_GIFT_ID] || r.json.data.IDX_I[String(DHAN_GIFT_ID)]);
  if(!row) return { ok:false, reason:"dhan_no_row" };
  var ltp = num(row.last_price);
  var prev = row.ohlc ? num(row.ohlc.close) : null;
  var ltt = row.last_trade_time ? Date.parse(String(row.last_trade_time).replace(" ", "T") + "+05:30") : NaN;
  if(!ltp || !isFinite(ltt) || Date.now() - ltt > FRESH_MS) return { ok:false, reason:"dhan_stale" };
  var chg = num(row.net_change);
  if(chg == null && prev) chg = ltp - prev;
  var pct = prev ? (chg / prev) * 100 : null;
  return { ok:true, q:{ ltp:ltp, chg:chg, chgPct:pct, asOf:ltt, expiry:null } };
}

export async function getGiftNifty(){
  if(cache.body && Date.now() - cache.at < CACHE_MS) return cache.body;
  var notes = [], out = null;
  var a = await fromNse().catch(function(e){ return { ok:false, reason:"nse_error" }; });
  if(a.ok) out = { ok:true, source:"nse", value:a.q };
  else {
    notes.push(a.reason);
    var b = await fromDhan().catch(function(){ return { ok:false, reason:"dhan_error" }; });
    if(b.ok) out = { ok:true, source:"dhan", value:b.q };
    else notes.push(b.reason);
  }
  if(!out) out = { ok:false, reason:"no_live_source", detail:notes };
  out.fetchedAt = Date.now();
  if(out.ok) out.value.chgPct = out.value.chgPct == null ? null : Math.round(out.value.chgPct * 100) / 100;
  cache = { at:Date.now(), body:out };
  return out;
}
