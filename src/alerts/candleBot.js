// BreakoutPro - src/alerts/candleBot.js
// Pure logic for the AI Candlestick and Voice Alert Bot. Works ONLY on real, completed candles
// returned by /api/market?action=candles (Yahoo, delayed). No fetching, no timers, no invented bars.
//   - toBars:      API candles {time(sec), open, high, low, close, volume} -> {t(ms), o, h, l, c, v}
//   - aggregate:   1-minute bars -> N-minute bars aligned to the 09:15 IST session open; only
//                  buckets that are complete are returned
//   - detectSignals: candlestick patterns (shared definitions in alertCandles.js) plus
//                  breakout / breakdown / breakout-ready on the LAST completed bar
// Rules: no backtick, no triple-equals, ASCII only.

import { detectPatterns } from "./alertCandles.js";

export var BOT_TIMEFRAMES = [1, 3, 5, 10, 15];
var IST_MS = 19800000;
var OPEN_MIN = 555;   // 09:15 IST
var CLOSE_MIN = 930;  // 15:30 IST
var LOOKBACK = 20;

export var SIGNAL_LABELS = {
  doji:"Doji", hammer:"Hammer", shooting_star:"Shooting Star",
  bullish_engulfing:"Bullish Engulfing", bearish_engulfing:"Bearish Engulfing",
  bullish_harami:"Bullish Harami", bearish_harami:"Bearish Harami",
  morning_star:"Morning Star", evening_star:"Evening Star",
  breakout:"Above Resistance Level", breakdown:"Below Support Level", breakout_ready:"Near Resistance Level", breakdown_ready:"Near Support Level"
};

function isNum(v){ return typeof v == "number" && isFinite(v); }

export function toBars(list){
  var out = [];
  (list || []).forEach(function(c){
    if(!c) return;
    var t = isNum(c.time) ? c.time * 1000 : (isNum(c.t) ? c.t : null);
    var o = isNum(c.open) ? c.open : c.o, h = isNum(c.high) ? c.high : c.h, l = isNum(c.low) ? c.low : c.l, cl = isNum(c.close) ? c.close : c.c;
    var v = isNum(c.volume) ? c.volume : (isNum(c.v) ? c.v : 0);
    if(t == null || !isNum(o) || !isNum(h) || !isNum(l) || !isNum(cl) || h < l) return;
    out.push({ t:t, o:o, h:h, l:l, c:cl, v:v });
  });
  out.sort(function(a, b){ return a.t - b.t; });
  return out;
}

function istDayStart(t){
  var d = new Date(t + IST_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - IST_MS;
}

// 1-minute bars -> N-minute bars. A bucket is complete when the 1-minute bars reach its end, or
// when that day's session is over (last bucket of the day may be shorter, as on exchange charts).
export function aggregate(bars1m, minutes, now){
  if(!Array.isArray(bars1m) || !bars1m.length) return [];
  if(minutes <= 1) return bars1m.slice();
  var size = minutes * 60000;
  var lastEnd = bars1m[bars1m.length - 1].t + 60000;
  var clock = isNum(now) ? now : lastEnd;
  var map = {}, order = [];
  bars1m.forEach(function(b){
    var day = istDayStart(b.t);
    var open = day + OPEN_MIN * 60000;
    if(b.t < open) return;
    var start = open + Math.floor((b.t - open) / size) * size;
    var k = String(start);
    var x = map[k];
    if(!x){ x = map[k] = { t:start, o:b.o, h:b.h, l:b.l, c:b.c, v:b.v, n:1, day:day }; order.push(k); }
    else { x.h = Math.max(x.h, b.h); x.l = Math.min(x.l, b.l); x.c = b.c; x.v += b.v; x.n++; }
  });
  var out = [];
  order.forEach(function(k){
    var x = map[k];
    var end = x.t + size;
    var close = x.day + CLOSE_MIN * 60000;
    var dayOver = Math.max(lastEnd, clock) >= close;
    var complete = end <= lastEnd || (end > close && dayOver) || istDayStart(lastEnd - 1) > x.day;
    if(complete) out.push({ t:x.t, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v });
  });
  return out;
}

// Signals on the LAST bar of a completed series. Each: { id, label, direction:"up"|"down"|"neutral", t }.
export function detectSignals(bars){
  if(!Array.isArray(bars) || bars.length < 14) return { ok:false, code:"insufficient_history", signals:[] };
  var last = bars[bars.length - 1];
  var out = [];
  var p = detectPatterns(bars);
  if(p.ok) p.found.forEach(function(f){ out.push({ id:f.id, label:SIGNAL_LABELS[f.id] || f.id, direction:f.direction, t:last.t }); });

  var prior = bars.slice(Math.max(0, bars.length - 1 - LOOKBACK), bars.length - 1);
  if(prior.length >= 10){
    var hi = -Infinity, lo = Infinity, rs = 0;
    prior.forEach(function(b){ if(b.h > hi) hi = b.h; if(b.l < lo) lo = b.l; rs += b.h - b.l; });
    var avgRange = rs / prior.length;
    var recent = bars.slice(-5), rr = 0;
    recent.forEach(function(b){ rr += b.h - b.l; });
    var squeeze = avgRange > 0 && (rr / recent.length) <= 0.7 * avgRange;
    if(last.c > hi) out.push({ id:"breakout", label:SIGNAL_LABELS.breakout, direction:"up", t:last.t, level:hi });
    else if(last.c < lo) out.push({ id:"breakdown", label:SIGNAL_LABELS.breakdown, direction:"down", t:last.t, level:lo });
    else if(squeeze && hi > 0 && (hi - last.c) / hi <= 0.0015) out.push({ id:"breakout_ready", label:SIGNAL_LABELS.breakout_ready, direction:"up", t:last.t, level:hi });
    else if(squeeze && lo > 0 && (last.c - lo) / lo <= 0.0015) out.push({ id:"breakdown_ready", label:SIGNAL_LABELS.breakdown_ready, direction:"down", t:last.t, level:lo });
  }
  return { ok:true, signals:out, barTime:last.t };
}

export function tfWord(min){ return min + "-minute"; }

// "NIFTY 5-minute Doji formed", "RELIANCE 15-minute Breakout Ready"
export function signalText(sym, min, sig){
  // Option contract keys read as words: "NIFTY-25600-CE" -> "NIFTY 25600 CE".
  var name = sym == "BANKNIFTY" ? "BANK NIFTY" : (/^[A-Z]+-\d+-(CE|PE)$/.test(sym) ? sym.replace(/-/g, " ") : sym);
  // Data wording only (Dec 18): a filter result plus "check the chart", never a call.
  var lvl = sig.id == "breakout" || sig.id == "breakdown" || sig.id == "breakout_ready" || sig.id == "breakdown_ready";
  return name + " " + tfWord(min) + " " + sig.label + (lvl ? "" : " formed") + ". Filter result, check the chart.";
}

export function eventKey(sym, min, sig){ return sym + "|" + min + "|" + sig.id + "|" + sig.t; }

// A completed bar is "fresh" while its close is less than one more bar length old (plus the
// provider delay). Older bars are history and never alert.
export function isFresh(barT, min, now, slackMs){
  var end = barT + min * 60000;
  return now - end <= min * 60000 + (slackMs == null ? 180000 : slackMs);
}
