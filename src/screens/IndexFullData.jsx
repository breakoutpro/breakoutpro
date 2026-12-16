// BreakoutPro - IndexFullData.jsx
// Helpers for the full index page (NIFTY / SENSEX / BANKNIFTY): index description text and
// pure maths over REAL inputs (prior-day high/low/close, daily candles). Nothing here holds a
// price; every function returns null when its input is missing.
// Rules: no backtick, no triple-equals, ASCII only.

export var INDEX_ABOUT = {
  NIFTY:{ label:"NIFTY 50",
    about:"NIFTY 50 is NSE's benchmark of India's 50 largest companies across 13 sectors. The most tracked indicator of the Indian market." },
  SENSEX:{ label:"SENSEX",
    about:"SENSEX is BSE's benchmark of 30 large, financially sound companies. India's oldest index, started in 1986." },
  BANKNIFTY:{ label:"BANK NIFTY",
    about:"BANK NIFTY tracks the 12 most liquid large banking stocks on NSE. The most actively traded index for options." }
};

export function normIndexKey(ix){
  var key = String((ix && (ix.key || ix.label)) || "NIFTY").replace(/ /g,"").toUpperCase();
  if(key.indexOf("BANK") != -1) return "BANKNIFTY";
  if(key.indexOf("SENSEX") != -1) return "SENSEX";
  return "NIFTY";
}

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Classic floor pivots from the prior session's high / low / close.
export function floorPivots(h, l, c){
  if(!isNum(h) || !isNum(l) || !isNum(c) || h < l) return null;
  var p = (h + l + c) / 3, r = h - l;
  return { r3:h + 2 * (p - l), r2:p + r, r1:2 * p - l, pivot:p, s1:2 * p - h, s2:p - r, s3:l - 2 * (h - p) };
}

// Percent return over the last n sessions of daily candles [{t,o,h,l,c,v}].
export function returnOver(candles, n){
  if(!candles || candles.length <= n) return null;
  var last = candles[candles.length - 1].c, base = candles[candles.length - 1 - n].c;
  if(!isNum(last) || !isNum(base) || base == 0) return null;
  return (last - base) / base * 100;
}

export var RETURN_PERIODS = [["1 Week",5],["1 Month",21],["3 Months",63],["6 Months",126],["1 Year",250]];

// Highest high / lowest low over the last n sessions, with the IST date of each.
export function rangeOver(candles, n){
  if(!candles || candles.length < 2) return null;
  var w = candles.slice(-n), hi = null, lo = null;
  w.forEach(function(k){
    if(hi == null || k.h > hi.v) hi = { v:k.h, t:k.t };
    if(lo == null || k.l < lo.v) lo = { v:k.l, t:k.t };
  });
  return hi && lo ? { high:hi, low:lo, sessions:w.length } : null;
}

var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function istDay(sec){
  if(!isNum(sec)) return "";
  var d = new Date((sec + 19800) * 1000);
  return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear();
}
