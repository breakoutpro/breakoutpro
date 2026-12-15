// BreakoutPro - src/market/proChartModel.js
// Pure helpers for the Pro chart (no React, no fetching): support / resistance levels from
// real candles and the horizontal volume profile. Candles are { t, o, h, l, c, v } with t in
// epoch seconds (UTC). Nothing here is invented: every level is a price the stock really traded at.
// Rules: no backtick, no triple-equals, ASCII only.

export var PRO_TIMEFRAMES = ["1m", "2m", "3m", "4m", "5m", "10m", "15m", "30m", "75m", "125m", "1D", "1W"];
export var INTRADAY_TF = { "1m":1, "2m":1, "3m":1, "4m":1, "5m":1, "10m":1, "15m":1, "30m":1, "75m":1, "125m":1 };

var IST = 19800;
function dayOf(t){ return Math.floor((t + IST) / 86400); }

// Previous trading day's high and low (intraday timeframes only).
export function previousDayLevels(candles){
  if(!candles || candles.length < 2) return null;
  var lastDay = dayOf(candles[candles.length - 1].t);
  var prev = null, hi = -Infinity, lo = Infinity;
  for(var i = candles.length - 1; i >= 0; i--){
    var d = dayOf(candles[i].t);
    if(d == lastDay) continue;
    if(prev == null) prev = d;
    if(d != prev) break;
    if(candles[i].h > hi) hi = candles[i].h;
    if(candles[i].l < lo) lo = candles[i].l;
  }
  if(prev == null || !isFinite(hi) || !isFinite(lo)) return null;
  return { high:hi, low:lo };
}

// Swing highs / lows (a bar higher / lower than win bars each side), grouped when they sit
// within tolPct of each other. Returns the strongest 2 resistances above and 2 supports below ltp.
export function swingLevels(candles, ltp, opts){
  opts = opts || {};
  var win = opts.win || 4, tolPct = opts.tolPct || 0.35, look = opts.look || 400;
  var rows = candles.slice(Math.max(0, candles.length - look));
  var pts = [];
  for(var i = win; i < rows.length - win; i++){
    var isH = true, isL = true;
    for(var k = 1; k <= win; k++){
      if(rows[i].h < rows[i - k].h || rows[i].h < rows[i + k].h) isH = false;
      if(rows[i].l > rows[i - k].l || rows[i].l > rows[i + k].l) isL = false;
    }
    if(isH) pts.push(rows[i].h);
    if(isL) pts.push(rows[i].l);
  }
  pts.sort(function(a, b){ return a - b; });
  var groups = [];
  pts.forEach(function(p){
    var g = groups.length ? groups[groups.length - 1] : null;
    if(g && (p - g.min) / g.min * 100 <= tolPct){ g.sum += p; g.n++; g.max = p; }
    else groups.push({ min:p, max:p, sum:p, n:1 });
  });
  var levels = groups.map(function(g){ return { price:g.sum / g.n, touches:g.n }; });
  var res = levels.filter(function(l){ return l.price > ltp; }).sort(function(a, b){ return b.touches - a.touches || a.price - b.price; }).slice(0, 2);
  var sup = levels.filter(function(l){ return l.price < ltp; }).sort(function(a, b){ return b.touches - a.touches || b.price - a.price; }).slice(0, 2);
  return { resistance:res, support:sup };
}

// Horizontal volume profile over the given candles: each candle's volume is spread evenly
// over the price buckets its high-low range covers. Returns { buckets:[{lo,hi,vol}], poc } or null.
export function volumeProfile(candles, nBuckets){
  if(!candles || !candles.length) return null;
  var n = nBuckets || 24, lo = Infinity, hi = -Infinity, total = 0;
  candles.forEach(function(c){ if(c.l < lo) lo = c.l; if(c.h > hi) hi = c.h; total += c.v || 0; });
  if(!(hi > lo) || total <= 0) return null;
  var step = (hi - lo) / n, b = [];
  for(var i = 0; i < n; i++) b.push({ lo:lo + i * step, hi:lo + (i + 1) * step, vol:0 });
  candles.forEach(function(c){
    if(!c.v) return;
    var a = Math.max(0, Math.min(n - 1, Math.floor((c.l - lo) / step)));
    var z = Math.max(0, Math.min(n - 1, Math.floor((c.h - lo) / step)));
    var share = c.v / (z - a + 1);
    for(var j = a; j <= z; j++) b[j].vol += share;
  });
  var poc = 0;
  for(var k = 1; k < n; k++) if(b[k].vol > b[poc].vol) poc = k;
  return { buckets:b, poc:poc, max:b[poc].vol };
}

// Server rows [t,o,h,l,c,v] -> objects.
export function fromRows(rows){
  return (rows || []).map(function(r){ return { t:r[0], o:r[1], h:r[2], l:r[3], c:r[4], v:r[5] || 0 }; });
}
