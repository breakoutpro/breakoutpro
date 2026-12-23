// BreakoutPro - src/utils/rangeIntel.js
// Range Intelligence maths (Dec 22, his ask): the last 3 months (90 calendar days) of REAL daily
// candles for one stock give
//   - the 3-month high, low and total range %, and where the price sits inside that box
//   - a status: "Tight Range-Bound", "Range-Bound", "Near Breakout" or "Trending"
//   - how many times the price was turned back near a resistance level and bounced near a
//     support level (separate touches, so two candles in a row at the same level count once)
// Pure functions, no fetching, no randomness. Shared by the server (api/_lib/stockProfile.js)
// and the tests. A candle is { t (ms), o, h, l, c, v }, oldest first.
// Too few candles -> { ok:false } and the screen shows "Data unavailable". Nothing is invented.
// Data words only: these describe past prices, they are not a call to buy or sell.
// Rules: no backtick, no triple-equals, ASCII only.

import { cleanCandles, extremes, atr, swingPivots, clusterZones } from "./stockZones.js";

var DAY_MS = 86400000;
export var RANGE_DAYS = 90;
export var MIN_SESSIONS = 30;
// Status thresholds, shown in the screen's help line so the rule is visible to the user.
export var NEAR_EDGE_PCT = 3;      // within 3% of the 3-month high or low = Near Breakout
export var TIGHT_RANGE_PCT = 15;   // whole 3-month range at most 15% = Tight
export var TREND_MOVE_PCT = 12;    // moved at least 12% over 3 months ...
export var TREND_SHARE = 0.6;      // ... and that move is at least 60% of the whole range = Trending

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }
function r1(v){ return Math.round(v * 10) / 10; }

export var STATUS_LABEL = {
  tight: "Tight Range-Bound",
  range: "Range-Bound",
  near_breakout: "Near Breakout",
  trending: "Trending"
};

// The last RANGE_DAYS calendar days of candles, counted back from the newest candle.
export function lastDays(candles, days){
  var cs = cleanCandles(candles).filter(function(c){ return isNum(c.t); });
  if(!cs.length) return [];
  var cut = cs[cs.length - 1].t - (days || RANGE_DAYS) * DAY_MS;
  return cs.filter(function(c){ return c.t >= cut; });
}

// Status of the price inside its 3-month box. Order matters: a steady climb that is now at the top
// is "Trending", not "Near Breakout"; a flat box with the price at its edge is "Near Breakout".
export function rangeStatus(m){
  if(!m || !isNum(m.rangePct)) return null;
  var mv = Math.abs(m.chg3m);
  if(isNum(m.chg3m) && mv >= TREND_MOVE_PCT && mv >= TREND_SHARE * m.rangePct) return { key:"trending", dir:m.chg3m >= 0 ? "up" : "down" };
  if(isNum(m.distHighPct) && m.distHighPct <= NEAR_EDGE_PCT) return { key:"near_breakout", edge:"high" };
  if(isNum(m.distLowPct) && m.distLowPct <= NEAR_EDGE_PCT) return { key:"near_breakout", edge:"low" };
  if(m.rangePct <= TIGHT_RANGE_PCT) return { key:"tight" };
  return { key:"range" };
}

// Separate touches of a resistance band: the candle's high reached the band and the candle closed
// below it. After a touch, the next one counts only once a candle has closed clearly away from the
// band (more than tol below it), so a price that sits at the level for days is one touch, not ten.
// Returns { count, lastAt }.
export function countRejections(candles, lo, hi, tol){
  var n = 0, lastAt = null, armed = true;
  candles.forEach(function(c){
    var hit = c.h >= lo && c.h <= hi + tol && c.c < lo;
    if(hit){ if(armed){ n++; armed = false; } lastAt = c.t; }
    else if(c.c < lo - tol) armed = true;
  });
  return { count:n, lastAt:lastAt };
}

// Separate touches of a support band: the candle's low reached the band and the candle closed above
// it; re-armed once a candle closes more than tol above the band.
export function countBounces(candles, lo, hi, tol){
  var n = 0, lastAt = null, armed = true;
  candles.forEach(function(c){
    var hit = c.l <= hi && c.l >= lo - tol && c.c > hi;
    if(hit){ if(armed){ n++; armed = false; } lastAt = c.t; }
    else if(c.c > hi + tol) armed = true;
  });
  return { count:n, lastAt:lastAt };
}

