// BreakoutPro - screens/stock/stockPulseModel.js
// Pure helpers for the one-screen stock view (Dec 21, his ask). No React, no fetching.
//   optionsPulseCells - Max Pain, PCR, Support (highest Put OI strike), Resistance (highest
//                       Call OI strike) from an option chain summary (state/optionsModel.js).
//   healthCells       - Market cap bucket, ROE %, Debt / Equity, promoter / FII holding change.
//   underlyingOf      - "NIFTY-25600-CE" -> "NIFTY"; a stock or index stays as it is.
//   priorDayLines     - prior-day CPR (TC, P, BC, R1, S1) and PDH / PDL chart lines from daily
//                       levels (state/scalperLevels.js), tagged group "cpr" / "pdhl" so the
//                       chart's one-tap chips show or hide them.
// A missing value is null (the screen says "Data unavailable"). Data only, no calls.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function n0(v){ return isNum(v) ? v.toLocaleString("en-IN", { maximumFractionDigits:2 }) : null; }
function oi(v){
  if(!isNum(v)) return "";
  var a = Math.abs(v);
  if(a >= 1e7) return (v / 1e7).toFixed(2) + " Cr OI";
  if(a >= 1e5) return (v / 1e5).toFixed(1) + " L OI";
  return Math.round(v).toLocaleString("en-IN") + " OI";
}
function signed(v, unit){ return isNum(v) ? (v > 0 ? "+" : "") + v.toFixed(2) + unit : null; }

export function underlyingOf(key){
  var s = String(key || "").toUpperCase();
  var m = /^([A-Z]+)-\d{3,6}-(CE|PE)$/.exec(s);
  return m ? m[1] : s;
}

// Dec 22: Support is the highest Put OI strike at or below the price, Resistance the highest
// Call OI strike at or above it (s.putSupport / s.callResistance from the backend). An older
// saved summary without them uses the whole-chain wall only when it is on the right side of
// s.spot; otherwise the cell says Data unavailable rather than a strike on the wrong side.
function sideOf(own, wall, spot, below){
  if(own && isNum(own.strike)) return own;
  if(!wall || !isNum(wall.strike) || !isNum(spot)) return null;
  return (below ? wall.strike <= spot : wall.strike >= spot) ? wall : null;
}

export function optionsPulseCells(s){
  s = s || {};
  var sup = sideOf(s.putSupport, s.putWall, s.spot, true);
  var res = sideOf(s.callResistance, s.callWall, s.spot, false);
  return [
    { id:"maxpain", label:"MAX PAIN", value:n0(s.maxPain), sub:"Expiry strike" },
    { id:"pcr", label:"PCR", value:isNum(s.pcr) ? s.pcr.toFixed(2) : null, sub:"Put / Call OI" },
    { id:"support", label:"SUPPORT", value:sup ? n0(sup.strike) : null, sub:sup ? "Highest Put " + oi(sup.oi) + " below price" : "Highest Put OI below price", tone:"up" },
    { id:"resistance", label:"RESISTANCE", value:res ? n0(res.strike) : null, sub:res ? "Highest Call " + oi(res.oi) + " above price" : "Highest Call OI above price", tone:"down" }
  ];
}

// p: /api/market?action=profile body (capCategory, marketCapText); f: action=fundamentals body.
export function healthCells(p, f){
  p = p || {}; f = f || {};
  var h = f.holding || null;
  var lines = [];
  if(h && isNum(h.promoterChg)) lines.push("Promoter " + signed(h.promoterChg, " pts"));
  if(h && isNum(h.fiiChg)) lines.push("FII " + signed(h.fiiChg, " pts"));
  var holdVal = lines.length ? lines[0] : null;
  var holdSub = lines.length > 1 ? lines[1] : (h && h.asOf ? "Qtr to " + h.asOf : "Last quarter");
  if(lines.length > 1 && h && h.asOf) holdSub += " | " + h.asOf;
  var holdTone = h && isNum(h.promoterChg) ? (h.promoterChg > 0 ? "up" : (h.promoterChg < 0 ? "down" : null)) : null;
  var de = isNum(f.debtToEquity) ? f.debtToEquity : null;
  return [
    { id:"mcap", label:"MARKET CAP", value:p.capCategory || null, sub:p.marketCapText || "" },
    { id:"roe", label:"ROE", value:isNum(f.roe) ? f.roe.toFixed(1) + "%" : null, sub:"Return on equity" },
    { id:"de", label:"DEBT / EQUITY", value:de != null ? de.toFixed(2) : null, sub:de != null ? (de < 0.01 ? "Debt free" : "Times equity") : "Total debt / equity" },
    { id:"holding", label:"HOLDING CHANGE", value:holdVal, sub:holdSub, tone:holdTone, fiiMissing:!(h && isNum(h.fiiChg)) }
  ];
}

// levels: { cpr:{ tc, pivot, bc, r1, s1 }, prevHigh, prevLow } or null; c: theme colours.
export function priorDayLines(levels, c){
  var out = [];
  var k = levels ? levels.cpr : null;
  if(k){
    out.push({ price:k.tc, label:"TC", color:c.blue, group:"cpr" }, { price:k.pivot, label:"P", color:c.blue, group:"cpr" },
      { price:k.bc, label:"BC", color:c.blue, group:"cpr" }, { price:k.r1, label:"R1", color:c.down, group:"cpr" },
      { price:k.s1, label:"S1", color:c.up, group:"cpr" });
  }
  if(levels && isNum(levels.prevHigh) && isNum(levels.prevLow)){
    out.push({ price:levels.prevHigh, label:"PDH", color:"#F59E0B", group:"pdhl" }, { price:levels.prevLow, label:"PDL", color:"#F59E0B", group:"pdhl" });
  }
  return out;
}
