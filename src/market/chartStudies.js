// BreakoutPro - src/market/chartStudies.js
// Pure indicator maths for the Pro chart (no React, no fetching). Candles are { t, o, h, l, c, v }
// with t in epoch seconds (UTC). Every value is computed from the real candles on screen; a point
// is left out (never filled in) until there are enough candles to compute it.
// Each line returns [{ t, v }]; Supertrend points also carry dir (1 price above the line, -1 below).
// Rules: no backtick, no triple-equals, ASCII only.

import { emaSeries, vwapSeries, rsiSeries } from "./proChartModel.js";

var IST = 19800;
function dayOf(t){ return Math.floor((t + IST) / 86400); }

// The studies the chart offers. pane:true draws under the price in its own pane.
// intraday:true only makes sense on intraday candles; vol:true needs volume (an index has none).
export var STUDIES = [
  { key:"vol",   label:"Volume",           color:"#64748B", group:"Price" },
  { key:"ema20", label:"EMA 20",           color:"#F59E0B", group:"Moving averages" },
  { key:"ema50", label:"EMA 50",           color:"#A855F7", group:"Moving averages" },
  { key:"ema200",label:"EMA 200",          color:"#EC4899", group:"Moving averages" },
  { key:"vwap",  label:"VWAP",             color:"#06B6D4", group:"Price", intraday:true, vol:true },
  { key:"bb",    label:"Bollinger 20, 2",  color:"#94A3B8", group:"Volatility" },
  { key:"st",    label:"Supertrend 10, 3", color:"#3B82F6", group:"Trend" },
  { key:"cpr",   label:"CPR (daily)",      color:"#F59E0B", group:"Levels", intraday:true },
  { key:"rsi",   label:"RSI 14",           color:"#3B82F6", group:"Oscillators", pane:true },
  { key:"macd",  label:"MACD 12, 26, 9",   color:"#3B82F6", group:"Oscillators", pane:true }
];

export function studyOf(key){
  for(var i = 0; i < STUDIES.length; i++) if(STUDIES[i].key == key) return STUDIES[i];
  return null;
}

// Simple moving average of closes.
export function smaSeries(candles, n){
  var out = [];
  if(!candles || candles.length < n || n < 1) return out;
  var s = 0;
  for(var i = 0; i < candles.length; i++){
    s += candles[i].c;
    if(i >= n) s -= candles[i - n].c;
    if(i >= n - 1) out.push({ t:candles[i].t, v:s / n });
  }
  return out;
}

// Bollinger Bands: n-period SMA of closes with k population standard deviations either side.
export function bollingerSeries(candles, n, k){
  n = n || 20; k = k || 2;
  var mid = [], up = [], lo = [];
  if(!candles || candles.length < n) return { mid:mid, upper:up, lower:lo };
  for(var i = n - 1; i < candles.length; i++){
    var s = 0, j;
    for(j = i - n + 1; j <= i; j++) s += candles[j].c;
    var m = s / n, q = 0;
    for(j = i - n + 1; j <= i; j++) q += (candles[j].c - m) * (candles[j].c - m);
    var sd = Math.sqrt(q / n), t = candles[i].t;
    mid.push({ t:t, v:m }); up.push({ t:t, v:m + k * sd }); lo.push({ t:t, v:m - k * sd });
  }
  return { mid:mid, upper:up, lower:lo };
}

// EMA over [{ t, v }] points, seeded with the simple average of the first n values.
function emaOfPoints(pts, n){
  var out = [];
  if(!pts || pts.length < n) return out;
  var k = 2 / (n + 1), e = 0;
  for(var i = 0; i < n; i++) e += pts[i].v;
  e = e / n;
  out.push({ t:pts[n - 1].t, v:e });
  for(var j = n; j < pts.length; j++){ e = pts[j].v * k + e * (1 - k); out.push({ t:pts[j].t, v:e }); }
  return out;
}

// MACD: EMA(fast) - EMA(slow) of closes, signal = EMA(signal) of MACD, hist = MACD - signal.
export function macdSeries(candles, fast, slow, sig){
  fast = fast || 12; slow = slow || 26; sig = sig || 9;
  var out = { macd:[], signal:[], hist:[] };
  if(!candles || candles.length < slow + sig - 1) return out;
  var ef = emaSeries(candles, fast), es = emaSeries(candles, slow);
  var fBy = {};
  ef.forEach(function(p){ fBy[p.t] = p.v; });
  es.forEach(function(p){ if(fBy[p.t] != null) out.macd.push({ t:p.t, v:fBy[p.t] - p.v }); });
  out.signal = emaOfPoints(out.macd, sig);
  var sBy = {};
  out.signal.forEach(function(p){ sBy[p.t] = p.v; });
  out.macd.forEach(function(p){ if(sBy[p.t] != null) out.hist.push({ t:p.t, v:p.v - sBy[p.t] }); });
  return out;
}

