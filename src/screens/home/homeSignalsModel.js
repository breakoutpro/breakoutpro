// BreakoutPro - screens/home/homeSignalsModel.js
// Dec 29 (his ask): one line above the Home chart with the few things a trader checks first -
// NIFTY vs VWAP, the EMA 20 trend, PCR, Max Pain and FII net - each green or red.
// Only real data: an item whose data the app does not have right now is left out (no "--", no
// made-up number). Pure functions, so the tests can import them.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function istDay(sec){ return new Date(sec * 1000 + 19800000).toISOString().slice(0, 10); }
function lvl(v){ return Math.round(v).toLocaleString("en-IN"); }

// The last session's candles (same IST day as the newest candle).
export function sessionCandles(cs){
  if(!Array.isArray(cs) || !cs.length) return [];
  var day = istDay(cs[cs.length - 1].t);
  return cs.filter(function(k){ return k && istDay(k.t) == day; });
}

// VWAP of the session: sum(typical price x volume) / sum(volume); null without real volume.
export function sessionVwap(cs){
  var s = sessionCandles(cs), pv = 0, vv = 0;
  s.forEach(function(k){
    if(!isNum(k.h) || !isNum(k.l) || !isNum(k.c) || !isNum(k.v) || k.v <= 0) return;
    pv += (k.h + k.l + k.c) / 3 * k.v; vv += k.v;
  });
  return vv > 0 ? pv / vv : null;
}

// EMA of the closes (needs at least n candles).
export function emaLast(cs, n){
  if(!Array.isArray(cs) || cs.length < n) return null;
  var k = 2 / (n + 1), e = null;
  for(var i = 0; i < cs.length; i++){
    var c = cs[i] && cs[i].c;
    if(!isNum(c)) continue;
    e = e == null ? c : c * k + e * (1 - k);
  }
  return e;
}

// -> [{ key, text, tone:"up"|"down" }] in his order: VWAP, EMA, PCR, Max Pain, FII.
// in: { candles, price, pcr, maxPain, fiiNet, fiiDate }
export function homeSignals(inp){
  var x = inp || {}, out = [];
  var cs = Array.isArray(x.candles) ? x.candles : [];
  var last = cs.length ? cs[cs.length - 1].c : null;
  var price = isNum(x.price) ? x.price : (isNum(last) ? last : null);
  var vw = sessionVwap(cs);
  if(isNum(price) && isNum(vw)) out.push({ key:"vwap", text:(price >= vw ? "Above" : "Below") + " VWAP " + lvl(vw), tone:price >= vw ? "up" : "down" });
  var e = emaLast(cs, 20);
  if(isNum(price) && isNum(e)) out.push({ key:"ema", text:"EMA 20 trend " + (price >= e ? "Up" : "Down"), tone:price >= e ? "up" : "down" });
  if(isNum(x.pcr) && x.pcr > 0) out.push({ key:"pcr", text:"PCR " + x.pcr.toFixed(2), tone:x.pcr >= 1 ? "up" : "down" });
  if(isNum(x.maxPain) && x.maxPain > 0 && isNum(price)) out.push({ key:"maxpain", text:"Max Pain " + lvl(x.maxPain) + (price >= x.maxPain ? " (spot above)" : " (spot below)"), tone:price >= x.maxPain ? "up" : "down" });
  if(isNum(x.fiiNet)) out.push({ key:"fii", text:"FII net " + (x.fiiNet >= 0 ? "+" : "-") + lvl(Math.abs(x.fiiNet)) + " Cr" + (x.fiiDate ? " (" + x.fiiDate + ")" : ""), tone:x.fiiNet >= 0 ? "up" : "down" });
  return out;
}
