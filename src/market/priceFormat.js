// BreakoutPro - src/market/priceFormat.js
// Dec 24 (his ask): ONE price format everywhere (Top Securities, Watchlist, Markets, Scanner and the
// Live Breakout Signals rows):  25,331.80 \u25BC -194.20 (-0.76%)
//   price   - Indian grouping, 2 decimals
//   change  - triangle (up / down, none when flat), signed points, then the signed % in brackets
// When the feed sends no points change it is worked out from the price and the % (never invented
// without both). Pure functions, no React, so screens and tests share them.
// Rules: no backtick, no triple-equals, ASCII only (non-ASCII is escaped).

export var UP_ARROW = "\u25B2";
export var DOWN_ARROW = "\u25BC";

function fin(v){ return typeof v == "number" && isFinite(v); }

// 25331.8 -> "25,331.80". Missing -> "--".
export function fmtPrice(v, digits){
  if(!fin(v)) return "--";
  var d = digits == null ? 2 : digits;
  return v.toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d });
}

// Points change from the price and the % change (ltp - previous close), or null.
export function pointsFromPct(price, pct){
  if(!fin(price) || !fin(pct) || pct <= -100) return null;
  return price - price / (1 + pct / 100);
}

// Direction of a change: 1 up, -1 down, 0 flat / unknown. The % decides when both are given.
export function changeDir(change, pct){
  var v = fin(pct) ? pct : (fin(change) ? change : 0);
  if(Math.abs(v) < 0.005) return 0;
  return v > 0 ? 1 : -1;
}

// "\u25BC -194.20 (-0.76%)", "\u25B2 +19.00 (+0.07%)", "0.00 (0.00%)", "\u25B2 +0.07%" (no points),
// or "" when there is no real change. price lets missing points be worked out from the %.
export function changeText(change, pct, price, digits){
  var d = digits == null ? 2 : digits;
  var pts = fin(change) ? change : pointsFromPct(price, pct);
  if(!fin(pts) && !fin(pct)) return "";
  var dir = changeDir(pts, pct);
  var arrow = dir > 0 ? UP_ARROW + " " : (dir < 0 ? DOWN_ARROW + " " : "");
  var p = null;
  if(fin(pct)) p = dir == 0 ? "0.00%" : (dir > 0 ? "+" : "-") + Math.abs(pct).toFixed(2) + "%";
  var a = null;
  if(fin(pts)){
    var shown = dir == 0 ? 0 : (dir > 0 ? Math.abs(pts) : -Math.abs(pts));
    a = (dir > 0 ? "+" : "") + shown.toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d });
  }
  if(a != null && p != null) return arrow + a + " (" + p + ")";
  return arrow + (p || a);
}

// "25,331.80 \u25BC -194.20 (-0.76%)" (price only when there is no change).
export function priceChangeText(price, change, pct, digits){
  if(!fin(price)) return "--";
  var ch = changeText(change, pct, price, digits);
  return fmtPrice(price, digits) + (ch ? " " + ch : "");
}
