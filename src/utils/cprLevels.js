// BreakoutPro - utils/cprLevels.js
// Central Pivot Range from PRIOR-DAY high / low / close (the standard CPR
// definition). Pure functions, no React, no fetching, no invented numbers:
// a row that lacks real H/L/C is dropped, never filled in.
//
//   Pivot = (H + L + C) / 3      BC = (H + L) / 2      TC = 2 x Pivot - BC
//   R1 = 2 x Pivot - L           S1 = 2 x Pivot - H
//   Width % = |TC - BC| / Pivot x 100
//
// Used by Home (Mobile + Tablet/Laptop/Desktop) and Scalper Mode.
// Rules: no backtick, no triple-equals, ASCII only.

export var CPR_NARROW_PCT = 0.20;
export var CPR_FALLBACK_COUNT = 4;

function fin(v){
  if(v==null) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

// H, L, C are the prior session's values. Returns null if any is missing.
export function calcCpr(H, L, C){
  var h = fin(H), l = fin(L), c = fin(C);
  if(h==null || l==null || c==null || !(h > l)) return null;
  var p = (h + l + c) / 3;
  var bc = (h + l) / 2;
  var tc = 2*p - bc;
  return {
    pivot: p,
    tc: Math.max(tc, bc),
    bc: Math.min(tc, bc),
    r1: 2*p - l,
    s1: 2*p - h,
    r2: p + (h - l),
    s2: p - (h - l),
    width: Math.abs(tc - bc) / p * 100
  };
}

// levels: the "levels" array from /api/scanner-data
//   [{sym, name, type:"stock"|"index", prevDate, prevHigh, prevLow, prevClose, ltp}]
// Returns {mode, rows}
//   mode "narrow"   - rows are every level with width < 0.20%, narrowest first
//   mode "fallback" - nothing is narrow today; rows are the 4 narrowest
//                     NIFTY 50 stocks (indices excluded)
//   mode "none"     - no usable prior-day data
export function buildCprWatchlist(levels){
  var all = [];
  (levels || []).forEach(function(lv){
    var k = calcCpr(lv.prevHigh, lv.prevLow, lv.prevClose);
    if(!k) return;
    all.push({
      sym: lv.sym, name: lv.name || lv.sym, type: lv.type, prevDate: lv.prevDate || null,
      ltp: fin(lv.ltp), pivot: k.pivot, tc: k.tc, bc: k.bc, r1: k.r1, s1: k.s1, width: k.width
    });
  });
  if(all.length==0) return { mode:"none", rows:[] };
  all.sort(function(a,b){ return a.width - b.width; });
  var narrow = all.filter(function(r){ return r.width < CPR_NARROW_PCT; });
  if(narrow.length > 0) return { mode:"narrow", rows:narrow };
  var stocks = all.filter(function(r){ return r.type!="index"; }).slice(0, CPR_FALLBACK_COUNT);
  return { mode:"fallback", rows:stocks };
}

// Latest prior-session date across the rows, for the "From <date>" note.
export function cprSourceDate(rows){
  var d = null;
  (rows || []).forEach(function(r){ if(r.prevDate && (d==null || r.prevDate > d)) d = r.prevDate; });
  return d;
}
