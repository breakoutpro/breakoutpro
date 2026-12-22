// BreakoutPro - home/swingModel.js
// Pure helpers for "Swing Trading (Large & Mid-Cap)".
// Input rows are the daily mover rows from /api/scanner-data: NIFTY 50
// (cap "large") and the mid-cap list from ?universe=midcap (cap "mid").
// Dec 21 rules (his ask): gainers only, every filter must pass:
//   up    - CHG% above 0 (a stock at 0 or below is never listed)
//   trend - close above 20 EMA, and 20 EMA above 50 EMA
//   rsi   - RSI 14 inside the 50 to 70 zone
//   move  - an up move of 1x ATR 14 or more from the prior close, OR
//           volume 1.5x or more of the prior 15-session average
// Rows that pass are sorted by CHG%, highest first, and capped at the top 10.
// Free plan sees ranks 1-2; Pro (and the admin) see all 10.
// Weekend / after hours the feed rows are the last session's, so the same
// rules run on that session. Missing values -> filter not met.
// Filter results only: data, not advice.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }

export var RSI_LOW = 50;
export var RSI_HIGH = 70;
export var ATR_MULT = 1;
export var VOL_MULT = 1.5;
export var TOP_N = 10;
export var FREE_N = 2;

export function swingChecks(r){
  var up = isNum(r.chgPct) && r.chgPct > 0;
  var trend = isNum(r.ema20) && isNum(r.ema50) && isNum(r.ltp) && r.ltp > r.ema20 && r.ema20 > r.ema50;
  var rsiOk = isNum(r.rsi14) && r.rsi14 >= RSI_LOW && r.rsi14 <= RSI_HIGH;
  var atrOk = isNum(r.atrMove) && r.atrMove >= ATR_MULT;
  var volOk = isNum(r.volRatio) && r.volRatio >= VOL_MULT;
  var move = atrOk || volOk;
  return { up:up, trend:trend, rsi:rsiOk, atr:atrOk, vol:volOk, move:move, pass:up && trend && rsiOk && move };
}

// Short data tags for one row.
export function swingTags(r){
  var k = swingChecks(r);
  var out = [];
  if(r.fallback) out.push({ k:"gainer", t:"Top Gainer" });
  if(k.trend) out.push({ k:"trend", t:"Close > 20 EMA > 50 EMA" });
  if(k.rsi) out.push({ k:"rsi", t:"RSI " + Math.round(r.rsi14) + " (50-70 zone)" });
  if(k.atr) out.push({ k:"atr", t:r.atrMove.toFixed(1) + "x ATR move" });
  if(k.vol) out.push({ k:"vol", t:r.volRatio.toFixed(1) + "x volume" });
  return out;
}

export function rsiZone(v){
  if(!isNum(v)) return "--";
  if(v < 30) return "Below 30";
  if(v < 50) return "30-50";
  if(v <= 70) return "50-70";
  return "Above 70";
}

// Large + mid rows that pass every filter, sorted by CHG% (highest first),
// capped at limit (default TOP_N). Each row gets its 1-based rank.
export function swingTop(large, mid, limit){
  var seen = {};
  var out = [];
  (large || []).concat(mid || []).forEach(function(r){
    if(!r || !r.sym || seen[r.sym]) return;
    seen[r.sym] = true;
    var k = swingChecks(r);
    if(!k.pass) return;
    out.push(Object.assign({}, r, { cap:r.cap || "large", checks:k }));
  });
  out.sort(function(a, b){
    if(b.chgPct != a.chgPct) return b.chgPct - a.chgPct;
    return a.sym < b.sym ? -1 : (a.sym > b.sym ? 1 : 0);
  });
  var n = isNum(limit) ? limit : TOP_N;
  return out.slice(0, n).map(function(r, i){ return Object.assign(r, { rank:i + 1 }); });
}

// Split the top list by plan: the open rows and how many ranks are locked.
// Free plan: the first FREE_N rows; Pro (or the admin): every row.
export function swingView(top, isPro){
  var list = top || [];
  if(isPro || list.length <= FREE_N) return { open:list, locked:0, total:list.length };
  return { open:list.slice(0, FREE_N), locked:list.length - FREE_N, total:list.length };
}

// Newest session date (YYYY-MM-DD) among the rows, as "21 Dec 2026", or null.
var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function swingSession(large, mid){
  var best = null;
  (large || []).concat(mid || []).forEach(function(r){
    if(r && typeof r.date == "string" && r.date.length >= 10 && (!best || r.date > best)) best = r.date;
  });
  if(!best) return null;
  var m = parseInt(best.slice(5, 7), 10), d = parseInt(best.slice(8, 10), 10);
  if(!(m >= 1 && m <= 12) || !(d >= 1)) return null;
  return d + " " + MON[m-1] + " " + best.slice(0, 4);
}

// Dec 22 (his ask, launch): the Home box is never left empty on a red or
// choppy day. Two tiers:
//   Tier 1 - large / mid caps with CHG% above 0, close above 20 EMA above
//            50 EMA and RSI 14 in the 50-70 zone (his launch rule; the ATR /
//            volume move is shown as a tag, not required here).
//   Tier 2 - when Tier 1 has fewer than FALLBACK_MIN stocks, the rest of the
//            top 10 is filled with the session's highest % gainers (CHG%
//            above 0, highest first), each with fallback:true and the tag
//            "Top Gainer". Tier 1 rows always come first.
// swingTop() above stays the strict rule for the swing phone alerts.
export var FALLBACK_MIN = 3;

export function pickChecks(r){
  var k = swingChecks(r);
  return { up:k.up, trend:k.trend, rsi:k.rsi, pass:k.up && k.trend && k.rsi };
}

export function swingPicks(large, mid, limit){
  var n = isNum(limit) ? limit : TOP_N;
  var seen = {};
  var all = [];
  (large || []).concat(mid || []).forEach(function(r){
    if(!r || !r.sym || seen[r.sym]) return;
    seen[r.sym] = true;
    all.push(Object.assign({}, r, { cap:r.cap || "large", checks:swingChecks(r) }));
  });
  function byChg(a, b){
    if(b.chgPct != a.chgPct) return b.chgPct - a.chgPct;
    return a.sym < b.sym ? -1 : (a.sym > b.sym ? 1 : 0);
  }
  var tier1 = all.filter(function(r){ return pickChecks(r).pass; }).sort(byChg).slice(0, n);
  var out = tier1.map(function(r){ return Object.assign(r, { fallback:false }); });
  if(out.length < FALLBACK_MIN){
    var used = {};
    out.forEach(function(r){ used[r.sym] = true; });
    var gainers = all.filter(function(r){ return !used[r.sym] && isNum(r.chgPct) && r.chgPct > 0; }).sort(byChg);
    gainers.slice(0, n - out.length).forEach(function(r){ out.push(Object.assign(r, { fallback:true })); });
  }
  return out.map(function(r, i){ return Object.assign(r, { rank:i + 1 }); });
}

// Only when no large or mid cap stock is up at all in the session.
export var EMPTY_TEXT = "No large or mid cap stock is up in this session yet.";
