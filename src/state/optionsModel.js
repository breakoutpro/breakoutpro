// BreakoutPro - state/optionsModel.js
// Pure helpers for the Home "Options Intelligence Pro" widget. Everything
// here is read from a REAL option-chain response (/api/market
// action=optionchain, DhanHQ). Nothing is estimated: when a field is not
// in the response the result is null and the UI shows "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }

// A chain counts only when the backend says LIVE or STALE.
export function chainUsable(oc){
  return !!(oc && (oc.status == "LIVE" || oc.status == "STALE"));
}

// Largest fresh OI additions (oi - previousOi) across the windowed strikes.
// Returns up to n of { strike, side:"CE"|"PE", add, oi }, biggest first.
export function oiBuilders(strikes, n){
  var out = [];
  (strikes || []).forEach(function(s){
    ["ce", "pe"].forEach(function(k){
      var l = s && s[k];
      if(!l || !fin(l.oi) || !fin(l.previousOi)) return;
      var add = l.oi - l.previousOi;
      if(add > 0) out.push({ strike:s.strike, side:k == "ce" ? "CE" : "PE", add:add, oi:l.oi });
    });
  });
  out.sort(function(a, b){ return b.add - a.add; });
  return out.slice(0, n || 3);
}

// ATM implied volatility: average of the ATM call and put IV that the feed
// reports (either one alone if only one is present).
export function atmIv(oc){
  if(!oc || !oc.strikes) return null;
  var row = null;
  oc.strikes.forEach(function(s){ if(s && s.strike == oc.atmStrike) row = s; });
  if(!row) return null;
  var v = [];
  if(row.ce && fin(row.ce.iv) && row.ce.iv > 0) v.push(row.ce.iv);
  if(row.pe && fin(row.pe.iv) && row.pe.iv > 0) v.push(row.pe.iv);
  if(!v.length) return null;
  var sum = 0; v.forEach(function(x){ sum += x; });
  return Math.round(sum / v.length * 100) / 100;
}

export function summarizeChain(oc){
  if(!chainUsable(oc)) return null;
  return {
    status: oc.status,
    expiry: oc.expiry || null,
    updated: oc.updated || null,
    spot: fin(oc.underlyingLtp) ? oc.underlyingLtp : null,
    atm: fin(oc.atmStrike) ? oc.atmStrike : null,
    maxPain: fin(oc.maxPain) ? oc.maxPain : null,
    pcr: fin(oc.pcrOi) ? oc.pcrOi : null,
    callWall: oc.highestCallOi && fin(oc.highestCallOi.strike) ? oc.highestCallOi : null,
    putWall: oc.highestPutOi && fin(oc.highestPutOi.strike) ? oc.highestPutOi : null,
    // Dec 22: highest Put OI at / below the price and highest Call OI at / above it.
    putSupport: oc.supportPutOi && fin(oc.supportPutOi.strike) ? oc.supportPutOi : null,
    callResistance: oc.resistanceCallOi && fin(oc.resistanceCallOi.strike) ? oc.resistanceCallOi : null,
    builders: oiBuilders(oc.strikes, 3),
    atmIv: atmIv(oc)
  };
}

// PCR CALCULATOR on numbers the user types (not market data).
// Returns { pcr, label } or null when the inputs are not usable.
export function pcrCalc(putOi, callOi){
  var p = parseFloat(putOi), c = parseFloat(callOi);
  if(!isFinite(p) || !isFinite(c) || p < 0 || c <= 0) return null;
  var pcr = Math.round(p / c * 100) / 100;
  var label = pcr > 1.2 ? "Bullish" : (pcr < 0.8 ? "Bearish" : "Neutral");
  return { pcr:pcr, label:label };
}

// Short Indian-style OI number: 1.25 Cr / 45.3 L / 9,800.
export function shortOi(v){
  if(!fin(v)) return "--";
  var a = Math.abs(v);
  if(a >= 1e7) return (v / 1e7).toFixed(2) + " Cr";
  if(a >= 1e5) return (v / 1e5).toFixed(1) + " L";
  return Math.round(v).toLocaleString("en-IN");
}
