// BreakoutPro - home/swingModel.js
// Pure helpers for "Swing Trading (Large & Mid-Cap)" (Dec 18, his ask).
// Input rows are the daily mover rows from /api/scanner-data: NIFTY 50
// (cap "large") and the mid-cap list from ?universe=midcap (cap "mid").
// Three swing filters, each a plain data check (filter results, not a call):
//   trend - 20 EMA above 50 EMA, and the close above 20 EMA
//   rsi   - RSI 14 inside the 50 to 70 zone
//   atr   - today's close moved 1x ATR 14 or more from the prior close
// A stock "matches" when it meets 2 or more of the 3. Matches are sorted by
// filters met, then by the ATR move, then by the 5-session change.
// No buy / sell / target wording anywhere. Missing values -> filter not met.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }

export var RSI_LOW = 50;
export var RSI_HIGH = 70;
export var ATR_MULT = 1;

export function swingChecks(r){
  var trend = isNum(r.ema20) && isNum(r.ema50) && isNum(r.ltp) && r.ema20 > r.ema50 && r.ltp > r.ema20;
  var rsiOk = isNum(r.rsi14) && r.rsi14 >= RSI_LOW && r.rsi14 <= RSI_HIGH;
  var atrOk = isNum(r.atrMove) && Math.abs(r.atrMove) >= ATR_MULT;
  return { trend:trend, rsi:rsiOk, atr:atrOk, score:(trend ? 1 : 0) + (rsiOk ? 1 : 0) + (atrOk ? 1 : 0) };
}

// Short data tags for one row.
export function swingTags(r){
  var k = swingChecks(r);
  var out = [];
  if(k.trend) out.push({ k:"trend", t:"20 EMA > 50 EMA" });
  if(k.rsi) out.push({ k:"rsi", t:"RSI " + Math.round(r.rsi14) + " (50-70 zone)" });
  if(k.atr) out.push({ k:"atr", t:Math.abs(r.atrMove).toFixed(1) + "x ATR move" });
  return out;
}

export function rsiZone(v){
  if(!isNum(v)) return "--";
  if(v < 30) return "Below 30";
  if(v < 50) return "30-50";
  if(v <= 70) return "50-70";
  return "Above 70";
}

// All rows (large + mid) with checks, sorted; matchOnly keeps score >= 2.
export function swingRows(large, mid, matchOnly){
  var seen = {};
  var all = [];
  (large || []).concat(mid || []).forEach(function(r){
    if(!r || !r.sym || seen[r.sym]) return;
    seen[r.sym] = true;
    var k = swingChecks(r);
    all.push(Object.assign({}, r, { cap:r.cap || "large", checks:k, score:k.score }));
  });
  var rows = matchOnly ? all.filter(function(r){ return r.score >= 2; }) : all;
  rows.sort(function(a, b){
    if(b.score != a.score) return b.score - a.score;
    var am = isNum(a.atrMove) ? Math.abs(a.atrMove) : -1, bm = isNum(b.atrMove) ? Math.abs(b.atrMove) : -1;
    if(bm != am) return bm - am;
    var a5 = isNum(a.chg5d) ? a.chg5d : -999, b5 = isNum(b.chg5d) ? b.chg5d : -999;
    return b5 - a5;
  });
  return rows;
}
