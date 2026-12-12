import { sectorTiles } from "./heatColor.js";

// BreakoutPro - home/homeCleanModel.js
// Pure helpers for the clean 3-column Home (Dec 2026 clean-up):
//   sectorPills  - the 1-row Sector Strip (BANK, IT, AUTO, PHARMA, ENERGY,
//                  METAL, FMCG), % change from /api/scanner-data sectors
//   setupRows    - Today's Breakout Setups (scanner results, biggest volume
//                  first) with one Setup tag each
//   gainLoseRows - Top Gainers / Top Losers with LTP, points and % change
//   signedNum    - "+12.40" / "-41.50" in Indian number format
// Everything is computed from real fetched values. Missing data -> null,
// never a made-up number.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }

export function signedNum(v, d){
  if(!isNum(v)) return null;
  var dd = d == null ? 2 : d;
  var a = Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits:dd, maximumFractionDigits:dd });
  if(Number(Math.abs(v).toFixed(dd)) == 0) return a;
  return (v > 0 ? "+" : "-") + a;
}

export function sectorPills(sectors){
  return sectorTiles(sectors).map(function(t){
    return { key:t.key, label:t.key, chgPct:t.chgPct, ltp:t.ltp };
  });
}

export function setupTag(r){
  var t = (r && r.tags) || [];
  if(t.indexOf("breakout") >= 0) return "breakout";
  if(t.indexOf("breakdown") >= 0) return "breakdown";
  if(t.indexOf("volspike") >= 0) return "volspike";
  return null;
}

export function setupRows(rows, n){
  return (rows || []).filter(function(r){ return r && r.sym && setupTag(r); })
    .slice().sort(function(a, b){
      var av = isNum(a.volRatio) ? a.volRatio : -1;
      var bv = isNum(b.volRatio) ? b.volRatio : -1;
      return bv - av;
    })
    .slice(0, n || 8)
    .map(function(r){ return { sym:r.sym, tag:setupTag(r), ltp:r.ltp, chgPct:r.chgPct, volRatio:r.volRatio }; });
}

// side "gain" | "lose". Points = LTP - previous close (both from the feed).
export function gainLoseRows(movers, side, n){
  var list = (movers || []).filter(function(r){
    if(!r || !r.sym || !isNum(r.chgPct)) return false;
    return side == "lose" ? r.chgPct < 0 : r.chgPct > 0;
  });
  list = list.slice().sort(function(a, b){ return side == "lose" ? a.chgPct - b.chgPct : b.chgPct - a.chgPct; });
  return list.slice(0, n || 8).map(function(r){
    var pts = isNum(r.ltp) && isNum(r.prevClose) ? r.ltp - r.prevClose : null;
    return { sym:r.sym, ltp:r.ltp, pts:pts, chgPct:r.chgPct };
  });
}
