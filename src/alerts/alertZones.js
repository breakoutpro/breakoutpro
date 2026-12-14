// BreakoutPro - src/alerts/alertZones.js
// Support / resistance zones from REAL completed candles, used to say WHERE a pattern formed:
// "TCS 5m Doji near support zone 3842.50". Pure: no network, no storage, no invented levels.
// Zones come from two sources only:
//   swing   - a swing low / high (lower low / higher high than the 2 bars each side)
//   prev_day - the previous session's high / low, taken from the same bars
// A candle is "near" a zone when its low (support) or high (resistance) is within a tolerance of
// the level: max(0.25% of price, 0.6 x average range of the last 14 bars), capped at 1% of price.
// Shared by the server runner and tests. Rules: no backtick, no triple-equals, ASCII only.

var IST_MS = 19800000;
var LOOKBACK = 150;
var SIDE = 2;

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(n){ return Math.round(n * 100) / 100; }

// Accepts prepared bars {open,high,low,close,startMs|t} or bot bars {o,h,l,c,t}.
function norm(b){
  if(!b) return null;
  var o = isNum(b.open) ? b.open : b.o, h = isNum(b.high) ? b.high : b.h, l = isNum(b.low) ? b.low : b.l, c = isNum(b.close) ? b.close : b.c;
  var t = isNum(b.startMs) ? b.startMs : (isNum(b.t) && b.t > 100000000000 ? b.t : (isNum(b.time) ? b.time * 1000 : (isNum(b.t) ? b.t * 1000 : null)));
  if(!isNum(o) || !isNum(h) || !isNum(l) || !isNum(c) || h < l) return null;
  var day = isNum(b.day) ? b.day : (t != null ? Math.floor((t + IST_MS) / 86400000) : null);
  return { o:o, h:h, l:l, c:c, t:t, day:day };
}

export function avgRange(bars, n){
  var k = Math.min(n || 14, bars.length), s = 0;
  if(!k) return 0;
  for(var i = bars.length - k; i < bars.length; i++) s += bars[i].h - bars[i].l;
  return s / k;
}

export function tolerance(bars, price){
  if(!isNum(price) || price <= 0) return 0;
  var t = Math.max(price * 0.0025, 0.6 * avgRange(bars, 14));
  return Math.min(t, price * 0.01);
}

// Returns { supports:[{level, touches, source}], resistances:[...] } from bars BEFORE the last one.
export function findZones(rawBars, intraday){
  var bars = [];
  (rawBars || []).forEach(function(b){ var x = norm(b); if(x) bars.push(x); });
  if(bars.length < 2 * SIDE + 3) return { supports:[], resistances:[], bars:bars };
  var last = bars[bars.length - 1];
  var hist = bars.slice(Math.max(0, bars.length - 1 - LOOKBACK), bars.length - 1);
  var lows = [], highs = [];
  for(var i = SIDE; i < hist.length - SIDE; i++){
    var b = hist[i], isLow = true, isHigh = true;
    for(var j = i - SIDE; j <= i + SIDE; j++){
      if(j == i) continue;
      // strict on the left, so a flat run of equal bars counts once, not as many swings
      if(j < i ? hist[j].l <= b.l : hist[j].l < b.l) isLow = false;
      if(j < i ? hist[j].h >= b.h : hist[j].h > b.h) isHigh = false;
    }
    if(isLow) lows.push({ level:b.l, touches:1, source:"swing" });
    if(isHigh) highs.push({ level:b.h, touches:1, source:"swing" });
  }
  if(intraday != false && last.day != null){
    var prevDay = null;
    for(var k = bars.length - 1; k >= 0; k--){ if(bars[k].day != null && bars[k].day < last.day){ prevDay = bars[k].day; break; } }
    if(prevDay != null){
      var hi = -Infinity, lo = Infinity;
      bars.forEach(function(x){ if(x.day == prevDay){ if(x.h > hi) hi = x.h; if(x.l < lo) lo = x.l; } });
      if(isFinite(lo)) lows.push({ level:lo, touches:1, source:"prev_day" });
      if(isFinite(hi)) highs.push({ level:hi, touches:1, source:"prev_day" });
    }
  } else if(intraday == false && hist.length){
    var pd = hist[hist.length - 1];
    lows.push({ level:pd.l, touches:1, source:"prev_day" });
    highs.push({ level:pd.h, touches:1, source:"prev_day" });
  }
  var tol = tolerance(bars, last.c);
  return { supports:merge(lows, tol), resistances:merge(highs, tol), bars:bars, tol:tol };
}

