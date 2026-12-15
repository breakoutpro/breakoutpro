// BreakoutPro - src/state/optionsAnalytics.js
// Pure maths for the Options tab: OI buildup classification from a real option chain,
// and the strategy payoff analyzer (payoff at expiry, max profit / loss, breakevens).
// No React and no network here, so tests can import it.
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }

export var BUILDUP = {
  long_buildup:   { label:"Long Buildup",   tone:"up",   help:"Price up, OI up: fresh buying." },
  short_covering: { label:"Short Covering", tone:"up",   help:"Price up, OI down: sellers exiting." },
  short_buildup:  { label:"Short Buildup",  tone:"down", help:"Price down, OI up: fresh selling." },
  long_unwinding: { label:"Long Unwinding", tone:"down", help:"Price down, OI down: buyers exiting." }
};

// price change and OI change -> one of the four keys, or null when either is flat or unknown.
export function classifyBuildup(priceChg, oiChg){
  if(!fin(priceChg) || !fin(oiChg) || priceChg == 0 || oiChg == 0) return null;
  if(priceChg > 0) return oiChg > 0 ? "long_buildup" : "short_covering";
  return oiChg > 0 ? "short_buildup" : "long_unwinding";
}

function legBuildup(l){
  if(!l || !fin(l.ltp) || !fin(l.previousClose) || !fin(l.oi) || !fin(l.previousOi)) return null;
  var pc = l.ltp - l.previousClose, oc = l.oi - l.previousOi;
  return { key:classifyBuildup(pc, oc), priceChg:pc, oiChg:oc, ltp:l.ltp, oi:l.oi };
}

// strikes from /api/market action=optionchain -> [{ strike, ce, pe }] where ce / pe are
// { key, priceChg, oiChg, ltp, oi } or null when the feed lacks a field.
export function buildupRows(strikes){
  return (strikes || []).filter(function(s){ return s && fin(s.strike); }).map(function(s){
    return { strike:s.strike, ce:legBuildup(s.ce), pe:legBuildup(s.pe) };
  });
}

// Count of each class across CE and PE legs: { CE:{long_buildup:n,...}, PE:{...}, total:n }.
export function buildupTotals(rows){
  var out = { CE:{}, PE:{}, total:0 };
  Object.keys(BUILDUP).forEach(function(k){ out.CE[k] = 0; out.PE[k] = 0; });
  (rows || []).forEach(function(r){
    [["CE", r.ce], ["PE", r.pe]].forEach(function(p){
      if(p[1] && p[1].key){ out[p[0]][p[1].key] += 1; out.total += 1; }
    });
  });
  return out;
}

// ---------- Strategy payoff ----------
// A leg: { side:"buy"|"sell", type:"CE"|"PE", strike, premium, lots }. qty = lots * lotSize.

export function legValue(leg, price){
  var k = Number(leg.strike), prem = Number(leg.premium) || 0;
  var intrinsic = leg.type == "CE" ? Math.max(0, price - k) : Math.max(0, k - price);
  var per = intrinsic - prem;
  return leg.side == "sell" ? -per : per;
}

export function validLegs(legs){
  return (legs || []).filter(function(l){
    return l && (l.type == "CE" || l.type == "PE") && (l.side == "buy" || l.side == "sell") &&
      isFinite(Number(l.strike)) && Number(l.strike) > 0 && isFinite(Number(l.premium)) && Number(l.premium) >= 0 &&
      isFinite(Number(l.lots)) && Number(l.lots) > 0;
  });
}

// Total P&L at expiry for one underlying price, in rupees.
export function payoffAt(legs, price, lotSize){
  var ls = Number(lotSize) || 1, sum = 0;
  validLegs(legs).forEach(function(l){ sum += legValue(l, price) * Number(l.lots) * ls; });
  return Math.round(sum * 100) / 100;
}

// Price grid that covers every strike with room either side.
export function payoffRange(legs, spot){
  var ks = validLegs(legs).map(function(l){ return Number(l.strike); });
  if(fin(spot) && spot > 0) ks.push(spot);
  if(!ks.length) return null;
  var lo = Math.min.apply(null, ks), hi = Math.max.apply(null, ks);
  var pad = Math.max((hi - lo) * 0.6, (hi + lo) / 2 * 0.04);
  return { lo:Math.max(0, lo - pad), hi:hi + pad };
}

export function payoffCurve(legs, spot, lotSize, points){
  var r = payoffRange(legs, spot);
  if(!r) return [];
  var n = points || 120, out = [];
  for(var i = 0; i <= n; i++){
    var p = r.lo + (r.hi - r.lo) * i / n;
    out.push({ price:Math.round(p * 100) / 100, pnl:payoffAt(legs, p, lotSize) });
  }
  return out;
}

