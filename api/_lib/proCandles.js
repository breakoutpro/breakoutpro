// BreakoutPro - api/_lib/proCandles.js
// Candles for the Pro chart (Range Intelligence chart and Scalper). Server only.
//
// Timeframes and how each one is built. Dhan's intraday API gives 1, 5, 15, 25 and 60 minute
// candles and its historical API gives daily candles; every other timeframe is built here by
// joining base candles, counted from the 09:15 IST session open each day:
//   1m  : Dhan 1 min            2m, 3m, 4m : 1 min joined 2, 3, 4
//   5m  : Dhan 5 min            10m        : 5 min joined 2
//   15m : Dhan 15 min           30m, 75m   : 15 min joined 2, 5
//   1h  : Dhan 60 min (09:15, 10:15 ... 15:15 candles)
//   125m: 25 min joined 5       1D         : Dhan daily
//   1W  : daily joined Monday to Friday (IST week)
// When Dhan does not answer (token missing or expired, rate limit, timeout) Angel One is asked next
// (when its keys are set; source:"angelone"), then Yahoo's chart feed (source:"yahoo").
// Angel One has no 25 minute candles, so 125m is built from its 5 minute candles joined 25.
// Nothing is filled or guessed.
// Rules: no backtick, no triple-equals, ASCII only.

import { dhanPost, indexSecurity } from "./providers/dhan.js";
import { securityIdFor } from "./instruments.js";
import { getHistory } from "./marketFeed.js";
import * as angel from "./providers/angelone.js";
import { canonicalSymbol } from "../../src/market/marketData.js";

var IST = 19800;          // seconds
var OPEN_MIN = 555;       // 09:15 IST in minutes

// tf -> { base: Dhan interval or "D", n: candles joined, days: look-back, y: [yahoo interval, range, n] }
export var TF_SPEC = {
  "1m":  { base:"1",  n:1, days:5,    y:["1m", "5d", 1] },
  "2m":  { base:"1",  n:2, days:7,    y:["1m", "5d", 2] },
  "3m":  { base:"1",  n:3, days:8,    y:["1m", "5d", 3] },
  "4m":  { base:"1",  n:4, days:10,   y:["1m", "5d", 4] },
  "5m":  { base:"5",  n:1, days:20,   y:["5m", "1mo", 1] },
  "10m": { base:"5",  n:2, days:30,   y:["5m", "1mo", 2] },
  "15m": { base:"15", n:1, days:45,   y:["15m", "1mo", 1] },
  "30m": { base:"15", n:2, days:75,   y:["15m", "1mo", 2] },
  "1h":  { base:"60", n:1, days:89,   y:["60m", "3mo", 1] },
  "75m": { base:"15", n:5, days:89,   y:["15m", "1mo", 5] },
  "125m":{ base:"25", n:5, days:89,   y:["5m", "1mo", 25] },
  "1D":  { base:"D",  n:1, days:730,  y:["1d", "2y", 1] },
  "1W":  { base:"D",  n:0, days:1825, y:["1d", "5y", 0] }
};
export var TIMEFRAMES = Object.keys(TF_SPEC);

function pad(n){ return (n < 10 ? "0" : "") + n; }
// IST calendar string for a UTC epoch second.
function istString(sec, withTime){
  var d = new Date((sec + IST) * 1000);
  var s = d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  return withTime ? s + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()) : s;
}

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Dhan arrays -> [{t,o,h,l,c,v,oi}]
export function parseDhanCandles(j){
  var d = j && j.data && j.data.open ? j.data : j;
  if(!d || !Array.isArray(d.open) || !Array.isArray(d.timestamp)) return [];
  var out = [];
  for(var i = 0; i < d.timestamp.length; i++){
    var t = Number(d.timestamp[i]), o = d.open[i], h = d.high && d.high[i], l = d.low && d.low[i], c = d.close && d.close[i];
    if(!isNum(t) || !isNum(o) || !isNum(h) || !isNum(l) || !isNum(c)) continue;
    var v = d.volume && isNum(d.volume[i]) ? d.volume[i] : 0;
    out.push({ t:t > 1e12 ? Math.round(t / 1000) : t, o:o, h:h, l:l, c:c, v:v });
  }
  out.sort(function(a, b){ return a.t - b.t; });
  return out;
}

// Joins intraday candles n at a time, buckets counted from 09:15 IST each day.
export function joinIntraday(rows, n){
  if(n <= 1) return rows;
  var out = [], cur = null, curKey = null;
  for(var i = 0; i < rows.length; i++){
    var r = rows[i];
    var local = r.t + IST;
    var day = Math.floor(local / 86400);
    var min = Math.floor((local % 86400) / 60);
    var span = n * baseMinutes(rows);
    var idx = Math.floor((min - OPEN_MIN) / span);
    var key = day + ":" + idx;
    if(key != curKey){
      if(cur) out.push(cur);
      var start = day * 86400 - IST + (OPEN_MIN + idx * span) * 60;
      cur = { t:start, o:r.o, h:r.h, l:r.l, c:r.c, v:r.v };
      curKey = key;
    } else {
      if(r.h > cur.h) cur.h = r.h;
      if(r.l < cur.l) cur.l = r.l;
      cur.c = r.c; cur.v += r.v;
    }
  }
  if(cur) out.push(cur);
  return out;
}

