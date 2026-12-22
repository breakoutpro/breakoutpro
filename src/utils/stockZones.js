// BreakoutPro - src/utils/stockZones.js
// Pure maths for stock price zones (stock profile API, Range Intelligence). Works only on real candles passed in;
// it never invents a price. Shared by the server (api/_lib/stockProfile.js) and the tests.
// A candle is { t (ms), o, h, l, c, v }. Oldest first.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

export function cleanCandles(list){
  return (list || []).filter(function(c){ return c && isNum(c.h) && isNum(c.l) && isNum(c.c) && c.h > 0 && c.l > 0 && c.h >= c.l; });
}

// Highest high and lowest low of the series, with the candle time where each happened.
export function extremes(candles){
  var cs = cleanCandles(candles);
  if(!cs.length) return null;
  var hi = cs[0], lo = cs[0];
  cs.forEach(function(c){ if(c.h > hi.h) hi = c; if(c.l < lo.l) lo = c; });
  return { high:r2(hi.h), highAt:hi.t, low:r2(lo.l), lowAt:lo.t };
}

// Average true range over the last n candles (simple mean).
export function atr(candles, n){
  var cs = cleanCandles(candles);
  if(cs.length < 2) return null;
  var len = Math.min(n || 14, cs.length - 1), s = 0;
  for(var i = cs.length - len; i < cs.length; i++){
    var c = cs[i], p = cs[i - 1];
    s += Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c));
  }
  return s / len;
}

// Swing pivots: a candle whose high (low) is the highest (lowest) of the k candles on each side.
export function swingPivots(candles, k){
  var cs = cleanCandles(candles);
  k = k || 3;
  var highs = [], lows = [];
  for(var i = k; i < cs.length - k; i++){
    var isH = true, isL = true;
    for(var j = i - k; j <= i + k; j++){
      if(j == i) continue;
      if(cs[j].h > cs[i].h) isH = false;
      if(cs[j].l < cs[i].l) isL = false;
    }
    if(isH) highs.push({ price:cs[i].h, t:cs[i].t, kind:"high" });
    if(isL) lows.push({ price:cs[i].l, t:cs[i].t, kind:"low" });
  }
  return { highs:highs, lows:lows };
}

// Groups pivot prices that sit within tol of each other into zones.
export function clusterZones(points, tol){
  var pts = points.slice().sort(function(a, b){ return a.price - b.price; });
  var zones = [];
  pts.forEach(function(p){
    var z = zones.length ? zones[zones.length - 1] : null;
    if(z && p.price - z.high <= tol){
      z.high = Math.max(z.high, p.price); z.low = Math.min(z.low, p.price);
      z.touches++; z.lastAt = Math.max(z.lastAt, p.t || 0);
      if(p.kind == "high") z.highTouches++; else z.lowTouches++;
    } else {
      zones.push({ low:p.price, high:p.price, touches:1, lastAt:p.t || 0, highTouches:p.kind == "high" ? 1 : 0, lowTouches:p.kind == "low" ? 1 : 0 });
    }
  });
  return zones;
}

// Rejection (resistance) zones above the price and demand (support) zones below it, from real
// swing highs / lows of the candles given. Each zone: { low, high, mid, touches, lastAt, distPct, strength }.
// strength: "Strong" for 3+ touches, "Medium" for 2, "Weak" for 1.
export function supplyDemandZones(candles, ltp, opts){
  opts = opts || {};
  var cs = cleanCandles(candles);
  if(cs.length < 20 || !isNum(ltp) || ltp <= 0) return { ok:false, reason:"insufficient_history", resistance:[], support:[] };
  var piv = swingPivots(cs, opts.k || 3);
  var a = atr(cs, 14) || ltp * 0.01;
  var tol = Math.max(ltp * 0.006, a * 0.5);
  var zones = clusterZones(piv.highs.concat(piv.lows), tol);
  var res = [], sup = [];
  zones.forEach(function(z){
    // widen a single-price zone to a tradable band of half an ATR
    var lo = z.low, hi = z.high;
    if(hi - lo < a * 0.25){ var m0 = (hi + lo) / 2; lo = m0 - a * 0.125; hi = m0 + a * 0.125; }
    var mid = (lo + hi) / 2;
    var out = { low:r2(lo), high:r2(hi), mid:r2(mid), touches:z.touches, lastAt:z.lastAt,
                distPct:r2(((mid - ltp) / ltp) * 100), strength:z.touches >= 3 ? "Strong" : (z.touches == 2 ? "Medium" : "Weak") };
    if(lo > ltp) res.push(out);
    else if(hi < ltp) sup.push(out);
    else { out.inside = true; if(z.highTouches >= z.lowTouches) res.push(out); else sup.push(out); }
  });
  function rank(x, y){ return (y.touches - x.touches) || (Math.abs(x.distPct) - Math.abs(y.distPct)); }
  res.sort(rank); sup.sort(rank);
  var n = opts.max || 3;
  res = res.slice(0, n).sort(function(x, y){ return x.mid - y.mid; });
  sup = sup.slice(0, n).sort(function(x, y){ return y.mid - x.mid; });
  return { ok:true, resistance:res, support:sup, atr:r2(a), tolerance:r2(tol), pivotsUsed:piv.highs.length + piv.lows.length };
}

// Classic floor pivots from ONE completed session (high, low, close).
export function floorPivots(h, l, c){
  if(!isNum(h) || !isNum(l) || !isNum(c) || h < l) return null;
  var p = (h + l + c) / 3;
  return { p:r2(p), r1:r2(2 * p - l), s1:r2(2 * p - h), r2:r2(p + (h - l)), s2:r2(p - (h - l)) };
}

// Market-cap badge from a market cap in rupees crore. Cut-offs follow the AMFI style
// (large = top 100, mid = next 150) using approximate values: large from Rs 1,00,000 Cr,
// mid from Rs 30,000 Cr. The UI states that these cut-offs are approximate.
export var CAP_CUTOFF_CR = { large:100000, mid:30000 };
export function capCategory(mcapCr){
  if(!isNum(mcapCr) || mcapCr <= 0) return null;
  if(mcapCr >= CAP_CUTOFF_CR.large) return "Large Cap";
  if(mcapCr >= CAP_CUTOFF_CR.mid) return "Mid Cap";
  return "Small Cap";
}

// Rs crore with Indian grouping, or a lakh-crore short form for big values.
export function formatCr(mcapCr){
  if(!isNum(mcapCr) || mcapCr <= 0) return null;
  if(mcapCr >= 100000) return "Rs " + (mcapCr / 100000).toFixed(2) + " L Cr";
  return "Rs " + Math.round(mcapCr).toLocaleString("en-IN") + " Cr";
}