// Levels closer than the tolerance are one zone; touches add up, prev_day wins as the label.
function merge(list, tol){
  var sorted = list.slice().sort(function(a, b){ return a.level - b.level; }), out = [];
  sorted.forEach(function(z){
    var p = out[out.length - 1];
    if(p && Math.abs(z.level - p.level) <= tol){
      var n = p.touches + z.touches;
      p.level = (p.level * p.touches + z.level * z.touches) / n;
      p.touches = n;
      if(z.source == "prev_day") p.source = "prev_day";
    } else out.push({ level:z.level, touches:z.touches, source:z.source });
  });
  return out;
}

// The zone the LAST completed bar is sitting on, or null. kind: "support" | "resistance".
export function nearZone(rawBars, intraday){
  var z = findZones(rawBars, intraday);
  var bars = z.bars;
  if(!bars.length || (!z.supports.length && !z.resistances.length)) return null;
  var last = bars[bars.length - 1], tol = z.tol;
  if(!(tol > 0)) return null;
  var best = null;
  z.supports.forEach(function(s){
    if(last.c < s.level - tol) return;                       // already closed well below: not holding support
    var d = Math.min(Math.abs(last.l - s.level), Math.abs(last.c - s.level));
    if(d <= tol && (!best || d < best.d)) best = { kind:"support", level:s.level, touches:s.touches, source:s.source, d:d };
  });
  z.resistances.forEach(function(s){
    if(last.c > s.level + tol) return;
    var d = Math.min(Math.abs(last.h - s.level), Math.abs(last.c - s.level));
    if(d <= tol && (!best || d < best.d)) best = { kind:"resistance", level:s.level, touches:s.touches, source:s.source, d:d };
  });
  if(!best) return null;
  return { kind:best.kind, level:r2(best.level), touches:best.touches, source:best.source };
}

// Market terms stay English (app rule); only "near" is translated.
var NEAR = { en:"near {kind} zone {level}", te:"{kind} zone {level} \u0c26\u0c17\u0c4d\u0c17\u0c30", hi:"{kind} zone {level} \u0915\u0947 \u092a\u093e\u0938",
  kn:"{kind} zone {level} \u0cb9\u0ca4\u0ccd\u0ca4\u0cbf\u0cb0", ta:"{kind} zone {level} \u0b85\u0bb0\u0bc1\u0b95\u0bbf\u0bb2\u0bcd" };
var NEAR_VOICE = { en:"near {kind} zone", te:"{kind} zone \u0c26\u0c17\u0c4d\u0c17\u0c30", hi:"{kind} zone \u0915\u0947 \u092a\u093e\u0938",
  kn:"{kind} zone \u0cb9\u0ca4\u0ccd\u0ca4\u0cbf\u0cb0", ta:"{kind} zone \u0b85\u0bb0\u0bc1\u0b95\u0bbf\u0bb2\u0bcd" };

export function zoneText(lang, zone, voice){
  if(!zone || (zone.kind != "support" && zone.kind != "resistance")) return "";
  var map = voice ? NEAR_VOICE : NEAR;
  var tpl = map[lang] || map.en;
  var t = tpl.replace("{kind}", zone.kind).replace("{level}", isNum(zone.level) ? zone.level.toFixed(2) : "-");
  return voice ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
