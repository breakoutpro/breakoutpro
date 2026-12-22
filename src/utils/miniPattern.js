// BreakoutPro - src/utils/miniPattern.js
// Mini candlestick preview for the Live Scanner (Dec 22, his ask): the last 5 real daily candles of a
// stock and one tag for the LATEST daily candle (today's candle so far while the market is open).
//   Breakout Candle  - closed above the prior 15-session high with a big body near the high
//   Breakdown Candle - closed below the prior 15-session low with a big body near the low
//   otherwise the pattern src/utils/candlePatterns.js finds on that candle (Hammer, Doji, ...)
// Labels use data words (Breakout Pro is not SEBI registered): "Engulfing (Up)" in place of
// "Bullish Engulfing". No pattern on the latest candle -> no tag. Nothing is invented.
// A candle here is { o, h, l, c } (the scanner's { open, high, low, close } is converted first).
// Rules: no backtick, no triple-equals, ASCII only.

import { detectCandlePatterns } from "./candlePatterns.js";

var LOOKBACK = 15;

var LABEL = {
  "Bullish Engulfing":"Engulfing (Up)", "Bearish Engulfing":"Engulfing (Down)",
  "Bullish Harami":"Harami (Up)", "Bearish Harami":"Harami (Down)"
};

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

export function patternLabel(name){ return LABEL[name] || name; }

// { open, high, low, close } rows -> { o, h, l, c } rows, dropping rows without a real high / low / close.
export function toOhlc(rows){
  return (rows || []).filter(function(r){ return r && isNum(r.high) && isNum(r.low) && isNum(r.close) && r.high >= r.low; })
    .map(function(r){ return { o:isNum(r.open) ? r.open : r.close, h:r.high, l:r.low, c:r.close }; });
}

// Last n candles as compact [o, h, l, c] arrays for the scanner payload.
export function miniCandles(cs, n){
  return (cs || []).slice(-(n || 5)).map(function(c){ return [r2(c.o), r2(c.h), r2(c.l), r2(c.c)]; });
}

// Wide-range candle that closed outside the prior LOOKBACK-session high / low.
export function rangeBreakCandle(cs){
  if(!cs || cs.length < LOOKBACK + 1) return null;
  var c = cs[cs.length - 1], prior = cs.slice(-LOOKBACK - 1, -1);
  var hi = Math.max.apply(null, prior.map(function(x){ return x.h; }));
  var lo = Math.min.apply(null, prior.map(function(x){ return x.l; }));
  var range = c.h - c.l;
  if(!(range > 0)) return null;
  var bigBody = Math.abs(c.c - c.o) >= 0.5 * range;
  if(c.c > hi && c.c > c.o && bigBody && (c.h - c.c) <= 0.3 * range) return { name:"Breakout Candle", label:"Breakout Candle", tone:"up" };
  if(c.c < lo && c.c < c.o && bigBody && (c.c - c.l) <= 0.3 * range) return { name:"Breakdown Candle", label:"Breakdown Candle", tone:"down" };
  return null;
}

// The one tag for the latest candle, or null.
export function latestCandleTag(cs){
  if(!cs || cs.length < 3) return null;
  var br = rangeBreakCandle(cs);
  if(br) return br;
  var recent = cs.slice(-30);
  var last = recent.length - 1;
  var hits = detectCandlePatterns(recent);
  for(var i = hits.length - 1; i >= 0; i--){
    if(hits[i].index == last){
      var p = hits[i];
      return { name:p.name, label:patternLabel(p.name), tone:p.dir == "bull" ? "up" : (p.dir == "bear" ? "down" : "flat") };
    }
  }
  return null;
}
