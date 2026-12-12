// BreakoutPro - home/heatColor.js
// One colour scale for both Home heatmaps (Nifty 50 stocks and sectors),
// tuned separately for Pitch Dark and Crisp Light so tiles stay readable.
// Buckets by % change: >= +2 bright green ... <= -2 deep red. A missing
// value gets a neutral "no data" tile - never a colour that implies a move.
// heatColor(pct, scheme) -> { bg, fg, border }
// Rules: no backtick, no triple-equals, ASCII only.

var DARK = {
  up3:"#00C853", up2:"#12984A", up1:"#1C6B3F", up0:"#1E4A35",
  flat:"#243042",
  dn0:"#4A2329", dn1:"#7A2630", dn2:"#B3261E", dn3:"#E0201B",
  none:"#161E2C"
};
var LIGHT = {
  up3:"#00A846", up2:"#2FBF67", up1:"#8FDCAE", up0:"#D3F1DF",
  flat:"#E5E7EB",
  dn0:"#FAD7D9", dn1:"#F3A2A7", dn2:"#E5484D", dn3:"#B91C1C",
  none:"#F1F5F9"
};

export function heatBucket(p){
  if(p == null || isNaN(p)) return "none";
  if(p >= 2) return "up3";
  if(p >= 1) return "up2";
  if(p >= 0.5) return "up1";
  if(p >= 0.1) return "up0";
  if(p > -0.1) return "flat";
  if(p > -0.5) return "dn0";
  if(p > -1) return "dn1";
  if(p > -2) return "dn2";
  return "dn3";
}

export function heatColor(p, scheme){
  var light = scheme == "light";
  var pal = light ? LIGHT : DARK;
  var b = heatBucket(p);
  var strong = b == "up3" || b == "up2" || b == "dn2" || b == "dn3";
  var fg;
  if(light) fg = strong ? "#FFFFFF" : (b == "none" ? "#6B7280" : "#111111");
  else fg = b == "none" ? "#5B6472" : "#FFFFFF";
  return { bg:pal[b], fg:fg, border:light ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.04)", bucket:b };
}

export function pctLabel(p){
  if(p == null || isNaN(p)) return "--";
  return (p > 0 ? "+" : "") + Number(p).toFixed(2) + "%";
}

// Legend steps shown under each heatmap (left = deep red, right = bright green).
export var LEGEND = [
  { label:"-2%", v:-2.5 }, { label:"-1%", v:-1.5 }, { label:"-0.5%", v:-0.7 },
  { label:"0", v:0 },
  { label:"+0.5%", v:0.7 }, { label:"+1%", v:1.5 }, { label:"+2%", v:2.5 }
];

// IST time "hh:mm" of an epoch-ms timestamp (for "as of" lines).
export function istClock(ms){
  if(!ms) return null;
  var d = new Date(Number(ms) + 19800000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + " IST";
}

// ---- Home model helpers (pure, no React; unit-tested) ----------------------

// Quick chips under the Home hero search.
export var QUICK_CHIPS = ["RELIANCE", "HDFCBANK", "TCS", "ICICIBANK", "INFY"];

// Sector Heatmap tiles, in this order, keyed to /api/scanner-data sectors.
export var HOME_SECTORS = [
  { key:"BANK", label:"NIFTY BANK" },
  { key:"IT", label:"NIFTY IT" },
  { key:"AUTO", label:"NIFTY AUTO" },
  { key:"PHARMA", label:"NIFTY PHARMA" },
  { key:"ENERGY", label:"NIFTY ENERGY" },
  { key:"METAL", label:"NIFTY METAL" },
  { key:"FMCG", label:"NIFTY FMCG" }
];

// Map the scanner's sector rows onto the 7 Home tiles (missing -> null).
export function sectorTiles(sectors){
  var by = {};
  (sectors || []).forEach(function(s){ if(s && s.sym) by[String(s.sym).toUpperCase()] = s; });
  return HOME_SECTORS.map(function(x){
    var s = by[x.key] || null;
    return { key:x.key, label:x.label, ltp:s ? s.ltp : null, chgPct:s && s.chgPct != null ? s.chgPct : null, date:s ? s.date : null };
  });
}

// Top Breakout Movers: biggest absolute latest-session % moves.
export function topMovers(movers, n){
  return (movers || []).filter(function(r){ return r && r.chgPct != null && isFinite(Number(r.chgPct)); })
    .slice().sort(function(a, b){ return Math.abs(b.chgPct) - Math.abs(a.chgPct); })
    .slice(0, n || 5);
}

