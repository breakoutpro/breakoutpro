// BreakoutPro - state/sectorModel.js
// Pure helpers for the Sector view and Sector Rotation (no React, no fetching).
// Inputs come from /api/scanner-data (sectors + benchmark) and /api/scanner-data?sector=KEY.
// Nothing here is invented: a value without data stays null and the screen says so.
// Rules: no backtick, no triple-equals, ASCII only.

export var SECTOR_KEYS = ["BANK", "IT", "AUTO", "PHARMA", "ENERGY", "METAL", "FMCG", "REALTY", "PSU BANK"];

var selected = "BANK";
export function requestSector(key){ if(key) selected = String(key).toUpperCase(); }
export function currentSector(){ return selected; }

function fin(v){ return typeof v == "number" && isFinite(v); }

export var STATUS_INFO = {
  breakout:  { label:"Breakout",   tone:"up",   order:0, help:"Closed above its 15-session high" },
  nearhigh:  { label:"Near high",  tone:"up2",  order:1, help:"Within 1% of its 15-session high" },
  range:     { label:"In range",   tone:"flat", order:2, help:"Inside its 15-session range" },
  nearlow:   { label:"Near low",   tone:"down2",order:3, help:"Within 1% of its 15-session low" },
  breakdown: { label:"Below Support", tone:"down", order:4, help:"Closed below its 15-session low" }
};

// sort: "status" (breakouts first), "chg" (biggest gainers first), "name"
export function sortStocks(rows, sort){
  var list = (rows || []).slice();
  list.sort(function(a, b){
    if(sort == "name") return a.sym < b.sym ? -1 : (a.sym > b.sym ? 1 : 0);
    if(sort == "chg") return (fin(b.chgPct) ? b.chgPct : -999) - (fin(a.chgPct) ? a.chgPct : -999);
    var oa = STATUS_INFO[a.status] ? STATUS_INFO[a.status].order : 9, ob = STATUS_INFO[b.status] ? STATUS_INFO[b.status].order : 9;
    if(oa != ob) return oa - ob;
    return (fin(b.chgPct) ? b.chgPct : -999) - (fin(a.chgPct) ? a.chgPct : -999);
  });
  return list;
}

export function statusCounts(rows){
  var out = { breakout:0, nearhigh:0, range:0, nearlow:0, breakdown:0, adv:0, dec:0 };
  (rows || []).forEach(function(r){
    if(out[r.status] != null) out[r.status]++;
    if(fin(r.chgPct)){ if(r.chgPct > 0) out.adv++; else if(r.chgPct < 0) out.dec++; }
  });
  return out;
}

// Relative Rotation style quadrant from real 1-month and 1-week % changes:
//   strength = sector 1M % minus NIFTY 1M %  (beating the market over a month?)
//   momentum = sector 1W % minus NIFTY 1W %  (beating it this week?)
// Leading (both up), Weakening (strong month, weak week), Lagging (both down),
// Improving (weak month, strong week). Null when a number is missing.
export function rotationQuadrant(strength, momentum){
  if(!fin(strength) || !fin(momentum)) return null;
  if(strength >= 0 && momentum >= 0) return "leading";
  if(strength >= 0 && momentum < 0) return "weakening";
  if(strength < 0 && momentum < 0) return "lagging";
  return "improving";
}

export var QUADRANT_INFO = {
  leading:   { label:"Leading",   tone:"up",   help:"Beating NIFTY over the month and the week" },
  weakening: { label:"Weakening", tone:"warn", help:"Strong month, but slowing this week" },
  improving: { label:"Improving", tone:"blue", help:"Weak month, but picking up this week" },
  lagging:   { label:"Lagging",   tone:"down", help:"Behind NIFTY over the month and the week" }
};

export function rotationRows(sectors, benchmark){
  var b = benchmark || {};
  return (sectors || []).map(function(s){
    var strength = fin(s.chg1m) && fin(b.chg1m) ? Math.round((s.chg1m - b.chg1m) * 100) / 100 : null;
    var momentum = fin(s.chg1w) && fin(b.chg1w) ? Math.round((s.chg1w - b.chg1w) * 100) / 100 : null;
    return { sym:s.sym, chgPct:fin(s.chgPct) ? s.chgPct : null, chg1w:fin(s.chg1w) ? s.chg1w : null, chg1m:fin(s.chg1m) ? s.chg1m : null,
      strength:strength, momentum:momentum, quadrant:rotationQuadrant(strength, momentum) };
  }).sort(function(a, b2){ return (fin(b2.strength) ? b2.strength : -999) - (fin(a.strength) ? a.strength : -999); });
}

export function pct(v){
  if(!fin(v)) return "--";
  return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
}

export function price(v){
  if(!fin(v)) return "--";
  return v.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}