function levelsFrom(points, candles, tol, kind, ltp){
  var zones = clusterZones(points, tol);
  var out = [];
  zones.forEach(function(z){
    var lo = z.low - tol * 0.5, hi = z.high + tol * 0.5;
    var level = (z.low + z.high) / 2;
    var got = kind == "resistance" ? countRejections(candles, lo, hi, tol) : countBounces(candles, lo, hi, tol);
    if(got.count < 2) return;
    // A resistance must be at or above the price, a support at or below it.
    if(kind == "resistance" && level < ltp * 0.99) return;
    if(kind == "support" && level > ltp * 1.01) return;
    out.push({ level:r2(level), low:r2(lo), high:r2(hi), count:got.count, lastAt:got.lastAt, distPct:r2(((level - ltp) / ltp) * 100) });
  });
  out.sort(function(a, b){ return (b.count - a.count) || (Math.abs(a.distPct) - Math.abs(b.distPct)); });
  return out.slice(0, 2);
}

// Main entry. candles: 1 year (or more) of daily candles; ltp: latest price (optional, else last close).
export function analyzeRange(candles, ltp){
  var win = lastDays(candles, RANGE_DAYS);
  if(win.length < MIN_SESSIONS) return { ok:false, reason:"insufficient_history", sessions:win.length };
  var last = win[win.length - 1];
  var px = isNum(ltp) && ltp > 0 ? ltp : last.c;
  var ex = extremes(win);
  if(!ex || !(ex.high > ex.low)) return { ok:false, reason:"flat", sessions:win.length };
  var high = Math.max(ex.high, px), low = Math.min(ex.low, px);
  var first = win[0];
  var m = {
    high:r2(high), highAt:ex.high >= px ? ex.highAt : last.t,
    low:r2(low), lowAt:ex.low <= px ? ex.lowAt : last.t,
    ltp:r2(px),
    rangePct:r1(((high - low) / low) * 100),
    posPct:Math.round(((px - low) / (high - low)) * 100),
    distHighPct:r2(Math.max(0, ((high - px) / px) * 100)),
    distLowPct:r2(Math.max(0, ((px - low) / px) * 100)),
    chg3m:first.c ? r1(((px - first.c) / first.c) * 100) : null,
    from:first.t, to:last.t, sessions:win.length
  };
  m.status = rangeStatus(m);
  m.statusLabel = m.status ? STATUS_LABEL[m.status.key] : null;

  var a = atr(win, 14) || px * 0.01;
  var tol = Math.max(px * 0.006, a * 0.5);
  var piv = swingPivots(win, 2);
  m.resistance = levelsFrom(piv.highs, win, tol, "resistance", px);
  m.support = levelsFrom(piv.lows, win, tol, "support", px);
  m.tolerance = r2(tol);
  m.ok = true;
  return m;
}

// Dec 23 audit (his ask): one price per screen. The server's range3m is built on the last daily
// close; the Range Intelligence header shows the live LTP. This re-bases the 3-month box on the
// same price the header shows (price marker, % of range, distance to high / low, 3M change,
// level distances and the status), so the header and the range bar can never show two prices.
// m: a range3m object (ok:true). px: the header price. Returns a new object; m is not changed.
export function withPrice(m, px){
  if(!m || !m.ok || !isNum(px) || px <= 0) return m;
  if(isNum(m.ltp) && Math.abs(m.ltp - px) < 0.005) return m;
  var high = Math.max(m.high, px), low = Math.min(m.low, px);
  if(!(high > low)) return m;
  var first = isNum(m.chg3m) && isNum(m.ltp) && m.chg3m > -100 ? m.ltp / (1 + m.chg3m / 100) : null;
  var out = Object.assign({}, m, {
    high:r2(high), low:r2(low), ltp:r2(px),
    rangePct:r1(((high - low) / low) * 100),
    posPct:Math.round(((px - low) / (high - low)) * 100),
    distHighPct:r2(Math.max(0, ((high - px) / px) * 100)),
    distLowPct:r2(Math.max(0, ((px - low) / px) * 100)),
    chg3m:first ? r1(((px - first) / first) * 100) : m.chg3m
  });
  if(px > m.high) out.highOn = "Today";
  if(px < m.low) out.lowOn = "Today";
  function rebase(list){ return (list || []).map(function(x){ return Object.assign({}, x, { distPct:r2(((x.level - px) / px) * 100) }); }); }
  out.resistance = rebase(m.resistance);
  out.support = rebase(m.support);
  out.status = rangeStatus(out);
  out.statusLabel = out.status ? STATUS_LABEL[out.status.key] : m.statusLabel;
  return out;
}