// Wilder average true range.
export function atrSeries(candles, n){
  n = n || 14;
  var out = [];
  if(!candles || candles.length < n + 1) return out;
  function tr(i){ var c = candles[i], pc = candles[i - 1].c; return Math.max(c.h - c.l, Math.abs(c.h - pc), Math.abs(c.l - pc)); }
  var a = 0;
  for(var i = 1; i <= n; i++) a += tr(i);
  a = a / n;
  out.push({ t:candles[n].t, v:a });
  for(var j = n + 1; j < candles.length; j++){ a = (a * (n - 1) + tr(j)) / n; out.push({ t:candles[j].t, v:a }); }
  return out;
}

// Supertrend (ATR period n, multiplier m), the usual final-band method.
// dir 1: close is above the line (line is the lower band); dir -1: close is below it.
export function supertrendSeries(candles, n, m){
  n = n || 10; m = m || 3;
  var out = [];
  var atr = atrSeries(candles, n);
  if(!atr.length) return out;
  var start = candles.length - atr.length;
  var fu = null, fl = null, dir = 1;
  for(var k = 0; k < atr.length; k++){
    var i = start + k, c = candles[i], hl2 = (c.h + c.l) / 2;
    var bu = hl2 + m * atr[k].v, bl = hl2 - m * atr[k].v;
    var pc = i > 0 ? candles[i - 1].c : c.c;
    var nu = (fu == null || bu < fu || pc > fu) ? bu : fu;
    var nl = (fl == null || bl > fl || pc < fl) ? bl : fl;
    if(fu != null){
      if(dir == 1 && c.c < nl) dir = -1;
      else if(dir == -1 && c.c > nu) dir = 1;
    } else dir = c.c >= hl2 ? 1 : -1;
    fu = nu; fl = nl;
    out.push({ t:c.t, v:dir == 1 ? fl : fu, dir:dir });
  }
  return out;
}

// Daily CPR on intraday candles: each day's pivot / top / bottom central levels come from the
// previous trading day's high, low and close. The first day on screen has no previous day, so no CPR.
// Each line is [{ t, v }] with { t, gap:true } at the first candle of a day (a break in the line).
export function cprSeries(candles){
  var out = { pivot:[], tc:[], bc:[] };
  if(!candles || candles.length < 2) return out;
  var days = [], cur = null;
  candles.forEach(function(c){
    var d = dayOf(c.t);
    if(!cur || cur.d != d){ cur = { d:d, h:c.h, l:c.l, c:c.c, rows:[] }; days.push(cur); }
    if(c.h > cur.h) cur.h = c.h;
    if(c.l < cur.l) cur.l = c.l;
    cur.c = c.c;
    cur.rows.push(c);
  });
  for(var i = 1; i < days.length; i++){
    var p = days[i - 1];
    var pv = (p.h + p.l + p.c) / 3, bc = (p.h + p.l) / 2, tc = 2 * pv - bc;
    var top = Math.max(tc, bc), bot = Math.min(tc, bc);
    days[i].rows.forEach(function(r, j){
      if(j == 0 && out.pivot.length){ out.pivot.push({ t:r.t, gap:true }); out.tc.push({ t:r.t, gap:true }); out.bc.push({ t:r.t, gap:true }); return; }
      out.pivot.push({ t:r.t, v:pv }); out.tc.push({ t:r.t, v:top }); out.bc.push({ t:r.t, v:bot });
    });
  }
  return out;
}

// Heikin Ashi candles from real candles (a different way of drawing the same prices).
export function heikinAshi(candles){
  var out = [];
  (candles || []).forEach(function(c, i){
    var hc = (c.o + c.h + c.l + c.c) / 4;
    var ho = i == 0 ? (c.o + c.c) / 2 : (out[i - 1].o + out[i - 1].c) / 2;
    out.push({ t:c.t, o:ho, h:Math.max(c.h, ho, hc), l:Math.min(c.l, ho, hc), c:hc, v:c.v });
  });
  return out;
}

export { emaSeries, vwapSeries, rsiSeries };