// Base candle length in minutes, read from the data (smallest gap inside one day).
var _baseCache = new WeakMap();
function baseMinutes(rows){
  if(_baseCache.has(rows)) return _baseCache.get(rows);
  var best = 0;
  for(var i = 1; i < rows.length && i < 400; i++){
    var g = rows[i].t - rows[i - 1].t;
    if(g > 0 && g < 6 * 3600 && (!best || g < best)) best = g;
  }
  var m = best ? Math.max(1, Math.round(best / 60)) : 1;
  _baseCache.set(rows, m);
  return m;
}

// Daily -> weekly (Monday to Friday, IST).
export function joinWeekly(rows){
  var out = [], cur = null, curWeek = null;
  for(var i = 0; i < rows.length; i++){
    var r = rows[i];
    var day = Math.floor((r.t + IST) / 86400);
    var week = Math.floor((day + 3) / 7);      // 1970-01-01 was a Thursday
    if(week != curWeek){
      if(cur) out.push(cur);
      cur = { t:r.t, o:r.o, h:r.h, l:r.l, c:r.c, v:r.v };
      curWeek = week;
    } else {
      if(r.h > cur.h) cur.h = r.h;
      if(r.l < cur.l) cur.l = r.l;
      cur.c = r.c; cur.v += r.v;
    }
  }
  if(cur) out.push(cur);
  return out;
}

async function fromDhan(sec, spec, nowSec){
  var fromSec = nowSec - spec.days * 86400;
  var body, path;
  if(spec.base == "D"){
    path = "/charts/historical";
    body = { securityId:String(sec.id), exchangeSegment:sec.seg, instrument:sec.inst, expiryCode:0, oi:false,
             fromDate:istString(fromSec, false), toDate:istString(nowSec + 86400, false) };
  } else {
    path = "/charts/intraday";
    body = { securityId:String(sec.id), exchangeSegment:sec.seg, instrument:sec.inst, interval:spec.base, oi:false,
             fromDate:istString(fromSec, true).slice(0, 10) + " 09:15:00", toDate:istString(nowSec, true) };
  }
  var r = await dhanPost(path, body);
  if(!r || !r.ok) return { ok:false, reason:r && r.networkError ? r.networkError : "dhan_http_" + (r ? r.httpStatus : 0) };
  var rows = parseDhanCandles(r.json);
  if(!rows.length) return { ok:false, reason:"dhan_empty" };
  return { ok:true, rows:rows };
}

// Angel One base interval and how many of its candles make one Pro chart candle.
export function angelPlan(spec){
  if(spec.base == "25") return { base:"5", n:spec.n * 5 };
  return { base:spec.base, n:spec.n };
}

async function fromAngel(sym, spec, sid, d){
  if(!angel.isConfigured(d && d.env)) return { ok:false, reason:"angel_not_configured" };
  var sec = angel.securityFor(sym, angel.INDEX_TOKENS[sym] ? null : sid);
  if(!sec) return { ok:false, reason:"angel_no_token" };
  var plan = angelPlan(spec);
  var r = await angel.getCandles(sec, plan.base, spec.days, d);
  if(!r.ok) return r;
  if(spec.base != "D") r.rows = r.rows.filter(function(x){ var m = Math.floor(((x.t + IST) % 86400) / 60); return m >= OPEN_MIN && m < 930; });
  return r.rows.length ? { ok:true, rows:r.rows, n:plan.n } : { ok:false, reason:"angel_empty" };
}

async function fromYahoo(sym, spec){
  var h = await getHistory(sym, spec.y[1], spec.y[0]);
  if(!h || !h.candles || !h.candles.length) return { ok:false, reason:h && h.reason ? "yahoo_" + h.reason : "yahoo_empty" };
  var rows = h.candles.map(function(c){ return { t:c.time, o:c.open, h:c.high, l:c.low, c:c.close, v:c.volume || 0 }; });
  // Yahoo adds a 15:30 IST closing tick to intraday data; it is not a trading candle.
  if(spec.base != "D") rows = rows.filter(function(r){ var m = Math.floor(((r.t + 19800) % 86400) / 60); return m < 930; });
  return { ok:true, rows:rows };
}

// ---- Index option contracts (Dec 19) -----------------------------------------------------
// Key "NIFTY-25600-CE": underlying, strike, CE / PE, always the nearest weekly expiry. The key
// fits the app's symbol rules (letters, digits, "-"), so lists and alerts can hold it like a stock.
// Option candles come from Dhan only (Angel One / Yahoo have no option candles here).
export var OPTION_RE = /^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)-(\d{3,6})-(CE|PE)$/;
export function parseOptionKey(sym){
  var m = OPTION_RE.exec(String(sym || "").toUpperCase().trim());
  if(!m) return null;
  return { key:m[0], under:m[1], strike:Number(m[2]), type:m[3], seg:m[1] == "SENSEX" ? "BSE_FNO" : "NSE_FNO" };
}