// Max profit / max loss (null = unlimited) and breakeven prices at expiry.
export function payoffStats(legs, spot, lotSize){
  var v = validLegs(legs);
  if(!v.length) return null;
  var ls = Number(lotSize) || 1;
  // Slope beyond the highest strike: +qty per long call, -qty per short call (puts are flat there).
  var slopeUp = 0;
  v.forEach(function(l){
    var q = Number(l.lots) * ls * (l.side == "buy" ? 1 : -1);
    if(l.type == "CE") slopeUp += q;
  });
  // Kinks: P&L is piecewise linear, so extremes sit at 0, at a strike, or run off to infinity.
  var ks = v.map(function(l){ return Number(l.strike); });
  var pts = [0].concat(ks).sort(function(a, b){ return a - b; });
  var vals = pts.map(function(p){ return payoffAt(v, p, ls); });
  var maxP = Math.max.apply(null, vals), minP = Math.min.apply(null, vals);
  var maxProfit = slopeUp > 0 ? null : maxP;
  var maxLoss = slopeUp < 0 ? null : minP;
  // Breakevens: sign changes between kinks, and past the last strike.
  var hiK = pts[pts.length - 1];
  var grid = pts.concat([hiK * 3 + 1]);
  var be = [];
  for(var i = 0; i < grid.length - 1; i++){
    var a = grid[i], b = grid[i + 1];
    var fa = payoffAt(v, a, ls), fb = payoffAt(v, b, ls);
    if(fa == 0 && be.indexOf(a) < 0 && a > 0) be.push(a);
    if((fa < 0 && fb > 0) || (fa > 0 && fb < 0)){
      var x = a + (b - a) * (0 - fa) / (fb - fa);
      be.push(Math.round(x * 100) / 100);
    }
  }
  var net = 0;
  v.forEach(function(l){ net += (l.side == "sell" ? 1 : -1) * Number(l.premium) * Number(l.lots) * ls; });
  return {
    maxProfit: maxProfit, maxLoss: maxLoss, breakevens: be,
    netPremium: Math.round(net * 100) / 100,
    atSpot: fin(spot) ? payoffAt(v, spot, ls) : null
  };
}

// Ready-made strategies around an ATM strike with a strike step. Premiums left at 0 for the
// user (or the live chain) to fill.
export var PRESETS = [
  { id:"longcall",  label:"Long Call",        legs:[["buy","CE",0]] },
  { id:"longput",   label:"Long Put",         legs:[["buy","PE",0]] },
  { id:"bullcall",  label:"Bull Call Spread", legs:[["buy","CE",0],["sell","CE",2]] },
  { id:"bearput",   label:"Bear Put Spread",  legs:[["buy","PE",0],["sell","PE",-2]] },
  { id:"straddle",  label:"Short Straddle",   legs:[["sell","CE",0],["sell","PE",0]] },
  { id:"strangle",  label:"Short Strangle",   legs:[["sell","CE",2],["sell","PE",-2]] },
  { id:"ironcondor",label:"Iron Condor",      legs:[["sell","CE",2],["buy","CE",4],["sell","PE",-2],["buy","PE",-4]] }
];

export function presetLegs(id, atm, step){
  var p = PRESETS.filter(function(x){ return x.id == id; })[0];
  if(!p || !fin(atm) || !fin(step)) return [];
  return p.legs.map(function(l){ return { side:l[0], type:l[1], strike:atm + l[2] * step, premium:0, lots:1 }; });
}

// Premium for a strike / type from a live chain's strikes, or null.
export function chainPremium(strikes, strike, type){
  var row = null;
  (strikes || []).forEach(function(s){ if(s && s.strike == Number(strike)) row = s; });
  var l = row && (type == "CE" ? row.ce : row.pe);
  return l && fin(l.ltp) ? l.ltp : null;
}

// Strike step from a chain (smallest gap between strikes).
export function strikeStep(strikes){
  var ks = (strikes || []).map(function(s){ return s && s.strike; }).filter(fin).sort(function(a, b){ return a - b; });
  var best = null;
  for(var i = 1; i < ks.length; i++){ var d = ks[i] - ks[i - 1]; if(d > 0 && (best == null || d < best)) best = d; }
  return best;
}

// Current NSE lot sizes (index derivatives revised from the Dec 30 2025 contracts). Editable in
// the analyzer, because NSE revises them from time to time.
export var LOT_SIZE = { NIFTY:65, BANKNIFTY:30 };