// Nearest expiry on or after today (IST) from Dhan's expiry list ("2026-12-23", ...).
export function nearestExpiry(list, today){
  var t = today || new Date(Date.now() + IST * 1000).toISOString().slice(0, 10);
  var sorted = (list || []).slice().sort();
  for(var i = 0; i < sorted.length; i++) if(String(sorted[i]).slice(0, 10) >= t) return sorted[i];
  return null;
}

// Candles for one Dhan security (an option contract). sec: { id, seg, inst }.
export async function getSecurityCandles(sec, tfIn, meta, opts){
  opts = opts || {};
  var tf = String(tfIn || "5m");
  var spec = TF_SPEC[tf];
  if(!sec || !sec.id || !spec) return { ok:false, reason:"invalid_input", timeframes:TIMEFRAMES };
  var nowSec = Math.floor((opts.now || Date.now()) / 1000);
  var got = await fromDhan(sec, spec, nowSec).catch(function(){ return { ok:false, reason:"dhan_error" }; });
  if(!got.ok) return { ok:false, symbol:meta && meta.symbol, tf:tf, reason:"no_candles", detail:[got.reason] };
  var rows = got.rows;
  if(tf == "1W") rows = joinWeekly(rows);
  else if(spec.base != "D") rows = joinIntraday(rows, spec.n);
  if(rows.length > 2500) rows = rows.slice(rows.length - 2500);
  return Object.assign({
    ok:true, tf:tf, isIndex:false, isOption:true, source:"dhan", fallbackReason:null,
    built:tf == "1W" ? "daily_joined_weekly" : (spec.n > 1 ? "joined_" + spec.n : "native"),
    volumeAvailable:rows.some(function(r){ return r.v > 0; }), fetchedAt:Date.now(),
    candles:rows.map(function(r){ return [r.t, r.o, r.h, r.l, r.c, r.v]; })
  }, meta || {});
}

// Main entry. symbol: NSE ticker or index key. Returns { ok, symbol, tf, candles, source, ... }.
export async function getProCandles(symbolIn, tfIn, opts){
  opts = opts || {};
  var sym = canonicalSymbol(String(symbolIn || ""));
  var tf = String(tfIn || "5m");
  var spec = TF_SPEC[tf];
  if(!sym || !spec) return { ok:false, reason:"invalid_input", timeframes:TIMEFRAMES };
  var nowSec = Math.floor((opts.now || Date.now()) / 1000);

  var idx = indexSecurity(sym);
  var sec = null, sid = null;
  if(idx) sec = { id:idx.id, seg:idx.seg, inst:"INDEX" };
  else {
    sid = await securityIdFor(sym).catch(function(){ return null; });
    if(sid) sec = { id:sid, seg:"NSE_EQ", inst:"EQUITY" };
  }

  var got = null, source = null, notes = [];
  if(sec){
    got = await fromDhan(sec, spec, nowSec).catch(function(){ return { ok:false, reason:"dhan_error" }; });
    if(got.ok) source = "dhan"; else notes.push(got.reason);
  } else notes.push("no_dhan_security_id");
  if(!got || !got.ok){
    var ag = await fromAngel(sym, spec, sid, opts.angelDeps).catch(function(){ return { ok:false, reason:"angel_error" }; });
    if(ag.ok){ got = ag; source = "angelone"; }
    else if(ag.reason != "angel_not_configured") notes.push(ag.reason);
  }
  if(!got || !got.ok){
    got = await fromYahoo(sym, spec).catch(function(){ return { ok:false, reason:"yahoo_error" }; });
    if(got.ok) source = "yahoo"; else notes.push(got.reason);
  }
  if(!got.ok) return { ok:false, symbol:sym, tf:tf, reason:"no_candles", detail:notes };

  var rows = got.rows;
  var n = source == "yahoo" ? spec.y[2] : (source == "angelone" ? got.n : spec.n);
  if(tf == "1W") rows = joinWeekly(rows);
  else if(spec.base != "D") rows = joinIntraday(rows, n);

  // Keep the response small for phones.
  if(rows.length > 2500) rows = rows.slice(rows.length - 2500);
  var hasVol = rows.some(function(r){ return r.v > 0; });
  return {
    ok:true, symbol:sym, tf:tf, isIndex:!!idx, source:source, fallbackReason:source != "dhan" ? (notes.join(",") || null) : null,
    built:tf == "1W" ? "daily_joined_weekly" : (n > 1 ? "joined_" + n : "native"),
    volumeAvailable:hasVol, fetchedAt:Date.now(),
    candles:rows.map(function(r){ return [r.t, r.o, r.h, r.l, r.c, r.v]; })
  };
}
